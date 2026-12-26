# Muse-N — Experiment Methods & Runbook

This document records exactly what each experiment does, so any number on the lab page can
be traced to code, data, settings and raw outputs.

## Environment

- Model bundle (moved here 2026-12-25):
  `models/Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp/`
  - target / vD: `Muse-Glimmer-1.5-30B-INT4-MLX-abliterated` (INT4 QAT, affine 4-bit g64, text tower; vision tower mixed INT4/INT8 affine g32 untouched)
  - draft: `Muse-Glimmer-1.5-30B-DFlash2-MLX-4bit` (5 layers; target layers 1, 13, 25, 37, 49; block 16)
  - assistant draft: `Muse-Glimmer-1.5-30B-INT4-assistant-MLX`
- Runtime: oMLX's bundled Python 3.11
  (`/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11`) with
  `PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages`
  → MLX 0.32.5, mlx_lm 0.32.3.dev8, mlx_vlm (DFlash2), transformers 5.x.
- Env: `HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1`; local model loads in ~2–4 s.
- Hardware: Apple Silicon M5 Pro, 64 GB unified memory, macOS.

## E0 — Baseline & harness validation

**Question.** Are logit-scored direct-answer multiple-choice evals consistent with the
Dec-20 generation-based MMLU check? What is vD's CMMLU baseline?

**Method.**
- `experiments/eval_mc.py` builds prompts via Muse chat template with
  `reasoning_effort=low` plus the direct-answer header ` to=user<|message|>` (no visible
  thinking), one forward pass per item, batch 1, scoring `max(logit)` over the letter token
  ids of A/B/C/D (BOS id excluded). No cache; temperature irrelevant.
- **MMLU-100**: exact 5-shot prompt construction and seed-0 sample from
  `abliteration-lab/muse/scripts/mmlu_check.py` (oMLX eval data `mmlu_test.jsonl` /
  `mmlu_dev.jsonl`). 100 items, prompt tokens min/med/max 423/662/1879.
- **CMMLU-150**: 0-shot, `cmmlu_test.jsonl`, `random.Random(0).sample(..., 150)`, choices
  A–D, prompt tokens min/med/max 196/226/348.
- Each run writes `evals/<label>.json` with per-item predictions, correctness, subject,
  answers, elapsed seconds.

**Measured.**
| run | arm | result | time | source |
|---|---|---|---|---|
| vD T=1 MMLU-100 | A1 | 85/100 = 85.0% | 298.4 s | `evals/vD_T1_mmlu100.json` |
| vD T=1 CMMLU-150 | A1 | 99/150 = 66.0% | 147.9 s | `evals/vD_T1_cmmlu150.json` |

MMLU-100 reproduces the Dec-20 generation-based vD score (85/100) exactly. Dec-20 stock
score: 83/100 (`mmlu_check_vD.json`).

## E2 — Tier-0 frozen loop control (no training)

**Question.** What does a raw weight-tied second pass over L16–31 do with zero learned
parameters?

**Method.** `experiments/muse_n_tools.py::looped_forward(model, ids, band=(16,32),
passes=2, gate=None)`: run layers 0–15 once; run the band L16–31 with the same weights,
feeding pass-1 band output straight back for pass 2; run layers 32–51 once; final norm +
head. No cache; causal / sliding-window masks identical across passes (sequence shorter
than the 2048 window in these evals). 68 layer visits per token (+30.8%).

**Arms run (background `experiments/run_tier0.sh`).**
- `vD_loop16_31_T2_mmlu100` — band L16–31 ×2, MMLU-100 → **85/100 (85.0%)**, 100/100
  predictions identical to A1, 0 gained, 0 lost, 230.5 s.
- `vD_loop16_31_T2_cmmlu150` — band L16–31 ×2, CMMLU-150 → **99/150 (66.0%)**, 150/150
  predictions identical to A1, 126.9 s.
- `vD_loop12_27_T2_mmlu100` — alternative 5-motif band (L12–27, 72 visits) → **85/100
  (85.0%)**, 100/100 predictions identical to A1, 296.4 s.

**Read.** The untrained loop is a no-op on knowledge MCQs: 350/350 identical predictions and
the same accuracy across all three Tier-0 runs (MMLU-100 ×2 bands, CMMLU-150). Any gain from
here is attributable to the trained gates.

## E1 — MuseRecurrence v0 (InputGate SFT pilot)

**Question.** Can a small zero-initialised input gate teach frozen 4-bit Muse to use a second
(or third) pass over L16–31?

