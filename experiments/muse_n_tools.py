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

import json
import re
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


class BoundaryMixer(nn.Module):
    """Zero-init cross-pass mixer applied at global layers inside the band on passes >= 2.

    h <- h + clip(W2 tanh(W1 [norm(h); rms_match(s_prev)]), cap * rms(h)).  Output projection
    is zero at init, so the bridge starts as the exact identity (T=1) like the InputGate.
    """

    def __init__(self, hidden=6656, rank=64, cap=0.25):
        super().__init__()
        self.cap = float(cap)
        self.w1 = nn.Linear(2 * hidden, rank, bias=False)
        self.w2 = nn.Linear(rank, hidden, bias=True)
        self.w1.weight = mx.random.normal(self.w1.weight.shape, dtype=mx.float32) * (1.0 / np.sqrt(2 * hidden))
        self.w2.weight = mx.zeros_like(self.w2.weight)
        self.w2.bias = mx.zeros_like(self.w2.bias)

    def __call__(self, h, s_prev):
        hf = h.astype(mx.float32)
        sf = s_prev.astype(mx.float32)
        rms_h = mx.sqrt(mx.mean(hf * hf, axis=-1, keepdims=True) + 1e-6)
        rms_s = mx.sqrt(mx.mean(sf * sf, axis=-1, keepdims=True) + 1e-6)
        s_hat = sf * (rms_h / rms_s)
        x = mx.concatenate([hf / rms_h, s_hat / rms_h], axis=-1)
        delta = self.w2(nn.tanh(self.w1(x)))
        dn = mx.sqrt(mx.mean(delta * delta, axis=-1, keepdims=True) + 1e-6)
        scale = mx.minimum(1.0, (self.cap * rms_h) / (dn + 1e-6))
        return (hf + delta * scale).astype(h.dtype)


class LoopBridge(nn.Module):
    """MuseRecurrence v1: InputGate + boundary mixers at the global layers inside the band."""

    def __init__(self, hidden=6656, rank=136, cap=0.4, mixer_layers=(19, 23, 27, 31), mixer_rank=64, mixer_cap=0.25):
        super().__init__()
        self.gate = LoopGate(hidden, rank=rank, cap=cap)
        self.mixer_layers = tuple(int(x) for x in mixer_layers)
        self.mixers = {str(l): BoundaryMixer(hidden, rank=mixer_rank, cap=mixer_cap) for l in self.mixer_layers}
        self.mixer_rank = int(mixer_rank)
        self.mixer_cap = float(mixer_cap)

    def __call__(self, h_in, s_prev):
        return self.gate(h_in, s_prev)

    def apply_mix(self, layer, h, s_prev):
        m = self.mixers.get(str(layer))
        if m is None:
            return h
        return m(h, s_prev)


def load_bridge(path, hidden=6656):
    """Load a LoopGate (v0) or LoopBridge (v1) checkpoint saved by train_bridge.py."""
    path = Path(path)
    cfg_path = path.parent / "adapter_config.json"
    cfg = json.load(open(cfg_path)) if cfg_path.exists() else {}
    sd = mx.load(str(path))
    if "gate.w1.weight" in sd:
        bridge = LoopBridge(cfg.get("hidden", hidden), rank=cfg.get("rank", 136), cap=cfg.get("cap", 0.4),
                            mixer_layers=cfg.get("mixer_layers", (19, 23, 27, 31)),
                            mixer_rank=cfg.get("mixer_rank", 64), mixer_cap=cfg.get("mixer_cap", 0.25))
        bridge.gate.w1.weight = sd["gate.w1.weight"]
        bridge.gate.w2.weight = sd["gate.w2.weight"]
        bridge.gate.w2.bias = sd["gate.w2.bias"]
        for l in bridge.mixer_layers:
            m = bridge.mixers[str(l)]
            m.w1.weight = sd[f"mixers.{l}.w1.weight"]
            m.w2.weight = sd[f"mixers.{l}.w2.weight"]
            m.w2.bias = sd[f"mixers.{l}.w2.bias"]
        mx.eval(bridge.parameters())
        return bridge
    gate = LoopGate(cfg.get("hidden", hidden), rank=cfg.get("rank", 136), cap=cfg.get("cap", 0.4))
    gate.w1.weight = sd["w1.weight"]
    gate.w2.weight = sd["w2.weight"]
    gate.w2.bias = sd["w2.bias"]
    mx.eval(gate.parameters())
    return gate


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
            prev_ref = state
            x = h_in if (p == 0 or gate is None) else gate(h_in, state)
            hs = x
            for i in range(a, b):
                if p > 0 and gate is not None and hasattr(gate, "apply_mix"):
                    hs = gate.apply_mix(i, hs, prev_ref)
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


