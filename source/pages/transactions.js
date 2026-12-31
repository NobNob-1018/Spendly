/* ---------- transactions ---------------------------------------------------- */
/* The names of an entry's categories. */
const catText = t => shares(t).map(p => (catOf(p.category) || {}).name || "").filter(Boolean).join(", ");
function filtered(){
  return cached("flt:" + JSON.stringify([ui.f, ui.sort, S.settings.period]), () => {
    const r = range(S.settings.period), q = ui.f.q.trim().toLowerCase(), cat = ui.f.category;
    const list = S.tx.filter(t => {
      if (t.date < r.from || t.date > r.to) return false;
      if (ui.f.kind === "expense" && t.kind !== "expense") return false;
      if (ui.f.kind === "income" && t.kind !== "income") return false;
      if (ui.f.kind === "other" && (t.kind === "expense" || t.kind === "income")) return false;
      if (ui.f.account && t.accountId !== ui.f.account && t.toAccountId !== ui.f.account) return false;
      if (cat && t.category !== cat && !shares(t).some(p => p.category === cat)) return false;
      if (q && !(txTitle(t) + " " + (t.note || "") + " " + catText(t) + " " + txAccountText(t) + " " + fromCents(Math.abs(t.amount)) + " " + (splitOf(t) || []).map(p => fromCents(p.amount)).join(" ")).toLowerCase().includes(q)) return false;
      return true;
    });
    const k = ui.sort.key, d = ui.sort.dir;
    return (d < 0 ? list.reverse() : list).sort((a, b) => {   /* so what ties stays as newestFirst has it */
      /* By size, not by sign: whoever sorts on Amount is looking for the largest
         entries, and a signed sort puts the smallest expense at the top. */
      let x = k === "amount" ? Math.abs(amountIn(a, cat)) - Math.abs(amountIn(b, cat)) : k === "desc" ? txTitle(a).localeCompare(txTitle(b)) : (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
      if (x === 0) x = (a.created || "") < (b.created || "") ? -1 : (a.created || "") > (b.created || "") ? 1 : 0;
      return x * d;
    });
  });
}
const WD = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const dayTitle = s => { const t = today(); return s === t ? "Today" : s === addDays(t, -1) ? "Yesterday" : WD[parse(s).getDay()] + ", " + fmtDate(s); };
const GLYPH = { transfer: "swap", lend: "loans", borrow: "loans", lend_repay: "loans", borrow_repay: "loans", adjust: "check", buy: "item", item_cost: "item", sell: "item" };
/* The mark of an expense or an income: its first letter, tinted with its
   category, or, for a split one, ringed by the colours of its parts. */
function glyphOf(t, title){
  const p = splitOf(t), c = catOf(t.category), l = esc((title.trim()[0] || "?").toUpperCase()), hue = x => x ? x.color : "var(--ink-3)";
  if (!p) return `<span class="glyph" style="--c:${hue(c)}" aria-hidden="true">${l}</span>`;
  let at = 0; const g = p.map(x => { const a = at; at += x.amount / t.amount * 360; return `${hue(catOf(x.category))} ${a.toFixed(1)}deg ${at.toFixed(1)}deg`; }).join(", ");
  return `<span class="glyph ring" style="--g:${g}" aria-hidden="true"><b>${l}</b></span>`;
}
/* One entry: a mark, its name, one line about it, and the amount. */
function txRow(t, o = {}){
  const filed = t.kind === "expense" || t.kind === "income", c = filed ? catOf(t.category) : null, title = o.loan ? (t.kind === "item_cost" && t.desc ? t.desc : KIND_LABEL[t.kind]) : txTitle(t), on = ui.sel.has(t.id);
  const ps = splitOf(t), part = !!(o.cat && ps), open = !!ps && !part && ui.partsOpen.has(t.id);
  const mark = filed ? glyphOf(t, title)
                     : `<span class="glyph k" aria-hidden="true">${icon(GLYPH[t.kind] || "tx", 18)}</span>`;
  /* In a loan's sheet a row says where the money went: from or into which account. */
  const about = (o.loan ? [dayName(t.date), (["lend", "borrow_repay", "buy", "item_cost"].includes(t.kind) ? "from " : "into ") + (accOf(t.accountId) ? accOf(t.accountId).name : "no account"), t.note || ""]
    : [o.dated ? dayName(t.date) : "", filed ? (part ? (catOf(o.cat) || {}).name : ps ? catText(t) : c ? c.name : "Uncategorised") : t.kind === "transfer" ? "" : KIND_LABEL[t.kind], txAccountText(t), t.fx ? fmtCur(t.fx.cur, t.fx.amt) : "", t.recur && ruleOf(t) ? "Repeats" : "", t.note || ""]).filter(Boolean).map(esc).join(" · ");
  return `<div class="txr ${on ? "sel" : ""}${t.id === ui.landed ? " landed" : ""}" tabindex="0" data-row data-act="edit-tx" data-id="${t.id}">${o.pick ? (t.auto ? `<span class="cb-gap" aria-hidden="true"></span>` : `<input type="checkbox" class="cb" data-act="sel" data-id="${t.id}" ${on ? "checked" : ""} aria-label="Select ${esc(title)}">`) : ""}${mark}<div class="what"><b>${esc(title)}</b><span>${about}</span></div>${t.files && t.files.length ? `<span class="clip" role="img" aria-label="${t.files.length === 1 ? "1 file" : t.files.length + " files"} attached">${icon("clip", 15)}${t.files.length > 1 ? t.files.length : ""}</span>` : ""}${ps && !part ? `<button type="button" class="parts-b" data-act="tx-parts" data-id="${t.id}" aria-expanded="${open}" aria-label="${ps.length} categories in ${esc(title)}">${ps.length}<span> parts</span>${icon("chevron", 12)}</button>` : ""}${amountCell(t, o.cat)}</div>`
    + (ps && !part ? `<div class="sp-more ${open ? "open" : ""}"><div><ul>${ps.map(p => { const k = catOf(p.category); return `<li style="--c:${k ? k.color : "var(--ink-3)"}"><i></i><span class="truncate">${esc(k ? k.name : "Uncategorised")}</span><b class="num">${money(-p.amount)}</b></li>`; }).join("")}</ul></div></div>` : "");
}
const txList = (list, o = {}) => `<div class="txl ${o.pick ? "picking" : ""}">${list.map(t => txRow(t, o)).join("")}</div>`;
const PER_PAGE = [["10", "10 per page"], ["20", "20 per page"], ["25", "25 per page"], ["50", "50 per page"], ["0", "Show all"]];
/* A size kept from before these choices (100 or 200) reads as the largest one left. */
const perPage = () => { const p = +S.settings.perPage; return [0, 10, 20, 25, 50].includes(p) ? p : 50; };
function vTransactions(){
  shownTx = txSig();
  const r = range(S.settings.period), all = filtered(), per = perPage() === 0 ? Math.max(1, all.length) : perPage(), pages = Math.max(1, Math.ceil(all.length / per));
  ui.page = Math.min(ui.page, pages);
  const page = all.slice((ui.page - 1) * per, ui.page * per);
  let inc = 0, exp = 0, nIn = 0, nOut = 0;
  const cat = ui.f.category; all.forEach(t => { if (t.kind === "income"){ inc += t.amount; nIn++; } else if (t.kind === "expense"){ exp += amountIn(t, cat); nOut++; } });
  const n = (k, one, many) => k.toLocaleString() + " " + (k === 1 ? one : many);
  const seg = [["all", "All"], ["expense", "Expenses"], ["income", "Income"], ["other", "Transfers & loans"]];
  const sorts = [["date:-1", "Newest first"], ["date:1", "Oldest first"], ["amount:-1", "Largest first"], ["amount:1", "Smallest first"], ["desc:1", "Name, A to Z"]];
  const narrowed = (ui.f.q ? 1 : 0) + (ui.f.kind !== "all" ? 1 : 0) + (ui.f.account ? 1 : 0) + (ui.f.category ? 1 : 0);
  /* What is narrowing the list, each part removable, with the count it leaves. */
  const inPeriod = S.tx.reduce((k, t) => k + (t.date >= r.from && t.date <= r.to ? 1 : 0), 0);
  const chips = [ui.f.kind !== "all" ? ["kind", (seg.find(x => x[0] === ui.f.kind) || [, "Type"])[1]] : null, ui.f.account ? ["account", (accOf(ui.f.account) || {}).name || "Account"] : null,
    ui.f.category ? ["category", (catOf(ui.f.category) || {}).name || "Category"] : null, ui.f.q ? ["q", "“" + ui.f.q + "”"] : null].filter(Boolean);
  const strip = chips.length ? `<div class="af" role="region" aria-label="Active filters"><span class="af-n"><b>${all.length.toLocaleString()}</b> of ${inPeriod.toLocaleString()}</span>${chips.map(([k, l]) => `<button type="button" class="af-chip" data-act="f-drop" data-key="${k}" aria-label="Remove ${esc(l)}">${esc(l)}${icon("x", 13)}</button>`).join("")}<span class="grow"></span><button type="button" class="btn btn-ghost btn-sm" data-act="f-clear">Clear all</button></div>` : "";
  const pick = ui.selecting, whole = page.length > 0 && page.every(t => ui.sel.has(t.id));
  const bulk = pick ? `<div class="panel bulk-p ${ui.unfold === "bulk" ? "unfold" : ""}"><div class="bulk"><span>${ui.sel.size ? ui.sel.size + " selected" : "Pick the entries to change"}</span><button class="btn btn-sm btn-ghost" data-act="sel-all">${whole ? "Deselect all" : "Select all"}</button><span class="grow"></span>
      ${ui.sel.size ? `<select class="input select-sm" data-change="bulk-cat" aria-label="Set category"><option value="">Set category…</option>${S.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
      <button class="btn btn-sm btn-danger" data-act="bulk-delete">${icon("trash", 14)}Delete</button>` : ""}</div></div>` : "";
  /* In date order the list is cut into days, each its own card. In any other
     order a day means nothing, so it is one card and each entry says its date. */
  let body;
  if (!page.length) body = `<section class="panel">${empty("inbox", narrowed ? "No matches" : "Nothing in " + lower(r), narrowed ? "Nothing in " + lower(r) + " fits these filters." : "Entries you log will be listed here.",
      (narrowed ? `<button class="btn btn-sm" data-act="f-clear">Clear filters</button>` : "") + (S.settings.period !== "all" ? ` <button class="btn btn-sm" data-act="period-all">Search all time</button>` : ""))}</section>`;
  else if (ui.sort.key !== "date") body = `<section class="panel">${txList(page, { dated: true, pick, cat })}</section>`;
  else {
    const groups = [], net = new Map();
    page.forEach(t => { const g = groups[groups.length - 1]; if (g && g.date === t.date) g.list.push(t); else groups.push({ date: t.date, list: [t] }); });
    all.forEach(t => { if (t.kind === "income" || t.kind === "expense") net.set(t.date, (net.get(t.date) || 0) + (t.kind === "expense" ? -amountIn(t, cat) : t.amount)); });
    body = `<div class="days">${groups.map(g => `<section class="day" data-date="${g.date}" aria-label="${esc(dayTitle(g.date))}"><header class="day-h"><h3>${dayTitle(g.date)}</h3>${net.get(g.date) ? `<span>${money(net.get(g.date), { plus: true })}</span>` : ""}</header><div class="panel">${txList(g.list, { pick, cat })}</div></section>`).join("")}</div>`;
  }
  return `<div class="toolbar">
      <div class="seg" role="group" aria-label="Type">${seg.map(([k, l]) => `<button type="button" data-act="f-kind" data-key="${k}" aria-pressed="${ui.f.kind === k}">${l}</button>`).join("")}</div>
      <select class="input select-sm" data-change="f-account" data-on="${!!ui.f.account}" aria-label="Account">${accountOptions(ui.f.account, { blank: "All accounts" })}</select>
      <select class="input select-sm" data-change="f-category" data-on="${!!ui.f.category}" aria-label="Category">${options(S.categories.map(c => [c.id, c.name]), ui.f.category, { blank: "All categories" })}</select>
    </div>
    <div class="stack">
      <div class="grid g-kpi g-kpi-3 tx-kpis">
        <a class="panel kpi drill" href="#/transactions?kind=income" data-act="f-kind" data-key="income"><div class="k">Money in${icon("chevron", 12)}</div><div class="v">${fig(inc)}</div><div class="s"><span>${n(nIn, "entry", "entries")}</span></div></a>
        <a class="panel kpi drill" href="#/transactions?kind=expense" data-act="f-kind" data-key="expense"><div class="k">Money out${icon("chevron", 12)}</div><div class="v">${fig(exp)}</div><div class="s"><span>${n(nOut, "entry", "entries")}</span></div></a>
        <a class="panel kpi drill" href="#/transactions" data-act="f-kind" data-key="all"><div class="k">Net${icon("chevron", 12)}</div><div class="v ${inc - exp < 0 ? "neg" : ""}">${fig(inc - exp, { plus: true })}</div><div class="s"><span>${n(all.length, "entry", "entries")} in all${ui.f.q ? " matching “" + esc(ui.f.q) + "”" : ""}</span></div></a>
      </div>
      ${strip}${all.length ? `<div class="list-h"><h2>Entries</h2><span class="grow"></span><select class="input select-sm" data-change="per-page" aria-label="Entries per page">${options(PER_PAGE, String(perPage()))}</select><select class="input select-sm" data-change="sort" aria-label="Sort">${options(sorts, ui.sort.key + ":" + ui.sort.dir)}</select><button class="btn btn-sm ${pick ? "btn-primary" : ""}" data-act="select-mode" aria-pressed="${pick}">${pick ? "Done" : "Select"}</button></div>` : ""}
      ${bulk}<div class="tx-body">${body}</div>
      ${all.length ? `<div class="pager bare"><span>${((ui.page - 1) * per + 1).toLocaleString()}–${Math.min(all.length, ui.page * per).toLocaleString()} of ${all.length.toLocaleString()}</span><span class="grow"></span>
        <button class="btn btn-ghost btn-sm" data-act="export-csv">${icon("download", 14)}Export CSV</button>
        ${pages > 1 ? `<button class="btn btn-sm" data-act="page" data-key="-1" ${ui.page <= 1 ? "disabled" : ""}>Previous</button><button class="btn btn-sm" data-act="page" data-key="1" ${ui.page >= pages ? "disabled" : ""}>Next</button>` : ""}</div>` : ""}
      ${deletedHTML()}
    </div>`;
}
