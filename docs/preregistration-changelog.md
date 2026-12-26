# Pre-registration changelog

## v1.0 — 2026-12-25
- Initial lock of `docs/PREREGISTRATION.md` before any bridge or n-gram training run.
- Arms, endpoints, thresholds, statistics and hygiene fixed.
- No criteria changes after lock. Operational notes only (below) do not alter thresholds.

## Operational notes (not criteria changes)

### 2026-12-25
- Working model bundle moved into `models/Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp/`
  (same files as the pre-move copy; target = vD, draft = DFlash2 MLX 4-bit).
- Eval harness for multiple-choice sets uses logit-scored **direct-answer channel**
  (`assistant to=user<|message|>`). Validation on MMLU-100 (seed 0): vD T=1 gives 85/100,
  identical to the Dec-20 generation-based check (`mmlu_check_vD.json`) — no criteria change.
- CMMLU-150 uses 0-shot direct-answer prompts (same as the PLE study convention).
- Splash upgraded 1.9.1 → 1.9.2 (brew) to enable affine-quantized MLX vision towers; no
  criteria change.

## Addendum 2026-12-25 — Bridge v1 (MuseRecurrence with boundary mixers) as arm A4b

- No threshold, endpoint, benchmark or decision-rule change.
- New architecture variant **MuseRecurrence v1** (arm **A4b**): InputGate v0 (2.72M params) plus
  zero-initialised boundary mixers at the four global-attention layers inside the band
  (L19, L23, L27, L31; rank 64, cap 0.25, +5.14M params → 7.86M total). Pass 2+ applies each mixer
  before the layer using [current hidden, previous pass exit]; init identity is exact
  (max |Δlogit T1 − T2| = 0.000e+00). Same band L16–31, T=2 training, same 512 GSM8K-train rows,
  lr 1e-3, 180 steps as v0 for comparability.
- Arm A4 (v0) remains fully reported (full-80 State Planner: 78/80, ratio 0.821 → HOLD).
  A4b is a follow-up iteration, not a replacement; it will be evaluated on the same planner
  pilot16 and MMLU-100 first, full-80 only if it beats v0.

## Addendum 2026-12-25 — Implementation clarifications (no threshold changes)

- **P1 3-sampling-seed protocol implemented:** `generate_looped` and the P1 eval scripts now accept
  `--temp / --top-p / --top-k / --seed`. Proposed operationalisation for the pre-registered
  "3 sampling seeds, avg@3" on generative tasks: model `generation_config.json` defaults
  **temp 1.0, top_p 0.95, top_k 64**, seeds 0/1/2, using a seeded numpy RNG; all seeds reported.
  Greedy runs remain labelled "greedy, 1 seed" and provisional. No threshold, endpoint or
  decision rule changed.
- **P1 suite reporting:** all three pre-registered suites (State Planner 80, BFCL-120,
  HumanEvalFix-164) are reported per suite. No across-suite pooling rule was pre-specified;
  pooled figures (e.g. planner+BFCL n=200) are informational only and will not be used to
  declare P1 met. The conservative reading of "any primary task regresses > 2 pp" is retained.
- **Arm A6 (loop × Engram 2×2):** implemented `engram_looped_forward` to combine the existing
  bridge v0 gate (T=3, band 16–31) with Engram v2b at sites 0/11 (outside the loop band), plus
  `eval_engram_loop_interaction.py` for the S2 2×2 NLL difference-in-differences. Existing arm
  definition, no new threshold.

- **S2 scope note (2026-12-25):** the NLL checks reported for Engram v2a/v2b and the A6 2×2 use
  1,174 held-out domain target tokens (16 GSM8K-trace rows) and 2,040 general tokens (8
  WikiText-2 test chunks) — the training harness's held-out sets, far below the pre-registered
  S2 **1M held-out tokens**, and repeated-text NLL is not yet implemented. "S2 pass / ACTIVE"
  labels are therefore **proxy-S2** until the 1M-token suite and repeated-text split are run.
  No threshold changed; this narrows what may be claimed.
