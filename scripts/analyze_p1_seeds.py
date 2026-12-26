#!/usr/bin/env python3
"""Aggregate the pre-registered 3 sampling-seed P1 runs (avg@3).

Reads evals/A{arm}_{suffix}_s{0,1,2}.json for each suite; when a suite is complete, writes
per-seed stats and an avg@3 summary (item-averaged correctness and think tokens over seeds;
10,000 paired item bootstrap resamples, seed 0) to data/p1_seeds_summary.json.
Does nothing for suites whose seed files are missing (reports pending).
"""
import json
import random
import statistics as st
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
EV = LAB / "evals"
BOOT = 10000
SEED = 0
SEEDS = [0, 1, 2]
ARMS = ["A1", "A4"]
SUITES = [
    ("bfcl_lite_120", "bfcl_full120", False),
    ("humanevalfix_python", "hefix_full164", True),
    ("state_planner_80", "planner_full80", False),
]


def path_for(arm, suffix, seed):
    return EV / f"{arm}_{suffix}_s{seed}.json"


def load_items(arm, suffix, seed):
    return json.loads(path_for(arm, suffix, seed).read_text())["items"]


def seed_rec(items):
    n = len(items)
    return {
        "n": n,
        "correct": int(sum(1 for x in items if x["ok"])),
        "acc": sum(1 for x in items if x["ok"]) / n,
        "think_tokens_mean": st.mean(x["think_tokens"] for x in items),
        "think_tokens_median": st.median(x["think_tokens"] for x in items),
        "gen_tokens_mean": st.mean(x["n_gen_tokens"] for x in items),
        "forced_caps": int(sum(1 for x in items if x.get("forced_cap"))),
    }


def avg3(items_by_arm):
    """items_by_arm[arm][seed] -> list of item dicts (same order/ids across arms/seeds)."""
    base0 = items_by_arm["A1"][0]
    n = len(base0)
    ids = [x["id"] for x in base0]
    per = {}
    for arm in ARMS:
        for s in SEEDS:
            assert [x["id"] for x in items_by_arm[arm][s]] == ids, (arm, s, "item order mismatch")
        per[arm] = {
            "ok": [sum(1 for s in SEEDS if items_by_arm[arm][s][i]["ok"]) / len(SEEDS) for i in range(n)],
            "think": [sum(items_by_arm[arm][s][i]["think_tokens"] for s in SEEDS) / len(SEEDS) for i in range(n)],
            "gen": [sum(items_by_arm[arm][s][i]["n_gen_tokens"] for s in SEEDS) / len(SEEDS) for i in range(n)],
            "forced": [any(items_by_arm[arm][s][i].get("forced_cap") for s in SEEDS) for i in range(n)],
            "ok_strict": [sum(1 for s in SEEDS if items_by_arm[arm][s][i]["ok"] and not items_by_arm[arm][s][i].get("forced_cap")) / len(SEEDS) for i in range(n)],
        }
    ok1, ok4 = per["A1"]["ok"], per["A4"]["ok"]
    th1, th4 = per["A1"]["think"], per["A4"]["think"]
    diff = [100.0 * (a - b) for a, b in zip(ok4, ok1)]
    rng = random.Random(SEED)
    d_boot, r_boot = [], []
    for _ in range(BOOT):
        idx = [rng.randrange(n) for _ in range(n)]
        d_boot.append(sum(diff[i] for i in idx) / n)
        r_boot.append(sum(th4[i] for i in idx) / max(1.0, sum(th1[i] for i in idx)))
    d_boot.sort(); r_boot.sort()
    out = {
        "n_items": n,
        "avg3": {
            "A1_acc": sum(ok1) / n, "A4_acc": sum(ok4) / n,
            "acc_diff_pp": sum(diff) / n,
            "acc_diff_ci95_pp": [d_boot[int(0.025 * BOOT)], d_boot[int(0.975 * BOOT)]],
            "non_inferior": bool(d_boot[int(0.025 * BOOT)] > -2.0),
            "A1_think_mean": sum(th1) / n, "A4_think_mean": sum(th4) / n,
            "A1_think_median": st.median(th1), "A4_think_median": st.median(th4),
            "A1_gen_mean": sum(per["A1"]["gen"]) / n, "A4_gen_mean": sum(per["A4"]["gen"]) / n,
            "think_ratio_mean": sum(th4) / max(1.0, sum(th1)),
            "think_ratio_ci95": [r_boot[int(0.025 * BOOT)], r_boot[int(0.975 * BOOT)]],
            "ratio_target_met": bool(sum(th4) / max(1.0, sum(th1)) <= 0.70),
            "A1_forced_any": int(sum(per["A1"]["forced"])), "A4_forced_any": int(sum(per["A4"]["forced"])),
        },
    }
    st1, st4 = per["A1"]["ok_strict"], per["A4"]["ok_strict"]
    ds = [100.0 * (a - b) for a, b in zip(st4, st1)]
    ds_boot = []
    rng = random.Random(SEED)
    for _ in range(BOOT):
        idx = [rng.randrange(n) for _ in range(n)]
        ds_boot.append(sum(ds[i] for i in idx) / n)
    ds_boot.sort()
    out["avg3"]["forced_as_wrong"] = {
        "A1_acc": sum(st1) / n, "A4_acc": sum(st4) / n, "acc_diff_pp": sum(ds) / n,
        "acc_diff_ci95_pp": [ds_boot[int(0.025 * BOOT)], ds_boot[int(0.975 * BOOT)]],
        "non_inferior": bool(ds_boot[int(0.025 * BOOT)] > -2.0),
    }
    return out


