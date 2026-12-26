#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages:experiments
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=adapters/muse_recurrence_v0/gate.safetensors
RANK=136
run() {
  arm="$1"; shift
  echo "=== $(date +%H:%M:%S) ${arm} rest64 ==="
  "$PY" experiments/eval_planner.py --start 16 --n 64 --effort low --think-cap 384 --answer-reserve 96 --max-total 520 \
      "$@" --label "${arm}_planner_rest64" --out "logs/planner_rest_${arm}.json" 2>&1 | tee "logs/${arm}_planner_rest64.log" | tail -8
}
run A1 --arm A1 --passes 1
run A3 --arm A3 --passes 2 --gate "$GATE" --gate-rank "$RANK"
run A4 --arm A4 --passes 3 --gate "$GATE" --gate-rank "$RANK"
python3 experiments/merge_planner_full.py | tee logs/planner_merge.log
echo "=== PLANNER FULL80 DONE $(date +%H:%M:%S) ==="
