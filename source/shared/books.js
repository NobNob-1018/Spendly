/* =============================================================================
   4. THE BOOKS
   ============================================================================= */
const catOf = id => S.categories.find(c => c.id === id);
const accOf = id => S.accounts.find(a => a.id === id);
const SIGN = { expense:-1, income:1, lend:-1, lend_repay:1, borrow:1, borrow_repay:-1, buy:-1, item_cost:-1, sell:1 };
/* What a transaction does to the account it is booked against. */
const effect = t => t.kind === "adjust" ? t.amount : t.kind === "transfer" ? -t.amount : (SIGN[t.kind] || 0) * t.amount;
/* Where a change moved money: each account it touched, and by how much. */
function moneyNote(p){
  if (!p || !p.tx) return "";
  const m = new Map();
  for (const [, b, a] of p.tx){ if (a) txEffects(a).forEach((v, k) => m.set(k, (m.get(k) || 0) + v)); if (b) txEffects(b).forEach((v, k) => m.set(k, (m.get(k) || 0) - v)); }
  const says = [...m].filter(([, v]) => v).map(([k, v]) => (accOf(k) ? accOf(k).name : "An account") + " " + money(v, { plus: true }));
  /* A loan with no account linked moves only what is owed; saying nothing
     there reads as if the money was lost on the way. */
  if (!says.length && p.tx.some(([, b, a]) => { const t = a || b; return t && (t.loanId || t.itemId) && !t.accountId; })) return " · no account moved";
  /* And it says when an account it took money from is now below zero. */
  const low = [...m].filter(([k, v]) => v < 0 && accOf(k) && balanceOf(k) < 0).map(([k]) => accOf(k).name + " is now " + money(balanceOf(k)));
  return (says.length ? " · " + says.slice(0, 2).join(", ") + (says.length > 2 ? "…" : "") : "") + (low.length ? " · " + low.join(", ") : "");
}
/* What an entry does to each account it touches: a transfer to two of them. */
const txEffects = t => { const m = new Map([[t.accountId, effect(t)]]); if (t.kind === "transfer" && t.toAccountId) m.set(t.toAccountId, (m.get(t.toAccountId) || 0) + t.amount); m.delete(""); m.delete(undefined); return m; };

function balancesAt(date){
  return cached("bal:" + (date || ""), () => {
    const m = new Map(S.accounts.map(a => [a.id, a.opening || 0]));
    for (const t of S.tx){
      if (date && t.date > date) continue;
      if (t.accountId && m.has(t.accountId)) m.set(t.accountId, m.get(t.accountId) + effect(t));
      if (t.kind === "transfer" && t.toAccountId && m.has(t.toAccountId)) m.set(t.toAccountId, m.get(t.toAccountId) + t.amount);
    }
    return m;
  });
}
const balanceOf = id => balancesAt(null).get(id) || 0;
const loanPaid = (l, date) => S.tx.reduce((s, t) =>
  t.loanId === l.id && (t.kind === "lend_repay" || t.kind === "borrow_repay") && (!date || t.date <= date) ? s + t.amount : s, 0);
const loanDue = (l, date) => (date && l.date > date) ? 0 : Math.max(0, l.principal + loanInterest(l, date) - loanPaid(l, date));
/* Interest on a loan makes what is owed grow; it moves no money until it is
   paid. Fixed: an amount, added once. "% once": a share of the loan, added
   once. "% a month": a share of what is still owed, added on the loan's day
   each month; a payment made on or before that day is counted first. */
