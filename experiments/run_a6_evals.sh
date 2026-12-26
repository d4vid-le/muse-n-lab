#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages:experiments
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=adapters/muse_recurrence_v0/gate.safetensors
ENGRAM=adapters/muse_engram_v2b
echo "=== $(date +%H:%M:%S) S2 interaction NLL (A1/A4/A5c/A6) ==="
"$PY" experiments/eval_engram_loop_interaction.py --gate "$GATE" --engram "$ENGRAM" --passes 3 2>&1 | tee logs/S2_interaction_nll.log | tail -8
echo "=== $(date +%H:%M:%S) A6 MMLU-100 (loop T=3 + Engram v2b) ==="
"$PY" experiments/eval_mc.py --dataset mmlu --n 100 --seed 0 --passes 3 --band 16 32 --gate "$GATE" --engram "$ENGRAM" \
    --label A6_loop_engram_T3_mmlu100 --out evals/A6_loop_engram_T3_mmlu100.json 2>&1 | tee logs/A6_loop_engram_T3_mmlu100.log | tail -4
echo "=== $(date +%H:%M:%S) A6 CMMLU-150 (loop T=3 + Engram v2b) ==="
"$PY" experiments/eval_mc.py --dataset cmmlu --n 150 --seed 0 --passes 3 --band 16 32 --gate "$GATE" --engram "$ENGRAM" \
    --label A6_loop_engram_T3_cmmlu150 --out evals/A6_loop_engram_T3_cmmlu150.json 2>&1 | tee logs/A6_loop_engram_T3_cmmlu150.log | tail -4
echo "=== A6 EVALS DONE $(date +%H:%M:%S) ==="
