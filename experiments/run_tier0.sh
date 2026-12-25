#!/bin/bash
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
run() {
  name="$1"; shift
  echo "=== $(date +%H:%M:%S) $name ==="
  "$PY" experiments/eval_mc.py "$@" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -8
}
run vD_T1_cmmlu150 --dataset cmmlu --n 150 --seed 0 --passes 1 --label vD_T1_cmmlu150
run vD_loop16_31_T2_mmlu100 --dataset mmlu --n 100 --seed 0 --band 16 32 --passes 2 --label vD_loop16_31_T2_mmlu100
run vD_loop16_31_T2_cmmlu150 --dataset cmmlu --n 150 --seed 0 --band 16 32 --passes 2 --label vD_loop16_31_T2_cmmlu150
run vD_loop12_27_T2_mmlu100 --dataset mmlu --n 100 --seed 0 --band 12 28 --passes 2 --label vD_loop12_27_T2_mmlu100
echo "=== TIER0 DONE $(date +%H:%M:%S) ==="
