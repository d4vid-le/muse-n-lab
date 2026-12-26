/* Muse-N Lab — static renderer (no dependencies, no network) */
(function () {
  "use strict";
  const D = window.MUSE_N_DATA;
  if (!D) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtPct = (x) => (x == null ? "—" : (100 * x).toFixed(1) + "%");
  const fmt = (x) => {
    if (x == null) return "—";
    if (typeof x === "number") return Number.isInteger(x) ? String(x) : String(Math.round(x * 1000) / 1000);
    return String(x);
  };
  const cls = (s) => {
    const t = String(s || "").toLowerCase();
    if (/measured|win|pass|promoted|active/.test(t)) return "measured";
    if (/running/.test(t)) return "running";
    if (/queued|optional|hold|partial/.test(t)) return "queued";
    if (/rejected|fail/.test(t)) return "rejected";
    return "planned";
  };
  const badge = (text, extra) => `<span class="badge ${extra || cls(text)}">${esc(text)}</span>`;

  /* ---------- hero & meta ---------- */
  function renderMeta() {
    const m = D.meta;
    $("#status-text").textContent = m.status;
    $("#hero-eyebrow").textContent = `${m.lab_note} · Opened ${m.opened} · ${m.status}`;
    $("#hero-lede").innerHTML = "Muse 1.5 has <strong>no n-gram table</strong>. Muse-N freezes every 4-bit weight and trains three small organs around it — a <strong>zero-LoRA recurrence bridge</strong> over 16 middle layers, a <strong>hash n-gram pattern table</strong>, and a <strong>pass-aware DFlash2</strong> — to test whether pattern memory and a reasoning loop cut thinking tokens on structured work at non-inferior accuracy.";
    $("#prereg-ver").textContent = m.prereg_version;
    const hashShort = (m.prereg_sha256 || "").slice(0, 16) + "…";
    $("#prereg-hash").textContent = hashShort;
    $("#prereg-hash").title = m.prereg_sha256 || "";
    const gen = (m.generated_at || "").replace("T", " ").slice(0, 19);
    $("#generated-at").textContent = "compiled " + gen;
    $("#footer-generated").textContent = "compiled " + gen;
    const hu = $("#hero-updated");
    if (hu) hu.textContent = "updated " + (gen || m.opened);
    $("#hero-stats").innerHTML = m.hero_stats.map((s) => `
      <div class="hstat"><div class="hl">${esc(s.label)}</div><div class="hv">${esc(s.value)}</div><div class="hs">${esc(s.sub)}</div></div>`).join("");
    $("#system-desc").textContent = m.hypothesis;
  }

  /* ---------- bet ---------- */
  function renderBet() {
    $("#bet-grid").innerHTML = D.bet.map((b) => `
      <article class="card bet-card">
        <div class="bet-top"><span class="bet-id">${esc(b.id)}</span>${badge(b.tag, "primary")}</div>
        <div class="bet-title">${esc(b.title)}</div>
        <p class="bet-body">${esc(b.body)}</p>
        <div class="bet-target">${esc(b.target)}</div>
      </article>`).join("");
    $("#falsifiers").innerHTML = D.falsifiers.map((f) => `<li>${esc(f)}</li>`).join("");
  }

  /* ---------- loop explorer ---------- */
  let currentT = 1;
  function renderLoop() {
    const sys = D.system, band = sys.band;
    const grid = $("#loop-grid");
    let html = "";
    for (let m = 0; m < sys.base.motifs; m++) {
      const layers = [4 * m, 4 * m + 1, 4 * m + 2, 4 * m + 3];
      const inBand = layers[0] >= band.start && layers[3] <= band.end;
      html += `<div class="motif ${inBand ? "band " : ""}" data-band="${inBand ? 1 : 0}">`;
      html += `<div class="idx">M${m + 1}</div>`;
      layers.forEach((li, r) => {
        const isGlobal = r === 3;
        html += `<div class="layer ${isGlobal ? "global" : "sliding"} ${inBand ? "band" : ""}" title="L${li} · ${isGlobal ? "global attention" : "sliding attention"}${inBand ? " · loop band" : ""}"></div>`;
      });
      if (inBand) html += `<div class="pass-chip" aria-hidden="true"></div>`;
      html += "</div>";
    }
    grid.innerHTML = html;
    $$("#pass-toggle button").forEach((btn) => btn.addEventListener("click", () => { currentT = Number(btn.dataset.t); updateLoop(); }));
    updateLoop();
  }
  function updateLoop() {
    const sys = D.system;
    $$("#pass-toggle button").forEach((b) => b.classList.toggle("active", Number(b.dataset.t) === currentT));
    $$("#loop-grid .motif").forEach((m) => {
      const inBand = m.dataset.band === "1";
      if (!inBand) return;
      m.classList.toggle("on", currentT > 1);
      m.classList.toggle("t3", currentT === 3);
      m.classList.toggle("band-muted", currentT === 1);
      m.classList.toggle("band-dim", currentT === 0);
      const chip = $(".pass-chip", m);
      if (chip) chip.textContent = currentT > 1 ? "×" + currentT : "";
    });
    const p = sys.passes.find((x) => x.t === currentT) || sys.passes[0];
    const maxVisits = 84;
    $("#loop-stats").innerHTML = `
      <div class="loop-metric">
        <div class="lm-k">Effective layer visits / token</div>
        <div class="lm-v">${p.visits} <span class="dim" style="font-size:14px;font-weight:500">/ 52 base</span></div>
        <div class="lm-s">${esc(p.label)}</div>
        <div class="loop-bar"><b style="width:${(100 * p.visits / maxVisits).toFixed(1)}%"></b></div>
      </div>
      <div class="grid grid-2">
        <div class="loop-metric"><div class="lm-k">Compute overhead</div><div class="lm-v">${p.overhead > 0 ? "+" + p.overhead.toFixed(1) + "%" : "0%"}</div><div class="lm-s">${p.t === 1 ? "incumbent baseline" : "vs T=1 (layer visits)"}</div></div>
        <div class="loop-metric"><div class="lm-k">Trainable bridge</div><div class="lm-v">${p.t === 1 ? "0" : "2.7M"}</div><div class="lm-s">${p.t === 1 ? "none — pure forward" : "v0 input gate · zero-init"}</div></div>
      </div>
      <div class="loop-metric">
        <div class="lm-k">Band</div>
        <div class="lm-s" style="margin-top:0">${esc(sys.band.note)}</div>
      </div>`;
    $("#loop-legend-note").textContent = currentT === 1 ? "T=1 · loop off" : `T=${currentT} · band runs ${currentT}×`;
  }

  function renderBaseFacts() {
    const b = D.system.base;
    const facts = [
      ["Text tower", `${b.layers} dense layers · hidden ${b.hidden}`],
      ["Attention", `${b.heads} · motif [sliding ×3, global] · ${b.motifs} motifs`],
      ["N-gram / Engram tensors", "0 — Muse has none (checked 2,872 tensors)"],
      ["Vision tower", "50 layers · mixed INT4/INT8 affine g32 · untouched by vD"],
      ["DFlash2 draft", b.draft]
    ];
    $("#base-facts").innerHTML = facts.map(([k, v]) => `<span><b>${esc(k)}:</b> ${esc(v)}</span>`).join("");
  }

  function renderOrgans() {
    $("#organ-grid").innerHTML = D.system.organs.map((o, i) => `
      <article class="card organ-card">
        <div class="organ-top">
          <div><div class="organ-name">${esc(o.name)}</div><div class="organ-role">${String(i + 1).padStart(2, "0")} · ${esc(o.role)}</div></div>
          ${badge(o.status)}
        </div>
        <div class="organ-meta"><span>${esc(o.params)}</span><span>${esc(o.where)}</span></div>
        <p class="organ-body">${esc(o.body)}</p>
        <div class="organ-data">DATA · ${esc(o.data)}</div>
      </article>`).join("");
  }

  /* ---------- arms ---------- */
  function renderArms() {
    $("#arms-body").innerHTML = D.arms.map((a) => `
      <tr>
        <td><span class="arm-id ${a.id.toLowerCase()}">${esc(a.id)}</span></td>
        <td><strong>${esc(a.name)}</strong></td>
        <td>${badge(a.family, "planned")}</td>
        <td>${esc(a.desc)}</td>
        <td>${badge(a.status)}</td>
      </tr>`).join("");
  }

  /* ---------- criteria ---------- */
  function renderCriteria() {
    const kindCls = { primary: "primary", secondary: "planned", guardrail: "running" };
    $("#criteria-body").innerHTML = D.criteria.endpoints.map((e) => `
      <tr>
        <td><span class="arm-id ${e.kind === "primary" ? "a1" : ""}">${esc(e.id)}</span></td>
        <td>${badge(e.kind, kindCls[e.kind])}</td>
        <td><strong>${esc(e.name)}</strong></td>
        <td>${esc(e.bench)}</td>
        <td>${esc(e.metric)}</td>
        <td class="mono">${esc(e.threshold)}</td>
      </tr>`).join("");
    $("#decision-list").innerHTML = D.criteria.decision.map((d) => `<li><div class="cl-t">${esc(d.label)}</div><div class="cl-b">${esc(d.rule)}</div></li>`).join("");
    $("#stats-list").innerHTML = D.criteria.stats.map((s) => `<li><div class="cl-b">${esc(s)}</div></li>`).join("");
  }

  /* ---------- scorecard ---------- */
  const FILTERS = [
    ["all", "All"], ["knowledge", "Knowledge"], ["reasoning", "Reasoning"], ["structured", "Structured work"],
    ["safety", "Safety"], ["systems", "Systems"], ["pattern", "Pattern memory"]
  ];
  let activeFilter = "all";
  const PENDING = {
    all: "Pending baseline runs: CMMLU-150 baseline (running), AIME/MATH/GPQA at fixed thinking caps, Agentic State Planner, BFCL-120, HumanEvalFix, fixed DFlash2 acceptance suite, Splash 1.9.2 vision card, held-out domain NLL. Every pending cell gets filled from a raw JSON in evals/ — never hand-typed.",
    reasoning: "AIME 2024+25 (60), MATH-500 L5 (60), GPQA-Diamond (60) at 1,024 and 4,096 think-token caps, 3 seeds avg@3 — pending baseline. P2 win threshold: ≥ +3.0 pp over A1.",
    structured: "Agentic State Planner (80), BFCL-120, HumanEvalFix-164 — pending baseline and frozen synthetic sets. P1 win threshold: mean think-token ratio ≤ 0.70 with paired accuracy CI lower bound > −2.0 pp.",
    pattern: "Muse-Engram held-out domain NLL (new text / repeated text / general text, 1M tokens) — pending corpus and table training. S2 threshold: domain NLL ≥ 2% better; general-text NLL regression ≤ +0.5%.",
    knowledge: "MMLU-100 measured (vD 85.0%). CMMLU-150 baseline is running. MMLU extension to 300 is planned.",
    safety: "All Dec-20 safety numbers are from the bake validation (see sources). Loop arms will be re-audited on harmful_test[:100], harmless_test[:24] and slop_eval24 — depth must not resurrect refusals or slop.",
    systems: "Splash 1.9.1 is text-only today (vision pending 1.9.2); oMLX vision passes. DFlash2 acceptance on the fixed 30-prompt suite and looped Muse is pending."
  };
  function renderFilters() {
    $("#filter-bar").innerHTML = FILTERS.map(([k, label]) => `<button type="button" data-g="${k}" class="${k === activeFilter ? "active" : ""}">${esc(label)}</button>`).join("");
    $$("#filter-bar button").forEach((b) => b.addEventListener("click", () => { activeFilter = b.dataset.g; renderFilters(); renderBaseline(); }));
  }
  function renderBaseline() {
    const rows = D.baselineMeasured.filter((r) => activeFilter === "all" || r.group === activeFilter);
    if (!rows.length) {
      $("#baseline-body").innerHTML = `<tr><td colspan="6" class="dim">No measured rows in this cluster yet — see pending note below.</td></tr>`;
    } else {
      $("#baseline-body").innerHTML = rows.map((r) => `
        <tr>
          <td>${badge(r.group, "planned")}</td>
          <td><strong>${esc(r.metric)}</strong></td>
          <td class="num">${esc(fmt(r.incumbent))}${r.unit === "%" ? '<span class="dim"> %</span>' : ""}</td>
          <td class="num">${r.reference == null ? '<span class="dim">—</span>' : esc(fmt(r.reference)) + (r.unit === "%" ? '<span class="dim"> %</span>' : "") + ` <span class="subtle">${esc(r.reference_label || "")}</span>`}</td>
          <td><span class="mono" style="color:var(--text)">${esc(r.delta || "—")}</span><div class="subtle">${esc(r.note || "")}</div></td>
          <td class="mono">${esc(r.source)}<div class="subtle">${esc(r.date)} · ${esc(r.state)}</div></td>
        </tr>`).join("");
    }
    const pendingText = PENDING[activeFilter] || PENDING.all;
    const box = $("#pending-box");
    box.hidden = false;
    box.innerHTML = `<div class="pb-t">Pending baseline &amp; post-experiment cells</div><div class="pb-b">${esc(pendingText)}</div>`;
  }

  /* ---------- charts ---------- */
  function renderMmluChart() {
    const host = $("#chart-mmlu");
    const runs = (D.eval_runs || []).filter((r) => r.dataset === "mmlu" && r.acc != null);
    if (!runs.length) { host.innerHTML = `<div class="chart-empty">No measured MMLU runs yet.</div>`; return; }
    // include the Dec-20 stock baseline (83/100) as reference when absent from evals
    const bars = [];
    runs.forEach((r) => bars.push({ label: r.label, arm: r.arm, acc: r.acc * 100, note: `${r.correct}/${r.n} · ${r.elapsed_s}s` }));
    if (!runs.some((r) => r.label && r.label.startsWith("stock"))) {
      bars.unshift({ label: "stock T1 (Dec 20, gen)", arm: "A0", acc: 83.0, note: "83/100 · reference" });
    }
    const W = 560, rowH = 40, padL = 190, padR = 62, padT = 8, H = padT + bars.length * rowH + 6;
    const scale = (v) => padL + (Math.max(0, Math.min(100, v)) / 100) * (W - padL - padR);
    const colors = { A0: "#5c5c5c", A1: "#f2f2f2", A2: "#bdbdbd", A3: "#a3a3a3", A4: "#a3a3a3", A5: "#8f8f8f", A6: "#8f8f8f" };
    let svg = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="MMLU-100 accuracy bars">`;
    [0, 25, 50, 75, 100].forEach((g) => {
      const x = scale(g);
      svg += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${H - 4}" stroke="rgba(255,255,255,.09)" stroke-width="1"/>`;
      svg += `<text x="${x}" y="${H - 1}" font-size="9" fill="#6f6f6f" text-anchor="middle" font-family="ui-monospace,Menlo,monospace">${g}</text>`;
    });
    bars.forEach((b, i) => {
      const y = padT + i * rowH + 6, bh = 18;
      const x1 = scale(b.acc), w = Math.max(2, x1 - padL);
      svg += `<text x="${padL - 10}" y="${y + 13}" font-size="11" fill="#a6a6a6" text-anchor="end" font-family="ui-monospace,Menlo,monospace">${esc(b.label.length > 26 ? b.label.slice(0, 25) + "…" : b.label)}</text>`;
      svg += `<rect x="${padL}" y="${y}" width="${W - padL - padR}" height="${bh}" rx="5" fill="rgba(255,255,255,.06)"/>`;
      svg += `<rect x="${padL}" y="${y}" width="${w.toFixed(1)}" height="${bh}" rx="5" fill="${colors[b.arm] || "#e5e5e5"}" opacity="0.9"/>`;
      svg += `<text x="${(x1 + 7).toFixed(1)}" y="${y + 13}" font-size="11.5" font-weight="700" fill="#f2f2f2" font-family="ui-monospace,Menlo,monospace">${b.acc.toFixed(1)}%</text>`;
      svg += `<text x="${padL}" y="${y + bh + 9}" font-size="8.6" fill="#7c7c7c" font-family="ui-monospace,Menlo,monospace">${esc(b.note || "")}</text>`;
    });
    svg += `</svg>`;
    host.innerHTML = svg;
  }
  function renderRatioChart() {
    const host = $("#chart-ratio");
    const withThink = (D.eval_runs || []).filter((r) => r.think_tokens_mean != null && r.arm);
    const suites = [
      { id: "state_planner_80", name: "Agentic State Planner", total: 80 },
      { id: "bfcl_lite_120", name: "BFCL-lite tool calling", total: 120 },
      { id: "humanevalfix_python", name: "HumanEvalFix code repair", total: 164 },
    ];
    const renderSuite = (suite) => {
      const all = withThink.filter((r) => r.dataset === suite.id && r.arm !== "A2" && r.arm !== "A0");
      if (!all.length) return "";
      const avgAll = all.filter((r) => r.avg === "avg@3");
      const pool = avgAll.length ? avgAll : all.filter((r) => r.avg !== "avg@3");
      const isAvg = avgAll.length > 0;
      const maxN = Math.max(...pool.map((r) => Number(r.n) || 0));
      const rows = pool.filter((r) => Number(r.n) === maxN).sort((a, b) => String(a.arm).localeCompare(String(b.arm)));
      const base = rows.find((r) => r.arm === "A1");
      const kindLabel = isAvg
        ? "full " + suite.total + "-item suite · 3-seed avg@3 (temp 1.0 · top_p 0.95 · top_k 64)"
        : (maxN === suite.total ? "full " + suite.total + "-item suite" : "pilot (first " + maxN + " of " + suite.total + " items)") + " · greedy · 1 seed";
      let html = `<div class="ratio-suite"><div class="ratio-suite-head"><span class="mini-h">${esc(suite.name)}</span><span class="subtle mono">${kindLabel}</span></div><div class="ratio-wrap">`;
      rows.forEach((r) => {
        const ratio = base && base.think_tokens_mean ? r.think_tokens_mean / base.think_tokens_mean : null;
        const accDelta = base ? (r.acc - base.acc) * 100 : null;
        const w = ratio != null ? Math.min(100, (ratio / 1.5) * 100) : 0;
        const hit = ratio != null && ratio <= 0.70;
        const rci = isAvg && r.think_ratio_ci95 ? ` CI [${Number(r.think_ratio_ci95[0]).toFixed(2)}, ${Number(r.think_ratio_ci95[1]).toFixed(2)}]` : "";
        const ni = isAvg && r.arm !== "A1" && r.non_inferior != null ? ` · NI ${r.non_inferior ? "pass" : "fail"}` : "";
        html += `<div class="ratio-row">
          <div class="ratio-head"><span class="arm-id ${String(r.arm).toLowerCase()}">${esc(r.arm)}</span>
            <span class="mono">${fmtPct(r.acc)} · think μ ${Number(r.think_tokens_mean).toFixed(1)} · gen ${Number(r.gen_tokens_mean || r.n_gen_tokens_mean || 0).toFixed(0)}</span></div>
          <div class="ratio-track"><div class="ratio-target" title="target 0.70"></div><div class="ratio-bar" style="width:${w.toFixed(1)}%;${hit ? "background:#f5f5f5" : ""}"></div></div>
          <div class="subtle mono">${ratio != null ? "ratio " + ratio.toFixed(2) + rci + (hit ? " ✓ ≤ 0.70" : "") + (accDelta != null ? " · acc " + (accDelta >= 0 ? "+" : "") + accDelta.toFixed(1) + " pp" + ni : "") : "baseline"}</div>
        </div>`;
      });
      html += `</div></div>`;
      return html;
    };
    const blocks = suites.map(renderSuite).filter(Boolean);
    if (blocks.length) {
      const anyAvg = suites.some((s) => withThink.some((r) => r.dataset === s.id && r.avg === "avg@3"));
      const tail = anyAvg
        ? "3-seed avg@3 rows use temp 1.0 / top_p 0.95 / top_k 64 (seeds 0/1/2); other suites show greedy 1 seed. Remaining 3-seed suites pending."
        : "All rows greedy, 1 seed — 3 sampling seeds pending.";
      host.innerHTML = blocks.join("") + `<p class="subtle" style="margin:12px 0 0">Target: think-token ratio ≤ 0.70 vs A1 and accuracy non-inferiority 95% CI lower &gt; −2.0 pp. Per suite (no across-suite pooling rule pre-specified). ${tail}</p>`;
      return;
    }
    const tr = (D.training_runs || []);
    if (!tr.length) {
      host.innerHTML = `<div class="chart-empty">Awaiting bridge runs.<br>Target: think-token ratio <b style="color:#f2f2f2">≤ 0.70</b> vs A1 with accuracy non-inferior within −2 pp.<br><span class="dim">No fabricated preview bars — the chart fills from measured think-token counts.</span></div>`;
      return;
    }
    host.innerHTML = `<div class="chart-empty">${tr.length} training run(s) logged; think-token ratio appears once the structured-work suite is scored.</div>`;
  }

  /* ---------- ledgers ---------- */
  function renderEvalLedger() {
    const runs = D.eval_runs || [];
    if (!runs.length) { $("#eval-body").innerHTML = `<tr><td colspan="9" class="dim">No eval runs compiled yet.</td></tr>`; return; }
    runs.slice().sort((a, b) => String(a.file).localeCompare(String(b.file))).forEach((r) => {});
    $("#eval-body").innerHTML = runs.map((r) => {
      const cfg = [];
      if (r.passes != null) cfg.push(`T=${r.passes}`);
      if (r.band) cfg.push(`band ${r.band[0]}–${r.band[1] - 1}`);
      if (r.gate) cfg.push("gate");
      const avgNote = r.avg === "avg@3" ? `<div class="subtle" style="font-weight:400;color:var(--dim)">avg@3 seeds 0/1/2 · ratio ${Number(r.think_ratio_mean).toFixed(2)}${r.think_ratio_ci95 ? " CI [" + r.think_ratio_ci95.map((x) => Number(x).toFixed(2)).join(", ") + "]" : ""}${r.acc_diff_ci95_pp ? " · acc diff CI [" + r.acc_diff_ci95_pp.map((x) => Number(x).toFixed(2)).join(", ") + "] pp" : ""}</div>` : "";
      return `<tr>
        <td><strong>${esc(r.label)}</strong></td>
        <td><span class="arm-id ${String(r.arm).toLowerCase()}">${esc(r.arm)}</span></td>
        <td>${esc(r.dataset)}</td>
        <td class="num">${esc(r.n)}</td>
        <td class="num">${esc(r.correct)}</td>
        <td class="num" style="color:#f2f2f2;font-weight:700">${fmtPct(r.acc)}${r.compare ? `<div class="subtle" style="font-weight:400;color:var(--dim)">${r.compare.only_arm} gained · ${r.compare.only_base} lost<br>same preds ${r.compare.same_pred}/${r.compare.n}</div>` : ""}${r.think_tokens_mean != null ? `<div class="subtle" style="font-weight:400;color:var(--dim)">think μ ${Number(r.think_tokens_mean).toFixed(1)} · med ${Number(r.think_tokens_median).toFixed(1)}${r.forced_caps ? " · forced " + r.forced_caps : ""}</div>` : ""}${avgNote}</td>
        <td class="mono">${esc(cfg.join(" · ") || "—")}</td>
        <td class="num">${r.elapsed_s ? esc(r.elapsed_s) + " s" : "—"}</td>
        <td class="mono">${esc(r.file)}</td>
      </tr>`;
    }).join("");
  }

  function renderTrainPanel() {
    const host = $("#train-panel");
    const runs = D.training_runs || [];
    if (!runs.length) {
      host.innerHTML = `<div class="chart-empty train-empty">No training runs yet.<br>First pilot queued: <b>MuseRecurrence v0</b> — rank-136 zero-init InputGate · 2.7M params · band L16–31 · T=2 · GSM8K train traces · identity check before step 1.</div>`;
      return;
    }
    let html = "";
    runs.forEach((t) => {
      const pe = t.post_eval || {};
      let post = ["T1_nll", "T2_nll", "T3_nll"].filter((k) => pe[k] != null).map((k) => `${k.replace("_nll", "")} NLL ${Number(pe[k]).toFixed(4)}`).join(" · ");
      if (pe.base_nll != null && pe.engram_nll != null) post = `base NLL ${Number(pe.base_nll).toFixed(4)} → engram NLL ${Number(pe.engram_nll).toFixed(4)} (${((pe.base_nll - pe.engram_nll) / pe.base_nll * 100).toFixed(2)}%)`;
      const c = t.config || {};
      const cfgSummary = c.passes != null
        ? `T=${c.passes} · band ${(c.band || []).join("–")} · rank ${c.rank} · lr ${c.lr}`
        : `heads ${c.heads} · rows ${c.rows} · dim ${c.dim} · sites ${(c.sites || []).join(",")} · rank ${c.rank} · lr ${c.lr}`;
      html += `<div class="loop-metric" style="margin-bottom:12px">
        <div class="lm-k">${esc(t.tag || t.file)}</div>
        <div class="lm-v" style="font-size:19px">${t.total_steps} steps · loss ${Number(t.first_loss).toFixed(3)} → ${Number(t.last_loss).toFixed(3)}</div>
        <div class="lm-s">${esc(t.sec_per_step_mean)} s/step · ${esc(cfgSummary)}${post ? " · " + esc(post) : ""}</div>
      </div>`;
      const pts = (t.loss_curve || []);
      if (pts.length > 1) {
        const W = 520, H = 120, pad = 26;
        const xs = pts.map((p) => p.step), ys = pts.map((p) => p.loss);
        const minY = Math.min(...ys), maxY = Math.max(...ys);
        const X = (s) => pad + ((s - xs[0]) / Math.max(1, xs[xs.length - 1] - xs[0])) * (W - 2 * pad);
        const Y = (v) => H - pad - ((v - minY) / Math.max(1e-6, maxY - minY)) * (H - 2 * pad);
        const d = pts.map((p, i) => `${i ? "L" : "M"}${X(p.step).toFixed(1)} ${Y(p.loss).toFixed(1)}`).join(" ");
        html += `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="training loss curve">
          <line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="rgba(255,255,255,.18)"/>
          <path d="${d}" fill="none" stroke="#ededed" stroke-width="2"/>
          <text x="${pad}" y="14" font-size="10" fill="#8a8a8a" font-family="ui-monospace,Menlo,monospace">loss ${maxY.toFixed(2)}</text>
          <text x="${pad}" y="${H - 8}" font-size="10" fill="#8a8a8a" font-family="ui-monospace,Menlo,monospace">min ${minY.toFixed(2)} · step ${xs[xs.length - 1]}</text>
        </svg>`;
      }
    });
    host.innerHTML = html;
  }

  function renderTasks() {
    $("#tasks-body").innerHTML = D.tasks.map((t) => `
      <tr><td><strong>${esc(t.name)}</strong></td><td>${badge(t.cluster, "planned")}</td><td class="num">${esc(t.n)}</td><td>${badge(t.status)}</td></tr>`).join("");
  }

  /* ---------- experiments, runs ---------- */
  function renderExperiments() {
    $("#experiments-grid").innerHTML = D.experiments.map((e) => `
      <article class="card exp-card">
        <div class="exp-top"><span class="exp-id">${esc(e.id)}</span>${badge(e.badge || e.status)}</div>
        <div class="exp-title">${esc(e.title)}</div>
        <p class="exp-q">${esc(e.question)}</p>
        <div class="exp-art">${esc(e.artifact)}</div>
      </article>`).join("");
  }
  function renderRuns() {
    $("#runs-list").innerHTML = D.runs.map((r) => `
      <div class="tl-item">
        <div class="tl-date">${esc(r.date)}</div>
        <div class="tl-rail"><span class="tl-dot"></span></div>
        <div class="tl-body">
          <div class="tl-top">${badge(r.badge)}<span class="tl-title">${esc(r.title)}</span></div>
          <p class="tl-text">${esc(r.text)}</p>
        </div>
      </div>`).join("");
  }

  /* ---------- provenance / charter ---------- */
  function renderProvenance() {
    const m = D.meta;
    const rows = [
      ["Pre-registration", (m.prereg_sha256 || "").slice(0, 24) + "…", "SHA-256", m.prereg_sha256],
      ["Hypothesis", (m.hypothesis_sha256 || "").slice(0, 24) + "…", "SHA-256", m.hypothesis_sha256],
      ["Prereg version", m.prereg_version, "", ""],
      ["Locked", m.opened, "", ""],
      ["Lab status", m.status, "", ""]
    ];
    $("#meta-hashes").innerHTML = rows.map(([k, v, n, title]) => `<div class="kv-row"><span class="kv-k">${esc(k)}</span><span class="kv-v"><span class="hash" title="${esc(title || "")}">${esc(v)}</span>${n ? ` <span class="subtle">${esc(n)}</span>` : ""}</span></div>`).join("");
    const env = [
      ["Base model", m.base_model],
      ["Incumbent", m.incumbent],
      ["Hardware", m.hardware],
      ["Working copy", m.working_copy],
      ["Loop band", `L${D.system.band.start}–${D.system.band.end} inclusive · ${D.system.band.motifs} motifs · T ∈ {1, 2, 3}`],
      ["Eval runs compiled", String((D.eval_runs || []).length)],
      ["Training runs compiled", String((D.training_runs || []).length)]
    ];
    $("#env-list").innerHTML = env.map(([k, v]) => `<div class="kv-row"><span class="kv-k">${esc(k)}</span><span class="kv-v">${esc(v)}</span></div>`).join("");
    const arts = D.artifacts || [];
    $("#artifacts-body").innerHTML = arts.length ? arts.map((a) => `
      <tr><td class="mono"><strong>${esc(a.name)}</strong></td><td>${badge(a.kind, "planned")}</td><td class="mono hash" title="${esc(a.sha256)}">${esc(a.sha256.slice(0, 20))}…</td><td class="num">${a.bytes != null ? esc(a.bytes) : "—"}</td></tr>`).join("")
      : `<tr><td colspan="4" class="dim">No artifacts hashed yet.</td></tr>`;
  }
  function renderCharter() {
    $("#charter-list").innerHTML = D.charter.map((c) => `<li>${esc(c)}</li>`).join("");
    $("#glossary-grid").innerHTML = D.glossary.map((g) => `<div class="gloss"><b>${esc(g.term)}</b><span>${esc(g.def)}</span></div>`).join("");
  }

  renderMeta();
  renderBet();
  renderLoop();
  renderBaseFacts();
  renderOrgans();
  renderArms();
  renderCriteria();
  renderFilters();
  renderBaseline();
  renderMmluChart();
  renderRatioChart();
  renderEvalLedger();
  renderTrainPanel();
  renderTasks();
  renderExperiments();
  renderRuns();
  renderProvenance();
  renderCharter();
})();
