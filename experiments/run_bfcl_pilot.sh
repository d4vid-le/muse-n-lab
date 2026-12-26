#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages:experiments
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=${GATE:-adapters/muse_recurrence_v0/gate.safetensors}
ARM=${ARM:-A4}
PASSES=${PASSES:-3}
N=${N:-20}
run() {
  name="$1"; shift
  echo "=== $(date +%H:%M:%S) $name ==="
  "$PY" experiments/eval_bfcl.py --n "$N" --effort low --think-cap 256 --answer-reserve 96 --max-total 360 "$@" \
      --label "$name" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -24
}
run "A1_bfcl_pilot${N}" --arm A1 --passes 1
run "${ARM}_bfcl_pilot${N}" --arm "$ARM" --passes "$PASSES" --gate "$GATE"
echo "=== BFCL PILOT DONE $(date +%H:%M:%S) ==="
