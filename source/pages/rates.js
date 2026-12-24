/* ---- rates ----
   What a peso is worth in other money, and what Bitcoin and Ether cost. The
   figures come from public price services, fetched only while this page is
   open. Nothing about you or your books is sent. The last figures are kept on
   this device, so the page still works offline and says how old they are.
   - Today's rates: ExchangeRate-API's open feed (166 currencies, daily).
   - The last 30 days: the European Central Bank, via Frankfurter (30
     currencies, working days). A currency pegged to the dollar (the Gulf
     ones) follows the dollar's line at its fixed rate.
   - Crypto: CoinGecko, refreshed every two minutes while the page is open;
     if CoinGecko cannot answer, Coinbase gives the price. */
const FX_KEY = "opus.generated.rates";
const FX_DEFAULT = ["USD", "EUR", "JPY", "GBP", "SGD", "AUD", "CAD", "HKD", "AED", "SAR"];
const PEGS = { AED: 3.6725, SAR: 3.75, QAR: 3.64, BHD: 0.376, OMR: 0.3845, JOD: 0.709 };
/* Each coin in its own colour, deep enough that its white mark reads clearly on it. */
const COINS = [["bitcoin", "Bitcoin", "BTC", "#C8700E"], ["ethereum", "Ether", "ETH", "#627EEA"]];
const curName = (() => { let dn = null; try{ dn = new Intl.DisplayNames(["en"], { type: "currency" }); }catch(e){} return c => { try{ return dn ? dn.of(c) : c; }catch(e){ return c; } }; })();
/* What Rates and Predictions both need: your currency, a JSON reply or an error within a time limit, and whether something kept is too old. */
const homeCur = () => String(S.settings.currency || "PHP").toUpperCase();
async function getJson(url, ms = 10000){
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try{ const r = await fetch(url, { signal: c.signal, cache: "no-store" }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally{ clearTimeout(t); }
}
const isStale = (part, ms) => !part || Date.now() - part.at > ms;
const Rates = (() => {
  const blank = b => ({ base: b || "", fiat: null, hist: null, crypto: null, spark: null });
  let data = blank(), raw, busy = false, errs = {}, dirty = false;
  const read = () => { let r = null; try{ r = localStorage.getItem(FX_KEY); }catch(e){} if (r === raw) return; raw = r; try{ data = Object.assign(blank(), JSON.parse(r || "null") || {}); }catch(e){ data = blank(); } };
  const write = () => { try{ raw = JSON.stringify(data); localStorage.setItem(FX_KEY, raw); }catch(e){} };
  const base = homeCur, get = getJson, stale = isStale;
  const num = v => parseFloat(String(v).replace(/,/g, ""));
  async function refresh(force){
    read(); const b = base();
    if (data.base !== b) data = blank(b);
    /* With no connection nothing is asked for: the last figures fetched stay, and say so. */
    if (navigator.onLine === false){ errs.offline = true; paint(); return; } delete errs.offline;
    if (busy) return; busy = true; paint();
    const v = b.toLowerCase(), jobs = []; let got = false;
    if (force || stale(data.fiat, 6 * 36e5)) jobs.push(get("https://open.er-api.com/v6/latest/" + b).then(j => {
      if (j.result !== "success" || !j.rates) throw new Error("no rates"); data.fiat = { at: Date.now(), as: (j.time_last_update_unix || 0) * 1000, rates: j.rates }; delete errs.fiat; got = true; }).catch(() => { errs.fiat = true; }));
    if (force || stale(data.hist, 12 * 36e5)) jobs.push(get(`https://api.frankfurter.dev/v1/${addDays(today(), -31)}..?base=${b}`).then(j => {
      if (!j.rates) throw new Error("no history"); data.hist = { at: Date.now(), rates: j.rates }; delete errs.hist; got = true; }).catch(() => { errs.hist = true; }));
    if (force || stale(data.crypto, 110e3)) jobs.push(get(`https://api.coingecko.com/api/v3/simple/price?ids=${COINS.map(c => c[0]).join(",")}&vs_currencies=${v},usd&include_24hr_change=true`).then(j => {
        const out = {}; COINS.forEach(([id]) => { const x = j[id]; if (!x || x[v] == null) throw new Error("no price"); out[id] = { price: x[v], usd: x.usd, change: x[v + "_24h_change"] }; });
        data.crypto = { at: Date.now(), coins: out, src: "CoinGecko" }; delete errs.crypto; got = true; })
      .catch(() => Promise.all(COINS.map(([, , sy]) => get(`https://api.coinbase.com/v2/prices/${sy}-${b}/spot`).then(j => [sy, num(j.data.amount)]))).then(list => {
        const out = {}; COINS.forEach(([id, , sy]) => { const p = list.find(x => x[0] === sy); if (!p || !(p[1] > 0)) throw new Error("no price"); out[id] = { price: p[1], usd: null, change: null }; });
        data.crypto = { at: Date.now(), coins: out, src: "Coinbase" }; delete errs.crypto; got = true; }).catch(() => { errs.crypto = true; })));
    /* On a phone, Bitcoin and Ether have their cards here, each with its last 7 days. */
    if (phone() && (force || stale(data.spark, 30 * 6e4))) jobs.push(Promise.all(COINS.map(([id]) => get(`https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=${v}&days=7`)
      .then(j => [id, (j.prices || []).filter((_, i, a) => i % 4 === 0 || i === a.length - 1)]))).then(list => { data.spark = { at: Date.now(), series: Object.fromEntries(list) }; got = true; }).catch(() => {}));
    /* Kept only when something new arrived: a failed refresh writes nothing. */
    await Promise.all(jobs); busy = false; if (got) write(); paint();
  }
  const fiat = () => data.fiat && data.base === base() ? data.fiat.rates : null;
  const per = c => { const f = fiat(); return f && f[c] ? 1 / f[c] : null; };   /* how much of the base one unit of c is worth */
  /* A currency worth less than a peso is quoted per 100 (or 1,000), as such rates usually are. */
  const unitOf = c => { const p = per(c); let u = 1; while (p && p * u < 1 && u < 1e6) u *= u === 1 ? 100 : 10; return u; };
  function hist(c){
    const h = data.hist && data.base === base() ? data.hist.rates : null; if (!h) return [];
    const days = Object.keys(h).sort(), pick = d => h[d][c] ? 1 / h[d][c] : PEGS[c] && h[d].USD ? 1 / h[d].USD / PEGS[c] : null;
    return days.map(d => [d, pick(d)]).filter(x => x[1]);
  }
  const coinOf = c => COINS.find(x => x[2] === c);
  const rateTo = c => { const k = coinOf(c); if (k){ const p = data.crypto && data.crypto.coins[k[0]]; return p ? 1 / p.price : null; } const f = fiat(); return f && f[c] ? f[c] : null; };
  const fmtOther = (v, c) => coinOf(c) ? (v >= 1 ? v.toFixed(6) : v.toPrecision(4)).replace(/\.?0+$/, "") : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtBase = x => x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInv = x => x >= 100 ? Math.round(x).toLocaleString("en-US") : x >= 1 ? x.toFixed(2) : x.toPrecision(3);
  const ago2 = at => ago(at).replace(/^just now$/, "just now");
  const lastAt = () => { const t = Math.max((data.fiat || {}).at || 0, (data.crypto || {}).at || 0); return t ? new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""; };
  function html(){
    read(); const b = base(), sb = sym().trim(), tracked = (S.settings.fx || FX_DEFAULT).filter(c => c !== b), f = fiat();
    /* The converter starts at one US dollar (or the first currency followed), on the left. */
    const cv = ui.fx || (ui.fx = { cur: "", val: "1", side: "cur", flip: false });
    if (!cv.cur || cv.cur === b) cv.cur = tracked.includes("USD") ? "USD" : tracked[0] || "USD";
    const any = f || data.crypto;
    if (!any) return `<div class="rates stack">${busy ? `<section class="panel fx-wait"><span class="spin-dot"></span>Fetching rates…</section>`
      : `<section class="panel">${empty("rates", "Rates need a connection the first time", "Once they have been fetched, the last figures are kept here for when you are offline.", `<button class="btn btn-sm btn-primary" data-act="fx-refresh">Try again</button>`)}</section>`}${src()}</div>`;
    /* where the figures stand, in plain words */
    const bits = [];
    if (data.fiat) bits.push("Currencies as of " + fmtDate(iso(new Date(data.fiat.as || data.fiat.at)), true));
    if (data.crypto) bits.push("crypto " + ago2(data.crypto.at) + (data.crypto.src === "Coinbase" ? " (from Coinbase)" : ""));
    const failed = Object.keys(errs).filter(k => errs[k] && k !== "offline");
    /* What it is a price for, and how it has moved. A phone has room for the name or for all of this, not both. */
    const moved = (u, c, ch) => { const per = u > 1 || !phone() ? "per " + u.toLocaleString() + " " + esc(c) : "", mv = ch == null ? "" : (ch >= 0 ? "▲ " : "▼ ") + Math.abs(ch).toFixed(1) + (phone() ? "% 30 d" : "% in 30 days"), all = [per, mv].filter(Boolean); return (phone() ? all : all.length ? [all.join(" · ")] : []).map(x => `<small>${x}</small>`).join(""); };
    const status = `<div class="fx-status"><span>${esc(bits.join(" · "))}</span>${errs.offline ? `<span class="fx-warn">You are offline. These are the last figures fetched${lastAt() ? ", on " + lastAt() : ""}, kept here for when there is no connection.</span>` : failed.length ? `<span class="fx-warn">Could not refresh ${failed.includes("crypto") && failed.length === 1 ? "crypto" : "everything"} just now, so these are the last figures fetched.</span>` : ""}<span class="grow"></span>
      <button type="button" class="btn btn-sm${busy ? " busy" : ""}" data-act="fx-refresh" ${busy ? "disabled" : ""}>${icon("sync", 14)}${busy ? "Updating…" : "Refresh"}</button></div>`;
    /* the converter: type on either side; the side typed in keeps what was typed */
    const r = rateTo(cv.cur), v = num(cv.val), known = !!r && Number.isFinite(v);
    const curVal = cv.side === "cur" ? cv.val : known ? fmtOther(v * r, cv.cur) : "", baseVal = cv.side === "base" ? cv.val : known ? fmtBase(v / r) : "";
    const opts = tracked.filter(c => f && f[c]).map(c => [c, c + " · " + curName(c)]).concat(COINS.filter(k => data.crypto && data.crypto.coins[k[0]]).map(k => [k[2], k[2] + " · " + k[1]]));
    const k = coinOf(cv.cur), unitP = k ? (data.crypto && data.crypto.coins[k[0]] || {}).price : per(cv.cur);
    const rateLine = unitP ? `1 ${cv.cur} = ${money(Math.round(unitP * 100), { round: unitP >= 1000 })} · ${sb}1 = ${k ? fmtOther(1 / unitP, cv.cur) : fmtInv(1 / unitP)} ${cv.cur}` : "No rate for " + esc(cv.cur) + " yet.";
    const curBox = `<div class="fx-box"><select class="input select-sm" data-change="fx-cur" aria-label="Currency">${options(opts, cv.cur)}</select><input class="input" data-fx="cur" inputmode="decimal" autocomplete="off" value="${esc(curVal)}" aria-label="Amount in ${esc(cv.cur)}"></div>`;
    const baseBox = `<div class="fx-box"><span class="fx-cur">${esc(b)} · ${esc(curName(b))}</span><span class="affix pre" style="--pw:${sb.length}"><i>${esc(sb)}</i><input class="input" data-fx="base" inputmode="decimal" autocomplete="off" value="${esc(baseVal)}" aria-label="Amount in ${esc(b)}"></span></div>`;
    const swap = `<span class="fx-eq"><button type="button" class="icon-btn" data-act="fx-swap" aria-label="Swap sides" title="Swap sides">${icon("swap", 18)}</button></span>`;
    const conv = `<section class="panel fx-conv" aria-label="Converter"><div class="fx-conv-in">${cv.flip ? baseBox + swap + curBox : curBox + swap + baseBox}</div><p class="fx-rate">${rateLine}</p></section>`;
    /* the currencies being followed */
    const rows = tracked.map(c => { const p = per(c), u = unitOf(c), h = hist(c), ch = h.length > 1 ? (h[h.length - 1][1] - h[0][1]) / h[0][1] * 100 : null;
      return `<div class="fx-row" data-cur="${c}"><span class="fx-code">${esc(c)}</span><span class="grow"><b class="truncate">${esc(curName(c))}</b><small class="truncate">${p ? `${esc(sb)}1 = ${fmtInv(1 / p)} ${esc(c)}` : "No rate yet"}</small></span>
        <span class="fx-spark">${h.length > 2 ? chartArea(h.map(([d, x]) => ({ v: Math.round(x * u * 100), label: fmtDate(d, true), short: "" })), { bare: true, tips: true, color: "var(--ink-3)", name: u + " " + c, w: 120, h: 32 }) : ""}</span>
        <span class="fx-right"><b>${p ? money(Math.round(p * u * 100)) : "—"}</b>${moved(u, c, ch)}</span>
        <button type="button" class="icon-btn fx-x" data-act="fx-remove" data-key="${c}" aria-label="Stop following ${esc(curName(c))}" title="Stop following">${icon("x", 14)}</button></div>`; }).join("");
    const addable = f ? Object.keys(f).filter(c => c !== b && !tracked.includes(c)).sort((x, y) => curName(x).localeCompare(curName(y))) : [];
    const list = `<section class="panel"><header class="panel-h"><h2>Currencies</h2><div class="aside">${addable.length ? `<select class="input select-sm" data-change="fx-add" aria-label="Follow another currency"><option value="">Add a currency…</option>${addable.map(c => `<option value="${c}">${esc(c + " · " + curName(c))}</option>`).join("")}</select>` : ""}</div></header>
      <div class="fx-list">${rows || `<div class="fx-none">Follow a currency with “Add a currency”.</div>`}</div></section>`;
    /* Bitcoin and Ether: on a phone they live here; a wider screen gives them Predictions */
    const coins = !phone() ? "" : `<div class="grid g-2 coins">${COINS.map(([id, name, sy, col]) => { const c = data.crypto && data.crypto.coins[id], sp = data.spark && data.spark.series && data.spark.series[id];
      return `<article class="panel coin"><header><span class="coin-mark" style="--c:${col}">${sy === "BTC" ? "₿" : "Ξ"}</span><div class="grow"><b>${name}</b><small>${sy}</small></div>${c && c.change != null ? `<span class="chg ${c.change >= 0 ? "pos" : "neg"}">${c.change >= 0 ? "▲" : "▼"} ${Math.abs(c.change).toFixed(2)}%<small>24 h</small></span>` : ""}</header>
        <div class="coin-v">${c ? money(Math.round(c.price * 100), { round: c.price >= 1000 }) : "—"}</div>${c && c.usd != null && b !== "USD" ? `<div class="coin-s">$${c.usd.toLocaleString("en-US", { maximumFractionDigits: 2 })}</div>` : `<div class="coin-s">&nbsp;</div>`}
        <div class="coin-spark">${sp && sp.length > 2 ? chartArea(sp.map(([t, p]) => ({ v: Math.round(p * 100), label: fmtDate(iso(new Date(t)), true), short: "" })), { bare: true, tips: true, color: col, name: name, w: 420, h: 64 }) : ""}</div>
        <small class="coin-f">Last 7 days</small></article>`; }).join("")}</div>`;
    return `<div class="rates stack">${status}${conv}${coins}${list}${src()}</div>`;
  }
  const src = () => `<p class="fx-src">Currencies: <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a>, once a day. Their last 30 days: the European Central Bank, via <a href="https://frankfurter.dev" target="_blank" rel="noopener">Frankfurter</a>. ${phone() ? `Crypto: <a href="https://www.coingecko.com" target="_blank" rel="noopener">CoinGecko</a>.` : `Bitcoin and Ether in the converter: <a href="https://www.coingecko.com" target="_blank" rel="noopener">CoinGecko</a>; their moves and forecasts are on <a href="#/predictions">Predictions</a>.`} Fetched only while this page is open; nothing about you is sent.</p>`;
  /* A new figure arriving while you type in the converter waits until you leave the box. */
  function paint(){
    if (ui.route !== "rates") return; const host = $("#view .rates"); if (!host) return;
    const a = document.activeElement; if (a && host.contains(a) && a.matches("input, select")){ dirty = true; return; }
    dirty = false; host.outerHTML = html();
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (dirty) paint(); }, 0));
  setInterval(() => { if (ui.route === "rates" && document.visibilityState === "visible") refresh(false); }, 60e3);
  /* Typing on one side of the converter fills the other. */
  function typed(t){
    const host = t.closest(".fx-conv"), side = t.dataset.fx; if (!host || !ui.fx) return;
    ui.fx.side = side; ui.fx.val = t.value;
    const c = ui.fx.cur, r = rateTo(c), o = host.querySelector(`[data-fx="${side === "cur" ? "base" : "cur"}"]`), v = num(t.value); if (!r || !o) return;
    o.value = !Number.isFinite(v) ? "" : side === "cur" ? fmtBase(v / r) : fmtOther(v * r, c);
  }
  return { html, refresh, paint, typed, open(){ setTimeout(() => refresh(false), 0); }, rate: c => { read(); const p = per(c); return p ? { php: p, at: data.fiat && data.fiat.at } : null; } };
})();
/* The list of followed currencies; the default list is not stored, so it can change later. */
const fxSet = list => setSetting("fx", list.join() === FX_DEFAULT.join() ? undefined : list);
function vRates(){ Rates.open(); return Rates.html(); }
