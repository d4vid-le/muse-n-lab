#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages:experiments
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=adapters/muse_recurrence_v1/gate.safetensors
echo "=== $(date +%H:%M:%S) planner pilot16 A4b (bridge v1, T=3) ==="
"$PY" experiments/eval_planner.py --arm A4b --passes 3 --gate "$GATE" --n 16 --effort low --think-cap 384 --answer-reserve 96 --max-total 520 \
    --label A4b_planner_pilot16 --out evals/A4b_planner_pilot16.json 2>&1 | tee logs/A4b_planner_pilot16.log | tail -18
echo "=== $(date +%H:%M:%S) mmlu100 A4b (bridge v1, T=3) ==="
"$PY" experiments/eval_mc.py --dataset mmlu --n 100 --seed 0 --passes 3 --gate "$GATE" --label A4b_gate_T3_mmlu100 --out evals/A4b_gate_T3_mmlu100.json 2>&1 | tee logs/A4b_gate_T3_mmlu100.log | tail -4
echo "=== BRIDGE V1 EVALS DONE $(date +%H:%M:%S) ==="
