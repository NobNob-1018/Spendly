/* ---- advanced options, beside the sheet ----
   Some choices are needed now and then, not every time: interest on a loan,
   a fee taken from a sale. Each sits behind one row in its form that says
   what is set. Pressing it turns a panel in beside the sheet, the way the
   rate's working-out does: with room, the sheet steps left and the panel
   turns in on its right, the two centred together; on a phone it opens over
   the sheet. Its fields belong to the form, so Save keeps them. */
const sideBtn = (pop, ic, label, value) => `<div class="field full adv-at"><button type="button" class="btn adv-btn" data-act="side-open" data-pop="${pop}" aria-haspopup="dialog">${icon(ic, 16)}<span>${label}</span><span class="adv-v">${esc(value)}</span>${icon("chevron", 14)}</button></div>`;
const sidePanel = (pop, title, sub, body) => `<div class="pop calc-pop adv-pop" id="${pop}" popover role="dialog" aria-labelledby="${pop}-t"><b id="${pop}-t">${title}</b><p class="calc-sub">${sub}</p>${body}<p class="calc-out" role="status"></p><div class="calc-f"><button type="button" class="btn btn-primary btn-sm" data-act="side-done">Done</button></div></div>`;
function openSide(el, p, paint, o = {}){
  /* The sheet is centred in the room you can see, which a classic scrollbar (Windows) is not part of. */
  /* W is the sheet's laid-out width: its rectangle is still scaled down while it opens. */
  const d = el.closest("dialog"), vw = document.documentElement.clientWidth, W = d.offsetWidth * zoomNow(), C = 360, G = 20, side = !phone() && vw >= W + C + G + 48;
  p.classList.toggle("side", side);
  /* Closing is the opening in reverse, in two beats: the panel folds back on
     its edge first, and the sheet glides home a moment later. */
  if (!p._wired){ p._wired = true; p.addEventListener("toggle", ev => {
    if (ev.newState === "closed" && p.classList.contains("adv-pop")) sideSum(p.closest("form"));
    if (ev.newState !== "closed" || !d.style.translate) return;
    d.style.transition = reduceMotion() ? "" : "translate .52s cubic-bezier(.65,0,.35,1) .16s"; d.style.translate = "";
    clearTimeout(d._home); d._home = setTimeout(() => { d.style.transition = ""; }, 760); }); }
  clearTimeout(d._home); d.style.transition = "";
  if (!openPop(p, el, paint, side ? { side: true } : { at: o.at || el, align: "start", w: C, h: o.h || 380 })) return false;
  /* Its height from layout, not from the screen: while it turns, its tilt makes it look taller than it is. */
  if (side){ const z = zoomNow(), x0 = (vw - (W + G + C)) / 2, ph = p.offsetHeight * z;
    Object.assign(p.style, { left: (x0 + W + G) / z + "px", right: "auto", top: Math.max(8, (innerHeight - ph) / 2) / z + "px", bottom: "auto", translate: "none", transformOrigin: "0 50%" });
    d.style.translate = (-(G + C) / 2 / z).toFixed(1) + "px 0";
    if (!reduceMotion() && !document.hidden) p.animate([{ transform: "perspective(1100px) rotateY(-78deg)", opacity: 0 }, { transform: "perspective(1100px) rotateY(0deg)", opacity: 1 }], { duration: 460, delay: 40, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" }); }
  if (!touchOnly()) setTimeout(() => { const x = o.focus ? p.querySelector(o.focus) : [...p.querySelectorAll("input:not([type=radio])")].find(i => i.offsetParent) || p.querySelector("input:checked"); if (x) x.focus(); }, 0);
  return true;
}
/* Each panel says what its choice will do, and its row in the form says what is set. */
const SIDE = {
  repeat: {
    sum: f => repText((f.querySelector('[name="rep"]:checked') || {}).value || "", (f.querySelector('[name="repUntil"]') || {}).value || ""),
    paint(f){ const every = (f.querySelector('[name="rep"]:checked') || {}).value || "", until = (f.querySelector('[name="repUntil"]') || {}).value || "";
      if (!every) return "It is added once.";
      const t = draft && draft.id ? S.tx.find(x => x.id === draft.id) : null, r0 = ruleOf(t);
      const r = r0 ? { ...r0, every, until } : { every, until, start: (f.querySelector('[name="date"]') || {}).value || today() }; r.last = r0 ? r0.last : r.start;
      if (until && until < r.start) return "The day it ends is before the entry's own date.";
      const nx = nextOf(r), when = { week: "every " + ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][parse(r.start).getDay()], month: "on day " + Number(r.start.slice(8, 10)) + " of every month", year: "every " + fmtDate(r.start) }[every];
      let missed = 0; if (!r0) for (let k = 1; k <= 2000; k++){ const at = occOf(r, k); if (at > today() || (until && at > until)) break; missed++; }
      return (nx ? `Next on <b>${fmtDate(nx, true)}</b>, then ${when}` : "It has no day left to come round") + (until ? ", until " + fmtDate(until, true) : "") + "."
        + (missed ? ` Its date is past, so the ${missed === 1 ? "one" : missed} since then ${missed === 1 ? "is" : "are"} added too.` : ""); } },
  fxpanel: {
    sum: f => { const x = fxFrom(f); return x ? fmtCur(x.cur, x.amt) + " at " + rateTxt(x.rate) : "None"; },
    paint(f){ const cur = (f.querySelector('[name="fxCur"]') || {}).value || "", rIn = f.querySelector('[name="fxRate"]'), p = f.querySelector("#fxpanel");
      if (!cur) return "The entry is in pesos.";
      if (rIn && (rIn.dataset.cur !== cur || !rIn.value)){ const live = Rates.rate(cur), last = (S.settings.fxLast || {})[cur], v = live ? live.php : last;
        rIn.dataset.cur = cur; rIn.dataset.src = v ? (live ? "live" : "last") : ""; rIn.value = v ? String(Math.round(v * 10000) / 10000) : "";
        if (!live && !rIn.dataset.asked){ rIn.dataset.asked = "1"; Rates.refresh(false).then(() => { if (p && p.isConnected && rIn.dataset.cur === cur && rIn.dataset.src !== "typed"){ rIn.value = ""; sidePaint(p); } }); } }
      const amt = parseFloat(String((f.querySelector('[name="fxAmt"]') || {}).value || "").replace(/,/g, "")), rate = parseFloat(String(rIn ? rIn.value : "").replace(/,/g, ""));
      if (!(rate > 0)) return `There is no rate for ${cur} yet, with no connection. Enter the pesos one ${cur} is worth.`;
      const src = rIn.dataset.src === "live" ? (Date.now() - ((Rates.rate(cur) || {}).at || 0) < 864e5 ? " Today's rate." : " The last rate fetched, kept from when there was a connection.") : rIn.dataset.src === "last" ? " The rate you used last time." : "";
      if (!(amt > 0)) return `One ${cur} is ${rateTxt(rate)}.${src} Enter what it cost in ${cur}.`;
      const pesos = Math.round(amt * rate * 100), box = f.querySelector('[name="amount"]'); if (box){ box.value = fromCents(pesos); overPaint(f); }
      return `${fmtCur(cur, amt)} at ${rateTxt(rate)} each is <b>${money(pesos)}</b>, now the entry's amount.${src}`; } },
  loanint: {
    sum: f => intText(intFrom(f)),
    paint(f){ const P = toCents((f.querySelector('[name="amount"]') || {}).value || ""), i = intFrom(f), l = f.dataset.id && S.loans.find(x => x.id === f.dataset.id);
      if (!i) return "No interest: what is owed is what was lent.";
      if (!(P > 0)) return "Enter the loan's amount to see what the interest comes to.";
      if (i.kind === "flat") return `${money(i.value)} is added once, so <b>${money(P + i.value)}</b> is owed in all.`;
      if (i.kind === "once"){ const x = Math.round(P * i.value / 100); return `${i.value}% of ${money(P)} is ${money(x)}, added once, so <b>${money(P + x)}</b> is owed in all.`; }
      let owed = P; for (let k = 0; k < 12; k++) owed += Math.round(owed * i.value / 100);
      const day = Number(((f.querySelector('[name="date"]') || {}).value || today()).slice(8, 10));
      return `${i.value}% of what is still owed is added on day ${day} of each month. Left unpaid for a year, ${money(P)} grows to <b>${money(owed)}</b>.`
        + (l ? " So far: " + money(loanInterest({ ...l, principal: P, interest: i, date: (f.querySelector('[name="date"]') || {}).value || l.date })) + "." : ""); } },
  itemfee: {
    sum: f => { const v = parseFloat((f.querySelector('[name="feePct"]') || {}).value) || 0; return v > 0 ? v + "% of the price" : "None"; },
    paint(f){ const e = toCents((f.querySelector('[name="expect"]') || {}).value || ""), v = parseFloat((f.querySelector('[name="feePct"]') || {}).value) || 0;
      if (!(v > 0)) return "No fee: what it sells for is what you get.";
      if (!(e > 0)) return v + "% comes off the price when it sells. Add the price you expect to see what you would get.";
      const fee = Math.round(e * v / 100); return `On the ${money(e)} you expect, ${v}% is ${money(fee)}, so you would get <b>${money(e - fee)}</b>.`; } }
};
function intFrom(f){ const k = (f.querySelector('[name="ik"]:checked') || {}).value || ""; if (!k) return null;
  const v = k === "flat" ? toCents((f.querySelector('[name="ivAmt"]') || {}).value || "") : parseFloat(String((f.querySelector('[name="ivPct"]') || {}).value || "").replace(/,/g, ""));
  return v > 0 ? { kind: k, value: v } : null; }
function sidePaint(p){ const f = p.closest("form"), s = SIDE[p.id]; if (!f || !s) return; const out = p.querySelector(".calc-out"); if (out) out.innerHTML = s.paint(f) || ""; sideSum(f); }
function sideSum(f){ if (!f) return; f.querySelectorAll('[data-act="side-open"]').forEach(b => { const s = SIDE[b.dataset.pop], v = b.querySelector(".adv-v"); if (s && v) v.textContent = s.sum(f); }); moreSum(f); }
function loanIntPanel(l){ const i = l.interest || {}, k = i.kind || "";
  return sidePanel("loanint", "Interest", "Interest makes what is owed grow. It moves no money until it is paid.",
    `<div class="seg seg-sm" role="radiogroup" aria-label="Kind of interest">${[["", "None"], ["flat", "Fixed"], ["once", "% once"], ["monthly", "% a month"]].map(([v, t]) => `<label><input type="radio" name="ik" value="${v}" ${k === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
    <div class="calc-grid"><div class="full ik-amt">${field("Amount added", moneyIn("ivAmt", k === "flat" ? esc(fromCents(i.value)) : ""))}</div>
      <div class="full ik-pct">${field("Rate", suf(`<input class="input" name="ivPct" inputmode="decimal" value="${k && k !== "flat" ? esc(String(i.value)) : ""}" placeholder="0" autocomplete="off">`, "%"))}</div></div>`); }
function itemFeePanel(it){
  return sidePanel("itemfee", "Selling fee", "What a platform or courier keeps from each sale, as a share of the price. The expected profit counts it, and Mark as sold takes it off on its own.",
    `<div class="calc-grid"><div class="full">${field("Fee", suf(`<input class="input" name="feePct" inputmode="decimal" value="${it && it.feePct ? esc(String(it.feePct)) : ""}" placeholder="0" autocomplete="off">`, "%"))}</div></div>`); }

/* ---- splitting an entry ----
   draft.split holds the parts as typed: c, the category, and v, its amount.
   One amount left empty takes whatever the others leave, so the last part
   never has to be worked out by hand. */
const splitDraft = t => { const p = splitOf(t); return p ? p.map(x => ({ c: catOf(x.category) ? x.category : "", v: fromCents(x.amount) })) : null; };
const spendCats = () => S.categories.filter(c => c.kind === "expense");
function splitRead(list, total){
  const rows = list.map(x => { const v = String(x.v || "").trim(), a = v ? toCents(v) : 0; return { c: x.c, v, bad: !!v && !(a > 0), a: a > 0 ? a : 0 }; });
  const left = total - rows.reduce((s, r) => s + r.a, 0), blank = rows.filter(r => !r.v);
  if (total > 0 && blank.length === 1 && left > 0) blank[0].a = blank[0].rest = left;
  return { rows, left, blank: blank.length, ok: total > 0 && !rows.some(r => r.bad) && (blank.length === 1 ? left > 0 : !blank.length && left === 0) };
}
const splitRows = d => d.split.map((x, i) => { const c = catOf(x.c);
  return `<div class="sp-r"><span class="sp-c"><i></i><select class="input" data-sp="c" data-i="${i}" aria-label="Category ${i + 1}">${options(spendCats().map(k => [k.id, k.name]), x.c, { blank: "Choose…" })}</select></span><label class="lim"><span class="cur">${esc(sym().trim())}</span><input class="num" data-sp="v" data-i="${i}" inputmode="decimal" autocomplete="off" value="${esc(x.v)}" placeholder="0.00" aria-label="Amount for ${c ? esc(c.name) : "category " + (i + 1)}"></label><button type="button" class="icon-btn sp-x" data-act="split-drop" data-key="${i}" aria-label="Take out ${c ? esc(c.name) : "this category"}">${icon("x", 14)}</button></div>`; }).join("");
/* The bar, the marks and the line under them follow the typing; the fields themselves are left alone. */
function splitPaint(f){
  const box = f && f.querySelector(".sp"); if (!box || !isSplit(draft)) return;
  const total = toCents((f.querySelector('[name="amount"]') || {}).value || ""), sp = splitRead(draft.split, total), all = Math.max(total > 0 ? total : 0, sp.rows.reduce((s, r) => s + r.a, 0)), hue = id => (catOf(id) || {}).color || "var(--ink-3)", taken = draft.split.map(x => x.c);
  box.querySelectorAll(".sp-r").forEach((el, i) => { const r = sp.rows[i]; el.style.setProperty("--c", hue(r.c));
    el.querySelector("input").placeholder = r.rest ? fromCents(r.rest).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : "0.00";
    el.querySelectorAll("option").forEach(o => { o.disabled = !!o.value && o.value !== r.c && taken.includes(o.value); }); });
  box.querySelector(".sp-bar").innerHTML = all ? sp.rows.filter(r => r.a).map(r => `<i style="flex:${r.a} 1 0;--c:${hue(r.c)}"></i>`).join("") + (total > 0 && sp.left > 0 && !sp.rows.some(r => r.rest) ? `<i class="rest" style="flex:${sp.left} 1 0"></i>` : "") : "";
  const st = box.querySelector(".sp-st"), [tone, say] = !(total > 0) ? ["", "Enter the amount above first"] : sp.left < 0 ? ["over", money(-sp.left) + " too much"] : sp.ok ? ["ok", icon("check", 14) + "All of " + money(total)] : sp.left > 0 ? ["left", money(sp.left) + " left to split"] : ["left", "Nothing left for one of them"];
  st.className = "sp-st " + tone; if (st.innerHTML !== say) st.innerHTML = say;
  const add = box.querySelector('[data-act="split-add"]'); add.disabled = draft.split.length >= spendCats().length;
}
/* Turning it on or off, and adding or taking out a part, redraws that field only: the rest of the form keeps what was typed. */
function splitRedraw(f, focus){
  const old = f.querySelector(".tx-cat"); if (!old) return; old.outerHTML = catField(draft);
  f.querySelector('[name="accountId"]').closest(".field").classList.toggle("full", isSplit(draft)); f.dataset.catHand = "1";
  splitPaint(f); const now = f.querySelector(".tx-cat"), to = focus && now.querySelector(focus); keepInView(now); if (to && !(touchOnly() && to.tagName !== "BUTTON")) to.focus({ preventScroll: true }); }
["input", "change"].forEach(e => dlg.addEventListener(e, ev => { const t = ev.target; if (!t.dataset || !t.dataset.sp || !isSplit(draft)) return;
  const x = draft.split[+t.dataset.i]; if (x) x[t.dataset.sp] = t.value; }));

/* ---- repeating entries ----
   A rule says what to add and how often (every week, month or year) from the
   day of the entry it was made from, and until when. When a day comes round
   the entry is added on its own: at start-up, on the timer and when the app
   comes back into view, never inside a change, so undoing a change never
   takes one away to have it come straight back. Each has an id made from its
   rule and its day, so two devices adding the same one make one entry. Once
   added it is an ordinary entry: change or delete it like any other. */
const REPEATS = [["", "Never"], ["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]];
const occOf = (r, k) => r.every === "week" ? addDays(r.start, 7 * k) : monthOn(r.start, r.every === "year" ? 12 * k : k);
const repText = (every, until) => !every ? "Never" : ({ week: "Every week", month: "Every month", year: "Every year" })[every] + (until ? ", until " + fmtDate(until, true) : "");
/* A bill added before its first due date has no entry yet: its rule was last
   looked at the day before it starts, so its own first day (k = 0) still counts. */
function nextOf(r){ const after = r.last || r.start; for (let k = 0; k <= 2000; k++){ const at = occOf(r, k); if (r.until && at > r.until) return ""; if (at > after) return at; } return ""; }
function repeatDue(s = S, only){
  const t = today(), made = [];
  for (const r of s.recurring || []){
    if ((only && r.id !== only) || !r.start || !REPEATS.some(x => x[0] && x[0] === r.every)) continue;
    for (let k = 0; k <= 2000; k++){ const at = occOf(r, k); if (at > t || (r.until && at > r.until)) break; if (at <= (r.last || r.start)) continue;
      const id = "t_rep_" + r.id + "_" + at;
      if (!s.tx.some(x => x.id === id)){ const e = { id, created: new Date().toISOString(), kind: r.kind, amount: r.amount, date: at, desc: r.desc || "", note: r.note || "", category: r.category || "", accountId: r.accountId || "", toAccountId: r.toAccountId || "", recur: r.id }; const sp = splitOf(r); if (sp) e.parts = sp.map(p => ({ ...p })); s.tx.push(e); made.push(e); }
      r.last = at; } }
  return made;
}
const sayRepeats = made => made.length === 1 ? "Added “" + txTitle(made[0]) + "”, which repeats" + moneyNote({ tx: [[made[0].id, null, made[0]]] })
  : made.length + " repeating entries were added: " + made.slice(0, 3).map(txTitle).join(", ") + (made.length > 3 ? "…" : "");
function repeatTick(){ const made = repeatDue(); if (!made.length) return false; stamp(); bump(); save(); toast(sayRepeats(made), { ms: 6000 }); return true; }
const ruleOf = t => t && t.recur ? (S.recurring || []).find(r => r.id === t.recur) : null;
function repeatPanel(d){ return sidePanel("repeat", "Repeat", "A repeating entry is added again on its own each time its day comes round, counted from the date above. Each one can then be changed or deleted on its own.",
  `<div class="seg seg-sm" role="radiogroup" aria-label="How often">${REPEATS.map(([v, t]) => `<label><input type="radio" name="rep" value="${v}" ${(d.rep || "") === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
  <div class="calc-grid rep-until">${field("Until (optional)", `<input class="input" type="date" name="repUntil" value="${esc(d.repUntil || "")}">`)}</div>`); }

/* ---- paid in another currency ----
   What it cost in that currency, and the pesos one unit is worth: today's
   rate when there is one, the rate used last time when offline, and either
   can be typed over with the bank's own. The pesos go into the amount. */
const fmtCur = (c, v) => { try{ return new Intl.NumberFormat("en", { style: "currency", currency: c }).format(v); }catch(e){ return c + " " + v; } };
const rateTxt = v => sym() + Number(v).toLocaleString("en-US", { maximumFractionDigits: 4 });
function fxPanel(d){ const x = d.fx || {}, list = [...new Set((S.settings.fx || FX_DEFAULT).concat(x.cur ? [x.cur] : []))];
  return sidePanel("fxpanel", "Paid in another currency", "Enter what it cost in that currency. The rate is today's when there is one, or the one you used last time; type over it with your bank's if it differs.",
    `<div class="calc-grid">${field("Currency", `<select class="input" name="fxCur"><option value="">None</option>${list.map(c => `<option value="${c}" ${x.cur === c ? "selected" : ""}>${c} · ${esc(curName(c))}</option>`).join("")}</select>`)}
      <div class="fx-on">${field("Amount in it", `<input class="input" name="fxAmt" inputmode="decimal" value="${x.amt != null ? esc(String(x.amt)) : ""}" placeholder="0.00" autocomplete="off">`)}</div>
      <div class="fx-on">${field("Rate", pre(`<input class="input" name="fxRate" inputmode="decimal" value="${x.rate ? esc(String(x.rate)) : ""}" data-cur="${x.cur || ""}" data-src="${x.rate ? "typed" : ""}" placeholder="0.00" autocomplete="off">`), { help: "Pesos for one unit of it." })}</div></div>`); }
const fxFrom = f => { const g = n => (f.querySelector(`[name="${n}"]`) || {}).value || "", cur = g("fxCur"), amt = parseFloat(String(g("fxAmt")).replace(/,/g, "")), rate = parseFloat(String(g("fxRate")).replace(/,/g, ""));
  return cur && amt > 0 && rate > 0 ? { cur, amt: Math.round(amt * 100) / 100, rate: Math.round(rate * 10000) / 10000 } : null; };