# ---------------------------------------------------------------------------------------------
# Cached looped generation (KV cache per layer application; pass>=2 cache slots for the band)
# ---------------------------------------------------------------------------------------------

def _new_cache_for(model, layer):
    from mlx_lm.models.cache import KVCache, RotatingKVCache
    if layer.self_attn.layer_type == "sliding_attention":
        return RotatingKVCache(max_size=model.model.window, keep=0)
    return KVCache()


def make_loop_caches(model, band=None, passes=1):
    """Cache list in application order: prelude, band x passes, coda."""
    m = model.model
    n = len(m.layers)
    if band is None or passes <= 1:
        return [_new_cache_for(model, l) for l in m.layers]
    a, b = band
    caches = [_new_cache_for(model, m.layers[i]) for i in range(a)]
    for _ in range(passes):
        caches += [_new_cache_for(model, m.layers[i]) for i in range(a, b)]
    caches += [_new_cache_for(model, m.layers[i]) for i in range(b, n)]
    return caches


def _app_mask(model, layer, h, c):
    from mlx_lm.models.base import create_attention_mask
    if layer.self_attn.layer_type == "sliding_attention":
        return create_attention_mask(h, c, window_size=model.model.window)
    return create_attention_mask(h, c)


def looped_forward_cached(model, ids, caches, band=None, passes=1, gate=None):
    """Looped forward with KV caches in application order (see make_loop_caches).

    ids: [1, L] (L=prompt length on prefill, L=1 on decode). caches advance in place.
    """
    m = model.model
    n = len(m.layers)
    h = m.embed_tokens(ids)
    h = mx.fast.rms_norm(h, None, m.embed_eps)
    if band is None or passes <= 1:
        for i in range(n):
            c = caches[i]
            mask = _app_mask(model, m.layers[i], h, c)
            h = m.layers[i](h, mask, c)
    else:
        a, b = band
        for i in range(a):
            c = caches[i]
            mask = _app_mask(model, m.layers[i], h, c)
            h = m.layers[i](h, mask, c)
        h_in = h
        state = None
        for p in range(passes):
            prev_ref = state
            x = h_in if (p == 0 or gate is None) else gate(h_in, state)
            hs = x
            base = a + p * (b - a)
            for j, i in enumerate(range(a, b)):
                if p > 0 and gate is not None and hasattr(gate, "apply_mix"):
                    hs = gate.apply_mix(i, hs, prev_ref)
                c = caches[base + j]
                mask = _app_mask(model, m.layers[i], hs, c)
                hs = m.layers[i](hs, mask, c)
            state = hs
        h = state
        base = a + passes * (b - a)
        for k, i in enumerate(range(b, n)):
            c = caches[base + k]
            mask = _app_mask(model, m.layers[i], h, c)
            h = m.layers[i](h, mask, c)
    out = m.norm(h)
    return logits_from_hidden(model, out)


_HEADER_RX = re.compile(r"<\|start\|>assistant\s*(?:to=([^\s<]+))?\s*<\|message\|>")
_END_RX = re.compile(r"<\|eom\|>|<\|eot\|>|<\|start\|>")


def split_muse_channels(raw):
    """Same channel semantics as muse_tools.parse_muse_output (reasoning/content/raw)."""
    s = raw
    # Direct-channel continuation (prompt already ended with " to=user<|message|>"):
    # generated text has no channel header at all.
    if ("<|message|>" not in raw) and ("<|start|>assistant" not in raw):
        c = raw.split("<|eot|>")[0].split("<|eom|>")[0].strip()
        return {"reasoning": "", "content": c, "raw": raw}
    if not s.startswith("<|start|>assistant"):
        s = "<|start|>assistant" + s
    pos = 0
    reasoning, content = [], []
    while True:
        m = _HEADER_RX.search(s, pos)
        if not m:
            break
        recipient = m.group(1) or ""
        start = m.end()
        nxt = _END_RX.search(s, start)
        if nxt:
            body = s[start:nxt.start()]
            marker = nxt.group(0)
            pos = nxt.start() if marker == "<|start|>" else nxt.end()
        else:
            body = s[start:]
            marker = ""
            pos = len(s)
        if recipient == "self":
            reasoning.append(body)
        elif recipient in ("user", ""):
            content.append(body)
        if marker in ("<|eot|>", ""):
            break
    return {"reasoning": "".join(reasoning).strip(), "content": "".join(content).strip(), "raw": raw}


