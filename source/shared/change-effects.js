/* ---- motion that explains a change ----
   Rows that stay glide to where they now are, rows that arrive fade up, rows
   that leave fade where they were. A new page of entries comes in from the
   side it was asked for. A new period moves the hero line and the spending
   bar from the old values to the new, and its figures cross-fade. A loan
   paid off folds out of its tab, and the tab counts roll over. */
const linePts = d => { const n = (d || "").match(/-?\d+(?:\.\d+)?/g) || [], out = []; for (let i = 0; i + 1 < n.length; i += 2) out.push([+n[i], +n[i + 1]]); return out; };
const Fx = (() => {
  const E = "cubic-bezier(.23,1,.32,1)";
  const seen = b => b.height > 0 && b.bottom > -60 && b.top < innerHeight + 60;
  function grab(sel, key){ const m = new Map(); $$(sel).forEach(el => { const k = key(el), b = el.getBoundingClientRect(); if (k && seen(b)) m.set(k, { el, b }); }); return m; }
  const rowKey = el => el.dataset.id, cardKey = el => { const b = el.querySelector('[data-act="loan-sheet"]'); return b ? b.dataset.id : ""; };
  function ghost(list, o){
    if (!list.length) return;
    const z = zoomNow(), layer = document.createElement("div"); layer.className = "ghosts"; layer.setAttribute("aria-hidden", "true");
    list.forEach(({ el, b }) => {
      [el, ...el.querySelectorAll("*")].forEach(n => ["id", "data-act", "data-row", "data-id", "data-count", "tabindex"].forEach(a => n.removeAttribute(a)));
      el.classList.remove("landed", "enter");
      Object.assign(el.style, { position: "fixed", left: b.left / z + "px", top: b.top / z + "px", width: b.width / z + "px", height: b.height / z + "px", margin: "0", transform: "none", animation: "none" });
      layer.appendChild(el);
      el.animate(o.fold ? [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(10px) scale(.94)" }] : [{ opacity: .85 }, { opacity: 0 }],
        { duration: o.fold ? 300 : 150, delay: o.delay || 0, easing: o.fold ? "cubic-bezier(.4,0,1,1)" : "linear", fill: "both" }); });
    document.body.appendChild(layer); setTimeout(() => layer.remove(), (o.delay || 0) + (o.fold ? 380 : 240));
  }
  function flip(before, sel, key, o = {}){
    const z = zoomNow(), here = new Set(), fresh = [];
    $$(sel).forEach(el => { const k = key(el); here.add(k); const b = el.getBoundingClientRect(); if (!seen(b)) return;
      const was = before.get(k); if (!was){ fresh.push(el); return; }
      const dx = (was.b.left - b.left) / z, dy = (was.b.top - b.top) / z;
      if (Math.abs(dx) + Math.abs(dy) > .5) el.animate([{ transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` }, { transform: "none" }], { duration: 300, delay: o.delay || 0, easing: E, fill: "backwards" }); });
    if (o.fresh) fresh.slice(0, 12).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: (o.delay || 0) + 60 + Math.min(i, 8) * 14, easing: E, fill: "backwards" }));
    ghost([...before].filter(([k]) => !here.has(k)).slice(0, 12).map(([, v]) => v), o);
  }
  /* Two lines with different numbers of points are each read at 48 even steps, so one can become the other. */
  function resample(p, n){ const out = [], x0 = p[0][0], x1 = p[p.length - 1][0]; let j = 0;
    for (let i = 0; i < n; i++){ const x = x0 + (x1 - x0) * i / (n - 1); while (j < p.length - 2 && p[j + 1][0] < x) j++;
      const a = p[j], b = p[Math.min(j + 1, p.length - 1)], t = b[0] === a[0] ? 0 : Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); out.push([x, a[1] + (b[1] - a[1]) * t]); }
    return out; }
  const dOf = p => p.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join(" ");
  function hero(){ const line = $("#view .hero-chart path.line"); if (!line) return null; const fill = line.previousElementSibling; return { d: line.getAttribute("d"), fd: fill ? fill.getAttribute("d") || "" : "" }; }
  function moveLine(old){
    const line = $("#view .hero-chart path.line"); if (!old || !line) return;
    const fill = line.previousElementSibling, d = line.getAttribute("d"), a = linePts(old.d), b = linePts(d); if (a.length < 2 || b.length < 2) return;
    const A = dOf(resample(a, 48)), B = dOf(resample(b, 48)), tA = old.fd.slice(old.d.length), tB = fill ? (fill.getAttribute("d") || "").slice(d.length) : "";
    try{ line.animate([{ d: `path("${A}")` }, { d: `path("${B}")` }], { duration: 380, easing: E });
      if (fill && tA && tB) fill.animate([{ d: `path("${A + tA}")` }, { d: `path("${B + tB}")` }], { duration: 380, easing: E }); }catch(e){}
  }
  const split = () => new Map($$("#view .split > i[data-k]").map(i => [i.dataset.k, parseFloat(i.style.flexGrow) || 0]));
  function moveSplit(old){ if (!old || !old.size) return;
    $$("#view .split > i[data-k]").forEach(i => { const to = parseFloat(i.style.flexGrow) || 0, from = old.get(i.dataset.k) || 0; if (from !== to) i.animate([{ flexGrow: from }, { flexGrow: to }], { duration: 380, easing: E }); }); }
  /* Containers, never the figures: a figure's own blur is what hides it. */
  const fadeFigures = () => $$("#view :is(.hero-v, .hero-s, .kpi .v, .kpi .s, .split-list)").forEach(el => el.animate([{ opacity: .2, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }], { duration: 220, easing: E }));
  const counts = () => new Map($$("#view .tabs a").map(a => [a.getAttribute("href"), (a.querySelector(".count") || {}).textContent]));
  function rollCounts(old, delay){ $$("#view .tabs a").forEach(a => { const c = a.querySelector(".count"), was = old.get(a.getAttribute("href")); if (!c || was == null || was === c.textContent) return;
    c.animate([{ transform: "translateY(60%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, delay: delay + 140, easing: E, fill: "backwards" }); }); }
  return {
    before(){
      const m = ui.morph, settled = ui.settled && ui.settled.length;
      if ((!m && !settled) || reduceMotion() || document.hidden) return null;
      const c = { m };
      if (ui.route === "transactions" && (m === "flip" || m === "period")) c.rows = grab("#view [data-row]", rowKey);
      if (ui.route === "overview" && m === "period"){ c.hero = hero(); c.split = split(); }
      if (ui.route === "loans" && settled){ c.cards = grab("#view .loan, #view .cx-item", cardKey); c.counts = counts(); }
      return c;
    },
    after(c){
      const m = ui.morph; ui.morph = ""; ui.settled = null;
      if (!c) return;
      if (m === "next" || m === "prev"){ const body = $("#view .tx-body"); if (body) body.animate([{ opacity: 0, transform: `translateX(${m === "next" ? 28 : -28}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: E }); }
      if (c.rows) flip(c.rows, "#view [data-row]", rowKey, { fresh: true });
      if (c.hero) moveLine(c.hero);
      if (c.split) moveSplit(c.split);
      if (m === "period") fadeFigures();
      /* Behind a closing sheet the fold waits for it to go. */
      if (c.cards){ const wait = dlg.open ? 440 : 0; flip(c.cards, "#view .loan, #view .cx-item", cardKey, { fold: true, delay: wait }); rollCounts(c.counts, wait); }
    }
  };
})();
/* Hiding amounts sweeps across the page from the left and the eye draws
   itself, so the change reads as one movement rather than a blink. */
function privacyFx(){
  if (reduceMotion() || document.hidden) return;
  const on = !!S.settings.privacy, w = innerWidth, E = "cubic-bezier(.23,1,.32,1)";
  $$(".eye svg :is(path, circle)").forEach(p => { p.setAttribute("pathLength", "1"); p.style.strokeDasharray = "1";
    const a = p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 300, easing: E }); const f = () => { p.style.strokeDasharray = ""; }; a.finished.then(f, f); setTimeout(f, 360); });
  let n = 0;
  for (const el of $$(":is(.num:not(input):not(:has(.num)), .day-h span):not(.side-foot *, .tip *)")){
    const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue; if (++n > 160) break;
    const b = "blur(" + ((parseFloat(getComputedStyle(el).fontSize) || 16) * .18).toFixed(2) + "px) saturate(1.2)", z = "blur(0px) saturate(1)";
    el.animate([{ filter: on ? z : b }, { filter: on ? b : z }], { duration: 200, delay: Math.round(Math.max(0, Math.min(1, r.left / w)) * 100), easing: E, fill: "backwards" });
  }
}
/* A day's heading stays at the top while its entries pass under it, and only
   then takes a frosted backing. */
function stuckHeads(){
  /* On a phone a message goes above the bill splitter's bar of people, not over it. */
  const d = $("#view .bs-dk"), m = $("#toasts"); if (m){ const r = d && d.getBoundingClientRect(); m.classList.toggle("up", !!r && r.top < innerHeight - 70 && r.bottom > innerHeight - 160); }

  const hs = $$("#view .day-h"); if (!hs.length) return;
  const top = (parseFloat(getComputedStyle(hs[0]).top) || 0) * zoomNow();
  hs.forEach(h => { const r = h.getBoundingClientRect(), s = h.parentElement.getBoundingClientRect();
    h.classList.toggle("stuck", r.top <= top + 1 && s.top < top - 1 && s.bottom > r.bottom + 2); });
}
/* A long list gets a rail at the right edge, marked with its months. Drag along
   it to move through the list; the month under the pointer is shown. */
const Scrub = (() => {
  const rail = document.createElement("div"); rail.id = "scrub"; rail.setAttribute("aria-hidden", "true");
  rail.innerHTML = '<div class="sc-marks"></div><span class="sc-thumb"></span><span class="sc-tip"></span>'; document.body.appendChild(rail);
  let marks = [], drag = false, idle = 0;
  const maxY = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  function pos(){
    if (!rail.classList.contains("on")) return;
    const f = Math.max(0, Math.min(1, window.scrollY / maxY())); rail.style.setProperty("--f", f.toFixed(4));
    const cur = marks.filter(k => k.f <= f + .002).pop() || marks[0]; rail.querySelector(".sc-tip").textContent = cur ? fmtMonth(cur.ym) : "";
    rail.classList.add("live"); clearTimeout(idle); if (!drag) idle = setTimeout(() => rail.classList.remove("live"), 1100);
  }
  function build(){
    const days = ui.route === "transactions" && ui.sort.key === "date" ? $$("#view .day[data-date]") : [];
    const long = days.length > 6 && document.documentElement.scrollHeight > innerHeight * 2.2;
    rail.classList.toggle("on", long); if (!long){ marks = []; return; }
    const m = maxY(), top = window.scrollY, got = new Set(), yr = today().slice(0, 4); marks = [];
    days.forEach(d => { const ym = d.dataset.date.slice(0, 7); if (got.has(ym)) return; got.add(ym);
      marks.push({ ym, f: Math.max(0, Math.min(1, (d.getBoundingClientRect().top + top - 90) / m)) }); });
    rail.querySelector(".sc-marks").innerHTML = marks.map(k => `<i style="top:${(k.f * 100).toFixed(2)}%"><span>${MON[+k.ym.slice(5) - 1]}${k.ym.slice(0, 4) !== yr ? " ’" + k.ym.slice(2, 4) : ""}</span></i>`).join("");
    pos(); rail.classList.remove("live");
  }
  function to(ev){ const r = rail.getBoundingClientRect(), f = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)); window.scrollTo(0, f * maxY()); pos(); }
  rail.addEventListener("pointerdown", ev => { drag = true; rail.classList.add("drag"); try{ rail.setPointerCapture(ev.pointerId); }catch(e){} to(ev); ev.preventDefault(); });
  rail.addEventListener("pointermove", ev => { if (drag) to(ev); });
  const up = () => { if (!drag) return; drag = false; rail.classList.remove("drag"); pos(); };
  rail.addEventListener("pointerup", up); rail.addEventListener("pointercancel", up);
  addEventListener("scroll", pos, { passive: true });
  return { build };
})();
/* A line chart follows the pointer: a hairline, and a dot on the day under it.
   Its value is in the tooltip, as before. */
