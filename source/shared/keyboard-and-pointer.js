/* A highlight that follows the pointer between sidebar items. It appears in
   place, then slides; it never slides in from nowhere. */
{ const wrap = $(".nav-wrap"), hl = $(".nav-hl");
  wrap.addEventListener("pointerover", ev => { if (ev.pointerType && ev.pointerType !== "mouse") return;
    const a = ev.target.closest(".nav a"); if (a) hoverNav(a); });
  wrap.addEventListener("pointerleave", () => { hl.style.opacity = "0"; });
  /* Pressed while you are already on it, a page with others under it folds them away, or brings them back. */
  wrap.addEventListener("click", ev => { const a = ev.target.closest('.nav a[aria-expanded][aria-current="page"]');
    if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault(); navShut = !navShut; drawNav(navRoute); }); }
/* The close event comes a task after close(). If the window has been opened again
   by then (an entry opened right after a save), it belongs to that window: leave it. */
dlg.addEventListener("close", () => { if (dlg.open) return; draft = null; onConfirm = null; ui.morphRow = null;
  if (ui.focusId){ const r = $(`#view [data-id="${ui.focusId}"]`); ui.focusId = null; if (r) r.focus({ preventScroll: true }); } });

/* The keyboard. Single keys only when nothing is being typed into. */
let chord = 0;
document.addEventListener("keydown", ev => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) || ev.target.isContentEditable, mod = ev.metaKey || ev.ctrlKey, k = (ev.key || "").toLowerCase();
  if (broken) return;   /* only what the page itself offers, until the records are back */
  if (mod && k === "k"){ ev.preventDefault(); if (dlgUp()) return; return pal.open ? pal.close() : openPalette(); }
  if (dlgUp() || pal.open) return;
  if (mod && !typing && ((k === "z" && ev.shiftKey) || k === "y")){ ev.preventDefault(); return redo(); }
  if (mod && k === "z" && !typing){ ev.preventDefault(); return undo(); }
  if (typing || mod || ev.altKey) return;
  if (ev.key === "Escape" && ui.selecting){ ui.selecting = false; ui.sel.clear(); return render(); }
  const row = ev.target.closest && !ev.target.closest(".parts-b") && ev.target.closest("tr[tabindex], [data-row]");
  if (row){
    if (ev.key === "Enter"){ ev.preventDefault(); return row.click(); }
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp"){ const down = ev.key === "ArrowDown";
      /* Entries run on from one day's card into the next. */
      if ("row" in row.dataset){ const all = $$("[data-row]", row.closest("dialog") || $("#view")), n = all[all.indexOf(row) + (down ? 1 : -1)]; if (n){ ev.preventDefault(); n.focus(); } return; }
      let n = row; do { n = down ? n.nextElementSibling : n.previousElementSibling; } while (n && n.tabIndex !== 0);
      if (n){ ev.preventDefault(); n.focus(); } return; }
    if (k === "x" && row.dataset.act === "edit-tx" && ui.route === "transactions"){ const id = row.dataset.id; ui.selecting = true; ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); render(); const again = $(`#view [data-row][data-id="${id}"]`); if (again) again.focus(); return; }
    if ((ev.key === "Delete" || ev.key === "Backspace") && row.dataset.act === "edit-tx"){ ev.preventDefault(); return removeTx([row.dataset.id]); }
  }
  if (ev.target.classList && ev.target.classList.contains("cal-d")){
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key], all = by && $$("#view .cal-d"), to = by && all[all.indexOf(ev.target) + by];
    if (by){ ev.preventDefault(); if (to) to.focus(); return; } }
  if (adlg.open) return;   /* page shortcuts wait while an account's sheet is open */
  if (Date.now() - chord < 900){ chord = 0; const r = PAGES_ALL.find(x => x[3].toLowerCase() === k); if (r){ ev.preventDefault(); return go(r[0]); } }
  if (k === "g"){ chord = Date.now(); return; }
  if (k === "n"){ ev.preventDefault(); return ACT["new-tx"](); }
  if (k === "/"){ ev.preventDefault(); return $("#q").focus(); }
  if (ev.key === "?"){ ev.preventDefault(); return openKeys(); }
  if (ev.key === "."){ ev.preventDefault(); return ACT["toggle-privacy"](); }
  if (k === "h"){ ev.preventDefault(); return openHistory($("#hist-btn")); }
  if ((ev.key === "[" || ev.key === "]") && PERIOD_ROUTES.has(ui.route)){ ev.preventDefault(); return stepPeriod(ev.key === "[" ? -1 : 1); }
  if (ev.shiftKey && (ev.key === "ArrowLeft" || ev.key === "ArrowRight") && ui.route === "transactions"){
    const b = $(`#view [data-act="page"][data-key="${ev.key === "ArrowLeft" ? -1 : 1}"]`); if (b && !b.disabled){ ev.preventDefault(); ACT.page(b); } }
});
/* Hidden amounts: hold Alt to see every figure, and Shift for a wider circle. */
document.addEventListener("keydown", ev => { if (!S.settings.privacy) return;
  if (ev.key === "Alt"){ ev.preventDefault(); document.documentElement.classList.add("pv-peek"); }
  if (ev.key === "Shift") Lens.grow(true); });
