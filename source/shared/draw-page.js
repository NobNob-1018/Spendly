const KEYS = [["New entry", "N"], ["Search", "/"], ["Command palette", "Ctrl K"], ["Undo", "Ctrl Z"], ["Redo", "Ctrl Shift Z"], ["History of changes", "H"],
  ["Go to Overview", "G O"], ["Go to Accounts", "G A"], ["Go to Transactions", "G T"], ["Go to Loans", "G L"], ["Go to Rates", "G C"], ["Go to Predictions", "G P"], ["Go to Budgets", "G B"], ["Go to Bill Calendar", "G I"], ["Go to Bill Splitter", "G D"], ["Go to Reports", "G R"], ["Go to Settings", "G S"],
  ["Earlier or later period", "[ ]"], ["Previous or next page of entries", "Shift ← →"],
  ["Open the focused entry", "Enter"], ["Pick the focused entry", "X"], ["Delete the focused entry", "Delete"], ["Move between entries", "↑ ↓"],
  ["Hide or show amounts", "."], ["See every hidden figure, while held", "Alt"], ["A wider circle around the pointer, while held", "Shift"],
  ["Back, which closes whatever is open first", "Alt ←"], ["These keys", "?"], ["Leave Select, or close a sheet", "Esc"]];
const keysHTML = () => KEYS.map(([a, k]) => `<div><span>${a}</span><span>${k.split(" ").map(x => `<kbd>${x}</kbd>`).join(" ")}</span></div>`).join("");
function openKeys(){ openDialog(`<form data-form="keys">${head("Keyboard")}<div class="dlg-b"><div class="keys">${keysHTML()}</div></div></form>`, "keys-dlg"); }

const eyeBtn = (cls = "") => `<button type="button" class="eye ${cls}" data-act="toggle-privacy" aria-pressed="${!!S.settings.privacy}" aria-label="${S.settings.privacy ? "Show amounts" : "Hide amounts"}" title="${S.settings.privacy ? "Show amounts" : "Hide amounts"}">${icon(S.settings.privacy ? "eyeoff" : "eye", 19)}</button>`;

/* The day the page was last drawn on. On a new one everything is worked out
   again, since what was kept says "today" and "this month" of the day before. */
let dayDrawn = "";
function render(){
  if (dayDrawn !== today()){ dayDrawn = today(); bump(); }
  document.documentElement.classList.toggle("mending", !!broken); if (broken) return paintBroken();
  if (!offered(ui.route)){ const to = ui.route === "predictions" ? "rates" : "overview"; ui.route = to; history.replaceState(null, "", "#/" + to); }
  const route = VIEWS[ui.route] ? ui.route : "overview", at = pageNow(), meta = PAGES_ALL.find(r => r[0] === at) || ROUTES[0];
  document.title = meta[1] + " · Spend Tracker";
  $("#title").textContent = meta[1];
  drawNav(at);
  /* The phone's tab bar follows the sidebar's order: Accounts, then Activity. */
  $("#tabbar").innerHTML = [["overview", "Overview", "overview"], ["accounts", "Accounts", "accounts"]].map(([id, l, ic]) => `<a href="#/${id}" ${id === route ? 'aria-current="page"' : ""}>${icon(ic, 22)}${l}</a>`).join("") +
    `<button type="button" class="add" data-act="new-tx" aria-label="New entry"><span>${icon("plus", 22)}</span></button>` +
    `<a href="#/transactions" ${route === "transactions" ? 'aria-current="page"' : ""}>${icon("tx", 22)}Activity</a><button type="button" data-act="more" data-pop="morepop" aria-haspopup="menu" aria-expanded="false">${icon("more", 22)}More</button>`;
  const per = $("#period"); per.hidden = !PERIOD_ROUTES.has(route);
  per.innerHTML = options(periodList(), S.settings.period);
  const any = S.accounts.length || S.loans.length, moved = any ? netWorthAt(null) - netWorthAt(addDays(today().slice(0, 7) + "-01", -1)) : 0;
  $("#side-nw").innerHTML = any ? figc("side-nw", netWorthAt(null)) : "—";
  $("#side-ch").innerHTML = any ? `<span class="num ${moved > 0 ? "pos" : moved < 0 ? "neg" : ""}">${moved ? money(moved, { plus: true, round: true }) : "No change"}</span> this month` : "";
  $("#side-eye").innerHTML = any ? eyeBtn() : "";
  /* One large title a page. The welcome screen has its own. */
  const fresh = route === "overview" && !S.accounts.length && !S.tx.length && !S.loans.length, view = $("#view");
  view.dataset.route = route;
  const segs = segsBefore(view), fx = Fx.before();
  view.innerHTML = (fresh ? "" : `<header class="page-h"><h1>${meta[1]}</h1><span class="grow"></span>${PAGE_ACTIONS[route] ? PAGE_ACTIONS[route]() : ""}</header>`) + VIEWS[route]();
  segsAfter(view, segs);
  /* The current settings tab stays in view in a row that scrolls. */
  const tabs = $("#view .tabs"), cur = tabs && tabs.querySelector("[aria-current]");
  if (cur) tabs.scrollLeft = cur.offsetLeft - (tabs.clientWidth - cur.offsetWidth) / 2;
  $$("#view :is(.tabs, .toolbar)").forEach(rowEdge);
  paintSyncLine();
  if (adlg.open) paintSheet();
  countUp();
  growBars();
  Fx.after(fx);
  if (ui.pulse && ui.pulse.size) ui.pulse.forEach((from, id) => $$(`#view .meter[data-cat="${id}"]`).forEach(m => { m.style.setProperty("--from", `var(--${from}-fill)`); m.classList.add("pulse"); }));
  ui.pulse = null;
  if (ui.privFx){ ui.privFx = false; privacyFx(); }
  view.classList.toggle("has-af", !!view.querySelector(".af"));
  Scrub.build(); stuckHeads();
  if (at === "budgets/splitter") Splitter.settle();
  { const hp = $("#histpop"); if (hp && popOpen(hp)) paintHistory(); }
  paintBell(); { const dp = $("#duespop"); if (dp && popOpen(dp)) paintDues(); }
  refreshMoneyLog();
  ui.unfold = "";
  ui.landed = "";
}
