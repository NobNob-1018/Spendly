/* =============================================================================
   3. STATE
   One document, one storage key, namespaced so it can never meet another app's.
   Balances are NOT stored: an account's balance is its opening figure plus every
   transaction that touched it, recomputed on demand. A stored balance is a
   second copy of the truth, and second copies are how books stop balancing.
   ============================================================================= */
const KEY = "opus.generated.v1";
/* The Fable copy's books, read once on a first run here so this copy does not
   start empty. That key is only ever read; nothing here writes to it. */
const FROM = "fabel.generated.v1";
const PALETTE = ["#007AFF","#34C759","#FF9500","#FF3B30","#AF52DE","#32ADE6","#FF2D55","#5856D6","#FFCC00","#00C7BE","#8E8E93","#A2845E"];
const DEFAULT_CATS = [
  ["housing","Housing","expense"], ["groceries","Groceries","expense"], ["dining","Dining","expense"],
  ["transport","Transport","expense"], ["utilities","Utilities","expense"], ["health","Health","expense"],
  ["shopping","Shopping","expense"], ["leisure","Leisure","expense"], ["travel","Travel","expense"],
  ["subscriptions","Subscriptions","expense"], ["education","Education","expense"], ["other","Other","expense"],
  ["salary","Salary","income"], ["business","Business","income"], ["interest","Interest","income"],
  ["gifts","Gifts","income"], ["other-income","Other income","income"]
].map(([id, name, kind], i) => ({ id, name, kind, color: PALETTE[i % PALETTE.length] }));
const ACCOUNT_TYPES = { bank:"Bank", cash:"Cash", wallet:"E-wallet", investment:"Investment" };
const TYPE_ICON = { bank:"bank", cash:"cash", wallet:"phone", investment:"growth" };

const blank = () => ({
  v: 1,
  settings: { theme:"system", density:"comfortable", currency:"PHP", period:"this-month", accent:"blue", bg:"plain", cardAlpha:100, edges:"none", corners:"round", textSize:100, motion:"system", perPage:50 },
  accounts: [], categories: DEFAULT_CATS.map(c => ({ ...c })), tx: [], loans: [], items: [], recurring: [], splits: [], budgets: {},
  meta: { created: new Date().toISOString(), sample: false }
});
/* The books as they are on this device, when this window last read or wrote
   them. If they are something else now, another window has saved since: see
   catchUp(). `unsaved` is set while there was no room for the last change. */
let disk = null, unsaved = false;
/* Records that are there but cannot be read. While this holds their text,
   nothing is saved, so nothing is written over them. */
let broken = "";
/* The books from their text, or null if any part of it is not what it should be. */
function readBooks(raw){
  try{
    const d = JSON.parse(raw), b = blank(), rows = v => Array.isArray(v) && v.every(r => r && typeof r === "object");
    if (!d || !rows(d.tx) || !rows(d.accounts)) return null;
    for (const k of SYNCED){ if (d[k] == null) delete d[k]; else if (!rows(d[k])) return null; }
    return { ...b, ...d, settings: { ...b.settings, ...(d.settings || {}) }, meta: { ...b.meta, ...(d.meta || {}) } };
  }catch(e){ return null; }
}
function load(){
  let raw = null; broken = ""; unsaved = false;
  try{ raw = localStorage.getItem(KEY);
    if (!raw){ const old = localStorage.getItem(FROM); if (old && readBooks(old)){ localStorage.setItem(KEY, old); raw = old; } } }catch(e){}
  disk = raw; if (!raw) return blank();
  const d = readBooks(raw); if (!d) broken = raw;
  return d || blank();
}
/* Sync bookkeeping lives here, so no call site has to think about it. A record
   whose content changed is stamped with the time (u). One that disappeared
   leaves a grave in S.gone, or the other device would hand it straight back.
   This sits above the loading of the books because priming runs the moment
   they are loaded: a device that primes late reads every record as just edited. */
const SYNCED = ["accounts", "categories", "tx", "loans", "items", "recurring", "splits"];
let sigs = new Map();
const sigOf = r => JSON.stringify(r, (k, v) => k === "u" ? undefined : v);
function primeSigs(){
  sigs = new Map();
  SYNCED.forEach(k => (S[k] || []).forEach(r => sigs.set(k + ":" + r.id, sigOf(r))));
  Object.entries(S.budgets || {}).forEach(([c, v]) => sigs.set("b:" + c, String(v)));
}
/* `whole` is a replacement of the entire books (sample, erase, import): what
   was there before is not "deleted", so it leaves no graves. */
