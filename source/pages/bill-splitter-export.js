/* ---------- the bill splitter: a spreadsheet and a picture --------------------
   A split laid out as a table: a row for each item, a column for each person,
   the totals at the foot. The same table becomes an Excel file, cells to paste
   into Google Sheets, or a picture. All three are made on this device.
   `b` is the split and `s` its sums, as Splitter works them out. */
const SplitSheet = (() => {
  const LEFT = "Not accounted for", who = p => p.id === "me" ? "Me" : p.name, plainNum = c => (c < 0 ? "-" : "") + fromCents(Math.abs(c));
  const when = d => parse(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  /* `rest` is there only while something is not accounted for. Each row's parts are in centavos, null where that person has none of it. */
  function grid(b, s, title){
    const many = s.bills.length > 1, rest = !!(s.rest.a || s.rest.items.length), rows = [];
    s.bills.forEach((t, k) => { if (many) rows.push({ is: "bill", name: t.b.name || "Bill " + (k + 1), note: when(t.b.date) });
      t.lines.forEach(l => rows.push({ is: l.it ? "item" : "extra", name: l.it ? l.it.name : l.x.label + (l.x.pct ? " " + l.x.pct + "%" : ""), n: l.it ? l.it.n : 0, a: l.a, parts: b.people.map((p, i) => l.parts[i] || null), rest: l.rest || null }));
      if (many) rows.push({ is: "sub", name: "Total", a: t.total, parts: t.per.map(p => p.total), rest: t.rest.a }); });
    rows.push({ is: "all", name: many ? "Total for all " + s.bills.length + " bills" : "Total", a: s.total, parts: s.per.map(p => p.total), rest: s.rest.a });
    return { title, note: when(b.date) + " · " + (b.people.length === 1 ? "1 person" : b.people.length + " people") + (many ? " · " + s.bills.length + " bills" : ""), names: b.people.map(who), rest, rows, s, people: b.people }; }

  /* ---- the Excel file ----
     An .xlsx is a zip of a few small XML files. Google Sheets, Excel, Numbers
     and LibreOffice all open it. The totals are formulas, with their answers
     beside them for whatever only shows the file. */
  let crcs = null;
  function crc(u){ if (!crcs) crcs = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
    let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcs[(c ^ u[i]) & 255] ^ c >>> 8; return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files){
    const enc = new TextEncoder(), out = [], dir = [], d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(); let at = 0, size = 0;
    const rec = (sig, len, set) => { const u = new Uint8Array(len), v = new DataView(u.buffer); v.setUint32(0, sig, true); set((o, x) => v.setUint16(o, x, true), (o, x) => v.setUint32(o, x, true)); return u; };
    files.forEach(([name, text]) => { const n = enc.encode(name), u = enc.encode(text), c = crc(u), from = at;
      const same = (w2, w4, o) => { w2(o, 20); w2(o + 2, 0x800); w2(o + 4, 0); w2(o + 6, time); w2(o + 8, day); w4(o + 10, c); w4(o + 14, u.length); w4(o + 18, u.length); w2(o + 22, n.length); };
      out.push(rec(0x04034b50, 30, (w2, w4) => same(w2, w4, 4)), n, u); at += 30 + n.length + u.length;
      dir.push(rec(0x02014b50, 46, (w2, w4) => { w2(4, 20); same(w2, w4, 6); w4(42, from); }), n); size += 46 + n.length; });
    return new Blob([...out, ...dir, rec(0x06054b50, 22, (w2, w4) => { w2(8, files.length); w2(10, files.length); w4(12, size); w4(16, at); })], { type: XLSX }); }
  const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = "http://schemas.openxmlformats.org/", MAIN = NS + "spreadsheetml/2006/main", REL = NS + "officeDocument/2006/relationships";
  const xml = v => String(v).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const col = n => { let t = ""; for (n++; n > 0; n = Math.floor((n - 1) / 26)) t = String.fromCharCode(65 + (n - 1) % 26) + t; return t; };
  /* The looks a cell can have, in the order the file lists them. */
  const LOOK = { plain: 0, title: 1, note: 2, head: 3, headR: 4, text: 5, count: 6, money: 7, bill: 8, sum: 9, sumM: 10, left: 11 };
  function styles(){
    const f = (o = "") => `<font>${/b/.test(o) ? "<b/>" : ""}<sz val="${/t/.test(o) ? 16 : 11}"/><color rgb="FF${/w/.test(o) ? "FFFFFF" : /g/.test(o) ? "6E6E73" : /o/.test(o) ? "8A4B00" : "1D1D1F"}"/><name val="Calibri"/><family val="2"/></font>`;
    const fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`, side = (n, st, c) => `<${n} style="${st}"><color rgb="FF${c}"/></${n}>`, code = xml(`"${sym().replace(/"/g, "")}"#,##0.00;-"${sym().replace(/"/g, "")}"#,##0.00`);
    const x = (num, font, fl, line, al) => `<xf numFmtId="${num}" fontId="${font}" fillId="${fl}" borderId="${line}" xfId="0"${num ? ' applyNumberFormat="1"' : ""}${font ? ' applyFont="1"' : ""}${fl ? ' applyFill="1"' : ""}${line ? ' applyBorder="1"' : ""}${al ? ` applyAlignment="1"><alignment ${al}/></xf>` : "/>"}`;
    return HEAD + `<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="${code}"/></numFmts><fonts count="6">${[f(), f("b"), f("bt"), f("g"), f("bw"), f("bo")].join("")}</fonts>`
      + `<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${["1F2937", "EEF1F5", "E6EEFC", "FFF1D6"].map(fill).join("")}</fills>`
      + `<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/>${side("bottom", "thin", "DFE2E6")}<diagonal/></border><border><left/><right/>${side("top", "medium", "1F2937")}<bottom/><diagonal/></border></borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12">${[x(0, 0, 0, 0), x(0, 2, 0, 0), x(0, 3, 0, 0), x(0, 4, 2, 0, 'vertical="center"'), x(0, 4, 2, 0, 'horizontal="right" vertical="center" wrapText="1"'), x(0, 0, 0, 1), x(0, 0, 0, 1, 'horizontal="center"'), x(164, 0, 0, 1), x(0, 1, 3, 0), x(0, 1, 4, 2), x(164, 1, 4, 2), x(164, 5, 5, 1)].join("")}</cellXfs>`
      + `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`; }
  function xlsx(g){
    const words = new Map(), say = (r, c, v, look) => { v = String(v); if (!words.has(v)) words.set(v, words.size); used++; return `<c r="${col(c)}${r}" s="${LOOK[look]}" t="s"><v>${words.get(v)}</v></c>`; }; let used = 0;
    const sum = (r, c, v, look, f) => `<c r="${col(c)}${r}" s="${LOOK[look]}">${f ? `<f>${f}</f>` : ""}<v>${plainNum(v)}</v></c>`, none = (r, c, look) => `<c r="${col(c)}${r}" s="${LOOK[look]}"/>`;
    const wide = 3 + g.names.length + (g.rest ? 1 : 0), out = []; let r = 1; const row = (cells, h) => { out.push(`<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ""}>${cells.join("")}</row>`); r++; };
    row([say(r, 0, g.title, "title")], 24); row([say(r, 0, g.note, "note")]); r++;
    row([say(r, 0, "Item", "head"), say(r, 1, "Qty", "headR"), say(r, 2, "Price", "headR"), ...g.names.map((n, i) => say(r, 3 + i, n, "headR")), ...(g.rest ? [say(r, wide - 1, LEFT, "headR")] : [])], 30);
    let from = r; const subs = [];
    g.rows.forEach(x => {
      if (x.is === "bill"){ row([say(r, 0, x.name + ", " + x.note, "bill"), ...Array.from({ length: wide - 1 }, (_, i) => none(r, i + 1, "bill"))]); from = r; return; }
      const cells = [x.a, ...x.parts, ...(g.rest ? [x.rest] : [])];
      if (x.is === "item" || x.is === "extra") return row([say(r, 0, x.name, "text"), x.n ? `<c r="B${r}" s="${LOOK.count}"><v>${x.n}</v></c>` : none(r, 1, "count"), ...cells.map((v, i) => { const left = g.rest && i === cells.length - 1; return v === null ? none(r, 2 + i, "money") : sum(r, 2 + i, v, left && v ? "left" : "money"); })]);
      /* A bill's total adds up its own rows; the last one adds up the bills. */
      const f = c => x.is === "all" && subs.length ? subs.map(n => col(c) + n).join("+") : r > from ? `SUM(${col(c)}${from}:${col(c)}${r - 1})` : "";
      const line = [say(r, 0, x.name, "sum"), none(r, 1, "sum"), ...cells.map((v, i) => sum(r, 2 + i, v || 0, "sumM", f(2 + i)))]; if (x.is === "sub") subs.push(r); row(line, 20); });
    const long = Math.min(44, Math.max(18, ...g.rows.map(x => (x.name + (x.note ? ", " + x.note : "")).length + 2))), w = (a, b, n) => `<col min="${a}" max="${b}" width="${n}" customWidth="1"/>`;
    const sheet = HEAD + `<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${col(wide - 1)}${r - 1}"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="4" topLeftCell="B5" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="B5" sqref="B5"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols>${w(1, 1, long)}${w(2, 2, 6)}${w(3, wide, 14)}</cols><sheetData>${out.join("")}</sheetData><pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>`;
    const part = (p, t) => `<Override PartName="${p}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${t}+xml"/>`, rel = (id, t, to) => `<Relationship Id="${id}" Type="${REL}/${t}" Target="${to}"/>`, rels = l => HEAD + `<Relationships xmlns="${NS}package/2006/relationships">${l}</Relationships>`;
    return zip([["[Content_Types].xml", HEAD + `<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part("/xl/workbook.xml", "sheet.main")}${part("/xl/worksheets/sheet1.xml", "worksheet")}${part("/xl/styles.xml", "styles")}${part("/xl/sharedStrings.xml", "sharedStrings")}</Types>`],
      ["_rels/.rels", rels(rel("rId1", "officeDocument", "xl/workbook.xml"))],
      ["xl/workbook.xml", HEAD + `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets><sheet name="Split" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ["xl/_rels/workbook.xml.rels", rels(rel("rId1", "worksheet", "worksheets/sheet1.xml") + rel("rId2", "styles", "styles.xml") + rel("rId3", "sharedStrings", "sharedStrings.xml"))],
      ["xl/worksheets/sheet1.xml", sheet], ["xl/styles.xml", styles()],
      ["xl/sharedStrings.xml", HEAD + `<sst xmlns="${MAIN}" count="${used}" uniqueCount="${words.size}">${[...words.keys()].map(v => `<si><t xml:space="preserve">${xml(v)}</t></si>`).join("")}</sst>`]]); }

  /* ---- cells to paste ----
     A name that begins like a formula is marked as text, so it is not run as one. */
  function cells(g){
    const t = v => /^[=+\-@]/.test(v) ? "'" + v : v, line = x => [t(x.name), x.n || "", x.a === undefined ? "" : plainNum(x.a), ...(x.parts || g.names.map(() => null)).map(v => v === null ? "" : plainNum(v)), ...(g.rest ? [x.rest ? plainNum(x.rest) : ""] : [])];
    const all = [[t(g.title)], [g.note], [], ["Item", "Qty", "Price", ...g.names.map(t), ...(g.rest ? [LEFT] : [])], ...g.rows.map(line)], strong = i => i === 0 || i === 3 || (i > 3 && !/item|extra/.test(g.rows[i - 4].is));
    return { text: all.map(r => r.map(v => String(v).replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n"), html: "<table>" + all.map((r, i) => "<tr>" + (r.length ? r : [""]).map(v => strong(i) ? `<td><b>${esc(String(v))}</b></td>` : `<td>${esc(String(v))}</td>`).join("") + "</tr>").join("") + "</table>" }; }

  /* ---- the picture ----
     Always on white, whatever the app's own look, as it is going to somebody
     else. What each one owes is on top, sized to be read in a chat however
     wide the table under it is. */
  function picture(g){
    const PAD = 28, ROW = 34, NAME = 176, CELL = 94, n = g.names.length, cols = 1 + n + (g.rest ? 1.3 : 0), W = Math.max(600, PAD * 2 + NAME + cols * CELL), k = Math.min(2.2, W / 600), step = (W - PAD * 2 - NAME) / cols;
    const per = Math.min(3, Math.max(2, n)), rowsC = Math.ceil(n / per), cardH = 62 * k, gap = 10 * k, topH = PAD + 66 * k, cardsH = rowsC * (cardH + gap), leftH = g.rest ? 30 * k : 0, tableY = topH + cardsH + leftH + 8 * k, H = Math.ceil(tableY + ROW * (g.rows.length + 1) + PAD);
    const c = document.createElement("canvas"), z = Math.min(2, Math.sqrt(15e6 / (W * H)), 8000 / Math.max(W, H)); c.width = Math.round(W * z); c.height = Math.round(H * z);
    const x = c.getContext("2d"); x.scale(z, z); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.textBaseline = "middle";
    const family = getComputedStyle(document.body).fontFamily, INK = "#1d1d1f", SOFT = "#66666b", WARN = "#8a4b00";
    const font = (size, w = 400) => { x.font = `${w} ${size}px ${family}`; }, fit = (t, w) => { if (x.measureText(t).width <= w) return t; while (t && x.measureText(t + "…").width > w) t = t.slice(0, -1); return t.trimEnd() + "…"; };
    const put = (t, px, py, w, o = {}) => { x.fillStyle = o.color || INK; x.textAlign = o.right ? "right" : "left"; x.fillText(fit(t, w), px, py); }, box = (px, py, w, h, r, color) => { x.fillStyle = color; x.beginPath(); if (x.roundRect) x.roundRect(px, py, w, h, r); else x.rect(px, py, w, h); x.fill(); };
    const line = (py, color, h = 1) => { x.fillStyle = color; x.fillRect(PAD, py, W - PAD * 2, h); }, bare = v => (v < 0 ? "−" : "") + parts(v).whole + "." + parts(v).frac;
    font(26 * k, 700); const total = money(g.s.total), tw = x.measureText(total).width; put(total, W - PAD, PAD + 16 * k, tw + 1, { right: true }); put(g.title, PAD, PAD + 16 * k, W - PAD * 2 - tw - 20 * k);
    font(14 * k); put(g.note, PAD, PAD + 44 * k, W - PAD * 2 - 60 * k, { color: SOFT }); put("Total", W - PAD, PAD + 44 * k, 60 * k, { right: true, color: SOFT });
    const cw = (W - PAD * 2 - gap * (per - 1)) / per;
    g.names.forEach((name, i) => { const px = PAD + i % per * (cw + gap), py = topH + Math.floor(i / per) * (cardH + gap); box(px, py, cw, cardH, 12 * k, "#f3f4f6"); x.fillStyle = PALETTE[(g.people[i].c || 0) % PALETTE.length]; x.beginPath(); x.arc(px + 18 * k, py + 20 * k, 5 * k, 0, 7); x.fill();
      font(14 * k, 500); put(name, px + 30 * k, py + 20 * k, cw - 40 * k); font(19 * k, 700); put(money(g.s.per[i].total), px + 13 * k, py + 43 * k, cw - 22 * k); });
    if (g.rest){ const m = g.s.rest.items.length; font(14 * k, 600); put((m ? m + (m === 1 ? " item" : " items") + " not accounted for: " : LEFT + ": ") + money(g.s.rest.a), PAD, topH + cardsH + 12 * k, W - PAD * 2, { color: WARN }); }
    const at = i => i > n ? W - PAD - 8 : PAD + NAME + step * (i + 1) - 8, y0 = tableY; box(PAD, y0, W - PAD * 2, ROW, 8, "#1f2937"); font(13, 600); put("Item", PAD + 10, y0 + ROW / 2, NAME - 14, { color: "#fff" }); ["Price", ...g.names, ...(g.rest ? [LEFT] : [])].forEach((t, i) => put(t, at(i), y0 + ROW / 2, i > n ? step * 1.3 : step - 12, { right: true, color: "#fff" }));
    g.rows.forEach((r, i) => { const y = y0 + ROW * (i + 1), mid = y + ROW / 2, sum = r.is === "sub" || r.is === "all";
      if (r.is === "bill"){ x.fillStyle = "#eef1f5"; x.fillRect(PAD, y, W - PAD * 2, ROW); font(13, 600); put(r.name, PAD + 10, mid, W / 2 - PAD); font(13); put(r.note, W - PAD - 8, mid, W / 2 - PAD, { right: true, color: SOFT }); return; }
      if (r.is === "all"){ x.fillStyle = "#e6eefc"; x.fillRect(PAD, y, W - PAD * 2, ROW); line(y, "#1f2937", 1.5); } else line(y + ROW - 1, "#e3e5e9");
      font(13, sum ? 700 : 400); put(r.name + (r.n > 1 ? " ×" + r.n : ""), PAD + 10, mid, NAME - 14); [r.a, ...r.parts, ...(g.rest ? [r.rest] : [])].forEach((v, j, all) => { if (v === null || (sum && !v && j === all.length - 1 && g.rest)) return; put(bare(v), at(j), mid, step - 8, { right: true, color: g.rest && j === all.length - 1 && v ? WARN : INK }); }); });
    return new Promise((yes, no) => c.toBlob(v => { c.width = c.height = 0; v ? yes(v) : no(new Error("The picture could not be made.")); }, "image/png")); }
  const fileName = (g, ext) => (g.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Shared bill") + " split " + g.s.bills[0].b.date + "." + ext;
  return { grid, xlsx, cells, picture, fileName, XLSX };
})();
