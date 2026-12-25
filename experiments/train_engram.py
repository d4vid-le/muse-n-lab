"""Muse-Engram v1 SFT pilot — train only the hash n-gram table + read gates on frozen Muse vD.

Init: all read gates zero -> logits identical to vD. Data: GSM8K train gold traces (as in
train_bridge.py). Eval: held-out target-token NLL (new text) vs base, plus optional MMLU
via eval_mc with --engram.
"""
import argparse
import json
import os
import random
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mlx.core as mx
import mlx.nn as nn
import mlx.optimizers as optim
from mlx.utils import tree_flatten, tree_unflatten

from muse_n_tools import LAB, MODEL_VD, cross_entropy, format_direct
from engram_muse import MuseEngram, engram_forward

DATA_GSM8K = LAB / "data" / "gsm8k_train.jsonl"
ADAPTERS = LAB / "adapters"
LOGS = LAB / "logs"


def clean_answer(a):
    return " ".join(re.sub(r"<<[^>]*>>", "", a).split())


def encode_example(tok, row, max_target=256, max_prompt=512):
    prompt = format_direct(tok, "Solve the following math problem step by step. Put the final answer after ####.\n\n" + row["question"])
    target = clean_answer(row["answer"]) + "<|eot|>"
    p = tok.encode(prompt, add_special_tokens=False)
    t = tok.encode(target, add_special_tokens=False)
    if len(t) > max_target or len(p) > max_prompt:
        return None
    return p, t


def make_batch(p, t):
    seq = (p + t)[:-1]
    tgt = (p + t)[1:]
    mask = [0.0] * (len(p) - 1) + [1.0] * len(t)
    return mx.array([seq], dtype=mx.int32), mx.array([tgt], dtype=mx.int32), mx.array([mask], dtype=mx.float32)