const monthOn = (d, k) => { const [y, m, dd] = d.split("-").map(Number), t = new Date(y, m - 1 + k, 1), last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); return iso(new Date(t.getFullYear(), t.getMonth(), Math.min(dd, last))); };
function loanInterest(l, date){
  const i = l && l.interest; if (!i || !(i.value > 0)) return 0;
  const end = date || today(); if (l.date > end) return 0;
  if (i.kind === "flat") return Math.round(i.value);
  if (i.kind === "once") return Math.round(l.principal * i.value / 100);
  if (i.kind !== "monthly") return 0;
  return cached(["li", l.id, end, l.principal, i.kind, i.value, l.date].join(":"), () => {
    const pays = S.tx.filter(t => t.loanId === l.id && (t.kind === "lend_repay" || t.kind === "borrow_repay"));
    let sum = 0;
    for (let k = 1; k <= 600; k++){ const at = monthOn(l.date, k); if (at > end) break;
      const owed = l.principal + sum - pays.reduce((n, t) => t.date <= at ? n + t.amount : n, 0);
      if (owed <= 0) break; sum += Math.round(owed * i.value / 100); }
    return sum; });
}
const intText = i => !i || !(i.value > 0) ? "None" : i.kind === "flat" ? money(i.value) + " added once" : i.kind === "once" ? i.value + "% added once" : i.value + "% a month";
/* An item bought to sell is a record (its name, the price hoped for, a note)
   with entries of its own: what was paid for it, costs added since, and the
   sale. Until it is sold it counts in net worth at what it cost, so buying
   moves money out of an account without moving net worth. The price hoped
   for never counts; net worth moves on the sale, by the profit or the loss. */
const itemOf = id => (S.items || []).find(x => x.id === id);
const itemParts = it => cached("item:" + it.id, () => { const own = S.tx.filter(t => t.itemId === it.id);
  return { buy: own.find(t => t.kind === "buy"), costs: own.filter(t => t.kind === "item_cost").sort((a, b) => a.date < b.date ? -1 : 1), sale: own.find(t => t.kind === "sell"), n: own.length }; });
const itemCost = (it, date) => S.tx.reduce((s, t) => t.itemId === it.id && (t.kind === "buy" || t.kind === "item_cost") && (!date || t.date <= date) ? s + t.amount : s, 0);
const itemHeld = (it, date) => { const sale = itemParts(it).sale; return sale && (!date || sale.date <= date) ? 0 : itemCost(it, date); };
/* What an item is expected to bring in: the price hoped for, less its selling fee. */
const expNet = it => it.expect ? it.expect - Math.round(it.expect * (Number(it.feePct) || 0) / 100) : 0;
const pctTxt = (a, b) => { const n = b ? Math.round(a / b * 100) : 0; return (n < 0 ? "−" : "") + Math.abs(n) + "%"; };
/* Lending moves money out of an account and into a receivable, so net worth
   does not move; it moves when the loan is written off, never when it is made. */
function netWorthAt(date){
  return cached("nw:" + (date || ""), () => {
    let n = 0;
    balancesAt(date).forEach(v => { n += v; });
    for (const l of S.loans) n += (l.dir === "lent" ? 1 : -1) * loanDue(l, date);
    if (!S.settings.itemsOut) for (const it of S.items || []) n += itemHeld(it, date);
    return n;
  });
}
/* Interest is added every day, as banks such as Maya credit it: each day an
   account with a rate earns its balance at the start of that day times
   rate / 365, less tax, as an entry of its own ("Interest") dated that day. The
   next day earns on it too, so it compounds daily, like the bank's. It counts
   from the day after the rate was set and is never backdated.
   This month's days are worked out again whenever the books change, so an entry
   logged late corrects them. Each day keeps the rate it was first booked at, so
   a new rate counts from the next day on. Once a month is over its days are
   left alone. A day's id is fixed per account and day, so two devices make the
   same entry, not two.
   Before this, a month was one entry that grew each day. A month finished that
   way keeps its one entry; a month still running is turned into days. */
const interestId = (a, m) => "t_int_" + a.id + "_" + m;   /* m: a day, or a month booked the old way */
/* A rate is a year's percentage, either flat or tiered: one rate on the
   balance up to an amount (cap) and another (rate2) on the part above it, as
   some savings accounts pay. 20% withholding tax comes off all interest, as
   banks in the Philippines take it before it reaches the account. */
