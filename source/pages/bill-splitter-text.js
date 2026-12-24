/* ---- a receipt's text, turned into items ----
   Lines come from a photo or from pasted text. Each amount goes with the words
   on its line or just above it; the lines a receipt adds for itself (service
   charge, tax, tip, discount) are kept apart, and the ones that only restate a
   sum are left out. A receipt says its own total, so the result is checked
   against it: where a price and "2 @ 80.00" disagree, or a tax may or may not
   be in the prices, the reading that adds up is the one taken. Many receipts
   print prices in whole pesos ("Chicken skin 218") and only the total with
   centavos, so each text is read both ways, with and without whole numbers
   counted as prices. */
const Receipt = (() => {
  const letters = v => (String(v).match(/\p{L}/gu) || []).length;
  const NUM = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+\\.\\d{1,2}|\\d+,\\d{2}";
  const num = v => { let t = String(v).replace(/[^\d.,]/g, ""); if (/^\d+,\d{2}$/.test(t)) t = t.replace(",", "."); return Math.round(parseFloat(t.replace(/,/g, "")) * 100); };
  /* The amount a line ends with, if it does: not a price each ("@ 80.00"), and not the tail of a number that was cut short. */
  function endAmount(t, whole){
    const m = new RegExp("^(.*?)(\\(|[-−–]\\s?)?(?:[₱$€£¥#]|php|rp\\.?|\\b[pfr](?=\\d))?\\s*(" + NUM + (whole ? "|\\d{2,6}" : "") + ")\\s*(\\)|-)?\\s*(?:php|[a-z*]{1,2})?\\s*[.|]?$", "i").exec(t); if (!m) return null;
    const before = m[1], at = t.lastIndexOf(m[3]); if (/[\d.,]/.test(t[at - 1] || "") || /(?:@|\b\d{1,3}\s*[x×]|\bat)\s*$/i.test(before)) return null;
    if (/\d[/:-]$/.test(before)) return null;
    return { label: before.trim(), a: num(m[3]) * (m[2] || m[4] ? -1 : 1), short: /\.\d$/.test(m[3]), w: /^\d+$/.test(m[3]) };
  }
  /* "2 x Iced tea", "1 pcs @ 240.00", "Iced tea 2 @ 80.00", "Iced tea 2 80.00": how many, at how much each, of what. */
  function count(label, a, whole){
    const t = label.trim(); let m;
    const N = "(\\d{1,3})", U = "(?:pcs?|pc|x|×|ea|units?|orders?|btl|bot)\\.?", P = "(" + NUM + (whole ? "|\\d{2,6}" : "") + ")";
    if ((m = new RegExp("^(?:₱|#|php|rp|p)?\\.?\\s?" + P + "\\s*(?:@|x|×|\\*)\\s*" + N + "\\s*(?:" + U + ")?$", "i").exec(t)) && +m[2]) return { n: +m[2], unit: num(m[1]), name: "" };
    if ((m = new RegExp("^" + N + "\\s*(?:" + U + ")?\\s*(?:@|x|×|at)\\s*" + P + "?\\s*(.*)$", "i").exec(t)) && +m[1]) return { n: +m[1], unit: m[2] ? num(m[2]) : 0, name: m[3] };
    if ((m = new RegExp("^" + N + "\\s*" + U + "\\s*\\S{0,2}\\s*" + P + "\\s*(.*)$", "i").exec(t)) && +m[1]) return { n: +m[1], unit: num(m[2]), name: m[3] };
    if ((m = new RegExp("^(.*?)\\s+" + N + "\\s*(?:" + U + ")?\\s*(?:@|x|×|at)\\s*" + P + "\\s*$", "i").exec(t)) && +m[2]) return { n: +m[2], unit: num(m[3]), name: m[1] };
    if ((m = new RegExp("^(.*?)\\s+" + N + "\\s+" + P + "$").exec(t)) && +m[2] && +m[2] * num(m[3]) === a) return { n: +m[2], unit: num(m[3]), name: m[1] };
    if ((m = new RegExp("^" + N + "\\s*" + U + "\\s+(.+)$", "i").exec(t)) && +m[1]){ const r = new RegExp("^(.*?)\\s+" + P + "$").exec(m[2]); return r ? { n: +m[1], unit: num(r[2]), name: r[1] } : { n: +m[1], unit: 0, name: m[2] }; }
    if ((m = new RegExp("^" + N + "\\s+(\\p{L}.*)$", "u").exec(t)) && +m[1] && (a == null || a % +m[1] === 0)){ const r = new RegExp("^(.*?)\\s+" + P + "$").exec(m[2]); return r ? { n: +m[1], unit: num(r[2]), name: r[1] } : { n: +m[1], unit: 0, name: m[2] }; }
    if ((m = /^(.*\p{L}.*?)\s*[x×]\s*(\d{1,2})$/iu.exec(t)) && +m[2]) return { n: +m[2], unit: 0, name: m[1] };
    return { n: 0, unit: 0, name: t };
  }
  const SMALL = /^(and|of|with|w|the|in|on|sa|ng|na|at|de|la|a)$/i;
  function tidy(v){
    let t = String(v || "").replace(/^\s*[x×]{1,2}\s+(?=\p{L}{2})/iu, "").replace(/[_~|\\]+/g, " ").replace(/\.{2,}/g, " ").replace(/\s+/g, " ").replace(/^[^\p{L}\p{N}(]+|[^\p{L}\p{N})%]+$/gu, "").trim();
    if (letters(t) < 2) return "";
    const caps = (t.match(/\p{Lu}/gu) || []).length; if (t === t.toUpperCase() || (caps > 3 && caps > letters(t) * .6)) t = t.toLowerCase().replace(/\p{L}[\p{L}'’]*/gu, (w, i) => i && SMALL.test(w) ? w : w[0].toUpperCase() + w.slice(1));
    return t.slice(0, 60);
  }
  /* A photo turns "Subtotal" into "Subttl" or "Sub Tofal": a long word a letter or two off one of these is that word. */
  const KNOWN = ["subtotal", "discount", "service", "total", "amount"];
  const apart = (a, b) => { let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++){ const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); r = n; } return r[b.length]; };
  const near1 = w => w.length < 5 || KNOWN.includes(w) ? w : KNOWN.find(k => w[0] === k[0] && Math.abs(w.length - k.length) < 3 && apart(w, k) <= (k.length > 7 ? 2 : 1)) || w;
  function kindOf(label){
    const t = " " + label.toLowerCase().replace(/[^\p{L}\p{N}%/&.-]+/gu, " ").replace(/\p{L}{5,}/gu, near1).replace(/\bsu[a-z]\W{0,2} ?total\b/, "subtotal").replace(/(\p{L})\.(?=\s|$)/gu, "$1").trim() + " ";
    if (/ less:? vat | vat (exemption|discount|relief) /.test(t)) return "lessvat";
    if (/ (disc|disc\.|discount|discounts|senior|pwd|sc\/pwd|voucher|coupon) /.test(t) && !/before disc/.test(t)) return "discount";
    if (/ (service|serv\.?|svc\.?|svs) ?(charge|chg|chrg|ch|crg|fee)?\.? /.test(t)) return "service";
    if (/ (tip|tips|gratuity) /.test(t)) return "tip";
    if (/ delivery (fee|charge) | packaging | take ?out charge | corkage /.test(t)) return "other";
    if (/ (city|manila|makati|quezon|taguig|pasig|pasay|cebu|davao|laguna|cavite|rizal|bulacan|philippines|street|avenue|barangay|brgy\.?|zip) $/.test(t)) return "skip";
    if (/ sub ?-?total /.test(t) || /^ (food |gross |total |net )?sales /.test(t) && !/vat|excl|exempt|zero|net/.test(t) || /^ gross( amount)? $/.test(t)) return "sub";
    if (/ (am\S{2,4} due|amt\.? due|total due|grand ?total|total amount|bill total|total bill|balance due|total payable|please pay) /.test(t)) return "total";
    if (/^ total \d+ (items?|pcs?) /.test(t)) return "total"; if (/^ total (no of )?(items?|qty|quantity|guests?|pax) /.test(t)) return "skip";
    /* a speck in front of it does not make it something else */
    if (/^ (\S{1,3} )?total /.test(t) && !/ (items?|qty|quantity|disc\w*|vat|tax|sales|paid|change|cash|tender\w*|guests?|pax) /.test(t)) return "total";
    if (/ (vat|tax|gst|hst|pst|sst) /.test(t)) return / (vat ?able|exempt|excl\.?|exclusive|zero|net|less|reg|tin|sales?) /.test(t) ? "skip" : "tax";
    if (/ (vatable|vat-able|excl\.?|zero.?rated|net|change|cash|gcash|maya|card|visa|mastercard|amex|debit|credit|tender(ed)?|payment|paid|rounding|tin|cashier|server|staff|served by|terminal|pos|guests?|pax|covers|invoice|receipt|approval|ref(erence)?|balance|loyalty|points) /.test(t) || /^ (table|date|time|bill|order|check|or|si|min|s\/n|sn|no|qty|description|items?|thank|tel|phone|start) /.test(t) && !/ (juice|soup|rice) /.test(t)) return "skip";
    return "item";
  }
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  /* The first date in it that is not in the future. Written as 03/04, it is read whichever way puts it nearer to today. */
  function dateIn(texts, now){
    const p2 = n => String(n).padStart(2, "0"), ok = (y, m, d) => { y = +y; if (y < 100) y += 2000; m = +m; d = +d; if (m < 1 || m > 12 || d < 1 || d > new Date(y, m, 0).getDate()) return ""; const at = y + "-" + p2(m) + "-" + p2(d); return at <= now && at > (+now.slice(0, 4) - 3) + now.slice(4) ? at : ""; };
    for (const t of texts){ let m;
      if ((m = /\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(t))){ const a = ok(m[1], m[2], m[3]); if (a) return a; }
      if ((m = /\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d\d|\d\d)\b/.exec(t))){ const a = [ok(m[3], m[1], m[2]), ok(m[3], m[2], m[1])].filter(Boolean).sort(); if (a.length) return a[a.length - 1]; }
      if ((m = /\b([a-z]{3})[a-z]*\.?[ -](\d{1,2})(?:st|nd|rd|th)?,?[ -]+(20\d\d|\d\d)\b/i.exec(t))){ const a = ok(m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, m[2]); if (a) return a; }
      if ((m = /\b(\d{1,2})(?:st|nd|rd|th)?[ -]([a-z]{3})[a-z]*\.?,?[ -]+(20\d\d|\d\d)\b/i.exec(t))){ const a = ok(m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1]); if (a) return a; } }
    return ""; }
  /* Every way of choosing from a short list, fewest changes first. */
  const choices = n => Array.from({ length: 1 << n }, (_, i) => i).sort((a, b) => bits(a) - bits(b) || a - b), bits = i => { let c = 0; while (i){ c += i & 1; i >>= 1; } return c; };
  const NAMES = { service: "Service charge", tax: "Tax", tip: "Tip", discount: "Discount", lessvat: "Less VAT", other: "" };

  /* What the lines say it comes to, off by how much of its own total. */
  const comes = r => r.items.reduce((s, x) => s + x.a, 0) + r.extras.reduce((s, x) => s + (x.kind === "discount" ? -x.a : x.a), 0), off = r => r.total && r.items.length ? Math.abs(comes(r) - r.total) / r.total : 9;
  function parse(rows, now){
    const a = pass(rows, now, false), b = pass(rows, now, true);
    if (a.fits || !b.items.length) return a; if (b.fits || !a.items.length) return b;
    return off(a) <= off(b) && (a.total || a.items.length >= b.items.length) ? a : b; }
  /* A quantity in a column of its own goes in front, and a figure split by a space is one figure again. */
  const straight = t => String(t).replace(/\b(rp|php|p)\.\s?(?=\d)/gi, "$1").replace(/^(.*\p{L}.*?)\s{2,}(\d{1,2})\s+(?=\S*\d)/u, "$2 pcs $1  ").replace(/(\d),\s(?=\d{3}(?!\d))/g, "$1,").replace(/(\d)\s?\.\s(?=\d{2}(?!\d))/g, "$1.").replace(/(\d)\s+(?=[.,]\d{2,3}(?!\d))/g, "$1").replace(/\s+/g, " ").trim();
  function pass(rows, now, whole){
    const src = rows.map(r => typeof r === "string" ? { t: r, c: 100 } : r).map(r => ({ t: straight(r.t), c: r.c })).filter(r => r.t);
    const L = src.map((r, i) => { const a = endAmount(r.t, whole); return a ? { ...a, c: r.c, i } : { label: r.t, a: null, c: r.c, i }; });
    /* Above the items stand dates and numbers of its own: a whole number up there is not a price. */
    if (whole){ const end = L.findIndex(r => r.a != null && /^(sub|total)$/.test(kindOf(r.label))), top = src.slice(0, end < 0 ? src.length : end).reduce((h, r, i) => /\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}:\d{2}|\b(tin|vat reg|tel|cashier|invoice|receipt|qty|description|table|order) ?(no|#|:|\b)/i.test(r.t) ? i : h, -1);
      if (L.some((r, i) => i > top && r.a != null && (end < 0 || i < end))) for (let i = 0; i <= top; i++) if (L[i].w) L[i] = { label: src[i].t, a: null, c: src[i].c, i }; }
    const named = r => letters(count(r.label, r.a, whole).name) >= 2, lines = [];
    /* Amounts on lines of their own belong to the labels just above them, in order: one of each, or a column of each. */
    let above = [];
    const label = r => { const c = count(r.label, null, whole), bare = letters(c.name) < 2, last = above[above.length - 1];
      if (bare && c.n && last){ last.n = c.n; last.unit = c.unit; } else if (last && !bare && /^\s*[-–+(]/.test(r.label) && !last.n){ last.label += " " + r.label; } else if (!bare) above.push({ label: r.label, c: r.c, i: r.i, n: 0, unit: 0 }); };
    for (let i = 0; i < L.length; i++){ const r = L[i];
      if (r.a == null){ label(r); continue; }
      if (named(r)){ lines.push({ label: r.label, c: r.c, i: r.i, a: r.a, short: r.short, n: 0, unit: 0 }); above = []; continue; }
      let j = i; while (j + 1 < L.length && L[j + 1].a != null && !named(L[j + 1])) j++;
      const run = L.slice(i, j + 1); if (run.length === 1){ const c = count(r.label, r.a, whole), last = above[above.length - 1]; if (c.n && last){ last.n = c.n; last.unit = c.unit; } }
      const to = above.slice(-run.length); to.forEach((l, k) => lines.push({ label: l.label, c: l.c, i: l.i, a: run[k].a, short: run[k].short, n: l.n, unit: l.unit }));
      above = []; i = j; }
    /* On a leaning photo the total's amount can land just above the word. */
    if (!lines.some(l => kindOf(l.label) === "total")){ const k = L.findIndex((r, i) => i && r.a == null && kindOf(r.label) === "total" && L[i - 1].a != null && !named(L[i - 1]) && !(L[i + 1] && L[i + 1].a != null)); if (k > 0) lines.push({ label: L[k].label, c: L[k].c, i: k, a: L[k - 1].a, short: L[k - 1].short, n: 0, unit: 0 }); }

    let items = []; const extras = [], maybe = []; let sub = 0, total = 0, short = false, shut = false;
    for (const l of lines){ const k = kindOf(l.label), a = l.a;
      if (k === "sub"){ if (!sub) sub = a; shut = shut || items.length > 0; }
      else if (k === "total"){ if (a > 0 && (!total || !shut)){ total = a; short = l.short; } shut = shut || items.length > 0; }
      else if (k === "tax" || k === "lessvat"){ if (a && !maybe.some(x => x.kind === k && Math.abs(x.a) === Math.abs(a))) maybe.push({ kind: k === "tax" ? "tax" : "discount", label: tidy(l.label.replace(/\bamount\b/i, "")) || NAMES[k], a: Math.abs(a) }); }
      else if (k === "service" || k === "tip" || k === "discount" || (k === "other" && a > 0)){ if (a && !extras.some(x => x.kind === k && (k !== "other" || Math.abs(x.a) === Math.abs(a)))) extras.push({ kind: k, label: k === "service" || k === "tip" ? NAMES[k] : tidy(l.label) || NAMES[k], a: Math.abs(a) }); }
      else if (k === "item" && shut && sub && !total && a > 0){ const label = tidy(l.label); if (label && maybe.length < 6) maybe.push({ kind: "other", label, a }); }
      else if (k === "item" && !shut){
        if (a < 0){ extras.push({ kind: "discount", label: tidy(l.label) || "Discount", a: -a }); continue; }
        const c = l.n ? { n: l.n, unit: l.unit, name: l.label } : count(l.label, a, whole), name = tidy(c.name); if (!name || !(a > 0)) continue;
        const n = Math.min(99, Math.max(1, c.n || 1)); items.push({ name, n, a, c: l.c, i: l.i, alt: c.unit && c.unit * n !== a ? c.unit * n : 0 }); } }

    /* What the receipt says it comes to, against what was read. */
    const sum = l => l.reduce((s, x) => s + x.a, 0), signed = x => x.kind === "discount" ? -x.a : x.a, near = (v, t) => short ? v >= t && v < t + 10 : Math.abs(v - t) <= 1;
    const pool = extras.map(x => ({ ...x, on: true })).concat(maybe.map(x => ({ ...x, on: false }))).slice(0, 8), alts = items.filter(x => x.alt).slice(0, 8); let fits = false;
    if (total || sub) search: for (const p of choices(alts.length)){
      const it = sum(items) + alts.reduce((s, x, i) => s + (p >> i & 1 ? x.alt - x.a : 0), 0); if (sub && total && !near(it, sub) && Math.abs(it - sub) > 1) continue;
      for (const e of choices(pool.length)){ const on = pool.map((x, i) => x.on !== !!(e >> i & 1)), v = it + pool.reduce((s, x, i) => s + (on[i] ? signed(x) : 0), 0);
        if (total ? !near(v, total) : !(e === 0 && Math.abs(it - sub) <= 1)) continue;
        alts.forEach((x, i) => { if (p >> i & 1) x.a = x.alt; }); pool.forEach((x, i) => { x.on = on[i]; }); if (total) total = v; fits = items.length > 0; break search; } }
    /* The two sums disagree with each other: go by the total alone. */
    if (!fits && total && sub) for (const e of choices(pool.length)){ const on = pool.map((x, i) => x.on !== !!(e >> i & 1)), v = sum(items) + pool.reduce((s, x, i) => s + (on[i] ? signed(x) : 0), 0);
      if (near(v, total)){ pool.forEach((x, i) => { x.on = on[i]; }); total = v; fits = items.length > 0; break; } }
    /* Still not: one line that is no item of the bill, or the first few, may have been taken for some. Without it, does the rest come to the total? */
    if (!fits && total && items.length > 2){ const was = items, less = [...was.map((x, i) => was.filter((_, k) => k !== i)), ...[2, 3, 4].filter(d => was.length > d + 1).map(d => was.slice(d))];
      hunt: for (const l of less) for (const e of choices(pool.length)){ const on = pool.map((x, i) => x.on !== !!(e >> i & 1)), v = sum(l) + pool.reduce((s, x, i) => s + (on[i] ? signed(x) : 0), 0);
        if (Math.abs(v - total) <= 1 && bits(e) < 2){ items = l; pool.forEach((x, i) => { x.on = on[i]; }); fits = true; break hunt; } } }
    /* The place is named at the top, above the first item, on a line with no price. It is never one of the items; when in doubt it is left for you to say. */
    const first = Math.min(...lines.map(l => l.i), ...L.filter(r => r.a != null).map(r => r.i), src.length);
    const shop = src.slice(0, Math.min(8, first)).find(r => r.c >= 70 && letters(r.t) >= 4 && letters(r.t) > r.t.length * .6 && !/\d{3}/.test(r.t) && !endAmount(r.t, true) && kindOf(r.t) === "item" && !/owned|operated|tin\b|receipt|invoice|welcome|street|\bst\b|\bave|city|unit|level|floor|copy|dine|take ?out|amount|price/i.test(r.t));
    return { name: shop ? tidy(shop.t).replace(/^the (?=.{4})/i, "") : "", date: dateIn(src.map(r => r.t), now), total, fits,
      sure: items.length ? Math.min(...items.map(x => x.c)) : 0, off: total && items.length ? Math.abs(sum(items) + pool.reduce((s, x) => s + (x.on ? signed(x) : 0), 0) - total) : 1e9, items: items.map(({ name, n, a }) => ({ name, n, a })), extras: pool.filter(x => x.on).map(({ kind, label, a }) => ({ kind, label, a })) };
  }

  /* Pieces of text with their places on the photo, put back into lines. Paper
     curls and photos lean, so a piece is matched to the one on its left by
     where that one's own baseline would be by then, not by its height. */
  function assemble(list){
    const L = list.map(l => ({ ...l, t: l.t.trim() })).filter(l => l.t && /[\p{L}\p{N}]/u.test(l.t) && (l.c >= 35 || /\d[.,]\d/.test(l.t)) && l.x1 > l.x0 && l.y1 > l.y0); if (!L.length) return [];
    const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1], h = mid(L.map(l => l.y1 - l.y0));
    const tilt = L.filter(l => l.c >= 60 && l.x1 - l.x0 > 3 * h).map(l => ({ y: l.b[1], w: l.x1 - l.x0, s: (l.b[3] - l.b[1]) / Math.max(1, l.b[2] - l.b[0]) })).filter(t => Math.abs(t.s) < .3);
    const slope = y => { let a = 0, b = 0; tilt.forEach(t => { const w = t.w * Math.exp(-(((y - t.y) / (8 * h)) ** 2)); a += w * t.s; b += w; }); return b > 1e-6 ? a / b : 0; };
    const pairs = []; L.forEach((r, i) => L.forEach((l, j) => { if (i === j || l.x1 > r.x0 + h * .6 || l.x0 >= r.x0) return;
      const d = Math.abs(l.b[3] + slope(l.b[3]) * (r.x0 - l.x1) - r.b[1]); if (d < h * .6) pairs.push({ i, j, d: d + (r.x0 - l.x1) / 400 * h * .1 }); }));
    pairs.sort((a, b) => a.d - b.d); const left = new Map(), right = new Map(); pairs.forEach(({ i, j }) => { if (!left.has(i) && !right.has(j)){ left.set(i, j); right.set(j, i); } });
    const cx = mid(L.map(l => (l.x0 + l.x1) / 2));
    return L.map((l, i) => i).filter(i => !left.has(i)).map(i => { const s = [L[i]]; for (let k = i; right.has(k); ){ k = right.get(k); s.push(L[k]); } const f = s[0];
      return { t: s.reduce((t, x, k) => !k ? x.t : /\d$/.test(t) && /^[.,]?\s?\d{2}(\s?[a-z*]{1,2})?$/i.test(x.t) && x.x0 - s[k - 1].x1 < h * 1.3 ? t + "." + x.t.replace(/^[.,]?\s?/, "") : t + "  " + x.t, ""), c: f.c, y: f.b[1] + slope(f.b[1]) * (cx - f.x0) }; }).sort((a, b) => a.y - b.y).map(({ t, c }) => ({ t, c }));
  }
  /* The same item read twice: the fuller reading, unless it is fuller for the specks picked up with it. */
  const worth = n => letters(n) - 3 * (n.match(/[^\p{L}\s'’&().-]/gu) || []).length - 3 * (n.match(/(^|\s)\p{L}(?=\s|$)/gu) || []).length;
  function better(a, b){ if (a.items.length === b.items.length && a.items.every((x, i) => x.a === b.items[i].a)) a.items.forEach((x, i) => { const y = b.items[i]; if (worth(y.name) > worth(x.name)) x.name = y.name; if (x.n === 1 && y.n > 1) x.n = y.n; });
    if (worth(b.name) > worth(a.name)) a.name = b.name; if (!a.date) a.date = b.date; return a; }
  return { parse, assemble, better };
})();