function stamp(o = {}){
  const now = Date.now(), live = new Map();
  S.gone = S.gone || {}; S.budgetU = S.budgetU || {};
  SYNCED.forEach(k => (S[k] || []).forEach(r => { const key = k + ":" + r.id, sig = sigOf(r); live.set(key, sig);
    if (sigs.get(key) !== sig) r.u = now;
    delete S.gone[r.id]; }));   /* a record that is here is not deleted */
  Object.entries(S.budgets || {}).forEach(([c, v]) => { live.set("b:" + c, String(v)); if (sigs.get("b:" + c) !== String(v)) S.budgetU[c] = now; });
  if (!o.whole) sigs.forEach((_, key) => { if (live.has(key)) return;
    if (key.startsWith("b:")) S.budgetU[key.slice(2)] = now; else S.gone[key.slice(key.indexOf(":") + 1)] = now; });
  sigs = live;
}
let S = load();
primeSigs();
function save(){
  if (broken) return false;
  try{
    /* Another window saved in the last instant: its records are joined to these. */
    const now = localStorage.getItem(KEY); if (now !== disk && now !== null){ const d = readBooks(now); if (d) adopt(mergeBooks(S, d)); }
    const text = JSON.stringify(S); localStorage.setItem(KEY, text); disk = text; unsaved = false; Copies.note(); return true; }
  catch(e){ unsaved = true; toast("Could not save — storage is full or blocked.", { tone:"neg" }); return false; }
}

/* Everything derived is memoised per version of the document. */
let memo = new Map();
const bump = () => { memo = new Map(); };
const cached = (k, fn) => { if (!memo.has(k)) memo.set(k, fn()); return memo.get(k); };

/* Every change goes through here, so every change can be undone and every
   change is stamped for sync. A change that cannot be made - its record went
   away under it, on another device - is put back whole, and says so. */
/* Each change keeps only the records it touched, as they were before and
   after, so it is small enough to keep, and can be taken back on its own
   later. A change that replaced the whole books (sample data, erase, import)
   keeps the whole copy instead, and lives only until the page closes. Erase
   keeps the bill split in hand with it, which is not part of the books until
   it is saved as a record.
   - The last five changes are saved on this device, so Undo still works after
     a refresh, or after the app was closed on a phone.
   - Every change to entries or loans also goes in the money log, which keeps
     them for good (the newest 300). Any one of them can be undone later, as
     long as nothing has changed the same record since and nothing would be
     left pointing at something gone.
   Undo right away takes a change back as if it never happened, so it leaves
   the log. Undoing an older one from the log is itself a change, which marks
   the old one undone and can be undone in turn. */
const past = [], future = [], log = [];
const JOURNAL = "opus.generated.journal", COLS = ["accounts", "tx", "loans", "categories", "items", "recurring", "splits"];
const recSig = r => JSON.stringify(r, (k, v) => k === "u" ? undefined : v);
const keepRec = (c, r) => !(c === "tx" && r.auto === "interest");   /* interest is worked out again anyway */
const findRec = (c, id) => (S[c] || []).find(r => r.id === id);
function diffBooks(a, b){
  const p = {}; let n = 0;
  for (const c of COLS){
    const A = new Map((a[c] || []).filter(r => keepRec(c, r)).map(r => [r.id, r])), out = [];
    for (const r of b[c] || []){ if (!keepRec(c, r)) continue; const o = A.get(r.id);
      if (!o) out.push([r.id, null, JSON.parse(JSON.stringify(r))]);
      else { if (recSig(o) !== recSig(r)) out.push([r.id, o, JSON.parse(JSON.stringify(r))]); A.delete(r.id); } }
    A.forEach((o, id) => out.push([id, o, null]));
    if (out.length){ p[c] = out; n += out.length; }
  }
  const ba = a.budgets || {}, bb = b.budgets || {}, bu = [];
  new Set([...Object.keys(ba), ...Object.keys(bb)]).forEach(k => { if ((ba[k] ?? null) !== (bb[k] ?? null)) bu.push([k, ba[k] ?? null, bb[k] ?? null]); });
  if (bu.length){ p.budgets = bu; n += bu.length; }
  return n ? p : null;
}
const inversePatch = p => Object.fromEntries(Object.entries(p).map(([c, rows]) => [c, rows.map(([id, b, a]) => [id, a, b])]));
const isMoney = p => !!(p && (p.tx || p.loans || p.items));
const touches = (p, id) => Object.values(p || {}).some(rows => rows.some(r => r[0] === id));
/* Whether a change can be applied in a direction now: what it expects must
   still be there, untouched, and nothing may be left pointing at a record
   that would be gone. Returns why not, or null. */
