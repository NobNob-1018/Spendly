/* ---- a sheet of entries over the page: an account's, or a loan's ---- */
const byNewest = (x, y) => x.date < y.date ? 1 : x.date > y.date ? -1 : (x.created || "") < (y.created || "") ? 1 : (x.created || "") > (y.created || "") ? -1 : 0;
/* Several made in the same instant go by their place in the books, the last one first, so every list agrees at every drawing. */
const newestFirst = list => list.reverse().sort(byNewest);
function paintSheet(){
  const s = ui.sheet || {}, isLoan = s.kind === "loan", isItem = s.kind === "item", l = isLoan && S.loans.find(x => x.id === s.id), it = isItem && itemOf(s.id), a = !isLoan && !isItem && accOf(s.id);
  if (!l && !a && !it){ if (adlg.open) adlg.close(); return; }
  const was = adlg.querySelector(".sheet-b"), top = was ? was.scrollTop : 0;
  const list = newestFirst(S.tx.filter(t => isLoan ? t.loanId === l.id : isItem ? t.itemId === it.id : t.accountId === a.id || t.toAccountId === a.id)), shown = ui.sheetAll ? list : list.slice(0, 60);
  const cell = (k, v) => `<div><span>${k}</span><b class="num">${v}</b></div>`;
  let mark, title, sub, sum, foot;
  if (isLoan){ const paid = loanPaid(l), due = loanDue(l), out = l.dir === "lent";
    mark = `<span class="avatar">${esc((l.person || "?").slice(0, 1).toUpperCase())}</span>`; title = esc(l.person);
    sub = (due ? (out ? "Owes you " : "You owe ") + `<span class="num">${money(due)}</span>` : "Settled") + " · " + (out ? "lent " : "borrowed ") + fmtDate(l.date, true);
    sum = cell(out ? "Lent" : "Borrowed", money(l.principal)) + (loanInterest(l) ? cell("Interest", money(loanInterest(l))) : "") + cell("Repaid", money(paid)) + cell("Left", money(due));
    foot = `<button type="button" class="btn btn-ghost" data-act="edit-loan" data-id="${l.id}">Edit loan</button><span class="grow"></span>${due > 0 ? `<button type="button" class="btn btn-primary" data-act="pay-loan" data-id="${l.id}">${icon("plus", 15)}Log payment</button>` : ""}`;
  } else if (isItem){ const p = itemParts(it), cost = itemCost(it), paid = p.buy ? p.buy.amount : 0;
    mark = `<span class="avatar item-mark" aria-hidden="true">${icon("item", 18)}</span>`; title = esc(it.name);
    sub = p.sale ? "Sold " + fmtDate(p.sale.date, true) + ` · <span class="num">${money(p.sale.amount - cost, { plus: true })}</span>` : `<span class="num">${money(cost)}</span> in it` + (it.expect ? ` · expect <span class="num">${money(it.expect)}</span>` : "");
    sum = cell("Paid", money(paid)) + cell("Extra costs", money(cost - paid)) + cell(p.sale ? "Sold for" : "Expected", p.sale ? money(p.sale.amount + (p.sale.fees || 0)) : it.expect ? money(it.expect) : "—");
    foot = `<button type="button" class="btn btn-ghost" data-act="edit-item" data-id="${it.id}">Edit item</button><span class="grow"></span>` + (p.sale ? "" : `<button type="button" class="btn" data-act="item-cost" data-id="${it.id}">Add cost</button><button type="button" class="btn btn-primary" data-act="sell-item" data-id="${it.id}">Mark as sold</button>`);
  } else { const act = accountActivity().get(a.id) || { inc: 0, out: 0 };
    mark = tile(a); title = esc(a.name); sub = esc(whereName(a)) + ` · <span class="num">${money(balanceOf(a.id))}</span>`;
    sum = cell("In this month", money(act.inc)) + cell("Out this month", money(act.out)) + cell("Entries", list.length.toLocaleString());
    foot = `<button type="button" class="btn btn-ghost" data-act="open-account" data-id="${a.id}">Open in Transactions</button><span class="grow"></span><button type="button" class="btn btn-primary" data-act="new-for-acct" data-id="${a.id}">${icon("plus", 15)}New entry</button>`; }
  adlg.setAttribute("aria-label", isLoan ? "Loan with " + l.person : isItem ? "Entries for " + it.name : "Entries in " + a.name);
  adlg.innerHTML = `<div class="sheet">
    <header class="dlg-h">${mark}<div class="grow"><h2 class="truncate">${title}</h2><div class="desc-sub">${sub}</div></div>
      <button type="button" class="icon-btn" data-act="close-sheet" aria-label="Close" data-label="Close">${icon("x")}</button></header>
    <div class="sheet-sum">${sum}</div>
    <div class="sheet-b">${shown.length ? txList(shown, { dated: true, loan: isLoan || isItem }) : empty("tx", "Nothing here yet", isLoan ? "Payments logged against this loan are listed here." : "Entries booked to this account are listed here.")}
      ${list.length > shown.length ? `<div class="sheet-more"><button type="button" class="btn btn-sm btn-ghost" data-act="sheet-all">Show all ${list.length.toLocaleString()}</button></div>` : ""}</div>
    <footer class="dlg-f">${foot}</footer>
  </div>`;
  const now = adlg.querySelector(".sheet-b"); if (now) now.scrollTop = top;
}

