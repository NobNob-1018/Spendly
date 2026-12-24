/* ---- addresses ----
   The address says the page, its tab, the Transactions filters and what is
   open over the page: #/transactions?kind=expense&q=metro&entry=t_1,
   #/accounts/a_1, #/loans/lent/l_1. A filter change is a step Back can undo;
   Back closes what is open before it leaves the page; and a page comes back
   scrolled to where it was left. */
const TXQ = ["kind", "q", "acct", "cat", "sort", "page"];
let routed = false, shownTx = "";
ui.recent = { places: [], entries: [] };
function parseHash(){
  const raw = location.hash.replace(/^#\/?/, "") || "overview", qi = raw.indexOf("?");
  const parts = (qi < 0 ? raw : raw.slice(0, qi)).split("/").map(s => { try{ return decodeURIComponent(s); }catch(e){ return s; } });
  return { r: parts[0] || "overview", sub: parts[1] || "", third: parts[2] || "", q: new URLSearchParams(qi < 0 ? "" : raw.slice(qi + 1)) };
}
function txQuery(){
  const p = new URLSearchParams();
  if (ui.f.kind !== "all") p.set("kind", ui.f.kind);
  if (ui.f.q) p.set("q", ui.f.q);
  if (ui.f.account) p.set("acct", ui.f.account);
  if (ui.f.category) p.set("cat", ui.f.category);
  if (ui.sort.key !== "date" || ui.sort.dir !== -1) p.set("sort", ui.sort.key + ":" + ui.sort.dir);
  if (ui.page > 1) p.set("page", String(ui.page));
  const s = p.toString(); return s ? "?" + s : "";
}
/* A bare #/transactions keeps the filters you left; an address with any of
   them sets them all. A step this page wrote itself (Back, Forward) always
   means exactly what it says, so there a bare address means no filters. */
function applyTxQuery(q, exact){
  if (!exact && !TXQ.some(k => q.has(k))) return;
  const [sk, sd] = (q.get("sort") || "date:-1").split(":");
  ui.f = { q: q.get("q") || "", kind: ["expense", "income", "other"].includes(q.get("kind")) ? q.get("kind") : "all", account: q.get("acct") || "", category: q.get("cat") || "" };
  ui.sort = { key: ["date", "amount", "desc"].includes(sk) ? sk : "date", dir: +sd === 1 ? 1 : -1 };
  ui.page = Math.max(1, parseInt(q.get("page"), 10) || 1);
  const box = $("#q"); if (box && box.value !== ui.f.q) box.value = ui.f.q;
}
const pageHash = () => "#/" + ui.route + (ui.route === "settings" ? "/" + ui.setTab : ui.route === "loans" ? "/" + ui.loanTab : ui.route === "budgets" ? "/" + budTab() : ui.route === "predictions" ? "/" + ui.predTab : "") + (ui.route === "transactions" ? txQuery() : "");
const txSig = () => JSON.stringify([ui.f, ui.sort, ui.page, S.settings.period, perPage()]);
function modalURL(){
  let h = pageHash();
  if (adlg.open && ui.sheet) h = ui.sheet.kind === "loan" || ui.sheet.kind === "item" ? "#/loans/" + ui.loanTab + "/" + encodeURIComponent(ui.sheet.id) : "#/accounts/" + encodeURIComponent(ui.sheet.id);
  const e = dlg.open && draft && draft.id && dlg.querySelector('form[data-form="tx"]') ? draft.id : "";
  return e ? h + (h.includes("?") ? "&" : "?") + "entry=" + encodeURIComponent(e) : h;
}
/* Filters move the address: a step Back can undo, or, while typing in the
   search box, a quiet replacement rather than a step per letter. */
function txNav(how){
  if (ui.route !== "transactions") return;
  const url = pageHash(); rememberPlace();
  if (location.hash === url) return;
  if (how === "push") history.pushState({ tx: txQuery() }, "", url); else history.replaceState({ ...(history.state || {}), tx: txQuery() }, "", url);
}
/* What is open over the page has a step in the history of its own, so Back
   closes it instead of leaving. Closing it any other way takes that step back
   out again, so the next Back is never a dead press. */
const Hist = (() => {
  let guard = false, popping = false, want = false, popT = 0, from = "", bounce = false, shut = false, moved = "";
  const open = () => pal.open || fdlg.open || dlg.open || adlg.open;
  const isGuard = () => !!(history.state && history.state.m);
  function push(){
    if (!open()) return;
    if (popping){ want = true; return; }
    const url = modalURL();
    if (guard){ if (location.hash !== url) history.replaceState(history.state, "", url); return; }
    if (isGuard()){ guard = true; if (location.hash !== url) history.replaceState(history.state, "", url); return; }
    /* Opened from its own address: there is no step to add. */
    if (location.hash === url && url !== pageHash()){ guard = "url"; return; }
    from = location.hash; history.pushState({ m: 1 }, "", url); guard = true;
  }
  function release(){
    /* Closed while history is still on its way to the window's own address:
       that address is tidied when it lands, or it would open the window again. */
    if (bounce && !open()){ shut = true; guard = false; return; }
    if (!guard) return;
    if (open()) return push();
    const g = guard; guard = false;
    if (g === "url"){ history.replaceState(history.state, "", pageHash()); return; }
    /* Something has already moved on to a new address: leave history alone. */
    if (!isGuard()) return;
    popping = true; moved = ""; clearTimeout(popT); popT = setTimeout(() => { popping = false; }, 3000);
    history.back();
  }
  const closeTop = () => { if (pal.open) pal.close(); else if (fdlg.open) fdlg.close(); else if (dlg.open) closeDialog(); else if (adlg.open) closeSheet(); };
  addEventListener("popstate", () => {
    if (bounce){ bounce = false; if (shut && !open()) history.replaceState(history.state, "", pageHash()); shut = false; if (want){ want = false; push(); } return; }
    if (popping){
      /* Back has landed on the step it was taking out: something moved to a
         new address before it could. Go forward again, to that address. */
      if (history.state && history.state.m){ popping = false; clearTimeout(popT); bounce = true; history.forward(); return; }
      /* A move to a new address while the step is still on its way out: not the one we are waiting for. */
      if (location.hash !== from){ moved = location.hash; return; }
      popping = false; clearTimeout(popT);
      /* The step landed after that move and undid it: go where it was going. */
      if (moved){ location.hash = moved; moved = ""; }
      if (want){ want = false; push(); } return; }
    if (guard){ guard = false; closeTop(); setTimeout(() => { if (open()) push(); }, 340); }
  });
  const watch = new MutationObserver(() => open() ? push() : release());
  [dlg, adlg, pal, fdlg].forEach(d => watch.observe(d, { attributes: true, attributeFilter: ["open"] }));
  return { push, get guard(){ return guard; }, get popping(){ return popping; }, get bounce(){ return bounce; } };
})();
/* An address can open an entry or a sheet: a link from another page, a reload, Forward. */
function openFromHash(h){
  const sid = ui.route === "accounts" ? h.sub : ui.route === "loans" ? h.third : "";
  if (sid && !adlg.open){ const kind = ui.route === "loans" ? (S.loans.some(l => l.id === sid) ? "loan" : "item") : "account";
    if (kind === "loan" || (kind === "item" ? itemOf(sid) : accOf(sid))) openSheet(kind, sid, cardOf(kind, sid)); }
  const e = h.q.get("entry");
  if (e && !dlg.open && S.tx.some(t => t.id === e && !t.auto && ["expense", "income", "transfer"].includes(t.kind))) editTx(e);
}
function placeLabel(){
  const r = ROUTES.find(x => x[0] === ui.route) || ROUTES[0]; let label = r[1];
  if (ui.route === "settings") label += " · " + ((SET_TABS.find(t => t[0] === ui.setTab) || [])[1] || "");
  if (ui.route === "loans") label += " · " + ui.loanTab[0].toUpperCase() + ui.loanTab.slice(1);
  { const s = subNow(); if (s) return { label: s[1], ic: s[2] }; }
  if (ui.route === "budgets") label += " · " + BUD_KIND[budTab()];
  if (ui.route === "predictions") label += " · " + (PRED_TABS.find(t => t[0] === ui.predTab) || PRED_TABS[0])[1];
  if (ui.route === "transactions"){ const bits = [ui.f.kind !== "all" ? { expense: "Expenses", income: "Income", other: "Transfers & loans" }[ui.f.kind] : "",
      ui.f.account && accOf(ui.f.account) ? accOf(ui.f.account).name : "", ui.f.category && catOf(ui.f.category) ? catOf(ui.f.category).name : "", ui.f.q ? "“" + ui.f.q + "”" : ""].filter(Boolean);
    if (bits.length) label += " · " + bits.join(", "); }
  return { label, ic: r[2] };
}
function rememberPlace(){ const h = pageHash(); ui.recent.places = [{ h, ...placeLabel() }].concat(ui.recent.places.filter(x => x.h !== h)).slice(0, 6); }
function route(){
  /* Passing back over a step on the way forward again: the page stays as it is. */
  if (Hist.bounce) return;
  const h = parseHash(), key = () => [ui.route, ui.setTab, ui.loanTab, ui.predTab, ui.route === "budgets" ? budTab() : ""].join("|"), was = routed ? key() : "", st = history.state || {};
  /* Bills had a page of its own for a while; its address still finds it. */
  if (h.r === "bills"){ h.r = "budgets"; h.sub = "bills"; history.replaceState(history.state, "", "#/budgets/bills"); }
  ui.route = VIEWS[h.r] ? h.r : "overview";
  if (ui.route !== "rates") ui.fx = null;
  if (ui.route === "settings") ui.setTab = SET_TABS.some(t => t[0] === h.sub) ? h.sub : "appearance";
  if (ui.route === "predictions" && PRED_TABS.some(t => t[0] === h.sub)) ui.predTab = h.sub;
  if (ui.route === "loans" && LOAN_TABS.includes(h.sub)){ if (ui.loanTab !== h.sub) ui.loanPage = 1; ui.loanTab = h.sub; }
  /* #/budgets alone is the limits, at the kind last looked at. */
  if (ui.route === "budgets"){ ui.budTab = SUBS.some(s => s[0] === h.sub) ? h.sub : ""; if (BUD_KIND[h.sub] && h.sub !== ui.budKind){ ui.budKind = h.sub; ui.budAt = ""; } }
  if (ui.route !== "budgets" || ui.budTab !== "bills") ui.calYm = ui.calDay = "";
  if (ui.route === "transactions") applyTxQuery(h.q, typeof st.tx === "string");
  const same = routed && was === key(), y = typeof st.y === "number" ? st.y : ui.restoreY != null ? ui.restoreY : 0;
  ui.restoreY = null;
  if (!same){
    /* Back on the page a figure was opened from: its period comes back with it. */
    if (ui.from && ui.route !== "transactions"){ if (ui.route === ui.from.route && ui.from.period !== S.settings.period){ catchUp(); S.settings.period = ui.from.period; save(); bump(); } ui.from = null; }
    ui.drawHero = true; ui.syncErr = ""; ui.sel.clear(); ui.selecting = false;
    const onTab = document.activeElement && document.activeElement.closest && document.activeElement.closest("#view .tabs a");
    render(); window.scrollTo(0, y); onScroll(); enterView(); rememberPlace();
    if (onTab){ const t = $('#view .tabs a[aria-current="page"]'); if (t) t.focus({ preventScroll: true }); }
  } else if (ui.route === "transactions" && txSig() !== shownTx){ ui.sel.clear(); if (!ui.morph) ui.morph = "flip"; render(); window.scrollTo(0, y); onScroll(); }
  routed = true;
  openFromHash(h);
  /* This step now says exactly which filters it shows, for when Back returns to it. */
  if (ui.route === "transactions" && !h.q.has("entry") && !st.m && !Hist.guard) history.replaceState({ ...st, tx: txQuery() }, "", pageHash());
}
/* Each page remembers how far down it was, for when Back returns to it. */
history.scrollRestoration = "manual";
{ let t = 0; addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(() => { if (Hist.popping) return; try{ history.replaceState({ ...(history.state || {}), y: Math.round(window.scrollY) }, ""); }catch(e){} }, 160); }, { passive: true }); }
/* The bar takes the page's name once the large title has gone under it. On a
   phone the tab bar steps out of the way while you read down, and comes back
   as soon as you scroll up, or reach the end. */
