/* SAFE-KEEPING TEST for spendly.html - what stands between the records and losing them.
 *
 *   await eval(await fetch("/source/audit-test/safetest.js", { cache: "reload" }).then(r => r.text()))
 *
 * The second window is a real one: the same page in a hidden frame, which the
 * browser treats as another window of the app. It runs on sample figures only,
 * with sync off, turns them for its length into somebody's own books, and puts
 * everything back. Nothing is downloaded and nothing leaves the machine.
 */
(async function(){
  "use strict";
  const KEY = "opus.generated.v1", CARE = "opus.generated.care", SK = "opus.generated.sync", CDB = "opus.generated.copies";
  const OTHER = ["opus.generated.journal", CARE, SK, "opus.generated.split", "opus.generated.alerts", "opus.generated.files", "opus.generated.unreadable"];
  const D = () => JSON.parse(localStorage.getItem(KEY) || "{}"), no = why => ({ refused: why, passed: 0, total: 0, fails: [] });
  if (!window.__opus || !window.__opus.copies) return no("This page is not spendly.html.");
  if (localStorage.getItem(SK)) return no("Sync is connected here. Disconnect it first: this test changes the books.");
  if (!(D().meta && D().meta.sample)) return no("Load sample data first (Settings › Data). This test changes the books, then puts them back.");
  const sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms){ try{ if (await f()) return true; }catch(e){} await sleep(40); } return false; };
  const R = [], ok = (n, p, d) => R.push((p ? "PASS  " : "FAIL  ") + n + (d !== undefined ? "   (" + d + ")" : ""));
  const saved = localStorage.getItem(KEY), other = OTHER.map(k => localStorage.getItem(k)), home = location.hash, realFetch = window.fetch, realClick = HTMLAnchorElement.prototype.click, files = [];
  const hadDb = indexedDB.databases ? (await indexedDB.databases()).some(d => d.name === CDB) : false, C = window.__opus.copies, view = document.getElementById("view"), dlg = document.getElementById("dlg");
  const set = (k, v) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v), put = d => { localStorage.setItem(KEY, typeof d === "string" ? d : JSON.stringify(d)); window.__opus.reload(); };
  const own = () => { const d = JSON.parse(saved); d.meta = { ...d.meta, sample: false, created: new Date(Date.now() - 60 * 864e5).toISOString() }; return d; };
  const key = (w, k, o = {}) => w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o }));
  const add = async (w, amount) => { const d = w.document.querySelector("#dlg"); await until(() => !d.open && !d.inert, 3000); key(w, "n"); await until(() => d.open && d.querySelector('[name="amount"]'), 3000); await sleep(60); const f = d.querySelector("form"), a = f.querySelector('[name="amount"]'); a.value = amount; a.dispatchEvent(new w.Event("input", { bubbles: true })); f.requestSubmit(); await until(() => !d.open, 3000); };
  const has = (...c) => c.every(a => D().tx.some(t => t.amount === a)), toastText = () => [...document.querySelectorAll(".toast")].map(t => t.textContent).join(" | "), press = async (s, ms = 160) => { const b = document.querySelector(s); if (!b) throw new Error("nothing to press at " + s); b.click(); await sleep(ms); };
  const seen = w => w.document.querySelector("#view").innerText; let fr = null;
  HTMLAnchorElement.prototype.click = function(){ if (this.download) files.push(this.download); else realClick.call(this); };
  window.fetch = async () => { throw new TypeError("blocked by the test"); };
  try{
    /* ---- two windows ---- */
    put(own()); location.hash = "#/transactions"; await sleep(200);
    fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;left:0;top:0;width:900px;height:700px;opacity:0;pointer-events:none"; fr.src = location.pathname + "?second#/transactions"; document.body.appendChild(fr);
    await until(() => fr.contentWindow.__opus && fr.contentDocument.querySelector("#view [data-row]"), 9000); const W = fr.contentWindow; W.fetch = window.fetch;
    await add(W, "111.11"); ok("an entry added in one window appears in the other without a reload", has(11111) && await until(() => /111\.11/.test(seen(window))), document.hidden ? "this page is behind another, so it waits to be looked at" : "in front");
    await add(window, "222.22"); ok("and an entry added here next leaves it where it was", has(11111, 22222)); ok("both windows then show both", await until(() => /222\.22/.test(seen(W)) && /111\.11/.test(seen(W)) && /222\.22/.test(seen(window)) && /111\.11/.test(seen(window))));
    /* A window that has not heard: what is written here in this window's own name sends it no word. */
    { const d = D(); d.tx.push({ ...d.tx.find(t => t.amount === 11111), id: "t_unheard", amount: 33333 }); localStorage.setItem(KEY, JSON.stringify(d)); await add(window, "444.44"); ok("a window that was asleep takes in what it missed before it saves", has(33333, 44444), D().tx.length + " entries"); }
    { const id = D().tx.find(t => t.amount === 44444).id; key(window, "z", { ctrlKey: true }); await sleep(120); ok("Undo then takes back only the change made here", !D().tx.some(t => t.id === id) && has(11111, 22222, 33333)); }
    await until(() => /333\.33/.test(seen(W))); await add(W, "555.55"); await until(() => /555\.55/.test(seen(window))); key(window, "z", { ctrlKey: true }); await sleep(120); ok("Undo here takes back the last change even when the other window made it", !has(55555) && has(11111, 22222, 33333) && await until(() => !/555\.55/.test(seen(W))));
    { const id = D().tx.find(t => t.amount === 22222).id; location.hash = "#/transactions?entry=" + id; const open = await until(() => dlg.open); await add(W, "666.66"); await sleep(400); const f = dlg.querySelector("form"), a = f && f.querySelector('[name="amount"]'); if (a) a.value = "777.77"; if (f) f.requestSubmit(); await until(() => !dlg.open, 3000);
      ok("a form open here is not disturbed by a change there, and saving it keeps both", open && D().tx.find(t => t.id === id).amount === 77777 && has(66666)); }
    { await add(W, "654.32"); await until(() => /654\.32/.test(seen(window))); const id = D().tx.find(t => t.amount === 65432).id; location.hash = "#/transactions?entry=" + id; const open = await until(() => dlg.open); key(W, "z", { ctrlKey: true }); const gone = await until(() => !D().tx.some(t => t.id === id)); await sleep(300); const f = dlg.querySelector("form"), a = f && f.querySelector('[name="amount"]'); if (a) a.value = "999.99"; if (open && f) f.requestSubmit(); await until(() => /was not saved/.test(toastText())); await sleep(200); if (dlg.open) dlg.close();
      ok("saving a form whose entry the other window has deleted says so, and changes nothing else", open && gone && !D().tx.some(t => t.amount === 99999) && has(11111, 77777, 33333, 66666) && /was not saved/.test(toastText()), toastText().slice(-140)); }
    { const p0 = D().settings.privacy; key(window, "."); await sleep(200); await add(W, "888.88"); const flipped = !!D().settings.privacy !== !!p0; key(window, "."); await sleep(200); ok("a preference changed in one window is not put back by the other", flipped && has(88888) && !!D().settings.privacy === !!p0); }
    { const n = D().tx.length; location.hash = "#/settings/data"; await sleep(200); await press('#view [data-act="erase"]'); dlg.querySelector("form").requestSubmit(); await sleep(500); const empty = await until(() => !fr.contentDocument.querySelector("#view [data-row]")); W.dispatchEvent(new W.Event("focus")); W.document.dispatchEvent(new W.Event("visibilitychange")); await sleep(200);
      ok("erasing in one window empties the other, which does not bring anything back", n > 0 && empty && !D().tx.length); key(window, "z", { ctrlKey: true }); await sleep(200); ok("and undoing the erase brings it back to both", D().tx.length === n && await until(() => !!fr.contentDocument.querySelector("#view [data-row]"))); }
    { localStorage.setItem(SK, JSON.stringify({ token: "made_up", gist: "g_x", login: "someone", last: 1 })); W.localStorage.removeItem("x"); W.dispatchEvent(new W.StorageEvent("storage", { key: SK })); await sleep(100); const on = !W.document.querySelector("#side-sync").hidden; let asked = 0; W.fetch = async () => { asked++; throw new TypeError("blocked"); };
      localStorage.removeItem(SK); W.dispatchEvent(new W.StorageEvent("storage", { key: SK })); await sleep(80); const n0 = asked; await add(W, "12.34"); await sleep(1900); ok("sync disconnected in one window is off in the other, which does not keep the token", on && W.document.querySelector("#side-sync").hidden && asked === n0 && localStorage.getItem(SK) === null, asked + " requests"); }
    fr.remove(); fr = null;

    /* ---- the copies ---- */
    await C.clear(); put(own()); await sleep(50); const n = D().tx.length;
    ok("with no copies made, no file store is made either", !indexedDB.databases || !(await indexedDB.databases()).some(d => d.name === CDB));
    await add(window, "19.19"); ok("a copy is made a few seconds after a change", await until(() => C.list.length === 1, 7000), C.list.length + " copies"); const day = C.list[0] && C.list[0].day, text = day && (await C.get(day)).text;
    ok("it holds every record, and is the same text as the books", text === localStorage.getItem(KEY) && C.list[0].n.tx === n + 1);
    { const q = await new Promise((y, x) => { const r = indexedDB.open(CDB, 1); r.onsuccess = () => y(r.result); r.onerror = x; }), t = q.transaction("days", "readwrite"); for (let i = 1; i <= 9; i++){ const at = Date.now() - i * 864e5, d = new Date(at), iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); t.objectStore("days").put({ day: iso, at, n: { tx: n, accounts: 3 }, text: JSON.stringify(own()) }); } await new Promise(r => { t.oncomplete = r; }); q.close();
      await add(window, "20.20"); await C.write(); await C.look(); ok("seven days are kept and the older ones go, today's being the latest state", C.list.length === 7 && C.list[0].day === day && C.list[0].n.tx === n + 2, C.list.map(x => x.day).join(" ")); }
    location.hash = "#/settings/data"; await sleep(250); ok("Settings says how new the newest is", /The newest is from today/.test(view.innerText)); await press('#view [data-act="copies"]', 300); ok("and lists all seven with a Restore each", dlg.querySelectorAll('[data-act="copy-ask"]').length === 7);
    await press('#dlg [data-act="copy-ask"][data-key="' + C.list[1].day + '"]', 300); const asks = dlg.textContent; dlg.querySelector("form").requestSubmit(); await until(() => D().tx.length === n, 2500); ok("restoring one asks first, then brings that day back", /yesterday/.test(asks) && D().tx.length === n && !has(1919), asks.slice(0, 120)); key(window, "z", { ctrlKey: true }); await sleep(200); ok("and it can be undone", has(1919, 2020) && D().tx.length === n + 2);

    /* ---- records that cannot be read ---- */
    const good = localStorage.getItem(KEY); C.erase(false); await C.write();
    for (const [w, bad] of [["cut short", good.slice(0, -40)], ["not books at all", '{"hello":1}'], ["null", "null"], ["a list with a hole in it", good.replace('"tx":[', '"tx":[null,')]]){
      put(bad); await sleep(60); const page = /could not be read/.test(view.innerText); key(window, "n"); await sleep(60); const shut = !dlg.open; key(window, "."); key(window, "z", { ctrlKey: true }); document.dispatchEvent(new Event("visibilitychange")); location.hash = "#/accounts"; await sleep(120);
      ok("records " + w + ": the app says so, and writes nothing over them", page && shut && localStorage.getItem(KEY) === bad && /could not be read/.test(view.innerText)); }
    put(good.slice(0, -40)); await C.look(); location.hash = "#/overview"; await sleep(150); const shown = [...view.querySelectorAll(".choice")].map(b => b.dataset.act).join(" ");
    ok("it offers the newest copy, a backup, and the unreadable text as a file", /copy-restore/.test(shown) && /import/.test(shown) && /broken-save/.test(shown) && !/sync-restore/.test(shown), shown); ok("and nothing else on the page can be pressed", getComputedStyle(document.querySelector(".side")).display === "none" && getComputedStyle(document.getElementById("tabbar")).display === "none");
    await press('#view [data-act="broken-save"]'); ok("the unreadable text can be saved", files.length === 1 && /unreadable/.test(files[0]), files.join());
    { localStorage.setItem("opus.generated.files", "1"); await window.__opus.sweep(); ok("photos are left alone while the records are unreadable", localStorage.getItem("opus.generated.files") === "1"); set("opus.generated.files", other[OTHER.indexOf("opus.generated.files")]); }
    await press('#view [data-act="copy-restore"]', 300); await until(() => !view.querySelector(".welcome"), 3000); ok("restoring brings every record back", JSON.stringify(D().tx.map(t => t.id)) === JSON.stringify(JSON.parse(good).tx.map(t => t.id)) && /Your records are back/.test(toastText()) && !!view.querySelector(".hero-v"), D().tx.length + " entries");
    await C.look(); const aside = C.list.find(x => x.aside); ok("and the unreadable text is still kept, set aside", !!aside && (await C.get(aside.day)).text === good.slice(0, -40)); key(window, "z", { ctrlKey: true }); await sleep(100); ok("Undo cannot take the restored records away again", D().tx.length === JSON.parse(good).tx.length);
    put(good.slice(0, -40)); await sleep(80); await press('#view [data-act="broken-new"]', 250); dlg.querySelector("form").requestSubmit(); await until(() => localStorage.getItem(KEY) !== good.slice(0, -40), 2500); await sleep(150); ok("starting again is asked first, empties the app, and still keeps the text", !D().tx.length && /ledger/.test(view.innerText) && C.list.filter(x => x.aside).length === 2);

    /* From sync, against a stand-in for GitHub. */
    { const all = JSON.parse(good), asked = []; localStorage.setItem(SK, JSON.stringify({ token: "made_up", gist: "g_x", login: "someone", last: 1 })); put(good.slice(0, -40));
      window.fetch = async (u, o = {}) => { asked.push(o.method || "GET"); return new Response(JSON.stringify({ id: "g_x", files: { "opus-generated-books.json": { truncated: false, content: JSON.stringify({ app: "opus-generated", ...all, sample: false }) } } }), { status: 200, headers: { "Content-Type": "application/json" } }); };
      document.dispatchEvent(new Event("visibilitychange")); await sleep(1700); ok("while the records are unreadable, sync sends nothing", !asked.length, asked.join()); await press('#view [data-act="sync-restore"]', 300); await until(() => !!view.querySelector(".hero-v"), 3000);
      ok("sync can bring every record back", all.tx.every(t => D().tx.some(x => x.id === t.id && x.amount === t.amount)) && D().accounts.length === all.accounts.length && D().categories.length === all.categories.length && !D().meta.sample, D().tx.length + " entries"); await sleep(1900); localStorage.removeItem(SK); window.fetch = async () => { throw new TypeError("blocked by the test"); }; put(good); }
    /* From a backup, chosen the way the file window hands it over. */
    { const give = async text => { const dt = new DataTransfer(), i = document.getElementById("file"); dt.items.add(new File([text], "backup.json", { type: "application/json" })); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); await sleep(500); };
      const bad = good.slice(0, -40); put(bad); await give(good.replace('"tx":[', '"tx":[null,')); ok("a damaged backup is turned away", localStorage.getItem(KEY) === bad && /not a backup this app understands/.test(toastText())); await give(good); ok("a whole one brings every record back", D().tx.length === JSON.parse(good).tx.length && !!view.querySelector(".hero-v")); }
    /* No room to save: said so, kept, and saved with the next change, with what came from elsewhere. */
    { const real = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v){ if (k === KEY) throw new DOMException("full", "QuotaExceededError"); return real.call(this, k, v); }; let said; try{ await add(window, "31.31"); said = /Could not save/.test(toastText()) && !has(3131); } finally{ Storage.prototype.setItem = real; }
      const d = D(); d.tx.push({ ...d.tx[0], id: "t_elsewhere", amount: 3232, u: Date.now() }); localStorage.setItem(KEY, JSON.stringify(d)); await add(window, "33.33"); ok("a change there was no room for is kept, and saved with the next one", said && has(3131, 3232, 3333)); }

    /* ---- the reminder ---- */
    const nudge = () => !!view.querySelector(".nudge"), fresh = async (c, d = own()) => { set(CARE, c && JSON.stringify(c)); put(d); location.hash = "#/overview"; await sleep(160); };
    await fresh(null); ok("books two months old and never backed up bring a reminder", nudge()); { const d = own(); d.meta.created = new Date().toISOString(); await fresh(null, d); ok("new ones do not", !nudge()); }
    await fresh(null); await press('#view [data-act="backup-later"]'); ok("Later puts it off for a week", !nudge() && JSON.parse(localStorage.getItem(CARE)).later > Date.now() + 6 * 864e5); await fresh(null); const f0 = files.length; await press('#view .nudge [data-act="export-json"]'); ok("backing up saves the file and ends it", files.length === f0 + 1 && !nudge() && JSON.parse(localStorage.getItem(CARE)).exported > 0);
    { const d = own(), at = Date.now() - 40 * 864e5; d.tx.forEach(t => { t.u = at - 1e6; }); ["accounts", "categories", "loans", "items", "recurring"].forEach(k => (d[k] || []).forEach(r => { r.u = at - 1e6; })); await fresh({ exported: at }, d); const quiet = !nudge(); d.tx[0].u = at + 1e6; await fresh({ exported: at }, d); ok("a month after a backup it returns only if something has changed since", quiet && nudge()); }
    await fresh(null, JSON.parse(saved)); ok("sample figures bring none", !nudge());

    /* ---- erase, and the copies ---- */
    await C.clear(); put(own()); await C.write(); location.hash = "#/settings/data"; await sleep(200); await press('#view [data-act="erase"]'); const says = dlg.textContent; dlg.querySelector("form").requestSubmit(); await sleep(400); key(window, "z", { ctrlKey: true }); await sleep(150); await C.begin(); await C.look(); ok("undoing an erase keeps the copies", C.list.length === 1);
    key(window, "z", { ctrlKey: true, shiftKey: true }); await sleep(200); const left = C.list.length; await C.begin(); ok("an erase that stands takes the copies too, the next time the app opens", /automatic copy/.test(says) && left === 1 && !C.list.length && !D().tx.length && !JSON.parse(localStorage.getItem(CARE) || "{}").erased);
    put(JSON.parse(saved)); ok("sample figures are never copied", await C.write() === false && !C.list.length);
  }catch(e){ ok("the test ran to the end", false, (e && e.message) + " " + String(e && e.stack || "").split("\n")[1]); }
  finally{
    if (fr) fr.remove(); if (dlg.open) dlg.close(); await C.clear(); HTMLAnchorElement.prototype.click = realClick;
    localStorage.setItem(KEY, saved); OTHER.forEach((k, i) => set(k, other[i])); window.__opus.reload(); location.hash = home || "#/overview"; await sleep(80); window.fetch = realFetch;
  }
  ok("everything is put back, and no file store is left behind", localStorage.getItem(KEY) === saved && OTHER.every((k, i) => localStorage.getItem(k) === other[i]) && (hadDb || !indexedDB.databases || !(await indexedDB.databases()).some(d => d.name === CDB)));
  const fails = R.filter(x => x.startsWith("FAIL")); return { passed: R.length - fails.length, total: R.length, fails, all: R };
})()