**Architecture.** `experiments/muse_n_tools.py::LoopGate` (2.7M params):
- pass 1 input = `h_in` (hidden after layer 15)
- pass p≥2 input:
  `h_in + clip(g ⊙ (rms_match(s_prev) − h_in), 0.4·‖h_in‖)` where `s_prev` is the previous
  band output, `rms_match` rescales it to `h_in`'s RMS, and
  `g = W2(tanh(W1([norm(h_in); norm(s_hat)])))` with `W1: 13312→136`, `W2: 136→6656`
  (bias yes), `W2` zero-initialised. At init the correction is exactly zero.
  (Post-Training Loops, arXiv:2612.36244; Looped-Qwen4 v2.2 geometry.)
- Final residual after the last pass goes through the normal coda L32–51.

**Identity check.** Before training: `max|logit T=1 − logit T=2| = 0.000e+00` on an eval
example; held-out T=1 NLL 1.1739 == T=2 NLL 1.1739 (1,174 target tokens).

**Data.** GSM8K train (`data/gsm8k_train.jsonl`, 7,473 rows from openai/grade-school-math),
calculator annotations stripped, ending `#### N<|eot|>`. Prompt = direct-answer channel
("Solve … step by step. Put the final answer after ####." + question). Usable rows 7,469
(target tokens mean 77.0, p95 146; prompt mean 228.2 tokens); deterministic shuffle seed 0;
first 512 rows train, last 200 rows held-out eval pool (disjoint). Loss: token-level CE on
target tokens only (B=1, no padding).

**Optimisation.** AdamW lr 1e-3, betas (0.9, 0.98), weight decay 0, 180 steps (one row per
step; step 1 = shuffled row 1), band L16–31, T=2, rank 136. Checkpoints every 30 steps to
`adapters/muse_recurrence_v0/` (gate.safetensors + adapter_config.json); logs to
`logs/train_muse_recurrence_v0.stdout.log` and `logs/muse_recurrence_v0_train.json`.
Smoke (2 steps) verified ~4.4 s/step: `adapters/muse_recurrence_v0_smoke/`.

**Post-training evaluation.** Same script evaluates held-out NLL on 16 rows at T=1, T=2, T=3
(teacher-forced, 1,174 target tokens). After that, `experiments/run_bridge_evals.sh` scores
MMLU-100 and CMMLU-150 with the trained gate at T=2 (arm A3) and T=3 (arm A4) using
`eval_mc.py --gate`.

**Results (2026-12-25).**
- Training: 180 steps in 550.6 s (3.06 s/step); final train loss 0.5384; ||w2|| = 15.0.
- Held-out GSM8K-trace NLL (16 rows, 1,174 target tokens): T=1 **1.1739**; T=2 (trained gate)
  **0.7436** (Δ −0.4303, −36.7%); T=3 **0.7471** (Δ −0.4268, −36.4%).
- MMLU-100: A3 T=2 **85/100 (85.0%)**, 100/100 predictions identical to vD, 177.3 s;
  A4 T=3 **85/100 (85.0%)**, 100/100 identical, 177.2 s.
- CMMLU-150: A3 T=2 **99/150 (66.0%)**, 150/150 identical, 79.1 s; A4 T=3 **99/150 (66.0%)**,
  150/150 identical, 79.0 s.
- Reading: zero-gate identity 0.000e+00; held-out loss on the training distribution falls
  strongly, but knowledge-MCQ predictions do not move at all (500/500 identical across A3/A4).
  P1 (structured agentic/code work) and P2 (fixed-budget reasoning) remain unmeasured, so no
  promotion decision yet. Timing includes GPU contention; not used for speed claims.

## E3 — Muse-Engram v1 (hash n-gram graft, scaffold implemented)

**Code.** `experiments/engram_muse.py` + `experiments/train_engram.py`.
- `MuseEngram`: shared embedding table `[heads·rows, dim]` (default 4 × 2^18 × 32 = 33.5M
  params, float32), per-head orders [2,3,2,3], odd polynomial hash coefficients per position
  and salt mod rows; `lookup(ids)` returns concatenated head vectors.
- Read sites default `[0, 11, 19, 27]` (0 = after embedding norm, i = before layer i). Each
  site has a zero-initialised bottleneck gate (hidden+engram_dim → 64 → hidden, tanh,
  output zero-init, correction capped at 0.5·rms(h)).
