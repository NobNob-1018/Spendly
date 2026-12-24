const go = r => { if (Hist.popping) return void setTimeout(() => go(r), 40);
  const url = "#/" + r + (r === "transactions" ? txQuery() : ""); if (location.hash !== url) location.hash = url; else render(); };
/* The period list, with a single month at the top while one is chosen. */
const periodList = () => { const p = S.settings.period, list = Object.entries(PERIODS); return /^[mwy]:/.test(p) ? [[p, range(p).label]].concat(list) : list; };
const setPeriod = v => { if (v === S.settings.period) return; ui.morph = "period"; setSetting("period", v); };
const monthPeriod = ym => ym === today().slice(0, 7) ? "this-month" : "m:" + ym;
/* A budget's own week, month or year, as a period the other pages can show. */
const budPeriod = (every, s) => every === "week" ? "w:" + s : every === "year" ? "y:" + s.slice(0, 4) : monthPeriod(s.slice(0, 7));
/* [ goes back: an earlier month, or a wider period. ] comes forward. */
function stepPeriod(d){
  const p = S.settings.period;
  if (/^m:/.test(p)){ const m = addMonths(p.slice(2), d); if (m > today().slice(0, 7)) return toast("That month has not happened yet."); return setPeriod(monthPeriod(m)); }
  if (/^[wy]:/.test(p)){ const every = p[0] === "w" ? "week" : "year", s = budStep(every, every === "week" ? weekOf(p.slice(2)) : p.slice(2) + "-01-01", d); if (s > today()) return toast("That " + every + " has not happened yet."); return setPeriod(budPeriod(every, s)); }
  const keys = Object.keys(PERIODS), i = Math.max(0, keys.indexOf(p)), n = keys[Math.max(0, Math.min(keys.length - 1, i - d))];
  if (n !== p) setPeriod(n); else toast(d < 0 ? "That is the widest period." : "That is the latest period.");
}
/* A figure is a way in: it opens the entries it adds up. The page it was
   opened from is remembered, with its period and how far down it was, for the
   chip that goes back. */
function drill(f, o = {}){
  if (ui.route !== "transactions") ui.from = { route: ui.route, y: window.scrollY, hash: location.hash, period: S.settings.period };
  catchUp(); if (o.period && o.period !== S.settings.period){ S.settings.period = o.period; save(); }
  ui.f = { q: "", kind: "all", account: "", category: "", ...f }; $("#q").value = ui.f.q; ui.page = 1; ui.sel.clear(); bump();
  go("transactions");
}

/* Accents: a fill that carries white text, and a text colour for each theme,
   every one of them AA on its ground. Red and green are left out: here they
   mean money out and money in. */
const ACCENTS = {
  blue:     { name: "Blue",     fill: "#0071E3", ink: ["#0066CC", "#409CFF"] },
  indigo:   { name: "Indigo",   fill: "#5856D6", ink: ["#4F4CCB", "#A09EFF"] },
  purple:   { name: "Purple",   fill: "#8944C8", ink: ["#7A36B8", "#D4A0FF"] },
  pink:     { name: "Pink",     fill: "#D1255F", ink: ["#BD1F55", "#FF85B2"] },
  orange:   { name: "Orange",   fill: "#C04F00", ink: ["#A84500", "#FFA552"] },
  teal:     { name: "Teal",     fill: "#00777A", ink: ["#006A6C", "#4FD1D4"] },
  graphite: { name: "Graphite", fill: "#48484A", ink: ["#3A3A3C", "#D1D1D6"] }
};
const SWITCHES = ["borders", "contrast", "focus", "labels", "underline", "stripes", "targets", "cents", "privacy"];
const LOOK = { accent: "blue", bg: "plain", cardAlpha: 100, edges: "none", corners: "round", textSize: 100, density: "comfortable" };
function applyTheme(){
  const s = S.settings, el = document.documentElement, st = el.style, t = s.theme;
  const dark = t === "dark" || (t !== "light" && !matchMedia("(prefers-color-scheme: light)").matches);
  el.dataset.theme = dark ? "dark" : "light";
  el.dataset.density = ["compact", "roomy"].includes(s.density) ? s.density : "comfortable";
  /* Only the accent's three colours are set here; the stylesheet picks the
     right one for each theme, so a theme change never needs this to run. */
  const a = ACCENTS[s.accent] || ACCENTS.blue;
  st.setProperty("--a-fill", a.fill); st.setProperty("--a-ink-l", a.ink[0]); st.setProperty("--a-ink-d", a.ink[1]);
  st.setProperty("--zoom", String([90, 100, 110, 120].includes(+s.textSize) ? +s.textSize / 100 : 1));
  const alpha = Math.max(50, Math.min(100, +s.cardAlpha || 100));
  st.setProperty("--panel-a", String(alpha)); el.dataset.glass = alpha < 100 ? "on" : "off";
  el.dataset.bg = ["glass", "glow", "aurora", "ocean", "dusk", "galaxy"].includes(s.bg) ? s.bg : "plain";
  el.dataset.edges = ["line", "shadow"].includes(s.edges) ? s.edges : "none";
  el.dataset.corners = ["soft", "square"].includes(s.corners) ? s.corners : "round";
  el.dataset.motion = ["reduce", "full"].includes(s.motion) ? s.motion : "system";
  SWITCHES.forEach(k => { el.dataset[k] = s[k] ? "on" : "off"; });
  Lens.sync();
  /* A drawn background is painted for the theme just applied. */
  try{ Scene.paint(); }catch(e){}
}
const zoomNow = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--zoom")) || 1;
/* A preference is not a change to the books, so it does not go on the undo stack.
   The control that was pressed keeps the focus through the repaint. */
function setSetting(k, v){
  const a = document.activeElement, keep = a && a.dataset && a.dataset.act ? `[data-act="${a.dataset.act}"]${a.dataset.pref ? `[data-pref="${a.dataset.pref}"]` : ""}${a.dataset.key ? `[data-key="${a.dataset.key}"]` : ""}` : null;
  const apply = () => { catchUp(); S.settings[k] = v; save(); bump(); applyTheme(); render();
    const n = keep && $("#view " + keep); if (n) n.focus({ preventScroll: true }); };
  /* A change of theme, accent or background cross-fades rather than snapping. */
  if (["theme", "accent", "bg"].includes(k) && document.startViewTransition && !reduceMotion() && !document.hidden){
    /* If frames are not being drawn the fade cannot start; the change is
       still made within a quarter of a second. A fade cut short is not an error. */
    const t = document.startViewTransition(apply); [t.ready, t.finished, t.updateCallbackDone].forEach(p => p && p.catch(() => {}));
    setTimeout(() => { try{ t.skipTransition(); }catch(e){} }, 250); }
  else apply();
}
