#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=adapters/muse_recurrence_v0/gate.safetensors
RANK=136
run() {
  name="$1"; shift
  echo "=== $(date +%H:%M:%S) $name ==="
  "$PY" experiments/eval_mc.py "$@" --gate "$GATE" --gate-rank "$RANK" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -6
}
run A3_gate_T2_mmlu100 --dataset mmlu --n 100 --seed 0 --passes 2 --label A3_gate_T2_mmlu100
run A4_gate_T3_mmlu100 --dataset mmlu --n 100 --seed 0 --passes 3 --label A4_gate_T3_mmlu100
run A3_gate_T2_cmmlu150 --dataset cmmlu --n 150 --seed 0 --passes 2 --label A3_gate_T2_cmmlu150
run A4_gate_T3_cmmlu150 --dataset cmmlu --n 150 --seed 0 --passes 3 --label A4_gate_T3_cmmlu150
echo "=== BRIDGE EVALS DONE $(date +%H:%M:%S) ==="
