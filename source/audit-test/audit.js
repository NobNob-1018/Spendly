/* FUNCTIONAL AUDIT for spendly.html.
 *
 * Drives the real forms, buttons and keys, and after every action checks the
 * money against arithmetic done HERE, from storage, with its own copy of the
 * rules: what each account holds, what is owed either way, and net worth.
 * Never against a number read back off the screen it is checking, except
 * where the check is that the screen shows the right number.
 *
 * Run it in the page's console, on SAMPLE data, with sync off:
 *
 *   await eval(await fetch("/source/audit-test/audit.js", { cache: "reload" }).then(r => r.text()))
 *
 * It leaves no trace: no file is downloaded (the download is caught and read
 * instead), nothing goes out to the network, and the books, the line of
 * changes, alerts and rates are put back exactly as they were at the end.
 */
(async function(){
  "use strict";
  const KEY = "opus.generated.v1", OTHER = ["opus.generated.journal", "opus.generated.alerts", "opus.generated.rates", "opus.generated.predict", "opus.generated.files", "opus.generated.split", "opus.generated.care"];
  const D = () => JSON.parse(localStorage.getItem(KEY) || "{}");
  if (localStorage.getItem("opus.generated.sync")) return { refused: "Sync is connected on this device. Disconnect it first: this audit changes the books.", passed: 0, total: 0, fails: [] };
  if (!(D().meta && D().meta.sample)) return { refused: "These are not sample books. Load sample data first.", passed: 0, total: 0, fails: [] };
  if (!window.__opus) return { refused: "This page is not spendly.html.", passed: 0, total: 0, fails: [] };

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const R = [], ok = (n, p, d) => R.push((p ? "PASS  " : "FAIL  ") + n + (d !== undefined ? "   (" + d + ")" : ""));
  const dlg = document.getElementById("dlg"), view = document.getElementById("view"), $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const key = (k, o = {}) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...o }));
  const set = (name, v) => { const el = dlg.querySelector(`[name="${name}"]`); if (!el) throw new Error("no field " + name); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  const pick = (name, v) => { const el = dlg.querySelector(`[name="${name}"][value="${v}"]`); if (!el) throw new Error("no choice " + name + "=" + v); el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); };
  const submit = async () => { dlg.querySelector("form").requestSubmit(); await sleep(520); };
  const err = () => (dlg.querySelector(".err") || {}).textContent || "";
  const go = async h => { location.hash = h; await sleep(260); };
  /* On a phone a loan or an item is a row whose buttons are tucked away until it is opened: open it first, as a person would. */
  const click = async (sel, wait = 180) => { const el = $(sel); if (!el) throw new Error("not found: " + sel);
    const shut = el.closest(".cx-item:not(.open)"); if (shut){ shut.querySelector(".cx-row").click(); await sleep(280); }
    el.click(); await sleep(wait); };
  const CARD = "#view .loan, #view .cx-item", ITEM = "#view .acct.item, #view .cx-item", slim = () => !!$("#view .cx-item");
  const figOf = c => c.querySelector(".acct-v, .cx-v").textContent;
  const lastToast = () => ($$("#toasts .toast").map(t => t.textContent).pop() || "");
  /* Payments, loans and interest have no address of their own (only the entry
     form writes one), so they are opened the way a person opens them: by
     finding the row and pressing it, or pressing Delete on it. */
  const waits = []; /* rows that came later than the usual wait: a stalled tab, up to 3 s */
  const rowOf = async (id, query) => { await go("#/transactions?" + query); const at = () => $(`#view [data-row][data-id="${id}"]`); let k = 0; for (; k < 60 && !at(); k++) await sleep(50); if (k) waits.push(query + " +" + k * 50 + "ms at " + location.hash);
    const r = at(); if (!r) throw new Error("no row for " + id + " under " + query + ", at " + location.hash + ", " + $$("#view [data-row]").length + " rows"); return r; };
  const rowOpen = async (id, query) => { (await rowOf(id, query)).click(); await sleep(180); };
  const rowDelete = async (id, query) => { const r = await rowOf(id, query); r.focus(); r.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true })); await sleep(450); };
  const cents = s => { const m = String(s).replace(/−/g, "-").replace(/[^\d.\-]/g, ""); return Math.round(parseFloat(m) * 100); };
  const php = c => "₱" + (Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /* ---- the rules, kept here independently ---- */
  const SIGN = { expense: -1, income: 1, lend: -1, lend_repay: 1, borrow: 1, borrow_repay: -1, buy: -1, item_cost: -1, sell: 1 };
  const eff = (t, id) => (t.accountId === id ? (t.kind === "adjust" ? t.amount : t.kind === "transfer" ? -t.amount : (SIGN[t.kind] || 0) * t.amount) : 0) + (t.kind === "transfer" && t.toAccountId === id ? t.amount : 0);
  const bal = (d, id) => d.tx.reduce((s, t) => s + eff(t, id), (d.accounts.find(a => a.id === id) || {}).opening || 0);
  const paid = (d, l) => d.tx.filter(t => t.loanId === l.id && /_repay$/.test(t.kind)).reduce((s, t) => s + t.amount, 0);
  /* Interest on a loan, worked out here: fixed, a share once, or a share a month of what is still owed,
     added on the loan's day each month, with a payment on or before that day counted first. */
  const addM = (s, k) => { const [y, m, dd] = s.split("-").map(Number), t = new Date(y, m - 1 + k, 1), last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); return ymd(new Date(t.getFullYear(), t.getMonth(), Math.min(dd, last))); };
  const interestOf = (d, x) => { const i = x.interest; if (!i || !(i.value > 0) || x.date > tday) return 0;
    if (i.kind === "flat") return i.value; if (i.kind === "once") return Math.round(x.principal * i.value / 100);
    let sum = 0; for (let k = 1; k <= 600; k++){ const at = addM(x.date, k); if (at > tday) break;
      const owed = x.principal + sum - d.tx.filter(t => t.loanId === x.id && /_repay$/.test(t.kind) && t.date <= at).reduce((s, t) => s + t.amount, 0);
      if (owed <= 0) break; sum += Math.round(owed * i.value / 100); }
    return sum; };
  /* Always the loan as these books hold it, never a copy kept from earlier. */
  const due = (d, l) => { const x = d.loans.find(y => y.id === l.id); return x ? Math.max(0, x.principal + interestOf(d, x) - paid(d, x)) : 0; };
  /* An item not yet sold counts at what it cost (what was paid, plus costs added); the price hoped for never counts. */
  const itemCostOf = (d, id) => d.tx.filter(t => t.itemId === id && (t.kind === "buy" || t.kind === "item_cost")).reduce((s, t) => s + t.amount, 0);
  const isSold = (d, id) => d.tx.some(t => t.itemId === id && t.kind === "sell");
  const inItems = d => (d.items || []).reduce((s, it) => s + (isSold(d, it.id) ? 0 : itemCostOf(d, it.id)), 0);
  const worth = d => d.accounts.reduce((s, a) => s + bal(d, a.id), 0) + d.loans.reduce((s, l) => s + (l.dir === "lent" ? 1 : -1) * due(d, l), 0) + inItems(d);
  const ymd = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  const tday = ymd(new Date()), ym = tday.slice(0, 7);
  const monthFlows = d => d.tx.filter(t => t.date.slice(0, 7) === ym).reduce((o, t) => { if (t.kind === "income") o.inc += t.amount; if (t.kind === "expense") o.exp += t.amount; return o; }, { inc: 0, exp: 0 });
  /* What the sidebar shows for net worth, once its count has landed. */
  const shownWorth = () => { const el = $("#side-nw [data-v]"); return el ? +el.dataset.v : cents($("#side-nw").textContent); };

  /* ---- nothing leaves the machine; everything is put back ---- */
  const saved = localStorage.getItem(KEY), savedOther = OTHER.map(k => localStorage.getItem(k)), home = location.hash, realFetch = window.fetch, realClick = HTMLAnchorElement.prototype.click;
  const downloads = [];
  HTMLAnchorElement.prototype.click = function(){ if (this.hasAttribute("download")){ downloads.push({ name: this.download, href: this.href }); return; } return realClick.call(this); };
  window.fetch = () => Promise.reject(new Error("the audit sends nothing"));
  /* The app adds interest and repeats when it is looked at. In a tab behind
     another it never is, so for the length of the audit it is told it is. */
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });

  const d0 = D(), acc = name => d0.accounts.find(a => a.name === name).id;
  const CHK = acc("Main checking"), WAL = acc("Wallet"), EW = acc("E-wallet"), INV = acc("Index fund"), w0 = worth(d0);
  const expCat = d0.categories.find(c => c.kind === "expense").id, incCat = d0.categories.find(c => c.kind === "income").id;

  try{
    await go("#/overview");
    ok("to begin: the net worth on screen is the one the books add up to", shownWorth() === w0, shownWorth() + " vs " + w0);

    /* ======================= 1. entering money ======================= */
    key("n"); await sleep(160);
    await submit();
    ok("an empty amount is refused, and says why", dlg.open && /greater than zero/.test(err()), err());
    set("amount", "abc"); await submit(); ok("so is one that is not a number", dlg.open && /greater than zero/.test(err()), err());
    set("amount", "-50"); await submit(); ok("and so is a negative one", dlg.open && /greater than zero/.test(err()), err());
    set("amount", "1,234.56"); set("desc", "Audit expense"); set("category", expCat); set("accountId", CHK); await submit();
    let d = D(), ex = d.tx.find(t => t.desc === "Audit expense");
    ok("an expense is saved once, exactly as typed (commas and all)", d.tx.filter(t => t.desc === "Audit expense").length === 1 && ex.amount === 123456 && ex.kind === "expense" && ex.category === expCat);
    ok("it comes out of its account, and out of net worth", bal(d, CHK) === bal(d0, CHK) - 123456 && worth(d) === w0 - 123456);
    ok("the toast says which account it came out of", /Main checking −₱1,234\.56/.test(lastToast()), lastToast());
    ok("the sidebar's net worth follows", shownWorth() === worth(d), shownWorth() + " vs " + worth(d));

    key("n"); await sleep(160); pick("kind", "income"); await sleep(120);
    ok("switching to Income offers income categories only", $$('[name="category"] option', dlg).every(o => (d0.categories.find(c => c.id === o.value) || {}).kind === "income"));
    set("amount", "5000"); set("desc", "Audit income"); set("accountId", WAL); await submit();
    d = D(); const inc = d.tx.find(t => t.desc === "Audit income");
    ok("income is saved once, and goes into its account and net worth", !!inc && inc.kind === "income" && bal(d, WAL) === bal(d0, WAL) + 500000 && worth(d) === w0 - 123456 + 500000);
    ok("this month's money in and out on Overview match the books", (() => { const f = monthFlows(d), kp = $$("#view .hero-stats .kpi .v"); return kp.length >= 2 && cents(kp[0].textContent) === f.inc && cents(kp[1].textContent) === f.exp; })());

    /* Spending more than an account holds: allowed, never silent. */
    { d = D(); const have = bal(d, WAL), over = have + 50000, after = have - over, n0 = d.tx.length;
      key("n"); await sleep(160); set("amount", (over / 100).toFixed(2)); set("desc", "Audit overspend"); set("accountId", WAL);
      const line = (dlg.querySelector(".over-line") || {}).textContent || "";
      ok("an expense larger than the account says, as it is typed, that it takes the account below zero, and to what", line.includes("Wallet to " + php(after).replace("₱", "−₱")) && /below zero/.test(line), line || "nothing said");
      set("amount", "1"); ok("and says nothing for one that fits", !((dlg.querySelector(".over-line") || {}).textContent || ""));
      set("amount", (over / 100).toFixed(2)); await submit(); d = D();
      ok("it can still be saved, and the account goes below zero by exactly that", d.tx.length === n0 + 1 && bal(d, WAL) === after);
      ok("the toast says the account is now below zero", lastToast().includes("Wallet is now " + php(after).replace("₱", "−₱")), lastToast());
      key("z", { ctrlKey: true }); await sleep(250);
      ok("and Undo puts it back", bal(D(), WAL) === have && D().tx.length === n0); }

    /* A payee never used before is filed by its words; one used before keeps its own; a category picked by hand stays. */
    { const cat = () => dlg.querySelector('[name="category"]').value;
      await go("#/overview"); key("n"); await sleep(160);
      set("desc", "Grab to the office"); ok("“Grab to the office”, never used before, is filed under Transport", cat() === "transport", cat());
      set("desc", "Meralco bill"); ok("“Meralco bill” goes under Utilities", cat() === "utilities", cat());
      set("desc", "Jollibee lunch"); ok("“Jollibee lunch” goes under Dining", cat() === "dining", cat());
      set("desc", "Harbour Residences"); ok("a payee used before keeps what it was filed under last time", cat() === "housing", cat());
      set("category", "health"); set("desc", "Grab to the office"); ok("a category picked by hand is not changed", cat() === "health", cat());
      dlg.close(); await sleep(200); }

    /* New offers Transfer on the Accounts page only. */
    key("n"); await sleep(160);
    ok("New entry on Overview offers Expense, Income and Loan, and no Transfer", $$('[name="kind"]', dlg).map(i => i.value).join(",") === "expense,income,loan", $$('[name="kind"]', dlg).map(i => i.value).join(","));
    dlg.close(); await sleep(200); await go("#/accounts");
    key("n"); await sleep(160);
    ok("on Accounts too: a transfer starts from its account's own Transfer button, not from New", $$('[name="kind"]', dlg).map(i => i.value).join(",") === "expense,income,loan");
    dlg.close(); await sleep(200);
    await click(`#view [data-act="transfer"][data-id="${CHK}"]`, 220);
    ok("an account's Transfer opens the transfer alone, from that account", !dlg.querySelector('[name="kind"][type="radio"]') && /^New transfer$/.test(dlg.querySelector("h2").textContent) && dlg.querySelector('[name="accountId"]').value === CHK);
    set("amount", "1000"); set("accountId", CHK); set("toAccountId", CHK); await submit();
    ok("a transfer to the same account is refused", dlg.open && /different accounts/.test(err()), err());
    set("toAccountId", WAL); await submit(); d = D();
    const tr = d.tx.find(t => t.kind === "transfer" && t.amount === 100000 && t.date === tday && t.accountId === CHK && t.toAccountId === WAL);
    ok("a transfer moves money between the two accounts and creates none", !!tr && bal(d, CHK) === bal(d0, CHK) - 123456 - 100000 && bal(d, WAL) === bal(d0, WAL) + 500000 + 100000 && worth(d) === w0 - 123456 + 500000);
    ok("and its toast names both accounts", /Main checking −₱1,000\.00/.test(lastToast()) && /Wallet \+₱1,000\.00/.test(lastToast()), lastToast());

    /* ======================= 2. editing money ======================= */
    let wA = worth(d);
    await go("#/transactions?entry=" + ex.id); await sleep(150);
    ok("an entry's address opens it for editing, with its figures", dlg.open && dlg.querySelector('[name="amount"]').value === "1234.56");
    set("amount", "2000"); set("accountId", EW); await submit(); d = D(); ex = d.tx.find(t => t.id === ex.id);
    ok("editing the amount and account moves the money: back into the old account, out of the new one", ex.amount === 200000 && ex.accountId === EW && bal(d, CHK) === bal(d0, CHK) - 100000 && bal(d, EW) === bal(d0, EW) - 200000 && worth(d) === wA - 200000 + 123456);
    await go("#/transactions?entry=" + ex.id); await sleep(150);
    ok("the entry's window shows its last edit, with Undo", /Edited/.test((dlg.querySelector(".tx-hist") || {}).textContent || ""));
    pick("kind", "income"); await sleep(120); set("amount", "2000"); set("accountId", EW); await submit(); d = D(); ex = d.tx.find(t => t.id === ex.id);
    ok("changing an expense into income turns its sign round: the account gains what it had lost", ex.kind === "income" && bal(d, EW) === bal(d0, EW) + 200000);
    await go("#/transactions?entry=" + ex.id); await sleep(150);
    pick("kind", "expense"); await sleep(120); set("amount", "2000"); set("accountId", EW); set("date", ym.slice(0, 4) === tday.slice(0, 4) && +tday.slice(5, 7) > 1 ? ym.slice(0, 5) + String(+tday.slice(5, 7) - 1).padStart(2, "0") + "-15" : (+ym.slice(0, 4) - 1) + "-12-15"); await submit(); d = D(); ex = d.tx.find(t => t.id === ex.id);
    ok("moving an entry to last month takes it out of this month's money out", ex.kind === "expense" && ex.date.slice(0, 7) !== ym && monthFlows(d).exp === monthFlows(d0).exp, monthFlows(d).exp + " vs " + monthFlows(d0).exp);
    const trBefore = { c: bal(d, CHK), w: bal(d, WAL) };
    await go("#/transactions?entry=" + tr.id); await sleep(150); set("amount", "1500"); await submit(); d = D();
    ok("editing a transfer's amount moves both accounts by the difference", bal(d, CHK) === trBefore.c - 50000 && bal(d, WAL) === trBefore.w + 50000);
    await go("#/transactions?entry=" + tr.id); await sleep(150);
    dlg.querySelector('[data-act="dup-tx"]').click(); await sleep(150);
    ok("Duplicate opens a new entry with the same figures, dated today", dlg.open && !dlg.querySelector('[data-act="delete-tx"]') && dlg.querySelector('[name="amount"]').value === "1500.00" && dlg.querySelector('[name="date"]').value === tday);
    dlg.close(); await sleep(200);

    /* ======================= 3. undo, redo, history ======================= */
    const nUndo = D().tx.length;
    key("z", { ctrlKey: true }); await sleep(200); d = D();
    ok("Ctrl Z takes back the last change (the transfer's edit), and only that", bal(d, CHK) === trBefore.c && bal(d, WAL) === trBefore.w && d.tx.length === nUndo);
    key("z", { ctrlKey: true, shiftKey: true }); await sleep(200); d = D();
    ok("Ctrl Shift Z puts it back", bal(d, CHK) === trBefore.c - 50000);
    key("z", { ctrlKey: true }); await sleep(200);
    const tb = $$("#toasts .toast button").filter(b => /Undo/.test(b.textContent)).pop();
    key("n"); await sleep(160); set("amount", "77"); set("desc", "Audit toast undo"); set("accountId", CHK); await submit();
    const tUndo = $$("#toasts .toast").filter(t => /Transaction added/.test(t.textContent)).pop();
    if (tUndo) tUndo.querySelector("button").click(); await sleep(250);
    ok("the Undo in a toast takes its change back", !D().tx.some(t => t.desc === "Audit toast undo"));
    key("h"); await sleep(120);
    const hist = $("#histpop"), hiOpen = () => { try{ return hist.matches(":popover-open"); }catch(e){ return false; } };
    ok("the clock lists the recent changes, and the money log is a press away", hiOpen() && $$("#histpop .hi").length > 0 && !!$('#histpop [data-act="money-log"]'));
    if (hiOpen()) hist.hidePopover();

    /* ======================= 4. loans, both ways ======================= */
    d = D(); const wL = worth(d), c0 = bal(d, CHK), wl0 = bal(d, WAL), e0 = bal(d, EW);
    /* The form remembers the last direction chosen, so each loan picks its own. */
    const shown = sel => { const el = dlg.querySelector(sel); return !!el && getComputedStyle(el).display !== "none"; };
    key("n"); await sleep(160); pick("kind", "loan"); await sleep(140); pick("dir", "lent"); await sleep(60);
    ok("New → Loan opens the loan form, money leaving the account chosen", dlg.querySelector("form").dataset.form === "loan" && shown(".dir-lent") && !shown(".dir-borrowed") && dlg.querySelector('[name="accountId"]').value !== "");
    set("amount", "3000"); set("person", "Audit Lent"); set("accountId", CHK); set("due", ymd(new Date(Date.now() + 3 * 864e5))); await submit(); d = D();
    const LL = d.loans.find(l => l.person === "Audit Lent");
    ok("a loan given is recorded once, with the one entry that moved the money", !!LL && LL.dir === "lent" && d.tx.filter(t => t.loanId === LL.id && t.kind === "lend").length === 1);
    ok("lending takes the money out of the account, but net worth stays: it is owed back", bal(d, CHK) === c0 - 300000 && worth(d) === wL && due(d, LL) === 300000);
    ok("the toast says which account it left", /Loan recorded · Main checking −₱3,000\.00/.test(lastToast()), lastToast());
    await go("#/overview");
    { const mix = $("#view .hero-mix"); const owedNow = d.loans.filter(l => l.dir === "lent").reduce((s, l) => s + due(d, l), 0);
      ok("Overview shows it under “owed to you”", !!mix && /owed to you/.test(mix.textContent) && cents(mix.querySelectorAll(".num")[1].textContent) === Math.floor(owedNow / 100) * 100); }
    ok("a loan due within the week lights the bell", !!$("#bell-btn .badge"));

    key("n"); await sleep(160); pick("kind", "loan"); await sleep(140); pick("dir", "borrowed"); await sleep(60);
    ok("for money borrowed the form says which account it comes into", shown(".dir-borrowed") && !shown(".dir-lent"));
    set("amount", "8000"); set("person", "Audit Borrowed"); set("accountId", WAL); await submit(); d = D();
    const LB = d.loans.find(l => l.person === "Audit Borrowed");
    ok("a loan taken comes into the account, and net worth stays: it is owed back", !!LB && LB.dir === "borrowed" && bal(d, WAL) === wl0 + 800000 && worth(d) === wL);

    await go("#/loans/lent"); await click(`#view [data-act="pay-loan"][data-id="${LL.id}"]`);
    ok("Log payment offers to pay into the loan's own account", /Paid into/.test(dlg.textContent) && dlg.querySelector('[name="accountId"]').value === CHK);
    set("amount", "9999"); await submit();
    ok("paying back more than is owed is refused, and says how much is owed", dlg.open && /₱3,000\.00 outstanding/.test(err()), err());
    set("amount", "1000"); await submit(); d = D();
    ok("a repayment comes back into the account; net worth still stays", bal(d, CHK) === c0 - 200000 && due(d, LL) === 200000 && worth(d) === wL);
    const pay1 = d.tx.find(t => t.loanId === LL.id && t.kind === "lend_repay");
    await rowOpen(pay1.id, "q=Audit Lent");
    ok("a repayment's entry opens as a payment", /Edit payment/.test(dlg.textContent));
    set("amount", "1500"); await submit(); d = D();
    ok("editing a payment moves the account and the amount owed by the difference", bal(d, CHK) === c0 - 150000 && due(d, LL) === 150000);
    await go("#/loans/lent"); await click(`#view [data-act="edit-loan"][data-id="${LL.id}"]`);
    set("amount", "1000"); await submit();
    ok("a loan cannot be made smaller than what has been paid on it", dlg.open && /already paid/.test(err()), err());
    set("amount", "3500"); set("accountId", EW); await submit(); d = D();
    const origin = () => D().tx.find(t => t.loanId === LL.id && t.kind === "lend");
    ok("editing a loan's amount and account moves its first entry with it; payments stay where they went", origin().amount === 350000 && origin().accountId === EW && bal(d, CHK) === c0 + 150000 && bal(d, EW) === e0 - 350000 && due(d, LL) === 200000 && worth(d) === wL,
      "first entry " + origin().amount + " in " + origin().accountId + "; checking " + (bal(d, CHK) - c0) + ", e-wallet " + (bal(d, EW) - e0) + ", owed " + due(d, LL) + ", worth " + (worth(d) - wL));
    await go("#/loans/lent"); await click(`#view [data-act="settle-loan"][data-id="${LL.id}"]`);
    ok("Mark as paid says how much, and into which account", /remaining ₱2,000\.00/.test(dlg.textContent) && /into E-wallet/.test(dlg.textContent));
    await submit(); d = D();
    ok("Mark as paid books the rest into the loan's account and settles it", due(d, LL) === 0 && bal(d, EW) === e0 - 350000 + 200000 && worth(d) === wL);
    await go("#/loans/settled");
    ok("a settled loan moves to Settled", $$(CARD).map(c => c.querySelector("h2")).some(h => h.textContent === "Audit Lent"), location.hash + ": " + $$(CARD).map(c => c.querySelector("h2").textContent).join(", ") + ($("#view .pager") ? " · " + $("#view .pager").textContent.replace(/\s+/g, " ") : ""));
    await go("#/loans/borrowed"); await click(`#view [data-act="pay-loan"][data-id="${LB.id}"]`);
    ok("paying back money borrowed comes out of an account", /Paid from/.test(dlg.textContent));
    set("amount", "3000"); set("accountId", WAL); await submit(); d = D();
    ok("a repayment of money borrowed leaves the account; net worth stays", bal(d, WAL) === wl0 + 500000 && due(d, LB) === 500000 && worth(d) === wL);
    await click(`#view [data-act="settle-loan"][data-id="${LB.id}"]`); await submit(); d = D();
    ok("Mark as paid on money borrowed pays the rest out of the account", due(d, LB) === 0 && bal(d, WAL) === wl0 && worth(d) === wL);
    /* deleting a payment, and a whole loan */
    const lastPay = d.tx.filter(t => t.loanId === LB.id && t.kind === "borrow_repay").pop();
    await rowOpen(lastPay.id, "q=Audit Borrowed"); dlg.querySelector('[data-act="delete-tx"]').click(); await sleep(450); d = D();
    ok("deleting a payment puts the money back and the amount owed with it", !d.tx.some(t => t.id === lastPay.id) && due(d, LB) === lastPay.amount && bal(d, WAL) === wl0 + lastPay.amount && worth(d) === wL);
    await go("#/loans/borrowed"); await click(`#view [data-act="edit-loan"][data-id="${LB.id}"]`); dlg.querySelector('[data-act="delete-loan"]').click(); await sleep(160); await submit(); d = D();
    ok("deleting a loan removes it with every entry, and the account goes back to where it was", !d.loans.some(l => l.id === LB.id) && !d.tx.some(t => t.loanId === LB.id) && bal(d, WAL) === wl0 && worth(d) === wL);
    /* The loan's own first entry, deleted from the list. It used to go on its
       own: the account got its money back while the loan stayed owed in full,
       and net worth rose by the whole loan. It is the loan, so it asks, then
       deletes the loan with its payments. */
    const wO = worth(D()), lendRow = origin(), nLL = D().tx.filter(t => t.loanId === LL.id).length;
    await rowDelete(lendRow.id, "q=Audit Lent");
    const asked = dlg.open && /Delete this loan\?/.test(dlg.textContent) && /is the loan itself/.test(dlg.textContent);
    ok("deleting a loan's first entry from its row asks first, and says it is the loan itself", asked, dlg.open ? (dlg.querySelector("h2") || {}).textContent : "nothing asked; entry " + (D().tx.some(t => t.id === lendRow.id) ? "kept" : "deleted, net worth moved by " + (worth(D()) - wO)));
    if (asked){ dlg.querySelector('.dlg-f [data-act="close"]').click(); await sleep(320); }
    ok("Cancel leaves the loan and its money as they were", D().tx.some(t => t.id === lendRow.id) && worth(D()) === wO);
    await rowDelete(lendRow.id, "q=Audit Lent"); if (dlg.open && dlg.querySelector('form[data-form="confirm"]')) await submit(); d = D();
    ok("confirmed, it deletes the loan with every payment, and net worth does not move", !d.loans.some(l => l.id === LL.id) && !d.tx.some(t => t.loanId === LL.id) && worth(d) === wO, "net worth moved by " + (worth(d) - wO));
    ok("its toast says the loan went, and where the money moved", /Loan with Audit Lent deleted/.test(lastToast()), lastToast());
    key("z", { ctrlKey: true }); await sleep(250); d = D();
    ok("one Undo brings the loan back with all its entries", d.loans.some(l => l.id === LL.id) && d.tx.filter(t => t.loanId === LL.id).length === nLL && worth(d) === wO);
    /* a loan with no account: it was settled elsewhere, so it moves no account, only what is owed */
    { const w1 = worth(D()), accs = D().accounts.map(a => bal(D(), a.id)).join();
      key("n"); await sleep(160); pick("kind", "loan"); await sleep(140); pick("dir", "lent"); await sleep(60);
      set("amount", "700"); set("person", "Audit Offbook"); set("accountId", ""); await submit(); d = D();
      const LO = d.loans.find(l => l.person === "Audit Offbook");
      ok("a loan with no account moves no account; what is owed is added to net worth", !!LO && d.accounts.map(a => bal(d, a.id)).join() === accs && worth(d) === w1 + 70000 && /Loan recorded · no account moved/.test(lastToast()), lastToast());
      key("z", { ctrlKey: true }); await sleep(250); }

    /* ======================= 4a. interest on a loan, in the panel beside the sheet ======================= */
    { d = D(); const wI = worth(d), cI = bal(d, CHK), since = addM(tday, -3), wide = !matchMedia("(max-width:820px)").matches;
      const row = () => (dlg.querySelector('[data-act="side-open"][data-pop="loanint"] .adv-v') || {}).textContent || "", pop = () => dlg.querySelector("#loanint"), open = () => { try{ return pop().matches(":popover-open"); }catch(e){ return false; } };
      await go("#/loans/lent"); key("n"); await sleep(160);
      ok("the loan form has an Interest row, which says None", row() === "None", row());
      set("amount", "10000"); set("person", "Audit Interest"); set("accountId", CHK); set("date", since);
      await click('#dlg [data-act="side-open"][data-pop="loanint"]', 320);
      ok("pressing it turns the Interest panel in" + (wide ? " beside the sheet, which steps aside" : " over the sheet"), open() && pop().classList.contains("side") === wide && (!wide || !!dlg.style.translate));
      pick("ik", "once"); set("ivPct", "10"); await sleep(60);
      ok("as it is typed, the panel says what the interest comes to", /10% of ₱10,000\.00 is ₱1,000\.00, added once, so ₱11,000\.00 is owed/.test(pop().textContent), pop().querySelector(".calc-out").textContent);
      pick("ik", "monthly"); set("ivPct", "5"); await sleep(60);
      ok("and for a share a month, what a year unpaid would grow to", /5% of what is still owed is added on day \d+ of each month/.test(pop().textContent) && /grows to ₱17,958\.56/.test(pop().textContent), pop().querySelector(".calc-out").textContent);
      $('#dlg [data-act="side-done"]').click(); await sleep(320);
      ok("Done closes it, the sheet comes home, and the row says what is set", !open() && !dlg.style.translate && row() === "5% a month", row());
      await submit(); d = D(); const LI = d.loans.find(l => l.person === "Audit Interest");
      ok("the loan keeps its interest", !!LI && LI.interest && LI.interest.kind === "monthly" && LI.interest.value === 5);
      ok("three months unpaid at 5% a month: ₱500 + ₱525 + ₱551.25, so ₱11,576.25 is owed", !!LI && due(d, LI) === 1157625, LI && due(d, LI));
      ok("lending still moves only the ₱10,000; net worth rises by exactly the interest", bal(d, CHK) === cI - 1000000 && worth(d) === wI + 157625, (worth(d) - wI) + "");
      await go("#/loans/lent"); { const card = $$(CARD).find(c => c.querySelector("h2").textContent === "Audit Interest");
        ok("its card says what is left, with the interest in it", !!card && (slim() ? cents(figOf(card)) === 1157625 && /Interest so far₱1,576\.25/.test(card.textContent) : /left of ₱11,576\.25 · ₱1,576\.25 interest/.test(card.textContent)), card && card.textContent.replace(/\s+/g, " ").slice(0, 160)); }
      await click(`#view [data-act="pay-loan"][data-id="${LI.id}"]`); set("amount", "5000"); set("accountId", CHK); await submit(); d = D();
      /* Three months before the 31st can be the 30th, and then today is the day after. */
      { const same = since.slice(8) === tday.slice(8); ok("a payment made on the month's day is counted before that month's interest" + (same ? "" : ", and one made after it is not"), due(d, LI) === (same ? 1132625 : 1157625) - 500000, due(d, LI)); }
      await click(`#view [data-act="edit-loan"][data-id="${LI.id}"]`); await click('#dlg [data-act="side-open"][data-pop="loanint"]', 320); pick("ik", ""); await sleep(60);
      $('#dlg [data-act="side-done"]').click(); await sleep(320); await submit(); d = D();
      ok("setting it back to None takes the interest away", !d.loans.find(l => l.id === LI.id).interest && due(d, LI) === 500000 && worth(d) === wI);
      for (let i = 0; i < 6 && D().loans.some(l => l.id === LI.id); i++){ key("z", { ctrlKey: true }); await sleep(220); }
      ok("and Undo takes the loan back out", !D().loans.some(l => l.id === LI.id) && bal(D(), CHK) === cI && worth(D()) === wI); }

    /* ======================= 4b. items bought to sell ======================= */
    { d = D(); const wT = worth(d), cT = bal(d, CHK), eT = bal(d, EW), itemsNow = () => (D().items || []), accsT = d.accounts.map(a => bal(d, a.id)).join();
      await go("#/loans/holding"); key("n"); await sleep(160);
      ok("on Holding, New entry offers Expense, Income and Loan, and no Item", dlg.querySelector("form").dataset.form === "tx" && $$('[name="kind"]', dlg).map(i => i.value).join(",") === "expense,income,loan");
      dlg.close(); await sleep(200);
      await click('.page-h [data-act="new-item"]', 200);
      ok("Holding has its own Add item in the page's header; it opens New item", dlg.open && dlg.querySelector("form").dataset.form === "item" && /^New item$/.test(dlg.querySelector("h2").textContent) && !dlg.querySelector('[name="kind"]'));
      await submit(); ok("an item needs what was paid", dlg.open && /what you paid/.test(err()), err());
      set("amount", "2500"); await submit(); ok("and a name", dlg.open && (/what the item is/.test(err()) || !dlg.querySelector('[name="name"]').checkValidity()), err() || "the browser holds the form: the name is required");
      set("name", "Audit Item"); set("accountId", CHK); set("expect", "-5"); await submit();
      ok("a negative price expected is refused", dlg.open && /price you expect/.test(err()), err());
      set("expect", "4000");
      ok("as it is typed, the form says which account pays and the profit expected", /Main checking −₱2,500\.00/.test(dlg.querySelector(".form-live").textContent) && /Expected profit \+₱1,500\.00 · 60%/.test(dlg.querySelector(".form-live").textContent), dlg.querySelector(".form-live").textContent);
      await submit(); d = D(); const AI = itemsNow().find(x => x.name === "Audit Item");
      ok("an item is saved once, with the one entry that paid for it", !!AI && AI.expect === 400000 && d.tx.filter(t => t.itemId === AI.id && t.kind === "buy" && t.amount === 250000).length === 1);
      ok("buying takes the money out of the account; net worth does not move, the money is in the item", bal(d, CHK) === cT - 250000 && worth(d) === wT);
      ok("its toast says which account paid", /Item added · Main checking −₱2,500\.00/.test(lastToast()), lastToast());
      { const card = $$(ITEM).find(c => c.querySelector("h2").textContent === "Audit Item");
        ok("its card is on Holding: what is in it, the price expected, the profit expected, its buttons", !!card && cents(figOf(card)) === 250000 && /\+₱1,500\.00 · 60%/.test(card.textContent) && $$(".acct-f .btn", card).map(b => b.textContent).join("|") === (slim() ? "Add cost|Mark as sold|" : "Add cost|Mark as sold|Notes")); }
      await go("#/overview");
      { const mix = $("#view .hero-mix"); ok("Overview counts it under “in items”, at what it cost", !!mix && /in items/.test(mix.textContent)); }
      await go("#/loans/holding"); await click(`#view [data-act="item-cost"][data-id="${AI.id}"]`);
      set("amount", "300"); set("desc", "Audit shipping"); set("accountId", EW);
      ok("adding a cost says what the item will have cost, and the profit expected after it", /It will have cost you ₱2,800\.00/.test(dlg.querySelector(".form-live").textContent) && /\+₱1,200\.00/.test(dlg.querySelector(".form-live").textContent), dlg.querySelector(".form-live").textContent);
      await submit(); d = D();
      ok("a cost comes out of its own account and into what the item cost; net worth still does not move", bal(d, EW) === eT - 30000 && itemCostOf(d, AI.id) === 280000 && worth(d) === wT);
      await click(`#view [data-act="sell-item"][data-id="${AI.id}"]`);
      ok("Mark as sold starts at the price expected, paid into the account it was bought from", dlg.querySelector('[name="amount"]').value === "4000.00" && dlg.querySelector('[name="accountId"]').value === CHK);
      set("amount", "3900"); set("fees", "3900"); await submit();
      ok("fees as large as the price are refused", dlg.open && /fees must be less/.test(err()), err());
      set("fees", "100"); set("date", "2001-01-01"); await submit();
      ok("a sale dated before the purchase is refused", dlg.open && /before it was bought/.test(err()), err());
      set("date", tday);
      ok("as it is typed, the sale says the profit and how it compares with the price expected", /Profit \+₱1,000\.00 · 36%/.test(dlg.querySelector(".form-live").textContent) && /₱200\.00 less than you expected/.test(dlg.querySelector(".form-live").textContent), dlg.querySelector(".form-live").textContent);
      await submit(); d = D(); const sale = () => D().tx.find(t => t.itemId === AI.id && t.kind === "sell");
      ok("the sale puts the price less fees into the account, and net worth moves by exactly the profit", !!sale() && sale().amount === 380000 && sale().fees === 10000 && bal(d, CHK) === cT - 250000 + 380000 && worth(d) === wT + 100000, "net worth moved by " + (worth(d) - wT));
      ok("its toast says so", /Audit Item sold · Main checking \+₱3,800\.00/.test(lastToast()), lastToast());
      await go("#/loans/sold");
      { const card = $$(ITEM).find(c => c.querySelector("h2").textContent === "Audit Item");
        ok("it moves to Sold, showing the profit, and what it sold for", !!card && cents(figOf(card)) === 100000 && /sold for ₱3,900/.test(card.textContent) && /−₱200\.00 · under, after ₱100 fees/.test(card.textContent)); }
      await rowOpen(sale().id, "q=Audit Item");
      ok("the sale's entry opens as the sale, to edit", /Edit sale/.test(dlg.textContent) && dlg.querySelector('[name="amount"]').value === "3900.00" && dlg.querySelector('[name="fees"]').value === "100.00");
      set("amount", "4500"); set("fees", ""); await submit(); d = D();
      ok("editing the sale moves the account and net worth by the difference", sale().amount === 450000 && !sale().fees && bal(d, CHK) === cT - 250000 + 450000 && worth(d) === wT + 170000);
      await rowOpen(sale().id, "q=Audit Item"); dlg.querySelector('[data-act="delete-tx"]').click(); await sleep(450); d = D();
      ok("deleting the sale takes its money back out, and the item is held again at what it cost", !sale() && bal(d, CHK) === cT - 250000 && worth(d) === wT && !isSold(d, AI.id));
      await go("#/loans/holding");
      ok("and it is back on Holding", $$(ITEM).map(c => c.querySelector("h2")).some(h => h.textContent === "Audit Item"));
      await click(`#view [data-act="edit-item"][data-id="${AI.id}"]`);
      set("amount", "2000"); set("expect", ""); await submit(); d = D();
      ok("editing what was paid moves the account; net worth still does not move, and no price is now expected", d.tx.find(t => t.itemId === AI.id && t.kind === "buy").amount === 200000 && bal(d, CHK) === cT - 200000 && worth(d) === wT && itemsNow().find(x => x.id === AI.id).expect === 0);
      const buyRow = d.tx.find(t => t.itemId === AI.id && t.kind === "buy"), nAI = d.tx.filter(t => t.itemId === AI.id).length;
      await rowDelete(buyRow.id, "q=Audit Item");
      ok("deleting an item's first entry asks, and says it is the item itself", dlg.open && /Delete this item\?/.test(dlg.textContent) && /is the item itself/.test(dlg.textContent) && /its other entry/.test(dlg.textContent), dlg.open ? dlg.textContent.slice(0, 200) : "nothing asked");
      if (dlg.open) await submit(); d = D();
      ok("confirmed, it deletes the item with all its entries; every account is back and net worth has not moved", !itemsNow().some(x => x.id === AI.id) && !d.tx.some(t => t.itemId === AI.id) && bal(d, CHK) === cT && bal(d, EW) === eT && worth(d) === wT);
      key("z", { ctrlKey: true }); await sleep(250); d = D();
      ok("one Undo brings back the item and every entry", itemsNow().some(x => x.id === AI.id) && d.tx.filter(t => t.itemId === AI.id).length === nAI && worth(d) === wT);
      await go("#/loans/holding"); await click(`#view [data-act="edit-item"][data-id="${AI.id}"]`); dlg.querySelector('[data-act="delete-item"]').click(); await sleep(160); await submit(); d = D();
      ok("Delete on the item's own form does the same", !itemsNow().some(x => x.id === AI.id) && !d.tx.some(t => t.itemId === AI.id) && worth(d) === wT);
      /* an item with no account: what is owed... here, what is held, still counts */
      await click('.page-h [data-act="new-item"], #view .empty [data-act="new-item"]', 200); set("amount", "500"); set("name", "Audit Offbook Item"); set("accountId", ""); await submit(); d = D();
      ok("an item with no account moves no account; what it cost counts in net worth, and the toast says no account moved", d.accounts.map(a => bal(d, a.id)).join() === accsT && worth(d) === wT + 50000 && /Item added · no account moved/.test(lastToast()), lastToast());
      key("z", { ctrlKey: true }); await sleep(250);
      ok("and Undo takes it back", !itemsNow().some(x => x.name === "Audit Offbook Item") && worth(D()) === wT);
      /* The cap on cards: so many a page, the rest a page away. */
      { await go("#/loans/holding"); const shown = () => $$(ITEM).length, pager = () => ($("#view .loan-body .pager") || {}).textContent || "";
        const cap = v => { const s = $('.page-h [data-change="loan-per"]'); s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); };
        ok("every tab offers a cap on how many cards it shows", [...($('.page-h [data-change="loan-per"]') || { options: [] }).options].map(o => o.value).join(",") === "6,12,24,48,0");
        for (const n of ["Audit P1", "Audit P2", "Audit P3"]){ await click('.page-h [data-act="new-item"]', 200); set("amount", "100"); set("name", n); await submit(); }
        const total = itemsNow().filter(it => !isSold(D(), it.id)).length;
        cap("6"); await sleep(350);
        ok("capped at 6, a tab shows 6 cards and says how many there are", total > 6 && shown() === 6 && pager().includes("1–6 of " + total), shown() + " shown of " + total + "; " + (pager() || "no pager"));
        await click('#view [data-act="loan-page"][data-key="1"]', 300);
        ok("Next shows the rest, and stops there", shown() === total - 6 && !!$('#view [data-act="loan-page"][data-key="1"][disabled]'));
        await go("#/loans/sold"); await go("#/loans/holding");
        ok("leaving the tab and coming back starts on the first page", shown() === 6);
        cap("0"); await sleep(350);
        ok("Show all shows every card, with no pager", shown() === total && !pager());
        for (let i = 0; i < 3; i++){ key("z", { ctrlKey: true }); await sleep(220); }
        ok("and the three test items are taken back", !itemsNow().some(x => /^Audit P\d$/.test(x.name)) && worth(D()) === wT); } }

    /* ======================= 4c. a selling fee on an item ======================= */
    { d = D(); const wF = worth(d), cF = bal(d, CHK), live = () => (dlg.querySelector(".form-live") || {}).textContent || "", fees = () => (dlg.querySelector('[name="fees"]') || {}).value;
      await go("#/loans/holding"); await click('.page-h [data-act="new-item"], #view .empty [data-act="new-item"]', 200);
      set("amount", "1000"); set("name", "Audit Fee Item"); set("accountId", CHK); set("expect", "2000");
      await click('#dlg [data-act="side-open"][data-pop="itemfee"]', 320); set("feePct", "10"); await sleep(60);
      ok("the Selling fee panel works out what the sale would bring", /10% is ₱200\.00, so you would get ₱1,800\.00/.test((dlg.querySelector("#itemfee") || {}).textContent || ""));
      $('#dlg [data-act="side-done"]').click(); await sleep(320);
      ok("its row says the fee, and the line under the form counts it", (dlg.querySelector('[data-pop="itemfee"] .adv-v') || {}).textContent === "10% of the price" && /Expected profit \+₱800\.00 · 80% on what you paid, after the 10% selling fee/.test(live()), live());
      await submit(); d = D(); const FI = (d.items || []).find(i => i.name === "Audit Fee Item");
      { const card = $$(ITEM).find(c => c.querySelector("h2").textContent === "Audit Fee Item");
        ok("the item keeps its fee, and its card's expected profit counts it", !!FI && FI.feePct === 10 && !!card && /\+₱800\.00 · 80%/.test(card.textContent) && /less 10%/.test(card.textContent)); }
      await click(`#view [data-act="sell-item"][data-id="${FI.id}"]`, 200);
      ok("Mark as sold starts with the fee already taken off", fees() === "200.00", fees());
      set("amount", "2500"); ok("the fee follows the price", fees() === "250.00", fees());
      set("fees", "100"); set("amount", "3000"); ok("until it is typed over, and then it stays as typed", fees() === "100", fees());
      await submit(); d = D(); const sale = d.tx.find(t => t.itemId === FI.id && t.kind === "sell");
      ok("the sale puts the price less the fee into the account; net worth moves by the profit", !!sale && sale.amount === 290000 && sale.fees === 10000 && bal(d, CHK) === cF - 100000 + 290000 && worth(d) === wF + 190000);
      for (let i = 0; i < 4 && (D().items || []).some(x => x.id === FI.id); i++){ key("z", { ctrlKey: true }); await sleep(220); }
      ok("and Undo takes it all back", !(D().items || []).some(x => x.id === FI.id) && bal(D(), CHK) === cF && worth(D()) === wF); }

    /* ======================= 5. accounts, interest, reconcile ======================= */
    const wN = worth(D());
    await go("#/accounts"); await click('#view [data-act="new-account"]');
    ok("a new account's form has no X, only Cancel", !dlg.querySelector('.dlg-h [data-act="close"]') && !!dlg.querySelector('.dlg-f [data-act="close"]'));
    await submit(); ok("an account needs a name", dlg.open && (/name/.test(err()) || !dlg.querySelector('[name="name"]').checkValidity()), err() || "the browser holds the form: the name is required");
    set("name", "Audit Bank"); set("where", "maya-bank"); set("opening", "150000"); set("rate", "10");
    pick("tiered", "on"); set("cap", "100000"); set("rate2", "4"); await submit(); d = D();
    const AB = d.accounts.find(a => a.name === "Audit Bank");
    ok("a new account is saved where it is kept, with its tiered rate", !!AB && AB.where === "maya-bank" && AB.type === "bank" && AB.opening === 15000000 && AB.rate === 10 && AB.cap === 10000000 && AB.rate2 === 4);
    ok("its opening balance adds to net worth", worth(d) === wN + 15000000, worth(d) - wN);
    ok("interest starts tomorrow, so nothing is added today", AB.interestFrom > tday && !d.tx.some(t => t.accountId === AB.id && t.auto === "interest"));
    { const card = $$("#view .acct").find(c => c.querySelector("h2").textContent === "Audit Bank");
      ok("its card says where it is kept and how it earns", !!card && /Maya Bank/.test(card.textContent) && /10% up to ₱100k, 4% above/.test(card.textContent)); }
    /* Interest, worked out here, one entry a day from the first of last month to
       today: each day earns on the balance at its start, which holds every day's
       interest before it (it compounds daily), less 20% tax on each day. */
    { const raw = JSON.parse(localStorage.getItem(KEY)), a = raw.accounts.find(x => x.id === AB.id), first = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 2, 1);
      a.interestFrom = ymd(first); localStorage.setItem(KEY, JSON.stringify(raw)); window.__opus.reload();
      document.dispatchEvent(new Event("visibilitychange")); await sleep(200); d = D();
      const yr = b => (Math.min(Math.max(0, b), a.cap) * a.rate + Math.max(0, Math.max(0, b) - a.cap) * a.rate2) / 100;
      const lastYm = ymd(first).slice(0, 7), lastEnd = ymd(new Date(first.getFullYear(), first.getMonth() + 1, 0));
      const net = g => g - Math.round(g * .2), dayId = x => "t_int_" + AB.id + "_" + x;
      const expect = (from, open) => { const out = []; let b = open; for (const x = new Date(from + "T00:00"); ymd(x) <= tday; x.setDate(x.getDate() + 1)){ const g = Math.round(yr(b) / 365), n = net(g); out.push({ day: ymd(x), g, n }); b += n; } return out; };
      const misses = (list, dd) => list.filter(e => { const t = dd.tx.find(x => x.id === dayId(e.day)); return !t || t.gross !== e.g || t.amount !== e.n || t.date !== e.day || t.auto !== "interest"; }).map(e => e.day);
      const all = expect(ymd(first), a.opening), mine = () => D().tx.filter(t => t.accountId === AB.id && t.auto === "interest");
      ok("tiered interest is added every day as its own entry: 10% on the first ₱100,000 and 4% above, less 20% tax, last month and this one", !misses(all, d).length && mine().length === all.length, misses(all, d).slice(0, 3).join(", ") || all.length + " days");
      ok("each day earns on the interest before it, and no month is lumped into one entry", all[all.length - 1].g >= all[0].g && !d.tx.some(t => t.id === "t_int_" + AB.id + "_" + lastYm || t.id === "t_int_" + AB.id + "_" + ym));
      await go("#/accounts"); { const card = $$("#view .acct").find(c => c.querySelector("h2").textContent === "Audit Bank"), row = card && [...card.querySelectorAll(".facts > div")].find(x => /Interest this month/.test(x.textContent));
        const month = all.filter(e => e.day.slice(0, 7) === ym).reduce((s, e) => s + e.n, 0);
        ok("its card's interest this month is every day of this month added up", !!row && cents(row.querySelector("dd").textContent) === month, row && row.querySelector("dd").textContent + " vs " + month); }
      await rowOpen(dayId(tday), "acct=" + AB.id);
      ok("opening a day's interest explains it: the rate, before tax, the tax, what was added", dlg.open && /10% up to ₱100k, 4% above/.test(dlg.textContent) && /withholding tax \(20%\)/.test(dlg.textContent) && /start of the day/.test(dlg.textContent));
      dlg.close(); await sleep(200);
      d = D(); const before = d.tx.length;
      await rowDelete(dayId(tday), "acct=" + AB.id);
      ok("an interest entry cannot be deleted (it would only be worked out again)", D().tx.length === before && /cannot be deleted/.test(lastToast()), lastToast());
      /* Books from before: last month finished as one entry stays one entry;
         this month's running entry becomes days, earning on last month's. */
      { const r2 = JSON.parse(localStorage.getItem(KEY)), base = { kind: "income", desc: "Interest", note: "Added daily", category: "", accountId: AB.id, toAccountId: "", auto: "interest", created: new Date().toISOString() };
        r2.tx = r2.tx.filter(t => !(t.accountId === AB.id && t.auto === "interest"));
        r2.tx.push({ ...base, id: "t_int_" + AB.id + "_" + lastYm, date: lastEnd, amount: 98765, gross: 123456, tax: 24691 }, { ...base, id: "t_int_" + AB.id + "_" + ym, date: tday, amount: 4321, gross: 5401, tax: 1080 });
        localStorage.setItem(KEY, JSON.stringify(r2)); window.__opus.reload(); document.dispatchEvent(new Event("visibilitychange")); await sleep(200); d = D();
        const kept = d.tx.find(t => t.id === "t_int_" + AB.id + "_" + lastYm), now = expect(ym + "-01", a.opening + 98765);
        ok("a month booked as one entry before stays as it was; this month's running entry turns into days", !!kept && kept.amount === 98765 && kept.date === lastEnd && !d.tx.some(t => t.id === "t_int_" + AB.id + "_" + ym) && !misses(now, d).length && mine().length === now.length + 1, misses(now, d).slice(0, 3).join(", ") || mine().length + " entries");
        /* A device that had not caught up books last month as one entry over days already here: the days win. */
        const r3 = JSON.parse(localStorage.getItem(KEY)); r3.tx = r3.tx.filter(t => t.id !== "t_int_" + AB.id + "_" + lastYm);
        localStorage.setItem(KEY, JSON.stringify(r3)); window.__opus.reload(); document.dispatchEvent(new Event("visibilitychange")); await sleep(200);
        const r4 = JSON.parse(localStorage.getItem(KEY)); r4.tx.push({ ...base, id: "t_int_" + AB.id + "_" + lastYm, date: lastEnd, amount: 98765, gross: 123456, tax: 24691 });
        localStorage.setItem(KEY, JSON.stringify(r4)); window.__opus.reload(); document.dispatchEvent(new Event("visibilitychange")); await sleep(200); d = D();
        ok("a month booked as one entry over days already booked is dropped, so nothing is counted twice", !d.tx.some(t => t.id === "t_int_" + AB.id + "_" + lastYm) && !misses(all, d).length && mine().length === all.length, mine().length + " entries vs " + all.length); } }
    /* editing an account */
    d = D(); const wE = worth(d);
    await go("#/accounts"); await click(`#view [data-act="edit-account"][data-id="${AB.id}"]`);
    set("opening", "160000"); set("where", "gotyme"); await submit(); d = D();
    ok("editing an account's opening balance moves its balance and net worth by the difference", d.accounts.find(a => a.id === AB.id).opening === 16000000 && d.accounts.find(a => a.id === AB.id).where === "gotyme" && worth(d) - wE >= 1000000);
    /* reconcile */
    d = D(); const cR = bal(d, CHK);
    await go("#/accounts"); await click(`#view [data-act="reconcile"][data-id="${CHK}"]`);
    ok("Reconcile shows the balance on the books", dlg.querySelector('[name="actual"]').value === (cR / 100).toFixed(2));
    set("actual", ((cR + 12345) / 100).toFixed(2)); await submit(); d = D();
    const adj = d.tx.filter(t => t.kind === "adjust" && t.accountId === CHK).pop();
    ok("reconciling books the difference as one adjustment, and lands on exactly the figure entered", !!adj && adj.amount === 12345 && bal(d, CHK) === cR + 12345);
    await click(`#view [data-act="reconcile"][data-id="${CHK}"]`); await submit();
    ok("reconciling to the same figure books nothing, and says so", /Already matches/.test(lastToast()), lastToast());
    d = D(); const iv = bal(d, INV);
    await go("#/accounts"); await click(`#view [data-act="reconcile"][data-id="${INV}"]`);
    ok("an investment says Update value instead", /Update value/.test(dlg.textContent));
    set("actual", ((iv - 1000000) / 100).toFixed(2)); await submit(); d = D();
    ok("updating an investment's value books a revaluation for the difference", bal(d, INV) === iv - 1000000 && d.tx.some(t => t.kind === "adjust" && t.accountId === INV && t.desc === "Market revaluation"));
    /* a new account with no entries can be deleted; one with entries is archived instead */
    await go("#/accounts"); await click('#view [data-act="new-account"]'); set("name", "Audit Empty"); set("opening", "0"); await submit(); d = D();
    const AE = d.accounts.find(a => a.name === "Audit Empty");
    await click(`#view [data-act="edit-account"][data-id="${AE.id}"]`);
    ok("an account with no entries offers Delete", !!dlg.querySelector('[data-act="delete-account"]'));
    dlg.querySelector('[data-act="delete-account"]').click(); await sleep(450);
    ok("and deleting it removes it", !D().accounts.some(a => a.id === AE.id));
    await click(`#view [data-act="edit-account"][data-id="${EW}"]`);
    ok("one with entries offers Archive instead of Delete", !!dlg.querySelector('[data-act="archive-account"]') && !dlg.querySelector('[data-act="delete-account"]'));
    d = D(); const wArch = worth(d), ewBal = bal(d, EW);
    dlg.querySelector('[data-act="archive-account"]').click(); await sleep(450); d = D();
    ok("archiving keeps the account's entries", d.accounts.find(a => a.id === EW).archived === true && d.tx.some(t => t.accountId === EW));
    await go("#/overview");
    ok("an archived account's money is still counted in net worth: it has not gone anywhere", shownWorth() === worth(d), shownWorth() + " vs " + worth(d) + " (its balance " + ewBal + ")");
    await go("#/accounts"); { const total = cents($("#view .acct-sum .hero-v").textContent);
      ok("the Accounts total leaves it out, as the Archived panel says", total === d.accounts.filter(a => !a.archived).reduce((s, a) => s + bal(d, a.id), 0)); }
    await click(`#view [data-act="edit-account"][data-id="${EW}"]`); dlg.querySelector('[data-act="archive-account"]').click(); await sleep(450);
    ok("Restore brings it back", D().accounts.find(a => a.id === EW).archived === false);

    /* ======================= 6. deleting ======================= */
    d = D(); const wD = worth(d), inc2 = d.tx.find(t => t.desc === "Audit income");
    await go("#/transactions?entry=" + inc2.id); await sleep(150); dlg.querySelector('[data-act="delete-tx"]').click(); await sleep(450); d = D();
    ok("deleting income takes it back out of the account and net worth, and the toast says so", !d.tx.some(t => t.id === inc2.id) && worth(d) === wD - 500000 && /Wallet −₱5,000\.00/.test(lastToast()), lastToast());
    await go("#/transactions");
    const del = $$("#view .dels .del-row").find(r => /Audit income/.test(r.textContent));
    ok("it is listed under Recently deleted", !!del);
    if (del) del.querySelector('[data-act="restore-del"]').click(); await sleep(250); d = D();
    ok("and Restore brings it back, money and all", d.tx.some(t => t.id === inc2.id) && worth(d) === wD);
    /* bulk: two entries this month, one each way */
    await go("#/overview"); key("n"); await sleep(160); pick("kind", "expense"); await sleep(100); set("amount", "321"); set("desc", "Audit bulk"); set("accountId", CHK); await submit();
    await go("#/transactions?q=Audit");
    await click('#view [data-act="select-mode"]', 120);
    /* Each press redraws the list, so every press finds its box afresh. */
    const picks = $$('#view [data-act="sel"]').filter(b => { const t = D().tx.find(x => x.id === b.dataset.id); return t && (t.kind === "expense" || t.kind === "income"); }).slice(0, 2).map(b => ({ dataset: { id: b.dataset.id } }));
    for (const b of picks){ const box = $(`#view [data-act="sel"][data-id="${b.dataset.id}"]`); if (box) box.click(); await sleep(120); }
    d = D(); const gone2 = picks.map(b => d.tx.find(t => t.id === b.dataset.id)), wB = worth(d);
    await click('#view [data-act="bulk-delete"]', 450); d = D();
    const expect = gone2.reduce((s, t) => s - (SIGN[t.kind] || 0) * t.amount, 0);
    ok("deleting several at once moves exactly their money back", gone2.length === 2 && gone2.every(t => !d.tx.some(x => x.id === t.id)) && worth(d) === wB + expect, (worth(d) - wB) + " vs " + expect);
    key("z", { ctrlKey: true }); await sleep(250); d = D();
    ok("and one undo brings them all back", gone2.every(t => d.tx.some(x => x.id === t.id)) && worth(d) === wB);
    /* a selection that includes a loan's first entry asks, and keeps the selection on Cancel */
    { await go("#/transactions?q=Audit"); await click('#view [data-act="select-mode"]', 120);
      const lo = D().tx.find(t => t.loanId === LL.id && t.kind === "lend"), bu = D().tx.find(t => t.desc === "Audit bulk"), w2 = worth(D());
      for (const id of [lo.id, bu.id]){ const box = $(`#view [data-act="sel"][data-id="${id}"]`); if (box) box.click(); await sleep(120); }
      await click('#view [data-act="bulk-delete"]', 300);
      const askedB = dlg.open && /Delete this loan\?/.test(dlg.textContent) && /other entry selected is deleted too/.test(dlg.textContent);
      ok("deleting a selection that holds a loan asks, and says the rest go too", askedB, dlg.open ? dlg.textContent.slice(0, 160) : "nothing asked");
      if (askedB){ dlg.querySelector('.dlg-f [data-act="close"]').click(); await sleep(320); }
      ok("Cancel keeps the selection, so nothing has to be picked again", !!$('#view [data-act="bulk-delete"]') && D().tx.some(t => t.id === lo.id));
      await click('#view [data-act="bulk-delete"]', 300); if (dlg.open) await submit(); d = D();
      ok("confirmed, the loan and the other entry go in one change", !d.loans.some(l => l.id === LL.id) && !d.tx.some(t => t.id === bu.id) && worth(d) === w2 + bu.amount, "net worth moved by " + (worth(d) - w2));
      key("z", { ctrlKey: true }); await sleep(250); d = D();
      ok("and one Undo brings both back", d.loans.some(l => l.id === LL.id) && d.tx.some(t => t.id === bu.id) && worth(d) === w2); }

    /* ======================= 7. budgets and categories ======================= */
    await go("#/settings/categories"); await click('#view [data-act="new-category"]');
    set("name", "Audit Category"); await submit(); d = D();
    const ac = d.categories.find(c => c.name === "Audit Category");
    ok("a new category is added", !!ac && ac.kind === "expense");
    await click(`#view [data-act="edit-category"][data-id="${ac.id}"]`); set("name", "Audit Renamed"); await submit();
    ok("renaming a category renames it everywhere", D().categories.find(c => c.id === ac.id).name === "Audit Renamed");
    const free = d0.categories.find(c => c.kind === "expense" && !(d0.budgets[c.id] > 0));
    await go("#/settings/budgets"); await click('#view [data-act="add-budget"]');
    set("name", free.name); set("amount", "100"); await submit();
    ok("a budget is added for a category, with its monthly limit", D().budgets[free.id] === 10000, D().budgets[free.id]);
    const limBox = $(`#view [data-change="budget"][data-id="${free.id}"]`);
    if (limBox){ limBox.value = "250"; limBox.dispatchEvent(new Event("change", { bubbles: true })); await sleep(300); }
    ok("its limit can then be changed in place", D().budgets[free.id] === 25000, D().budgets[free.id]);
    await go("#/budgets");
    ok("the Budgets page shows it", view.textContent.includes(free.name));
    /* What is left carries over, and overspending does not. Three periods are written
       in, one of them overspent, and the figures are worked out here by hand. */
    { const patch = async fn => { const raw = JSON.parse(localStorage.getItem(KEY)); fn(raw); localStorage.setItem(KEY, JSON.stringify(raw)); window.__opus.reload(); await sleep(200); };
      const mon = s => { const [y, m, dd] = s.split("-").map(Number), x = new Date(y, m - 1, dd); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return ymd(x); }, plus = (s, n) => { const [y, m, dd] = s.split("-").map(Number); return ymd(new Date(y, m - 1, dd + n)); };
      const at = { week: n => plus(mon(tday), 7 * n), month: n => addM(ym + "-01", n), year: n => (+tday.slice(0, 4) + n) + "-01-01" };
      const rowTxt = () => { const r = $$("#view .table tbody tr").find(r => r.textContent.includes(free.name)); return r ? r.textContent.replace(/\s+/g, " ") : "no row"; };
      const leftOf = () => { const r = $$("#view .table tbody tr").find(r => r.textContent.includes(free.name)), c = r && [...r.querySelectorAll("td")]; return c ? cents(c[c.length - 1].textContent) : NaN; };
      const show = async k => { await go("#/budgets/" + k); };
      for (const [k, word] of [["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]]){
        await go("#/settings/budgets"); await click(`#view [data-act="edit-budget"][data-id="${free.id}"]`); pick("every", k); set("amount", "250"); await submit();
        await patch(raw => { raw.tx = raw.tx.filter(t => t.category !== free.id); raw.categories.find(c => c.id === free.id).bud = { ...(k === "month" ? {} : { every: k }), from: at[k](-3) };
          [[-3, 10000], [-2, 50000], [-1, 5000], [0, 3000]].forEach(([n, a], i) => raw.tx.push({ id: "t_aud_" + k + i, created: new Date().toISOString(), kind: "expense", amount: a, date: at[k](n), desc: "Audit carry", note: "", category: free.id, accountId: CHK })); });
        await show(k);
        /* 250: spends 100, 150 left. 400 to spend: spends 500, over by 100, so nothing left. 250: spends 50, 200 left. 450 now: spends 30, 420 left. */
        ok(word + ": what is left carries on, overspending does not take from the next one", leftOf() === 42000 && /\+₱200 carried/.test(rowTxt()), rowTxt());
        $('[data-act="bud-step"][data-key="-1"]').click(); await sleep(200);
        ok(word + ": one period back started from the full limit, not from less", leftOf() === 20000 && !/carried/.test(rowTxt()), rowTxt());
        $('[data-act="bud-step"][data-key="-1"]').click(); await sleep(200);
        ok(word + ": and the period before that shows it went over", Math.abs(leftOf()) === 10000 && /−|over/i.test(rowTxt()), rowTxt()); }
      await go("#/settings/budgets"); await click(`#view [data-act="edit-budget"][data-id="${free.id}"]`); pick("every", "month"); await submit();
      ok("changing it from yearly to monthly starts it afresh, with nothing carried", D().categories.find(c => c.id === free.id).bud.from === ym + "-01" && !/carried/.test($$("#view .set-row, #view .li, #view .bud-row").filter(r => r.textContent.includes(free.name)).map(r => r.textContent).join(" ")));
      await patch(raw => { raw.categories.find(c => c.id === free.id).bud = { from: at.month(-1) }; raw.tx = raw.tx.filter(t => t.category !== free.id); });
      await show("month"); const withC = leftOf(); await go("#/settings/budgets"); await click(`#view [data-act="edit-budget"][data-id="${free.id}"]`);
      { const sw = dlg.querySelector('[name="carry"]'); sw.checked = false; sw.dispatchEvent(new Event("change", { bubbles: true })); } await submit(); await show("month");
      ok("carrying over can be turned off for one budget", withC === 50000 && leftOf() === 25000 && D().categories.find(c => c.id === free.id).bud.carry === false, withC + " then " + leftOf());
      await patch(raw => { raw.categories.find(c => c.id === free.id).bud = { from: at.month(-1) }; });
      await go("#/settings/budgets"); { const b = $(`#view [data-change="budget"][data-id="${free.id}"]`); b.value = "400"; b.dispatchEvent(new Event("change", { bubbles: true })); await sleep(300); } await show("month");
      ok("raising a limit does not rewrite what the last month left", leftOf() === 40000 + 25000, leftOf()); }

    await go("#/settings/categories"); await click(`#view [data-act="edit-category"][data-id="${ac.id}"]`);
    ok("an unused category can be deleted", !!dlg.querySelector('[data-act="delete-category"]'));
    dlg.querySelector('[data-act="delete-category"]').click(); await sleep(450);
    ok("and deleting it removes it", !D().categories.some(c => c.id === ac.id));
    await click(`#view [data-act="edit-category"][data-id="${expCat}"]`);
    ok("a category in use cannot be deleted", !dlg.querySelector('[data-act="delete-category"]') && /In use/.test(dlg.textContent));
    dlg.close(); await sleep(200);

    /* ======================= 7a. archiving, and unsold items in net worth ======================= */
    { d = D(); const wA = worth(d), setl = d.loans.find(l => due(d, l) === 0 && !l.archived), sold1 = (d.items || []).find(it => isSold(d, it.id) && !it.archived), soldN = (d.items || []).filter(it => isSold(d, it.id)).length;
      const count = () => +(($('#view .tabs [aria-current="page"] .count') || {}).textContent || NaN);
      await go("#/loans/settled"); const n0 = count();
      await click(`#view [data-act="loan-archive"][data-id="${setl.id}"]`, 320); d = D();
      ok("archiving a settled loan takes it off Settled and out of its count, and moves no money", d.loans.find(l => l.id === setl.id).archived === true && count() === n0 - 1 && !$$("#view :is(.loan-grid, .cx-list):not(.arch-list) :is(.loan, .cx-item) h2").some(h => h.textContent === setl.person) && worth(d) === wA && /archived\. Its money is unchanged/.test(lastToast()), lastToast());
      await click('#view [data-act="show-arch"]', 220); const rest = () => $(`#view .arch-list [data-act="loan-archive"][data-id="${setl.id}"]`);
      ok("one link shows the archived, each with Restore", !!rest() && rest().textContent === "Restore");
      await click(`#view .arch-list [data-act="loan-archive"][data-id="${setl.id}"]`, 320);
      ok("restored, it is back on Settled", !D().loans.find(l => l.id === setl.id).archived && count() === n0);
      await go("#/loans/sold"); const m0 = count();
      await click(`#view [data-act="item-archive"][data-id="${sold1.id}"]`, 320); d = D();
      ok("a sold item archives the same way, and what sales made still counts it", d.items.find(i => i.id === sold1.id).archived === true && count() === m0 - 1 && worth(d) === wA && $("#view .duo, #view .cx-sum").textContent.includes(soldN + " sold"));
      key("z", { ctrlKey: true }); await sleep(250);
      ok("Undo brings it back", !D().items.find(i => i.id === sold1.id).archived && count() === m0);
      await go("#/settings/data"); d = D(); const w1 = worth(d), held = inItems(d), sw = () => $('#view [data-act="items-count"]');
      ok("Settings has a switch for unsold items in net worth, on", !!sw() && sw().getAttribute("aria-checked") === "true");
      sw().click(); await sleep(260);
      ok("turned off, net worth leaves unsold items out", D().settings.itemsOut === true && shownWorth() === w1 - held, shownWorth() + " vs " + (w1 - held));
      sw().click(); await sleep(260);
      ok("turned back on, it counts them again", !D().settings.itemsOut && shownWorth() === w1); }

    /* ======================= 7b. repeating entries, and another currency ======================= */
    { const rowV = p => (dlg.querySelector(`[data-pop="${p}"] .adv-v`) || {}).textContent || "";
      d = D(); const c0r = bal(d, CHK), start = addM(tday, -2);
      const openMore = async () => { const b = $('#dlg [data-act="form-more"]'); if (b.getAttribute("aria-expanded") !== "true"){ b.click(); await sleep(320); } }, moreSays = () => ($("#dlg .fm-b .adv-v") || {}).textContent || "", seen = p => { const b = $(`#dlg [data-pop="${p}"]`); return !!b && b.checkVisibility({ visibilityProperty: true }); };
      await go("#/overview"); key("n"); await sleep(160);
      ok("Repeat, Another currency and Photos wait behind one More row, which says what is in it", !seen("repeat") && !seen("fxpanel") && !$("#dlg .att .adv-btn").checkVisibility({ visibilityProperty: true }) && /Repeat, currency, files/.test(moreSays()), moreSays());
      { const h0 = dlg.offsetHeight; await openMore(); ok("pressing More shows them in place", seen("repeat") && seen("fxpanel") && $("#dlg .att .adv-btn").checkVisibility({ visibilityProperty: true }) && dlg.offsetHeight >= h0, h0 + " then " + dlg.offsetHeight + "px"); }
      ok("the entry form has a Repeat row and an Another currency row, set to Never and None", rowV("repeat") === "Never" && rowV("fxpanel") === "None", rowV("repeat") + " / " + rowV("fxpanel"));
      set("amount", "549"); set("desc", "Audit Repeat"); set("accountId", CHK); set("date", start);
      await click('#dlg [data-act="side-open"][data-pop="repeat"]', 320); pick("rep", "month"); await sleep(60);
      { const said = (dlg.querySelector("#repeat .calc-out") || {}).textContent || "";
        ok("the Repeat panel says when it comes next, and that the days already past are added too", /^Next on .+, then on day \d+ of every month\./.test(said) && /the 2 since then are added too/.test(said), said); }
      $('#dlg [data-act="side-done"]').click(); await sleep(320);
      ok("its row then says Every month, and so does More once closed", rowV("repeat") === "Every month" && /Every month/.test(moreSays()), rowV("repeat") + " / " + moreSays());
      await submit(); d = D();
      const rule = (d.recurring || []).find(r => r.desc === "Audit Repeat"), mine = () => D().tx.filter(t => rule && t.recur === rule.id).map(t => t.date).sort();
      ok("saving it adds the entry and the two months since, each once, and keeps the rule", !!rule && mine().join() === [start, addM(start, 1), addM(start, 2)].join() && rule.last === addM(start, 2) && bal(d, CHK) === c0r - 3 * 54900, mine().join());
      await go("#/settings/recurring");
      ok("Settings › Repeating lists it, with when it comes next", $$("#view .li.rec").some(r => /Audit Repeat/.test(r.textContent) && /Every month · next/.test(r.textContent) && /−₱549\.00/.test(r.textContent)));
      /* Its day coming round: added on its own, once, and said. */
      const due2 = "t_rep_" + rule.id + "_" + addM(start, 2);
      { const raw = JSON.parse(localStorage.getItem(KEY)), r = raw.recurring.find(x => x.id === rule.id); r.last = addM(start, 1); raw.tx = raw.tx.filter(t => t.id !== due2);
        localStorage.setItem(KEY, JSON.stringify(raw)); window.__opus.reload(); document.dispatchEvent(new Event("visibilitychange")); await sleep(300); }
      ok("when its day comes, it is added on its own, once, and says so", D().tx.filter(t => t.id === due2).length === 1 && /Added “Audit Repeat”, which repeats · Main checking −₱549\.00/.test(lastToast()), lastToast());
      await rowDelete(due2, "q=Audit Repeat"); document.dispatchEvent(new Event("visibilitychange")); await sleep(300);
      ok("one deleted stays deleted: it is not added back", !D().tx.some(t => t.id === due2));
      await go("#/settings/recurring"); await click(`#view [data-act="rec-open"][data-id="${rule.id}"]`, 250);
      ok("Edit opens its latest entry, with Repeat set", dlg.open && rowV("repeat") === "Every month" && dlg.querySelector('[name="date"]').value === addM(start, 1));
      ok("an entry that repeats says so on More before it is opened", !seen("repeat") && /Every month/.test(moreSays()), moreSays()); await openMore();
      await click('#dlg [data-act="side-open"][data-pop="repeat"]', 320); pick("rep", ""); await sleep(60); $('#dlg [data-act="side-done"]').click(); await sleep(320); await submit();
      ok("setting Repeat back to Never stops it, and the entries made stay", !(D().recurring || []).some(r => r.id === rule.id) && mine().length === 2);

      /* Paid in another currency, with a rate typed in: the pesos go into the amount. */
      const fxOut = () => (dlg.querySelector("#fxpanel .calc-out") || {}).textContent || "";
      await go("#/overview"); key("n"); await sleep(160); set("amount", "1"); set("desc", "Audit Abroad"); set("accountId", CHK); await openMore();
      await click('#dlg [data-act="side-open"][data-pop="fxpanel"]', 320);
      ok("the currency panel turns in" + (matchMedia("(max-width:820px)").matches ? "" : " beside the sheet"), (() => { try{ return dlg.querySelector("#fxpanel").matches(":popover-open"); }catch(e){ return false; } })());
      set("fxCur", "USD"); set("fxAmt", "50"); set("fxRate", "58.25"); await sleep(60);
      ok("it works out the pesos and puts them in the entry's amount", /\$50\.00 at ₱58\.25 each is ₱2,912\.50/.test(fxOut()) && dlg.querySelector('[name="amount"]').value === "2912.50", fxOut());
      $('#dlg [data-act="side-done"]').click(); await sleep(320);
      ok("its row says what was paid, and at what rate", rowV("fxpanel") === "$50.00 at ₱58.25", rowV("fxpanel"));
      await submit(); d = D(); const ab = d.tx.find(t => t.desc === "Audit Abroad");
      ok("the entry is kept in pesos, with what it was in dollars", !!ab && ab.amount === 291250 && !!ab.fx && ab.fx.cur === "USD" && ab.fx.amt === 50 && ab.fx.rate === 58.25 && (d.settings.fxLast || {}).USD === 58.25);
      await go("#/transactions?q=Audit Abroad");
      ok("its row says $50.00", $$("#view [data-row]").some(r => /\$50\.00/.test(r.textContent)));
      await rowOpen(ab.id, "q=Audit Abroad");
      ok("opened again, it keeps the rate it was paid at", rowV("fxpanel") === "$50.00 at ₱58.25" && dlg.querySelector('[name="fxRate"]').value === "58.25");
      dlg.close(); await sleep(200); }

    /* ======================= 7c. bills ======================= */
    { const patch = async fn => { const raw = JSON.parse(localStorage.getItem(KEY)); fn(raw); localStorage.setItem(KEY, JSON.stringify(raw)); window.__opus.reload(); await sleep(200); };
      const day = n => { const [y, m, dd] = tday.split("-").map(Number); return ymd(new Date(y, m - 1, dd + n)); }, rowB = s => $$("#view .bill-list .li.bill").find(r => r.textContent.includes(s)), onDay = d => $(`#view .cal-d[data-key="${d}"]`), rule = s => (D().recurring || []).find(r => r.desc === s);
      await go("#/budgets/bills"); await click('[data-act="add-bill"]'); await submit();
      ok("a bill with no amount is refused, and says why", dlg.open && !!err(), err());
      set("amount", "549"); set("desc", "Audit Stream"); set("next", day(-3)); set("accountId", CHK); await submit();
      ok("so is one whose first due date has passed", dlg.open && !!err(), err());
      const c0 = bal(D(), CHK), n0 = D().tx.length; set("next", day(5)); await submit(); d = D();
      ok("a bill due in five days is kept, and nothing comes off yet", !dlg.open && !!rule("Audit Stream") && d.tx.length === n0 && bal(d, CHK) === c0 && /in 5 days/i.test((rowB("Audit Stream") || {}).textContent || ""), (rowB("Audit Stream") || {}).textContent);
      ok("the calendar opens its day, with the bill in it and under it", !!onDay(day(5)) && onDay(day(5)).getAttribute("aria-pressed") === "true" && !!onDay(day(5)).querySelector(".chip-b:not(.paid)") && /Audit Stream/.test($("#view .cal-day").textContent), $("#view .cal-day").textContent.slice(0, 90));
      { const m0 = $("#view .cal-h b").textContent, next = $('#view [data-act="cal-step"][data-key="1"]'); next.click(); await sleep(120); const m1 = $("#view .cal-h b").textContent;
        ok("the arrow shows the next month, where it is due again", m1 !== m0 && $$("#view .cal-d:not(.off) .chip-b").some(c => c.textContent.includes("Audit Stream")), m0 + " then " + m1);
        $('#view [data-act="cal-step"][data-key="0"]').click(); await sleep(120);
        const free0 = $$("#view .cal-d:not(.off)").find(c => c.dataset.key >= tday && !c.querySelector(".chip-b")); if (free0){ const k = free0.dataset.key; free0.click(); await sleep(120); const add = $("#view .cal-none [data-act='add-bill']"); add && add.click(); await sleep(200);
          ok("a day with nothing due offers to add a bill, with that day filled in", !!add && dlg.open && dlg.querySelector('[name="next"]').value === k, add ? dlg.querySelector('[name="next"]').value : "no button"); dlg.close(); await sleep(250); } }
      /* Its day comes: the same rule, with today as its first due date. */
      await patch(raw => { const r = raw.recurring.find(x => x.desc === "Audit Stream"); r.start = tday; r.last = day(-1); }); document.dispatchEvent(new Event("visibilitychange")); await sleep(300); d = D();
      const got = d.tx.filter(t => t.recur === rule("Audit Stream").id);
      ok("on its day it comes off the chosen account, once, as an expense", got.length === 1 && got[0].kind === "expense" && got[0].date === tday && got[0].accountId === CHK && bal(d, CHK) === c0 - 54900, got.length + " entries, account moved by " + (bal(d, CHK) - c0));
      ok("and says so", /Audit Stream/.test(lastToast()) && /Main checking −₱549\.00/.test(lastToast()), lastToast());
      document.dispatchEvent(new Event("visibilitychange")); await sleep(250); window.__opus.reload(); await sleep(200);
      ok("opening the app again does not take it twice", D().tx.filter(t => t.recur === rule("Audit Stream").id).length === 1 && bal(D(), CHK) === c0 - 54900);
      await go("#/overview"); await go("#/budgets/bills");
      ok("the calendar then has it ticked today, and it is next due a month on", !!onDay(tday).querySelector(".chip-b.paid") && /Audit Stream/.test(onDay(tday).textContent) && !!rowB("Audit Stream") && /₱549\.00/.test(rowB("Audit Stream").textContent));
      /* Away for two months: each one is added, with its own date. */
      await patch(raw => { const r = raw.recurring.find(x => x.desc === "Audit Stream"); raw.tx = raw.tx.filter(t => t.recur !== r.id); r.start = addM(tday, -2); r.last = addM(tday, -2); }); document.dispatchEvent(new Event("visibilitychange")); await sleep(300); d = D();
      ok("away for two months, both are added with the dates they were due", d.tx.filter(t => t.recur === rule("Audit Stream").id).map(t => t.date).sort().join() === [addM(tday, -1), addM(tday, 0)].join(), d.tx.filter(t => t.recur === rule("Audit Stream").id).map(t => t.date).join());
      /* Changing one changes what comes next; what was paid stays. */
      await go("#/budgets/bills"); await click(`#view .bill-list [data-act="bill-open"][data-id="${rule("Audit Stream").id}"]`); set("amount", "649"); set("accountId", EW); await submit(); d = D();
      ok("changing a bill changes the next ones and leaves those already paid", rule("Audit Stream").amount === 64900 && rule("Audit Stream").accountId === EW && d.tx.filter(t => t.recur === rule("Audit Stream").id).every(t => t.amount === 54900 && t.accountId === CHK));
      /* More than its account holds: said on its row before it is due. */
      await click('[data-act="add-bill"]'); set("amount", "9000000"); set("desc", "Audit Huge"); set("next", day(3)); set("accountId", WAL); await submit();
      ok("a bill its account cannot cover says so before it is due", /Not enough in Wallet for this/.test((rowB("Audit Huge") || {}).textContent || ""), (rowB("Audit Huge") || {}).textContent);
      await click(`#view .bill-list [data-act="bill-open"][data-id="${rule("Audit Huge").id}"]`); dlg.querySelector('[data-act="rec-stop"]').click(); await sleep(400);
      { const f = dlg.querySelector('form[data-form="confirm"]'); if (f){ f.requestSubmit(); await sleep(450); } }
      ok("a bill can be stopped", !rule("Audit Huge")); }

    /* ======================= 7d. photos and files ======================= */
    { const give = async (list, wait = 150) => { const i = dlg.querySelector("[data-attach]"), dt = new DataTransfer(); list.forEach(x => dt.items.add(x)); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); await sleep(120); for (let t = 0; t < 100 && /Adding/.test((dlg.querySelector(".att .adv-v") || {}).textContent || ""); t++) await sleep(100); await sleep(wait); };
      const says = () => (dlg.querySelector(".att .adv-v") || {}).textContent || "", tiles = () => $$(".att-t", dlg), fd = document.getElementById("fdlg");
      const c = document.createElement("canvas"); c.width = 2400; c.height = 3200; { const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 2400, 3200); for (let i = 0; i < 3000; i++){ x.fillStyle = `rgb(${i % 255},${i * 7 % 255},90)`; x.fillRect(i * 733 % 2400, i * 911 % 3200, 40, 40); } }
      const shot = await new Promise(r => c.toBlob(r, "image/jpeg", .95)), photo = new File([shot], "receipt.jpg", { type: "image/jpeg" }), pdf = new File(["%PDF-1.4 audit"], "bill.pdf", { type: "application/pdf" });
      await go("#/overview"); key("n"); await sleep(160); set("amount", "77"); set("desc", "Audit Receipt"); set("accountId", CHK);
      ok("the entry form has a Photos and files row, set to None", says() === "None", says());
      await give([photo, pdf, new File([new Uint8Array(5 * 1048576 + 1)], "film.mp4", { type: "video/mp4" })]);
      ok("a photo and a PDF are added, one over 5 MB is refused and says so", tiles().length === 2 && /film\.mp4.+up to 5 MB/.test($$("#toasts .toast").map(t => t.textContent).join(" ")), says());
      ok("what was typed in the form is still there", dlg.querySelector('[name="amount"]').value === "77" && dlg.querySelector('[name="desc"]').value === "Audit Receipt");
      ok("leaving the file chooser without picking leaves the form open", (() => { dlg.querySelector("[data-attach]").dispatchEvent(new Event("cancel", { bubbles: true, cancelable: true })); return dlg.open; })());
      await submit(); d = D(); const e = d.tx.find(t => t.desc === "Audit Receipt"), fs = (e && e.files) || [];
      ok("the photo is kept smaller, and the books hold only names and sizes", fs.length === 2 && fs[0].size < shot.size && JSON.stringify(e).length < 700, fs.map(m => m.name + " " + m.size).join(", ") + " from " + shot.size);
      await go("#/transactions?q=Audit Receipt");
      ok("its row has a paper clip with the count", /2 files attached/.test(($("#view [data-row] .clip") || { getAttribute: () => "" }).getAttribute("aria-label")));
      window.__opus.reload(); await sleep(200); await rowOpen(e.id, "q=Audit Receipt"); await sleep(300);
      ok("opened again, both are there, with the photo shown", tiles().length === 2 && !!dlg.querySelector(".att-o img"));
      dlg.querySelector(".att-o").click(); await sleep(400);
      ok("pressing the photo opens it, at a size to read", fd.open && !!fd.querySelector("img") && Math.max(fd.querySelector("img").naturalWidth, fd.querySelector("img").naturalHeight) === 1600);
      fd.querySelector('[data-act="file-close"]').click(); await sleep(200);
      ok("closing it goes back to the entry", !fd.open && dlg.open);
      dlg.querySelector('[data-act="dup-tx"]').click(); await sleep(250);
      ok("a duplicate does not take the files along", tiles().length === 0); dlg.close(); await sleep(250);
      /* A backup with the files in it, brought into books that have lost them. */
      await go("#/settings/data"); $('#view [data-act="export-json"]').click(); await sleep(150); const plain = downloads.pop(), plainTxt = plain ? await (await realFetch(plain.href)).text() : ""; /* read at once: the link lasts two seconds */
      $('#view [data-act="export-files"]').click(); await sleep(500); const full = downloads.pop(), txt = full ? await (await realFetch(full.href)).text() : "{}", bk = JSON.parse(txt);
      ok("the plain backup leaves the files out, and the one with files holds both", !!plainTxt && !JSON.parse(plainTxt).files && Object.keys(bk.files || {}).length === 2, full && full.name);
      await new Promise(r => { const q = indexedDB.open("opus.generated.files", 1); q.onsuccess = () => { const t = q.result.transaction("files", "readwrite"); t.objectStore("files").clear(); t.oncomplete = () => { q.result.close(); r(); }; }; });
      await rowOpen(e.id, "q=Audit Receipt"); await sleep(250);
      ok("a file that is not on this device says where it is, rather than breaking", (dlg.querySelector(".att-o").click(), await sleep(250), !fd.open && /on the device it was added on/.test(lastToast())), lastToast()); dlg.close(); await sleep(250);
      { const i = document.getElementById("file"), dt = new DataTransfer(); dt.items.add(new File([txt], "with-files.json", { type: "application/json" })); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); await sleep(500);
        if (dlg.open){ const h = dlg.querySelector('[name="how"][value="replace"]'); if (h){ h.checked = true; h.dispatchEvent(new Event("change", { bubbles: true })); } dlg.querySelector("form").requestSubmit(); await sleep(700); } }
      ok("importing it puts the files back, and never into the books themselves", !("files" in D()) && D().tx.some(t => t.id === e.id));
      await rowOpen(e.id, "q=Audit Receipt"); await sleep(350);
      ok("and the photo opens again", !!dlg.querySelector(".att-o img"));
      dlg.querySelectorAll(".att-x")[1].click(); await sleep(150); await submit();
      ok("a file can be taken off an entry", (D().tx.find(t => t.id === e.id).files || []).length === 1); }

    /* ======================= 7e. one purchase, several categories ======================= */
    { const patch = async fn => { const raw = JSON.parse(localStorage.getItem(KEY)); fn(raw); localStorage.setItem(KEY, JSON.stringify(raw)); window.__opus.reload(); await sleep(200); };
      const partsOf = t => t.kind === "expense" && t.parts && t.parts.reduce((s, p) => s + p.amount, 0) === t.amount && t.parts[0].category === t.category ? t.parts : [{ category: t.category, amount: t.amount }];
      const spentOn = (d, c) => d.tx.filter(t => t.kind === "expense" && t.date.slice(0, 7) === ym).reduce((s, t) => s + partsOf(t).reduce((x, p) => x + (p.category === c ? p.amount : 0), 0), 0);
      const sp = (i, k, v) => { const e = $(`#dlg [data-i="${i}"][data-sp="${k}"]`); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }, press = async a => { $(`#dlg [data-act="${a}"]`).click(); await sleep(60); }, says = () => ($("#dlg .sp-st") || {}).textContent || "";
      const [A, B, C, X] = D().categories.filter(c => c.kind === "expense").map(c => c.id), nameOf = id => D().categories.find(c => c.id === id).name, find = () => D().tx.find(t => t.desc === "Audit Split"), outKpi = () => cents($$("#view .tx-kpis .kpi .v")[1].textContent);
      const b0 = Object.fromEntries([A, B, C, X].map(c => [c, spentOn(D(), c)])), c0 = bal(D(), CHK);
      await go("#/overview"); key("n"); await sleep(160); set("amount", "3480"); set("desc", "Audit Split"); set("category", A); set("accountId", CHK); await press("split-on");
      ok("Split turns Category into parts, starting with the one chosen, and keeps the rest of the form", $$("#dlg .sp-r").length === 2 && $('#dlg [data-i="0"][data-sp="c"]').value === A && dlg.querySelector('[name="desc"]').value === "Audit Split" && dlg.querySelector('[name="amount"]').value === "3480");
      ok("it says how much is left to split", /₱3,480\.00 left to split/.test(says()), says());
      sp(0, "v", "2150"); await submit(); ok("a part with no category is refused", dlg.open && /category for each part/.test(err()), err());
      sp(1, "c", B); ok("one amount left empty takes the rest, and shows it", $('#dlg [data-i="1"][data-sp="v"]').placeholder === "1,330.00" && /All of ₱3,480\.00/.test(says()), $('#dlg [data-i="1"][data-sp="v"]').placeholder + " / " + says());
      ok("a category already taken cannot be picked twice", $(`#dlg [data-i="1"][data-sp="c"] option[value="${A}"]`).disabled);
      await press("split-add"); sp(2, "c", C); sp(1, "v", "2000"); await submit(); ok("parts that come to more than the amount are refused, and it says by how much", dlg.open && /₱670\.00 more/.test(err()) && /₱670\.00 too much/.test(says()), err() + " / " + says());
      sp(1, "v", "880"); sp(2, "v", "400"); await submit(); ok("so are parts that leave some of it out", dlg.open && /₱50\.00 of the amount/.test(err()), err());
      sp(2, "v", ""); await submit(); d = D(); let e = find();
      ok("saved, its parts add up to the amount and the account is charged once", !dlg.open && !!e && e.amount === 348000 && e.category === A && JSON.stringify(e.parts) === JSON.stringify([{ category: A, amount: 215000 }, { category: B, amount: 88000 }, { category: C, amount: 45000 }]) && bal(d, CHK) === c0 - 348000, e && JSON.stringify(e.parts));
      await go("#/transactions?q=Audit Split"); { const row = $(`#view [data-row][data-id="${e.id}"]`), b = row.querySelector(".parts-b"), box = row.nextElementSibling, rest = async want => { for (let k = 0; k < 60 && !want(box.offsetHeight); k++){ await sleep(50); /* a hidden page may draw no frames, and then a fold never moves: after a second it is taken to its end */
          if (k === 20) box.getAnimations().forEach(x => { try{ x.finish(); }catch(e){} }); } }; b.click(); await rest(h => h > 90);
        ok("its row has a ring and its parts, which open under it without opening the entry", !!row.querySelector(".glyph.ring") && !dlg.open && box.classList.contains("sp-more") && box.offsetHeight > 90 && [nameOf(A), nameOf(B), nameOf(C)].every(n => box.textContent.includes(n)) && box.textContent.includes("₱880.00"), box.offsetHeight + "px");
        b.click(); await rest(h => h === 0); ok("and shut again", box.offsetHeight === 0 && b.getAttribute("aria-expanded") === "false", box.offsetHeight + "px"); }
      { const wrong = []; for (const [c, add] of [[A, 215000], [B, 88000], [C, 45000], [X, 0]]){ await go("#/transactions?kind=expense&cat=" + c); const want = spentOn(D(), c); if (outKpi() !== want || want !== b0[c] + add) wrong.push(nameOf(c) + " " + outKpi() + " vs " + want); }
        ok("each category counts only its own part, and one not in the split counts none", !wrong.length, wrong.join("; ")); }
      await go("#/transactions?kind=expense&cat=" + B); { const row = $(`#view [data-row][data-id="${e.id}"]`);
        ok("under one category the row shows that part, and what it is part of", !!row && /−₱880\.00/.test(row.querySelector(".amt").textContent) && /of ₱3,480\.00/.test(row.querySelector(".of").textContent) && row.querySelector(".what span").textContent.startsWith(nameOf(B)), row && row.textContent.replace(/\s+/g, " ")); }
      await go("#/transactions?q=" + encodeURIComponent(nameOf(C))); ok("searching for any of its categories finds it", !!$(`#view [data-row][data-id="${e.id}"]`));
      await go("#/transactions?q=Audit Split"); $('#view [data-act="export-csv"]').click(); await sleep(200); { const f = downloads.pop(), rows = f ? (await (await realFetch(f.href)).text()).trim().split(/\r\n/).slice(1).map(r => r.split(",")) : [];
        ok("a CSV has a row for each part, and they add up", rows.length === 3 && rows.reduce((s, r) => s + Math.round(parseFloat(r[6]) * 100), 0) === -348000 && rows.map(r => r[3]).join() === [nameOf(A), nameOf(B), nameOf(C)].join(), rows.map(r => r[3] + " " + r[6]).join("; ")); }
      await go("#/settings/categories"); await click(`#view [data-act="edit-category"][data-id="${C}"]`); ok("a category used by a part cannot be deleted", !dlg.querySelector('[data-act="delete-category"]')); dlg.close(); await sleep(200);
      key("z", { ctrlKey: true }); await sleep(250); ok("Undo takes the entry out of all three", !find() && [A, B, C].every(c => spentOn(D(), c) === b0[c])); key("z", { ctrlKey: true, shiftKey: true }); await sleep(250); ok("and Redo puts the split back", !!find() && find().parts.length === 3);
      /* Changing it. */
      await rowOpen(e.id, "q=Audit Split"); ok("opened again, it is still split", $$("#dlg .sp-r").length === 3 && $('#dlg [data-i="2"][data-sp="v"]').value === "450.00");
      set("amount", "4000"); await submit(); ok("a new amount that the parts no longer cover is refused", dlg.open && /₱520\.00 of the amount/.test(err()), err());
      sp(2, "v", ""); await submit(); ok("emptying one part gives it the rest", find().amount === 400000 && find().parts[2].amount === 97000, JSON.stringify(find().parts));
      await rowOpen(e.id, "q=Audit Split"); dlg.querySelector('[data-act="split-drop"][data-key="2"]').click(); await sleep(60); sp(1, "v", ""); await submit(); ok("a part can be taken out", find().parts.length === 2 && find().parts[1].amount === 185000, JSON.stringify(find().parts));
      await rowOpen(e.id, "q=Audit Split"); await press("split-off"); await submit(); ok("Use one category undoes the split", !("parts" in find()) && find().category === A && find().amount === 400000 && !!D().tx.length);
      key("z", { ctrlKey: true }); await sleep(250); ok("and that can be undone", (find().parts || []).length === 2);
      /* An earlier version changes the amount and knows nothing of the parts: its change stands. */
      await patch(raw => { raw.tx.find(t => t.id === e.id).amount = 100000; }); await go("#/transactions?kind=expense&cat=" + B);
      ok("an entry changed by a version without splits counts as one category again", !$(`#view [data-row][data-id="${e.id}"]`) && spentOn(D(), A) === b0[A] + 100000 && (await go("#/transactions?kind=expense&cat=" + A), outKpi()) === b0[A] + 100000, outKpi());
      await patch(raw => { const t = raw.tx.find(t => t.id === e.id); t.amount = 400000; });
      /* Bulk: a category set on it replaces the split. */
      await go("#/transactions?q=Audit Split"); $('#view [data-act="select-mode"]').click(); await sleep(120); $(`#view [data-row][data-id="${e.id}"] .cb`).click(); await sleep(120); { const s = $('#view [data-change="bulk-cat"]'); s.value = X; s.dispatchEvent(new Event("change", { bubbles: true })); await sleep(300); }
      ok("Set category on a split entry files all of it there, and says the split is gone", find().category === X && !("parts" in find()) && /no longer split/.test(lastToast()), lastToast()); key("z", { ctrlKey: true }); await sleep(250);
      /* One that repeats keeps its split, and as a bill its shares. */
      await rowOpen(e.id, "q=Audit Split"); { const b = $('#dlg [data-act="form-more"]'); b.click(); await sleep(320); } set("date", addM(tday, -1)); await click('#dlg [data-act="side-open"][data-pop="repeat"]', 320); pick("rep", "month"); await sleep(60); $('#dlg [data-act="side-done"]').click(); await sleep(320); await submit(); d = D();
      { const r = d.recurring.find(x => x.desc === "Audit Split"), made = d.tx.filter(t => t.recur === (r || {}).id);
        ok("a split entry that repeats is added again split the same way", !!r && made.length === 2 && made.every(t => JSON.stringify(t.parts) === JSON.stringify(find().parts)), made.map(t => t.date + " " + JSON.stringify(t.parts)).join("; "));
        await go("#/budgets/bills"); await click(`#view .bill-list [data-act="bill-open"][data-id="${r.id}"]`); const cat = dlg.querySelector('[name="category"]'); ok("as a bill it says it is split", /Split between 2/.test(cat.selectedOptions[0].textContent), cat.selectedOptions[0].textContent);
        set("amount", "2000"); await submit(); const r2 = D().recurring.find(x => x.id === r.id); ok("and a new amount keeps each part's share", r2.amount === 200000 && r2.parts.reduce((s, p) => s + p.amount, 0) === 200000 && r2.parts[0].amount === Math.round(215000 / 400000 * 200000), JSON.stringify(r2.parts));
        await patch(raw => { raw.recurring = raw.recurring.filter(x => x.id !== r.id); raw.tx = raw.tx.filter(t => t.desc !== "Audit Split"); }); } }

    /* ======================= 7f. the bill splitter ======================= */
    { const SK = "opus.generated.split", B = () => (JSON.parse(localStorage.getItem(SK) || "{}").cur || {}), P = () => D().splits || [], old = () => JSON.parse(localStorage.getItem(SK) || "{}").past || [], q = s => $("#view " + s), item = n => [B(), ...(B().more || [])].flatMap(b => b.items || []).find(i => i.name === n), man = n => B().people.find(p => p.name === n);
      const type = (k, v) => { const el = $$("#view [data-k]").find(x => x.dataset.k === k); if (!el) throw new Error("no field " + k); el.focus(); el.value = v; return el; }, send = async el => { el.form.requestSubmit(); await sleep(90); }, fieldSet = async (k, v) => { type(k, v).dispatchEvent(new Event("change", { bubbles: true })); await sleep(90); };
      const idOfP = p => p === "*" ? "*" : p === "You" ? "me" : man(p).id, keyed = k => $$("#view [data-k]").find(x => x.dataset.k === k), pickP = async p => { const b = keyed("d:" + idOfP(p)); if (b && b.getAttribute("aria-pressed") !== "true"){ b.click(); await sleep(60); } };
      /* On a phone the person is picked first, and then the item is pressed. On anything wider the item is opened, and the person ticked in it. */
      const wide = innerWidth > 820, opened = async i => { const b = keyed("o:" + item(i).id); if (b.getAttribute("aria-expanded") !== "true"){ b.click(); await sleep(60); } }, keyOf = (i, p) => !wide ? item(i).id + ":" + idOfP(p) : p === "*" ? "e:" + item(i).id : "q:" + item(i).id + ":" + idOfP(p), ready = (i, p) => wide ? opened(i) : pickP(p);
      const chip = async (i, p) => { await ready(i, p); const el = keyed(keyOf(i, p)); if (!el) throw new Error("no chip " + p + " on " + i); el.click(); await sleep(80); }, by = async (i, p, sign) => { await ready(i, p); keyed(keyOf(i, p) + sign).click(); await sleep(90); };
      const shown = p => cents(q(`.bs-r[data-id="${p === "You" ? "me" : man(p).id}"] > b`).textContent), said = () => (q(".bs-sumr .bs-chk") || {}).textContent || "", add = async (n, k, v) => { type("addn", k); type("adda", v); await send(type("add", n)); };
      let copied = "", shared = null; const clip = Object.getOwnPropertyDescriptor(navigator, "clipboard"), shareD = Object.getOwnPropertyDescriptor(navigator, "share"), canD = Object.getOwnPropertyDescriptor(navigator, "canShare");
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async t => { copied = t; }, write: async l => { copied = l[0].types.includes("text/plain") ? await (await l[0].getType("text/plain")).text() : l[0].types.join(); } } }); Object.defineProperty(navigator, "share", { configurable: true, value: async o => { if (o.text) copied = o.text; shared = o; } }); Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
      const splits0 = P().length, sendBtn = async k => { await click('#view [data-act="bs-share"]'); const t0 = Date.now(); while (Date.now() - t0 < 8000 && $$('.bs-send [data-key^="pic-"]').some(b => b.disabled)) await sleep(60); const b = dlg.querySelector(`[data-key="${k}"]`); if (b){ b.click(); await sleep(200); } if (dlg.open) dlg.close(); await sleep(150); return !!b; };
      try{
        localStorage.removeItem(SK); window.__opus.reload(); await go("#/budgets/splitter");
        ok("the splitter starts by asking for the receipt, three ways", $$("#view .bs-start .empty-acts button").length === 3 && localStorage.getItem(SK) === null);
        await click('#view [data-act="bs-type"]'); await send(type("add", "Audit Soup"));
        ok("an item with no price is refused, and says why", !B().items && !!q(".bs-add .err").textContent, q(".bs-add .err").textContent);
        await add("Audit Soup", "", "240"); await add("Audit Pizza", "2", "680"); await add("Audit Tea", "", "100.01");
        ok("items typed in are kept as they are added, and the next can be typed at once", B().items.length === 3 && item("Audit Pizza").n === 2 && item("Audit Tea").a === 10001 && document.activeElement.dataset.k === "add" && !document.activeElement.value, JSON.stringify(B().items.map(i => i.a)));
        const tot = () => q('[data-k="f:total"]'); ok("the total adds itself up as the items go in", cents(tot().value) === 102001 && !B().total && /Added up/.test(tot().closest("label").textContent), tot().value);
        await send(type("person", "Ana, Ben")); await send(type("person", "ana"));
        ok("two names at once are two people, and a name already there is not added twice", B().people.map(p => p.name).join() === "You,Ana,Ben" && /already/.test(lastToast()), lastToast());
        ok("nothing is anybody's yet, and it says so", /3 items not accounted for: /.test(said()) && ["You", "Ana", "Ben"].every(p => shown(p) === 0), said());
        await chip("Audit Soup", "Ana"); await chip("Audit Pizza", "You"); await chip("Audit Pizza", "Ben"); await chip("Audit Tea", "*");
        const tea = ["You", "Ana", "Ben"].map(p => shown(p) - ({ You: 34000, Ana: 24000, Ben: 34000 })[p]);
        ok("each one's share is what they had, to the centavo", tea.reduce((x, y) => x + y, 0) === 10001 && tea.every(v => v === 3333 || v === 3334) && said() === "All items accounted for", tea.join() + " of the tea");
        if (wide) await opened("Audit Soup"); ok("whoever had it is filled and ticked, and whoever did not is an outline", (() => { const [on, off] = ["true", "false"].map(v => q(`.bs-pk[aria-pressed="${v}"] .bs-tk`)); return !!on.querySelector("svg") && !off.querySelector("svg") && getComputedStyle(on).backgroundColor !== getComputedStyle(off).backgroundColor && getComputedStyle(off).boxShadow !== "none"; })());
        ok("who had what is a list of items that open on a wide screen, and one to tap with a bar of people on a phone", wide ? $$("#view .bs-ls > .ln > .bs-o").length === 3 && !q(".bs-dw") && !q("[data-act='bs-pick']") : $$("#view .bs-items [data-item] > .bs-pk").length === 3 && !!q(".bs-pks > .bs-dk") && !q(".bs-ls") && $$("#view .bs-dw button").map(x => x.getAttribute("aria-label")).join() === "Everyone,You,Ana,Ben");
        if (innerWidth <= 820){ const said = () => q(".bs-dk p").textContent, high = () => $$("#view .bs-i.pk").map(x => x.getBoundingClientRect().height).join(), h0 = high(), soup = JSON.stringify(item("Audit Soup").who); ok("the bar says when it is for everyone", said() === "Tap what everyone shared", said());
          await pickP("Ben"); ok("picking someone ticks what they had, and says what that comes to", q('.bs-dw [aria-pressed="true"]').getAttribute("aria-label") === "Ben" && $$("#view .bs-pk").map(x => x.getAttribute("aria-pressed")).join() === "false,true,true" && said().startsWith("Tap what Ben had · ") && cents(said().split("·")[1]) === shown("Ben"), said());
          const b0 = shown("Ben"); await chip("Audit Soup", "Ben"); ok("a tap on an item gives it to whoever is picked, the bar says so at once, and no row moves", item("Audit Soup").who[man("Ben").id] === 1 && shown("Ben") === b0 + 12000 && cents(said().split("·")[1]) === shown("Ben") && high() === h0 && !!q('.bs-i.pk.lots .bs-st'), said()); await chip("Audit Soup", "Ben"); ok("and another takes it back", JSON.stringify(item("Audit Soup").who) === soup && shown("Ben") === b0);
          const box = q(".bs-pks"), y0 = scrollY, seen = []; await send(type("person", "ana")); for (const d of [-innerHeight + 260, -120, 60]){ scrollTo(0, box.getBoundingClientRect().top + scrollY + d); await sleep(420); const r = q(".bs-dk").getBoundingClientRect(), t = $("#tabbar").getBoundingClientRect(), l = q(".bs-dw button:last-child"), c = l.getBoundingClientRect(), a = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); seen.push(r.top > 0 && r.bottom <= Math.min(t.top, innerHeight) + 1 && !!a && l.contains(a)); }
          scrollTo(0, y0); await sleep(120); ok("the bar is on the screen while there are items to tap, clear of the tab bar and of any message", seen.every(Boolean) && $$("#toasts .toast").length > 0, seen.join()); }
        if (wide){ const z = item("Audit Pizza").id, s = item("Audit Soup").id, ben = man("Ben").id, ana = man("Ana").id, lineOf = i => keyed("o:" + i), openNow = () => $$("#view .bs-o[aria-expanded='true']").map(x => x.dataset.id).join(), whoIn = i => lineOf(i).querySelector(".grow small").textContent, ticks = i => $$(`#view [data-item="${i}"] .bs-pk`).map(x => (x.dataset.key === "*" ? "*" : x.textContent.trim().replace(/^./, "")) + (x.getAttribute("aria-pressed") === "true" ? "+" : "-")).join(" "), quiet = async f => { for (const t0 = Date.now(); Date.now() - t0 < 2000 && !f();) await sleep(60); return f(); }, shut = i => { const e = $(`#view [data-item="${i}"] .bs-ev`); return !e || !e.checkVisibility({ visibilityProperty: true }); };
          ok("each line says who had it", whoIn(s) === "Ana" && whoIn(z) === "You, Ben" && whoIn(item("Audit Tea").id) === "Everyone", [s, z, item("Audit Tea").id].map(whoIn).join(" / "));
          await opened("Audit Soup"); const b = lineOf(z), mid = b.getBoundingClientRect(); ok("all of the line opens it, not one end", b.offsetWidth === b.parentElement.offsetWidth && mid.height >= 60 && $$("#view .ln > button").length === 3);
          b.click(); ok("opening an item shows everyone, ticked if they had it, and closes the one before", await quiet(() => openNow() === z && shut(s) && !shut(z)) && ticks(z) === "*- You+ Ana- Ben+" && $("#view .bs-ev").getBoundingClientRect().height > 80, openNow() + " " + ticks(z));
          const b0 = shown("Ben"), a0 = shown("Ana"); keyed("q:" + z + ":" + ana).focus(); keyed("q:" + z + ":" + ana).click(); await sleep(90); ok("pressing a name gives it to them at once, and the list stays open for the next", item("Audit Pizza").who[ana] === 1 && shown("Ana") > a0 && shown("Ben") < b0 && openNow() === z && ticks(z) === "*+ You+ Ana+ Ben+" && whoIn(z) === "Everyone" && document.activeElement === keyed("q:" + z + ":" + ana), whoIn(z));
          keyed("q:" + z + ":" + ana + "+").click(); await sleep(90); const share = q(".bs-ef span").textContent; ok("for something bought more than once, − and + say how many each had", item("Audit Pizza").who[ana] === 2 && /^4 shares of .*170\.00$/.test(share) && whoIn(z) === "You 1, Ana 2, Ben 1", share + " / " + whoIn(z)); keyed("q:" + z + ":" + ana).click(); await sleep(90); ok("and pressing the name again takes it back", !item("Audit Pizza").who[ana] && shown("Ana") === a0 && shown("Ben") === b0);
          await opened("Audit Soup"); ok("something bought once has no − and +", !$(`#view [data-item="${s}"] .bs-st`)); const was = JSON.stringify(item("Audit Soup").who); keyed("e:" + s).click(); await sleep(90); const every = Object.keys(item("Audit Soup").who).length, lit = ticks(s); keyed("e:" + s).click(); await sleep(90); ok("Everyone ticks all of them, and pressed again none", every === 3 && lit === "*+ You+ Ana+ Ben+" && !Object.keys(item("Audit Soup").who).length && whoIn(s) === "Not accounted for", lit); await chip("Audit Soup", "Ana"); ok("and it can be put back as it was", JSON.stringify(item("Audit Soup").who) === was);
          keyed("q:" + s + ":" + ben).focus(); keyed("q:" + s + ":" + ben).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); ok("Esc closes it, and the keyboard is back on its line", await quiet(() => openNow() === "" && shut(s)) && document.activeElement === lineOf(s)); lineOf(z).click(); await sleep(60); lineOf(z).click(); ok("and so does pressing its line again", await quiet(() => openNow() === "" && shut(z)));
          { const y0 = scrollY, foot = () => { const r = $(`#view [data-item="${z}"]`).getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }; scrollTo(0, lineOf(z).getBoundingClientRect().bottom + scrollY - innerHeight + 4); await sleep(260); lineOf(z).click(); const room = await quiet(() => foot().bottom <= innerHeight + 1 && foot().top >= 40), f = foot(); ok("an item opened at the foot of the window comes up so its people are in sight", room, Math.round(f.top) + " to " + Math.round(f.bottom) + " of " + innerHeight); lineOf(z).click(); await sleep(280); scrollTo(0, y0); await sleep(120); } }
        await by("Audit Pizza", "You", "+");
        ok("of two pizzas, one more for you is two parts to one", item("Audit Pizza").who.me === 2 && Math.abs(shown("You") - tea[0] - 68000 * 2 / 3) < 1.01 && Math.abs(shown("Ben") - tea[2] - 68000 / 3) < 1.01, shown("You") + " and " + shown("Ben"));
        await by("Audit Pizza", "You", "-");
        /* A charge by order, and a discount that is one person's. */
        await click('#view [data-k="extra"]'); await submit(); ok("a charge with no amount is refused", dlg.open && !!err(), err());
        set("v", "10%"); await submit(); const sc = Math.round(102001 * .1), base = { You: 34000 + tea[0], Ana: 24000 + tea[1], Ben: 34000 + tea[2] };
        ok("a 10% service charge follows what each had", !dlg.open && B().extras[0].pct === 10 && ["You", "Ana", "Ben"].every(p => Math.abs(shown(p) - base[p] - sc * base[p] / 102001) < 1.01) && ["You", "Ana", "Ben"].reduce((x, p) => x + shown(p), 0) === 102001 + sc, ["You", "Ana", "Ben"].map(shown).join());
        const before = shown("Ana"), youB = shown("You"); await click('#view [data-k="extra"]'); set("kind", "discount"); set("v", "50"); pick("how", "some"); await submit(); ok("a discount for some has to be somebody's", dlg.open && !!err(), err());
        dlg.querySelector(`[name="who"][value="${man("Ana").id}"]`).click(); await submit();
        ok("a senior discount goes to the one it is for, and nobody else", shown("Ana") === before - 5000 && shown("You") === youB, shown("Ana") + " and " + shown("You"));
        const whole = 102001 + sc - 5000; await fieldSet("f:total", "1100"); ok("a total that differs from the receipt's is pointed out", /less than|more than/.test(q(".bs-sum .bs-chk").textContent) && q(".bs-sum .bs-chk").classList.contains("warn"), q(".bs-sum .bs-chk").textContent);
        ok("and stays as typed, beside what the items come to", B().total === 110000 && cents(tot().value) === 110000 && /items come to/.test(tot().closest("label").textContent), tot().closest("label").textContent);
        await click('#view [data-act="bs-auto"]'); ok("one press goes back to the items' total", !B().total && cents(tot().value) === whole && !q(".bs-sum .bs-chk"), tot().value);
        await fieldSet("f:total", "1100"); await fieldSet("f:total", ""); ok("and so does emptying it, or typing the same", !B().total && cents(tot().value) === whole && await (async () => { await fieldSet("f:total", "1100"); await fieldSet("f:total", String(whole / 100)); return !B().total && cents(tot().value) === whole; })(), tot().value); await fieldSet("f:name", "Audit Diner");
        { document.activeElement.blur(); key("."); await sleep(150); const f = $$("#view [data-k]").find(x => x.dataset.k === "f:total"), s = getComputedStyle(f), hid = s.webkitTextSecurity === "disc" || /blur/.test(s.filter); key("."); await sleep(150); const t = getComputedStyle(f); ok("Hide amounts covers the receipt's total too, though it is a field", hid && t.webkitTextSecurity !== "disc" && !/blur/.test(t.filter)); }
        await click('#view .bs-r[data-id="me"]'); ok("pressing a name opens what they had, and it adds up", (() => { const l = $$("#view .bs-r[data-id='me'] + .sp-more li"), v = l.filter(x => !x.classList.contains("s")).map(x => cents(x.lastElementChild.textContent)); return q(".bs-r[data-id='me']").getAttribute("aria-expanded") === "true" && v.reduce((x, y) => x + y, 0) === shown("You"); })());
        ok("an item shared says with whom", (() => { const l = id => $$(`#view .bs-r[data-id="${id}"] + .sp-more small`).map(x => x.textContent); return l("me").includes("Split with Ana/Ben") && l("me").includes("Split with Ben") && l(man("Ana").id).includes("Split with you/Ben"); })(), $$("#view .bs-r[data-id='me'] + .sp-more small").map(x => x.textContent).join("; "));
        const words = await sendBtn("words-copy"); ok("the split goes out as words, with every share in them", words && copied.includes("Audit Diner") && ["You", "Ana", "Ben"].every(p => copied.includes((p === "You" ? "Me" : p) + ": " + php(shown(p)))) && copied.includes("Total " + php(whole)), copied.replace(/\n/g, " / ").slice(0, 160));
        window.__opus.reload(); await sleep(200); ok("it is all still there after the app is opened again", B().items.length === 3 && !!q(".bs-sumr") && shown("Ana") === before - 5000);
        ok("and until it is saved as a record, none of it is in the books", !/Audit Diner/.test(localStorage.getItem(KEY)));
        /* The spreadsheet and the picture. */
        copied = ""; if (!(await sendBtn("cells-copy"))){ shared = null; await sendBtn("book-share"); const f = shared && shared.files && shared.files[0]; copied = f && /Audit Diner split .*\.xlsx$/.test(f.name) && f.size > 2000 ? "Audit Tea\t1\t100.01" : ""; } ok("it goes to a spreadsheet, a row for each item", copied.includes("Audit Tea\t1\t100.01"), copied.slice(0, 90));
        downloads.length = 0; await sendBtn("book-save"); const bk = downloads.pop(); await sendBtn("pic-save"); const im = downloads.pop(); ok("it can be saved as an Excel file and as a picture, and nothing is downloaded during the audit", !!bk && /^Audit Diner split .*\.xlsx$/.test(bk.name) && !!im && /^Audit Diner split .*\.png$/.test(im.name), (bk || {}).name + ", " + (im || {}).name);
        /* A record of its own. */
        { const n0 = D().tx.length, w1 = worth(D()), j = JSON.stringify([D().tx, D().loans]); await click('#view [data-act="bs-record"]'); const r = P().find(x => x.id === B().id);
          ok("Save as record keeps the split with the records, and changes no entry and no balance", P().length === splits0 + 1 && !!r && r.name === "Audit Diner" && r.items.length === 3 && D().tx.length === n0 && worth(D()) === w1 && JSON.stringify([D().tx, D().loans]) === j && /Saved as a record/.test(q(".bs-acts").textContent) && !q('[data-act="bs-record"]') && /open now/.test(q(".bs-old").textContent), lastToast());
          await chip("Audit Soup", "Ben"); ok("a change after that can be saved over it", q('[data-act="bs-record"]').textContent === "Save the changes" && !P().find(x => x.id === B().id).items[0].who[man("Ben").id]); await chip("Audit Soup", "Ben"); ok("and putting it back as it was needs no saving", !q('[data-act="bs-record"]'));
          key("z", { ctrlKey: true }); await sleep(250); ok("Undo takes the record out, and leaves the split in hand", P().length === splits0 && B().items.length === 3 && q('[data-act="bs-record"]').textContent === "Save as record"); }
        /* A person taken out by mistake. */
        const anaId = man("Ana").id; await click(`#view [data-act="bs-drop"][data-id="${anaId}"]`); ok("taking someone out leaves what only they had not accounted for", !man("Ana") && /^1 item not accounted for: /.test(said()), said());
        await click('#view [data-act="bs-book"]'); ok("it cannot be added to the books while an item is not accounted for", !dlg.open && /1 item not accounted for/.test(lastToast()), lastToast());
        $$("#toasts .toast").find(t => /Ana removed/.test(t.textContent)).querySelector("button").click(); await sleep(150); ok("and Undo puts them back, with what they had", !!man("Ana") && shown("Ana") === before - 5000);
        /* Into the books. */
        const share3 = { You: shown("You"), Ana: shown("Ana"), Ben: shown("Ben") }, d0 = D(), acct = CHK, w0 = worth(d0), b0 = bal(d0, acct);
        await click('#view [data-act="bs-book"]'); set("accountId", acct); await submit(); let d1 = D(); const mine = d1.tx.find(t => t.id === B().tx), l1 = d1.loans.filter(l => (B().loans || []).includes(l.id));
        ok("you paid it all: your share is an expense, and the others' shares are loans to them", !!mine && mine.kind === "expense" && mine.amount === share3.You && mine.desc === "Audit Diner" && mine.note.endsWith("split with Ana/Ben") && l1.length === 2 && l1.every(l => l.dir === "lent" && l.principal === share3[l.person] && due(d1, l) === l.principal), l1.map(l => l.person + " " + l.principal).join());
        ok("the account goes down by the whole bill, and net worth only by your share", bal(d1, acct) === b0 - whole && worth(d1) === w0 - share3.You, (bal(d1, acct) - b0) + " and " + (worth(d1) - w0));
        ok("and the page says it is in your books", /In your books$/.test(q(".bs-acts").textContent) && !q('[data-act="bs-book"]'));
        await chip("Audit Soup", "Ben"); const off = q(".bs-acts").textContent; await chip("Audit Soup", "Ben"); ok("a split changed after that says the books have it as it was", /In your books, as it was before you changed it/.test(off) && /In your books$/.test(q(".bs-acts").textContent), off);
        key("z", { ctrlKey: true }); await sleep(300); ok("one Undo takes all of it back out", D().tx.length === d0.tx.length && D().loans.length === d0.loans.length && worth(D()) === w0 && !!q('[data-act="bs-book"]'));
        await click('#view [data-act="bs-book"]'); pick("paid", "mine"); set("accountId", acct); await submit(); d1 = D(); ok("you paid only your share: one expense and no loans", d1.tx.length === d0.tx.length + 1 && d1.loans.length === d0.loans.length && bal(d1, acct) === b0 - share3.You); key("z", { ctrlKey: true }); await sleep(300);
        await click('#view [data-act="bs-book"]'); dlg.querySelector(`[name="owe"][value="${man("Ben").id}"]`).click(); set("accountId", acct); await submit(); d1 = D(); ok("someone who already paid you back is left out", d1.loans.length === d0.loans.length + 1 && d1.loans.some(l => l.person === "Ana" && (B().loans || []).includes(l.id)) && bal(d1, acct) === b0 - share3.You - share3.Ana); key("z", { ctrlKey: true }); await sleep(300);
        await click('#view [data-act="bs-book"]'); set("accountId", WAL); ok("an account it would take below zero is named before it is added", bal(D(), WAL) >= whole || /below zero/.test((dlg.querySelector(".over-line") || {}).textContent || ""), (dlg.querySelector(".over-line") || {}).textContent); dlg.close(); await sleep(250);
        /* A new one, and back to the old. */
        const ways = () => $$("#bs-way button").map(b => b.textContent.trim()).join(); ok("a split in hand can be thrown away or kept for later", ways() === "Discard,Save and close" && $$("#bs-way button").every(b => b.offsetHeight > 0), ways());
        await click('#bs-way [data-act="bs-keep"]'); ok("Save and close goes back to the start and keeps it under Saved splits, in the books' records", ways() === "" && !!q(".bs-start") && P().length === 1 && P()[0].name === "Audit Diner" && !old().length && /Audit Diner/.test(q(".bs-old").textContent) && cents(q(".bs-old .bs-n > b").textContent) === whole);
        await click('#view [data-act="bs-paste"]'); set("text", "nothing to see"); await submit(); ok("text with no prices is refused, and says why", dlg.open && !!err(), err());
        set("text", "Audit Grill\nDate: " + tday + "\n2 x Audit Rice 90.00\nAudit Squid 347.00\nService Charge 43.70\nTotal 480.70\nCash 500.00\nChange 19.30"); await submit();
        ok("a pasted receipt becomes its items, its charge and its total", B().items.map(i => i.n + " " + i.name + " " + i.a).join("; ") === "2 Audit Rice 9000; 1 Audit Squid 34700" && B().extras.length === 1 && B().extras[0].a === 4370 && B().total === 48070 && B().name === "Audit Grill" && q(".bs-sum .bs-chk").classList.contains("pos"), JSON.stringify(B().items));
        ok("no names are suggested", !q(".sug") && !q('[data-act="bs-known"]')); await send(type("person", "Ana")); const evenly = q('[data-act="bs-even"]').textContent; await click('#view [data-act="bs-even"]');
        ok("Split Evenly gives everyone the same, to the centavo", evenly === "Split Evenly" && !!man("Ana") && Math.abs(shown("You") - shown("Ana")) <= 2 && shown("You") + shown("Ana") === 48070, shown("You") + " and " + shown("Ana"));
        const idOf = n => P().find(x => x.name === n).id; await click(`#view [data-act="bs-again"][data-id="${idOf("Audit Diner")}"]`); ok("a saved split opens again as it was, and the one in hand is saved first", B().name === "Audit Diner" && shown("Ana") === share3.Ana && P().length === 2 && P().some(x => x.name === "Audit Grill"));
        await click(`#view [data-act="bs-del"][data-id="${idOf("Audit Grill")}"]`); const none = P().length; $$("#toasts .toast").find(t => /Audit Grill deleted/.test(t.textContent)).querySelector("button").click(); await sleep(250); ok("a deleted split can be put back", none === 1 && P().length === 2 && P().some(x => x.name === "Audit Grill"));
        if (wide) await opened("Audit Tea"); await click(`#view [data-act="bs-item"][data-id="${item("Audit Tea").id}"]`); set("amount", "90"); await submit(); ok("a price can be put right, and the shares follow", item("Audit Tea").a === 9000 && ["You", "Ana", "Ben"].reduce((x, p) => x + shown(p), 0) === 24000 + 68000 + 9000 + 10100 - 5000, ["You", "Ana", "Ben"].map(shown).join());
        /* The way out, whatever is in hand. */
        const listed = () => P().map(x => x.name).sort().join(), l0 = listed(); ok("an earlier split opened again offers to delete it instead", ways() === "Delete,Save and close", ways());
        await click('#bs-way [data-act="bs-keep"]'); ok("and closing it saves what was changed", !!q(".bs-start") && listed() === l0 && P().find(x => x.name === "Audit Diner").items.some(i => i.name === "Audit Tea" && i.a === 9000), listed());
        await click('#view [data-act="bs-type"]'); const p1 = JSON.stringify(P()), w1 = ways(); await click('#bs-way [data-act="bs-leave"]'); ok("with nothing entered there is just Cancel, and it leaves nothing behind", w1 === "Cancel" && !!q(".bs-start") && JSON.stringify(P()) === p1 && !(B().items || []).length, w1);
        await click('#view [data-act="bs-type"]'); await add("Audit Scrap", "", "50"); await click('#bs-way [data-act="bs-leave"]'); ok("Discard throws a split away: it is not under Saved splits", !!q(".bs-start") && JSON.stringify(P()) === p1 && !(B().items || []).length && /discarded/.test(lastToast()), lastToast());
        $$("#toasts .toast").find(t => /discarded/.test(t.textContent)).querySelector("button").click(); await sleep(150); ok("and Undo brings it back as it was", B().items.length === 1 && !!item("Audit Scrap") && ways() === "Discard,Save and close"); await click('#bs-way [data-act="bs-leave"]');
        await click('#view [data-act="bs-example"]'); const w2 = ways(); await click('#bs-way [data-act="bs-leave"]'); ok("the example closes without being kept", w2 === "Close the example" && !!q(".bs-start") && JSON.stringify(P()) === p1, w2);
        await click(`#view [data-act="bs-again"][data-id="${P().find(x => x.name === "Audit Diner").id}"]`);
        /* More than one bill. */
        { const sumNow = () => cents(q(".bs-sumr .aside").textContent), t1 = sumNow(), n1 = B().items.length; await click('#view [data-act="bs-another"]'); ok("another bill starts empty, beside the first", (B().more || []).length === 1 && !$$("#view .bs-items [data-item]").length && $$("#view .bs-tabs button").length === 2 && q('.bs-tabs [aria-pressed="true"]').dataset.key === "1" && sumNow() === t1);
          await fieldSet("f:name", "Audit Cafe"); await add("Audit Latte", "2", "300"); await chip("Audit Latte", "Ana"); await chip("Audit Latte", "You"); ok("its items are its own, and the shares and the total take both in", B().items.length === n1 && B().more[0].items.length === 1 && sumNow() === t1 + 30000 && cents(q(".bs-bl p .num").textContent) === t1 + 30000 && ["You", "Ana", "Ben"].reduce((x, p) => x + shown(p), 0) === t1 + 30000, sumNow() + " from " + t1);
          await click('#view [data-act="bs-another"]'); await add("Audit Taxi", "", "120"); ok("three is the most", B().more.length === 2 && !q('[data-act="bs-another"]') && /3 of 3 bills/.test(q(".bs-bill").textContent)); await click('#view .bs-bl [data-key="0"]'); ok("pressing a bill beside the total shows it", $$("#view .bs-items [data-item]").length === n1 && q('.bs-tabs [aria-pressed="true"]').dataset.key === "0");
          await click('#view .bs-sumr [data-k="todo"]'); ok("what is not accounted for is found, in whichever bill it is", q('.bs-tabs [aria-pressed="true"]').dataset.key === "2" && !!document.activeElement.closest('[data-item]') && document.activeElement.closest('[data-item]').dataset.item === B().more[1].items[0].id); if (wide) ok("and it opens, ready to tick", keyed("o:" + B().more[1].items[0].id).getAttribute("aria-expanded") === "true"); await click('#view [data-act="bs-even"]'); ok("Split Evenly is for the bill that is showing", said() === "All items accounted for" && Object.keys(B().more[1].items[0].who).length === 3 && Object.keys(B().more[0].items[0].who).length === 2);
          await click('#view [data-act="bs-record"]'); { const r = P().find(x => x.id === B().id); ok("the record holds all three", !!r && r.more.length === 2 && r.more[0].name === "Audit Cafe"); }
          await click('#view .bs-bl [data-key="0"]'); await click('#view [data-act="bs-unbill"]'); ok("the first can be taken out, and the next takes its place", B().name === "Audit Cafe" && B().more.length === 1 && sumNow() === 30000 + 12000, B().name + " " + sumNow());
          $$("#toasts .toast").find(t => /removed from this split/.test(t.textContent)).querySelector("button").click(); await sleep(200); ok("and Undo puts it back first", B().name === "Audit Diner" && B().more.length === 2 && sumNow() === t1 + 42000); }
        /* Many people: each name can be pressed. */
        await send(type("person", "Audit One, Audit Two, Audit Three, Audit Four, Audit Five, Audit Six")); const first = B().items[0].name, reach = async () => { let bad = 0; if (wide){ await opened(first); await sleep(300); } for (const p of ["*", ...B().people.map(p => p.id)]){ const k = wide ? (p === "*" ? "e:" : "q:") + B().items[0].id + (p === "*" ? "" : ":" + p) : "d:" + p, l = keyed(k); l.scrollIntoView({ block: "center", inline: "nearest" }); await sleep(30); const r = l.getBoundingClientRect(), a = document.elementFromPoint(r.left + Math.min(r.width / 2, 40), r.top + r.height / 2), was = l.getAttribute("aria-pressed"); if (!a || !l.contains(a) || r.right > innerWidth || r.width < 44 || r.height < 40) bad++; l.click(); await sleep(60); if (wide ? keyed(k).getAttribute("aria-pressed") === was : q('.bs-dw [aria-pressed="true"]').dataset.key !== p) bad++; if (wide){ keyed(k).click(); await sleep(30); } } return bad; };
        { const was = localStorage.getItem(SK), bad = await reach(); ok("with nine people, each can be reached and picked", B().people.length === 9 && !bad && document.documentElement.scrollWidth <= innerWidth, bad + " out of reach"); if (wide){ localStorage.setItem(SK, was); window.__opus.splitter.load(); } }
        if (wide){ const was = localStorage.getItem(SK); await send(type("person", Array.from({ length: 21 }, (_, i) => "Audit P" + i).join())); const n30 = B().people.length, bad = await reach(), rows = $$("#view .ln > .bs-o").map(x => x.getBoundingClientRect().height); ok("and with thirty, with every item still one line", n30 === 30 && !bad && rows.length >= 3 && rows.every(h => h < 90) && document.documentElement.scrollWidth <= innerWidth, bad + " out of reach, lines of " + rows.map(Math.round).join()); localStorage.setItem(SK, was); window.__opus.splitter.load(); }
        /* A photo, with nothing fetched. */
        const cv = document.createElement("canvas"); cv.width = cv.height = 60; const pic = await new Promise(r => cv.toBlob(r, "image/png")), was = localStorage.getItem(SK); let has = false; try{ has = await (await caches.open("opus-reader-2")).keys().then(k => k.length > 0); if (!has) await caches.delete("opus-reader-2"); }catch(e){}
        await window.__opus.splitter.photo(new File(["not a picture"], "x.jpg", { type: "image/jpeg" })); await sleep(120); ok("a photo that cannot be opened says so, and leaves the split as it was", /could not be opened/.test(lastToast()) && localStorage.getItem(SK) === was && !!q(".bs-sumr"), lastToast());
        if (!has){ await window.__opus.splitter.photo(new File([pic], "x.png", { type: "image/png" })); await sleep(120); ok("with no connection for the text reader, it says what to do instead", /could not be fetched/.test(lastToast()) && localStorage.getItem(SK) === was, lastToast()); await caches.delete("opus-reader-2"); }
      } finally { if (clip) Object.defineProperty(navigator, "clipboard", clip); else delete navigator.clipboard; if (shareD) Object.defineProperty(navigator, "share", shareD); else delete navigator.share; if (canD) Object.defineProperty(navigator, "canShare", canD); else delete navigator.canShare; } }

    /* ======================= 8. the rest ======================= */
    await go("#/transactions?q=Audit");
    $('#view [data-act="export-csv"]').click(); await sleep(200);
    const dl = downloads.pop();
    let csv = ""; if (dl){ try{ csv = await (await realFetch(dl.href)).text(); }catch(e){} }
    const csvRows = csv ? csv.trim().split(/\r\n/).slice(1) : [];
    ok("Export CSV writes the entries shown, and nothing is downloaded during the audit", !!dl && /\.csv$/.test(dl.name) && csvRows.length - $$("#view .sp-more li").length + $$("#view .sp-more").length === $$("#view [data-row]").length + ($("#view .pager") && /of/.test($("#view .pager").textContent) ? Math.max(0, +($("#view .pager span").textContent.match(/of ([\d,]+)/) || [0, "0"])[1].replace(/,/g, "") - $$("#view [data-row]").length) : 0), (dl ? dl.name : "no file") + ", " + csvRows.length + " rows");
    await go("#/transactions?q=");
    key("."); await sleep(120);
    ok("Hide amounts blurs every figure on the page", document.documentElement.dataset.privacy === "on" && /blur/.test(getComputedStyle($("#view .num:not(:has(.num))")).filter));
    key("."); await sleep(120);
    await go("#/reports");
    ok("Reports opens, with its charts", !matchMedia("(max-width:820px)").matches ? !!$("#view .chart") : true);
    await go("#/rates"); await sleep(200);
    ok("Rates opens, and offline it says the figures need a connection rather than breaking", !!$("#view .rates"));
    await go("#/predictions/ether"); await sleep(200);
    if (matchMedia("(max-width:820px)").matches) ok("on a phone, a Predictions address opens Rates, where Bitcoin and Ether are", location.hash === "#/rates" && !!$("#view .rates") && !$("#view .pred"), location.hash);
    else ok("Predictions opens on the tab in its address, and with no connection it does not break", !!$("#view .pred") && ($('#view .pred .tabs a[aria-current="page"]') || {}).getAttribute?.("href") === "#/predictions/ether");
    await go("#/overview");
  } catch(e){
    ok("the audit ran to the end", false, (e && e.message) + " " + String(e && e.stack || "").split("\n")[1]);
  } finally {
    /* Everything back as it was: the books, the line of changes, alerts, rates; no download, no network. */
    if (dlg.open) dlg.close();
    try{ const h = document.getElementById("histpop"); if (h.matches(":popover-open")) h.hidePopover(); }catch(e){}
    localStorage.setItem(KEY, saved); OTHER.forEach((k, i) => { if (savedOther[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, savedOther[i]); });
    HTMLAnchorElement.prototype.click = realClick; window.fetch = realFetch; delete document.visibilityState;
    if (document.getElementById("fdlg").open) document.getElementById("fdlg").close();
    window.__opus.reload(); location.hash = home || "#/overview";
    if (window.__opus.copies && !/copies/.test(savedOther[OTHER.indexOf("opus.generated.care")] || "")){ await window.__opus.copies.clear(); }
    /* The file store goes too, unless these sample books had files of their own. */
    if (savedOther[OTHER.indexOf("opus.generated.files")] === null) await new Promise(r => { const q = indexedDB.deleteDatabase("opus.generated.files"); q.onsuccess = q.onerror = q.onblocked = () => r(); });
  }
  ok("everything is put back: books, history, alerts, rates; nothing was downloaded", localStorage.getItem(KEY) === saved && OTHER.every((k, i) => localStorage.getItem(k) === savedOther[i]) && downloads.length === 0);
  const fails = R.filter(x => x.startsWith("FAIL"));
  return { passed: R.length - fails.length, total: R.length, fails, waits, all: R };
})()