def _pick_token(row, temp=0.0, top_p=1.0, top_k=0, rng=None):
    """Pick the next token id from a 1-D logit row (greedy when temp<=0, else seeded sampling)."""
    row = np.asarray(row, dtype=np.float32).astype(np.float64)
    if temp is None or temp <= 0:
        return int(row.argmax())
    row = row / float(temp)
    row = row - row.max()
    p = np.exp(row)
    p /= p.sum()
    if top_k and top_k > 0 and top_k < p.size:
        kth = np.partition(p, -int(top_k))[-int(top_k)]
        p = np.where(p >= kth, p, 0.0)
        p /= p.sum()
    if top_p and top_p < 1.0:
        order = np.argsort(-p)
        prior = np.cumsum(p[order]) - p[order]
        keep = np.zeros(p.size, dtype=bool)
        keep[order[prior < top_p]] = True
        p = p * keep
        s = p.sum()
        if s > 0:
            p /= s
        else:
            p = np.zeros(p.size); p[int(row.argmax())] = 1.0
    return int(rng.choice(p.size, p=p))


def generate_looped(model, tok, prompt_ids, band=None, passes=1, gate=None, max_total_tokens=256,
                    think_cap=None, answer_reserve=64, stop_ids=STOP_IDS, use_cache=True, start_in_user=False,
                    temp=0.0, top_p=1.0, top_k=0, seed=None):
    """Channel-aware generation for Muse arms (prompt_ids: [1, P]).

    temp=0 (default) is greedy; temp>0 samples with top_k/top_p using a seeded numpy RNG.
    Stops at stop ids. If think_cap is set and the model has not switched to the user channel
    by then, a forced channel-switch header is fed and up to answer_reserve answer tokens are
    generated ("budget-forced" protocol, Looped-Qwen4 v2.2 style).
    Returns dict with raw text, parsed reasoning/content, token counts, forced flag.
    """
    t0 = time.time()
    rng = np.random.default_rng(seed) if temp and temp > 0 else None

    def pick_next(logits_t):
        return _pick_token(np.array(logits_t[0, -1].astype(mx.float32)), temp, top_p, top_k, rng)
    caches = make_loop_caches(model, band, passes) if use_cache else None
    force_ids = tok.encode("<|eom|><|start|>assistant to=user<|message|>", add_special_tokens=False)
    logits = looped_forward_cached(model, prompt_ids, caches, band, passes, gate)
    mx.eval(logits)
    gen_ids = []
    gen_text = ""
    in_user = bool(start_in_user)
    forced = False
    finish = "max"

    while True:
        if len(gen_ids) >= max_total_tokens:
            finish = "max_total"
            break
        nxt = pick_next(logits)
        if nxt in stop_ids:
            finish = "eos"
            break
        gen_ids.append(nxt)
        gen_text += tok.decode([nxt], skip_special_tokens=False)
        if ("to=user<|message|>" in gen_text) and not in_user:
            in_user = True
        # forced close of thinking at the cap
        if (think_cap is not None) and (not in_user) and len(gen_ids) >= think_cap:
            for fid in force_ids:
                gen_ids.append(fid)
            gen_text += tok.decode(force_ids, skip_special_tokens=False)
            in_user = True
            forced = True
            ids = mx.array([force_ids], dtype=mx.int32)
            logits = looped_forward_cached(model, ids, caches, band, passes, gate)
            mx.eval(logits)
            # limit the remaining answer tokens: count from here in the loop below via max_total check
            answer_start = len(gen_ids)
            # generate answer reserve tokens with a nested loop
            while len(gen_ids) - answer_start < answer_reserve:
                n2 = pick_next(logits)
                if n2 in stop_ids:
                    finish = "eos"
                    break
                gen_ids.append(n2)
                gen_text += tok.decode([n2], skip_special_tokens=False)
                ids = mx.array([[n2]], dtype=mx.int32)
                logits = looped_forward_cached(model, ids, caches, band, passes, gate)
                mx.eval(logits)
            else:
                finish = "forced_answer_cap"
            if finish == "eos":
                break
            break
        ids = mx.array([[nxt]], dtype=mx.int32)
        logits = looped_forward_cached(model, ids, caches, band, passes, gate)
        mx.eval(logits)

    raw = tok.decode(gen_ids, skip_special_tokens=False)
    ch = split_muse_channels(raw)
    think_tok = len(tok.encode(ch["reasoning"], add_special_tokens=False)) if ch["reasoning"] else 0
    ans_tok = len(tok.encode(ch["content"], add_special_tokens=False)) if ch["content"] else 0
    return {
        "reasoning": ch["reasoning"], "content": ch["content"], "raw": raw,
        "n_gen_tokens": len(gen_ids), "think_tokens": think_tok, "answer_tokens": ans_tok,
        "forced_cap": forced, "finish": finish, "seconds": round(time.time() - t0, 2),
    }