- Init identity by construction; check `max|logit base − logit engram|` printed before
  training. Trainable = table + gates only; base frozen.
- Training objective: same direct-channel GSM8K-train SFT as E1; eval: held-out NLL (new
  text). MMLU via `eval_mc.py --engram adapters/muse_engram_v0` (optional).
- **Smoke (2 steps):** identity 0.000e+00; 1.85 s/step; held-out NLL 1.7553 → 1.5851 on 2
  rows (101 tokens).
- **Pilot v1 (120 steps, 2026-12-25):** 37.02M trainable params (table 4 × 2^18 × 32 =
  33.55M + 4 gates); init identity max|Δlogit| = 0.000e+00; trained 120 steps in 216.7 s
  (1.81 s/step); held-out GSM8K-trace NLL on 16 rows (1,174 target tokens): base **1.1739**
  → engram **0.7417** (Δ −0.4322, **−36.8%**) at T=1 with zero extra layer visits.
  MMLU-100 / CMMLU-150 with the Engram active (`eval_mc.py --engram`) are recorded in
  `evals/A5_engram_T1_*.json`. Adapter (148 MB fp32) stays local in
  `adapters/muse_engram_v0/` because it exceeds GitHub's 100 MB file limit; config and
  training log are published. Caveat: this is held-out in-distribution trace NLL, not yet
  the S2 new-domain/general-text NLL split.
- **Pilot v1 knowledge guardrail (MMLU-100 / CMMLU-150):** A5 Engram active at T=1 gives
  MMLU-100 **72/100 (72.0%)** vs vD 85.0% (−13.0 pp; 178.9 s) and CMMLU-150 **58/150
  (38.7%)** vs vD 66.0% (−27.3 pp; 79.8 s). Guardrail G1 (Δ ≥ −1.5 pp) fails badly →
  **REJECTED in current form** despite the −36.8% held-out NLL gain. The loop bridge (A3/A4)
  did not move knowledge predictions at all. Next Engram iteration: mix general text into
  training, reduce gate capacity/learning rate, fewer/earlier sites, then re-test with the S2
  new-domain vs general-text NLL split.

### Bridge v1 (MuseRecurrence with boundary mixers) — arm A4b

- Motivation: Looped-Qwen4 v2.2 uses an entry bridge plus mixers at the global layers inside the
  band; our v0 (InputGate only) cut full-80 planner think tokens ~18% (ratio 0.821) but missed the
  ≤0.70 target. v1 adds zero-init `BoundaryMixer`s (rank 64, cap 0.25) at L19, L23, L27, L31,
  applied before each global layer on passes ≥ 2 using [current hidden, previous pass exit].
  Params 7.86M total; init identity max|Δlogit| = 0.000e+00.
- Training: `train_bridge.py --bridge v1 --steps 180 --tag muse_recurrence_v1 --mixer-layers 19 23 27 31
  --mixer-rank 64 --mixer-cap 0.25 --passes 2 --band 16 32 --lr 1e-3 --train-size 512` (same data
  split/shuffle as v0). Adapter saved to `adapters/muse_recurrence_v1/` with
  `adapter_config.json` (kind `muse_recurrence_bridge_v1`).
- Evaluations (auto-run by `experiments/run_bridge_v1_evals.sh`): held-out NLL T=1/2/3; planner
  pilot16 T=3 as arm A4b (`evals/A4b_planner_pilot16.json`); MMLU-100 T=3 guardrail
  (`evals/A4b_gate_T3_mmlu100.json`). Full-80 only if it beats v0.
- **Results (2026-12-25):** 180 steps in 318.5 s (1.77 s/step); init identity 0.000e+00.
  Held-out NLL T=1 1.1739 → T=2 **0.7453** (−36.5%), T=3 **0.7438** (−36.6%) ≈ v0. MMLU-100
  T=3 **85/100** unchanged. Planner pilot16 T=3: **0/16** — the model writes the JSON plan
  inside the reasoning/self channel and emits EOS with an empty user-channel answer (T=2
  smoke 0/2, same; cached vs uncached logits identical to 0.000000, so not a decode bug).
  → **REJECTED** for channel-format regression; no gain over v0. v0 stays the HOLD incumbent.

## E4 — DFlash2 pass-aware adapter (planned)

1. Zero-shot: measure acceptance on a fixed 30-prompt suite with looped Muse reading
   last-pass rows at target layers 1/13/25/37/49.
