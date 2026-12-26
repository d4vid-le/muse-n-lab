# Muse-N Lab — Pattern × Loop

A local research lab around **Muse-Glimmer 1.5 30B INT4** (abliterated + de-slopped, `vD`)
and its **DFlash2** drafter. Everything runs on one Apple Silicon Mac; base weights stay
frozen and 4-bit.

**Live lab page:** https://d4vid-le.github.io/muse-n-lab/ (GitHub Pages; repo root redirects
to `/site/`). Repo: https://github.com/d4vid-le/muse-n-lab

**Public repo export:** `site/` (the static lab page, deployable as-is or via GitHub Pages
from `/site`), `docs/` (hypothesis + locked pre-registration + methods), `evals/`, `logs/`
(training JSON), `adapters/` (small trained gate checkpoint), and `experiments/` + `scripts/`
(code). Model weights (~20 GB) are **not** in the repo. The working lab folder has the same
layout plus `models/`, raw stdout logs and build screenshots.

- **Thesis:** Muse has no n-gram / Engram memory. Give it a hash n-gram pattern table and a
  between-pass recurrence bridge over 16 middle layers (plus a pass-aware DFlash2 and
  Splash vision) and test whether "pattern memory × recurrence" cuts thinking tokens on
  structured work at non-inferior accuracy.
- **Website:** `site/index.html` — plain static HTML/CSS/JS, zero external requests, zero
  trackers. Drop the `site/` folder into any static host (Netlify Drop etc.) or open
  locally. Data lives in `site/data/lab-data.js`, compiled from `data/lab.json` + `evals/`
  + `logs/` by `scripts/compile_results.py`.
- **Pre-registration:** `docs/PREREGISTRATION.md` (locked 2026-12-25, v1.0; SHA-256 shown on
  the site). Hypothesis & falsifiers: `docs/HYPOTHESIS.md`.

## Status snapshot (2026-12-25)

- **Baseline, incumbent vD:** MMLU-100 (5-shot, logit-scored) **85/100**; CMMLU-150 **99/150
  (66.0%)**; reproduces the Dec-20 generation-based 85/100 exactly.
- **Tier-0 frozen loops (no training):** L16–31 ×2 and L12–27 ×2 → **350/350 identical
  predictions** to vD across MMLU-100 and CMMLU-150. Untrained looping is a no-op on
  knowledge MCQs.
- **MuseRecurrence v0 (trained):** 2.7M-param zero-init rank-136 InputGate, band L16–31, T=2,
  180 SFT steps on GSM8K-train traces (3.06 s/step on an M5 Pro). Identity at init
  `0.000e+00`. Held-out trace NLL **1.1739 → 0.7436 (−36.7%)** at T=2. Gate-scored MMLU-100
  and CMMLU-150 at T=2 and T=3: **500/500 predictions identical to vD** (no knowledge-MCQ
  movement). Primary P1 (structured agentic/code work) and P2 (fixed-budget reasoning) are
  still unmeasured — no promotion decision yet.
- **Muse-Engram v1 (trained):** 37.0M trainable params (hash n-gram table 4 heads × 2^18
  rows × 32d + four zero-init rank-64 read gates at layer sites 0/11/19/27), base frozen,
  120 SFT steps (1.81 s/step). Init identity `0.000e+00`. Held-out trace NLL **1.1739 →
  0.7417 (−36.8%)** at T=1 with zero extra layer visits — matching the loop bridge's loss
  gain without any loop. **But knowledge guardrail fails:** MMLU-100 85→72 (−13 pp), CMMLU-150
  66→38.7 (−27.3 pp) → **rejected in current form** under G1; redesign queued (general-text
  mix, smaller gates, S2 domain-vs-general NLL). Adapter (148 MB fp32) stays local (GitHub
  100 MB limit).
