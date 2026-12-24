/* ---- predictions ----
   Bitcoin and Ether, a tab each, in US dollars: how far it has moved over an
   hour to a year; the last 90 days as daily candles, then three or six months
   of predicted ones inside their ranges; how the forecast is made and how often it
   has been right; and the usual signals.
   - The price now and its moves: CoinGecko, every two minutes while the page
     is open (and the price in your own currency beside it).
   - Daily candles, about eight years of them: Binance's public market-data
     service, or Coinbase's when Binance cannot be reached. Both the candles
     and the forecast come from them, so one is never drawn without the other.
     Only when neither answers does CoinGecko's last year stand in, as closes.
   Nothing about you is sent. The figures, the forecasts and the record of how
   each forecast turned out are kept on this device. */
const PRED_KEY = "opus.generated.predict";
const PRED_TABS = [["bitcoin", "Bitcoin", 0], ["ether", "Ether", 1]];
/* (highs and lows are kept for the last four years and a bit: the predicted candles take theirs from any stretch in them) */
const PRED_H = 184, PRED_PAST = 90, PRED_KEEP = 3000, PRED_BARS = 1600;
const MOVES = ["1 hour", "24 hours", "7 days", "14 days", "30 days", "1 year"];
/* The ranges checked as their day comes: a week, a month, three and six months. */
const PRED_CHECK = [[7, "1 week"], [30, "1 month"], [91, "3 months"], [181, "6 months"]];
const plusMonths = (s, k) => { const [y, m, d] = s.split("-").map(Number), t = new Date(y, m - 1 + k, 1), last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); return iso(new Date(t.getFullYear(), t.getMonth(), Math.min(d, last))); };
/* The step of 1, 2 or 5 nearest to raw: a short label ($46k) then always says exactly where its line is. */
const niceStep = raw => { const m = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / m; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * m; };
/* The chart takes the whole width of the page, so it is drawn that wide (see plotW). */
const predW = () => { const vw = document.documentElement.clientWidth / zoomNow(), wide = !phone();
  const page = Math.min(1160, vw - (wide ? 264 : 0)) - (vw > 1180 ? 80 : wide ? 56 : 32);
  return Math.round(Math.max(280, Math.min(1080, page - (wide ? 40 : 32)))); };
