/* ---- an item bought to sell: adding or editing it, a cost, the sale, notes ---- */
const ITEM_FORMS = new Set(["item", "sell", "itemcost"]);
const moneyIn = (name, v) => pre(`<input class="input" name="${name}" inputmode="decimal" value="${v}" placeholder="0.00" autocomplete="off">`);
const fromSel = (sel, label) => field(label, `<select class="input" name="accountId">${accountOptions(sel)}<option value="" ${sel ? "" : "selected"}>No account: moves no money</option></select>`);
const liveLine = () => `<p class="form-live" aria-live="polite"></p>`;
function openItem(id, o = {}){
  const it = id ? itemOf(id) : null; if (id && !it) return;
  const b = it ? itemParts(it).buy : null, had = toCents(o.amount), acc = b ? b.accountId : o.accountId || firstAccount();
  draft = null;
  openDialog(`<form data-form="item" data-id="${id || ""}" novalidate>${head(id ? "Edit item" : "New item")}<div class="dlg-b">
    ${amountBox(b ? fromCents(b.amount) : had > 0 ? o.amount : "", { label: "Bought for" })}
    <div class="fields">
      ${field("Item", `<input class="input" name="name" value="${esc(it ? it.name : "")}" placeholder="What you bought" autocomplete="off" required>`, { full: true })}
      ${field("Bought on", `<input class="input" type="date" name="date" value="${esc(b ? b.date : o.date || today())}">`)}
      ${fromSel(acc, "Paid from")}
      ${field("Expect to sell for (optional)", moneyIn("expect", it && it.expect ? esc(fromCents(it.expect)) : ""), { full: true })}
      ${sideBtn("itemfee", "calc", "Selling fee", it && it.feePct ? it.feePct + "% of the price" : "None")}
      ${field("Note", `<input class="input" name="note" value="${esc(it ? it.note || "" : o.note || "")}" placeholder="Optional" autocomplete="off">`, { full: true })}
    </div>${itemFeePanel(it)}${liveLine()}<div class="err" role="alert"></div></div>
    ${foot(id ? "Save" : "Add item", id ? `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-item" data-id="${id}">${icon("trash", 14)}Delete</button>` : "")}</form>`);
  itemLive(dlg.querySelector("form"));
}
function openSell(id, t){
  const it = itemOf(id); if (!it) return; const p = itemParts(it);
  if (!t && p.sale) t = p.sale;   /* already sold: this edits the sale */
  const cost = itemCost(it), price = t ? t.amount + (t.fees || 0) : it.expect, acc = t ? t.accountId : (p.buy && p.buy.accountId) || firstAccount(), autoFee = !t && Number(it.feePct) > 0;
  openDialog(`<form data-form="sell" data-id="${id}" data-tx="${t ? t.id : ""}"${autoFee ? ' data-autofee="1"' : ""}>${head(t ? "Edit sale" : "Mark as sold")}<div class="dlg-b">
    <p class="muted">${esc(it.name)} cost you <b class="num" style="color:var(--ink)">${money(cost)}</b>${it.expect ? `, and you expected <b class="num" style="color:var(--ink)">${money(it.expect)}</b> for it` : ""}.</p>
    ${amountBox(price ? fromCents(price) : "", { label: "Sold for" })}
    <div class="fields">
      ${field("Sold on", `<input class="input" type="date" name="date" value="${esc(t ? t.date : today())}">`)}
      ${fromSel(acc, "Paid into")}
      ${field("Fees on the sale (optional)", moneyIn("fees", t && t.fees ? esc(fromCents(t.fees)) : autoFee && price ? esc(fromCents(Math.round(price * it.feePct / 100))) : ""), { help: autoFee ? it.feePct + "% of the price, as set for this item. Type over it if this sale's fee differs." : "Platform or delivery fees. They come off what goes into the account." })}
      ${field("Note", `<input class="input" name="note" value="${esc(t ? t.note || "" : "")}" placeholder="Optional" autocomplete="off">`)}
    </div>${liveLine()}<div class="err" role="alert"></div></div>
    ${foot(t ? "Save" : "Mark as sold", t ? `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-tx" data-id="${t.id}">${icon("trash", 14)}Delete</button>` : "")}</form>`);
  itemLive(dlg.querySelector("form"));
}
function openCost(id, t){
  const it = itemOf(id); if (!it) return; const p = itemParts(it), cost = itemCost(it), extra = cost - (p.buy ? p.buy.amount : 0), acc = t ? t.accountId : (p.buy && p.buy.accountId) || firstAccount();
  openDialog(`<form data-form="itemcost" data-id="${id}" data-tx="${t ? t.id : ""}">${head(t ? "Edit cost" : "Add cost")}<div class="dlg-b">
    <p class="muted">${esc(it.name)} has cost you <b class="num" style="color:var(--ink)">${money(cost)}</b> so far${extra ? ", " + money(extra) + " of it in extras" : ""}.</p>
    ${amountBox(t ? fromCents(t.amount) : "", { label: "Cost" })}
    <div class="fields">
      ${field("For", `<input class="input" name="desc" value="${esc(t ? t.desc || "" : "")}" placeholder="Shipping, repair, cleaning…" autocomplete="off">`, { full: true })}
      ${field("Date", `<input class="input" type="date" name="date" value="${esc(t ? t.date : today())}">`)}
      ${fromSel(acc, "Paid from")}
    </div>${liveLine()}<div class="err" role="alert"></div></div>
    ${foot(t ? "Save" : "Add cost", t ? `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-tx" data-id="${t.id}">${icon("trash", 14)}Delete</button>` : "")}</form>`);
  itemLive(dlg.querySelector("form"));
}
function openItemNotes(id){
  const it = itemOf(id); if (!it) return; const b = itemParts(it).buy;
  openDialog(`<form data-form="item-notes" data-id="${id}">${head("Notes")}<div class="dlg-b">
    <p class="muted">${esc(it.name)}${b ? ", bought " + fmtDate(b.date, true) : ""}.</p>
    <textarea class="input notes" name="note" rows="7" placeholder="Its condition, where it is listed, who has asked about it." aria-label="Notes" autofocus>${esc(it.note || "")}</textarea>
    <div class="err" role="alert"></div></div>${foot("Save")}</form>`);
}
/* The line under an item's form says, as it is typed, what the entry will do:
   which account moves, and what that makes the profit. */
function itemLive(f){
  const out = f && f.querySelector(".form-live"); if (!out) return;
  const g = n => (f.querySelector(`[name="${n}"]`) || {}).value || "", acc = id => accOf(id) ? accOf(id).name : "", a = toCents(g("amount")), it = f.dataset.id ? itemOf(f.dataset.id) : null;
  const moves = (id, c) => id ? esc(acc(id)) + " " + money(c, { plus: c > 0 }) : "No account moves";
  const tone = c => c < 0 ? "neg" : "pos";
  if (f.dataset.form === "item"){ const fee = parseFloat(g("feePct")) || 0, e0 = toCents(g("expect")), e = e0 > 0 ? e0 - Math.round(e0 * fee / 100) : e0, extra = it ? itemCost(it) - ((itemParts(it).buy || {}).amount || 0) : 0, cost = (a > 0 ? a : 0) + extra;
    out.innerHTML = !(a > 0) ? "Enter what you paid. It comes out of the account below, and net worth does not move: the money is now in the item, at what you paid."
      : moves(g("accountId"), -a) + ". " + (e > 0 ? `Expected profit <b class="${tone(e - cost)}">${money(e - cost, { plus: true })}</b> · ${pctTxt(e - cost, cost)} on ${extra ? money(cost) + " with extras" : "what you paid"}${fee > 0 ? ", after the " + fee + "% selling fee" : ""}.` : "Add the price you expect, and the card shows the profit it would make.");
    return; }
  if (!it) return;
  if (f.dataset.form === "sell"){ if (f.dataset.autofee === "1"){ const fx = f.querySelector('[name="fees"]'); if (fx) fx.value = a > 0 ? fromCents(Math.round(a * (Number(it.feePct) || 0) / 100)) : ""; } const cost = itemCost(it), fees = toCents(g("fees")) || 0, net = a - fees, p = net - cost, vs = it.expect ? net - expNet(it) : null;
    out.innerHTML = !(a > 0) ? "Enter what it sold for." : moves(g("accountId"), net) + `. ${p < 0 ? "Loss" : "Profit"} <b class="${tone(p)}">${money(p, { plus: true })}</b> · ${pctTxt(p, cost)} on ${money(cost)}`
      + (vs === null ? "." : vs === 0 ? ", as you expected." : `, <b class="${tone(vs)}">${money(Math.abs(vs))}</b> ${vs > 0 ? "more" : "less"} than you expected.`) + ` Net worth moves by the ${p < 0 ? "loss" : "profit"}.`;
    return; }
  if (f.dataset.form === "itemcost"){ const old = f.dataset.tx ? ((S.tx.find(t => t.id === f.dataset.tx) || {}).amount || 0) : 0, total = itemCost(it) - old + (a > 0 ? a : 0), sale = itemParts(it).sale;
    out.innerHTML = (a > 0 ? moves(g("accountId"), -a) + ". " : "") + `It will have cost you <b>${money(total)}</b>`
      + (sale ? `, so the profit becomes <b class="${tone(sale.amount - total)}">${money(sale.amount - total, { plus: true })}</b>.` : it.expect ? `, so the expected profit becomes <b class="${tone(expNet(it) - total)}">${money(expNet(it) - total, { plus: true })}</b>.` : ".");
  }
}
