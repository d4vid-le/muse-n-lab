#!/bin/bash
# Pre-registered generic-task protocol: 3 sampling seeds (avg@3), temp 1.0 / top_p 0.95 / top_k 64
# (Muse generation_config defaults; see docs/preregistration-changelog.md 2026-12-25 addendum).
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages:experiments
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=adapters/muse_recurrence_v0/gate.safetensors
for seed in 0 1 2; do
  for arm in A1 A4; do
    name="${arm}_bfcl_full120_s${seed}"
    echo "=== $(date +%H:%M:%S) $name ==="
    if [ "$arm" = "A4" ]; then
      "$PY" experiments/eval_bfcl.py --arm "$arm" --passes 3 --gate "$GATE" --n 120 \
        --effort low --think-cap 256 --answer-reserve 96 --max-total 360 \
        --temp 1.0 --top-p 0.95 --top-k 64 --seed "$seed" \
        --label "$name" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -4
    else
      "$PY" experiments/eval_bfcl.py --arm "$arm" --passes 1 --n 120 \
        --effort low --think-cap 256 --answer-reserve 96 --max-total 360 \
        --temp 1.0 --top-p 0.95 --top-k 64 --seed "$seed" \
        --label "$name" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -4
    fi
  done
done
echo "=== BFCL 3-SEED DONE $(date +%H:%M:%S) ==="