/* Dollars: whole dollars from $1,000, cents below it; a short form for axes and ranges. */
const usd = v => "$" + v.toLocaleString("en-US", v >= 1000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdS = v => v >= 1e5 ? "$" + Math.round(v / 1e3) + "k" : v >= 1e4 ? "$" + (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : "$" + Math.round(v).toLocaleString("en-US");
const utcDay = t => new Date(t).toISOString().slice(0, 10);

/* The live record: every day's forecast, checked once its day has come. Records
   with neither p nor r are from an older method; they stay on disk, unread.
   list: [{ d: the close it started from, c: that close, p: { 7: where the predicted candles were by then, as a log distance, … }, s: { 7: the 80% range, … } }] */
function scoreTrack(list, h){
  const last = addDays(h.from, h.c.length - 1), at = d => { const i = daysBetween(h.from, d); return i >= 0 && i < h.c.length ? h.c[i] : null; }, kept = (list || []).filter(t => (t.p || t.r) && t.c > 0);
  const row = (label, k, of, score, say) => { let n = 0, sum = 0, next = null;
    kept.forEach(t => { const v = t[of] && t[of][k]; if (v == null) return; const due = addDays(t.d, k); if (due > last){ if (!next || due < next) next = due; return; } const c = at(due); if (!c) return; n++; sum += score(v, c / t.c); });
    return { label, n, says: n ? say(sum, n) : "—", next }; };
  return PRED_CHECK.map(([k, label]) => row("Predicted candles, after " + label, k, "p", (v, m) => Math.abs(Math.exp(v) / m - 1), (s, n) => "off by " + (s / n * 100).toFixed(1) + "%"))
    .concat(PRED_CHECK.map(([k, label]) => row("80% range, " + label, k, "s", (v, m) => Math.abs(Math.log(m)) <= v ? 1 : 0, (s, n) => "held " + s + " of " + n)));
}

/* The forecast runs in a background worker made from the same code, so the page
   never waits on it. Where a worker cannot start, it runs here, after a pause. */
const Brain = (() => {
  let w = null, tried = false, seq = 0; const wait = new Map();
  function worker(){
    if (tried) return w; tried = true;
    try{
      const src = `const Model = (${ModelFactory.toString()})();\nonmessage = e => { const d = e.data; let out = null, err = ""; try{ out = Model.run(d.closes, d.h, d.early, d.back); }catch(x){ err = String(x && x.message || x); } postMessage({ id: d.id, out, err }); };`;
      w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
      w.onmessage = e => { const p = wait.get(e.data.id); if (!p) return; wait.delete(e.data.id); if (e.data.err) p.no(new Error(e.data.err)); else p.ok(e.data.out); };
      w.onerror = ev => { if (ev.preventDefault) ev.preventDefault(); const all = [...wait.values()]; wait.clear(); w = null; all.forEach(p => p.here()); };
    }catch(e){ w = null; }
    return w;
  }
  const run = (closes, h, early, back) => new Promise((ok, no) => {
    const here = () => setTimeout(() => { try{ ok(Model.run(closes, h, early, back)); }catch(e){ no(e); } }, 40);
    const k = worker(); if (!k) return here();
    const id = ++seq; wait.set(id, { ok, no, here }); k.postMessage({ id, closes, h, early, back });
  });
  return { run };
})();

/* The chart: the past as candles (several days to a candle when a day would be
   too thin to see), a line where only closes are known; then, in a shaded area
   past Today, the 50% and 80% ranges and the predicted candles, which go on from
   the price now. Prices on the right, as on a trading screen.
   o: { bars, P0, fc: { r80, r50, near } or null, days, path: [{ o, h, l, c }, one for each day ahead], w, label } */
function candleChart(o){
  const W = o.w, Hh = W < 500 ? 260 : 330, L = 8, R = 58, T = 30, B = 28, pw = W - L - R, ph = Hh - T - B;
  const bars = o.bars, n = bars.length, fc = o.fc, F = fc ? Math.min(o.days, fc.r80.length) : 0, N = n + (F || o.days), P0 = o.P0, path = F ? (o.path || []).slice(0, F) : [];
  const dx = pw / N, x = i => L + (i + .5) * dx, tx = L + n * dx, hi = (k, j) => P0 * Math.exp(fc[k][j]), lo = (k, j) => P0 * Math.exp(-fc[k][j]), f1 = v => v.toFixed(1);
  const k = Math.max(1, Math.ceil(4 / dx)), days = Array.from({ length: F }, (_, j) => j);
  /* candles of k days, the last one ending today */
  const groups = [];
  for (let b = n - 1; b >= 0; b -= k){ const a = Math.max(0, b - k + 1), seg = bars.slice(a, b + 1).filter(r => r.c != null); if (!seg.length) continue;
    const full = seg.every(r => r.o != null);
    groups.unshift({ a, b, d0: bars[a].d, d1: bars[b].d, o: full ? seg[0].o : null, c: seg[seg.length - 1].c, h: full ? Math.max(...seg.map(r => r.h)) : null, l: full ? Math.min(...seg.map(r => r.l)) : null, live: b === n - 1 && bars[b].live }); }
  const candles = groups.length && groups.every(g => g.o != null);
  /* the predicted ones, of k days too, the first starting tomorrow */
  const pred = []; for (let a = 0; a < path.length; a += k){ const seg = path.slice(a, a + k); pred.push({ a: n + a, b: n + a + seg.length - 1, o: seg[0].o, c: seg[seg.length - 1].c, h: Math.max(...seg.map(r => r.h)), l: Math.min(...seg.map(r => r.l)) }); }
  const vals = [P0]; pred.forEach(c => vals.push(c.h, c.l)); groups.forEach(g => vals.push(candles ? g.h : g.c, candles ? g.l : g.c)); if (F) vals.push(hi("r80", F - 1), lo("r80", F - 1));
  let v0 = Math.min(...vals), v1 = Math.max(...vals); const pad = (v1 - v0) * .06 || v1 * .05; v0 = Math.max(0, v0 - pad); v1 += pad;
  const y = v => T + ph - (v - v0) / (v1 - v0) * ph, step = niceStep((v1 - v0) / 5);
  let g = `<rect class="fut-bg" x="${f1(tx)}" y="${T - 6}" width="${f1(W - R - tx)}" height="${f1(ph + 6)}"/>`;
  for (let v = Math.ceil(v0 / step) * step; v <= v1; v += step)
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text class="axis" x="${W - R + 8}" y="${f1(y(v) + 4)}">${usdS(v)}</text>`;
  /* the first of each month along the bottom */
  const dayAt = i => i < n ? bars[i].d : addDays(bars[n - 1].d, i - n + 1);
  for (let i = 0; i < N; i++){ const d = dayAt(i); if (d.slice(8) !== "01") continue; const xi = x(i); if (xi < L + 16 || xi > W - R - 16) continue;
    g += `<text class="axis" x="${f1(xi)}" y="${Hh - 8}" text-anchor="middle">${MON[+d.slice(5, 7) - 1]}${d.slice(5, 7) === "01" ? " ’" + d.slice(2, 4) : ""}</text>`; }
  /* the ranges, from the price now: 8 in 10 outcomes, and 5 in 10 darker inside them */
  if (F){ const start = `M${f1(tx)} ${f1(y(P0))}`, edge = (f, key, rev) => { const p = days.map(j => `L${f1(x(n + j))} ${f1(y(f(key, j)))}`); return (rev ? p.reverse() : p).join(""); };
    const band = (cls, key) => `<path class="fan ${cls}" d="${start}${edge(hi, key)}${edge(lo, key, 1)}Z"/>`;
    g += band("f80", "r80") + band("f50", "r50"); }

  g += `<line class="now" x1="${f1(tx)}" x2="${f1(tx)}" y1="${T - 6}" y2="${T + ph}"/><text class="now-l" x="${f1(tx - 6)}" y="${T - 12}" text-anchor="end">Today</text><text class="now-l fc-l" x="${f1(tx + 6)}" y="${T - 12}">Forecast</text>`;
  /* the past */
  const candle = (c, cls) => { const cx = (x(c.a) + x(c.b)) / 2, bw = Math.max(1.5, (c.b - c.a + 1) * dx * .66), top = y(Math.max(c.o, c.c)), bot = y(Math.min(c.o, c.c));
    g += `<g class="${cls}"><line class="wick" x1="${f1(cx)}" x2="${f1(cx)}" y1="${f1(y(c.h))}" y2="${f1(top)}"/><line class="wick" x1="${f1(cx)}" x2="${f1(cx)}" y1="${f1(bot)}" y2="${f1(y(c.l))}"/><rect class="body" x="${f1(cx - bw / 2)}" y="${f1(top)}" width="${f1(bw)}" height="${f1(Math.max(1, bot - top))}"/></g>`; };
  const way = c => c.c >= c.o ? "up" : "dn"; pred.forEach(c => candle(c, "pcdl " + way(c)));
  if (candles) groups.forEach(c => candle(c, "cdl " + way(c)));
  else g += `<path class="line" d="${groups.map((c, i) => (i ? "L" : "M") + f1((x(c.a) + x(c.b)) / 2) + " " + f1(y(c.c))).join(" ")}"/>`;
  /* where the 80% range ends, written once */
  if (F) [[hi("r80", F - 1), -6], [lo("r80", F - 1), 15]].forEach(([v, off]) => { g += `<text class="end-l" x="${f1(W - R - 4)}" y="${f1(y(v) + off)}" text-anchor="end">${esc(usdS(v))}</text>`; });
  /* a column for each candle and each day ahead, for the tooltip */
  const chg = (a, b) => (b >= a ? "▲ " : "▼ ") + Math.abs((b / a - 1) * 100).toFixed(2) + "%", span = (key, j) => usdS(lo(key, j)) + "\u2009–\u2009" + usdS(hi(key, j));
  groups.forEach(c => { const x0 = Math.max(L, x(c.a) - dx / 2), x1 = Math.min(tx, x(c.b) + dx / 2), when = c.a === c.b ? fmtDate(c.d0, true) : fmtDate(c.d0) + " – " + fmtDate(c.d1, true);
    const lines = candles ? [["Open", usd(c.o)], ["High", usd(c.h)], ["Low", usd(c.l)], [c.live ? "Now" : "Close", usd(c.c)], ["Change", chg(c.o, c.c)]] : [["Close", usd(c.c)]];
    g += `<g class="col" ${tipAttr(when + (c.live ? " · so far" : ""), lines)}><rect class="hit" x="${f1(x0)}" y="${T}" width="${f1(x1 - x0)}" height="${ph}"/></g>`; });
  days.forEach(j => { const x0 = Math.max(tx, x(n + j) - dx / 2), x1 = Math.min(W - R, x(n + j) + dx / 2);
    g += `<g class="col" ${tipAttr(fmtDate(dayAt(n + j), true) + " · forecast", [...(path[j] ? [["Predicted close", usd(path[j].c)], ["Predicted low to high", usdS(path[j].l) + "\u2009–\u2009" + usdS(path[j].h)]] : []), ["80% range", span("r80", j)], ["50% range", span("r50", j)], ["Chance of being within 10%", Math.round(fc.near[j] * 100) + "%"]])}><rect class="hit" x="${f1(x0)}" y="${T}" width="${f1(x1 - x0)}" height="${ph}"/></g>`; });
  g += `<circle class="dot" cx="${f1(tx)}" cy="${f1(y(P0))}" r="4.5"/>`;
  return { svg: `<svg class="chart cdl-chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(o.label)}">${g}</svg>`, k, candles };
}

const Predict = (() => {
  const blank = b => ({ base: b || "", market: null, hist: null, fits: {}, track: {}, deep: {} });
  let data = blank(), raw, busy = false, errs = {}; const working = new Set();
  const read = () => { let r = null; try{ r = localStorage.getItem(PRED_KEY); }catch(e){} if (r === raw) return; raw = r;
    try{ data = Object.assign(blank(), JSON.parse(r || "null") || {}); }catch(e){ data = blank(); }
    /* the first version kept its history in pesos, under other names */
    delete data.long; delete data.year; if (!data.track) data.track = {}; if (!data.fits) data.fits = {}; if (!data.deep) data.deep = {}; };
  const write = () => { try{ raw = JSON.stringify(data); localStorage.setItem(PRED_KEY, raw); }catch(e){} };
  const base = homeCur, get = url => getJson(url, 12000), stale = isStale;
  const r2 = v => v == null ? null : Math.round(v * 100) / 100;
  /* Daily candles, as { d, o, h, l, c }: the finished days, and today's so far. */
  async function binance(sy, pages, limit){
    const rows = [], now = Date.now(); let live = null, end = "";
    for (let p = 0; p < pages; p++){ const page = await get(`https://data-api.binance.vision/api/v3/klines?symbol=${sy}USDT&interval=1d&limit=${limit}${end}`);
      if (!Array.isArray(page) || !page.length) break;
      page.forEach(k => { const r = { d: utcDay(k[0]), o: +k[1], h: +k[2], l: +k[3], c: +k[4] }; if (k[6] < now) rows.push(r); else if (!live || r.d > live.d) live = r; });
      if (page.length < limit) break; end = "&endTime=" + (page[0][0] - 1); }
    return { src: "Binance", rows, live };
  }
  async function coinbase(sy, pages){
    const rows = [], now = Date.now(); let live = null;
    for (let p = 0; p < pages; p++){ const e = now - p * 300 * 864e5, s = e - 300 * 864e5;
      const page = await get(`https://api.exchange.coinbase.com/products/${sy}-USD/candles?granularity=86400&start=${new Date(s).toISOString()}&end=${new Date(e).toISOString()}`);
      if (!Array.isArray(page) || !page.length) break;
      /* Coinbase's order: time, low, high, open, close */
      page.forEach(k => { const t = k[0] * 1000, r = { d: utcDay(t), o: +k[3], h: +k[2], l: +k[1], c: +k[4] }; if (t + 864e5 <= now) rows.push(r); else if (!live || r.d > live.d) live = r; }); }
    return { src: "Coinbase", rows, live };
  }
  async function gecko(id){
    const j = await get(`https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=365&interval=daily`), rows = [];
    /* a price at midnight (UTC) is the close of the day before; the price now is not a close */
    (j.prices || []).forEach(([t, p]) => { if (t % 864e5 === 0 && p > 0) rows.push({ d: utcDay(t - 864e5), o: null, h: null, l: null, c: p }); });
    return { src: "CoinGecko", rows, live: null };
  }
  /* All of it the first time and once a week; otherwise the last few days, from the same place. */
  async function history(id, sy, whole, src){
    const tries = whole ? [() => binance(sy, 3, 1000), () => coinbase(sy, 10), () => gecko(id)]
      : src === "Coinbase" ? [() => coinbase(sy, 1)] : src === "CoinGecko" ? [() => gecko(id)] : [() => binance(sy, 1, 10)];
    for (const t of tries){ try{ const got = await t(); if (got.rows.length > (whole ? 300 : 0)) return got; }catch(e){} }
    return whole ? null : history(id, sy, true);
  }
  /* The years before the exchange history: Bitstamp has Bitcoin from September
     2011, Coinbase has Ether from May 2016. Fetched once, up to a few days past
     where the exchange history starts, and kept; old closes do not change. */
  const DEEP = { bitcoin: [["Bitstamp", "btcusd", "2011-09-01"], ["Coinbase", "BTC", "2015-07-20"]], ethereum: [["Coinbase", "ETH", "2016-05-18"], ["Bitstamp", "ethusd", "2017-08-17"]] };
  async function bitstampFrom(pair, from, until){
    const out = []; let start = Date.parse(from + "T00:00:00Z") / 1000;
    for (let p = 0; p < 8; p++){ const j = await get(`https://www.bitstamp.net/api/v2/ohlc/${pair}/?step=86400&limit=1000&start=${start}`), o = (j && j.data && j.data.ohlc) || [];
      if (!o.length) break; o.forEach(k => out.push({ d: utcDay(+k.timestamp * 1000), c: +k.close }));
      if (o.length < 1000 || out[out.length - 1].d >= until) break; start = +o[o.length - 1].timestamp + 86400; }
    return out;
  }
  async function coinbaseFrom(sy, from, until){
    const out = [], u = Date.parse(until + "T00:00:00Z"); let s = Date.parse(from + "T00:00:00Z");
    for (let p = 0; p < 16 && s <= u; p++){ const e = s + 299 * 864e5, page = await get(`https://api.exchange.coinbase.com/products/${sy}-USD/candles?granularity=86400&start=${new Date(s).toISOString()}&end=${new Date(e).toISOString()}`);
      if (Array.isArray(page)) page.forEach(k => out.push({ d: utcDay(k[0] * 1000), c: +k[4] })); s = e + 864e5; }
    return out;
  }
  async function deepFetch(id, until){
    for (const [src, sy, from] of DEEP[id] || []){
      try{ const rows = src === "Bitstamp" ? await bitstampFrom(sy, from, until) : await coinbaseFrom(sy, from, until), m = new Map();
        rows.forEach(r => { if (r.c > 0 && r.d <= addDays(until, 30)) m.set(r.d, r.c); }); const ds = [...m.keys()].sort(); if (ds.length < 400) continue;
        const c = []; let p = m.get(ds[0]); for (let d = ds[0]; d <= ds[ds.length - 1]; d = addDays(d, 1)){ if (m.has(d)) p = m.get(d); c.push(r2(p)); }
        return { at: Date.now(), src, from: ds[0], c }; }catch(e){} }
    return null;
  }
  /* The older closes, up to the day before the exchange history, brought to its level where the two meet. */
  function earlyOf(id, h){
    const dp = data.deep[id]; if (!dp || !dp.c || !h) return null; const j = daysBetween(dp.from, h.from);
    if (j < 365 || j >= dp.c.length || !(dp.c[j] > 0)) return null; const k = h.c[0] / dp.c[j];
    return dp.c.slice(0, j).map(v => Math.round(v * k * 100) / 100);
  }
  function ingest(id, got, whole){
    const old = !whole && data.hist.coins[id], m = new Map();
    if (old && old.src === got.src){ old.c.forEach((c, i) => m.set(addDays(old.from, i), { c }));
      (old.bars || []).forEach((b, i) => { if (b) m.set(addDays(old.barFrom, i), { o: b[0], h: b[1], l: b[2], c: b[3] }); }); }
    got.rows.forEach(r => m.set(r.d, r));
    const ds = [...m.keys()].sort(); if (!ds.length) return false;
    const c = [], bars = []; let p = m.get(ds[0]).c;
    for (let d = ds[0]; d <= ds[ds.length - 1]; d = addDays(d, 1)){ const r = m.get(d); if (r) p = r.c; c.push(r2(p)); bars.push(r && r.o != null ? [r2(r.o), r2(r.h), r2(r.l), r2(r.c)] : null); }
    const cut = Math.max(0, c.length - PRED_KEEP), bcut = Math.max(0, c.length - PRED_BARS), lv = got.live;
    data.hist.coins[id] = { src: got.src, from: addDays(ds[0], cut), c: c.slice(cut), barFrom: addDays(ds[0], bcut), bars: bars.slice(bcut),
      live: lv ? [r2(lv.o), r2(lv.h), r2(lv.l), r2(lv.c)] : null, liveDay: lv ? lv.d : null };
    return true;
  }
  async function refresh(force){
    read(); const b = base(); if (data.base !== b){ data.base = b; data.market = null; }
    if (navigator.onLine === false){ errs.offline = true; paint(); return; } delete errs.offline;
    const needM = force || stale(data.market, 110e3), needH = stale(data.hist, force ? 6e4 : 30 * 6e4);
    if (busy || !(needM || needH)){ think(); return; }
    busy = true; paint(); let got = false;
    if (needM){
      try{ const ids = COINS.map(c => c[0]).join(","), j = await get(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&price_change_percentage=1h,24h,7d,14d,30d,1y`), coins = {};
        COINS.forEach(([id]) => { const x = (Array.isArray(j) ? j : []).find(y => y.id === id); if (!x || !(x.current_price > 0)) throw new Error("no price");
          coins[id] = { usd: x.current_price, base: b === "USD" ? x.current_price : null, ch: ["1h", "24h", "7d", "14d", "30d", "1y"].map(k => { const c = x["price_change_percentage_" + k + "_in_currency"]; return typeof c === "number" ? c : null; }) }; });
        if (b !== "USD") try{ const v = b.toLowerCase(), u = await get(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=${v}`); COINS.forEach(([id]) => { if (u[id] && u[id][v] > 0) coins[id].base = u[id][v]; }); }catch(e){}
        data.market = { at: Date.now(), coins }; delete errs.market; got = true;
      }catch(e){ errs.market = true; }
      if (got){ write(); got = false; } paint();
    }
    if (needH){
      if (!data.hist) data.hist = { at: 0, full: 0, coins: {} };
      const full = Date.now() - (data.hist.full || 0) > 7 * 864e5; let ok = 0;
      for (const [id, , sy] of COINS){ const old = data.hist.coins[id], whole = full || !old || old.c.length < 300 || (old.bars || []).length < Math.min(PRED_BARS, old.c.length);
        const h = await history(id, sy, whole, old && old.src); if (h && ingest(id, h, whole || !old || old.src !== h.src)) ok++; }
      if (ok){ data.hist.at = Date.now(); if (full && ok === COINS.length) data.hist.full = Date.now(); delete errs.hist; got = true; } else errs.hist = true;
    }
    /* the older years, once */
    for (const [id] of COINS){ const h = learnFrom(id), dp = data.deep[id];
      if (!h || (dp && (dp.c ? daysBetween(dp.from, h.from) < dp.c.length : Date.now() - dp.at < 864e5))) continue;
      data.deep[id] = (await deepFetch(id, addDays(h.from, 3))) || { at: Date.now() }; got = true; }
    busy = false; if (got) write(); paint(); think();
  }
  const learnFrom = id => { const h = data.hist && data.hist.coins[id]; return h && h.c.length > 60 ? h : null; };
  /* "v10": the candles are picked at every close (v8: every Sunday; v9 never went out; v7: three months of them; v6: a few nearly flat ones; v5: the 10% forecast; v4: the most probable path). */
  const keyOf = (h, E) => "v10:" + h.src + ":" + addDays(h.from, h.c.length - 1) + ":" + h.c.length + ":" + (E ? E.length : 0);
  /* A forecast kept from an older method is not shown; a new one is on its way. */
  const fitOf = id => { const f = data.fits[id]; return f && f.r80 && (f.path === null || (f.path && f.path.parts)) ? f : null; };

  const coinNow = () => COINS[(PRED_TABS.find(t => t[0] === ui.predTab) || PRED_TABS[0])[2]];
  /* Each day's forecast is kept, to be checked when its day comes. */
  function remember(id, f, h){
    const list = data.track[id] || (data.track[id] = []), was = list.findIndex(t => t.d === f.last); if (!f.r80 || f.path === undefined || (was >= 0 && list[was].p && (list[was].p[181] != null || !f.path))) return false;
    const i = daysBetween(h.from, f.last); if (i < 0 || i >= h.c.length) return false;
    const s = {}, p = {}, m = f.path ? Model.onward(f.path.m, f.path.back, PRED_H) : []; PRED_CHECK.forEach(([k]) => { if (f.r80[k - 1]) s[k] = f.r80[k - 1]; if (m[k - 1] != null) p[k] = Math.round(m[k - 1] * 1e5) / 1e5; });
    if (was >= 0) list.splice(was, 1);
    list.push({ d: f.last, c: h.c[i], p, s }); list.sort((a, b) => a.d < b.d ? -1 : 1); if (list.length > 500) list.splice(0, list.length - 500);
    return true;
  }
  /* The day the stretch number j of a forecast began: its first candle. */
  const partDay = (fit, j) => addDays(fit.last, fit.path.parts[j].from - fit.n + 2);
  /* The predicted candles from tomorrow, for n days, on from the price now: the stretches' own days, each with its own highs and lows
     (or usual ones, where only its closes are known), at today's swings. */
  function ahead(fit, h, P0, tU, n){
    const p = fit.path, out = []; if (!p) return out; const b = p.back + daysBetween(fit.last, tU); if (b < 0 || b >= p.m.length) return out; const m = Model.onward(p.m, b, n), plain = .4 * fit.vol.blend / Math.sqrt(365); let o = P0;
    for (let j = 0; j < m.length; j++){ const c = P0 * Math.exp(m[j]), q = Math.min(p.parts.length - 1, Math.floor((b + j) / Model.SPAN)), k = p.parts[q].k, r = (h.bars || [])[daysBetween(h.barFrom, addDays(partDay(fit, q), b + j - q * Model.SPAN))];
      const up = r ? Math.log(r[1] / Math.max(r[0], r[3])) * k : plain, dn = r ? Math.log(Math.min(r[0], r[3]) / r[2]) * k : plain;
      out.push({ o, c, h: Math.max(o, c) * Math.exp(Math.max(0, up)), l: Math.min(o, c) * Math.exp(-Math.max(0, dn)) }); o = c; }
    return out;
  }
  /* A new forecast once a day, when a new close has come in: ranges and candles both. Candles left standing for a week were further off
     (over a month, Bitcoin 11.7% against 11.1%, Ether 14.1% against 13.8%). */
  function think(){
    read(); let kept = false;
    COINS.forEach(([id]) => { const h = learnFrom(id); if (!h) return; const f = fitOf(id);
      if (f && remember(id, f, h)) kept = true;
      if (busy || working.has(id)) return; const E = earlyOf(id, h), key = keyOf(h, E); if (f && f.key === key) return;
      const last = addDays(h.from, h.c.length - 1);
      working.add(id); delete errs["fit-" + id]; paint();
      Brain.run(h.c, PRED_H, E)
        .then(out => { read(); const nf = { key, src: h.src, last, deepSrc: E ? data.deep[id].src : null, ...out }; data.fits[id] = nf; remember(id, nf, learnFrom(id) || h); write(); })
        .catch(() => { errs["fit-" + id] = true; })
        .finally(() => { working.delete(id); paint(); }); });
    if (kept) write();
  }

  /* How it predicts, and how often it has been right: the window "How it works" opens. */
  function how(id, name, fit, h){
    const c0 = addDays(fit.last, -(fit.n - 1)), since = addDays(c0, -(fit.early || 0)), bt = fit.bt, four = fit.n + (fit.early || 0) > 1500 ? "the last four years" : "the history there is";
    const steps = `<ol class="pred-steps">
      <li><b>How big the swings are now</b><span>The usual size of a daily move over the last 90 days and over the last year, blended.</span><small>Calm and stormy spells come in runs, so recent swings say how far the next ones may reach. The year keeps one storm from taking over.</small></li>
      <li><b>What could happen from here</b><span>Volatility-scaled historical simulation: what ${name} did from ${fit.starts} past dates, every third day of ${four}, each scaled to today’s swings.</span><small>No bell curve is assumed, so its sudden jumps count too.</small></li>
      <li><b>The ranges</b><span>How far 8 in 10 of them, and 5 in 10, had moved by each day ahead, up or down alike.</span><small>They sit evenly around the price now, because which way it goes could not be forecast.</small></li>
      ${fit.path ? `<li><b>The predicted candles</b><span>${fit.path.parts.length > 1 ? `Two real stretches of ${name}’s past, three months each, one after the other: from ${fmtDate(partDay(fit, 0), true)}, then from ${fmtDate(partDay(fit, 1), true)}.` : `A real three months of ${name}’s past, from ${fmtDate(partDay(fit, 0), true)}.`} Day by day, with their own highs and lows, scaled to today’s swings. They are picked for rises and falls of the usual size, for keeping to the 80% range on all or nearly all days, and for running closest to all the other stretches.</span><small>Their overall drift is taken out, so each ends about where the price is now: a forecast of higher or lower did not pass the tests. They are picked again after every daily close, and start from the price now.</small></li>` : ""}</ol>
      <h3 class="pred-h3">What the predicted candles can tell you</h3><p class="pred-verdict">How big the rises and falls ahead are likely to be. Not the days they come on, or which comes first: about 670 ways of calling that were tested on Bitcoin’s history (trends, averages, cycles, the most similar past moments and machine learning, on prices, trading, network and futures data), and none beat “no change” in every period.</p>`;
    let tested;
    if (bt && bt.h.length){
      const w = bt.path, c80 = bt.h.map(x => x.c80), from = fmtDate(addDays(c0, bt.t0), true), lo = pc(Math.min(...c80)), hi = pc(Math.max(...c80));
      const cell = f => bt.h.map((x, i) => `<td class="r num${i === bt.h.length - 1 ? " last" : ""}">${f(x) == null ? "—" : pc(f(x))}</td>`).join("");
      tested = `<h3 class="pred-h3">Tested on every week since ${from}</h3>
        ${w ? `<p class="pred-verdict pred-path-t">The predicted candles were off by ${off1(w[0].all)} on average over three months and by ${off1(w[1].all)} over six${w[1].all2 != null ? `; in the last two years, by ${off1(w[0].all2)} and ${off1(w[1].all2)}` : ""}. A flat line would have been off by ${off1(w[0].flat)} and ${off1(w[1].flat)}: moving like a real price costs a little accuracy. Their swing from lowest to highest was usually ${w[0].swing.toFixed(1)} times what came over three months, and ${w[1].swing.toFixed(1)} times over six.</p>` : ""}
        <p class="pred-verdict">The 80% range held the price ${lo === hi ? lo : lo.slice(0, -1) + "–" + hi} of the time.${Math.min(...c80) < .74 ? " Where a figure is well under its name, the forecast was too sure of itself." : ""}</p>
        <div class="pred-tablewrap"><table class="table pred-table pred-bt"><thead><tr><th class="first">Ahead</th>${bt.h.map((x, i) => `<th class="r${i === bt.h.length - 1 ? " last" : ""}">${(PRED_CHECK.find(c => c[0] === x.h) || [0, x.h + " days"])[1]}</th>`).join("")}</tr></thead><tbody>
          ${w ? `<tr><td class="first">Predicted candles off by</td>${cell(x => x.off)}</tr>` : ""}
          <tr><td class="first">80% range held</td>${cell(x => x.c80)}</tr>
          <tr><td class="first">50% range held</td>${cell(x => x.c50)}</tr>
          <tr><td class="first">Within 10%: forecast</td>${cell(x => x.said)}</tr>
          <tr><td class="first">Within 10%: what happened</td>${cell(x => x.was)}</tr></tbody></table></div>
        <p class="pred-fine">${bt.h[0].n} forecasts, one a week, each made only from what was known on its day. A range that is right holds as often as its name says, no more. Weeks side by side overlap, so this is fewer separate tests than it looks.</p>`;
    } else tested = `<h3 class="pred-h3">Tested on past years</h3><p class="pred-verdict">There is not enough history to test it yet: that needs a few years of daily closes, and only ${fit.n} have come in.</p>`;
    /* the record on this device, as each forecast's day comes */
    const sc = h ? scoreTrack(data.track[id], h) : [], first = (data.track[id] || []).find(t => t.p || t.r), soon = sc.map(s => s.next).filter(Boolean).sort()[0];
    const live = `<h3 class="pred-h3">Live record on this device</h3>${sc.some(s => s.n) ? `<div class="pred-tablewrap"><table class="table pred-table pred-live"><thead><tr><th class="first">Forecast</th><th class="r">Checked</th><th class="r">Result</th><th class="r last">Next check</th></tr></thead><tbody>
        ${sc.map(s => `<tr><td class="first">${s.label}</td><td class="r num">${s.n}</td><td class="r num">${s.says}</td><td class="r last num">${s.next ? fmtDate(s.next) : "—"}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="pred-verdict">${first ? `Tracking began with the close of ${fmtDate(first.d, true)}. Each day’s forecast is kept and checked when its day comes${soon ? `; the first check is on ${fmtDate(soon, true)}` : ""}.` : "Each day’s forecast will be kept here and checked when its day comes."}</p>`}`;
    return `${steps}${tested}${live}
      <details class="pred-how" ${ui.predHow ? "open" : ""}><summary>${icon("chevron", 14)}The numbers used, and the limits</summary>
        <dl class="pred-fit">
          <div><dt>Swings, last 30 days</dt><dd class="num">${pc(fit.vol.now)} a year</dd></div>
          <div><dt>Swings, last four years</dt><dd class="num">${pc(fit.vol.usual)} a year</dd></div>
          <div><dt>Blended, as used here</dt><dd class="num">${pc(fit.vol.blend)} a year</dd></div>
          <div><dt>History</dt><dd class="num">since ${fmtDate(since, true)}</dd></div>
        </dl>
        <p>${fit.deepSrc ? `The years before ${fmtDate(c0, true)} come from ${fit.deepSrc}. ` : ""}A shock unlike anything in ${four} is not in the forecast, and even the 80% range is wrong 2 times in 10.</p>
      </details>`;
  }
  let howLast = "";
  const howNow = () => { read(); const [id, name] = coinNow(), fit = fitOf(id); return fit ? how(id, name, fit, data.hist && data.hist.coins[id]) : ""; };
  function openHow(){
    const b = howNow(); if (!b) return; howLast = b;
    openDialog(`<form data-form="pred-how">${head("How it predicts, and how often it has been right")}<div class="dlg-b">${b}</div></form>`, "wide how-dlg");
  }


  const pc = x => Math.round(x * 100) + "%", off1 = x => (x * 100).toFixed(1) + "%";
  const chg = v => v == null ? `<b class="muted">—</b>` : `<b class="${v >= 0 ? "pos" : "neg"}">${v >= 0 ? "▲" : "▼"} ${Math.abs(v).toFixed(2)}%</b>`;
  function html(){
    read(); const b = base();
    const tab = PRED_TABS.find(t => t[0] === ui.predTab) || PRED_TABS[0], [id, name, sy, col] = COINS[tab[2]];
    const tabs = `<nav class="seg tabs" aria-label="Coin">${PRED_TABS.map(([k, label]) => `<a href="#/predictions/${k}" ${k === tab[0] ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
    const m = data.market && data.market.coins[id], h = data.hist && data.hist.coins[id], fit = fitOf(id), tU = utcDay(Date.now());
    const lastC = h ? h.c[h.c.length - 1] : null, P0 = m && m.usd ? m.usd : h && h.live && h.liveDay === tU ? h.live[3] : lastC;
    /* where the figures stand, in plain words */
    const bits = []; if (data.market) bits.push("Prices updated " + ago(data.market.at)); if (fit) bits.push("forecast from the close of " + fmtDate(fit.last, true));
    const failed = ["market", "hist"].filter(k => errs[k]);
    const warn = errs.offline ? `<span class="fx-warn">You are offline. These are the last figures fetched, kept here for when there is no connection.</span>`
      : failed.length && P0 ? `<span class="fx-warn">Could not refresh ${failed.length === 1 && failed[0] === "market" ? "the prices" : failed.length === 1 ? "the price history" : "anything"} just now, so these are the last figures fetched.</span>` : "";
    const status = `<div class="fx-status"><span>${esc(bits.join(" · "))}</span>${warn}<span class="grow"></span><button type="button" class="btn btn-sm${busy ? " busy" : ""}" data-act="pred-refresh" ${busy ? "disabled" : ""}>${icon("sync", 14)}${busy ? "Updating…" : "Refresh"}</button></div>`;
    const top = `<div class="pred-top">${tabs}${status}</div>`;
    if (!P0) return `<div class="pred stack">${top}${busy ? `<section class="panel fx-wait"><span class="spin-dot"></span>Fetching prices…</section>`
      : `<section class="panel">${empty("predict", "Predictions need a connection the first time", "Once the prices and their history have been fetched, the last figures and forecasts are kept here for when you are offline.", `<button class="btn btn-sm btn-primary" data-act="pred-refresh">Try again</button>`)}</section>`}${src(null)}</div>`;

    /* how far it has moved: CoinGecko's figures, or worked out from the closes */
    const closeAgo = k => { if (!h) return null; const i = daysBetween(h.from, addDays(tU, -k)); return i >= 0 && i < h.c.length ? h.c[i] : null; };
    const moves = m && m.ch ? m.ch : [null, ...[1, 7, 14, 30, 365].map(k => { const c = closeAgo(k); return c ? (P0 / c - 1) * 100 : null; })];
    const inBase = m && m.base && b !== "USD" ? money(Math.round(m.base * 100), { round: m.base >= 1000 }) : "";
    const head = `<section class="panel coin pred-head"><header><span class="coin-mark" style="--c:${col}">${sy === "BTC" ? "₿" : "Ξ"}</span><div class="grow"><b>${name}</b><small>${sy} · US dollars</small></div></header>
      <div class="pred-price"><span class="coin-v num">${usd(P0)}</span>${inBase ? `<span class="coin-s num">${inBase}</span>` : ""}</div>
      <div class="pred-moves" role="list" aria-label="How far it has moved">${MOVES.map((label, i) => `<div role="listitem"><small>${label}</small>${chg(moves[i])}</div>`).join("")}</div></section>`;

    /* three months from today, or six, and the predicted candles for them */
    const t = today(), six = ui.predSpan !== "3", end = plusMonths(t, six ? 6 : 3), H = Math.min(PRED_H, daysBetween(t, end)), bt = fit && fit.bt, path = fit && h ? ahead(fit, h, P0, tU, H) : [], of = bt && bt.path && bt.path[six ? 1 : 0];
    const topAt = path.reduce((m, c, j) => c.h > path[m].h ? j : m, 0), lowAt = path.reduce((m, c, j) => c.l < path[m].l ? j : m, 0);

    /* the last 90 days, then the months ahead */
    const barAt = d => { if (!h) return null; if (d === tU){ const lv = h.liveDay === tU ? h.live : null, o = lv ? lv[0] : lastC;
        return o == null ? null : { d, o, h: Math.max(lv ? lv[1] : o, P0), l: Math.min(lv ? lv[2] : o, P0), c: P0, live: true }; }
      const i = daysBetween(h.barFrom, d), r = i >= 0 && h.bars ? h.bars[i] : null; if (r) return { d, o: r[0], h: r[1], l: r[2], c: r[3] };
      const j = daysBetween(h.from, d); return j >= 0 && j < h.c.length ? { d, o: null, h: null, l: null, c: h.c[j] } : null; };
    const bars = []; for (let k = PRED_PAST - 1; k >= 0; k--){ const r = barAt(addDays(tU, -k)); if (r) bars.push(r); }
    const rng80 = d => { const r = fit.r80[Math.min(fit.r80.length, d) - 1]; return [P0 * Math.exp(-r), P0 * Math.exp(r)]; }, rng50 = d => { const r = fit.r50[Math.min(fit.r50.length, d) - 1]; return [P0 * Math.exp(-r), P0 * Math.exp(r)]; };
    const accChip = of ? `<button type="button" class="acc-chip" data-act="pred-acc" title="How it predicts, and how often it has been right">Off by ${pc(of.all)} on average since ${addDays(addDays(fit.last, -(fit.n - 1)), bt.t0).slice(0, 4)}</button>` : "";
    let chartBody = "", cc = null;
    if (bars.length > 1){
      const label = `${name} in US dollars: the last ${PRED_PAST} days as candles${fit ? `, then the next ${six ? 6 : 3} months.${path.length ? ` The predicted candles reach about ${usd(path[topAt].h)} at their highest and ${usd(path[lowAt].l)} at their lowest, and end near ${usd(path[path.length - 1].c)}.` : ""} By ${fmtDate(end, true)}, 8 in 10 outcomes fall between ${usd(rng80(H)[0])} and ${usd(rng80(H)[1])}` : ""}.`;
      cc = candleChart({ bars, P0, fc: fit, days: H, path, w: predW(), label });
    }
    const span = `<div class="seg pred-span" role="group" aria-label="How far ahead the chart shows">${[["3", "3 months"], ["6", "6 months"]].map(([k, l]) => `<button type="button" data-act="pred-span" data-key="${k}" aria-pressed="${six === (k === "6")}">${l}</button>`).join("")}</div>`;
    const legend = `<div class="pred-legend">${cc && cc.candles ? `<span><i class="k-up"></i>Up</span><span><i class="k-dn"></i>Down</span>` : `<span><i class="k-line"></i>Closes</span>`}${path.length ? `<span><i class="k-pup"></i><i class="k-pdn"></i>Prediction</span>` : ""}<span><i class="k-50"></i>50% range</span><span><i class="k-80"></i>80% range</span>${cc && cc.candles ? `<span class="k-note">${cc.k > 1 ? "Each candle is " + cc.k + " days" : "Daily candles"}</span>` : ""}</div>`;
    if (fit){
      const method = `<p class="pred-method"><b>Method:</b> volatility-scaled historical simulation, from ${fit.starts} past dates, up to the close of ${fmtDate(fit.last, true)}.${path.length ? ` The predicted candles replay ${name}’s own days from ${fmtDate(partDay(fit, 0), true)} on${six && fit.path.parts.length > 1 ? `, then from ${fmtDate(partDay(fit, 1), true)} on` : ""}, at today’s swings. How big the rises and falls are is forecast; the days they come on are not.` : ""} <button type="button" class="link" data-act="pred-acc">How it works, and how often it has been right</button></p>`;
      const two = ([a, b]) => usdS(a) + "\u2009–\u2009" + usdS(b);
      const rows = [["1 week", 7], ["1 month", daysBetween(t, plusMonths(t, 1))], ["3 months", daysBetween(t, plusMonths(t, 3))], ["6 months", daysBetween(t, plusMonths(t, 6))]].map(([w, d]) =>
        `<tr><td class="first">${w}<small class="muted">${fmtDate(addDays(t, d))}</small></td><td class="r num pred-core">${two(rng80(d))}</td><td class="r num">${two(rng50(d))}</td><td class="r last num">${pc(fit.near[Math.min(fit.near.length, d) - 1])}</td></tr>`).join("");
      chartBody = `${span}${legend}<div class="pred-plot">${cc ? cc.svg : ""}</div>${method}
        <div class="pred-tablewrap"><table class="table pred-table"><thead><tr><th class="first">In</th><th class="r">80% range</th><th class="r">50% range</th><th class="r last">Within 10% of now</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    } else chartBody = `${legend}<div class="pred-plot">${cc ? cc.svg : ""}</div>
      <div class="pred-wait">${errs["fit-" + id] ? "The forecast could not be worked out just now." : learnFrom(id) || busy ? `<span class="spin-dot"></span>Working out the forecast…` : "The forecast needs the price history, which could not be fetched yet."}</div>`;
    const chart = panel("Price and forecast", chartBody, { cls: "pred-chart", aside: accChip });

    /* signals, in dollars */
    const closes = h ? h.c.filter((_, i) => addDays(h.from, i) < tU).concat([P0]) : null, sg = closes && closes.length > 200 ? Model.signals(closes) : null;
    let sig = "";
    if (sg && sg.s200 != null){
      const trend = P0 > sg.s50 && sg.s50 > sg.s200 ? "up" : P0 < sg.s50 && sg.s50 < sg.s200 ? "down" : "mixed";
      const hot = sg.rsi > 70, cold = sg.rsi < 30, mood = cold ? "Oversold" : hot ? "Overbought" : sg.rsi < 45 ? "Weak" : sg.rsi > 55 ? "Firm" : "Neutral";
      const lean = trend === "down" ? [cold ? "Down, and stretched" : "Leaning down", "neg", "▼"] : trend === "up" ? [hot ? "Up, and stretched" : "Leaning up", "pos", "▲"] : ["No clear lean", "muted", "◆"];
      const vol = fit && fit.vol, ratio = vol ? vol.now / vol.usual : 1, swing = ratio > 1.15 ? "Stormier than usual" : ratio < 0.85 ? "Calmer than usual" : "About usual";
      const says = [];
      says.push(trend === "down" ? `The trend is down. A close back above the 50-day average, ${usd(sg.s50)}, would be the first sign of a turn.${cold ? " The fall has been steep enough that a bounce would not be unusual, though bounces in a downtrend often fade." : ""}`
        : trend === "up" ? `The trend is up. A close below the 50-day average, ${usd(sg.s50)}, would be the first sign it is fading.${hot ? " It has risen fast enough that a pullback would not be unusual." : ""}`
        : `The averages disagree, so there is no clear trend to follow.`);
      if (fit){ says.push(`By ${fmtDate(end)}, allow for anything from ${usd(rng80(H)[0])} to ${usd(rng80(H)[1])}: 8 in 10 outcomes end between them.`);
        if (path.length) says.push(`On the way, the predicted candles swing between about ${usd(path[lowAt].l)} and ${usd(path[topAt].h)}, with rises and falls of the usual size for today’s swings. Whether the rise or the fall comes first is not forecast. No method tested called that better than “no change” in every period.`); }
      if (vol && ratio > 1.15) says.push(`Swings are wider than usual, so the ranges are too.`);
      else if (vol && ratio < 0.85) says.push(`Swings are calmer than usual. Calm spells tend not to last, so allow for the outer half of the range.`);
      sig = `<section class="panel pred-sig"><header class="panel-h"><h2>Signals</h2><div class="aside"><span class="lean ${lean[1]}">${lean[2]} ${lean[0]}</span></div></header><div class="panel-b">
        <dl class="sig">
          <div><dt>Trend</dt><dd><b>${trend === "up" ? "Up" : trend === "down" ? "Down" : "Mixed"}</b><small>50-day average ${usd(sg.s50)}, 200-day ${usd(sg.s200)}</small></dd></div>
          <div><dt>Momentum</dt><dd><b>${mood} · RSI ${Math.round(sg.rsi)}</b><small>Over 14 days. Below 30 is oversold, above 70 overbought.</small></dd></div>
          ${vol ? `<div><dt>Swings</dt><dd><b>${swing}</b><small>${pc(vol.now)} a year now, ${pc(vol.usual)} usually. A typical month moves about ±${pc(vol.month)}.</small></dd></div>` : ""}
          <div><dt>From the top</dt><dd><b>${sg.off > -0.005 ? "At its 1-year high" : pc(-sg.off) + " below its 1-year high"}</b><small>${usd(sg.hi)}</small></dd></div>
        </dl>
        <h3 class="pred-h3">What this suggests</h3><ul class="pred-says">${says.map(x => `<li>${x}</li>`).join("")}</ul>
        <p class="pred-fine">Mechanical readings of past prices, not financial advice.</p></div></section>`;
    }
    return `<div class="pred stack">${top}<div class="pred-body stack">${head}${chart}${sig}${src(h)}</div></div>`;
  }
  const src = h => `<p class="fx-src">Price now and its moves: <a href="https://www.coingecko.com" target="_blank" rel="noopener">CoinGecko</a>, every two minutes while this page is open. ${!h ? "" : h.src === "CoinGecko" ? `Neither Binance nor Coinbase could be reached, so the chart shows CoinGecko’s last ${h.c.length} daily closes and the forecast learns from those. ` : `Candles and the forecast’s ${h.c.length.toLocaleString()} daily closes: ${h.src === "Binance" ? `<a href="https://data.binance.vision" target="_blank" rel="noopener">Binance’s public market data</a> (USDT)` : `<a href="https://exchange.coinbase.com" target="_blank" rel="noopener">Coinbase</a>`}. `}Nothing about you is sent.</p>`;
  /* Repainted whole; the button that had focus keeps it. */
  function paint(){
    if (ui.route !== "predictions") return; const host = $("#view .pred"); if (!host) return;
    const a = document.activeElement, act = a && host.contains(a) && a.dataset ? a.dataset.act : null, key = act && a.dataset.key, segs = segsBefore(host);
    host.outerHTML = html(); segsAfter($("#view .pred"), segs);
    if (act){ const n = $(`#view .pred [data-act="${act}"]${key ? `[data-key="${key}"]` : ""}`); if (n && !n.disabled) n.focus({ preventScroll: true }); }
    const hb = dlg.open && dlg.classList.contains("how-dlg") && dlg.querySelector(".dlg-b");
    if (hb){ const b = howNow(); if (b && b !== howLast){ howLast = b; const st = hb.scrollTop; hb.innerHTML = b; hb.scrollTop = st; } }
  }
  document.addEventListener("toggle", ev => { if (ev.target.matches && ev.target.matches("details.pred-how")) ui.predHow = ev.target.open; }, true);
  setInterval(() => { if (ui.route === "predictions" && document.visibilityState === "visible") refresh(false); }, 60e3);
  return { html, refresh, paint, openHow, open(){ setTimeout(() => refresh(false), 0); } };
})();
function vPredictions(){ Predict.open(); return Predict.html(); }
const VIEWS = { overview: vOverview, transactions: vTransactions, accounts: vAccounts, loans: vLoans, budgets: vBudgets, reports: vReports, rates: vRates, predictions: vPredictions, settings: vSettings };