- **Muse-Engram v2a (safer recipe, HOLD):** sites 0/11, rank 32, gate cap 0.1, lr 5e-4, 50%
  WikiText-2 general-text mix, 120 steps. Held-out domain NLL **−30.7%** (1.1739→0.8131),
  general WikiText NLL **−3.6%** (2.5168→2.4261); MMLU-100 **83/100** (85→83, −2.0 pp) and
  CMMLU-150 **101/150** (66→67.3%, +1.3 pp). Guardrail G1 (Δ ≥ −1.5 pp each) passes CMMLU
  but MMLU misses by 0.5 pp → **HOLD**, not promoted. Adapter (137 MB fp32) stays local.
- **Muse-Engram v2b (lightest recipe) — ACTIVE, replicated on 2 seeds (proxy S2):** sites
  0/11, rank 16, gate cap 0.05, lr 3e-4, 65% WikiText-2 general mix, 100 steps. Seed 0:
  domain NLL **−8.2%** (1.1739→1.0779), general **−1.9%** (2.5168→2.4680); MMLU-100
  **85/100**, CMMLU-150 **100/150** (+0.7 pp). Seed 1 (`muse_engram_v2b_rep1`): domain
  **−8.59%** (1.1295→1.0324, its shuffled held-out slice 1,319 tok), general **−1.76%**
  (2.5168→2.4725), MMLU 85/100, CMMLU 100/150. Both pass proxy S2 + G1. **Caveat:** proxy
  NLL uses 1,174–1,319 domain / 2,040 general tokens vs the pre-registered **1M-token** S2
  suite (pending; repeated-text NLL not yet measured). Adapter stays local.
- **P1 structured-work pilot in progress:** frozen Agentic State Planner (80 items, hash
  `2dcddef3…`) built; cached looped-generation harness verified bit-exact; first-16 pilot
  **pilot result (first 16 of 80, greedy, 1 seed):** A1 vD 15/16, think mean 218.1; A3
  gate T=2 15/16, mean 157.2 (ratio 0.721); A4 gate T=3 **16/16, mean 146.9 (ratio 0.673 ≤
  0.70 target)**, 0 forced caps. Encouraging but **not a promotion** — n=16, greedy, the
  accuracy delta is one item; full 80 × 3 seeds and BFCL/HumanEvalFix still required.
  HumanEvalPack Python (164 rows, hash `8c10bb7e…`) frozen; BFCL-lite-120 built; HumanEvalFix
  harness self-tested (canonical 164/164, buggy 0/164).
- **P1 State Planner full-80 (greedy, 1 seed) — HOLD:** A1 vD **79/80 (98.75%)**, think mean
  177.7; A3 gate T=2 **77/80 (96.25%, −2.5 pp; CI [−7.50, +2.50] pp)** mean 147.4 (ratio 0.830,
  CI [0.756, 0.913]); A4 gate T=3 **78/80 (97.5%, −1.25 pp; CI [−6.25, +2.50] pp)** mean 145.9
  (**ratio 0.821, CI [0.750, 0.902]** — misses the ≤0.70 target and the accuracy CI lower bound
  fails non-inferiority > −2.0 pp). The pilot-16 result was optimistic; full suite shows ~18%
  fewer think tokens for A4, so P1 is not met. **HOLD / PARTIAL**; 3-seed replication and
  bridge tuning pending; BFCL full-120 and HumanEvalFix full-164 results below.
- **Bridge v1 (InputGate + boundary mixers, A4b) — REJECTED:** same held-out NLL (−36.5%/−36.6%)
  and MMLU 85/100, but on the planner it writes the JSON plan in the reasoning channel and
  ends without a user-channel answer (0/16). v0 stays the HOLD incumbent; BFCL-lite-120 pilot
  running next.
- **BFCL-lite pilot20 — strong P1 signal (pilot, 1 seed):** A1 vD **20/20**, think mean **72.8**;
  A4 gate T=3 **20/20**, think mean **20.4** — **ratio 0.280 (−72% reasoning-channel tokens)**,
  gen mean 64.2 vs 111.9. 8/20 A4 answers used Muse's native tool-call channel
  (`to=<tool><|message|>{args}`), all verified; harness extended to parse it (first pass
  mis-scored A4 12/20). Full-120 greedy done (below); 3 sampling seeds pending.
