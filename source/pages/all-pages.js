/* =============================================================================
   7. SCREENS
   Each one is a function from the document to a string. Nothing here keeps
   state of its own; what is on screen is always what the books say.
   ============================================================================= */
const ROUTES = [
  ["overview", "Overview", "overview", "O"], ["accounts", "Accounts", "accounts", "A"],
  ["transactions", "Transactions", "tx", "T"], ["loans", "Loans & investments", "loans", "L"],
  ["rates", "Rates", "rates", "C", "loans"], ["predictions", "Predictions", "predict", "P", "loans"],
  ["budgets", "Budgets", "budgets", "B"], ["reports", "Reports", "reports", "R"],
  ["settings", "Settings", "settings", "S"]
];
/* Pages that belong to Budgets. Each has an address under it, a title of its
   own, and its own row in the sidebar, set in beneath Budgets. */
const SUBS = [["bills", "Bill Calendar", "calendar", "I"], ["splitter", "Bill Splitter", "split", "D"]];
const subNow = () => ui.route === "budgets" ? SUBS.find(x => x[0] === ui.budTab) : undefined;
/* Every page in the order the sidebar shows them. A fifth value names the page
   it sits under: Rates and Predictions under Loans & investments, the two bill
   pages under Budgets. */
const PAGES_ALL = ROUTES.flatMap(r => r[0] === "budgets" ? [r, ...SUBS.map(s => ["budgets/" + s[0], s[1], s[2], s[3], "budgets"])] : [r]);
const hasUnder = id => PAGES_ALL.some(r => r[4] === id);
/* The group a page belongs to, itself or the page it sits under; "" for one on its own. */
const groupOf = id => { const r = PAGES_ALL.find(x => x[0] === id); return !r ? "" : r[4] || (hasUnder(id) ? id : ""); };
const pageNow = () => { const s = subNow(); return s ? "budgets/" + s[0] : ui.route; };
const PERIOD_ROUTES = new Set(["overview", "transactions", "reports"]);
/* Reports is a page of wide charts and tables. A phone does not offer it at all:
   no link, no menu entry, and its address opens Overview instead. */
const phone = () => matchMedia("(max-width:820px)").matches;
/* A touch screen with no pointer that hovers: a phone or a tablet. There a
   window opening must not raise the keyboard; it comes when a field is tapped. */
const touchOnly = () => matchMedia("(hover: none) and (pointer: coarse)").matches;
/* A phone (820px or less) is not offered Reports, nor Predictions, whose chart needs the width;
   there Bitcoin and Ether sit on Rates instead. A wider screen has both pages. */
const offered = id => !((id === "reports" || id === "predictions") && phone());
const ui = { route: "overview", f: { q: "", kind: "all", account: "", category: "" }, sort: { key: "date", dir: -1 },
             page: 1, per: 50, sel: new Set(), selecting: false, setTab: "appearance", connecting: false, syncErr: "", lastDir: "lent", loanTab: "lent", predTab: "bitcoin", predHow: false, budKind: "month", budTab: "", budAt: "", calYm: "", calDay: "", partsOpen: new Set(), sheet: null, unfold: "" };

const monthRows = n => { const ym = today().slice(0, 7), out = [];
  for (let i = n - 1; i >= 0; i--){ const m = addMonths(ym, -i), f = flows(m + "-01", monthEnd(m));
    out.push({ ym: m, label: fmtMonth(m), short: MON[parse(m + "-01").getMonth()], inc: f.inc, exp: f.exp }); }
  return out; };
const worthBetween = (from, to, n) => { const span = daysBetween(from, to), t = today(), out = [];
  for (let i = 0; i < n; i++){ const d = addDays(from, Math.round(span * i / (n - 1)));
    out.push({ v: netWorthAt(d >= t ? null : d), label: fmtDate(d, true), short: fmtDate(d) }); }
  return out; };
const topCats = (f, n) => [...f.byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
  .map(([id, v]) => ({ id, value: v, label: (catOf(id) || {}).name || "Uncategorised", color: (catOf(id) || {}).color || "var(--ink-3)" }));
/* An account's own colour and mark, wherever it is listed. */
const TYPE_COLOR = { bank:"#007AFF", cash:"#34C759", wallet:"#AF52DE", investment:"#FF9500" };
/* Where an account's money is kept. Each place is also a kind of account, so
   the icon, interest and Reconcile carry on as before. An account made before
   places existed keeps its kind, and its name, until a place is chosen. */
const PLACES = [["maya-bank", "Maya Bank", "bank", "#00A86B"], ["maya-wallet", "Maya Wallet", "wallet", "#30B0C7"], ["gotyme", "GoTyme", "bank", "#00C7BE"], ["gcash", "GCash", "wallet", "#007AFF"],
  ["maribank", "MariBank", "bank", "#FF9500"], ["bpi", "BPI", "bank", "#E0312B"], ["security-bank", "Security Bank", "bank", "#5856D6"], ["cash", "Cash", "cash", "#A2845E"]];
const placeOf = a => PLACES.find(p => p[0] === a.where);
const whereName = a => { const p = placeOf(a); return p ? p[1] : ACCOUNT_TYPES[a.type] || ""; };
const acctColor = a => { const p = placeOf(a); return p ? p[3] : TYPE_COLOR[a.type] || "#8E8E93"; };
const tile = a => `<span class="tile" style="--c:${acctColor(a)}">${icon(TYPE_ICON[a.type] || "bank", 20)}</span>`;
/* What each account has been doing, in one pass over the ledger. */
const accountActivity = () => cached("acct-act", () => {
  const ym = today().slice(0, 7), m = new Map(S.accounts.map(a => [a.id, { inc: 0, out: 0, last: null }]));
  const note = (id, t, v) => { const x = m.get(id); if (!x) return;
    if (t.date.slice(0, 7) === ym){ if (v > 0) x.inc += v; else x.out -= v; }
    if (!x.last || t.date > x.last.date || (t.date === x.last.date && (t.created || "") > (x.last.created || ""))) x.last = t; };
  for (const t of S.tx){ if (t.accountId) note(t.accountId, t, effect(t)); if (t.kind === "transfer" && t.toAccountId) note(t.toAccountId, t, t.amount); }
  return m; });
const accountSeries = (id, days) => { const t = today(), out = [];
  for (let i = days - 1; i >= 0; i--){ const d = addDays(t, -i); out.push({ v: balancesAt(i ? d : null).get(id) || 0, label: fmtDate(d, true), short: fmtDate(d) }); }
  return out; };
