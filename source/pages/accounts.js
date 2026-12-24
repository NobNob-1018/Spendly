/* ---------- accounts -------------------------------------------------------- */
function vAccounts(){
  if (!S.accounts.length) return `<section class="panel">${empty("accounts", "No accounts yet", "An account is anywhere money sits: a bank, your wallet, an e-wallet, an investment.", `<button class="btn btn-primary" data-act="new-account">${icon("plus", 15)}Add account</button>`)}</section>`;
  const bal = balancesAt(null), acts = accountActivity(), live = S.accounts.filter(a => !a.archived), gone = S.accounts.filter(a => a.archived);
  const total = live.reduce((s, a) => s + (bal.get(a.id) || 0), 0);
  const interest = live.reduce((s, a) => s + (earns(a) ? afterTax(Math.round(yearly(a, bal.get(a.id) || 0) / 12)) : 0), 0);
  /* What is held where: by place, or by kind for an account with no place yet. */
  const kinds = [...live.reduce((m, a) => { const k = placeOf(a) ? a.where : "t:" + a.type, g = m.get(k) || { t: k, label: whereName(a), c: acctColor(a), n: 0, v: 0 };
    g.n++; g.v += bal.get(a.id) || 0; return m.set(k, g); }, new Map()).values()].sort((a, b) => b.v - a.v);
  const held = kinds.reduce((s, k) => s + Math.max(0, k.v), 0), pct = v => held > 0 && v > 0 ? (v / held * 100 < 1 ? "<1" : Math.round(v / held * 100)) + "%" : "—";
  const card = a => { const b = bal.get(a.id) || 0, act = acts.get(a.id) || { inc: 0, out: 0, last: null }, line = accountSeries(a.id, 30), ch = b - line[0].v;
    return `<article class="panel acct">
      <header class="acct-h">${tile(a)}<div class="grow"><h2 class="truncate">${esc(a.name)}</h2><div class="desc-sub truncate">${esc(whereName(a))}${earns(a) ? " · " + esc(rateText(a)) : ""}</div></div>
        <button class="icon-btn" data-act="edit-account" data-id="${a.id}" title="Edit" data-label="Edit" aria-label="Edit ${esc(a.name)}">${icon("edit", 18)}</button></header>
      <div class="acct-v ${b < 0 ? "neg" : ""}">${figc("acct:" + a.id, b)}</div>
      <div class="acct-ch">${ch ? `<span class="num ${ch > 0 ? "pos" : "neg"}">${money(ch, { plus: true })}</span><span class="muted">in 30 days</span>` : `<span class="muted">No change in 30 days</span>`}</div>
      <div class="acct-spark">${chartArea(line, { bare: true, tips: true, base: true, color: acctColor(a), name: "Balance", w: 420, h: 56 })}</div>
      <dl class="facts">
        <div><dt>In this month</dt><dd class="num">${act.inc ? money(act.inc) : "—"}</dd></div>
        <div><dt>Out this month</dt><dd class="num">${act.out ? money(act.out) : "—"}</dd></div>
        <div><dt>Interest this month</dt><dd>${!earns(a) ? "—" : a.interestFrom > today() ? "Starts " + fmtDate(a.interestFrom) : `<span class="num">${money(S.tx.reduce((n, x) => x.auto === "interest" && x.accountId === a.id && x.date.slice(0, 7) === today().slice(0, 7) ? n + x.amount : n, 0))}</span> · added daily`}</dd></div>
        <div><dt>Last activity</dt><dd class="truncate">${act.last ? dayName(act.last.date) + " · " + esc(txTitle(act.last)) : "Nothing yet"}</dd></div>
      </dl>
      <footer class="acct-f"><button class="btn btn-sm btn-tint" data-act="acct-sheet" data-id="${a.id}">Transactions</button><button class="btn btn-sm" data-act="transfer" data-id="${a.id}">Transfer</button><button class="btn btn-sm" data-act="reconcile" data-id="${a.id}">${a.type === "investment" ? "Update value" : "Reconcile"}</button></footer>
    </article>`; };
  return `<div class="stack">
    <section class="panel acct-sum">
      <div><div class="hero-k">Total balance</div><div class="hero-v">${figc("acct-total", total)}</div>
        <div class="hero-s"><span class="muted">${live.length} ${live.length === 1 ? "account" : "accounts"}${interest >= 1 ? " · ≈ " + money(Math.round(interest)) + " interest a month after tax" : ""}</span></div></div>
      <div><div class="split" role="img" aria-label="Balance by where it is kept">${kinds.filter(k => k.v > 0).map(k => `<i style="flex:${k.v} 1 0;--c:${k.c}" ${tipAttr(k.label, [["Held", money(k.v)], ["Share", pct(k.v)]])}></i>`).join("")}</div>
        <div class="mix">${kinds.map(k => `<div><span class="tag" style="--c:${k.c}"><i></i><span class="truncate">${esc(k.label)}</span></span><span class="num ${k.v < 0 ? "neg" : ""}">${money(k.v, { round: true })}</span><span class="pct num">${pct(k.v)}</span></div>`).join("")}</div></div>
    </section>
    ${live.length ? `<div class="acct-grid">${live.map(card).join("")}</div>` : ""}
    ${gone.length ? panel("Archived", `<div class="list">${gone.map(a => `<div class="li">${tile(a)}<span class="grow truncate"><span class="desc-main">${esc(a.name)}</span><br><span class="desc-sub">${esc(whereName(a))}</span></span><span class="amt">${fig(bal.get(a.id) || 0)}</span><button class="icon-btn" data-act="edit-account" data-id="${a.id}" title="Edit" data-label="Edit" aria-label="Edit ${esc(a.name)}">${icon("edit", 18)}</button></div>`).join("")}</div>`, { flush: true, aside: "Left out of every total" }) : ""}
  </div>`;
}
