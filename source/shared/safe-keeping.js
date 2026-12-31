/* =============================================================================
   10c. SAFE KEEPING - what stands between the records and losing them.
   - Two windows of the app on one device stay in step.
   - Records that cannot be read are never written over.
   - A copy is kept of each of the last seven days the app was used.
   - The browser is asked not to clear the records on its own.
   - Without sync, a month without a backup brings a reminder.
   ============================================================================= */
/* Kept beside the books, for this device only: when it last asked the browser,
   last exported, put a reminder off, whether there are copies, and an erase
   the copies have yet to follow. */
const CARE = "opus.generated.care", DAY = 864e5;
const care = {
  get(){ try{ return JSON.parse(localStorage.getItem(CARE) || "null") || {}; }catch(e){ return {}; } },
  set(p){ const c = { ...care.get(), ...p }; Object.keys(c).forEach(k => { if (!c[k]) delete c[k]; });
    try{ if (Object.keys(c).length) localStorage.setItem(CARE, JSON.stringify(c)); else localStorage.removeItem(CARE); }catch(e){} }
};
/* Somebody's own records: not sample figures, not an empty app, and readable. */
const ownBooks = () => !broken && !(S.meta && S.meta.sample) && !!(S.accounts.length || S.tx.length || S.loans.length || (S.items || []).length || (S.splits || []).length);

/* ---- two windows ----
   Every change is saved as it is made, so what another window saved is this
   window's books plus that change, and is taken as it stands. It is put into
   the records already here, one by one, rather than in place of them: a form
   that is open holds on to the record it is changing. */
function adopt(d){
  const here = new Map(); SYNCED.forEach(k => (S[k] || []).forEach(r => here.set(k + ":" + r.id, r)));
  SYNCED.forEach(k => { d[k] = (d[k] || []).map(r => { const o = here.get(k + ":" + r.id); if (!o || o === r) return r;
    Object.keys(o).forEach(f => { if (!(f in r)) delete o[f]; }); return Object.assign(o, r); }); });
  Object.keys(S).forEach(k => { if (!(k in d)) delete S[k]; });
  Object.assign(S, d);
}
/* The line of changes comes from the other window too, so Undo here takes back
   the last change wherever it was made. Older steps only this window knows,
   among them the whole copy behind an Erase, stay underneath. */
function takeJournal(){
  const mine = past.slice(), last = mine.length ? mine[mine.length - 1].id : "";
  past.length = 0; log.length = 0; loadJournal();
  const i = past.length ? mine.findIndex(h => h.id === past[0].id) : -1;
  past.unshift(...(i >= 0 ? mine.slice(0, i) : mine.slice(0, mine.map(h => !!h.whole).lastIndexOf(true) + 1)));
  if ((past.length ? past[past.length - 1].id : "") !== last) future.length = 0;
}
/* Takes what another window has saved since this one last looked. It is asked
   before every change, as well as when the browser says so: a window that was
   asleep may not have heard yet. */
function catchUp(){
  let now; try{ now = localStorage.getItem(KEY); }catch(e){ return false; }
  if (now === null || now === disk) return false;
  if (broken){ reread(); return true; }
  const d = readBooks(now); if (!d) return false;   /* these are whole, and go back over it at the next save */
  const look = JSON.stringify(S.settings);
  /* Changes there was no room to save are kept, and joined to the others. */
  adopt(unsaved ? { ...mergeBooks(S, d), settings: d.settings } : d);
  disk = now; bump(); primeSigs(); takeJournal();
  if (JSON.stringify(S.settings) !== look) applyTheme();
  scheduleSync(); return true;
}
/* Everything read from the device again, as a reload would. */
function reread(){
  S = load(); sync = readSync(); primeSigs(); bump(); past.length = 0; future.length = 0; log.length = 0; loadJournal();
  applyTheme(); render(); paintSyncLine(); Splitter.load();
}
const showCaught = () => { if (document.hidden) stale = true; else freshen(); };
{ let t = 0; const step = () => { if (catchUp()) return showCaught(); if (!broken){ takeJournal(); const p = $("#histpop"); if (p && popOpen(p)) paintHistory(); } };
  addEventListener("storage", ev => {
    /* Sync connected or disconnected in one window is so in all of them. */
    if (ev.key === SYNC_KEY || ev.key === null){ sync = readSync(); paintSync(); }
    if (ev.key === KEY || ev.key === JOURNAL || ev.key === null){ clearTimeout(t); t = setTimeout(step, 60); } });
  addEventListener("pageshow", ev => { if (ev.persisted) step(); }); }

/* ---- a copy of each day ----
   In a file store of its own (IndexedDB), apart from the books: the last state
   of each of the seven latest days the app was used. Sample figures are not
   copied. Photos and files are not in the copies, and neither is the sync
   token. Records that could not be read are set aside here too. */
