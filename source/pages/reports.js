/* ---------- reports --------------------------------------------------------- */
function vReports(){
  if (!S.tx.length) return `<section class="panel">${empty("reports", "Nothing to report yet", "Reports fill in as entries are logged.", `<button class="btn btn-sm btn-primary" data-act="new-tx">New entry</button>`)}</section>`;
  const r = range(S.settings.period), f = flows(r.from, r.to), p = r.prev ? flows(r.prev.from, r.prev.to) : null;
  const months = monthRows(12), cats = topCats(f, 99), descs = [...f.byDesc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const worth = months.map(mo => ({ v: netWorthAt(mo.ym === today().slice(0, 7) ? null : monthEnd(mo.ym)), label: mo.label, short: mo.short }));
  const peak = Math.max(1, ...months.map(x => Math.max(x.inc, x.exp)));
  return `<div class="stack">
    <div class="grid g-half">
      ${panel("Net worth", chartArea(worth, { name: "Net worth", w: plotW(.5, 1000) }), { aside: "12 months" })}
      ${panel("Cash flow", chartCashflow(trimQuiet(months), { w: plotW(.5, 1000) }), { aside: `<span class="legend"><span style="--c:var(--pos-fill)"><i></i>In</span><span class="out" style="--c:var(--ink-3)"><i></i>Out</span></span>` })}
    </div>
    <div class="grid g-2">
      ${panel("Spending by category", cats.length ? `<table class="table"><thead><tr><th class="first">Category</th><th style="width:34%">Share</th><th class="r">Spent</th><th class="r last hide-m">${p ? esc(r.prev.label) : ""}</th></tr></thead><tbody>${cats.map(c => `<tr class="click" tabindex="0" data-act="open-category" data-id="${c.id}"><td class="first"><span class="tag" style="--c:${c.color}"><i></i>${esc(c.label)}</span></td><td><div class="row"><div class="meter grow"><i style="width:${(c.value / f.exp * 100).toFixed(1)}%;background:${c.color}"></i></div><span class="num muted" style="width:44px;text-align:right">${(c.value / f.exp * 100).toFixed(0)}%</span></div></td><td class="r num">${money(c.value)}</td><td class="r last hide-m">${p ? delta(c.value, p.byCat.get(c.id) || 0, { invert: true }) || '<span class="muted">new</span>' : ""}</td></tr>`).join("")}</tbody></table>` : empty("reports", "Nothing spent", "No expenses in " + lower(r) + "."), { flush: true, aside: esc(r.label) })}
      ${panel("Largest payees", descs.length ? `<div class="list">${descs.map(([d, v]) => `<button class="li" type="button" data-act="open-desc" data-key="${esc(d)}"><span class="grow truncate desc-main">${esc(d)}</span><span class="num">${money(v)}</span></button>`).join("")}</div>` : empty("inbox", "Nothing yet", "Who you paid most will be listed here."), { flush: true, aside: esc(r.label) })}
    </div>
    ${panel("Month by month", `<table class="table"><thead><tr><th class="first">Month</th><th class="r">Money in</th><th class="r">Money out</th><th class="hide-m" style="width:26%"></th><th class="r">Net</th><th class="r last hide-m">Kept</th></tr></thead><tbody>${monthTable([...months].reverse(), peak)}</tbody></table>`, { flush: true })}
  </div>`;
}