/* A card opens into its sheet and the sheet closes back into the card, so it
   is plain where it came from. On a phone it is a bottom sheet. */
const fromRect = (card, d) => { const a = card.getBoundingClientRect(), z = d.getBoundingClientRect(), k = zoomNow();
  return `translate(${(a.left - z.left) / k}px, ${(a.top - z.top) / k}px) scale(${a.width / z.width}, ${a.height / z.height})`; };
const cardOf = (kind, id) => { const b = $(`#view [data-act="${kind === "loan" ? "loan-sheet" : kind === "item" ? "item-sheet" : "acct-sheet"}"][data-id="${id}"]`); return b && b.closest(".acct"); };
const sheetMoves = () => !phone() && !reduceMotion() && !document.hidden;
function openSheet(kind, id, card){
  ui.sheet = { kind, id }; ui.sheetAll = false; paintSheet();
  const morph = !adlg.open && card && sheetMoves();
  if (!adlg.open){ adlg.style.animation = morph ? "none" : ""; adlg.showModal(); }
  const b = adlg.querySelector(".sheet-b"); if (b) b.scrollTop = 0;
  if (morph){ adlg.style.transformOrigin = "0 0";
    const a = adlg.animate([{ transform: fromRect(card, adlg), opacity: .35 }, { transform: "none", opacity: 1 }], { duration: 360, easing: "cubic-bezier(.32,.72,0,1)" });
    /* style.animation stays "none" until the sheet closes: clearing it here
       would restart the ordinary fade-in and flash the sheet. */
    let done = false; const finish = () => { if (done) return; done = true; a.cancel(); adlg.style.transformOrigin = ""; };
    a.finished.then(finish, finish); setTimeout(finish, 440); }
}
function closeSheet(){
  if (!adlg.open) return;
  const s = ui.sheet || {}, card = cardOf(s.kind, s.id);
  if (!card || !sheetMoves()) return adlg.close();
  adlg.style.transformOrigin = "0 0";
  /* Out is quicker than in. */
  const a = adlg.animate([{ transform: "none", opacity: 1 }, { transform: fromRect(card, adlg), opacity: 0 }], { duration: 220, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" });
  /* Closed when the motion ends, or on a timer if frames are not running: a
     sheet must never be left open because an animation stalled. */
  let done = false; const finish = () => { if (done) return; done = true; adlg.close(); a.cancel(); adlg.style.transformOrigin = ""; };
  a.finished.then(finish, finish); setTimeout(finish, 300);
}

/* ---- a loan's notes: free text, line breaks kept ---- */
function openNotes(id){
  const l = S.loans.find(x => x.id === id); if (!l) return;
  openDialog(`<form data-form="loan-notes" data-id="${id}">${head("Notes")}<div class="dlg-b">
    <p class="muted">${l.dir === "lent" ? "Money you lent to " : "Money you borrowed from "}${esc(l.person)}, ${fmtDate(l.date, true)}.</p>
    <textarea class="input notes" name="note" rows="7" placeholder="What it was for, what was agreed, when they said they would pay." aria-label="Notes" autofocus>${esc(l.note || "")}</textarea>
    <div class="err" role="alert"></div></div>${foot("Save")}</form>`);
}