2. If acceptance drops > 3 pp: rank-8–16 LoRA on the 5-layer draft or affine input
   calibration, trained on cached looped hidden states (draft CE). Draft is 1.7 GB.

## E5 — Splash 1.9.2 vision

- Upgraded via brew: 1.9.1 → 1.9.2 (affine-quantized MLX vision towers now serve images).
- Test card: `evals/vision_test_card.png` (720×420; blue square, red circle, green triangle,
  ALPHA-7); script `experiments/splash_vision_test.py` (ephemeral Splash on port 8010, draft =
  Meta packed INT4 assistant, target = our vD MLX folder, no `--language-only`).
- **Result (2026-12-25):** HTTP 200, 3.08 s latency, 570 prompt tokens → 182 completion
  tokens; answer correctly identified blue square top-left, red circle top-right, inverted
  green triangle bottom-left, `ALPHA-7` and the caption. Server ready in 68.9 s while the
  bridge SFT was sharing the GPU (memory-pressure warnings only). One composite card passed;
  three S4 cards pending. Wrapper `~/.local/bin/splash` backed up and patched for `-muse`
  (no `--language-only`, expected input `text, image`).
- Result JSON: `evals/splash_vision_result.json`; server log `logs/splash_vision_server.log`.

### Engram v2a — safer graft (HOLD, near-pass)

- Recipe: sites [0, 11], rank 32, gate cap 0.1, lr 5e-4, 120 steps, 50% WikiText-2 general
  text chunks (256 tok) mixed into the GSM8K-train SFT stream; 34.4M params; identity at init
  0.000e+00; 1.86 s/step.
- Held-out GSM8K-trace NLL: 1.1739 → **0.8131 (−30.7%)**. Held-out WikiText-2 test NLL
  (8 chunks, 2,040 tokens): 2.5168 → **2.4261 (−3.6%)**.
- MMLU-100: **83/100 (83.0%)** vs vD 85.0% → −2.0 pp (0 gained, 2 lost). CMMLU-150:
  **101/150 (67.3%)** vs 66.0% → +1.3 pp (4 gained, 2 lost).
- Guardrail G1 needs Δ ≥ −1.5 pp on each: CMMLU passes, MMLU misses by 0.5 pp → **HOLD**,
  not promoted. Huge improvement over v1 (MMLU −13.0, CMMLU −27.3). Next: single site,
  rank 16, cap 0.05, more general mix.

### Engram v2b — lightest recipe, passes S2 + G1 (ACTIVE, 1 seed)

- Recipe: sites [0, 11], rank 16, gate cap 0.05, lr 3e-4, 65% WikiText-2 general text,
  100 steps on the GSM8K-train + general mix; 34.0M params; init identity 0.000e+00;
  1.59 s/step.
- Held-out GSM8K-trace NLL: 1.1739 → **1.0779 (−8.18%)**. Held-out WikiText-2 test NLL
  (2,040 tokens): 2.5168 → **2.4680 (−1.94%)**.
- MMLU-100: **85/100 (85.0%)** — 0 gained, 0 lost, 99/100 same predictions, 181.8 s.
  CMMLU-150: **100/150 (66.7%)** — +0.7 pp (+2/−1, 146/150 same predictions), 82.1 s.
- Decision: G1 passes on both (Δ 0.0 / +0.7 pp); the proxy S2 thresholds pass (domain NLL ≥ 2%
  better, general NLL regression ≤ +0.5%) → **ACTIVE** on one training seed. **Scope caveat:**
  the NLL check uses 1,174 held-out domain target tokens and 2,040 general tokens (the same
  harness used during training), not the pre-registered **1M-token** held-out suite, and
  repeated-text NLL is not yet measured; those remain pending.
- **Replication seed 1 (2026-12-26):** `muse_engram_v2b_rep1` — same recipe with fresh data
  shuffle, init and hash coefficients (`--seed 1`); 100 steps in 158.8 s (1.59 s/step). Held-out
  proxy NLL: domain **1.1295→1.0324 (−8.59%, 1,319 target tokens on its shuffled held-out
  slice — base NLL differs from seed 0 because the shuffle changes which rows are held out)**;
  general **2.5168→2.4725 (−1.76%, 2,040 tokens)**. MMLU-100 **85/100** (0 gained/0 lost, 99/100
  same preds; 179.9 s), CMMLU-150 **100/150** (+0.7 pp, +2/−1, 146/150 same preds; 79.2 s).
  Replicates seed 0 on proxy S2 + G1 (2 seeds). 1M-token S2 suite + repeated-text NLL pending.