const Copies = (() => {
  const DB = "opus.generated.copies", KEEP = 7, ASIDE = "unreadable-"; let db = null, t = 0, last = "", list = [];
  const open = () => db || (db = new Promise((yes, no) => { const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("days", { keyPath: "day" });
    q.onsuccess = () => { const d = q.result; d.onversionchange = () => { d.close(); db = null; }; d.onclose = () => { db = null; }; yes(d); };
    q.onerror = () => no(q.error); }).catch(e => { db = null; throw e; }));
  const run = async (mode, fn) => { const d = await open(); return new Promise((yes, no) => { const x = d.transaction("days", mode), q = fn(x.objectStore("days")); x.oncomplete = () => yes(q ? q.result : undefined); x.onerror = x.onabort = () => no(x.error || new Error("The copies could not be reached.")); }); };
  const some = () => !!care.get().copies;
  const newest = (a, b) => b.at - a.at;
  /* What there is, newest first, without the records themselves. */
  async function look(){ let all = []; if (some()) try{ all = await run("readonly", s => s.getAll()); }catch(e){}
    list = all.map(({ day, at, n }) => ({ day, at, n, aside: day.startsWith(ASIDE) })).sort(newest); return list; }
  async function put(r){ await run("readwrite", s => s.put(r)); if (!some()) care.set({ copies: 1 }); await look();
    const old = list.filter(x => !x.aside).slice(KEEP).concat(list.filter(x => x.aside).slice(2));
    if (old.length){ await run("readwrite", s => { old.forEach(x => s.delete(x.day)); }); await look(); } }
  async function write(){
    clearTimeout(t); t = 0; if (!ownBooks()) return false; const text = JSON.stringify(S), day = today(); if (text === last) return false;
    try{ await put({ day, at: Date.now(), n: { tx: S.tx.length, accounts: S.accounts.length }, text }); last = text; return true; }catch(e){ return false; }
  }
  /* A few seconds after a change, however many follow it. */
  const note = () => { if (!t && ownBooks()) t = setTimeout(write, 4000); };
  document.addEventListener("visibilitychange", () => { if (document.hidden && t) write(); });
  /* Erase takes the copies as well, the next time the app opens, as it does the
     photos: until then it can be undone, and undoing it keeps them. */
  async function begin(){
    const e = care.get().erased; await look();
    if (e){ const old = list.filter(x => x.at <= e);
      try{ if (old.length === list.length) await clear(); else await run("readwrite", s => { old.forEach(x => s.delete(x.day)); }); care.set({ erased: 0 }); await look(); }catch(x){} }
    if (ownBooks() && !list.some(x => x.day === today())) await write();
  }
  async function clear(){ clearTimeout(t); t = 0; last = ""; if (db){ try{ (await db).close(); }catch(e){} db = null; }
    await new Promise(r => { const q = indexedDB.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = () => r(); }); care.set({ copies: 0 }); list = []; }
  /* Text that could not be read, put where it stays until somebody wants it. */
  async function aside(text){
    try{ const at = Date.now(); await put({ day: ASIDE + at, at, n: null, text }); return true; }catch(e){}
    try{ localStorage.setItem("opus.generated.unreadable", text); return true; }catch(e){ return false; }
  }
  return { note, write, begin, look, clear, aside, get: day => run("readonly", s => s.get(day)), get list(){ return list; }, erase: on => care.set({ erased: on ? Date.now() : 0 }) };
})();
const timeText = at => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const whenText = at => { const d = iso(new Date(at)), t = today(); return (d === t ? "today" : d === addDays(t, -1) ? "yesterday" : fmtDate(d)) + ", " + timeText(at); };
const holds = n => n ? n.tx.toLocaleString() + (n.tx === 1 ? " entry" : " entries") + ", " + n.accounts + (n.accounts === 1 ? " account" : " accounts") : "";
const Cap = s => s[0].toUpperCase() + s.slice(1);
async function openCopies(){
  await Copies.look(); const l = Copies.list; if (!l.length) return toast("There are no copies yet. The first is made a few seconds after a change.");
  openDialog(`<form data-form="copies">${head("Automatic copies")}<div class="dlg-b copies"><p class="muted">Each is how your records were when you last changed them that day. Photos and files are not in them.</p>
    <div>${l.slice().sort((a, b) => a.aside - b.aside || b.at - a.at).map(x => x.aside ? setRow("Unreadable records", "Set aside " + whenText(x.at), `<button type="button" class="btn btn-sm" data-act="copy-save" data-key="${esc(x.day)}">Save as file</button>`)
      : setRow(Cap(whenText(x.at)), holds(x.n), `<button type="button" class="btn btn-sm" data-act="copy-ask" data-key="${esc(x.day)}">Restore</button>`)).join("")}</div></div></form>`);
}
/* ---- putting records back ----
   Used from Settings, and from the page that shows when the records could not
   be read. There, the unreadable text is set aside first; if there is no room
   for it, nothing else happens until it has been saved as a file. */
