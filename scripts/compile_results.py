#!/usr/bin/env python3
"""Compile Muse-N lab data: narrative (data/lab.json) + evals/*.json + logs/*_train.json
→ site/data/lab-data.js (window.MUSE_N_DATA) and data/results.json.

Run from anywhere:  python3 scripts/compile_results.py
"""
import hashlib
import json
import re
import time
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
SITE = LAB / "site"


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def arm_for_label(label: str) -> str:
    if re.match(r"^(stock|A0)", label):
        return "A0"
    if label.startswith("vD_T1") or label.startswith("A1"):
        return "A1"
    if label.startswith("vD_loop") or label.startswith("A2"):
        return "A2"
    if label.startswith("A5b"):
        return "A5b"
    if label.startswith("A5c"):
        return "A5c"
    if label.startswith("A4b"):
        return "A4b"
    m = re.match(r"^(A[3-7])", label)
    if m:
        return m.group(1)
    if label.startswith("vD_gate"):
        return "A4" if "T3" in label else "A3"
    return "?"


def main():
    lab = json.loads((LAB / "data" / "lab.json").read_text())
    meta = lab["meta"]
    meta["prereg_sha256"] = sha256_file(LAB / "docs" / "PREREGISTRATION.md")
    meta["hypothesis_sha256"] = sha256_file(LAB / "docs" / "HYPOTHESIS.md")
    meta["generated_at"] = time.strftime("%Y-%m-%dT%H:%M:%S%z")

    # ---- evals ----
    eval_runs = []
    raw_by_label = {}
    for f in sorted((LAB / "evals").glob("*.json")):
        try:
            r = json.loads(f.read_text())
        except Exception:
            continue
        # generative evals store per-item results under "items"; derive ok/preds for paired compare
        if "label" in r and "items" in r and ("ok" not in r or "preds" not in r):
            its = r.get("items") or []
            if its and "ok" not in r:
                r["ok"] = [bool(x.get("ok")) for x in its]
            if its and "preds" not in r:
                preds = []
                for x in its:
                    if "call" in x:
                        v = json.dumps(x.get("call"), sort_keys=True)
                    elif "plan" in x:
                        v = json.dumps(x.get("plan"), sort_keys=True) if x.get("plan") is not None else ""
                    else:
                        v = x.get("content") or ""
                    preds.append(v)
                r["preds"] = preds
        if "label" in r and "ok" in r and "preds" in r:
            raw_by_label[r["label"]] = r
        if "label" not in r or "acc" not in r:
            continue
        # per-seed sampled runs are aggregated into avg@3 rows from data/p1_seeds_summary.json
        if re.search(r"_s[0-2]$", str(r.get("label", ""))):
            continue
        eval_runs.append({
            "file": f"evals/{f.name}",
            "label": r.get("label"),
            "arm": arm_for_label(str(r.get("label", ""))),
            "dataset": r.get("dataset"),
            "n": r.get("n"),
            "correct": r.get("correct"),
            "acc": r.get("acc"),
            "passes": r.get("passes", 1),
            "band": r.get("band"),
            "gate": r.get("gate"),
            "elapsed_s": r.get("elapsed_s"),
            "timestamp": r.get("timestamp"),
            "think_tokens_mean": r.get("think_tokens_mean"),
            "think_tokens_median": r.get("think_tokens_median"),
            "gen_tokens_mean": r.get("gen_tokens_mean"),
            "forced_caps": r.get("forced_caps"),
            "effort": r.get("effort"),
        })
    # ---- 3-seed avg@3 rows (pre-registered sampling protocol) ----
    seed_summary = LAB / "data" / "p1_seeds_summary.json"
    if seed_summary.exists():
        try:
            ss = json.loads(seed_summary.read_text())
        except Exception:
            ss = {}
        for dataset, rec in (ss.get("suites") or {}).items():
            if not isinstance(rec, dict) or rec.get("status") != "complete":
                continue
            a = rec.get("avg3") or {}
            suffix = rec.get("suffix")
            n = rec.get("n_items")
            for arm in ["A1", "A4"]:
                acc = a.get(f"{arm}_acc")
                if acc is None or not n:
                    continue
                eval_runs.append({
                    "file": f"data/p1_seeds_summary.json#{dataset}",
                    "label": f"{arm}_{suffix}_avg3",
                    "arm": arm,
                    "dataset": dataset,
                    "n": n,
                    "correct": round(acc * n),
                    "acc": acc,
                    "passes": 1 if arm == "A1" else 3,
                    "band": None if arm == "A1" else [16, 32],
                    "gate": None if arm == "A1" else "adapters/muse_recurrence_v0/gate.safetensors",
                    "elapsed_s": None,
                    "timestamp": None,
                    "think_tokens_mean": a.get(f"{arm}_think_mean"),
                    "think_tokens_median": a.get(f"{arm}_think_median"),
                    "gen_tokens_mean": a.get(f"{arm}_gen_mean"),
                    "forced_caps": None,
                    "effort": "low",
                    "avg": "avg@3",
                    "seeds": [0, 1, 2],
                    "synthetic": True,
                    "acc_diff_ci95_pp": a.get("acc_diff_ci95_pp"),
                    "think_ratio_mean": a.get("think_ratio_mean"),
                    "think_ratio_ci95": a.get("think_ratio_ci95"),
                    "non_inferior": a.get("non_inferior"),
                    "ratio_target_met": a.get("ratio_target_met"),
                })
    # paired comparisons vs the incumbent T=1 baseline (same dataset, n, seed)
    baselines = {k: v for k, v in raw_by_label.items() if k.startswith("vD_T1") or k.startswith("A1")}
    for e in eval_runs:
        if e.get("synthetic") or e["label"] in baselines:
            continue
        base = None
        for cand in baselines.values():
            if (cand.get("dataset") == e["dataset"] and cand.get("n") == e["n"]
                    and (cand.get("seed") or 0) == (raw_by_label[e["label"]].get("seed") or 0)):
                base = cand
                break
        if base is None:
            continue
        cur = raw_by_label[e["label"]]
        if len(cur.get("ok", [])) != len(base.get("ok", [])):
            continue
        oa, ob = cur["ok"], base["ok"]
        e["compare"] = {
            "baseline_label": base["label"],
            "n": len(oa),
            "both": sum(x and y for x, y in zip(oa, ob)),
            "only_arm": sum(x and not y for x, y in zip(oa, ob)),
            "only_base": sum(y and not x for x, y in zip(oa, ob)),
            "same_pred": sum(x == y for x, y in zip(cur["preds"], base["preds"])),
        }

    # ---- training runs ----
    training_runs = []
    for f in sorted((LAB / "logs").glob("*_train.json")):
        if "smoke" in f.name:
            continue
        try:
            t = json.loads(f.read_text())
        except Exception:
            continue
        steps = t.get("steps", [])
        if not steps:
            continue
        # keep the public JSON free of absolute/local paths: relativise path-like config values
        cfg = {}
        for k, v in (t.get("config") or {}).items():
            if isinstance(v, str):
                v = v.replace(str(LAB) + "/", "").replace(str(LAB.parent) + "/", "")
            cfg[k] = v
        training_runs.append({
            "file": f"logs/{f.name}",
            "tag": cfg.get("tag"),
            "config": cfg,
            "first_loss": steps[0].get("loss"),
            "last_loss": steps[-1].get("loss"),
            "total_steps": steps[-1].get("step"),
            "sec_per_step_mean": round(sum(s.get("sec", 0) for s in steps) / max(len(steps), 1), 2),
            "post_eval": t.get("post_eval", {}),
            "loss_curve": [{"step": s["step"], "loss": round(s["loss"], 4)} for s in steps],
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(f.stat().st_mtime)),
        })

    # ---- artifacts ----
    artifacts = []
    for rel in ["docs/PREREGISTRATION.md", "docs/HYPOTHESIS.md", "docs/manifest_muse_vD_final.txt"]:
        p = LAB / rel
        if p.exists():
            artifacts.append({"name": rel, "sha256": sha256_file(p), "kind": "doc"})
    for f in sorted(list((LAB / "adapters").glob("**/gate.safetensors")) + list((LAB / "adapters").glob("**/engram.safetensors"))):
        if "smoke" in str(f):
            continue
        artifacts.append({"name": str(f.relative_to(LAB)), "sha256": sha256_file(f), "kind": "adapter",
                          "bytes": f.stat().st_size})
    for f in sorted(list((LAB / "adapters").glob("**/adapter_config.json")) + list((LAB / "adapters").glob("**/engram_config.json"))):
        if "smoke" in str(f):
            continue
        artifacts.append({"name": str(f.relative_to(LAB)), "sha256": sha256_file(f), "kind": "config"})

    lab["eval_runs"] = eval_runs
    lab["training_runs"] = training_runs
    lab["artifacts"] = artifacts

    SITE.mkdir(parents=True, exist_ok=True)
    (SITE / "data").mkdir(parents=True, exist_ok=True)
    js = "window.MUSE_N_DATA = " + json.dumps(lab, ensure_ascii=False, indent=1) + ";\n"
    (SITE / "data" / "lab-data.js").write_text(js)
    (LAB / "data" / "results.json").write_text(json.dumps(lab, ensure_ascii=False, indent=1))
    print(f"compiled: {len(eval_runs)} eval runs, {len(training_runs)} training runs, {len(artifacts)} artifacts")
    print(f"prereg sha256: {meta['prereg_sha256'][:16]}…")
    for e in eval_runs:
        print(f"  eval {e['file']}: {e['label']} {e['correct']}/{e['n']} = {e['acc']:.1%} ({e['elapsed_s']} s)")


if __name__ == "__main__":
    main()
