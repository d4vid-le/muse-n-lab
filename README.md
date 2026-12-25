# Muse-N Lab — Pattern × Loop

A local research lab around **Muse-Glimmer 1.5 30B INT4** (abliterated + de-slopped, `vD`)
and its **DFlash2** drafter. Everything runs on one Apple Silicon Mac; base weights stay
frozen and 4-bit.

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
