/* ---- an account ---- */
/* An account: what it is and where it is kept, then how it earns. Anything
   that needs explaining is behind a circled (i), so every label is one line
   and every row of boxes lines up. Nothing opens below itself: a tiered rate
   adds one row in place, and the working-out opens over the form. */
const info = (label, text) => `<button type="button" class="info" data-act="info" data-pop="infopop" data-info="${esc(text)}" aria-label="About ${esc(label)}" aria-expanded="false">${icon("info", 16)}</button>`;
const pre = control => { const c = sym().trim(); return `<span class="affix pre" style="--pw:${c.length}"><i>${esc(c)}</i>${control}</span>`; };
const suf = (control, c) => `<span class="affix suf"><i>${esc(c)}</i>${control}</span>`;
const fi = (id, label, control, o = {}) => `<div class="field ${o.cls || ""}"><div class="lab"><label for="${id}">${label}</label>${o.info ? info(label, o.info) : ""}</div>${control}</div>`;
function openAccount(id){
  const a = accOf(id) || { name: "", type: "bank", opening: 0, rate: "" }, used = id && (S.tx.some(t => t.accountId === id || t.toAccountId === id) || S.loans.some(l => l.accountId === id) || (S.recurring || []).some(r => r.accountId === id || r.toAccountId === id)), tiered = a.cap > 0;
  const num = (n, v, ph) => `<input class="input" id="ac-${n}" name="${n}" inputmode="decimal" value="${v}" placeholder="${ph}" autocomplete="off">`;
  openDialog(`<form data-form="account" data-id="${id || ""}">${head(id ? "Edit account" : "New account")}<div class="dlg-b">
    <div class="fields">
      ${fi("ac-name", "Name", `<input class="input" id="ac-name" name="name" value="${esc(a.name)}" placeholder="e.g. Main checking" autocomplete="off" required autofocus>`, { cls: "full" })}
      ${fi("ac-where", "Kept at", `<select class="input" id="ac-where" name="where">${id && !placeOf(a) ? `<option value="" selected>${esc(ACCOUNT_TYPES[a.type] || "As before")}, as before</option>` : ""}${options(PLACES.map(p => [p[0], p[1]]), placeOf(a) ? a.where : id ? "" : PLACES[0][0])}</select>`)}
      ${fi("ac-opening", "Opening balance", pre(num("opening", a.opening ? esc(fromCents(a.opening)) : "", "0.00")), { info: "What the account held before the first entry you log here. Every entry after it moves the balance, so this is never typed again." })}
    </div>
    <section class="fset" aria-labelledby="ac-int">
      <header class="fset-h"><h3 id="ac-int">Interest</h3>
        <div class="seg seg-sm" role="radiogroup" aria-label="How the rate is paid" data-change="tiered"><label><input type="radio" name="tiered" value="" ${tiered ? "" : "checked"}><span>One rate</span></label><label><input type="radio" name="tiered" value="on" ${tiered ? "checked" : ""}><span>Tiered</span></label></div></header>
      <div class="fields">
        ${fi("ac-rate", "Rate a year", suf(num("rate", esc(a.rate || ""), "0"), "%"), { info: "The yearly rate before tax, as the bank states it. Interest is worked out on each day's balance and added every day, and the 20% withholding tax comes off it on its own." })}
        <div class="field calc-at"><button type="button" class="btn calc-btn" data-act="calc-open" data-pop="calcpop">${icon("calc", 16)}Work it out</button></div>
        ${fi("ac-cap", "Paid up to", pre(num("cap", a.cap > 0 ? esc(fromCents(a.cap)) : "", "0.00")), { cls: "tier", info: "Some savings accounts pay their rate only up to a set balance, and a different rate on anything above it. Enter that balance here." })}
        ${fi("ac-rate2", "Rate above that", suf(num("rate2", esc(a.rate2 || ""), "0"), "%"), { cls: "tier" })}
      </div>
      <div class="pop calc-pop" id="calcpop" popover role="dialog" aria-labelledby="calc-t">
        <b id="calc-t">Work out the rate</b>
        <p class="calc-sub">From the interest the bank paid before the 20% tax. If you only know what reached the account, divide it by 0.8.</p>
        <div class="calc-grid">
          ${fi("cl-amt", "Gross interest", pre(`<input class="input" id="cl-amt" name="calcAmt" inputmode="decimal" placeholder="0.00" autocomplete="off">`))}
          ${fi("cl-per", "Over", `<select class="input" id="cl-per" name="calcPer"><option value="day">A day</option><option value="month" selected>A month</option><option value="quarter">A quarter</option><option value="year">A year</option></select>`)}
          ${fi("cl-bal", "On a balance of", pre(`<input class="input" id="cl-bal" name="calcBal" inputmode="decimal" value="${id ? esc(fromCents(Math.max(0, balanceOf(id)))) : ""}" placeholder="0.00" autocomplete="off">`), { cls: "full" })}
        </div>
        <p class="calc-out" role="status"></p>
        <div class="calc-f"><button type="button" class="btn btn-ghost btn-sm" data-act="calc-close">Cancel</button><button type="button" class="btn btn-primary btn-sm" data-act="calc-use" disabled>Use this rate</button></div>
      </div>
    </section>
    <div class="err" role="alert"></div></div>
    ${foot(id ? "Save" : "Add account", id ? `<button type="button" class="btn btn-ghost" data-act="reconcile" data-id="${id}">${a.type === "investment" ? "Update value" : "Reconcile"}</button>` + (used ? `<button type="button" class="btn btn-ghost" data-act="archive-account" data-id="${id}">${a.archived ? "Restore" : "Archive"}</button>` : `<button type="button" class="btn btn-ghost btn-danger" data-act="delete-account" data-id="${id}">${icon("trash", 14)}Delete</button>`) : "")}</form>`);
}
/* The rate that turns the interest received over a period into a year's
   percentage. With a tier, the part above the cap earns its own rate first,
   and what is left is the rate up to the cap. */
