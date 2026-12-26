#!/usr/bin/env python3
"""Generate the frozen Muse-N Agentic State Planner (80 items) + verifier.

Bins A-D hold integers. Allowed ops (JSON):
  transfer(from,to,qty), add(bin,qty), remove(bin,qty), swap(a,b)
Each item is built by applying 2-4 random legal ops from a random initial state; the goal is
the resulting state. Any legal plan of <= 5 ops that reaches the goal is accepted.
Deterministic: seed 20261225.
"""
import argparse
import json
import random
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
BINS = ["A", "B", "C", "D"]


def apply_op(state, op):
    s = dict(state)
    t = op["tool"]
    if t == "transfer":
        if s[op["from"]] < op["qty"]:
            return None
        s[op["from"]] -= op["qty"]
        s[op["to"]] += op["qty"]
    elif t == "add":
        s[op["bin"]] += op["qty"]
    elif t == "remove":
        if s[op["bin"]] < op["qty"]:
            return None
        s[op["bin"]] -= op["qty"]
    elif t == "swap":
        s[op["a"]], s[op["b"]] = s[op["b"]], s[op["a"]]
    else:
        return None
    return s


def random_legal_op(state, rng):
    for _ in range(50):
        t = rng.choice(["transfer", "add", "remove", "swap"])
        if t == "transfer":
            a, b = rng.sample(BINS, 2)
            if state[a] >= 1:
                q = rng.randint(1, state[a])
                return {"tool": "transfer", "from": a, "to": b, "qty": q}
        elif t == "add":
            b = rng.choice(BINS)
            return {"tool": "add", "bin": b, "qty": rng.randint(1, 9)}
        elif t == "remove":
            b = rng.choice(BINS)
            if state[b] >= 1:
                return {"tool": "remove", "bin": b, "qty": rng.randint(1, state[b])}
        elif t == "swap":
            a, b = rng.sample(BINS, 2)
            if state[a] != state[b]:
                return {"tool": "swap", "a": a, "b": b}
    return {"tool": "add", "bin": "A", "qty": 1}


def make_item(i, rng):
    for _ in range(200):
        init = {b: rng.randint(0, 9) for b in BINS}
        if sum(init.values()) == 0:
            continue
        k = rng.choice([2, 3, 3, 4])
        st = dict(init)
        plan = []
        ok = True
        for _ in range(k):
            op = random_legal_op(st, rng)
            st = apply_op(st, op)
            plan.append(op)
        if st == init:  # goal identical to initial is trivial
            continue
        # require goal differs in at least two bins
        diff = sum(st[b] != init[b] for b in BINS)
        if diff < 2:
            continue
        return {"id": f"sp_{i:03d}", "initial": init, "goal": st, "solution": plan, "max_steps": 5}
    raise RuntimeError("failed to generate item")


def prompt_for(item):
    return (
        "You are a state-planning agent. Bins A, B, C, D hold integer quantities.\n\n"
        f"Initial state: {json.dumps(item['initial'])}\n"
        f"Goal state: {json.dumps(item['goal'])}\n\n"
        "Allowed tools (JSON objects):\n"
        '- {"tool":"transfer","from":"A","to":"B","qty":n}   move n units from one bin to another (n >= 1; source must hold >= n)\n'
        '- {"tool":"add","bin":"C","qty":n}                  add n units to a bin\n'
        '- {"tool":"remove","bin":"D","qty":n}               remove n units from a bin (bin must hold >= n)\n'
        '- {"tool":"swap","a":"A","b":"B"}                    swap the contents of two bins\n\n'
        "Reply with ONLY a JSON array of at most 5 tool calls that transforms the initial state into the goal state. No prose, no explanation.\n\nPlan:"
    )


def verify(item, plan):
    """Return (ok, reason). plan must be a list of <= max_steps valid ops ending at goal."""
    if not isinstance(plan, list) or not (1 <= len(plan) <= item["max_steps"]):
        return False, "not a 1..max_steps array"
    st = dict(item["initial"])
    for j, op in enumerate(plan):
        if not isinstance(op, dict):
            return False, f"op {j} not object"
        if op.get("tool") not in ("transfer", "add", "remove", "swap"):
            return False, f"op {j} bad tool"
        ns = apply_op(st, op)
        if ns is None:
            return False, f"op {j} illegal"
        st = ns
    if st != item["goal"]:
        return False, "final state mismatch"
    return True, "ok"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=80)
    ap.add_argument("--seed", type=int, default=20261225)
    ap.add_argument("--out", default=str(LAB / "data" / "state_planner_80.jsonl"))
    args = ap.parse_args()
    rng = random.Random(args.seed)
    items = [make_item(i, rng) for i in range(args.n)]
    with open(args.out, "w") as f:
        for it in items:
            it["prompt"] = prompt_for(it)
            f.write(json.dumps(it, ensure_ascii=False) + "\n")
    # sanity: every generated solution verifies
    assert all(verify(it, it["solution"])[0] for it in items)
    print(f"wrote {len(items)} items -> {args.out}")
    print("sample:", json.dumps({k: items[0][k] for k in ("id", "initial", "goal", "solution", "max_steps")}))


if __name__ == "__main__":
    main()
