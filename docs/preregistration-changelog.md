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
