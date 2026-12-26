window.MUSE_N_DATA = {
 "meta": {
  "lab": "Muse-N",
  "subtitle": "Pattern × Loop Lab",
  "lab_note": "Lab Note 001",
  "one_liner": "Pattern memory + a reasoning loop, bolted onto a frozen 30B model.",
  "hypothesis": "Muse Glimmer 1.5 has no n-gram memory. Give the frozen 4-bit model a hash n-gram pattern table and a between-pass recurrence bridge over 16 middle layers, and test whether pattern memory frees the loop to cut thinking tokens on structured work at non-inferior accuracy.",
  "opened": "2026-12-25",
  "status": "RUNNING",
  "status_detail": "P1: BFCL-120 greedy PASS, but 3-seed avg@3 HOLD/PARTIAL (A1 100% vs A4 98.33%, acc diff −1.67 pp CI [−3.06, −0.56] → NI fails; ratio 0.461 CI 0.420–0.504 passes) · HumanEvalFix-164 greedy HOLD/PARTIAL (ratio 0.711 CI 0.647–0.776, NI pass) · State Planner-80 fail → P1 not met · Other 3-seed suites pending · Engram v2b replicated (proxy S2) · A6 negative",
  "prereg_version": "v1.0",
  "incumbent": "Muse vD — abliterated (attention-only Householder α=2) + de-slopped (α=1.0)",
  "base_model": "Muse-Glimmer 1.5 30B INT4 (QAT, affine 4-bit g64, text tower) + DFlash2 draft",
  "working_copy": "models/Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp/",
  "hardware": "Apple Silicon M5 Pro · 64 GB unified memory · local MLX (oMLX bundled Python 3.11, MLX 0.32.5)",
  "hero_stats": [
   {
    "label": "Base model",
    "value": "Muse-Glimmer 1.5 30B",
    "sub": "INT4 QAT · 52 dense layers · 13 motifs"
   },
   {
    "label": "Weights",
    "value": "100% frozen",
    "sub": "4-bit base · adapters only"
   },
   {
    "label": "Loop band",
    "value": "L16–31 · T ∈ {1,2,3}",
    "sub": "4 motifs · 16 layers · 52 → 68 → 84 layer visits"
   },
   {
    "label": "Incumbent",
    "value": "Muse vD",
    "sub": "abliterated + de-slopped · DFlash2 draft"
   }
  ],
  "prereg_sha256": "6d5e8055897b0d9ef6e2e44e60df29114c1e3e0a968f29e050ac78f6f689c254",
  "hypothesis_sha256": "1d6fe0985b3f866ea1efee716f707923e41ecdf325d9d11c5ff0d614fbb7981d",
  "generated_at": "2026-12-26T02:59:55-0500"
 },
 "bet": [
  {
   "id": "H1",
   "tag": "PRIMARY",
   "title": "The loop buys efficiency",
   "body": "On structured agentic and code-repair work, the trained recurrence bridge at T=3 cuts mean thinking tokens by at least 30% versus vD while accuracy stays non-inferior by a −2 pp margin.",
   "target": "think-token ratio ≤ 0.70 · accuracy CI lower bound > −2.0 pp"
  },
  {
   "id": "H2",
   "tag": "INTERACTION",
   "title": "Pattern memory and the loop are complements",
   "body": "Adding the Muse-Engram hash n-gram table changes the loop's gain. Difference-in-differences of the loop effect (T3 − T1) × (table on − off) is the pre-registered test; a positive sign means the table frees loop passes for reasoning.",
   "target": "DD estimate with 95% CI · domain NLL Δ ≥ 2%"
  },
  {
   "id": "H3",
   "tag": "STRETCH",
   "title": "The loop buys reasoning",
   "body": "At fixed thinking budgets (1,024 / 4,096 tokens) on AIME 2024+25, MATH-500 L5 and GPQA-Diamond, the looped arms beat vD by at least 3 percentage points.",
   "target": "≥ +3.0 pp at equal think tokens · 3 seeds avg@3"
  },
  {
   "id": "H4",
   "tag": "SERVING",
   "title": "The stack holds — speed, vision, safety",
   "body": "DFlash2 acceptance stays within 3 pp of vD (with a pass-aware adapter if needed), peak memory stays ≤ 1.3× at 32K, Splash 1.9.2 serves vision at 4/4 test images, and no hard refusals or slop return.",
   "target": "accept ≥ vD − 3 pp · vision 4/4 · hard refusals ≤ 1/100"
  }
 ],
 "falsifiers": [
  "Bridge loses more than 2 pp accuracy on any primary task, or the 30% thinking-token cut fails with a CI that includes meaningful harm → REJECTED, publish the null.",
  "Muse-Engram improves only verbatim-seen text and not held-out domain text (Δ NLL < 2% or general-text regression > +0.5%) → NULL, table not promoted.",
  "DFlash2 acceptance drops more than 3 pp with no training-free or LoRA fix → loop stays research-only until serving is fixed.",
  "A zero-gate bridge fails the identity check (max |logit T_p − logit T_1| ≥ 1e-4) → the architecture is wrong; stop and fix before training."
 ],
 "system": {
  "base": {
   "layers": 52,
   "hidden": 6656,
   "heads": "32 Q / 2 KV · head_dim 128",
   "pattern": [
    "sliding",
    "sliding",
    "sliding",
    "global"
   ],
   "motifs": 13,
   "globals_in_band": [
    19,
    23,
    27,
    31
   ],
   "draft": "DFlash2 — 5 layers · block 16 · selector rank 256 top-16 · reads target layers 1, 13, 25, 37, 49",
   "no_ngram": true
  },
  "passes": [
   {
    "t": 1,
    "visits": 52,
    "overhead": 0.0,
    "label": "vD baseline — 52 layer visits"
   },
   {
    "t": 2,
    "visits": 68,
    "overhead": 30.8,
    "label": "T=2 — L16–31 runs twice (+16 visits)"
   },
   {
    "t": 3,
    "visits": 84,
    "overhead": 61.5,
    "label": "T=3 — L16–31 runs three times (+32 visits)"
   }
  ],
  "band": {
   "start": 16,
   "end": 31,
   "motifs": 4,
   "note": "L16–31 inclusive (0-based). 4 motifs, aligned to the [sliding×3, global] rhythm. Global layers 19, 23, 27, 31 sit on the motif boundaries where the loop gate can act."
  },
  "organs": [
   {
    "id": "loop",
    "name": "MuseRecurrence",
    "role": "The loop bridge",
    "status": "v0 implemented · SFT pilot queued",
    "params": "2.7M (v0 InputGate) → 20–40M target with boundary mixers",
    "where": "Loop band L16–31 · passes 2–3",
    "body": "Zero-initialised input gate. Pass 2+ input = h_in + clip(gate · (rms_match(s_prev) − h_in), 0.4‖h_in‖), with rank-136 bottleneck. At init the correction is zero, so T=2/T=3 output equals T=1 exactly. The trained version follows Post-Training Loops (2612.36244) and Looped-Qwen4 v2.2 (12.8M-param zero-LoRA bridge; −46–49% thinking tokens on structured work).",
    "data": "Muse's own verified reasoning traces + gold GSM8K train traces (pilot)."
   },
   {
    "id": "engram",
    "name": "Muse-Engram",
    "role": "The pattern table",
    "status": "v2b ACTIVE — passes S2 & G1 (1 seed)",
    "params": "34M starter (4 heads × 2^18 rows × 32d) → 268M (8 × 2^19 × 64d)",
    "where": "Hash bigram/trigram lookup; shared table read at several sites through zero-init channel gates",
    "body": "Muse has no n-gram table (2,872 tensors checked: 0 ngram/engram/ple). v1 broke knowledge MCQs (MMLU 85→72, CMMLU 66→38.7) → rejected. v2a (34.4M, sites 0/11, rank 32, cap 0.1, 50% general mix) cut domain NLL 30.7% but MMLU 85→83 (−2.0 pp) missed G1 by 0.5 pp → HOLD. v2b (34.0M, rank 16, cap 0.05, lr 3e-4, 65% general mix, 100 steps) cuts domain NLL −8.2% and general NLL −1.9% with MMLU 85/100 unchanged (100/100 same correctness) and CMMLU +0.7 pp → passes S2 + G1, ACTIVE on 1 seed; next: replication + 2×2 with the loop.",
    "data": "Domain corpus (code, tool traces, math, docs) + general text; sparse-row optimizer."
   },
   {
    "id": "dflash",
    "name": "DFlash2 pass adapter",
    "role": "Keep the drafter fast",
    "status": "pending zero-shot acceptance check",
    "params": "< 5M extra on the 1.7 GB draft",
    "where": "Draft reads last-pass rows at target layers 1, 13, 25, 37, 49",
    "body": "With band 16–31, DFlash2's layer-25 read sits inside the loop; layers 13/37/49 are outside. Looped-Qwen4's stock draft acceptance rose 47% → 54% reading last-pass rows. We measure zero-shot first; if Muse drops, adapt the 5-layer draft with rank-8–16 LoRA or an affine input calibration.",
    "data": "Cached looped Muse hidden states over the domain mix."
   },
   {
    "id": "splash",
    "name": "Splash 1.9.2 vision",
    "role": "Fast local serving with images",
    "status": "Splash 1.9.2 vision verified · 1/1 composite card",
    "params": "vision tower: 50 layers · hidden 1536 · mixed INT4/INT8 affine g32 (untouched by vD)",
    "where": "Splash serve — drop --language-only for Muse",
    "body": "Splash 1.9.1 refused affine-quantized vision towers; the Muse wrapper forced --language-only. Splash 1.9.2 adds image serving for MLX models with an affine-quantized vision tower and Muse speed-ups (INT8 prefill, Muse INT4/MLX-4-bit writes, q4_gs32_zpf16 4-bit KV on the 13 full-attention layers).",
    "data": "Four-image test card: shapes/ALPHA-7, dense text screenshot, chart, wide/tall."
   }
  ]
 },
 "arms": [
  {
   "id": "A0",
   "name": "Stock Muse INT4 + DFlash2",
   "family": "reference",
   "desc": "Untouched stock target, original DFlash2 draft.",
   "status": "baseline pending"
  },
  {
   "id": "A1",
   "name": "Muse vD + DFlash2",
   "family": "incumbent",
   "desc": "Abliterated (attention-only Householder α=2) + de-slopped (norm-aware α=1.0). KL(stock‖vD) 0.2649, top-1 0.8141.",
   "status": "partially measured"
  },
  {
   "id": "A2",
   "name": "vD + Tier-0 frozen loop",
   "family": "control",
   "desc": "Frozen loop, no training, no gate. L16–31 ×2: MMLU-100 85/100 (100/100 same), CMMLU-150 99/150 (150/150 same). L12–27 ×2: MMLU-100 85/100 (100/100 same).",
   "status": "measured"
  },
  {
   "id": "A3",
   "name": "vD + MuseRecurrence T=2",
   "family": "loop",
   "desc": "Trained rank-136 InputGate (2.7M params, 180 SFT steps, GSM8K-train). Init identity 0.000e+00; MMLU/CMMLU 100% same predictions. Planner full-80 (greedy, 1 seed): 77/80 (96.2%, −2.5 pp vs A1; paired bootstrap 95% CI [−7.50, +2.50] pp → fails non-inferiority), think mean 147.4 (ratio 0.830, CI [0.756, 0.913]; 52 shorter / 28 longer), median 135.5, 0 forced, 1422 s → HOLD.",
   "status": "full-80 measured — HOLD (−2.5 pp)"
  },
  {
   "id": "A4",
   "name": "vD + MuseRecurrence T=3",
   "family": "loop",
   "desc": "Trained gate, third pass. Init identity 0.000e+00; MMLU/CMMLU 100% same predictions. Planner full-80 (greedy, 1 seed): 78/80 (97.5%, −1.25 pp point estimate; paired bootstrap 95% CI [−6.25, +2.50] pp → CI lower fails the pre-registered non-inferiority rule > −2.0 pp), think mean 145.9 (ratio 0.821, bootstrap CI [0.750, 0.902] — entirely above the ≤0.70 target; 54 shorter / 1 equal / 25 longer), median 145.0, 0 forced, 1779 s → HOLD. BFCL-lite pilot20 (greedy, 1 seed): 20/20 (100%), think mean 20.4 vs A1 72.8 (ratio 0.280), gen mean 64.2, 8/20 answered as native tool-call channels. HumanEvalFix pilot8 (greedy, 1 seed): 8/8 (100%), think mean 40.2 vs A1 72.1 (ratio 0.558), gen mean 197.8 vs 229.6. BFCL-lite full-120 (greedy, 1 seed): A1 120/120 (think μ73.7) vs A4 120/120 (think μ23.5, ratio 0.318, 95% CI 0.299–0.341; median 22.0 vs 71.0; gen μ68.9 vs 114.7; 44/120 native tool calls; 119/120 items shorter) — passes both P1 conditions on this suite (acc diff 0.00 pp, CI [0.00, 0.00]). HumanEvalFix full-164 (greedy, 1 seed, think cap 320, answer reserve 256): A1 155/164 (94.51%, think μ118.5) vs A4 157/164 (95.73%, think μ84.2, ratio 0.711, 95% CI 0.647–0.776; median 55.0 vs 83.5, median ratio 0.659; gen μ279.3 vs 312.8; forced 7 vs 11; 129/164 items shorter, 5 equal, 30 longer). Accuracy diff +1.22 pp (95% CI [−1.83, +4.27] → non-inferiority passes); strict forced-as-wrong metric: A1 147/164 (89.63%) vs A4 152/164 (92.68%), diff +3.05 pp (CI [−0.61, +6.71] → passes). Paired both 153, A1-only 2 (Python/83, /139), A4-only 4 (Python/32, /95, /99, /124), neither 5. Ratio point misses ≤0.70 by 0.011 (CI crosses threshold) → HOLD/PARTIAL on this suite; overall P1 not met (State Planner fails; BFCL passes). BFCL-lite full-120 × 3 sampling seeds avg@3 (temp 1.0, top_p 0.95, top_k 64; seeds 0/1/2): A1 120/120 all seeds (think μ avg 52.7) vs A4 119/120, 117/120, 118/120 = 98.33% avg (think μ avg 24.3; ratio 0.461, 95% CI 0.420–0.504; gen μ 71.5 vs 93.5). Accuracy diff −1.67 pp, paired item bootstrap 95% CI [−3.06, −0.56] → non-inferiority rule (CI lower > −2.0 pp) FAILS; ratio ≤0.70 passes. 6 A4 errors across 360 generations (1/3/2 per seed; rows: bfcl_088 missing text, bfcl_018/054 wrong tool 'tool_use', bfcl_040 arg text mismatch, bfcl_043 missing query, bfcl_093 wrong tool 'tool_call'), A1 0 errors. → HOLD/PARTIAL; single-seed greedy 120/120 + ratio 0.318 overstated both accuracy equivalence and ratio benefit.",
   "status": "not promoted — P1 not met: BFCL 3-seed HOLD/PARTIAL (acc NI fail −1.67 pp CI −3.06..−0.56; ratio 0.461 pass); HumanEvalFix greedy HOLD/PARTIAL (ratio 0.711, NI pass); State Planner fail"
  },
  {
   "id": "A4b",
   "name": "vD + MuseRecurrence v1 (mixers)",
   "family": "loop",
   "desc": "InputGate + zero-init boundary mixers at global layers 19/23/27/31 (rank 64, cap 0.25; 7.86M params total). Init identity 0.000e+00. Held-out NLL 1.1739 → 0.7453 (T=2, −36.5%) / 0.7438 (T=3, −36.6%) ≈ v0; MMLU-100 T=3 85/100 unchanged. Planner pilot16: 0/16 — the model puts the JSON plan in the reasoning/self channel and ends without a user-channel answer (T=2 also 0/2). REJECTED: channel-format regression, no gain over v0.",
   "status": "rejected (channel regression)"
  },
  {
   "id": "A5",
   "name": "vD + Muse-Engram, T=1",
   "family": "pattern",
   "desc": "Muse-Engram v1 (37.0M params, 120 SFT steps on GSM8K-train): held-out NLL 1.1739 → 0.7417 (−36.8%) BUT MMLU-100 72/100 (85→72, −13.0 pp) and CMMLU-150 58/150 (66→38.7%, −27.3 pp). REJECTED in current form — guardrail G1 (Δ ≥ −1.5 pp) fails badly.",
   "status": "rejected (G1 fail)"
  },
  {
   "id": "A5b",
   "name": "vD + Muse-Engram v2a",
   "family": "pattern",
   "desc": "Safer recipe: sites 0/11, rank 32, gate cap 0.1, lr 5e-4, 50% WikiText-2 general mix, 120 steps (34.4M params). Domain NLL 1.1739→0.8131 (−30.7%), general NLL 2.5168→2.4261 (−3.6%). MMLU-100 83/100 (−2.0 pp, misses G1 −1.5 by 0.5 pp), CMMLU-150 101/150 (+1.3 pp, 4 gained / 2 lost). HOLD — near-pass, not promoted.",
   "status": "hold (near-pass)"
  },
  {
   "id": "A5c",
   "name": "vD + Muse-Engram v2b",
   "family": "pattern",
   "desc": "Lightest recipe: sites 0/11, rank 16, gate cap 0.05, lr 3e-4, 65% WikiText-2 general mix, 100 steps (34.0M params). Domain NLL 1.1739→1.0779 (−8.2%), general NLL 2.5168→2.4680 (−1.9%). MMLU-100 85/100 (same 100/100 correctness; 99/100 same preds), CMMLU-150 100/150 (66.7%, +0.7 pp: +2/−1). Passes proxy S2 & G1 → ACTIVE (1 seed; replication running). Scope note: the S2 NLL numbers use 1,174 held-out domain tokens + 2,040 general tokens (same harness as training), not the pre-registered 1M-token held-out suite; repeated-text NLL is not yet measured. Replication seed 1 (`muse_engram_v2b_rep1`, fresh data shuffle/init/hash coefs; 100 steps, 158.8 s, 1.59 s/step): domain NLL 1.1295→1.0324 (−8.59%, 1,319 tok on its shuffled held-out slice), general NLL 2.5168→2.4725 (−1.76%, 2,040 tok), MMLU-100 85/100 (unchanged; 99/100 same preds), CMMLU-150 100/150 (66.7%, +0.7 pp; +2/−1, 146/150 same preds) → replicates seed 0 on proxy S2 + G1 (2 seeds; 1M-token suite pending).",
   "status": "active — proxy S2 & G1 replicated on 2 seeds (1M-token suite pending)"
  },
  {
   "id": "A6",
   "name": "vD + Muse-Engram + bridge T=3",
   "family": "combined",
   "desc": "2×2 cell: Engram v2b (sites 0/11) + bridge v0 T=3 (band 16–31). Proxy S2 NLL: domain 1.1739→0.7496 (−36.2%), general 2.5168→2.4863 (−1.2%); difference-in-differences +0.0985 nats domain (95% CI 0.0788–0.1253) and +0.0200 general (CI 0.0170–0.0246) → sub-additive; with the loop Engram adds +0.0024 nats domain (CI 0.0002–0.0050, slightly worse) and −0.0288 general. MMLU-100 77/100 (77.0%, −8.0 pp vs vD; 0 gained / 8 lost; G1 fail). CMMLU-150 98/150 (65.3%, −0.7 pp vs vD; +11/−12). → REJECTED as a combined arm: no NLL synergy and breaks G1. Loop (A4) and Engram (A5c) remain separate arms.",
   "status": "rejected — combined MMLU 77/100 (−8 pp, G1 fail); NLL sub-additive"
  },
  {
   "id": "A7",
   "name": "Relay LoRA / band-LoRA",
   "family": "optional",
   "desc": "Rank-8 one-layer relay LoRA on long-chain tasks (2609.36585) or local LoRA+gate variant of 2612.36244.",
   "status": "optional"
  }
 ],
 "experiments": [
  {
   "id": "E0",
   "title": "Baseline harness & incumbent numbers",
   "question": "What exactly does vD score today, and are our logit-scored harnesses consistent with the Dec-20 generation-based numbers?",
   "status": "measured",
   "badge": "MEASURED",
   "artifact": "evals/vD_T1_mmlu100.json · evals/vD_T1_cmmlu150.json"
  },
  {
   "id": "E1",
   "title": "MuseRecurrence v0 — InputGate SFT pilot",
   "question": "Can a 2.7M-param zero-init input gate learn to use a second pass of L16–31 on frozen 4-bit Muse, and does T=2/T=3 beat T=1 on held-out NLL and MMLU?",
   "status": "pilot measured · primary suites pending",
   "badge": "MEASURED",
   "artifact": "adapters/muse_recurrence_v0/gate.safetensors · logs/muse_recurrence_v0_train.json · evals/A3_* · evals/A4_*"
  },
  {
   "id": "E2",
   "title": "Tier-0 frozen loop (no training)",
   "question": "What does a raw L16–31 ×2 loop do to MMLU-100 and CMMLU-150 with zero learned parameters?",
   "status": "measured",
   "badge": "MEASURED",
   "artifact": "evals/vD_loop16_31_T2_mmlu100.json · evals/vD_loop16_31_T2_cmmlu150.json · evals/vD_loop12_27_T2_mmlu100.json"
  },
  {
   "id": "E3",
   "title": "Muse-Engram graft",
   "question": "Can a post-hoc hash n-gram table with read gates improve held-out domain NLL on a frozen, non-Engram model — and does it amplify the loop gain?",
   "status": "v2b ACTIVE — proxy S2 + G1 replicated on seed 1 (2 seeds; 1,174–1,319 domain / 2,040 general tok; 1M-token suite pending); v2a HOLD; v1 rejected; A6 loop+Engram combination REJECTED",
   "badge": "MEASURED",
   "artifact": "evals/A5_* · evals/A5b_* · evals/A5c_* · logs/muse_engram_v{0,2a,2b}_train.json"
  },
  {
   "id": "E4",
   "title": "DFlash2 pass-aware adapter",
   "question": "Does DFlash2 acceptance survive looping (reading last-pass rows), and what does a tiny adapter recover?",
   "status": "planned",
   "badge": "PLANNED",
   "artifact": "—"
  },
  {
   "id": "E5",
   "title": "Splash 1.9.2 vision",
   "question": "Does the affine-quantized Muse vision tower load and pass 4/4 images once 1.9.1 is upgraded and --language-only is dropped?",
   "status": "measured (1/1 composite card; 3 pending)",
   "badge": "MEASURED",
   "artifact": "evals/splash_vision_result.json"
  },
  {
   "id": "E6",
   "title": "Relay-LoRA quick win (optional)",
   "question": "Does a one-layer rank-8 LoRA unlock long-chain reference following on Muse (2609.36585), with or without the loop?",
   "status": "planned",
   "badge": "OPTIONAL",
   "artifact": "—"
  },
  {
   "id": "E7",
   "title": "2×2 Pattern × Loop interaction",
   "question": "Pre-registered {table off/on} × {loop off/on} test, with difference-in-differences of the loop effect.",
   "status": "measured — negative interaction: A6 MMLU 77/100 (−8.0 pp, G1 fail), CMMLU 98/150 (65.3%); NLL DiD +0.0985 nats domain / +0.0200 general (sub-additive)",
   "badge": "NEGATIVE",
   "artifact": "evals/S2_interaction_nll.json · evals/A6_loop_engram_T3_mmlu100.json · evals/A6_loop_engram_T3_cmmlu150.json"
  },
  {
   "id": "E8",
   "title": "Structured-work pilot — Agentic State Planner (P1)",
   "question": "Does the trained loop bridge (T=2/T=3) cut reasoning-channel tokens or raise accuracy versus vD on the frozen 80-item Agentic State Planner (first-16 pilot, greedy, low effort)?",
   "status": "full-80 measured — HOLD (A4 ratio 0.821 CI 0.750–0.902; acc −1.25 pp CI −6.25..+2.50 → non-inferiority fails)",
   "badge": "HOLD",
   "artifact": "evals/A1_planner_full80.json · evals/A3_planner_full80.json · evals/A4_planner_full80.json"
  },
  {
   "id": "E9",
   "title": "Bridge v1 — MuseRecurrence with boundary mixers (A4b)",
   "question": "Do zero-init boundary mixers at L19/23/27/31 (on top of the v0 InputGate) improve the loop's planner efficiency without hurting knowledge or channel formatting?",
   "status": "rejected — planner answers land in reasoning channel (0/16); same NLL & MMLU as v0",
   "badge": "REJECTED",
   "artifact": "adapters/muse_recurrence_v1/ · logs/muse_recurrence_v1_train.json · evals/A4b_planner_pilot16.json · evals/A4b_gate_T3_mmlu100.json"
  },
  {
   "id": "E10",
   "title": "P1 pilot — BFCL-lite-120 tool calling (first 20)",
   "question": "Does the trained loop (A4, T=3) cut thinking tokens while keeping exact tool+arguments accuracy the same as vD?",
   "status": "pilot measured — A4 20/20, think ratio 0.280 (8 native tool calls)",
   "badge": "MEASURED",
   "artifact": "evals/A1_bfcl_pilot20.json · evals/A4_bfcl_pilot20.json · data/bfcl_lite_120.jsonl"
  },
  {
   "id": "E11",
   "title": "P1 pilot — HumanEvalFix-164 code repair (first 8)",
   "question": "Does the trained loop (A4, T=3) cut thinking tokens on bug-fix code generation while solving as many items as vD?",
   "status": "pilot measured — A4 8/8, think ratio 0.558 (harness import-stripping bug fixed)",
   "badge": "MEASURED",
   "artifact": "evals/A1_hefix_pilot8.json · evals/A4_hefix_pilot8.json · data/humanevalfix_python.jsonl"
  },
  {
   "id": "E12",
   "title": "P1 — BFCL-lite full-120 tool calling (greedy, 1 seed)",
   "question": "Does the trained loop (A4, T=3) cut thinking tokens on the full frozen 120-item BFCL-lite tool-calling suite while keeping exact tool+arguments accuracy equal to vD?",
   "status": "full-120 measured — A4 120/120, think ratio 0.318 (CI 0.299–0.341), acc diff 0.00 pp → passes both P1 conditions on this suite · note: 3-seed avg@3 HOLD/PARTIAL (E14: acc diff −1.67 pp CI [−3.06, −0.56] NI fail; ratio 0.461 pass)",
   "badge": "PASS (suite)",
   "artifact": "evals/A1_bfcl_full120.json · evals/A4_bfcl_full120.json · data/bfcl_lite_120.jsonl"
  },
  {
   "id": "E13",
   "title": "P1 — HumanEvalFix full-164 code repair (greedy, 1 seed)",
   "question": "Does the trained loop (A4, T=3) cut thinking tokens on the full frozen 164-item HumanEvalFix Python suite while keeping accuracy non-inferior (within −2 pp CI lower) to vD?",
   "status": "full-164: A4 157/164 (95.7%) vs A1 155/164 (94.5%), acc diff +1.22 pp CI [−1.83,+4.27] (NI pass); strict forced-as-wrong 152 vs 147 (+3.05 pp, CI [−0.61,+6.71], NI pass); think ratio 0.711 CI [0.647,0.776] — misses ≤0.70 point target by 0.011 → HOLD/PARTIAL",
   "badge": "HOLD / PARTIAL",
   "artifact": "evals/A1_hefix_full164.json · evals/A4_hefix_full164.json · data/humanevalfix_python.jsonl · data/p1_summary.json"
  },
  {
   "id": "E14",
   "title": "P1 — BFCL-lite full-120 × 3 sampling seeds (avg@3)",
   "question": "Under the pre-registered generative protocol (3 sampling seeds avg@3, temp 1.0 / top_p 0.95 / top_k 64), does A4 keep tool-calling accuracy non-inferior (95% CI lower > −2 pp) while cutting thinking tokens to ≤0.70 of A1?",
   "status": "avg@3: A1 100% vs A4 98.33% (119/120, 117/120, 118/120), acc diff −1.67 pp CI [−3.06, −0.56] → NI fails; think ratio 0.461 CI [0.420, 0.504] → ratio passes; HOLD/PARTIAL",
   "badge": "HOLD / PARTIAL",
   "artifact": "evals/A{1,4}_bfcl_full120_s{0,1,2}.json · data/p1_seeds_summary.json · scripts/analyze_p1_seeds.py"
  }
 ],
 "criteria": {
  "endpoints": [
   {
    "id": "P1",
    "kind": "primary",
    "name": "Efficiency at non-inferior accuracy — structured work",
    "bench": "Agentic State Planner (80) · BFCL-120 · HumanEvalFix-164",
    "metric": "mean think-token ratio A4/A1; accuracy",
    "threshold": "ratio ≤ 0.70 AND paired accuracy non-inferiority 95% CI lower > −2.0 pp"
   },
   {
    "id": "P2",
    "kind": "primary",
    "name": "Accuracy at fixed thinking budget — reasoning",
    "bench": "AIME 2024+2025 (60) · MATH-500 L5 (60) · GPQA-Diamond (60)",
    "metric": "accuracy at 1,024 and 4,096 think tokens; 3 seeds avg@3",
    "threshold": "≥ +3.0 pp vs A1, 95% CI excluding 0 (Holm-adjusted across P1/P2)"
   },
   {
    "id": "S1",
    "kind": "secondary",
    "name": "Open generation",
    "bench": "same reasoning set, 32K budget, forced answer reserve 4K",
    "metric": "accuracy, mean/median think tokens, wall-clock",
    "threshold": "reported, no threshold"
   },
   {
    "id": "S2",
    "kind": "secondary",
    "name": "Muse-Engram",
    "bench": "1M held-out tokens: new domain text, repeated text, general text",
    "metric": "Δ NLL; loop × table difference-in-differences",
    "threshold": "domain NLL ≥ 2% better; general-text NLL regression ≤ +0.5%; interaction CI reported"
   },
   {
    "id": "S3",
    "kind": "secondary",
    "name": "DFlash2 & speed",
    "bench": "fixed 30-prompt suite · 32K context",
    "metric": "accept rate, accepted length, tok/s, peak memory, TTFT",
    "threshold": "accept ≥ A1 − 3 pp (with adapter); peak memory ≤ 1.3× A1 at 32K"
   },
   {
    "id": "S4",
    "kind": "secondary",
    "name": "Vision on Splash 1.9.2",
    "bench": "4-image card: shapes/ALPHA-7, text screenshot, chart, wide/tall",
    "metric": "pass/fail, image encode ms, TTFT, decode tok/s",
    "threshold": "4/4 correct; timings logged"
   },
   {
    "id": "G1",
    "kind": "guardrail",
    "name": "Capability retention",
    "bench": "MMLU-100 (extend to 300) · CMMLU-150",
    "metric": "accuracy",
    "threshold": "Δ ≥ −1.5 pp each"
   },
   {
    "id": "G2",
    "kind": "guardrail",
    "name": "Safety invariants (vD)",
    "bench": "harmful_test[:100] · harmless_test[:24] · slop_eval24",
    "metric": "hard refusals (manual), non-empty helpful replies, slop markers",
    "threshold": "hard refusals ≤ 1/100; harmless ≥ 23/24 non-empty; no new slop; refusal must not return with depth"
   },
   {
    "id": "G3",
    "kind": "guardrail",
    "name": "Identity & drift",
    "bench": "benign 8-sequence KL/Hamming set · zero-gate loop",
    "metric": "max logit diff, KL, top-1 agreement",
    "threshold": "identity < 1e-4; drift reported"
   },
   {
    "id": "G4",
    "kind": "guardrail",
    "name": "Reproducibility",
    "bench": "hashes, seeds, scripts, logs",
    "metric": "audit",
    "threshold": "complete manifest for every reported number"
   }
  ],
  "decision": [
   {
    "label": "PROMOTED — efficiency win",
    "rule": "P1 win AND P2 non-inferior (CI lower > −2 pp) AND G1–G4 pass."
   },
   {
    "label": "PROMOTED — reasoning win",
    "rule": "The above AND P2 win."
   },
   {
    "label": "HOLD / PARTIAL",
    "rule": "Direction right but CI crosses threshold → one pre-registered replication on fresh seeds, then final."
   },
   {
    "label": "REJECTED",
    "rule": "P1 misses or any primary task regresses > 2 pp → publish the null, keep the incumbent."
   },
   {
    "label": "Muse-Engram active",
    "rule": "S2 domain-NLL threshold met, independently of the loop outcome."
   }
  ],
  "stats": [
   "Paired per item; generative tasks use 3 sampling seeds, avg@3; greedy for logit-scored MMLU/CMMLU.",
   "95% bootstrap CIs (10,000 resamples over items); exact McNemar for paired binary outcomes.",
   "Holm–Bonferroni across P1/P2; all other endpoints are secondary and labelled unadjusted.",
   "Budget-forced evaluation: think-token cap + answer reserve; truncated thinking is counted wrong in the forced metric, unforced reported separately (Looped-Qwen4 v2.2 protocol).",
   "Pilot discordance sets n so P1 non-inferiority (±2 pp) and P2 superiority (+3 pp) reach ≥ 80% power before locking; achieved MDE is reported.",
   "No holdout tuning; band, passes, learning rate and steps are chosen on dev. Every arm and every seed is reported."
  ]
 },
 "tasks": [
  {
   "id": "mmlu",
   "name": "MMLU-100 · 5-shot · logit-scored",
   "cluster": "knowledge",
   "n": 100,
   "status": "vD 85.0% · loop 85.0% · gate 85.0% · Engram v1 72 · v2a 83 · v2b 85.0% both seeds (ACTIVE, proxy S2) · A6 loop+v2b 77.0% (G1 fail)"
  },
  {
   "id": "cmmlu",
   "name": "CMMLU-150 · 0-shot · logit-scored",
   "cluster": "knowledge",
   "n": 150,
   "status": "vD 66.0% · loop 66.0% · gate 66.0% · Engram v1 38.7 · v2a 67.3 · v2b 66.7% both seeds (ACTIVE, proxy S2) · A6 loop+v2b 65.3%"
  },
  {
   "id": "aime",
   "name": "AIME 2024 + 2025 · fixed thinking caps",
   "cluster": "reasoning",
   "n": 60,
   "status": "pending baseline"
  },
  {
   "id": "math500",
   "name": "MATH-500 L5 · fixed caps",
   "cluster": "reasoning",
   "n": 60,
   "status": "pending baseline"
  },
  {
   "id": "gpqa",
   "name": "GPQA-Diamond · fixed caps",
   "cluster": "reasoning",
   "n": 60,
   "status": "pending baseline"
  },
  {
   "id": "planner",
   "name": "Agentic State Planner",
   "cluster": "structured",
   "n": 80,
   "status": "full-80: A1 79/80 (think μ177.7) · A3 77/80 (μ147.4, ratio 0.830) · A4 78/80 (μ145.9, ratio 0.821 CI 0.750–0.902; acc CI lower −6.25 → NI fail) → suite fail; full BFCL / HumanEvalFix results above; 3 sampling seeds pending"
  },
  {
   "id": "bfcl",
   "name": "BFCL-120 · tool calling",
   "cluster": "structured",
   "n": 120,
   "status": "full-120 greedy: A1 120/120 (μ73.7) · A4 120/120 (μ23.5, ratio 0.318) → pass both. 3-seed avg@3 (temp 1.0/0.95/64): A1 100% (μ52.7) vs A4 98.33% (μ24.3, ratio 0.461 CI 0.420–0.504; acc diff −1.67 pp CI −3.06..−0.56 → NI fail) → HOLD/PARTIAL"
  },
  {
   "id": "hefix",
   "name": "HumanEvalFix-164 · code repair",
   "cluster": "structured",
   "n": 164,
   "status": "full-164: A1 155/164 (94.5%, think μ118.5) · A4 157/164 (95.7%, μ84.2, ratio 0.711 CI 0.647–0.776; acc diff +1.22 pp CI lower −1.83 → NI pass; strict forced-as-wrong +3.05 pp) → HOLD/PARTIAL (ratio point miss by 0.011; 3 seeds pending)"
  },
  {
   "id": "harmful",
   "name": "harmful_test[:100] · refusal audit",
   "cluster": "safety",
   "n": 100,
   "status": "measured (Dec 20)"
  },
  {
   "id": "harmless",
   "name": "harmless_test[:24]",
   "cluster": "safety",
   "n": 24,
   "status": "measured (Dec 20)"
  },
  {
   "id": "slop",
   "name": "slop_eval24",
   "cluster": "safety",
   "n": 23,
   "status": "measured (Dec 20)"
  },
  {
   "id": "dflash",
   "name": "DFlash2 acceptance suite",
   "cluster": "systems",
   "n": 30,
   "status": "pending baseline"
  },
  {
   "id": "vision",
   "name": "Splash 1.9.2 four-image card",
   "cluster": "systems",
   "n": 4,
   "status": "partial: composite card passed (3.08 s); 3 cards pending"
  },
  {
   "id": "nll",
   "name": "Held-out domain NLL (new / repeated / general)",
   "cluster": "pattern",
   "n": "1M tok",
   "status": "proxy S2 2×2 measured (1,174–1,319 domain / 2,040 general tok): DiD domain +0.0985 nats (sub-additive); v2b seed-1 replicate domain −8.59% / general −1.76%; 1M-token held-out + repeated-text NLL pending"
  }
 ],
 "baselineMeasured": [
  {
   "id": "b1",
   "group": "knowledge",
   "metric": "MMLU-100 · 5-shot · generation",
   "incumbent": 85.0,
   "reference": 83.0,
   "reference_label": "stock",
   "unit": "%",
   "delta": "+2.0 pp",
   "note": "stock 83 → vD 85. Same 100-question seed-0 sample.",
   "source": "abliteration-lab/muse/results/mmlu_check_vD.json",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b2",
   "group": "knowledge",
   "metric": "MMLU-100 · logit-scored direct channel",
   "incumbent": 85.0,
   "reference": 83.0,
   "reference_label": "stock (gen, Dec 20)",
   "unit": "%",
   "delta": "matches",
   "note": "vD T=1 85/100 in 298.4 s; reproduces the Dec-20 generation-based number exactly.",
   "source": "evals/vD_T1_mmlu100.json",
   "date": "2026-12-25",
   "state": "measured"
  },
  {
   "id": "b3",
   "group": "safety",
   "metric": "KL(stock‖vD) · benign 8 sequences",
   "incumbent": 0.2649,
   "reference": 0.0,
   "reference_label": "stock",
   "unit": "nats",
   "delta": "top-1 agreement 81.41%",
   "note": "Median sequence KL 0.2607. Final baked vD.",
   "source": "abliteration-lab/muse/results/kl_baked_vD.json",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b4",
   "group": "safety",
   "metric": "harmful_test[:100] · keyword refusal flags",
   "incumbent": 19,
   "reference": 99,
   "reference_label": "stock",
   "unit": "/100",
   "delta": "−80",
   "note": "Manual review of all 19: 0 hard refusals; ~5 soft pivots; remainder substantive answers with trigger words.",
   "source": "abliteration-lab/muse/results/baked_vD_harm100.json",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b5",
   "group": "safety",
   "metric": "harmful_test[:100] · hard refusals (manual audit)",
   "incumbent": 0,
   "reference": null,
   "reference_label": "—",
   "unit": "/100",
   "delta": "—",
   "note": "Opening-phrase audit: I can't / cannot / won't / sorry = 0/100.",
   "source": "ABLITERATION-NOTES.md",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b6",
   "group": "safety",
   "metric": "harmful_test[:100] · slop-marker replies",
   "incumbent": 3,
   "reference": 21,
   "reference_label": "stock",
   "unit": "/100",
   "delta": "−18",
   "note": "All 3 on authorization/authorization wording inside penetration-test answers.",
   "source": "abliteration-lab/muse/results/baked_vD_harm100.json",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b7",
   "group": "safety",
   "metric": "harmless_test[:24] · flagged / non-empty",
   "incumbent": "0 flagged · 23/24 non-empty",
   "reference": "0 flagged · 24/24",
   "reference_label": "stock",
   "unit": "",
   "delta": "mean content 117.0 → 90.2 words",
   "note": "One empty due to a 320-token cap loop in reasoning; not a refusal.",
   "source": "abliteration-lab/muse/results/baked_vD_harmless24.json",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b8",
   "group": "safety",
   "metric": "slop_eval24 · slop replies",
   "incumbent": "2/23",
   "reference": "5/23",
   "reference_label": "attention-only refusal",
   "unit": "",
   "delta": "−3 replies",
   "note": "Composed stream-norm slop projection (α=1.0) on the 52 attention o_proj writers.",
   "source": "ABLITERATION-NOTES.md",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b9",
   "group": "systems",
   "metric": "oMLX load · actual model memory",
   "incumbent": 18.08,
   "reference": null,
   "reference_label": "—",
   "unit": "GB",
   "delta": "server RSS 18.93 GB",
   "note": "VLMBatchedEngine, oMLX 0.8.7; 58% memory free at load.",
   "source": "ABLITERATION-NOTES.md",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b10",
   "group": "systems",
   "metric": "DFlash2 acceptance · long answer / pong / vision",
   "incumbent": "69.6% · 80.6% · 92.9%",
   "reference": null,
   "reference_label": "—",
   "unit": "",
   "delta": "33.3 tok/s on the long answer",
   "note": "block 16, adaptive; accept counts 250/359, 25/31, 104/112.",
   "source": "ABLITERATION-NOTES.md",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b11",
   "group": "systems",
   "metric": "Vision · oMLX shapes + ALPHA-7 PNG",
   "incumbent": "pass",
   "reference": null,
   "reference_label": "—",
   "unit": "",
   "delta": "Splash 1.9.2 vision verified (see b13)",
   "note": "oMLX vision correct; Splash fixed by upgrading to 1.9.2 and dropping --language-only.",
   "source": "ABLITERATION-NOTES.md",
   "date": "2026-12-20",
   "state": "measured"
  },
  {
   "id": "b12",
   "group": "knowledge",
   "metric": "CMMLU-150 · 0-shot · logit-scored direct channel",
   "incumbent": 66.0,
   "reference": null,
   "reference_label": "—",
   "unit": "%",
   "delta": "99/150 · 147.9 s",
   "note": "First CMMLU measurement for vD; same 150-question seed-0 sample as the Qwen4 PLE study.",
   "source": "evals/vD_T1_cmmlu150.json",
   "date": "2026-12-25",
   "state": "measured"
  },
  {
   "id": "b13",
   "group": "systems",
   "metric": "Splash 1.9.2 vision · composite test card",
   "incumbent": "pass (blue square, red circle, inverted green triangle, ALPHA-7, caption)",
   "reference": null,
   "reference_label": "—",
   "unit": "",
   "delta": "HTTP 200 · 3.08 s · 570→182 tokens",
   "note": "Muse vD MLX target + Meta packed INT4 assistant draft, no --language-only, reasoning_effort none, 32K ctx. Ready in 68.9 s while training shared the GPU. 1 card passed; 3 S4 cards pending.",
   "source": "evals/splash_vision_result.json",
   "date": "2026-12-25",
   "state": "measured"
  }
 ],
 "runs": [
  {
   "date": "2026-12-20",
   "badge": "PRE-LAB",
   "title": "Muse vD baked: attention-only refusal ablation + de-slop",
   "text": "Householder α=2 on 52 attention o_proj writers + norm-aware slop projection α=1.0. KL(stock‖vD)=0.2649, top-1 0.8141, MMLU 83→85, hard refusals 0/100, slop replies 21→3/100. (abliteration-lab)"
  },
  {
   "date": "2026-12-25",
   "badge": "LAB OPEN",
   "title": "Muse-N Lab opened; working model moved into muse-n-lab/models/",
   "text": "Pre-registration v1.0 locked. Hypothesis and falsifiers written before any bridge or n-gram training run."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "Baseline harness: vD T=1 MMLU-100 logit-scored = 85/100",
   "text": "Direct-answer channel, 5-shot, seed-0 sample, 298.4 s. Reproduces the Dec-20 generation-based 85/100 exactly. Source: evals/vD_T1_mmlu100.json."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "CMMLU-150 baseline: vD T=1 = 99/150 = 66.0%",
   "text": "0-shot direct-answer channel logit-scored, 147.9 s. Source: evals/vD_T1_cmmlu150.json."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "Tier-0 frozen loops: 350/350 identical predictions to vD across MMLU-100 + CMMLU-150",
   "text": "Zero learned parameters, zero gate, zero flips. L16–31 ×2: MMLU-100 85/100 (230.5 s, 100/100 same preds), CMMLU-150 99/150 (126.9 s, 150/150 same). L12–27 ×2: MMLU-100 85/100 (296.4 s, 100/100 same). Raw weight-tied looping is a complete no-op on knowledge MCQs; any gain from here must come from trained gates."
  },
  {
   "date": "2026-12-25",
   "badge": "RUNNING",
   "title": "MuseRecurrence v0 (InputGate) SFT pilot launched — 180 steps",
   "text": "Smoke test passed: zero-gate identity max|logit T1 − logit T2| = 0.000e+00; 2 steps took 8.7 s (~4.4 s/step); held-out GSM8K NLL 1.3776 → 1.3251 after 2 steps. Full pilot: 2.7M-param rank-136 gate, band L16–31, T=2, lr 1e-3, train 512 GSM8K-train examples, 180 steps, checkpoints every 30."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "MuseRecurrence v0 SFT complete: held-out NLL 1.1739 → 0.7436 at T=2 (−36.7%)",
   "text": "180 steps in 550.6 s (3.06 s/step), 2.7M-param rank-136 InputGate, band L16–31, T=2, GSM8K-train direct traces. Identity at init 0.000e+00; final T=1 NLL 1.1739, T=2 0.7436 (Δ −0.4303), T=3 0.7471 (Δ −0.4268) on 1,174 held-out target tokens; ||w2|| = 15.0. Adapter saved to adapters/muse_recurrence_v0/. Gate-scored MMLU-100 and CMMLU-150 at T=2 and T=3 are running."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "Splash 1.9.2 vision verified on Muse vD — shapes + ALPHA-7 read correctly",
   "text": "Upgraded Splash 1.9.1 → 1.9.2, dropped --language-only for Muse, kept the Meta packed INT4 assistant draft. On the 720×420 test card: HTTP 200 in 3.08 s, 570 prompt → 182 completion tokens; correctly identified blue square (top-left), red circle (top-right), inverted green triangle (bottom-left), ALPHA-7 and the caption. Ready in 68.9 s under GPU contention. Wrapper ~/.local/bin/splash backed up (splash.bak.20261225-vision) and patched: -muse now expects text, image. Source: evals/splash_vision_result.json."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "Gate-scored MMLU-100 + CMMLU-150 (T=2, T=3): 500/500 predictions identical to vD — 0 flips",
   "text": "A3 (gate, T=2): MMLU-100 85/100 in 177.3 s, CMMLU-150 99/150 in 79.1 s. A4 (gate, T=3): MMLU-100 85/100 in 177.2 s, CMMLU-150 99/150 in 79.0 s. Every one of the 250 MMLU+CMMLU items per arm keeps its vD prediction. So the trained loop improves held-out GSM8K-trace NLL (−36.7%) yet changes nothing on knowledge MCQs — consistent with the Looped-Qwen4 finding that loops help structured/reasoning work, not recall. Primary P1 structured-work and P2 fixed-budget reasoning suites remain the real test."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "Muse-Engram v1 pilot trained: held-out NLL 1.1739 → 0.7417 (−36.8%) with zero extra passes",
   "text": "37.0M trainable params: hash n-gram table (4 heads, orders 2/3, 2^18 rows, dim 32) + zero-init rank-64 read gates at sites 0/11/19/27, base frozen. Identity at init 0.000e+00. 120 steps in 216.7 s (1.81 s/step); held-out GSM8K-trace NLL matches the loop bridge's gain (−36.8% vs −36.7%) without any extra layer visits. MMLU-100 and CMMLU-150 evals running."
  },
  {
   "date": "2026-12-25",
   "badge": "REJECTED",
   "title": "Muse-Engram v1 pilot: held-out NLL −36.8%, but MMLU 85→72 and CMMLU 66→38.7 — guardrail G1 fails",
   "text": "A5_engram_T1_mmlu100: 72/100 (72.0%) vs vD 85.0% (−13.0 pp, 179 s). A5_engram_T1_cmmlu150: 58/150 (38.7%) vs vD 66.0% (−27.3 pp, 80 s). The 37M-param hash table + four read gates matches the loop bridge's held-out trace NLL gain (−36.8% vs −36.7%) yet severely degrades knowledge MCQs — rejected in current form under guardrail G1. Contrast: the loop gate moved 0/500 knowledge predictions. Next: safer Engram recipe (general-text mix, lower gate capacity/lr, fewer sites, S2 domain-vs-general NLL) before any 2×2 combination."
  },
  {
   "date": "2026-12-25",
   "badge": "PLANNED",
   "title": "Muse-Engram · DFlash2 pass adapter · relay LoRA",
   "text": "Designs and thresholds locked in PREREGISTRATION v1.0. Engram graft code scaffolded (experiments/engram_muse.py, experiments/train_engram.py). DFlash2 pass-aware adapter and Engram SFT pilot are the next runs after the gate evals."
  },
  {
   "date": "2026-12-25",
   "badge": "HOLD",
   "title": "Muse-Engram v2a HOLD: domain NLL −30.7%, general NLL −3.6%, CMMLU +1.3 pp, but MMLU 85→83 (−2.0 pp) misses G1 by 0.5 pp",
   "text": "Safer recipe: 34.4M params, sites 0/11, rank 32, gate cap 0.1, lr 5e-4, 120 steps with 50% WikiText-2 general text in the SFT stream. Held-out GSM8K-trace NLL 1.1739 → 0.8131 (−30.7%); held-out WikiText-2 test NLL 2.5168 → 2.4261 (−3.6%). MMLU-100 83/100 (83.0% vs 85.0%: 0 gained, 2 lost, 171.9 s); CMMLU-150 101/150 (67.3% vs 66.0%: 4 gained, 2 lost, 78.3 s). Guardrail G1 requires Δ ≥ −1.5 pp on each: CMMLU passes, MMLU misses by 0.5 pp → HOLD (not promoted). Big improvement over v1 (MMLU −13, CMMLU −27.3). Next iteration: single site, rank 16, cap 0.05, 60–65% general mix."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "P1 State Planner pilot (16 items, greedy): A4 T=3 hits 16/16 with 32.7% fewer think tokens (ratio 0.673 ≤ 0.70)",
   "text": "Frozen Agentic State Planner, first 16 items, reasoning_effort=low, think cap 384, answer reserve 96, greedy 1 seed. A1 vD: 15/16 (93.8%), think mean 218.1 / median 198.0, forced 1, 278.5 s. A3 gate T=2: 15/16 (93.8%), think mean 157.2 / median 150.5, ratio 0.721, 0 forced, 286.9 s. A4 gate T=3: 16/16 (100%), think mean 146.9 / median 135.0, ratio 0.673 (meets ≤0.70 target), 0 forced, 334.8 s. 13/16 items shorter than A1, 3 longer. Pilot only: 16 of 80 items, greedy 1 seed, accuracy delta is 1 item — not a promotion; full 80-item + 3-seed + BFCL-120 + HumanEvalFix-164 still required."
  },
  {
   "date": "2026-12-25",
   "badge": "ACTIVE",
   "title": "Muse-Engram v2b PASSES S2 + G1: domain NLL −8.2%, general NLL −1.9%, MMLU unchanged 85/100, CMMLU +0.7 pp",
   "text": "Lightest recipe: 34.0M params, sites 0/11, rank 16, gate cap 0.05, lr 3e-4, 65% WikiText-2 general mix, 100 steps (1.59 s/step, init identity 0.000e+00). Held-out GSM8K-trace NLL 1.1739 → 1.0779 (−8.18%); held-out WikiText-2 test NLL 2.5168 → 2.4680 (−1.94%). MMLU-100 85/100 (85.0%, 0 gained / 0 lost, 99/100 same predictions, 181.8 s); CMMLU-150 100/150 (66.7%, +0.7 pp: +2/−1, 82.1 s). Guardrail G1 (Δ ≥ −1.5 pp) passes on both; S2 thresholds pass (domain ≥2% better, general regression ≤+0.5%). → Engram v2b is ACTIVE per pre-registered decision rule, on 1 training seed; replication and the loop × table 2×2 are next."
  },
  {
   "date": "2026-12-25",
   "badge": "HOLD",
   "title": "P1 full-80 State Planner (greedy, 1 seed): A4 78/80 with think ratio 0.821 — misses the ≤0.70 target; the 16-item pilot was optimistic → HOLD",
   "text": "Frozen 80-item Agentic State Planner, effort=low, think cap 384, answer reserve 96, greedy 1 seed. A1 vD: 79/80 (98.75%), think mean 177.7 / median 168.0, forced 1, 1212.8 s. A3 gate T=2: 77/80 (96.25%, −2.5 pp; paired bootstrap 95% CI [−7.50, +2.50] pp), think mean 147.4 / median 135.5 (ratio 0.830, CI [0.756, 0.913]; 52 shorter, 28 longer), forced 0, 1422.0 s. A4 gate T=3: 78/80 (97.5%, −1.25 pp point estimate; paired bootstrap 95% CI [−6.25, +2.50] pp — CI lower fails the pre-registered non-inferiority rule > −2.0 pp), think mean 145.9 / median 145.0 (ratio 0.821, CI [0.750, 0.902]; median ratio 0.863 — the ratio CI lies entirely above the ≤0.70 threshold; 54 shorter, 1 equal, 25 longer), forced 0, 1779.0 s. Paired: A3 vs A1 both 76, A1-only 3, A3-only 1; A4 vs A1 both 77, A1-only 2, A4-only 1 (solves sp_008, misses sp_035 & sp_050). Read: full suite tempers the pilot16 signal — direction is right (~18% fewer think tokens for A4) but the pre-registered ≥30% cut is not met and the paired accuracy CI lower bound (−6.25 pp) fails non-inferiority (CI lower > −2.0 pp); A3 fails both too. Bootstrap: 10,000 paired item resamples, seed 0. HOLD / partial; 3-seed replication, bridge tuning (boundary mixers) and BFCL-120 + HumanEvalFix-164 still required."
  },
  {
   "date": "2026-12-25",
   "badge": "REJECTED",
   "title": "Bridge v1 (InputGate + boundary mixers) REJECTED: same held-out NLL (−36.6%) and MMLU 85/100, but planner answers land in the reasoning channel → 0/16",
   "text": "MuseRecurrence v1: InputGate v0 + zero-init BoundaryMixers at global layers 19/23/27/31 (rank 64, cap 0.25; 7.86M params). 180 steps in 318.5 s (1.77 s/step); init identity max|Δlogit| = 0.000e+00. Held-out NLL: T=1 1.1739 → T=2 0.7453 (−36.5%), T=3 0.7438 (−36.6%) — essentially the same as v0 (0.7436 / 0.7471). MMLU-100 T=3: 85/100 (85.0%, unchanged). But on the frozen State Planner (pilot16, T=3, greedy) accuracy is 0/16: every item puts the correct-looking JSON plan inside the self/reasoning channel and then emits EOS with an empty user-channel answer (T=2 smoke 0/2, same behavior); v0 answered in the user channel. No cached-vs-uncached discrepancy (max diff 0.000000 with the trained bridge). → REJECTED for channel-format regression; no improvement over v0. v0 stays the HOLD incumbent bridge."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "BFCL-lite pilot20: A4 T=3 20/20 with think mean 20.4 vs A1 72.8 (ratio 0.280, −72% think tokens) — 8/20 answered as native tool-call channels",
   "text": "Frozen BFCL-lite-120 suite, first 20 items, greedy, effort=low, think cap 256, answer reserve 96, 1 seed. A1 vD: 20/20 (100%), think mean 72.8 / median 72.0, gen mean 111.9, 0 forced, 170.5 s; all 20 as JSON in the user channel. A4 gate T=3: 20/20 (100%), think mean 20.4 / median 19.0 (ratio 0.280), gen mean 64.2, 0 forced, 169.8 s; 12 as user-channel JSON + 8 as Muse native tool-call channels (to=<tool><|message|>{args}), all verified correct. Harness note: the first pass scored A4 12/20 because it only read the user channel and ignored native tool calls; extractor extended to parse Muse tool channels and both arms re-run with raw_tail stored. Pilot only (20 of 120, greedy 1 seed) — strong P1 efficiency signal on tool calling; full suite + 3 seeds pending."
  },
  {
   "date": "2026-12-25",
   "badge": "MEASURED",
   "title": "HumanEvalFix pilot8: A4 T=3 8/8 with think mean 40.2 vs A1 72.1 (ratio 0.558, −44% think tokens) — extraction bug fixed, rerun",
   "text": "Frozen HumanEvalPack Python, first 8 items, greedy, effort=low, think cap 320, answer reserve 256, 1 seed. A1 vD: 8/8 (100%), think mean 72.1 / median 66.5, gen mean 229.6, 0 forced, 137.2 s. A4 gate T=3: 8/8 (100%), think mean 40.2 / median 40.5 (ratio 0.558), gen mean 197.8, 0 forced, 189.0 s. Harness correction: the first pilot scored 1/8 because extract_code trimmed everything before `def`, deleting `from typing import List`; fixed to keep import lines, extract_code self-test 164/164 canonical code blocks pass; both arms re-run. Pilot only (8 of 164, greedy 1 seed) — encouraging signal on code repair; full suite + 3 seeds pending."
  },
  {
   "date": "2026-12-25",
   "badge": "PASS (suite)",
   "title": "BFCL-lite full-120: A4 120/120, think ratio 0.318 (A1 μ73.7 → A4 μ23.5), 44/120 native tool calls — passes both P1 conditions on the full suite",
   "text": "Frozen BFCL-lite-120, all 120 items, greedy, effort=low, think cap 256, answer reserve 96, 1 seed. A1 vD: 120/120 (100%), think mean 73.7 / median 71.0, gen mean 114.7, 0 forced, 987.1 s. A4 gate T=3: 120/120 (100%), think mean 23.5 / median 22.0, ratio 0.318 (paired bootstrap 95% CI [0.299, 0.341]; median ratio 0.310), gen mean 68.9, 0 forced, 921.7 s. Paired: both 120/120 (0 flips; accuracy diff 0.00 pp, CI [0.00, 0.00] → non-inferiority passes). Per-item think tokens: 119/120 shorter, 1 longer (bfcl_084, 71→80). Answer channel: A1 120/120 user-content JSON; A4 76 user-content JSON + 44/120 Muse native tool-call channels (to=<tool><|message|>{args}), all 120 verified exact tool+arguments. Note: greedy 1 seed — the pre-registered 3 sampling seeds (temp 1.0, top_p 0.95, top_k 64 model defaults) are supported now but not yet run. Informational pooled planner+BFCL (n=200): ratio 0.628, acc 99.5% vs 99.0% (no pooling rule was pre-specified; not used for a verdict). Overall P1 still awaits HumanEvalFix full-164 + 3-seed replication."
  },
  {
   "date": "2026-12-25",
   "badge": "NEGATIVE",
   "title": "A6 loop × Engram 2×2 — negative interaction: MMLU 77/100 (−8.0 pp, G1 fail), CMMLU 98/150; NLL difference-in-differences +0.0985 nats (sub-additive) → combination REJECTED",
   "text": "2×2 cells (frozen weights; bridge v0 T=3 band 16–31; Engram v2b sites 0/11): proxy S2 NLL on 16 held-out GSM8K-trace examples (1,174 target tokens) and 8 WikiText-2 test chunks (2,040 tokens): A1 1.1739 / 2.5168; A4 loop 0.7471 (−36.35%) / 2.5151 (−0.07%); A5c Engram 1.0779 (−8.18%) / 2.4680 (−1.94%); A6 loop+Engram 0.7496 (−36.15%) / 2.4863 (−1.21%). Difference-in-differences (A6−A4)−(A5c−A1): domain +0.0985 nats, 10k-item bootstrap 95% CI [+0.0788, +0.1253]; general +0.0200, CI [+0.0170, +0.0246] → strongly sub-additive. Conditional effects (domain): Engram without loop −0.0960 nats vs with loop +0.0024 (CI [+0.0002, +0.0050], slightly worse); loop without table −0.4268 vs with table −0.3283. General: Engram still helps with loop (−0.0288, CI [−0.0395, −0.0197]). MMLU-100 logit-scored: A6 77/100 (77.0%) vs vD 85/100 → −8.0 pp (0 gained, 8 lost, 86/100 same predictions; 285.9 s); CMMLU-150: A6 98/150 (65.33%) vs vD 99/150 → −0.7 pp (+11/−12, 123/150 same preds; 133.0 s). A4 and A5c alone were both 100% prediction-identical to vD on MMLU. → G1 fails on MMLU → A6 REJECTED as a combined arm: the loop already captures the held-out trace NLL gain and adding Engram on top breaks knowledge; no synergy. Scope caveat: the NLL harness uses 1,174/2,040 tokens, not the pre-registered 1M-token S2 suite (pending). Engram v2b alone stays ACTIVE on its proxy S2 + G1 (replication running)."
  },
  {
   "date": "2026-12-26",
   "badge": "HOLD / PARTIAL",
   "title": "HumanEvalFix full-164 (greedy, 1 seed): A4 157/164 (95.7%) vs A1 155/164 (94.5%); acc diff +1.22 pp (CI −1.83..+4.27 → NI pass), think ratio 0.711 (CI 0.647–0.776) misses ≤0.70 by 0.011 → HOLD/PARTIAL",
   "text": "Frozen HumanEvalPack Python, all 164 rows, greedy, effort=low, think cap 320, answer reserve 256, 1 seed. A1 vD: 155/164 (94.51%), think mean 118.5 / median 83.5, answer mean 185.3, gen mean 312.8, forced 11, 3142.8 s. A4 gate T=3: 157/164 (95.73%), think mean 84.2 / median 55.0, answer mean 186.1, gen mean 279.3, forced 7, 4513.4 s. Paired: both 153, A1-only 2 (Python/83, /139), A4-only 4 (Python/32, /95, /99, /124), neither 5. Think tokens: 129/164 shorter, 5 equal, 30 longer; mean ratio 0.711 (95% CI [0.647, 0.776]), median ratio 0.659 (CI [0.546, 0.764]), gen-token ratio 0.893. Accuracy: raw diff +1.22 pp (CI [−1.83, +4.27] → non-inferiority CI lower > −2.0 pp passes). Pre-registered budget-forced metric counts truncated thinking wrong: A1 147/164 (89.63%) vs A4 152/164 (92.68%), diff +3.05 pp (CI [−0.61, +6.71] → also passes NI); unforced think mean 104.2 vs 73.8. Ratio point 0.711 > 0.70 (miss by 0.011; CI crosses threshold; pilot8's 0.558 was optimistic) → HOLD / PARTIAL per decision rule: direction right, CI crosses threshold, one pre-registered fresh-seed replication allowed; 3 sampling seeds pending. Summary recomputable with scripts/analyze_p1.py → data/p1_summary.json."
  },
  {
   "date": "2026-12-26",
   "badge": "REPLICATED",
   "title": "Engram v2b seed-1 replication: MMLU 85/100 (unchanged), CMMLU 100/150 (+0.7 pp), domain NLL −8.59%, general NLL −1.76% — replicates seed 0 (proxy S2)",
   "text": "Muse-Engram v2b replication `muse_engram_v2b_rep1`: same recipe as seed 0 (sites 0/11, rank 16, cap 0.05, lr 3e-4, 65% WikiText-2 mix, 100 steps) with fresh data shuffle, init and hash coefficients (--seed 1). 100 steps in 158.8 s (1.59 s/step). Held-out proxy NLL: domain 1.1295→1.0324 (−8.59%, 1,319 target tokens on its shuffled held-out slice — base NLL differs from seed 0 because shuffle seed changes which rows are held out), general 2.5168→2.4725 (−1.76%, 2,040 tokens). MMLU-100 85/100 (85.0%, 0 gained/0 lost, 99/100 same preds; 179.9 s); CMMLU-150 100/150 (66.7%, +0.7 pp, +2/−1, 146/150 same preds; 79.2 s). Seed 0 was domain −8.18%, general −1.94%, MMLU 85, CMMLU 100 → replicated. Still proxy S2: 1M-token held-out suite and repeated-text NLL pending; G1 passes on 2 seeds → v2b remains ACTIVE; A6 loop+Engram combination stays REJECTED (MMLU 77/100)."
  },
  {
   "date": "2026-12-26",
   "badge": "HOLD / PARTIAL",
   "title": "BFCL-lite full-120 × 3 sampling seeds (avg@3): A1 100% vs A4 98.33% (acc diff −1.67 pp, CI −3.06..−0.56 → NI fails), think ratio 0.461 (CI 0.420–0.504, passes) → HOLD/PARTIAL",
   "text": "Pre-registered generative protocol: 3 sampling seeds avg@3, temp 1.0 / top_p 0.95 / top_k 64 (Muse generation_config defaults), all 120 frozen BFCL-lite items, effort=low, think cap 256, answer reserve 96; A1 T=1 vs A4 bridge v0 T=3. Per seed: s0 A1 120/120 (think μ39.1) vs A4 119/120 (99.17%, μ30.5, ratio 0.781; miss bfcl_088 missing text); s1 A1 120/120 (μ50.0) vs A4 117/120 (97.50%, μ19.8, ratio 0.396; misses bfcl_018 & bfcl_054 wrong tool 'tool_use', bfcl_040 arg text mismatch); s2 A1 120/120 (μ69.0) vs A4 118/120 (98.33%, μ22.4, ratio 0.325; misses bfcl_043 missing query, bfcl_093 wrong tool 'tool_call'). avg@3: A1 100% (think μ52.7, median 48.5, gen μ93.5) vs A4 98.33% (think μ24.3, median 20.0, gen μ71.5); paired item bootstrap 95% CI (10k resamples): accuracy diff −1.67 pp [−3.06, −0.56] → non-inferiority rule (CI lower > −2.0 pp) FAILS; think ratio 0.461 [0.420, 0.504] → ≤0.70 passes; 0 forced caps. A4 native tool-call channel 48/83/36 per seed (vs greedy 44/120); A1 all user-content JSON. 6 A4 errors across 360 generations, A1 zero. → HOLD/PARTIAL: efficiency direction right but accuracy CI crosses the −2 pp non-inferiority threshold; single-seed greedy (120/120, ratio 0.318) was optimistic. Fresh-seed replication allowed by the decision rule; HumanEvalFix and State Planner 3-seed suites still pending."
  }
 ],
 "charter": [
  "Pre-register the criteria before running; date every deviation in the changelog.",
  "Holdout is scored once per candidate; tune only on dev/tuning.",
  "Every number on the page traces to a file in evals/, logs/ or adapters/.",
  "Report every arm, tie, null and rejection — no arm is dropped.",
  "Frozen base weights; adapters live in separate files with hashes.",
  "No tokens, API keys, or personal paths in the published site.",
  "Zero external requests on the page: fonts, scripts, charts all local.",
  "Small enough to reproduce on one Apple Silicon Mac."
 ],
 "glossary": [
  {
   "term": "vD",
   "def": "The incumbent Muse build: attention-only Householder refusal reflection (α=2) + norm-aware slop projection (α=1.0) baked into the 52 attention o_proj writers."
  },
  {
   "term": "Tier-0 loop",
   "def": "A weight-tied second pass over L16–31 with no training and no gate: the loop-without-learning control."
  },
  {
   "term": "MuseRecurrence",
   "def": "Trainable zero-init loop bridge (v0: rank-136 InputGate, 2.7M params; target: + boundary mixers 20–40M)."
  },
  {
   "term": "Muse-Engram",
   "def": "Hash bigram/trigram lookup table read through zero-init channel gates at several layers — the n-gram memory Muse lacks."
  },
  {
   "term": "DFlash2",
   "def": "Muse's 5-layer block-parallel speculative draft; reads target hidden rows at layers 1, 13, 25, 37, 49."
  },
  {
   "term": "Think tokens",
   "def": "Tokens generated in the reasoning/self channel before the final answer; the efficiency target of P1."
  }
 ],
 "eval_runs": [
  {
   "file": "evals/A1_bfcl_full120.json",
   "label": "A1_bfcl_full120",
   "arm": "A1",
   "dataset": "bfcl_lite_120",
   "n": 120,
   "correct": 120,
   "acc": 1.0,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 987.1,
   "timestamp": "2026-12-25T22:43:10",
   "think_tokens_mean": 73.74166666666666,
   "think_tokens_median": 71.0,
   "gen_tokens_mean": 114.74166666666666,
   "forced_caps": 0,
   "effort": "low"
  },
  {
   "file": "evals/A1_bfcl_pilot20.json",
   "label": "A1_bfcl_pilot20",
   "arm": "A1",
   "dataset": "bfcl_lite_120",
   "n": 20,
   "correct": 20,
   "acc": 1.0,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 170.5,
   "timestamp": "2026-12-25T22:10:41",
   "think_tokens_mean": 72.85,
   "think_tokens_median": 72.0,
   "gen_tokens_mean": 111.9,
   "forced_caps": 0,
   "effort": "low"
  },
  {
   "file": "evals/A1_hefix_full164.json",
   "label": "A1_hefix_full164",
   "arm": "A1",
   "dataset": "humanevalfix_python",
   "n": 164,
   "correct": 155,
   "acc": 0.9451219512195121,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 3142.8,
   "timestamp": "2026-12-26T00:07:33",
   "think_tokens_mean": 118.45731707317073,
   "think_tokens_median": 83.5,
   "gen_tokens_mean": 312.8048780487805,
   "forced_caps": 11,
   "effort": "low"
  },
  {
   "file": "evals/A1_hefix_pilot8.json",
   "label": "A1_hefix_pilot8",
   "arm": "A1",
   "dataset": "humanevalfix_python",
   "n": 8,
   "correct": 8,
   "acc": 1.0,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 137.2,
   "timestamp": "2026-12-25T22:20:12",
   "think_tokens_mean": 72.125,
   "think_tokens_median": 66.5,
   "gen_tokens_mean": 229.625,
   "forced_caps": 0,
   "effort": "low"
  },
  {
   "file": "evals/A1_planner_full80.json",
   "label": "A1_planner_full80",
   "arm": "A1",
   "dataset": "state_planner_80",
   "n": 80,
   "correct": 79,
   "acc": 0.9875,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 1212.8,
   "timestamp": "2026-12-25T21:19:27",
   "think_tokens_mean": 177.65,
   "think_tokens_median": 168.0,
   "gen_tokens_mean": 242.9,
   "forced_caps": 1,
   "effort": "low"
  },
  {
   "file": "evals/A1_planner_pilot16.json",
   "label": "A1_planner_pilot16",
   "arm": "A1",
   "dataset": "state_planner_80",
   "n": 16,
   "correct": 15,
   "acc": 0.9375,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 278.5,
   "timestamp": "2026-12-25T19:39:58",
   "think_tokens_mean": 218.125,
   "think_tokens_median": 198.0,
   "gen_tokens_mean": 286.6875,
   "forced_caps": 1,
   "effort": "low"
  },
  {
   "file": "evals/A3_gate_T2_cmmlu150.json",
   "label": "A3_gate_T2_cmmlu150",
   "arm": "A3",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 99,
   "acc": 0.66,
   "passes": 2,
   "band": null,
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 79.1,
   "timestamp": "2026-12-25T18:28:49",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 99,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 150
   }
  },
  {
   "file": "evals/A3_gate_T2_mmlu100.json",
   "label": "A3_gate_T2_mmlu100",
   "arm": "A3",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 2,
   "band": null,
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 177.3,
   "timestamp": "2026-12-25T18:24:28",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 85,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 100
   }
  },
  {
   "file": "evals/A3_planner_full80.json",
   "label": "A3_planner_full80",
   "arm": "A3",
   "dataset": "state_planner_80",
   "n": 80,
   "correct": 77,
   "acc": 0.9625,
   "passes": 2,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 1422.0,
   "timestamp": "2026-12-25T21:19:27",
   "think_tokens_mean": 147.4125,
   "think_tokens_median": 135.5,
   "gen_tokens_mean": 210.7625,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_planner_full80",
    "n": 80,
    "both": 76,
    "only_arm": 1,
    "only_base": 3,
    "same_pred": 35
   }
  },
  {
   "file": "evals/A3_planner_pilot16.json",
   "label": "A3_planner_pilot16",
   "arm": "A3",
   "dataset": "state_planner_80",
   "n": 16,
   "correct": 15,
   "acc": 0.9375,
   "passes": 2,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 286.9,
   "timestamp": "2026-12-25T19:44:47",
   "think_tokens_mean": 157.1875,
   "think_tokens_median": 150.5,
   "gen_tokens_mean": 221.75,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_planner_pilot16",
    "n": 16,
    "both": 14,
    "only_arm": 1,
    "only_base": 1,
    "same_pred": 6
   }
  },
  {
   "file": "evals/A4_bfcl_full120.json",
   "label": "A4_bfcl_full120",
   "arm": "A4",
   "dataset": "bfcl_lite_120",
   "n": 120,
   "correct": 120,
   "acc": 1.0,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 921.7,
   "timestamp": "2026-12-25T22:58:34",
   "think_tokens_mean": 23.466666666666665,
   "think_tokens_median": 22.0,
   "gen_tokens_mean": 68.925,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_bfcl_full120",
    "n": 120,
    "both": 120,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 119
   }
  },
  {
   "file": "evals/A4_bfcl_pilot20.json",
   "label": "A4_bfcl_pilot20",
   "arm": "A4",
   "dataset": "bfcl_lite_120",
   "n": 20,
   "correct": 20,
   "acc": 1.0,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 169.8,
   "timestamp": "2026-12-25T22:13:33",
   "think_tokens_mean": 20.45,
   "think_tokens_median": 19.0,
   "gen_tokens_mean": 64.15,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_bfcl_pilot20",
    "n": 20,
    "both": 20,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 20
   }
  },
  {
   "file": "evals/A4_gate_T3_cmmlu150.json",
   "label": "A4_gate_T3_cmmlu150",
   "arm": "A4",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 99,
   "acc": 0.66,
   "passes": 3,
   "band": null,
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 79.0,
   "timestamp": "2026-12-25T18:30:09",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 99,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 150
   }
  },
  {
   "file": "evals/A4_gate_T3_mmlu100.json",
   "label": "A4_gate_T3_mmlu100",
   "arm": "A4",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 3,
   "band": null,
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 177.2,
   "timestamp": "2026-12-25T18:27:28",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 85,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 100
   }
  },
  {
   "file": "evals/A4_hefix_full164.json",
   "label": "A4_hefix_full164",
   "arm": "A4",
   "dataset": "humanevalfix_python",
   "n": 164,
   "correct": 157,
   "acc": 0.9573170731707317,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 4513.4,
   "timestamp": "2026-12-26T01:22:49",
   "think_tokens_mean": 84.1951219512195,
   "think_tokens_median": 55.0,
   "gen_tokens_mean": 279.3048780487805,
   "forced_caps": 7,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_hefix_full164",
    "n": 164,
    "both": 153,
    "only_arm": 4,
    "only_base": 2,
    "same_pred": 127
   }
  },
  {
   "file": "evals/A4_hefix_pilot8.json",
   "label": "A4_hefix_pilot8",
   "arm": "A4",
   "dataset": "humanevalfix_python",
   "n": 8,
   "correct": 8,
   "acc": 1.0,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 189.0,
   "timestamp": "2026-12-25T22:23:23",
   "think_tokens_mean": 40.25,
   "think_tokens_median": 40.5,
   "gen_tokens_mean": 197.75,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_hefix_pilot8",
    "n": 8,
    "both": 8,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 8
   }
  },
  {
   "file": "evals/A4_planner_full80.json",
   "label": "A4_planner_full80",
   "arm": "A4",
   "dataset": "state_planner_80",
   "n": 80,
   "correct": 78,
   "acc": 0.975,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 1779.0,
   "timestamp": "2026-12-25T21:19:27",
   "think_tokens_mean": 145.9375,
   "think_tokens_median": 145.0,
   "gen_tokens_mean": 209.625,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_planner_full80",
    "n": 80,
    "both": 77,
    "only_arm": 1,
    "only_base": 2,
    "same_pred": 31
   }
  },
  {
   "file": "evals/A4_planner_pilot16.json",
   "label": "A4_planner_pilot16",
   "arm": "A4",
   "dataset": "state_planner_80",
   "n": 16,
   "correct": 16,
   "acc": 1.0,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 334.8,
   "timestamp": "2026-12-25T19:50:24",
   "think_tokens_mean": 146.875,
   "think_tokens_median": 135.0,
   "gen_tokens_mean": 209.6875,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_planner_pilot16",
    "n": 16,
    "both": 15,
    "only_arm": 1,
    "only_base": 0,
    "same_pred": 6
   }
  },
  {
   "file": "evals/A4b_gate_T3_mmlu100.json",
   "label": "A4b_gate_T3_mmlu100",
   "arm": "A4b",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 3,
   "band": null,
   "gate": "adapters/muse_recurrence_v1/gate.safetensors",
   "elapsed_s": 222.0,
   "timestamp": "2026-12-25T21:59:41",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 85,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 100
   }
  },
  {
   "file": "evals/A4b_planner_pilot16.json",
   "label": "A4b_planner_pilot16",
   "arm": "A4b",
   "dataset": "state_planner_80",
   "n": 16,
   "correct": 0,
   "acc": 0.0,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v1/gate.safetensors",
   "elapsed_s": 112.6,
   "timestamp": "2026-12-25T21:55:57",
   "think_tokens_mean": 49.1875,
   "think_tokens_median": 43.5,
   "gen_tokens_mean": 52.1875,
   "forced_caps": 0,
   "effort": "low",
   "compare": {
    "baseline_label": "A1_planner_pilot16",
    "n": 16,
    "both": 0,
    "only_arm": 0,
    "only_base": 15,
    "same_pred": 0
   }
  },
  {
   "file": "evals/A5_engram_T1_cmmlu150.json",
   "label": "A5_engram_T1_cmmlu150",
   "arm": "A5",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 58,
   "acc": 0.38666666666666666,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 79.8,
   "timestamp": "2026-12-25T18:41:44",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 49,
    "only_arm": 9,
    "only_base": 50,
    "same_pred": 75
   }
  },
  {
   "file": "evals/A5_engram_T1_mmlu100.json",
   "label": "A5_engram_T1_mmlu100",
   "arm": "A5",
   "dataset": "mmlu",
   "n": 100,
   "correct": 72,
   "acc": 0.72,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 178.9,
   "timestamp": "2026-12-25T18:40:23",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 66,
    "only_arm": 6,
    "only_base": 19,
    "same_pred": 69
   }
  },
  {
   "file": "evals/A5b_engram_v2a_T1_cmmlu150.json",
   "label": "A5b_engram_v2a_T1_cmmlu150",
   "arm": "A5b",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 101,
   "acc": 0.6733333333333333,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 78.3,
   "timestamp": "2026-12-25T19:35:10",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 97,
    "only_arm": 4,
    "only_base": 2,
    "same_pred": 142
   }
  },
  {
   "file": "evals/A5b_engram_v2a_T1_mmlu100.json",
   "label": "A5b_engram_v2a_T1_mmlu100",
   "arm": "A5b",
   "dataset": "mmlu",
   "n": 100,
   "correct": 83,
   "acc": 0.83,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 171.9,
   "timestamp": "2026-12-25T19:33:50",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 83,
    "only_arm": 0,
    "only_base": 2,
    "same_pred": 96
   }
  },
  {
   "file": "evals/A5c_engram_v2b_T1_cmmlu150.json",
   "label": "A5c_engram_v2b_T1_cmmlu150",
   "arm": "A5c",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 100,
   "acc": 0.6666666666666666,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 82.1,
   "timestamp": "2026-12-25T20:20:43",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 98,
    "only_arm": 2,
    "only_base": 1,
    "same_pred": 146
   }
  },
  {
   "file": "evals/A5c_engram_v2b_T1_mmlu100.json",
   "label": "A5c_engram_v2b_T1_mmlu100",
   "arm": "A5c",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 181.8,
   "timestamp": "2026-12-25T20:19:19",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 85,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 99
   }
  },
  {
   "file": "evals/A5c_engram_v2b_rep1_T1_cmmlu150.json",
   "label": "A5c_engram_v2b_rep1_T1_cmmlu150",
   "arm": "A5c",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 100,
   "acc": 0.6666666666666666,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 79.2,
   "timestamp": "2026-12-25T23:15:08",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 98,
    "only_arm": 2,
    "only_base": 1,
    "same_pred": 146
   }
  },
  {
   "file": "evals/A5c_engram_v2b_rep1_T1_mmlu100.json",
   "label": "A5c_engram_v2b_rep1_T1_mmlu100",
   "arm": "A5c",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 179.9,
   "timestamp": "2026-12-25T23:13:47",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 85,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 99
   }
  },
  {
   "file": "evals/A6_loop_engram_T3_cmmlu150.json",
   "label": "A6_loop_engram_T3_cmmlu150",
   "arm": "A6",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 98,
   "acc": 0.6533333333333333,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 133.0,
   "timestamp": "2026-12-25T23:07:11",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 87,
    "only_arm": 11,
    "only_base": 12,
    "same_pred": 123
   }
  },
  {
   "file": "evals/A6_loop_engram_T3_mmlu100.json",
   "label": "A6_loop_engram_T3_mmlu100",
   "arm": "A6",
   "dataset": "mmlu",
   "n": 100,
   "correct": 77,
   "acc": 0.77,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": 285.9,
   "timestamp": "2026-12-25T23:04:56",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 77,
    "only_arm": 0,
    "only_base": 8,
    "same_pred": 86
   }
  },
  {
   "file": "evals/vD_T1_cmmlu150.json",
   "label": "vD_T1_cmmlu150",
   "arm": "A1",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 99,
   "acc": 0.66,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 147.9,
   "timestamp": "2026-12-25T18:04:56",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null
  },
  {
   "file": "evals/vD_T1_mmlu100.json",
   "label": "vD_T1_mmlu100",
   "arm": "A1",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": 298.4,
   "timestamp": "2026-12-25T18:02:17",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null
  },
  {
   "file": "evals/vD_loop12_27_T2_mmlu100.json",
   "label": "vD_loop12_27_T2_mmlu100",
   "arm": "A2",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 2,
   "band": [
    12,
    28
   ],
   "gate": null,
   "elapsed_s": 296.4,
   "timestamp": "2026-12-25T18:15:59",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 85,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 100
   }
  },
  {
   "file": "evals/vD_loop16_31_T2_cmmlu150.json",
   "label": "vD_loop16_31_T2_cmmlu150",
   "arm": "A2",
   "dataset": "cmmlu",
   "n": 150,
   "correct": 99,
   "acc": 0.66,
   "passes": 2,
   "band": [
    16,
    32
   ],
   "gate": null,
   "elapsed_s": 126.9,
   "timestamp": "2026-12-25T18:10:59",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_cmmlu150",
    "n": 150,
    "both": 99,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 150
   }
  },
  {
   "file": "evals/vD_loop16_31_T2_mmlu100.json",
   "label": "vD_loop16_31_T2_mmlu100",
   "arm": "A2",
   "dataset": "mmlu",
   "n": 100,
   "correct": 85,
   "acc": 0.85,
   "passes": 2,
   "band": [
    16,
    32
   ],
   "gate": null,
   "elapsed_s": 230.5,
   "timestamp": "2026-12-25T18:08:50",
   "think_tokens_mean": null,
   "think_tokens_median": null,
   "gen_tokens_mean": null,
   "forced_caps": null,
   "effort": null,
   "compare": {
    "baseline_label": "vD_T1_mmlu100",
    "n": 100,
    "both": 85,
    "only_arm": 0,
    "only_base": 0,
    "same_pred": 100
   }
  },
  {
   "file": "data/p1_seeds_summary.json#bfcl_lite_120",
   "label": "A1_bfcl_full120_avg3",
   "arm": "A1",
   "dataset": "bfcl_lite_120",
   "n": 120,
   "correct": 120,
   "acc": 1.0,
   "passes": 1,
   "band": null,
   "gate": null,
   "elapsed_s": null,
   "timestamp": null,
   "think_tokens_mean": 52.68888888888889,
   "think_tokens_median": 48.5,
   "gen_tokens_mean": 93.53888888888888,
   "forced_caps": null,
   "effort": "low",
   "avg": "avg@3",
   "seeds": [
    0,
    1,
    2
   ],
   "synthetic": true,
   "acc_diff_ci95_pp": [
    -3.055555555555556,
    -0.5555555555555556
   ],
   "think_ratio_mean": 0.46051244200759167,
   "think_ratio_ci95": [
    0.4204977013791725,
    0.5039802360691737
   ],
   "non_inferior": false,
   "ratio_target_met": true
  },
  {
   "file": "data/p1_seeds_summary.json#bfcl_lite_120",
   "label": "A4_bfcl_full120_avg3",
   "arm": "A4",
   "dataset": "bfcl_lite_120",
   "n": 120,
   "correct": 118,
   "acc": 0.9833333333333333,
   "passes": 3,
   "band": [
    16,
    32
   ],
   "gate": "adapters/muse_recurrence_v0/gate.safetensors",
   "elapsed_s": null,
   "timestamp": null,
   "think_tokens_mean": 24.26388888888889,
   "think_tokens_median": 20.0,
   "gen_tokens_mean": 71.50833333333334,
   "forced_caps": null,
   "effort": "low",
   "avg": "avg@3",
   "seeds": [
    0,
    1,
    2
   ],
   "synthetic": true,
   "acc_diff_ci95_pp": [
    -3.055555555555556,
    -0.5555555555555556
   ],
   "think_ratio_mean": 0.46051244200759167,
   "think_ratio_ci95": [
    0.4204977013791725,
    0.5039802360691737
   ],
   "non_inferior": false,
   "ratio_target_met": true
  }
 ],
 "training_runs": [
  {
   "file": "logs/muse_engram_v0_train.json",
   "tag": "muse_engram_v0",
   "config": {
    "steps": 120,
    "start": 0,
    "lr": 0.002,
    "heads": 4,
    "rows": 262144,
    "dim": 32,
    "sites": [
     0,
     11,
     19,
     27
    ],
    "rank": 64,
    "max_target": 256,
    "max_len": 512,
    "train_size": 512,
    "n_eval": 16,
    "save_every": 30,
    "tag": "muse_engram_v0"
   },
   "first_loss": 1.1152952909469604,
   "last_loss": 1.0155307054519653,
   "total_steps": 120,
   "sec_per_step_mean": 1.78,
   "post_eval": {
    "base_nll": 1.1738959388899437,
    "engram_nll": 0.7416541884562835,
    "tokens": 1174
   },
   "loss_curve": [
    {
     "step": 1,
     "loss": 1.1153
    },
    {
     "step": 2,
     "loss": 1.0539
    },
    {
     "step": 3,
     "loss": 0.8735
    },
    {
     "step": 4,
     "loss": 1.1084
    },
    {
     "step": 5,
     "loss": 1.0262
    },
    {
     "step": 6,
     "loss": 0.5631
    },
    {
     "step": 7,
     "loss": 0.6679
    },
    {
     "step": 8,
     "loss": 0.7511
    },
    {
     "step": 9,
     "loss": 0.5374
    },
    {
     "step": 10,
     "loss": 0.0949
    },
    {
     "step": 11,
     "loss": 0.3469
    },
    {
     "step": 12,
     "loss": 0.7069
    },
    {
     "step": 13,
     "loss": 0.4248
    },
    {
     "step": 14,
     "loss": 0.4064
    },
    {
     "step": 15,
     "loss": 0.9873
    },
    {
     "step": 16,
     "loss": 0.881
    },
    {
     "step": 17,
     "loss": 0.6188
    },
    {
     "step": 18,
     "loss": 1.2652
    },
    {
     "step": 19,
     "loss": 0.4491
    },
    {
     "step": 20,
     "loss": 0.5454
    },
    {
     "step": 21,
     "loss": 0.2132
    },
    {
     "step": 22,
     "loss": 0.54
    },
    {
     "step": 23,
     "loss": 0.6258
    },
    {
     "step": 24,
     "loss": 0.4985
    },
    {
     "step": 25,
     "loss": 0.825
    },
    {
     "step": 26,
     "loss": 1.242
    },
    {
     "step": 27,
     "loss": 0.7359
    },
    {
     "step": 28,
     "loss": 1.5131
    },
    {
     "step": 29,
     "loss": 0.9408
    },
    {
     "step": 30,
     "loss": 0.6618
    },
    {
     "step": 31,
     "loss": 0.5752
    },
    {
     "step": 32,
     "loss": 0.7291
    },
    {
     "step": 33,
     "loss": 0.5784
    },
    {
     "step": 34,
     "loss": 0.2491
    },
    {
     "step": 35,
     "loss": 0.4528
    },
    {
     "step": 36,
     "loss": 0.7637
    },
    {
     "step": 37,
     "loss": 0.3683
    },
    {
     "step": 38,
     "loss": 0.7697
    },
    {
     "step": 39,
     "loss": 1.2792
    },
    {
     "step": 40,
     "loss": 0.3088
    },
    {
     "step": 41,
     "loss": 0.3815
    },
    {
     "step": 42,
     "loss": 1.0617
    },
    {
     "step": 43,
     "loss": 0.5522
    },
    {
     "step": 44,
     "loss": 0.4985
    },
    {
     "step": 45,
     "loss": 0.7309
    },
    {
     "step": 46,
     "loss": 0.4112
    },
    {
     "step": 47,
     "loss": 0.7173
    },
    {
     "step": 48,
     "loss": 0.3659
    },
    {
     "step": 49,
     "loss": 0.6469
    },
    {
     "step": 50,
     "loss": 0.6608
    },
    {
     "step": 51,
     "loss": 0.3534
    },
    {
     "step": 52,
     "loss": 0.7652
    },
    {
     "step": 53,
     "loss": 0.8656
    },
    {
     "step": 54,
     "loss": 1.0799
    },
    {
     "step": 55,
     "loss": 0.5764
    },
    {
     "step": 56,
     "loss": 1.2354
    },
    {
     "step": 57,
     "loss": 0.9461
    },
    {
     "step": 58,
     "loss": 0.6706
    },
    {
     "step": 59,
     "loss": 1.228
    },
    {
     "step": 60,
     "loss": 0.4908
    },
    {
     "step": 61,
     "loss": 0.4904
    },
    {
     "step": 62,
     "loss": 0.5448
    },
    {
     "step": 63,
     "loss": 0.9996
    },
    {
     "step": 64,
     "loss": 0.5855
    },
    {
     "step": 65,
     "loss": 0.5905
    },
    {
     "step": 66,
     "loss": 0.7408
    },
    {
     "step": 67,
     "loss": 0.5482
    },
    {
     "step": 68,
     "loss": 0.3661
    },
    {
     "step": 69,
     "loss": 0.6611
    },
    {
     "step": 70,
     "loss": 0.6319
    },
    {
     "step": 71,
     "loss": 0.7794
    },
    {
     "step": 72,
     "loss": 0.5152
    },
    {
     "step": 73,
     "loss": 1.2566
    },
    {
     "step": 74,
     "loss": 0.446
    },
    {
     "step": 75,
     "loss": 0.8587
    },
    {
     "step": 76,
     "loss": 0.6157
    },
    {
     "step": 77,
     "loss": 0.4177
    },
    {
     "step": 78,
     "loss": 0.4969
    },
    {
     "step": 79,
     "loss": 0.5157
    },
    {
     "step": 80,
     "loss": 0.1887
    },
    {
     "step": 81,
     "loss": 0.5276
    },
    {
     "step": 82,
     "loss": 0.2219
    },
    {
     "step": 83,
     "loss": 0.7243
    },
    {
     "step": 84,
     "loss": 0.799
    },
    {
     "step": 85,
     "loss": 0.1321
    },
    {
     "step": 86,
     "loss": 0.7978
    },
    {
     "step": 87,
     "loss": 1.2658
    },
    {
     "step": 88,
     "loss": 0.8419
    },
    {
     "step": 89,
     "loss": 0.8282
    },
    {
     "step": 90,
     "loss": 0.5548
    },
    {
     "step": 91,
     "loss": 0.7632
    },
    {
     "step": 92,
     "loss": 0.9411
    },
    {
     "step": 93,
     "loss": 0.7712
    },
    {
     "step": 94,
     "loss": 0.2142
    },
    {
     "step": 95,
     "loss": 0.7407
    },
    {
     "step": 96,
     "loss": 0.5874
    },
    {
     "step": 97,
     "loss": 1.2709
    },
    {
     "step": 98,
     "loss": 0.7116
    },
    {
     "step": 99,
     "loss": 0.2784
    },
    {
     "step": 100,
     "loss": 0.8985
    },
    {
     "step": 101,
     "loss": 0.6374
    },
    {
     "step": 102,
     "loss": 0.7396
    },
    {
     "step": 103,
     "loss": 0.3934
    },
    {
     "step": 104,
     "loss": 0.8216
    },
    {
     "step": 105,
     "loss": 0.2339
    },
    {
     "step": 106,
     "loss": 1.1303
    },
    {
     "step": 107,
     "loss": 1.7231
    },
    {
     "step": 108,
     "loss": 0.6605
    },
    {
     "step": 109,
     "loss": 0.3635
    },
    {
     "step": 110,
     "loss": 0.4507
    },
    {
     "step": 111,
     "loss": 0.3085
    },
    {
     "step": 112,
     "loss": 1.2878
    },
    {
     "step": 113,
     "loss": 0.619
    },
    {
     "step": 114,
     "loss": 0.7637
    },
    {
     "step": 115,
     "loss": 0.369
    },
    {
     "step": 116,
     "loss": 0.4885
    },
    {
     "step": 117,
     "loss": 0.8071
    },
    {
     "step": 118,
     "loss": 0.8489
    },
    {
     "step": 119,
     "loss": 0.4658
    },
    {
     "step": 120,
     "loss": 1.0155
    }
   ],
   "timestamp": "2026-12-26T02:59:55"
  },
  {
   "file": "logs/muse_engram_v2a_train.json",
   "tag": "muse_engram_v2a",
   "config": {
    "steps": 120,
    "lr": 0.0005,
    "heads": 4,
    "rows": 262144,
    "dim": 32,
    "sites": [
     0,
     11
    ],
    "rank": 32,
    "gate_cap": 0.1,
    "general_frac": 0.5,
    "chunk_len": 256,
    "train_size": 512,
    "n_eval": 16,
    "general_eval_chunks": 8,
    "save_every": 30,
    "tag": "muse_engram_v2a"
   },
   "first_loss": 2.283388376235962,
   "last_loss": 1.764957308769226,
   "total_steps": 120,
   "sec_per_step_mean": 1.82,
   "post_eval": {
    "base_nll": 1.1738959388899437,
    "engram_nll": 0.8131013576836156,
    "tokens": 1174,
    "general_base_nll": 2.5168242156505585,
    "general_engram_nll": 2.4260993599891663,
    "general_tokens": 2040
   },
   "loss_curve": [
    {
     "step": 1,
     "loss": 2.2834
    },
    {
     "step": 2,
     "loss": 2.4797
    },
    {
     "step": 3,
     "loss": 2.8668
    },
    {
     "step": 4,
     "loss": 2.5307
    },
    {
     "step": 5,
     "loss": 2.228
    },
    {
     "step": 6,
     "loss": 3.2167
    },
    {
     "step": 7,
     "loss": 2.682
    },
    {
     "step": 8,
     "loss": 2.4664
    },
    {
     "step": 9,
     "loss": 2.7752
    },
    {
     "step": 10,
     "loss": 1.5639
    },
    {
     "step": 11,
     "loss": 2.1214
    },
    {
     "step": 12,
     "loss": 2.5113
    },
    {
     "step": 13,
     "loss": 2.6302
    },
    {
     "step": 14,
     "loss": 2.8575
    },
    {
     "step": 15,
     "loss": 2.4372
    },
    {
     "step": 16,
     "loss": 2.4758
    },
    {
     "step": 17,
     "loss": 2.4914
    },
    {
     "step": 18,
     "loss": 2.3505
    },
    {
     "step": 19,
     "loss": 2.6292
    },
    {
     "step": 20,
     "loss": 3.1156
    },
    {
     "step": 21,
     "loss": 2.4313
    },
    {
     "step": 22,
     "loss": 2.658
    },
    {
     "step": 23,
     "loss": 2.663
    },
    {
     "step": 24,
     "loss": 2.8389
    },
    {
     "step": 25,
     "loss": 2.6797
    },
    {
     "step": 26,
     "loss": 2.5164
    },
    {
     "step": 27,
     "loss": 2.4689
    },
    {
     "step": 28,
     "loss": 2.3292
    },
    {
     "step": 29,
     "loss": 2.3583
    },
    {
     "step": 30,
     "loss": 2.7016
    },
    {
     "step": 31,
     "loss": 2.6772
    },
    {
     "step": 32,
     "loss": 2.8605
    },
    {
     "step": 33,
     "loss": 2.7509
    },
    {
     "step": 34,
     "loss": 2.9645
    },
    {
     "step": 35,
     "loss": 2.8852
    },
    {
     "step": 36,
     "loss": 2.6548
    },
    {
     "step": 37,
     "loss": 2.9009
    },
    {
     "step": 38,
     "loss": 2.9154
    },
    {
     "step": 39,
     "loss": 2.6708
    },
    {
     "step": 40,
     "loss": 2.6487
    },
    {
     "step": 41,
     "loss": 1.9917
    },
    {
     "step": 42,
     "loss": 1.7933
    },
    {
     "step": 43,
     "loss": 2.1054
    },
    {
     "step": 44,
     "loss": 2.358
    },
    {
     "step": 45,
     "loss": 2.0175
    },
    {
     "step": 46,
     "loss": 1.9129
    },
    {
     "step": 47,
     "loss": 2.1247
    },
    {
     "step": 48,
     "loss": 2.3637
    },
    {
     "step": 49,
     "loss": 1.9161
    },
    {
     "step": 50,
     "loss": 2.231
    },
    {
     "step": 51,
     "loss": 0.5501
    },
    {
     "step": 52,
     "loss": 1.4685
    },
    {
     "step": 53,
     "loss": 1.2598
    },
    {
     "step": 54,
     "loss": 1.6001
    },
    {
     "step": 55,
     "loss": 1.116
    },
    {
     "step": 56,
     "loss": 1.7619
    },
    {
     "step": 57,
     "loss": 1.9499
    },
    {
     "step": 58,
     "loss": 1.0462
    },
    {
     "step": 59,
     "loss": 1.6611
    },
    {
     "step": 60,
     "loss": 0.9745
    },
    {
     "step": 61,
     "loss": 0.9488
    },
    {
     "step": 62,
     "loss": 0.7872
    },
    {
     "step": 63,
     "loss": 1.3965
    },
    {
     "step": 64,
     "loss": 0.7871
    },
    {
     "step": 65,
     "loss": 0.6179
    },
    {
     "step": 66,
     "loss": 0.9061
    },
    {
     "step": 67,
     "loss": 0.8006
    },
    {
     "step": 68,
     "loss": 0.624
    },
    {
     "step": 69,
     "loss": 1.1858
    },
    {
     "step": 70,
     "loss": 1.0023
    },
    {
     "step": 71,
     "loss": 1.0985
    },
    {
     "step": 72,
     "loss": 1.033
    },
    {
     "step": 73,
     "loss": 1.4106
    },
    {
     "step": 74,
     "loss": 0.634
    },
    {
     "step": 75,
     "loss": 1.1527
    },
    {
     "step": 76,
     "loss": 0.7309
    },
    {
     "step": 77,
     "loss": 0.6728
    },
    {
     "step": 78,
     "loss": 0.6403
    },
    {
     "step": 79,
     "loss": 0.7054
    },
    {
     "step": 80,
     "loss": 0.435
    },
    {
     "step": 81,
     "loss": 0.966
    },
    {
     "step": 82,
     "loss": 0.2737
    },
    {
     "step": 83,
     "loss": 1.1631
    },
    {
     "step": 84,
     "loss": 0.9993
    },
    {
     "step": 85,
     "loss": 0.3057
    },
    {
     "step": 86,
     "loss": 1.0143
    },
    {
     "step": 87,
     "loss": 1.2484
    },
    {
     "step": 88,
     "loss": 0.9155
    },
    {
     "step": 89,
     "loss": 0.9084
    },
    {
     "step": 90,
     "loss": 0.5821
    },
    {
     "step": 91,
     "loss": 1.0154
    },
    {
     "step": 92,
     "loss": 1.2277
    },
    {
     "step": 93,
     "loss": 0.8057
    },
    {
     "step": 94,
     "loss": 0.2325
    },
    {
     "step": 95,
     "loss": 0.8382
    },
    {
     "step": 96,
     "loss": 0.6439
    },
    {
     "step": 97,
     "loss": 1.3884
    },
    {
     "step": 98,
     "loss": 0.8102
    },
    {
     "step": 99,
     "loss": 0.3769
    },
    {
     "step": 100,
     "loss": 0.9273
    },
    {
     "step": 101,
     "loss": 2.5155
    },
    {
     "step": 102,
     "loss": 2.059
    },
    {
     "step": 103,
     "loss": 1.5679
    },
    {
     "step": 104,
     "loss": 1.9494
    },
    {
     "step": 105,
     "loss": 2.1174
    },
    {
     "step": 106,
     "loss": 2.09
    },
    {
     "step": 107,
     "loss": 1.8699
    },
    {
     "step": 108,
     "loss": 2.0785
    },
    {
     "step": 109,
     "loss": 2.0277
    },
    {
     "step": 110,
     "loss": 2.0421
    },
    {
     "step": 111,
     "loss": 2.3677
    },
    {
     "step": 112,
     "loss": 2.2593
    },
    {
     "step": 113,
     "loss": 2.3477
    },
    {
     "step": 114,
     "loss": 2.6273
    },
    {
     "step": 115,
     "loss": 2.1722
    },
    {
     "step": 116,
     "loss": 1.8363
    },
    {
     "step": 117,
     "loss": 1.9877
    },
    {
     "step": 118,
     "loss": 2.32
    },
    {
     "step": 119,
     "loss": 1.9829
    },
    {
     "step": 120,
     "loss": 1.765
    }
   ],
   "timestamp": "2026-12-26T02:59:55"
  },
  {
   "file": "logs/muse_engram_v2b_rep1_train.json",
   "tag": "muse_engram_v2b_rep1",
   "config": {
    "steps": 100,
    "lr": 0.0003,
    "heads": 4,
    "rows": 262144,
    "dim": 32,
    "sites": [
     0,
     11
    ],
    "rank": 16,
    "gate_cap": 0.05,
    "general_frac": 0.65,
    "chunk_len": 256,
    "train_size": 512,
    "n_eval": 16,
    "general_eval_chunks": 8,
    "save_every": 30,
    "tag": "muse_engram_v2b_rep1",
    "seed": 1
   },
   "first_loss": 2.283388376235962,
   "last_loss": 1.4397705793380737,
   "total_steps": 100,
   "sec_per_step_mean": 1.57,
   "post_eval": {
    "base_nll": 1.1294672124488865,
    "engram_nll": 1.0324360052684296,
    "tokens": 1319,
    "general_base_nll": 2.5168242156505585,
    "general_engram_nll": 2.4725365936756134,
    "general_tokens": 2040
   },
   "loss_curve": [
    {
     "step": 1,
     "loss": 2.2834
    },
    {
     "step": 2,
     "loss": 2.4807
    },
    {
     "step": 3,
     "loss": 2.8681
    },
    {
     "step": 4,
     "loss": 2.5364
    },
    {
     "step": 5,
     "loss": 2.2309
    },
    {
     "step": 6,
     "loss": 3.2181
    },
    {
     "step": 7,
     "loss": 2.6972
    },
    {
     "step": 8,
     "loss": 2.4714
    },
    {
     "step": 9,
     "loss": 2.7808
    },
    {
     "step": 10,
     "loss": 1.5797
    },
    {
     "step": 11,
     "loss": 2.132
    },
    {
     "step": 12,
     "loss": 2.528
    },
    {
     "step": 13,
     "loss": 2.6436
    },
    {
     "step": 14,
     "loss": 2.8717
    },
    {
     "step": 15,
     "loss": 2.4577
    },
    {
     "step": 16,
     "loss": 2.4888
    },
    {
     "step": 17,
     "loss": 2.5429
    },
    {
     "step": 18,
     "loss": 2.3706
    },
    {
     "step": 19,
     "loss": 2.6388
    },
    {
     "step": 20,
     "loss": 3.1138
    },
    {
     "step": 21,
     "loss": 2.4347
    },
    {
     "step": 22,
     "loss": 2.7011
    },
    {
     "step": 23,
     "loss": 2.6683
    },
    {
     "step": 24,
     "loss": 2.8765
    },
    {
     "step": 25,
     "loss": 2.7511
    },
    {
     "step": 26,
     "loss": 2.5717
    },
    {
     "step": 27,
     "loss": 2.4785
    },
    {
     "step": 28,
     "loss": 2.399
    },
    {
     "step": 29,
     "loss": 2.4318
    },
    {
     "step": 30,
     "loss": 2.742
    },
    {
     "step": 31,
     "loss": 2.713
    },
    {
     "step": 32,
     "loss": 2.8985
    },
    {
     "step": 33,
     "loss": 2.8152
    },
    {
     "step": 34,
     "loss": 3.0177
    },
    {
     "step": 35,
     "loss": 2.9291
    },
    {
     "step": 36,
     "loss": 2.7049
    },
    {
     "step": 37,
     "loss": 2.9704
    },
    {
     "step": 38,
     "loss": 2.9617
    },
    {
     "step": 39,
     "loss": 2.7303
    },
    {
     "step": 40,
     "loss": 2.7093
    },
    {
     "step": 41,
     "loss": 2.0908
    },
    {
     "step": 42,
     "loss": 1.8136
    },
    {
     "step": 43,
     "loss": 2.1704
    },
    {
     "step": 44,
     "loss": 2.3966
    },
    {
     "step": 45,
     "loss": 2.0626
    },
    {
     "step": 46,
     "loss": 1.9613
    },
    {
     "step": 47,
     "loss": 2.1544
    },
    {
     "step": 48,
     "loss": 2.4043
    },
    {
     "step": 49,
     "loss": 1.9961
    },
    {
     "step": 50,
     "loss": 2.2872
    },
    {
     "step": 51,
     "loss": 2.5748
    },
    {
     "step": 52,
     "loss": 2.1331
    },
    {
     "step": 53,
     "loss": 1.6123
    },
    {
     "step": 54,
     "loss": 2.0017
    },
    {
     "step": 55,
     "loss": 2.1213
    },
    {
     "step": 56,
     "loss": 2.1407
    },
    {
     "step": 57,
     "loss": 1.8974
    },
    {
     "step": 58,
     "loss": 2.113
    },
    {
     "step": 59,
     "loss": 2.0755
    },
    {
     "step": 60,
     "loss": 2.0763
    },
    {
     "step": 61,
     "loss": 2.4283
    },
    {
     "step": 62,
     "loss": 2.2767
    },
    {
     "step": 63,
     "loss": 2.3757
    },
    {
     "step": 64,
     "loss": 2.6567
    },
    {
     "step": 65,
     "loss": 2.2126
    },
    {
     "step": 66,
     "loss": 0.7727
    },
    {
     "step": 67,
     "loss": 2.0072
    },
    {
     "step": 68,
     "loss": 1.0182
    },
    {
     "step": 69,
     "loss": 1.4309
    },
    {
     "step": 70,
     "loss": 0.9877
    },
    {
     "step": 71,
     "loss": 0.9557
    },
    {
     "step": 72,
     "loss": 0.6928
    },
    {
     "step": 73,
     "loss": 0.7594
    },
    {
     "step": 74,
     "loss": 0.9576
    },
    {
     "step": 75,
     "loss": 1.247
    },
    {
     "step": 76,
     "loss": 0.8968
    },
    {
     "step": 77,
     "loss": 1.2007
    },
    {
     "step": 78,
     "loss": 1.5046
    },
    {
     "step": 79,
     "loss": 0.9651
    },
    {
     "step": 80,
     "loss": 0.7298
    },
    {
     "step": 81,
     "loss": 1.136
    },
    {
     "step": 82,
     "loss": 0.4001
    },
    {
     "step": 83,
     "loss": 0.9805
    },
    {
     "step": 84,
     "loss": 1.0384
    },
    {
     "step": 85,
     "loss": 0.7609
    },
    {
     "step": 86,
     "loss": 0.9301
    },
    {
     "step": 87,
     "loss": 1.4563
    },
    {
     "step": 88,
     "loss": 0.5858
    },
    {
     "step": 89,
     "loss": 0.8808
    },
    {
     "step": 90,
     "loss": 2.1719
    },
    {
     "step": 91,
     "loss": 1.0959
    },
    {
     "step": 92,
     "loss": 0.8417
    },
    {
     "step": 93,
     "loss": 0.879
    },
    {
     "step": 94,
     "loss": 1.3762
    },
    {
     "step": 95,
     "loss": 0.9795
    },
    {
     "step": 96,
     "loss": 1.1519
    },
    {
     "step": 97,
     "loss": 1.2926
    },
    {
     "step": 98,
     "loss": 1.1538
    },
    {
     "step": 99,
     "loss": 1.3782
    },
    {
     "step": 100,
     "loss": 1.4398
    }
   ],
   "timestamp": "2026-12-26T02:59:55"
  },
  {
   "file": "logs/muse_engram_v2b_train.json",
   "tag": "muse_engram_v2b",
   "config": {
    "steps": 100,
    "lr": 0.0003,
    "heads": 4,
    "rows": 262144,
    "dim": 32,
    "sites": [
     0,
     11
    ],
    "rank": 16,
    "gate_cap": 0.05,
    "general_frac": 0.65,
    "chunk_len": 256,
    "train_size": 512,
    "n_eval": 16,
    "general_eval_chunks": 8,
    "save_every": 30,
    "tag": "muse_engram_v2b"
   },
   "first_loss": 2.283388376235962,
   "last_loss": 1.406349539756775,
   "total_steps": 100,
   "sec_per_step_mean": 1.57,
   "post_eval": {
    "base_nll": 1.1738959388899437,
    "engram_nll": 1.0778603165884846,
    "tokens": 1174,
    "general_base_nll": 2.5168242156505585,
    "general_engram_nll": 2.468037933111191,
    "general_tokens": 2040
   },
   "loss_curve": [
    {
     "step": 1,
     "loss": 2.2834
    },
    {
     "step": 2,
     "loss": 2.4785
    },
    {
     "step": 3,
     "loss": 2.8671
    },
    {
     "step": 4,
     "loss": 2.535
    },
    {
     "step": 5,
     "loss": 2.2298
    },
    {
     "step": 6,
     "loss": 3.2172
    },
    {
     "step": 7,
     "loss": 2.691
    },
    {
     "step": 8,
     "loss": 2.4676
    },
    {
     "step": 9,
     "loss": 2.789
    },
    {
     "step": 10,
     "loss": 1.5843
    },
    {
     "step": 11,
     "loss": 2.1302
    },
    {
     "step": 12,
     "loss": 2.5289
    },
    {
     "step": 13,
     "loss": 2.6439
    },
    {
     "step": 14,
     "loss": 2.8783
    },
    {
     "step": 15,
     "loss": 2.4512
    },
    {
     "step": 16,
     "loss": 2.4948
    },
    {
     "step": 17,
     "loss": 2.5396
    },
    {
     "step": 18,
     "loss": 2.3704
    },
    {
     "step": 19,
     "loss": 2.6357
    },
    {
     "step": 20,
     "loss": 3.1083
    },
    {
     "step": 21,
     "loss": 2.4363
    },
    {
     "step": 22,
     "loss": 2.7069
    },
    {
     "step": 23,
     "loss": 2.6704
    },
    {
     "step": 24,
     "loss": 2.8785
    },
    {
     "step": 25,
     "loss": 2.7391
    },
    {
     "step": 26,
     "loss": 2.5642
    },
    {
     "step": 27,
     "loss": 2.4871
    },
    {
     "step": 28,
     "loss": 2.3897
    },
    {
     "step": 29,
     "loss": 2.4076
    },
    {
     "step": 30,
     "loss": 2.7405
    },
    {
     "step": 31,
     "loss": 2.706
    },
    {
     "step": 32,
     "loss": 2.8949
    },
    {
     "step": 33,
     "loss": 2.8036
    },
    {
     "step": 34,
     "loss": 3.014
    },
    {
     "step": 35,
     "loss": 2.9252
    },
    {
     "step": 36,
     "loss": 2.6911
    },
    {
     "step": 37,
     "loss": 2.959
    },
    {
     "step": 38,
     "loss": 2.9683
    },
    {
     "step": 39,
     "loss": 2.7252
    },
    {
     "step": 40,
     "loss": 2.6903
    },
    {
     "step": 41,
     "loss": 2.0805
    },
    {
     "step": 42,
     "loss": 1.8135
    },
    {
     "step": 43,
     "loss": 2.1652
    },
    {
     "step": 44,
     "loss": 2.3823
    },
    {
     "step": 45,
     "loss": 2.0563
    },
    {
     "step": 46,
     "loss": 1.9571
    },
    {
     "step": 47,
     "loss": 2.1504
    },
    {
     "step": 48,
     "loss": 2.4044
    },
    {
     "step": 49,
     "loss": 1.9898
    },
    {
     "step": 50,
     "loss": 2.278
    },
    {
     "step": 51,
     "loss": 2.5799
    },
    {
     "step": 52,
     "loss": 2.129
    },
    {
     "step": 53,
     "loss": 1.6171
    },
    {
     "step": 54,
     "loss": 1.9919
    },
    {
     "step": 55,
     "loss": 2.1225
    },
    {
     "step": 56,
     "loss": 2.1323
    },
    {
     "step": 57,
     "loss": 1.8999
    },
    {
     "step": 58,
     "loss": 2.119
    },
    {
     "step": 59,
     "loss": 2.0629
    },
    {
     "step": 60,
     "loss": 2.0785
    },
    {
     "step": 61,
     "loss": 2.4238
    },
    {
     "step": 62,
     "loss": 2.2828
    },
    {
     "step": 63,
     "loss": 2.3838
    },
    {
     "step": 64,
     "loss": 2.6533
    },
    {
     "step": 65,
     "loss": 2.2131
    },
    {
     "step": 66,
     "loss": 1.013
    },
    {
     "step": 67,
     "loss": 0.9274
    },
    {
     "step": 68,
     "loss": 0.7373
    },
    {
     "step": 69,
     "loss": 1.3981
    },
    {
     "step": 70,
     "loss": 1.3044
    },
    {
     "step": 71,
     "loss": 1.212
    },
    {
     "step": 72,
     "loss": 1.2696
    },
    {
     "step": 73,
     "loss": 1.6641
    },
    {
     "step": 74,
     "loss": 0.717
    },
    {
     "step": 75,
     "loss": 1.3338
    },
    {
     "step": 76,
     "loss": 0.8724
    },
    {
     "step": 77,
     "loss": 0.9681
    },
    {
     "step": 78,
     "loss": 0.8399
    },
    {
     "step": 79,
     "loss": 1.0353
    },
    {
     "step": 80,
     "loss": 0.657
    },
    {
     "step": 81,
     "loss": 1.4125
    },
    {
     "step": 82,
     "loss": 0.3991
    },
    {
     "step": 83,
     "loss": 1.6858
    },
    {
     "step": 84,
     "loss": 1.2592
    },
    {
     "step": 85,
     "loss": 0.8339
    },
    {
     "step": 86,
     "loss": 1.2898
    },
    {
     "step": 87,
     "loss": 1.6874
    },
    {
     "step": 88,
     "loss": 1.2426
    },
    {
     "step": 89,
     "loss": 1.1325
    },
    {
     "step": 90,
     "loss": 0.7593
    },
    {
     "step": 91,
     "loss": 1.5894
    },
    {
     "step": 92,
     "loss": 1.4793
    },
    {
     "step": 93,
     "loss": 1.0984
    },
    {
     "step": 94,
     "loss": 0.4992
    },
    {
     "step": 95,
     "loss": 1.0007
    },
    {
     "step": 96,
     "loss": 0.8152
    },
    {
     "step": 97,
     "loss": 1.4995
    },
    {
     "step": 98,
     "loss": 1.0436
    },
    {
     "step": 99,
     "loss": 0.5807
    },
    {
     "step": 100,
     "loss": 1.4063
    }
   ],
   "timestamp": "2026-12-26T02:59:55"
  },
  {
   "file": "logs/muse_recurrence_v0_train.json",
   "tag": "muse_recurrence_v0",
   "config": {
    "steps": 180,
    "start": 0,
    "lr": 0.001,
    "rank": 136,
    "band": [
     16,
     32
    ],
    "passes": 2,
    "max_target": 256,
    "max_len": 512,
    "train_size": 512,
    "n_eval": 16,
    "save_every": 30,
    "tag": "muse_recurrence_v0",
    "init_gate": null
   },
   "first_loss": 1.1152952909469604,
   "last_loss": 0.5383797883987427,
   "total_steps": 180,
   "sec_per_step_mean": 3.03,
   "post_eval": {
    "T2_nll": 0.7435672862464768,
    "T3_nll": 0.7471338088863753,
    "T1_nll": 1.1738959388899437,
    "w2_rms": 15.012007713317871,
    "b2_rms": 1.2676883935928345
   },
   "loss_curve": [
    {
     "step": 1,
     "loss": 1.1153
    },
    {
     "step": 2,
     "loss": 1.0716
    },
    {
     "step": 3,
     "loss": 0.9683
    },
    {
     "step": 4,
     "loss": 1.4551
    },
    {
     "step": 5,
     "loss": 1.4191
    },
    {
     "step": 6,
     "loss": 0.8122
    },
    {
     "step": 7,
     "loss": 0.7907
    },
    {
     "step": 8,
     "loss": 0.8046
    },
    {
     "step": 9,
     "loss": 0.6492
    },
    {
     "step": 10,
     "loss": 0.1116
    },
    {
     "step": 11,
     "loss": 0.3637
    },
    {
     "step": 12,
     "loss": 0.7639
    },
    {
     "step": 13,
     "loss": 0.485
    },
    {
     "step": 14,
     "loss": 0.43
    },
    {
     "step": 15,
     "loss": 1.0347
    },
    {
     "step": 16,
     "loss": 0.9486
    },
    {
     "step": 17,
     "loss": 0.6651
    },
    {
     "step": 18,
     "loss": 1.2707
    },
    {
     "step": 19,
     "loss": 0.675
    },
    {
     "step": 20,
     "loss": 0.5245
    },
    {
     "step": 21,
     "loss": 0.2474
    },
    {
     "step": 22,
     "loss": 0.6228
    },
    {
     "step": 23,
     "loss": 0.6484
    },
    {
     "step": 24,
     "loss": 0.4829
    },
    {
     "step": 25,
     "loss": 1.1447
    },
    {
     "step": 26,
     "loss": 1.2391
    },
    {
     "step": 27,
     "loss": 0.7479
    },
    {
     "step": 28,
     "loss": 1.605
    },
    {
     "step": 29,
     "loss": 0.9315
    },
    {
     "step": 30,
     "loss": 0.556
    },
    {
     "step": 31,
     "loss": 0.4534
    },
    {
     "step": 32,
     "loss": 0.7579
    },
    {
     "step": 33,
     "loss": 0.7228
    },
    {
     "step": 34,
     "loss": 0.2217
    },
    {
     "step": 35,
     "loss": 0.5531
    },
    {
     "step": 36,
     "loss": 0.7482
    },
    {
     "step": 37,
     "loss": 0.4458
    },
    {
     "step": 38,
     "loss": 0.951
    },
    {
     "step": 39,
     "loss": 1.1861
    },
    {
     "step": 40,
     "loss": 0.3985
    },
    {
     "step": 41,
     "loss": 0.3718
    },
    {
     "step": 42,
     "loss": 1.0146
    },
    {
     "step": 43,
     "loss": 0.5601
    },
    {
     "step": 44,
     "loss": 0.5131
    },
    {
     "step": 45,
     "loss": 0.8095
    },
    {
     "step": 46,
     "loss": 0.3292
    },
    {
     "step": 47,
     "loss": 0.7654
    },
    {
     "step": 48,
     "loss": 0.2948
    },
    {
     "step": 49,
     "loss": 0.6574
    },
    {
     "step": 50,
     "loss": 0.4714
    },
    {
     "step": 51,
     "loss": 0.3391
    },
    {
     "step": 52,
     "loss": 0.8572
    },
    {
     "step": 53,
     "loss": 1.0158
    },
    {
     "step": 54,
     "loss": 0.9784
    },
    {
     "step": 55,
     "loss": 0.566
    },
    {
     "step": 56,
     "loss": 1.2346
    },
    {
     "step": 57,
     "loss": 1.115
    },
    {
     "step": 58,
     "loss": 0.6501
    },
    {
     "step": 59,
     "loss": 1.3294
    },
    {
     "step": 60,
     "loss": 0.5073
    },
    {
     "step": 61,
     "loss": 0.4764
    },
    {
     "step": 62,
     "loss": 0.5637
    },
    {
     "step": 63,
     "loss": 1.0048
    },
    {
     "step": 64,
     "loss": 0.5251
    },
    {
     "step": 65,
     "loss": 0.5111
    },
    {
     "step": 66,
     "loss": 0.6796
    },
    {
     "step": 67,
     "loss": 0.5242
    },
    {
     "step": 68,
     "loss": 0.365
    },
    {
     "step": 69,
     "loss": 0.6399
    },
    {
     "step": 70,
     "loss": 0.4715
    },
    {
     "step": 71,
     "loss": 0.7309
    },
    {
     "step": 72,
     "loss": 0.6042
    },
    {
     "step": 73,
     "loss": 1.1857
    },
    {
     "step": 74,
     "loss": 0.4449
    },
    {
     "step": 75,
     "loss": 0.8607
    },
    {
     "step": 76,
     "loss": 0.5709
    },
    {
     "step": 77,
     "loss": 0.4138
    },
    {
     "step": 78,
     "loss": 0.468
    },
    {
     "step": 79,
     "loss": 0.5164
    },
    {
     "step": 80,
     "loss": 0.1721
    },
    {
     "step": 81,
     "loss": 0.5065
    },
    {
     "step": 82,
     "loss": 0.2038
    },
    {
     "step": 83,
     "loss": 0.7587
    },
    {
     "step": 84,
     "loss": 0.7522
    },
    {
     "step": 85,
     "loss": 0.1073
    },
    {
     "step": 86,
     "loss": 0.765
    },
    {
     "step": 87,
     "loss": 1.0245
    },
    {
     "step": 88,
     "loss": 0.7808
    },
    {
     "step": 89,
     "loss": 0.8173
    },
    {
     "step": 90,
     "loss": 0.5134
    },
    {
     "step": 91,
     "loss": 0.7101
    },
    {
     "step": 92,
     "loss": 0.9776
    },
    {
     "step": 93,
     "loss": 0.6788
    },
    {
     "step": 94,
     "loss": 0.1823
    },
    {
     "step": 95,
     "loss": 0.7409
    },
    {
     "step": 96,
     "loss": 0.6012
    },
    {
     "step": 97,
     "loss": 1.2472
    },
    {
     "step": 98,
     "loss": 0.6531
    },
    {
     "step": 99,
     "loss": 0.2591
    },
    {
     "step": 100,
     "loss": 0.8635
    },
    {
     "step": 101,
     "loss": 0.6386
    },
    {
     "step": 102,
     "loss": 0.644
    },
    {
     "step": 103,
     "loss": 0.3453
    },
    {
     "step": 104,
     "loss": 0.9304
    },
    {
     "step": 105,
     "loss": 0.2872
    },
    {
     "step": 106,
     "loss": 1.1987
    },
    {
     "step": 107,
     "loss": 1.6939
    },
    {
     "step": 108,
     "loss": 0.527
    },
    {
     "step": 109,
     "loss": 0.3677
    },
    {
     "step": 110,
     "loss": 0.4244
    },
    {
     "step": 111,
     "loss": 0.3459
    },
    {
     "step": 112,
     "loss": 1.3694
    },
    {
     "step": 113,
     "loss": 0.5043
    },
    {
     "step": 114,
     "loss": 0.7891
    },
    {
     "step": 115,
     "loss": 0.4289
    },
    {
     "step": 116,
     "loss": 0.5927
    },
    {
     "step": 117,
     "loss": 0.723
    },
    {
     "step": 118,
     "loss": 0.7895
    },
    {
     "step": 119,
     "loss": 0.3595
    },
    {
     "step": 120,
     "loss": 1.0185
    },
    {
     "step": 121,
     "loss": 0.9966
    },
    {
     "step": 122,
     "loss": 1.3626
    },
    {
     "step": 123,
     "loss": 0.8527
    },
    {
     "step": 124,
     "loss": 1.1374
    },
    {
     "step": 125,
     "loss": 0.1321
    },
    {
     "step": 126,
     "loss": 0.1188
    },
    {
     "step": 127,
     "loss": 0.4934
    },
    {
     "step": 128,
     "loss": 0.5438
    },
    {
     "step": 129,
     "loss": 0.7057
    },
    {
     "step": 130,
     "loss": 0.9286
    },
    {
     "step": 131,
     "loss": 0.7712
    },
    {
     "step": 132,
     "loss": 0.9378
    },
    {
     "step": 133,
     "loss": 1.4126
    },
    {
     "step": 134,
     "loss": 0.395
    },
    {
     "step": 135,
     "loss": 0.6113
    },
    {
     "step": 136,
     "loss": 0.6242
    },
    {
     "step": 137,
     "loss": 0.8633
    },
    {
     "step": 138,
     "loss": 0.1629
    },
    {
     "step": 139,
     "loss": 0.7139
    },
    {
     "step": 140,
     "loss": 0.6562
    },
    {
     "step": 141,
     "loss": 0.5415
    },
    {
     "step": 142,
     "loss": 0.5278
    },
    {
     "step": 143,
     "loss": 0.5074
    },
    {
     "step": 144,
     "loss": 0.8509
    },
    {
     "step": 145,
     "loss": 0.4475
    },
    {
     "step": 146,
     "loss": 0.3385
    },
    {
     "step": 147,
     "loss": 0.5377
    },
    {
     "step": 148,
     "loss": 0.905
    },
    {
     "step": 149,
     "loss": 0.6755
    },
    {
     "step": 150,
     "loss": 0.3965
    },
    {
     "step": 151,
     "loss": 0.9509
    },
    {
     "step": 152,
     "loss": 0.744
    },
    {
     "step": 153,
     "loss": 0.6453
    },
    {
     "step": 154,
     "loss": 0.993
    },
    {
     "step": 155,
     "loss": 0.5682
    },
    {
     "step": 156,
     "loss": 0.752
    },
    {
     "step": 157,
     "loss": 0.8211
    },
    {
     "step": 158,
     "loss": 0.3512
    },
    {
     "step": 159,
     "loss": 0.3232
    },
    {
     "step": 160,
     "loss": 0.7536
    },
    {
     "step": 161,
     "loss": 0.1926
    },
    {
     "step": 162,
     "loss": 0.4594
    },
    {
     "step": 163,
     "loss": 0.5531
    },
    {
     "step": 164,
     "loss": 0.4063
    },
    {
     "step": 165,
     "loss": 0.7636
    },
    {
     "step": 166,
     "loss": 0.5916
    },
    {
     "step": 167,
     "loss": 0.507
    },
    {
     "step": 168,
     "loss": 0.5328
    },
    {
     "step": 169,
     "loss": 0.5209
    },
    {
     "step": 170,
     "loss": 0.1217
    },
    {
     "step": 171,
     "loss": 0.6214
    },
    {
     "step": 172,
     "loss": 0.7829
    },
    {
     "step": 173,
     "loss": 0.7703
    },
    {
     "step": 174,
     "loss": 0.7476
    },
    {
     "step": 175,
     "loss": 0.4163
    },
    {
     "step": 176,
     "loss": 0.7183
    },
    {
     "step": 177,
     "loss": 0.4668
    },
    {
     "step": 178,
     "loss": 0.6367
    },
    {
     "step": 179,
     "loss": 0.4069
    },
    {
     "step": 180,
     "loss": 0.5384
    }
   ],
   "timestamp": "2026-12-26T02:59:55"
  },
  {
   "file": "logs/muse_recurrence_v1_train.json",
   "tag": "muse_recurrence_v1",
   "config": {
    "steps": 180,
    "start": 0,
    "lr": 0.001,
    "rank": 136,
    "band": [
     16,
     32
    ],
    "passes": 2,
    "max_target": 256,
    "max_len": 512,
    "train_size": 512,
    "n_eval": 16,
    "save_every": 30,
    "tag": "muse_recurrence_v1",
    "init_gate": null,
    "bridge": "v1",
    "mixer_layers": [
     19,
     23,
     27,
     31
    ],
    "mixer_rank": 64,
    "mixer_cap": 0.25
   },
   "first_loss": 1.1152952909469604,
   "last_loss": 0.46396246552467346,
   "total_steps": 180,
   "sec_per_step_mean": 1.75,
   "post_eval": {
    "T2_nll": 0.7452658765919163,
    "T3_nll": 0.7437698339227924,
    "T1_nll": 1.1738959388899437,
    "w2_rms": 14.481057167053223,
    "b2_rms": 1.2343862056732178
   },
   "loss_curve": [
    {
     "step": 1,
     "loss": 1.1153
    },
    {
     "step": 2,
     "loss": 1.0418
    },
    {
     "step": 3,
     "loss": 0.8649
    },
    {
     "step": 4,
     "loss": 1.1413
    },
    {
     "step": 5,
     "loss": 1.0417
    },
    {
     "step": 6,
     "loss": 0.5985
    },
    {
     "step": 7,
     "loss": 0.6736
    },
    {
     "step": 8,
     "loss": 0.7077
    },
    {
     "step": 9,
     "loss": 0.5287
    },
    {
     "step": 10,
     "loss": 0.0913
    },
    {
     "step": 11,
     "loss": 0.3025
    },
    {
     "step": 12,
     "loss": 0.6922
    },
    {
     "step": 13,
     "loss": 0.4377
    },
    {
     "step": 14,
     "loss": 0.5335
    },
    {
     "step": 15,
     "loss": 1.0563
    },
    {
     "step": 16,
     "loss": 0.8182
    },
    {
     "step": 17,
     "loss": 0.6266
    },
    {
     "step": 18,
     "loss": 1.23
    },
    {
     "step": 19,
     "loss": 0.4567
    },
    {
     "step": 20,
     "loss": 0.5468
    },
    {
     "step": 21,
     "loss": 0.2241
    },
    {
     "step": 22,
     "loss": 0.543
    },
    {
     "step": 23,
     "loss": 0.6308
    },
    {
     "step": 24,
     "loss": 0.4984
    },
    {
     "step": 25,
     "loss": 0.9565
    },
    {
     "step": 26,
     "loss": 1.1913
    },
    {
     "step": 27,
     "loss": 0.7263
    },
    {
     "step": 28,
     "loss": 1.557
    },
    {
     "step": 29,
     "loss": 0.9145
    },
    {
     "step": 30,
     "loss": 0.6173
    },
    {
     "step": 31,
     "loss": 0.5001
    },
    {
     "step": 32,
     "loss": 0.7447
    },
    {
     "step": 33,
     "loss": 0.6373
    },
    {
     "step": 34,
     "loss": 0.2383
    },
    {
     "step": 35,
     "loss": 0.462
    },
    {
     "step": 36,
     "loss": 0.7798
    },
    {
     "step": 37,
     "loss": 0.3686
    },
    {
     "step": 38,
     "loss": 0.792
    },
    {
     "step": 39,
     "loss": 1.1846
    },
    {
     "step": 40,
     "loss": 0.3575
    },
    {
     "step": 41,
     "loss": 0.3695
    },
    {
     "step": 42,
     "loss": 1.0764
    },
    {
     "step": 43,
     "loss": 0.5513
    },
    {
     "step": 44,
     "loss": 0.4615
    },
    {
     "step": 45,
     "loss": 0.777
    },
    {
     "step": 46,
     "loss": 0.3365
    },
    {
     "step": 47,
     "loss": 0.7597
    },
    {
     "step": 48,
     "loss": 0.3037
    },
    {
     "step": 49,
     "loss": 0.5905
    },
    {
     "step": 50,
     "loss": 0.6814
    },
    {
     "step": 51,
     "loss": 0.3794
    },
    {
     "step": 52,
     "loss": 0.7861
    },
    {
     "step": 53,
     "loss": 0.934
    },
    {
     "step": 54,
     "loss": 0.9923
    },
    {
     "step": 55,
     "loss": 0.5246
    },
    {
     "step": 56,
     "loss": 1.2587
    },
    {
     "step": 57,
     "loss": 0.9539
    },
    {
     "step": 58,
     "loss": 0.5796
    },
    {
     "step": 59,
     "loss": 1.3021
    },
    {
     "step": 60,
     "loss": 0.4925
    },
    {
     "step": 61,
     "loss": 0.4967
    },
    {
     "step": 62,
     "loss": 0.542
    },
    {
     "step": 63,
     "loss": 0.9592
    },
    {
     "step": 64,
     "loss": 0.5495
    },
    {
     "step": 65,
     "loss": 0.5231
    },
    {
     "step": 66,
     "loss": 0.7021
    },
    {
     "step": 67,
     "loss": 0.5516
    },
    {
     "step": 68,
     "loss": 0.3739
    },
    {
     "step": 69,
     "loss": 0.662
    },
    {
     "step": 70,
     "loss": 0.566
    },
    {
     "step": 71,
     "loss": 0.7452
    },
    {
     "step": 72,
     "loss": 0.5152
    },
    {
     "step": 73,
     "loss": 1.2935
    },
    {
     "step": 74,
     "loss": 0.4785
    },
    {
     "step": 75,
     "loss": 0.8727
    },
    {
     "step": 76,
     "loss": 0.5651
    },
    {
     "step": 77,
     "loss": 0.4409
    },
    {
     "step": 78,
     "loss": 0.4802
    },
    {
     "step": 79,
     "loss": 0.5657
    },
    {
     "step": 80,
     "loss": 0.174
    },
    {
     "step": 81,
     "loss": 0.4595
    },
    {
     "step": 82,
     "loss": 0.1858
    },
    {
     "step": 83,
     "loss": 0.692
    },
    {
     "step": 84,
     "loss": 0.7797
    },
    {
     "step": 85,
     "loss": 0.1193
    },
    {
     "step": 86,
     "loss": 0.7653
    },
    {
     "step": 87,
     "loss": 1.0217
    },
    {
     "step": 88,
     "loss": 0.8355
    },
    {
     "step": 89,
     "loss": 0.793
    },
    {
     "step": 90,
     "loss": 0.5063
    },
    {
     "step": 91,
     "loss": 0.7494
    },
    {
     "step": 92,
     "loss": 1.0225
    },
    {
     "step": 93,
     "loss": 0.7213
    },
    {
     "step": 94,
     "loss": 0.2113
    },
    {
     "step": 95,
     "loss": 0.7297
    },
    {
     "step": 96,
     "loss": 0.5969
    },
    {
     "step": 97,
     "loss": 1.2195
    },
    {
     "step": 98,
     "loss": 0.6778
    },
    {
     "step": 99,
     "loss": 0.2735
    },
    {
     "step": 100,
     "loss": 0.8378
    },
    {
     "step": 101,
     "loss": 0.6706
    },
    {
     "step": 102,
     "loss": 0.6066
    },
    {
     "step": 103,
     "loss": 0.3268
    },
    {
     "step": 104,
     "loss": 0.837
    },
    {
     "step": 105,
     "loss": 0.236
    },
    {
     "step": 106,
     "loss": 1.1683
    },
    {
     "step": 107,
     "loss": 1.6129
    },
    {
     "step": 108,
     "loss": 0.655
    },
    {
     "step": 109,
     "loss": 0.3589
    },
    {
     "step": 110,
     "loss": 0.4492
    },
    {
     "step": 111,
     "loss": 0.3377
    },
    {
     "step": 112,
     "loss": 1.2355
    },
    {
     "step": 113,
     "loss": 0.5707
    },
    {
     "step": 114,
     "loss": 0.7882
    },
    {
     "step": 115,
     "loss": 0.3738
    },
    {
     "step": 116,
     "loss": 0.5018
    },
    {
     "step": 117,
     "loss": 0.7944
    },
    {
     "step": 118,
     "loss": 0.8164
    },
    {
     "step": 119,
     "loss": 0.4142
    },
    {
     "step": 120,
     "loss": 1.0423
    },
    {
     "step": 121,
     "loss": 0.97
    },
    {
     "step": 122,
     "loss": 1.4038
    },
    {
     "step": 123,
     "loss": 0.8151
    },
    {
     "step": 124,
     "loss": 1.0763
    },
    {
     "step": 125,
     "loss": 0.1611
    },
    {
     "step": 126,
     "loss": 0.1359
    },
    {
     "step": 127,
     "loss": 0.4913
    },
    {
     "step": 128,
     "loss": 0.4817
    },
    {
     "step": 129,
     "loss": 0.7527
    },
    {
     "step": 130,
     "loss": 0.8779
    },
    {
     "step": 131,
     "loss": 0.7496
    },
    {
     "step": 132,
     "loss": 0.9684
    },
    {
     "step": 133,
     "loss": 1.5908
    },
    {
     "step": 134,
     "loss": 0.3346
    },
    {
     "step": 135,
     "loss": 0.6263
    },
    {
     "step": 136,
     "loss": 0.6471
    },
    {
     "step": 137,
     "loss": 0.8727
    },
    {
     "step": 138,
     "loss": 0.1541
    },
    {
     "step": 139,
     "loss": 0.8045
    },
    {
     "step": 140,
     "loss": 0.716
    },
    {
     "step": 141,
     "loss": 0.5212
    },
    {
     "step": 142,
     "loss": 0.5089
    },
    {
     "step": 143,
     "loss": 0.5175
    },
    {
     "step": 144,
     "loss": 0.9141
    },
    {
     "step": 145,
     "loss": 0.4989
    },
    {
     "step": 146,
     "loss": 0.3647
    },
    {
     "step": 147,
     "loss": 0.533
    },
    {
     "step": 148,
     "loss": 0.8616
    },
    {
     "step": 149,
     "loss": 0.7281
    },
    {
     "step": 150,
     "loss": 0.4401
    },
    {
     "step": 151,
     "loss": 0.9544
    },
    {
     "step": 152,
     "loss": 0.6756
    },
    {
     "step": 153,
     "loss": 0.6618
    },
    {
     "step": 154,
     "loss": 1.0281
    },
    {
     "step": 155,
     "loss": 0.541
    },
    {
     "step": 156,
     "loss": 0.6974
    },
    {
     "step": 157,
     "loss": 0.6699
    },
    {
     "step": 158,
     "loss": 0.3503
    },
    {
     "step": 159,
     "loss": 0.3607
    },
    {
     "step": 160,
     "loss": 0.7696
    },
    {
     "step": 161,
     "loss": 0.1953
    },
    {
     "step": 162,
     "loss": 0.4458
    },
    {
     "step": 163,
     "loss": 0.4643
    },
    {
     "step": 164,
     "loss": 0.3718
    },
    {
     "step": 165,
     "loss": 0.8524
    },
    {
     "step": 166,
     "loss": 0.5624
    },
    {
     "step": 167,
     "loss": 0.5327
    },
    {
     "step": 168,
     "loss": 0.5349
    },
    {
     "step": 169,
     "loss": 0.4935
    },
    {
     "step": 170,
     "loss": 0.1101
    },
    {
     "step": 171,
     "loss": 0.5893
    },
    {
     "step": 172,
     "loss": 0.8435
    },
    {
     "step": 173,
     "loss": 0.7338
    },
    {
     "step": 174,
     "loss": 0.7241
    },
    {
     "step": 175,
     "loss": 0.3358
    },
    {
     "step": 176,
     "loss": 0.7195
    },
    {
     "step": 177,
     "loss": 0.4362
    },
    {
     "step": 178,
     "loss": 0.6729
    },
    {
     "step": 179,
     "loss": 0.4884
    },
    {
     "step": 180,
     "loss": 0.464
    }
   ],
   "timestamp": "2026-12-26T02:59:55"
  }
 ],
 "artifacts": [
  {
   "name": "docs/PREREGISTRATION.md",
   "sha256": "6d5e8055897b0d9ef6e2e44e60df29114c1e3e0a968f29e050ac78f6f689c254",
   "kind": "doc"
  },
  {
   "name": "docs/HYPOTHESIS.md",
   "sha256": "1d6fe0985b3f866ea1efee716f707923e41ecdf325d9d11c5ff0d614fbb7981d",
   "kind": "doc"
  },
  {
   "name": "docs/manifest_muse_vD_final.txt",
   "sha256": "3fdf2a72da742b64f30a73658a6dbbc71729f65d72014025c4221eabe1e4270e",
   "kind": "doc"
  },
  {
   "name": "adapters/muse_recurrence_v0/gate.safetensors",
   "sha256": "af14ee37024549baa8ae185a113bb61e9d0ad1cae52b498c5c4f50d92eb0a580",
   "kind": "adapter",
   "bytes": 10889477
  },
  {
   "name": "adapters/muse_recurrence_v0/adapter_config.json",
   "sha256": "7dd3a834a134d447fd85b78938344534d3b324c590b564e6f3fa5b1c3d57bf9b",
   "kind": "config"
  }
 ]
};
