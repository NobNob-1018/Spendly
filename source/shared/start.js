/* The specks are placed once, the same every time, so the sky does not reshuffle. */
{ let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  $(".bg .stars").innerHTML = Array.from({ length: 80 }, () => `<b style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 85).toFixed(1)}%;--s:${(1 + rnd() * 1.6).toFixed(1)}px;--t:${(3.5 + rnd() * 5).toFixed(1)}s;--d:-${(rnd() * 8).toFixed(1)}s"></b>`).join(""); }
/* The background leans a little toward the pointer; one write a frame at most. */
{ const bg = $(".bg"); let raf = 0, px = 0, py = 0;
  addEventListener("pointermove", ev => { if (ev.pointerType !== "mouse" || S.settings.bg === "plain" || reduceMotion()) return;
    px = ev.clientX / innerWidth - .5; py = ev.clientY / innerHeight - .5;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; bg.style.setProperty("--px", px.toFixed(3)); bg.style.setProperty("--py", py.toFixed(3)); }); }, { passive: true }); }
/* The list of recent changes, opened from the clock in the bar or with H. */
{ const pop = document.createElement("div"); pop.id = "histpop"; pop.className = "pop"; pop.setAttribute("popover", ""); pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Recent changes");
  document.body.appendChild(pop); const b = $("#hist-btn"); if (b) b.innerHTML = icon("history", 19);
  const dp = document.createElement("div"); dp.id = "duespop"; dp.className = "pop"; dp.setAttribute("popover", ""); dp.setAttribute("role", "dialog"); dp.setAttribute("aria-label", "Upcoming dues"); document.body.appendChild(dp); }
{ let t = 0; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { Scrub.build(); stuckHeads(); }, 200); }); }

applyTheme(); route();
if (movedIn) setTimeout(() => toast("Your records from the earlier version are here: " + [[movedIn.accounts, "account"], [movedIn.entries, "entry"], [movedIn.loans, "loan"], [movedIn.items, "item"]]
  .filter(([n]) => n).map(([n, w]) => n.toLocaleString() + " " + (n === 1 ? w : w === "entry" ? "entries" : w + "s")).join(", ") + "."
  + (movedIn.recurring === 1 ? " Its recurring entry goes on repeating here." : movedIn.recurring > 1 ? " Its " + movedIn.recurring + " recurring entries go on repeating here." : ""), { ms: 9000 }), 700);
if (repeatsIn || repeated.length) setTimeout(() => toast(repeatsIn ? (repeatsIn === 1 ? "Your recurring entry from the earlier version repeats here now. It is under Settings › Repeating." : "Your " + repeatsIn + " recurring entries from the earlier version repeat here now. They are under Settings › Repeating.") : sayRepeats(repeated), { ms: 7000 }), movedIn ? 9800 : 700);
/* A new size needs a new painting. The small pictures of the drawn scenes are made once, after the first paint. */
{ let t = 0; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { try{ Scene.paint(); }catch(e){} }, 220); }); }
setTimeout(() => { try{ Scene.previews(); }catch(e){} }, 400);
/* A new day adds what repeats on it and then its interest, in the order a
   start does, and moves "Today" and the month on even when it adds nothing. It
   is looked at when the app comes back into view and each minute while in view. */
function lookAgain(){ const c = catchUp(), r = repeatTick(), a = accrue(); if (a){ save(); bump(); } if (a || r) render(); else if (c || stale || dayDrawn !== today()) showCaught(); }
setInterval(lookAgain, 10 * 60 * 1000);
setInterval(() => { if (!document.hidden && dayDrawn !== today()) lookAgain(); }, 60 * 1000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") lookAgain(); });
/* Sync runs itself once it is on: soon after a change, when this window comes
   back, when the connection does, and every few minutes while it is in view. */
document.addEventListener("focusout", () => setTimeout(() => { if (stale && !typingInView()) freshen(); }, 0));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") scheduleSync(400); });
addEventListener("online", () => scheduleSync(400));
setInterval(() => { if (document.visibilityState === "visible") syncNow({ quiet: true }); }, 5 * 60 * 1000);
setInterval(paintSyncLine, 60 * 1000);
paintSyncLine(); scheduleSync(800);
setTimeout(Files.sweep, 4000);
/* The copies: found at once if they are needed now, and today's made shortly. */
if (broken) Copies.look().then(() => { if (broken) render(); }); setTimeout(Copies.begin, broken ? 0 : 5000); setTimeout(Keep.look, 1500);
/* For synctest.js: read the books back from storage, as a reload would. */
Object.defineProperty(window, "__opus", { value: Object.freeze({ merge: mergeBooks, model: Model, receipt: Receipt, reader: Reader, splitter: Splitter, splitSheet: SplitSheet, copies: Copies, sweep: Files.sweep, reload: reread }) });
