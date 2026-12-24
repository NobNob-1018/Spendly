/* =============================================================================
   1. SMALL TOOLS
   ============================================================================= */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const uid = p => p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad2 = n => String(n).padStart(2, "0");

const iso = d => d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
const today = () => iso(new Date());
const parse = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d || 1); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (ym, n) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + "-" + pad2(d.getMonth() + 1); };
const monthEnd = ym => { const [y, m] = ym.split("-").map(Number); return iso(new Date(y, m, 0)); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fmtDate = (s, long) => { const d = parse(s); return MON[d.getMonth()] + " " + d.getDate() + (long || d.getFullYear() !== new Date().getFullYear() ? ", " + d.getFullYear() : ""); };
const fmtMonth = ym => { const [y, m] = ym.split("-").map(Number); return MON[m - 1] + " " + y; };
const dayName = s => { const t = today(); return s === t ? "Today" : s === addDays(t, -1) ? "Yesterday" : fmtDate(s); };

/* =============================================================================
   2. MONEY - integer minor units, always.
   A balance is a sum of thousands of amounts; in floating point that sum drifts
   by a centavo and then two reports disagree. Every amount in this file is an
   integer number of cents, and only the two functions below ever cross over.
   ============================================================================= */
const SYMBOL = { PHP:"₱", USD:"$", EUR:"€", GBP:"£", JPY:"¥", SGD:"S$", AUD:"A$", CAD:"C$", INR:"₹", KRW:"₩" };
const sym = () => SYMBOL[S.settings.currency] || (S.settings.currency + " ");
const toCents = v => { const n = parseFloat(String(v).replace(/,/g, "").replace(/[^\d.\-]/g, "")); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
const fromCents = c => (c / 100).toFixed(2);
const parts = c => { const a = Math.abs(Math.round(c)); return { whole: Math.floor(a / 100).toLocaleString("en-US"), frac: pad2(a % 100) }; };
const signOf = (c, plus) => c < 0 ? "−" : (plus && c > 0 ? "+" : "");
const money = (c, o = {}) => { const p = parts(c); return signOf(c, o.plus) + sym() + p.whole + (o.round ? "" : "." + p.frac); };
const fig = (c, o = {}) => { const p = parts(c); return `<span class="num">${signOf(c, o.plus)}${sym()}${p.whole}<span class="cents">.${p.frac}</span></span>`; };
/* Figures that changed because of something done here count to their new
   value. A page being opened, or a figure seen for the first time, does not
   count: it is simply there. */
const figc = (key, c, o = {}) => fig(c, o).replace('<span class="num">', `<span class="num" data-count="${esc(key)}" data-v="${Math.round(c)}"${o.plus ? ' data-plus="1"' : ""}>`);
const counted = new Map();
let countNext = false;
const reduceMotion = () => S.settings.motion === "reduce" || (S.settings.motion !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches);
function countUp(){
  const go = countNext && !document.hidden && !reduceMotion(); countNext = false;
  $$("[data-count]").forEach(el => { const k = el.dataset.count, to = +el.dataset.v, from = counted.get(k); counted.set(k, to);
    if (go && from !== undefined && from !== to) roll(el, from, to); });
}
function roll(el, from, to){
  const t0 = performance.now(), dur = 620, plus = el.dataset.plus === "1", ease = x => 1 - Math.pow(1 - x, 4);
  const paint = v => { const p = parts(v); el.innerHTML = `${signOf(v, plus)}${sym()}${p.whole}<span class="cents">.${p.frac}</span>`; };
  let raf = 0;
  const step = now => { const x = Math.min(1, (now - t0) / dur); paint(Math.round(from + (to - from) * ease(x))); if (x < 1) raf = requestAnimationFrame(step); };
  paint(from); raf = requestAnimationFrame(step);
  /* If frames stop (a hidden window), the true figure is still the one left showing. */
  setTimeout(() => { cancelAnimationFrame(raf); paint(to); }, dur + 150);
}
const compact = c => { const v = Math.abs(c) / 100, s = c < 0 ? "−" : "";
  const f = (n, u) => s + sym() + n.toFixed(n >= 100 ? 0 : 1).replace(/\.0$/, "") + u;
  return v >= 1e9 ? f(v / 1e9, "B") : v >= 1e6 ? f(v / 1e6, "M") : v >= 1e3 ? f(v / 1e3, "k") : s + sym() + Math.round(v); };