function calcRate(f){
  const g = n => f.querySelector(`[name="${n}"]`), per = g("calcPer").value, days = { day: 1, month: 365 / 12, quarter: 365 / 4, year: 365 }[per] || 365 / 12;
  const got = toCents(g("calcAmt").value || ""), bal = toCents(g("calcBal").value || g("opening").value || "");
  if (!(got > 0)) return { msg: "Enter the gross interest and the balance it was earned on." };
  if (!(bal > 0)) return { msg: "Enter the balance it was earned on." };
  const cap = f.querySelector('[name="tiered"][value="on"]').checked ? toCents(g("cap").value || "") : 0, over = cap > 0 && bal > cap;
  const r = (got * 365 / days - (over ? (bal - cap) * (parseFloat(g("rate2").value) || 0) / 100 : 0)) / (over ? cap : bal) * 100;
  if (!(r > 0) || r > 100) return { msg: "That comes to " + (Number.isFinite(r) ? r.toFixed(2) : "?") + "% a year, which cannot be right. Check the figures." };
  return { r: Math.round(r * 100) / 100, msg: money(got) + " a " + per + " on " + money(bal) + " is " + r.toFixed(2) + "% a year" + (over ? " on the first " + money(cap, { round: true }) : "") + "." };
}
function calcPaint(f){ const c = calcRate(f), b = f.querySelector('[data-act="calc-use"]'); f.querySelector(".calc-out").textContent = c.msg; b.disabled = !c.r; b.textContent = c.r ? "Use " + c.r + "%" : "Use this rate"; }
/* A row that appears near the bottom of a sheet is brought into view, so it is never added out of sight. */
const keepInView = (el, now) => { const sc = el.closest(".dlg-b"); if (!sc) return; const r = el.getBoundingClientRect(), b = sc.getBoundingClientRect(), how = now || reduceMotion() ? "auto" : "smooth";
  if (r.bottom > b.bottom - 8) sc.scrollTo({ top: sc.scrollTop + r.bottom - b.bottom + 16, behavior: how }); else if (r.top < b.top + 8) sc.scrollTo({ top: sc.scrollTop - (b.top - r.top) - 16, behavior: how }); };
function openReconcile(id){
  const a = accOf(id); if (!a) return; const inv = a.type === "investment";
  openDialog(`<form data-form="reconcile" data-id="${id}">${head(inv ? "Update value" : "Reconcile")}<div class="dlg-b">
    <p class="muted">${esc(a.name)} is on the books at <b class="num" style="color:var(--ink)">${money(balanceOf(id))}</b>. Enter what it ${inv ? "is worth now" : "actually holds"}; the difference is booked as an adjustment.</p>
    ${amountBox(fromCents(balanceOf(id)), { name: "actual", label: "Actual balance" })}
    <div class="fields">${field("As of", `<input class="input" type="date" name="date" value="${today()}">`)}${field("Note", `<input class="input" name="note" placeholder="${inv ? "Market revaluation" : "Reconciliation"}" autocomplete="off">`)}</div>
    <div class="err" role="alert"></div></div>${foot("Book adjustment")}</form>`);
}
