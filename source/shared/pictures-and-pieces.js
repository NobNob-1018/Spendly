/* =============================================================================
   5. PICTURES - icons and charts, drawn here.
   ============================================================================= */
const PATH = {
  overview:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
  tx:'<path d="M4 6h16M4 12h16M4 18h10"/>',
  accounts:'<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18M15.500 15h2.500"/>',
  loans:'<path d="M7 8h12l-3-3M17 16H5l3 3"/>',
  budgets:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/>',
  reports:'<path d="M5 20V11M11 20V4M17 20v-7M3 20h18"/>',
  settings:'<path d="M4 7h9M19 7h1M4 17h3M13 17h7"/><circle cx="16" cy="7" r="2.500"/><circle cx="10" cy="17" r="2.500"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
  search:'<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4-4"/>',
  edit:'<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  download:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', upload:'<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>',
  check:'<path d="M5 12.500l4.500 4.500L19 7.500"/>', chevron:'<path d="M9 6l6 6-6 6"/>',
  swap:'<path d="M4 8h14l-3-3M20 16H6l3 3"/>', undo:'<path d="M9 7H4V2M4 7c2-2.600 5-4 8-4a9 9 0 1 1-8.500 12"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5"/>',
  moon:'<path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/>',
  bank:'<path d="M3 10l9-6 9 6M5 10v8M9.500 10v8M14.500 10v8M19 10v8M3 20h18"/>',
  cash:'<rect x="2.500" y="6.500" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.600"/>',
  phone:'<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18h2"/>',
  growth:'<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  inbox:'<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  sync:'<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5"/>',
  more:'<circle cx="5" cy="12" r="1.500" fill="currentColor"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/><circle cx="19" cy="12" r="1.500" fill="currentColor"/>'
};
Object.assign(PATH, {
  rates:'<circle cx="9" cy="9" r="5.500"/><path d="M14.900 9.900A5.500 5.500 0 1 1 9.900 14.900"/>',
  predict:'<path d="M3 17l4-4.500 3.500 3 4.500-5"/><path d="M15 10.500l6-4.500M15 10.500l6 1.500M15 10.500l6 7" stroke-dasharray="1 3"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.700v.01"/>',
  calc:'<rect x="5" y="3" width="14" height="18" rx="2.500"/><path d="M8.500 7.500h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 15.500h.01M12 15.500h.01M15.500 15.500h.01"/>',
  bell:'<path d="M6 16v-5a6 6 0 1 1 12 0v5l1.6 2.2H4.4L6 16zM10 20.6a2.1 2.1 0 0 0 4 0"/>',
  history:'<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 3.5V8H8M12 7.5V12l3 2"/>',
  redo:'<path d="M15 7h5V2M20 7c-2-2.600-5-4-8-4a9 9 0 1 0 8.500 12"/>',
  back:'<path d="M15 6l-6 6 6 6"/>',
  camera:'<path d="M4 8h3.200l1.600-2.500h6.400L16.800 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.200" r="3.300"/>',
  clip:'<path d="M19.500 11.500l-7.800 7.800a4.600 4.600 0 0 1-6.500-6.500l8.300-8.300a3.100 3.100 0 0 1 4.400 4.400l-8.200 8.200a1.500 1.500 0 0 1-2.200-2.200l7.400-7.300"/>',
  file:'<path d="M6.500 3h7.500l4.500 4.500V21h-12zM14 3v4.500h4.500"/>',
  table:'<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M3.500 9.500h17M3.500 14.500h17M9.500 9.500v10"/>',
  image:'<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><circle cx="8.700" cy="9.500" r="1.500"/><path d="M4 17l5-4.500 3.500 3 3.500-3.500 4.500 4"/>',
  bills:'<path d="M5.500 3.500h13v17l-2.200-1.500-2.150 1.500-2.150-1.500-2.150 1.500-2.150-1.500-2.200 1.500z"/><path d="M9 8.500h6M9 12.500h6"/>',
  calendar:'<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
  split:'<path d="M12 21v-7.500L5.500 7M12 13.500L18.500 7M5 11.500V6.500h5M19 11.500V6.500h-5"/>',
  item:'<path d="M3.500 12.200V4.500a1 1 0 0 1 1-1h7.700l8.300 8.300a1 1 0 0 1 0 1.400l-7.300 7.300a1 1 0 0 1-1.400 0z"/><circle cx="8.200" cy="8.200" r="1.400"/>'
});