/* The sidebar. A page with others under it shows them only while you are on it
   or on one of them; pressing it again while you are there folds them away.
   The rows are made once and stay. A change only says what is open and where
   you are, and gives each row its new place; the stylesheet moves them there,
   so drawing the page again, or a second press halfway, never breaks a move off. */
let navRoute = null, navShut = false, navMoving = 0;
const navSpot = new Map();
function drawNav(at){
  const nav = $("#nav"), wrap = $(".nav-wrap"), fresh = !nav.firstElementChild;
  if (fresh){ const row = ([id, label, ic, , under]) => `<a href="#/${id}" data-page="${id}"${under ? ' class="sub"' : ""}${hasUnder(id) ? ` aria-controls="under-${id}"` : ""}>${icon(ic, under ? 18 : 20)}<span>${label}</span>${hasUnder(id) ? `<span class="nav-chev">${icon("chevron", 14)}</span>` : ""}</a>`;
    nav.innerHTML = PAGES_ALL.filter(r => !r[4]).map(r => (r[0] === "settings" ? `<div class="nav-gap" role="separator"></div>` : "") + row(r) +
      (hasUnder(r[0]) ? `<div class="nav-sub" id="under-${r[0]}" role="group" aria-label="${r[1]}">${PAGES_ALL.filter(x => x[4] === r[0]).map(row).join("")}</div>` : "")).join(""); }
  if (navRoute !== at) navShut = false;
  const open = navShut ? "" : groupOf(at); let changed = navRoute !== at;
  $$("a", nav).forEach(a => { const id = a.dataset.page; if (id === at) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); if (hasUnder(id)) a.setAttribute("aria-expanded", String(id === open)); });
  $$(".nav-sub", nav).forEach(g => { const on = g.id === "under-" + open; if (g.classList.contains("open") !== on) changed = true; g.classList.toggle("open", on); g.inert = !on; });
  if (changed){ $(".nav-hl").style.opacity = "0"; clearTimeout(navMoving); navMoving = setTimeout(() => { navMoving = 0; const a = wrap.querySelector(".nav a:hover"); if (a && matchMedia("(hover:hover)").matches) hoverNav(a); }, 290); }
  const still = fresh || !navSpot.size; if (still) wrap.classList.add("still"); placeNav(); if (still){ void nav.offsetWidth; wrap.classList.remove("still"); }
  navRoute = at;
}
/* Where each row belongs once everything has come to rest, counted from the rows' own heights. */
function placeNav(){
  const nav = $("#nav"), GAP = 4; if (!nav.offsetWidth){ navSpot.clear(); return; } let y = 0;
  const put = (el, v) => { const t = `translateY(${v}px)`; if (el.style.transform !== t) el.style.transform = t; };
  for (const el of nav.children){
    if (el.classList.contains("nav-gap")){ put(el, y + GAP); y += 9 + GAP; continue; }
    if (el.classList.contains("nav-sub")){ let h = 0; for (const a of el.children){ put(a, h); navSpot.set(a, { y: y + h, h: a.offsetHeight, x: a.offsetLeft }); h += a.offsetHeight + GAP; }
      el.style.height = h - GAP + "px"; put(el, y); if (el.classList.contains("open")) y += h; continue; }
    put(el, y); navSpot.set(el, { y, h: el.offsetHeight, x: 0 }); y += el.offsetHeight + GAP; }
  nav.style.height = y - GAP + "px";
  const cur = navSpot.get(nav.querySelector("[aria-current]")), pill = $(".nav-pill"); pill.hidden = !cur; if (cur) overNav(pill, cur);
}
/* The pill and the pointer's highlight are one tall strip each, cut to the size of the row they lie under. */
const overNav = (el, s) => { el.style.transform = `translateY(${s.y}px)`; el.style.clipPath = `inset(0 0 ${60 - s.h}px ${s.x}px round 11px)`; };
/* The highlight appears in place, then slides; it never slides in from nowhere, and it waits while the rows are moving. */
function hoverNav(a){ const hl = $(".nav-hl"), s = navSpot.get(a); if (navMoving || !s) return;
  if (a.getAttribute("aria-current") === "page"){ hl.style.opacity = "0"; return; }
  const fresh = hl.style.opacity !== "1"; if (fresh) hl.style.transition = "none"; overNav(hl, s); if (fresh){ void hl.offsetWidth; hl.style.transition = ""; } hl.style.opacity = "1"; }
