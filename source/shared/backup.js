/* =============================================================================
   9. FILES - out, and back in.
   ============================================================================= */
function download(name, text, type){
  const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const csvCell = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function exportCSV(){
  /* A split entry is a row for each of its parts, so a sum by category is right. */
  const cat = ui.f.category, list = filtered(), rows = [["Date", "Type", "Description", "Category", "Account", "To account", "Amount", "Note"]].concat(list.flatMap(t => {
    const row = (c, v) => [t.date, KIND_LABEL[t.kind], txTitle(t), (catOf(c) || {}).name || "", (accOf(t.accountId) || {}).name || "", (accOf(t.toAccountId) || {}).name || "", fromCents(v), t.note || ""], p = splitOf(t);
    return p ? p.filter(x => !cat || x.category === cat).map(x => row(x.category, -x.amount)) : [row(t.category, signedAmount(t))]; }));
  download("spend-tracker-transactions-" + today() + ".csv", rows.map(r => r.map(csvCell).join(",")).join("\r\n"), "text/csv");
  toast("Exported " + list.length.toLocaleString() + (list.length === 1 ? " entry." : " entries."));
}
/* The earlier version of this app (Spendly), translated: from one of its
   backup files, or straight from this device the first time this version
   opens where it ran.
   - Its balances are stored figures (an opening figure plus every movement);
     here they are worked out from the entries. So each account's opening is
     solved for, and every account lands on exactly what it was showing.
   - Every record keeps an id made from its old one, so two devices bringing
     the same records across make the same records, and sync joins them rather
     than doubling them. The time each was last changed comes too, so where
     the two differ the newer one wins.
   - Investments become items: what was paid, the price expected, and the
     sale with its fee taken off. That version kept no date of sale, so the
     last time the record changed stands in for it, and the sale says so.
   - A loan whose remaining amount is more than its original less its
     payments (interest added there) keeps that remaining amount. */
function fromSpendly(d){
  const out = blank(), c = v => Math.round((Number(v) || 0) * 100), str = v => typeof v === "string" ? v : "";
  const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === "object") : [];
  const key = (p, r, i) => p + "_" + (String(r && r.id != null ? r.id : "n" + i).replace(/[^\w-]/g, "") || "n" + i);
  const stamp = r => { const t = r && r.updatedAt ? Date.parse(r.updatedAt) : NaN; return Number.isFinite(t) ? t : 0; };
  const day = v => /^\d{4}-\d{2}-\d{2}/.test(str(v)) ? str(v).slice(0, 10) : "";
  const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
  const cat = (name, kind) => { const n = str(name).trim() || (kind === "income" ? "Other income" : "Other");
    let x = out.categories.find(k => k.kind === kind && k.name.toLowerCase() === n.toLowerCase());
    if (!x){ let id = "spc_" + kind[0] + "_" + slug(n), k = 2; while (out.categories.some(q => q.id === id)) id = "spc_" + kind[0] + "_" + slug(n) + "_" + k++;
      x = { id, name: n, kind, color: PALETTE[out.categories.length % PALETTE.length] }; out.categories.push(x); }
    return x.id; };
  (Array.isArray(d.categories) ? d.categories : []).forEach(n => { if (typeof n === "string" && n.trim()) cat(n, "expense"); });
  /* Accounts, and the figure each was showing. */
  const savings = list(d.savings), ops = list(d.balanceOps), byName = new Map(), target = new Map();
  const firstNamed = n => savings.find(a => a.provider === n);
  savings.forEach((a, i) => { const name = str(a.provider) || "Account", id = key("spa", a, i), p = PLACES.find(x => x[1].toLowerCase() === name.toLowerCase());
    const rate = Math.max(0, Number(a.rate) || 0), tiered = !!a.tiered && Number(a.tierCap) > 0;
    out.accounts.push({ id, name, type: p ? p[2] : /cash/i.test(name) ? "cash" : /wallet|gcash|maya|pay/i.test(name) ? "wallet" : "bank", ...(p ? { where: p[0] } : {}),
      opening: 0, rate, ...(tiered ? { cap: c(a.tierCap), rate2: Math.max(0, Number(a.tierOverRate) || 0) } : {}), ...(rate > 0 ? { interestFrom: addDays(today(), 1) } : {}), archived: false, u: stamp(a) });
    if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), id);
    let shown = c(a.amount);
    if (a.opening != null){ shown = c(a.opening); ops.forEach(o => { if (o.accountId ? o.accountId === a.id : o.account && firstNamed(o.account) === a) shown += c(o.delta); }); }
    target.set(id, shown); });
  const acc = n => { const t = str(n); if (!t) return ""; const i = savings.findIndex(a => a.provider === t); return i >= 0 ? key("spa", savings[i], i) : byName.get(t.toLowerCase()) || ""; };
  /* Spending and income. */
  const byOld = new Map();
  const entry = (e, kind, i) => { const t = { id: key(kind === "expense" ? "spx" : "spi", e, i), created: str(e.updatedAt), kind, amount: c(e.amount), date: day(e.date) || today(),
      desc: str(e.description), note: str(e.notes), category: cat(e.category, kind), accountId: acc(e.bank), toAccountId: "", u: stamp(e) };
    if (t.amount > 0){ out.tx.push(t); if (e.id != null) byOld.set(e.id, t); } };
  list(d.expenses).forEach((e, i) => entry(e, "expense", i)); list(d.incomes).forEach((e, i) => entry(e, "income", i));
  /* Loans, each with the entry that moved its money and every payment. */
  const loan = (l, dir, i) => { const id = key(dir === "lent" ? "spl" : "spb", l, i), u = stamp(l), date = day(l.dateGiven || l.dateTaken || l.date) || today();
    const pays = list(l.payments).map(p => ({ p, a: Math.max(0, c(p.amount)) })).filter(x => x.a > 0), paid = pays.reduce((s, x) => s + x.a, 0);
    const left = l.status === "repaid" ? 0 : Math.max(0, c(l.amount)), principal = Math.max(c(l.originalAmount != null ? l.originalAmount : l.amount), paid + left);
    if (!(principal > 0)) return;
    const note = [str(l.notes), str(l.reference) ? "Reference: " + str(l.reference) : ""].filter(Boolean).join("\n");
    const L = { id, dir, person: str(l.person) || "Unknown", principal, date, due: day(l.deadline), note, accountId: acc(l.bank), u }; out.loans.push(L);
    const repay = dir === "lent" ? "lend_repay" : "borrow_repay", mk = (tid, amount, when, nt) => ({ id: tid, created: "", kind: repay, amount, date: when, desc: "", note: nt, category: "", accountId: L.accountId, toAccountId: "", loanId: id, u });
    out.tx.push({ ...mk(id + "_o", principal, date, ""), kind: dir === "lent" ? "lend" : "borrow" });
    pays.forEach(({ p, a }, j) => { const linked = p.entryId != null && byOld.get(p.entryId);
      if (linked) Object.assign(linked, { kind: repay, loanId: id, category: "", amount: a, desc: "" }); else out.tx.push(mk(id + "_p" + j, a, day(p.date) || date, str(p.note))); });
    const gap = principal - paid - left;
    if (gap > 0) out.tx.push(mk(id + "_c", gap, day(l.repaidOn) || date, "Carried over from the earlier version"));
  };
  list(d.loansGiven).forEach((l, i) => loan(l, "lent", i)); list(d.loansTaken).forEach((l, i) => loan(l, "borrowed", i));
  /* Investments: things bought to sell. */
  list(d.investments).forEach((v, i) => { const id = key("spv", v, i), u = stamp(v), paid = c(v.amount); if (!(paid > 0)) return;
    const bought = day(v.dateAdded || v.date) || today(), from = acc(v.bank), kind = str(v.category);
    out.items.push({ id, name: str(v.name) || "Item", expect: v.projectedPrice != null ? Math.max(0, c(v.projectedPrice)) : 0, feePct: Math.min(100, Math.max(0, Number(v.feePercent) || 0)),
      note: [str(v.notes), kind && kind !== "Other" ? "Kind: " + kind : ""].filter(Boolean).join("\n"), created: "", u });
    out.tx.push({ id: id + "_b", created: "", kind: "buy", amount: paid, date: bought, desc: "", note: "", category: "", accountId: from, toAccountId: "", itemId: id, u });
    if (v.actualSoldPrice != null){ const price = Math.max(0, c(v.actualSoldPrice)), fees = Math.round(price * Math.min(100, Math.max(0, Number(v.feePercent) || 0)) / 100);
      const at = u ? iso(new Date(u)) : bought, date = at < bought ? bought : at > today() ? today() : at;
      out.tx.push({ id: id + "_s", created: "", kind: "sell", amount: price - fees, fees, date, desc: "", note: "Date estimated: the earlier version did not record when it sold.", category: "", accountId: from, toAccountId: "", itemId: id, u }); } });
  Object.entries(d.budgets && typeof d.budgets === "object" && !Array.isArray(d.budgets) ? d.budgets : {}).forEach(([n, lim]) => { if (Number(lim) > 0) out.budgets[cat(n, "expense")] = c(lim); });
  /* Recurring entries: monthly on their day, carrying on from the last one that version added. */
  list(d.recurring).forEach((r, i) => { const amount = c(r.amount); if (!(amount > 0)) return; const kind = r.type === "income" ? "income" : "expense", last = day(r.lastAdded) || today();
    const dom = Math.min(31, Math.max(1, Number(r.dayOfMonth) || Number(last.slice(8, 10)))), dim = new Date(+last.slice(0, 4), +last.slice(5, 7), 0).getDate(), start = last.slice(0, 8) + String(Math.min(dom, dim)).padStart(2, "0");
    out.recurring.push({ id: key("spr", r, i), kind, amount, desc: str(r.description), category: cat(r.category, kind), accountId: acc(r.bank), toAccountId: "", note: "", every: "month", until: "", start, last: start, u: stamp(r) }); });
  /* Every account lands on the figure it was showing. */
  const moved = new Map();
  out.tx.forEach(t => { if (t.accountId) moved.set(t.accountId, (moved.get(t.accountId) || 0) + effect(t)); });
  out.accounts.forEach(a => { if (target.has(a.id)) a.opening = target.get(a.id) - (moved.get(a.id) || 0); });
  out.settings = { ...out.settings, ...S.settings };
  /* Currencies followed there are followed here. */
  const codes = list(d.currencies).map(x => str(x.code).toUpperCase()).filter(x => /^[A-Z]{3}$/.test(x) && x !== "PHP"), fx = [...new Set((out.settings.fx || FX_DEFAULT).concat(codes))];
  if (fx.length > (out.settings.fx || FX_DEFAULT).length) out.settings.fx = fx;
  out.meta = { ...out.meta, sample: false, from: "spendly" };
  return out;
}
function importFile(file){
  const r = new FileReader();
  r.onerror = () => toast("That file could not be read.", { tone: "neg" });
  r.onload = () => {
    let d; try{ d = JSON.parse(r.result); }catch(e){ toast("That is not a backup file.", { tone: "neg" }); return; }
    let next = null, what = "", files = null;
    if (d && d.files){ files = d.files; delete d.files; }
    if (d && d.v === 1 && Array.isArray(d.tx) && Array.isArray(d.accounts)){ next = readBooks(JSON.stringify(d)); what = "this backup"; }
    else if (d && (Array.isArray(d.expenses) || Array.isArray(d.savings) || Array.isArray(d.incomes))){ next = fromSpendly(d); what = "this backup from the earlier version"; }
    if (!next){ toast("That file is not a backup this app understands.", { tone: "neg" }); return; }
    if (!S.tx.length && !S.accounts.length) return importApply(next, "replace", what, files);
    importAsk(next, what, files);
  };
  r.readAsText(file);
}

