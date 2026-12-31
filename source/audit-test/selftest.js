/* SELF-TEST for spendly.html.
 *
 * Drives the real dialogs and checks every figure against arithmetic done HERE,
 * from storage, with its own copy of the rules - never against a number read
 * back off the screen it is testing.
 *
 * Run it in the page's console, on SAMPLE data only:
 *
 *   await eval(await fetch("/source/audit-test/selftest.js", { cache: "reload" }).then(r => r.text()))
 *
 * It refuses to touch anything but sample books (Settings > Load sample), puts
 * everything back with undo, and never exports a file.
 */
(async function(){
  "use strict";
  const KEY = "opus.generated.v1", CARE = "opus.generated.care", care0 = localStorage.getItem(CARE);
  const D = () => JSON.parse(localStorage.getItem(KEY) || "{}");
  if (localStorage.getItem("opus.generated.sync")) return { refused: "Sync is connected on this device. Disconnect it first: this test adds and deletes entries, and they would reach your gist.", passed: 0, total: 0, fails: [] };
  if (!(D().meta && D().meta.sample)) return { refused: "These are not sample books. Load sample data first - this test adds, edits and deletes entries.", passed: 0, total: 0, fails: [] };

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  /* Nothing here may ask a live price: an answer still on its way when a later part puts its own prices in would be mixed with them. */
  const liveFetch = window.fetch;
  window.fetch = (u, o) => new URL(u && u.url || u, location.href).origin === location.origin ? liveFetch(u, o) : Promise.reject(new TypeError("the selftest sends nothing"));
  const R = []; const ok = (n, p, d) => R.push((p ? "PASS  " : "FAIL  ") + n + (d !== undefined ? "   (" + d + ")" : ""));
  const dlg = document.getElementById("dlg"), pal = document.getElementById("pal"), view = document.getElementById("view");
  const SIGN = { expense: -1, income: 1, lend: -1, lend_repay: 1, borrow: 1, borrow_repay: -1, buy: -1, item_cost: -1, sell: 1 };
  /* An item not yet sold counts at what it cost: what was paid, plus costs added. */
  const inItems = d => (d.items || []).reduce((s, it) => d.tx.some(t => t.itemId === it.id && t.kind === "sell") ? s
    : s + d.tx.filter(t => t.itemId === it.id && (t.kind === "buy" || t.kind === "item_cost")).reduce((x, t) => x + t.amount, 0), 0);
  const bal = (d, id) => d.tx.reduce((s, t) => s + (t.accountId === id ? (t.kind === "adjust" ? t.amount : t.kind === "transfer" ? -t.amount : (SIGN[t.kind] || 0) * t.amount) : 0)
    + (t.kind === "transfer" && t.toAccountId === id ? t.amount : 0), d.accounts.find(a => a.id === id).opening || 0);
  const worth = d => d.accounts.reduce((s, a) => s + bal(d, a.id), 0) + d.loans.reduce((s, l) => s + (l.dir === "lent" ? 1 : -1) *
    Math.max(0, l.principal - d.tx.filter(t => t.loanId === l.id && /_repay$/.test(t.kind)).reduce((x, t) => x + t.amount, 0)), 0) + inItems(d);
  const partsOf = t => t.parts && t.kind === "expense" && t.parts.reduce((s, p) => s + p.amount, 0) === t.amount && t.parts[0].category === t.category ? t.parts : [{ category: t.category, amount: t.amount }];
  const set = (name, v) => { const el = dlg.querySelector(`[name="${name}"]`); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  const pick = (name, v) => { const el = dlg.querySelector(`[name="${name}"][value="${v}"]`); el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); };
  const submit = async () => { dlg.querySelector("form").requestSubmit(); await sleep(60); };
  const err = () => (dlg.querySelector(".err") || {}).textContent || "";
  /* On a phone a loan or an item is a row whose buttons are tucked away until it is opened: open it first, as a person would. */
  const act = async sel => { const el = document.querySelector(sel), shut = el && el.closest(".cx-item:not(.open)");
    if (shut){ shut.querySelector(".cx-row").click(); await sleep(280); }
    el.click(); await sleep(60); };
  const key = (k, o = {}) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...o }));
  /* Entries only: a day heading is a row in the table but not an entry. */
  const rows = () => [...view.querySelectorAll("[data-row]")];
  const sortBy = async v => { const el = view.querySelector('[data-change="sort"]'); el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); await sleep(60); };
  const undoTo = async test => { let n = 0; while (n < 20 && !test()){ key("z", { ctrlKey: true }); await sleep(40); n++; } return n; };

  const d0 = D(), chk = d0.accounts[0].id, sav = d0.accounts[1].id, cash = d0.accounts[2].id, w0 = worth(d0), n0 = d0.tx.length;
  location.hash = "#/overview"; await sleep(150);

  /* ---- 1. the books ---- */
  ok("the net worth on screen is the one the books add up to", document.getElementById("side-nw").textContent.replace(/[^\d.]/g, "") === (w0 / 100).toFixed(2));
  { const mix = document.querySelector("#view .hero-mix"), inAcc = d0.accounts.reduce((s, a) => s + bal(d0, a.id), 0), shown = mix ? parseInt(mix.querySelector(".num").textContent.replace(/[^\d]/g, ""), 10) : NaN;
    ok("Overview shows what net worth is made of: what is in the accounts, and what is owed", !d0.loans.length || (!!mix && /in accounts/.test(mix.textContent) && shown === Math.floor(Math.abs(inAcc) / 100) && !!mix.querySelector(".info")), mix ? mix.textContent : "none"); }
  /* Interest, worked out here independently: each day from the start of the
     month (or the day the rate was set) is an entry of its own dated that day:
     the balance at the start of that day times rate / 365, less 20% tax. That
     balance holds the days before it, so it compounds daily. */
  { const ds = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
    const tday = ds(new Date()), ym = tday.slice(0, 7), ia = d0.accounts.find(a => a.rate > 0 && !a.archived);
    if (ia){ const mine = d0.tx.filter(t => t.auto === "interest" && t.accountId === ia.id && t.date.slice(0, 7) === ym), from = ia.interestFrom > ym + "-01" ? ia.interestFrom : ym + "-01";
      const at = date => d0.tx.reduce((s, t) => t.date > date || mine.includes(t) ? s : s + (t.accountId === ia.id ? (t.kind === "adjust" ? t.amount : t.kind === "transfer" ? -t.amount : (SIGN[t.kind] || 0) * t.amount) : 0) + (t.kind === "transfer" && t.toAccountId === ia.id ? t.amount : 0), ia.opening || 0);
      const yr = b => { b = Math.max(0, b); return ia.cap > 0 ? (Math.min(b, ia.cap) * ia.rate + Math.max(0, b - ia.cap) * (ia.rate2 || 0)) / 100 : b * ia.rate / 100; };
      let run = 0, n = 0; const bad = [];
      for (const x = new Date(from + "T00:00"); ds(x) <= tday; x.setDate(x.getDate() + 1)){ const p = new Date(x); p.setDate(p.getDate() - 1);
        const gross = Math.round(yr(at(ds(p)) + run) / 365), net = gross - Math.round(gross * .2), e = mine.find(t => t.date === ds(x));
        if (net > 0){ n++; run += net; if (!e || e.id !== "t_int_" + ia.id + "_" + ds(x) || e.amount !== net || e.gross !== gross || e.tax !== gross - net) bad.push(ds(x) + ": " + (e ? e.amount : "none") + " vs " + net); }
        else if (e) bad.push(ds(x) + ": an entry where nothing was earned"); }
      ok("an account with a rate earns interest every day, as an entry of its own dated that day, to the centavo, after 20% tax", !bad.length && mine.length === n, bad.slice(0, 3).join("; ") || n + " days"); } }
  if (!matchMedia("(max-width:820px)").matches){ const fb = document.querySelector(".fab").getBoundingClientRect();
    ok("New sits at the lower right of the screen", fb.width > 0 && innerWidth - fb.right < 60 && innerHeight - fb.bottom < 60 && !document.querySelector('.top [data-act="new-tx"]'), Math.round(innerWidth - fb.right) + "px, " + Math.round(innerHeight - fb.bottom) + "px"); }
  await act('.fab, #tabbar [data-act="new-tx"]');
  ok("New opens the transaction dialog", dlg.open && !!dlg.querySelector('[name="amount"]'));
  ok("a window with Cancel at its foot has no X at its head", !dlg.querySelector('.dlg-h [data-act="close"]') && !!dlg.querySelector('.dlg-f [data-act="close"]'));
  await submit();
  ok("an empty amount is refused, and says why", dlg.open && /greater than zero/.test(err()) && D().tx.length === n0, err());
  set("amount", "1,234.56"); set("desc", "Selftest expense"); set("accountId", chk); await submit();
  let d = D();
  ok("an expense is saved once, at the amount typed", d.tx.filter(t => t.desc === "Selftest expense").length === 1 && d.tx.find(t => t.desc === "Selftest expense").amount === 123456);
  ok("the account falls by exactly that", bal(d, chk) === bal(d0, chk) - 123456);
  ok("and so does net worth", worth(d) === w0 - 123456);
  for (const v of ["0.10", "0.20"]){ key("n"); await sleep(60); set("amount", v); set("desc", "Drift " + v); set("accountId", cash); await submit(); }
  d = D();
  ok("0.10 + 0.20 is exactly 0.30", bal(d0, cash) - bal(d, cash) === 30, bal(d0, cash) - bal(d, cash));
  const w1 = worth(d), c1 = bal(d, chk), s1 = bal(d, sav);
  /* New offers Expense, Income and Loan wherever it is; Transfer joins on Accounts. */
  { const kinds = () => [...dlg.querySelectorAll('[name="kind"]')].map(i => i.value).join(",");
    location.hash = "#/overview"; await sleep(140); key("n"); await sleep(60);
    ok("New entry offers Expense, Income and Loan, under the title New entry", kinds() === "expense,income,loan" && /^New entry$/.test(dlg.querySelector("h2").textContent), kinds());
    dlg.close(); await sleep(40); location.hash = "#/accounts"; await sleep(140);
    key("n"); await sleep(60);
    ok("on Accounts too: a transfer starts from its account, not from New", kinds() === "expense,income,loan", kinds());
    dlg.close(); await sleep(60); }
  await act(`#view [data-act="transfer"][data-id="${chk}"]`);
  ok("an account's Transfer opens the transfer alone, from that account", !!dlg.querySelector('[name="toAccountId"]') && !dlg.querySelector('[name="kind"][type="radio"]') && /^New transfer$/.test(dlg.querySelector("h2").textContent) && dlg.querySelector('[name="accountId"]').value === chk);
  set("amount", "5000"); set("accountId", chk); set("toAccountId", chk); await submit();
  ok("a transfer to the same account is refused", dlg.open && /different accounts/.test(err()), err());
  set("toAccountId", sav); await submit(); d = D();
  ok("a transfer takes from one account and gives to the other", bal(d, chk) === c1 - 500000 && bal(d, sav) === s1 + 500000);
  ok("and creates no money: net worth does not move", worth(d) === w1);
  key("n"); await sleep(60); set("amount", "77"); pick("kind", "loan"); await sleep(60);
  ok("Loan is one of the kinds New offers, and it keeps the amount typed", dlg.open && dlg.querySelector("form").dataset.form === "loan" && dlg.querySelector('[name="amount"]').value === "77.00");
  pick("kind", "expense"); await sleep(60);
  ok("and the sheet turns back into a transaction, amount intact", dlg.open && dlg.querySelector("form").dataset.form === "tx" && dlg.querySelector('[name="amount"]').value === "77.00" && D().tx.length === d.tx.length);
  dlg.close(); await sleep(40);
  location.hash = "#/loans"; await sleep(140);
  const w2 = worth(d), c2 = bal(d, chk);
  ok("the Loans page has no Record a loan of its own: New offers Loan", !view.querySelector('.page-h [data-act="new-loan"]'));
  key("n"); await sleep(60); pick("kind", "loan"); await sleep(60);
  { const sel = dlg.querySelector('[name="accountId"]'), lastOpt = sel.options[sel.options.length - 1];
    ok("the loan form says which account the money leaves, and 'no account' is last, saying it moves no money", getComputedStyle(dlg.querySelector(".dir-lent")).display !== "none" && getComputedStyle(dlg.querySelector(".dir-borrowed")).display === "none" && /Lent from/.test(dlg.textContent) && lastOpt.value === "" && /moves no money/.test(lastOpt.textContent) && sel.value !== ""); }
  set("amount", "2000"); set("person", "Selftest Person"); set("accountId", chk); await submit(); d = D();
  const lastToast = () => [...document.querySelectorAll("#toasts .toast")].map(t => t.textContent).pop() || "", chkName = d.accounts.find(a => a.id === chk).name;
  ok("and its toast says which account the money left, and how much", lastToast().includes("Loan recorded · " + chkName + " −"), lastToast());
  const loan = d.loans.find(l => l.person === "Selftest Person");
  ok("a loan is recorded once, with the entry that moved the money", !!loan && d.tx.filter(t => t.loanId === loan.id && t.kind === "lend").length === 1);
  ok("lending takes the money out of the account", bal(d, chk) === c2 - 200000);
  ok("but net worth is unchanged - it became a receivable", worth(d) === w2);
  await act(`#view [data-act="pay-loan"][data-id="${loan.id}"]`); set("amount", "9999"); await submit();
  ok("paying back more than is owed is refused", dlg.open && /more than/.test(err()), err());
  set("amount", "500"); set("accountId", chk); await submit(); d = D();
  ok("a repayment comes back into the account", bal(d, chk) === c2 - 200000 + 50000);
  ok("and its toast says so", lastToast().includes(chkName + " +"), lastToast());
  ok("and still does not move net worth", worth(d) === w2);
  const card = () => [...view.querySelectorAll(".loan, .cx-item")].find(c => c.textContent.includes("Selftest Person"));
  ok("a loan card shows the day it began beside the figure, and no account rows", !!card() && (card().classList.contains("cx-item") ? /· lent [A-Z][a-z]{2} \d+/.test(card().querySelector(".cx-sub").textContent) : /Lent on/.test(card().querySelector(".lent-on").textContent)) && !/Paid into/.test(card().textContent));
  await act(`#view [data-act="loan-sheet"][data-id="${loan.id}"]`); await sleep(20);
  const ls = document.getElementById("adlg");
  ok("Entries opens the loan's entries over the page, each saying which account", ls.open && location.hash.startsWith("#/loans") &&ls.querySelectorAll("[data-row]").length === D().tx.filter(t => t.loanId === loan.id).length && ls.textContent.includes("into " + d.accounts.find(a => a.id === chk).name));
  ls.close(); await sleep(40);
  await act(`#view [data-act="loan-notes"][data-id="${loan.id}"]`); set("note", "Line one\nLine two"); await submit();
  ok("a loan keeps its notes, line breaks and all", D().loans.find(l => l.id === loan.id).note === "Line one\nLine two");
  await act(`#view [data-act="settle-loan"][data-id="${loan.id}"]`); await submit(); d = D();
  ok("Mark as paid books the rest as one repayment and settles the loan", d.tx.filter(t => t.loanId === loan.id && t.kind === "lend_repay").reduce((s, t) => s + t.amount, 0) === 200000 && !document.querySelector(`#view [data-act=\"settle-loan\"][data-id=\"${loan.id}\"]`));
  ok("the account gets exactly the rest back, and net worth still does not move", bal(d, chk) === c2 && worth(d) === w2, bal(d, chk) - c2);
  const names = () => [...view.querySelectorAll(".loan h2, .cx-item h2")].map(h => h.textContent);
  ok("a paid-off loan leaves the Lent tab", location.hash === "#/loans/lent" && !names().includes("Selftest Person"));
  location.hash = "#/loans/settled"; await sleep(140);
  ok("and is on the Settled tab, which counts it", names().includes("Selftest Person") && +view.querySelector('.tabs [aria-current="page"] .count').textContent === names().length);
  /* Items bought to sell: Holding, then Sold. Buying and costs move accounts but
     not net worth; the sale moves net worth by the profit. */
  { location.hash = "#/loans/holding"; await sleep(160); d = D(); const wI = worth(d), cI = bal(d, chk);
    key("n"); await sleep(60);
    const kinds = [...dlg.querySelectorAll('[name="kind"]')].map(i => i.value).join(",");
    ok("on Holding, New entry still offers only Expense, Income and Loan", dlg.querySelector("form").dataset.form === "tx" && kinds === "expense,income,loan", kinds);
    dlg.close(); await sleep(60);
    await act('.page-h [data-act="new-item"]');
    ok("Holding has its own Add item, which opens New item", dlg.querySelector("form").dataset.form === "item" && /^New item$/.test(dlg.querySelector("h2").textContent) && !dlg.querySelector('[name="kind"]'));
    set("amount", "1000"); set("name", "Selftest item"); set("accountId", chk); set("expect", "1500");
    ok("the item form says what it will do as it is typed", /Expected profit \+₱500\.00/.test(dlg.querySelector(".form-live").textContent), dlg.querySelector(".form-live").textContent);
    await submit(); await sleep(60); d = D(); const it = (d.items || []).find(x => x.name === "Selftest item");
    ok("buying takes the money out of the account, and net worth does not move", !!it && bal(d, chk) === cI - 100000 && worth(d) === wI);
    if (it){
      await act(`#view [data-act="item-cost"][data-id="${it.id}"]`); set("amount", "200"); set("desc", "Shipping"); set("accountId", chk); await submit(); await sleep(60); d = D();
      ok("a cost comes out of the account and into what the item cost; net worth still does not move", bal(d, chk) === cI - 120000 && worth(d) === wI);
      await act(`#view [data-act="sell-item"][data-id="${it.id}"]`);
      ok("Mark as sold starts at the price expected", dlg.querySelector('[name="amount"]').value === "1500.00");
      set("amount", "1600"); set("fees", "50"); set("accountId", chk); await submit(); await sleep(60); d = D();
      ok("the sale puts the price less fees into the account, and net worth moves by the profit", bal(d, chk) === cI - 120000 + 155000 && worth(d) === wI + 35000);
      location.hash = "#/loans/sold"; await sleep(160);
      ok("a sold item is on the Sold tab", names().includes("Selftest item"));
      for (let i = 0; i < 3; i++){ key("z", { ctrlKey: true }); await sleep(80); } d = D();
      ok("three undos take back the sale, the cost and the purchase", !(d.items || []).some(x => x.name === "Selftest item") && bal(d, chk) === cI && worth(d) === wI); } }
  location.hash = "#/accounts"; await sleep(140);
  await act(`#view [data-act="edit-account"][data-id="${chk}"]`);
  const places = [...dlg.querySelectorAll('[name="where"] option')].map(o => o.textContent);
  ok("an account says where it is kept", ["Maya Bank", "Maya Wallet", "GoTyme", "GCash", "MariBank", "BPI", "Security Bank", "Cash"].every(p => places.includes(p)) && !dlg.querySelector('[name="type"]'), places.join(", "));
  { /* ₱475 a month on ₱126,666.67 is 4.5% a year. With 2% above a ₱100,000 cap, ₱458.33 a month on ₱150,000 is 4.5% on the first ₱100,000. */
    const body = dlg.querySelector(".dlg-b"), cp = dlg.querySelector("#calcpop"), isOpen = p => { try{ return p.matches(":popover-open"); }catch(e){ return false; } };
    const rows = [["ac-where", "ac-opening"], ["ac-cap", "ac-rate2"]].map(([x, y]) => [dlg.querySelector("#" + x), dlg.querySelector("#" + y)]);
    /* Side by side only where there is room for two columns; a phone stacks them. */
    const wide = !matchMedia("(max-width:820px)").matches, level = (x, y, edge) => !wide || Math.abs(x.getBoundingClientRect()[edge] - y.getBoundingClientRect()[edge]) < 1;
    ok("the account form keeps its explanations behind a circled (i), and its boxes line up", dlg.querySelectorAll(".field > small").length === 0 && dlg.querySelectorAll(".info").length >= 3 &&
      level(rows[0][0], rows[0][1], "top") && level(dlg.querySelector("#ac-rate"), dlg.querySelector(".calc-btn"), "bottom"));
    if (wide){ dlg.querySelector('[data-act="calc-open"]').click(); await sleep(60);
      /* centred in the room a person sees: a classic scrollbar is not part of it */
      const vw = document.documentElement.clientWidth, W = dlg.offsetWidth * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--zoom")) || 1), cr = cp.getBoundingClientRect(), x0 = (vw - (W + 380)) / 2, roomy = vw >= W + 428;
      const beside = !roomy || (cp.classList.contains("side") && /transform/.test(getComputedStyle(cp).transitionProperty) &&Math.abs(cr.left - (x0 + W + 20)) < 2 && Math.abs(cr.top + cr.height / 2 - innerHeight / 2) < 2 && parseFloat(dlg.style.translate) === -190);
      const top1 = cp.style.top;
      dlg.querySelector('[data-act="calc-close"]').click(); await sleep(60);
      /* The sheet's own setting, not its computed one: a slide in progress reports where it is, not where it is going. */
      ok("on a wide window the working-out turns in beside the sheet, the two centred together, and the sheet comes back as it closes", beside && !dlg.style.translate, Math.round(cr.left) + " vs " + Math.round(x0 + W + 20) + ", " + dlg.style.translate);
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches, waits = !roomy || (still ? !dlg.style.transition : /\.16s/.test(dlg.style.transition));   /* with motion turned down it does not slide at all */
      dlg.querySelector('[data-act="calc-open"]').click(); await sleep(60); const top2 = cp.style.top;
      dlg.querySelector('[data-act="calc-close"]').click(); await sleep(60);
      ok("opened again it sits at the same height, and on closing the sheet waits for the panel before it slides home", !roomy || (top1 === top2 && Math.abs(parseFloat(top2) - (innerHeight - cp.offsetHeight) / 2) < 2 && waits), top1 + " / " + top2 + " / " + waits); }
    const calc = async (amt, bal) => { const h0 = body.scrollHeight; dlg.querySelector('[data-act="calc-open"]').click(); await sleep(40);
      const opened = isOpen(cp) && body.scrollHeight === h0;
      set("calcAmt", amt); set("calcPer", "month"); set("calcBal", bal); await sleep(20);
      dlg.querySelector('[data-act="calc-use"]').click(); await sleep(40); return opened && !isOpen(cp); };
    const rateNow = () => dlg.querySelector('[name="rate"]').value;
    const a1 = await calc("475", "126666.67"), flat = rateNow();
    const tb = dlg.querySelector('[name="tiered"][value="on"]'); tb.checked = true; tb.dispatchEvent(new Event("change", { bubbles: true })); await sleep(60);
    ok("a tiered rate adds its row in place, lined up", getComputedStyle(rows[1][0].closest(".tier")).display !== "none" && level(rows[1][0], rows[1][1], "top"));
    dlg.querySelector('[name="cap"]').value = "100000"; dlg.querySelector('[name="rate2"]').value = "2";
    const a2 = await calc("458.33", "150000");
    ok("a rate can be worked out from the interest received, flat or tiered, over the form without moving it", a1 && a2 && flat === "4.5" && rateNow() === "4.5", flat + " / " + rateNow() + " / " + a1 + a2);
    const ib = dlg.querySelector(".info"); ib.click(); await sleep(40); const ip = document.getElementById("infopop"), shown = !!ip && isOpen(ip) && ip.textContent.length > 20;
    ib.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); ib.click(); await sleep(40);
    ok("an (i) explains its field, and pressing it again closes it", shown && !isOpen(ip)); }
  dlg.close(); await sleep(80);
  await act(`#view [data-act="edit-account"][data-id="${cash}"]`); await act('#dlg [data-act="reconcile"]'); set("actual", "3000.00"); await submit(); d = D();
  ok("reconciling lands the account on exactly the figure entered", bal(d, cash) === 300000, bal(d, cash));
  const adlg = document.getElementById("adlg"), mine = D().tx.filter(t => t.accountId === chk || t.toAccountId === chk).length;
  await act(`#view [data-act="acct-sheet"][data-id="${chk}"]`);
  ok("an account's Transactions opens over the page at its own address, and the page stays put", adlg.open && location.hash === "#/accounts/" + chk &&adlg.querySelectorAll("[data-row]").length === Math.min(60, mine), adlg.querySelectorAll("[data-row]").length + " of " + mine);
  adlg.close(); await sleep(40);
  const undos = await undoTo(() => worth(D()) === w0 && D().tx.length === n0);
  ok("undo walks every change back to where it started", worth(D()) === w0 && D().tx.length === n0 && !D().loans.find(l => l.person === "Selftest Person"), undos + " undos");

  /* ---- 2. the tools ---- */
  key("g"); key("t"); await sleep(140);
  ok("G then T goes to Transactions", location.hash === "#/transactions");
  key("k", { ctrlKey: true }); await sleep(60);
  ok("Ctrl K opens the command palette", pal.open && pal.querySelectorAll(".pal-item").length > 8);
  const pq = pal.querySelector("#pal-q"); pq.value = "budg"; pq.dispatchEvent(new Event("input", { bubbles: true })); await sleep(40);
  pq.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await sleep(140);
  ok("typing narrows it and Enter runs the match", !pal.open && location.hash === "#/budgets");
  key("k", { ctrlKey: true }); await sleep(60);
  const pq2 = pal.querySelector("#pal-q"); pq2.value = ">1000"; pq2.dispatchEvent(new Event("input", { bubbles: true })); await sleep(40);
  const over = [...pal.querySelectorAll(".pal-item .hint")].map(h => h.textContent).filter(t => t.includes("·"));
  ok("the palette finds entries by amount", over.length > 0 && over.every(t => parseFloat(t.split("·").pop().replace(/[^\d.]/g, "")) > 1000), over.slice(0, 2).join(" / "));
  pal.close(); await sleep(80);
  { const dd = D(), left = l => l.principal - dd.tx.filter(t => t.loanId === l.id && /_repay$/.test(t.kind)).reduce((x, t) => x + t.amount, 0);
    const owed = dd.loans.filter(l => left(l) > 0).length;
    document.getElementById("bell-btn").click(); await sleep(80);
    const dp = document.getElementById("duespop"), shown = dp ? dp.querySelectorAll(".due").length : -1;
    ok("the bell lists every loan still owed, nearest due first", shown === owed, shown + " of " + owed);
    /* A real press on the bell closes the list before the click arrives; the bell must not open it again. */
    const bell = document.getElementById("bell-btn"), dOpen = () => { try{ return dp.matches(":popover-open"); }catch(e){ return false; } };
    bell.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); bell.click(); await sleep(60);
    const shut = !dOpen(); bell.click(); await sleep(60); const again = dOpen(); bell.click(); await sleep(60);
    ok("pressing the bell again closes the list, and a third press opens it", shut && again && !dOpen());
    /* Alerts: read, archived, restored, all read; then put back exactly as they were. */
    { const a0 = localStorage.getItem("opus.generated.alerts"), badge = () => { const b = document.querySelector("#bell-btn .badge"); return b ? parseInt(b.textContent, 10) || 0 : 0; };
      bell.click(); await sleep(60);
      const n0 = badge(), unread = [...dp.querySelectorAll(".due.unread [data-act='due-read']")].map(b => b.dataset.key), btn = (act, k) => dp.querySelector(`[data-act="${act}"][data-key="${k}"]`);
      if (unread.length){
        btn("due-read", unread[0]).click(); await sleep(40); const afterRead = badge();
        btn("due-read", unread[0]).click(); await sleep(40);
        btn("due-archive", unread[0]).click(); await sleep(320);
        const archived = !!dp.querySelector(`.due-arch [data-key="${unread[0]}"]`) && badge() === n0 - 1;
        btn("due-restore", unread[0]).click(); await sleep(40);
        dp.querySelector('[data-act="dues-read-all"]').click(); await sleep(40);
        const allRead = !document.querySelector("#bell-btn .badge");
        for (const k of unread){ const b = btn("due-read", k); if (b) b.click(); await sleep(20); }
        ok("an alert can be marked read, archived and restored, and Mark all read clears the badge", afterRead === n0 - 1 && archived && allRead && badge() === n0 && localStorage.getItem("opus.generated.alerts") === a0, [n0, afterRead, archived, allRead, badge()].join(" / ")); }
      try{ if (dOpen()) dp.hidePopover(); }catch(e){} }
    try{ if (dOpen()) dp.hidePopover(); }catch(e){} }
  if (matchMedia("(max-width:820px)").matches){ location.hash = "#/reports"; await sleep(140);
    ok("a phone does not open Reports: its address lands on Overview", location.hash === "#/overview" && !view.querySelector('a[href="#/reports"]')); }
  key("/"); await sleep(30);
  ok("/ puts the cursor in search", document.activeElement && document.activeElement.id === "q"); document.activeElement.blur();
  location.hash = "#/settings/budgets"; await sleep(140);
  const lf = view.querySelector('[data-change="budget"]'), bc = lf.dataset.id, b0 = D().budgets[bc];
  lf.value = "1234.5"; lf.dispatchEvent(new Event("change", { bubbles: true })); await sleep(90);
  ok("a limit typed in Settings is saved when the field is left", D().budgets[bc] === 123450, D().budgets[bc]);
  const lf2 = view.querySelector(`[data-change="budget"][data-id="${bc}"]`); lf2.value = ""; lf2.dispatchEvent(new Event("change", { bubbles: true })); await sleep(90);
  ok("and emptying the field removes it", D().budgets[bc] === undefined);
  key("z", { ctrlKey: true }); await sleep(60); key("z", { ctrlKey: true }); await sleep(60);
  ok("two undos put back the limit it had", D().budgets[bc] === b0);
  await act('#view [data-act="add-budget"]'); set("name", "Selftest budget"); set("amount", "250"); await submit();
  const nb = D().categories.find(c => c.name === "Selftest budget");
  ok("Add budget with a new name makes the category and its limit", !!nb && nb.kind === "expense" && D().budgets[nb.id] === 25000);
  await act(`#view [data-act="edit-budget"][data-id="${nb.id}"]`); set("name", "Selftest renamed"); await submit();
  ok("a budget can be renamed", (D().categories.find(c => c.id === nb.id) || {}).name === "Selftest renamed");
  await act(`#view [data-act="edit-budget"][data-id="${nb.id}"]`); await act('#dlg [data-act="remove-budget"]');
  ok("and removed, which leaves its category in place", D().budgets[nb.id] === undefined && !!D().categories.find(c => c.id === nb.id));
  for (let i = 0; i < 3; i++){ key("z", { ctrlKey: true }); await sleep(60); }
  ok("three undos take it all back", !D().categories.find(c => c.id === nb.id));
  location.hash = "#/budgets"; await sleep(140);
  ok("Budgets only reads: nothing on it opens a sheet, and it links to Settings", !view.querySelector('[data-act="edit-budget"]') && !!view.querySelector('a[href="#/settings/budgets"]'));
  const withLimit = k => Object.keys(D().budgets).filter(id => D().categories.some(c => c.id === id && c.kind === "expense" && ((c.bud || {}).every || "month") === k)).length, seen = {};
  for (const k of ["week", "month", "year"]){ location.hash = "#/budgets/" + k; await sleep(140); seen[k] = view.querySelectorAll(".table tbody tr").length; }
  ok("and it lists only the categories that have a budget, weekly, monthly and yearly each on their own", ["week", "month", "year"].every(k => seen[k] === withLimit(k) && seen[k] > 0), JSON.stringify(seen));
  location.hash = "#/budgets/month"; await sleep(140);
  /* What is left carries over; what was overspent does not. Worked out here from the entries, period by period. */
  { const d = D(), tdy = new Date(), pad = n => String(n).padStart(2, "0"), iso = x => x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
    const first = (k, s) => { const x = new Date(s + "T12:00:00"); if (k === "week") x.setDate(x.getDate() - (x.getDay() + 6) % 7); else { x.setDate(1); if (k === "year") x.setMonth(0); } return iso(x); };
    const next = (k, s) => { const x = new Date(s + "T12:00:00"); if (k === "week") x.setDate(x.getDate() + 7); else if (k === "month") x.setMonth(x.getMonth() + 1); else x.setFullYear(x.getFullYear() + 1); return iso(x); };
    let bad = [], marks = [], some = 0;
    for (const k of ["week", "month", "year"]){ location.hash = "#/budgets/" + k; await sleep(140); const now = first(k, iso(tdy));
      for (const c of d.categories.filter(c => d.budgets[c.id] > 0 && ((c.bud || {}).every || "month") === k)){
        const spent = s => { const e = next(k, s); return d.tx.filter(t => t.kind === "expense" && t.date >= s && t.date < e).reduce((a, t) => a + partsOf(t).reduce((x, p) => x + (p.category === c.id ? p.amount : 0), 0), 0); };
        let carry = 0; for (let s = first(k, (c.bud || {}).from || "2026-12-01"); s < now; s = next(k, s)) carry = Math.max(0, d.budgets[c.id] + carry - spent(s));
        if (carry) some++; const left = d.budgets[c.id] + carry - spent(now), tr = [...view.querySelectorAll(".table tbody tr")].find(r => r.textContent.includes(c.name));
        const cells = tr ? [...tr.querySelectorAll("td")] : [], shown = tr ? Math.round(parseFloat(cells[cells.length - 1].textContent.replace(/−/g, "-").replace(/[^\d.\-]/g, "")) * 100) : NaN;
        if (Math.abs(shown) !== Math.abs(left)) bad.push(c.name + " " + shown + " vs " + left);
        const em = tr && tr.querySelector(".meter > em"), want = d.budgets[c.id] / (d.budgets[c.id] + carry) * 100; if (carry ? !em || Math.abs(parseFloat(em.style.left) - want) > .02 || !tr.querySelector(".carry i") : !!em) marks.push(c.name); } }
    ok("what was carried over is its own stretch of the bar, from where the limit ends, with the same mark beside its figure", !marks.length && some > 0, marks.join(", "));
    ok("each budget's Left is its limit, plus what was left over before, less what was spent", !bad.length && some > 0, bad.join("; ") || some + " carry something over"); }
  location.hash = "#/budgets/month"; await sleep(140);
  /* Bills: what is coming, in order; adding one says what it will do. */
  location.hash = "#/bills"; await sleep(140);
  ok("Bill Calendar has a title of its own and no tabs above it, and its old address still opens it", location.hash === "#/budgets/bills" && view.querySelector("h1").textContent === "Bill Calendar" && /^Bill Calendar/.test(document.title) && !view.querySelector(".tabs"), location.hash);
  { const cells = [...view.querySelectorAll(".cal-d")], day = d => cells.find(c => c.dataset.key === d), d = D(), ids = new Set(d.recurring.map(r => r.id)), first = cells[0].dataset.key, last = cells[cells.length - 1].dataset.key;
    const pad = n => String(n).padStart(2, "0"), tdy = new Date(), tds = tdy.getFullYear() + "-" + pad(tdy.getMonth() + 1) + "-" + pad(tdy.getDate()), paid = d.tx.filter(t => t.kind === "expense" && t.recur && ids.has(t.recur) && t.date >= first && t.date <= last && t.date <= tds);
    ok("the calendar runs in whole weeks from a Monday, and has today marked", cells.length % 7 === 0 && new Date(first + "T12:00:00").getDay() === 1 && view.querySelectorAll(".cal-d.now").length === 1 && view.querySelector(".cal-d.now").dataset.key === tds, cells.length + " days from " + first);
    ok("each bill paid is ticked on the day it came off", paid.length > 0 && paid.every(t => day(t.date) && day(t.date).querySelector(".chip-b.paid, .dots .ic")), paid.length + " paid"); }
  { const rs = D().recurring.filter(r => r.kind === "expense"), rows = [...view.querySelectorAll(".bill-list .li.bill")];
    ok("Bills lists every repeating expense, soonest first", rows.length === rs.length && rs.length >= 3 && rs.every(r => rows.some(x => x.dataset.id === r.id)), rows.length + " of " + rs.length);
    await act('#view [data-act="add-bill"]'); set("amount", "499"); set("desc", "Selftest stream");
    const fut = new Date(Date.now() + 9 * 864e5), f = fut.getFullYear() + "-" + String(fut.getMonth() + 1).padStart(2, "0") + "-" + String(fut.getDate()).padStart(2, "0"); set("next", f);
    ok("the bill form says what will come off which account, and when", /₱499\.00 comes off .+ on .+, then on day \d+ of every month\./.test((dlg.querySelector(".bill-say") || {}).textContent || ""), (dlg.querySelector(".bill-say") || {}).textContent);
    const n0 = D().tx.length; await submit(); const nr = D().recurring.find(r => r.desc === "Selftest stream");
    ok("saving it keeps the bill and takes nothing off yet, as it is not due", !!nr && D().tx.length === n0 && [...view.querySelectorAll(".bill-list .li.bill")].some(x => /Selftest stream/.test(x.textContent) && /Due /.test(x.textContent)), ([...view.querySelectorAll(".li.bill")].find(x => /Selftest stream/.test(x.textContent)) || {}).textContent);
    ok("and the calendar goes to its day, with it listed there", view.querySelector('.cal-d[aria-pressed="true"]').dataset.key === f && /Selftest stream/.test(view.querySelector(".cal-day").textContent), view.querySelector('.cal-d[aria-pressed="true"]').dataset.key);
    key("z", { ctrlKey: true }); await sleep(90);
    ok("and Undo takes the bill away again", !D().recurring.some(r => r.desc === "Selftest stream")); }
  location.hash = "#/settings/appearance"; await sleep(140);
  const s0 = { ...D().settings }, html = document.documentElement, acc0 = s0.accent || "blue", size0 = +(s0.textSize || 100);
  view.querySelector('[data-pref="accent"][data-key="purple"]').click(); await sleep(320);   /* an accent change cross-fades */
  ok("an accent applies at once and is kept", html.style.getPropertyValue("--a-fill") === "#8944C8" && getComputedStyle(html).getPropertyValue("--accent").trim().toUpperCase() === "#8944C8" && D().settings.accent === "purple");
  view.querySelector('[data-pref="textSize"][data-key="120"]').click(); await sleep(60);
  ok("Largest text zooms the whole interface", getComputedStyle(document.body).zoom === "1.2");
  view.querySelector(`[data-pref="accent"][data-key="${acc0}"]`).click(); await sleep(320);
  view.querySelector(`[data-pref="textSize"][data-key="${size0}"]`).click(); await sleep(40);
  location.hash = "#/settings/accessibility"; await sleep(140);
  view.querySelector('[data-act="pref-toggle"][data-key="labels"]').click(); await sleep(60);
  ok("a switch turns its aid on, and says so", html.dataset.labels === (s0.labels ? "off" : "on") && view.querySelector('[data-key="labels"]').getAttribute("aria-checked") === String(!s0.labels));
  view.querySelector('[data-act="pref-toggle"][data-key="labels"]').click(); await sleep(40);
  const sNow = D().settings;
  ok("and the look is put back as it was", (sNow.accent || "blue") === acc0 && +(sNow.textSize || 100) === size0 && !!sNow.labels === !!s0.labels);
  location.hash = "#/settings/keyboard"; await sleep(140);
  ok("the keys have a Settings section of their own", !!view.querySelector(".keys") && !view.querySelector('[data-act="theme"]') && !!view.querySelector('.tabs [aria-current="page"][href="#/settings/keyboard"]'));
  const eye = document.querySelector("#side-eye .eye, #view .phone-eye"), priv0 = !!D().settings.privacy;
  if (eye){ eye.click(); await sleep(80);
    ok("the eye beside net worth hides the amounts, and says so", !!D().settings.privacy !== priv0 && document.documentElement.dataset.privacy === (priv0 ? "off" : "on"));
    if (document.documentElement.dataset.privacy === "on"){
      location.hash = "#/overview"; await sleep(160);
      const figs = [...view.querySelectorAll(".num:not(:has(.num))")].filter(e => e.getBoundingClientRect().width), f = figs[0];
      if (f){ const r = f.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const far = figs.find(e => { const q = e.getBoundingClientRect(); return Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy) > 400; });
        f.dispatchEvent(new PointerEvent("pointermove", { clientX: cx, clientY: cy, pointerType: "mouse", bubbles: true })); await sleep(90);
        ok("hidden figures are blurred, and the one under the pointer is sharp", f.classList.contains("pv-lit") && /url\(/.test(f.style.filter) && (!far || /blur/.test(getComputedStyle(far).filter)));
        document.documentElement.dispatchEvent(new MouseEvent("mouseleave")); await sleep(90);
        ok("and it blurs again when the pointer leaves", !f.classList.contains("pv-lit") && /blur/.test(getComputedStyle(f).filter)); }
      const side = document.querySelector(".side-foot .num:not(:has(.num))");
      if (side && side.getBoundingClientRect().width) ok("the net worth in the sidebar is dots, not blur", getComputedStyle(side).filter === "none" && /radial-gradient/.test(getComputedStyle(side).backgroundImage)); }
    (document.querySelector("#side-eye .eye, #view .phone-eye")).click(); await sleep(80); }
  const pv0 = !!D().settings.privacy; key("."); await sleep(80);
  ok("the full stop hides and shows amounts", !!D().settings.privacy !== pv0); key("."); await sleep(80);
  key("?"); await sleep(80);
  ok("? lists the keys, in a window that keeps its X, having no Cancel", dlg.open && !!dlg.querySelector(".keys kbd") && !!dlg.querySelector('.dlg-h [data-act="close"]')); dlg.close(); await sleep(120);
  key("h"); await sleep(80);
  const hp = document.getElementById("histpop"), hpOpen = () => { try{ return hp.matches(":popover-open"); }catch(e){ return false; } };
  ok("H lists the recent changes", !!hp && hpOpen() && hp.querySelectorAll(".hi").length > 0, hp ? hp.querySelectorAll(".hi").length + " changes" : "no list");
  if (hp && hpOpen()) hp.hidePopover();
  if (!matchMedia("(max-width:820px)").matches){ location.hash = "#/reports"; await sleep(160);
    const quiet = [...view.querySelectorAll("tr.quiet")], months = [...view.querySelectorAll("tr.quiet, .table tbody tr:not(.click)")].filter(r => r.closest("section") && /Month by month/.test(r.closest("section").textContent));
    ok("a run of empty months in Reports is one row, saying how many", quiet.length >= 1 && quiet.every(r => /No activity/.test(r.textContent)) && quiet.some(r => /–/.test(r.textContent) && /in these \d+ months/.test(r.textContent)), quiet.map(r => r.textContent.trim().replace(/\s+/g, " ")).join(" / ")); }
  location.hash = "#/transactions"; await sleep(140);
  const per = document.getElementById("period"), was = per.value; per.value = "all"; per.dispatchEvent(new Event("change", { bubbles: true })); await sleep(90);
  const total = D().tx.length;
  const perNow = +view.querySelector('[data-change="per-page"]').value;
  ok("All time lists every entry, a page at a time", perNow ? rows().length === Math.min(perNow, total) && new RegExp("of " + total.toLocaleString()).test(view.querySelector(".pager").textContent) : rows().length === total, perNow + " per page");
  const pp = v => { const el = view.querySelector('[data-change="per-page"]'); el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
  const ppEl = view.querySelector('[data-change="per-page"]'), pp0 = ppEl.value, ppOpts = [...ppEl.options].map(o => o.value).join();
  pp("25"); await sleep(80);
  ok("entries per page offers 10, 20, 25, 50 or all, and is kept", ppOpts === "10,20,25,50,0" && rows().length === Math.min(25, total) && D().settings.perPage === 25, ppOpts);
  pp("0"); await sleep(120);
  ok("and All shows every entry on one page", rows().length === total);
  pp(pp0); await sleep(80);
  /* addresses, and Back */
  view.querySelector('[data-act="f-kind"][data-key="income"]').click(); await sleep(90);
  ok("a filter is part of the address, and the strip above the list says what it left", /[?&]kind=income/.test(location.hash) && /Income/.test((view.querySelector(".af") || {}).textContent || ""));
  history.back(); await sleep(200);
  ok("Back undoes the filter", !/kind=income/.test(location.hash) && !!view.querySelector('[data-act="f-kind"][data-key="all"][aria-pressed="true"]'), location.hash);
  const er = rows().find(r => { const t = D().tx.find(x => x.id === r.dataset.id) || {}; return ["expense", "income"].includes(t.kind) && !t.auto; });
  er.click(); await sleep(160);
  ok("an open entry has its own address", dlg.open && location.hash.includes("entry=" + er.dataset.id), location.hash);
  history.back(); await sleep(400);
  ok("and Back closes it, leaving the page where it was", !dlg.open && location.hash.startsWith("#/transactions") && !location.hash.includes("entry="), location.hash);
  location.hash = "#/transactions?entry=" + er.dataset.id; await sleep(240);
  ok("an entry's address opens that entry", dlg.open && (dlg.querySelector('[name="amount"]') || {}).value === (Math.abs(D().tx.find(t => t.id === er.dataset.id).amount) / 100).toFixed(2));
  dlg.close(); await sleep(140);
  /* On a busy computer Back and Forward land late: a window closed meanwhile must stay closed. */
  { const b = History.prototype.back, f = History.prototype.forward;
    history.back = () => setTimeout(() => b.call(history), 150); history.forward = () => setTimeout(() => f.call(history), 500);
    try{ key("n"); await sleep(200); dlg.close(); await sleep(40); location.hash = "#/transactions?entry=" + er.dataset.id; await sleep(280); const up = dlg.open; dlg.close(); await sleep(1300);
      ok("a window closed while history is still catching up does not come back", up && !dlg.open && !location.hash.includes("entry="), location.hash); }
    finally{ delete history.back; delete history.forward; if (dlg.open) dlg.close(); await sleep(200); } }
  view.querySelector('[data-act="f-kind"][data-key="expense"]').click(); await sleep(60);
  ok("the Expenses filter counts only expenses", new RegExp("of " + D().tx.filter(t => t.kind === "expense").length + "$").test(view.querySelector(".pager span").textContent.trim()));
  const q = document.getElementById("q"); q.value = "Metro Fresh"; q.dispatchEvent(new Event("input", { bubbles: true })); await sleep(90);
  ok("search narrows as you type", rows().length > 0 && rows().every(r => /Metro Fresh/.test(r.textContent)), rows().length + " rows");
  await sortBy("amount:-1");
  const amts = rows().map(r => parseFloat(r.querySelector(".amt").textContent.replace(/[^\d.]/g, "")));
  ok("sorting by amount puts the largest first", amts.length > 1 && amts.every((v, i) => i === 0 || amts[i - 1] >= v), amts.slice(0, 3).join(" "));
  ok("and a list not in date order has no day headings", view.querySelectorAll(".day-h").length === 0);
  await sortBy("date:-1");
  view.querySelector('[data-act="f-clear"]').click(); await sleep(60);
  ok("Clear filters brings everything back", new RegExp("of " + total.toLocaleString()).test(view.querySelector(".pager").textContent) && q.value === "");
  ok("and the page keeps its title through a filter change", !!view.querySelector(".page-h h1"));
  ok("nothing can be ticked until Select is pressed", view.querySelectorAll('[data-act="sel"]').length === 0);
  view.querySelector('[data-act="select-mode"]').click(); await sleep(60);
  const ids = [...view.querySelectorAll('[data-act="sel"]')].map(b => b.dataset.id).filter(id => ["expense", "income", "transfer"].includes((D().tx.find(t => t.id === id) || {}).kind)).slice(0, 3);
  for (const id of ids){ view.querySelector(`[data-act="sel"][data-id="${id}"]`).click(); await sleep(30); }
  ok("picking rows raises the bulk bar with the count", /3 selected/.test((view.querySelector(".bulk") || {}).textContent || ""));
  view.querySelector('[data-act="bulk-delete"]').click(); await sleep(400);   /* the rows fold away first */
  ok("bulk delete removes exactly the rows picked", D().tx.length === total - 3 && ids.every(id => !D().tx.find(t => t.id === id)));
  ok("and they are listed under Recently deleted until they are taken back", !!view.querySelector(".dels .del-row") && /3 entries/.test(view.querySelector(".dels").textContent));
  key("z", { ctrlKey: true }); await sleep(90);
  ok("and one undo brings all of them back", D().tx.length === total && ids.every(id => D().tx.find(t => t.id === id)));
  key("z", { ctrlKey: true, shiftKey: true }); await sleep(90);
  ok("and redo takes them out again", D().tx.length === total - 3 && ids.every(id => !D().tx.find(t => t.id === id)));
  key("z", { ctrlKey: true }); await sleep(90);
  /* the line of changes: kept for after a reload; an older change to money undone on its own */
  { const J = () => { try{ return JSON.parse(localStorage.getItem("opus.generated.journal") || "{}"); }catch(e){ return {}; } }, log0 = (J().log || []).length;
    const addTx = async (amt, desc) => { key("n"); await sleep(60); set("amount", amt); set("desc", desc); set("accountId", chk); await submit(); await sleep(480); };
    await addTx("11", "Journal A"); await addTx("22", "Journal B");
    const st = J().stack || [];
    ok("the last five changes are kept on the device for after a reload", st.length >= 2 && st.length <= 5 && (st[st.length - 1].patch.tx || []).some(r => r[2] && r[2].desc === "Journal B"), st.length + " kept");
    const jb = () => D().tx.find(t => t.desc === "Journal B");
    rows().find(r => r.dataset.id === jb().id).click(); await sleep(150); set("amount", "33"); await submit(); await sleep(480);
    key("h"); await sleep(80); document.querySelector('#histpop [data-act="money-log"]').click(); await sleep(150);
    const mrow = re => [...dlg.querySelectorAll(".ml-row")].find(r => re.test(r.textContent) && r.querySelector('[data-act="ml-undo"]'));
    mrow(/Journal A/).querySelector('[data-act="ml-undo"]').click(); await sleep(150);
    ok("an older change to money can be undone on its own, and the later ones stay", !D().tx.some(t => t.desc === "Journal A") && !!jb() && jb().amount === 3300 && [...dlg.querySelectorAll(".ml-row.undone")].some(r => /Journal A/.test(r.textContent)));
    const addedB = [...dlg.querySelectorAll(".ml-row")].find(r => /Journal B/.test(r.textContent) && !/→/.test(r.textContent));
    addedB.querySelector('[data-act="ml-undo"]').click(); await sleep(150);
    ok("but not one whose entry has changed since: it says why, and nothing moves", !!jb() && jb().amount === 3300 && /changed since/.test([...document.querySelectorAll("#toasts .toast")].map(t => t.textContent).join(" ")));
    dlg.close(); await sleep(160);
    /* An edited entry's own window offers to undo its last edit. */
    rows().find(r => r.dataset.id === jb().id).click(); await sleep(150);
    const hist = dlg.querySelector(".tx-hist");
    const offered = !!hist && /Edited/.test(hist.textContent) && /Undo this edit/.test(hist.textContent);
    dlg.querySelector('[data-act="tx-edit-undo"]').click(); await sleep(150);
    ok("an edited entry's window can undo its last edit, figures and all", offered && jb().amount === 2200 && dlg.querySelector('[name="amount"]').value === "22.00" && !!dlg.querySelector(".tx-hist.undone"));
    dlg.close(); await sleep(160);
    for (let i = 0; i < 5; i++){ key("z", { ctrlKey: true }); await sleep(120); }
    ok("and every step can still be taken back with Ctrl Z, leaving nothing behind", !D().tx.some(t => /^Journal/.test(t.desc || "")) && !(J().log || []).some(e => /Journal/.test(JSON.stringify(e.patch))));
    /* Deleting an expense gives its money back, and the toast says so; Restore brings it back. */
    const ex = D().tx.find(t => t.kind === "expense" && !t.auto && t.accountId === chk && rows().some(r => r.dataset.id === t.id)), b0 = bal(D(), chk);
    if (ex){ rows().find(r => r.dataset.id === ex.id).click(); await sleep(150); dlg.querySelector('[data-act="delete-tx"]').click(); await sleep(500);
      const said = [...document.querySelectorAll("#toasts .toast")].map(t => t.textContent).pop() || "";
      ok("deleting an expense gives its money back to the account, and says so", bal(D(), chk) === b0 + ex.amount && /Deleted/.test(said) && said.includes("+"), said);
      const det = view.querySelector(".dels"); if (det) det.open = true; await sleep(40);
      const rb = [...view.querySelectorAll(".dels .del-row")].find(r => r.textContent.includes(ex.desc || "")); if (rb) rb.querySelector('[data-act="restore-del"]').click(); await sleep(150);
      ok("Restore under Recently deleted brings it back, money and all", !!D().tx.find(t => t.id === ex.id) && bal(D(), chk) === b0);
      for (let i = 0; i < 2; i++){ key("z", { ctrlKey: true }); await sleep(120); }
      ok("and both steps can be taken back, leaving the books as they were", !!D().tx.find(t => t.id === ex.id) && bal(D(), chk) === b0 && (J().log || []).length === log0); } }
  per.value = was; per.dispatchEvent(new Event("change", { bubbles: true })); await sleep(60);

  /* ---- 3. a Spendly backup, invented, with a repayment that is ALSO an income row ---- */
  const spendly = { version: 3, budgets: { Food: 5000 },
    savings: [{ provider: "Alpha Bank", amount: 50000.25, rate: 3 }, { provider: "Cash wallet", amount: 1200 }],
    expenses: [{ id: "e1", description: "Lunch", amount: 250.5, category: "Food", date: "2026-10-02", bank: "Alpha Bank" }, { id: "e2", description: "Power", amount: 1800, category: "Bills", date: "2026-10-05", bank: "Alpha Bank" }],
    incomes: [{ id: "i1", description: "Pay", amount: 30000, category: "Salary", date: "2026-10-01", bank: "Alpha Bank" }, { id: "i2", description: "Payment from Bea", amount: 700, category: "Other Income", date: "2026-10-20", bank: "Alpha Bank" }],
    loansGiven: [{ person: "Bea", amount: 2800, originalAmount: 3500, dateGiven: "2026-09-01", status: "outstanding", bank: "Alpha Bank", payments: [{ date: "2026-10-20", amount: 700, entryId: "i2" }] }],
    investments: [{ name: "Fund X", amount: 10000, projectedPrice: 11500, actualSoldPrice: null }] };
  const dt = new DataTransfer(); dt.items.add(new File([JSON.stringify(spendly)], "spendly-backup.json", { type: "application/json" }));
  const file = document.getElementById("file"); file.files = dt.files; file.dispatchEvent(new Event("change", { bubbles: true })); await sleep(260);
  ok("importing over existing books asks first", dlg.open && /Replace/.test(dlg.textContent));
  await submit(); await sleep(140);
  const im = D(), alpha = im.accounts.find(a => a.name === "Alpha Bank"), cw = im.accounts.find(a => a.name === "Cash wallet"), L = im.loans[0];
  ok("a Spendly backup comes across whole: its investment as an item, held at what it cost", im.accounts.length === 2 && im.tx.length === 6 && im.loans.length === 1 && Object.keys(im.budgets).length === 1
    && (im.items || []).length === 1 && im.items[0].name === "Fund X" && im.items[0].expect === 1150000 && im.tx.some(t => t.itemId === im.items[0].id && t.kind === "buy" && t.amount === 1000000 && !t.accountId),
    im.accounts.length + " accounts, " + (im.items || []).length + " items, " + im.tx.length + " entries");
  ok("every account lands on exactly the balance it had", !!alpha && !!cw && bal(im, alpha.id) === 5000025 && bal(im, cw.id) === 120000);
  ok("the loan keeps its outstanding figure", !!L && L.principal - im.tx.filter(t => t.loanId === L.id && t.kind === "lend_repay").reduce((s, t) => s + t.amount, 0) === 280000);
  ok("a repayment that was also an income row is counted once", im.tx.filter(t => t.kind === "income").length === 1 && im.tx.filter(t => t.kind === "lend_repay").length === 1);
  /* The same backup again, merged: its records are already here, so nothing doubles. */
  { const dt2 = new DataTransfer(); dt2.items.add(new File([JSON.stringify(spendly)], "spendly-backup.json", { type: "application/json" }));
    file.files = dt2.files; file.dispatchEvent(new Event("change", { bubbles: true })); await sleep(260);
    const how = (dlg.querySelector('[name="how"]:checked') || {}).value;
    ok("over real books, importing offers Merge first", dlg.open && how === "merge" && /join what is here/.test(dlg.textContent), how);
    await submit(); await sleep(140); const mg = D();
    ok("merging a backup that is already here adds nothing twice", mg.tx.length === im.tx.length && mg.accounts.length === im.accounts.length && mg.loans.length === im.loans.length && (mg.items || []).length === (im.items || []).length && mg.categories.length === im.categories.length, mg.tx.length + " vs " + im.tx.length + " entries");
    key("z", { ctrlKey: true }); await sleep(140); }
  key("z", { ctrlKey: true }); await sleep(140);
  ok("and the import itself can be undone", D().tx.length === total && D().accounts.length === d0.accounts.length);

  /* ---- 4. the sidebar's order, and the Rates page, on set figures: nothing is sent ---- */
  { /* The rows under a page are always there; a group that is shut is out of sight and out of reach. */
    const all = () => [...document.querySelectorAll("#nav a")].filter(a => !a.closest(".nav-sub:not(.open)")), rest = () => document.querySelector(".nav-wrap").getAnimations({ subtree: true }).forEach(a => { try{ a.finish(); }catch(e){} }), list = () => all().map(a => a.getAttribute("href")), goto = async h => { location.hash = h; await sleep(160); };
    const left = x => parseFloat(getComputedStyle(x).marginLeft), wide = !matchMedia("(max-width:820px)").matches, lit = () => all().filter(a => a.getAttribute("aria-current") === "page").map(a => a.getAttribute("href")).join();
    const opened = () => all().filter(a => a.getAttribute("aria-expanded") === "true").map(a => a.getAttribute("href")).join(), arrows = () => all().filter(a => a.querySelector(".nav-chev")).map(a => a.getAttribute("href")).join(" ");
    await goto("#/overview"); const hrefs = list();
    ok("the sidebar shows seven pages, and those under another are out of sight, with an arrow where there are some", hrefs.join(" ") === "#/overview #/accounts #/transactions #/loans #/budgets #/reports #/settings" && opened() === "" && arrows() === "#/loans #/budgets", hrefs.join(" "));
    for (const [up, subs, names] of [["#/budgets", ["#/budgets/bills", "#/budgets/splitter"], ["Bill Calendar", "Bill Splitter"]], ["#/loans", ["#/rates", "#/predictions"], ["Rates", "Predictions"]]]){
      await goto(up); const at = hrefs.indexOf(up), a = all(), want = hrefs.slice(0, at + 1).concat(subs, hrefs.slice(at + 1));
      ok(names.join(" and ") + " show once " + a[at].textContent + " is opened, set in under it, and no other group does", list().join() === want.join() && opened() === up && [0, 1].every(k => a[at + 1 + k].textContent === names[k] && left(a[at + 1 + k]) >= left(a[at]) + 12) && (!wide || a[at + 1].offsetHeight < a[at].offsetHeight), list().join(" "));
      const other = [...document.querySelectorAll("#nav .nav-sub")].filter(g => g.id !== "under-" + up.slice(2)); rest();
      ok("and a group that is shut can be neither seen nor reached with the keyboard", other.length === 1 && other.every(g => g.inert && getComputedStyle(g).visibility === "hidden") && !document.getElementById("under-" + up.slice(2)).inert);
      if (wide){ const row = document.querySelector('#nav a[aria-current="page"]'), pill = document.querySelector(".nav-pill"), a = row.getBoundingClientRect(), b = pill.getBoundingClientRect(), cut = getComputedStyle(pill).clipPath.split("round")[0].match(/[\d.]+px/g).map(parseFloat); ok("the blue lies exactly under the page you are on", Math.abs(b.top - a.top) < 1 && Math.abs(b.bottom - cut[2] - a.bottom) < 1 && Math.abs(b.left + (cut[3] || 0) - a.left) < 1, [a.top, b.top, a.bottom, b.bottom - cut[2]].map(Math.round).join());
        const ys = all().map(x => x.getBoundingClientRect()); ok("and no row lies over another", ys.every((r, i) => !i || r.top >= ys[i - 1].bottom - .5), ys.map(r => Math.round(r.top)).join()); }
      const seen = []; for (const h of wide ? subs : subs.filter(x => x !== "#/predictions")){ await goto(h); seen.push(lit() === h && opened() === up && list().join() === want.join()); }
      ok("on each of them its own row is lit, only that one, and the group stays open", seen.every(Boolean), seen.join());
      await goto("#/reports"); await goto("#/overview"); ok("leaving puts them away again", list().join() === hrefs.join() && opened() === "", list().join(" "));
      await goto(up); const page = location.hash; all()[at].click(); await sleep(120); const shut = list().join() === hrefs.join() && opened() === "" && lit() === up && location.hash === page; all()[at].click(); await sleep(120);
      ok("pressed while you are on it, it folds them and stays on the page; pressed again, it shows them", shut && list().join() === want.join() && opened() === up && location.hash === page, location.hash);
      all()[at].click(); await sleep(80); await goto("#/overview"); await goto(up); ok("folded, left and opened again, they show", list().join() === want.join()); }
    await goto("#/overview");
    const gap = document.querySelector("#nav .nav-gap"); /* looked up here: the sidebar is drawn again on each page */
    ok("Accounts sits above Transactions, there is no page called Bills, and Settings is set apart by a line", !hrefs.includes("#/bills") && hrefs.includes("#/budgets") && hrefs.indexOf("#/accounts") >= 0 && hrefs.indexOf("#/accounts") < hrefs.indexOf("#/transactions") && !!gap && !!gap.nextElementSibling && gap.nextElementSibling.getAttribute("href") === "#/settings" && Math.round(parseFloat(getComputedStyle(gap).height)) === 1, hrefs.join(" ")); }
  { const FXK = "opus.generated.rates", fx0 = localStorage.getItem(FXK), realFetch = window.fetch, list0 = JSON.stringify(D().settings.fx);
    window.fetch = async url => { const u = String(url), now = Date.now(); let b = null;
      if (u.includes("open.er-api.com")) b = { result: "success", time_last_update_unix: Math.floor(now / 1000), rates: { PHP: 1, USD: 0.0157, EUR: 0.0143, JPY: 2.5, GBP: 0.0125, SGD: 0.0202, AUD: 0.0241, CAD: 0.0221, HKD: 0.1223, AED: 0.05766, SAR: 0.05888, KRW: 21.9, THB: 0.553 } };
      else if (u.includes("frankfurter")){ const rates = {}; for (let i = 30; i >= 0; i -= 3) rates[new Date(now - i * 864e5).toISOString().slice(0, 10)] = { USD: 0.0157 + i * 1e-5, EUR: 0.0143, JPY: 2.5, GBP: 0.0125, KRW: 21.9 }; b = { rates }; }
      else if (u.includes("simple/price")) b = { bitcoin: { php: 4079776, usd: 64164, php_24h_change: -0.83 }, ethereum: { php: 114325, usd: 1798.03, php_24h_change: 1.17 } };
      else if (u.includes("market_chart")) b = { prices: Array.from({ length: 40 }, (_, i) => [now - (40 - i) * 36e5, 4e6 + i * 1000]) };
      return b ? new Response(JSON.stringify(b), { status: 200, headers: { "Content-Type": "application/json" } }) : new Response("", { status: 404 }); };
    try{
      localStorage.removeItem(FXK); location.hash = "#/rates";
      /* Wait for the figures to land rather than a fixed time: a fresh tab can take longer. */
      const onPhone = matchMedia("(max-width:820px)").matches;
      for (let t = 0; t < 40 && !(view.querySelector('[data-change="fx-cur"]') && view.querySelector('.fx-row[data-cur="USD"] .fx-spark svg') && (!onPhone || view.querySelectorAll(".coin .coin-spark svg").length === 2)); t++) await sleep(50);
      const row = c => view.querySelector(`.fx-row[data-cur="${c}"]`), usd = row("USD"), sel = view.querySelector('[data-change="fx-cur"]');
      ok("Rates shows what one unit of each currency costs in pesos, with a 30-day line, the Gulf ones included", !!usd && /₱63\.69/.test(usd.querySelector(".fx-right b").textContent) && !!row("AED") && !!row("AED").querySelector(".fx-spark svg"), usd ? usd.textContent.replace(/\s+/g, " ") : "no USD row");
      if (onPhone){ const btc = view.querySelector(".coin .coin-v"), cards = view.querySelectorAll(".coin");
        ok("on a phone, Bitcoin and Ether are on Rates: price, dollar price, 24-hour change and a 7-day line", cards.length === 2 && !!btc && /4,079,776/.test(btc.textContent) && /\$64,164/.test(view.querySelector(".coin .coin-s").textContent) && /0\.83%/.test((view.querySelector(".coin .chg") || {}).textContent || "") && view.querySelectorAll(".coin .coin-spark svg").length === 2 && !view.querySelector('.fx-src a[href="#/predictions"]'), btc ? btc.textContent : "no cards"); }
      else ok("Bitcoin and Ether have moved to Predictions, and the converter still takes them", !view.querySelector(".coin") && !!sel && ["BTC", "ETH"].every(c => [...sel.options].some(o => o.value === c)) && !!view.querySelector('.fx-src a[href="#/predictions"]'));
      /* It starts at one US dollar on the left, with what that is in pesos on the right. */
      const boxes = () => [...view.querySelectorAll(".fx-conv-in > .fx-box")], fxv = n => view.querySelector(`[data-fx="${n}"]`).value;
      const starts = () => { const [l, r] = boxes(); return !!l && !!r && (l.querySelector("select") || {}).value === "USD" && !!l.querySelector('[data-fx="cur"]') && !!r.querySelector('[data-fx="base"]') && fxv("cur") === "1" && fxv("base") === "63.69"; };
      ok("the converter starts at 1 US dollar on the left, with its peso value on the right", starts(), boxes().map(x => x.textContent.trim() + " " + (x.querySelector("input") || {}).value).join(" | "));
      const base = view.querySelector('[data-fx="base"]'), fcur = view.querySelector('[data-fx="cur"]');
      base.value = "1000"; base.dispatchEvent(new Event("input", { bubbles: true })); const a1 = fcur.value;
      fcur.value = "31.40"; fcur.dispatchEvent(new Event("input", { bubbles: true }));
      ok("the converter works both ways", a1 === "15.70" && base.value === "2,000.00", a1 + " / " + base.value);
      /* The arrow swaps the sides and keeps what is in them; leaving the page puts it back. */
      view.querySelector('[data-act="fx-swap"]').click(); await sleep(60);
      const [l2, r2] = boxes();
      ok("the arrow swaps the sides, each keeping its figure", !!l2 && !!l2.querySelector('[data-fx="base"]') && !!r2.querySelector('[data-fx="cur"]') && fxv("cur") === "31.40" && fxv("base") === "2,000.00", fxv("base") + " | " + fxv("cur"));
      location.hash = "#/overview"; await sleep(120); location.hash = "#/rates";
      for (let t = 0; t < 40 && !view.querySelector('[data-act="fx-swap"]'); t++) await sleep(50);
      ok("leaving Rates and coming back puts the converter back as it starts", starts(), boxes().map(x => (x.querySelector("input") || {}).value).join(" | "));
      /* Whichever currency is first on offer: the list already followed can differ from one device to another. */
      const add = view.querySelector('[data-change="fx-add"]'), cx = add && [...add.options].map(o => o.value).find(Boolean);
      if (cx){ add.value = cx; add.dispatchEvent(new Event("change", { bubbles: true })); await sleep(150); }
      const added = !!cx && !!row(cx); if (added) view.querySelector(`[data-act="fx-remove"][data-key="${cx}"]`).click(); await sleep(150);
      ok("a currency can be followed and let go, and the list is back as it was", added && !row(cx) && JSON.stringify(D().settings.fx) === list0, cx || "nothing was on offer to add");
      /* Offline: nothing is asked for, and the last figures fetched stay, saying so. */
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
      try{ view.querySelector('[data-act="fx-refresh"]').click(); await sleep(120);
        ok("offline, the rates stay on screen and say they are the last ones fetched", /You are offline\. These are the last figures fetched/.test(view.textContent) && !!row("USD") && /₱63\.69/.test(row("USD").textContent)); }
      finally { delete navigator.onLine; }
    } finally { window.fetch = realFetch; if (fx0 === null) localStorage.removeItem(FXK); else localStorage.setItem(FXK, fx0); } }

  /* ---- 4b. Predictions, on made-up prices: nothing is sent, and its store is put back ---- */
  if (matchMedia("(max-width:820px)").matches){
    /* A phone has no Predictions: its address lands on Rates, where the coins are, and nothing offers it. */
    const FXK = "opus.generated.rates", fx0 = localStorage.getItem(FXK), PK = "opus.generated.predict", pk0 = localStorage.getItem(PK), realFetch = window.fetch;
    window.fetch = () => Promise.reject(new Error("the selftest sends nothing"));
    try{
      location.hash = "#/predictions/ether"; await sleep(250);
      ok("on a phone, a Predictions address opens Rates instead", location.hash === "#/rates" && !!view.querySelector(".rates") && !view.querySelector(".pred"), location.hash);    } finally { window.fetch = realFetch; if (fx0 === null) localStorage.removeItem(FXK); else localStorage.setItem(FXK, fx0); if (pk0 === null) localStorage.removeItem(PK); else localStorage.setItem(PK, pk0); } }
  else { const PK = "opus.generated.predict", pk0 = localStorage.getItem(PK), realFetch = window.fetch;
    /* a made-up coin: calm and stormy spells, about eight years of days, the last one still open */
    const synth = (last, n, seed) => { let a = seed >>> 0, v = 6e-4; const r = () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296, out = [1];
      for (let i = 1; i < n; i++){ const z = (r() + r() + r() + r() - 2) * 1.732, e = Math.sqrt(v) * z; v = 2e-5 + .1 * e * e + .87 * v; out.push(out[i - 1] * Math.exp(e)); }
      return out.map(x => x * last / out[n - 1]); };
    /* Bitcoin also has D older days, served the way Bitstamp serves them; Ether has none (its older sources answer 404) */
    const utcD = t => new Date(t).toISOString().slice(0, 10), day0 = Math.floor(Date.now() / 864e5) * 864e5, N = 3001, D = 1500, btcAll = synth(64164, N + D, 11), usd = { BTC: btcAll.slice(D), ETH: synth(1798.03, N, 29) };
    const open = (sy, i) => day0 - (N - 1 - i) * 864e5;   /* the last candle opened today and has not closed */
    let stop = [];   /* sources made to fail */
    window.fetch = async url => { const u = String(url), q = new URL(u).searchParams; let b = null;
      if (stop.some(k => u.includes(k))) return new Response("", { status: 451 });
      if (u.includes("coins/markets")) b = [["bitcoin", 64164, [-0.01, 5.10, -1.10, 11.93, -26.10, -46.22]], ["ethereum", 1798.03, [-0.11, 5.67, 6.35, 20.53, -13.87, -47.27]]]
        .map(([id, p, ch]) => Object.assign({ id, current_price: p }, ...["1h", "24h", "7d", "14d", "30d", "1y"].map((k, i) => ({ ["price_change_percentage_" + k + "_in_currency"]: ch[i] }))));
      else if (u.includes("simple/price")) b = { bitcoin: { php: 4079776, usd: 64164 }, ethereum: { php: 114325, usd: 1798.03 } };
      else if (u.includes("market_chart")){ const c = usd[u.includes("/bitcoin/") ? "BTC" : "ETH"];
        b = { prices: Array.from({ length: 366 }, (_, k) => [day0 - (365 - k) * 864e5, c[N - 367 + k]]).concat([[Date.now(), c[N - 1]]]) }; }
      else if (u.includes("bitstamp") && u.includes("/btcusd/")){ const st = +q.get("start") * 1000, lim = +q.get("limit") || 1000;
        b = { data: { pair: "BTC/USD", ohlc: btcAll.map((p, i) => [day0 - (N + D - 1 - i) * 864e5, p]).filter(([t]) => t >= st && t < day0).slice(0, lim)
          .map(([t, p]) => ({ timestamp: String(t / 1000), open: String(p), high: String(p), low: String(p), close: p.toFixed(2), volume: "1" })) } }; }
      else if (u.includes("binance")){ const sy = q.get("symbol").replace("USDT", ""), c = usd[sy], end = +q.get("endTime") || Infinity;
const all = c.map((p, i) => { const o = open(sy, i), op = i ? c[i - 1] : p; return [o, String(op), String(Math.max(op, p) * 1.01), String(Math.min(op, p) * .99), String(p), "1", o + 864e5 - 1]; }).filter(k => k[0] <= end); b = all.slice(-(+q.get("limit") || 500)); }
      return b ? new Response(JSON.stringify(b), { status: 200, headers: { "Content-Type": "application/json" } }) : new Response("", { status: 404 }); };
    try{
      /* a forecast made 41 days ago, already in the record, its ranges wide enough to hold any outcome; and one from the older method, which must not be counted */
      const old = utcD(day0 - 41 * 864e5), c41 = Math.round(usd.BTC[N - 42] * 100) / 100, wide = [-3, -1, 0, 1, 3, .6];
      localStorage.setItem(PK, JSON.stringify({ track: { bitcoin: [{ d: utcD(day0 - 50 * 864e5), c: c41, s: { 7: wide, 30: wide, 91: wide } }, { d: old, c: c41, p: { 7: 0, 30: 0, 91: 0 }, s: { 7: 3, 30: 3, 91: 3, 181: 3 } }] } }));
      location.hash = "#/predictions/bitcoin";
      const fan = () => view.querySelector(".pred .cdl-chart .f80");
      for (let t = 0; t < 300 && !fan(); t++) await sleep(50);
      const tabs = [...view.querySelectorAll(".pred .tabs a")];
      ok("Predictions is its own page, with a tab for Bitcoin and one for Ether, and its own address", !!document.querySelector('#nav a[href="#/predictions"]') && tabs.length === 2 && tabs[0].getAttribute("href") === "#/predictions/bitcoin" && tabs[0].getAttribute("aria-current") === "page" && tabs[1].getAttribute("href") === "#/predictions/ether" && location.hash === "#/predictions/bitcoin", tabs.map(a => a.textContent).join(" "));
      const price = view.querySelector(".pred-price"), moves = [...view.querySelectorAll(".pred-moves > div")].map(d => d.querySelector("small").textContent + " " + d.querySelector("b").textContent);
      ok("it shows the price now in dollars, with the price in your own currency beside it", !!price && price.querySelector(".coin-v").textContent === "$64,164" && /4,079,776/.test((price.querySelector(".coin-s") || {}).textContent || ""), price ? price.textContent.trim() : "no price");
      ok("and how far it has moved over 1 hour, 24 hours, 7, 14 and 30 days and a year, each marked up or down", moves.length === 6 && /^1 hour ▼ 0\.01%$/.test(moves[0]) && /^24 hours ▲ 5\.10%$/.test(moves[1]) && /^14 days ▲ 11\.93%$/.test(moves[3]) && /^1 year ▼ 46\.22%$/.test(moves[5]) && !!view.querySelector(".pred-moves .neg") && !!view.querySelector(".pred-moves .pos"), moves.join(" | "));
      const ch = view.querySelector(".pred .cdl-chart"), nowX = ch ? +ch.querySelector(".now").getAttribute("x1") : NaN, kept0 = JSON.parse(localStorage.getItem(PK) || "{}"), fit = (kept0.fits || {}).bitcoin || {};
      const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], plus = (d, k) => utcD(Date.parse(d + "T00:00:00Z") + k * 864e5), say = (d, long) => MO[+d.slice(5, 7) - 1] + " " + +d.slice(8) + (long || +d.slice(0, 4) !== new Date().getFullYear() ? ", " + d.slice(0, 4) : ""), usd0 = v => "$" + Math.round(v).toLocaleString("en-US"), txt = (el, s) => ((el && el.querySelector(s)) || {}).textContent || "";
      const bodies = ch ? [...ch.querySelectorAll(".cdl .body")] : [], tall = bodies.filter(b => +b.getAttribute("height") > 1.5).length;
      ok("the past is drawn as candles, rising ones and falling ones, each a body and a wick", !!ch && !!ch.querySelector(".cdl.up") && !!ch.querySelector(".cdl.dn") && bodies.length >= 30 && tall > bodies.length / 2 && ch.querySelectorAll(".cdl .wick").length === bodies.length * 2 && !ch.querySelector(".line"), bodies.length + " candles, " + tall + " with a body");
      /* the same sums, the long way round: the closes on the device, plain standard deviations, every past start walked day by day */
      const hc = kept0.hist.coins.bitcoin, dp = kept0.deep.bitcoin, j0 = Math.round((Date.parse(hc.from) - Date.parse(dp.from)) / 864e5), all = dp.c.slice(0, j0).map(v => Math.round(v * hc.c[0] / dp.c[j0] * 100) / 100).concat(hc.c), Tn = all.length - 1;
      const sdOf = (t, w) => { const r = []; for (let i = t - w + 1; i <= t; i++) r.push(Math.log(all[i] / all[i - 1])); const m = r.reduce((a, b) => a + b, 0) / w; return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / w); };
      const starts = []; for (let i = Math.max(365, Tn - 1460); i < Tn; i += 3) starts.push([i, Math.sqrt(sdOf(i, 90) * sdOf(i, 365))]); const vT = Math.sqrt(sdOf(Tn, 90) * sdOf(Tn, 365));

      const wide80 = h => { const a = starts.filter(([i]) => i + h <= Tn).map(([i, v]) => Math.abs(Math.log(all[i + h] / all[i])) * vT / v).sort((x, y) => x - y), p = (a.length - 1) * .8, f = Math.floor(p); return a[f] + (a[f + 1] - a[f]) * (p - f); };
      const r30 = Math.max(...Array.from({ length: 30 }, (_, i) => wide80(i + 1)));
      ok("the 80% range a month out is right: worked out again here, past start by past start", !!fit.r80 && Math.abs(fit.r80[29] - r30) < 2e-4, fit.r80 ? fit.r80[29].toFixed(4) + ", here " + r30.toFixed(4) : "no range");
      const fb = ch && ch.querySelector(".fut-bg"), ahead = ch ? [...ch.querySelectorAll(".col")].filter(c => /· forecast/.test(c.getAttribute("data-tip"))) : [], fx = fan() ? [...fan().getAttribute("d").matchAll(/[ML]([\d.]+) /g)].map(m => +m[1]) : [];
      ok("the forecast is six months, right of Today, with nothing left of the 3-week view, the test of a past date or the text that stood above the chart", !!fb && ahead.length >= 181 && ahead.length <= 184 && fx.length > 160 && fx.every(x => x >= nowX - .05) && /Today/.test(ch.textContent) && /Forecast/.test(ch.textContent) && !view.querySelector('[data-act="pred-test"], .pred-ten, .cdl-chart .ten') && [...view.querySelectorAll('[data-act="pred-span"]')].map(b => b.textContent + b.getAttribute("aria-pressed")).join() === "3 monthsfalse,6 monthstrue" && !/Expected candles|Within 10% of \$|8 times in 10|Test a past date/.test(view.querySelector(".pred").textContent), ahead.length + " days");
      /* the predicted candles, the long way round: every past stretch of three months, its drift out, at the swings of the latest close; those with a usual
         swing; of them, those outside the 80% range the least; of them, the one nearest to all the stretches. Then the next best sharing no day with it */
      const bk = 0, Pn = Tn, sts = []; for (let i = 0; i + 106 <= Pn; i += 3) if (i >= 365 && i >= Pn - 1460){ const v = Math.sqrt(sdOf(i, 90) * sdOf(i, 365)), z = Array.from({ length: 91 }, (_, h) => Math.log(all[i + h + 1] / all[i]) / v), m = z.map((x, h) => x - z[90] * (h + 1) / 91), sw = a => Math.max(0, ...a) - Math.min(0, ...a); sts.push({ i, v, z, m, raw: sw(z), own: sw(m) }); }
      const at = (a, p) => { const s = [...a].sort((x, y) => x - y), j = (s.length - 1) * p, f = Math.floor(j); return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (j - f); }, days3 = Array.from({ length: 30 }, (_, j) => 2 + j * 3), sLo = at(sts.map(s => s.raw), .4), sHi = at(sts.map(s => s.raw), .6);
      const edges = days3.map(h => sts.map(s => Math.abs(s.z[h])).sort((x, y) => x - y)[Math.round((sts.length - 1) * .8)]), cands = sts.filter(s => s.own >= sLo && s.own <= sHi).map(s => ({ i: s.i, v: s.v, out: days3.filter((h, j) => Math.abs(s.m[h]) > edges[j]).length, off: sts.reduce((t, o) => t + days3.reduce((u, h) => u + Math.abs(s.m[h] - o.z[h]), 0), 0) })).sort((a, b) => a.out - b.out || a.off - b.off), won = cands[0] || {}, two = cands.find(c => Math.abs(c.i - won.i) >= 91) || {}, from = ((fit.path || {}).parts || []).map(p => p.from + fit.early);
      ok("the predicted candles replay the right two past stretches, three months each: picked again here from all of them", cands.length > 5 && from.join() === [won.i, two.i].join() && fit.path.back === bk, "days " + from.join(" and ") + ", here " + won.i + " and " + two.i + ", from " + cands.length + " with a usual swing");
      const vP = Math.sqrt(sdOf(Pn, 90) * sdOf(Pn, 365)), of1 = (s, d) => (Math.log(all[s.i + d] / all[s.i]) - Math.log(all[s.i + 91] / all[s.i]) * d / 91) * vP / s.v, lg = d => d <= 91 ? of1(won, d) : of1(two, d - 91), b1 = bk + 1, goes = (b, j) => lg(b + j) - lg(b) * Math.max(0, 1 - j / 91), pxAt = j => 64164 * Math.exp(goes(b1, j));
      const tipOf = j => ahead[j - 1] ? ahead[j - 1].getAttribute("data-tip") : "", some = [1, 10, 30, 60, 89, 100, 140, 180], said = some.map(j => ((tipOf(j).match(/Predicted close\u001f\$([\d,]+)/) || [])[1] || "").replace(/,/g, "")).map(Number);
      ok("and each day's price is those stretches' own, at today's swings, on from the price now, their drift taken out", said.every((v, k) => Math.abs(v / pxAt(some[k]) - 1) < .001) && /Predicted low to high/.test(tipOf(1)), said.join(" ") + ", here " + some.map(j => Math.round(pxAt(j))).join(" "));
      const pcs = ch ? [...ch.querySelectorAll(".pcdl")] : [], pb = pcs.map(c => c.querySelector(".body")), css = (e, k) => getComputedStyle(e)[k], per = Math.ceil(ahead.length / Math.max(1, pcs.length)), closes = ahead.map((_, j) => pxAt(j + 1));
      ok("they are drawn for the whole six months, only right of Today, rising ones hollow and falling ones solid, in a colour of their own", pcs.length > 25 && pcs.length === Math.ceil(ahead.length / per) && pcs.every(c => c.querySelectorAll(".wick").length === 2) && pb.every(b => +b.getAttribute("x") >= nowX - .05) && !!ch.querySelector(".pcdl.up") && !!ch.querySelector(".pcdl.dn") && css(ch.querySelector(".pcdl.up .body"), "fill") === "none" && css(ch.querySelector(".pcdl.dn .body"), "fill") !== css(ch.querySelector(".cdl.dn .body"), "fill") && css(ch.querySelector(".pcdl.up .body"), "stroke") !== css(ch.querySelector(".cdl.up .body"), "stroke") && /Prediction/.test(txt(view, ".pred-legend")) && !/Predicted up/.test(txt(view, ".pred-legend")), pcs.length + " candles, " + pcs.filter(c => c.classList.contains("up")).length + " rising");
      const top = Math.max(...closes.slice(0, 91)), low = Math.min(...closes.slice(0, 91)), turns = (() => { let n = 0, dir = 0, ext = 64164; closes.forEach(c => { if (dir >= 0 && c < ext * .95){ n++; dir = -1; ext = c; } else if (dir <= 0 && c > ext * 1.05){ n++; dir = 1; ext = c; } else if (dir >= 0 ? c > ext : c < ext) ext = c; }); return n; })();
      ok("they rise and fall like a real price, not along a line: a usual swing from lowest to highest over three months, and several turns", (Math.log(top / low)) / vP > sLo * .7 && (Math.log(top / low)) / vP < sHi * 1.4 && turns >= 3, "from " + usd0(low) + " to " + usd0(top) + ", " + turns + " moves of 5% or more");
      { const last2 = +((tipOf(182 - b1).match(/Predicted close\u001f\$([\d,]+)/) || [])[1] || "").replace(/,/g, "");
        ok("and end the second stretch where the price is now, since higher or lower could not be forecast", Math.abs(last2 / 64164 - 1) < .001 && Math.abs(closes[closes.length - 1] / 64164 - 1) < .15, usd0(last2) + ", then " + usd0(closes[closes.length - 1])); }
      ok("it learned from the whole history: the years before the exchange's, from Bitstamp, brought to its level, leaving out today's unfinished day", fit.src === "Binance" && fit.n === N - 2 && fit.early >= D && fit.early + fit.n === D + N - 1 && fit.deepSrc === "Bitstamp" && all.length === fit.early + fit.n, (fit.deepSrc || "no older source") + " " + fit.early + " days, " + fit.src + " " + fit.n);
      const ax = ch ? [...ch.querySelectorAll("text.axis")].map(t => t.textContent).filter(t => !/^[A-Z][a-z]{2}/.test(t)) : [];
      ok("prices along the side are in dollars", ax.length >= 3 && ax.every(t => /^\$[\d,.]+k?$/.test(t)), ax.join(" "));
      const r8 = fit.r80 || [], r5 = fit.r50 || [], nr = fit.near || [];
      ok("its ranges nest, 50% inside 80%, never narrow and widen a lot by six months; the chance of being within 10% only falls", r8.length === 184 && r8.every((v, i) => r5[i] < v && (!i || (v >= r8[i - 1] && r5[i] >= r5[i - 1] && nr[i] <= nr[i - 1]))) && r8[180] > 2 * r8[6], r8.length ? "80% range ±" + r8[6].toFixed(3) + " → ±" + r8[180].toFixed(3) : "none kept");
      const op = c => { const e = view.querySelector(".pred .cdl-chart " + c); return e ? +getComputedStyle(e).opacity : NaN; }, tip = ahead.length ? ahead[ahead.length - 1].getAttribute("data-tip") : "";
      ok("the 50% range is shaded darker than the 80%, and pointing at a day gives both and the chance of being within 10%", op(".f50") > op(".f80") && /80% range/.test(tip) && /50% range/.test(tip) && /Chance of being within 10%\u001f\d+%/.test(tip), "opacity " + op(".f50") + " / " + op(".f80"));
      const tb = view.querySelector(".pred-chart .pred-table"), hd = tb ? [...tb.tHead.rows[0].cells].map(c => c.textContent) : [], rows = tb ? [...tb.tBodies[0].rows].map(r => [...r.cells].map(c => c.textContent)) : [];
      const amt = s => parseFloat(s.replace(/[$,]/g, "")) * (/k$/.test(s) ? 1000 : 1), wk = rows.length ? rows[0][1].split("\u2009–\u2009").map(amt) : [];
      ok("a table gives the ranges at 1 week, 1, 3 and 6 months, in dollars, around the price now", hd.join("|") === "In|80% range|50% range|Within 10% of now" && rows.length === 4 && ["1 week", "1 month", "3 months", "6 months"].every((w, i) => rows[i][0].startsWith(w)) && rows.every(r => /^\$[\d.,]+k?\u2009–\u2009\$[\d.,]+k?$/.test(r[1]) && /^\d+%$/.test(r[3])) && Math.abs(wk[0] / (64164 * Math.exp(-r8[6])) - 1) < .002 && Math.abs(wk[1] / (64164 * Math.exp(r8[6])) - 1) < .002, rows.map(r => r.join(" ")).join(" | "));
      const meth = txt(view, ".pred-chart .pred-method");
      ok("the method is named under the chart, with how many past dates it used, the latest close it knows, the days it replays in both halves, and what is and is not forecast", /volatility-scaled historical simulation/.test(meth) && meth.includes("from " + fit.starts + " past dates, up to the close of " + say(utcD(day0 - 864e5), true) + ".") && fit.starts > 400 && meth.includes("own days from " + [won, two].map(s => say(plus(fit.last, s.i - fit.early - fit.n + 2), true) + " on").join(", then from ") + ", at today’s swings") && /How big the rises and falls are is forecast; the days they come on are not\./.test(meth), meth);
      const chip = view.querySelector(".pred-chart .acc-chip"), bt0 = fit.bt || { h: [], path: [{}, {}] };
      ok("beside the chart, how far off the predicted candles were when tested", !!chip && new RegExp("^Off by " + Math.round(bt0.path[1].all * 100) + "% on average since \\d{4}$").test(chip.textContent), chip ? chip.textContent : "no chip");
      /* How it works: a window over the page, not a panel on it */
      view.querySelector('.pred-method [data-act="pred-acc"]').click(); await sleep(60);
      const acc = dlg.open && dlg.classList.contains("how-dlg") ? dlg : null, accT = acc ? acc.textContent : "";
      ok("'How it works' opens a window over the page with the method and the record; the page keeps no panel of it", !!acc && /How it predicts, and how often it has been right/.test(acc.querySelector("h2").textContent) && !view.querySelector("#pred-acc, .pred-acc"), acc ? "open" : "no window");
      ok("and explains it step by step: the swings, the past dates, the ranges, the predicted candles, and what those can and cannot tell", !!acc && acc.querySelectorAll(".pred-steps > li").length === 4 && ["How big the swings are now", "Volatility-scaled historical simulation", "every third day of the last four years", "Two real stretches of Bitcoin’s past, three months each, one after the other", "Their overall drift is taken out", "picked again after every daily close, and start from the price now", "What the predicted candles can tell you", "Not the days they come on, or which comes first", "none beat “no change” in every period"].every(w => accT.includes(w)));
      const live = acc && acc.querySelector(".pred-live"), lr = live ? [...live.tBodies[0].rows].map(r => [...r.cells].map(c => c.textContent)) : [], offAt = k => "off by " + (Math.abs(c41 / (Math.round(usd.BTC[N - 42 + k] * 100) / 100) - 1) * 100).toFixed(1) + "%";
      ok("the live record checks each kept forecast when its day comes, and leaves out those of the older method", lr.length === 8 && lr[0][0] === "Predicted candles, after 1 week" && lr[0][1] === "1" && lr[0][2] === offAt(7) && lr[1][2] === offAt(30) && lr[2][1] === "0" && lr[2][2] === "—" && lr[2][3] === say(plus(old, 91)) && lr[3][0] === "Predicted candles, after 6 months" && lr[3][1] === "0" && lr[4][0] === "80% range, 1 week" && lr[4][2] === "held 1 of 1" && lr[5][2] === "held 1 of 1" && lr[6][1] === "0" && lr[7][1] === "0", lr.map(r => r.join(" ")).join(" | "));
      ok("and how far off the predicted candles were when tested, beside a flat line, and whether their swing was the right size", /The predicted candles were off by \d+\.\d% on average over three months and by \d+\.\d% over six; in the last two years, by \d+\.\d% and \d+\.\d%\. A flat line would have been off by \d+\.\d% and \d+\.\d%.*Their swing from lowest to highest was usually \d\.\d times what came over three months, and \d\.\d times over six\./.test(txt(acc, ".pred-path-t")) && bt0.path.every(p => p.n > 400 && p.swing > .5 && p.swing < 1.3), txt(acc, ".pred-path-t"));
      const bt = acc && acc.querySelector(".pred-bt");
      ok("the test covers every week there was history for: the predicted candles and the ranges at four distances, and the chance it gave against what happened", !!bt && bt.tHead.rows[0].cells.length === 5 && [...bt.tBodies[0].rows].map(r => r.cells[0].textContent).join("|") === "Predicted candles off by|80% range held|50% range held|Within 10%: forecast|Within 10%: what happened" && /^\d+%$/.test(bt.tBodies[0].rows[0].cells[3].textContent) && /^\d+%$/.test(bt.tBodies[0].rows[0].cells[4].textContent) && bt0.h[0].n > 450, bt ? bt.tBodies[0].rows[0].textContent.replace(/\s+/g, " ") : "no table");
      dlg.close(); await sleep(60);
      view.querySelector(".pred-chart .acc-chip").click(); await sleep(60);
      ok("the accuracy chip opens the same window, and it closes back to the page", dlg.open && dlg.classList.contains("how-dlg") && !!dlg.querySelector(".pred-bt"));
      dlg.close(); await sleep(60);
      /* nothing from after a day is used: a history cut 100 days ago gives the same pick as the whole one asked about that day */
      { const Mo = window.__opus.model, day = all.length - 101, a = Mo.picker(Mo.prep(all.slice(0, day + 1)))(day), A = Mo.prep(all), p = Mo.picker(A); p(day - 200); const b = p(day);
        ok("a forecast uses nothing from after its day, and one worked out week by week is the same as one from scratch", !!a && !!b && a.join() === b.join() && a.every(i => i + 106 <= day), a && b ? "days " + a.join(" ") + " and " + b.join(" ") : "none"); }
      const kept = ((JSON.parse(localStorage.getItem(PK) || "{}").track || {}).bitcoin || []);
      ok("and today's forecast is kept for checking later", kept.length === 3 && kept[2].d === fit.last && [7, 30, 91, 181].every(k => Math.abs(kept[2].p[k] - (bk ? goes(bk, k) : lg(k))) < 2e-3) && [7, 30, 91, 181].every(k => kept[2].s[k] === fit.r80[k - 1]), kept.map(t => t.d).join(" "));
      const sigT = txt(view, ".pred-sig");
      ok("the Signals say which way it leans, the range to allow for, how far the predicted candles swing, that direction is not forecast, and that it is not financial advice", !!view.querySelector(".pred-sig .lean") && /50-day average/.test(sigT) && /allow for anything from \$[\d,]+ to \$[\d,]+: 8 in 10/.test(sigT) && /the predicted candles swing between about \$[\d,]+ and \$[\d,]+, with rises and falls of the usual size/.test(sigT) && /Whether the rise or the fall comes first is not forecast/.test(sigT) && /not financial advice/.test(sigT));
      { const n6 = ahead.length, b3 = view.querySelector('[data-act="pred-span"][data-key="3"]'); b3.focus(); b3.click(); await sleep(60);
        const c3 = view.querySelector(".pred .cdl-chart"), a3 = [...c3.querySelectorAll(".col")].filter(c => /· forecast/.test(c.getAttribute("data-tip"))), t3 = [1, 30, 89].map(j => ((a3[j - 1].getAttribute("data-tip").match(/Predicted close\u001f\$([\d,]+)/) || [])[1])), t6 = [1, 30, 89].map(j => ((tipOf(j).match(/Predicted close\u001f\$([\d,]+)/) || [])[1])), m3 = txt(view, ".pred-chart .pred-method"), chip3 = txt(view, ".pred-chart .acc-chip"), on = document.activeElement;
        ok("3 months shows the first half of the same forecast, closer up, with its own tested accuracy, and the switch keeps its focus", n6 > 180 && a3.length >= 89 && a3.length <= 92 && t3.join() === t6.join() && !m3.includes(", then from ") && chip3.startsWith("Off by " + Math.round(bt0.path[0].all * 100) + "%") && !!on && on.dataset.key === "3" && on.getAttribute("aria-pressed") === "true", a3.length + " days, " + chip3);
        view.querySelector('[data-act="pred-span"][data-key="6"]').click(); await sleep(60);
        ok("and 6 months brings the rest back", [...view.querySelectorAll(".pred .cdl-chart .col")].filter(c => /· forecast/.test(c.getAttribute("data-tip"))).length === n6); }
      location.hash = "#/predictions/ether";
      for (let t = 0; t < 300 && !(/\$1,798/.test((view.querySelector(".pred-price") || {}).textContent || "") && fan()); t++) await sleep(50);
      ok("the Ether tab has Ether's price and its own forecast", /^\$1,798$/.test(view.querySelector(".pred-price .coin-v").textContent) && /114,325/.test(view.querySelector(".pred-price").textContent) && !!fan() && view.querySelector('.pred .tabs a[aria-current="page"]').getAttribute("href") === "#/predictions/ether" && !!((JSON.parse(localStorage.getItem(PK)).fits || {}).ethereum || {}).r80);
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
      try{ view.querySelector('[data-act="pred-refresh"]').click(); await sleep(120);
        ok("offline, the prices and forecast stay on screen and say they are the last ones fetched", /You are offline\. These are the last figures fetched/.test(view.textContent) && !!fan() && /\$1,798/.test(view.querySelector(".pred-price").textContent)); }
      finally { delete navigator.onLine; }
      /* when neither exchange answers: CoinGecko's year of closes, drawn as a line */
      stop = ["binance", "coinbase"]; localStorage.removeItem(PK); location.hash = "#/predictions/bitcoin";
      for (let t = 0; t < 400 && !(view.querySelector(".pred .cdl-chart .line") && fan()); t++) await sleep(50);
      const gk = ((JSON.parse(localStorage.getItem(PK) || "{}").fits || {}).bitcoin || {});
      const how = view.querySelector('.pred-method [data-act="pred-acc"]'); if (how){ how.click(); await sleep(60); }
      const howT = dlg.open && dlg.classList.contains("how-dlg") ? dlg.textContent : ""; if (dlg.open) dlg.close(); await sleep(60);
      ok("when neither Binance nor Coinbase answers, CoinGecko's year of closes stands in, drawn as a line and said so", !!view.querySelector(".pred .cdl-chart .line") && !view.querySelector(".pred .cdl") && !!fan() && gk.src === "CoinGecko" && /Neither Binance nor Coinbase could be reached/.test(view.querySelector(".pred .fx-src").textContent) && gk.early > D && /Tested on every week since/.test(howT), gk.src + " " + gk.n + ", with " + gk.early + " older days");
      /* Ether, with that one year and nothing older: a forecast, but no claim to have been tested */
      location.hash = "#/predictions/ether"; const ek = () => ((JSON.parse(localStorage.getItem(PK) || "{}").fits || {}).ethereum || {});
      for (let t = 0; t < 300 && !(ek().src === "CoinGecko" && /\$1,798/.test((view.querySelector(".pred-price") || {}).textContent || "") && fan()); t++) await sleep(50);
      { const hw = view.querySelector('.pred-method [data-act="pred-acc"]'); if (hw){ hw.click(); await sleep(60); } const eT = dlg.open ? dlg.textContent : ""; if (dlg.open) dlg.close(); await sleep(60);
        ok("with only one year to learn from it still gives a forecast, and says it has not been tested", !!fan() && ek().early === 0 && !ek().bt && !view.querySelector(".acc-chip") && /every third day of the history there is/.test(eT) && /not enough history to test it yet/.test(eT), ek().src + " " + ek().n); }
      stop = [];
      /* the arithmetic itself, on series whose answer is known */
      const M = window.__opus.model, g = M.rng(5), gauss = () => Math.sqrt(-2 * Math.log(1 - g())) * Math.cos(2 * Math.PI * g()), walk = (n, s) => { const c = [100]; for (let i = 1; i < n; i++) c.push(c[i - 1] * Math.exp(s * gauss())); return c; };
      { const b = M.run(walk(3600, .03), 184).bt, w = b.h.slice(0, 2);
        ok("on a random walk of known size, the ranges hold about as often as they say, a week and a month out, and the predicted candles swing about as much as it does", w.every(x => x.c80 > .72 && x.c80 < .9 && x.c50 > .4 && x.c50 < .62) && b.path.length === 2 && b.path[0].n > 200 && b.path[0].swing > .75 && b.path[0].swing < 1.3 && b.path[1].swing > .5 && b.path[1].swing < 1.3 && b.path.every(p => p.all > p.flat && p.all < p.flat * 1.6), b.h.map(x => Math.round(x.c80 * 100) + "%").join(" / ") + b.path.map(p => "; swing " + p.swing.toFixed(2) + " times, off by " + Math.round(p.all * 100) + "% (flat " + Math.round(p.flat * 100) + "%)").join("")); }
      { const c = walk(1600, .03), up = c.concat(c[1599] * 1.25), a = M.run(c, 184), b = M.run(up, 184), same = M.run(c.concat(c[1599]), 184), away = r => a.path.m.slice(0, 90).reduce((t, v, j) => t + Math.abs(v - r.path.m[j]), 0) / 90;
        ok("one new close changes the forecast the same day: after a jump of 25% the ranges widen and the candles move with them, after a still day hardly", b.r80[29] > a.r80[29] * 1.05 && b.r80[90] > a.r80[90] * 1.05 && away(b) > .002 && Math.abs(same.r80[29] / a.r80[29] - 1) < .02 && b.path.back === 0, "a month's 80% range ±" + (a.r80[29] * 100).toFixed(1) + "%, then ±" + (b.r80[29] * 100).toFixed(1) + "%; after a still day ±" + (same.r80[29] * 100).toFixed(1) + "%"); }
      { const calm = M.run(walk(1600, .001), 184), wild = M.run(walk(1600, .12), 184);
        const sp = r => { const m = M.onward(r.path.m, 0, 91); return Math.max(0, ...m) - Math.min(0, ...m); };
        ok("a price that hardly moves is given small swings, and one that jumps every day large ones", sp(calm) < .05 && sp(wild) > .6 && calm.near[90] === 1 && wild.near[90] < .4, "calm ±" + (sp(calm) * 100).toFixed(1) + "%, wild ±" + (sp(wild) * 100).toFixed(0) + "%"); }
    } finally { window.fetch = realFetch; if (pk0 === null) localStorage.removeItem(PK); else localStorage.setItem(PK, pk0); } }

  /* ---- 4b. the bill splitter's sums, against sums done here ---- */
  { const { share, sums } = window.__opus.splitter, rnd = (() => { let x = 20261224; return n => { x = (x * 48271) % 2147483647; return x % n; }; })();
    let bad = "", most = 0;
    for (let k = 0; k < 4000 && !bad; k++){ const n = 1 + rnd(9), w = Array.from({ length: n }, () => rnd(4)), v = (rnd(5) ? 1 : -1) * rnd(900000), all = w.reduce((a, b) => a + b, 0), out = share(v, w, rnd(20));
      if (!all) continue; const sum = out.reduce((a, b) => a + b, 0), off = Math.max(...out.map((o, i) => Math.abs(o - v * w[i] / all))); most = Math.max(most, off);
      if (sum !== v || off >= 1 || out.some((o, i) => !w[i] && o)) bad = JSON.stringify({ v, w, out }); }
    ok("an amount shared any way comes to exactly that amount, each part within a centavo of its true share", !bad, bad || "4,000 tried, at most " + most.toFixed(3) + " of a centavo out");
    const thirds = [0, 1, 2].map(t => share(29000, [1, 1, 1], t)); ok("290.00 between three is 96.67, 96.67 and 96.66, and the odd centavo takes turns", thirds.every(x => x.slice().sort().join() === "9666,9667,9667") && new Set(thirds.map(x => x.indexOf(9666))).size === 3, thirds.join(" | "));
    bad = ""; for (let k = 0; k < 1500 && !bad; k++){ const P = Array.from({ length: 1 + rnd(6) }, (_, i) => ({ id: "p" + i, name: "P" + i })), who = () => Object.fromEntries(P.filter(() => rnd(2)).map(p => [p.id, 1 + rnd(3)]));
      const b = { people: P, items: Array.from({ length: rnd(8) }, (_, i) => ({ id: "i" + i, name: "I", n: 1, a: 1 + rnd(90000), who: who() })), extras: Array.from({ length: rnd(4) }, (_, i) => ({ id: "x" + i, kind: ["service", "tax", "tip", "discount"][rnd(4)], label: "X", a: rnd(20000), pct: rnd(3) ? 0 : 1 + rnd(20), how: ["order", "even", "some"][rnd(3)], who: who() })) };
      const r = sums(b), sub = b.items.reduce((x, i) => x + i.a, 0), add = b.extras.reduce((x, e) => x + (e.kind === "discount" ? -1 : 1) * (e.pct ? Math.round(sub * e.pct / 100) : e.a), 0);
      /* What each person should pay, worked out the long way. */
      const want = P.map(p => b.items.reduce((x, i) => { const w = Object.values(i.who).reduce((a, c) => a + c, 0); return x + (w ? i.a * (i.who[p.id] || 0) / w : 0); }, 0)), had = want.slice();
      b.extras.forEach(e => { const v = (e.kind === "discount" ? -1 : 1) * (e.pct ? Math.round(sub * e.pct / 100) : e.a), some = P.filter(p => e.who[p.id]).length; P.forEach((p, i) => { want[i] += e.how === "some" ? (some && e.who[p.id] ? v / some : 0) : e.how === "even" || !sub ? v / P.length : v * had[i] / sub; }); });
      const lines = b.items.length + b.extras.length * 2 + 1; if (r.total !== sub + add || r.per.reduce((x, p) => x + p.total, 0) + r.rest.a !== r.total || r.per.some((p, i) => Math.abs(p.total - want[i]) > lines)) bad = JSON.stringify(b).slice(0, 300); }
    ok("every bill's shares, and what nobody has yet, come to exactly its total", !bad, bad || "1,500 bills");
    /* Up to three bills in one split, and the spreadsheet of it, read back out of its file. */
    { const sheet = window.__opus.splitSheet, sp = window.__opus.splitter, bill = (n, P) => { const who = () => Object.fromEntries(P.filter(() => rnd(2)).map(p => [p.id, 1 + rnd(3)])); return { id: "b" + n, name: ["Kanto & Sons", "=1+1", ""][n], date: "2026-12-24", items: Array.from({ length: rnd(6) }, (_, i) => ({ id: "i" + n + i, name: "<Item> \"" + i + "\"", n: 1 + rnd(3), a: 1 + rnd(90000), who: who() })), extras: Array.from({ length: rnd(3) }, (_, i) => ({ id: "x" + n + i, kind: ["service", "discount"][rnd(2)], label: "Extra", a: rnd(5000), pct: rnd(2) ? 0 : 1 + rnd(12), how: ["order", "even", "some"][rnd(3)], who: who() })) }; };
      const unzip = async blob => { const u = new Uint8Array(await blob.arrayBuffer()), v = new DataView(u.buffer), out = {}, T = new TextDecoder(); let at = 0; while (v.getUint32(at, true) === 0x04034b50){ const size = v.getUint32(at + 18, true), n = v.getUint16(at + 26, true); out[T.decode(u.subarray(at + 30, at + 30 + n))] = T.decode(u.subarray(at + 30 + n, at + 30 + n + size)); at += 30 + n + size; } return out; };
      let wrong = "", none = "", tried = 0; for (let k = 0; k < 60 && !wrong && !none; k++){ const P = Array.from({ length: 1 + rnd(12) }, (_, i) => ({ id: i ? "p" + i : "me", name: "P" + i, c: i })), b = { ...bill(0, P), people: P }, more = rnd(3); if (more) b.more = Array.from({ length: more }, (_, n) => bill(n + 1, P)); const s = sp.sums(b), one = [b, ...(b.more || [])].map(x => sp.sums({ ...x, more: undefined, people: P })); tried++;
        if (s.total !== one.reduce((x, r) => x + r.total, 0) || s.per.reduce((x, p) => x + p.total, 0) + s.rest.a !== s.total || s.per.some((p, i) => Math.abs(p.total - one.reduce((x, r) => x + r.per[i].total, 0)) > 9)) wrong = JSON.stringify(b).slice(0, 300);
        const g = sheet.grid(b, s, sp.title(b)), z = await unzip(sheet.xlsx(g)), xml = Object.fromEntries(Object.entries(z).map(([n, t]) => [n, new DOMParser().parseFromString(t, "application/xml")])); if (Object.keys(z).length !== 7 || Object.values(xml).some(d => d.querySelector("parsererror"))){ none = "a part does not parse"; break; }
        /* Every formula, worked out again from the cells it names. */
        const cell = new Map([...xml["xl/worksheets/sheet1.xml"].querySelectorAll("c")].map(c => [c.getAttribute("r"), c])), val = r => { const c = cell.get(r), v = c && c.querySelector("v"); return v && c.getAttribute("t") !== "s" ? Math.round(+v.textContent * 100) : 0; }, words = [...xml["xl/sharedStrings.xml"].querySelectorAll("si")].map(x => x.textContent);
        cell.forEach((c, r) => { const f = c.querySelector("f"); if (!f) return; const m = /^SUM\(([A-Z]+)(\d+):[A-Z]+(\d+)\)$/.exec(f.textContent), want = m ? Array.from({ length: m[3] - m[2] + 1 }, (_, i) => val(m[1] + (+m[2] + i))).reduce((x, y) => x + y, 0) : f.textContent.split("+").reduce((x, y) => x + val(y), 0); if (want !== val(r)) none = r + " " + f.textContent + " gives " + want + ", not " + val(r); });
        const last = Math.max(...[...cell.keys()].map(r => +r.replace(/\D/g, ""))); if (val("C" + last) !== s.total || P.some((p, i) => val(String.fromCharCode(68 + i) + last) !== s.per[i].total) || (b.items.length && !words.includes("<Item> \"0\""))) none = none || "the last row is not the shares"; }
      ok("up to three bills add up to one split, and everyone's share of each to their share of all", !wrong, wrong || tried + " splits");
      ok("the Excel file opens to the same figures, and its formulas come to them too", !none, none || tried + " files");
      const me = [{ id: "me", name: "You", c: 0 }], alone = { ...bill(0, me), people: me }, png = await sheet.picture(sheet.grid(alone, sp.sums(alone), "A")), bmp = await createImageBitmap(png); ok("and there is a picture of it", png.type === "image/png" && bmp.width >= 1000 && bmp.height > 300, bmp.width + " by " + bmp.height); bmp.close();
      const m = window.__opus.merge, base = { gone: {}, budgets: {}, budgetU: {} }, a = { ...base, splits: [{ id: "s_a", name: "Mine", u: 5 }, { id: "s_b", name: "Old", u: 1 }] }, names = d => d.splits.map(x => x.name).sort().join(); ok("saved splits sync by the same rule, and a device that does not know them yet takes none away", names(m(a, { ...base, splits: [{ id: "s_b", name: "New", u: 3 }, { id: "s_c", name: "Theirs", u: 2 }] })) === "Mine,New,Theirs" && names(m(a, { ...base, gone: { s_a: 9 }, splits: [] })) === "Old" && names(m(a, base)) === "Mine,Old"); }
    const read = (t, d = "2026-12-24") => window.__opus.receipt.parse(t.split("\n"), d), say = r => r.items.map(i => i.n + "x" + i.name + "=" + i.a).join("; ") + " | " + r.extras.map(x => x.kind + "=" + x.a).join("; ") + " | " + r.total + " " + r.fits;
    const T = [["prices beside the items, with counts, and what was handed over left out", "Kainan sa Kanto\nDec 20, 2026 7:14 PM\n2 Iced Tea 160.00\n1 Sisig 245.00\n3 Garlic Rice 105.00\nTotal 510.00\nCash 1,000.00\nChange 490.00", "2xIced Tea=16000; 1xSisig=24500; 3xGarlic Rice=10500 |  | 51000 true"],
      ["a service charge and a tax that are added on", "BLUE DOOR CAFE\nFlat White 2 @ 150.00 300.00\nCarbonara 1 320.00 320.00\n2x San Mig Light 180.00\nSUBTOTAL 800.00\n10% Service Charge 80.00\nVAT (12%) 96.00\nGRAND TOTAL 976.00", "2xFlat White=30000; 1xCarbonara=32000; 2xSan Mig Light=18000 | service=8000; tax=9600 | 97600 true"],
      ["a tax already in the prices, which is not added again", "Lola's\nBibingka 120.00\nTsokolate 95.00\nVATable Sales 191.96\nVAT 23.04\nTOTAL 215.00", "1xBibingka=12000; 1xTsokolate=9500 |  | 21500 true"],
      ["a column of names, then a column of prices", "Corner Grill\nBurger\nFries\nRoot Beer\nSubtotal\nService Charge\nTotal\n250.00\n90.00\n60.00\n400.00\n40.00\n440.00", "1xBurger=25000; 1xFries=9000; 1xRoot Beer=6000 | service=4000 | 44000 true"],
      ["a senior discount and its VAT", "Panciteria\nPancit Canton 336.00\nLumpia 224.00\nSubtotal 560.00\nLess VAT 60.00\nSenior Citizen Disc (20%) 100.00\nTotal Due 400.00", "1xPancit Canton=33600; 1xLumpia=22400 | discount=10000; discount=6000 | 40000 true"],
      ["a price misread, put right by \"1 @ 490.00\" and the total", "Sample Table\nTomato Soup\n1 pcs @ 240.00 240.00 V\nGarlic Pasta\n1 pcs @ 490.00 430.00 V\nService Charge 73.00\nAMOUNT DUE 803.00", "1xTomato Soup=24000; 1xGarlic Pasta=49000 | service=7300 | 80300 true"],
      ["prices in whole pesos, with centavos only on the totals", "Sample Kitchen\n12 Sample Street, Makati City 1200\nTIN 008-123-456-000\nDate: 12/24/2026 19:42\nTable 12\nCrispy sisig 345\nGarlic rice 95\nIced tea 120\nChicken skin 218\nSubtotal 778.00\nService Charge 77.80\nTotal 855.80", "1xCrispy sisig=34500; 1xGarlic rice=9500; 1xIced tea=12000; 1xChicken skin=21800 | service=7780 | 85580 true"],
      ["a quantity in a column of its own", "SAMPLE HOUSE\nQty  Item  Amount\nChicken skin  2  436\nPork BBQ  1  180\nCoke  3  165\nTOTAL  781.00", "2xChicken skin=43600; 1xPork BBQ=18000; 3xCoke=16500 |  | 78100 true"],
      ["a figure broken by a space", "Sample Cafe\nLatte 1, 250.00\nCake 200. 00\nTotal 1,450.00", "1xLatte=125000; 1xCake=20000 |  | 145000 true"],
      ["words a letter or two off, as a photo gives them", "Sample Cafe\nToast 281.82\nSubttl 281.82\nServlce 28.18\nTotai 310.00", "1xToast=28182 | service=2818 | 31000 true"],
      ["a total whose amount landed on the line above it, and a price written P.56.00 x1", "Sample Cafe\nCorn flakes\nP.56.00 x1 P.56.00\nBibingka 120.00\n176.00\nTOTAL", "1xCorn flakes=5600; 1xBibingka=12000 |  | 17600 true"]];
    for (const [n, t, w] of T) ok("a receipt's text is read: " + n, say(read(t)) === w, say(read(t)));
    for (const [n, t, w] of [["is the line at the top", "Sample Kitchen\nChicken skin 218\nSisig 345\nTotal 563.00", "Sample Kitchen"], ["is never one of the items: with no name at the top it is left empty", "Chicken skin 218\nSisig 345\nTotal 563.00", ""], ["nor an item whose price is on the line below", "Chicken skin\n218\nSisig\n345\nTotal\n563.00", ""], ["nor a date, an address or a number", "12/24/2026 19:42\n14 Sample Street\nTIN 008-123-456\nChicken skin 218.00\nTotal 218.00", ""]]){ const r = read(t); ok("the place on a receipt " + n, r.name === w && r.items[0].name === "Chicken skin", JSON.stringify(r.name)); }
    { const r = read("Pizza 500.00\nBeer 240.00\nTotal 800.00"); ok("one that does not add up is not passed off as if it did", !r.fits && r.total === 80000 && r.items.length === 2, say(r)); }
    { let err = ""; const bits = ["12.50", "x", "2 @", "Total", "VAT", "-", "₱", "1,2", "Tea", "((", "@ 9.99", "0.00", "Service Charge", "\u0000", "99999999999.99", "12/12/12"]; for (let k = 0; k < 600 && !err; k++){ const t = Array.from({ length: rnd(12) }, () => Array.from({ length: 1 + rnd(4) }, () => bits[rnd(bits.length)]).join(" ")).join("\n"); try{ const r = read(t); if (r.items.some(i => !(i.a > 0) || !(i.n >= 1) || !i.name)) err = t; }catch(e){ err = e.message + " on " + t; } } ok("nonsense is read without breaking, and never makes an item without a name or a price", !err, err || "600 tried"); } }

  /* a page asked for in the very moment a window closes: the step Back that the window takes with it must not undo it */
  { let lost = 0; for (let i = 0; i < 6; i++){ location.hash = "#/settings/categories"; await sleep(140); view.querySelector('[data-act="new-category"]').click(); await sleep(160); dlg.querySelector('[data-act="close"]').click(); const t0 = performance.now(); while (dlg.open && performance.now() - t0 < 1500) await sleep(1);
      document.querySelector('a[href="#/accounts"]').click(); await sleep(260); if (location.hash !== "#/accounts" || view.dataset.route !== "accounts") lost++; }
    ok("a page asked for just as a window closes is the page shown", !lost, lost + " of 6 lost"); }
  location.hash = "#/settings/recurring"; await sleep(140);
  { const r = [...view.querySelectorAll(".li.rec")]; ok("a repeating entry's name stands over its details, not run into them", r.length > 0 && r.every(x => { const b = x.querySelector("b").getBoundingClientRect(), d = x.querySelector(".desc-sub").getBoundingClientRect(); return d.top >= b.bottom - 2; }), r.length + " rows"); }
  /* ---- 5. a phone: More as one panel, no money tiles on Transactions, no keyboard until a field is tapped ---- */
  if (matchMedia("(max-width:820px)").matches){
    location.hash = "#/transactions"; await sleep(150);
    ok("on a phone, Transactions has no money in, money out and net tiles", !!view.querySelector(".tx-kpis") && getComputedStyle(view.querySelector(".tx-kpis")).display === "none");
    const more = document.querySelector('#tabbar [data-act="more"]'); more.click(); await sleep(120);
    const mp = document.getElementById("morepop"), links = mp ? [...mp.querySelectorAll(".mb")].map(a => a.getAttribute("href")) : [];
    ok("More opens one panel of six pages: Budgets with Bill Calendar and Bill Splitter, then Loans & investments, Rates, and Settings last (no Reports, no Predictions)", !!mp && mp.matches(":popover-open") && links.join() === ["#/budgets", "#/budgets/bills", "#/budgets/splitter", "#/loans", "#/rates", "#/settings"].join() && more.getAttribute("aria-expanded") === "true", links.join(" "));
    await sleep(260);
    { const bar = document.getElementById("tabbar").getBoundingClientRect(), pan = mp.querySelector(".more-pan").getBoundingClientRect(), cs = [...mp.querySelectorAll(".mb")].map(a => a.getBoundingClientRect());
      ok("in two rows of three, inside the screen and clear of the bar", cs.length === 6 && [0, 3].every(i => cs[i].top === cs[i + 1].top && cs[i].top === cs[i + 2].top) && cs[3].top >= cs[0].bottom && pan.left >= 0 && pan.right <= innerWidth && pan.top >= 0 && pan.bottom <= bar.top, [pan.left, pan.top, pan.right, pan.bottom].map(Math.round).join(" ") + ", bar at " + Math.round(bar.top));
      const y = Math.round(pan.top / 2), hit = document.elementFromPoint(innerWidth / 2, y); ok("a tap beside it lands on the menu and not on the page behind", hit === mp, hit && (hit.id || hit.className));
      const at = location.hash; if (hit) hit.click(); await sleep(260); ok("and only closes it", !mp.matches(":popover-open") && more.getAttribute("aria-expanded") === "false" && location.hash === at && !dlg.open, location.hash); }
    more.click(); await sleep(120);
    mp.querySelector('.mb[href="#/budgets"]').click(); await sleep(220);
    ok("one of them takes you to its page, and the panel goes away", location.hash.startsWith("#/budgets") && !mp.matches(":popover-open") && more.getAttribute("aria-expanded") === "false", location.hash);
    /* the settings pages at this width */
    location.hash = "#/settings/budgets"; await sleep(160);
    { const f = [...view.querySelectorAll(".lim")], cut = f.filter(l => { const i = l.querySelector("input"); return i.scrollWidth > i.clientWidth + 1; }), x = new Set(f.map(l => Math.round(l.getBoundingClientRect().left))); ok("every budget limit shows whole, one under the other", f.length > 3 && !cut.length && x.size === 1, f.length + " limits, " + cut.length + " cut, at " + [...x].join(", ")); }
    { const t = view.querySelector(".tabs"); ok("the settings row fades at the ends that hold more", t.classList.contains("cut") && t.classList.contains("cutl"), t.className); t.scrollLeft = t.scrollWidth; await sleep(80); ok("and not at an end that has been reached", !t.classList.contains("cut") && t.classList.contains("cutl"), t.className); }
    location.hash = "#/settings/accessibility"; await sleep(140);
    { const r = [...view.querySelectorAll(".set-row")].filter(r => r.querySelector(":scope > .switch")); ok("a switch stays beside its words", r.length > 5 && r.every(x => x.querySelector(".switch").getBoundingClientRect().left >= x.querySelector(".t").getBoundingClientRect().right - 1), r.length + " switches"); }
    location.hash = "#/settings/sync"; await sleep(140);
    { const i = view.querySelector('input[name="token"]'); ok("the field for the sync token is a full-height field", !i || i.offsetHeight >= 36, i ? i.offsetHeight + "px" : "sync is on"); }
    if (matchMedia("(hover: none) and (pointer: coarse)").matches){ key("n"); await sleep(140);
      ok("on a touch screen a new entry opens with no field focused, so no keyboard rises", dlg.open && !/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || ""), (document.activeElement || {}).tagName);
      dlg.close(); await sleep(60); }
  }

  /* ---- 6. Erase everything, and Undo: the books and the bill splits, which are kept apart from them ---- */
  { const SK = "opus.generated.split", s0 = localStorage.getItem(SK), sp = window.__opus.splitter, names = () => { const x = JSON.parse(localStorage.getItem(SK) || "{}"); return [(x.cur || {}).name || "-"].concat((x.past || []).map(b => b.name)).join(); };
    const split = (id, name) => ({ id, name, date: D().tx[0] ? D().tx[0].date : "2026-12-24", photo: null, people: [{ id: "me", name: "You", c: 0 }, { id: id + "p", name: "Ana", c: 1 }], items: [{ id: id + "i", name: "Toast", n: 1, a: 12000, who: { me: 1 } }], extras: [], total: 0, tx: "", loans: [] });
    const books = () => { const d = D(); return JSON.stringify([d.accounts, d.tx, d.loans, d.items || [], d.categories, d.splits || []].map(l => l.map(r => [r.id, r.amount, r.name])).concat([d.budgets])); };
    localStorage.setItem(SK, JSON.stringify({ v: 1, cur: split("sR", "Record"), past: [] })); sp.load(); location.hash = "#/budgets/splitter"; await sleep(200); view.querySelector('[data-act="bs-record"]').click(); await sleep(120);
    localStorage.setItem(SK, JSON.stringify({ v: 1, cur: split("sA", "Open"), past: [split("sB", "Earlier")] })); sp.load(); await sleep(80);
    ok("saved splits are listed together, and one kept before there were records says it is on this device only", (() => { const l = [...view.querySelectorAll(".bs-old")].map(x => x.textContent); return l.length === 2 && l.some(t => /Record/.test(t) && !/this device only/.test(t)) && l.some(t => /Earlier.*on this device only/.test(t)); })(), [...view.querySelectorAll(".bs-old")].map(x => x.textContent).join(" | "));
    const b0 = books(), n0 = D().tx.length;
    location.hash = "#/settings/data"; await sleep(150); view.querySelector('[data-act="erase"]').click(); await sleep(80); const says = dlg.textContent;
    ok("Erase says everything it takes, and until when it can be undone", ["account", "entry", "loan", "budget", "bill split", "photo", "file"].every(w => says.includes(w)) && /undo it until the app is closed/.test(says) && /a bill split not saved as a record is not in it/.test(says), says.slice(0, 120));
    await submit(); ok("it empties the books and the bill splits", n0 > 0 && !D().tx.length && !(D().splits || []).length && !D().accounts.length && !localStorage.getItem(SK), D().tx.length + " entries, " + names());
    localStorage.setItem(SK, JSON.stringify({ v: 1, cur: split("sC", "Since"), past: [] })); sp.load();
    key("z", { ctrlKey: true }); await sleep(80); ok("Undo brings both back, and a split begun since is kept with the earlier ones", books() === b0 && names() === "Open,Since,Earlier", names());
    key("z", { ctrlKey: true, shiftKey: true }); await sleep(80); const gone = !D().tx.length && !localStorage.getItem(SK); key("z", { ctrlKey: true }); await sleep(80);
    ok("Redo takes both away again, and Undo brings them back once more", gone && books() === b0 && names() === "Open,Since,Earlier", names());
    key("z", { ctrlKey: true }); await sleep(80);   /* and the record made for this */
    if (s0 === null) localStorage.removeItem(SK); else localStorage.setItem(SK, s0); sp.load(); }

  /* ---- 7. A page left open into the next day, on made-up books and a clock moved on ---- */
  { const raw = localStorage.getItem(KEY), RealDate = window.Date, d = JSON.parse(raw), two = n => String(n).padStart(2, "0"), day = n => { const x = new RealDate(); x.setDate(x.getDate() + n); return x.getFullYear() + "-" + two(x.getMonth() + 1) + "-" + two(x.getDate()); };
    let ahead = 0; window.Date = class extends RealDate { constructor(...a){ if (a.length) super(...a); else super(RealDate.now() + ahead); } static now(){ return RealDate.now() + ahead; } };
    const acc = { id: "a_st", name: "Selftest bank", type: "bank", opening: 5000000 }, e = (id, o) => ({ id, created: new RealDate().toISOString(), kind: "expense", amount: 12300, date: day(0), desc: id, note: "", category: "", accountId: "a_st", toAccountId: "", ...o });
    const books = async o => { ahead = 0; localStorage.setItem(KEY, JSON.stringify({ ...d, accounts: [acc], tx: [], loans: [], items: [], recurring: [], budgets: {}, splits: [], ...o })); window.__opus.reload(); await sleep(80); }, look = async days => { ahead = days * 864e5; document.dispatchEvent(new Event("visibilitychange")); await sleep(120); }, words = q => [...view.querySelectorAll(q)].map(x => x.textContent.replace(/\s+/g, " ").trim());
    try{
      location.hash = "#/transactions"; await sleep(80); await books({ settings: { ...d.settings, period: "30d" }, tx: [e("Lunch")] }); const h0 = words(".day-h").join(); await look(1); const h1 = words(".day-h").join();
      ok("a page left open moves “Today” on when it is looked at the next day, though no record changed", /^Today/.test(h0) && /^Yesterday/.test(h1), h0 + " / " + h1);
      /* Two accounts that earn and a bill, all falling on days nobody looked: added in the order a start adds them, and earning on what repeats. */
      const auto = { accounts: [{ ...acc, rate: 36.5, interestFrom: day(1) }, { ...acc, id: "a_st2", name: "Second", rate: 36.5, interestFrom: day(1) }], recurring: [{ id: "r_st", kind: "income", amount: 1000000, desc: "Selftest pay", category: "", accountId: "a_st", toAccountId: "", note: "", every: "month", until: "", start: day(1), last: day(0) }] };
      const ids = () => rows().map(r => r.dataset.id), int = (n, a) => (D().tx.find(t => t.id === "t_int_" + a + "_" + day(n)) || {}).gross;
      await books({ settings: { ...d.settings, period: "30d", perPage: 0 }, ...auto }); await look(3); const open = ids(), g = [1, 2, 3].map(n => int(n, "a_st")); window.__opus.reload(); await sleep(80); const again = ids();
      ok("entries that add themselves keep their order when the page is opened again, interest above the pay it came after", open.length === 7 && open.join() === again.join() && open.indexOf("t_rep_r_st_" + day(1)) === 6, open.join(" "));
      const base = [5000000], want = []; for (const n of [1, 2, 3]){ const x = Math.round(base[0] * .365 / 365); want.push(x); base[0] += x - Math.round(x * .2) + (n === 1 ? 1000000 : 0); }
      ok("and pay that came in while the page slept earns from the day after it", g.join() === want.join(), g.join() + " for " + want.join());
      /* What was kept, when far more went out than came in */
      const kept = async (i, x) => { await books({ settings: { ...d.settings, period: "this-month" }, tx: [e("Out", { amount: x }), e("In", { kind: "income", amount: i })] }); return words(".hero-stats .kpi:last-child .s").join(); };
      location.hash = "#/overview"; await sleep(80); const k = [await kept(100, 64924000), await kept(10000, 13500), await kept(100000, 25000)]; ok("Kept is a share of income, and words once more than twice the income was spent", k.join("|") === "Spent more than came in|−35% of income|75% of income", k.join(" | "));
    } finally { window.Date = RealDate; localStorage.setItem(KEY, raw); window.__opus.reload(); await sleep(80); } }
  if (innerWidth <= 820){ const o = getComputedStyle(document.documentElement); ok("on a phone the browser's own Back swipe and refresh leave the app's alone", o.overscrollBehaviorX === "none" && o.overscrollBehaviorY === "contain", o.overscrollBehavior); }

  /* The backup it brought in was nobody's sample, so the app looked after it: that is put back too. */
  if (window.__opus.copies){ if (!/copies/.test(care0 || "")) await window.__opus.copies.clear(); if (care0 === null) localStorage.removeItem(CARE); else localStorage.setItem(CARE, care0); }
  window.fetch = liveFetch;
  location.hash = "#/overview";
  const fails = R.filter(x => x.startsWith("FAIL"));
  return { passed: R.length - fails.length, total: R.length, fails, all: R };
})()
