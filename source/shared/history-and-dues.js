/* ---- the line of changes, and the keys ---- */
const popOpen = el => { try{ return el.matches(":popover-open"); }catch(e){ return false; } };
/* ---- money changes ---- */
const amtOf = t => `<span class="num">${money(t.kind === "transfer" ? t.amount : signedAmount(t), { plus: t.kind !== "transfer" })}</span>`;
function describe(p){
  const bits = [];
  (p.tx || []).forEach(([id, b, a]) => { if (!b) bits.push(esc(txTitle(a)) + " " + amtOf(a)); else if (!a) bits.push("deleted " + esc(txTitle(b)) + " " + amtOf(b));
    else bits.push(esc(txTitle(a)) + (b.amount !== a.amount || b.kind !== a.kind ? " " + amtOf(b) + " → " + amtOf(a) : " edited")); });
  (p.loans || []).forEach(([id, b, a]) => { const l = a || b; if (!b || !a) bits.push((a ? "loan with " : "deleted the loan with ") + esc(l.person)); });
  (p.items || []).forEach(([id, b, a]) => { const it = a || b; if (!b || !a) bits.push((a ? "item " : "deleted the item ") + esc(it.name)); });
  (p.recurring || []).forEach(([id, b, a]) => { const r = a || b; if (!b || !a) bits.push((a ? "repeats " : "stopped repeating ") + esc(r.desc || "an entry")); });
  return bits.slice(0, 2).join(", ") + (bits.length > 2 ? " and " + (bits.length - 2) + " more" : "");
}
const mlBody = () => `<p class="ml-sub">Every change to entries and loans, newest first. Undo one to take it back, even after other changes, as long as nothing has changed it since.</p>` +
  (log.length ? `<div class="ml">${(() => { let last = ""; return log.slice(0, 150).map(x => { const d = dayName(iso(new Date(x.at))), h = d !== last ? `<div class="ml-day">${esc(last = d)}</div>` : "";
    return h + `<div class="ml-row${x.undone ? " undone" : ""}"><div class="grow"><b>${esc(x.label)}${x.undone ? `<em>Undone</em>` : ""}</b><small>${describe(x.patch)}</small></div><span class="ml-t">${new Date(x.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>` +
      (x.undone ? `<button type="button" class="btn btn-sm btn-ghost" data-act="ml-redo" data-id="${x.id}">Redo</button>` : `<button type="button" class="btn btn-sm" data-act="ml-undo" data-id="${x.id}">Undo</button>`) + "</div>"; }).join(""); })()}</div>`
  : empty("tx", "Nothing yet", "Changes to entries and loans are kept here, so one can be undone later."));
const openMoneyLog = () => openDialog(`<form data-form="mlog">${head("Money changes")}<div class="dlg-b">${mlBody()}</div></form>`, "wide ml-dlg");
function refreshMoneyLog(){ const b = dlg.open && dlg.querySelector('form[data-form="mlog"] .dlg-b'); if (!b) return; const y = b.scrollTop; b.innerHTML = mlBody(); b.scrollTop = y; }
/* Undoing an older change is a change of its own: checked first, then made. */
function undoLogged(id, dir, label){
  catchUp();
  const x = log.find(e => e.id === id); if (!x || (dir < 0) === !!x.undone) return;
  const p = dir < 0 ? inversePatch(x.patch) : x.patch, no = patchCheck(p, 1);
  if (no){ const later = no.id && log.find(e => e !== x && e.at > x.at && touches(e.patch, no.id));
    return toast("That cannot be " + (dir < 0 ? "undone" : "redone") + ": " + no.why + (later ? " (“" + later.label + "”, " + ago(later.at) + ")" : "") + ".", { tone: "neg" }); }
  commit(label || (dir < 0 ? "Undid “" : "Redid “") + x.label + "”", () => patchApply(p, 1), { ref: x.id, kind: dir < 0 ? "undo" : "redo" });
}
/* Deletions of entries, still to be taken back: newest first. A change that
   also touched a loan is in the money log instead. */
const recentDeletes = () => log.filter(e => !e.undone && e.patch.tx && !e.patch.loans && !e.patch.items && e.patch.tx.every(([, b, a]) => b && !a)).slice(0, 20);
function deletedHTML(){
  const dels = recentDeletes(); if (!dels.length) return "";
  return `<details class="dels"${ui.delsOpen ? " open" : ""}><summary>${icon("trash", 15)}Recently deleted<span class="count">${dels.length}</span></summary><div class="panel dels-l">${dels.map(e => { const ts = e.patch.tx.map(r => r[1]), t = ts[0], one = ts.length === 1;
    return `<div class="del-row"><div class="grow"><b class="truncate">${one ? esc(txTitle(t)) : ts.length + " entries"}</b><small class="truncate">${one ? esc(dayName(t.date) + " · " + txAccountText(t)) : esc(ts.slice(0, 3).map(txTitle).join(", ") + (ts.length > 3 ? "…" : ""))} · deleted ${esc(ago(e.at))}</small></div>${one ? amountCell(t) : ""}<button type="button" class="btn btn-sm" data-act="restore-del" data-id="${e.id}">${icon("undo", 14)}Restore</button></div>`; }).join("")}</div></details>`;
}
/* The last change to an entry, if it was an edit: shown in the entry's window
   with Undo, or with Redo once it has been undone. */
function txLastEdit(id){ const x = log.find(e => !e.ref && touches(e.patch, id)); if (!x) return "";
  const row = (x.patch.tx || []).find(r => r[0] === id); if (!row || !row[1] || !row[2]) return "";
  return `<div class="tx-hist${x.undone ? " undone" : ""}">${icon("history", 15)}<span class="grow">${x.undone ? "Edit undone" : "Edited " + esc(ago(x.at))}: ${describe(x.patch)}</span><button type="button" class="btn btn-sm btn-ghost" data-act="tx-edit-undo" data-id="${x.id}" data-tx="${esc(id)}">${x.undone ? "Redo" : "Undo this edit"}</button></div>`; }
function paintHistory(){
  const pop = $("#histpop"); if (!pop) return;
  const done = past.slice(-12).reverse();
  const item = (cls, act, n, label, note) => `<button type="button" class="hi ${cls}" data-act="${act}" data-key="${n}"><span>${esc(label)}</span><small>${note}</small></button>`;
  pop.innerHTML = `<div class="pop-h"><b>Recent changes</b><span class="grow"></span>${future.length ? `<button type="button" class="btn btn-sm btn-ghost" data-act="redo">${icon("redo", 14)}Redo</button>` : ""}</div>` +
    (done.length || future.length ? `<div class="pop-l">${future.map((f, j) => item("undone", "hist-redo", future.length - j, f.label, "Undone · press to bring it back")).join("")}${done.map((h, i) => item("", "hist-undo", i + 1, h.label, (h.at ? ago(h.at) : "") + (i === 0 ? " · latest" : ""))).join("")}</div>
      <div class="pop-f">Pressing a change undoes it and everything after it. The last five are kept after a refresh.</div>` : `<div class="pop-empty">Nothing to undo yet.</div>`) +
    `<button type="button" class="pop-link" data-act="money-log">${icon("history", 15)}Every change to money, kept for later</button>`;
}
/* A list opens beside the button that opened it, and pressing that button
   again closes it. The list closes itself on any press outside it, which
   includes its own button; so the press is noted first, and the click that
   follows is not taken for a fresh open. */
let popPressed = null;
/* On a touch screen the tap that puts one of the page's own lists away does only
   that: the click that follows is dropped, so nothing behind it is pressed. The
   tab bar and the buttons that open lists answer as ever, and so does an open
   window, where the panels stand beside the form. */
const PAGE_POPS = ["histpop", "duespop", "infopop"]; let tapAway = false;
document.addEventListener("pointerdown", ev => { const t = ev.target; tapAway = ev.pointerType === "touch" && !dlg.open && !adlg.open && !!t.closest && !t.closest("[popover], .tabbar, [data-pop]") && PAGE_POPS.some(id => { const p = document.getElementById(id); return p && popOpen(p); }); }, true);
document.addEventListener("click", ev => { if (!tapAway) return; tapAway = false; ev.preventDefault(); ev.stopPropagation(); }, true);
/* A row that scrolls sideways fades at an end only while there is more past it. */
const rowEdge = w => { w.classList.toggle("cut", w.scrollWidth - w.clientWidth - w.scrollLeft > 4); w.classList.toggle("cutl", w.scrollLeft > 4); };
document.addEventListener("scroll", ev => { const w = ev.target; if (w.classList && (w.classList.contains("tabs") || w.classList.contains("toolbar"))) rowEdge(w); }, { capture: true, passive: true });
document.addEventListener("pointerdown", ev => { const a = ev.target.closest && ev.target.closest("[data-pop]"), p = a && document.getElementById(a.dataset.pop);
  popPressed = p && popOpen(p) && p._by === a ? a : null; }, true);
function placePop(pop, at, o = {}){
  if (o.side) return;   /* placed by its opener once it can be measured */
  const z = zoomNow(), b = at && at.getBoundingClientRect ? at.getBoundingClientRect() : null;
  if (!b || !b.width){ Object.assign(pop.style, { top: "calc(var(--top-h) + 8px)", bottom: "auto", left: "50%", right: "auto", translate: "-50% 0", transformOrigin: "50% 0" }); return; }
  const w = o.w || 340, h = o.h || 280, up = innerHeight - b.bottom < h + 16 && b.top > innerHeight - b.bottom;
  let ox;
  if (o.align === "start"){ const left = Math.max(8, Math.min(b.left - (o.dx || 0), innerWidth - 8 - w)); Object.assign(pop.style, { left: left / z + "px", right: "auto" }); ox = Math.round((b.left + b.width / 2 - left) / z) + "px"; }
  else { Object.assign(pop.style, { right: Math.max(8, innerWidth - b.right) / z + "px", left: "auto" }); ox = `calc(100% - ${Math.round(b.width / 2 / z)}px)`; }
  /* Never past an edge of the screen, whatever the button's place. */
  const top = Math.max(8, Math.min(b.bottom + 8, innerHeight - h - 8)), bottom = Math.max(8, Math.min(innerHeight - b.top + 8, innerHeight - h - 8));
  Object.assign(pop.style, up ? { top: "auto", bottom: bottom / z + "px" } : { top: top / z + "px", bottom: "auto" }, { translate: "none", transformOrigin: ox + (up ? " calc(100% + 8px)" : " -8px") });
}
function openPop(pop, by, paint, o = {}){
  if (!pop || !pop.showPopover) return false;
  if (by && popPressed === by){ popPressed = null; if (popOpen(pop)) pop.hidePopover(); return false; }
  if (popOpen(pop)){ const same = !by || pop._by === by; pop.hidePopover(); if (same) return false; }
  paint(); pop._by = by || null;
  placePop(pop, o.at || by, o);
  pop.showPopover(); return true;
}
/* The bell rings when it opens; the clock turns back a little. */
const nudge = (btn, frames, ms) => { const ic = btn && btn.querySelector(".ic"); if (ic && !reduceMotion() && !document.hidden) ic.animate(frames, { duration: ms, easing: "cubic-bezier(.23,1,.32,1)" }); };
/* ---- upcoming dues ----
   The bell lists every loan still owed: what you pay back, and what comes back
   to you. Late first, then this week, then later, then those with no date. */
/* What has been read or archived is kept on this device. An alert is a loan
   at a stage (late, this week, later, no date) for one due date, so a read or
   archived one comes back by itself when that changes: a loan due later that
   comes within the week, or one that goes late. */
const ALERTS = "opus.generated.alerts";
const alerts = (() => { try{ const a = JSON.parse(localStorage.getItem(ALERTS) || "null"); if (a && a.read && a.gone) return a; }catch(e){} return { read: {}, gone: {} }; })();
function saveAlerts(){
  const old = Date.now() - 200 * 864e5; ["read", "gone"].forEach(m => Object.keys(alerts[m]).forEach(k => { if (alerts[m][k] < old) delete alerts[m][k]; }));
  try{ if (!Object.keys(alerts.read).length && !Object.keys(alerts.gone).length) localStorage.removeItem(ALERTS); else localStorage.setItem(ALERTS, JSON.stringify(alerts)); }catch(e){}
}
function dues(){
  const t = today(), list = S.loans.map(l => ({ l, left: loanDue(l) })).filter(x => x.left > 0).map(x => {
    const days = x.l.due ? daysBetween(t, x.l.due) : null, stage = days == null ? "open" : days < 0 ? "late" : days <= 7 ? "soon" : "later", key = x.l.id + "|" + (x.l.due || "") + "|" + stage;
    return { ...x, days, stage, key, read: !!alerts.read[key], gone: !!alerts.gone[key] }; });
  return list.sort((a, b) => (a.days == null) - (b.days == null) || (a.days || 0) - (b.days || 0));
}
/* Only what is late or due within the week, and not yet read or archived, counts on the bell. */
const pressing = x => (x.stage === "late" || x.stage === "soon") && !x.read && !x.gone;
function paintBell(){
  const b = $("#bell-btn"); if (!b) return;
  const n = dues().filter(pressing), late = n.some(x => x.stage === "late");
  b.innerHTML = icon("bell", 20) + (n.length ? `<b class="badge${late ? " late" : ""}" aria-hidden="true">${n.length > 9 ? "9+" : n.length}</b>` : "");
  const label = n.length ? n.length + " unread: " + (n.length === 1 ? "a loan" : "loans") + (late ? " late or due within a week" : " due within a week") : "Upcoming dues";
  b.setAttribute("aria-label", label); b.title = label;
}
function paintDues(){
  const pop = $("#duespop"); if (!pop) return;
  const a = document.activeElement, keep = a && pop.contains(a) && a.dataset && a.dataset.key ? `[data-act="${a.dataset.act}"][data-key="${a.dataset.key}"]` : null, archOpen = !!pop.querySelector(".due-arch[open]");
  const all = dues(), shown = all.filter(x => !x.gone), gone = all.filter(x => x.gone);
  const when = x => x.days == null ? "No date set" : x.days < 0 ? `<span class="neg">${-x.days} ${x.days === -1 ? "day" : "days"} late</span>` : x.days === 0 ? `<span class="warn">Due today</span>` : x.days === 1 ? "Due tomorrow" : x.days <= 7 ? "Due in " + x.days + " days" : "Due " + fmtDate(x.l.due, true);
  const row = x => { const back = x.l.dir === "lent", h = "#/loans/" + (back ? "lent" : "borrowed") + "/" + encodeURIComponent(x.l.id), k = esc(x.key), urgent = x.stage === "late" || x.stage === "soon";
    return `<div class="due${pressing(x) ? " unread" : ""}${x.gone ? " arch" : ""}"><a class="due-main" href="${h}" data-act="due-open" data-key="${k}"><span class="avatar">${esc((x.l.person || "?").slice(0, 1).toUpperCase())}</span><span class="grow"><b class="truncate">${back ? esc(x.l.person) + " pays you back" : "You pay " + esc(x.l.person) + " back"}</b><small>${when(x)}</small></span><span class="num ${back ? "pos" : "neg"}">${back ? "+" : "−"}${money(x.left).replace(/^−/, "")}</span></a>` +
      `<div class="due-acts">${x.gone ? `<button type="button" data-act="due-restore" data-key="${k}">Restore</button>` : (urgent ? `<button type="button" data-act="due-read" data-key="${k}">${x.read ? "Mark as unread" : "Mark as read"}</button>` : "") + `<button type="button" data-act="due-archive" data-key="${k}">Archive</button>`}</div></div>`; };
  const groups = [["Late", x => x.stage === "late"], ["This week", x => x.stage === "soon"], ["Later", x => x.stage === "later"], ["No due date", x => x.stage === "open"]]
    .map(([g, f]) => [g, shown.filter(f)]).filter(([, l]) => l.length);
  pop.innerHTML = `<div class="pop-h"><b>Upcoming dues</b><span class="grow"></span>${all.some(pressing) ? `<button type="button" class="btn btn-sm btn-ghost" data-act="dues-read-all">Mark all read</button>` : ""}</div>` +
    (groups.length ? groups.map(([g, l]) => `<div class="pop-g">${g}</div>${l.map(row).join("")}`).join("")
      : `<div class="pop-empty">${gone.length ? "Everything here is archived." : "Nothing is owed either way. A loan shows here until it is paid, and comes to the top as its due date nears."}</div>`) +
    (gone.length ? `<details class="due-arch"${archOpen ? " open" : ""}><summary>Archived · ${gone.length}</summary>${gone.map(row).join("")}</details>` : "");
  const back = keep && pop.querySelector(keep); if (back) back.focus({ preventScroll: true }); else if (a && pop.contains(a) === false && pop.matches(":popover-open") && document.activeElement === document.body){ const f = pop.querySelector(".due-main, button"); if (f) f.focus({ preventScroll: true }); }
}
/* Marking and archiving answer at once: the dot goes, the row folds away. */
function setAlert(kind, key, on){ if (on) alerts[kind][key] = Date.now(); else delete alerts[kind][key]; saveAlerts(); paintBell(); paintDues(); }
const openDues = anchor => { if (openPop($("#duespop"), anchor, paintDues)){ nudge($("#bell-btn"), [{ transform: "rotate(0)" }, { transform: "rotate(18deg)" }, { transform: "rotate(-14deg)" }, { transform: "rotate(9deg)" }, { transform: "rotate(-5deg)" }, { transform: "rotate(0)" }], 560);
  const f = $("#duespop .due-main"); if (f) f.focus({ preventScroll: true }); } };
function openHistory(anchor){
  if (!openPop($("#histpop"), anchor, paintHistory)) return;
  nudge($("#hist-btn"), [{ transform: "rotate(0)" }, { transform: "rotate(-50deg)" }, { transform: "rotate(0)" }], 460);
  const first = $("#histpop .hi"); if (first) first.focus({ preventScroll: true });
}