/* Over books already here, a backup can be merged in (the default) or can
   replace them. Merging follows the rules sync uses: a record in both keeps
   whichever was changed last, a record deleted on one side stays deleted, and
   nothing here goes unless the file says it was deleted. Two categories with
   the same name become one. Sample figures are only ever replaced, never
   mixed with real ones. */
/* Bill splits saved as records are somebody's own, even over sample figures or
   an otherwise empty app, so books that replace those take them along. */
function carrySplits(next){
  const mine = (S.meta && S.meta.sample) || !(S.tx.length || S.accounts.length) ? S.splits || [] : [], have = new Set((next.splits || []).map(b => b.id));
  return mine.length ? { ...next, splits: [...(next.splits || []), ...mine.filter(b => !have.has(b.id))] } : next;
}
let pendingImport = null;
function importAsk(next, what, files){
  pendingImport = { next, what, files }; const sample = !!(S.meta && S.meta.sample), n = v => (v || []).length.toLocaleString();
  openDialog(`<form data-form="import-how">${head("Bring in " + esc(what))}<div class="dlg-b">
    <p class="muted">It holds ${n(next.accounts)} accounts, ${n(next.tx)} entries, ${n(next.loans)} loans and ${n(next.items)} items${(next.splits || []).length ? ", and " + n(next.splits) + " saved bill split" + (next.splits.length === 1 ? "" : "s") : ""}.</p>
    <div class="seg" role="radiogroup" aria-label="How to bring it in"><label><input type="radio" name="how" value="merge" ${sample ? "disabled" : "checked"}><span>Merge</span></label><label><input type="radio" name="how" value="replace" ${sample ? "checked" : ""}><span>Replace</span></label></div>
    <p class="import-say" role="status"></p>
    <div class="err" role="alert"></div></div>${foot("Import")}</form>`);
  importSay(dlg.querySelector("form"));
}
function importSay(f){ const how = (f.querySelector('[name="how"]:checked') || {}).value, sample = !!(S.meta && S.meta.sample);
  f.querySelector(".import-say").textContent = how === "merge"
    ? "Its records join what is here. One that is in both keeps whichever was changed last, and nothing here is removed unless the file says it was deleted. You can undo it straight after."
    : (sample ? "What is here are sample figures, so they are replaced rather than merged. " : "") + "Every account, entry, loan, item and budget here is replaced by the file's. You can undo it straight after." + (syncOn() ? " Records already in your sync gist come back on the next sync." : ""); }
