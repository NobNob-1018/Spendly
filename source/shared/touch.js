/* On a phone a sheet follows a finger down from its top, and goes if it is
   pulled far enough or flicked; otherwise it springs back. Pulling up is
   resisted rather than refused. */
function sheetDrag(d, close){
  let on = false, y0 = 0, dy = 0, last = [];
  d.addEventListener("pointerdown", ev => {
    if (!phone() || !d.open || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    if (ev.target.closest("button, input, select, textarea, a, label")) return;
    if (ev.target !== d && !ev.target.closest(".dlg-h, .sheet-sum")) return;
    on = true; y0 = ev.clientY; dy = 0; last = [[performance.now(), ev.clientY]]; d.style.transition = "none";
    try{ d.setPointerCapture(ev.pointerId); }catch(e){} });
  d.addEventListener("pointermove", ev => { if (!on) return;
    const raw = ev.clientY - y0; dy = raw >= 0 ? raw : -Math.sqrt(-raw) * 3;
    last.push([performance.now(), ev.clientY]); if (last.length > 5) last.shift();
    d.style.transform = `translateY(${dy / zoomNow()}px)`; });
  const end = () => { if (!on) return; on = false;
    const [t1, y1] = last[0], [t2, y2] = last[last.length - 1], v = (y2 - y1) / Math.max(1, t2 - t1);
    if (dy > 140 || (dy > 30 && v > .5)){ d.style.transition = "transform .24s cubic-bezier(.4,0,1,1)"; d.style.transform = "translateY(100%)";
      setTimeout(() => { close(); d.style.transition = ""; d.style.transform = ""; }, 240); }
    else { d.style.transition = "transform .45s var(--sheet)"; d.style.transform = ""; setTimeout(() => { d.style.transition = ""; }, 460); } };
  d.addEventListener("pointerup", end); d.addEventListener("pointercancel", end);
}
sheetDrag(dlg, closeDialog); sheetDrag(adlg, () => adlg.close());
adlg.addEventListener("cancel", ev => { ev.preventDefault(); closeSheet(); });
/* On a phone an entry can be swiped: left to delete, right to open. The action
   shows underneath as the row moves; past the line it happens, short of it the
   row springs back. Interest cannot be deleted, so it only opens. */
{ let row = null, x0 = 0, y0 = 0, dx = 0, on = false, under = null, eat = false;
  const back = r => { r.style.transition = "transform .35s var(--sheet)"; r.style.transform = "";
    setTimeout(() => { r.style.transition = ""; r.classList.remove("swiping"); if (under && under.parentNode) under.remove(); under = null; }, 360); };
  document.addEventListener("pointerdown", ev => { row = null; if (!phone() || ev.pointerType === "mouse" || ui.selecting) return;
    const r = ev.target.closest(".txr"); if (!r || ev.target.closest("input, button")) return;
    row = r; x0 = ev.clientX; y0 = ev.clientY; dx = 0; on = false; }, true);
  document.addEventListener("pointermove", ev => { if (!row) return; const mx = ev.clientX - x0, my = ev.clientY - y0;
    if (!on){ if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)){ row = null; return; } if (Math.abs(mx) < 12) return;
      on = true; row.classList.add("swiping"); under = document.createElement("div"); row.parentNode.insertBefore(under, row); }
    dx = Math.abs(mx) > 150 ? Math.sign(mx) * (150 + (Math.abs(mx) - 150) * .3) : mx;
    const t = S.tx.find(x => x.id === row.dataset.id) || {}, auto = !!t.auto;
    if (dx < 0 && auto) dx = dx / 4;
    under.className = "swipe-under " + (dx < 0 ? "del" : "open");
    under.style.top = row.offsetTop + "px"; under.style.height = row.offsetHeight + "px";
    under.innerHTML = dx < 0 ? `<span>${auto ? "Cannot delete" : icon("trash", 18) + (isOrigin(t) ? (t.itemId ? "Delete item" : "Delete loan") : "Delete")}</span>` : `<span>${icon("edit", 18)}Open</span>`;
    row.style.transform = `translateX(${dx / zoomNow()}px)`; }, true);
  const end = () => { const r = row; row = null; if (!r || !on) return; on = false; eat = true; setTimeout(() => { eat = false; }, 400);
    const id = r.dataset.id, auto = !!(S.tx.find(t => t.id === id) || {}).auto;
    /* A loan asks before it goes, so its row comes home rather than leaving first. */
    if (dx < -96 && !auto && isOrigin(S.tx.find(t => t.id === id))){ back(r); setTimeout(() => removeTx([id]), 120); }
    else if (dx < -96 && !auto){ r.style.transition = "transform .22s var(--out)"; r.style.transform = "translateX(-100%)"; setTimeout(() => removeTx([id]), 200); }
    else if (dx > 96){ back(r); setTimeout(() => editTx(id), 120); }
    else back(r); };
  document.addEventListener("pointerup", end, true); document.addEventListener("pointercancel", end, true);
  /* The tap that ends a swipe must not also open the row. */
  document.addEventListener("click", ev => { if (eat && ev.target.closest(".txr")){ eat = false; ev.stopPropagation(); ev.preventDefault(); } }, true); }
