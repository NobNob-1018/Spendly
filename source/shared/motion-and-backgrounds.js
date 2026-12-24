/* ---- motion helpers ---- */
/* Segmented controls are drawn afresh on every change, so the old thumb is
   measured first and a slide is laid over the new one. */
const SEG_ON = '[aria-pressed="true"], [aria-current="page"], label:has(input:checked)';
const segKey = (seg, i) => { const f = seg.querySelector("[data-act], a, input"); return (seg.getAttribute("aria-label") || "") + "|" + (f ? (f.dataset.act || "") + ":" + (f.dataset.pref || "") + ":" + (f.name || "") : "") + "|" + i; };
function segsBefore(root){ const m = new Map(); if (!root) return m;
  $$(".seg", root).forEach((s, i) => { const on = s.querySelector(SEG_ON); if (on) m.set(segKey(s, i), { l: on.offsetLeft, w: on.offsetWidth, h: on.offsetHeight, t: on.offsetTop }); }); return m; }
function segsAfter(root, before){
  if (!root || !before.size || reduceMotion() || document.hidden) return;
  $$(".seg", root).forEach((s, i) => { const was = before.get(segKey(s, i)), on = s.querySelector(SEG_ON);
    if (!was || !on || (was.l === on.offsetLeft && was.w === on.offsetWidth)) return;
    const g = document.createElement("span"); g.className = "seg-glide"; g.setAttribute("aria-hidden", "true");
    g.style.cssText = `top:${was.t}px;width:${was.w}px;height:${was.h}px;transform:translateX(${was.l}px);transition:none`;
    s.prepend(g); on.classList.add("seg-arriving"); void g.offsetWidth; g.style.transition = "";
    g.style.transform = `translateX(${on.offsetLeft}px)`; g.style.width = on.offsetWidth + "px"; g.style.top = on.offsetTop + "px"; g.style.height = on.offsetHeight + "px";
    setTimeout(() => { g.remove(); on.classList.remove("seg-arriving"); }, 300); });
}
/* Bars grow to their new width after a change, and from nothing the first
   time a page shows them. If frames stop, the bar is left at its true width. */
const barMemo = new Map(); let barRoute = null;
function growBars(){
  const fresh = barRoute !== ui.route, still = reduceMotion() || document.hidden; barRoute = ui.route;
  $$("#view .meter > i").forEach((el, i) => { const k = ui.route + ":" + i, to = el.style.width, from = fresh ? "0%" : barMemo.get(k); barMemo.set(k, to);
    if (still || from === undefined || from === to) return;
    el.style.transition = "none"; el.style.width = from; void el.offsetWidth; el.style.transition = "width .75s var(--out)"; el.style.width = to;
    setTimeout(() => { el.style.transition = ""; }, 820); });
  if (fresh && !still) $$("#view .split").forEach(sp => sp.classList.add("grow"));
}

/* A run of months with nothing in them is folded into one row, so a long
   quiet stretch reads as one fact rather than a column of zeros. */
const trimQuiet = (rows, keep = 3) => { const i = rows.findIndex(r => r.inc || r.exp); return i < 0 ? rows : rows.slice(Math.min(i, rows.length - keep)); };
function monthTable(list, peak){
  const out = []; let run = [];
  const flush = () => { if (!run.length) return; const oldest = run[run.length - 1], newest = run[0];
    out.push(`<tr class="quiet"><td class="first desc-main">${run.length > 1 ? esc(oldest.label) + " – " + esc(newest.label) : esc(newest.label)}</td><td class="muted" colspan="5">No activity${run.length > 1 ? " in these " + run.length + " months" : ""}</td></tr>`); run = []; };
  list.forEach(x => { if (!x.inc && !x.exp){ run.push(x); return; } flush(); const n = x.inc - x.exp;
    out.push(`<tr><td class="first desc-main">${x.label}</td><td class="r num">${money(x.inc)}</td><td class="r num">${money(x.exp)}</td><td class="hide-m"><div class="stack" style="gap:3px"><div class="meter pos"><i style="width:${(x.inc / peak * 100).toFixed(1)}%"></i></div><div class="meter"><i style="width:${(x.exp / peak * 100).toFixed(1)}%;background:var(--ink-3)"></i></div></div></td><td class="r num ${n < 0 ? "neg" : ""}">${money(n, { plus: true })}</td><td class="r last num muted hide-m">${x.inc ? Math.round(n / x.inc * 100) + "%" : "—"}</td></tr>`); });
  flush(); return out.join("");
}