- **BFCL-lite full-120 — passes both P1 conditions on the full suite (greedy, 1 seed):**
  A1 vD **120/120**, think mean **73.7**; A4 gate T=3 **120/120**, think mean **23.5** —
  **ratio 0.318 (95% CI 0.299–0.341)**, gen mean 68.9 vs 114.7, 0 forced; 44/120 answers in
  Muse's native tool-call channel (all verified). Accuracy diff 0.00 pp (CI [0.00, 0.00]).
  119/120 items shorter. Lab log has the nullable nuance: State Planner full-80 still HOLD
  (ratio 0.821, non-inferiority CI lower −6.25 pp); 3 sampling seeds pending; HumanEvalFix full-164 result below. Informational pooled planner+BFCL (n=200): ratio 0.628, acc 99.5% vs 99.0% (no
  pre-specified pooling rule).
- **BFCL-lite full-120 × 3 sampling seeds (avg@3) — HOLD / PARTIAL:** pre-registered protocol
  temp 1.0 / top_p 0.95 / top_k 64, seeds 0/1/2. A1 **100%** all seeds (think μ **52.7**);
  A4 **98.33%** avg (119/120, 117/120, 118/120; think μ **24.3**) — accuracy diff **−1.67 pp,
  95% CI [−3.06, −0.56] → non-inferiority fails**; think ratio **0.461 (CI 0.420–0.504)** →
  ≤0.70 passes. 6 A4 tool-call errors / 360 generations (A1 0). Direction right, accuracy CI
  crosses the −2 pp threshold → HOLD/PARTIAL; the single-seed greedy pass (120/120, ratio
  0.318) was optimistic. HumanEvalFix + State Planner 3-seed suites pending.
- **HumanEvalFix pilot8 — encouraging (pilot, 1 seed):** A1 vD **8/8**, think mean **72.1**;
  A4 gate T=3 **8/8**, think mean **40.2** — **ratio 0.558 (−44%)**, gen mean 197.8 vs 229.6.
  Extraction bug fixed (was dropping import lines; canonical extraction self-test 164/164) and
  both arms re-run. Full-164 greedy done below; 3 sampling seeds pending.
- **HumanEvalFix full-164 — HOLD / PARTIAL (greedy, 1 seed):** A1 vD **155/164 (94.51%)**,
  think mean **118.5**; A4 gate T=3 **157/164 (95.73%)**, think mean **84.2** — accuracy diff
  **+1.22 pp (95% CI −1.83..+4.27)** → non-inferiority passes; think mean ratio **0.711**
  (95% CI **0.647–0.776**, median ratio 0.659) → **misses the ≤0.70 point target by 0.011**
  (CI crosses the threshold). Strict pre-registered forced-as-wrong metric: A4 152/164
  (92.68%) vs A1 147/164 (89.63%), +3.05 pp (CI −0.61..+6.71) → NI passes too. 129/164
  items shorter; forced caps 7 vs 11. → HOLD / PARTIAL (fresh-seed replication allowed;
  3 sampling seeds pending). Pilot8's 0.558 was optimistic.
- **P1 after all three full greedy suites — not met, not promoted:** BFCL-120 **PASS**
  (ratio 0.318, acc diff 0.00 pp); HumanEvalFix-164 **HOLD/PARTIAL** (ratio 0.711, NI pass);
  State Planner-80 **FAIL** (ratio 0.821, NI CI lower −6.25 pp). Per-suite reporting only
  (no across-suite pooling rule pre-specified). 3 sampling seeds (temp 1.0 / top_p 0.95 /
  top_k 64) are the next pre-registered requirement; summary recomputable via
  `scripts/analyze_p1.py` → `data/p1_summary.json`.
- **Engram v2b seed-1 replication — replicated (proxy S2, 2 seeds):** domain NLL
  1.1295→1.0324 (−8.59%, 1,319 tok), general 2.5168→2.4725 (−1.76%), MMLU 85/100 (unchanged),
  CMMLU 100/150 (+0.7 pp) — matches seed 0 (see above). Still 1M-token S2 suite pending.