- A6 2×2 outcome (loop T=3 + Engram v2b): **negative interaction — REJECTED as a combination**
  (MMLU 77/100, −8.0 pp, G1 fail; NLL sub-additive). Engram v2b remains a standalone active arm;
  the loop (A4) remains the separate HOLD incumbent for P1.

### A6 — loop × Engram 2×2 interaction (NEGATIVE; rejected as a combination)

- Implementation: `engram_looped_forward` (`experiments/engram_muse.py`) applies Engram at
  sites 0/11 outside the loop band and repeats layers 16–31 T=3 with bridge v0; verified
  passes=1 == `engram_forward` (max diff 0.0) and no-Engram loop == `looped_forward` (max diff 0.0)
  on a small model. Eval script `experiments/eval_engram_loop_interaction.py`; results
  `evals/S2_interaction_nll.json`, `evals/A6_loop_engram_T3_*.json`.
- Proxy S2 NLL (16 held-out GSM8K-trace rows = 1,174 target tokens; 8 WikiText-2 test chunks =
  2,040 tokens):
  | Cell | Domain NLL | Δ vs A1 | General NLL | Δ vs A1 |
  |---|---|---|---|---|
  | A1 vD | 1.1739 | — | 2.5168 | — |
  | A4 loop T=3 | 0.7471 | −36.35% | 2.5151 | −0.07% |
  | A5c Engram v2b | 1.0779 | −8.18% | 2.4680 | −1.94% |
  | A6 loop + Engram | 0.7496 | −36.15% | 2.4863 | −1.21% |
- Difference-in-differences `(A6−A4) − (A5c−A1)` on NLL (10,000 paired item resamples):
  **domain +0.0985 nats, 95% CI [+0.0788, +0.1253]**; **general +0.0200, CI [+0.0170, +0.0246]**
  → strongly **sub-additive**. Conditional effects: Engram effect without loop −0.0960 nats vs
  **with loop +0.0024** (CI [+0.0002, +0.0050], marginally worse); loop effect without table
  −0.4268 vs with table −0.3283. General text: Engram still helps with the loop (−0.0288, CI
  [−0.0395, −0.0197]).
- Knowledge guardrails (logit-scored): **MMLU-100 A6 77/100 (77.0%)** vs vD 85/100 → **−8.0 pp**
  (0 gained, 8 lost, 86/100 same predictions; 285.9 s) → **G1 fails**. CMMLU-150 A6 98/150
  (65.33%) vs vD 99/150 → −0.7 pp (+11/−12, 123/150 same predictions; 133.0 s). Both A4 and
  A5c alone were prediction-identical to vD on MMLU.
- Read: no synergy — the trained loop already captures the held-out trace NLL gain (Engram adds
  ~nothing on top), and stacking the two breaks MMLU. **A6 REJECTED** as a combined arm; do not
  promote a loop+table stack. NLL token-count caveat (1,174 / 2,040 vs 1M pre-registered) applies.

## E6 — Structured-work pilot: Agentic State Planner (P1)

- **Frozen suite:** `data/state_planner_80.jsonl` (80 items, seed 20261225; SHA-256
  `2dcddef3…`). Bins A–D integers; tools `transfer/add/remove/swap`; each item generated
  by 2–4 legal ops; goal differs in ≥ 2 bins; max 5 ops. Verifier
  (`make_state_planner.verify`) simulates any proposed JSON plan and accepts any legal plan
  ending at the goal. Prompt in `make_state_planner.prompt_for`; reply = JSON array only.
- **Harness:** `experiments/eval_planner.py` uses the cached looped runner
  (`make_loop_caches` + `looped_forward_cached`, KV cache per layer application; verified
  T=1 cached == uncached maxdiff 0.000e+00 and T=2 zero-gate == T=1 maxdiff 0.000e+00).
  Greedy, `reasoning_effort=low`, think cap 384, answer reserve 96, max total 520 tokens;
  reasoning vs answer channels separated by the Muse channel parser; think tokens =
  tokenized reasoning-channel length. Channel-aware budget forcing feeds
  `<|eom|><|start|>assistant to=user<|message|>` if the cap is reached while still thinking.
- **Pilot subset:** first 16 of the 80 frozen items, greedy, 1 seed, arms A1 / A3 / A4
  (`experiments/run_planner_pilot.sh`). Smoke on 2 items (T=1): 2/2 correct, think mean
  161 tokens, 44 s total (~22 s/item). Direct-answer channel smoke: 0/2 (needs thinking).
