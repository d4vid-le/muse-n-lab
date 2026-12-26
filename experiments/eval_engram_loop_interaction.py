"""S2 loop x Engram interaction NLL — 2x2 cells on the exact Engram v2b held-out sets.

Cells: A1 (vD), A4 (bridge v0, T=3, band 16-31), A5c (Engram v2b only), A6 (Engram + bridge).
Reconstructs the same evaluation data as train_engram2.py: 16 held-out GSM8K-trace examples
(tail of the shuffled eval pool, same weighting) and 8 WikiText-2 test chunks (256 tok each,
skip 5000). Records per-item NLLs + token weights so the difference-in-differences CI can be
bootstrapped later. Written to evals/S2_interaction_nll.json (no label/acc → not an eval run).
"""
import argparse
import json
import os
import random
import sys
import time
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import mlx.core as mx
from mlx_lm import load

from muse_n_tools import LAB, MODEL_VD, load_bridge, looped_forward, cross_entropy
from engram_muse import MuseEngram, engram_forward, engram_looped_forward
from train_engram2 import DATA_GSM8K, WIKI_TEST, encode_example, make_batch, load_general_chunks


def load_engram(path):
    path = str(path)
    cfg = json.load(open(os.path.join(path, "engram_config.json")))
    eng = MuseEngram(cfg["hidden"], heads=cfg["heads"], rows=cfg["rows"], dim=cfg["dim"],
                     orders=tuple(cfg["orders"]), sites=tuple(cfg["sites"]), rank=cfg["rank"],
                     pad_id=cfg["pad_id"], gate_cap=cfg.get("gate_cap", 0.5))
    eng.coefs = cfg["coefs"]
    eng.salts = cfg["salts"]
    sd = mx.load(os.path.join(path, "engram.safetensors"))
    eng.emb = sd["emb"]
    for s in cfg["sites"]:
        g = eng.site_gates[str(s)]
        g.w1.weight = sd[f"site_gates.{s}.w1.weight"]
        g.w2.weight = sd[f"site_gates.{s}.w2.weight"]
        g.w2.bias = sd[f"site_gates.{s}.w2.bias"]
    mx.eval(eng.parameters())
    return eng


def forward_cell(model, cell, ids, gate, engram, band, passes):
    if cell == "A1":
        return looped_forward(model, ids)
    if cell == "A4":
        return looped_forward(model, ids, band=band, passes=passes, gate=gate)
    if cell == "A5c":
        return engram_forward(model, ids, engram)
    if cell == "A6":
        return engram_looped_forward(model, ids, engram, band=band, passes=passes, gate=gate)
    raise ValueError(cell)


def eval_domain(model, cell, eval_ex, n_eval, gate, engram, band, passes, max_len=512):
    tot, ntok = 0.0, 0
    items = []
    for i in range(n_eval):
        p, t = eval_ex[len(eval_ex) - 1 - i]
        ids, tgt, mask = make_batch(p, t)
        if ids.shape[1] > max_len:
            continue
        logits = forward_cell(model, cell, ids, gate, engram, band, passes)
        loss = cross_entropy(logits, tgt, mask)
        mx.eval(loss)
        w = float(mask.sum().item())
        l = float(loss.item())
        tot += l * w
        ntok += w
        items.append({"idx": i, "nll": l, "tokens": w})
        mx.clear_cache()
    return tot / max(ntok, 1.0), int(ntok), items