document.addEventListener("keyup", ev => { if (ev.key === "Alt") document.documentElement.classList.remove("pv-peek"); if (ev.key === "Shift") Lens.grow(false); });
addEventListener("blur", () => { document.documentElement.classList.remove("pv-peek"); Lens.grow(false); });


/* One tooltip for every chart. */
const tip = $("#tip");
document.addEventListener("mousemove", ev => {
  const el = ev.target.closest && ev.target.closest("[data-tip]");
  if (!el){ tip.hidden = true; return; }
  const [title, ...lines] = el.dataset.tip.split("\u001e");
  tip.innerHTML = `<b>${esc(title)}</b>` + lines.map(l => { const [a, b] = l.split("\u001f"); return `<div><span>${esc(a)}</span><span>${esc(b)}</span></div>`; }).join("");
  tip.hidden = false;
  /* Placed in screen pixels, then divided by the text-size zoom it is drawn at. */
  const z = zoomNow(), b = tip.getBoundingClientRect(), w = b.width, h = b.height;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, ev.clientX + 14)) / z + "px";
  tip.style.top = Math.max(8, ev.clientY - h - 12 < 8 ? ev.clientY + 16 : ev.clientY - h - 12) / z + "px";
});
document.addEventListener("scroll", () => { tip.hidden = true; }, true);

/* Which way a page arrives: down the list, from below; a Settings section,
   from the side it sits on. The first page does not move. */
let lastRoute = null, lastPage = null, lastTab = null, lastLoan = null, lastPred = null, lastBud = null, enterT = 0;
function enterView(){
  const prevR = lastRoute, prevAt = lastPage, prevT = lastTab, prevL = lastLoan, prevP = lastPred, prevB = lastBud; lastRoute = ui.route; lastPage = pageNow(); lastTab = ui.setTab; lastLoan = ui.loanTab; lastPred = ui.predTab; lastBud = budTab();
  if (prevR === null || reduceMotion() || document.hidden) return;
  const at = r => PAGES_ALL.findIndex(x => x[0] === r), tabAt = k => SET_TABS.findIndex(x => x[0] === k), v = $("#view");
  let dx = 0, dy = 0, targets;
  if (ui.swipeDir){ dx = ui.swipeDir * 36; ui.swipeDir = 0; targets = [v]; v.style.transition = ""; v.style.transform = ""; v.style.opacity = ""; }
  else if (prevAt !== lastPage){ dy = at(lastPage) > at(prevAt) ? 14 : -14; targets = [v]; }
  else if (ui.route === "loans" && prevL !== ui.loanTab){ dx = LOAN_TABS.indexOf(ui.loanTab) > LOAN_TABS.indexOf(prevL) ? 18 : -18; targets = $$("#view .loan-body"); }
  else if (ui.route === "budgets" && prevB !== lastBud){ const bi = k => Object.keys(BUD_KIND).indexOf(k); dx = bi(lastBud) > bi(prevB) ? 18 : -18; targets = $$("#view .bud-body"); }
  else if (ui.route === "predictions" && prevP !== ui.predTab){ const pi = k => PRED_TABS.findIndex(t => t[0] === k); dx = pi(ui.predTab) > pi(prevP) ? 18 : -18; targets = $$("#view .pred-body"); }
  else if (ui.route === "settings" && prevT !== ui.setTab){ dx = tabAt(ui.setTab) > tabAt(prevT) ? 18 : -18; targets = $$("#view .settings > :not(.tabs)"); }
  else return;
  v.style.setProperty("--ex", dx + "px"); v.style.setProperty("--ey", dy + "px");
  targets.forEach(el => { el.classList.remove("enter"); void el.offsetWidth; el.classList.add("enter"); });
  clearTimeout(enterT); enterT = setTimeout(() => $$(".enter").forEach(el => el.classList.remove("enter")), 420);
}