def nll_eval(model, engram, examples, n_eval, max_len=512, base_only=False):
    tot, ntok = 0.0, 0
    for i in range(n_eval):
        p, t = examples[len(examples) - 1 - i]
        ids, tgt, mask = make_batch(p, t)
        if ids.shape[1] > max_len:
            continue
        logits = engram_forward(model, ids, None) if base_only else engram_forward(model, ids, engram)
        loss = cross_entropy(logits, tgt, mask)
        mx.eval(loss)
        w = float(mask.sum().item())
        tot += float(loss.item()) * w
        ntok += w
        mx.clear_cache()
    return tot / max(ntok, 1.0), int(ntok)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=60)
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--lr", type=float, default=2e-3)
    ap.add_argument("--heads", type=int, default=4)
    ap.add_argument("--rows", type=int, default=1 << 18)
    ap.add_argument("--dim", type=int, default=32)
    ap.add_argument("--sites", type=int, nargs="+", default=[0, 11, 19, 27])
    ap.add_argument("--rank", type=int, default=64)
    ap.add_argument("--max-target", type=int, default=256)
    ap.add_argument("--max-len", type=int, default=512)
    ap.add_argument("--train-size", type=int, default=512)
    ap.add_argument("--n-eval", type=int, default=16)
    ap.add_argument("--save-every", type=int, default=25)
    ap.add_argument("--tag", default="muse_engram_v0")
    args = ap.parse_args()

    from mlx_lm import load

    LOGS.mkdir(exist_ok=True); ADAPTERS.mkdir(exist_ok=True)
    out_dir = ADAPTERS / args.tag
    out_dir.mkdir(parents=True, exist_ok=True)
    model, tok = load(str(MODEL_VD))
    hidden = model.model.layers[0].input_layernorm.weight.shape[0]

    rows = [json.loads(l) for l in open(DATA_GSM8K) if l.strip()]
    exs = [e for r in rows if (e := encode_example(tok, r, args.max_target)) is not None]
    random.Random(0).shuffle(exs)
    train_ex = exs[: args.train_size]
    eval_ex = exs[-200:]

    engram = MuseEngram(hidden, heads=args.heads, rows=args.rows, dim=args.dim, sites=tuple(args.sites), rank=args.rank)
    mx.eval(engram.parameters())
    n_params = sum(v.size for _, v in tree_flatten(engram.parameters()))
    print(f"[engram] params {n_params/1e6:.2f}M · heads {args.heads} · rows {args.rows} · dim {args.dim} · sites {args.sites} · rank {args.rank}", flush=True)

    ids0, tgt0, mask0 = make_batch(*eval_ex[0])
    l_base = engram_forward(model, ids0, None)
    l_eng = engram_forward(model, ids0, engram)
    mx.eval(l_base, l_eng)
    print(f"[init] max|logit base - logit engram| = {float(mx.max(mx.abs(l_base-l_eng)).item()):.3e}", flush=True)

    nll_base, n1 = nll_eval(model, engram, eval_ex, args.n_eval, args.max_len, base_only=True)
    nll_e0, _ = nll_eval(model, engram, eval_ex, args.n_eval, args.max_len)
    print(f"[init-eval] base NLL {nll_base:.4f} ({n1} tok) | engram-init NLL {nll_e0:.4f}", flush=True)

    opt = optim.AdamW(learning_rate=args.lr, weight_decay=0.0, betas=[0.9, 0.98])

    def loss_fn(eng, ids, tgt, mask):
        logits = engram_forward(model, ids, eng)
        return cross_entropy(logits, tgt, mask)

    vg = nn.value_and_grad(engram, loss_fn)
    log = {"config": vars(args), "params_m": round(n_params / 1e6, 2), "steps": []}
    t_start = time.time()
    for step in range(args.start + 1, args.start + args.steps + 1):
        i = (step - 1) % len(train_ex)
        ids, tgt, mask = make_batch(*train_ex[i])
        if ids.shape[1] > args.max_len:
            ids, tgt, mask = ids[:, -args.max_len:], tgt[:, -args.max_len:], mask[:, -args.max_len:]
        ts = time.time()
        loss, grads = vg(engram, ids, tgt, mask)
        opt.update(engram, grads)
        mx.eval(loss, engram.parameters(), opt.state)
        dt = time.time() - ts
        rec = {"step": step, "loss": float(loss.item()), "len": int(ids.shape[1]), "sec": round(dt, 2)}
        log["steps"].append(rec)
        if step == args.start + 1 or step % 5 == 0 or step == args.start + args.steps:
            print(f"[step {step}] loss {rec['loss']:.4f} len {rec['len']} {dt:.2f}s", flush=True)
        if step % args.save_every == 0 or step == args.start + args.steps:
            mx.save_safetensors(str(out_dir / "engram.safetensors"), dict(tree_flatten(engram.parameters())))
            cfg = {"kind": "muse_engram_v1", "hidden": int(hidden), "heads": args.heads, "rows": args.rows, "dim": args.dim,
                   "orders": engram.orders, "coefs": engram.coefs, "salts": engram.salts, "sites": list(args.sites),
                   "rank": args.rank, "steps": step, "lr": args.lr, "pad_id": engram.pad_id,
                   "source_model": str(MODEL_VD), "data": "data/gsm8k_train.jsonl",
                   "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")}
            json.dump(cfg, open(out_dir / "engram_config.json", "w"), indent=1)
        mx.clear_cache()

    print(f"[train] {args.steps} steps in {time.time()-t_start:.1f}s ({(time.time()-t_start)/max(args.steps,1):.2f}s/step)", flush=True)
    nll_b, _ = nll_eval(model, engram, eval_ex, args.n_eval, args.max_len, base_only=True)
    nll_e, n = nll_eval(model, engram, eval_ex, args.n_eval, args.max_len)
    print(f"[post-eval] engram NLL {nll_e:.4f} ({n} tok) vs base NLL {nll_b:.4f} (delta {nll_e-nll_b:+.4f}, {100*(nll_b-nll_e)/nll_b:+.2f}%)", flush=True)
    log["post_eval"] = {"base_nll": nll_b, "engram_nll": nll_e, "tokens": n}
    mx.save_safetensors(str(out_dir / "engram.safetensors"), dict(tree_flatten(engram.parameters())))
    json.dump(log, open(LOGS / f"{args.tag}_train.json", "w"), indent=1)
    print(f"[saved] {out_dir}", flush=True)


if __name__ == "__main__":
    main()
