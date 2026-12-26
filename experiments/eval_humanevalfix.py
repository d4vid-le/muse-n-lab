"""HumanEvalFix (BigCode HumanEvalPack, Python) evaluation harness for Muse-N arms.

Generation: same channel-aware greedy runner as eval_planner (optional direct-answer channel).
Verification: extracted fixed code is appended to the official test code and executed in a
subprocess with a timeout (stdlib only).

Self-test (no model):  python3 experiments/eval_humanevalfix.py --selftest
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mlx.core as mx

from muse_n_tools import LAB, MODEL_VD, load_bridge, format_prompt, generate_looped

DATA = LAB / "data" / "humanevalfix_python.jsonl"

PROMPT_TMPL = """{instruction}

Buggy code:
```python
{buggy_code}
```

Fix the bug in this function. Reply with ONLY the corrected Python function inside a single ```python code block. Keep the signature, docstring and imports unchanged. Do not add tests or prose."""


def extract_code(text):
    if not text:
        return None
    m = re.search(r"```(?:python)?\s*(.*?)```", text, re.S)
    if m:
        # keep the whole code block: import lines before `def` are required (e.g. List)
        code = m.group(1)
    else:
        code = text
        i = code.find("def ")
        if i > 0:
            code = code[i:]
    return code.strip() + "\n" if code.strip() else None


def run_tests(row, code, timeout=6):
    program = code
    if row.get("import"):
        program = row["import"] + "\n" + program
    program = program + "\n" + (row.get("test_setup") or "") + "\n" + (row.get("test") or "")
    program += f"\n\ncheck({row['entry_point']})\n"
    with tempfile.NamedTemporaryFile("w", suffix="_hefix.py", delete=False, dir=tempfile.gettempdir()) as f:
        f.write(program)
        path = f.name
    try:
        env = dict(os.environ)
        env["PYTHONNOUSERSITE"] = "1"
        p = subprocess.run([sys.executable, path], capture_output=True, text=True, timeout=timeout, cwd=tempfile.gettempdir(), env=env)
        return p.returncode == 0, (p.stderr or "")[-300:]
    except subprocess.TimeoutExpired:
        return False, "timeout"
    except Exception as e:
        return False, str(e)[:200]
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass


def full_buggy(row):
    return row["prompt"] + row["buggy_solution"]


def full_canonical(row):
    return row["prompt"] + row["canonical_solution"] + "\n"


def selftest():
    rows = [json.loads(l) for l in open(DATA) if l.strip()]
    ok_can, ok_bug = 0, 0
    for r in rows:
        ok, _ = run_tests(r, full_canonical(r))
        ok_can += ok
        okb, _ = run_tests(r, full_buggy(r))
        ok_bug += okb
    print(f"selftest: canonical {ok_can}/{len(rows)} pass | buggy {ok_bug}/{len(rows)} pass (expected near 0)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--arm", default="A1")
    ap.add_argument("--passes", type=int, default=1)
    ap.add_argument("--band", type=int, nargs=2, default=[16, 32])
    ap.add_argument("--gate", default=None)
    ap.add_argument("--gate-rank", type=int, default=136)
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--n", type=int, default=16)
    ap.add_argument("--effort", default="low", choices=["low", "medium", "high", "xhigh"])
    ap.add_argument("--direct", action="store_true")
    ap.add_argument("--think-cap", type=int, default=384)
    ap.add_argument("--answer-reserve", type=int, default=256)
    ap.add_argument("--max-total", type=int, default=640)
    ap.add_argument("--out", required=True)
    ap.add_argument("--label", default="")
    ap.add_argument("--seed", type=int, default=0, help="sampling seed (gen)")
    ap.add_argument("--temp", type=float, default=0.0, help="0 = greedy; >0 samples")
    ap.add_argument("--top-p", type=float, default=1.0)
    ap.add_argument("--top-k", type=int, default=0, help="0 = disabled")
    args = ap.parse_args()
    if args.selftest:
        selftest(); return

    from mlx_lm import load
    from mlx.utils import tree_flatten, tree_unflatten

    rows = [json.loads(l) for l in open(DATA) if l.strip()]
    rows = rows[args.start: args.start + args.n]
    model, tok = load(str(MODEL_VD))
    gate = None
    if args.gate:
        gate = load_bridge(args.gate, hidden=model.model.layers[0].input_layernorm.weight.shape[0])
    band = tuple(args.band) if args.passes > 1 else None
    label = args.label or f"{args.arm}_hefix_n{len(rows)}"

    t_all = time.time()
    items = []
    for i, r in enumerate(rows):
        user = PROMPT_TMPL.format(instruction=r["instruction"], buggy_code=full_buggy(r))
        prompt_text = format_prompt(tok, user, reasoning_effort=args.effort)
        if args.direct:
            prompt_text += " to=user<|message|>"
        ids = mx.array([tok.encode(prompt_text, add_special_tokens=False)], dtype=mx.int32)
        out = generate_looped(model, tok, ids, band=band, passes=args.passes, gate=gate,
                              max_total_tokens=args.max_total, think_cap=args.think_cap,
                              answer_reserve=args.answer_reserve, start_in_user=args.direct,
                              temp=args.temp, top_p=args.top_p, top_k=args.top_k, seed=args.seed)
        code = extract_code(out["content"])
        if code is None:
            ok, err = False, "no code extracted"
        else:
            ok, err = run_tests(r, code)
        rec = {"id": r["task_id"], "ok": bool(ok), "error": err, "think_tokens": out["think_tokens"],
               "answer_tokens": out["answer_tokens"], "n_gen_tokens": out["n_gen_tokens"],
               "forced_cap": out["forced_cap"], "finish": out["finish"], "seconds": out["seconds"],
               "content": out["content"][:800], "reasoning": out["reasoning"][:400]}
        items.append(rec)
        acc = sum(x["ok"] for x in items) / len(items)
        print(f"[{label}] {i+1}/{len(rows)} {r['task_id']} ok={ok} think={out['think_tokens']} ans={out['answer_tokens']} gen={out['n_gen_tokens']} {out['seconds']:.1f}s acc={acc:.1%}", flush=True)
        mx.clear_cache()

    el = time.time() - t_all
    n = len(items); ok_n = sum(x["ok"] for x in items)
    res = {"label": label, "arm": args.arm, "dataset": "humanevalfix_python", "start": args.start, "n": n,
           "effort": args.effort, "direct": args.direct, "passes": args.passes,
           "band": list(args.band) if args.passes > 1 else None, "gate": args.gate,
           "think_cap": args.think_cap, "answer_reserve": args.answer_reserve, "max_total": args.max_total,
           "seed": args.seed, "temp": args.temp, "top_p": args.top_p, "top_k": args.top_k,
           "correct": ok_n, "acc": ok_n / max(n, 1),
           "think_tokens_mean": float(np.mean([x["think_tokens"] for x in items])) if items else None,
           "think_tokens_median": float(np.median([x["think_tokens"] for x in items])) if items else None,
           "gen_tokens_mean": float(np.mean([x["n_gen_tokens"] for x in items])) if items else None,
           "forced_caps": sum(x["forced_cap"] for x in items), "elapsed_s": round(el, 1),
           "items": items, "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")}
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    json.dump(res, open(args.out, "w"), indent=1)
    print(f"RESULT {label}: {ok_n}/{n} = {res['acc']:.1%} · think mean {res['think_tokens_mean']:.1f} · gen mean {res['gen_tokens_mean']:.1f} · {el:.0f}s -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
