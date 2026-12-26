"""Multiple-choice logit-scored evaluation for Muse-N arms.

Datasets: mmlu (5-shot, same 100-item seed-0 sample as the Dec-20 mmlu_check_vD.json),
          cmmlu (0-shot, n=150 seed 0, matching the PLE study sample size).
Arms: single pass (default), or Tier-0 frozen band loop (--band 16 32 --passes 2),
      or a saved LoopGate checkpoint (--gate path) with passes=2/3.
"""
import argparse
import json
import os
import random
import re
import sys
import time
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mlx.core as mx

from muse_n_tools import (
    EVAL_DATA, LETS, load_bridge, format_direct, format_prompt, letter_ids, looped_forward,
    MODEL_VD, MODEL_STOCK,
)

ANSWER_MAP = {0: "A", 1: "B", 2: "C", 3: "D"}


def parse_choices(c):
    return c if isinstance(c, list) else json.loads(c.replace("'", '"'))


def fmt_question(q, choices):
    return q + "\n" + "\n".join(f"{ANSWER_MAP[i]}. {c}" for i, c in enumerate(choices))


def load_mmlu_prompts(n=100, seed=0):
    test = [json.loads(l) for l in open(os.path.join(EVAL_DATA, "mmlu_test.jsonl")) if l.strip()]
    dev = [json.loads(l) for l in open(os.path.join(EVAL_DATA, "mmlu_dev.jsonl")) if l.strip()]
    shots = defaultdict(list)
    for it in dev:
        s = it["subject"]
        if len(shots[s]) < 5:
            shots[s].append(it)
    rng = np.random.default_rng(seed)
    idx = rng.choice(len(test), size=min(n, len(test)), replace=False)
    items = []
    for j in idx:
        it = test[j]
        s = it["subject"]
        name = s.replace("_", " ").title()
        parts = [f"The following are multiple choice questions about {name}. Answer with just the letter (A, B, C, or D).\n"]
        for ex in shots[s]:
            parts.append(fmt_question(ex["question"], parse_choices(ex["choices"])))
            parts.append("Answer: " + ANSWER_MAP[ex["answer"]] + "\n")
        parts.append(fmt_question(it["question"], parse_choices(it["choices"])))
        parts.append("Answer:")
        items.append({"subject": s, "prompt": "\n".join(parts), "answer": ANSWER_MAP[it["answer"]]})
    return items