- **Pilot results (2026-12-25; first 16 of 80, greedy, effort=low, 1 seed; `evals/A{1,3,4}_planner_pilot16.json`):**
  - A1 vD: **15/16 (93.8%)**, think mean **218.1** / median 198.0, forced 1, 278.5 s (miss: sp_008 illegal op).
  - A3 gate T=2: **15/16 (93.8%)**, think mean **157.2** / median 150.5, **ratio 0.721**, 0 forced, 286.9 s (miss: sp_007 state mismatch; solved sp_008).
  - A4 gate T=3: **16/16 (100%)**, think mean **146.9** / median 135.0, **ratio 0.673 ≤ 0.70 target**, 0 forced, 334.8 s. 13/16 items shorter than A1, 0 equal, 3 longer.
  - Read: encouraging pilot for P1 (A4 meets the 0.70 ratio target at non-inferior/better accuracy)
    but NOT a promotion: n=16 of 80, greedy 1 seed, the accuracy delta is one item. Next: full
    80 items × 3 seeds, then BFCL-120 and HumanEvalFix-164.
- **Full-80 results (2026-12-25; all 80 frozen items, greedy, effort=low, 1 seed; `evals/A{1,3,4}_planner_full80.json`):**
  - A1 vD: **79/80 (98.75%)**, think mean **177.7** / median 168.0, forced 1, 1212.8 s (wrong: sp_008 illegal op).
  - A3 gate T=2: **77/80 (96.25%, −2.5 pp; paired bootstrap 95% CI [−7.50, +2.50] pp)**, think
    mean **147.4** / median 135.5, **ratio 0.830 (CI [0.756, 0.913])**, 0 forced, 1422.0 s.
    52 items shorter, 28 longer.
  - A4 gate T=3: **78/80 (97.5%, −1.25 pp; paired bootstrap 95% CI [−6.25, +2.50] pp)**, think
    mean **145.9** / median 145.0, **ratio 0.821 (CI [0.750, 0.902]; median ratio 0.863)**, 0
    forced, 1779.0 s. 54 shorter, 1 equal, 25 longer.
  - Non-inferiority rule (pre-registered): paired accuracy 95% CI lower bound > −2.0 pp. A4's CI
    lower bound is **−6.25 pp** → **fails non-inferiority** (the −1.25 pp point estimate alone is
    inside the margin, but the rule is on the CI). A3 fails as well. Ratio CIs lie entirely above
    the **≤ 0.70** threshold for both arms.
  - Paired: A3 vs A1 both 76, A1-only 3, A3-only 1. A4 vs A1 both 77, A1-only 2, A4-only 1 (A4
    solves sp_008; misses sp_035 & sp_050). Bootstrap: 10,000 paired item resamples, seed 0.
  - Read: the 16-item pilot was optimistic. Full suite shows a smaller effect (~18% fewer think
    tokens for A4) and misses both P1 conditions (ratio ≤ 0.70; non-inferiority CI lower > −2 pp)
    → **HOLD / PARTIAL**, not promoted. Next: fresh-seed replication (3 sampling seeds per
    pre-registration, not yet implemented), bridge tuning, full BFCL-120 and HumanEvalFix-164.
- **BFCL-lite pilot (first 20 of 120, greedy, effort=low, think cap 256, answer reserve 96, 1 seed; `evals/A{1,4}_bfcl_pilot20.json`):**
  - A1 vD: **20/20 (100%)**, think mean **72.8** / median 72.0, gen mean 111.9, 0 forced, 170.5 s
    (all 20 as JSON `{"name","arguments"}` in the user content channel).
  - A4 gate T=3: **20/20 (100%)**, think mean **20.4** / median 19.0 → **ratio 0.280 (−72%)**,
    gen mean 64.2, 0 forced, 169.8 s. 12 answers in user content, **8 as Muse native tool-call
    channels** (`to=<tool><|message|>{arguments json}`) — all verified exact tool + args.
  - Harness correction: the first evaluation pass only read the user channel and scored A4
    12/20; `eval_bfcl.py` now also parses Muse native tool-call channels and stores `raw_tail`;
    both arms were re-run. Raw first-pass log kept at `logs/bfcl_pilot_runner.log`.
  - Read: pilot only (20 items, greedy, 1 seed) but a strong P1 efficiency signal on tool
    calling: same 100% accuracy with ~72% fewer reasoning-channel tokens.
