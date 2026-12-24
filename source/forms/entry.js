/* ---- a transaction: expense, income or transfer ---- */
function openTx(pre = {}){
  if (!needAccount()) return;
  draft = { id: null, kind: "expense", amount: "", desc: "", category: "", accountId: firstAccount(), toAccountId: "", date: today(), note: "", ...pre };
  paintTx();
}
/* What a new entry can be: Expense, Income or Loan, wherever New is pressed.
   A transfer starts from its account's own Transfer button, and an item from
   Add item on Holding and Sold, so neither is offered here. An edit switches
   between the three kinds an entry can turn into. */
const KIND_NAME = { expense: "Expense", income: "Income", transfer: "Transfer", loan: "Loan" };
const kindSeg = (cur, isNew) => `<div class="seg" role="radiogroup" aria-label="Kind of entry">${(isNew ? ["expense", "income", "loan"] : ["expense", "income", "transfer"])
  .map(k => `<label><input type="radio" name="kind" value="${k}" ${cur === k ? "checked" : ""}><span>${KIND_NAME[k]}</span></label>`).join("")}</div>`;
/* Category, with Split beside it; or, once split, its parts. */
const isSplit = d => !!(d && d.kind === "expense" && d.split);
function catField(d){
  const cats = S.categories.filter(c => c.kind === (d.kind === "income" ? "income" : "expense")), cat = cats.some(c => c.id === d.category) ? d.category : (cats[0] || {}).id;
  if (isSplit(d)) return `<div class="field full tx-cat"><div class="lab sp-lab"><span id="sp-t">Split between categories</span><button type="button" class="lab-act" data-act="split-off">Use one category</button></div>
      <div class="sp" role="group" aria-labelledby="sp-t"><div class="sp-bar" aria-hidden="true"></div><div class="sp-rows">${splitRows(d)}</div>
      <div class="sp-f"><button type="button" class="lab-act" data-act="split-add">${icon("plus", 14)}Add a category</button><span class="sp-st" role="status"></span></div></div></div>`;
  return `<div class="field tx-cat"><div class="lab sp-lab"><label for="tx-cat">Category</label>${d.kind === "expense" && cats.length > 1 ? `<button type="button" class="lab-act" data-act="split-on">Split</button>` : ""}</div><select class="input" id="tx-cat" name="category">${options(cats.map(c => [c.id, c.name]), cat)}</select></div>`;
}
/* What is needed now and then, not every time, waits behind one row, so the
   window stays short. Closed, the row says what is set, or what is in there. */
const moreText = d => { const bits = [d.rep ? repText(d.rep, "") : "", d.fx ? fmtCur(d.fx.cur, d.fx.amt) : "", (d.files || []).length ? (d.files.length === 1 ? "1 file" : d.files.length + " files") : ""].filter(Boolean);
  return bits.length ? bits.join(" · ") : d.kind === "transfer" ? "Repeat, files" : "Repeat, currency, files"; };
function moreSum(f){ const v = f && f.dataset.form === "tx" && f.querySelector(".fm-b .adv-v"); if (!v || !draft) return;
  v.textContent = moreText({ kind: draft.kind, files: draft.files, rep: (f.querySelector('[name="rep"]:checked') || {}).value || "", fx: draft.kind === "transfer" ? null : fxFrom(f) }); }
