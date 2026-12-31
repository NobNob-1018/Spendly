/* Layout and contrast probe for spendly.html. Read-only: it changes the
   route and the theme attribute, measures, and puts both back. */
(async function(){
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  if (!document.getElementById("__frz")){ const st = document.createElement("style"); st.id = "__frz"; st.textContent = "*{animation:none!important;transition:none!important}"; document.head.appendChild(st); }
  const parse = c => { let m = c.match(/^rgba?\(([^)]+)\)/);
    if (m){ const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = c.match(/^color\(srgb\s+([^)]+)\)/);
    if (m){ const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; }
    return [0, 0, 0, 0]; };
  const over = (top, under) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)).concat([1]); };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const bgOf = el => { const chain = []; for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    let bg = [255, 255, 255, 1]; chain.reverse().forEach(n => { const c = parse(getComputedStyle(n).backgroundColor); if (c[3] > 0) bg = over(c, bg);
      /* The page you are on has its blue in a strip behind the row, not on the row (the self-test checks that it lies there). */
      if (n.matches('.nav a[aria-current="page"]')) bg = over(parse(getComputedStyle(document.querySelector(".nav-pill")).backgroundColor), bg); }); return bg; };
  const out = { w: innerWidth, overflow: [], contrast: [], clipped: [] }, seen = new Set(), home = location.hash, theme0 = document.documentElement.dataset.theme;
  /* The Rates page is measured with set figures, not live ones: nothing goes out, and its cache is put back. */
  const FXK = "opus.generated.rates", fx0 = localStorage.getItem(FXK), PK = "opus.generated.predict", pk0 = localStorage.getItem(PK), realFetch = window.fetch;
  /* Predictions, on a made-up coin: about eight years of days, calm and stormy spells. */
  const synth = (last, n, seed) => { let a = seed >>> 0, v = 6e-4; const r = () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296, out = [1];
    for (let i = 1; i < n; i++){ const z = (r() + r() + r() + r() - 2) * 1.732, e = Math.sqrt(v) * z; v = 2e-5 + .1 * e * e + .87 * v; out.push(out[i - 1] * Math.exp(e)); }
    return out.map(x => x * last / out[n - 1]); };
  const day0 = Math.floor(Date.now() / 864e5) * 864e5, N = 3001, usd = { BTC: synth(64164, N, 11), ETH: synth(1798.03, N, 29) };
  window.fetch = async url => { const u = String(url), now = Date.now(); let b = null;
    if (u.includes("open.er-api.com")) b = { result: "success", time_last_update_unix: Math.floor(now / 1000), rates: { PHP: 1, USD: 0.0157, EUR: 0.0143, JPY: 2.5, GBP: 0.0125, SGD: 0.0202, AUD: 0.0241, CAD: 0.0221, HKD: 0.1223, AED: 0.05766, SAR: 0.05888, KRW: 21.9 } };
    else if (u.includes("frankfurter")){ const rates = {}; for (let i = 30; i >= 0; i -= 3) rates[new Date(now - i * 864e5).toISOString().slice(0, 10)] = { USD: 0.0157 + i * 1e-5, EUR: 0.0143, JPY: 2.5, GBP: 0.0125, SGD: 0.0202, AUD: 0.0241, CAD: 0.0221, HKD: 0.1223, KRW: 21.9 }; b = { rates }; }
    else if (u.includes("simple/price")) b = { bitcoin: { php: 4079776, usd: 64164, php_24h_change: -0.83 }, ethereum: { php: 114325, usd: 1798.03, php_24h_change: 1.17 } };
    else if (u.includes("coins/markets")) b = [["bitcoin", 64164, [-0.01, 5.10, -1.10, 11.93, -26.10, -46.22]], ["ethereum", 1798.03, [-0.11, 5.67, 6.35, 20.53, -13.87, -47.27]]]
      .map(([id, p, ch]) => Object.assign({ id, current_price: p }, ...["1h", "24h", "7d", "14d", "30d", "1y"].map((k, i) => ({ ["price_change_percentage_" + k + "_in_currency"]: ch[i] }))));
    else if (u.includes("market_chart")){ const c = usd[u.includes("/bitcoin/") ? "BTC" : "ETH"];
      b = { prices: Array.from({ length: 366 }, (_, k) => [day0 - (365 - k) * 864e5, c[N - 367 + k]]).concat([[now, c[N - 1]]]) }; }
    else if (u.includes("binance")){ const q = new URL(u).searchParams, c = usd[q.get("symbol").replace("USDT", "")], end = +q.get("endTime") || Infinity;
      b = c.map((p, i) => { const o = day0 - (N - 1 - i) * 864e5, op = i ? c[i - 1] : p; return [o, String(op), String(Math.max(op, p) * 1.01), String(Math.min(op, p) * .99), String(p), "1", o + 864e5 - 1]; }).filter(k => k[0] <= end).slice(-(+q.get("limit") || 500)); }
    return b ? new Response(JSON.stringify(b), { status: 200, headers: { "Content-Type": "application/json" } }) : new Response("", { status: 404 }); };
  /* Both forecasts worked out before anything is measured. */
  /* (a phone has no Predictions: its addresses land on Rates) */
  localStorage.removeItem(PK); location.hash = "#/predictions/bitcoin";
  if (!matchMedia("(max-width:820px)").matches) for (let t = 0; t < 400; t++){ const f = JSON.parse(localStorage.getItem(PK) || "{}").fits || {}; if (f.bitcoin && f.ethereum && document.querySelector("#view .cdl-chart .f80")) break; await sleep(50); }
  /* The bill splitter is looked at empty, and as full as it gets: eight people and three bills, with everything on it that can be there. */
  const SK = "opus.generated.split", sk0 = localStorage.getItem(SK), fill = v => { if (v === null) localStorage.removeItem(SK); else localStorage.setItem(SK, v); window.__opus.splitter.load(); };
  const FULL = (() => { const P = ["You", "Ana", "Ben", "Carlo", "Dina", "Emil", "Faye", "Gabriela Buenaventura"].map((name, c) => ({ id: c ? "p" + c : "me", name, c })), all = Object.fromEntries(P.map(p => [p.id, 1])), it = (id, name, n, a, who) => ({ id, name, n, a, who }), date = "2026-12-24";
    const b = (id, name, items, extras, total) => ({ id, name, date, photo: null, items, extras, total }), one = { ...b("s_full", "Kanto Grill", [it("i1", "Chicken inasal", 5, 94500, all), it("i2", "Grilled squid with a long name on the receipt", 2, 1269400, { p1: 1, p2: 2 })], [{ id: "x1", kind: "service", label: "Service charge", a: 0, pct: 10, how: "order", who: {} }], 100000), people: P, tx: "", loans: [] };
    return JSON.stringify({ v: 1, cur: { ...one, more: [b("b_2", "Blue Door Cafe", [it("i3", "Cheesecake", 1, 22000, {})], [], 0), b("b_3", "", [it("i4", "Van home", 1, 180000, all)], [], 0)] }, past: [{ ...one, id: "s_old", name: "An earlier one" }] }); })();
  for (const theme of ["light", "dark"]){
    document.documentElement.dataset.theme = theme;
    for (const route of ["overview", "transactions", "accounts", "loans", "loans/borrowed", "loans/settled", "loans/holding", "loans/sold", "budgets", "budgets/week", "budgets/bills", "budgets/bills paid", "budgets/splitter", "budgets/splitter full", "reports", "rates", "predictions/bitcoin", "predictions/ether", "settings", "settings/accessibility", "settings/categories", "settings/recurring", "settings/budgets", "settings/sync", "settings/data", "settings/keyboard"]){
      const full = route.endsWith(" full"); if (full) fill(FULL); location.hash = "#/" + route.replace(/ (full|paid)$/, ""); await sleep(140);
      /* A day whose bills are paid, pressed: last month always has one. */
      if (route.endsWith(" paid")){ document.querySelector('#view [data-act="cal-step"][data-key="-1"]').click(); await sleep(80); const p = document.querySelector("#view .cal-d .chip-b.paid"); if (p){ p.closest(".cal-d").click(); await sleep(80); } else out.contrast.push(theme + " " + route + ": no paid day to look at"); } if (full){ document.querySelectorAll("#view .bs-r").forEach((r, i) => { if (i < 3) r.click(); }); await sleep(320); }
      /* The sidebar's rows slide and fade by script, which the style above does not stop: measured where they come to rest. */
      document.getElementById("nav").getAnimations({ subtree: true }).forEach(a => { try{ a.finish(); }catch(e){} });
      const cw = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth;
      if (theme === "light"){
        if (sw > cw) out.overflow.push(route + ": page " + (sw - cw) + "px wide");
        document.querySelectorAll("#view *, .top *").forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !el.checkVisibility()) return;
          let sc = el.parentElement, inScroller = false; for (; sc; sc = sc.parentElement){ const o = getComputedStyle(sc).overflowX; if ((o === "auto" || o === "scroll") && sc.scrollWidth > sc.clientWidth){ inScroller = true; break; } }
          if (r.right > cw + 1 && !inScroller){ const k = route + ": " + (el.className && el.className.baseVal === undefined ? el.className : el.tagName) + " +" + Math.round(r.right - cw); if (!seen.has(k)){ seen.add(k); out.overflow.push(k); } }
          /* text cut off inside its own box, where no ellipsis was asked for */
          if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== "ellipsis" && getComputedStyle(el).overflow !== "visible" && el.tagName !== "INPUT" && el.tagName !== "SELECT" && !el.closest(".sr")){
            const k = route + ": clipped " + el.textContent.trim().slice(0, 24); if (!seen.has(k)){ seen.add(k); out.clipped.push(k); } }
        });
      }
      const walker = document.createTreeWalker(document.querySelector(".app"), NodeFilter.SHOW_TEXT);
      for (let n; (n = walker.nextNode()); ){ const t = n.textContent.trim(), el = n.parentElement; if (!t || !el.checkVisibility({ visibilityProperty: true }) || el.closest("svg, .sr, option, .top-title, :disabled")) continue; /* a disabled control is exempt from contrast (WCAG 1.4.3) */
        const cs = getComputedStyle(el); let col = parse(cs.color), op = 1; for (let a = el; a; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity);
        col = [col[0], col[1], col[2], col[3] * op]; const bg = bgOf(el), fg = over(col, bg), r = ratio(fg, bg);
        const px = parseFloat(cs.fontSize), big = px >= 24 || (px >= 18.66 && parseInt(cs.fontWeight) >= 700), need = big ? 3 : 4.5;
        if (r < need){ const k = theme + " " + (el.className || el.tagName) + " " + r.toFixed(2); if (!seen.has(k)){ seen.add(k); out.contrast.push(theme + " " + route + ": \"" + t.slice(0, 22) + "\" " + r.toFixed(2) + " (needs " + need + ") ." + String(el.className).split(" ")[0] + " " + px + "px"); } }
      }
      if (full) fill(sk0); if (route.endsWith(" paid")){ document.querySelector('#view [data-act="cal-step"][data-key="0"]').click(); await sleep(80); }
    }
  }
  document.documentElement.dataset.theme = theme0; location.hash = home;
  window.fetch = realFetch; if (fx0 === null) localStorage.removeItem(FXK); else localStorage.setItem(FXK, fx0);
  if (pk0 === null) localStorage.removeItem(PK); else localStorage.setItem(PK, pk0);
  return out;
})()