function patchCheck(p, dir){
  const set = {}; COLS.forEach(c => { set[c] = new Map((p[c] || []).map(([id, b, a]) => [id, dir < 0 ? b : a])); });
  for (const c of COLS) for (const [id, b, a] of p[c] || []) if (recSig(findRec(c, id) || null) !== recSig((dir < 0 ? a : b) || null)) return { why: "it has changed since", id };
  for (const [k, b, a] of p.budgets || []) if ((S.budgets[k] ?? null) !== (dir < 0 ? a : b)) return { why: "that limit has changed since", id: k };
  const will = (c, id) => set[c].has(id) ? !!set[c].get(id) : !!findRec(c, id);
  for (const [id, b, a] of p.accounts || []) if (!(dir < 0 ? b : a) && S.tx.some(t => (t.accountId === id || t.toAccountId === id) && !t.auto && will("tx", t.id))) return { why: "entries are booked against that account since" };
  for (const [id, b, a] of p.accounts || []) if (!(dir < 0 ? b : a) && (S.recurring || []).some(r => (r.accountId === id || r.toAccountId === id) && will("recurring", r.id))) return { why: "a bill or a repeating entry uses that account since" };
  for (const [id, b, a] of p.loans || []) if (!(dir < 0 ? b : a) && S.tx.some(t => t.loanId === id && will("tx", t.id))) return { why: "payments have been logged on that loan since" };
  for (const [id, b, a] of p.items || []) if (!(dir < 0 ? b : a) && S.tx.some(t => t.itemId === id && will("tx", t.id))) return { why: "entries have been added to that item since" };
  for (const [id, b, a] of p.tx || []){ const t = dir < 0 ? b : a; if (!t) continue;
    if (t.accountId && !will("accounts", t.accountId)) return { why: "its account no longer exists" };
    if (t.toAccountId && !will("accounts", t.toAccountId)) return { why: "an account it moves money into no longer exists" };
    if (t.loanId && !will("loans", t.loanId)) return { why: "its loan no longer exists" };
    if (t.itemId && !will("items", t.itemId)) return { why: "its item no longer exists" }; }
  return null;
}
function patchApply(p, dir){
  for (const c of COLS) for (const [id, b, a] of p[c] || []){ const want = dir < 0 ? b : a, i = S[c].findIndex(r => r.id === id);
    if (want){ const r = JSON.parse(JSON.stringify(want)); if (i >= 0) S[c][i] = r; else S[c].push(r); } else if (i >= 0) S[c].splice(i, 1); }
  for (const [k, b, a] of p.budgets || []){ const want = dir < 0 ? b : a; if (want == null) delete S.budgets[k]; else S.budgets[k] = want; }
}
function logAdd(h){ if (log.some(e => e.id === h.id)) return; const e = { id: h.id, label: h.label, at: h.at, patch: h.patch }, i = log.findIndex(x => x.at < h.at);
  if (i < 0) log.push(e); else log.splice(i, 0, e); if (log.length > 300) log.length = 300; }
const logDrop = id => { const i = log.findIndex(e => e.id === id); if (i >= 0) log.splice(i, 1); };
/* An undo-from-the-log on the line of changes marks the old change undone,
   and taking that undo back clears the mark; a redo the other way round. */