let lastY = 0, headT = 0;
const onScroll = () => { const y = window.scrollY, bar = $("#tabbar");
  $(".top").classList.toggle("scrolled", y > 44);
  if (bar){ const end = y + innerHeight >= document.documentElement.scrollHeight - 4;
    if (!phone() || y < 80 || end) bar.classList.remove("away"); else if (y > lastY + 8) bar.classList.add("away"); else if (y < lastY - 8) bar.classList.remove("away"); }
  if (Math.abs(y - lastY) > 8 || y < 80) lastY = y;
  if (!headT){ headT = 1; const run = () => { if (!headT) return; headT = 0; stuckHeads(); }; requestAnimationFrame(run); setTimeout(run, 60); } };

addEventListener("scroll", onScroll, { passive: true });
/* A drawing is made for one width, so a new width needs a new drawing. Not
   while something is being typed: repainting would take the field away. */
let drawnAt = document.documentElement.clientWidth, resizing = 0;
addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(() => {
  const w = document.documentElement.clientWidth, typing = /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");
  if (Math.abs(w - drawnAt) >= 24 && !typing && !dlg.open && !pal.open){ drawnAt = w; render(); } }, 160); });
matchMedia("(max-width:820px)").addEventListener("change", () => { drawnAt = document.documentElement.clientWidth; render(); });
window.addEventListener("hashchange", route);
document.addEventListener("keydown", ev => { const r = ev.target.classList && ev.target.classList.contains("cx-row") ? ev.target : null;
  if (r && (ev.key === "Enter" || ev.key === " ")){ ev.preventDefault(); ACT["row-open"](r); } });
/* Coming back online fetches fresh rates; going offline says the figures are the last ones kept. */
addEventListener("online", () => { if (ui.route === "rates") Rates.refresh(false); if (ui.route === "predictions") Predict.refresh(false); });
addEventListener("offline", () => { if (ui.route === "rates") Rates.refresh(false); if (ui.route === "predictions") Predict.refresh(false); });
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if (S.settings.theme === "system"){ applyTheme(); render(); } });
