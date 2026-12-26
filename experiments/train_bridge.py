"""Muse-N Lab — MuseRecurrence v0 (InputGate) SFT pilot.

Trains only the zero-initialised LoopGate (~2.7M params) on top of the frozen 4-bit
abliterated Muse (vD). Middle band L16..31 (4 motifs) is applied `passes` times.
Init: gate output = 0 -> T=passes output is identical to T=1 (stock vD).

Data: GSM8K train rationales (downloaded to data/gsm8k_train.jsonl), gold solution
targets, direct-answer assistant channel. Loss on target tokens only.

Run with oMLX bundled Python (see muse_n_tools.py docstring).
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

from muse_n_tools import (
    LAB, MODEL_VD, LoopGate, LoopBridge, cross_entropy, format_direct, looped_forward,
)

DATA_GSM8K = LAB / "data" / "gsm8k_train.jsonl"
ADAPTERS = LAB / "adapters"
LOGS = LAB / "logs"


def load_rows():
    return [json.loads(l) for l in open(DATA_GSM8K) if l.strip()]


def clean_answer(a):
    a = re.sub(r"<<[^>]*>>", "", a)
    return " ".join(a.split())


def encode_example(tok, row, max_target=256, max_prompt=512):
    prompt = format_direct(
        tok,
        "Solve the following math problem step by step. Put the final answer after ####.\n\n" + row["question"],
    )
    target = clean_answer(row["answer"]) + "<|eot|>"
    p = tok.encode(prompt, add_special_tokens=False)
    t = tok.encode(target, add_special_tokens=False)
    if len(t) > max_target or len(p) > max_prompt:
        return None
    return p, t


def make_batch(examples, idx):
    """Returns ids [1, L], targets [1, L], mask [1, L] (target positions only)."""
    p, t = examples[idx]
    seq = p + t
    seq = seq[:-1]
    tgt = (p + t)[1:]
    mask = [0.0] * (len(p) - 1) + [1.0] * len(t)
    assert len(seq) == len(tgt) == len(mask)
    return (
        mx.array([seq], dtype=mx.int32),
        mx.array([tgt], dtype=mx.int32),
        mx.array([mask], dtype=mx.float32),
    )


def nll_eval(model, examples, gate, band, passes, n_eval, max_len=512):
    tot, ntok = 0.0, 0
    for i in range(n_eval):
        ids, tgt, mask = make_batch(examples, len(examples) - 1 - i)
        if ids.shape[1] > max_len:
            continue
        logits = looped_forward(model, ids, band=band, passes=passes, gate=gate)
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
    ap.add_argument("--lr", type=float, default=1e-3)
    ap.add_argument("--rank", type=int, default=136)
    ap.add_argument("--band", type=int, nargs=2, default=[16, 32])
    ap.add_argument("--passes", type=int, default=2)
    ap.add_argument("--max-target", type=int, default=256)
    ap.add_argument("--max-len", type=int, default=512)
    ap.add_argument("--train-size", type=int, default=512)
    ap.add_argument("--n-eval", type=int, default=16)
    ap.add_argument("--save-every", type=int, default=25)
    ap.add_argument("--tag", default="muse_recurrence_v0")
    ap.add_argument("--init-gate", default=None)
    ap.add_argument("--bridge", choices=["gate", "v1"], default="gate",
                    help="gate = v0 InputGate only; v1 = InputGate + boundary mixers at global layers in band")
    ap.add_argument("--mixer-layers", type=int, nargs="+", default=[19, 23, 27, 31])
    ap.add_argument("--mixer-rank", type=int, default=64)
    ap.add_argument("--mixer-cap", type=float, default=0.25)
    args = ap.parse_args()

    from mlx_lm import load

    LOGS.mkdir(exist_ok=True); ADAPTERS.mkdir(exist_ok=True)
    out_dir = ADAPTERS / args.tag
    out_dir.mkdir(parents=True, exist_ok=True)

    t0 = time.time()
    model, tok = load(str(MODEL_VD))
    print(f"[load] model in {time.time()-t0:.1f}s", flush=True)
    hidden = model.model.layers[0].input_layernorm.weight.shape[0]
    band = (args.band[0], args.band[1])

    rows = load_rows()
    # deterministic split: first train_size usable rows for train; tail rows held out for NLL
    exs = []
    for r in rows:
        e = encode_example(tok, r, max_target=args.max_target)
        if e is not None:
            exs.append(e)
    print(f"[data] usable {len(exs)}/{len(rows)} rows; target tok mean {np.mean([len(t) for _,t in exs]):.1f} "
          f"p95 {np.percentile([len(t) for _,t in exs],95):.0f}; prompt mean {np.mean([len(p) for p,_ in exs]):.1f}", flush=True)
    # deterministic shuffle (seed 0); first train_size rows train, last 200 held-out NLL pool (disjoint)
    random.Random(0).shuffle(exs)
    train_ex = exs[: args.train_size]
    eval_ex = exs[-200:]
    print(f"[data] train {len(train_ex)} eval_pool {len(eval_ex)}", flush=True)

    if args.bridge == "v1":
        gate = LoopBridge(hidden, rank=args.rank, cap=0.4, mixer_layers=tuple(args.mixer_layers),
                          mixer_rank=args.mixer_rank, mixer_cap=args.mixer_cap)
    else:
        gate = LoopGate(hidden, rank=args.rank)
    if args.init_gate:
        from muse_n_tools import load_bridge
        gate = load_bridge(args.init_gate, hidden=hidden)
    mx.eval(gate.parameters())
    print(f"[bridge] {args.bridge} · params {sum(v.size for _, v in tree_flatten(gate.parameters()))/1e6:.2f}M", flush=True)

    # identity / init check
    ids0, tgt0, mask0 = make_batch(eval_ex, 0)
    l1 = looped_forward(model, ids0, band=band, passes=1)
    l2 = looped_forward(model, ids0, band=band, passes=args.passes, gate=gate)
    mx.eval(l1, l2)
    print(f"[init] max|logit T1 - logit T{args.passes}| = {float(mx.max(mx.abs(l1-l2)).item()):.3e}", flush=True)

    nll1, n1 = nll_eval(model, eval_ex, None, band, 1, args.n_eval, args.max_len)
    nllp, np_ = nll_eval(model, eval_ex, gate, band, args.passes, args.n_eval, args.max_len)
    print(f"[init-eval] T=1 NLL {nll1:.4f} ({n1} tok) | T={args.passes} NLL {nllp:.4f} ({np_} tok)", flush=True)

    opt = optim.AdamW(learning_rate=args.lr, weight_decay=0.0, betas=[0.9, 0.98])

    def loss_fn(g, ids, tgt, mask):
        logits = looped_forward(model, ids, band=band, passes=args.passes, gate=g)
        return cross_entropy(logits, tgt, mask)

    vg = nn.value_and_grad(gate, loss_fn)
    log = {"config": vars(args), "init_max_logit_diff": None, "steps": []}
    t_start = time.time()
    for step in range(args.start + 1, args.start + args.steps + 1):
        i = (step - 1) % len(train_ex)
        ids, tgt, mask = make_batch(train_ex, i)
        if ids.shape[1] > args.max_len:
            ids, tgt, mask = ids[:, -args.max_len:], tgt[:, -args.max_len:], mask[:, -args.max_len:]
        ts = time.time()
        loss, grads = vg(gate, ids, tgt, mask)
        opt.update(gate, grads)
        mx.eval(loss, gate.parameters(), opt.state)
        dt = time.time() - ts
        gnorm = float(mx.sqrt(sum((g * g).sum() for _, g in tree_flatten(grads))).item())
        rec = {"step": step, "loss": float(loss.item()), "grad_norm": gnorm, "len": int(ids.shape[1]), "sec": round(dt, 2)}
        log["steps"].append(rec)
        if step == args.start + 1 or step % 5 == 0 or step == args.start + args.steps:
            print(f"[step {step}] loss {rec['loss']:.4f} gnorm {gnorm:.3f} len {rec['len']} {dt:.2f}s", flush=True)
        if step % args.save_every == 0 or step == args.start + args.steps:
            mx.save_safetensors(str(out_dir / "gate.safetensors"), dict(tree_flatten(gate.parameters())))
            cfg = {"kind": "muse_recurrence_bridge_v1" if args.bridge == "v1" else "muse_recurrence_inputgate_v0",
                   "bridge": args.bridge, "hidden": int(hidden), "rank": args.rank, "cap": 0.4,
                   "mixer_layers": list(args.mixer_layers), "mixer_rank": args.mixer_rank, "mixer_cap": args.mixer_cap,
                   "band": list(band), "passes": args.passes, "steps": step, "lr": args.lr,
                   "train_size": len(train_ex), "source_model": str(MODEL_VD), "tag": args.tag,
                   "data": "data/gsm8k_train.jsonl", "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")}
            json.dump(cfg, open(out_dir / "adapter_config.json", "w"), indent=1)
        mx.clear_cache()

    print(f"[train] {args.steps} steps in {time.time()-t_start:.1f}s ({(time.time()-t_start)/max(args.steps,1):.2f}s/step)", flush=True)
    # post-train evals
    nll1b, _ = nll_eval(model, eval_ex, None, band, 1, args.n_eval, args.max_len)
    for p in [2, 3]:
        nllp, n = nll_eval(model, eval_ex, gate, band, p, args.n_eval, args.max_len)
        print(f"[post-eval] T={p} NLL {nllp:.4f} ({n} tok) vs T=1 NLL {nll1b:.4f} (delta {nllp-nll1b:+.4f})", flush=True)
        log.setdefault("post_eval", {})[f"T{p}_nll"] = nllp
    log["post_eval"]["T1_nll"] = nll1b
    # gate magnitude diagnostics
    flat = dict(tree_flatten(gate.parameters()))
    w2k = "gate.w2.weight" if "gate.w2.weight" in flat else "w2.weight"
    b2k = "gate.w2.bias" if "gate.w2.bias" in flat else "w2.bias"
    w2n = float(mx.sqrt((flat[w2k] ** 2).sum()).item())
    b2n = float(mx.sqrt((flat[b2k] ** 2).sum()).item())
    log["post_eval"]["w2_rms"] = w2n
    log["post_eval"]["b2_rms"] = b2n
    print(f"[gate] ||w2||={w2n:.3f} ||b2||={b2n:.3f}", flush=True)
    mx.save_safetensors(str(out_dir / "gate.safetensors"), dict(tree_flatten(gate.parameters())))
    json.dump(log, open(LOGS / f"{args.tag}_train.json", "w"), indent=1)
    print(f"[saved] {out_dir}", flush=True)


if __name__ == "__main__":
    main()
