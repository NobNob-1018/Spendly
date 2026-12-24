document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-act]"); if (!el) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  if (el.tagName !== "INPUT") ev.preventDefault();
  fn(el, ev);
});
document.addEventListener("change", ev => {
  const t = ev.target;
  if (t.id === "period") return setPeriod(t.value);
  if (t.id === "file"){ if (t.files[0]) importFile(t.files[0]); t.value = ""; return; }
  if (t.id === "bs-file"){ const f = t.files[0]; t.value = ""; Splitter.photo(f); return; }
  if (t.dataset.attach != null){ const list = [...t.files]; t.value = ""; Files.add(list); return; }
  if (t.form && ITEM_FORMS.has(t.form.dataset.form) && t.name !== "kind") itemLive(t.form);
  if (t.form && t.name !== "kind") overPaint(t.form);
  if (t.name === "how" && t.form && t.form.dataset.form === "import-how") return importSay(t.form);
  if (t.name === "category" && t.form && t.form.dataset.form === "tx") t.form.dataset.catHand = "1";
  /* The sheet turns into the loan form and back without losing what was typed. */
  if (t.name === "kind" && t.form && t.form.dataset.form === "loan"){
    const fd = new FormData(t.form), keep = { amount: fd.get("amount") || "", date: fd.get("date") || today(), accountId: fd.get("accountId") || "", note: fd.get("note") || "" };
    if (t.value === "loan") return openLoan(null, keep);
    draft = { id: null, kind: t.value, amount: keep.amount, desc: "", category: "", accountId: keep.accountId || firstAccount(), toAccountId: "", date: keep.date, note: keep.note };
    return paintTx();
  }
  if (t.name === "kind" && t.value === "loan" && draft && t.form && t.form.dataset.form === "tx"){
    const fd = new FormData(t.form);
    return openLoan(null, { amount: fd.get("amount"), date: fd.get("date"), accountId: fd.get("accountId"), note: fd.get("note") });
  }
  if (t.name === "kind" && draft && t.form && t.form.dataset.form === "tx"){
    const fd = new FormData(t.form);
    Object.assign(draft, { kind: t.value, amount: fd.get("amount") || "", desc: fd.get("desc") || draft.desc, date: fd.get("date") || draft.date, note: fd.get("note") || "", accountId: fd.get("accountId") || draft.accountId, category: "", rep: fd.get("rep") || "", repUntil: fd.get("repUntil") || "", fx: t.value === "transfer" ? null : fxFrom(t.form) });
    return paintTx();
  }
  /* The payee decides the category far more often than the person does. If this
     one has been paid before, file it where it was filed last time - once, on
     entry, so a deliberate choice afterwards is left alone. */
  if (t.name === "desc" && draft && !draft.id && t.form && t.form.dataset.form === "tx"){
    const kind = new FormData(t.form).get("kind"), name = t.value.trim().toLowerCase();
    const seen = name && [...S.tx].reverse().find(x => x.kind === kind && x.category && (x.desc || "").toLowerCase() === name);
    const sel = t.form.querySelector('[name="category"]');
    if (seen && sel && catOf(seen.category)) sel.value = seen.category;
    else if (sel && !t.form.dataset.catHand){ const g = guessCat(t.value, kind); if (g) sel.value = g; }
    return;
  }
  if (t.form && t.form.dataset.form === "bill"){
    if (t.name === "category") t.form.dataset.catHand = "1";
    if (t.name === "desc" && !t.form.dataset.id && !t.form.dataset.catHand){ const g = guessCat(t.value, "expense"), sel = t.form.querySelector('[name="category"]'); if (g && sel) sel.value = g; }
    return billSay(t.form);
  }
  const c = t.closest("[data-change]"); if (c && CHANGE[c.dataset.change]) CHANGE[c.dataset.change](c);
});
document.addEventListener("input", ev => { const f = ev.target.form; if (f && f.dataset.form === "bill") billSay(f); });
document.addEventListener("submit", ev => {
  const f = ev.target; if (!f.dataset.form) return;
  ev.preventDefault(); const fn = FORMS[f.dataset.form]; submitting = true; try{ if (fn) fn(new FormData(f), f); } finally{ submitting = false; }
});
/* Card opacity follows the slider as it moves; it is saved when let go. */
/* The converter answers as you type, on either side. */
document.addEventListener("input", ev => { const t = ev.target; if (t.dataset && t.dataset.fx) Rates.typed(t); });
document.addEventListener("input", ev => { const t = ev.target; if (t.name === "fees" && t.form) t.form.dataset.autofee = "0"; if (t.name === "fxRate") t.dataset.src = "typed"; if (t.form && ITEM_FORMS.has(t.form.dataset.form)) itemLive(t.form); if (t.form) overPaint(t.form); });
document.addEventListener("input", ev => { const t = ev.target;
  if (t.dataset && t.dataset.live === "cardAlpha"){ const v = +t.value, el = document.documentElement;
    el.style.setProperty("--panel-a", String(v)); el.dataset.glass = v < 100 ? "on" : "off";
    const o = t.parentElement.querySelector("output"); if (o) o.textContent = v + "%"; } });
