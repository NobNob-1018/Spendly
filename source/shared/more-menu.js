/* ---- More, on a phone: the pages not in the tab bar, in one panel ----
   Two rows of three, each a round mark over its name, the page you are on
   filled in: Budgets with its own pages, then Loans & investments with Rates,
   and Settings last. A tap outside only closes it and never reaches the page
   behind; the bar below stays live, so More again closes it too. */
const MORE_ROWS = [[["budgets", "Budgets", "budgets"], ...SUBS.map(s => ["budgets/" + s[0], s[1], s[2]])], [["loans", "Loans & investments", "loans"], ["rates", "Rates", "rates"], ["settings", "Settings", "settings"]]];
function openMore(btn){
  let p = $("#morepop");
  if (!p){ p = document.createElement("div"); p.id = "morepop"; p.className = "more-pop"; p.setAttribute("popover", ""); document.body.appendChild(p);
    p.addEventListener("toggle", ev => { const b = $('#tabbar [data-act="more"]'); if (b) b.setAttribute("aria-expanded", String(ev.newState === "open")); });
    p.addEventListener("click", ev => { if ((ev.target.closest(".mb") || !ev.target.closest(".more-pan")) && popOpen(p)) p.hidePopover(); }); }
  if (popPressed === btn){ popPressed = null; return; }
  if (popOpen(p)){ p.hidePopover(); return; }
  p._by = btn; const at = pageNow();
  p.innerHTML = `<div class="more-pan" role="menu" aria-label="More pages">${MORE_ROWS.map(r => `<div class="more-r" role="none">${r.map(([id, label, ic]) => `<a class="mb" role="menuitem" href="#/${id}" ${at === id ? 'aria-current="page"' : ""}><span class="mb-c">${icon(ic, 23)}</span><span class="mb-l">${esc(label)}</span></a>`).join("")}</div>`).join("")}</div>`;
  p.showPopover();
}
