# BasinKV × PolyStrata: Flat 24 tok/s Decode up to 128K Context on a 6 GB RTX 4050

> Porting sparse GPU hot-slab KV offload (SphereIndex + WHT-INT4) from BasinKV into strata-poly to double context to 128K and boost decode throughput by +109.5% on 6 GB VRAM.

- **URL:** https://turingalab.in/blogs/basinkv-polystrata-128k/
- **Author:** Prajwal Dwivedi
- **Published:** 2026-12-04
- **Read Time:** 16 min read
- **Tags:** Local LLMs, MoE, RTX 4050, PolyStrata, BasinKV, CUDA, Long Context

In my previous lab notebook ([Inkling-2-Mini on RTX 4050 6GB](https://turingalab.in/blogs/inkling-2-mini-rtx4050-6gb/)), we pushed Inkling 2 Mini (UD-Q2_K_XL, ~9.0 GB) past the 4K llama.cpp wall by moving to PolyStrata (strata-poly), hitting 34+ tok/s at short contexts and ~20 tok/s out to 100K with q8_0 + INT8 __dp4a KV cache.

That still left a hard physics wall for long coding-agent sessions: as context climbed from 32K toward 100K and 128K, decode throughput collapsed — dropping all the way to 11.39 tok/s at 128K. And on a dynamic MoE engine, the slowdown wasn't just O(N) attention bandwidth; the growing KV cache was actively evicting routed experts out of VRAM.

To break that wall, we ported [BasinKV](https://github.com/zellige-ai/basinkv) — Zellige AI's Apache-2.0 C++/CUDA sparse KV offload runtime, which implements and extends the [OasisKV paper (Xiao et al., 2026, arXiv:2608.08097)](https://arxiv.org/abs/2608.08097) — directly into strata-poly's Inkling 2 engine behind an opt-in --basinkv flag.

- 128K context is now fast and practical on 6 GB VRAM: 23.86 tok/s steady-state decode at 128K vs. 11.39 tok/s stock dense — a +109.5% (2.09x) throughput increase.
- Flat decode curve across an 80K jump: 24.41 tok/s at 48K -> 24.72 tok/s at 88K -> 23.86 tok/s at 128K, losing less than 0.6 tok/s as context nearly triples.
- Constant GPU KV footprint: 134.7 MiB total GPU global KV + SphereIndex at 128K (down from ~2.0+ GiB dense), holding peak VRAM flat at 5,623 MiB (vs. 5,703 MiB stock dense).
- Zero expert eviction penalty: GPU routed-expert hit rate stays at 95.5% (vs. 88.9% dense at 128K) with 0.0 ms/token CPU expert wait.
- Verified accuracy & parity: 100% passkey recall at 48K (739184, 256/256 tok match), 88K (948271, 256/256 tok match), and 128K (851942, buried ~109K tokens back), 32/32 bit-for-bit greedy parity at 64 tok, base GGUF parity (64/64 tok identical at 48K), and 16/16 upstream BasinKV CUDA core unit tests passing on sm_89.

## The Problem: A Double Wall for Long-Context MoE on 6 GB VRAM

On a dense transformer, a growing KV cache hurts decode linearly because every generated token reads O(N) bytes of history from HBM/GDDR6. On a dynamic expert-caching MoE engine like strata-poly, the penalty compounds:

1. strata-poly fills all remaining free VRAM with its dynamic GPU routed-expert cache (fill_expert_cache() / Engine::cover()).
2. As the dense KV cache expands to ~856 MiB at 48K, ~1.50 GiB at 88K, and ~2.0+ GiB at 128K, Engine::cover() has to shrink the GPU expert pool to fit inside 6 GB GDDR6.
3. Evicting experts drops the GPU expert hit rate from 95.5% down to 88.9%, forcing cold routed experts onto the CPU over a saturated 16 GB DDR5 bus.

Inkling 2 Mini's hybrid looped geometry gives us an extraordinary lever to break this feedback loop. It has 24 physical layers, with the middle 12 layers looped 3 times per token for 48 effective attention visits. Out of those 48 visits, 40 use a fixed 1,024-token sliding window (SWA-1024) and ShortConv states stay O(1). Only 8 visits are global full-attention layers (H_kv = 8, D = 128, pure NoPE, rel_extent = 1024). Bound just those 8 global slots to a fixed GPU working set, and the entire model's VRAM footprint becomes flat from 32K all the way to 128K.

## Research Foundation: From OasisKV to BasinKV

This implementation builds directly on two pieces of open research. First, the [OasisKV paper (Xiao, Cho, et al., 2026, arXiv:2608.08097)](https://arxiv.org/abs/2608.08097) introduced bounded-VRAM in-decode KV offloading: keep a fixed per-head set of KV blocks in GPU memory, offload the full sequence history to lower memory tiers, score evicted blocks with a radius-weighted Quest bound (Eq. 3), and prefetch winning blocks asynchronously over PCIe via fused UVA gather.

Second, [BasinKV (github.com/zellige-ai/basinkv)](https://github.com/zellige-ai/basinkv) — detailed in Zellige AI's [technical paper](https://zellige.ai/research/basinkv) — extends the OasisKV architecture with three techniques that matter critically on tight 6 GB GPUs and 16 GB DDR5 laptops:

- SphereIndex (INT4 WHT-rotated centroid index): Instead of storing full FP16/BF16 min/max bounding boxes per block, SphereIndex rotates each 16-token block centroid mu_b with a randomized Walsh-Hadamard transform (R = H * diag(s)), quantizes it to signed INT4 codes in [-7, 7] with one FP32 scale, and stores two FP16 subspace radii (r_rope, r_nope). Scoring uses score(q, b) = (R q) . dequant(mu_b) + beta * (||q_rope|| * r_rope + ||q_nope|| * r_nope) with beta = 0.10. At D = 128, this compresses the GPU block index to just 72 bytes/block (136 B/block at D = 256 — 7.53x smaller than BF16 min/max bounds).
- WHT-INT4 Pinned Host KV: Every offloaded K and V vector is Hadamard-rotated (spreading outlier channels across dimensions so one symmetric scale fits cleanly) and quantized to 4-bit (D/2 + 4 bytes per vector). Compared to INT8, WHT-INT4 cuts both pinned host RAM and PCIe UVA transfer bytes in half — keeping 128K host KV to just 1,088 MiB so it never starves CPU-offloaded MoE experts on a 16 GB laptop.
- 1-Hop Successor Co-Fetch (b + 1): When a multi-token coding cue (e.g., tool-call tags or variable names) straddles a 16-token block boundary, fetching block b without b + 1 can flip induction-head logits. BasinKV propagates each eligible block's score one hop forward via nextafter(score[b], -inf) before top-k selection, co-fetching boundary pairs at zero extra VRAM cost.

## How BasinKV Maps Into PolyStrata (strata-poly)

Rather than adding Python overhead or writing a custom FlashAttention kernel, we dropped BasinKV's dependency-free C++17/CUDA core (oasiskv_gpu_compat.cuh, oasiskv_ggml.h, oasiskv_ggml_cuda.cu) directly into engine/src/poly/ and added ~500 lines of opt-in wiring across 8 files (strata_poly.cmake, engine.hpp, engine.cpp, inkling2.hpp, inkling2.cpp, inkling2_kernels.hpp, inkling2.cu, main.cpp). When --basinkv is OFF (the default), the stock strata-poly execution path is byte-identical.

| Component | Role in strata-poly (8 Global Visits) | Footprint at 128K (W = 3,072) |
| --- | --- | --- |
| Static GPU Hot Slab (GGML_NHD F16) | Fixed 3,072-token working set per global slot: 4 sink blocks (64 tok) + 123 retrieved sparse blocks + 65 local-ring blocks (1,040 tok, auto-clamped >= 65 so all rel_extent = 1,024 tokens stay head-invariant and local). | 96.0 MiB GPU |
| SphereIndex (INT4 WHT) | Compact GPU block summary (72 B/block at D = 128) scored against current Q every decode step, with 1-hop b + 1 successor co-fetch and LRS eviction. | 36.0 MiB GPU |
| WHT-INT4 Pinned Host KV | Orthonormal Walsh-Hadamard transform + symmetric 4-bit quantization in pinned host RAM, guarded by /proc/meminfo MemAvailable (70% ceiling) and optional --basinkv-host-ram-mb. | 1,088 MiB Host RAM |
| Async UVA Prefetch (bg_stream_) | Dedicated CUDA copy stream gathers up to C = 8 winning blocks per KV head over zero-copy PCIe UVA, overlapped behind CPU MoE worker compute. | 2.7 MiB GPU scratch |

### Zero Attention Kernel Rewrites & Direct VRAM Reclamation

Because the GPU hot slab has a static shape [W * B, H_kv, D] in GGML_NHD layout, we did not have to rewrite ink_attend_batch() or build a new attention kernel. Adding just three opt-in fields (hot_mask, hot_rel_pos, hot_len) to InkAttn lets strata-poly's existing ink_score_kernel, ink_softmax_kernel, and ink_value_kernel attend directly over the hot slab with zero layout transpose. Because head_key() stays constant, strata-poly's per-layer CUDA graphs never re-capture as context grows.

For VRAM reclamation, global slots skip Engine::kv_alloc() and shrink the attention score buffer score_ from 64 MiB down to ~4 MiB — returning ~740 MiB at 48K, ~1.37 GiB at 88K, and ~1.9+ GiB at 128K directly back to strata-poly's dynamic GPU routed-expert cache. Conversation reuse and prompt persistence are also wired through on_reset(), load_extra() suffix truncation, and save_card_rows() / load_card_rows() via export_range_f16_nhd().

## Three Real Engineering Gotchas We Hit (and Fixed)

### 1. Multi-Batch Prefill OOM (read_groups() vs. carry_take())

Long prompts in strata-poly route through Engine::read() -> read_groups(), bypassing Engine::run(). read_groups() sizes carry_take() aggressively from remaining free VRAM before layer_head() executes, leaving zero headroom for BasinKV's 1-layer prefill materialization buffer and triggering an immediate CUDA OOM on long prompts.

Fix: Added a before_run() lifecycle hook invoked inside Engine::read() before read_groups(). It pre-allocates a single reusable 1-layer F16 NHD prefill scratch buffer (borrowing temporarily from the expert cache via shrink_cache() when needed), runs unmodified Tensor Core ink_attend_batch(), commits completed blocks into pinned host KV and SphereIndex, and returns 100% of that VRAM to the GPU expert pool via grow_cache(..., later=true) the instant decode begins.

### 2. Per-Layer CUDA Graphs Blocking Background Prefetch

On 6 GB VRAM, strata-poly captures per-layer L.heads CUDA graphs rather than a single whole-pass graph. Our first working prototype called wait_layer_ready() inside before_end_capture(), which synchronized bg_stream_ at the end of every global layer instead of overlapping it with MoE compute — capping decode at ~11.9 tok/s.

Fix: Split the per-token lifecycle cleanly into two hooks. prefetch_layer() joins the previous token's bg_stream_ gather right before attention runs, while after_layer_head() launches the next token's non-capturing SphereIndex scoring, 1-launch Radix Top-K (with 1-hop b + 1 co-fetch and LRS eviction), and zero-copy UVA WHT-INT4 gather immediately after cudaEventRecord(ev_) wakes the CPU MoE workers. Steady-state decode jumped straight from ~11.9 tok/s to 24.4–24.7 tok/s.

### 3. Cold-After-Prefill Expert Refill (128-Token vs. 256-Token CLI Runs)

On short single-shot 128-token CLI benchmarks, strata-poly spends the first ~80–100 generated tokens refilling its GPU expert cache after prefill (~2,200–2,400 expert swaps). Because BasinKV's borrowed prefill scratch hands back empty slots at decode step 0, short 128-token runs absorb ~200–590 extra cold swaps compared to steady state. In 256-token runs or persistent --serve sessions, that one-time refill amortizes away completely.

## Hardware, Model, & Benchmark Methodology

- Machine: Lenovo LOQ laptop — NVIDIA GeForce RTX 4050 Laptop (6 GB GDDR6, 96-bit bus, 20 SMs, sm_89), Intel Core i5-12450HX (4 P-cores / 8 threads + 4 E-cores), 16 GB DDR5.
- Primary Model: Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf (9.0 GB, tool-calling LoRA merged).
- Cross-Check Model: Inkling-2-Mini-UD-Q2_K_XL.gguf (8.6 GB base GGUF).
- Controls: Strict P-core pinning (taskset -c 0-7, --threads 4), deterministic token prompts (--tokens @FILE), --eos-ids 9999999 so every run generates the exact target token count, warm OS page cache, and live nvidia-smi peak VRAM sampling.

## Experiment 1: Steady-State Decode & Passkey A/B (48K -> 128K)

To measure steady-state decode and long-range retrieval accuracy together, we ran deterministic --max-new 256 A/B benchmarks at 48K (--rtx4050-64k), 88K (--rtx4050-100k), and 128K (--rtx4050-128k), comparing stock dense q8_0 + INT8 KV against BasinKV (SphereIndex + WHT-INT4, W = 3,072, C = 8). Every long-context prompt embeds a 6-digit passkey needle at 15% depth (~41K, ~75K, and ~109K tokens before generation).

| Context | Mode | Prefill | Decode (256 tok) | Throughput Gain | GPU Expert Hit | GPU KV + Index | Peak VRAM | Passkey Recall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 64 tok (parity) | Stock FP16 vs. BasinKV (Sphere+WHT4) | — | — | — | — | — | — | 32/32 tok identical |
| 48K (--rtx4050-64k) | Stock Dense (q8_0+int8) | 621.8 tok/s | 19.37 tok/s | baseline | 94.0% | ~856 MiB | — | PASS (739184) |
| 48K (--rtx4050-64k) | BasinKV (Sphere+WHT4, W=3072, C=8) | 617.0 tok/s | 24.41 tok/s | +26.0% (1.26x) | 95.5% | 115.6 MiB | — | PASS (739184, 256/256 match) |
| 88K (--rtx4050-100k) | Stock Dense (q8_0+int8) | 527.9 tok/s | 14.48 tok/s | baseline | 91.6% | ~1.50 GiB | — | PASS (948271) |
| 88K (--rtx4050-100k) | BasinKV (Sphere+WHT4, W=3072, C=8) | 533.4 tok/s | 24.72 tok/s | +70.7% (1.71x) | 95.4% | 126.3 MiB | — | PASS (948271, 256/256 match) |
| 128K (--rtx4050-128k) | Stock Dense (--no-basinkv) | 489.2 tok/s | 11.39 tok/s | baseline | 88.9% | ~2.0+ GiB | 5,703 MiB | PASS (851942) |
| 128K (--rtx4050-128k) | BasinKV (Sphere+WHT4, W=3072, C=8) | 497.3 tok/s | 23.86 tok/s | +109.5% (2.09x) | 95.5% (0.0 ms CPU) | 134.7 MiB | 5,623 MiB | PASS (851942) |

The numbers tell the whole story. Stock dense decode drops from 19.37 -> 14.48 -> 11.39 tok/s as KV cache balloons past 2 GiB and pushes GPU expert hit rate down to 88.9%. BasinKV holds the curve virtually flat: 24.41 -> 24.72 -> 23.86 tok/s (less than 0.6 tok/s lost across an 80K context jump), keeping 95.5% of routed experts resident in VRAM with 0.0 ms/token CPU expert wait and even slightly faster prefill at 88K and 128K.

We also cross-checked the unmerged base model (Inkling-2-Mini-UD-Q2_K_XL.gguf), which passed 48K passkey retrieval (739184) with 64/64 greedy tokens identical to stock dense, and verified all 16 standalone BasinKV CUDA core tests compiled for Ada Lovelace (ARCH=sm_89).

## Experiment 2: Full 1K -> 100K Context Scaling Sweep (Finding the Crossover)

Sparse offload is not a free lunch at short contexts. To pinpoint the exact crossover depth, we ran a 6-point single-shot CLI sweep (--max-new 128, taskset -c 0-7) comparing each depth's fastest stock dense preset (--rtx4050-32k fp8 at 1K–16K, q8_0 + int8 at 32K–100K) against one unified 100K BasinKV configuration (--rtx4050-100k --basinkv --basinkv-resident 2048 --basinkv-cap 8 --basinkv-index sphere --basinkv-kv-quant wht_int4).

| Depth | Stock Decode (128 tok) | BasinKV Decode (128 tok) | Delta | Stock Expert Hit% | BasinKV Expert Hit% | BasinKV Peak VRAM |
| --- | --- | --- | --- | --- | --- | --- |
| 1K | 31.03 tok/s | 21.16 tok/s | -31.8% | 94.5% | 93.4% | 5,625 MiB |
| 16K | 25.93 tok/s | 25.41 tok/s | -2.0% | 95.8% | 95.4% | 5,625 MiB |
| 32K | 18.15 tok/s | 19.18 tok/s | +5.7% | 92.4% | 93.8% | 5,625 MiB |
| 48K | 15.90 tok/s | 16.72 tok/s | +5.2% | 93.4% | 93.4% | 5,635 MiB |
| 64K | 15.67 tok/s | 18.52 tok/s | +18.2% | 91.8% | 93.4% | 5,625 MiB |
| 100K | 12.28 tok/s | 16.84 tok/s | +37.1% | 87.9% | 93.3% | 5,625 MiB |

> **The Honest Crossover Rule**
> At <= 16K context, stay on stock dense --rtx4050-32k (fp8): the entire KV cache fits effortlessly in VRAM with zero offload overhead (31.03 vs. 21.16 tok/s at 1K). The crossover sits between 16K and 24K. From 32K through 128K, BasinKV wins at every step, locks peak VRAM flat at 5,623–5,635 MiB, and more than doubles steady-state decode speed at 128K.

## Reproducing It: Patch, Build, Test, and Run Commands

### 1. Apply the BasinKV Wiring Patch & Build strata-poly

The full PolyStrata wiring patch, installer script (apply_polystrata_wiring.py), and integration README live in integrations/polystrata/ on the feat/stratapoly branch of [our BasinKV fork](https://github.com/prajwal257/basinkv/tree/feat/stratapoly), built on top of upstream [zellige-ai/basinkv](https://github.com/zellige-ai/basinkv).

```bash
# 1) Clone the BasinKV fork (feat/stratapoly) and verify the patch applies cleanly
git clone -b feat/stratapoly https://github.com/prajwal257/basinkv.git
cd basinkv
python3 integrations/polystrata/apply_polystrata_wiring.py /path/to/PolyStrata --check-only

# 2) Apply polystrata_wiring.patch and copy the 3 CUDA core files into engine/src/poly/
python3 integrations/polystrata/apply_polystrata_wiring.py /path/to/PolyStrata

# 3) Build strata-poly (Ada Lovelace sm_89 for RTX 4050)
cmake --build /path/to/PolyStrata/engine/build --target strata-poly -j

# 4) Run the 16 standalone BasinKV CUDA core unit tests on sm_89
make -C integrations/llamacpp ARCH=sm_89 test
```

### 2. Running the 128K A/B Benchmark & Production Server

PolyStrata now ships with a built-in --rtx4050-128k CLI preset that automatically sets max_context = 131072, threads = 4, vram_reserve_mib = 320, ram_experts_mib = -1, attn_requant = q5_k, loop_bf16 = true, tail_skip = 4, loopcd_hidden = 0.25, q8_0 + STRATA_KV_INT8=1 on the 40 sliding-window visits, and BasinKV (sphere + wht_int4, W = 3072, C = 8) on the 8 global visits. Passing --no-basinkv flips back to stock dense KV for clean A/B benchmarking.

```bash
# 128K A/B Benchmark — BasinKV ON (23.86 tok/s, 5,623 MiB peak VRAM)
taskset -c 0-7 /home/prajwaldwivedi/PolyStrata/engine/build/strata-poly \
  --model /mnt/ssd/Models/Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf \
  --rtx4050-128k \
  --expert-profile /home/prajwaldwivedi/PolyStrata/inkling-q2_k_xl.profile \
  --tokens @/tmp/bench_128k_passkey.txt \
  --max-new 256 --eos-ids 9999999

# 128K A/B Benchmark — Stock Dense Baseline (11.39 tok/s, 5,703 MiB peak VRAM)
taskset -c 0-7 /home/prajwaldwivedi/PolyStrata/engine/build/strata-poly \
  --model /mnt/ssd/Models/Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf \
  --rtx4050-128k --no-basinkv \
  --expert-profile /home/prajwaldwivedi/PolyStrata/inkling-q2_k_xl.profile \
  --tokens @/tmp/bench_128k_passkey.txt \
  --max-new 256 --eos-ids 9999999

# 100K Server with Explicit BasinKV Flags
taskset -c 0-7 /home/prajwaldwivedi/PolyStrata/engine/build/strata-poly \
  --serve \
  --model /mnt/ssd/Models/Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf \
  --rtx4050-100k --vram-reserve-mib 320 \
  --basinkv --basinkv-resident 3072 --basinkv-cap 8 \
  --basinkv-index sphere --basinkv-kv-quant wht_int4 \
  --pin-cache-mib 256 \
  --expert-profile /home/prajwaldwivedi/PolyStrata/inkling-q2_k_xl.profile \
  --port 8080

# 128K Coding-Agent Server (one-flag built-in preset)
taskset -c 0-7 /home/prajwaldwivedi/PolyStrata/engine/build/strata-poly \
  --serve \
  --model /mnt/ssd/Models/Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf \
  --rtx4050-128k --pin-cache-mib 256 \
  --expert-profile /home/prajwaldwivedi/PolyStrata/inkling-q2_k_xl.profile \
  --port 8080
```

### 3. Complete BasinKV CLI Flag Reference

| Flag | Default | Description |
| --- | --- | --- |
| --basinkv / --no-basinkv | OFF | Enable or disable BasinKV sparse GPU hot-slab offload on global full-attention layers. |
| --basinkv-resident N | 3072 | Fixed GPU hot-slab token capacity W * B (multiple of 256; auto-clamped for rel_extent = 1024). |
| --basinkv-cap C | 8 | Max evicted blocks admitted per KV head per decode step (0..64). |
| --basinkv-index {sphere,quest} | sphere | GPU block index: sphere (INT4 WHT, 72 B/blk @ D=128) or quest (INT8, 264 B/blk). |
| --basinkv-kv-quant {wht_int4,int8} | wht_int4 | Pinned host KV compression format (wht_int4 halves host RAM and PCIe bytes vs. int8). |
| --basinkv-alpha F | -1 (auto) | Quest shrunk-box radius weight alpha (auto: 0.25 for D >= 256, 1.0 for D < 256). |
| --basinkv-beta F | 0.10 | SphereIndex Euclidean radius weight beta >= 0. |
| --basinkv-host-ram-mb N | 0 (auto) | Optional pinned host RAM cap in MiB (0 uses /proc/meminfo 70% MemAvailable safety guard). |
| --basinkv-no-uva | OFF | Force non-UVA double-buffered staged H2D fallback (disables CUDA graphs; useful in restricted containers). |

### 4. Ready-to-Use PolyStrata Launcher Presets

| Preset / JSON Config | Max Context | KV Mode | Recommended Workload |
| --- | --- | --- | --- |
| --rtx4050-32k (SP-Inkling-Q2_K_XL-32K.json) | 32K | Stock Dense (fp8) | Short interactive sessions (<= 16K–24K) |
| --rtx4050-64k (SP-Inkling-Q2_K_XL-BKV-64K.json) | 64K | BasinKV (Sphere + WHT-INT4, W=3072, C=8) | Daily coding-agent sessions |
| --rtx4050-100k (SP-Inkling-Q2_K_XL-BKV-100K.json) | 100K | BasinKV (Sphere + WHT-INT4, W=3072, C=8) | Multi-file refactoring & debugging |
| --rtx4050-128k (SP-Inkling-Q2_K_XL-BKV-128K.json) | 128K | BasinKV (Sphere + WHT-INT4, W=3072, C=8) | Full-repo 128K coding sessions |

```json
{
  "exe": "/home/prajwaldwivedi/PolyStrata/engine/build/strata-poly",
  "cwd": "/home/prajwaldwivedi/PolyStrata",
  "args": [
    "--model", "/mnt/ssd/Models/Inkling-2-Mini-UD-Q2_K_XL-pi-merged.gguf",
    "--rtx4050-128k",
    "--pin-cache-mib", "256",
    "--expert-profile", "/home/prajwaldwivedi/PolyStrata/inkling-q2_k_xl.profile"
  ],
  "model_name": "SP-Inkling-Q2_K_XL-BKV-128K",
  "display_name": "SP Inkling Q2_K_XL BKV · 128K"
}
```

## Current Scope, Limitations, & References

Right now the PolyStrata BasinKV integration is wired for Inkling2 single-sequence, single-GPU CUDA/HIP builds (without --draft-model or --batch). Extending the exact same before_run / prefetch_layer / after_layer_head / before_end_capture lifecycle hooks to Qwen35 and Gemma4 in strata-poly is straightforward and next on the roadmap.

- OasisKV Paper: C. Xiao, S. Cho, J. We, et al., "OasisKV: Scaling in-decode KV cache beyond HBM with lookahead sparse prefetching" (2026) — [arXiv:2608.08097](https://arxiv.org/abs/2608.08097)
- BasinKV Upstream GitHub (Zellige AI): [github.com/zellige-ai/basinkv](https://github.com/zellige-ai/basinkv) and technical paper at [zellige.ai/research/basinkv](https://zellige.ai/research/basinkv)
- Our BasinKV Fork (PolyStrata wiring patch & installer): [github.com/prajwal257/basinkv/tree/feat/stratapoly](https://github.com/prajwal257/basinkv/tree/feat/stratapoly)
- Our PolyStrata Fork (RTX 4050 presets & Inkling 2 BasinKV engine): [github.com/prajwal257/PolyStrata](https://github.com/prajwal257/PolyStrata)
- Previous Post (PolyStrata 34+ tok/s & 100K dense tuning): [Inkling-2-Mini on RTX 4050 6GB](https://turingalab.in/blogs/inkling-2-mini-rtx4050-6gb/)

> **Bottom Line**
> Doubling context from 64K to 128K on a 6 GB RTX 4050 didn't cost us decode speed — it unlocked a flat ~24 tok/s curve (+109.5% over stock dense at 128K) inside 5,623 MiB peak VRAM with 100% passkey recall. Bounding just Inkling 2 Mini's 8 global full-attention layers to a 134.7 MiB GPU working set hands ~1.9+ GiB of VRAM right back to PolyStrata's routed-expert cache.
