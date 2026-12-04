# From 3.4 to 42.3 tok/s: Implementing & Optimizing Qwen4-35B-A3B at 128K Context on a 6 GB RTX 4050 Laptop

Running a **35-billion-parameter MoE** with **128K context** on a consumer laptop with **6 GB of VRAM** and **14 GB of system RAM** sounds like a recipe for 2 tok/s swap-thrashing misery.

Yet over the course of an intense engineering sprint, we implemented full native `Qwen4-35B-A3B` (`qwen4exp`) support from scratch in **PolyStrata (`strata-poly`)**, benchmarked it head-to-head against upstream `llama.cpp`, hunted down every microsecond of GPU starvation and SSD paging, and pushed decode from **3.44 tok/s → 42.30 tok/s** (and **21.59 tok/s** sustained on a real **20.5K-token C++ coding task** at 128K max context) — matching and beating a **V100 32 GB + Xeon + 32 GB RAM** workstation benchmark on a 6 GB laptop GPU.

Here is the complete technical breakdown of the architecture, every optimization we built, the dead ends we hit, and every single measured number.

---

## 1. The Hardware & Model Setup

No server rack, no 24 GB card, no 64 GB RAM kit:

| Component | Spec |
|---|---|
| **GPU** | NVIDIA GeForce RTX 4050 Laptop (`sm_89`, **6,141 MiB VRAM**) |
| **CPU** | Intel Core i5-12450HX (4 P-cores / 8 threads + 4 E-cores = 12 threads, AVX2 / AVX-VNNI) |
| **System RAM** | **14 GiB** (+ 22 GiB NVMe swap) |
| **Storage** | NVMe SSD |
| **OS / Toolchain** | Ubuntu Linux, CUDA 12.4 (`nvcc`), `g++-13`, Ninja, ccache |
| **Model** | Unsloth `Qwen4-35B-A3B-UD-IQ2_XS` (2-shard GGUF, **24 GB total**) |

The model itself arrives in two split GGUF shards:
1. **Shard 1 (13 GB, 911/912 tensors)**: 40 trunk layers + in-file MTP drafter (`blk.40`) + embeddings + Hyper-Connection output head.
2. **Shard 2 (11 GB, 1/912 tensors)**: a single massive tensor — `per_layer_token_embd.weight` (`[128, 160,003,584]`, `IQ4_NL`, **11.52 GB**) used for Layer-1 Per-Layer Embedding (PLE) n-gram lookup.

---

## 2. Dissecting the Qwen4-35B-A3B (`qwen4exp`) Architecture

Before writing a single line of CUDA, we parsed all 911 tensors and metadata keys directly from the real GGUF bytes and cross-checked against upstream `llama.cpp`. `qwen4exp` packs five distinct architectural mechanisms into one hybrid model:

1. **4-Stream Hyper-Connections (HC)**:
   - Instead of a single residual stream of width `2048`, Qwen4 maintains **4 parallel residual streams** (`4 × 2048 = 8192` width).
   - Every attention and FFN sub-block dynamically computes low-rank mix/inject projections (`hc_{attn,ffn}_down_inject.weight` merged as `[down(256) | inject(4)]`), reduces the 4 streams to `2048`, runs the sub-block, and combines back into all 4 streams.
   - There is **no `output_norm.weight`** — the final `output_hc_{norm,down,up}` acts as the output projection norm.
2. **3:1 Hybrid Attention (30 GDN + 10 QSA Layers)**:
   - **30 Gated Delta Net (GDN)** linear-attention layers with a crucial numerical twist over Qwen3.5: the output gate is **`sigmoid(z)`**, *not* `silu(z)`. Also, the merged projection `ssm_beta_alpha.weight` stores **`[beta(32) | alpha(32)]` (beta first!)**, and `ssm_a` is already pre-transformed (`-exp(A_log)`).
   - **10 Query Sparse Attention (QSA)** full-attention layers (every 4th layer, 2 KV heads, `head_dim = 256`). Each QSA layer maintains a learned indexer (`kpool = 4`, `idx_heads = 4`, `idx_dim = 128`) that mean-pools every 4 raw keys, applies RMSNorm + partial NEOX RoPE, scores with `sum_h relu(q_h · k_pool) / sqrt(128)`, and attends sparsely to the **top 512 blocks (`top_k = 2048` tokens)** plus the incomplete tail.
