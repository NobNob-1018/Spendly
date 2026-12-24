/* ---- the forecast ----
   Pure arithmetic: no page, no storage. It is written as one function so the
   same code can run in a background worker (a long sum never holds up the page)
   or, where workers are not allowed, here.
   No single price is forecast past the next days: of about 670 ways tried
   (trends, averages, cycles, look-alikes, regressions, boosted trees, a small
   neural network, with market, on-chain and futures data), none beat "no
   change" in every period tested. How FAR the price moves can be forecast, so
   that is what this does, from the coin's own past.
   - Swings: the usual daily move over the last 90 days and over the last year,
     blended (their geometric mean), so a storm counts but does not take over.
   - Every third day of the four years before is a start. What the price did
     over the same number of days from each, divided by the swings of its time
     and multiplied by today's, is one way things could go from here.
   - The ranges: the distance 8 in 10 (and 5 in 10) of those moves stayed inside.
   - The predicted candles: two real stretches of three months, see picker.
   Learning from the whole history instead, equally or with recent years
   counting more, scored no better on either coin; nor did eight other ways
   to read today's swings.
   - The test: the same sum from every week since there was history enough, each
     from what was known on its day, against what happened. */
function ModelFactory(){
  const TOL = .1, WIN = 1460, STEP = 3, YEAR = 365, FEW = 40, AHEAD = [7, 30, 91, 181];
  /* The predicted candles: three months make a stretch, and two of them a forecast; a few more days are kept for a device that has been offline;
     and which share of all the swings from lowest to highest counts as usual. */
  const SPAN = 91, LONG = 106, USUAL = [.4, .6];
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const mean = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
  const UP = Math.log(1 + TOL), DN = Math.log(1 - TOL);
  /* The point below which a share p of the sorted a falls. */
  const quant = (a, p) => { const i = (a.length - 1) * p, k = Math.floor(i); return a[k] + (a[Math.min(k + 1, a.length - 1)] - a[k]) * (i - k); };

  /* About the same for an unsorted a, which it stirs, without sorting all of it. */
  const rank = (a, p) => { const k = Math.round((a.length - 1) * p); let l = 0, r = a.length - 1; while (l < r){ const v = a[k]; let i = l, j = r; while (i <= j){ while (a[i] < v) i++; while (a[j] > v) j--; if (i <= j){ const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; } } if (j < k) l = i; if (k < i) r = j; } return a[k]; };

  /* Log prices and the swings of each day (sd, per day) from the closes up to it. */
  function prep(closes){
    const y = Float64Array.from(closes, Math.log), n = y.length, S = new Float64Array(n), Q = new Float64Array(n);
    for (let t = 1; t < n; t++){ const r = y[t] - y[t - 1]; S[t] = S[t - 1] + r; Q[t] = Q[t - 1] + r * r; }
    const sd = (t, k) => { const w = Math.min(k, t), m = (S[t] - S[t - w]) / w; return Math.sqrt(Math.max(1e-8, (Q[t] - Q[t - w]) / w - m * m)); };
    /* with a few years to learn from, the first year only measures swings; a short history (one year, from CoinGecko) starts sooner */
    const start = n >= 3 * YEAR ? YEAR : Math.min(60, n - 1), vol = new Float64Array(n);
    for (let t = start; t < n; t++) vol[t] = Math.sqrt(sd(t, 90) * sd(t, YEAR));
    return { y, n, start, vol, sd };
  }
  /* The past moves over h days that had finished by day T, each in swings of its own time; null when there are too few. */
  function moves(A, T, h){
    const { y, vol } = A, a = []; for (let i = Math.max(A.start, T - WIN); i + h <= T; i += STEP) a.push((y[i + h] - y[i]) / (vol[i] * Math.sqrt(h)));
    return a.length >= FEW ? a : null;
  }
  /* The ranges h days from day T, as log distances from the price that day, and the chance of being within 10% of it. */
  function band(A, T, h, last){
    const a = moves(A, T, h) || (last && last.a); if (!a) return null;
    const w = A.vol[T] * Math.sqrt(h), s = Float64Array.from(a, Math.abs).sort(); let near = 0; for (const v of a){ const m = v * w; if (m >= DN && m <= UP) near++; }
    return { a, r80: quant(s, .8) * w, r50: quant(s, .5) * w, near: near / a.length };
  }
  /* Every day ahead, 1 to H. A range never narrows and the chance never grows with time: a dip is only the sample. */
  function look(A, T, H){
    const r80 = [], r50 = [], near = []; let last = null, a = 0, b = 0, c = 1;
    for (let h = 1; h <= H; h++){ last = band(A, T, h, last); if (!last) return null; a = Math.max(a, last.r80); b = Math.max(b, last.r50); c = Math.min(c, last.near); r80.push(a); r50.push(b); near.push(c); }
    return { r80, r50, near };
  }
  /* The predicted candles replay a real past stretch of three months. It is picked for two things, from all those finished in the last four
     years: its swing from lowest to highest is a usual one, staying inside the 80% range, and it runs closest to all the others. Its own
     overall drift is taken out first: which way the price goes could not be forecast, how much it swings could. All in swings of its own time.
     Gives a function of the day T, to be called with days that never go back: it keeps each stretch's distance to the others as it goes.
     It answers with the best stretch and the next best that shares no day with it, for the three months after. (One stretch of six months
     was further off: 34% against 30% for Bitcoin, 39% against 34% for Ether.) */
  const swing = (p, n = SPAN) => { let hi = 0, lo = 0; for (let h = 0; h < n; h++){ if (p[h] > hi) hi = p[h]; if (p[h] < lo) lo = p[h]; } return hi - lo; };
  function picker(A){
    const { y, vol, start } = A, pool = []; let next = 0;
    const far = (a, b) => { let s = 0; for (let h = 2; h < SPAN; h += STEP) s += Math.abs(a.m[h] - b.z[h]); return s; };
    return T => {
      if (!pool.length) next = Math.max(next, Math.ceil(Math.max(start, T - WIN) / STEP) * STEP);
      for (; next + LONG <= T; next += STEP){
        const i = next, z = new Float64Array(SPAN); for (let h = 0; h < SPAN; h++) z[h] = (y[i + h + 1] - y[i]) / vol[i];
        const b = { i, z, m: z.map((v, h) => v - z[SPAN - 1] * (h + 1) / SPAN), off: 0 }; b.raw = swing(z); b.own = swing(b.m); b.off = far(b, b);
        for (const o of pool){ b.off += far(b, o); o.off += far(o, b); } pool.push(b); }
      while (pool.length && pool[0].i < T - WIN){ const o = pool.shift(); for (const b of pool) b.off -= far(b, o); }
      if (pool.length < FEW) return null;
      const s = Float64Array.from(pool, b => b.raw).sort(), lo = quant(s, USUAL[0]), hi = quant(s, USUAL[1]), edge = [];
      const near = pool.filter(b => b.own >= lo && b.own <= hi), w = new Float64Array(pool.length); if (near.length) for (let h = 2; h < SPAN; h += STEP){ for (let i = 0; i < w.length; i++) w[i] = Math.abs(pool[i].z[h]); edge.push(rank(w, .8)); }
      for (const b of near){ b.out = 0; for (let j = 0; j < edge.length; j++) if (Math.abs(b.m[2 + j * STEP]) > edge[j]) b.out++; }
      const first = L => L.reduce((a, b) => !a || b.out < a.out || (b.out === a.out && b.off < a.off) ? b : a, null);
      const one = first(near) || pool.reduce((a, b) => Math.abs(b.own - lo) < Math.abs(a.own - lo) ? b : a); return [one, first(near.filter(b => Math.abs(b.i - one.i) >= SPAN))].filter(Boolean).map(b => b.i);
    };
  }
  /* The stretch from day i, day by day for n days, as log distances from the price on day T, at that day's swings. */
  function replay(A, i, T, n){
    const { y, vol } = A, k = vol[T] / vol[i], g = (y[i + SPAN] - y[i]) / SPAN; return Array.from({ length: n }, (_, h) => (y[i + h + 1] - y[i] - g * (h + 1)) * k);
  }

  /* The stretches from the days in list, one after the other: three months of each, and a few more days of the last. */
  const chain = (A, list, T) => list.flatMap((i, j) => replay(A, i, T, j < list.length - 1 ? SPAN : LONG));
  /* The rest of a forecast m from its day b, for n days, on from the price then: how far that is from where the forecast had it closes over three months. */
  const onward = (m, b, n) => { const m0 = b > 0 ? m[b - 1] : 0; return m.slice(b, b + n).map((v, j) => v - m0 * Math.max(0, 1 - (j + 1) / SPAN)); };

  /* The same forecast from every seventh day once two years could be learned from, against what happened. */
  function backtest(A){
    const t0 = A.start + 2 * YEAR, n = A.n; if (A.start < YEAR || t0 + AHEAD[1] + 200 > n) return null;
    const h = AHEAD.map(h => ({ h, n: 0, in80: 0, in50: 0, said: 0, was: 0, off: 0, k: 0 })), recent = n - 1 - 2 * YEAR, pick = picker(A), c = [SPAN, 2 * SPAN].map(d => ({ d, n: 0, all: 0, flat: 0, n2: 0, all2: 0, big: [] }));
    for (let T = t0; T < n - 1; T += 7){
      h.forEach(a => { if (T + a.h >= n) return; const b = band(A, T, a.h); if (!b) return; const m = A.y[T + a.h] - A.y[T]; a.n++; if (Math.abs(m) <= b.r80) a.in80++; if (Math.abs(m) <= b.r50) a.in50++; a.said += b.near; if (m >= DN && m <= UP) a.was++; });
      const b = T + SPAN < n ? pick(T) : null; if (!b) continue;
      const m = chain(A, b, T).slice(0, Math.min(2 * SPAN, n - 1 - T)), was = m.map((_, j) => A.y[T + j + 1] - A.y[T]), miss = m.map((v, j) => Math.abs(Math.exp(v - was[j]) - 1));
      h.forEach(a => { if (a.h <= m.length){ a.off += miss[a.h - 1]; a.k++; } });
      c.forEach(a => { if (m.length < a.d) return; const all = mean(miss.slice(0, a.d)); a.n++; a.all += all; a.flat += mean(was.slice(0, a.d).map(v => Math.abs(Math.exp(-v) - 1))); a.big.push(swing(m, a.d) / swing(was, a.d)); if (T >= recent){ a.n2++; a.all2 += all; } }); }
    return { t0, path: c[1].n ? c.map(a => ({ n: a.n, all: a.all / a.n, flat: a.flat / a.n, all2: a.n2 ? a.all2 / a.n2 : null, swing: quant(a.big.sort((a, b) => a - b), .5) })) : null,
      h: h.filter(a => a.n >= 30).map(a => ({ h: a.h, n: a.n, c80: a.in80 / a.n, c50: a.in50 / a.n, said: a.said / a.n, was: a.was / a.n, off: a.k ? a.off / a.k : null })) };
  }

  /* The usual chart signals, from daily closes (the last one is now). */
  function signals(c){
    const n = c.length, last = c[n - 1], sma = k => n >= k ? mean(c.slice(n - k)) : null;
    let rsi = null;
    if (n > 15){ let ag = 0, al = 0; for (let t = 1; t <= 14; t++){ const d = c[t] - c[t - 1]; if (d > 0) ag += d; else al -= d; } ag /= 14; al /= 14;
      for (let t = 15; t < n; t++){ const d = c[t] - c[t - 1]; ag = (ag * 13 + Math.max(d, 0)) / 14; al = (al * 13 + Math.max(-d, 0)) / 14; }
      rsi = al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
    const hi = Math.max(...c.slice(Math.max(0, n - 366)));
    return { last, s50: sma(50), s200: sma(200), rsi, hi, off: last / hi - 1 };
  }

  /* Everything the page needs, as plain numbers a worker can send back.
     early: the closes from before the first of closes, from an older source.
     back: how many days before the last close to pick the predicted candles (0: at that close, as the test does). */
  function run(closes, H, early, back = 0){
    const long = early && early.length ? early.concat(closes) : closes, off = long.length - closes.length, r5 = x => Math.round(x * 1e5) / 1e5, A = prep(long), T = A.n - 1, f = look(A, T, H), bt = backtest(A), now = moves(A, T, 7);
    if (!f) throw new Error("too little history");
    const P = T - back, b = P > A.start ? picker(A)(P) : null;
    return { n: closes.length, early: off, r80: f.r80.map(r5), r50: f.r50.map(r5), near: f.near.map(r5), starts: now ? now.length : 0, bt: bt && { ...bt, t0: bt.t0 - off },
      path: b ? { back, parts: b.map(i => ({ from: i - off, k: r5(A.vol[P] / A.vol[i]) })), m: chain(A, b, P).map(r5) } : null,
      vol: { now: A.sd(T, 30) * Math.sqrt(YEAR), usual: A.sd(T, WIN) * Math.sqrt(YEAR), blend: A.vol[T] * Math.sqrt(YEAR), month: quant(Float64Array.from(moves(A, T, 30) || now || [0], Math.abs).sort(), .5) * A.vol[T] * Math.sqrt(30) } };
  }
  return { rng, prep, moves, band, look, picker, chain, onward, backtest, signals, run, TOL, AHEAD, SPAN };
}
const Model = ModelFactory();