function refMark(h, dir){ const x = log.find(e => e.id === h.ref); if (!x) return; x.undone = (h.kind === "undo") === (dir > 0) ? Date.now() : null; }
function saveJournal(){
  const cut = past.map(h => !!h.whole).lastIndexOf(true), stack = past.slice(cut + 1).slice(-5).map(({ id, label, at, patch, ref, kind }) => ({ id, label, at, patch, ref, kind }));
  try{ if (!stack.length && !log.length) localStorage.removeItem(JOURNAL); else localStorage.setItem(JOURNAL, JSON.stringify({ v: 1, stack, log })); }catch(e){}
}
function loadJournal(){
  try{ const j = JSON.parse(localStorage.getItem(JOURNAL) || "null"); if (!j || j.v !== 1) return;
    (j.stack || []).forEach(h => { if (h && h.patch) past.push(h); }); (j.log || []).forEach(e => { if (e && e.patch) log.push(e); }); }catch(e){}
}
const lastChange = () => past.length ? past[past.length - 1].id : "";
/* How much of each budget its week, month or year has used, to notice a crossing. */
const budgetUse = () => new Map(budIds().map(id => { const b = budNow(id); return [id, b.room > 0 ? b.spent / b.room * 100 : 0]; }));
function commit(label, fn, o = {}){
  if (broken){ toast("Bring your records back first. Nothing is saved until then.", { tone: "neg" }); return; }
  catchUp();
  const before = JSON.stringify(S), was = S, open0 = S.loans.filter(l => loanDue(l) > 0).map(l => l.id), use0 = budgetUse();
  let out;
  try{ out = fn(S); }
  catch(e){ S = JSON.parse(before); bump(); render(); toast("That was not saved: the record has changed, perhaps on another device.", { tone: "neg" }); return; }
  const whole = S !== was;
  stamp({ whole });
  bump(); accrue(); save(); bump();
  const h = { id: uid("c"), label, at: Date.now() };
  if (whole){ h.whole = true; h.before = before; h.logBefore = log.splice(0); if (o.split) h.split = o.split; }
  else { h.patch = diffBooks(JSON.parse(before), S); if (o.ref){ h.ref = o.ref; h.kind = o.kind; refMark(h, 1); } else if (isMoney(h.patch)) logAdd(h); }
  if (whole || h.patch){ past.push(h); if (past.length > 40) past.shift(); future.length = 0; }
  saveJournal();
  /* A loan paid off here folds out of its tab; a limit crossed here pulses. */
  const over = [];
  if (!whole){
    ui.settled = open0.filter(id => { const l = S.loans.find(x => x.id === id); return l && loanDue(l) === 0; });
    ui.pulse = new Map();
    budgetUse().forEach((p, id) => { const p0 = use0.get(id) || 0;
      if (p0 < 100 && p >= 100){ ui.pulse.set(id, p0 >= 80 ? "warn" : "pos"); const c = catOf(id); over.push((c ? c.name : "a category") + " limit this " + budOpt(id).every); }
      else if (p0 < 80 && p >= 80) ui.pulse.set(id, "pos"); });
  }
  countNext = true; render();
  if (!o.quiet) toast(label + moneyNote(h.patch), { undo: true });
  over.forEach(n => toast("Over the " + n + "."));
  scheduleSync(); Keep.ask();
  return out;
}
/* Undo and redo walk the line of changes. Several at once are quiet, and say
   how many when they are done. A change that can no longer be taken back
   says why, and stays where it is. */
function undo(o = {}){
  if (broken) return false; catchUp();
  const h = past[past.length - 1];
  if (!h){ if (!o.quiet) toast("Nothing to undo."); return false; }
  if (h.whole){ past.pop(); future.push({ ...h, after: JSON.stringify(S), logAfter: log.splice(0, log.length, ...(h.logBefore || [])) }); S = JSON.parse(h.before); if (h.split){ Splitter.restore(h.split); Copies.erase(false); } }
  else { const no = patchCheck(h.patch, -1); if (no){ if (!o.quiet) toast("“" + h.label + "” cannot be undone: " + no.why + ".", { tone: "neg" }); return false; }
    past.pop(); patchApply(h.patch, -1); future.push(h); if (h.ref) refMark(h, -1); else logDrop(h.id); }
  stamp(); bump(); accrue(); save(); bump(); saveJournal(); countNext = true;
  if (!o.quiet){ render(); toast("Undone · " + h.label + (h.patch ? moneyNote(inversePatch(h.patch)) : "")); }
  scheduleSync(); return true;
}
function redo(o = {}){
  if (broken) return false; catchUp();
  const f = future[future.length - 1];
  if (!f){ if (!o.quiet) toast("Nothing to redo."); return false; }
  if (f.whole){ future.pop(); past.push({ ...f, before: JSON.stringify(S), logBefore: log.splice(0, log.length, ...(f.logAfter || [])), ...(f.split ? { split: Splitter.copy() } : {}) }); S = JSON.parse(f.after); if (f.split){ Splitter.erase(); Copies.erase(true); } }
  else { const no = patchCheck(f.patch, 1); if (no){ if (!o.quiet) toast("“" + f.label + "” cannot be redone: " + no.why + ".", { tone: "neg" }); return false; }
    future.pop(); patchApply(f.patch, 1); past.push(f); if (f.ref) refMark(f, 1); else if (isMoney(f.patch)) logAdd(f); }
  stamp(); bump(); accrue(); save(); bump(); saveJournal(); countNext = true;
  if (!o.quiet){ render(); toast("Redone · " + f.label + (f.patch ? moneyNote(f.patch) : "")); }
  scheduleSync(); return true;
}
loadJournal();
