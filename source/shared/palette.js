/* =============================================================================
   10. THE COMMAND PALETTE
   ============================================================================= */
let palItems = [], palIdx = 0;
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || "");
const MOD = MAC ? "⌘" : "Ctrl";
function commands(){
  return [
    { g: "Create", label: "New expense", ic: "plus", hint: "N", run: () => openTx({ kind: "expense" }) },
    { g: "Create", label: "New income", ic: "plus", run: () => openTx({ kind: "income" }) },
    { g: "Create", label: "New transfer", ic: "swap", run: () => openTx({ kind: "transfer" }) },
    { g: "Create", label: "New account", ic: "accounts", run: () => openAccount() },
    { g: "Create", label: "Record a loan", ic: "loans", run: () => openLoan() },
    { g: "Create", label: "Add an item to sell", ic: "item", run: () => openItem() },
    { g: "Create", label: "Add a bill or subscription", ic: "bills", run: () => openBill() },
    ...PAGES_ALL.filter(r => offered(r[0])).map(r => ({ g: "Go to", label: r[1], ic: r[2], hint: "G " + r[3], run: () => go(r[0]) })),
    { g: "Go to", label: "Upcoming dues", ic: "bell", run: () => openDues($("#bell-btn")) },
    { g: "Go to", label: "Money changes", ic: "history", run: openMoneyLog },
    { g: "Go to", label: "Budget limits", ic: "budgets", run: () => go("settings/budgets") },
    { g: "Go to", label: "Sync", ic: "swap", run: () => go("settings/sync") },
    { g: "Go to", label: "Keyboard shortcuts", ic: "settings", hint: "?", run: () => go("settings/keyboard") },
    { g: "Go to", label: "Appearance", ic: "settings", run: () => go("settings/appearance") },
    { g: "Go to", label: "Accessibility", ic: "settings", run: () => go("settings/accessibility") },
    { g: "Actions", label: S.settings.privacy ? "Show amounts" : "Hide amounts", ic: S.settings.privacy ? "eye" : "eyeoff", hint: ".", run: () => ACT["toggle-privacy"]() },
    ...(syncOn() ? [{ g: "Actions", label: "Sync now", ic: "swap", run: () => syncNow() }] : []),
    { g: "Actions", label: "Undo last change", ic: "undo", hint: MOD + " Z", run: () => undo() },
    { g: "Actions", label: "Redo", ic: "redo", hint: MOD + " Shift Z", run: () => redo() },
    { g: "Actions", label: "History of changes", ic: "history", hint: "H", run: () => openHistory($("#hist-btn")) },
    ...(PERIOD_ROUTES.has(ui.route) ? [{ g: "Actions", label: "Earlier period", ic: "back", hint: "[", run: () => stepPeriod(-1) }, { g: "Actions", label: "Later period", ic: "chevron", hint: "]", run: () => stepPeriod(1) }] : []),
    { g: "Actions", label: "Switch to " + (document.documentElement.dataset.theme === "dark" ? "light" : "dark") + " theme", ic: document.documentElement.dataset.theme === "dark" ? "sun" : "moon", run: () => setSetting("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark") },
    { g: "Actions", label: "Export a backup", ic: "download", run: () => ACT["export-json"]() },
    { g: "Actions", label: "Import a backup", ic: "upload", run: () => $("#file").click() }
  ];
}
function openPalette(){
  pal.innerHTML = `<div class="pal-in">${icon("search", 17)}<input id="pal-q" placeholder="Type a command, or search entries…" autocomplete="off" spellcheck="false" aria-label="Command"><kbd>Esc</kbd></div><div class="pal-list" id="pal-list" role="listbox"></div>`;
  if (!pal.open) pal.showModal();
  paintPalette(""); $("#pal-q").focus();
}
function paintPalette(q){
  q = q.trim().toLowerCase();
  const cmds = commands().filter(c => !q || (c.g + " " + c.label).toLowerCase().includes(q));
  palItems = (q ? [] : recentItems()).concat(cmds, findEntries(q)); palIdx = 0;
  let last = "";
  $("#pal-list").innerHTML = palItems.length ? palItems.map((c, i) => (c.g !== last ? `<div class="pal-group">${esc(last = c.g)}</div>` : "") +
    `<button type="button" class="pal-item" role="option" data-act="pal-run" data-key="${i}" aria-selected="${i === 0}">${icon(c.ic, 16)}<span class="truncate">${esc(c.label)}</span>${c.hint ? `<span class="hint">${esc(c.hint)}</span>` : ""}</button>`).join("")
    : `<div class="pal-empty">Nothing matches “${esc(q)}”.</div>`;
}
/* Entries by payee, note, category or account; or by amount: "500" is about
   500, ">500" is over it, "<100" under it, "=1234.50" exactly that. */
function findEntries(q){
  if (!q) return [];
  const m = q.replace(/[₱$€£¥,\s]/g, "").match(/^(>=|<=|>|<|=)?(\d+(?:\.\d+)?)$/);
  let list, g = "Entries";
  if (m){ const op = m[1] || "~", v = Math.round(parseFloat(m[2]) * 100);
    list = S.tx.filter(t => { const a = Math.abs(t.amount); return op === ">" ? a > v : op === ">=" ? a >= v : op === "<" ? a < v : op === "<=" ? a <= v : op === "=" ? a === v : Math.abs(a - v) <= Math.max(100, v * .01); });
    g = (op[0] === ">" ? "Entries over " : op[0] === "<" ? "Entries under " : op === "=" ? "Entries of exactly " : "Entries of about ") + money(v, { round: v % 100 === 0 }); }
  else if (q.length >= 2) list = S.tx.filter(t => (txTitle(t) + " " + (t.desc || "") + " " + (t.note || "") + " " + catText(t) + " " + txAccountText(t)).toLowerCase().includes(q));
  else return [];
  return list.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0).slice(0, 8)
    .map(t => ({ g, label: txTitle(t), ic: "tx", hint: fmtDate(t.date) + " · " + money(signedAmount(t), { plus: t.kind !== "transfer" }), run: () => editTx(t.id) }));
}
/* With nothing typed, the palette starts with where you have just been. */
function recentItems(){
  const out = [], here = pageHash();
  ui.recent.entries.forEach(id => { const t = S.tx.find(x => x.id === id); if (t && out.length < 3) out.push({ g: "Recent", label: txTitle(t), ic: "tx", hint: fmtDate(t.date) + " · " + money(signedAmount(t), { plus: t.kind !== "transfer" }), run: () => editTx(t.id) }); });
  ui.recent.places.filter(p => p.h !== here).slice(0, 3).forEach(p => out.push({ g: "Recent", label: p.label, ic: p.ic, run: () => { location.hash = p.h; } }));
  return out;
}

function palMove(d){
  if (!palItems.length) return;
  palIdx = (palIdx + d + palItems.length) % palItems.length;
  $$(".pal-item", pal).forEach((el, i) => { el.setAttribute("aria-selected", i === palIdx); if (i === palIdx) el.scrollIntoView({ block: "nearest" }); });
}
function palRun(i){ const c = palItems[i]; if (!c) return; pal.close(); c.run(); }