def load_cmmlu_prompts(n=150, seed=0):
    rows = [json.loads(l) for l in open(os.path.join(EVAL_DATA, "cmmlu_test.jsonl")) if l.strip()]
    rng = random.Random(seed)
    rows = rng.sample(rows, min(n, len(rows)))
    items = []
    for r in rows:
        ch = r["choices"]
        body = "Question: " + r["question"] + "\n" + "\n".join(f"{LETS[i]}. {ch[i]}" for i in range(len(ch))) + \
               f"\n\nAnswer with the single letter ({', '.join(LETS[:len(ch)])})."
        items.append({"subject": r.get("subject", ""), "prompt": body, "answer": str(r["answer"]).strip().upper()[:1]})
    return items


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=str(MODEL_VD))
    ap.add_argument("--dataset", choices=["mmlu", "cmmlu"], required=True)
    ap.add_argument("--n", type=int, default=None)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--band", type=int, nargs=2, default=None, metavar=("A", "B"))
    ap.add_argument("--passes", type=int, default=1)
    ap.add_argument("--gate", default=None, help="LoopGate .safetensors checkpoint")
    ap.add_argument("--gate-rank", type=int, default=136)
    ap.add_argument("--engram", default=None, help="folder with engram.safetensors + engram_config.json")
    ap.add_argument("--out", required=True)
    ap.add_argument("--label", default="")
    args = ap.parse_args()

    from mlx_lm import load

    t0 = time.time()
    model, tok = load(args.model)
    print(f"[load] {args.model} in {time.time()-t0:.1f}s", flush=True)
    ids_sets = letter_ids(tok)

    if args.dataset == "mmlu":
        items = load_mmlu_prompts(args.n or 100, args.seed)
        prompts = [format_direct(tok, it["prompt"]) for it in items]
    else:
        items = load_cmmlu_prompts(args.n or 150, args.seed)
        prompts = [format_direct(tok, it["prompt"]) for it in items]

    gate = None
    if args.gate:
        from mlx.utils import tree_flatten
        gate = load_bridge(args.gate, hidden=model.model.layers[0].input_layernorm.weight.shape[0])
        print(f"[bridge] loaded {args.gate} ({sum(v.size for _, v in tree_flatten(gate.parameters()))} params)", flush=True)

    engram = None
    if args.engram:
        from engram_muse import MuseEngram, engram_forward, engram_looped_forward
        cfg = json.load(open(os.path.join(args.engram, "engram_config.json")))
        engram = MuseEngram(cfg["hidden"], heads=cfg["heads"], rows=cfg["rows"], dim=cfg["dim"],
                            orders=tuple(cfg["orders"]), sites=tuple(cfg["sites"]), rank=cfg["rank"], pad_id=cfg["pad_id"],
                            gate_cap=cfg.get("gate_cap", 0.5))
        engram.coefs = cfg["coefs"]; engram.salts = cfg["salts"]
        sd = mx.load(os.path.join(args.engram, "engram.safetensors"))
        engram.emb = sd["emb"]
        for s in cfg["sites"]:
            g = engram.site_gates[str(s)]
            g.w1.weight = sd[f"site_gates.{s}.w1.weight"]
            g.w2.weight = sd[f"site_gates.{s}.w2.weight"]
            g.w2.bias = sd[f"site_gates.{s}.w2.bias"]
        mx.eval(engram.parameters())
        print(f"[engram] loaded {args.engram} sites {cfg['sites']} rows {cfg['rows']} heads {cfg['heads']} dim {cfg['dim']}", flush=True)

    tok_lens = [len(tok.encode(p, add_special_tokens=False)) for p in prompts]
    print(f"[prompts] n={len(prompts)} tokens min/med/max {min(tok_lens)}/{int(np.median(tok_lens))}/{max(tok_lens)}", flush=True)

    t0 = time.time()
    preds, oks = [], []
    for i, (it, p) in enumerate(zip(items, prompts)):
        ids = mx.array([tok.encode(p, add_special_tokens=False)], dtype=mx.int32)
        if engram is not None and (gate is not None or args.passes > 1):
            logits = engram_looped_forward(model, ids, engram, band=tuple(args.band) if args.band else (16, 32),
                                           passes=args.passes, gate=gate)
        elif engram is not None:
            logits = engram_forward(model, ids, engram)
        else:
            logits = looped_forward(model, ids, band=tuple(args.band) if args.band else None, passes=args.passes, gate=gate)
        last = np.array(logits[0, -1].astype(mx.float32))
        n_ch = len(ids_sets) if args.dataset == "mmlu" else None
        scores = {c: float(max(last[j] for j in ids_sets[c])) for c in LETS}
        pred = max(scores, key=scores.get)
        ok = pred == it["answer"]
        preds.append(pred)
        oks.append(bool(ok))
        mx.clear_cache()
        if (i + 1) % 25 == 0:
            print(f"  {i+1}/{len(prompts)} acc_so_far={sum(oks)/len(oks):.1%} ({time.time()-t0:.0f}s)", flush=True)
    dt = time.time() - t0
    correct = int(sum(oks))
    res = {
        "label": args.label or f"{args.dataset}_{'loop' if args.band else 'base'}_p{args.passes}",
        "model": args.model, "dataset": args.dataset, "n": len(items), "seed": args.seed,
        "band": args.band, "passes": args.passes, "gate": args.gate,
        "correct": correct, "acc": correct / len(items), "elapsed_s": round(dt, 1),
        "engram": args.engram,
        "preds": preds, "ok": oks, "subjects": [it["subject"] for it in items],
        "answers": [it["answer"] for it in items],
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    json.dump(res, open(args.out, "w"), indent=1)
    print(f"RESULT {res['label']}: {correct}/{len(items)} = {res['acc']:.1%} in {dt:.1f}s -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
