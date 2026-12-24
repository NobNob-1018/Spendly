function vWelcome(){
  return `<div class="welcome">
    <h2>Your money, in one clear ledger.</h2>
    <p>Accounts, spending, loans and budgets, kept on this device and nowhere else. Start from zero, look around with sample figures, or bring a backup in.</p>
    <div class="choices">
      <button class="choice" type="button" data-act="new-account">${icon("accounts", 20)}<b>Add your first account</b><span>A bank account, cash, an e-wallet or an investment. Everything else hangs off it.</span></button>
      <button class="choice" type="button" data-act="sample">${icon("reports", 20)}<b>Explore with sample data</b><span>Six months of invented figures. Erase them in Settings whenever you like.</span></button>
      <button class="choice" type="button" data-act="import">${icon("upload", 20)}<b>Import a backup</b><span>A file exported from this app, or a backup from the original app. Accounts, entries and loans come across.</span></button>
    </div></div>`;
}

/* Net worth is what is in the accounts, plus what is owed to you, less what
   you owe. Lending moves money from the first to the second, so an account
   goes down while net worth stays put; this line shows both. */
function worthMix(bal){
  const inAcc = [...bal.values()].reduce((s, v) => s + v, 0), owed = S.loans.filter(l => l.dir === "lent").reduce((s, l) => s + loanDue(l), 0), owe = S.loans.filter(l => l.dir !== "lent").reduce((s, l) => s + loanDue(l), 0);
  const held = S.settings.itemsOut ? 0 : (S.items || []).reduce((s, it) => s + itemHeld(it), 0);
  if (!owed && !owe && !held) return "";
  return `<div class="hero-mix"><span><span class="num">${money(inAcc, { round: true })}</span> in accounts</span>${owed ? `<span>+ <span class="num">${money(owed, { round: true })}</span> owed to you</span>` : ""}${held ? `<span>+ <span class="num">${money(held, { round: true })}</span> in items</span>` : ""}${owe ? `<span>− <span class="num">${money(owe, { round: true })}</span> you owe</span>` : ""}` +
    info("Net worth", "Net worth counts money you have lent as still yours, since it is owed back. Lending takes it out of the account and puts it under “owed to you”, so the account goes down and net worth stays the same. A repayment moves it back into the account. Things you bought to sell count at what you paid for them until they are sold; the price you hope for does not count.") + "</div>";
}
function vOverview(){
  if (!S.accounts.length && !S.tx.length && !S.loans.length) return vWelcome();
  const draw = ui.drawHero; ui.drawHero = false;
  const r = range(S.settings.period), nw = netWorthAt(null), then = netWorthAt(addDays(r.from, -1));
  const f = flows(r.from, r.to), p = r.prev ? flows(r.prev.from, r.prev.to) : null, bal = balancesAt(null);
  const net = f.inc - f.exp, rate = f.inc > 0 ? Math.round(net / f.inc * 100) : null, change = nw - then;
  const budgets = budIds().map(budNow).sort((a, b) => b.spent / b.room - a.spent / a.room).slice(0, 4);
  const loans = S.loans.map(l => ({ l, due: loanDue(l) })).filter(x => x.due > 0).sort((a, b) => (a.l.due || "9") < (b.l.due || "9") ? -1 : 1).slice(0, 4);
  const recent = [...S.tx].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (a.created || "") < (b.created || "") ? 1 : -1).slice(0, 6);
  const accts = S.accounts.filter(a => !a.archived).sort((a, b) => (bal.get(b.id) || 0) - (bal.get(a.id) || 0)).slice(0, 4);
  const more = (route, text) => `<a class="link" href="#/${route}">${text}${icon("chevron", 13)}</a>`;

  /* The line covers the period the figures cover, and never less than a week. */
  const end = r.to < today() ? r.to : today(); let start = r.from;
  if (daysBetween(start, end) < 6) start = addDays(end, -6);
  const series = worthBetween(start, end, Math.min(60, daysBetween(start, end) + 1));

  /* What the money went on: the five largest, and one part for the rest, so the
     bar is the whole of it. */
  const top = topCats(f, 5), other = f.exp - top.reduce((s, c) => s + c.value, 0);
  const parts = other > 0 ? top.concat([{ id: "", value: other, label: "Everything else", color: "var(--ink-3)" }]) : top;
  const share = v => (v / f.exp * 100 < 1 ? "<1" : Math.round(v / f.exp * 100)) + "%";

  return `<div class="stack">${backupNote()}
    <section class="panel hero">
      <div class="hero-main">
        <div><div class="hero-k">Net worth</div><div class="hero-v">${figc("nw", nw)}${eyeBtn("phone-eye")}</div>
          <div class="hero-s"><span class="${change > 0 ? "pos" : change < 0 ? "neg" : "muted"} num">${money(change, { plus: true })}</span><span class="muted">${esc(lower(r))}</span></div>${worthMix(bal)}</div>
        <div class="hero-fig"><div class="hero-chart${draw ? " draw" : ""}">${chartArea(series, { bare: true, tips: true, base: true, tone: change < 0 ? "neg-fill" : "pos-fill", name: "Net worth", w: 560, h: 112 })}</div>
          <div class="hero-x muted"><span>${esc(series[0].short)}</span><span>${esc(series[series.length - 1].short)}</span></div></div>
      </div>
      <div class="hero-stats">
        <a class="kpi drill" href="#/transactions?kind=income" data-act="drill-kind" data-key="income"><div class="k">Money in${icon("chevron", 12)}</div><div class="v">${fig(f.inc)}</div><div class="s">${p ? delta(f.inc, p.inc) + `<span>${esc(r.prev.label)}</span>` : ""}</div></a>
        <a class="kpi drill" href="#/transactions?kind=expense" data-act="drill-kind" data-key="expense"><div class="k">Money out${icon("chevron", 12)}</div><div class="v">${fig(f.exp)}</div><div class="s">${p ? delta(f.exp, p.exp, { invert: true }) + `<span>${esc(r.prev.label)}</span>` : ""}</div></a>
        <a class="kpi drill" href="#/transactions" data-act="drill-kind" data-key="all"><div class="k">Kept${icon("chevron", 12)}</div><div class="v ${net < 0 ? "neg" : ""}">${fig(net, { plus: true })}</div><div class="s"><span>${rate == null ? "No income in this period" : (rate < 0 ? "−" : "") + Math.abs(rate) + "% of income"}</span></div></a>
      </div>
    </section>
    <div class="grid g-2">
      ${panel("Cash flow", chartCashflow(trimQuiet(monthRows(6)), { w: plotW(.6, 1100) }), { aside: `<span class="legend"><span style="--c:var(--pos-fill)"><i></i>In</span><span class="out" style="--c:var(--ink-3)"><i></i>Out</span></span>` })}
      ${panel("Spending", parts.length ? `<div class="split" role="img" aria-label="Spending by category">${parts.map(c => `<i data-k="${esc(c.id || "rest")}" style="flex:${c.value} 1 0;--c:${c.color}" ${tipAttr(c.label, [["Spent", money(c.value)], ["Share", share(c.value)]])}></i>`).join("")}</div>
        <div class="list split-list">${parts.map(c => `${c.id ? `<a class="li" href="#/transactions?kind=expense&cat=${esc(c.id)}" data-act="drill-cat" data-id="${esc(c.id)}">` : `<div class="li">`}<span class="tag grow" style="--c:${c.color}"><i></i><span class="truncate">${esc(c.label)}</span></span><span class="num">${money(c.value)}</span><span class="pct num">${share(c.value)}</span>${c.id ? "</a>" : "</div>"}`).join("")}</div>`
        : empty("reports", "Nothing spent", "No expenses in " + lower(r) + "."), { aside: offered("reports") ? more("reports", "Reports") : "" })}
    </div>
    <div class="grid g-3">
      ${panel("Accounts", accts.length ? `<div class="list">${accts.map(a => `<a class="li" href="#/accounts/${esc(a.id)}">${tile(a)}<span class="grow truncate"><span class="desc-main">${esc(a.name)}</span><br><span class="desc-sub">${esc(whereName(a))}</span></span><span class="amt num">${money(bal.get(a.id) || 0, { round: true })}</span></a>`).join("")}</div>`
        : empty("accounts", "No accounts", "Add one to start tracking balances.", `<button class="btn btn-sm" data-act="new-account">Add account</button>`), { flush: true, aside: more("accounts", "All") })}
      ${panel("Budgets", budgets.length ? `<div class="list">${budgets.map(b => { const pct = b.spent / b.room * 100, c = catOf(b.id);
          return `<a class="li" href="#/transactions?kind=expense&cat=${esc(b.id)}" data-act="drill-cat" data-id="${esc(b.id)}" data-per="${budPeriod(b.every, b.start)}" style="flex-direction:column;align-items:stretch;gap:8px;padding-top:12px;padding-bottom:14px"><span class="row"><span class="desc-main grow truncate">${esc(c ? c.name : b.id)}</span><span class="num muted" style="font-size:13px">${money(b.spent, { round: true })} of ${money(b.room, { round: true })}${b.every === "month" ? "" : " this " + b.every}</span></span><span class="meter ${pct > 100 ? "neg" : pct > 80 ? "warn" : "pos"}" data-cat="${esc(b.id)}" ${budTip(c ? c.name : b.id, b)}>${carryBar(b)}<i style="width:${Math.min(100, pct).toFixed(1)}%"></i></span>${b.carry ? carryText(b.carry) : ""}</a>`; }).join("")}</div>`
        : empty("budgets", "No budgets", "Give a category a weekly, monthly or yearly limit and see how it is going.", `<a class="btn btn-sm" href="#/settings/budgets">Set limits</a>`), { flush: true, aside: more("budgets", "All") })}
      ${panel("Loans", loans.length ? `<div class="list">${loans.map(({ l, due }) => `<a class="li" href="#/loans/${l.dir === "lent" ? "lent" : "borrowed"}/${esc(l.id)}"><span class="avatar">${esc((l.person || "?").slice(0, 1).toUpperCase())}</span><span class="grow truncate"><span class="desc-main">${esc(l.person)}</span><br><span class="desc-sub">${l.dir === "lent" ? "Owes you" : "You owe"}${l.due ? " · " + (l.due < today() ? `<span class="neg">overdue</span>` : fmtDate(l.due)) : ""}</span></span><span class="amt num ${l.dir === "lent" ? "" : "neg"}">${money(due, { round: true })}</span></a>`).join("")}</div>`
        : empty("loans", "Nothing outstanding", "Money you lend or borrow shows up here until it is settled.", `<button class="btn btn-sm" data-act="new-loan">Record a loan</button>`), { flush: true, aside: more("loans", "All") })}
    </div>
    ${panel("Recent activity", recent.length ? txList(recent, { dated: true }) : empty("tx", "No transactions yet", "Press N to log the first one.", `<button class="btn btn-sm btn-primary" data-act="new-tx">New entry</button>`), { flush: true, aside: more("transactions", "All") })}
  </div>`;
}