const TAX = .2;
const earns = a => a.rate > 0 || (a.cap > 0 && a.rate2 > 0);
const yearly = (a, b) => { b = Math.max(0, b); return a.cap > 0 ? (Math.min(b, a.cap) * (a.rate || 0) + Math.max(0, b - a.cap) * (a.rate2 || 0)) / 100 : b * (a.rate || 0) / 100; };
const rateText = a => a.cap > 0 ? (a.rate || 0) + "% up to " + compact(a.cap) + ", " + (a.rate2 || 0) + "% above" : a.rate + "% a year";
const afterTax = g => g - Math.round(g * TAX);
const rateOf = a => ({ rate: a.rate || 0, cap: a.cap || 0, rate2: a.rate2 || 0 });
function accrue(){
  const t = today(), ym = t.slice(0, 7); let changed = false, dirty = false;
  const drop = x => { S.tx = S.tx.filter(y => y !== x); changed = dirty = true; };
  for (const a of S.accounts){
    if (a.archived || !earns(a)) continue;
    /* The first day's interest is earned on the day after the rate is set, so
       setting a rate (or importing an account) never moves today's balance. */
    if (!a.interestFrom){ a.interestFrom = addDays(t, 1); changed = true; }
    if (a.interestFrom > t) continue;
    for (let m = a.interestFrom.slice(0, 7); m <= ym; m = addMonths(m, 1)){
      const live = m === ym, first = a.interestFrom > m + "-01" ? a.interestFrom : m + "-01", last = live ? t : monthEnd(m);
      const mine = S.tx.filter(x => x.auto === "interest" && x.accountId === a.id && x.date.slice(0, 7) === m);
      const whole = mine.find(x => x.id === interestId(a, m)), days = new Map(mine.filter(x => x !== whole).map(x => [x.id, x]));
      if (whole){
        /* A month booked as one entry and finished stays as it was. One finished
           before tax was taken off holds the gross figure, so the tax comes off
           it once. A rate changed since must not rewrite a month that has closed. */
        if (!live && whole.date === monthEnd(m) && !days.size){
          if (whole.tax == null){ const tax = Math.round(whole.amount * TAX); Object.assign(whole, { gross: whole.amount, tax, amount: whole.amount - tax, note: (whole.note || "Interest") + ", less 20% tax" }); changed = dirty = true; }
          continue; }
        /* Still running (or made by a device that had not caught up while days
           were already here): its days replace it. */
        drop(whole); }
      if (!live && days.size === daysBetween(first, last) + 1) continue;
      if (dirty){ bump(); dirty = false; }
      /* The balance each day starts with: the day before's close, with this
         month's interest as worked out now rather than as it was stored. */
      let bal = balancesAt(addDays(first, -1)).get(a.id) || 0;
      const flow = new Map();
      for (const x of S.tx){
        if (x.date < first || x.date > last || (x.auto === "interest" && x.accountId === a.id)) continue;
        const v = (x.accountId === a.id ? effect(x) : 0) + (x.kind === "transfer" && x.toAccountId === a.id ? x.amount : 0);
        if (v) flow.set(x.date, (flow.get(x.date) || 0) + v); }
      for (let d = first; d <= last; d = addDays(d, 1)){
        const id = interestId(a, d), own = days.get(id); days.delete(id);
        if (!live && own){ bal += (flow.get(d) || 0) + own.amount; continue; }
        const at = own && own.at ? own.at : rateOf(a), gross = Math.round(yearly(at, bal) / 365), tax = Math.round(gross * TAX), amount = gross - tax, note = "At " + rateText(at) + ", less 20% tax";
        bal += (flow.get(d) || 0) + Math.max(0, amount);
        if (amount <= 0){ if (own) drop(own); continue; }
        if (own){ if (own.amount !== amount || own.gross !== gross || own.tax !== tax || own.note !== note || !own.at){ Object.assign(own, { amount, gross, tax, note, at }); changed = dirty = true; } continue; }
        S.tx.push({ id, created: new Date().toISOString(), kind: "income", amount, gross, tax, date: d, desc: "Interest", note, category: catOf("interest") ? "interest" : "", accountId: a.id, toAccountId: "", auto: "interest", at });
        changed = dirty = true;
      }
      /* A day outside the days that earn never earned. */
      days.forEach(drop);
    }
  }
  if (dirty) bump();
  if (changed) stamp();
  return changed;
}

