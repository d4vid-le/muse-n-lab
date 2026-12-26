"""Frozen BFCL-lite tool-calling evaluation (120 items) for Muse-N arms.

Greedy channel-aware generation; answer must be one JSON object {"name","arguments"} matching
the expected call exactly (see make_bfcl_lite.verify).
"""
import argparse
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mlx.core as mx

from muse_n_tools import LAB, MODEL_VD, load_bridge, format_prompt, generate_looped
from make_bfcl_lite import verify

DATA = LAB / "data" / "bfcl_lite_120.jsonl"


def extract_json_object(text):
    if not text:
        return None
    t = re.sub(r"^```(?:json)?\s*", "", text.strip())
    t = re.sub(r"\s*```$", "", t)
    start = t.find("{")
    while start != -1:
        depth, in_str, esc = 0, False, False
        for i in range(start, len(t)):
            ch = t[i]
            if in_str:
                if esc: esc = False
                elif ch == "\\": esc = True
                elif ch == '"': in_str = False
            else:
                if ch == '"': in_str = True
                elif ch == "{": depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        try:
                            obj = json.loads(t[start:i + 1])
                            if isinstance(obj, dict):
                                return obj
                        except Exception:
                            break
        start = t.find("{", start + 1)
    return None


def extract_native_tool_call(raw):
    """Muse native tool-call channel: '<|start|>assistant to=<tool><|message|>{json args}'."""
    if not raw:
        return None
    for m in re.finditer(r"<\|start\|>assistant\s+to=([^\s<]+)\s*<\|message\|>", raw):
        recipient = m.group(1)
        if recipient in ("self", "user", "commentary"):
            continue
        body = raw[m.end():]
        end = re.search(r"<\|eom\|>|<\|eot\|>|<\|start\|>", body)
        if end:
            body = body[:end.start()]
        try:
            args = json.loads(body.strip())
        except Exception:
            continue
        if isinstance(args, dict):
            return {"name": recipient, "arguments": args}
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--arm", default="A1")
    ap.add_argument("--passes", type=int, default=1)
    ap.add_argument("--band", type=int, nargs=2, default=[16, 32])
    ap.add_argument("--gate", default=None)
    ap.add_argument("--gate-rank", type=int, default=136)
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--n", type=int, default=20)
    ap.add_argument("--effort", default="low", choices=["low", "medium", "high", "xhigh"])
    ap.add_argument("--direct", action="store_true")
    ap.add_argument("--think-cap", type=int, default=256)
    ap.add_argument("--answer-reserve", type=int, default=96)
    ap.add_argument("--max-total", type=int, default=360)
    ap.add_argument("--out", required=True)
    ap.add_argument("--label", default="")
    ap.add_argument("--seed", type=int, default=0, help="sampling seed (gen)")
    ap.add_argument("--temp", type=float, default=0.0, help="0 = greedy; >0 samples")
    ap.add_argument("--top-p", type=float, default=1.0)
    ap.add_argument("--top-k", type=int, default=0, help="0 = disabled")
    args = ap.parse_args()

    from mlx_lm import load
    from mlx.utils import tree_flatten, tree_unflatten

    rows = [json.loads(l) for l in open(DATA) if l.strip()]
    rows = rows[args.start: args.start + args.n]
    model, tok = load(str(MODEL_VD))
    gate = None
    if args.gate:
        gate = load_bridge(args.gate, hidden=model.model.layers[0].input_layernorm.weight.shape[0])
    band = tuple(args.band) if args.passes > 1 else None
    label = args.label or f"{args.arm}_bfcl_n{len(rows)}"

    t_all = time.time()
    items = []
    for i, it in enumerate(rows):
        prompt_text = format_prompt(tok, it["prompt"], reasoning_effort=args.effort)
        if args.direct:
            prompt_text += " to=user<|message|>"
        ids = mx.array([tok.encode(prompt_text, add_special_tokens=False)], dtype=mx.int32)
        out = generate_looped(model, tok, ids, band=band, passes=args.passes, gate=gate,
                              max_total_tokens=args.max_total, think_cap=args.think_cap,
                              answer_reserve=args.answer_reserve, start_in_user=args.direct,
                              temp=args.temp, top_p=args.top_p, top_k=args.top_k, seed=args.seed)
        call = extract_json_object(out["content"])
        src = "content"
        if call is None:
            call = extract_native_tool_call(out["raw"])
            src = "native-tool-channel" if call is not None else "none"
        if call is None:
            ok, why = False, "no JSON object / native tool call"
        else:
            ok, why = verify(it, call)
        rec = {"id": it["id"], "ok": bool(ok), "reason": why, "call": call, "call_source": src,
               "think_tokens": out["think_tokens"], "answer_tokens": out["answer_tokens"],
               "n_gen_tokens": out["n_gen_tokens"], "forced_cap": out["forced_cap"],
               "finish": out["finish"], "seconds": out["seconds"], "content": out["content"][:500],
               "raw_tail": out["raw"][-600:]}
        items.append(rec)
        acc = sum(x["ok"] for x in items) / len(items)
        print(f"[{label}] {i+1}/{len(rows)} {it['id']} ok={ok} ({why}) think={out['think_tokens']} ans={out['answer_tokens']} {out['seconds']:.1f}s acc={acc:.1%}", flush=True)
        mx.clear_cache()

    el = time.time() - t_all
    n = len(items); ok_n = sum(x["ok"] for x in items)
    res = {"label": label, "arm": args.arm, "dataset": "bfcl_lite_120", "start": args.start, "n": n,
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
    print(f"RESULT {label}: {ok_n}/{n} = {res['acc']:.1%} · think mean {res['think_tokens_mean']:.1f} · {el:.0f}s -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