const icon = (n, s = 16) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATH[n] || ""}</svg>`;

function niceScale(max){
  if (max <= 0) return { max: 100, step: 25 };
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  return { max: Math.ceil(max / step) * step, step };
}
const tipAttr = (title, lines) => `data-tip="${esc([title].concat(lines.map(l => l.join("\u001f"))).join("\u001e"))}"`;

/* Money in beside money out, month by month. */
/* Type inside a drawing shrinks with it. So a drawing is made as wide as the
   card it goes in, and a 12px label is 12px on the screen. `share` is the part
   of the page the card takes while the window is wider than `below`. */
const plotW = (share, below) => { const vw = document.documentElement.clientWidth / zoomNow(), wide = !phone(), split = innerWidth > below; /* as the media queries count it, scrollbar included */
  const page = Math.min(1160, vw - (wide ? 264 : 0)) - (vw > 1180 ? 80 : wide ? 56 : 32);
  return Math.round(Math.max(280, Math.min(720, (page - (split ? 20 : 0)) * (split ? share : 1) - (wide ? 40 : 32)))); };
function chartCashflow(rows, o = {}){
  const W = o.w || 660, H = W < 420 ? 210 : 236, L = 54, R = 8, T = 12, B = 26, pw = W - L - R, ph = H - T - B;
  const skip = W < 500 && rows.length > 8 ? 2 : 1;
  const sc = niceScale(Math.max(1, ...rows.map(r => Math.max(r.inc, r.exp))));
  const y = v => T + ph - (v / sc.max) * ph, bw = pw / Math.max(1, rows.length), w = Math.min(14, bw * .26);
  let g = "";
  for (let v = 0; v <= sc.max + 1; v += sc.step)
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis val" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`;
  rows.forEach((r, i) => {
    const x = L + i * bw, cx = x + bw / 2;
    g += `<g class="col"${r.ym ? ` data-act="drill-month" data-key="${r.ym}"` : ""} ${tipAttr(r.label, [["Money in", money(r.inc)], ["Money out", money(r.exp)], ["Net", money(r.inc - r.exp, { plus:true })]])}>` +
      `<rect class="hit" x="${x}" y="${T}" width="${bw}" height="${ph}" rx="6"/>` +
      `<rect class="bar-in" x="${cx - w - 2}" y="${y(r.inc)}" width="${w}" height="${Math.max(0, T + ph - y(r.inc))}" rx="3"/>` +
      `<rect class="bar-out" x="${cx + 2}" y="${y(r.exp)}" width="${w}" height="${Math.max(0, T + ph - y(r.exp))}" rx="3"/>` +
      ((rows.length - 1 - i) % skip ? "" : `<text class="axis" x="${cx}" y="${H - 7}" text-anchor="middle">${esc(r.short)}</text>`) + "</g>";
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Money in and out by month">${g}</svg>`;
}

/* One line over time, on a scale that includes zero only when the data does. */
function chartArea(points, o = {}){
  const W = o.w || 660, H = o.h || (W < 420 ? 210 : 236), L = o.bare ? 0 : 54, R = o.bare ? 0 : 8, T = o.bare ? 6 : 12, B = o.bare ? 2 : 26;
  if (points.length < 2) return "";
  const vals = points.map(p => p.v); let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi){ lo -= 100; hi += 100; }
  const padv = (hi - lo) * .12; lo -= padv; hi += padv;
  const pw = W - L - R, ph = H - T - B;
  const x = i => L + (i / (points.length - 1)) * pw, y = v => T + ph - ((v - lo) / (hi - lo)) * ph;
  const d = points.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ");
  const id = "g" + Math.random().toString(36).slice(2, 7);
  let g = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--c, var(--accent-ink));stop-opacity:.2"/><stop offset="1" style="stop-color:var(--c, var(--accent-ink));stop-opacity:0"/></linearGradient></defs>`;
  if (!o.bare){
    for (let k = 0; k <= 4; k++){ const v = lo + (hi - lo) * k / 4;
      g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis val" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`; }
    const every = Math.ceil(points.length / (W < 500 ? 4 : 6));
    points.forEach((p, i) => { if (i % every === 0 || i === points.length - 1)
      g += `<text class="axis" x="${x(i)}" y="${H - 7}" text-anchor="${i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}">${esc(p.short)}</text>`; });
  }
  if (o.base) g += `<line class="base" x1="${L}" x2="${W - R}" y1="${y(points[0].v).toFixed(1)}" y2="${y(points[0].v).toFixed(1)}"/>`;
  g += `<path d="${d} L${x(points.length - 1).toFixed(1)} ${T + ph} L${x(0).toFixed(1)} ${T + ph} Z" fill="url(#${id})"/><path class="line" d="${d}"/>`;
  if (!o.bare || o.tips){
    const cw = pw / (points.length - 1);
    points.forEach((p, i) => { g += `<g class="col" ${tipAttr(p.label, [[o.name || "Value", money(p.v)]])}><rect class="hit" x="${Math.max(L, x(i) - cw / 2)}" y="${T}" width="${Math.min(W - R, x(i) + cw / 2) - Math.max(L, x(i) - cw / 2)}" height="${ph}"/></g>`; });
    if (!o.bare) g += `<circle class="dot" cx="${x(points.length - 1)}" cy="${y(points[points.length - 1].v)}" r="4"/>`;
  }
  return `<svg class="chart ${o.cls || ""}" viewBox="0 0 ${W} ${H}" ${o.tone || o.color ? 'style="--c:' + (o.color || "var(--" + o.tone + ")") + '"' : ""} ${o.bare ? 'preserveAspectRatio="none"' : ""} role="img" aria-label="${esc(o.name || "Trend")}">${g}</svg>`;
}