3. **Layer-1 Per-Layer Embedding (PLE) N-Gram Table**:
   - On Layer 1 only, Qwen4 hashes the current token's n-grams (`ngram_size = 3`, 16 heads × 128 dims = 2048) via 64-bit XOR hashing (with EOS reset on token `248044`), fetches 16 rows out of the **11.52 GB** `IQ4_NL` table on disk, applies signed-sqrt sigmoid gating, and runs a **dilated causal depthwise Conv1d** (`k = 4, d = 3, history = 9`).
4. **Fine-Grained MoE + Shared Expert**:
   - Softmax top-K routed MoE (`256` experts/layer, `10,240` trunk experts total) + sigmoid-gated shared expert.
5. **In-File 4-Stream HC MTP Drafter (`blk.40`)**:
   - `block_count = 41`, `nextn_predict_layers = 1`: a built-in Multi-Token Prediction block operating on the full 4-stream `8192`-wide hidden state (`nextn.hnorm` + `nextn.hc_head_*`).

---

## 3. Building `Qwen4Exp` Natively in PolyStrata

Rather than modifying existing architectures or converting GGUFs into custom pack files, we implemented `Qwen4Exp` as a clean, opt-in subclass of `strata::poly::Engine`:

- **New files**: `qwen4exp_kernels.hpp`, `qwen4exp.cu`, `qwen4exp.hpp`, `qwen4exp.cpp`, and `qwen4exp_test.cu`.
- **Core hooks (100% opt-in, zero regressions on Inkling 2 / Qwen3.5)**:
  - Opt-in `bool sigmoid_gate = false` on GDN kernels (`gdn_out_sigmoid_kernel`).
  - `has_output_norm()`, `--ple-gguf`, `--no-ple`, and split-shard file-offset lookup (`Shards::path_of` / `file_offset`).
  - `draft_h_width()`, `capture_draft_h()`, and virtual `draft_rows()` for 4-stream HC MTP.
  - Added `"qwen4": QWEN35_PATTERN` to `strata_tokenizer.py` and registered `"qwen4exp"` in `terminal/serve/models.py`.
- **Zero-RAM-Blowup `PleStore`**:
  - Mapping an 11.52 GB embedding table into a 14 GB laptop would immediately thrash swap. Instead, `PleStore` uses direct POSIX `pread()` into Shard 2 backed by a bounded **65,536-row RAM cache** (~32 MB!).
- **Verification**:
  - Every custom CUDA kernel (HC, GDN sigmoid, PLE conv1d, QSA 4-pass radix top-K, sparse GQA for FP16 & Q8_0) was verified against FP64 CPU references (`< 1e-5` error).
  - A full synthetic 2-shard split-GGUF end-to-end test verified prompt vs. decode (`diff=0.000000`), CUDA graphs (`diff=0.000000`), checkpoint save/load (`diff=0.000000`), and MTP `window()` + `keep()` (`diff=0.000000`).
  - **`compute-sanitizer --tool memcheck`** caught one subtle double-free in `~Qwen4Exp()` (since `Engine::dmalloc()` already owns device pointers) and then passed with **`ERROR SUMMARY: 0 errors`**.

### First Real-Model Sanity Check
With both GGUF shards in place, the model loaded in **4.7–10.9 s**, retrieved `"The capital of France is Paris."` with `99.98%` top-1 confidence (confirming `--no-ple` measurably degraded probabilities), and hit **100% needle-in-a-haystack recall (`COBALT-7492-ORION`)** all the way out to **63,939 tokens (full 64K context)**.

The catch? Initial decode speed was just **3.44–3.74 tok/s**. Time to optimize.

---

## 4. The Optimization Journey (Step by Step)

```mermaid
flowchart LR
    A["Initial Port<br/>3.44 tok/s"] --> B["VRAM Lending +<br/>GQA Sparse Kernel<br/>6.26 tok/s"]
    B --> C["39/40 CUDA Graphs +<br/>Compact idx_raw Ring<br/>9.75 tok/s"]
    C --> D["Parallel/Async PLE +<br/>4-Stream HC MTP<br/>518 tok/s prefill<br/>90.5% MTP accept"]
    D --> E["GPU --cache-bias +<br/>GPU Doorbell bells()<br/>19.74 tok/s"]
    E --> F["8 GB Free RAM +<br/>P-Core Pinning 0-7<br/>34.79 - 42.30 tok/s"]
```

