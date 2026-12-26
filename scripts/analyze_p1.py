#!/usr/bin/env python3
"""Recompute the paired P1 summaries from evals/*.json with fixed seeds.

Outputs data/p1_summary.json (traceable source for every CI / flip / forced-metric number
quoted in docs). Paired item bootstrap: 10,000 resamples, seed 0 per comparison.
"""
import json
import random
import statistics as st
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
EV = LAB / "evals"
BOOT = 10000
SEED = 0

SUITES = [
    # (dataset, n, arms, file suffix, forced metric applicable)
    ("state_planner_80", 80, ["A1", "A3", "A4"], "planner_full80", False),
    ("bfcl_lite_120", 120, ["A1", "A4"], "bfcl_full120", False),
    ("humanevalfix_python", 164, ["A1", "A4"], "hefix_full164", True),
]


def load(arm, suffix):
    return json.loads((EV / f"{arm}_{suffix}.json").read_text())["items"]


def boot_ci(vals, n, seed=SEED):
    rng = random.Random(seed)
    out = []
    for _ in range(BOOT):
        idx = [rng.randrange(n) for _ in range(n)]
        out.append(sum(vals[i] for i in idx) / n)
    out.sort()
    return out[int(0.025 * BOOT)], out[int(0.975 * BOOT)]


def suite_stats(dataset, n, arms, suffix, forced_metric):
    base = load("A1", suffix)
    base_th = [x["think_tokens"] for x in base]
    res = {"dataset": dataset, "n": n, "suffix": suffix, "arms": {}}
    for arm in arms:
        its = load(arm, suffix)
        assert len(its) == len(base), (arm, suffix)
        th = [x["think_tokens"] for x in its]
        n = len(its)
        ok_arm = [1 if x["ok"] else 0 for x in its]
        ok_base = [1 if x["ok"] else 0 for x in base]
        da = [(a - b) * 100.0 for a, b in zip(ok_arm, ok_base)]
        rng = random.Random(SEED)
        ratios = []
        ratios_med = []
        for _ in range(BOOT):
            idx = [rng.randrange(n) for _ in range(n)]
            ratios.append(sum(th[i] for i in idx) / max(1, sum(base_th[i] for i in idx)))
            ratios_med.append(st.median([th[i] for i in idx]) / max(1e-9, st.median([base_th[i] for i in idx])))
        ratios.sort(); ratios_med.sort()
        acc_lo, acc_hi = boot_ci(da, n)
        arm_mean_th, base_mean_th = st.mean(th), st.mean(base_th)
        rec = {
            "correct": int(sum(ok_arm)),
            "acc": sum(ok_arm) / n,
            "think_tokens_mean": arm_mean_th,
            "think_tokens_median": st.median(th),
            "gen_tokens_mean": st.mean([x["n_gen_tokens"] for x in its]),
            "forced_caps": int(sum(1 for x in its if x.get("forced_cap"))),
            "paired": {
                "both": sum(1 for a, b in zip(ok_arm, ok_base) if a and b),
                "only_arm": sum(1 for a, b in zip(ok_arm, ok_base) if a and not b),
                "only_base": sum(1 for a, b in zip(ok_arm, ok_base) if b and not a),
                "neither": sum(1 for a, b in zip(ok_arm, ok_base) if not a and not b),
                "acc_diff_pp": sum(da) / n,
                "acc_diff_ci95_pp": [acc_lo, acc_hi],
                "non_inferior": bool(acc_lo > -2.0),
            },
            "think_ratio_mean": arm_mean_th / base_mean_th,
            "think_ratio_median": st.median(th) / st.median(base_th),
            "think_ratio_ci95": [ratios[int(0.025 * BOOT)], ratios[int(0.975 * BOOT)]],
            "think_ratio_median_ci95": [ratios_med[int(0.025 * BOOT)], ratios_med[int(0.975 * BOOT)]],
            "think_shorter_equal_longer": [sum(1 for b, a in zip(base_th, th) if a < b),
                                           sum(1 for b, a in zip(base_th, th) if a == b),
                                           sum(1 for b, a in zip(base_th, th) if a > b)],
            "ratio_target_met": bool(arm_mean_th / base_mean_th <= 0.70),
        }
        if forced_metric:
            okc_arm = [1 if (x["ok"] and not x.get("forced_cap")) else 0 for x in its]
            okc_base = [1 if (x["ok"] and not x.get("forced_cap")) else 0 for x in base]
            dc = [(a - b) * 100.0 for a, b in zip(okc_arm, okc_base)]
            lo, hi = boot_ci(dc, n)
            unf_arm = [x["think_tokens"] for x in its if not x.get("forced_cap")]
            unf_base = [x["think_tokens"] for x in base if not x.get("forced_cap")]
            rec["forced_as_wrong"] = {
                "correct": int(sum(okc_arm)), "acc": sum(okc_arm) / n,
                "acc_diff_pp": sum(dc) / n, "acc_diff_ci95_pp": [lo, hi],
                "non_inferior": bool(lo > -2.0),
                "unforced_n_arm": len(unf_arm), "unforced_n_base": len(unf_base),
                "unforced_think_mean_arm": st.mean(unf_arm), "unforced_think_mean_base": st.mean(unf_base),
            }
        res["arms"][arm] = rec
    return res


def main():
    out = {"bootstrap": {"resamples": BOOT, "seed": SEED}, "suites": []}
    for dataset, n, arms, suffix, forced_metric in SUITES:
        s = suite_stats(dataset, n, arms, suffix, forced_metric)
        out["suites"].append(s)
        base = s["arms"]["A1"]
        print(f"\n== {dataset} (n={n})  A1: {base['correct']}/{n} = {base['acc']:.2%}, think mean {base['think_tokens_mean']:.1f}")
        for arm in arms:
            if arm == "A1":
                continue
            a = s["arms"][arm]
            print(f"  {arm}: {a['correct']}/{n} = {a['acc']:.2%} | acc diff {a['paired']['acc_diff_pp']:+.2f} pp "
                  f"CI [{a['paired']['acc_diff_ci95_pp'][0]:+.2f}, {a['paired']['acc_diff_ci95_pp'][1]:+.2f}] NI={a['paired']['non_inferior']} | "
                  f"think μ {a['think_tokens_mean']:.1f} ratio {a['think_ratio_mean']:.3f} "
                  f"CI [{a['think_ratio_ci95'][0]:.3f}, {a['think_ratio_ci95'][1]:.3f}] target={a['ratio_target_met']}")
            if "forced_as_wrong" in a:
                f = a["forced_as_wrong"]
                print(f"     forced-as-wrong: {f['correct']}/{n} = {f['acc']:.2%} diff {f['acc_diff_pp']:+.2f} pp "
                      f"CI [{f['acc_diff_ci95_pp'][0]:+.2f}, {f['acc_diff_ci95_pp'][1]:+.2f}] NI={f['non_inferior']}")
    (LAB / "data" / "p1_summary.json").write_text(json.dumps(out, indent=1))
    print("\nwrote data/p1_summary.json")


if __name__ == "__main__":
    main()