function mergeImport(mine, theirs){
  const m = mergeBooks(JSON.parse(JSON.stringify(mine)), theirs); m.settings = mine.settings; m.meta = mine.meta;
  const keep = new Map(), remap = new Map(), bud = new Map();
  m.categories = m.categories.filter(c => { const k = c.kind + "|" + String(c.name).trim().toLowerCase(), was = keep.get(k);
    if (was && was !== c.id){ remap.set(c.id, was); if (c.bud) bud.set(c.id, c.bud); return false; } keep.set(k, c.id); return true; });
  /* What was filed under the one that went, entries, repeats and its budget, moves to the one that stays. */
  if (remap.size){ [...m.tx, ...(m.recurring || [])].forEach(t => { const p = splitOf(t); if (p){ if (p.some(x => remap.has(x.category))) setParts(t, p.map(x => ({ category: remap.get(x.category) || x.category, amount: x.amount }))); } else if (remap.has(t.category)) t.category = remap.get(t.category); });
    Object.keys(m.budgets).forEach(id => { if (!remap.has(id)) return; const to = remap.get(id), c = m.categories.find(x => x.id === to);
      if (!(m.budgets[to] > 0)){ m.budgets[to] = m.budgets[id]; if (c){ delete c.bud; if (bud.has(id)) c.bud = bud.get(id); } } delete m.budgets[id]; }); }
  return m;
}
function importApply(next, how, what, files, o = {}){
  if (broken) return mend(() => { importApply(next, how, what, files, { quiet: true }); render(); toast("Your records are back: " + holds({ tx: S.tx.length, accounts: S.accounts.length }) + "."); });
  if (how === "merge"){ const m = mergeImport(S, next), added = m.tx.length - S.tx.length;
    commit("Merged " + what + ": " + (added === 1 ? "1 new entry" : added.toLocaleString() + " new entries"), () => { S = m; }); }
  else commit("Imported " + next.tx.length.toLocaleString() + " entries", () => { S = carrySplits(next); }, o);
  if (files) Files.unpack(files).then(n => { if (n) toast((n === 1 ? "1 file" : n + " files") + " came with it."); }, () => toast("The entries came across, but this browser could not store their files.", { tone: "neg" }));
  applyTheme(); go("overview");
}