### Optimization 1: Prompt-to-Expert VRAM Lending + GQA Sparse Prefill (`3.44 → 6.26 tok/s`)
- **Problem**: Prompt scratch buffers sat idle in VRAM during decode, starving the MoE expert cache. Meanwhile, the initial QSA sparse attention kernel loaded each KV head 8 separate times for its 8 GQA query heads.
- **Fix**:
  1. Enabled `scratch_layouts() = true` and moved `idx_sel_`/`idx_cnt_` into `fbuf()`, lending **~300+ MiB** of VRAM back to the routed expert cache during decode.
  2. Bounded dense QSA `score_` scratch to `dense_ctx = min(max_context, idx_top_k + idx_kpool) = 2052` instead of `65,536`.
  3. Wrote `q4_qsa_attend_sparse_gqa_kernel<kQ8>` to share a single shared-memory K/V load across all 8 query heads per KV head during prefill (**8× fewer KV reads**).
- **Result**: VRAM expert hit rate rose `62.4% → 66.4%`, decode jumped **`3.44 → 6.26 tok/s` (+82%)**, and 16K prefill jumped `398.4 → 442.3 tok/s` (**3.31× faster** than `llama.cpp`).

### Optimization 2: 39/40 CUDA Graphs + Compact `idx_raw` Ring (`6.26 → 9.75 tok/s`)
- **Problem**: All 10 QSA layers ran outside CUDA graphs (because sequence length was passed as a host scalar), and 10 per-layer `[max_context, 128]` `idx_raw` buffers burned **~160 MiB of VRAM at 64K** (and would burn **2.5 GB at 1M**!).
- **Fix**:
  1. Threaded device `at_` and `room(n)` into `q4_qsa_score_select`, unlocking `L.fixed = !B.has_ple` — **39 out of 40 layers now run inside CUDA graphs**!
  2. Replaced all 10 per-layer `idx_raw` VMM buffers with **one 2.5 MiB shared `idx_raw_ring_`** and packed all 10 `idx_pool` arrays into a single shared VMM allocation (`idx_pool_rs_`).
- **Result**: VRAM expert hit rate hit **70.9%**, and decode peaked at **`9.75 tok/s`** — our first time beating upstream `llama.cpp` (`8.40 tok/s`) on decode while crushing it **5× on prefill**!
- **Bonus tuning catch**: We discovered that default `--window 8` equals `kStageRows (8)`, which silently disabled `two_scratch_` (`lend_prompt()`) and tanked decode to `3.23 tok/s`! Using `--window 1` (or `4` with MTP), `--threads 8` (P-cores only, avoiding E-core barrier stalls), and `--vram-reserve-mib 512` (preventing CUDA driver paging) recovered the full speedup.

### Optimization 3: Parallel & Async `PleStore` (`16K prefill: 442 → 518.7 tok/s`)
- **Problem**: A 512-token prefill batch performs `512 × 16 = 8,192` `pread()` + `IQ4_NL` dequants serially on one thread.
- **Fix**:
  1. Partitioned `PleStore`'s cache into **16 disjoint, lock-free per-head slices** (`4,096` slots/head) and parallelized `n >= 4` batches across all 8 worker threads (`on_threads`).
  2. Upgraded `h_ple_emb_` to **pinned host memory** (`hmalloc`, 4 MiB) for async DMA.
  3. Added a reusable background thread triggered during `prefetch_layer(0, n)` so Layer-1 PLE gathers overlap **100%** with Layer-0 GPU execution.
