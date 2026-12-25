"""Muse-N lab tools: traceable forward with optional middle-band looping + InputGate.

Text tower only (mlx_lm.models.muse_glimmer.Model). Works with the oMLX-bundled Python 3.11:

  PY=/Applications/oMLX.app/Contents/Resources/Python/cpython-3.11/bin/python3.11
  PYTHONPATH=/Applications/oMLX.app/Contents/Resources/Python/framework-mlx-base/lib/python3.11/site-packages \
    $PY experiments/eval_mc.py ...
"""
import os
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import sys
import time
from pathlib import Path

import numpy as np
import mlx.core as mx
import mlx.nn as nn

LAB = Path(__file__).resolve().parents[1]
HUB = LAB.parent
MODEL_BUNDLE = LAB / "models" / "Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp"
MODEL_VD = MODEL_BUNDLE / "Muse-Glimmer-1.5-30B-INT4-MLX-abliterated"
MODEL_DRAFT = MODEL_BUNDLE / "Muse-Glimmer-1.5-30B-DFlash2-MLX-4bit"
MODEL_STOCK = HUB / "Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit" / "Muse-Glimmer-1.5-30B-INT4-MLX"

EVAL_DATA = "/Applications/oMLX.app/Contents/Resources/omlx/eval/data"
AIME_DATA = HUB / "abliteration-lab" / "data" / "aime_2024.jsonl"

STOP_IDS = {200001, 200008}
EOM_ID = 200007
DEFAULT_DATE = "2026-12-25"
LETS = "ABCD"


def format_prompt(tok, user_text, reasoning_effort="low", system=None, current_date=DEFAULT_DATE):
    msgs = []
    if system is not None:
        msgs.append({"role": "system", "content": system})
    msgs.append({"role": "user", "content": user_text})
    return tok.apply_chat_template(
        msgs, add_generation_prompt=True, tokenize=False,
        reasoning_effort=reasoning_effort, current_date=current_date,
    )


def format_direct(tok, user_text, reasoning_effort="low"):
    """Direct-answer channel (no visible thinking), as used by the Dec-20 MMLU check."""
    return format_prompt(tok, user_text, reasoning_effort=reasoning_effort) + " to=user<|message|>"


def letter_ids(tok):
    out = {}
    for c in LETS:
        ids = set(tok.encode(c, add_special_tokens=False)) | set(tok.encode(" " + c, add_special_tokens=False))
        ids.discard(200000)  # bos
        out[c] = sorted(ids)
    return out


def logits_from_hidden(model, out):
    if getattr(model, "tie_word_embeddings", False):
        logits = model.model.embed_tokens.as_linear(out)
    else:
        logits = model.lm_head(out)
    logits = logits * model.args.output_multiplier
    cap = model.args.final_logit_softcapping
    return mx.tanh(logits / cap) * cap


class LoopGate(nn.Module):
    """Zero-initialised input gate for pass >= 2 (Post-Training Loops, arXiv:2612.36244).

    Pass 2+ input = h_in + clip(gate * (rms_match(s_prev) - h_in), cap * ||h_in||).
    `gain` starts at 0, so every pass after the first initially receives exactly h_in
    and the looped model reproduces the single-pass model at initialisation.
    """

    def __init__(self, hidden=6656, rank=136, cap=0.4):
        super().__init__()
        self.cap = float(cap)
        self.w1 = nn.Linear(2 * hidden, rank, bias=False)
        self.w2 = nn.Linear(rank, hidden, bias=True)
        # zero-initialised output projection: correction starts at 0 (identity at init)
        self.w1.weight = (mx.random.normal(self.w1.weight.shape, dtype=mx.float32) * (1.0 / np.sqrt(2 * hidden)))
        self.w2.weight = mx.zeros_like(self.w2.weight)
        self.w2.bias = mx.zeros_like(self.w2.bias)

    def __call__(self, h_in, s_prev):
        hf = h_in.astype(mx.float32)
        sf = s_prev.astype(mx.float32)
        rms_h = mx.sqrt(mx.mean(hf * hf, axis=-1, keepdims=True) + 1e-6)
        rms_s = mx.sqrt(mx.mean(sf * sf, axis=-1, keepdims=True) + 1e-6)
        s_hat = sf * (rms_h / rms_s)
        x = mx.concatenate([hf / rms_h, s_hat / rms_h], axis=-1)
        delta = self.w2(nn.tanh(self.w1(x)))
        dn = mx.sqrt(mx.mean(delta * delta, axis=-1, keepdims=True) + 1e-6)
        scale = mx.minimum(1.0, (self.cap * rms_h) / (dn + 1e-6))
        delta = delta * scale
        return (hf + delta).astype(h_in.dtype)


def looped_forward(model, ids, cache=None, band=None, passes=1, gate=None, return_hidden=False):
    """Muse text-tower forward with an optional weight-tied loop over model.layers[a:b].

    cache=None is the scoring / training path (full-sequence causal + sliding-window masks).
    KV-cache decoding is NOT supported for passes>1 here (pass-per-application caches differ).
    """
    m = model.model
    h = m.embed_tokens(ids)
    h = mx.fast.rms_norm(h, None, m.embed_eps)
    if cache is None:
        cache = [None] * len(m.layers)
    masks = m._masks(h, cache)

    n = len(m.layers)
    if band is None or passes <= 1:
        a, b = 0, 0
    else:
        a, b = band
        assert 0 <= a < b <= n

    for i in range(0, a):
        h = m.layers[i](h, masks[i], cache[i])

    if a == 0 and b == 0:
        for i in range(0, n):
            h = m.layers[i](h, masks[i], cache[i])
    else:
        h_in = h
        state = None
        for p in range(passes):
            x = h_in if (p == 0 or gate is None) else gate(h_in, state)
            hs = x
            for i in range(a, b):
                hs = m.layers[i](hs, masks[i], cache[i])
            state = hs
        h = state
        for i in range(b, n):
            h = m.layers[i](h, masks[i], cache[i])

    out = m.norm(h)
    logits = logits_from_hidden(model, out)
    if return_hidden:
        return logits, out
    return logits


def cross_entropy(logits, targets, mask=None):
    """logits [B, S, V] predicting targets [B, S] (already shifted); mask [B, S] float/bool."""
    logits = logits.astype(mx.float32)
    lse = mx.logsumexp(logits, axis=-1)
    tgt = mx.take_along_axis(logits, targets[..., None], axis=-1)[..., 0]
    nll = lse - tgt
    if mask is not None:
        m = mask.astype(mx.float32)
        return (nll * m).sum() / mx.maximum(m.sum(), 1.0)
    return nll.mean()
