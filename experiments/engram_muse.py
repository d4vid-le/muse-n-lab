"""Muse-Engram — hash n-gram conditional memory graft for frozen Muse (design v1).

Untrained Muse has no n-gram table. This module adds one:
  * H hash heads over token 2/3-grams (per-head order, random polynomial hash mod R)
  * one shared embedding table [H*R, D] (float32, trainable)
  * at S read sites (layer indices; 0 = right after embedding norm, i = before layer i)
    a zero-initialised bottleneck gate adds delta = w2(tanh(w1([norm(h), norm(e)]))) to h.

Gate outputs start at zero, so with zero-init the whole model is identical to stock vD.
Trainable = table + site gates only; base 4-bit weights frozen.

See experiments/engram_muse.py, arXiv:2601.07372 (Engram), 2612.13575 (N-gram PLE),
2611.23386 (Chorus), 2611.20415 (incremental n-gram training onto pretrained LMs).
"""
import numpy as np
import mlx.core as mx
import mlx.nn as nn


class EngramSite(nn.Module):
    def __init__(self, hidden, engram_dim, rank=64, cap=0.5):
        super().__init__()
        self.cap = float(cap)
        self.w1 = nn.Linear(hidden + engram_dim, rank, bias=False)
        self.w2 = nn.Linear(rank, hidden, bias=True)
        self.w1.weight = mx.random.normal(self.w1.weight.shape, dtype=mx.float32) * (1.0 / np.sqrt(hidden + engram_dim))
        self.w2.weight = mx.zeros_like(self.w2.weight)
        self.w2.bias = mx.zeros_like(self.w2.bias)

    def __call__(self, h, e):
        hf = h.astype(mx.float32)
        ef = e.astype(mx.float32)
        hn = mx.sqrt(mx.mean(hf * hf, axis=-1, keepdims=True) + 1e-6)
        en = mx.sqrt(mx.mean(ef * ef, axis=-1, keepdims=True) + 1e-6)
        x = mx.concatenate([hf / hn, ef / en], axis=-1)
        delta = self.w2(nn.tanh(self.w1(x)))
        # bounded correction (cap * rms(h)); v1 used 0.5, v2 can lower it
        dn = mx.sqrt(mx.mean(delta * delta, axis=-1, keepdims=True) + 1e-6)
        scale = mx.minimum(1.0, (self.cap * hn) / (dn + 1e-6))
        return (hf + delta * scale).astype(h.dtype)


class MuseEngram(nn.Module):
    def __init__(self, hidden=6656, heads=4, rows=1 << 18, dim=32, orders=(2, 3), sites=(0, 11, 19, 27),
                 rank=64, pad_id=200018, seed=7, gate_cap=0.5):
        super().__init__()
        self.heads, self.rows, self.dim, self.pad_id = heads, rows, dim, pad_id
        self.gate_cap = float(gate_cap)
        self.orders = [orders[h % len(orders)] for h in range(heads)]
        rng = np.random.default_rng(seed)
        # odd multipliers per head and position; mod R
        self.coefs = [[int(rng.integers(1, rows, dtype=np.int64)) | 1 for _ in range(3)] for _ in range(heads)]
        self.salts = [int(rng.integers(0, rows)) for _ in range(heads)]
        self.emb = mx.random.normal((heads * rows, dim), dtype=mx.float32) * 0.02
        self.sites = tuple(sites)
        self.site_gates = {str(s): EngramSite(hidden, heads * dim, rank=rank, cap=gate_cap) for s in self.sites}

    def lookup(self, ids):
        """ids int32 [B, L] -> e [B, L, heads*dim] float32."""
        B, L = ids.shape
        vectors = []
        for h in range(self.heads):
            n = self.orders[h]
            idx = mx.full((B, L), self.salts[h], dtype=mx.int32)
            for j in range(n):  # j=0 is current token
                if j == 0:
                    x = ids
                else:
                    x = mx.concatenate([mx.full((B, j), self.pad_id, dtype=mx.int32), ids[:, :-j]], axis=1)
                idx = (idx + x * self.coefs[h][j]) % self.rows
            flat = (idx + h * self.rows).reshape(-1)
            vec = self.emb[flat].reshape(B, L, self.dim)
            vectors.append(vec)
        return mx.concatenate(vectors, axis=-1)

    def apply(self, site, h, e):
        g = self.site_gates[str(site)]
        return g(h, e)


def engram_forward(model, ids, engram, return_hidden=False):
    """Muse text tower forward with Engram injections at `engram.sites` (site i before layer i;
    site 0 = right after embedding norm)."""
    m = model.model
    h = m.embed_tokens(ids)
    h = mx.fast.rms_norm(h, None, m.embed_eps)
    cache = [None] * len(m.layers)
    masks = m._masks(h, cache)
    e = engram.lookup(ids) if engram is not None else None
    sites = set(engram.sites) if engram is not None else set()
    for i, (layer, mask) in enumerate(zip(m.layers, masks)):
        if i in sites:
            h = engram.apply(i, h, e)
        h = layer(h, mask, None)
    out = m.norm(h)
    from muse_n_tools import logits_from_hidden
    logits = logits_from_hidden(model, out)
    if return_hidden:
        return logits, out
    return logits


def engram_looped_forward(model, ids, engram, band=(16, 32), passes=1, gate=None):
    """Engram + frozen-weight loop combined (arm A6).

    Engram read sites are applied wherever they fall: pre-band sites once on the entry,
    sites inside the band on every pass (before that layer), post-band sites once on exit.
    The loop gate/mixers act exactly as in `muse_n_tools.looped_forward` (no KV cache; full-seq path).
    """
    from muse_n_tools import logits_from_hidden
    m = model.model
    n = len(m.layers)
    a, b = (band if (band is not None and passes > 1) else (0, 0))
    h = m.embed_tokens(ids)
    h = mx.fast.rms_norm(h, None, m.embed_eps)
    cache = [None] * n
    masks = m._masks(h, cache)
    e = engram.lookup(ids) if engram is not None else None
    sites = set(engram.sites) if engram is not None else set()

    if a == 0 and b == 0:
        for i in range(n):
            if i in sites:
                h = engram.apply(i, h, e)
            h = m.layers[i](h, masks[i], cache[i])
    else:
        for i in range(0, a):
            if i in sites:
                h = engram.apply(i, h, e)
            h = m.layers[i](h, masks[i], cache[i])
        h_in = h
        state = None
        for p in range(passes):
            prev_ref = state
            x = h_in if (p == 0 or gate is None) else gate(h_in, state)
            hs = x
            for i in range(a, b):
                if i in sites:
                    hs = engram.apply(i, hs, e)
                if p > 0 and gate is not None and hasattr(gate, "apply_mix"):
                    hs = gate.apply_mix(i, hs, prev_ref)
                hs = m.layers[i](hs, masks[i], cache[i])
            state = hs
        h = state
        for i in range(b, n):
            if i in sites:
                h = engram.apply(i, h, e)
            h = m.layers[i](h, masks[i], cache[i])

    out = m.norm(h)
    return logits_from_hidden(model, out)
