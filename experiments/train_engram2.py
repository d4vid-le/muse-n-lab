"""Muse-Engram v2 pilot — safer hash n-gram graft with general-text mix and smaller gates.

Why v2: v1 (GSM8K-train only, 4 sites, rank 64, cap 0.5, lr 2e-3, 120 steps) cut held-out
trace NLL by 36.8% but broke knowledge MCQs (MMLU 85->72, CMMLU 66->38.7) -> G1 failed.
v2 changes: mixed general prose in the SFT stream, fewer sites, lower rank/cap/lr, and
reports held-out domain NLL + general-text NLL separately (S2-style) alongside MMLU/CMMLU.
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
from mlx.utils import tree_flatten

from muse_n_tools import LAB, MODEL_VD, cross_entropy, format_direct
from engram_muse import MuseEngram, engram_forward

DATA_GSM8K = LAB / "data" / "gsm8k_train.jsonl"
WIKI_TRAIN = LAB / "data" / "wikitext2_train.txt"
WIKI_TEST = LAB / "data" / "wikitext2_test.txt"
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


def load_general_chunks(tok, path, chunk_len, max_chunks, skip_tokens=0):
    text = Path(path).read_text(errors="ignore")
    ids = tok.encode(text, add_special_tokens=False)
    ids = ids[skip_tokens:]
    chunks = []
    for i in range(0, len(ids) - chunk_len, chunk_len):
        chunks.append(ids[i:i + chunk_len])
        if len(chunks) >= max_chunks:
            break
    return chunks


def nll_eval_examples(model, engram, examples, n_eval, max_len=512, base_only=False):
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


def nll_eval_general(model, engram, chunks, base_only=False):
    tot, ntok = 0.0, 0
    for c in chunks:
        ids = mx.array([c[:-1]], dtype=mx.int32)
        tgt = mx.array([c[1:]], dtype=mx.int32)
        logits = engram_forward(model, ids, None) if base_only else engram_forward(model, ids, engram)
        loss = cross_entropy(logits, tgt, None)
        mx.eval(loss)
        tot += float(loss.item()) * len(c[1:])
        ntok += len(c[1:])
        mx.clear_cache()
    return tot / max(ntok, 1.0), int(ntok)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=120)
    ap.add_argument("--lr", type=float, default=5e-4)
    ap.add_argument("--heads", type=int, default=4)
    ap.add_argument("--rows", type=int, default=1 << 18)
    ap.add_argument("--dim", type=int, default=32)
    ap.add_argument("--sites", type=int, nargs="+", default=[0, 11])
    ap.add_argument("--rank", type=int, default=32)
    ap.add_argument("--gate-cap", type=float, default=0.1)
    ap.add_argument("--general-frac", type=float, default=0.5)
    ap.add_argument("--chunk-len", type=int, default=256)
    ap.add_argument("--train-size", type=int, default=512)
    ap.add_argument("--n-eval", type=int, default=16)
    ap.add_argument("--general-eval-chunks", type=int, default=8)
    ap.add_argument("--save-every", type=int, default=30)
    ap.add_argument("--tag", default="muse_engram_v2a")
    ap.add_argument("--seed", type=int, default=None,
                    help="optional replication seed (data shuffle + init + hash coefficients); omit for the original v2b recipe")
    args = ap.parse_args()

    from mlx_lm import load

    LOGS.mkdir(exist_ok=True); ADAPTERS.mkdir(exist_ok=True)
    out_dir = ADAPTERS / args.tag
    out_dir.mkdir(parents=True, exist_ok=True)
    model, tok = load(str(MODEL_VD))
    hidden = model.model.layers[0].input_layernorm.weight.shape[0]

    rows = [json.loads(l) for l in open(DATA_GSM8K) if l.strip()]
    exs = [e for r in rows if (e := encode_example(tok, r)) is not None]
    random.Random(0 if args.seed is None else args.seed).shuffle(exs)
    train_ex = exs[: args.train_size]
    eval_ex = exs[-200:]

    gen_chunks = load_general_chunks(tok, WIKI_TRAIN, args.chunk_len, 4000, skip_tokens=2000)
    gen_eval = load_general_chunks(tok, WIKI_TEST, args.chunk_len, args.general_eval_chunks, skip_tokens=5000)
    print(f"[data] gsm8k train {len(train_ex)} · eval pool {len(eval_ex)} · general chunks {len(gen_chunks)} · general eval chunks {len(gen_eval)}", flush=True)

    if args.seed is not None:
        mx.random.seed(args.seed + 101)
    engram = MuseEngram(hidden, heads=args.heads, rows=args.rows, dim=args.dim, sites=tuple(args.sites),
                        rank=args.rank, gate_cap=args.gate_cap, seed=7 if args.seed is None else args.seed)
    mx.eval(engram.parameters())
    n_params = sum(v.size for _, v in tree_flatten(engram.parameters()))
    print(f"[engram] params {n_params/1e6:.2f}M · heads {args.heads} · rows {args.rows} · dim {args.dim} · sites {args.sites} · rank {args.rank} · cap {args.gate_cap} · lr {args.lr}", flush=True)

    ids0, tgt0, mask0 = make_batch(*eval_ex[0])
    l_base = engram_forward(model, ids0, None)
    l_eng = engram_forward(model, ids0, engram)
    mx.eval(l_base, l_eng)
    print(f"[init] max|logit base - logit engram| = {float(mx.max(mx.abs(l_base-l_eng)).item()):.3e}", flush=True)

    d_base, n1 = nll_eval_examples(model, engram, eval_ex, args.n_eval, base_only=True)
    g_base, gn1 = nll_eval_general(model, engram, gen_eval, base_only=True)
    print(f"[init-eval] domain NLL {d_base:.4f} ({n1} tok) | general NLL {g_base:.4f} ({gn1} tok)", flush=True)

    opt = optim.AdamW(learning_rate=args.lr, weight_decay=0.0, betas=[0.9, 0.98])

    def loss_fn(eng, ids, tgt, mask):
        logits = engram_forward(model, ids, eng)
        return cross_entropy(logits, tgt, mask)

    vg = nn.value_and_grad(engram, loss_fn)
    log = {"config": vars(args), "params_m": round(n_params / 1e6, 2), "steps": []}
    t_start = time.time()
    g_i = 0
    for step in range(1, args.steps + 1):
        use_general = (args.general_frac > 0) and ((step - 1) % 100) < int(round(args.general_frac * 100))
        if use_general:
            c = gen_chunks[g_i % len(gen_chunks)]; g_i += 1
            seq = c[:-1]; tgt = c[1:]
            ids = mx.array([seq], dtype=mx.int32); tgt = mx.array([tgt], dtype=mx.int32)
            mask = mx.ones((1, len(seq)), dtype=mx.float32)
            src = "general"
        else:
            p, t = train_ex[(step - 1) % len(train_ex)]
            ids, tgt, mask = make_batch(p, t)
            src = "gsm8k"
        if ids.shape[1] > 512:
            ids, tgt, mask = ids[:, :512], tgt[:, :512], mask[:, :512]
        ts = time.time()
        loss, grads = vg(engram, ids, tgt, mask)
        opt.update(engram, grads)
        mx.eval(loss, engram.parameters(), opt.state)
        dt = time.time() - ts
        rec = {"step": step, "loss": float(loss.item()), "src": src, "len": int(ids.shape[1]), "sec": round(dt, 2)}
        log["steps"].append(rec)
        if step == 1 or step % 10 == 0 or step == args.steps:
            print(f"[step {step}] {src:7s} loss {rec['loss']:.4f} len {rec['len']} {dt:.2f}s", flush=True)
        if step % args.save_every == 0 or step == args.steps:
            mx.save_safetensors(str(out_dir / "engram.safetensors"), dict(tree_flatten(engram.parameters())))
            cfg = {"kind": "muse_engram_v2", "hidden": int(hidden), "heads": args.heads, "rows": args.rows, "dim": args.dim,
                   "orders": engram.orders, "coefs": engram.coefs, "salts": engram.salts, "sites": list(args.sites),
                   "rank": args.rank, "gate_cap": args.gate_cap, "steps": step, "lr": args.lr,
                   "general_frac": args.general_frac, "pad_id": engram.pad_id,
                   "seed": args.seed,
                   "source_model": str(MODEL_VD), "data": "data/gsm8k_train.jsonl + data/wikitext2_train.txt",
                   "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")}
            json.dump(cfg, open(out_dir / "engram_config.json", "w"), indent=1)
        mx.clear_cache()

    print(f"[train] {args.steps} steps in {time.time()-t_start:.1f}s ({(time.time()-t_start)/max(args.steps,1):.2f}s/step)", flush=True)
    d_b, _ = nll_eval_examples(model, engram, eval_ex, args.n_eval, base_only=True)
    d_e, n = nll_eval_examples(model, engram, eval_ex, args.n_eval)
    g_b, _ = nll_eval_general(model, engram, gen_eval, base_only=True)
    g_e, gn = nll_eval_general(model, engram, gen_eval)
    print(f"[post-eval] domain NLL {d_b:.4f} -> {d_e:.4f} (delta {d_e-d_b:+.4f}, {100*(d_b-d_e)/d_b:+.2f}%) [{n} tok]", flush=True)
    print(f"[post-eval] general NLL {g_b:.4f} -> {g_e:.4f} (delta {g_e-g_b:+.4f}, {100*(g_b-g_e)/g_b:+.2f}%) [{gn} tok]", flush=True)
    log["post_eval"] = {"base_nll": d_b, "engram_nll": d_e, "tokens": n,
                        "general_base_nll": g_b, "general_engram_nll": g_e, "general_tokens": gn}
    mx.save_safetensors(str(out_dir / "engram.safetensors"), dict(tree_flatten(engram.parameters())))
    json.dump(log, open(LOGS / f"{args.tag}_train.json", "w"), indent=1)
    print(f"[saved] {out_dir}", flush=True)


if __name__ == "__main__":
    main()
