/* =============================================================================
   8. DIALOGS - where anything is changed.
   ============================================================================= */
const dlg = $("#dlg"), pal = $("#pal"), adlg = $("#adlg"), fdlg = $("#fdlg");
let draft = null, onConfirm = null;
let submitting = false, dlgClosing = false, closeT = 0;
let closeAnim = null;
/* An entry opened from its row grows out of the row, and goes back into it if
   it is closed without saving. Anything else simply fades in. */
function morphIn(d, el){
  d.style.transformOrigin = "0 0";
  const a = d.animate([{ transform: fromRect(el, d), opacity: .35 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.32,.72,0,1)" });
  let done = false; const fin = () => { if (done) return; done = true; a.cancel(); d.style.transformOrigin = ""; };
  a.finished.then(fin, fin); setTimeout(fin, 400);
}
const dlgUp = () => dlg.open && !dlgClosing;
function openDialog(html, cls){
  clearTimeout(closeT); dlgClosing = false; dlg.inert = false;
  if (closeAnim){ const a = closeAnim; closeAnim = null; a.cancel(); dlg.style.transformOrigin = ""; }
  const from = ui.morphFrom; ui.morphFrom = null;
  const fresh = !dlg.open, morph = fresh && !!from && from.isConnected && sheetMoves();
  const segs = dlg.open ? segsBefore(dlg) : new Map();
  dlg.className = "dlg " + (cls || ""); dlg.innerHTML = html;
  /* One way out: a window with Cancel at its foot has no X at its head. One without keeps the X. */
  { const x = dlg.querySelector('.dlg-f [data-act="close"]') && dlg.querySelector('.dlg-h [data-act="close"]'); if (x) x.remove(); }
  { const t0 = touchOnly(); dlg.toggleAttribute("autofocus", t0); if (t0){ dlg.tabIndex = -1; dlg.querySelectorAll("[autofocus]").forEach(e => e.removeAttribute("autofocus")); } }
  if (!dlg.open){ dlg.style.animation = morph ? "none" : ""; dlg.showModal(); }
  if (fresh) ui.morphRow = morph ? from.dataset.id : null;
  segsAfter(dlg, segs);
  if (morph) morphIn(dlg, from);
  const f = dlg.querySelector("[autofocus]") || dlg.querySelector("input:not([type=radio]), select, textarea");
  /* A figure is selected so typing replaces it; notes keep the caret at the end. */
  if (f && !touchOnly()){ f.focus(); if (f.tagName === "TEXTAREA") f.setSelectionRange(f.value.length, f.value.length); else if (f.select && f.type !== "date") f.select(); }
  overPaint(dlg.querySelector("form"));
  /* The address follows what is open. */
  Hist.push();
}
/* After a save, the button becomes a check for a moment, then the sheet goes.
   What was saved is already on the page behind it. */
function closeDialog(){
  draft = null; onConfirm = null; clearTimeout(closeT);
  if (!dlg.open) return;
  const b = submitting && dlg.querySelector('button[type="submit"]');
  const row = !submitting && ui.morphRow && sheetMoves() ? $(`#view [data-row][data-id="${ui.morphRow}"], #adlg [data-row][data-id="${ui.morphRow}"]`) : null;
  if (row && row.getBoundingClientRect().height){
    dlgClosing = true; dlg.inert = true; dlg.style.transformOrigin = "0 0";
    const a = closeAnim = dlg.animate([{ transform: "none", opacity: 1 }, { transform: fromRect(row, dlg), opacity: 0 }], { duration: 220, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" });
    let done = false; const fin = () => { if (done || closeAnim !== a) return; done = true; closeAnim = null; dlgClosing = false; dlg.inert = false; if (dlg.open) dlg.close(); a.cancel(); dlg.style.transformOrigin = ""; };
    a.finished.then(fin, fin); closeT = setTimeout(fin, 280); return;
  }
  if (!b || reduceMotion() || document.hidden){ dlgClosing = false; dlg.close(); return; }
  b.classList.add("done"); b.innerHTML = icon("check", 18); b.setAttribute("aria-label", "Saved");
  dlgClosing = true; dlg.inert = true;
  closeT = setTimeout(() => { dlgClosing = false; dlg.inert = false; if (dlg.open) dlg.close(); }, 420);
}

const head = title => `<header class="dlg-h"><h2>${title}</h2><button type="button" class="icon-btn" data-act="close" aria-label="Close" data-label="Close">${icon("x")}</button></header>`;
const field = (label, control, o = {}) => `<label class="field ${o.full ? "full" : ""}"><span>${label}</span>${control}${o.help ? `<small>${o.help}</small>` : ""}</label>`;
const foot = (primary, extra = "") => `<footer class="dlg-f">${extra}<span class="grow"></span><button type="button" class="btn btn-ghost" data-act="close">Cancel</button><button class="btn btn-primary" type="submit">${primary}</button></footer>`;
const fail = (form, msg) => { const e = form.querySelector(".err"); if (e) e.textContent = msg; return false; };
const amountBox = (value, o = {}) => `<label class="amount"><span class="cur">${esc(sym().trim())}</span><span class="sr">${o.label || "Amount"}</span><input name="${o.name || "amount"}" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(value)}" autofocus></label>`;
function confirmDialog(o, yes){
  onConfirm = yes;
  openDialog(`<form data-form="confirm">${head(esc(o.title))}<div class="dlg-b"><p>${esc(o.text)}</p></div>
    <footer class="dlg-f"><span class="grow"></span><button type="button" class="btn btn-ghost" data-act="close">Cancel</button><button class="btn ${o.danger ? "btn-danger" : "btn-primary"}" type="submit" autofocus>${esc(o.action)}</button></footer></form>`, "confirm");
  onConfirm = yes;
}
const needAccount = () => { if (S.accounts.some(a => !a.archived)) return true; toast("Add an account first — entries are booked against one."); openAccount(); return false; };
const firstAccount = () => (accOf(S.settings.lastAccount) && !accOf(S.settings.lastAccount).archived ? S.settings.lastAccount : (S.accounts.find(a => !a.archived) || {}).id) || "";