/* ---------- painted backgrounds ---------------------------------------------
   Aurora, Ocean and Galaxy are drawn on canvases once for this screen and
   theme, from fixed seeds, so the sky is the same on every visit. Everything is
   measured in fractions of the canvas; `u` is canvas pixels per CSS pixel. */
const Scene = (() => {
  const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  const gauss = r => (r() + r() + r() + r() - 2) * 1.73;
  const off = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const canFilter = (() => { try{ const x = off(1, 1).getContext("2d"); x.filter = "blur(2px)"; return x.filter === "blur(2px)"; }catch(e){ return false; } })();
  /* Draws `src` softened onto ctx. Where canvas filters are missing, shrinking
     and stretching back gives much the same softness. */
  function soft(ctx, src, px, alpha, op){
    const W = ctx.canvas.width, H = ctx.canvas.height;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = op || "source-over";
    if (px < .5) ctx.drawImage(src, 0, 0, W, H);
    else if (canFilter){ ctx.filter = `blur(${px.toFixed(1)}px)`; ctx.drawImage(src, 0, 0, W, H); }
    else { const f = Math.max(1, px / 1.5), t = off(src.width / f, src.height / f), tc = t.getContext("2d"); tc.imageSmoothingQuality = "high"; tc.drawImage(src, 0, 0, t.width, t.height);
      ctx.imageSmoothingQuality = "high"; ctx.drawImage(t, 0, 0, W, H); }
    ctx.restore();
  }

  /* -- Aurora -- */
  /* One curtain: a column of light every step, rising from a wavy lower edge.
     Brightness wanders column to column, so it reads as rays, not stripes. */
  function curtain(ctx, W, H, u, o, dark){
    const r = rng(o.seed), step = Math.max(1, Math.round(1.6 * u)), ph = Array.from({ length: 8 }, () => r() * 6.283);
    const fine = []; let v = .6;
    for (let x = 0; x <= W + step; x += step){ v += (r() - .5) * .42; v += (.6 - v) * .18; fine.push(Math.min(1, Math.max(.1, v)) * (r() < .03 ? 1.45 : 1)); }
    const pal = dark
      ? (o.violet ? [[0, "140,255,195", .8], [.1, "60,225,165", .58], [.42, "110,120,240", .3], [.78, "205,95,235", .14], [1, "205,95,235", 0]]
                  : [[0, "185,255,212", 1], [.05, "80,245,155", .9], [.3, "35,215,140", .45], [.62, "60,150,225", .16], [.86, "170,95,240", .1], [1, "170,95,240", 0]])
      : (o.violet ? [[0, "0,150,112", .62], [.12, "0,150,140", .42], [.45, "80,90,210", .22], [.8, "150,70,200", .1], [1, "150,70,200", 0]]
                  : [[0, "0,160,104", .85], [.06, "0,172,116", .68], [.32, "0,152,140", .34], [.66, "60,110,210", .13], [1, "120,80,210", 0]]);
    for (let i = 0, x = 0; x <= W + step; i++, x += step){
      const t = x / W, edge = Math.min(1, Math.max(0, (t - o.x0) / .14), Math.max(0, (o.x1 - t) / .14));
      const env = edge * (.55 + .45 * Math.sin(t * 7.3 + ph[0]) * Math.sin(t * 3.1 + ph[1]));
      if (env < .02) continue;
      const yb = H * (o.y + o.amp * (Math.sin(t * 4.3 + ph[2]) * .6 + Math.sin(t * 9.7 + ph[3]) * .28 + Math.sin(t * 23 + ph[4]) * .12));
      const hr = H * o.len * (.6 + .4 * Math.sin(t * 11.3 + ph[5]) * Math.sin(t * 5.2 + ph[6])) * (.7 + .3 * Math.min(1, fine[i]));
      const a = o.alpha * env * fine[i], g = ctx.createLinearGradient(0, yb, 0, yb - hr);
      pal.forEach(([s, c, k]) => g.addColorStop(s, `rgba(${c},${Math.min(1, a * k).toFixed(3)})`));
      ctx.fillStyle = g; ctx.fillRect(x, yb - hr, step, hr + 2 * u);
      /* A little light spills below the edge, so it never reads as a hillside. */
      const dn = hr * .12, g2 = ctx.createLinearGradient(0, yb, 0, yb + dn);
      g2.addColorStop(0, `rgba(${pal[0][1]},${Math.min(1, a * pal[0][2] * .3).toFixed(3)})`); g2.addColorStop(1, `rgba(${pal[0][1]},0)`);
      ctx.fillStyle = g2; ctx.fillRect(x, yb + 2 * u, step, dn);
    }
  }
  const auroraLayer = far => (ctx, W, H, u, dark) => {
    const O = off(W, H), o = O.getContext("2d"); if (dark) o.globalCompositeOperation = "lighter";
    (far ? [{ seed: 7, y: .44, amp: .06, len: .34, x0: -.2, x1: .72, alpha: .5, violet: 1 }, { seed: 29, y: .3, amp: .05, len: .2, x0: .45, x1: 1.2, alpha: .36, violet: 1 }]
         : [{ seed: 3, y: .53, amp: .09, len: .46, x0: .1, x1: 1.15, alpha: .85 }]).forEach(c => curtain(o, W, H, u, c, dark));
    const op = dark ? "lighter" : "source-over";
    soft(ctx, O, 26 * u, dark ? .6 : .38, op);
    soft(ctx, O, 1.3 * u, dark ? .95 : .8, op);
  };
  function pine(ctx, x, base, ht, u){
    const w = ht * .3, T = ht > 60 * u ? 7 : 5, top = base - ht, foot = base - ht * .1, st = (foot - top) / T, Ou = [], In = [];
    for (let k = 1; k <= T; k++){ const y = top + st * k, ww = w * k / T; Ou.push([ww, y]); In.push([ww * .38, y - st * .28]); }
    ctx.moveTo(x, top);
    for (let k = 0; k < T; k++){ ctx.lineTo(x + Ou[k][0], Ou[k][1]); if (k < T - 1) ctx.lineTo(x + In[k][0], In[k][1]); }
    ctx.lineTo(x + 1.6 * u, foot); ctx.lineTo(x + 1.6 * u, base + 3 * u); ctx.lineTo(x - 1.6 * u, base + 3 * u); ctx.lineTo(x - 1.6 * u, foot);
    for (let k = T - 1; k >= 0; k--){ if (k < T - 1) ctx.lineTo(x - In[k][0], In[k][1]); ctx.lineTo(x - Ou[k][0], Ou[k][1]); }
    ctx.closePath();
  }
  function treeline(ctx, W, H, u, dark){
    const r = rng(41), ph = Array.from({ length: 6 }, () => r() * 6.283), sc = Math.min(1, Math.max(.55, H / u / 900));
    ctx.fillStyle = dark ? "#03111a" : "#b6c7d6"; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8 * u; x += 8 * u){ const t = x / W; ctx.lineTo(x, H - H * sc * (.1 + .045 * Math.sin(t * 3.1 + ph[0]) + .028 * Math.sin(t * 8.3 + ph[1]) + .01 * Math.sin(t * 21 + ph[2]))); }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark ? "#00050a" : "#8da2b6"; ctx.beginPath();
    const s = Math.min(120 * u, Math.max(28 * u, H * .1)), ground = H - Math.max(5 * u, H * .022);
    for (let x = -10 * u; x < W + 10 * u;){
      const t = x / W, dense = .5 + .5 * Math.sin(t * 6.1 + ph[3]) * Math.sin(t * 2.3 + ph[4]);
      if (dense < .2){ x += s * .45; continue; }
      pine(ctx, x, ground + r() * 3 * u, s * (.4 + .6 * r()) * (.5 + .5 * dense), u);
      x += s * (.1 + r() * .28);
    }
    ctx.rect(0, ground, W, H - ground); ctx.fill();
  }

  /* -- Ocean -- */
  const shafts = set => (ctx, W, H, u, dark) => {
    const r = rng(17), O = off(W, H), o = O.getContext("2d"), ox = W * .56, oy = -H * .3, L = (H - oy) * 1.25, c = dark ? "160,226,255" : "255,255,255";
    for (let k = 0; k < 20; k++){
      const ang = Math.max(-.6, Math.min(.6, gauss(r) * .24)), wid = .006 + r() * r() * .035, a = (.3 + r() * .7) * (dark ? .26 : .7);
      if (k % 2 !== set) continue;
      const g = o.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${c},${a.toFixed(3)})`); g.addColorStop(.4, `rgba(${c},${(a * .45).toFixed(3)})`); g.addColorStop(1, `rgba(${c},0)`);
      o.fillStyle = g; o.beginPath(); o.moveTo(ox, oy);
      o.lineTo(ox + Math.sin(ang - wid) * L, oy + Math.cos(ang - wid) * L); o.lineTo(ox + Math.sin(ang + wid) * L, oy + Math.cos(ang + wid) * L); o.closePath(); o.fill();
    }
    soft(ctx, O, 9 * u, 1);
  };
  function surface(ctx, W, H, u, dark){
    const r = rng(5), O = off(W, H), o = O.getContext("2d"), c = dark ? "175,232,255" : "255,255,255", band = Math.min(H * .16, 150 * u);
    const g = o.createLinearGradient(0, 0, 0, band); g.addColorStop(0, `rgba(${c},${dark ? .22 : .7})`); g.addColorStop(1, `rgba(${c},0)`); o.fillStyle = g; o.fillRect(0, 0, W, band);
    for (let k = 0; k < 150; k++){
      const y = band * .55 * Math.pow(r(), 1.6), w = W * (.01 + r() * .05), x = r() * (W + w) - w, hh = Math.max(.4 * u, (.6 + r() * 1.2) * u * (1 - y / band));
      o.fillStyle = `rgba(${c},${((dark ? .1 : .3) + r() * (dark ? .22 : .45)).toFixed(3)})`; o.beginPath(); o.ellipse(x + w / 2, y, w / 2, hh, 0, 0, 6.283); o.fill();
    }
    soft(ctx, O, 1.1 * u, 1);
  }

  /* -- Galaxy -- */
  function starfield(ctx, W, H, u, dark){
    const r = rng(91), n = Math.round(W * H / (u * u) / (dark ? 1250 : 3000));
    const cols = dark ? ["255,255,255", "255,255,255", "255,255,255", "190,212,255", "255,232,200", "255,205,222"] : ["60,46,130", "80,60,160", "40,70,150"];
    for (let i = 0; i < n; i++){
      const m = r() ** 3, s = (.5 + m * 1.6) * u, a = Math.min(1, (dark ? .22 : .2) + r() * (dark ? .62 : .35) * (.4 + m)), x = r() * W, y = r() * H;
      ctx.fillStyle = `rgba(${cols[(r() * cols.length) | 0]},${a.toFixed(3)})`;
      if (s < 1.3 * u) ctx.fillRect(x, y, s, s);
      else { ctx.beginPath(); ctx.arc(x, y, s / 2, 0, 6.283); ctx.fill();
        if (dark){ ctx.fillStyle = `rgba(200,220,255,${(a * .16).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, s * 1.9, 0, 6.283); ctx.fill(); } }
    }
    /* Other galaxies, very far away: small smudges. */
    for (let i = 0; i < 4; i++){
      const x = r() * W, y = r() * H, s = (5 + r() * 9) * u; ctx.save(); ctx.translate(x, y); ctx.rotate(r() * 3.14); ctx.scale(1, .35 + r() * .4);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, dark ? "rgba(255,240,225,.5)" : "rgba(70,50,140,.3)"); g.addColorStop(1, dark ? "rgba(255,240,225,0)" : "rgba(70,50,140,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s, 0, 6.283); ctx.fill(); ctx.restore();
    }
  }
  /* A two-armed spiral on a logarithmic curve, tilted so it is seen at a slant:
     a warm core, blue-white arms with the odd pink knot, dark lanes of dust
     along the inside of each arm, and a faint halo. */
  function galaxy(ctx, W, H, u, dark){
    const S = Math.min(W, H), r = rng(2024), c = S / 2, R = S * .44, phi = -.6, k = .4, cp = Math.cos(phi), sp = Math.sin(phi);
    const P = (x, y, kk = k) => [c + x * cp - y * kk * sp, c + x * sp + y * kk * cp];
    const O = off(S, S), o = O.getContext("2d"); if (dark) o.globalCompositeOperation = "lighter";
    const area = (S / u / 1300) ** 2, N = n => Math.max(Math.round(n * .05), Math.round(n * area)), pick = a => a[(r() * a.length) | 0], A = dark ? 1 : .9;
    const C = dark ? { bulge: ["#fff3dc", "#ffe0b0", "#ffd49c"], disk: ["#f3efff", "#dde6ff"], arm: ["#cfe0ff", "#cfe0ff", "#cfe0ff", "#ffffff", "#a9c6ff"], knot: "#ff86c4" }
                   : { bulge: ["#b4652e", "#c47a40"], disk: ["#7a6fc0"], arm: ["#4b3fb0", "#4b3fb0", "#3459c9", "#5a48c8"], knot: "#c2387f" };
    const dot = (x, y, s, a, col) => { o.globalAlpha = a; o.fillStyle = col; o.fillRect(x - s / 2, y - s / 2, s, s); };
    for (let i = 0, n = N(10000); i < n; i++){ const rr = Math.min(R * 1.05, -Math.log(1 - r() * .985) * R * .3), th = r() * 6.283, [x, y] = P(rr * Math.cos(th), rr * Math.sin(th)); dot(x, y, (.6 + r() * .6) * u, (.12 + r() * .3) * A, pick(C.disk)); }
    /* Broad, loose arms: about one turn each, widening as they go out. */
    const b = .34, r0 = R * .12;
    for (let arm = 0; arm < 2; arm++) for (let i = 0, n = N(9000); i < n; i++){
      const t = r() ** .85, rr = r0 + (R - r0) * t + gauss(r) * R * (.03 + .07 * t), th = arm * Math.PI + Math.log(Math.max(r0, rr) / r0) / b + gauss(r) * (.14 + .1 * t);
      const [x, y] = P(rr * Math.cos(th), rr * Math.sin(th)), knot = r() < .015;
      dot(x, y, (knot ? 1.5 + r() : .55 + r() * .7) * u, (knot ? .7 : (.12 + r() * .48) * (1 - .5 * t)) * A, knot ? C.knot : pick(C.arm));
    }
    for (let i = 0, n = N(3800); i < n; i++){ const [x, y] = P(gauss(r) * R * .075, gauss(r) * R * .075, .72); dot(x, y, (.6 + r() * .6) * u, (.3 + r() * .6) * A, pick(C.bulge)); }
    o.globalAlpha = 1; o.save(); o.translate(c, c); o.rotate(phi); o.scale(1, .62);
    const core = o.createRadialGradient(0, 0, 0, 0, 0, R * .5);
    (dark ? [[0, "rgba(255,250,240,.82)"], [.05, "rgba(255,232,190,.62)"], [.16, "rgba(255,205,155,.28)"], [.4, "rgba(255,185,150,.1)"], [1, "rgba(255,185,150,0)"]]
          : [[0, "rgba(255,140,60,.55)"], [.08, "rgba(240,130,70,.35)"], [.3, "rgba(200,110,120,.1)"], [1, "rgba(200,110,120,0)"]]).forEach(([s, col]) => core.addColorStop(s, col));
    o.fillStyle = core; o.fillRect(-R * .5, -R * .5, R, R); o.restore();
    o.globalCompositeOperation = "destination-out";
    for (let arm = 0; arm < 2; arm++) for (let i = 0, n = N(4500); i < n; i++){
      const t = .02 + r() * .72, rr = r0 + (R - r0) * t + gauss(r) * R * .02, th = arm * Math.PI + Math.log(Math.max(r0 * .6, rr) / r0) / b - .3 + gauss(r) * .06;
      const [x, y] = P(rr * Math.cos(th), rr * Math.sin(th)), s = (2 + r() * 4) * u; o.globalAlpha = .08 + r() * .12; o.fillRect(x - s / 2, y - s / 2, s, s);
    }
    ctx.save(); ctx.translate(c, c); ctx.rotate(phi); ctx.scale(1, k * 1.15);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.15);
    halo.addColorStop(0, dark ? "rgba(190,180,255,.16)" : "rgba(110,90,200,.12)"); halo.addColorStop(.5, dark ? "rgba(150,160,255,.06)" : "rgba(110,90,200,.05)"); halo.addColorStop(1, "rgba(150,160,255,0)");
    ctx.fillStyle = halo; ctx.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4); ctx.restore();
    const op = dark ? "lighter" : "source-over";
    soft(ctx, O, S * .02, dark ? .9 : .4, op);
    soft(ctx, O, S * .0022, dark ? .9 : .85, op);
    soft(ctx, O, 0, dark ? .55 : .7, op);
  }

  const PAINT = {
    aurora: [auroraLayer(true), auroraLayer(false), treeline],
    ocean: [shafts(0), shafts(1), surface],
    galaxy: [starfield, galaxy, null]
  };
  let last = null;
  function clear(){ $$(".bg .cv").forEach(cv => { cv.width = 1; cv.height = 1; }); last = null; }
  /* Paints the current scene, unless it is already painted at about this size. */
  function paint(){
    const el = document.documentElement, key = el.dataset.bg, dark = el.dataset.theme === "dark", layers = PAINT[key];
    if (!layers){ if (last) clear(); return; }
    /* Layout sizes, not drawn ones: a layer in mid-sway is skewed and scaled. */
    const bg = $(".bg"), w = bg.offsetWidth, h = bg.offsetHeight;
    if (!w || !h) return;
    if (last && last.key === key && last.dark === dark && Math.abs(last.w - w) < 48 && Math.abs(last.h - h) < 140) return;
    const q = Math.min(1.5, (window.devicePixelRatio || 1) * zoomNow());
    $$(".bg .cv").forEach((cv, i) => {
      const f = layers[i]; if (!f){ cv.width = 1; cv.height = 1; return; }
      const cw = cv.offsetWidth, ch = cv.offsetHeight, uq = key === "galaxy" && i === 1 ? Math.min(q, 1.2) : q;
      if (!cw || !ch) return;
      cv.width = Math.min(3200, Math.round(cw * uq)); cv.height = Math.min(3200, Math.round(ch * uq));
      f(cv.getContext("2d"), cv.width, cv.height, cv.width / cw, dark);
    });
    last = { key, dark, w, h };
  }
  /* The small pictures in Settings: each scene painted once, small and dark. */
  function previews(){
    const st = document.documentElement.style;
    Object.keys(PAINT).forEach(key => {
      if (st.getPropertyValue("--pv-" + key)) return;
      const W = 240, H = 150, u = 2, cv = off(W, H), ctx = cv.getContext("2d");
      if (key === "galaxy"){ starfield(ctx, W, H, u, true); const G = off(W * 1.25, W * 1.25); galaxy(G.getContext("2d"), G.width, G.height, u, true); ctx.drawImage(G, W * .66 - G.width / 2, H * .42 - G.height / 2); }
      else PAINT[key].forEach(f => f && f(ctx, W, H, u, true));
      let url = ""; try{ url = cv.toDataURL("image/webp", .86); }catch(e){}
      if (url) st.setProperty("--pv-" + key, `url("${url}")`);
    });
  }
  return { paint, previews };
})();


