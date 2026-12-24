/* ---- a budget: a weekly, monthly or yearly limit on one spending category ---- */
const limitBox = v => `<div class="field full"><span><i class="ev-week">Weekly limit</i><i class="ev-month">Monthly limit</i><i class="ev-year">Yearly limit</i></span>${amountBox(v, { label: "Limit" })}</div>`;
const swField = (name, on, label, help) => `<label class="sw-row full"><span class="grow"><b>${label}</b><small>${help}</small></span><input type="checkbox" class="switch" role="switch" name="${name}" ${on ? "checked" : ""}></label>`;
const budFields = o => `<div class="field full"><span>Starts over</span><div class="seg" role="radiogroup" aria-label="How often the budget starts over">${[["week", "Every week"], ["month", "Every month"], ["year", "Every year"]].map(([k, l]) => `<label><input type="radio" name="every" value="${k}" ${o.every === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div><small class="ev-week">A week runs from Monday to Sunday.</small></div>`;
const carryField = o => swField("carry", o.carry, "Carry over what is left", "What you do not spend is added to the next one. Going over is never carried.");
function openBudgetAdd(){
  const free = S.categories.filter(c => c.kind === "expense" && !(S.budgets[c.id] > 0)), o = { every: ui.route === "budgets" ? budView().every : "month", carry: true };
  openDialog(`<form data-form="budget-add">${head("New budget")}<div class="dlg-b">
    ${field("Name", `<input class="input" name="name" list="budget-cats" placeholder="A category, or a new name" autocomplete="off" required autofocus><datalist id="budget-cats">${free.map(c => `<option value="${esc(c.name)}">`).join("")}</datalist>`, { full: true, help: "Pick a spending category, or type a new name and one is made." })}
    ${budFields(o)}${limitBox("")}${carryField(o)}
    <div class="err" role="alert"></div></div>${foot("Add budget")}</form>`);
}
function openBudgetEdit(id){
  const c = catOf(id); if (!c) return; const lim = S.budgets[id] || 0, o = budOpt(id);
  openDialog(`<form data-form="budget-edit" data-id="${id}">${head("Edit budget")}<div class="dlg-b">
    ${field("Name", `<input class="input" name="name" value="${esc(c.name)}" autocomplete="off" required autofocus>`, { full: true, help: "This is the category's name too, so entries filed under it take the new name." })}
    ${budFields(o)}${limitBox(lim ? fromCents(lim) : "")}${carryField(o)}
    <div class="err" role="alert"></div></div>${foot("Save", `<button type="button" class="btn btn-ghost btn-danger" data-act="remove-budget" data-id="${id}">Remove budget</button>`)}</form>`);
}
/* ---- a loan, and a payment against one ---- */
function openLoan(id, pre = {}){
  const had = toCents(pre.amount);
  const l = S.loans.find(x => x.id === id) || { dir: pre.dir || ui.lastDir, person: "", principal: had > 0 ? had : 0, date: pre.date || today(), due: "", note: pre.note || "", accountId: pre.accountId || firstAccount() };
  draft = null;
  openDialog(`<form data-form="loan" data-id="${id || ""}">${head(id ? "Edit loan" : "New entry")}<div class="dlg-b">
    ${id ? "" : kindSeg("loan", true)}
    <div class="seg" role="radiogroup" aria-label="Direction">${[["lent", "I lent"], ["borrowed", "I borrowed"]].map(([k, t]) => `<label><input type="radio" name="dir" value="${k}" ${l.dir === k ? "checked" : ""} ${id ? "disabled" : ""}><span>${t}</span></label>`).join("")}</div>
    ${amountBox(l.principal ? fromCents(l.principal) : "")}
    <div class="fields">
      ${field("Person", `<input class="input" name="person" value="${esc(l.person)}" placeholder="Who" autocomplete="off" required>`, { full: true })}
      ${field("Date", `<input class="input" type="date" name="date" value="${esc(l.date)}">`)}
      ${field("Due (optional)", `<input class="input" type="date" name="due" value="${esc(l.due || "")}">`)}
      ${field(`<span class="dir-lent">Lent from</span><span class="dir-borrowed">Borrowed into</span>`, `<select class="input" name="accountId">${accountOptions(l.accountId)}<option value="" ${l.accountId ? "" : "selected"}>No account: moves no money</option></select>`)}
      ${sideBtn("loanint", "growth", "Interest", intText(l.interest))}
      ${field("Notes", `<textarea class="input" name="note" rows="2" placeholder="Optional">${esc(l.note || "")}</textarea>`, { full: true })}
    </div>${loanIntPanel(l)}<div class="err" role="alert"></div></div>
    ${foot(id ? "Save" : "Record loan", id ? `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-loan" data-id="${id}">${icon("trash", 14)}Delete</button>` : "")}</form>`);
}
function openPay(loanId, t){
  const l = S.loans.find(x => x.id === loanId); if (!l) return;
  const due = loanDue(l) + (t ? t.amount : 0);
  openDialog(`<form data-form="pay" data-id="${loanId}" data-tx="${t ? t.id : ""}">${head(t ? "Edit payment" : "Log payment")}<div class="dlg-b">
    <p class="muted">${l.dir === "lent" ? esc(l.person) + " owes you" : "You owe " + esc(l.person)} <b class="num" style="color:var(--ink)">${money(due)}</b>.</p>
    ${amountBox(fromCents(t ? t.amount : due))}
    <div class="fields">${field("Date", `<input class="input" type="date" name="date" value="${t ? esc(t.date) : today()}">`)}
      ${(() => { const sel = t ? t.accountId : (l.accountId || firstAccount()); return field(l.dir === "lent" ? "Paid into" : "Paid from", `<select class="input" name="accountId">${accountOptions(sel)}<option value="" ${sel ? "" : "selected"}>No account: moves no money</option></select>`); })()}
      ${field("Note", `<input class="input" name="note" value="${t ? esc(t.note || "") : ""}" placeholder="Optional" autocomplete="off">`, { full: true })}</div>
    <div class="err" role="alert"></div></div>
    ${foot(t ? "Save" : "Log payment", t ? `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-tx" data-id="${t.id}">${icon("trash", 14)}Delete</button>` : "")}</form>`);
}

/* ---- a bill or a subscription ----
   What it is, what it costs, how often, from which day and out of which
   account. Changing one changes what comes next; entries already made stay. */
function openBill(id, on){
  if (!needAccount()) return;
  const r = billRules().find(x => x.id === id), cats = S.categories.filter(c => c.kind === "expense"), next = r ? nextOf(r) : on || "";
  const b = r || { desc: "", category: cats.some(c => c.id === "subscriptions") ? "subscriptions" : (cats[0] || {}).id, accountId: firstAccount(), every: "month", until: "" };
  draft = null;
  openDialog(`<form data-form="bill" data-id="${r ? esc(r.id) : ""}" novalidate>${head(r ? "Edit bill" : "New bill")}<div class="dlg-b">
    ${amountBox(r ? fromCents(r.amount) : "")}
    <div class="fields">
      ${field("Name", `<input class="input" name="desc" value="${esc(b.desc || "")}" placeholder="e.g. Netflix, electricity, rent" autocomplete="off">`, { full: true })}
      <div class="field full"><span>How often</span><div class="seg" role="radiogroup" aria-label="How often">${[["week", "Every week"], ["month", "Every month"], ["year", "Every year"]].map(([k, l]) => `<label><input type="radio" name="every" value="${k}" ${b.every === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div></div>
      ${field(r ? "Next due" : "First due", `<input class="input" type="date" name="next" min="${today()}" value="${esc(next)}">`)}
      ${field("Until (optional)", `<input class="input" type="date" name="until" value="${esc(b.until || "")}">`)}
      ${field("Comes out of", `<select class="input" name="accountId">${accountOptions(b.accountId, accOf(b.accountId) ? {} : { blank: "Choose…" })}</select>`)}
      ${(() => { const p = r && splitOf(r); return field("Category", `<select class="input" name="category">${p ? `<option value="=split" selected>Split between ${p.length}</option>` : ""}${options(cats.map(c => [c.id, c.name]), p ? "" : b.category)}</select>`); })()}
    </div>
    <p class="bill-say" role="status"></p><div class="err" role="alert"></div></div>
    ${foot(r ? "Save" : "Add bill", r ? `<button type="button" class="btn btn-ghost btn-danger" data-act="rec-stop" data-id="${esc(r.id)}">Stop this bill</button>` : "")}</form>`);
  billSay(dlg.querySelector("form"));
}
/* What the form will do, said as it is filled in. */
function billSay(f){
  const g = n => (f.querySelector(`[name="${n}"]:checked`) || f.querySelector(`[name="${n}"]`) || {}).value || "", out = f.querySelector(".bill-say"), a = toCents(g("amount")), at = g("next"), acc = accOf(g("accountId"));
  if (!out) return;
  if (!(a > 0) || !at || !acc) return void (out.textContent = "Fill in the amount and the first due date, and it is taken off the account on its own from then on.");
  const d = parse(at), then = { week: "every " + ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()], month: "on day " + d.getDate() + " of every month", year: "every " + MON[d.getMonth()] + " " + d.getDate() }[g("every")];
  out.innerHTML = `<b>${money(a)}</b> comes off ${esc(acc.name)} ${at <= today() ? "today" : "on " + fmtDate(at, true)}, then ${then}${g("until") ? ", until " + fmtDate(g("until"), true) : ""}.`;
}