/* ---- one purchase, several categories ----
   An expense can be split: parts says how much of it belongs to each
   category, and they add up to its amount. category is the first of them, so a
   version that knows nothing of splits still files it somewhere sensible. If
   such a version changes the amount or the category, the parts no longer agree
   with the entry and are left out of account: the later change stands. */
const splitOf = t => { const p = t.parts; if (!p || t.kind !== "expense" || !Array.isArray(p) || p.length < 2 || !p[0] || p[0].category !== t.category) return null;
  let s = 0; for (const x of p){ if (!x || !x.category || !(x.amount > 0)) return null; s += x.amount; } return s === t.amount ? p : null; };
const shares = t => splitOf(t) || [{ category: t.category || "other", amount: t.amount }];
/* What of an entry counts when one category is being looked at: all of it, or its part. */
const amountIn = (t, cat) => { const p = cat ? splitOf(t) : null; return p ? p.reduce((s, x) => s + (x.category === cat ? x.amount : 0), 0) : t.amount; };
/* Two parts in one category are one part, and one part is no split. */
function setParts(t, list){
  const m = new Map(); (list || []).forEach(p => m.set(p.category, (m.get(p.category) || 0) + p.amount));
  if (m.size > 1) t.parts = [...m].map(([category, amount]) => ({ category, amount })); else delete t.parts;
  if (m.size) t.category = [...m.keys()][0];
  return t; }
/* The same split of a new amount, each part keeping its share. */
function scaleParts(list, total){
  const was = list.reduce((s, p) => s + p.amount, 0); let left = total;
  const out = list.map((p, i) => { const a = i === list.length - 1 ? left : Math.round(p.amount / was * total); left -= a; return { category: p.category, amount: a }; });
  return out.every(p => p.amount > 0) ? out : null; }

function flows(from, to){
  return cached("fl:" + from + ":" + to, () => {
    let inc = 0, exp = 0, n = 0; const byCat = new Map(), byDesc = new Map();
    for (const t of S.tx){
      if (t.date < from || t.date > to) continue;
      if (t.kind === "income"){ inc += t.amount; n++; }
      else if (t.kind === "expense"){
        exp += t.amount; n++;
        for (const p of shares(t)) byCat.set(p.category, (byCat.get(p.category) || 0) + p.amount);
        const d = (t.desc || "Untitled").trim(); byDesc.set(d, (byDesc.get(d) || 0) + t.amount);
      }
    }
    return { inc, exp, n, byCat, byDesc };
  });
}

const PERIODS = { "this-month":"This month", "last-month":"Last month", "30d":"Last 30 days", "90d":"Last 90 days",
                  "ytd":"Year to date", "12m":"Last 12 months", "all":"All time" };
/* A single month can be a period too, when a chart's month is opened. It keeps
   its capitals wherever a period is named mid-sentence. */
const lower = r => /^[mwy]:/.test(r.key) ? r.label : r.label.toLowerCase();

