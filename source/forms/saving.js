/* What each form does when it is submitted. */
const FORMS = {
  confirm(){ const fn = onConfirm; closeDialog(); if (fn) fn(); },
  "loan-notes"(fd, form){ const id = form.dataset.id, l = S.loans.find(x => x.id === id), note = String(fd.get("note") || "").trim();
    closeDialog(); if (!l || note === (l.note || "")) return;
    commit(note ? "Notes saved" : "Notes cleared", s => { s.loans.find(x => x.id === id).note = note; }); },
  item(fd, form){
    const id = form.dataset.id, amount = toCents(fd.get("amount")), name = String(fd.get("name") || "").trim(), raw = String(fd.get("expect") || "").trim(), expect = raw ? toCents(raw) : 0;
    if (!(amount > 0)) return fail(form, "Enter what you paid for it.");
    if (!name) return fail(form, "Say what the item is.");
    if (!(expect >= 0)) return fail(form, "Enter the price you expect as a number, or leave it empty.");
    const fraw = String(fd.get("feePct") || "").trim(), feePct = fraw ? parseFloat(fraw.replace(/,/g, "")) : 0;
    if (!(feePct >= 0) || feePct > 100) return fail(form, "Enter the selling fee as a share from 0 to 100%, or leave it empty.");
    const was = id && itemOf(id), sale = was && itemParts(was).sale, date = fd.get("date") || today();
    if (sale && date > sale.date) return fail(form, "It was sold on " + fmtDate(sale.date, true) + ", so it was bought before that.");
    const rec = { amount, date, accountId: String(fd.get("accountId") || "") }, note = String(fd.get("note") || "").trim(), now = new Date().toISOString();
    closeDialog(); commit(id ? "Item updated" : "Item added", s => {
      s.items = s.items || [];
      if (id){ Object.assign(s.items.find(x => x.id === id), { name, expect, note, feePct });
        const b = s.tx.find(t => t.itemId === id && t.kind === "buy");
        if (b) Object.assign(b, rec); else s.tx.push({ id: uid("t"), created: now, kind: "buy", desc: "", note: "", category: "", toAccountId: "", itemId: id, ...rec }); }
      else { const it = { id: uid("i"), name, expect, note, feePct, created: now }; s.items.push(it); ui.loanTab = "holding"; ui.loanPage = 1; if (ui.route === "loans") history.replaceState(null, "", "#/loans/holding");
        s.tx.push({ id: uid("t"), created: now, kind: "buy", desc: "", note: "", category: "", toAccountId: "", itemId: it.id, ...rec }); }
    });
  },
  sell(fd, form){
    const it = itemOf(form.dataset.id); if (!it) return closeDialog();
    const txId = form.dataset.tx, price = toCents(fd.get("amount")), raw = String(fd.get("fees") || "").trim(), fees = raw ? toCents(raw) : 0, date = fd.get("date") || today(), p = itemParts(it);
    if (!(price > 0)) return fail(form, "Enter what it sold for.");
    if (!(fees >= 0) || fees >= price) return fail(form, "The fees must be less than the price it sold for.");
    if (p.buy && date < p.buy.date) return fail(form, "That is before it was bought, on " + fmtDate(p.buy.date, true) + ".");
    if (!txId && p.sale) return fail(form, "It is already marked as sold.");
    const rec = { amount: price - fees, fees, date, accountId: String(fd.get("accountId") || ""), note: String(fd.get("note") || "").trim() };
    closeDialog(); commit(txId ? "Sale updated" : it.name + " sold", s => { const old = txId && s.tx.find(t => t.id === txId);
      if (old) Object.assign(old, rec); else s.tx.push({ id: uid("t"), created: new Date().toISOString(), kind: "sell", desc: "", category: "", toAccountId: "", itemId: it.id, ...rec }); });
  },
  itemcost(fd, form){
    const it = itemOf(form.dataset.id); if (!it) return closeDialog();
    const txId = form.dataset.tx, amount = toCents(fd.get("amount")), date = fd.get("date") || today(), b = itemParts(it).buy;
    if (!(amount > 0)) return fail(form, "Enter what it cost.");
    if (b && date < b.date) return fail(form, "That is before it was bought, on " + fmtDate(b.date, true) + ".");
    const rec = { amount, date, desc: String(fd.get("desc") || "").trim(), accountId: String(fd.get("accountId") || "") };
    closeDialog(); commit(txId ? "Cost updated" : "Cost added to " + it.name, s => { const old = txId && s.tx.find(t => t.id === txId);
      if (old) Object.assign(old, rec); else s.tx.push({ id: uid("t"), created: new Date().toISOString(), kind: "item_cost", note: "", category: "", toAccountId: "", itemId: it.id, ...rec }); });
  },
  "import-how"(fd, form){ const p = pendingImport; pendingImport = null; closeDialog(); if (!p) return;
    importApply(p.next, fd.get("how") === "merge" && !(S.meta && S.meta.sample) ? "merge" : "replace", p.what, p.files); },
  "item-notes"(fd, form){ const id = form.dataset.id, it = itemOf(id), note = String(fd.get("note") || "").trim();
    closeDialog(); if (!it || note === (it.note || "")) return;
    commit(note ? "Notes saved" : "Notes cleared", s => { s.items.find(x => x.id === id).note = note; }); },
  "budget-add"(fd, form){ const name = String(fd.get("name") || "").trim(), lim = toCents(fd.get("amount")), low = name.toLowerCase();
    if (!name) return fail(form, "Give the budget a name.");
    if (!(lim > 0)) return fail(form, "Enter a limit above zero.");
    if (S.categories.some(x => x.kind === "income" && x.name.toLowerCase() === low)) return fail(form, name + " is an income category. A budget needs a spending one.");
    const c = S.categories.find(x => x.kind === "expense" && x.name.toLowerCase() === low);
    if (c && S.budgets[c.id] > 0) return fail(form, c.name + " already has a budget. Change it in the list.");
    closeDialog();
    commit(c ? "Budget for " + c.name + " added" : "Budget and category " + name + " added", s => {
      let id = c && c.id;
      if (!id){ id = uid("c"); s.categories.push({ id, name, kind: "expense", color: PALETTE[s.categories.length % PALETTE.length] }); }
      setBudget(s, id, lim, { every: fd.get("every"), carry: fd.get("carry") === "on" }); }); },
  "budget-edit"(fd, form){ const id = form.dataset.id, name = String(fd.get("name") || "").trim(), lim = toCents(fd.get("amount"));
    if (!name) return fail(form, "Give the budget a name.");
    if (!(lim > 0)) return fail(form, "Enter a limit above zero, or remove the budget.");
    if (S.categories.some(x => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) return fail(form, "There is already a category called " + name + ".");
    closeDialog(); commit("Budget for " + name + " saved", s => { s.categories.find(x => x.id === id).name = name; setBudget(s, id, lim, { every: fd.get("every"), carry: fd.get("carry") === "on" }); }); },
  /* The token is read from the field once and the field is repainted empty. */
  "sync-connect"(fd){ if (ui.connecting) return; const token = fd.get("token"); ui.connecting = true; ui.syncErr = ""; render();
    connectSync(token).then(() => { ui.connecting = false; render(); toast("Sync is on. This device keeps in step through your gist."); })
      .catch(e => { ui.connecting = false; ui.syncErr = e && e.message ? e.message : "Could not connect."; render(); }); },
  tx(fd, form){
    const amount = toCents(fd.get("amount")), kind = fd.get("kind"), accountId = fd.get("accountId"), to = fd.get("toAccountId") || "";
    if (!(amount > 0)) return fail(form, "Enter an amount greater than zero.");
    if (!accountId) return fail(form, "Choose an account.");
    if (kind === "transfer" && !to) return fail(form, "Choose the account it goes to.");
    if (kind === "transfer" && to === accountId) return fail(form, "Choose two different accounts.");
    const rec = { kind, amount, date: fd.get("date") || today(), note: (fd.get("note") || "").trim(), accountId,
                  desc: kind === "transfer" ? "" : (fd.get("desc") || "").trim(), category: kind === "transfer" ? "" : fd.get("category") || "", toAccountId: kind === "transfer" ? to : "" };
    const rep = REPEATS.some(x => x[0] && x[0] === fd.get("rep")) ? String(fd.get("rep")) : "", repUntil = rep ? String(fd.get("repUntil") || "") : "";
    if (rep && repUntil && repUntil < rec.date) return fail(form, "The repeat ends before the entry's own date.");
    const fx = kind === "transfer" ? null : fxFrom(form); let parts = null;
    if (kind === "expense" && isSplit(draft)){ const sp = splitRead(draft.split, amount);
      if (sp.rows.some(r => !r.c)) return fail(form, "Choose a category for each part of the split.");
      if (sp.rows.some(r => r.bad)) return fail(form, "Enter each part of the split as an amount above zero.");
      if (sp.left < 0) return fail(form, "The parts come to " + money(-sp.left) + " more than the amount.");
      if (!sp.ok) return fail(form, sp.left > 0 ? money(sp.left) + " of the amount is not in a category yet." : "One category has nothing left for it. Take it out, or lower another.");
      parts = sp.rows.map(r => ({ category: r.c, amount: r.a })); rec.category = parts[0].category; }
    if (Files.busy) return fail(form, "A file is still being added. Try again in a moment.");
    const files = ((draft && draft.files) || []).map(({ id, name, type, size }) => ({ id, name, type, size }));
    const id = draft && draft.id; closeDialog();
    commit(id ? "Transaction updated" : "Transaction added", s => {
      s.settings.lastAccount = accountId;
      if (fx) s.settings.fxLast = { ...(s.settings.fxLast || {}), [fx.cur]: fx.rate };
      ui.landed = id || uid("t"); if (id) Object.assign(s.tx.find(t => t.id === id), rec); else s.tx.push({ id: ui.landed, created: new Date().toISOString(), ...rec });
      const e = s.tx.find(t => t.id === ui.landed); if (fx) e.fx = fx; else delete e.fx;
      if (files.length) e.files = files; else delete e.files;
      setParts(e, parts);
      /* Repeat: a new rule from this entry (adding any days already past), an
         existing one changed to match it, or ended when set back to Never. */
      s.recurring = s.recurring || []; const r = e.recur && s.recurring.find(x => x.id === e.recur);
      const tpl = { kind, amount, desc: rec.desc, category: rec.category, accountId, toAccountId: rec.toAccountId, note: rec.note };
      if (rep && r) setParts(Object.assign(r, tpl, { every: rep, until: repUntil }), parts);
      else if (rep){ const nr = setParts({ id: uid("r"), ...tpl, every: rep, until: repUntil, start: rec.date, last: rec.date }, parts); s.recurring.push(nr); e.recur = nr.id; repeatDue(s, nr.id); }
      else if (r) s.recurring = s.recurring.filter(x => x !== r);
    });
  },
  adjust(fd, form){
    const amount = toCents(fd.get("amount")), id = form.dataset.id;
    if (!amount) return fail(form, "Enter an amount other than zero.");
    closeDialog(); commit("Adjustment updated", s => Object.assign(s.tx.find(t => t.id === id), { amount, date: fd.get("date") || today(), note: (fd.get("note") || "").trim() }));
  },
  account(fd, form){
    const name = (fd.get("name") || "").trim(), id = form.dataset.id, opening = toCents(fd.get("opening") || "0"), rate = parseFloat(fd.get("rate")) || 0;
    const tiered = fd.get("tiered") === "on", cap = tiered ? toCents(fd.get("cap") || "") : 0, rate2 = tiered ? parseFloat(fd.get("rate2")) || 0 : 0;
    if (!name) return fail(form, "Give the account a name.");
    if (rate < 0 || rate > 100 || rate2 < 0 || rate2 > 100) return fail(form, "A rate is a percentage a year, between 0 and 100.");
    if (tiered && !(cap > 0)) return fail(form, "Give the balance the rate is paid up to, or untick the tiered rate.");
    if (Number.isNaN(opening)) return fail(form, "The opening balance is not a number.");
    closeDialog(); commit(id ? "Account updated" : "Account added", s => {
      const was = id && s.accounts.find(a => a.id === id), p = PLACES.find(x => x[0] === fd.get("where")), rec = { name, type: p ? p[2] : was ? was.type : "bank", ...(p ? { where: p[0] } : {}), opening, rate, cap: tiered ? cap : 0, rate2, ...(earns({ rate, cap, rate2 }) && !(was && earns(was)) ? { interestFrom: addDays(today(), 1) } : {}) };
      if (id) Object.assign(s.accounts.find(a => a.id === id), rec); else s.accounts.push({ id: uid("a"), archived: false, ...rec });
    });
  },
  reconcile(fd, form){
    const id = form.dataset.id, actual = toCents(fd.get("actual")), a = accOf(id);
    if (Number.isNaN(actual)) return fail(form, "Enter the balance as a number.");
    const diff = actual - balanceOf(id);
    if (!diff){ closeDialog(); toast("Already matches — nothing to book."); return; }
    closeDialog(); commit("Adjustment of " + money(diff, { plus: true }) + " booked", s => s.tx.push({ id: uid("t"), created: new Date().toISOString(), kind: "adjust", amount: diff,
      date: fd.get("date") || today(), desc: a.type === "investment" ? "Market revaluation" : "Reconciliation", note: (fd.get("note") || "").trim(), category: "", accountId: id, toAccountId: "" }));
  },
  loan(fd, form){
    const id = form.dataset.id, principal = toCents(fd.get("amount")), person = (fd.get("person") || "").trim();
    if (!(principal > 0)) return fail(form, "Enter the amount of the loan.");
    if (!person) return fail(form, "Say who the loan is with.");
    const ik = String(fd.get("ik") || ""), iraw = ik === "flat" ? toCents(fd.get("ivAmt") || "") : parseFloat(String(fd.get("ivPct") || "").replace(/,/g, ""));
    if (ik && !(iraw > 0)) return fail(form, "Enter the interest, or choose None.");
    if (ik && ik !== "flat" && iraw > 100) return fail(form, "The interest rate cannot be more than 100%.");
    const interest = ik ? { kind: ik, value: ik === "flat" ? iraw : Math.round(iraw * 1000) / 1000 } : null;
    const old = S.loans.find(l => l.id === id);
    if (old && principal + loanInterest({ ...old, principal, interest }) < loanPaid(old)) return fail(form, "That is less than the " + money(loanPaid(old)) + " already paid.");
    const rec = { person, principal, date: fd.get("date") || today(), due: fd.get("due") || "", note: (fd.get("note") || "").trim(), accountId: fd.get("accountId") || "", interest };
    closeDialog(); commit(id ? "Loan updated" : "Loan recorded", s => {
      if (id){ const l = s.loans.find(x => x.id === id); Object.assign(l, rec);
        const origin = s.tx.find(t => t.loanId === id && (t.kind === "lend" || t.kind === "borrow"));
        if (origin) Object.assign(origin, { amount: principal, date: rec.date, accountId: rec.accountId });
      } else { const dir = fd.get("dir") === "borrowed" ? "borrowed" : "lent", l = { id: uid("l"), dir, ...rec }; s.loans.push(l); ui.lastDir = dir; ui.loanTab = dir; if (ui.route === "loans") history.replaceState(null, "", "#/loans/" + dir);
        s.tx.push({ id: uid("t"), created: new Date().toISOString(), kind: dir === "lent" ? "lend" : "borrow", amount: principal, date: rec.date, desc: "", note: "", category: "", accountId: rec.accountId, toAccountId: "", loanId: l.id }); }
    });
  },
  pay(fd, form){
    const l = S.loans.find(x => x.id === form.dataset.id), txId = form.dataset.tx, amount = toCents(fd.get("amount"));
    const old = txId && S.tx.find(t => t.id === txId), room = loanDue(l) + (old ? old.amount : 0);
    if (!(amount > 0)) return fail(form, "Enter an amount greater than zero.");
    if (amount > room) return fail(form, "That is more than the " + money(room) + " outstanding.");
    const rec = { amount, date: fd.get("date") || today(), accountId: fd.get("accountId") || "", note: (fd.get("note") || "").trim() };
    closeDialog(); commit(amount === room ? "Loan settled" : "Payment recorded", s => {
      if (old) Object.assign(s.tx.find(t => t.id === txId), rec);
      else { ui.landed = uid("t"); s.tx.push({ id: ui.landed, created: new Date().toISOString(), kind: l.dir === "lent" ? "lend_repay" : "borrow_repay", desc: "", category: "", toAccountId: "", loanId: l.id, ...rec }); }
    });
  },
  bill(fd, form){
    const id = form.dataset.id, was = billRules().find(r => r.id === id), amount = toCents(fd.get("amount")), desc = String(fd.get("desc") || "").trim(), accountId = String(fd.get("accountId") || ""), at = String(fd.get("next") || ""), until = String(fd.get("until") || "");
    const every = ["week", "month", "year"].includes(fd.get("every")) ? fd.get("every") : "month", same = was && at === nextOf(was) && every === was.every;
    if (!(amount > 0)) return fail(form, "Enter an amount greater than zero.");
    if (!desc) return fail(form, "Give the bill a name.");
    if (!at) return fail(form, "Choose the day it is next due.");
    if (!same && at < today()) return fail(form, "Choose today or a later day. Log one already paid as an entry.");
    if (until && until < at) return fail(form, "It ends before its next due date.");
    if (!accountId) return fail(form, "Choose the account it comes out of.");
    if (!same && was && S.tx.some(t => t.recur === id && t.date === at)) return fail(form, "It was already added on that day.");
    /* Left split, each part keeps its share of the amount; a category chosen instead ends the split. */
    const parts = was && fd.get("category") === "=split" ? scaleParts(splitOf(was) || [], amount) : null, one = String(fd.get("category") || "");
    const rec = { kind: "expense", amount, desc, category: parts ? parts[0].category : one === "=split" ? was.category : one, accountId, toAccountId: "", every, until };
    if (!same && ui.route === "budgets" && ui.budTab === "bills"){ ui.calDay = at; ui.calYm = at.slice(0, 7); }
    closeDialog(); commit((was ? "Bill updated: " : "Bill added: ") + desc + (same ? "" : at <= today() ? ", due today" : ", due " + fmtDate(at)), s => {
      s.recurring = s.recurring || []; s.settings.lastAccount = accountId;
      let r = was && s.recurring.find(x => x.id === id);
      if (!r){ r = { id: uid("r"), note: "" }; s.recurring.push(r); }
      /* A new day, or a new pace, counts from that day; otherwise it keeps the day it was first set on. */
      setParts(Object.assign(r, rec, same ? {} : { start: at, last: addDays(at, -1) }), parts);
      repeatDue(s, r.id); });
  },
  category(fd, form){
    const name = (fd.get("name") || "").trim(), id = form.dataset.id;
    if (!name) return fail(form, "Give the category a name.");
    closeDialog(); commit(id ? "Category updated" : "Category added", s => {
      if (id) Object.assign(s.categories.find(c => c.id === id), { name, color: fd.get("color") || PALETTE[0] });
      else s.categories.push({ id: uid("c"), name, kind: fd.get("kind") === "income" ? "income" : "expense", color: fd.get("color") || PALETTE[0] });
    });
  }
};
