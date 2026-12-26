#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages:experiments
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=${GATE:-adapters/muse_recurrence_v0/gate.safetensors}
run() {
  name="$1"; shift
  echo "=== $(date +%H:%M:%S) $name ==="
  "$PY" experiments/eval_bfcl.py --n 120 --effort low --think-cap 256 --answer-reserve 96 --max-total 360 "$@" \
      --label "$name" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -28
}
run "A1_bfcl_full120" --arm A1 --passes 1
run "A4_bfcl_full120" --arm A4 --passes 3 --gate "$GATE"
echo "=== BFCL FULL DONE $(date +%H:%M:%S) ==="
