/* ---- reading a photo ----
   The photo is read on this device, by PaddleOCR, an open source text reader
   made for photos, on Microsoft's ONNX Runtime. Two small networks: one finds
   the lines of text, wherever they are and however they lean, the other reads
   them one by one. Their files are fetched the first time a photo is read,
   checked against the fingerprints below and kept; the photo itself is never
   sent anywhere. The reader runs in a worker of its own, which can see the
   picture it is handed and nothing else: not the books, not the sync token,
   and not the network. */
const Reader = (() => {
  const JS = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/", NET = "https://huggingface.co/PaddlePaddle/", KEEP = "opus-reader-2";
  const PART = {
    engine: [JS + "ort.wasm.min.js", "ZUQ16tLYI+VtWJPsU75J9t236CcJZWGq5jUBBxRwzyM=", 145070],
    simd: [JS + "ort-wasm-simd.wasm", "Z4P81mR84bQmpSfDFBKpxAiUVS+qYJ6ckxsyOaNDgHE=", 10551547],
    plain: [JS + "ort-wasm.wasm", "lpr9AMea/q0oqQtqzQG9ZKvktayLyWUMPe4678bgzqY=", 9726745],
    find: [NET + "PP-OCRv5_mobile_det_onnx/resolve/e6f4fa85f00e168c862bc462aebca69eef9b3d3d/inference.onnx", "pDGYVlnckhl0F3qVrc+7kP2eUZiaXgTXDQt19Ze25h0=", 4826518],
    read: [NET + "en_PP-OCRv5_mobile_rec_onnx/resolve/3fafbc3b5dcf93dd72add9f48368be8a3a2cd33b/inference.onnx", "tfgz38XQ63HaOXtO+gbr7um0MbaQpH1q9A132Oq8VX8=", 7848423] };
  /* The characters the second network knows, in its own order. */
  const SIGNS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!\"#$%&'()*+,-./:;<=>?@[\\]_`{|}^~©®℉№Ω℮™∆✓✔✗✘✕☑☒●▪▫◼▶◀⬆¤¦§¨ª«¬¯°²³´µ¶¸¹º»¼½¾¿×‐‑‒—―‖‗‘’‚‛“”„‟†‡‣․…‧‰‴‵‶‷‸‹›※‼‽‾−₤₡₹₽₴₿¢€£¥ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹⅺⅻ➀➁➂➃➄➅➆➇➈➉➊➋➌➍➎➏➐➑➒➓❶❷❸❹❺❻❼❽❾❿①②③④⑤⑥⑦⑧⑨⑩↑→↓↕←↔⇒⇐⇔∀∃∄∴∵∝∞∩∪∂∫∬∭∮∯∰∑∏√∛∜∱∲∳∶∷∼∖∗≈≠≡≤≥⊂⊃⊥⊾⊿□∥∋ƒ′″ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρσςτυφχψωÅℏ⌀⍺⍵𝑢𝜓०‥︽﹥•÷∕∙⋅·±∓∟∠∡∢℧☺";
  /* Does this browser have the faster arithmetic the first of the two engines needs? */
  const SIMD = (() => { try{ return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); }catch(e){ return false; } })();
  const oops = t => Object.assign(new Error(t), { said: true });
  async function part(k, got){
    const [url, sum, size] = PART[k]; let c = null, hit = null;
    try{ c = await caches.open(KEEP); hit = await c.match(url); }catch(e){}
    let buf; if (hit){ buf = await hit.arrayBuffer(); got(size); }
    else { let res; try{ res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }); }catch(e){} if (!res || !res.ok) throw oops("The text reader could not be fetched. It is needed once, over the internet. Until then, paste the text or type the items in.");
      const r = res.body.getReader(), bits = []; let n = 0; try{ for (;;){ const { done, value } = await r.read(); if (done) break; bits.push(value); n += value.length; got(value.length); } }catch(e){ throw oops("The connection dropped while the text reader was being fetched. Try again, or type the items in."); }
      buf = new Uint8Array(n); let at = 0; bits.forEach(b => { buf.set(b, at); at += b.length; }); buf = buf.buffer; }
    const sha = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))));
    if (sha !== sum){ if (c) c.delete(url).catch(() => {}); throw oops("The text reader that arrived is not the one expected, so it was not used. Paste the text or type the items in."); }
    if (!hit && c) try{ await c.put(url, new Response(buf.slice(0))); }catch(e){}
    return buf; }

  /* ---- in the worker ----
     Every way out is taken away before the engine's own code runs. It asks for
     its other half with fetch, so what is left of fetch hands it exactly that. */
  const SHUT = `let half = null; for (const k of ["importScripts","XMLHttpRequest","WebSocket","WebTransport","EventSource","indexedDB","caches","BroadcastChannel","Worker","SharedWorker"]){ try{ Object.defineProperty(self, k, { value: undefined, configurable: false, writable: false }); }catch(e){} }
Object.defineProperty(self, "fetch", { value: async () => { if (!half) throw new Error("not allowed"); const b = half; half = null; return new Response(b, { headers: { "Content-Type": "application/wasm" } }); }, configurable: false, writable: false });\n`;
  function inside(){
    let find, read, signs; const T = (d, s) => new ort.Tensor("float32", d, s), one = async (net, t) => (await net.run({ [net.inputNames[0]]: t }))[net.outputNames[0]];
    /* Blue, green, red, each a plane of its own: the order these networks were taught in. */
    const planes = (p, n, m, d) => { const f = new Float32Array(3 * n); for (let c = 0; c < 3; c++){ const o = c * n, s = 2 - c; for (let i = 0; i < n; i++) f[o + i] = (p[i * 4 + s] / 255 - m[c]) / d[c]; } return f; };
    /* Each patch that is likely text, and the smallest slanted box round it, let
       out a little, since the network marks a patch smaller than the text is. */
    function boxes(m, w, h){
      const n = w * h, seen = new Uint8Array(n), st = new Int32Array(n), out = [], cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const half = l => { const k = []; for (const q of l){ while (k.length > 1 && cross(k[k.length - 2], k[k.length - 1], q) <= 0) k.pop(); k.push(q); } k.pop(); return k; };
      for (let s = 0; s < n; s++){ if (seen[s] || m[s] <= .3) continue; let top = 0, sum = 0, cnt = 0; const rows = new Map(); st[top++] = s; seen[s] = 1;
        while (top){ const q = st[--top], x = q % w, y = (q - x) / w, e = rows.get(y); sum += m[q]; cnt++; if (!e) rows.set(y, [x, x]); else if (x < e[0]) e[0] = x; else if (x > e[1]) e[1] = x;
          for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++){ const u = x + i, v = y + j; if (u < 0 || v < 0 || u >= w || v >= h) continue; const t = v * w + u; if (!seen[t] && m[t] > .3){ seen[t] = 1; st[top++] = t; } } }
        if (cnt < 12 || sum / cnt < .5) continue;
        const pts = []; rows.forEach(([a, b], y) => pts.push([a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1])); pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const hull = half(pts).concat(half(pts.reverse())); let best = null;
        hull.forEach((a, i) => { const b = hull[(i + 1) % hull.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), z = Math.sin(t); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
          for (const q of hull){ const u = q[0] * c + q[1] * z, v = q[1] * c - q[0] * z; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, t, w: u1 - u0, h: v1 - v0, u: (u0 + u1) / 2, v: (v0 + v1) / 2 }; });
        let t = best.t, bw = best.w, bh = best.h; const cx = best.u * Math.cos(t) - best.v * Math.sin(t), cy = best.u * Math.sin(t) + best.v * Math.cos(t), swap = d => { const k = bw; bw = bh; bh = k; t += d; };
        /* Text runs along the long side, unless the patch is about square: a lone figure is upright. */
        if (bw < bh) swap(Math.PI / 2); while (t > Math.PI / 2) t -= Math.PI; while (t <= -Math.PI / 2) t += Math.PI; if (Math.abs(t) > Math.PI / 4 && bw < bh * 1.5) swap(t > 0 ? -Math.PI / 2 : Math.PI / 2);
        const d = bw * bh * 1.6 / (2 * (bw + bh)); bw += 2 * d; bh += 2 * d; if (Math.min(bw, bh) >= 6) out.push({ cx, cy, w: bw, h: bh, t }); }
      return out; }
    const jobs = {
      async boot(m){ half = m.wasm; signs = ["", ...m.signs, " "]; ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.logLevel = "error"; const o = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
        find = await ort.InferenceSession.create(new Uint8Array(m.find), o); read = await ort.InferenceSession.create(new Uint8Array(m.read), o); },
      async find({ d, w, h }){ const r = await one(find, T(planes(d, w * h, [.406, .456, .485], [.225, .224, .229]), [1, 3, h, w])); return boxes(r.data, w, h); },
      /* What each narrow slice of the line most looks like; the same sign twice running is one sign. */
      async read({ d, w, h }){ const r = await one(read, T(planes(d, w * h, [.5, .5, .5], [.5, .5, .5]), [1, 3, h, w])), [, n, k] = r.dims, v = r.data; let t = "", last = 0, sum = 0, cnt = 0;
        for (let i = 0; i < n; i++){ let b = 0, m = -1; for (let j = i * k, e = j + k, q = 0; j < e; j++, q++) if (v[j] > m){ m = v[j]; b = q; } if (b && b !== last){ t += signs[b] || ""; sum += m; cnt++; } last = b; }
        return { t, c: cnt ? sum / cnt * 100 : 0 }; } };
    let line = Promise.resolve(); self.onmessage = ev => { const m = ev.data; line = line.then(() => jobs[m.job](m)).then(r => self.postMessage({ id: m.id, r }), e => self.postMessage({ id: m.id, e: String(e && e.message || e) })); }; }

  /* ---- outside it ---- */
  let w = null, urls = [], waits = new Map(), n = 0, idle = 0, booting = null;
  function stop(){ clearTimeout(idle); if (w) w.terminate(); w = null; booting = null; urls.forEach(u => URL.revokeObjectURL(u)); urls = []; const l = [...waits.values()]; waits = new Map(); l.forEach(p => p[1](oops("Reading stopped."))); }
  const ask = (job, m, hand) => new Promise((yes, no) => { if (!w) return no(oops("Reading stopped.")); const id = ++n; waits.set(id, [yes, no]); w.postMessage({ id, job, ...m }, hand || []); });
  const start = say => booting || (booting = (async () => {
    try{ caches.delete("opus-reader-1").catch(() => {}); }catch(e){}
    const keys = ["engine", SIMD ? "simd" : "plain", "find", "read"], all = keys.reduce((s, k) => s + PART[k][2], 0); let got = 0;
    const [engine, wasm, find, read] = await Promise.all(keys.map(k => part(k, x => { got += x; say("Getting the text reader…", Math.min(1, got / all)); })));
    say("Starting the text reader…", 1); const u = URL.createObjectURL(new Blob([SHUT, engine, "\n(" + inside + ")();"], { type: "text/javascript" })); urls.push(u); w = new Worker(u);
    w.onerror = () => { const l = [...waits.values()]; waits = new Map(); stop(); l.forEach(p => p[1](oops("The text reader does not run in this browser. Paste the text or type the items in."))); };
    w.onmessage = ({ data: m }) => { const p = waits.get(m.id); if (!p) return; waits.delete(m.id); m.e === undefined ? p[0](m.r) : p[1](new Error(m.e)); };
    await ask("boot", { wasm, find, read, signs: Array.from(SIGNS) }, [wasm, find, read]);
  })().catch(e => { stop(); throw e; }));

  const paper = (cw, ch) => { const c = document.createElement("canvas"); c.width = cw; c.height = ch; const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, cw, ch); return x; };
  const dots = x => { const { width, height } = x.canvas, d = x.getImageData(0, 0, width, height).data; x.canvas.width = 0; return { d, w: width, h: height }; };
  /* Where the lines of text are, with the photo's long side drawn this many points long. */
  async function lines(img, long){ const k = Math.min(4, long / Math.max(img.width, img.height)), to = v => Math.max(32, Math.round(v * k / 32) * 32), x = paper(to(img.width), to(img.height)), sx = img.width / x.canvas.width, sy = img.height / x.canvas.height;
    x.drawImage(img, 0, 0, x.canvas.width, x.canvas.height); const m = dots(x), l = (await ask("find", m, [m.d.buffer])).map(b => ({ cx: b.cx * sx, cy: b.cy * sy, w: b.w * sx, h: b.h * sy, t: b.t }));
    /* A lone "1" is taller than it is wide, and looks like a line running upwards: it runs the way the long lines do. */
    const long1 = l.filter(b => b.w > b.h * 2.5), way = long1.length > 2 ? mid(long1.map(b => b.t)) : 0; if (Math.abs(way) < Math.PI / 4) l.forEach(b => { if (Math.abs(b.t - way) > Math.PI / 4 && b.w < b.h * 5){ b.t += b.t > way ? -Math.PI / 2 : Math.PI / 2; const k = b.w; b.w = b.h; b.h = k; } }); return l; }
  /* One line, cut out of the photo itself and laid level, as tall as the network was taught on. */
  async function words(img, b, over = 0){ const k = 48 / b.h, x = paper(Math.max(16, Math.min(1600, Math.round(b.w * k))), 48); x.translate(x.canvas.width / 2, 24); x.scale(k, k); x.rotate(over - b.t); x.drawImage(img, -b.cx, -b.cy); const m = dots(x); return ask("read", m, [m.d.buffer]); }
  const turned = async (img, a) => { const q = Math.abs(Math.sin(a)) > .5, x = paper(q ? img.height : img.width, q ? img.width : img.height); x.translate(x.canvas.width / 2, x.canvas.height / 2); x.rotate(a); x.drawImage(img, -img.width / 2, -img.height / 2); const r = await createImageBitmap(x.canvas); x.canvas.width = 0; img.close(); return r; };
  const mid = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
  /* The photo the right way up, cut down to the part with writing on it, and how tall that writing is.
     Finding text takes as long as the picture is big, so this first look is a small one. */
  async function settle(img){
    const see = async k => (await lines(img, k)).filter(b => b.w > b.h * 1.2);
    let bs = await see(640); if (bs.length < 6) bs = await see(1280); if (bs.length < 3) return { img, h: 0 };
    const long = bs.filter(b => b.w > b.h * 2.5), on = long.filter(b => Math.abs(b.t) > Math.PI / 4).length; if (long.length > 3 && on > long.length / 2){ img = await turned(img, Math.PI / 2); bs = await see(640); if (bs.length < 3) return { img, h: 0 }; }
    const some = bs.slice().sort((a, b) => b.w / b.h - a.w / a.h).slice(0, 5), sure = async o => { let s = 0; for (const b of some) s += (await words(img, b, o)).c; return s / some.length; }, up = await sure(0);
    if (up < 80 && await sure(Math.PI) > up + 8){ img = await turned(img, Math.PI); bs.forEach(b => { b.cx = img.width - b.cx; b.cy = img.height - b.cy; }); }
    const h = mid(bs.map(b => b.h)), side = (f, s) => bs.map(b => f(b) + s * (Math.abs(Math.cos(b.t)) * b.w + Math.abs(Math.sin(b.t)) * b.h) / 2), tall = (f, s) => bs.map(b => f(b) + s * (Math.abs(Math.sin(b.t)) * b.w + Math.abs(Math.cos(b.t)) * b.h) / 2);
    const x0 = Math.max(0, Math.min(...side(b => b.cx, -1)) - h * 2), x1 = Math.min(img.width, Math.max(...side(b => b.cx, 1)) + h * 2), y0 = Math.max(0, Math.min(...tall(b => b.cy, -1)) - h * 2), y1 = Math.min(img.height, Math.max(...tall(b => b.cy, 1)) + h * 2);
    const cut = await createImageBitmap(img, Math.round(x0), Math.round(y0), Math.max(8, Math.round(x1 - x0)), Math.max(8, Math.round(y1 - y0))); img.close(); return { img: cut, h }; }
  async function look(img, long, say){ const bs = await lines(img, long), out = []; let i = 0;
    for (const b of bs){ const r = await words(img, b); say(++i / bs.length); r.t = r.t.trim(); if (!r.t || r.c < 50 && !(r.c >= 35 && /\d[.,]\d/.test(r.t))) continue;
      const c = Math.cos(b.t), s = Math.sin(b.t), at = (u, v) => [b.cx + u * b.w / 2 * c - v * b.h / 2 * s, b.cy + u * b.w / 2 * s + v * b.h / 2 * c], q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
      out.push({ t: r.t, c: r.c, x0: Math.min(q[0][0], q[3][0]), x1: Math.max(q[1][0], q[2][0]), y0: Math.min(q[0][1], q[1][1]), y1: Math.max(q[2][1], q[3][1]), b: [...q[3], ...q[2]] }); }
    return out; }
  /* One look does it for most photos. If what was read does not add up to the
     receipt's own total, it looks again, closer, keeps the better of the two and
     takes each name from whichever read it best. */
  const LOOKS = [28, 44];
  async function read(file, say){
    let img; try{ img = await createImageBitmap(file, { imageOrientation: "from-image" }); }catch(e){ throw oops("That photo could not be opened here. Try a JPEG or a screenshot of it."); }
    clearTimeout(idle); await start(say); let best = null;
    try{ say("Reading the photo…", 0); const s = await settle(img); img = s.img;
      for (let i = 0; i < LOOKS.length; i++){ const long = Math.max(img.width, img.height), room = Math.sqrt(17e5 * long / Math.min(img.width, img.height)), at = Math.min(room, s.h ? Math.max(640, Math.min(1920, long * LOOKS[i] / s.h)) : 1280 + 320 * i), words = i ? "Checking it again…" : "Reading the photo…";
        const got = await look(img, at, v => say(words, .1 + .9 * v)), r = Receipt.parse(Receipt.assemble(got), today());
        const rank = x => !x.items.length ? 0 : x.fits ? x.total ? 3 : 2 : 1;
        if (!best) best = r; else if (rank(best) > rank(r) || rank(best) === rank(r) && (r.off > best.off || (r.off === best.off && r.items.length <= best.items.length))) Receipt.better(best, r); else best = Receipt.better(r, best);
        if (rank(best) === 3) break; }
    }finally{ img.close(); clearTimeout(idle); if (w) idle = setTimeout(stop, 60000); }
    return best; }
  return { read, stop };
})();
