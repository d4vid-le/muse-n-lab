#!/bin/bash
# Waits for the A6 eval job to finish, then runs Engram v2b replication (seed 1) and
# the full HumanEvalFix-164 suite (A1 then A4, greedy). Sequential on one GPU.
set -u
cd "$(dirname "$0")/.."
PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
export PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages:experiments
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
GATE=adapters/muse_recurrence_v0/gate.safetensors

while pgrep -f "eval_mc.py|eval_engram_loop_interaction.py|run_a6_evals.sh" >/dev/null 2>&1; do
  sleep 10
done
echo "=== $(date +%H:%M:%S) Engram v2b replication seed 1: train ==="
"$PY" experiments/train_engram2.py --seed 1 --steps 100 --lr 0.0003 --heads 4 --rows 262144 --dim 32 \
    --sites 0 11 --rank 16 --gate-cap 0.05 --general-frac 0.65 --chunk-len 256 --train-size 512 \
    --n-eval 16 --general-eval-chunks 8 --save-every 30 --tag muse_engram_v2b_rep1 \
    2>&1 | tee logs/train_muse_engram_v2b_rep1.stdout.log | tail -8
echo "=== $(date +%H:%M:%S) rep1 MMLU-100 ==="
"$PY" experiments/eval_mc.py --dataset mmlu --n 100 --seed 0 --engram adapters/muse_engram_v2b_rep1 \
    --label A5c_engram_v2b_rep1_T1_mmlu100 --out evals/A5c_engram_v2b_rep1_T1_mmlu100.json \
    2>&1 | tee logs/A5c_engram_v2b_rep1_T1_mmlu100.log | tail -3
echo "=== $(date +%H:%M:%S) rep1 CMMLU-150 ==="
"$PY" experiments/eval_mc.py --dataset cmmlu --n 150 --seed 0 --engram adapters/muse_engram_v2b_rep1 \
    --label A5c_engram_v2b_rep1_T1_cmmlu150 --out evals/A5c_engram_v2b_rep1_T1_cmmlu150.json \
    2>&1 | tee logs/A5c_engram_v2b_rep1_T1_cmmlu150.log | tail -3

run_hefix() {
  name="$1"; shift
  echo "=== $(date +%H:%M:%S) $name ==="
  "$PY" experiments/eval_humanevalfix.py --n 164 --effort low --think-cap 320 --answer-reserve 256 --max-total 640 "$@" \
      --label "$name" --out "evals/${name}.json" 2>&1 | tee "logs/${name}.log" | tail -30
}
run_hefix "A1_hefix_full164" --arm A1 --passes 1
run_hefix "A4_hefix_full164" --arm A4 --passes 3 --gate "$GATE"
echo "=== ENGRAM REP + HEFIX FULL DONE $(date +%H:%M:%S) ==="