/* Background choices: [key, name, what it is, the picture on its tile]. The
   drawn scenes put their own small painting over the sky colour. */
const BGS = [
  ["plain", "Plain", "Just the page colour.", "var(--bg)"],
  ["glass", "Glass", "A soft wallpaper under cards of frosted glass.", "linear-gradient(rgba(255,255,255,.4), rgba(255,255,255,.4)), linear-gradient(135deg, #64D2FF, #BF5AF2 55%, #FF9F0A)"],
  ["glow", "Glow", "Your accent colour, breathing over a fine grid.", "radial-gradient(circle at 70% 0%, var(--accent), transparent 72%), #0b0b14"],
  ["aurora", "Aurora", "The northern lights, rippling over a line of pines.", "var(--pv-aurora, none) center / cover no-repeat, linear-gradient(180deg, #01040b, #03202a 60%, #0a3934 85%)"],
  ["ocean", "Ocean", "Just under the surface, where the light comes down in shafts.", "var(--pv-ocean, none) center / cover no-repeat, linear-gradient(180deg, #0b6496, #052f56 55%, #010a17)"],
  ["dusk", "Dusk", "A sunset: a warm sun low on the horizon.", "radial-gradient(ellipse 90% 60% at 50% 110%, #ffb86a, #ff6e5a 40%, transparent 72%), linear-gradient(180deg, #120a2a, #47183d)"],
  ["galaxy", "Galaxy", "A spiral galaxy at a slant, like Andromeda, with falling stars.", "var(--pv-galaxy, none) center / cover no-repeat, radial-gradient(ellipse at 70% 40%, #0e0b24, #020208)"]
];
/* Hide amounts: the lens. Every figure on the page is blurred by the
   stylesheet. The few nearest the pointer instead borrow one of a small set of
   SVG filters, which blur the same way outside a soft circle around the
   pointer and leave the inside sharp, so only what is under the pointer can be
   read. A figure is handed a filter only once the circle reaches it, so the
   change from one to the other never shows. On a phone a touch opens the
   circle where the finger is, and it closes a moment after the finger lifts. */