document.addEventListener("pointermove", ev => {
  const box = ev.pointerType === "mouse" && ev.target.closest ? ev.target.closest(".acct-spark, .hero-chart") : null;
  document.querySelectorAll(".scrub").forEach(s => { if (s.parentElement !== box) s.remove(); });
  if (!box) return;
  const svg = box.querySelector("svg.chart"), line = svg && svg.querySelector("path.line"); if (!line) return;
  const p = linePts(line.getAttribute("d")); if (p.length < 2) return;
  const vb = svg.viewBox.baseVal, r = svg.getBoundingClientRect(), o = box.getBoundingClientRect(), z = zoomNow();
  const fx = (ev.clientX - r.left) / r.width * vb.width; let best = p[0]; for (const q of p) if (Math.abs(q[0] - fx) < Math.abs(best[0] - fx)) best = q;
  let s = box.querySelector(".scrub");
  if (!s){ s = document.createElement("span"); s.className = "scrub"; s.setAttribute("aria-hidden", "true"); s.innerHTML = "<i></i><b></b>"; box.appendChild(s); s.style.setProperty("--dot", getComputedStyle(line).stroke); }
  s.style.setProperty("--x", ((r.left - o.left + best[0] / vb.width * r.width) / z).toFixed(1) + "px");
  s.style.setProperty("--y", ((r.top - o.top + best[1] / vb.height * r.height) / z).toFixed(1) + "px");
}, { passive: true });
document.documentElement.addEventListener("mouseleave", () => document.querySelectorAll(".scrub").forEach(s => s.remove()));