/* Pull down from the top of a page on a phone to sync. The dial follows the
   finger with resistance; let go past the line and it syncs, then springs away. */
{ const ptr = document.createElement("div"); ptr.className = "ptr"; ptr.setAttribute("aria-hidden", "true"); ptr.innerHTML = icon("sync", 20); document.body.appendChild(ptr);
  let y0 = null, px0 = 0, dy = 0, busy = false;
  addEventListener("touchstart", ev => { y0 = null; if (!phone() || busy || window.scrollY > 0 || dlg.open || adlg.open || pal.open || ev.touches.length > 1 || reduceMotion() || ev.target.closest("[popover]")) return;
    if (ev.target.closest(".txr.swiping, .tabs, .toolbar")) return; y0 = ev.touches[0].clientY; px0 = ev.touches[0].clientX; dy = 0; }, { passive: true });
  addEventListener("touchmove", ev => { if (y0 === null) return; const raw = ev.touches[0].clientY - y0;
    if (raw <= 0 || window.scrollY > 0 || Math.abs(ev.touches[0].clientX - px0) > raw){ dy = 0; ptr.classList.remove("show", "armed"); ptr.style.transform = ""; return; }
    dy = Math.min(130, raw * .5); ptr.style.transition = "none"; ptr.classList.add("show"); ptr.classList.toggle("armed", dy > 64);
    ptr.style.transform = `translateY(${dy - 40}px) rotate(${dy * 3}deg)`; }, { passive: true });
  addEventListener("touchend", async () => { if (y0 === null) return; y0 = null; ptr.style.transition = "";
    if (dy > 64){ busy = true; ptr.classList.add("spin"); ptr.style.transform = "translateY(14px)";
      let ok = true; if (syncOn()) ok = await syncNow(); else { catchUp(); if (accrue()){ save(); bump(); } render(); toast("Up to date. Turn on sync in Settings to bring in your other devices."); }
      /* The dial turns into a check before it goes, so the pull is answered. */
      ptr.classList.remove("spin"); if (ok && !reduceMotion()){ ptr.classList.add("ok"); ptr.innerHTML = icon("check", 20); }
      setTimeout(() => { ptr.classList.remove("armed", "show"); ptr.style.transform = ""; }, ok ? 560 : 120);
      setTimeout(() => { ptr.classList.remove("ok"); ptr.innerHTML = icon("sync", 20); busy = false; }, ok ? 820 : 380); }
    else { ptr.classList.remove("show", "armed"); ptr.style.transform = ""; }
    dy = 0; }); }
/* On a phone the pages of the tab bar sit side by side. A sideways swipe on a
   page follows the finger; let go past a third of the way, or flick, and the
   next page comes in from that side. The ends resist. */
{ const PAGES = ["overview", "accounts", "transactions"], v = $("#view");
  let x0 = 0, y0 = 0, dx = 0, t0 = 0, state = 0;   /* 0 idle, 1 deciding, 2 following */
  const reset = () => { v.style.transition = ""; v.style.transform = ""; v.style.opacity = ""; };
  addEventListener("touchstart", ev => { state = 0;
    if (!phone() || ev.touches.length > 1 || dlg.open || adlg.open || pal.open || ui.selecting || !PAGES.includes(ui.route)) return;
    if (ev.target.closest(".txr, .tabs, .toolbar, .seg, .af, input, select, textarea, .chart, .acct-spark, .hero-chart, .tabbar, #scrub, [popover]")) return;
    x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; dx = 0; t0 = performance.now(); state = 1; }, { passive: true });
  addEventListener("touchmove", ev => { if (!state) return;
    const mx = ev.touches[0].clientX - x0, my = ev.touches[0].clientY - y0;
    if (state === 1){ if (Math.abs(my) > 10 && Math.abs(my) >= Math.abs(mx)){ state = 0; return; } if (Math.abs(mx) < 14) return; state = 2; v.style.transition = "none"; }
    const i = PAGES.indexOf(ui.route), end = (mx > 0 && i === 0) || (mx < 0 && i === PAGES.length - 1);
    dx = end ? mx * .22 : mx;
    v.style.transform = `translateX(${(dx / zoomNow()).toFixed(1)}px)`; v.style.opacity = String(1 - Math.min(.4, Math.abs(dx) / innerWidth * .7)); }, { passive: true });
  const done = () => { if (state !== 2){ state = 0; return; } state = 0;
    const i = PAGES.indexOf(ui.route), dir = dx < 0 ? 1 : -1, to = PAGES[i + dir], fast = Math.abs(dx) > 40 && Math.abs(dx) / Math.max(1, performance.now() - t0) > .45;
    if (to && (Math.abs(dx) > innerWidth * .3 || fast)){
      if (reduceMotion() || document.hidden){ reset(); return go(to); }
      v.style.transition = "transform .18s cubic-bezier(.4,0,1,1), opacity .18s"; v.style.transform = `translateX(${(-dir * innerWidth * .35 / zoomNow()).toFixed(1)}px)`; v.style.opacity = "0";
      setTimeout(() => { v.style.transition = "none"; ui.swipeDir = dir; go(to); setTimeout(reset, 700); }, 180);
    } else { v.style.transition = "transform .4s var(--sheet), opacity .4s var(--sheet)"; v.style.transform = ""; v.style.opacity = ""; setTimeout(() => { v.style.transition = ""; }, 420); } };
  addEventListener("touchend", done, { passive: true }); addEventListener("touchcancel", done, { passive: true }); }

[dlg, adlg].forEach(d => d.addEventListener("close", () => { if (d.open) return; d.style.animation = ""; d.style.transform = ""; d.style.transition = ""; d.style.translate = ""; }));
