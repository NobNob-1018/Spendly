/* ---------- bills ------------------------------------------------------------
   A bill or a subscription is an expense that repeats: the same rule that
   repeats an entry, seen from the side of what is coming. One added here has
   no entry yet; its first is made on its first due date. On each due date the
   expense is added and comes off the account chosen for it. */
const PER_YEAR = { week: 365.25 / 7, month: 12, year: 1 };
const billRules = () => (S.recurring || []).filter(r => r.kind === "expense");
const billName = r => r.desc || (catOf(r.category) || {}).name || "Bill";
/* The days a rule still has to come round on, between two dates. */
function daysToCome(r, from, to){ const out = [], after = r.last || r.start;
  for (let k = 0; k <= 2000; k++){ const at = occOf(r, k); if (at > to || (r.until && at > r.until)) break; if (at > after && at >= from) out.push(at); }
  return out; }
/* The month the bill calendar shows. */
const calMonth = () => /^\d{4}-\d{2}$/.test(ui.calYm) ? ui.calYm : today().slice(0, 7);
const dueText = at => { const d = daysBetween(today(), at); return d <= 0 ? "Due today" : d === 1 ? "Due tomorrow" : d <= 7 ? "Due in " + d + " days" : "Due " + fmtDate(at); };
function vBills(){
  const t = today(), ym = t.slice(0, 7), rs = billRules();
  if (!rs.length) return `<section class="panel">${empty("bills", "Set up your bills", "Add each bill or subscription once: what it costs, when it is due and the account it comes out of. They then show on a calendar here, and each comes off its account by itself on its due date.", `<button class="btn btn-primary" data-act="add-bill">${icon("plus", 15)}Add your first bill</button>`)}</section>`;
  const rows = rs.map(r => ({ r, next: nextOf(r) })), done = rows.filter(x => !x.next);
  const live = rows.filter(x => x.next).sort((a, b) => a.next < b.next ? -1 : a.next > b.next ? 1 : billName(a.r).localeCompare(billName(b.r)));
  const taken = S.tx.filter(x => x.kind === "expense" && x.recur && x.date <= t), paid = taken.filter(x => x.date.slice(0, 7) === ym);
  let due = 0, nDue = 0; live.forEach(({ r }) => { const n = daysToCome(r, t, monthEnd(ym)).length; due += r.amount * n; nDue += n; });
  const paidSum = paid.reduce((s, x) => s + x.amount, 0), yearly = live.reduce((s, { r }) => s + r.amount * PER_YEAR[r.every], 0), n = k => k + (k === 1 ? " bill" : " bills");
  /* In the order they fall due, over the next month: the ones their account
     cannot cover, once the bills before them are taken. */
  const left = new Map(), short = new Set();
  live.forEach(({ r, next }) => { if (!accOf(r.accountId) || next > addDays(t, 31)) return; const b = (left.has(r.accountId) ? left.get(r.accountId) : balanceOf(r.accountId)) - r.amount; left.set(r.accountId, b); if (b < 0) short.add(r.id); });
  const row = ({ r, next }) => { const a = accOf(r.accountId), name = billName(r);
    const warn = !next || next !== nextOf(r) ? "" : !a ? "No account to take it from" : a.archived ? a.name + " is archived" : short.has(r.id) ? "Not enough in " + a.name + " for this" : "";
    return `<button type="button" class="li bill" data-act="bill-open" data-id="${esc(r.id)}">${glyphOf(r, name)}
      <span class="grow"><b class="truncate">${esc(name)}</b><span class="desc-sub truncate">${esc([repText(r.every, ""), a ? a.name : ""].filter(Boolean).join(" · "))}</span>${warn ? `<span class="desc-sub warn">${esc(warn)}</span>` : ""}</span>
      <span class="bill-r"><b class="num">${money(r.amount)}</b><span class="desc-sub">${next ? dueText(next) : "Ended " + fmtDate(r.until, true)}</span></span></button>`; };
  const kpi = (k, v, s) => `<div class="panel kpi"><div class="k">${k}</div><div class="v">${fig(v)}</div><div class="s"><span>${s}</span></div></div>`;
  /* One month at a time: what was paid, ticked, and what is coming, in its
     category's colour. Pressing a day lists its bills under the calendar. */
  const at = calMonth(), first = at + "-01", days = []; for (let d = weekOf(first), i = 0; i < 42; i++, d = addDays(d, 1)){ if (i % 7 === 0 && i && d.slice(0, 7) > at) break; days.push(d); }
  const on = new Map(), put = (d, x) => { if (!on.has(d)) on.set(d, []); on.get(d).push(x); }, end = days[days.length - 1];
  taken.forEach(x => { if (x.date >= days[0] && x.date <= end) put(x.date, { x, name: txTitle(x), amount: x.amount, cat: x.category }); });
  live.forEach(({ r }) => daysToCome(r, t, end).forEach(d => { if (d >= days[0]) put(d, { r, name: billName(r), amount: r.amount, cat: r.category }); }));
  on.forEach(l => l.sort((a, b) => b.amount - a.amount));
  const sum = l => l.reduce((s, x) => s + x.amount, 0), inMonth = [...on].filter(([d]) => d.slice(0, 7) === at).sort((a, b) => a[0] < b[0] ? -1 : 1), whole = sum(inMonth.flatMap(x => x[1])), hue = x => (catOf(x.cat) || {}).color || "var(--ink-3)";
  /* Opened on today if something falls on it, or else on the next day something does. */
  const day = ui.calDay && ui.calDay.slice(0, 7) === at ? ui.calDay : (inMonth.find(([d]) => d >= t) || (at === ym ? [t] : inMonth[0] || [first]))[0], list = on.get(day) || [];
  const back = taken.reduce((m, x) => x.date < m ? x.date : m, t).slice(0, 7), ahead = addMonths(ym, 24);
  const cell = d => { const l = on.get(d) || [], some = l.filter(x => x.r);
    return `<button type="button" class="cal-d${d.slice(0, 7) === at ? "" : " off"}${d === t ? " now" : ""}" data-act="cal-day" data-key="${d}" tabindex="${d === day ? 0 : -1}" aria-pressed="${d === day}" aria-label="${esc(dayTitle(d))}${l.length ? ", " + n(l.length) + (some.length ? "" : ", paid") : ""}"><span class="n">${+d.slice(8)}</span>${l.length ? `<span class="dots">${some.length ? some.slice(0, 3).map(x => `<i style="--c:${hue(x)}"></i>`).join("") : icon("check", 13)}</span>${l.slice(0, 2).map(x => `<span class="chip-b ${x.x ? "paid" : ""}" style="--c:${hue(x)}">${x.x ? icon("check", 12) : "<i></i>"}<span>${esc(x.name)}</span><b class="num">${Math.round(x.amount / 100).toLocaleString("en-US")}</b></span>`).join("")}${l.length > 2 ? `<span class="chip-more">+${l.length - 2} more</span>` : ""}` : ""}</button>`; };
  const paidRow = ({ x, name }) => { const a = accOf(x.accountId); return `<button type="button" class="li bill" data-act="edit-tx" data-id="${esc(x.id)}">${glyphOf(x, name)}<span class="grow"><b class="truncate">${esc(name)}</b><span class="desc-sub truncate">${esc([catText(x), a ? a.name : ""].filter(Boolean).join(" · "))}</span></span><span class="bill-r"><b class="num">${money(x.amount)}</b><span class="desc-sub paid">${icon("check", 13)}Paid</span></span></button>`; };
  const cal = `<section class="panel cal-p"><header class="cal-h"><div class="stepper"><button type="button" class="icon-btn prev" data-act="cal-step" data-key="-1" aria-label="Previous month" data-label="Previous" ${at <= back ? "disabled" : ""}>${icon("chevron", 18)}</button><b>${fmtMonth(at)}</b><button type="button" class="icon-btn" data-act="cal-step" data-key="1" aria-label="Next month" data-label="Next" ${at >= ahead ? "disabled" : ""}>${icon("chevron", 18)}</button></div>${at === ym ? "" : `<button type="button" class="btn btn-ghost btn-sm" data-act="cal-step" data-key="0">Today</button>`}<span class="sum">${whole ? `<span class="num">${money(whole, { round: true })}</span><span class="in"> in bills</span>` : "No bills"}</span></header>
    <div class="cal" role="group" aria-label="Bills in ${fmtMonth(at)}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(w => `<span class="wd" aria-hidden="true">${w[0]}<span>${w.slice(1)}</span></span>`).join("")}${days.map(cell).join("")}</div>
    <div class="cal-day"><header class="cal-h"><h2>${esc(dayTitle(day))}</h2>${list.length > 1 ? `<span class="sum num">${money(sum(list))}</span>` : ""}</header>${list.length ? `<div class="list">${list.map(x => x.x ? paidRow(x) : row({ r: x.r, next: day })).join("")}</div>` : `<div class="cal-none"><span>${day < t ? "Nothing was paid on this day." : "Nothing is due on this day."}</span>${day < t ? "" : `<button type="button" class="btn btn-sm" data-act="add-bill" data-day="${day}">${icon("plus", 14)}Add a bill</button>`}</div>`}</div></section>
    <p class="cal-key legend"><span>${icon("check", 13)}Paid</span><span style="--c:var(--accent-ink)"><i></i>Still to come, in its category's colour</span></p>`;
  return `<div class="stack">
    <div class="grid g-kpi g-kpi-3">${kpi("Still due this month", due, nDue ? n(nDue) : "Nothing left this month")}${kpi("Paid this month", paidSum, paid.length ? n(paid.length) : "None yet")}${kpi("A month, on average", Math.round(yearly / 12), money(Math.round(yearly), { round: true }) + " a year")}</div>
    <div class="cal-w">${cal}</div>
    ${live.length ? `<section class="panel bill-list"><header class="panel-h"><h2>Your bills</h2><div class="aside">Press one to change or stop it</div></header><div class="list">${live.map(row).join("")}</div></section>` : ""}
    ${done.length ? `<section class="panel bill-list"><header class="panel-h"><h2>Ended</h2></header><div class="list">${done.map(row).join("")}</div></section>` : ""}
    <p class="fine">On its due date each bill is added as an expense and comes off its account. If the app is closed that day, it is added with the right date when you next open it. This keeps your books; it does not pay the bill for you.</p></div>`;
}