/* ---- budgets ----
   A budget is a limit on one kind of spending for each week (Monday to
   Sunday), month or year. The limit itself is a plain figure in S.budgets, as
   it always was; the choices beside it sit on its category (bud), so they
   sync, are backed up and undo with it.
   What is left at the end of a period is added to the next, and adds up until
   it is spent. Going over is never carried: the next period starts from its
   full limit. The carry is worked out from the entries each time and stored
   nowhere, so changing an old entry changes it too. It is counted from the
   period the budget began (from); budgets made before this existed count from
   December 2026. A period that has closed keeps the limit it had (was). */
const BUD_SINCE = "2026-12-01", BUD_KIND = { week: "Weekly", month: "Monthly", year: "Yearly" };
const weekOf = (() => { const m = new Map(); return d => { let s = m.get(d); if (!s) m.set(d, s = addDays(d, -((parse(d).getDay() + 6) % 7))); return s; }; })();
const budStart = (every, d) => every === "week" ? weekOf(d) : every === "year" ? d.slice(0, 4) + "-01-01" : d.slice(0, 7) + "-01";
const budStep = (every, s, n) => every === "week" ? addDays(s, 7 * n) : every === "year" ? (+s.slice(0, 4) + n) + "-01-01" : addMonths(s.slice(0, 7), n) + "-01";
const budEnd = (every, s) => addDays(budStep(every, s, 1), -1);
const budOpt = id => { const c = catOf(id), b = (c && c.bud) || {}; return { every: BUD_KIND[b.every] ? b.every : "month", carry: b.carry !== false, from: b.from || BUD_SINCE, was: b.was || [] }; };
const budIds = () => Object.keys(S.budgets || {}).filter(id => S.budgets[id] > 0);
const spanText = (every, s) => { if (every === "year") return s.slice(0, 4); if (every === "month") return fmtMonth(s.slice(0, 7));
  const a = parse(s), b = parse(addDays(s, 6)), y = b.getFullYear() === new Date().getFullYear() ? "" : ", " + b.getFullYear();
  return MON[a.getMonth()] + " " + a.getDate() + " – " + (a.getMonth() === b.getMonth() ? "" : MON[b.getMonth()] + " ") + b.getDate() + y; };
/* What each category spent in each week, month or year, in one pass. */
const budSpend = every => cached("bsp:" + every, () => { const m = new Map();
  for (const t of S.tx){ if (t.kind !== "expense") continue; const k = budStart(every, t.date); for (const p of shares(t)){ let x = m.get(p.category); if (!x) m.set(p.category, x = new Map()); x.set(k, (x.get(k) || 0) + p.amount); } }
  return m; });
function budAt(id, start){ return cached("bud:" + id + ":" + start, () => {
  const o = budOpt(id), spent = budSpend(o.every).get(id) || new Map(), limAt = s => { const w = o.was.find(x => s < x[0]); return w ? w[1] : S.budgets[id] || 0; };
  let carry = 0;
  if (o.carry) for (let s = budStart(o.every, o.from), n = 0; s < start && n < 3000; s = budStep(o.every, s, 1), n++) carry = Math.max(0, limAt(s) + carry - (spent.get(s) || 0));
  const lim = limAt(start), used = spent.get(start) || 0;
  return { id, every: o.every, start, end: budEnd(o.every, start), lim, carry, room: lim + carry, spent: used, left: lim + carry - used }; }); }
const budNow = id => budAt(id, budStart(budOpt(id).every, today()));
/* Setting a limit, or how it works. A new budget, one that changes between
   weekly, monthly and yearly, or one that starts carrying over again, counts
   from the period it is in. */
function setBudget(s, id, lim, o = {}){
  const c = s.categories.find(x => x.id === id); if (!c) return;
  const had = s.budgets[id] || 0, b = budOpt(id), every = o.every || b.every, carry = o.carry == null ? b.carry : !!o.carry, now = budStart(every, today());
  let from = b.from, was = b.was.slice();
  if (!(had > 0) || every !== b.every || (carry && !b.carry)){ from = now; was = []; }
  else if (had !== lim && budStart(every, from) < now && !(was.length && was[was.length - 1][0] === now)) was.push([now, had]);
  s.budgets[id] = lim;
  c.bud = { ...(every === "month" ? {} : { every }), ...(carry ? {} : { carry: false }), from, ...(was.length ? { was } : {}) };
}
const dropBudget = (s, id) => { delete s.budgets[id]; const c = s.categories.find(x => x.id === id); if (c) delete c.bud; };

