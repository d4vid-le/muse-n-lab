# Muse-N — Hypothesis & The Bet

**Lab:** Muse-N — Pattern × Loop
**Opened:** 2026-12-25
**Incumbent:** Muse-Glimmer 1.5 30B INT4, abliterated + de-slopped (`vD`)
**Working copy:** `models/Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp/`
(model moved here from `hub/` on 2026-12-25; text tower `Muse-Glimmer-1.5-30B-INT4-MLX-abliterated`, DFlash2 draft `Muse-Glimmer-1.5-30B-DFlash2-MLX-4bit`)

## One sentence

Freeze every 4-bit weight of Muse; train three small organs around it — a between-pass
**recurrence bridge** over middle layers, a hash **n-gram ("Engram") pattern table** Muse never
had, and a pass-aware **DFlash2** adapter — and see whether "pattern memory × recurrence" cuts
thinking tokens on structured work without losing accuracy.

## Why this hypothesis

1. **Muse has no n-gram / Engram memory.** Weight inspection (2026-12-25): 2,872 tensors =
   1,463 text tower + 1,406 vision tower + 2 vision adapter + 1 vision projection; zero
   `ngram`/`engram`/`ple` tensors or config fields. The 20.5B-param hashed n-gram table is
   Qwen4-35B-A3B's PLE (abliterated-lab PLE study, 2026-12-15: zeroing it drops MMLU
   74.5 → 52.0, p = 7.4e-7; trigram heads matter more than bigram).
2. **A frozen-weight between-pass recurrence bridge is known to work on the sibling model.**
   Looped-Qwen4-35B-A3B v2.2 (2026-12-07): 12.8M-param / 24 MB zero-LoRA bridge over frozen
   Qwen4, loop L12–27 + 4 boundary mixers; T=1 bit-for-bit stock; T=3 ties stock overall
   (82.57% vs 81.98%, 4,305-rollout controlled eval) but cuts thinking tokens 46–49% on
   structured planning and code repair (Agentic State Planner 2,704 → 1,381 tokens at 97.5%;
   HumanEvalFix 549 → 298 at 98.8%). Flat on olympiad math. Splash 1.9.1+ already serves that
   exact adapter format for Qwen4 only.
3. **N-gram conditional memory is a fresh, strong primitive** (Engram, arXiv:2601.07372;
   N-gram PLE "Many Sites, Rich Gates", 2612.13575; Chorus shared tables, 2611.23386;
   incremental n-gram training onto a pretrained model, 2611.20415). Engram "relieves the
   backbone's early layers from static reconstruction, effectively deepening the network".
   Counting memories help repeated/seen text far more than fresh text (2612.08392) — so the
   evaluation separates the two.
4. **Dory-style loop gains are trained, not free.** Zero-shot loops on Qwen4 were neutral
   (abliteration-lab Phase B: 12–31×2 MMLU 74.5% → 74.5%, +12/−12 flips). Training is the
   experiment.

## The bet (falsifiable)

- **H1 — Efficiency win.** On the structured-work cluster (Agentic State Planner 80,
  BFCL-120, HumanEvalFix-164), `A4` (bridge, T=3) vs incumbent `A1` cuts **mean thinking
  tokens by ≥ 30%** (ratio ≤ 0.70) while accuracy stays non-inferior (paired 95% CI lower
  bound > −2.0 pp).
- **H2 — Pattern × loop interaction.** Giving Muse the hash n-gram table (`A6` vs `A4`)
  changes the loop's gain; pre-registered difference-in-differences of the loop effect
  (T3 − T1) × (table on − off). Directional prediction: positive (pattern memory frees loop
  passes for reasoning), with a null also publishable.
- **H3 — Reasoning win (stretch).** At fixed thinking budgets (1,024 / 4,096 tokens) on
  AIME 24+25, MATH-500 L5 and GPQA-Diamond, `A4`/`A6` beats `A1` by **≥ +3.0 pp**.
- **H4 — Serving stack holds.** Looped Muse keeps DFlash2 acceptance within 3 pp of the
  incumbent (after pass-aware adaptation if needed), peak memory ≤ 1.3× at 32K, and Splash
  1.9.2 serves vision at 4/4 test images.
- **Guardrails.** No > 1.5 pp regression on MMLU/CMMLU, no return of hard refusals
  (harmful_test[:100] ≤ 1/100 by manual audit), no new slop, zero-gate identity at T=2/T=3
  (< 1e-4 max logit diff vs T=1).

## What would prove us wrong

- Bridge loses > 2 pp accuracy on any primary task, or fails to reach a 30% thinking-token
  cut with a CI that includes meaningful harm → **rejected**, publish the null.
- N-gram graft improves only verbatim-seen text and not held-out domain text (Δ NLL < 2% or
  general-text regression > +0.5%) → **null**, table not promoted.
- DFlash2 acceptance drops > 3 pp without a training-free or LoRA fix → loop stays research
  only until serving is fixed.
- Even the uninformative case (everything ties) is logged with all arms, seeds and raw
  numbers; no arm is dropped.

## Pre-registered precedence

This lab follows the abliteration-lab acceptance doctrine: frozen splits; tuning on dev;
holdout scored once per candidate; wins > losses task-by-task; cost per solved task
reported; rejected proposals and nulls stay visible. Full criteria: `docs/PREREGISTRATION.md`.