def main():
    out = {"protocol": {"sampling": "temp 1.0, top_p 0.95, top_k 64", "seeds": SEEDS, "avg": "avg@3",
                        "bootstrap": {"resamples": BOOT, "seed": SEED}}, "suites": {}}
    for dataset, suffix, forced_metric in SUITES:
        missing = [str(path_for(a, suffix, s).relative_to(LAB)) for a in ARMS for s in SEEDS if not path_for(a, suffix, s).exists()]
        if missing:
            out["suites"][dataset] = {"status": "pending", "missing": missing}
            print(f"{dataset}: pending ({len(missing)} seed files missing)")
            continue
        data = {a: {s: load_items(a, suffix, s) for s in SEEDS} for a in ARMS}
        rec = {"status": "complete", "suffix": suffix, "per_seed": {}}
        for s in SEEDS:
            r1, r4 = seed_rec(data["A1"][s]), seed_rec(data["A4"][s])
            ok1 = [bool(x["ok"]) for x in data["A1"][s]]
            ok4 = [bool(x["ok"]) for x in data["A4"][s]]
            rec["per_seed"][str(s)] = {
                "A1": r1, "A4": r4,
                "acc_diff_pp": 100.0 * (r4["acc"] - r1["acc"]),
                "think_ratio_mean": r4["think_tokens_mean"] / r1["think_tokens_mean"],
                "both": sum(a and b for a, b in zip(ok4, ok1)),
                "only_arm": sum(a and not b for a, b in zip(ok4, ok1)),
                "only_base": sum(b and not a for a, b in zip(ok4, ok1)),
            }
        rec.update(avg3(data))
        out["suites"][dataset] = rec
        a = rec["avg3"]
        print(f"{dataset}: avg@3 A1 {a['A1_acc']:.2%} A4 {a['A4_acc']:.2%} | acc diff {a['acc_diff_pp']:+.2f} pp "
              f"CI [{a['acc_diff_ci95_pp'][0]:+.2f}, {a['acc_diff_ci95_pp'][1]:+.2f}] NI={a['non_inferior']} | "
              f"think ratio {a['think_ratio_mean']:.3f} CI [{a['think_ratio_ci95'][0]:.3f}, {a['think_ratio_ci95'][1]:.3f}] target={a['ratio_target_met']}")
    (LAB / "data" / "p1_seeds_summary.json").write_text(json.dumps(out, indent=1))
    print("wrote data/p1_seeds_summary.json")


if __name__ == "__main__":
    main()