function paintTx(){
  const d = draft, isT = d.kind === "transfer", payees = [...new Set(S.tx.filter(t => t.desc).map(t => t.desc))].slice(-250);
  openDialog(`<form data-form="tx" novalidate>${head(d.id ? "Edit transaction" : isT ? "New transfer" : "New entry")}<div class="dlg-b">
    ${d.id ? txLastEdit(d.id) : ""}
    ${d.id ? kindSeg(d.kind, false) : isT ? `<input type="hidden" name="kind" value="transfer">` : kindSeg(d.kind, true)}
    ${amountBox(d.amount)}
    <div class="fields">
      ${isT ? field("From", `<select class="input" name="accountId">${accountOptions(d.accountId)}</select>`) + field("To", `<select class="input" name="toAccountId">${accountOptions(d.toAccountId, { blank: "Choose…" })}</select>`)
            : field(d.kind === "income" ? "From" : "Paid to", `<input class="input" name="desc" list="payees" value="${esc(d.desc)}" placeholder="${d.kind === "income" ? "Who paid you" : "Where it went"}" autocomplete="off"><datalist id="payees">${payees.map(p => `<option value="${esc(p)}">`).join("")}</datalist>`, { full: true })
              + catField(d) + field("Account", `<select class="input" name="accountId">${accountOptions(d.accountId)}</select>`, { full: isSplit(d) })}
      ${field("Date", `<input class="input" type="date" name="date" value="${esc(d.date)}">`)}
      ${field("Note", `<input class="input" name="note" value="${esc(d.note)}" placeholder="Optional" autocomplete="off">`)}
      <div class="field full fm ${d.more ? "open" : ""}"><button type="button" class="btn adv-btn fm-b" data-act="form-more" aria-expanded="${!!d.more}" aria-controls="fm-more">${icon("more", 16)}<span>More</span><span class="adv-v">${esc(moreText(d))}</span>${icon("chevron", 14)}</button>
        <div class="fm-more" id="fm-more"><div><div class="fm-in">
          ${sideBtn("repeat", "sync", "Repeat", repText(d.rep || "", d.repUntil || ""))}
          ${isT ? "" : sideBtn("fxpanel", "rates", "Another currency", d.fx ? fmtCur(d.fx.cur, d.fx.amt) + " at " + rateTxt(d.fx.rate) : "None")}
          ${Files.row(d)}
        </div></div></div></div>
    </div>${repeatPanel(d)}${isT ? "" : fxPanel(d)}<div class="err" role="alert"></div></div>
    ${foot(d.id ? "Save" : "Add", d.id ? `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-tx" data-id="${d.id}">${icon("trash", 14)}Delete</button><button type="button" class="btn btn-ghost" data-act="dup-tx" data-id="${d.id}">${icon("copy", 14)}Duplicate</button>` : "")}</form>`);
  Files.fill(dlg);
}
function editTx(id){
  const t = S.tx.find(x => x.id === id); if (!t) return;
  /* Interest is worked out, not typed, so it is explained rather than edited. */
  if (t.auto === "interest"){ const a = accOf(t.accountId);
    const g = money(t.gross != null ? t.gross : t.amount), tx = money(t.tax || 0);
    return confirmDialog(t.at ? { title: "Interest, " + fmtDate(t.date, true), text: (a ? a.name : "This account") + " earned " + rateText(t.at) + " on what it held at the start of the day: " + g + " before tax, less " + tx + " withholding tax (20%), so " + money(t.amount) + " was added. The next day earns on it too. A new rate counts from the day after it is set.", action: "Edit the account" }
      : { title: "Interest, " + fmtMonth(t.date.slice(0, 7)), text: (a ? a.name : "This account") + " earned interest on each day's balance that month, booked as one entry: " + g + " before tax, less " + tx + " withholding tax (20%), so " + money(t.amount) + " was added.", action: "Edit the account" }, () => { if (a) openAccount(a.id); }); }
  ui.focusId = id; ui.recent.entries = [id].concat(ui.recent.entries.filter(x => x !== id)).slice(0, 5);
  if (t.kind === "lend" || t.kind === "borrow") return openLoan(t.loanId);
  if (t.kind === "lend_repay" || t.kind === "borrow_repay") return openPay(t.loanId, t);
  if (t.kind === "buy") return openItem(t.itemId);
  if (t.kind === "item_cost") return openCost(t.itemId, t);
  if (t.kind === "sell") return openSell(t.itemId, t);
  if (t.kind === "adjust") return openAdjust(t);
  draft = { id: t.id, kind: t.kind, amount: fromCents(t.amount), desc: t.desc || "", category: t.category || "", accountId: t.accountId || "", toAccountId: t.toAccountId || "", date: t.date, note: t.note || "", rep: ruleOf(t) ? ruleOf(t).every : "", repUntil: ruleOf(t) ? ruleOf(t).until || "" : "", fx: t.fx || null, files: (t.files || []).slice(), split: splitDraft(t) };
  paintTx();
}
function openAdjust(t){
  openDialog(`<form data-form="adjust" data-id="${t.id}">${head("Adjustment")}<div class="dlg-b"><p class="muted">A correction booked against ${esc(txAccountText(t))}. Use a minus sign to reduce the balance.</p>${amountBox(fromCents(t.amount))}
    <div class="fields">${field("Date", `<input class="input" type="date" name="date" value="${esc(t.date)}">`)}${field("Note", `<input class="input" name="note" value="${esc(t.note || "")}" autocomplete="off">`)}</div><div class="err" role="alert"></div></div>
    ${foot("Save", `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-tx" data-id="${t.id}">${icon("trash", 14)}Delete</button>`)}</form>`);
}