- **A6 loop × Engram 2×2 — NEGATIVE (rejected as a combination):** proxy S2 NLL cells
  A1 1.1739 / A4 0.7471 / A5c 1.0779 / A6 0.7496 (domain, 1,174 tok); difference-in-differences
  **+0.0985 nats (CI 0.0788–0.1253)** → sub-additive; with the loop Engram adds ~nothing on
  domain (+0.0024) though it still helps general text (−0.0288). Combined arm **MMLU-100
  77/100 (−8.0 pp → G1 fail)**; CMMLU 98/150 (65.3%). Engram v2b alone stays ACTIVE on its
  proxy S2 + G1 (caveat: 1,174/2,040 tokens, **1M-token S2 suite pending**; seed-1 replication
  done above; full-164 HumanEvalFix done above).
- **Splash vision fixed:** Splash 1.9.2 serves images with the vD MLX target + Meta packed
  INT4 assistant draft. Composite test card passed (blue square, red circle, inverted green
  triangle, `ALPHA-7`, caption; HTTP 200, 3.08 s). Wrapper `~/.local/bin/splash` backed up
  and patched for `-muse`.
- **Next:** P1 3 sampling seeds (temp 1.0 / top_p 0.95 / top_k 64; seeds 0/1/2), P2 reasoning
  suites (AIME 2024+2025, MATH-500 L5, GPQA-Diamond — data to freeze), DFlash2 pass-aware
  acceptance (S3), Engram 1M-token S2 suite, relay-LoRA (A7).

## Layout

```
muse-n-lab/
├── site/                     static lab page (deploy this folder)
│   ├── index.html
│   ├── assets/               style.css · app.js · mark.svg · hero.svg
│   └── data/lab-data.js      generated — do not hand-edit
├── docs/                     HYPOTHESIS.md · PREREGISTRATION.md · manifests
├── data/                     lab.json (narrative source) · gsm8k_train.jsonl
├── scripts/compile_results.py
├── experiments/              muse_n_tools.py · eval_mc.py · train_bridge.py · run_tier0.sh
├── models/Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp/
│   ├── Muse-Glimmer-1.5-30B-INT4-MLX-abliterated/   target (vD, text tower used here)
│   ├── Muse-Glimmer-1.5-30B-DFlash2-MLX-4bit/       DFlash2 draft
│   └── Muse-Glimmer-1.5-30B-INT4-assistant-MLX/     assistant draft
├── adapters/                 trained bridge checkpoints + adapter_config.json
├── evals/                    raw evaluation JSONs (one per run)
└── logs/                     raw run logs + training logs
```

## Run things

Use oMLX's bundled Python 3.11 (has MLX 0.32.5, mlx_lm 0.32.3.dev8, mlx_vlm):

```bash
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1

# multiple-choice logit-scored eval (baseline or looped)
$PY experiments/eval_mc.py --dataset mmlu --n 100 --seed 0 --passes 1 --label vD_T1_mmlu100 --out evals/vD_T1_mmlu100.json
$PY experiments/eval_mc.py --dataset mmlu --n 100 --seed 0 --band 16 32 --passes 2 --label vD_loop16_31_T2_mmlu100 --out evals/vD_loop16_31_T2_mmlu100.json

# MuseRecurrence v0 (InputGate) SFT pilot on GSM8K train
$PY experiments/train_bridge.py --steps 60 --passes 2 --band 16 32 --rank 136

# recompile the site data after new evals / training logs
python3 scripts/compile_results.py
```

## Rules

1. Pre-register before running; record every change in `docs/preregistration-changelog.md`.
2. Holdout is scored once per candidate; tuning only on dev/tuning.
3. Every number on the page traces to a file under `evals/`, `logs/` or `adapters/`.
4. Report every arm, including ties, failures and rejected ideas.
5. No tokens, keys, or personal paths in `site/`. Website assets are generated locally.
6. Base model bundle is treated as read-only; adapters are separate files.

## Provenance

- vD base hashes: `docs/manifest_muse_vD_final.txt` (abliteration-lab, 2026-12-20).
- Model bundle moved from `hub/Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp`
  to `muse-n-lab/models/` on 2026-12-25 before any training.
- Lab opened 2026-12-25. All results before that date are labelled "pre-lab (Dec 20)".
