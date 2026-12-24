/* ---------- budgets --------------------------------------------------------- */
/* Weekly, monthly and yearly budgets are never added together: each kind has
   its own view, and the switch shows only when there is more than one. */
const budKinds = () => Object.keys(BUD_KIND).filter(k => budIds().some(id => { const c = catOf(id); return c && c.kind === "expense" && budOpt(id).every === k; }));
const budView = () => { const ks = budKinds(), every = ks.includes(ui.budKind) ? ui.budKind : ks.includes("month") ? "month" : ks[0] || "month", now = budStart(every, today()), at = ui.budAt && ui.budAt < now ? budStart(every, ui.budAt) : now;
  return { ks, every, start: at, now, current: at === now }; };
/* Budgets by kind. Its calendar of bills and its splitter are pages of their own. */
const budTab = () => ui.budTab || budView().every;
const budTabs = () => { const ks = budKinds(), at = budTab(), a = (k, l) => `<a href="#/budgets/${k}" ${k === at ? 'aria-current="page"' : ""}>${l}</a>`;
  return ks.length > 1 ? `<nav class="seg tabs bud-kinds" aria-label="Kinds of budget">${ks.map(k => a(k, BUD_KIND[k])).join("")}</nav>` : ""; };
/* The part of a budget that came from the one before is its own stretch of the
   bar, past the line where the limit ends, and the same mark stands beside
   its figure. What is spent runs over it once the limit itself is used up. */
const carryBar = b => b.carry ? `<em style="left:${(b.lim / b.room * 100).toFixed(2)}%"></em>` : "";
const carryText = (v, more = "") => `<span class="carry"><i></i><span class="num">+${money(v, { round: true })}</span> carried${more || " over"}</span>`;
const budTip = (name, b) => tipAttr(name, [["Limit", money(b.lim)], ...(b.carry ? [["Carried over", "+" + money(b.carry)]] : []), ["Spent", money(b.spent)], [b.room - b.spent < 0 ? "Over by" : "Left", money(Math.abs(b.room - b.spent))]]);
const vBudgets = () => ui.budTab === "bills" ? vBills() : ui.budTab === "splitter" ? Splitter.view() : `<div class="stack">${budTabs()}<div class="bud-body">${vLimits()}</div></div>`;
function vLimits(){
  const { every, start, current } = budView(), end = budEnd(every, start), now = today();
  const days = daysBetween(start, end) + 1, day = current ? daysBetween(start, now) + 1 : days, mark = day / days * 100;
  const set = S.categories.filter(c => c.kind === "expense" && S.budgets[c.id] > 0 && budOpt(c.id).every === every).map(c => ({ c, ...budAt(c.id, start) })).sort((a, b) => b.spent / b.room - a.spent / a.room);
  /* This page reads; limits are changed in Settings. */
  if (!set.length) return `<section class="panel">${empty("budgets", "No limits yet", "Add a budget in Settings, and this page shows how each week, month or year is going.", `<a class="btn btn-primary" href="#/settings/budgets">Add a budget</a>`)}</section>`;
  const sum = k => set.reduce((s, r) => s + r[k], 0), lim = sum("lim"), carry = sum("carry"), room = lim + carry, spent = sum("spent"), left = room - spent;
  const line = r => { const pct = r.spent / r.room * 100;
    return `<tr class="click" tabindex="0" data-act="drill-cat" data-id="${esc(r.c.id)}" data-per="${budPeriod(every, start)}"><td class="first"><span class="tag" style="--c:${r.c.color}"><i></i>${esc(r.c.name)}</span>${r.carry ? carryText(r.carry, '<span class="hide-m"> over</span>') : ""}</td>
      <td style="width:36%"><div class="meter ${pct > 100 ? "neg" : pct > mark + 10 && current ? "warn" : "pos"}" data-cat="${esc(r.c.id)}" role="img" aria-label="${Math.round(pct)}% used" ${budTip(r.c.name, r)}>${carryBar(r)}<i style="width:${Math.min(100, pct).toFixed(1)}%"></i>${current ? `<b style="left:${mark.toFixed(1)}%"></b>` : ""}</div></td>
      <td class="r num hide-m">${money(r.spent)}</td><td class="r num muted hide-m bud-room">${money(r.room)}</td>
      <td class="r last num ${r.left < 0 ? "neg" : ""}">${money(r.left)}</td></tr>`; };
  return `<div class="stack">
    <div class="grid g-kpi">
      <div class="panel kpi hero"><div class="k">${left >= 0 ? "Left to spend" : "Over budget"}</div><div class="v ${left < 0 ? "neg" : ""}">${fig(Math.abs(left))}</div>
        <div class="s"><span>${Math.round(spent / room * 100) + "% of " + money(room, { round: true }) + " used"}</span></div>
        <div class="meter ${spent > room ? "neg" : "pos"}" style="margin-top:6px" ${budTip("All of them", { lim, carry, room, spent })}>${carryBar({ lim, carry, room })}<i style="width:${Math.min(100, spent / room * 100).toFixed(1)}%"></i>${current ? `<b style="left:${mark.toFixed(1)}%"></b>` : ""}</div></div>
      <div class="panel kpi"><div class="k">Budgeted</div><div class="v">${fig(room)}</div><div class="s"><span>${carry ? carryText(carry) : set.length + (set.length === 1 ? " category" : " categories")}</span></div></div>
      <div class="panel kpi"><div class="k">Spent</div><div class="v">${fig(spent)}</div><div class="s"><span>against limits</span></div></div>
      <div class="panel kpi"><div class="k">${current ? "Safe to spend / day" : "Days"}</div><div class="v">${current ? fig(Math.max(0, Math.round(left / Math.max(1, days - day + 1)))) : days}</div><div class="s"><span>${current ? (days - day + 1) + (days === day ? " day" : " days") + " left" : every + " closed"}</span></div></div>
    </div>
    <section class="panel"><header class="panel-h"><h2>By category</h2><div class="aside"><span class="legend">${set.some(r => r.carry) ? `<span class="lg-carry"><i></i>Carried over</span>` : ""}${current ? `<span class="lg-now"><i></i>Today</span>` : ""}</span></div></header>
      <table class="table"><thead><tr><th class="first">Category</th><th>Progress</th><th class="r hide-m">Spent</th><th class="r hide-m bud-room">To spend</th><th class="r last">Left</th></tr></thead>
      <tbody>${set.map(line).join("")}</tbody></table></section></div>`;
}