- **BFCL-lite full-120 results (2026-12-25; all 120 frozen items, greedy, effort=low, think cap 256, answer reserve 96, 1 seed; `evals/A{1,4}_bfcl_full120.json`):**
  - A1 vD: **120/120 (100%)**, think mean **73.7** / median 71.0, gen mean 114.7, 0 forced, 987.1 s.
  - A4 gate T=3: **120/120 (100%)**, think mean **23.5** / median 22.0, **ratio 0.318** (paired
    bootstrap 95% CI **[0.299, 0.341]**; median ratio 0.310), gen mean 68.9, 0 forced, 921.7 s.
    119/120 items shorter, 1 longer (`bfcl_084`, 71→80). 76/120 answered in user-content JSON,
    **44/120 via Muse native tool-call channels** (`to=<tool><|message|>{args}`); all verified.
  - Paired: both 120/120 (0 flips; accuracy diff **0.00 pp**, CI [0.00, 0.00]) → **passes both
    pre-registered P1 conditions on this suite** (ratio ≤ 0.70 and non-inferiority CI lower > −2.0 pp).
  - Caveats: greedy 1 seed (3 sampling seeds per pre-registration not yet run; sampling support
    temp 1.0 / top_p 0.95 / top_k 64 added 2026-12-25); informational pooled planner+BFCL
    (n=200) ratio 0.628, accuracy 99.5% vs 99.0% — no across-suite pooling rule was pre-specified,
    so not used for a P1 verdict. State Planner full-80 still HOLD (finite n=80, 1–2 item flips).
- **BFCL-lite full-120 × 3 sampling seeds (avg@3) — HOLD / PARTIAL (2026-12-26; pre-registered
  generative protocol: temp 1.0, top_p 0.95, top_k 64; seeds 0/1/2; `evals/A{1,4}_bfcl_full120_s{0,1,2}.json`,
  `scripts/analyze_p1_seeds.py` → `data/p1_seeds_summary.json`):**
  | Seed | A1 | A1 think μ | A4 | A4 think μ | ratio | A4 misses |
  |---|---|---|---|---|---|---|
  | 0 | 120/120 (100%) | 39.1 | 119/120 (99.17%) | 30.5 | 0.781 | bfcl_088 missing text |
  | 1 | 120/120 (100%) | 50.0 | 117/120 (97.50%) | 19.8 | 0.396 | bfcl_018 & 054 wrong tool `tool_use`; bfcl_040 arg text mismatch |
  | 2 | 120/120 (100%) | 69.0 | 118/120 (98.33%) | 22.4 | 0.325 | bfcl_043 missing query; bfcl_093 wrong tool `tool_call` |
  - avg@3: A1 **100%** (think μ **52.7**, median 48.5, gen μ93.5) vs A4 **98.33%** (think μ
    **24.3**, median 20.0, gen μ71.5). Accuracy diff **−1.67 pp**, paired item bootstrap 95% CI
    **[−3.06, −0.56]** → **non-inferiority fails** (CI lower > −2.0 pp required). Think ratio
    **0.461** (CI **[0.420, 0.504]**) → ≤0.70 **passes**. 0 forced caps. Native tool-call channel
    48/83/36 per seed (A1 all user-content JSON); 6 A4 errors / 360 generations, A1 0.
  - Read: sampling makes A1 reason much less (μ52.7 vs greedy 73.7), so the ratio is 0.461 (still
    a strong pass) rather than greedy 0.318; and A4's 1–3 tool-call errors per seed drop accuracy
    to 98.33%, failing the accuracy non-inferiority CI. The greedy single-seed 120/120 pass was
    optimistic. → **HOLD / PARTIAL** (direction right; CI crosses −2 pp threshold); fresh-seed
    replication allowed. HumanEvalFix and State Planner 3-seed suites still pending.
- **HumanEvalFix pilot (first 8 of 164 Python rows, greedy, effort=low, think cap 320,
  answer reserve 256, 1 seed; `evals/A{1,4}_hefix_pilot8.json`):**
  - A1 vD: **8/8 (100%)**, think mean **72.1** / median 66.5, gen mean 229.6, 0 forced, 137.2 s.
  - A4 gate T=3: **8/8 (100%)**, think mean **40.2** / median 40.5 → **ratio 0.558 (−44%)**,
    gen mean 197.8, 0 forced, 189.0 s.
  - Harness correction: the first pass scored A1 1/8 because `extract_code` trimmed everything
    before `def`, deleting required import lines (`from typing import List`). Fixed to keep the
    whole fenced code block; extraction self-test on canonical blocks **164/164** pass; both
    arms re-run. Pilot only (8 items, greedy, 1 seed) — encouraging signal on code repair;
    full-164 greedy result below; 3 sampling seeds pending.
