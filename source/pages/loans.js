/* ---------- loans ----------------------------------------------------------- */
const LOAN_TABS = ["lent", "borrowed", "settled", "holding", "sold"];
const investTab = () => ui.loanTab === "holding" || ui.loanTab === "sold";
/* How many cards a tab shows at once; the rest are a page away. */
const CARD_PER = [["6", "6 per page"], ["12", "12 per page"], ["24", "24 per page"], ["48", "48 per page"], ["0", "All cards"]];
const cardPer = () => { const p = +S.settings.loanPer; return [6, 12, 24, 48].includes(p) ? p : 0; };
function vLoans(){
  const tab = LOAN_TABS.includes(ui.loanTab) ? ui.loanTab : "lent", invest = tab === "holding" || tab === "sold";
  /* On a phone a card is too tall to see more than one at a time, so each loan
     or item is one slim row: its name, one line about it, the figure that
     matters and a thin bar. A tap opens its details and buttons in place, one
     at a time. The details and buttons are the card's own. */
  const compact = phone();
  const noteFact = (act, id, note) => `<div><dt>Note</dt><dd><button class="link" data-act="${act}" data-id="${id}"><span class="truncate">${note ? esc(String(note).split("\n")[0]) : "Add a note"}</span>${icon("chevron", 13)}</button></dd></div>`;
  const slim = (id, mark, name, sub, amt, meter, fill, aria, facts, acts) => `<div class="cx-item${ui.openRow === id ? " open" : ""}" data-id="${id}">
      <div class="cx-row" role="button" tabindex="0" data-act="row-open" data-id="${id}" aria-expanded="${ui.openRow === id}">
        <div class="cx-top">${mark}<div class="cx-mid"><h2 class="cx-name truncate">${esc(name)}</h2><div class="cx-sub truncate">${sub}</div></div><div class="cx-amt">${amt}</div>${icon("chevron", 14)}</div>
        <div class="cx-meter ${meter}" role="img" aria-label="${aria}"><i style="width:${fill}%"></i></div></div>
      <div class="cx-more"><div><div class="cx-in">${facts}<div class="acct-f">${acts}</div></div></div></div></div>`;
  const addLoan = `<button class="btn btn-primary" data-act="new-loan">${icon("plus", 15)}Record a loan</button>`, addItem = `<button class="btn btn-primary" data-act="new-item">${icon("plus", 15)}Add an item</button>`;
  if (!S.loans.length && !(S.items || []).length) return `<section class="panel">${empty("loans", "Nothing here yet", "Money you lend or borrow is tracked here until the last payment, and things you buy to sell until they are sold.", `<div class="empty-acts">${addLoan}${addItem.replace("btn btn-primary", "btn")}</div>`)}</section>`;
  const every = S.loans.map(l => ({ l, paid: loanPaid(l), due: loanDue(l) }));
  const open = d => every.filter(x => x.l.dir === d && x.due > 0).sort((a, b) => (a.l.due || "9") < (b.l.due || "9") ? -1 : 1);
  const lent = open("lent"), owed = open("borrowed"), done = every.filter(x => x.due === 0), sum = list => list.reduce((s, x) => s + x.due, 0);
  /* Only what needs saying about a date: that it has passed, or is close. */
  const late = l => { if (!l.due) return ""; const d = daysBetween(today(), l.due);
    return d < 0 ? `<span class="neg">${-d} ${d === -1 ? "day" : "days"} overdue</span>` : d === 0 ? `<span class="warn">today</span>` : d <= 7 ? `<span class="warn">in ${d} ${d === 1 ? "day" : "days"}</span>` : ""; };
  const lead = (list, none) => { if (!list.length) return none; const n = list.find(x => x.l.due);
    return list.length + " open" + (n ? " · next " + esc(n.l.person) + ", " + (late(n.l) || fmtDate(n.l.due)) : ""); };
  const card = ({ l, paid, due }) => { const li = loanInterest(l), all = l.principal + li, pct = all ? Math.round(paid / all * 100) : 0, out = l.dir === "lent";
    const entries = S.tx.filter(t => t.loanId === l.id).sort((a, b) => a.date < b.date ? 1 : -1), back = entries.filter(t => t.kind === "lend_repay" || t.kind === "borrow_repay");
    const facts = `<dl class="facts">
        <div><dt>Due</dt><dd>${due === 0 ? "—" : l.due ? fmtDate(l.due) + (late(l) ? " · " + late(l) : "") : "No date set"}</dd></div>
        <div><dt>Repaid</dt><dd class="num">${paid ? money(paid) + " · " + pct + "%" : "Nothing yet"}</dd></div>
        <div><dt>Last payment</dt><dd>${back.length ? dayName(back[0].date) : "—"}</dd></div>
        <div><dt>Entries</dt><dd><button class="link" data-act="loan-sheet" data-id="${l.id}">${entries.length + (entries.length === 1 ? " entry" : " entries")}${icon("chevron", 13)}</button></dd></div>
        ${compact && li ? `<div><dt>Interest so far</dt><dd class="num">${money(li)}</dd></div>` : ""}
        ${compact ? noteFact("loan-notes", l.id, l.note) : ""}
      </dl>`;
    const acts = due > 0 ? `<button class="btn btn-sm btn-tint" data-act="pay-loan" data-id="${l.id}">Log payment</button><button class="btn btn-sm" data-act="settle-loan" data-id="${l.id}">Mark as paid</button>` : `<button class="btn btn-sm" data-act="loan-archive" data-id="${l.id}">${l.archived ? "Restore" : "Archive"}</button>`;
    const notes = `<button class="btn btn-sm" data-act="loan-notes" data-id="${l.id}">Notes</button>`;
    if (compact){
      const sub = due === 0 ? "Settled · " + money(all, { round: all % 100 === 0 }) + " in full" : (late(l) || (l.due ? "Due " + fmtDate(l.due) : "No due date")) + " · " + (out ? "lent " : "borrowed ") + fmtDate(l.date);
      return slim(l.id, `<span class="avatar">${esc((l.person || "?").slice(0, 1).toUpperCase())}</span>`, l.person, sub,
        `<span class="cx-v num">${money(due === 0 ? all : due)}</span><small>${due === 0 ? "repaid" : "of " + money(all, { round: all % 100 === 0 })}</small>`, due === 0 ? "pos" : "", due === 0 ? 100 : Math.min(100, pct), pct + "% repaid", facts,
        acts + `<button class="btn btn-sm cx-edit" data-act="edit-loan" data-id="${l.id}" aria-label="Edit the loan with ${esc(l.person)}" data-label="Edit">${icon("edit", 15)}</button>`); }
    return `<article class="panel acct loan">
      <header class="acct-h"><span class="avatar">${esc((l.person || "?").slice(0, 1).toUpperCase())}</span><div class="grow"><h2 class="truncate">${esc(l.person)}</h2><div class="desc-sub truncate">${l.note ? esc(l.note) : out ? "Owes you" : "You owe"}</div></div>
        <button class="icon-btn" data-act="edit-loan" data-id="${l.id}" title="Edit" data-label="Edit" aria-label="Edit the loan with ${esc(l.person)}">${icon("edit", 18)}</button></header>
      <div class="loan-top"><div><div class="acct-v">${figc("loan:" + l.id, due)}</div>
        <div class="acct-ch">${due === 0 ? `<span class="pos">Settled</span><span class="muted">${money(all)} in full</span>` : `<span class="muted">left of ${money(all)}${li ? " · " + money(li) + " interest" : ""}</span>`}</div></div>
        <div class="lent-on"><span>${out ? "Lent on" : "Borrowed on"}</span><b>${fmtDate(l.date, true)}</b></div></div>
      <div class="meter ${due === 0 ? "pos" : "acc"}" role="img" aria-label="${pct}% repaid"><i style="width:${Math.min(100, pct)}%"></i></div>
      ${facts}
      <footer class="acct-f">${acts}${notes}</footer>
    </article>`; };
  /* An item's card is built like a loan's: the same frame, four rows, and the
     same three buttons in the same places (Add cost, Mark as sold, Notes). */
  const items = (S.items || []).map(it => ({ it, p: itemParts(it), cost: itemCost(it) }));
  const boughtOn = x => (x.p.buy || {}).date || "";
  const held = items.filter(x => !x.p.sale).sort((a, b) => boughtOn(a) < boughtOn(b) ? 1 : -1), soldAll = items.filter(x => x.p.sale).sort((a, b) => a.p.sale.date < b.p.sale.date ? 1 : -1), sold = soldAll.filter(x => !x.it.archived), archI = soldAll.filter(x => x.it.archived);
  const itemCard = ({ it, p, cost }) => { const paid = p.buy ? p.buy.amount : 0, extra = cost - paid, bought = boughtOn({ p }), heldFor = bought ? daysBetween(bought, today()) : 0;
    const top = `<header class="acct-h"><span class="avatar item-mark" aria-hidden="true">${icon("item", 18)}</span><div class="grow"><h2 class="truncate">${esc(it.name)}</h2><div class="desc-sub truncate">${it.note ? esc(it.note) : p.sale ? "Sold" : !bought ? "Held" : heldFor < 1 ? "Bought today" : "Held " + heldFor + (heldFor === 1 ? " day" : " days")}</div></div>
        <button class="icon-btn" data-act="edit-item" data-id="${it.id}" title="Edit" data-label="Edit" aria-label="Edit ${esc(it.name)}">${icon("edit", 18)}</button></header>`;
    const own = `<div><dt>Entries</dt><dd><button class="link" data-act="item-sheet" data-id="${it.id}">${p.n + (p.n === 1 ? " entry" : " entries")}${icon("chevron", 13)}</button></dd></div>` + (compact ? noteFact("item-notes", it.id, it.note) : "");
    const mark = `<span class="avatar item-mark" aria-hidden="true">${icon("item", 16)}</span>`, edit = `<button class="btn btn-sm cx-edit" data-act="edit-item" data-id="${it.id}" aria-label="Edit ${esc(it.name)}" data-label="Edit">${icon("edit", 15)}</button>`;
    const notes = `<button class="btn btn-sm" data-act="item-notes" data-id="${it.id}">Notes</button>`;
    if (!p.sale){ const gain = it.expect ? expNet(it) - cost : 0, fill = it.expect ? Math.min(100, Math.round(cost / it.expect * 100)) : 0;
      const facts = `<dl class="facts">
          <div><dt>Expect to sell for</dt><dd class="num">${it.expect ? money(it.expect) + (it.feePct ? " · less " + it.feePct + "%" : "") : "Not set"}</dd></div>
          <div><dt>Expected profit</dt><dd class="num">${it.expect ? `<span class="${gain < 0 ? "neg" : "pos"}">${money(gain, { plus: true })}</span> · ${pctTxt(gain, cost)}` : "—"}</dd></div>
          <div><dt>Extra costs</dt><dd class="num truncate">${extra ? money(extra) + " · " + p.costs.map(t => esc((t.desc || "cost").toLowerCase())).join(", ") : "None"}</dd></div>
          ${own}
        </dl>`;
      const acts = `<button class="btn btn-sm btn-tint" data-act="item-cost" data-id="${it.id}">Add cost</button><button class="btn btn-sm" data-act="sell-item" data-id="${it.id}">Mark as sold</button>`;
      const aria = it.expect ? "What is in it is " + fill + "% of the price expected" : "No price expected yet";
      if (compact) return slim(it.id, mark, it.name, (!bought ? "Held" : heldFor < 1 ? "Bought today" : "Held " + heldFor + (heldFor === 1 ? " day" : " days")) + (it.expect ? "" : " · no price yet"),
        `<span class="cx-v num">${money(cost)}</span><small>${it.expect ? `<span class="${gain < 0 ? "neg" : "pos"}">${money(gain, { plus: true, round: true })}</span> expected` : "in it"}</small>`, it.expect && cost > it.expect ? "neg" : "", fill, aria, facts, acts + edit);
      return `<article class="panel acct loan item">${top}
        <div class="loan-top"><div><div class="acct-v">${figc("item:" + it.id, cost)}</div>
          <div class="acct-ch"><span class="muted">in it · ${it.expect ? "expect " + money(it.expect, { round: it.expect % 100 === 0 }) : "no price yet"}</span></div></div>
          <div class="lent-on"><span>Bought on</span><b>${bought ? fmtDate(bought, true) : "—"}</b></div></div>
        <div class="meter ${it.expect && cost > it.expect ? "neg" : "acc"}" role="img" aria-label="${aria}"><i style="width:${fill}%"></i></div>
        ${facts}
        <footer class="acct-f">${acts}${notes}</footer>
      </article>`; }
    const profit = p.sale.amount - cost, vs = it.expect ? p.sale.amount - expNet(it) : 0, price = p.sale.amount + (p.sale.fees || 0), fill = p.sale.amount > 0 ? Math.min(100, Math.round(cost / p.sale.amount * 100)) : 100;
    const facts = `<dl class="facts">
        <div><dt>Bought for</dt><dd class="num">${money(cost)}${extra ? " · with " + money(extra, { round: extra % 100 === 0 }) + " extra" : ""}</dd></div>
        <div><dt>Expected</dt><dd class="num">${it.expect ? money(it.expect) : "Not set"}</dd></div>
        <div><dt>Against expected</dt><dd class="num">${!it.expect ? "—" : vs === 0 ? "As expected" : `<span class="${vs > 0 ? "pos" : "neg"}">${money(vs, { plus: true })}</span> · ${vs > 0 ? "better" : "under"}`}${p.sale.fees ? ", after " + money(p.sale.fees, { round: p.sale.fees % 100 === 0 }) + " fees" : ""}</dd></div>
        ${own}
      </dl>`;
    const arch = `<button class="btn btn-sm" data-act="item-archive" data-id="${it.id}">${it.archived ? "Restore" : "Archive"}</button>`, aria = "Its cost was " + fill + "% of what the sale brought in";
    if (compact) return slim(it.id, mark, it.name, "Sold " + fmtDate(p.sale.date) + " · " + (profit < 0 ? "loss " : "profit ") + pctTxt(profit, cost),
      `<span class="cx-v num ${profit < 0 ? "neg" : profit > 0 ? "pos" : ""}">${money(profit, { plus: true })}</span><small>sold for ${money(price, { round: price % 100 === 0 })}</small>`, profit < 0 ? "neg" : "pos", fill, aria, facts, arch + edit);
    return `<article class="panel acct loan item">${top}
      <div class="loan-top"><div><div class="acct-v ${profit < 0 ? "neg" : profit > 0 ? "pos" : ""}">${figc("item:" + it.id, profit, { plus: true })}</div>
        <div class="acct-ch"><span class="${profit < 0 ? "neg" : "pos"}">${profit < 0 ? "Loss" : "Profit"} · ${pctTxt(profit, cost)}</span><span class="muted">sold for ${money(price, { round: price % 100 === 0 })}</span></div></div>
        <div class="lent-on"><span>Sold on</span><b>${fmtDate(p.sale.date, true)}</b></div></div>
      <div class="meter ${profit < 0 ? "neg" : "pos"}" role="img" aria-label="${aria}"><i style="width:${fill}%"></i></div>
      ${facts}
      <footer class="acct-f">${arch}${notes}</footer>
    </article>`; };
  /* Lent, Borrowed, Settled, then Holding and Sold: tabs, each at its own address (#/loans/sold). */
  const settledAll = done.sort((a, b) => a.l.date < b.l.date ? 1 : -1), settled = settledAll.filter(x => !x.l.archived), archL = settledAll.filter(x => x.l.archived);
  const shown = { lent: () => lent.map(card), borrowed: () => owed.map(card), settled: () => settled.map(card), holding: () => held.map(itemCard), sold: () => sold.map(itemCard) }[tab]();
  /* Archived cards are kept out of the tab and its count; one link shows them, and Restore brings one back. */
  const arch = tab === "settled" ? archL.map(card) : tab === "sold" ? archI.map(itemCard) : [];
  const archBlock = !arch.length ? "" : `<div class="arch-row"><button type="button" class="link" data-act="show-arch">${ui.showArch ? "Hide" : "Show"} ${arch.length} archived</button></div>` + (ui.showArch ? (compact ? `<section class="panel cx-list arch-list">${arch.join("")}</section>` : `<div class="acct-grid loan-grid arch-list">${arch.join("")}</div>`) : "");
  const per = cardPer() || Math.max(1, shown.length), pages = Math.max(1, Math.ceil(shown.length / per));
  ui.loanPage = Math.min(Math.max(1, ui.loanPage || 1), pages);
  const page = shown.slice((ui.loanPage - 1) * per, ui.loanPage * per);
  const pager = pages < 2 ? "" : `<div class="pager bare"><span>${(ui.loanPage - 1) * per + 1}–${Math.min(shown.length, ui.loanPage * per)} of ${shown.length}</span><span class="grow"></span>
      <button class="btn btn-sm" data-act="loan-page" data-key="-1" ${ui.loanPage <= 1 ? "disabled" : ""}>Previous</button><button class="btn btn-sm" data-act="loan-page" data-key="1" ${ui.loanPage >= pages ? "disabled" : ""}>Next</button></div>`;
  const none = { lent: ["Nobody owes you", "Money you lend shows here until it has all come back."], borrowed: ["You owe nobody", "Money you borrow shows here until you have paid it all back."], settled: ["Nothing settled yet", "A loan moves here once the last of it is paid."],
    holding: ["Nothing held", "Things you buy to sell are kept here, at what you paid, until they are sold."], sold: ["Nothing sold yet", "An item moves here once you mark it as sold, with what it made."] }[tab];
  const tabs = [["lent", "Lent", lent.length], ["borrowed", "Borrowed", owed.length], ["settled", "Settled", settled.length], ["holding", "Holding", held.length], ["sold", "Sold", sold.length]];
  const inItems = held.reduce((s, x) => s + x.cost, 0), priced = held.filter(x => x.it.expect), gain = priced.reduce((s, x) => s + expNet(x.it) - x.cost, 0), unpriced = held.length - priced.length;
  const made = soldAll.reduce((s, x) => s + x.p.sale.amount - x.cost, 0), judged = soldAll.filter(x => x.it.expect), vs = judged.reduce((s, x) => s + x.p.sale.amount - expNet(x.it), 0);
  const hero = invest ? `<section class="panel duo">
      <a href="#/loans/holding"><div class="hero-k">In items</div><div class="hero-v">${figc("items", inItems)}</div><div class="hero-s"><span class="muted">${held.length ? held.length + " held" + (priced.length ? ` · expected profit <span class="${gain < 0 ? "neg" : "pos"}">${money(gain, { plus: true, round: true })}</span>` : "") + (unpriced ? " · " + unpriced + " with no price yet" : "") : "Nothing held"}</span></div></a>
      <a href="#/loans/sold"><div class="hero-k">Made from sales</div><div class="hero-v ${made < 0 ? "neg" : made > 0 ? "pos" : ""}">${figc("made", made, { plus: true })}</div><div class="hero-s"><span class="muted">${soldAll.length ? soldAll.length + " sold" + (!judged.length ? "" : vs === 0 ? " · as expected" : ` · <span class="${vs < 0 ? "neg" : "pos"}">${money(Math.abs(vs), { round: true })}</span> ${vs < 0 ? "under" : "over"} what you expected`) : "Nothing sold yet"}</span></div></a>
    </section>` : `<section class="panel duo">
      <a href="#/loans/lent"><div class="hero-k">Owed to you</div><div class="hero-v">${figc("lent", sum(lent))}</div><div class="hero-s"><span class="muted">${lead(lent, "Nobody owes you")}</span></div></a>
      <a href="#/loans/borrowed"><div class="hero-k">You owe</div><div class="hero-v">${figc("owed", sum(owed))}</div><div class="hero-s"><span class="muted">${lead(owed, "You owe nobody")}</span></div></a>
    </section>`;
  const heroC = invest ? `<section class="panel cx-sum"><a href="#/loans/holding"><div class="k">In items</div><div class="v">${figc("items", inItems)}</div><div class="s">${held.length ? held.length + " held" : "Nothing held"}</div></a>
      <a href="#/loans/sold"><div class="k">Made from sales</div><div class="v ${made < 0 ? "neg" : made > 0 ? "pos" : ""}">${figc("made", made, { plus: true })}</div><div class="s">${soldAll.length ? soldAll.length + " sold" : "Nothing sold yet"}</div></a></section>`
    : `<section class="panel cx-sum"><a href="#/loans/lent"><div class="k">Owed to you</div><div class="v">${figc("lent", sum(lent))}</div><div class="s">${lent.length ? lent.length + " open" : "Nobody owes you"}</div></a>
      <a href="#/loans/borrowed"><div class="k">You owe</div><div class="v">${figc("owed", sum(owed))}</div><div class="s">${owed.length ? owed.length + " open" : "You owe nobody"}</div></a></section>`;
  return `<div class="stack">
    ${compact ? heroC : hero}
    <nav class="seg tabs" aria-label="Loans and investments">${tabs.map(([k, label, n]) => (k === "holding" ? `<span class="tab-gap" role="separator"></span>` : "") + `<a href="#/loans/${k}" ${k === tab ? 'aria-current="page"' : ""}>${label}<span class="count">${n}</span></a>`).join("")}</nav>
    <div class="loan-body">${shown.length ? (compact ? `<section class="panel cx-list">${page.join("")}</section>` : `<div class="acct-grid loan-grid">${page.join("")}</div>`) + pager : arch.length ? "" : `<section class="panel">${empty(invest ? "item" : "loans", none[0], none[1], tab === "settled" || tab === "sold" ? "" : invest ? addItem : addLoan)}</section>`}${archBlock}</div>
  </div>`;
}