function range(key){
  const t = today(), ym = t.slice(0, 7);
  if (/^m:\d{4}-\d{2}$/.test(key)){ const m = key.slice(2), p = addMonths(m, -1);
    return { key, from: m + "-01", to: monthEnd(m), prev: { from: p + "-01", to: monthEnd(p), label: "vs " + MON[parse(p + "-01").getMonth()] }, label: fmtMonth(m) }; }
  if (/^w:\d{4}-\d{2}-\d{2}$/.test(key)){ const s = weekOf(key.slice(2)); return { key, from: s, to: addDays(s, 6), prev: { from: addDays(s, -7), to: addDays(s, -1), label: "vs the week before" }, label: spanText("week", s) }; }
  if (/^y:\d{4}$/.test(key)){ const y = key.slice(2), p = String(y - 1); return { key, from: y + "-01-01", to: y + "-12-31", prev: { from: p + "-01-01", to: p + "-12-31", label: "vs " + p }, label: y }; }
  let from, to = t, prev = null;
  if (key === "this-month"){ from = ym + "-01"; to = monthEnd(ym); }
  else if (key === "last-month"){ const p = addMonths(ym, -1); from = p + "-01"; to = monthEnd(p); }
  else if (key === "30d") from = addDays(t, -29);
  else if (key === "90d") from = addDays(t, -89);
  else if (key === "ytd") from = t.slice(0, 4) + "-01-01";
  else if (key === "12m") from = addMonths(ym, -11) + "-01";
  else from = S.tx.reduce((m, x) => x.date < m ? x.date : m, t);
  if (key === "this-month" || key === "last-month"){
    const p = addMonths(from.slice(0, 7), -1); prev = { from: p + "-01", to: monthEnd(p), label: "vs " + MON[parse(p + "-01").getMonth()] };
  } else if (key !== "all"){
    const len = daysBetween(from, to) + 1; const pTo = addDays(from, -1);
    prev = { from: addDays(pTo, -(len - 1)), to: pTo, label: "vs prior period" };
  }
  return { key, from, to, prev, label: PERIODS[key] || PERIODS["this-month"] };
}

/* Words for a transaction, wherever one is listed. */
const KIND_LABEL = { expense:"Expense", income:"Income", transfer:"Transfer", lend:"Loan out", lend_repay:"Repayment in",
                     borrow:"Loan in", borrow_repay:"Repayment out", adjust:"Adjustment", buy:"Item bought", item_cost:"Item cost", sell:"Item sold" };
const signedAmount = t => t.kind === "transfer" ? t.amount : effect(t);
function txTitle(t){
  const it = t.itemId && itemOf(t.itemId);
  if (it) return t.kind === "item_cost" ? (t.desc ? t.desc + " for " : "Cost of ") + it.name : (t.kind === "sell" ? "Sold " : "Bought ") + it.name;
  if (t.desc) return t.desc;
  if (t.kind === "transfer") return "Transfer";
  const l = t.loanId && S.loans.find(x => x.id === t.loanId);
  if (l) return ({ lend:"Lent to ", lend_repay:"Repayment from ", borrow:"Borrowed from ", borrow_repay:"Repayment to " }[t.kind] || "") + l.person;
  return KIND_LABEL[t.kind] || "Transaction";
}
function txAccountText(t){
  const a = accOf(t.accountId);
  if (t.kind === "transfer"){ const b = accOf(t.toAccountId); return (a ? a.name : "—") + " → " + (b ? b.name : "—"); }
  return a ? a.name : "—";
}