- **Result**: 16K prefill surged to **`518.7 tok/s`** (**+30.2%** over our initial port, **3.88× faster** than `llama.cpp`'s `133.5 tok/s`).

### Optimization 4: In-File 4-Stream HC MTP (`blk.40`) Speculative Drafting
- **Problem**: Autoregressive decode runs 40 layers for every single token, even when the next 3 tokens are predictable.
- **Fix**: Implemented `q4_mtp_eh_concat` and full 4-stream HC MTP support (`load_drafter()`, `capture_draft_h()`, `mtp_input()`, `draft_rows()`, `draft_step()`, `guess_vocab() = 131072`).
- **Result**: Lossless MTP hit **85.4%–90.5% (`38/42`) acceptance** on 4K prompts and boosted Python coding decode by **+42.8%** (`3.74 → 5.34 tok/s`).

---

## 5. The Breakthrough: Diagnosing the "10 tok/s Wall"

At this point we saw a Reddit benchmark running Qwen4-35B-A3B on a V100 32 GB + Xeon + 32 GB RAM at **34–41 tok/s** with only 3.4–7.4 GB of VRAM. Why was our RTX 4050 stuck below 10 tok/s?

Running `/usr/bin/time -v` exposed the smoking gun immediately:
- **37,084 major SSD page faults** per run (`strata-poly` Max RSS: 6.07 GiB; `llama.cpp`: 35,891 major faults, 6.86 GiB RSS).
- On a 14 GB laptop with browser/desktop apps running, only 2.5–5.5 GB of RAM was free for **7.3–8.2 GB of off-VRAM CPU experts**.
- Pure GPU execution was only **~25 ms/token (~40 tok/s ceiling)** — meaning **the 30% of experts missing VRAM were eating ~75% of total wall time** via SSD page faults + CPU `IQ2_XS` codebook lookups!

### The Two-Part Software Fix: GPU `--cache-bias` + GPU Doorbell (`bells()`)
Instead of trying to make SSD misses faster, we cut them by **8×** and eliminated host-GPU routing syncs:
1. **Wired `--cache-bias` into `qwen4exp`**: Added a small logit bias (`0.5`–`1.0`) toward experts already resident in VRAM while keeping expert weights strictly unbiased. VRAM expert hit rate jumped from **64.8% → 88.4% (`cb=0.5`) / 95.5% (`cb=1.0`)**.
2. **GPU-side routing + GPU Doorbell (`bells() = true`)**: Implemented `slots_moved()` + `cache_b_` in `Qwen4Exp::route_card()` and enabled PolyStrata's GPU doorbell (`bells() = true`), letting the RTX 4050 route on-GPU and only ring the CPU when an expert actually misses VRAM.
3. **Bounded RAM pool (`--ram-experts-mib`)**: Replaced `-1` (OS swap thrashing) with an explicit RAM budget, activating PolyStrata's own LRU + `pool_ahead()` SSD→RAM predictive prefetching and cutting major page faults in half.

**Result (even under tight RAM)**: Decode exploded from **5.68 tok/s → 19.74 tok/s** (**3.5× faster** than baseline, **2.35× faster** than `llama.cpp`)!

*Note on quality*: Checking decoded outputs revealed that `--cache-bias 0.5` preserved **100% exact needle recall (`COBALT-7492-ORION`)**, whereas `--cache-bias 1.0` stayed fluent on summaries but skipped the opening needle — making **`0.5`** our daily-driver sweet spot.

---

## 6. Unleashing 34.8 – 42.3 tok/s (and Scaling to 128K Context)

Once we freed ~8 GB of system RAM (0 B swap used) and pinned worker threads strictly to the 4 Intel P-cores (`taskset -c 0-7`), CPU expert wait collapsed to **0.0–0.1 ms/token** and the RTX 4050 flew:

### Head-to-Head Summary (64K Context, `q8_0` KV, `p4k_gen`: 4,041 tok → 64 tok)

| Engine / Config | Load | 4K Prefill | Decode | VRAM Experts | MTP Accept |
|---|---|---|---|---|---|
| **Upstream `llama.cpp` (`a4e5552`)** (`--fit on -fitt 512`) | 11.3–57.7 s | 70.3 tok/s | 8.40 tok/s | 6–7/40 layers | — |
| **PolyStrata initial port** (`--window 1`) | 10.9 s | 332.3 tok/s | 3.44 tok/s | 58.1% | — |
| **PolyStrata + CUDA Graphs + Compact Ring** (`cb=0`) | 7.3 s | 365.7 tok/s | 9.75 tok/s | 70.9% | — |
| **PolyStrata + `cb=0.5` + MTP + P-cores (8 GB free RAM)** | **4.8 s** | **585.1 tok/s** | **34.79 tok/s** | 85.7% | **89.7% (`35/39`)** |
| **PolyStrata + `cb=1.0` + MTP + P-cores (8 GB free RAM)** | **4.4 s** | **623.6 tok/s** | **42.30 tok/s** | 94.7% | **83.3% (`35/42`)** |

- **7.4× faster** than our initial baseline.
- **5.0× faster** than `llama.cpp` on decode and **8.9× faster** on prefill.
- Matches and beats the **V100 32 GB + Xeon + 32 GB RAM** benchmark (**34–41 tok/s**) on a **6 GB RTX 4050 laptop**.

### 128K Context (`131,072`) RAM Budget Sweep (`cb=0.5`, Exact Needle Recall, MTP, P-Cores `0-7`)

Because Qwen4 only has 10 QSA layers (2 KV heads each) and `q8_0` VMM KV paging, **128K context fits comfortably inside 6 GB VRAM** (`1,810` experts still resident in 1.7 GB VRAM):

| `--ram-experts-mib` | Load | Prefill | Decode | MTP Accept | Max RAM (RSS) | Major SSD Faults |
|---|---|---|---|---|---|---|
| **6000 MiB** | 4.5 s | 588.9 tok/s | 21.18 tok/s | 85.3% (`29/34`) | 6.10 GiB | 18,064 |
| **6500 MiB** | 2.3 s | 639.8 tok/s | **26.60 tok/s** | 85.0% (`34/40`) | **6.78 GiB** | **3,515** |
| **7000 MiB** | 2.5 s | 580.3 tok/s | 25.13 tok/s | 91.7% (`33/36`) | 7.04 GiB | 3,938 |
| **7500 MiB** | 2.7 s | 658.8 tok/s | **27.65 tok/s** | 84.6% (`33/39`) | 7.29 GiB | 5,243 |
| **8000 MiB** | **2.1 s** | **671.1 tok/s** | **31.54 tok/s** | **92.7% (`38/41`)** | **7.60 GiB** | 4,329 |

### Real-World Stress Test: 20.5K-Token C++ Coding Task Under Desktop Load
With `--ram-experts-mib 7000` (giving the OS/desktop ~6.5 GB headroom) and the machine deliberately loaded with background apps, we fed Qwen4 the entire **`qwen4exp.cpp` source file (20,501 tokens)** and asked it to write a QSA bounds-validation helper (256 tokens generated at **128K max context**):
- **Load**: **4.8 s**
- **Prefill (`20,501` tokens)**: **`485.1 tok/s`** (42.3 s total)
- **Decode (`256` tokens)**: **`21.59 tok/s`** sustained (11.9 s total)
- **Max RAM (RSS)**: **`7.53 GiB`** (zero crashes, zero OOM, desktop stayed responsive)
- **Quality**: Immediately traced `q4_qsa_pool_blocks` (`idx_kpool_`) → `q4_qsa_score_select` from the 20K file and reasoned accurately about concrete boundary edge cases.

### Zero Regressions on Existing Models
Running Inkling 2 (`Inkling-2-Mini-UD-Q2_K_XL` with BasinKV at 64K context) on the exact same newly built binary hit **`28.67 tok/s`** (`96.1%` VRAM experts, `4.90 GiB` RSS), confirming all changes remained strictly opt-in.

---

## 7. Lessons & Dead Ends (What *Didn't* Work)

1. **Freezing VRAM experts (`STRATA_FREEZE_EXPERTS=1`) hurt speed by ~2×** (`15.33 → 8.34 tok/s`): PolyStrata's async VRAM expert swapping adapts to each prompt's working set; freezing it forced repeated misses onto the exact same cold disk experts every token.
2. **Don't bolt BasinKV onto Qwen4**: Qwen4 already has native trained sparse attention (QSA, `top_k = 2048`) and only 10 attention layers (~45 MiB KV at 4K context). Adding BasinKV would replace Qwen4's trained indexer and *increase* host RAM usage.
3. **Never let worker threads spill onto Intel E-cores**: Dropping from 10 threads to 8 threads pinned to `taskset -c 0-7` eliminated E-core barrier stalls.
4. **Always check output quality when tuning `--cache-bias`**: `0.5` kept 100% needle retrieval; `1.0` traded occasional needle misses for +20% more speed.

---

## 8. The Final Daily-Driver Config

Merged into `/home/prajwaldwivedi/PolyStrata` with a single P-core-pinned CLI launcher (`strata`, `strata-qwen-4-35B`, `strata-inkling-26B`):

```json
{
  "exe": "/home/prajwaldwivedi/PolyStrata/engine/build/strata-poly",
  "args": [
    "--model", "/mnt/ssd/Models/Qwen4-35B-A3B-UD-IQ2_XS-00001-of-00002.gguf",
    "--max-context", "131072",
    "--kv", "q8_0",
    "--threads", "8",
    "--vram-reserve-mib", "512",
    "--prompt-batch", "512",
    "--window", "4",
    "--tail-skip", "6",
    "--cache-bias", "0.5",
    "--ram-experts-mib", "7000",
    "--expert-profile", "/home/prajwaldwivedi/PolyStrata/qwen4-35b-iq2_xs.profile"
  ]
}
```

Launch with one command:
```bash
strata-qwen-4-35B   # Qwen4-35B-A3B @ 128K context, P-cores 0-7, ~7.5 GiB RAM, 21-35 tok/s
strata              # Inkling 2 @ 128K context (BasinKV), P-cores 0-7, ~29 tok/s
```

Not bad for a 6 GB laptop GPU.
