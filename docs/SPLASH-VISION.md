# Splash vision for Muse vD — diagnosis & patch

**Status: VERIFIED (2026-12-25).** Splash 1.9.2 serves images with the abliterated Muse vD
MLX target + Meta packed INT4 assistant draft, no `--language-only`. Test result:
`evals/splash_vision_result.json`, server log `logs/splash_vision_server.log` (local lab).

## Root cause of "vision doesn't work on Splash with Muse"

1. The installed Splash was **1.9.1**. Its vision loader rejected affine-quantized MLX vision
   towers. The Muse vD checkpoint's vision tower (`vision_tower.*`, 1,406 tensors, 50 layers,
   hidden 1536) is mixed **INT4 / INT8 MLX affine groups of 32** — untouched by the vD bake.
2. The local `splash pi-secure -muse` wrapper in `~/.local/bin/splash` therefore passed
   `--language-only` and expected `text only`.
3. The abliterated target is an MLX quantized checkpoint, so token-level DFlash2 draft must be
   a Splash-supported draft: the wrapper points `--draft-model` at Meta's packed INT4
   assistant (`abliteration-lab/muse/drafts/Muse-Glimmer-1.5-30B-INT4-assistant`), which
   Splash accepts (the MLX-4bit DFlash2 draft in the bundle is rejected by Splash because its
   tensors are non-BF16 / MLX-quantized).

## The fix

- `brew update && brew upgrade splash` → **Splash 1.9.2**. Release notes (1.9.2):
  *"MLX models with an affine-quantized vision tower now serve images"* and *"Muse Glimmer
  1.5 … models whose MLX tower 1.9.1 could not load download it at the next online start"*.
- Do **not** pass `--language-only` for Muse; keep `--draft-model` on the Meta packed INT4
  assistant.
- Text tower (18 GB) + vision tower (≈1.7 GB quantized) + draft (≈1.75 GB) fit comfortably on
  a 64 GB M5 Pro.
- Speed knobs from Splash 1.9.2: default INT8 prefill for Muse; `--kv-format q4_gs32_zpf16`
  for Muse's own 4-bit KV (13 full-attention layers, 4,160 B/token); `--activations bf16`;
  `--max-image-pixels` (default 4,194,304).

## Test card

`experiments/assets/vision_test_card.svg` → rendered to `evals/vision_test_card.png`
(720×420): blue square top-left, red circle top-right, inverted green triangle bottom-left,
`ALPHA-7` + caption bottom-right. Script: `experiments/splash_vision_test.py` (ephemeral
Splash server on port 8033, one image request, server stopped afterwards; port 8010 is the
running `splash-router`).

## Result (2026-12-25, 18:18 UTC+1)

- Splash 1.9.2 (`splash serve`, target = vD MLX folder, draft = Meta packed INT4 assistant,
  no `--language-only`, `--reasoning_effort none`, 32K context): ready in **68.9 s** while
  bridge SFT training was sharing the GPU (memory-pressure warnings, still loaded).
- Request: HTTP **200**, latency **3.08 s**, 570 prompt tokens → 182 completion tokens.
- Answer: blue square top-left ✓; red circle top-right ✓; inverted green triangle
  bottom-left ✓; `ALPHA-7` ✓; caption `vision card · Muse-N lab · 2026-12-25` ✓.
- Caveat: one composite card passed; the remaining three cards of the S4 four-image card
  (dense text screenshot, chart, wide/tall) are still pending.

## Wrapper change for `splash pi-secure -muse`

`~/.local/bin/splash` was backed up to `~/.local/bin/splash.bak.20261225-vision` and the
`-muse` branch was updated: `EXTRA_SPLASH_ARGS=()` (was `--language-only`) and
`EXPECTED_INPUT="text, image"`. The wrapper's production bundle has the identical vision
tower, so the verified fix carries over.
