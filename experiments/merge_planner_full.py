#!/usr/bin/env python3
"""Merge the first-16 pilot + remaining-64 run into full-80 State Planner results per arm."""
import json
import time
from pathlib import Path
import statistics as st

LAB = Path(__file__).resolve().parents[1]


def merge(arm):
    pilot = json.load(open(LAB / "evals" / f"{arm}_planner_pilot16.json"))
    rest = json.load(open(LAB / "logs" / f"planner_rest_{arm}.json"))
    assert pilot["n"] == 16 and rest["start"] == 16 and rest["n"] == 64, (arm, pilot["n"], rest["start"], rest["n"])
    items = pilot["items"] + rest["items"]
    items.sort(key=lambda x: x["id"])
    assert len(items) == 80 and [x["id"] for x in items] == [f"sp_{i:03d}" for i in range(80)]
    n = len(items)
    ok_n = sum(1 for x in items if x["ok"])
    th = [x["think_tokens"] for x in items]
    res = {
        "label": f"{arm}_planner_full80", "arm": arm, "dataset": "state_planner_80", "subset": "full80",
        "start": 0, "n": n, "effort": "low", "passes": pilot["passes"], "band": pilot.get("band"),
        "gate": pilot.get("gate"), "think_cap": pilot["think_cap"], "answer_reserve": pilot["answer_reserve"],
        "max_total": pilot["max_total"], "correct": ok_n, "acc": ok_n / n,
        "think_tokens_mean": float(st.mean(th)), "think_tokens_median": float(st.median(th)),
        "answer_tokens_mean": float(st.mean([x["answer_tokens"] for x in items])),
        "gen_tokens_mean": float(st.mean([x["n_gen_tokens"] for x in items])),
        "forced_caps": sum(1 for x in items if x["forced_cap"]),
        "elapsed_s": round(pilot["elapsed_s"] + rest["elapsed_s"], 1),
        "items": items, "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "source": f"evals/{arm}_planner_pilot16.json + logs/planner_rest_{arm}.json",
    }
    out = LAB / "evals" / f"{arm}_planner_full80.json"
    json.dump(res, open(out, "w"), indent=1)
    print(f"{arm}: {ok_n}/{n} = {res['acc']:.1%} · think mean {res['think_tokens_mean']:.1f} med {res['think_tokens_median']:.1f} · forced {res['forced_caps']} · {res['elapsed_s']}s -> {out}")


if __name__ == "__main__":
    for a in ["A1", "A3", "A4"]:
        try:
            merge(a)
        except FileNotFoundError as e:
            print("skip", a, e)
