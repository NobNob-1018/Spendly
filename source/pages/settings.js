/* ---------- settings -------------------------------------------------------- */
/* Seven parts, each at its own address (#/settings/budgets), so a link can open one. */
const SET_TABS = [["appearance", "Appearance"], ["accessibility", "Accessibility"], ["categories", "Categories"], ["budgets", "Budgets"], ["recurring", "Repeating"], ["sync", "Sync"], ["data", "Data"], ["keyboard", "Keyboard"]];
const setRow = (t, s, ctl) => `<div class="set-row"><div class="t"><b>${t}</b><span>${s}</span></div>${ctl}</div>`;
const segBtn = (act, cur, list) => `<div class="seg">${list.map(([k, l]) => `<button type="button" data-act="${act}" data-key="${k}" aria-pressed="${cur === k}">${l}</button>`).join("")}</div>`;
const limText = c => (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const ago = ms => { const s = Math.round((Date.now() - ms) / 1000);
  return s < 45 ? "just now" : s < 3600 ? Math.max(1, Math.round(s / 60)) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : fmtDate(iso(new Date(ms))); };
const SETTINGS = {
  appearance: () => { const s = S.settings, pref = (key, list) => `<div class="seg" role="group">${list.map(([k, l]) => `<button type="button" data-act="pref" data-pref="${key}" data-key="${k}" aria-pressed="${String(s[key] ?? LOOK[key]) === String(k)}">${l}</button>`).join("")}</div>`;
    const alpha = Math.max(50, Math.min(100, +s.cardAlpha || 100)), acc = ACCENTS[s.accent] ? s.accent : "blue";
    return `<section class="panel"><header class="panel-h"><h2>Colour</h2></header>
      ${setRow("Theme", "Automatic follows this device.", segBtn("theme", s.theme, [["system", "Automatic"], ["light", "Light"], ["dark", "Dark"]]))}
      ${setRow("Accent", ACCENTS[acc].name + ". The colour of everything you can press.", `<div class="swatches" role="group" aria-label="Accent colour">${Object.entries(ACCENTS).map(([k, a]) => `<button type="button" class="sw" data-act="pref" data-pref="accent" data-key="${k}" aria-pressed="${acc === k}" aria-label="${a.name}" title="${a.name}" style="--sw:${a.fill}"></button>`).join("")}</div>`)}
      <div class="set-row"><div class="t"><b>Background</b><span>${esc((BGS.find(b => b[0] === (s.bg || "plain")) || BGS[0])[2])} Reduce motion holds it still.</span></div></div>
      <div class="bg-picks" role="group" aria-label="Background">${BGS.map(([k, l, d, pv]) => `<button type="button" class="bgp" data-act="pref" data-pref="bg" data-key="${k}" aria-pressed="${(s.bg || "plain") === k}" title="${esc(d)}"><i style="background:${pv}"></i><span>${l}</span></button>`).join("")}</div>
    </section>
    <section class="panel"><header class="panel-h"><h2>Cards</h2></header>
      ${setRow("Card opacity", alpha < 100 ? "Frosted: the background shows through." : "Solid. Lower it to let the background show through.", `<label class="range"><input type="range" min="50" max="100" step="5" value="${alpha}" data-live="cardAlpha" data-change="card-alpha" aria-label="Card opacity"><output>${alpha}%</output></label>`)}
      ${setRow("Edges", "How a card is set apart from the page.", pref("edges", [["none", "None"], ["line", "Line"], ["shadow", "Shadow"]]))}
      ${setRow("Corners", "The roundness of cards, fields and buttons.", pref("corners", [["round", "Round"], ["soft", "Soft"], ["square", "Square"]]))}
    </section>
    <section class="panel"><header class="panel-h"><h2>Size</h2></header>
      ${setRow("Text size", "Scales everything, as a phone's display zoom does.", pref("textSize", [["90", "Small"], ["100", "Default"], ["110", "Large"], ["120", "Largest"]]))}
      ${setRow("Spacing", "How much room rows and cards are given.", pref("density", [["compact", "Compact"], ["comfortable", "Comfortable"], ["roomy", "Roomy"]]))}
    </section>
    <p class="fine">These stay on this device; sync does not carry them. <button type="button" class="link" data-act="reset-look">Reset appearance</button></p>`; },
  accessibility: () => { const s = S.settings, sw = (key, t, d) => setRow(t, d, `<button type="button" class="switch" role="switch" data-act="pref-toggle" data-key="${key}" aria-checked="${!!s[key]}" aria-label="${t}"></button>`);
    return `<section class="panel"><header class="panel-h"><h2>Seeing</h2></header>
      ${sw("contrast", "Higher contrast text", "Secondary text is drawn darker in light mode and lighter in dark mode.")}
      ${sw("borders", "Stronger borders", "Cards, fields and buttons get a clear outline, and dividers are darker.")}
      ${sw("cents", "Full-strength cents", "Cents are not dimmed beside the whole amount.")}
      ${sw("stripes", "Striped rows", "Every other row in a list or table is shaded.")}
    </section>
    <section class="panel"><header class="panel-h"><h2>Finding your way</h2></header>
      ${sw("focus", "Bold focus ring", "The control the keyboard is on gets a thick ring in the accent colour.")}
      ${sw("labels", "Labeled buttons", "Buttons that are only an icon also say what they do.")}
      ${sw("underline", "Underline links", "Links are underlined as well as coloured.")}
      ${sw("targets", "Larger targets", "Buttons and rows are taller, so they are easier to hit.")}
    </section>
    <section class="panel"><header class="panel-h"><h2>Motion</h2></header>
      ${setRow("Motion", "Follow device uses this device's own reduce-motion setting.", segBtn("pref-motion", s.motion || "system", [["system", "Follow device"], ["reduce", "Reduce"], ["full", "Full"]]))}
    </section>`; },
  categories: () => `<section class="panel"><header class="panel-h"><h2>Categories</h2><div class="aside"><button class="btn btn-sm" data-act="new-category">${icon("plus", 14)}Add category</button></div></header>
      <div class="cats">${S.categories.map(c => `<button class="chip" type="button" data-act="edit-category" data-id="${c.id}" style="--c:${c.color}"><i></i>${esc(c.name)}<span class="muted">${c.kind === "income" ? "· income" : ""}</span></button>`).join("")}</div></section>
    <p class="fine">Press a category to rename it or change its colour. One that is in use cannot be deleted.</p>`,
  recurring: () => { const rs = (S.recurring || []).slice().sort((a, b) => (nextOf(a) || "9") < (nextOf(b) || "9") ? -1 : 1);
    if (!rs.length) return `<section class="panel">${empty("sync", "Nothing repeats yet", "Choose Repeat on a new entry, or add a bill, and it is added again on its own every week, month or year.", "")}</section>`;
    return `<section class="panel"><header class="panel-h"><h2>Repeating entries</h2></header><div class="list">${rs.map(r => { const nx = nextOf(r), a = accOf(r.accountId), c = catOf(r.category);
      return `<div class="li rec"><span class="grow"><b class="truncate">${esc(r.desc || (c ? c.name : KIND_LABEL[r.kind] || "Entry"))}</b><span class="desc-sub">${repText(r.every, r.until)}${nx ? " · next " + fmtDate(nx, true) : " · finished"}${a ? " · " + esc(a.name) : ""}</span></span>
        <span class="num rec-amt${r.kind === "income" ? " pos" : ""}">${r.kind === "transfer" ? money(r.amount) : money((r.kind === "income" ? 1 : -1) * r.amount, { plus: true })}</span>
        <button class="btn btn-sm" data-act="rec-open" data-id="${r.id}">Edit</button><button class="btn btn-sm btn-ghost" data-act="rec-stop" data-id="${r.id}">Stop</button></div>`; }).join("")}</div></section>
    <p class="fine">Each is added on its own when its day comes, and can then be changed or deleted like any entry. Edit opens its latest entry, where Repeat changes what comes next. Stop ends it and keeps the entries already made. <a class="link" href="#/budgets/bills">Expenses that repeat are also in Bill Calendar, under Budgets</a></p>`; },
  budgets: () => { const order = Object.keys(BUD_KIND), cats = S.categories.filter(c => c.kind === "expense" && S.budgets[c.id] > 0).sort((a, b) => order.indexOf(budOpt(a.id).every) - order.indexOf(budOpt(b.id).every));
    const totals = order.map(k => [k, cats.reduce((s, c) => s + (budOpt(c.id).every === k ? S.budgets[c.id] : 0), 0)]).filter(x => x[1]);
    if (!cats.length) return `<section class="panel">${empty("budgets", "No budgets yet", "A budget is a weekly, monthly or yearly limit on one kind of spending. Add one, and the Budgets page shows how it is going.", `<button class="btn btn-primary" data-act="add-budget">${icon("plus", 15)}Add budget</button>`)}</section>`;
    return `<section class="panel"><header class="panel-h"><h2>Budgets</h2><div class="aside"><span class="num bud-tot">${totals.map(([k, v]) => money(v, { round: true }) + " a " + k).join(" · ")}</span><button class="btn btn-sm" data-act="add-budget">${icon("plus", 14)}Add budget</button></div></header>
      <div class="list">${cats.map(c => { const b = budNow(c.id), o = budOpt(c.id);
        return `<div class="li bud"><span class="grow"><span class="tag" style="--c:${c.color}"><i></i><span class="truncate">${esc(c.name)}</span></span><span class="desc-sub">${b.spent ? money(b.spent, { round: true }) + " spent this " + b.every : "Nothing spent this " + b.every}${b.carry ? " · +" + money(b.carry, { round: true }) + " carried over" : ""}${o.carry ? "" : " · does not carry over"}</span></span>
          <label class="lim"><span class="cur">${esc(sym().trim())}</span><input class="num" inputmode="decimal" autocomplete="off" data-change="budget" data-id="${c.id}" value="${limText(S.budgets[c.id])}" aria-label="${BUD_KIND[b.every]} limit for ${esc(c.name)}"><span class="per">/ ${b.every}</span></label>
          <button class="icon-btn" data-act="edit-budget" data-id="${c.id}" title="Edit or remove" data-label="Edit" aria-label="Edit or remove the ${esc(c.name)} budget">${icon("edit", 17)}</button></div>`; }).join("")}</div></section>
    <p class="fine">A limit is saved when you leave its field. The pencil changes how often a budget starts over, whether what is left carries over, and its name. <a class="link" href="#/budgets">See how they are going</a></p>`; },
  sync: () => syncPanel(),
  data: () => `<section class="panel"><header class="panel-h"><h2>Money</h2></header>
      ${setRow("Unsold items in net worth", "Things bought to sell count at what you paid until they are sold. Turn this off to leave them out, as money you cannot spend yet.", `<button type="button" class="switch" role="switch" data-act="items-count" aria-checked="${!S.settings.itemsOut}" aria-label="Count unsold items in net worth"></button>`)}
      ${setRow("Currency", "The symbol in front of every figure. Amounts are not converted.", `<select class="input select-sm" data-change="currency" aria-label="Currency">${options(Object.keys(SYMBOL).map(k => [k, k + "  " + SYMBOL[k]]), S.settings.currency)}</select>`)}
    </section>
    <section class="panel"><header class="panel-h"><h2>Your data</h2><div class="aside">${syncOn() ? "On this device and in your gist" : "Stored on this device only"}</div></header>
      ${(() => { const fs = Files.listed(), n = fs.length, kb = Files.sizeText(fs.reduce((s, m) => s + (m.size || 0), 0));
        return setRow("Back up", (n ? "Everything but photos and files, in one small file." : "Everything in one file.") + (care.get().exported && ownBooks() ? " The last was on " + fmtDate(iso(new Date(care.get().exported)), true) + "." : " Keep it somewhere safe.") + " The sync token is never in it.", `<button class="btn btn-sm" data-act="export-json">${icon("download", 14)}Export</button>`)
          + (n ? setRow("Back up with photos and files", (n === 1 ? "1 file" : n + " files") + ", " + kb + ". Each is kept only on the device it was added on, so back up on that one.", `<button class="btn btn-sm" data-act="export-files">${icon("download", 14)}Export all</button>`) : ""); })()}
      ${(() => { const l = Copies.list, c = l.find(x => !x.aside); return setRow("Automatic copies", S.meta && S.meta.sample ? "One for each of the last 7 days you use the app. Sample figures are not copied." : c ? "One for each of the last 7 days you used the app. The newest is from " + whenText(c.at) + "." : "One for each of the last 7 days you use the app. The first is made a few seconds after a change.", l.length ? `<button class="btn btn-sm" data-act="copies">See copies</button>` : ""); })()}
      ${Keep.can() && Keep.on !== null ? setRow("Kept by this browser", Keep.on ? "This browser has agreed not to clear your records on its own. Clearing its data yourself still erases them." : "This browser may clear your records if the device runs very low on space.", Keep.on ? "" : `<button class="btn btn-sm" data-act="keep-ask">Ask it to keep them</button>`) : ""}
      ${setRow("Restore or import", "A backup from this app, or one from the original app.", `<button class="btn btn-sm" data-act="import">${icon("upload", 14)}Import</button>`)}
      ${setRow("Sample data", "Six months of invented figures to explore with.", `<button class="btn btn-sm" data-act="sample">Load sample</button>`)}
      ${setRow("Erase everything", "Removes every account, entry, loan, budget, bill split, photo, file and automatic copy from this device.", `<button class="btn btn-sm btn-danger" data-act="erase">Erase</button>`)}
    </section>
    <p class="fine">Spend Tracker · ${S.tx.length.toLocaleString()} entries, ${S.accounts.length} accounts, ${S.loans.length} loans</p>`,
  keyboard: () => { const keys = KEYS;
    return `<section class="panel"><header class="panel-h"><h2>Keyboard</h2></header><div class="keys">${keys.map(([a, k]) => `<div><span>${a}</span><span>${k.split(" ").map(x => `<kbd>${x}</kbd>`).join(" ")}</span></div>`).join("")}</div></section>
    <p class="fine">Single keys work whenever you are not typing in a field.</p>`; }
};
function vSettings(){
  const tab = SET_TABS.some(t => t[0] === ui.setTab) ? ui.setTab : "appearance";
  return `<div class="settings stack"><nav class="seg tabs" aria-label="Settings sections">${SET_TABS.map(([k, l]) => `<a href="#/settings/${k}" ${k === tab ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav>${SETTINGS[tab]()}</div>`;
}
const PAGE_ACTIONS = {
  accounts: () => S.accounts.length ? `<button class="btn" data-act="new-account">${icon("plus", 15)}Add account</button>` : "",
  /* Holding and Sold have their own Add item (an empty Holding keeps it in its
     empty state instead, so it is not offered twice). Every tab can cap how
     many cards it shows. */
  loans: () => { if (!S.loans.length && !(S.items || []).length) return "";
    const held = (S.items || []).filter(it => !itemParts(it).sale).length, add = investTab() && !(ui.loanTab === "holding" && !held);
    return `<select class="input select-sm" data-change="loan-per" aria-label="Cards per page">${options(CARD_PER, String(cardPer()))}</select>`
      + (add ? `<button class="btn" data-act="new-item">${icon("plus", 15)}Add item</button>` : ""); },
  budgets: () => { if (ui.budTab === "splitter") return Splitter.action();
    if (ui.budTab === "bills") return billRules().length ? `<button class="btn" data-act="add-bill">${icon("plus", 15)}Add bill</button>` : "";
    const v = budView(), w = v.every;
    return (v.current ? "" : `<button class="btn btn-ghost btn-sm" data-act="bud-step" data-key="0">This ${w}</button>`) +
      `<div class="stepper"><button type="button" class="icon-btn prev" data-act="bud-step" data-key="-1" aria-label="Previous ${w}" data-label="Previous">${icon("chevron", 18)}</button><b>${spanText(w, v.start)}</b><button type="button" class="icon-btn" data-act="bud-step" data-key="1" aria-label="Next ${w}" data-label="Next" ${v.current ? "disabled" : ""}>${icon("chevron", 18)}</button></div><a class="btn" href="#/settings/budgets">${icon("edit", 15)}Edit budgets</a>`; }
};
/* After a figure was opened, Transactions offers the way back to where it was. */
PAGE_ACTIONS.transactions = () => { const f = ui.from, r = f && ROUTES.find(x => x[0] === f.route); return r ? `<a class="back-chip" href="${esc(f.hash)}" data-act="return">${icon("back", 15)}Back to ${esc(r[1])}</a>` : ""; };
