/* Muse-N — 3D loop diagram (isometric canvas, zero dependencies, no external requests) */
(function () {
  "use strict";
  const canvas = document.getElementById("loop3d-canvas");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const toggle = document.getElementById("l3d-toggle");
  const playBtn = document.getElementById("l3d-play");
  const readout = document.getElementById("l3d-readout");

  const W = 1040, H = 660, BASE_Y = 552, G = 6.4, PW = 84, PD = 52, TH = 4.4;
  const COS = 0.8660254, SIN = 0.5;
  const GLOBALS = new Set([3, 7, 11, 15, 19, 23, 27, 31, 35, 39, 43, 47, 51]);
  const DRAFT_READ = new Set([1, 13, 25, 37, 49]); // DFlash2 hidden-state reads
  const MAIN_X = { 1: 520, 2: 392, 3: 300 };
  const COL_DX = 270;

  const STYLES = {
    prelude: { top: "rgba(36,49,58,.94)", sideR: "rgba(19,28,35,.96)", sideL: "rgba(25,36,44,.96)", stroke: "rgba(160,200,215,.26)", line: "rgba(160,200,215,.12)", glow: "#9bc4d2" },
    coda:    { top: "rgba(31,42,50,.94)", sideR: "rgba(16,23,29,.96)", sideL: "rgba(21,30,37,.96)", stroke: "rgba(160,200,215,.24)", line: "rgba(160,200,215,.10)", glow: "#9bc4d2" },
    p1: { top: "rgba(57,230,196,.34)", sideR: "rgba(11,70,63,.94)", sideL: "rgba(15,90,81,.94)", stroke: "rgba(57,230,196,.9)", line: "rgba(57,230,196,.28)", glow: "#39e6c4" },
    p2: { top: "rgba(87,189,233,.34)", sideR: "rgba(14,56,78,.94)", sideL: "rgba(18,72,98,.94)", stroke: "rgba(87,189,233,.9)", line: "rgba(87,189,233,.28)", glow: "#57bde9" },
    p3: { top: "rgba(255,180,84,.36)", sideR: "rgba(82,49,15,.95)", sideL: "rgba(104,63,19,.95)", stroke: "rgba(255,180,84,.92)", line: "rgba(255,180,84,.30)", glow: "#ffb454" }
  };

  const params = new URLSearchParams(location.search);
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const state = {
    T: [1, 2, 3].includes(Number(params.get("l3d"))) ? Number(params.get("l3d")) : 1,
    playing: params.get("play") === "0" ? false : !reduceMotion,
    progress: params.get("p") != null ? Number(params.get("p")) || 0 : 0,
    route: null,
    trail: [],
    dirty: true,
    lastReadout: ""
  };

  function colX(col) {
    const mx = MAIN_X[state.T] || 300;
    if (col === "main") return mx;
    if (col === "p2") return mx + COL_DX;
    if (col === "p3") return mx + COL_DX * 2;
    return mx;
  }
  function z(layer) { return layer * G; }
  function proj(cx, x, y, zz) { return [cx + (x - y) * COS, BASE_Y + (x + y) * SIN - zz]; }
  function topCenter(col, layer) { return [colX(col), BASE_Y - z(layer)]; }

  function buildRoute(T) {
    const segs = [];
    const layerSeg = (col, layer, group, pass) => segs.push({ kind: "layer", col, layer, group, pass, dur: 0.105 });
    const arcSeg = (from, to, arcKind, passTarget) => segs.push({ kind: "arc", from, to, arcKind, passTarget, dur: 0.56 });
    for (let l = 0; l <= 15; l++) layerSeg("main", l, "prelude", 1);
    let prevCol = "main";
    for (let p = 1; p <= T; p++) {
      const col = p === 1 ? "main" : "p" + p;
      if (p > 1) arcSeg({ col: prevCol, layer: 31 }, { col, layer: 16 }, "loop", p);
      for (let l = 16; l <= 31; l++) layerSeg(col, l, "band", p);
      prevCol = col;
    }
    if (T > 1) arcSeg({ col: prevCol, layer: 31 }, { col: "main", layer: 32 }, "exit", 1);
    for (let l = 32; l <= 51; l++) layerSeg("main", l, "coda", T);
    segs.push({ kind: "out", dur: 0.95 });
    let acc = 0;
    for (const s of segs) { s.start = acc; acc += s.dur; s.end = acc; }
    return { segs, total: acc };
  }

  function bezPoints(from, to, arcKind) {
    const p0 = topCenter(from.col, from.layer); p0[1] -= 8;
    const p3 = topCenter(to.col, to.layer); p3[1] -= 4;
    let p1, p2;
    if (arcKind === "loop") {
      p1 = [p0[0] + 36, p0[1] - 138];
      p2 = [p3[0] - 84, p3[1] - 132];
    } else {
      p1 = [p0[0] + 26, p0[1] - 150];
      p2 = [p3[0] + 96, p3[1] - 138];
    }
    return [p0, p1, p2, p3];
  }
  function bezAt(b, t) {
    const u = 1 - t;
    const a = u * u * u, bb = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * b[0][0] + bb * b[1][0] + c * b[2][0] + d * b[3][0],
            a * b[0][1] + bb * b[1][1] + c * b[2][1] + d * b[3][1]];
  }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function passStyle(pass) { return pass === 1 ? STYLES.p1 : pass === 2 ? STYLES.p2 : STYLES.p3; }

  function drawPlate(cx, layer, style, active, isBand, pass) {
    const zz = z(layer);
    const A = proj(cx, -PW, -PD, zz), B = proj(cx, PW, -PD, zz), C = proj(cx, PW, PD, zz), D = proj(cx, -PW, PD, zz);
    const Ad = [A[0], A[1] + TH], Bd = [B[0], B[1] + TH], Cd = [C[0], C[1] + TH], Dd = [D[0], D[1] + TH];
    // side faces
    ctx.save();
    if (active) {
      ctx.shadowColor = style.glow || "#ffffff";
      ctx.shadowBlur = 26;
    }
    ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(Cd[0], Cd[1]); ctx.lineTo(Bd[0], Bd[1]); ctx.closePath();
    ctx.fillStyle = style.sideR; ctx.fill();
    ctx.beginPath(); ctx.moveTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.lineTo(Dd[0], Dd[1]); ctx.lineTo(Cd[0], Cd[1]); ctx.closePath();
    ctx.fillStyle = style.sideL; ctx.fill();
    ctx.restore();

    // top face
    ctx.save();
    if (active) {
      ctx.shadowColor = style.glow || "#ffffff";
      ctx.shadowBlur = 28;
      ctx.fillStyle = active ? (isBand ? style.top : "rgba(96,122,136,.98)") : style.top;
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = style.top;
      ctx.lineWidth = isBand ? 1.0 : 0.75;
      ctx.strokeStyle = GLOBALS.has(layer) && !isBand ? "rgba(255,180,84,.46)" : style.stroke;
    }
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath();
    ctx.fill();
    if (active && isBand) { ctx.globalAlpha = 0.55; ctx.fillStyle = style.stroke; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.stroke();
    ctx.restore();

    // global attention marker (amber diamond) on the top face
    if (GLOBALS.has(layer)) {
      const g = proj(cx, 0, 0, zz);
      ctx.save();
      ctx.translate(g[0], g[1] - 1);
      ctx.rotate(Math.PI / 4);
      const s = isBand ? 3.6 : 2.7;
      ctx.fillStyle = isBand ? "rgba(255,180,84,.95)" : "rgba(255,180,84,.55)";
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
    // DFlash2 hidden-state read marker (white dot)
    if (DRAFT_READ.has(layer)) {
      const d = proj(cx, PW * 0.62, PD * 0.05, zz);
      ctx.save();
      ctx.beginPath(); ctx.arc(d[0], d[1] - 1, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = active ? "#ffffff" : "rgba(245,245,245,.85)"; ctx.fill();
      ctx.restore();
    }
  }

  function drawColumn(col, layers, styleFor, activeCol, activeLayer, bandPass) {
    const cx = colX(col);
    for (const l of layers) {
      const isBand = l >= 16 && l <= 31;
      const st = styleFor(l, isBand);
      drawPlate(cx, l, st, activeCol === col && activeLayer === l, isBand, bandPass);
    }
  }

  function drawArc(seg, activeArc) {
    const b = bezPoints(seg.from, seg.to, seg.arcKind);
    const fromStyle = seg.arcKind === "loop" ? passStyle(seg.passTarget - 1) : passStyle(state.T);
    const toStyle = seg.arcKind === "loop" ? passStyle(seg.passTarget) : STYLES.coda;
    const grad = ctx.createLinearGradient(b[0][0], b[0][1], b[3][0], b[3][1]);
    grad.addColorStop(0, fromStyle.stroke);
    grad.addColorStop(1, toStyle.stroke);
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = activeArc ? "#ffffff" : (seg.arcKind === "loop" ? toStyle.glow : STYLES.coda.glow);
    ctx.shadowBlur = activeArc ? 22 : 10;
    ctx.strokeStyle = grad;
    ctx.globalAlpha = activeArc ? 0.98 : 0.72;
    ctx.lineWidth = activeArc ? 6.5 : 4.2;
    ctx.beginPath(); ctx.moveTo(b[0][0], b[0][1]); ctx.bezierCurveTo(b[1][0], b[1][1], b[2][0], b[2][1], b[3][0], b[3][1]); ctx.stroke();
    // soft inner highlight
    ctx.shadowBlur = 0; ctx.globalAlpha = activeArc ? 0.85 : 0.35; ctx.lineWidth = activeArc ? 2.0 : 1.1; ctx.strokeStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(b[0][0], b[0][1]); ctx.bezierCurveTo(b[1][0], b[1][1], b[2][0], b[2][1], b[3][0], b[3][1]); ctx.stroke();
    // arrow head at target
    const tEnd = bezAt(b, 0.965), tPrev = bezAt(b, 0.92);
    const ang = Math.atan2(tEnd[1] - tPrev[1], tEnd[0] - tPrev[0]);
    ctx.translate(tEnd[0], tEnd[1]); ctx.rotate(ang);
    ctx.fillStyle = toStyle.stroke; ctx.globalAlpha = activeArc ? 1 : 0.85;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -5.2); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5.2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawLabels(active) {
    ctx.save();
    ctx.textBaseline = "middle";
    const mx = colX("main");
    const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';
    // group brackets on the left
    const groups = [
      { a: 0, b: 15, text: "L0–15 · prelude", color: "rgba(166,196,208,.72)" },
      { a: 16, b: 31, text: state.T === 1 ? "L16–31 · band" : "L16–31 · band ×" + state.T, color: "rgba(57,230,196,.92)" },
      { a: 32, b: 51, text: "L32–51 · coda", color: "rgba(166,196,208,.72)" }
    ];
    const bx = mx - (PW + PD) * COS - 22;
    groups.forEach((g) => {
      const yA = BASE_Y - z(g.b) - 16, yB = BASE_Y - z(g.a) + 34;
      ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx + 8, yA); ctx.lineTo(bx, yA); ctx.lineTo(bx, yB); ctx.lineTo(bx + 8, yB); ctx.stroke();
      ctx.fillStyle = g.color; ctx.font = "600 10.5px " + mono; ctx.textAlign = "right";
      ctx.fillText(g.text, bx - 8, (yA + yB) / 2);
    });

    // column captions
    ctx.textAlign = "center";
    if (state.T === 1) {
      ctx.fillStyle = "rgba(166,196,208,.78)"; ctx.font = "600 11px " + mono;
      ctx.fillText("TRANSFORMER · 52 LAYERS · ONE PASS · 52 LAYER VISITS", mx, 640);
    } else {
      ctx.fillStyle = "rgba(57,230,196,.95)"; ctx.font = "700 11px " + mono;
      ctx.fillText("PASS 1 · L16–31", mx, 640);
      for (let p = 2; p <= state.T; p++) {
        const st = passStyle(p);
        ctx.fillStyle = st.stroke; ctx.fillText("PASS " + p + " · SAME WEIGHTS", colX("p" + p), 640);
      }
      ctx.fillStyle = "rgba(166,196,208,.8)"; ctx.font = "600 10px " + mono;
      ctx.fillText(state.T === 2 ? "68 LAYER VISITS · +30.8% COMPUTE" : "84 LAYER VISITS · +61.5% COMPUTE", W / 2, 24);
    }
    if (state.T === 1) {
      ctx.fillStyle = "rgba(166,196,208,.72)"; ctx.font = "600 10px " + mono;
      ctx.fillText("LOOP OFF · SINGLE PASS", W / 2, 24);
    } else {
      // loop-back arc captions
      for (let p = 2; p <= state.T; p++) {
        const b = bezPoints({ col: p === 2 ? "main" : "p" + (p - 1), layer: 31 }, { col: "p" + p, layer: 16 }, "loop");
        const mid = bezAt(b, 0.55);
        ctx.fillStyle = passStyle(p).stroke; ctx.font = "600 10px " + mono; ctx.textAlign = "center";
        ctx.fillText("↺ pass " + (p - 1) + " → pass " + p, mid[0], mid[1] - 9);
      }
      if (state.T > 1) {
        const b = bezPoints({ col: "p" + state.T, layer: 31 }, { col: "main", layer: 32 }, "exit");
        const mid = bezAt(b, 0.5);
        ctx.fillStyle = "rgba(230,238,240,.82)"; ctx.font = "600 10px " + mono; ctx.textAlign = "center";
        ctx.fillText("exit → coda", mid[0], mid[1] - 10);
      }
    }
    // logits caption above the coda
    ctx.fillStyle = "rgba(120,146,158,.8)"; ctx.font = "600 9.5px " + mono; ctx.textAlign = "center";
    ctx.fillText("→ LOGITS", mx, BASE_Y - z(51) - 92);
    ctx.restore();
  }

  function currentScene() {
    const r = state.route;
    let t = state.progress % r.total;
    if (t < 0) t += r.total;
    let seg = r.segs[r.segs.length - 1];
    for (const s of r.segs) { if (t >= s.start && t < s.end) { seg = s; break; } }
    const local = Math.min(1, Math.max(0, (t - seg.start) / seg.dur));
    return { seg, local };
  }

  function tokenPosition(scene) {
    const seg = scene.seg;
    if (seg.kind === "layer") {
      const p = topCenter(seg.col, seg.layer);
      return [p[0], p[1] - 9];
    }
    if (seg.kind === "arc") {
      const b = bezPoints(seg.from, seg.to, seg.arcKind);
      const pt = bezAt(b, easeInOut(scene.local));
      return [pt[0], pt[1] - 6];
    }
    return null;
  }

  function readoutText(scene) {
    const seg = scene.seg;
    if (seg.kind === "layer") {
      if (seg.group === "band") return "L" + seg.layer + " · loop band · pass " + seg.pass + "/" + state.T;
      return "L" + seg.layer + " · " + seg.group;
    }
    if (seg.kind === "arc") {
      return seg.arcKind === "loop" ? "↺ loop back → pass " + seg.passTarget + "/" + state.T : "↗ exit loop → coda L32";
    }
    return "→ logits · " + (state.T === 1 ? "52" : state.T === 2 ? "68" : "84") + " layer visits";
  }

  function draw() {
    const cw = canvas.width, ch = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const sx = cw / W, sy = ch / H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    // background glow
    const bg = ctx.createRadialGradient(MAIN_X[state.T] + (state.T - 1) * COL_DX * 0.5, 380, 40, MAIN_X[state.T] + (state.T - 1) * COL_DX * 0.5, 380, 560);
    bg.addColorStop(0, state.T === 1 ? "rgba(120,160,178,.09)" : "rgba(57,230,196,.09)");
    bg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const scene = currentScene();
    const seg = scene.seg;
    const active = seg.kind === "layer" ? { col: seg.col, layer: seg.layer } : null;
    const colXmain = colX("main");

    // main column: full 52-layer transformer
    drawColumn("main", Array.from({ length: 52 }, (_, i) => i), (l, isBand) => {
      if (isBand) return passStyle(1);
      return l <= 15 ? STYLES.prelude : STYLES.coda;
    }, active && active.col, active && active.layer, 1);

    // extra passes (same band weights reused)
    for (let p = 2; p <= state.T; p++) {
      drawColumn("p" + p, Array.from({ length: 16 }, (_, i) => 16 + i), () => passStyle(p), active && active.col, active && active.layer, p);
    }

    // loop-back & exit arcs
    if (state.T > 1) {
      let prev = "main";
      for (let p = 2; p <= state.T; p++) {
        const segArc = { from: { col: prev, layer: 31 }, to: { col: "p" + p, layer: 16 }, arcKind: "loop", passTarget: p };
        const isAct = seg.kind === "arc" && seg.arcKind === "loop" && seg.passTarget === p;
        drawArc(segArc, isAct);
        prev = "p" + p;
      }
      const ex = { from: { col: prev, layer: 31 }, to: { col: "main", layer: 32 }, arcKind: "exit", passTarget: 1 };
      drawArc(ex, seg.kind === "arc" && seg.arcKind === "exit");
    }

    // token orb + trail
    const pos = tokenPosition(scene);
    if (pos) {
      const last = state.trail[state.trail.length - 1];
      if (!last || Math.hypot(last[0] - pos[0], last[1] - pos[1]) > 2.5) state.trail.push(pos);
      while (state.trail.length > 16) state.trail.shift();
      state.trail.forEach((p, i) => {
        const a = (i + 1) / state.trail.length;
        ctx.beginPath(); ctx.arc(p[0], p[1], 1.4 + a * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255," + (0.05 + a * 0.22).toFixed(3) + ")"; ctx.fill();
      });
      ctx.save();
      const g = ctx.createRadialGradient(pos[0], pos[1], 1, pos[0], pos[1], 26);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(0.25, "rgba(255,255,255,.55)");
      g.addColorStop(0.6, "rgba(160,240,255,.18)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pos[0], pos[1], 26, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(pos[0], pos[1], 5.2, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
      ctx.restore();
    }

    drawLabels(active);

    const txt = readoutText(scene);
    if (txt !== state.lastReadout && readout) {
      state.lastReadout = txt;
      readout.textContent = txt;
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round((rect.width * H / W) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      state.dirty = true;
    }
  }

  function setT(T) {
    state.T = T;
    state.route = buildRoute(T);
    state.progress = 0;
    state.trail = [];
    state.lastReadout = "";
    if (toggle) {
      Array.from(toggle.querySelectorAll("button")).forEach((b) => b.classList.toggle("active", Number(b.dataset.t) === T));
    }
    state.dirty = true;
    if (!state.playing) draw();
  }
  function setPlaying(p) {
    state.playing = p;
    if (playBtn) { playBtn.textContent = p ? "Pause" : "Play"; playBtn.setAttribute("aria-pressed", String(p)); }
    state.last = null;
    state.dirty = true;
    if (!p) draw();
  }

  let lastTs = null;
  function frame(ts) {
    resize();
    if (state.playing) {
      if (lastTs == null) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      state.progress += dt;
      draw();
    } else if (state.dirty) {
      state.dirty = false;
      resize();
      draw();
    } else {
      draw();
    }
    requestAnimationFrame(frame);
  }

  if (toggle) {
    Array.from(toggle.querySelectorAll("button")).forEach((b) => {
      b.addEventListener("click", () => setT(Number(b.dataset.t)));
    });
  }
  if (playBtn) {
    playBtn.addEventListener("click", () => setPlaying(!state.playing));
  }
  window.addEventListener("resize", () => { state.dirty = true; });
  if (window.ResizeObserver) { new ResizeObserver(() => { state.dirty = true; }).observe(canvas); }

  const initialT = state.T;
  const initialP = state.progress;
  const hasP = params.get("p") != null;
  state.route = buildRoute(initialT);
  setPlaying(state.playing);
  setT(initialT);
  if (hasP) { state.progress = initialP; state.dirty = true; draw(); }
  resize();
  requestAnimationFrame(frame);

  // tiny test hook (no effect on normal use)
  window.__museLoop3D = { setT: function (t, p) { setT(t); if (p != null) { state.progress = p; } state.dirty = true; draw(); } };
})();
