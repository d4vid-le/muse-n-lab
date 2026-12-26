#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=adapters/muse_recurrence_v0/gate.safetensors
RANK=136
N=${PLANNER_N:-16}
run() {
  name="$1"; shift
  echo "=== $(date +%H:%M:%S) $name ==="
  "$PY" experiments/eval_planner.py --n "$N" --effort low --think-cap 384 --answer-reserve 96 --max-total 520 \
      "$@" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -20
}
run A1_planner_pilot16 --arm A1 --passes 1 --label A1_planner_pilot16
run A3_planner_pilot16 --arm A3 --passes 2 --gate "$GATE" --gate-rank "$RANK" --label A3_planner_pilot16
run A4_planner_pilot16 --arm A4 --passes 3 --gate "$GATE" --gate-rank "$RANK" --label A4_planner_pilot16
echo "=== PLANNER PILOT DONE $(date +%H:%M:%S) ==="