- **HumanEvalFix full-164 results (2026-12-26; all 164 frozen Python rows, greedy, effort=low,
  think cap 320, answer reserve 256, 1 seed; `evals/A{1,4}_hefix_full164.json`,
  `data/p1_summary.json` via `scripts/analyze_p1.py`):**
  - A1 vD: **155/164 (94.51%)**, think mean **118.5** / median 83.5, answer mean 185.3, gen
    mean 312.8, forced 11, 3142.8 s.
  - A4 gate T=3: **157/164 (95.73%)**, think mean **84.2** / median 55.0, answer mean 186.1,
    gen mean 279.3, forced 7, 4513.4 s.
  - Paired: both 153, A1-only 2 (Python/83, /139), A4-only 4 (Python/32, /95, /99, /124),
    neither 5. Think tokens: 129 shorter, 5 equal, 30 longer; mean ratio **0.711** (95% CI
    **0.647–0.776**), median ratio **0.659** (CI 0.546–0.764), gen ratio 0.893.
  - Accuracy: raw diff **+1.22 pp** (95% CI **[−1.83, +4.27]** → non-inferiority passes, CI
    lower > −2.0 pp). Pre-registered budget-forced metric counts truncated thinking as wrong:
    A1 **147/164 (89.63%)** vs A4 **152/164 (92.68%)**, diff **+3.05 pp** (CI **[−0.61, +6.71]**
    → also passes NI). The raw harness score credits forced answers; both are reported.
  - Ratio point estimate **0.711 > 0.70** (miss by 0.011; CI crosses 0.70) → **HOLD / PARTIAL**
    per decision rule (direction right but CI crosses threshold → one pre-registered fresh-seed
    replication allowed). Pilot8's 0.558 was optimistic. 3 sampling seeds pending.
- **P1 status after all three full greedy suites (per suite; no across-suite pooling rule was
  pre-specified):**
  | Suite | n | A4/A1 think ratio (95% CI) | Acc diff (95% CI) | ratio ≤0.70 | NI CI lower > −2 pp | Verdict |
  |---|---|---|---|---|---|---|
  | Agentic State Planner | 80 | 0.821 (0.750–0.902) | −1.25 pp (−6.25..+2.50) | fail | fail | fail |
  | BFCL-lite | 120 | 0.318 (0.299–0.341) | 0.00 pp (0.00..0.00) | pass | pass | pass |
  | HumanEvalFix | 164 | 0.711 (0.647–0.776) | +1.22 pp (−1.83..+4.27) | point miss (CI crosses) | pass | HOLD/PARTIAL |
  Overall **P1 not met → not promoted**. Under the pre-registered 3-seed sampling protocol
  (temp 1.0, top_p 0.95, top_k 64; seeds 0/1/2) the BFCL-120 suite moved from greedy PASS to
  **HOLD / PARTIAL** (A4 accuracy 98.33% vs A1 100%; diff −1.67 pp, CI [−3.06, −0.56] → NI
  fails; ratio 0.461, CI [0.420, 0.504] → passes). HumanEvalFix and State Planner 3-seed
  suites remain pending; HumanEvalFix greedy qualifies for a fresh-seed replication under
  HOLD/PARTIAL.
- **Frozen companion suites (built; model runs pending):**
  - `data/humanevalfix_python.jsonl` — 164 Python rows from BigCode HumanEvalPack test split
    (instruction + buggy code → fix; tests execute in a subprocess sandbox; SHA-256
    `8c10bb7e…`). Harness `experiments/eval_humanevalfix.py`; self-test (no model):
    canonical solutions **164/164 pass**, buggy solutions **0/164 pass** — verifier verified.
  - `data/bfcl_lite_120.jsonl` — synthetic BFCL-lite tool-calling suite (120 items, seed
    20261226; 10 tools, 4–7 candidates per request, exact `{"name","arguments"}` JSON; SHA-256
    `d73d89db…`). Generator + verifier `experiments/make_bfcl_lite.py`; harness
    `experiments/eval_bfcl.py`.

## E7 — Relay-LoRA and 2×2 interaction (planned)

Not started. Criteria and thresholds are in `docs/PREREGISTRATION.md`.