const Lens = (() => {
  const NS = "http://www.w3.org/2000/svg", POOL = 12, R0 = 104;
  let R = R0;
  const SEL = ":is(.num:not(input):not(:has(.num)), .day-h span):not(.side-foot *, .tip *), .chart text.val, .lim input, .bs input.num";
  const DOT = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><radialGradient id="g"><stop offset=".56" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><circle cx="1" cy="1" r="1" fill="url(#g)"/></svg>');
  const size = new WeakMap(), lit = new Map();
  let defs = null, slots = [], list = null, x = -1e5, y = -1e5, pend = 0, on = false, linger = 0;
  const mo = new MutationObserver(() => { list = null; kick(); });
  function build(){
    if (defs) return;
    defs = document.createElementNS(NS, "svg");
    defs.setAttribute("aria-hidden", "true"); defs.setAttribute("focusable", "false");
    defs.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    defs.innerHTML = Array.from({ length: POOL }, (_, i) => `<filter id="pv-l${i}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
      `<feMorphology in="SourceGraphic" operator="dilate" radius="0" result="d"/><feGaussianBlur in="d" stdDeviation="1" result="b"/>` +
      `<feColorMatrix in="b" type="saturate" values="1.2" result="bs"/><feImage href="${DOT}" preserveAspectRatio="none" result="m"/>` +
      `<feComposite in="SourceGraphic" in2="m" operator="in" result="c"/><feComposite in="bs" in2="m" operator="out" result="o"/>` +
      `<feMerge><feMergeNode in="o"/><feMergeNode in="c"/></feMerge></filter>`).join("");
    document.body.appendChild(defs);
    slots = [...defs.querySelectorAll("filter")].map(f => ({ f, id: f.id, d: f.querySelector("feMorphology"), b: f.querySelector("feGaussianBlur"), m: f.querySelector("feImage"), el: null }));
  }
  const plain = el => el.matches(".chart text.val, .lim input, .bs input.num");
  function drop(el){ const slot = lit.get(el); if (slot) slot.el = null; el.style.removeProperty("filter"); el.classList.remove("pv-lit"); lit.delete(el); }
  function flush(){
    pend = 0;
    if (!on){ [...lit.keys()].forEach(drop); return; }
    if (!list) list = [...document.querySelectorAll(SEL)];
    const near = [], modal = document.querySelector("dialog:modal");
    if (x > -1e4) for (const el of list){
      if (!el.isConnected || (modal && !el.closest("dialog[open]"))) continue;
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = dx * dx + dy * dy;
      if (d < R * R) near.push([d, el, r]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const keep = new Set(near.filter(n => plain(n[1])).map(n => n[1]).concat(near.filter(n => !plain(n[1])).slice(0, POOL).map(n => n[1])));
    [...lit.keys()].forEach(el => { if (!keep.has(el) || !el.isConnected) drop(el); });
    const z = zoomNow();
    near.forEach(([, el, r]) => {
      if (!keep.has(el)) return;
      el.classList.add("pv-lit");
      if (plain(el)){ lit.set(el, null); return; }
      let slot = lit.get(el);
      if (!slot){ slot = slots.find(s => !s.el); if (!slot) return; slot.el = el; lit.set(el, slot); }
      let fs = size.get(el); if (!fs){ fs = parseFloat(getComputedStyle(el).fontSize) || 16; size.set(el, fs); }
      const s = fs * .18, w = r.width / z, h = r.height / z, rr = R / z;
      slot.f.setAttribute("x", (-4 * s).toFixed(1)); slot.f.setAttribute("y", (-4 * s).toFixed(1));
      slot.f.setAttribute("width", (w + 8 * s).toFixed(1)); slot.f.setAttribute("height", (h + 8 * s).toFixed(1));
      slot.d.setAttribute("radius", (fs * .03).toFixed(2)); slot.b.setAttribute("stdDeviation", s.toFixed(2));
      slot.m.setAttribute("x", ((x - r.left) / z - rr).toFixed(1)); slot.m.setAttribute("y", ((y - r.top) / z - rr).toFixed(1));
      slot.m.setAttribute("width", (2 * rr).toFixed(1)); slot.m.setAttribute("height", (2 * rr).toFixed(1));
      const want = `url("#${slot.id}")`; if (el.style.filter !== want) el.style.filter = want;
    });
  }
  /* One pass a frame at most. The timer stands in when frames are not being drawn. */
  function kick(){ if (pend || !on) return; pend = 1; const go = () => { if (pend) flush(); }; requestAnimationFrame(go); setTimeout(go, 48); }
  const at = (nx, ny) => { x = nx; y = ny; kick(); }, away = () => at(-1e5, -1e5);
  const onEye = ev => ev.target && ev.target.closest && ev.target.closest(".eye");
  addEventListener("pointermove", ev => { if (!on) return; clearTimeout(linger); onEye(ev) ? away() : at(ev.clientX, ev.clientY); }, { passive: true });
  addEventListener("pointerdown", ev => { if (!on || ev.pointerType !== "touch") return; clearTimeout(linger); onEye(ev) ? away() : at(ev.clientX, ev.clientY); }, { passive: true });
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, ev => { if (!on || ev.pointerType !== "touch") return; clearTimeout(linger); linger = setTimeout(away, 1400); }, { passive: true }));
  document.documentElement.addEventListener("mouseleave", away);
  addEventListener("scroll", kick, { passive: true, capture: true });
  /* On a phone, holding the eye shows every figure until it is let go. */
  let press = 0, peeked = false;
  const unpeek = () => { clearTimeout(press); if (peeked){ document.documentElement.classList.remove("pv-peek"); setTimeout(() => { peeked = false; }, 400); } };
  addEventListener("pointerdown", ev => { if (!on || ev.pointerType === "mouse" || !onEye(ev)) return; peeked = false; clearTimeout(press);
    press = setTimeout(() => { peeked = true; document.documentElement.classList.add("pv-peek"); }, 420); }, { passive: true });
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, unpeek, { passive: true }));
  /* The press that peeked must not also show the amounts for good. */
  document.addEventListener("click", ev => { if (peeked && ev.target.closest && ev.target.closest(".eye")){ peeked = false; ev.stopPropagation(); ev.preventDefault(); } }, true);
  return { grow(v){ const r = v ? R0 * 1.7 : R0; if (r !== R){ R = r; kick(); } }, sync(){

    const want = !!S.settings.privacy; if (want === on) return; on = want;
    if (on){ build(); list = null; mo.observe(document.body, { childList: true, subtree: true }); kick(); }
    else { mo.disconnect(); clearTimeout(linger); [...lit.keys()].forEach(drop); }
  } };
})();