def eval_general(model, cell, chunks, gate, engram, band, passes):
    tot, ntok = 0.0, 0
    items = []
    for j, c in enumerate(chunks):
        ids = mx.array([c[:-1]], dtype=mx.int32)
        tgt = mx.array([c[1:]], dtype=mx.int32)
        logits = forward_cell(model, cell, ids, gate, engram, band, passes)
        loss = cross_entropy(logits, tgt, None)
        mx.eval(loss)
        l = float(loss.item())
        w = len(c) - 1
        tot += l * w
        ntok += w
        items.append({"idx": j, "nll": l, "tokens": w})
        mx.clear_cache()
    return tot / max(ntok, 1.0), int(ntok), items


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gate", default=str(LAB / "adapters" / "muse_recurrence_v0" / "gate.safetensors"))
    ap.add_argument("--engram", default=str(LAB / "adapters" / "muse_engram_v2b"))
    ap.add_argument("--passes", type=int, default=3)
    ap.add_argument("--n-eval", type=int, default=16)
    ap.add_argument("--general-eval-chunks", type=int, default=8)
    ap.add_argument("--out", default=str(LAB / "evals" / "S2_interaction_nll.json"))
    args = ap.parse_args()

    t_all = time.time()
    model, tok = load(str(MODEL_VD))
    gate = load_bridge(args.gate, hidden=model.model.layers[0].input_layernorm.weight.shape[0])
    engram = load_engram(args.engram)
    band = (16, 32)

    rows = [json.loads(l) for l in open(DATA_GSM8K) if l.strip()]
    exs = [e for r in rows if (e := encode_example(tok, r)) is not None]
    random.Random(0).shuffle(exs)
    eval_ex = exs[-200:]
    gen_eval = load_general_chunks(tok, WIKI_TEST, 256, args.general_eval_chunks, skip_tokens=5000)
    print(f"[data] eval pool {len(eval_ex)} · general chunks {len(gen_eval)} · n_eval {args.n_eval}", flush=True)

    out = {"label": "S2_interaction_nll", "dataset": "s2_heldout_nll", "band": list(band),
           "passes": args.passes, "gate": os.path.relpath(args.gate, LAB) if os.path.isabs(args.gate) else args.gate,
           "engram": os.path.relpath(args.engram, LAB) if os.path.isabs(args.engram) else args.engram,
           "cells": {}, "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")}
    for cell in ["A1", "A4", "A5c", "A6"]:
        t0 = time.time()
        dn, dt, ditems = eval_domain(model, cell, eval_ex, args.n_eval, gate, engram, band, args.passes)
        gn, gt, gitems = eval_general(model, cell, gen_eval, gate, engram, band, args.passes)
        out["cells"][cell] = {"domain_nll": dn, "domain_tokens": dt, "domain_items": ditems,
                              "general_nll": gn, "general_tokens": gt, "general_items": gitems,
                              "elapsed_s": round(time.time() - t0, 1)}
        print(f"[{cell}] domain NLL {dn:.4f} ({dt} tok) · general NLL {gn:.4f} ({gt} tok) · {time.time()-t0:.0f}s", flush=True)

    c = out["cells"]
    # difference-in-differences on NLL: loop effect without table minus loop effect with table
    # positive = the table and loop are less additive than expected (sub-additive), negative = synergy
    dd_dom = (c["A6"]["domain_nll"] - c["A4"]["domain_nll"]) - (c["A5c"]["domain_nll"] - c["A1"]["domain_nll"])
    dd_gen = (c["A6"]["general_nll"] - c["A4"]["general_nll"]) - (c["A5c"]["general_nll"] - c["A1"]["general_nll"])
    out["loop_effect_without_table"] = {"domain_nll_delta": c["A4"]["domain_nll"] - c["A1"]["domain_nll"],
                                        "general_nll_delta": c["A4"]["general_nll"] - c["A1"]["general_nll"]}
    out["engram_effect_without_loop"] = {"domain_nll_delta": c["A5c"]["domain_nll"] - c["A1"]["domain_nll"],
                                         "general_nll_delta": c["A5c"]["general_nll"] - c["A1"]["general_nll"]}
    out["did_nll"] = {"domain": dd_dom, "general": dd_gen,
                      "definition": "(A6-A4) - (A5c-A1) on NLL"}
    out["elapsed_s"] = round(time.time() - t_all, 1)
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    json.dump(out, open(args.out, "w"), indent=1)
    print(f"[DiD] domain {dd_dom:+.4f} nats · general {dd_gen:+.4f} nats -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