$("#q").addEventListener("input", ev => { ui.f.q = ev.target.value; if (ui.route === "transactions") repaintLedger("replace"); });
$("#q").addEventListener("keydown", ev => { if (ev.key === "Enter"){ ui.f.q = ev.target.value; ui.page = 1; bump(); go("transactions"); } if (ev.key === "Escape"){ ev.target.value = ""; ui.f.q = ""; repaintLedger(); ev.target.blur(); } });
pal.addEventListener("input", ev => { if (ev.target.id === "pal-q") paintPalette(ev.target.value); });
pal.addEventListener("keydown", ev => {
  if (ev.key === "ArrowDown"){ ev.preventDefault(); palMove(1); } else if (ev.key === "ArrowUp"){ ev.preventDefault(); palMove(-1); }
  else if (ev.key === "Enter"){ ev.preventDefault(); palRun(palIdx); }
});
[dlg, pal, adlg, fdlg].forEach(d => d.addEventListener("click", ev => { if (ev.target === d) (d === adlg ? closeSheet() : d === dlg ? closeDialog() : d.close()); }));
/* Whether Recently deleted is open is remembered while the page is. */
document.addEventListener("toggle", ev => { if (ev.target.classList && ev.target.classList.contains("dels")) ui.delsOpen = ev.target.open; }, true);
/* In the working-out, typing works it out as you go, and Enter uses the rate
   rather than saving the account. */
dlg.addEventListener("input", ev => { const p = ev.target.closest && ev.target.closest(".calc-pop:not(.adv-pop)"); if (p) calcPaint(p.closest("form")); });
["input", "change"].forEach(e => dlg.addEventListener(e, ev => { const p = ev.target.closest && ev.target.closest(".adv-pop"); if (p) sidePaint(p); }));
dlg.addEventListener("keydown", ev => { if (ev.key !== "Enter" || !ev.target.closest) return;
  /* Enter in a panel finishes it rather than saving the whole form. */
  const a = ev.target.closest(".adv-pop"); if (a){ ev.preventDefault(); const b = a.querySelector('[data-act="side-done"]'); if (b) ACT["side-done"](b); return; }
  if (ev.target.closest(".calc-pop")){ ev.preventDefault(); const b = dlg.querySelector('[data-act="calc-use"]'); if (b && !b.disabled) ACT["calc-use"](b); } });
/* Escape on an entry that grew from its row sends it back into the row. */
/* (Leaving the file chooser empty-handed sends a cancel up from its field; that one is not for the window.) */
dlg.addEventListener("cancel", ev => { if (ev.target !== dlg) return; if (ui.morphRow && sheetMoves() && !dlgClosing){ ev.preventDefault(); closeDialog(); } });