let textSaved = false;
async function mend(then){
  if (!broken) return then();
  if (!await Copies.aside(broken) && !textSaved) return toast("There is no room to set the unreadable records aside. Save them as a file first.", { tone: "neg", ms: 6000 });
  broken = ""; then(); past.length = 0; future.length = 0; saveJournal();
}
async function restoreCopy(day){
  let c = null; try{ c = await Copies.get(day); }catch(e){} const d = c && readBooks(c.text);
  if (!d) return toast("That copy could not be read.", { tone: "neg" });
  const was = !!broken;
  mend(() => { commit("Restored the copy from " + whenText(c.at), () => { S = d; }, { quiet: was }); applyTheme(); go("overview"); render();
    if (was) toast("Your records are back: " + holds({ tx: S.tx.length, accounts: S.accounts.length }) + "."); });
}
async function restoreFromSync(){
  try{ const remote = await readGist(sync.gist); if (!remote || !(remote.tx || []).length && !(remote.accounts || []).length) return toast("The gist holds no records yet.", { tone: "neg" });
    mend(() => { commit("Brought back from sync", () => { const b = blank(); S = mergeBooks({ ...b, categories: (remote.categories || []).length ? [] : b.categories }, remote); S.meta.sample = !!remote.sample; }, { quiet: true }); go("overview"); render(); toast("Your records are back: " + holds({ tx: S.tx.length, accounts: S.accounts.length }) + "."); }); }
  catch(e){ toast(e && e.message ? e.message : "GitHub could not be reached.", { tone: "neg" }); }
}
function vBroken(){
  const l = Copies.list.filter(x => !x.aside), c = l[0];
  return `<div class="welcome"><h2>Your records could not be read.</h2>
    <p>What is left of them is still on this device, and nothing has been written over it. Choose how to bring them back.</p>
    <div class="choices">
      ${c ? `<button class="choice" type="button" data-act="copy-restore" data-key="${esc(c.day)}">${icon("history", 20)}<b>Restore the copy from ${whenText(c.at)}</b><span>${holds(c.n)}, kept automatically on this device.</span></button>` : ""}
      ${syncOn() ? `<button class="choice" type="button" data-act="sync-restore">${icon("sync", 20)}<b>Bring them back from sync</b><span>From the private gist on your own GitHub account.</span></button>` : ""}
      <button class="choice" type="button" data-act="import">${icon("upload", 20)}<b>Import a backup</b><span>A file you exported from this app earlier.</span></button>
      <button class="choice" type="button" data-act="broken-save">${icon("download", 20)}<b>Save the unreadable file</b><span>What is left of the records, as it is. Worth keeping until yours are back.</span></button>
    </div>
    <div class="empty-acts mend-more">${l.length > 1 ? `<button type="button" class="btn" data-act="copies">Older copies</button>` : ""}<button type="button" class="btn btn-ghost btn-danger" data-act="broken-new">Start again with nothing</button></div></div>`;
}
/* Nothing else can be opened until this is settled, so nothing else is shown. */
function paintBroken(){ document.title = "Spend Tracker"; $("#title").textContent = ""; const v = $("#view"); v.dataset.route = "mend"; v.innerHTML = vBroken(); }

/* ---- the browser's own promise ----
   A browser short of space may clear what a site keeps, unless it has agreed
   not to. It is asked once somebody has records of their own, at most once a
   month: some browsers put the question to the person. */
const Keep = { on: null,
  can: () => !!(navigator.storage && navigator.storage.persist && navigator.storage.persisted),
  async look(){ if (!Keep.can()) return; const was = Keep.on; try{ Keep.on = await navigator.storage.persisted(); }catch(e){} if (Keep.on !== was && ui.route === "settings" && ui.setTab === "data") freshen(); },
  async ask(o = {}){ if (!Keep.can() || Keep.on || (!o.now && (!ownBooks() || Date.now() - (care.get().asked || 0) < 30 * DAY))) return Keep.on;
    if (ownBooks()) care.set({ asked: Date.now() });
    try{ Keep.on = await navigator.storage.persisted() || await navigator.storage.persist(); }catch(e){} return Keep.on; } };

/* ---- a month without a backup ----
   Only for books that are nowhere else, and only if something has changed
   since the last one. */
function backupDue(){
  if (!ownBooks() || syncOn()) return null; const c = care.get(), from = c.exported || Date.parse((S.meta || {}).created) || 0;
  if (Date.now() < (c.later || 0) || Date.now() - from < 30 * DAY) return null;
  return !c.exported || SYNCED.some(k => (S[k] || []).some(r => r.u > c.exported)) ? { last: c.exported || 0 } : null;
}
const backupNote = () => { const b = backupDue(); return b ? `<section class="panel nudge">${setRow(b.last ? "Your last backup was on " + fmtDate(iso(new Date(b.last)), true) : "Your records have no backup yet",
  "They are only in this browser, and clearing its data would erase them. A backup is one small file. Sync also keeps a copy.", `<div class="nudge-b"><button type="button" class="btn btn-sm btn-ghost" data-act="backup-later">Later</button><button type="button" class="btn btn-sm btn-primary" data-act="export-json">Back up now</button></div>`)}</section>` : ""; };
const backedUp = () => { if (ownBooks()){ care.set({ exported: Date.now(), later: 0 }); render(); } };