/* =============================================================================
   6. SHARED PIECES
   ============================================================================= */
const panel = (title, body, o = {}) =>
  `<section class="panel ${o.cls || ""}"><header class="panel-h"><h2>${title}</h2>${o.aside ? `<div class="aside">${o.aside}</div>` : ""}</header><div class="panel-b ${o.flush ? "flush" : ""}">${body}</div></section>`;
const empty = (ic, title, text, action) =>
  `<div class="empty">${icon(ic, 26)}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action || ""}</div>`;
function delta(cur, prev, o = {}){
  if (!prev) return "";
  const d = (cur - prev) / Math.abs(prev) * 100, up = d >= 0, good = o.invert ? !up : up;
  /* No change is not good news or bad news, so it is not coloured as either. */
  if (Math.abs(d) < 0.05) return `<span class="delta muted">no change</span>`;
  return `<span class="delta ${good ? "pos" : "neg"}">${up ? "+" : "−"}${Math.abs(d) >= 1000 ? "999" : Math.abs(d).toFixed(1)}%</span>`;
}
function amountCell(t, cat){
  const v = signedAmount(t), part = amountIn(t, cat);
  /* Under one category, a split entry shows that category's part, and what it is part of. */
  if (part !== t.amount) return `<span class="amt">${fig(-part)}<small class="of">of <span class="num">${money(t.amount)}</span></small></span>`;
  if (t.kind === "transfer") return `<span class="amt muted">${fig(t.amount)}</span>`;
  return `<span class="amt ${v > 0 ? "pos" : ""}">${fig(v, { plus:true })}</span>`;
}
const options = (list, sel, o = {}) => (o.blank != null ? `<option value="">${esc(o.blank)}</option>` : "") +
  list.map(x => `<option value="${esc(x[0])}" ${x[0] === sel ? "selected" : ""}>${esc(x[1])}</option>`).join("");
const accountOptions = (sel, o = {}) => options(S.accounts.filter(a => !a.archived || a.id === sel).map(a => [a.id, a.name]), sel, o);

/* Toasts stack, the newest in front and the older ones peeking out above it.
   Pointing at the stack fans it out and holds every timer; a toast can be
   swiped away. An Undo toast shows how long is left to press it. The stack is
   made on first use, so a toast asked for early in loading still works. */
