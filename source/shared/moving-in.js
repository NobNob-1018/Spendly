/* Moving in from the earlier version of this app. Its records sit on this
   device under its own keys. The first time this version opens here, with
   nothing of its own yet (or only sample figures), it brings them across,
   once, and says so. The old keys are left exactly as they were, so the
   earlier version still opens on them if it is ever put back. */
const MOVED_KEY = "opus.generated.moved";
function spendlyHere(){
  const g = k => { try{ return JSON.parse(localStorage.getItem(k) || "null"); }catch(e){ return null; } };
  const d = { savings: g("spendly_savings_v1"), balanceOps: g("spendly_balance_ops_v1"), expenses: g("spendly_expenses_v1"), incomes: g("spendly_incomes_v1"),
    loansGiven: g("spendly_loans_given_v1"), loansTaken: g("spendly_loans_taken_v1"), investments: g("spendly_investments_v1"), budgets: g("spendly_budgets_v1"),
    categories: g("spendly_categories_v1"), currencies: g("spendly_currencies_v1"), recurring: g("spendly_recurring_v1") };
  return ["savings", "expenses", "incomes", "loansGiven", "loansTaken", "investments"].some(k => Array.isArray(d[k]) && d[k].length) ? d : null;
}
function moveIn(){
  if (broken) return null;
  try{ if (localStorage.getItem(MOVED_KEY)) return null; }catch(e){ return null; }
  const own = S.accounts.length || S.tx.length || S.loans.length || (S.items || []).length;
  if (own && !(S.meta && S.meta.sample)) return null;
  const d = spendlyHere(); if (!d) return null;
  let next; try{ next = fromSpendly(d); }catch(e){ return null; }
  next.meta.moved = new Date().toISOString();
  S = carrySplits(next); past.length = 0; future.length = 0; log.length = 0;
  try{ localStorage.removeItem(JOURNAL); }catch(e){}
  if (!save()) return null;
  primeSigs(); bump();
  /* Counted the way that version counted them: its expenses and income, not the entries loans and items make here. */
  const n = v => Array.isArray(v) ? v.length : 0;
  const said = { at: S.meta.moved, accounts: S.accounts.length, entries: n(d.expenses) + n(d.incomes), loans: S.loans.length, items: S.items.length, recurring: n(d.recurring), repeats: true };
  try{ localStorage.setItem(MOVED_KEY, JSON.stringify(said)); }catch(e){}
  return said;
}
const movedIn = moveIn();
/* A device that moved in before repeating entries existed here brings the
   earlier version's recurring ones across now, once. */
function moveRepeatsIn(){
  let m = null; try{ m = JSON.parse(localStorage.getItem(MOVED_KEY) || "null"); }catch(e){}
  if (!m || m.repeats || broken) return 0;
  m.repeats = true; try{ localStorage.setItem(MOVED_KEY, JSON.stringify(m)); }catch(e){}
  const g = k => { try{ return JSON.parse(localStorage.getItem(k) || "null"); }catch(e){ return null; } };
  const old = g("spendly_recurring_v1"); if (!Array.isArray(old) || !old.length) return 0;
  let t; try{ t = fromSpendly({ recurring: old, savings: g("spendly_savings_v1") || [] }); }catch(e){ return 0; }
  S.recurring = S.recurring || []; let n = 0;
  t.recurring.forEach(r => { if (S.recurring.some(x => x.id === r.id)) return;
    const c0 = t.categories.find(c => c.id === r.category); let c = c0 && S.categories.find(x => x.kind === c0.kind && x.name.toLowerCase() === c0.name.toLowerCase());
    if (c0 && !c){ c = { ...c0 }; S.categories.push(c); }
    r.category = c ? c.id : ""; if (r.accountId && !accOf(r.accountId)) r.accountId = "";
    S.recurring.push(r); n++; });
  if (n){ bump(); stamp(); save(); }
  return n;
}
const repeatsIn = moveRepeatsIn(), repeated = repeatDue();
if (repeated.length){ stamp(); bump(); save(); }
if (accrue()) save();
