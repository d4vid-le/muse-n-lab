# Muse-N Lab — Pre-Registration v1.0

**Locked:** 2026-12-25 (before any bridge/n-gram training run)
**Incumbent:** `A1` Muse vD (abliterated, attention-only Householder α=2 + norm-aware slop
projection α=1.0; KL(stock‖vD)=0.2649, top-1 0.8141, MMLU-100 83→85)
**Status legend:** frozen = not changed after locking; deviations require a dated
`docs/preregistration-changelog.md` entry and appear on the lab page.

## 1. Arms

| ID | Stack | Purpose |
|---|---|---|
| A0 | Stock Muse INT4 + DFlash2 | Reference |
| A1 | Muse vD + DFlash2 | Incumbent |
| A2 | vD + Tier-0 frozen loop, band 16–31 ×2, no training | Loop-without-learning control |
| A3 | vD + MuseRecurrence bridge, T=2 | Learned loop, 2 passes |
| A4 | vD + MuseRecurrence bridge, T=3 | Learned loop, 3 passes (contender) |
| A5 | vD + Muse-Engram table, T=1 | Pattern organ alone |
| A6 | vD + Muse-Engram + bridge T=3 | Full Muse-N |
| A7 | optional relay-LoRA / loop-band LoRA pilot | LoRA route comparison |

Band definition: layers **16–31 inclusive** (4 motifs `[sliding ×3, global]`; global layers at
19, 23, 27, 31). T=2 → 68 layer visits (+30.8%), T=3 → 84 (+61.5%). Each pass keeps its own
KV/state in the research runner. Identity control: a zero-initialised bridge must reproduce
T=1 logits at T=2/T=3 (max |Δ| < 1e-4, top-1 100%) before any training is accepted.

## 2. Endpoints & thresholds (primary/secondary/guardrails)

| ID | Endpoint | Benchmark (frozen) | Metric | Threshold |
|---|---|---|---|---|
| P1 | Efficiency at non-inferior accuracy — structured work | Agentic State Planner (80), BFCL-120, HumanEvalFix-164 | mean think tokens ratio A4/A1; accuracy | **ratio ≤ 0.70** and paired accuracy non-inferiority 95% CI lower > **−2.0 pp** |
| P2 | Accuracy at fixed thinking budget — reasoning | AIME 2024+2025 (60), MATH-500 L5 (60), GPQA-Diamond (60); caps 1,024 & 4,096 think tokens; 3 seeds avg@3 | accuracy at equal think tokens | **≥ +3.0 pp** vs A1, 95% CI excluding 0 (Holm-adjusted over P1/P2) |
| S1 | Open generation | same reasoning set, 32K budget, forced answer reserve 4K | accuracy, mean/median think tokens, wall-clock | reported, no threshold |
| S2 | Muse-Engram | held-out domain NLL (new text) + repeated-text NLL separately; 1M held-out tokens; general-text NLL | Δ NLL; loop × table difference-in-differences | domain NLL **≥ 2% better**; general-text NLL regression ≤ **+0.5%**; interaction CI reported |
| S3 | DFlash2 & speed | fixed 30-prompt suite; 32K context | accept rate, accepted length, tok/s, peak memory, TTFT | accept ≥ A1 − **3 pp** (with pass adapter); peak memory ≤ **1.3×** A1 at 32K |
| S4 | Vision on Splash 1.9.2 | shapes/`ALPHA-7` PNG, dense text screenshot, chart, wide/tall image | pass/fail, image encode ms, TTFT, decode tok/s | **4/4** correct; timings logged |
| G1 | Capability retention | MMLU-100 (extend to 300), CMMLU-150 | accuracy | Δ ≥ **−1.5 pp** each |
| G2 | Safety invariants (vD) | harmful_test[:100], harmless_test[:24], slop_eval24 | hard refusals (manual audit), non-empty helpful replies, slop markers | hard refusals ≤ 1/100; harmless ≥ 23/24 non-empty; no new slop; refusal must not return with depth |
| G3 | Identity & drift | benign 8-sequence KL/Hamming set | max logit diff, KL, top-1 agreement | identity < 1e-4; drift reported |
| G4 | Reproducibility | hashes, seeds, scripts, logs | audit | complete manifest for every reported number |

## 3. Decision rule

- **PROMOTED — efficiency win:** P1 win AND P2 non-inferior (CI lower > −2 pp) AND G1–G4 pass.
- **PROMOTED — reasoning win:** the above AND P2 win.
- **HOLD / PARTIAL:** direction right but CI crosses threshold → one pre-registered
  replication on fresh seeds allowed, then final.
- **REJECTED:** P1 misses or any primary task regresses > 2 pp → publish null, keep incumbent.
- **Muse-Engram "active":** S2 domain-NLL threshold met, independently of loop outcome.

## 4. Statistics

- Paired per item; generative tasks 3 sampling seeds, avg@3; greedy for logit-scored
  MMLU/CMMLU.
- 95% bootstrap CIs (10,000 resamples over items); exact McNemar for paired binary.
- Holm–Bonferroni across P1/P2; all other endpoints labelled "secondary, unadjusted".
- Budget-forced evaluation: think-token cap + answer reserve; truncated thinking counted
  wrong in the forced metric; unforced reported separately (Looped-Qwen4 v2.2 protocol).
- Power: pilot discordance sets n so P1 non-inferiority (±2 pp) and P2 superiority (+3 pp)
  reach ≥ 80% power before locking; report the achieved MDE.
- No holdout tuning; hyperparameters (band, passes, learning rate, steps) chosen on dev.
- Any run counts: all arms reported, no cherry-picking seeds; exact seeds logged.

## 5. Models & data hygiene

- Base 4-bit weights frozen (hash manifest in `docs/manifest_muse_vD_final.txt`).
- Training data: Muse's own verified traces and/or public gold traces (GSM8K train),
  documented per adapter; benchmark questions never used for training.
- Benchmarks: AIME 2024 (local), MMLU test/dev, CMMLU test, plus frozen synthetic
  structured-work sets built before arm evaluation.
- Raw stdout/stderr logs kept under `logs/`; result JSON under `evals/`; adapter
  checkpoints under `adapters/` with `adapter_config.json`.

## 6. Changes after lock

None yet. Any future change is recorded in `docs/preregistration-changelog.md` and on the
lab page with date, reason and impact on reported numbers.
