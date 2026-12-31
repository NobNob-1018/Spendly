const repaintLedger = (how = "push") => { ui.page = 1; ui.sel.clear(); bump(); if (ui.route === "transactions"){ if (how === "push") ui.morph = "flip"; txNav(how); render(); } };
/* Interest is worked out from the rate, so it is not deleted: it would only be
   worked out again. A deleted row folds away before the list is redrawn. */
const isOrigin = t => !!t && ((!!t.loanId && (t.kind === "lend" || t.kind === "borrow")) || (!!t.itemId && t.kind === "buy"));
const removeTx = (ids, then) => { const set = new Set(ids.filter(id => !(S.tx.find(t => t.id === id) || {}).auto));
  if (!set.size){ closeDialog(); toast("Interest is worked out from the account's rate, so it cannot be deleted. Change the rate instead."); return; }
  /* A loan's first entry is the loan itself. Deleted alone, the account got
     its money back while the loan stayed owed in full: net worth up by the
     whole loan, from nowhere. So it deletes the loan with its payments, after
     asking, the same as Delete loan, and in one change so one Undo restores it. */
  const origins = S.tx.filter(t => set.has(t.id) && isOrigin(t));
  const loans = [...new Set(origins.filter(t => t.loanId).map(t => t.loanId))].map(id => S.loans.find(l => l.id === id)).filter(Boolean);
  const items = [...new Set(origins.filter(t => t.itemId).map(t => t.itemId))].map(itemOf).filter(Boolean);
  if (loans.length || items.length){ const lid = new Set(loans.map(l => l.id)), iid = new Set(items.map(i => i.id)), mine = t => lid.has(t.loanId) || iid.has(t.itemId);
    const n = loans.length + items.length, one = n === 1, isL = !items.length, t0 = origins.find(mine);
    const word = isL ? "loans" : !loans.length ? "items" : "loans and items", who = loans.map(l => l.person).concat(items.map(i => i.name)).join(", ");
    const rest = S.tx.filter(t => mine(t) && !isOrigin(t)).length, others = [...set].filter(id => !mine(S.tx.find(t => t.id === id) || {})).length;
    const tail = !rest ? "" : isL ? " and the " + (rest === 1 ? "payment" : rest + " payments") + " recorded against " + (one ? "it" : "them") : " and " + (one ? "its " : "their ") + (rest === 1 ? "other entry" : rest + " other entries");
    return confirmDialog({ title: one ? (isL ? "Delete this loan?" : "Delete this item?") : "Delete " + n + " " + word + "?",
      text: (one ? "“" + txTitle(t0) + "” is the " + (isL ? "loan" : "item") + " itself, so deleting it deletes " + (isL ? "the loan with " + loans[0].person : items[0].name) : n + " of these entries are " + word + " themselves (" + who + "), so deleting them deletes those " + word)
        + tail + ". The account balances move back accordingly."
        + (others ? " The other " + (others === 1 ? "entry" : others + " entries") + " selected " + (others === 1 ? "is" : "are") + " deleted too." : "") + " You can undo it straight after.",
      action: one ? (isL ? "Delete loan" : "Delete item") : "Delete " + word, danger: true },
      () => { if (then) then(); commit(one && !others ? (isL ? "Loan with " + loans[0].person + " deleted" : items[0].name + " deleted") : (others ? others + (others === 1 ? " entry and " : " entries and ") : "") + n + " " + (one ? (isL ? "loan" : "item") : word) + " deleted",
        s => { s.loans = s.loans.filter(l => !lid.has(l.id)); s.items = (s.items || []).filter(i => !iid.has(i.id)); s.tx = s.tx.filter(t => !set.has(t.id) && !lid.has(t.loanId) && !iid.has(t.itemId)); }); ui.sel.clear(); }); }
  closeDialog(); if (then) then();
  /* The toast says where the money went: deleting an expense gives it back to
     its account, deleting income takes it away. */
  const gone = S.tx.filter(t => set.has(t.id)), label = gone.length === 1 ? "Deleted “" + txTitle(gone[0]) + "”" : gone.length + " entries deleted";
  const go = () => { commit(label, s => { s.tx = s.tx.filter(t => !set.has(t.id)); }); ui.sel.clear(); };
  const rows = $$("#view [data-row], #adlg [data-row]").filter(r => set.has(r.dataset.id));
  if (!rows.length || reduceMotion() || document.hidden) return go();
  rows.forEach(r => { r.style.overflow = "hidden"; r.animate([{ height: r.offsetHeight + "px", opacity: 1 }, { height: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px" }], { duration: 240, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }); });
  setTimeout(go, 250);
};

const ACT = {
  "palette": openPalette, "pal-run": el => palRun(+el.dataset.key), "undo": undo, "close": closeDialog,
  "redo": () => redo(), "history": el => openHistory(el), "dues": el => openDues(el),
  "fx-refresh": () => Rates.refresh(true),
  "pred-refresh": () => Predict.refresh(true),
  "pred-acc": () => Predict.openHow(),
  "pred-span": el => { ui.predSpan = el.dataset.key; Predict.paint(); },

  "fx-swap": () => { if (!ui.fx) return; const a = document.activeElement; if (a && a.closest && a.closest(".fx-conv")) a.blur();
    ui.fx.flip = !ui.fx.flip; Rates.paint();
    const b = $('#view [data-act="fx-swap"]'); if (b){ b.focus({ preventScroll: true }); nudge(b, [{ transform: "rotate(-180deg)" }, { transform: "none" }], 280); } },
  "fx-remove": el => fxSet((S.settings.fx || FX_DEFAULT).filter(c => c !== el.dataset.key)),
  "calc-open": el => { const f = el.closest("form"), p = f.querySelector("#calcpop"), bal = f.querySelector('[name="calcBal"]');
    if (!bal.value){ const o = toCents(f.querySelector('[name="opening"]').value || ""); if (o > 0) bal.value = fromCents(o); }
    /* The rate's box is in sight before the panel opens beside it. */
    keepInView(el.closest(".fields"), true);
    openSide(el, p, () => calcPaint(f), { at: f.querySelector("#ac-rate").closest(".affix"), h: 340, focus: '[name="calcAmt"]' }); },
  "side-open": el => { const f = el.closest("form"), p = f && f.querySelector("#" + el.dataset.pop); if (!p) return; keepInView(el, true); openSide(el, p, () => sidePaint(p)); },
  "form-more": el => { const w = el.closest(".fm"), on = !w.classList.contains("open"); w.classList.toggle("open", on); el.setAttribute("aria-expanded", String(on)); if (draft) draft.more = on;
    if (on) setTimeout(() => keepInView(w), reduceMotion() ? 0 : 250); },
  "split-on": el => { const f = el.closest("form"), sel = f.querySelector('[name="category"]'); draft.category = sel.value; draft.split = [{ c: sel.value, v: "" }, { c: "", v: "" }]; splitRedraw(f, '[data-i="0"][data-sp="v"]'); },
  "split-off": el => { const f = el.closest("form"); draft.category = (draft.split.find(x => x.c) || {}).c || draft.category; draft.split = null; splitRedraw(f, "select"); },
  "split-add": el => { const f = el.closest("form"); draft.split.push({ c: "", v: "" }); splitRedraw(f, `[data-i="${draft.split.length - 1}"][data-sp="c"]`); },
  "split-drop": el => { const f = el.closest("form"); draft.split.splice(+el.dataset.key, 1);
    if (draft.split.length < 2){ draft.category = draft.split[0].c || draft.category; draft.split = null; return splitRedraw(f, "select"); }
    splitRedraw(f, `.sp-x[data-key="${Math.min(+el.dataset.key, draft.split.length - 1)}"]`); },
  /* Pressing "3 parts" opens what went to each, under its row, without opening the entry. */
  "tx-parts": el => { const id = el.dataset.id, w = el.closest(".txr").nextElementSibling, on = !ui.partsOpen.has(id); on ? ui.partsOpen.add(id) : ui.partsOpen.delete(id); el.setAttribute("aria-expanded", String(on)); if (w) w.classList.toggle("open", on); },
  "side-done": el => { const p = el.closest(".pop"), f = el.closest("form"); if (p && popOpen(p)) p.hidePopover(); sideSum(f); },
  "calc-close": el => { const p = el.closest(".pop"); if (p && popOpen(p)) p.hidePopover(); },
  "calc-use": el => { const f = el.closest("form"), c = calcRate(f); if (!c.r) return; const rate = f.querySelector('[name="rate"]'); rate.value = String(c.r);
    const p = el.closest(".pop"); if (p && popOpen(p)) p.hidePopover(); if (!touchOnly()) rate.focus();
    /* The figure lands in the field with a brief glow, so it is plain where it went. */
    if (!reduceMotion()) rate.animate([{ boxShadow: "0 0 0 4px color-mix(in srgb, var(--accent) 50%, transparent)" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 900, easing: "cubic-bezier(.23,1,.32,1)" }); },
  "info": el => { const host = el.closest(".pop") || el.closest("dialog") || document.body; let p = document.getElementById("infopop");
    if (!p || p.parentElement !== host){ if (p) p.remove(); p = document.createElement("div"); p.id = "infopop"; p.className = "pop info-pop"; p.setAttribute("popover", ""); p.setAttribute("role", "tooltip"); host.appendChild(p);
      p.addEventListener("toggle", ev => { if (ev.newState === "closed") document.querySelectorAll('.info[aria-expanded="true"]').forEach(x => x.setAttribute("aria-expanded", "false")); }); }
    if (openPop(p, el, () => { p.textContent = el.dataset.info; }, { align: "start", w: 290, h: 140, dx: 12 })) el.setAttribute("aria-expanded", "true"); },
  "due-read": el => setAlert("read", el.dataset.key, !alerts.read[el.dataset.key]),
  "due-restore": el => setAlert("gone", el.dataset.key, false),
  "dues-read-all": () => { dues().filter(pressing).forEach(x => { alerts.read[x.key] = Date.now(); }); saveAlerts(); paintBell(); paintDues(); },
  "due-archive": el => { const k = el.dataset.key, row = el.closest(".due"), done = () => setAlert("gone", k, true);
    if (!row || reduceMotion() || document.hidden) return done();
    row.style.overflow = "hidden"; const a = row.animate([{ height: row.offsetHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 200, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    let f = false; const fin = () => { if (f) return; f = true; done(); }; a.finished.then(fin, fin); setTimeout(fin, 240); },
  "due-open": el => { if (el.dataset.key && !alerts.read[el.dataset.key]){ alerts.read[el.dataset.key] = Date.now(); saveAlerts(); paintBell(); } const p = $("#duespop"); if (p && popOpen(p)) p.hidePopover(); const h = el.getAttribute("href"); if (location.hash !== h) location.hash = h; else route(); },
  "money-log": () => { const p = $("#histpop"); if (p && popOpen(p)) p.hidePopover(); openMoneyLog(); },
  "ml-undo": el => undoLogged(el.dataset.id, -1), "ml-redo": el => undoLogged(el.dataset.id, 1),
  "restore-del": el => { const x = log.find(e => e.id === el.dataset.id); if (!x) return; const ts = x.patch.tx.map(r => r[1]);
    if (ts.length === 1) ui.landed = ts[0].id;
    undoLogged(x.id, -1, ts.length === 1 ? "Restored “" + txTitle(ts[0]) + "”" : "Restored " + ts.length + " entries"); },
  "tx-edit-undo": el => { const x = log.find(e => e.id === el.dataset.id); if (!x) return; const id = el.dataset.tx;
    undoLogged(x.id, x.undone ? 1 : -1, (x.undone ? "Redid" : "Undid") + " the edit to “" + txTitle((x.patch.tx.find(r => r[0] === id) || [])[2] || {}) + "”");
    if (dlg.open && S.tx.some(t => t.id === id)) editTx(id); },
  "hist-undo": el => { const n = +el.dataset.key; let k = 0, last = ""; while (k < n && past.length){ last = past[past.length - 1].label; if (!undo({ quiet: true })) break; k++; }
    if (k){ render(); toast(k === 1 ? "Undone · " + last : "Undone " + k + " changes"); } paintHistory(); },
  "hist-redo": el => { const n = +el.dataset.key; let k = 0, last = ""; while (k < n && future.length){ last = future[future.length - 1].label; if (!redo({ quiet: true })) break; k++; }
    if (k){ render(); toast(k === 1 ? "Redone · " + last : "Redone " + k + " changes"); } paintHistory(); },
  "drill-kind": el => drill(el.dataset.key === "all" ? {} : { kind: el.dataset.key }),
  "drill-cat": el => drill({ kind: "expense", category: el.dataset.id }, el.dataset.per ? { period: el.dataset.per } : {}),
  "drill-month": el => drill({}, { period: monthPeriod(el.dataset.key) }),
  "return": () => { const f = ui.from; if (!f) return; ui.restoreY = f.y;
    const h = f.hash.replace(/([?&])entry=[^&]*(&?)/, (m, a, b) => b ? a : "").replace(/[?&]$/, ""); if (location.hash !== h) location.hash = h; else route(); },
  "f-drop": el => { const k = el.dataset.key; if (k === "kind") ui.f.kind = "all"; else if (k === "q"){ ui.f.q = ""; $("#q").value = ""; } else ui.f[k] = ""; repaintLedger(); },

  /* On a loan tab, New starts on Loan, in that tab's direction. */
  "new-tx": () => ui.route === "loans" && !investTab() ? openLoan(null, ui.loanTab === "lent" || ui.loanTab === "borrowed" ? { dir: ui.loanTab } : {})
    : openTx(ui.f.account && ui.route === "transactions" ? { accountId: ui.f.account } : {}),
  "loan-page": el => { ui.loanPage = (ui.loanPage || 1) + +el.dataset.key; render(); $("#view").scrollIntoView({ block: "start" }); },
  "new-account": () => openAccount(), "new-loan": () => openLoan(), "new-category": () => openCategory(),
  /* While rows are being picked, pressing one picks it. */
  "edit-tx": el => { if (ui.selecting && ui.route === "transactions" && "row" in el.dataset){ const id = el.dataset.id; if (!el.querySelector(".cb")) return; ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); return render(); } ui.morphFrom = "row" in el.dataset ? el : null; editTx(el.dataset.id); ui.morphFrom = null; },
  "delete-tx": el => removeTx([el.dataset.id]),
  "dup-tx": el => { const t = S.tx.find(x => x.id === el.dataset.id); if (t){ draft = { ...draft, id: null, date: today(), rep: "", repUntil: "", files: [], split: splitDraft(t) }; paintTx(); toast("Duplicated — check the date, then add."); } },
  "sel": el => { if (el.checked) ui.sel.add(el.dataset.id); else ui.sel.delete(el.dataset.id); render(); },
  "sel-all": () => { const rows = $$("#view [data-row]").filter(r => r.querySelector(".cb")), whole = rows.every(r => ui.sel.has(r.dataset.id)); rows.forEach(r => whole ? ui.sel.delete(r.dataset.id) : ui.sel.add(r.dataset.id)); render(); },
  "select-mode": () => { ui.selecting = !ui.selecting; ui.sel.clear(); ui.unfold = ui.selecting ? "bulk" : ""; render(); },
  /* Selecting ends when the entries go, not on the press: if a loan among them
     asks first and the answer is Cancel, the selection is still there. */
  "bulk-delete": () => { const ids = [...ui.sel]; removeTx(ids, () => { ui.selecting = false; }); },
  "f-kind": el => { ui.f.kind = el.dataset.key; repaintLedger(); },
  "f-clear": () => { ui.f = { q: "", kind: "all", account: "", category: "" }; $("#q").value = ""; repaintLedger(); },
  "period-all": () => setPeriod("all"),
  "page": el => { const d = +el.dataset.key; ui.page += d; ui.morph = d > 0 ? "next" : "prev"; txNav("push"); render(); $("#view").scrollIntoView({ block: "start" }); },
  "export-csv": exportCSV,
  "export-json": () => { download("spend-tracker-backup-" + today() + ".json", JSON.stringify(S, null, 1), "application/json"); backedUp(); toast("Backup exported."); },
  "backup-later": () => { care.set({ later: Date.now() + 7 * DAY }); render(); toast("You will be reminded again in a week."); },
  "copies": openCopies, "copy-restore": el => restoreCopy(el.dataset.key), "sync-restore": restoreFromSync,
  "copy-ask": el => { const day = el.dataset.key, c = Copies.list.find(x => x.day === day); if (!c) return; if (broken){ closeDialog(); return restoreCopy(day); }
    confirmDialog({ title: "Restore this copy?", text: "Everything here goes back to how it was " + (/^\w+day,/.test(whenText(c.at)) ? "" : "on ") + whenText(c.at) + " (" + holds(c.n) + "). Anything added since is not in it. You can undo it straight after." + (syncOn() ? " Records already in your sync gist come back on the next sync." : ""), action: "Restore", danger: true }, () => restoreCopy(day)); },
  "copy-save": async el => { try{ const c = await Copies.get(el.dataset.key); download("spend-tracker-unreadable-" + today() + ".txt", c.text, "text/plain"); }catch(e){ toast("It could not be read.", { tone: "neg" }); } },
  "broken-save": () => { download("spend-tracker-unreadable-" + today() + ".txt", broken, "text/plain"); textSaved = true; toast("Saved as a file."); },
  "broken-new": () => confirmDialog({ title: "Start again with nothing?", text: "The app opens empty. What could not be read is set aside on this device, under Settings › Data › Automatic copies, in case it is wanted later.", action: "Start again", danger: true }, () => mend(() => { S = blank(); primeSigs(); save(); bump(); go("overview"); render(); })),
  "keep-ask": async () => { const y = await Keep.ask({ now: true }); render(); toast(y ? "This browser will not clear your records on its own." : "The browser did not agree this time. Adding the app to your home screen usually helps.", { ms: 5000 }); },
  "export-files": async el => { el.disabled = true;
    try{ const files = await Files.pack(); download("spend-tracker-backup-with-files-" + today() + ".json", JSON.stringify({ ...S, files }), "application/json"); backedUp(); const n = Object.keys(files).length, all = Files.listed().length; toast("Backup exported with " + (n === 1 ? "1 file" : n + " files") + (n < all ? ". " + (all - n) + " more are on another device" : "") + "."); }
    catch(e){ toast("The files could not be read, so nothing was exported.", { tone: "neg" }); }
    finally{ el.disabled = false; } },
  "file-add": el => el.closest(".att").querySelector("[data-attach]").click(),
  "file-open": el => Files.show(el.dataset.id), "file-drop": el => Files.drop(el.dataset.id), "file-close": () => fdlg.close(),
  "import": () => $("#file").click(),
  /* Replacing the books switches sync off first, so the gist and the other
     devices keep their records. */
  "sample": () => { const apply = () => { if (syncOn()){ sync = {}; saveSync(); } commit("Sample data loaded", () => { S = carrySplits(sampleData()); }); go("overview"); };
    if (!S.tx.length && !S.accounts.length && !syncOn()) apply(); else confirmDialog({ title: "Load sample data?", text: "This replaces everything on this device with invented figures. You can undo it straight after." + (syncOn() ? " Sync is switched off here first, so your gist and other devices keep their records." : ""), action: "Replace with sample", danger: true }, apply); },
  "erase": () => confirmDialog({ title: "Erase everything?", text: "Every account, entry, loan, budget, bill split, photo, file and automatic copy on this device is removed. You can undo it until the app is closed. Export a backup first if you might want your records back later; a bill split not saved as a record is not in it." + (syncOn() ? " Sync is switched off here first, so your gist and other devices keep their records." : ""), action: "Erase everything", danger: true },
    () => { const keep = S.settings; if (syncOn()){ sync = {}; saveSync(); } commit("Everything erased", () => { S = blank(); S.settings = { ...S.settings, ...keep }; }, { split: Splitter.copy() }); Splitter.erase(); Files.erase(); Copies.erase(true); go("overview"); }),
  "open-account": el => { if (adlg.open) adlg.close(); drill({ account: el.dataset.id }); },
  "open-category": el => drill({ kind: "expense", category: el.dataset.id }),
  "open-desc": el => drill({ q: el.dataset.key }),
  "transfer": el => openTx({ kind: "transfer", accountId: el.dataset.id }),
  "reconcile": el => openReconcile(el.dataset.id), "edit-account": el => openAccount(el.dataset.id),
  "delete-account": el => { const id = el.dataset.id; closeDialog(); commit("Account deleted", s => { s.accounts = s.accounts.filter(a => a.id !== id); }); },
  "archive-account": el => { const id = el.dataset.id, a = accOf(id); closeDialog(); commit(a.archived ? "Account restored" : "Account archived", s => { const x = s.accounts.find(k => k.id === id); x.archived = !x.archived; }); },
  /* Paid in full: the rest is booked as one repayment today, so the books say
     how the loan was settled and the account moves by exactly that. */
  "settle-loan": el => { const l = S.loans.find(x => x.id === el.dataset.id); if (!l) return; const due = loanDue(l), a = accOf(l.accountId), out = l.dir === "lent";
    if (!(due > 0)) return;
    confirmDialog({ title: "Mark as paid?", text: (out ? l.person + " has paid back" : "You have paid back") + " the remaining " + money(due) + ". It is recorded as a repayment today" + (a ? (out ? " into " : " out of ") + a.name : "") + ", and the loan is settled." + (a ? "" : " No account is linked to this loan, so no money moves.") + " You can undo it straight after.", action: "Mark as paid" },
      () => commit("Loan with " + l.person + " settled", s => { s.tx.push({ id: uid("t"), created: new Date().toISOString(), kind: out ? "lend_repay" : "borrow_repay", amount: due, date: today(), desc: "", note: "Marked as paid", category: "", accountId: l.accountId || "", toAccountId: "", loanId: l.id }); })); },
  "acct-sheet": el => openSheet("account", el.dataset.id, el.closest(".acct")),
  "loan-sheet": el => openSheet("loan", el.dataset.id, el.closest(".acct")),
  "close-sheet": () => closeSheet(),
  "sheet-all": () => { ui.sheetAll = true; paintSheet(); },
  "new-for-acct": el => openTx({ accountId: el.dataset.id }),
  "loan-notes": el => openNotes(el.dataset.id),
  "new-item": () => openItem(), "edit-item": el => openItem(el.dataset.id), "item-cost": el => openCost(el.dataset.id),
  "sell-item": el => openSell(el.dataset.id), "item-notes": el => openItemNotes(el.dataset.id),
  "item-sheet": el => openSheet("item", el.dataset.id, el.closest(".acct")),
  /* Archiving moves no money: a settled loan or a sold item only leaves the tab. */
  "loan-archive": el => { const l = S.loans.find(x => x.id === el.dataset.id); if (!l || loanDue(l) > 0) return; const to = !l.archived;
    commit("Loan with " + l.person + (to ? " archived. Its money is unchanged." : " restored"), s => { s.loans.find(x => x.id === l.id).archived = to; }); },
  "item-archive": el => { const it = itemOf(el.dataset.id); if (!it || !itemParts(it).sale) return; const to = !it.archived;
    commit(it.name + (to ? " archived. Its money is unchanged." : " restored"), s => { s.items.find(x => x.id === it.id).archived = to; }); },
  "show-arch": () => { ui.showArch = !ui.showArch; render(); },
  "row-open": el => { const id = el.dataset.id, item = el.closest(".cx-item"), was = ui.openRow === id;
    $$("#view .cx-item.open").forEach(x => { x.classList.remove("open"); const h = x.querySelector(".cx-row"); if (h) h.setAttribute("aria-expanded", "false"); });
    ui.openRow = was ? null : id;
    if (!was && item){ item.classList.add("open"); el.setAttribute("aria-expanded", "true");
      setTimeout(() => { if (item.isConnected) item.scrollIntoView({ block: "nearest", behavior: reduceMotion() ? "auto" : "smooth" }); }, 250); } },
  "items-count": () => setSetting("itemsOut", !S.settings.itemsOut),
  "more": el => openMore(el),
  "rec-open": el => { const r = (S.recurring || []).find(x => x.id === el.dataset.id); if (!r) return; const last = S.tx.filter(t => t.recur === r.id).sort((a, b) => a.date < b.date ? 1 : -1)[0];
    if (last) return editTx(last.id); if (r.kind === "expense") return openBill(r.id); toast("Its entries have all been deleted. Stop it here, or set a new one from New."); },
  "add-bill": el => openBill("", el && el.dataset.day), "bill-open": el => openBill(el.dataset.id),
  "rec-stop": el => { const r = (S.recurring || []).find(x => x.id === el.dataset.id); if (!r) return;
    confirmDialog({ title: "Stop repeating?", text: "“" + (r.desc || "This entry") + "” is not added again. The entries already made stay as they are. You can undo it straight after.", action: "Stop repeating" },
      () => commit("Stopped repeating " + (r.desc || "an entry"), s => { s.recurring = s.recurring.filter(x => x.id !== r.id); })); },
  "delete-item": el => { const id = el.dataset.id, it = itemOf(id); if (!it) return;
    confirmDialog({ title: "Delete this item?", text: it.name + " and every entry for it (what you paid" + (itemParts(it).costs.length ? ", the extra costs" : "") + (itemParts(it).sale ? ", the sale" : "") + ") are removed, and the account balances move back accordingly.", action: "Delete item", danger: true },
      () => commit(it.name + " deleted", s => { s.items = s.items.filter(x => x.id !== id); s.tx = s.tx.filter(t => t.itemId !== id); })); },
  "add-budget": () => openBudgetAdd(),
  "edit-budget": el => openBudgetEdit(el.dataset.id),
  "remove-budget": el => { const id = el.dataset.id, c = catOf(id); closeDialog(); commit("Budget for " + (c ? c.name : "that category") + " removed", s => dropBudget(s, id)); },
  "sync-now": () => { syncNow().then(ok => { if (ok) toast("Synced."); }); },
  "sync-off": () => confirmDialog({ title: "Disconnect sync?", text: "The token is removed from this device. Your gist and your other devices are not touched, and this device keeps its records.", action: "Disconnect", danger: true },
    () => { sync = {}; saveSync(); clearTimeout(syncT); render(); paintSyncLine(); toast("Sync is off. The token was removed from this device."); }),
  "pay-loan": el => openPay(el.dataset.id), "edit-loan": el => openLoan(el.dataset.id),
  "delete-loan": el => { const id = el.dataset.id, l = S.loans.find(x => x.id === id);
    confirmDialog({ title: "Delete this loan?", text: "The loan with " + l.person + " and every payment recorded against it are removed, and the account balances move back accordingly.", action: "Delete loan", danger: true },
      () => commit("Loan deleted", s => { s.loans = s.loans.filter(x => x.id !== id); s.tx = s.tx.filter(t => t.loanId !== id); })); },
  "bud-step": el => { const k = +el.dataset.key, v = budView(); ui.budKind = v.every; ui.budAt = k === 0 ? "" : budStep(v.every, v.start, k); if (ui.budAt >= v.now) ui.budAt = ""; render(); },
  "cal-step": el => { const n = +el.dataset.key; ui.calYm = n ? addMonths(calMonth(), n) : ""; ui.calDay = ""; render(); const b = $(`#view [data-act="cal-step"][data-key="${n}"]`), to = b && !b.disabled ? b : $("#view .cal-h .icon-btn:not(:disabled)"); if (to) to.focus({ preventScroll: true }); },
  "cal-day": el => { ui.calDay = el.dataset.key; ui.calYm = ui.calDay.slice(0, 7); render(); const b = $(`#view .cal-d[data-key="${ui.calDay}"]`); if (b) b.focus({ preventScroll: true }); },
  "edit-category": el => openCategory(el.dataset.id),
  "delete-category": el => { const id = el.dataset.id; closeDialog(); commit("Category deleted", s => { s.categories = s.categories.filter(c => c.id !== id); delete s.budgets[id]; }); },
  "theme": el => setSetting("theme", el.dataset.key),
  "pref": el => setSetting(el.dataset.pref, el.dataset.pref === "textSize" ? +el.dataset.key : el.dataset.key),
  "pref-toggle": el => setSetting(el.dataset.key, !S.settings[el.dataset.key]),
  "toggle-privacy": () => { ui.privFx = true; setSetting("privacy", !S.settings.privacy); toast(S.settings.privacy ? (matchMedia("(hover:hover)").matches ? "Amounts hidden. Point at a figure to see it." : "Amounts hidden. Touch a figure to see it.") : "Amounts shown."); },
  "pref-motion": el => setSetting("motion", el.dataset.key),
  "reset-look": () => { Object.assign(S.settings, LOOK); setSetting("accent", LOOK.accent); toast("Appearance reset."); }, "density": el => setSetting("density", el.dataset.key)
};
const CHANGE = {

  "f-account": el => { ui.f.account = el.value; repaintLedger(); },
  "f-category": el => { ui.f.category = el.value; repaintLedger(); },
  "bulk-cat": el => { const id = el.value, set = new Set(ui.sel); if (!id) return; const kind = catOf(id).kind, cut = S.tx.filter(t => set.has(t.id) && t.kind === kind && splitOf(t)).length;
    commit("Category set on " + set.size + (set.size === 1 ? " entry" : " entries") + (cut ? ", " + (cut === 1 ? "1 of them no longer split" : cut + " of them no longer split") : ""), s => s.tx.forEach(t => { if (set.has(t.id) && t.kind === kind){ t.category = id; delete t.parts; } })); ui.sel.clear(); ui.selecting = false; render(); },
  "sort": el => { const [k, d] = el.value.split(":"); ui.sort = { key: k, dir: +d }; ui.page = 1; bump(); ui.morph = "flip"; txNav("push"); render(); },
  "currency": el => setSetting("currency", el.value),
  "card-alpha": el => setSetting("cardAlpha", +el.value),
  "loan-per": el => { ui.loanPage = 1; setSetting("loanPer", +el.value); },
  "per-page": el => { ui.page = 1; setSetting("perPage", +el.value); txNav("replace"); },
  "fx-cur": el => { ui.fx.cur = el.value; el.blur(); Rates.paint(); },
  "fx-add": el => { const c = el.value; if (!c) return; const list = (S.settings.fx || FX_DEFAULT).slice(); if (!list.includes(c)) list.push(c); fxSet(list); },
  "tiered": el => { const f = el.closest("form"), row = f && f.querySelector(".tier"); if (row && f.querySelector('[name="tiered"][value="on"]').checked) setTimeout(() => keepInView(row), 40); },
  /* A limit is saved when its field is left. The page repaints after focus has
     moved on, and the field it moved to keeps it. */
  "budget": el => { const id = el.dataset.id, c = catOf(id), was = S.budgets[id] || 0, v = el.value.trim(), cents = v ? toCents(v) : 0;
    if (!c) return;
    if (v && !(cents > 0)){ toast("A limit is an amount above zero. Leave the field empty for no limit.", { tone: "neg" }); el.value = was ? limText(was) : ""; return; }
    if (cents === was) return;
    setTimeout(() => { const a = document.activeElement, k = a && a.dataset && a.dataset.change === "budget" ? a.dataset.id : null;
      commit(cents ? "Limit for " + c.name + " set to " + money(cents, { round: cents % 100 === 0 }) : "Limit for " + c.name + " removed", s => { if (cents) setBudget(s, id, cents); else dropBudget(s, id); });
      const n = k && $(`#view [data-change="budget"][data-id="${k}"]`); if (n) n.focus({ preventScroll: true }); }, 0); }
};

Object.assign(ACT, Splitter.acts); Object.assign(FORMS, Splitter.forms); CHANGE["bs-field"] = Splitter.change;
