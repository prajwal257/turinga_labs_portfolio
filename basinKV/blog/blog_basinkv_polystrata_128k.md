---
title: "BasinKV × PolyStrata: Flat 24 tok/s Decode up to 128K Context on a 6 GB RTX 4050"
subtitle: "Porting sparse GPU hot-slab KV offload (SphereIndex + WHT-INT4) into strata-poly to unlock 128K context and +109.5% decode throughput on a 6 GB laptop GPU"
author: "Prajwal Dwivedi"
tags: ["Local LLMs", "MoE", "RTX 4050", "PolyStrata", "BasinKV", "CUDA", "Long Context"]
thumbnail: "./basinkv_polystrata_thumbnail.png"
---

![BasinKV x PolyStrata Decode Scaling](./basinkv_polystrata_thumbnail.png)

In my [previous post](https://turingalab.in/blogs/inkling-2-mini-rtx4050-6gb/), I pushed **Inkling 2 Mini** (`UD-Q2_K_XL`, ~9 GB) on a 6 GB RTX 4050 laptop past the 4K `llama.cpp` wall by moving to **PolyStrata (`strata-poly`)**, hitting 34+ tok/s at short contexts and ~20 tok/s out to 100K with `q8_0 + INT8 __dp4a` KV cache.

That still left a hard physics wall for long coding-agent sessions: as context climbed from 32K toward 100K and 128K, **decode speed collapsed**—not just because attention had to scan more tokens, but because the growing KV cache was actively **evicting routed MoE experts out of VRAM**.

By porting **BasinKV** (the Apache-2.0 C++/CUDA sparse KV offload architecture from Zellige AI) directly into `strata-poly`'s Inkling 2 engine, we broke that wall:

- **128K context is now fast and practical on 6 GB VRAM:** **23.86 tok/s** steady-state decode at 128K (vs. **11.39 tok/s** stock dense) — a **+109.5% (2.09x) throughput increase**.
- **Flat decode curve from 48K to 128K:** **24.41 tok/s** at 48K → **24.72 tok/s** at 88K → **23.86 tok/s** at 128K (losing less than 0.6 tok/s across an 80K context jump).
- **134.7 MiB GPU global KV + index at 128K** (down from ~2.0+ GiB dense), keeping **95.5%** of routed experts resident in VRAM with **0.0 ms/token** CPU expert wait.
- **100% passkey recall** at 48K, 88K, and 128K (needle buried ~109K tokens back), plus **32/32 bit-for-bit greedy parity** at short context and verified compatibility across both the LoRA-merged (`pi-merged`) and base GGUFs.

---

## Why Long-Context MoE Serving Hits a Double Wall on 6 GB VRAM

On a dense model, a growing KV cache simply consumes memory bandwidth (`O(N)` per decoded token). On a dynamic expert-caching MoE engine like `strata-poly`, the penalty is **compounded**:

1. `strata-poly` allocates all remaining free VRAM to its dynamic GPU routed-expert cache (`fill_expert_cache()`).
2. As dense KV cache grows to ~856 MiB (48K), ~1.50 GiB (88K), and ~2.0+ GiB (128K), `strata-poly` has to shrink its GPU expert pool to stay inside 6 GB.
3. Fewer experts in VRAM drops the GPU expert hit rate from **95.5% → 88.9%**, pushing more routed experts onto the CPU over a saturated 16 GB DDR5 bus.

Inkling 2 Mini is uniquely suited to solve this: out of its **48 effective attention visits** (24 physical layers, with the 12 middle layers looped 3x), **40 visits use a fixed 1,024-token sliding window** and only **8 visits are global full-attention layers** (`H_kv = 8, D = 128`, pure NoPE, `rel_extent = 1024`).

If you bound just those **8 global visits** to a fixed GPU working set, the entire model's VRAM footprint becomes **constant** regardless of whether you are at 32K or 128K.

---

## How BasinKV Maps Into PolyStrata (`strata-poly`)

Instead of rewriting attention kernels or adding Python overhead, we ported BasinKV's standalone C++17/CUDA core (`oasiskv_gpu_compat.cuh`, `oasiskv_ggml.h`, `oasiskv_ggml_cuda.cu`) directly into `engine/src/poly/` and wired it behind an opt-in `--basinkv` flag (default OFF so the stock path stays 100% untouched):

| Component | Role in `strata-poly` | Footprint (128K, `W=3072`) |
|---|---|---|
| **Static GPU Hot Slab (`GGML_NHD` F16)** | Fixed 3,072-token working set per global layer: 4 sink blocks (64 tok) + 123 retrieved sparse blocks + 65 local-ring blocks (1,040 tok, keeping all `rel_extent = 1024` tokens local). | **96.0 MiB** GPU |
| **`SphereIndex` (INT4 WHT)** | Compact GPU block summary (72 B/block at `D = 128`) scored against current `Q` every decode step, with **1-hop `b + 1` successor co-fetch** to preserve multi-block coding/induction spans. | **36.0 MiB** GPU |
| **`WHT-INT4` Pinned Host KV** | Orthonormal Walsh-Hadamard transform + symmetric 4-bit quantization in pinned host RAM, guarded by `/proc/meminfo` (`MemAvailable`) and optional `--basinkv-host-ram-mb`. Halves both host RAM and PCIe bytes vs. INT8. | **1,088 MiB** Host RAM |
| **Async UVA Prefetch (`bg_stream_`)** | Dedicated CUDA copy stream gathers up to `C = 8` winning blocks per KV head over zero-copy PCIe UVA, overlapped behind CPU MoE worker compute. | **2.7 MiB** GPU scratch |

### Zero Attention Kernel Rewrites

Because BasinKV's GPU hot slab has a fixed shape `[W, H_kv, D]` in `GGML_NHD` layout, we didn't have to touch `ink_attend_batch()` or write a custom FlashAttention kernel. We added three tiny opt-in fields (`hot_mask`, `hot_rel_pos`, `hot_len`) to `InkAttn` so `strata-poly`'s existing `ink_score_kernel`, `ink_softmax_kernel`, and `ink_value_kernel` attend directly over the hot slab. With a constant `head_key()`, `strata-poly`'s per-layer CUDA graphs never re-capture as context grows.

---

## Three Real Engineering Gotchas We Hit (and Fixed)

1. **Multi-batch Prefill OOM (`read_groups()` vs. `carry_take()`):**
   Long prompts in `strata-poly` go through `Engine::read()` → `read_groups()`, bypassing `Engine::run()`. `read_groups()` sizes `carry_take()` aggressively from remaining free VRAM before `layer_head()` runs, leaving no room for BasinKV's 1-layer prefill materialization buffer.
   **Fix:** Added a `before_run()` hook invoked inside `Engine::read()` *before* `read_groups()`. It pre-allocates a single reusable 1-layer F16 NHD prefill scratch buffer (borrowing temporarily via `shrink_cache()` when needed) and returns 100% of that VRAM to the GPU expert cache via `grow_cache(..., later=true)` as soon as decode begins.

2. **Per-Layer CUDA Graphs Blocking Background Prefetch:**
   On 6 GB VRAM, `strata-poly` uses per-layer `L.heads` CUDA graphs rather than a single whole-pass graph. Calling `wait_layer_ready()` inside `before_end_capture()` serialized `bg_stream_` at the end of every global layer, capping early decode at ~11.9 tok/s.
   **Fix:** Split the lifecycle cleanly: `prefetch_layer()` joins the *previous* token's `bg_stream_` gather before attention runs, and `after_layer_head()` launches the *next* token's non-capturing `SphereIndex` score + Radix Top-K + UVA gather immediately after `cudaEventRecord(ev_)` wakes the CPU MoE workers. Steady-state decode jumped straight to **24.4–24.7 tok/s**.

3. **Cold-After-Prefill Expert Refill (128-tok vs. 256-tok Runs):**
   On short single-shot 128-token CLI runs, `strata-poly` spends the first ~80–100 tokens refilling the expert cache after prefill (`~2,200–2,400` swaps). Because BasinKV's borrowed prefill scratch returns empty slots at decode step 0, short 128-token CLI benchmarks absorb ~200–590 extra cold swaps. In 256-token runs or persistent server mode, that one-time refill amortizes away completely.

---

## Hardware & Benchmark Methodology

- **Machine:** Lenovo LOQ — NVIDIA RTX 4050 Laptop (6 GB GDDR6, 96-bit, 20 SMs, `sm_89`), Intel Core i5-12450HX (4 P-cores / 8 threads + 4 E-cores), 16 GB DDR5.
- **Model:** `Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf` (9.0 GB, tool-calling LoRA merged) + verification on `Inkling-2-Mini-UD-Q2_K_XL.gguf` (8.6 GB base).
- **Rules:** P-core pinned (`taskset -c 0-7`, `--threads 4`), deterministic prompts (`--tokens @FILE`), `--eos-ids 9999999`, warm OS page cache, live `nvidia-smi` peak VRAM sampling.

---

## Results

### 1. Steady-State Decode & Passkey Retrieval (`--max-new 256`, `Sphere+WHT4`, `W=3072`, `C=8`)

Every long-context prompt embeds a 6-digit passkey at **15% depth** (~41K, ~75K, and ~109K tokens before generation):

| Context | Mode | Prefill | Decode (256 tok) | Throughput Gain | GPU Expert Hit | GPU KV + Index | Peak VRAM | Passkey Recall |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **64 tok** | Stock FP16 vs. BasinKV | — | — | — | — | — | — | **32/32 tok identical** |
| **48K** (`--rtx4050-64k`) | Stock Dense (`q8_0+int8`) | 621.8 tok/s | 19.37 tok/s | baseline | 94.0% | ~856 MiB | — | PASS (`739184`) |
| **48K** (`--rtx4050-64k`) | **BasinKV** | 617.0 tok/s | **24.41 tok/s** | **+26.0% (1.26x)** | **95.5%** | **115.6 MiB** | — | **PASS (256/256 match)** |
| **88K** (`--rtx4050-100k`) | Stock Dense (`q8_0+int8`) | 527.9 tok/s | 14.48 tok/s | baseline | 91.6% | ~1.50 GiB | — | PASS (`948271`) |
| **88K** (`--rtx4050-100k`) | **BasinKV** | **533.4 tok/s** | **24.72 tok/s** | **+70.7% (1.71x)** | **95.4%** | **126.3 MiB** | — | **PASS (256/256 match)** |
| **128K** (`--rtx4050-128k`) | Stock Dense (`--no-basinkv`) | 489.2 tok/s | 11.39 tok/s | baseline | 88.9% | ~2.0+ GiB | 5,703 MiB | PASS (`851942`) |
| **128K** (`--rtx4050-128k`) | **BasinKV** | **497.3 tok/s** | **23.86 tok/s** | **+109.5% (2.09x)** | **95.5%** | **134.7 MiB** | **5,623 MiB** | **PASS (`851942`)** |

The base model (`Inkling-2-Mini-UD-Q2_K_XL.gguf`) also passed 48K passkey retrieval (`739184`, 64/64 greedy tokens identical), confirming the integration works cleanly across any merged LoRA of the same quant. All 16 upstream BasinKV CUDA core tests (`ARCH=sm_89`) also pass.

### 2. Full 1K → 100K Context Scaling Sweep (`--max-new 128`, Cold-After-Prefill CLI)

To find the exact crossover point where BasinKV beats stock dense KV, we ran a 6-point sweep comparing each depth's best dense preset (`--rtx4050-32k` fp8 at 1K–16K, `q8_0+int8` at 32K–100K) against one unified 100K BasinKV config (`W=2048`):

| Depth | Stock Decode | BasinKV Decode | Delta | Stock Hit% | BasinKV Hit% | BasinKV Peak VRAM |
|---|---:|---:|---:|---:|---:|---:|
| **1K** | **31.03 tok/s** | 21.16 tok/s | -31.8% | 94.5% | 93.4% | 5,625 MiB |
| **16K** | **25.93 tok/s** | 25.41 tok/s | -2.0% | 95.8% | 95.4% | 5,625 MiB |
| **32K** | 18.15 tok/s | **19.18 tok/s** | **+5.7%** | 92.4% | **93.8%** | 5,625 MiB |
| **48K** | 15.90 tok/s | **16.72 tok/s** | **+5.2%** | 93.4% | 93.4% | 5,635 MiB |
| **64K** | 15.67 tok/s | **18.52 tok/s** | **+18.2%** | 91.8% | **93.4%** | 5,625 MiB |
| **100K** | 12.28 tok/s | **16.84 tok/s** | **+37.1%** | 87.9% | **93.3%** | 5,625 MiB |

**The honest takeaway:**
- **≤ 16K context:** Stay on Stock Dense `--rtx4050-32k` (`fp8`). When the entire KV cache fits in VRAM effortlessly, dense attention has zero offload overhead.
- **32K → 128K context:** BasinKV wins at every single step, holds peak VRAM flat at **5,623–5,635 MiB**, and more than doubles decode speed at 128K (**+109.5%**).

---

## Ready-to-Run Presets

PolyStrata now includes a built-in `--rtx4050-128k` CLI preset (enabling 128K context with `SphereIndex + WHT-INT4`, `W=3072`, `C=8` automatically) alongside updated JSON launcher presets:

```bash
# 128K coding-agent server (built-in BasinKV preset)
taskset -c 0-7 /home/prajwaldwivedi/PolyStrata/engine/build/strata-poly \
  --serve \
  --model /mnt/ssd/Models/Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf \
  --rtx4050-128k \
  --expert-profile /home/prajwaldwivedi/PolyStrata/inkling-q2_k_xl.profile \
  --port 8080
```

| Preset / Config | Max Context | KV Mode | Best For |
|---|---|---|---|
| `--rtx4050-32k` (`SP-Inkling-Q2_K_XL-32K.json`) | 32K | Stock Dense (`fp8`) | Short sessions (≤ 16K–24K) |
| `--rtx4050-64k` (`SP-Inkling-Q2_K_XL-BKV-64K.json`) | 64K | BasinKV (`Sphere+WHT4`, `W=3072`, `C=8`) | Daily coding agents |
| `--rtx4050-100k` (`SP-Inkling-Q2_K_XL-BKV-100K.json`) | 100K | BasinKV (`Sphere+WHT4`, `W=3072`, `C=8`) | Multi-file refactoring |
| `--rtx4050-128k` (`SP-Inkling-Q2_K_XL-BKV-128K.json`) | 128K | BasinKV (`Sphere+WHT4`, `W=3072`, `C=8`) | Full-repo 128K sessions |

*(The full PolyStrata wiring patch, installer script, and benchmark docs are packaged in `integrations/polystrata/` on the `feat/stratapoly` branch of our BasinKV fork.)*