/* Invented figures, the same every time, so a first look has something in it. */
function sampleData(){
  let seed = 20261;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)], between = (lo, hi) => Math.round((lo + rnd() * (hi - lo)) / 5) * 500;
  const d = blank(); d.meta.sample = true; d.settings = { ...d.settings, ...S.settings };
  const A = (name, type, opening, rate, where) => { const a = { id: uid("a"), name, type, ...(where ? { where } : {}), opening: opening * 100, rate: rate || 0, archived: false }; d.accounts.push(a); return a.id; };
  const chk = A("Main checking", "bank", 64000, 0, "bpi"), sav = A("High-yield savings", "bank", 310000, 4.5, "maribank"), cash = A("Wallet", "cash", 5200, 0, "cash"), ew = A("E-wallet", "wallet", 3100, 0, "gcash"), inv = A("Index fund", "investment", 240000);
  const t0 = today(), end = parse(t0); let n = 0;
  const add = (date, kind, amount, o = {}) => { if (date > t0) return; d.tx.push({ id: "s" + (n++), created: date + "T" + pad2(8 + n % 12) + ":00:00", kind, amount, date, desc: o.desc || "", note: o.note || "", category: o.cat || "", accountId: o.acc || chk, toAccountId: o.to || "" }); };
  for (let m = 5; m >= 0; m--){
    const ym = addMonths(t0.slice(0, 7), -m), last = parse(monthEnd(ym)).getDate(), on = day => ym + "-" + pad2(Math.min(day, last));
    add(on(15), "income", 6200000, { desc: "Northwind Studio", cat: "salary" }); add(on(last), "income", 6200000, { desc: "Northwind Studio", cat: "salary" });
    add(on(1), "expense", 2800000, { desc: "Harbour Residences", cat: "housing" }); add(on(5), "expense", between(3600, 4900), { desc: "City Power & Water", cat: "utilities" });
    add(on(8), "expense", 189900, { desc: "Fibre Internet", cat: "subscriptions" }); add(on(12), "expense", 54900, { desc: "Streamline TV", cat: "subscriptions" }); add(on(12), "expense", 27900, { desc: "Cloud storage", cat: "subscriptions" });
    add(on(16), "transfer", 2000000, { acc: chk, to: sav }); add(on(17), "transfer", 1000000, { acc: chk, to: inv }); add(on(3), "transfer", 600000, { acc: chk, to: ew }); add(on(4), "transfer", 500000, { acc: chk, to: cash });
    add(on(last), "income", between(1050, 1300), { desc: "Savings interest", cat: "interest", acc: sav });
    add(on(last), "adjust", (rnd() > .32 ? 1 : -1) * between(1800, 7200), { desc: "Market revaluation", acc: inv });
    for (let day = 1; day <= last; day++){
      const date = on(day), wd = parse(date).getDay();
      if (wd === 6) add(date, "expense", between(2300, 4400), { desc: pick(["Metro Fresh Market", "Greenleaf Grocer", "Metro Fresh Market"]), cat: "groceries" });
      if (rnd() < .42) add(date, "expense", between(280, 1500), { desc: pick(["Corner Bakery", "Luna Café", "Sakura Kitchen", "Brick Oven Pizza", "Noodle Bar"]), cat: "dining", acc: pick([chk, ew, cash]) });
      if (wd > 0 && wd < 6 && rnd() < .6) add(date, "expense", between(90, 420), { desc: pick(["City Transit", "RideLine", "Northway Fuel"]), cat: "transport", acc: pick([ew, cash]) });
      if (rnd() < .07) add(date, "expense", between(1400, 6800), { desc: pick(["Atlas Books", "Loom & Thread", "Volt Electronics", "Home & Hearth"]), cat: "shopping" });
      if (rnd() < .06) add(date, "expense", between(450, 2600), { desc: pick(["Cinema Nine", "Arcade Row", "Riverside Gym"]), cat: "leisure" });
      if (rnd() < .035) add(date, "expense", between(600, 3200), { desc: pick(["Luna Pharmacy", "Wellpoint Clinic"]), cat: "health" });
    }
  }
  { const at = addDays(t0, -1); add(at, "expense", 348000, { desc: "Metro Fresh Market", cat: "groceries" }); d.tx[d.tx.length - 1].parts = [["groceries", 215000], ["shopping", 88000], ["health", 45000]].map(([category, amount]) => ({ category, amount })); }
  if (rnd() < 2) add(addDays(t0, -70), "income", 1850000, { desc: "Freelance — brand refresh", cat: "business" });
  const L = (dir, person, principal, ago, dueIn, pays, note) => { const l = { id: uid("l"), dir, person, principal: principal * 100, date: addDays(t0, -ago), due: dueIn == null ? "" : addDays(t0, dueIn), note, accountId: chk }; d.loans.push(l);
    d.tx.push({ id: "s" + (n++), created: "", kind: dir === "lent" ? "lend" : "borrow", amount: l.principal, date: l.date, desc: "", note: "", category: "", accountId: chk, toAccountId: "", loanId: l.id });
    pays.forEach(([amt, back]) => d.tx.push({ id: "s" + (n++), created: "", kind: dir === "lent" ? "lend_repay" : "borrow_repay", amount: amt * 100, date: addDays(t0, -back), desc: "", note: "", category: "", accountId: chk, toAccountId: "", loanId: l.id })); };
  L("lent", "Marco Reyes", 15000, 62, 9, [[5000, 30]], "Laptop repair"); L("lent", "Isabel Cruz", 8000, 120, null, [[4000, 80], [4000, 41]], "Concert tickets");
  L("borrowed", "A. Santos", 40000, 104, 38, [[10000, 70], [10000, 36]], "Moving costs"); L("lent", "Paolo Lim", 3500, 18, -3, [], "Short on rent");
  const I = (name, paid, ago, expect, from, costs, sold, note) => { const it = { id: uid("i"), name, expect: expect * 100, note, created: "" }; d.items.push(it);
    const e = (kind, amount, back, o = {}) => d.tx.push({ id: "s" + (n++), created: "", kind, amount, date: addDays(t0, -back), desc: o.desc || "", note: "", category: "", accountId: o.acc || from, toAccountId: "", itemId: it.id, ...(o.fees ? { fees: o.fees } : {}) });
    e("buy", paid * 100, ago); costs.forEach(([amt, back, what]) => e("item_cost", amt * 100, back, { desc: what }));
    if (sold){ const [price, fees, back, into] = sold; e("sell", (price - fees) * 100, back, { acc: into, fees: fees * 100 }); } };
  I("Road bike", 22000, 51, 28000, chk, [[850, 40, "Tune-up"], [1000, 30, "New tyres"]], null, "Size M, 2019");
  I("Film camera", 6500, 15, 9000, chk, [], null, "");
  I("Gaming monitor", 11200, 29, 11000, chk, [[350, 28, "Delivery"]], null, "27 inch, open box");
  I("Vintage jacket", 1800, 3, 0, ew, [], null, "");
  I("Mechanical keyboard", 4800, 35, 6000, chk, [[200, 34, "Shipping"]], [6500, 0, 16, ew], "");
  I("Phone, 128 GB", 14000, 61, 16000, chk, [], [15200, 300, 28, chk], "Sold on Marketplace");
  I("Desk lamp", 1200, 81, 1500, chk, [], [900, 0, 41, cash], "");
  const R = (desc, cat, every) => { const own = d.tx.filter(t => t.desc === desc && t.kind === "expense").sort((a, b) => a.date < b.date ? -1 : 1); if (!own.length) return;
    const r = { id: uid("r"), kind: "expense", amount: own[own.length - 1].amount, desc, category: cat, accountId: own[0].accountId, toAccountId: "", note: "", every, until: "", start: own[0].date, last: own[own.length - 1].date };
    d.recurring.push(r); own.forEach(t => { t.recur = r.id; }); };
  R("Harbour Residences", "housing", "month"); R("Fibre Internet", "subscriptions", "month"); R("Streamline TV", "subscriptions", "month"); R("Cloud storage", "subscriptions", "month");
  { const at = addDays(t0, 19); d.recurring.push({ id: uid("r"), kind: "expense", amount: 119900, desc: "Domain and email", category: "subscriptions", accountId: ew, toAccountId: "", note: "", every: "year", until: "", start: at, last: addDays(at, -1) }); }
  d.budgets = { groceries: 1600000, dining: 250000, transport: 550000, shopping: 900000, leisure: 450000, utilities: 550000, subscriptions: 300000, travel: 6000000 };
  const kinds = { dining: "week", travel: "year" }, began = addMonths(t0.slice(0, 7), -2) + "-01";
  Object.keys(d.budgets).forEach(id => { d.categories.find(c => c.id === id).bud = { ...(kinds[id] ? { every: kinds[id] } : {}), from: began }; });
  return d;
}