function makeToasts(){
  const host = $("#toasts"), list = [];
  let open = false;
  function layout(){
    if (!host) return;
    const n = list.length, fh = n ? list[n - 1].h : 0;
    let y = 0;
    for (let i = n - 1; i >= 0; i--){ const t = list[i], k = n - 1 - i;
      t.el.style.setProperty("--k", String(Math.min(k, 3))); t.el.style.setProperty("--y", -y + "px"); t.el.style.setProperty("--fh", fh + "px");
      t.el.classList.toggle("behind", k > 0); t.el.classList.toggle("hid", k > 2); y += t.h + 8; }
    host.style.height = (open ? Math.max(0, y - 8) : fh + Math.min(2, Math.max(0, n - 1)) * 10) + "px";
    if (!n && open){ open = false; host.classList.remove("open"); }
  }
  function run(t){ clearTimeout(t.timer); t.at = performance.now(); t.el.classList.remove("held"); t.timer = setTimeout(() => drop(t), Math.max(400, t.left)); }
  function hold(t){ clearTimeout(t.timer); if (t.at) t.left -= performance.now() - t.at; t.at = 0; t.el.classList.add("held"); }
  function drop(t, now){ const i = list.indexOf(t); if (i < 0) return; list.splice(i, 1); clearTimeout(t.timer);
    t.el.classList.add("out"); t.el.inert = true; setTimeout(() => t.el.remove(), now ? 0 : 260); layout(); }
  function setOpen(v){ if (v === open) return; open = v; host.classList.toggle("open", v); list.forEach(v ? hold : run); layout(); }
  function drag(t){
    const el = t.el; let on = false, x0 = 0, y0 = 0, dx = 0, dy = 0, t0 = 0;
    el.addEventListener("pointerdown", ev => { if (ev.target.closest("button")) return; on = true; x0 = ev.clientX; y0 = ev.clientY; dx = dy = 0; t0 = performance.now(); el.classList.add("drag"); hold(t); try{ el.setPointerCapture(ev.pointerId); }catch(e){} });
    el.addEventListener("pointermove", ev => { if (!on) return; const z = zoomNow(); dx = ev.clientX - x0; dy = Math.max(0, ev.clientY - y0);
      el.style.translate = (dx / z).toFixed(1) + "px " + (dy / z).toFixed(1) + "px"; el.style.opacity = String(1 - Math.min(.7, Math.max(Math.abs(dx), dy) / 220)); });
    const end = () => { if (!on) return; on = false; el.classList.remove("drag");
      const far = Math.max(Math.abs(dx), dy), v = far / Math.max(1, performance.now() - t0);
      if (Math.abs(dx) > 70 || dy > 40 || (v > .6 && far > 16)){ el.style.translate = dy > Math.abs(dx) ? "0 120%" : Math.sign(dx) * 120 + "% 0"; el.style.opacity = "0"; drop(t); }
      else { el.style.translate = ""; el.style.opacity = ""; if (!open) run(t); } };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  }
  if (host){
    host.addEventListener("pointerenter", ev => { if (ev.pointerType === "mouse") setOpen(true); });
    host.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") setOpen(false); });
    /* Without a pointer to hover, a tap on the stack fans it out. */
    host.addEventListener("click", ev => { if (!ev.target.closest("button") && matchMedia("(hover:none)").matches) setOpen(!open); });
  }
  return { add(text, o = {}){
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast" + (o.tone ? " " + o.tone : "");
    el.innerHTML = `<span>${esc(text)}</span>${o.undo ? `<button type="button" ${typeof o.undo === "function" ? "" : 'data-act="undo"'}>Undo</button><i class="life" aria-hidden="true"></i>` : ""}`;
    const t = { el, left: o.ms || (o.undo ? 6000 : 3200), at: 0, timer: 0, h: 0 };
    if (o.undo) el.style.setProperty("--life", t.left + "ms");
    if (typeof o.undo === "function") el.querySelector("button").addEventListener("click", () => { drop(t); o.undo(); });
    host.appendChild(el); t.h = el.offsetHeight || 44; list.push(t);
    while (list.length > 4) drop(list[0], true);
    layout(); if (open) hold(t); else run(t); drag(t);
  } };
}
function toast(text, o = {}){ (toast.stack || (toast.stack = makeToasts())).add(text, o); }