/* ---- a category ---- */
function openCategory(id){
  const c = catOf(id) || { name: "", kind: "expense", color: PALETTE[S.categories.length % PALETTE.length] }, used = id && [...S.tx, ...(S.recurring || [])].some(t => t.category === id || (splitOf(t) || []).some(p => p.category === id));
  openDialog(`<form data-form="category" data-id="${id || ""}">${head(id ? "Edit category" : "New category")}<div class="dlg-b"><div class="fields">
    ${field("Name", `<input class="input" name="name" value="${esc(c.name)}" autocomplete="off" required autofocus>`, { full: true })}
    ${field("Used for", `<select class="input" name="kind" ${id ? "disabled" : ""}>${options([["expense", "Expenses"], ["income", "Income"]], c.kind)}</select>`)}
    <div class="field"><span>Colour</span><div class="row" style="flex-wrap:wrap;gap:6px">${PALETTE.map(p => `<label class="swatch"><input type="radio" name="color" value="${p}" ${p === c.color ? "checked" : ""} class="sr"><span style="background:${p}"></span></label>`).join("")}</div></div>
    </div><div class="err" role="alert"></div></div>
    ${foot(id ? "Save" : "Add category", id && !used ? `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-category" data-id="${id}">${icon("trash", 14)}Delete</button>` : (id ? `<span class="desc-sub">In use, so it cannot be deleted</span>` : ""))}</form>`);
}
