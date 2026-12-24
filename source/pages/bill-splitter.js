/* ---------- the bill splitter ------------------------------------------------
   One bill, the people splitting it, and who had what. The bill is saved here
   as it is filled in, on this device only: it is not part of the books, a
   backup or sync until it is added to them. */
const Splitter = (() => {
  const KEY = "opus.generated.split", MOST = 20;
  const KIND = { service: "Service charge", tax: "Tax", tip: "Tip", discount: "Discount", other: "Delivery or other" };
  const HOW = { order: "By order", even: "Equally", some: "Only some" };
  const blank = () => ({ id: uid("s"), name: "", date: today(), photo: null, people: [{ id: "me", name: "You", c: 0 }], items: [], extras: [], total: 0, tx: "", loans: [] });
  const sound = b => b && typeof b === "object" && Array.isArray(b.people) && b.people.some(p => p && p.id === "me") && Array.isArray(b.items) && Array.isArray(b.extras) ? { ...blank(), ...b } : null;
  let cur, past, typing = false, reading = null, open = new Set();
  function load(){ let d = null; try{ d = JSON.parse(localStorage.getItem(KEY)); }catch(e){} cur = sound(d && d.cur) || blank(); past = ((d && d.past) || []).map(sound).filter(Boolean); typing = false; }
  const bare = b => !b.items.length && !b.extras.length && b.people.length < 2 && !b.photo && !b.name && !b.total;
  function save(){ try{ if (bare(cur) && !past.length) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify({ v: 1, cur, past })); }catch(e){ toast("This split could not be saved: the browser's storage is full.", { tone: "neg" }); } }
  load();

  /* ---- the sums ----
     An amount shared by weights, in whole centavos. Each part is rounded down
     and the centavos left over go one each to the parts that lost the most, so
     the parts always come to exactly the amount. Equal parts take turns. */
  function share(v, w, turn = 0){
    const n = w.length, all = w.reduce((a, b) => a + b, 0), a = Math.abs(v); if (!all) return w.map(() => 0);
    const out = w.map(x => Math.floor(a * x / all)), rest = a - out.reduce((x, y) => x + y, 0);
    w.map((x, i) => ({ i, r: a * x % all, t: ((i - turn) % n + n) % n })).filter(x => w[x.i] > 0).sort((p, q) => q.r - p.r || p.t - q.t).slice(0, rest).forEach(x => out[x.i]++);
    return v < 0 ? out.map(x => x ? -x : 0) : out; }
  const extraOf = (x, sub) => (x.kind === "discount" ? -1 : 1) * (x.pct ? Math.round(sub * x.pct / 100) : x.a);
  function sums(b){
    const P = b.people, sub = b.items.reduce((s, i) => s + i.a, 0), per = P.map(p => ({ p, items: [], extras: [], sub: 0, total: 0 })), rest = { items: [], a: 0 };
    let loose = 0; b.items.forEach((it, k) => { const w = P.map(p => it.who[p.id] || 0), all = w.reduce((x, y) => x + y, 0);
      if (!all){ rest.items.push(it); loose += it.a; return; }
      const heads = w.filter(Boolean).length; share(it.a, w, k).forEach((a, i) => { if (w[i]){ per[i].items.push({ it, a, w: w[i], all, heads }); per[i].sub += a; } }); });
    /* A charge follows what each had. The part that belongs to items nobody has yet waits with them. */
    rest.a = loose; let add = 0;
    b.extras.forEach((x, k) => { const a = extraOf(x, sub); add += a; let w = null;
      if (x.how === "some"){ w = P.map(p => x.who[p.id] ? 1 : 0); if (!w.some(Boolean)){ rest.a += a; return; } }
      else if (x.how === "even" || !sub) w = P.map(() => 1); else w = per.map(p => p.sub).concat(loose);
      share(a, w, k).forEach((v, i) => { if (i >= P.length) rest.a += v; else if (w[i]){ per[i].extras.push({ x, a: v }); per[i].total += v; } }); });
    per.forEach(p => { p.total += p.sub; });
    return { sub, add, total: sub + add, per, rest }; }

  /* ---- drawing it ---- */
  const num = (v, o) => `<span class="num">${money(v, o)}</span>`, hue = p => PALETTE[(p.c || 0) % PALETTE.length], face = p => `<span class="glyph" style="--c:${hue(p)}" aria-hidden="true">${esc((p.name.trim()[0] || "?").toUpperCase())}</span>`;
  const title = b => b.name || "Shared bill", plural = (n, w) => n + " " + w + (n === 1 ? "" : "s"), here = () => ui.route === "budgets" && ui.budTab === "splitter";
  const busy = () => !!(cur.items.length || typing);
  function known(){ const have = new Set(cur.people.map(p => p.name.trim().toLowerCase())), out = [];
    [...past.flatMap(b => b.people.filter(p => p.id !== "me").map(p => p.name)), ...S.loans.filter(l => l.dir === "lent").map(l => l.person)].forEach(n => { const k = String(n || "").trim().toLowerCase(); if (k && !have.has(k)){ have.add(k); out.push(String(n).trim()); } });
    return out.slice(0, 6); }
  const howText = (x, b) => x.how === "some" ? (b.people.filter(p => x.who[p.id]).map(p => esc(p.name)).join(", ") || "Nobody yet") + (Object.values(x.who).some(Boolean) ? " only" : "") : x.how === "even" ? "Shared equally" : "Shared by what each had";

  const chip = (it, p, many) => { const n = it.who[p.id] || 0, k = `${it.id}:${p.id}`;
    if (!n || !many) return `<button type="button" class="bs-c" data-act="bs-who" data-id="${it.id}" data-key="${p.id}" data-k="${k}" aria-pressed="${!!n}">${n ? icon("check", 15) : ""}${esc(p.name)}</button>`;
    return `<span class="bs-c many"><button type="button" class="nm" data-act="bs-who" data-id="${it.id}" data-key="${p.id}" data-k="${k}" aria-pressed="true">${icon("check", 15)}${esc(p.name)}</button><button type="button" data-act="bs-less" data-id="${it.id}" data-key="${p.id}" data-k="${k}-" aria-label="One fewer for ${esc(p.name)}">−</button><b aria-label="${n} for ${esc(p.name)}">${n}</b><button type="button" data-act="bs-plus" data-id="${it.id}" data-key="${p.id}" data-k="${k}+" aria-label="One more for ${esc(p.name)}">+</button></span>`; };
  function itemRow(it){
    const P = cur.people, w = P.map(p => it.who[p.id] || 0), heads = w.filter(Boolean).length, all = w.reduce((a, b) => a + b, 0), every = heads === P.length, same = heads && w.every(x => !x || x * heads === all);
    const said = !heads ? `<span class="warn">Nobody yet</span>` : heads === 1 ? esc(P[w.findIndex(Boolean)].name) + (heads === P.length ? "" : " only") : same ? num(Math.round(it.a / heads)) + " each" : plural(all, "share") + " of " + num(Math.round(it.a / all));
    return `<div class="bs-i" data-item="${it.id}"><button type="button" class="bs-n" data-act="bs-item" data-id="${it.id}" data-k="n:${it.id}" aria-label="Edit ${esc(it.name)}"><span class="grow"><b class="truncate">${esc(it.name)}</b><span class="desc-sub">${it.n > 1 ? it.n + " × " + num(Math.round(it.a / it.n)) + " · " : ""}${said}</span></span><b>${num(it.a)}</b></button>
      <div class="bs-w" role="group" aria-label="Who had ${esc(it.name)}" data-w="${it.id}">${P.length > 1 ? `<button type="button" class="bs-c" data-act="bs-all" data-id="${it.id}" data-k="${it.id}:*" aria-pressed="${every}">${every ? icon("check", 15) : ""}Everyone</button>` : ""}${P.map(p => chip(it, p, it.n > 1 && heads > 1)).join("")}</div></div>`; }
  const extraRow = (x, s) => `<div class="bs-i x"><button type="button" class="bs-n" data-act="bs-extra" data-id="${x.id}" data-k="n:${x.id}" aria-label="Edit ${esc(x.label)}"><span class="grow"><b class="truncate">${esc(x.label)}${x.pct ? " " + x.pct + "%" : ""}</b><span class="desc-sub">${howText(x, cur)}</span></span><b>${num(extraOf(x, s.sub))}</b></button></div>`;
  /* The bill's own total is 0 while it is the sum of its items: it is kept only when the receipt, or you, said another. */
  function against(s){ if (!cur.total) return ""; const d = s.total - cur.total;
    return d ? `<div class="bs-off"><p class="bs-chk warn">${icon("info", 16)}<span>${num(Math.abs(d))} ${d > 0 ? "more" : "less"} than the ${num(cur.total)} on the receipt. Check the amounts.</span></p>${s.total > 0 ? `<button type="button" class="btn btn-sm" data-act="bs-auto" data-k="auto">Use the items' total</button>` : ""}</div>` : `<p class="bs-chk pos">${icon("check", 16)}<span>The same as the total on the receipt.</span></p>`; }

  const readBox = () => `<section class="panel bs-start" aria-live="polite"><div class="empty">${icon("bills", 26)}<h3 class="bs-say">${esc(reading.say)}</h3><p>The photo stays on this device.</p><div class="meter pos bs-pct" role="progressbar" aria-label="Reading the receipt" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.round(reading.pct * 100)}%"></i></div><button type="button" class="btn" data-act="bs-stop" data-k="stop">Cancel</button></div></section>`;
  const startBox = () => `<section class="panel bs-start"><div class="empty">${icon("bills", 26)}<h3>Start with the receipt</h3><p>Read it from a photo, paste its text, or type the items in. Then add who was there and tap who had what.</p>
      <div class="empty-acts"><button type="button" class="btn btn-primary" data-act="bs-photo" data-k="photo">${icon("camera", 16)}Read a photo</button><button type="button" class="btn" data-act="bs-paste" data-k="paste">${icon("copy", 15)}Paste text</button><button type="button" class="btn" data-act="bs-type" data-k="type">${icon("edit", 15)}Type it in</button></div>
      <button type="button" class="btn btn-ghost btn-sm" data-act="bs-example" data-k="example">Try it with an example</button></div></section>
    <p class="fine">Photos are read on this device and are never sent anywhere. The first one fetches a text reader, about 15 MB, and keeps it.</p>`;

  const totalSaid = s => cur.total ? fromCents(cur.total) : s.total > 0 ? fromCents(s.total) : "";
  const billBox = s => `<section class="panel"><header class="panel-h"><h2>The bill</h2><div class="aside"><button type="button" class="btn btn-sm" data-act="bs-photo" data-k="photo">${icon("camera", 14)}${cur.photo ? "Another photo" : "Read a photo"}</button></div></header>
      <div class="panel-b bs-top">${cur.photo ? `<button type="button" class="att-o" data-act="file-open" data-id="${esc(cur.photo.id)}" aria-label="Open the photo of the receipt"><span>${icon("file", 20)}Photo</span></button>` : ""}
        <div class="fields">${field("Where", `<input class="input" data-change="bs-field" data-key="name" data-k="f:name" value="${esc(cur.name)}" placeholder="A place, or what it was for" autocomplete="off" maxlength="60">`, { full: true })}
        ${field("Date", `<input class="input" type="date" data-change="bs-field" data-key="date" data-k="f:date" value="${esc(cur.date)}">`)}
        ${field("Total", `<input class="input num" inputmode="decimal" data-change="bs-field" data-key="total" data-k="f:total" value="${totalSaid(s)}" placeholder="0.00" autocomplete="off">`, { help: !cur.total ? "Added up from the items." : cur.total === s.total ? "Matches the items." : s.total > 0 ? `The items come to ${num(s.total)}.` : "Add the items to check them against it." })}</div></div></section>`;
  const peopleBox = () => { const k = known(); return `<section class="panel"><header class="panel-h"><h2>Who is splitting it?</h2><div class="aside">${plural(cur.people.length, "person").replace("persons", "people")}</div></header>
      <div class="panel-b bs-ppl"><ul class="bs-ps">${cur.people.map(p => `<li>${face(p)}<span class="truncate">${esc(p.name)}</span>${p.id === "me" ? "" : `<button type="button" class="bs-x" data-act="bs-drop" data-id="${p.id}" data-k="x:${p.id}" aria-label="Remove ${esc(p.name)}">${icon("x", 14)}</button>`}</li>`).join("")}</ul>
        <form class="bs-add1" data-form="bs-person"><input class="input" name="name" data-k="person" data-hold placeholder="Add a name" aria-label="Name to add" autocomplete="off" autocapitalize="words" maxlength="80"><button class="btn btn-tint" type="submit">Add</button></form>
        ${k.length ? `<div class="bs-w sug" role="group" aria-label="People you have split with or lent to" data-w="known">${k.map(n => `<button type="button" class="bs-c" data-act="bs-known" data-key="${esc(n)}" data-k="k:${esc(n)}">${icon("plus", 14)}${esc(n)}</button>`).join("")}</div>` : ""}</div></section>`; };
  const itemsBox = s => { const done = cur.items.length && cur.items.every(it => cur.people.every(p => it.who[p.id]));
    return `<section class="panel bs-items"><header class="panel-h"><h2>Who had what?</h2><div class="aside">${cur.items.length && cur.people.length > 1 ? `<button type="button" class="btn btn-sm" data-act="bs-even" data-k="even" ${done ? "disabled" : ""}>Split it all evenly</button>` : ""}</div></header>
      <div class="panel-b flush">${cur.items.map(itemRow).join("")}
        <form class="bs-add" data-form="bs-add"><input class="input" name="name" data-k="add" data-hold placeholder="${cur.items.length ? "Another item" : "First item"}" aria-label="Item" autocomplete="off" maxlength="60"><input class="input" name="n" data-k="addn" data-hold inputmode="numeric" placeholder="Qty" aria-label="How many" autocomplete="off" maxlength="2"><input class="input" name="amount" data-k="adda" data-hold inputmode="decimal" placeholder="Price for all" aria-label="Price for all of them" autocomplete="off"><button class="btn btn-tint" type="submit">Add</button><div class="err" role="alert"></div></form>
        ${cur.extras.map(x => extraRow(x, s)).join("")}
        <div class="bs-more"><button type="button" class="btn btn-ghost btn-sm" data-act="bs-extra" data-k="extra">${icon("plus", 14)}Service charge, tip, tax or discount</button></div>
        <div class="bs-sum">${s.add ? `<div><span>Items</span>${num(s.sub)}</div>` : ""}<div class="t"><span>Total</span>${num(s.total)}</div>${against(s)}</div></div></section>`; };
  const cut = (i, all) => all === 1 ? "" : i.heads * i.w === i.all ? `split ${i.heads} ways` : `${i.w} of ${i.all} shares`;
  function sumBox(s){
    const left = s.rest.items.length, looseX = !left && s.rest.a, booked = inBooks(cur), bar = s.total > 0 ? s.per.filter(x => x.total > 0).map(x => `<i style="--c:${hue(x.p)};width:${(x.total / s.total * 100).toFixed(2)}%"></i>`).join("") : "";
    const person = x => { const on = open.has(x.p.id);
      return `<button type="button" class="bs-r" data-act="bs-open" data-id="${x.p.id}" data-k="r:${x.p.id}" aria-expanded="${on}">${face(x.p)}<span class="grow"><b class="truncate">${esc(x.p.name)}</b><span class="desc-sub">${x.items.length ? plural(x.items.length, "item") : "Nothing yet"}</span></span><b>${num(x.total)}</b>${icon("chevron", 16)}</button>
        <div class="sp-more ${on ? "open" : ""}"><div><ul class="bs-d">${x.items.map(i => `<li><span><span class="truncate">${esc(i.it.name)}</span>${i.heads > 1 ? `<small>${cut(i)}</small>` : ""}</span>${num(i.a)}</li>`).join("")}${x.extras.length ? `<li class="s"><span>Items</span>${num(x.sub)}</li>` : ""}${x.extras.map(e => `<li><span><span class="truncate">${esc(e.x.label)}</span><small>${e.x.how === "even" ? "shared equally" : e.x.how === "some" ? (x.p.id === "me" ? "yours" : "theirs") : x.p.id === "me" ? "by what you had" : "by what they had"}</small></span>${num(e.a)}</li>`).join("")}${!x.items.length && !x.extras.length ? `<li><span class="muted">Tap a name under an item to give it to them.</span></li>` : ""}</ul></div></div>`; };
    const todo = !cur.items.length ? `<p class="bs-chk">${icon("info", 16)}<span>Add the items first.</span></p>` : cur.people.length < 2 ? `<button type="button" class="bs-chk" data-act="bs-to" data-key="person" data-k="todo">${icon("info", 16)}<span>Add who else is splitting it.</span></button>`
      : left ? `<button type="button" class="bs-chk warn" data-act="bs-to" data-key="item" data-k="todo">${icon("info", 16)}<span>${plural(left, "item")} ${left === 1 ? "has" : "have"} nobody yet: ${num(s.rest.a)}.</span></button>` : looseX ? `<p class="bs-chk warn">${icon("info", 16)}<span>${num(s.rest.a)} is for only some people, and nobody is chosen for it.</span></p>` : `<p class="bs-chk pos">${icon("check", 16)}<span>Every item has someone. The shares add up exactly.</span></p>`;
    return `<section class="panel bs-sumr" aria-label="Each one's share"><header class="panel-h"><h2>Each one's share</h2><div class="aside">${num(s.total)}</div></header>
      ${bar ? `<div class="sp-bar" aria-hidden="true">${bar}</div>` : ""}<div class="bs-rs">${s.per.map(person).join("")}</div>${todo}
      <div class="bs-acts"><button type="button" class="btn btn-primary" data-act="bs-share" data-k="share" ${cur.items.length ? "" : "disabled"}>${icon(sends() ? "upload" : "copy", 15)}${sends() ? "Share" : "Copy the split"}</button>${booked ? `<span class="bs-in pos">${icon("check", 16)}In your books</span>` : `<button type="button" class="btn" data-act="bs-book" data-k="book" ${cur.items.length ? "" : "disabled"}>Add to my books</button>`}</div></section>`; }
  const pastBox = () => past.length ? `<section class="panel"><header class="panel-h"><h2>Earlier splits</h2></header><div class="list">${past.map(b => { const s = sums(b);
      return `<div class="li bs-old"><button type="button" class="bs-n" data-act="bs-again" data-id="${b.id}" data-k="p:${b.id}" aria-label="Open ${esc(title(b))}"><span class="grow"><b class="truncate">${esc(title(b))}</b><span class="desc-sub">${fmtDate(b.date, true)} · ${b.people.length === 1 ? "only you" : b.people.length + " people"}${inBooks(b) ? " · in your books" : ""}</span></span><b>${num(s.total)}</b></button><button type="button" class="icon-btn" data-act="bs-del" data-id="${b.id}" aria-label="Delete ${esc(title(b))}" data-label="Delete">${icon("trash", 16)}</button></div>`; }).join("")}</div></section>` : "";
  const inBooks = b => !!(b.tx && S.tx.some(t => t.id === b.tx)) || (b.loans || []).some(id => S.loans.some(l => l.id === id));
  const sends = () => touchOnly() && !!navigator.share;
  function view(){
    if (reading) return `<div class="stack bs" data-mode="read">${readBox()}</div>`;
    if (!busy()) return `<div class="stack bs" data-mode="start">${startBox()}${pastBox()}</div>`;
    const s = sums(cur);
    return `<div class="stack bs" data-mode="bill"><div class="bs-g"><div class="stack">${billBox(s)}${peopleBox()}${itemsBox(s)}</div><div class="bs-side">${sumBox(s)}</div></div>${pastBox()}<p class="fine">Splits are saved on this device only. They are not in a backup or in sync until you add them to your books.</p></div>`; }
  /* A split can always be left: thrown away, or kept for later. With nothing in it there is nothing to keep. */
  const ways = () => { if (!busy() || reading) return ""; const out = (label, cls) => `<button type="button" class="btn ${cls}" data-act="bs-leave" data-k="leave">${label}</button>`;
    return cur.ex ? out("Close the example", "") : !cur.items.length ? out("Cancel", "") : out(cur.kept ? "Delete" : "Discard", "btn-ghost btn-danger") + `<button type="button" class="btn" data-act="bs-keep" data-k="keep" aria-label="Save and close">Save<span class="more"> and close</span></button>`; };
  const action = () => `<span class="bs-way" id="bs-way" data-now="${esc(ways())}">${ways()}</span>`;

  /* Drawn again in place: what was typed, where each row was scrolled to and
     what had the focus all stay as they were. */
  function paint(focus){
    if (!here()) return; const v = $("#view .bs"); if (!v) return render();
    const mode = reading ? "read" : busy() ? "bill" : "start", a = document.activeElement, was = focus || (a && v.contains(a) && a.dataset.k) || "", held = new Map($$("[data-hold]", v).map(i => [i.dataset.k, i.value])), at = new Map($$(".bs-w", v).map(w => [w.dataset.w, w.scrollLeft])), pic = v.querySelector(".att-o[data-ok]");
    /* From one stage to the next the whole page is drawn: a short page and a long one need a title of their own. */
    let n; if (v.dataset.mode !== mode){ render(); n = $("#view .bs"); } else { const t = document.createElement("div"); t.innerHTML = view(); n = t.firstElementChild; }
    $$("[data-hold]", n).forEach(i => { if (held.has(i.dataset.k)) i.value = held.get(i.dataset.k); });
    const np = pic && n.querySelector(`.att-o[data-id="${pic.dataset.id}"]`); if (np) np.replaceWith(pic);
    if (!n.isConnected) v.replaceWith(n); $$(".bs-w", n).forEach(w => { if (at.has(w.dataset.w)) w.scrollLeft = at.get(w.dataset.w); });
    const b = $("#bs-way"), w1 = ways(); if (b && b.dataset.now !== w1){ b.dataset.now = w1; b.innerHTML = w1; }
    /* A name field is not given the focus on a phone unless it had it: that would raise the keyboard. */
    if (was && !(focus && touchOnly() && /^(person|add)$/.test(focus) && !(a && a.tagName === "INPUT"))){ const el = $$("[data-k]", n).find(x => x.dataset.k === was) || $$("[data-k]", n).find(x => x.dataset.k === was.replace(/[-+]$/, "")); if (el) el.focus({ preventScroll: true }); }
    settle(); }
  /* A row of names that runs on past the edge fades there, so it does not look like the end of it. */
  const edge = rowEdge;
  function settle(){ const v = $("#view .bs"); if (!v) return; $$(".bs-w", v).forEach(edge); Files.fill(v); }
  document.addEventListener("scroll", ev => { const w = ev.target; if (w.classList && w.classList.contains("bs-w")) edge(w); }, { capture: true, passive: true });
  addEventListener("resize", () => { if (here()) $$("#view .bs-w").forEach(edge); });
  addEventListener("storage", ev => { if (ev.key === KEY){ load(); paint(); } });
  const done = focus => { save(); paint(focus); };
  /* Anything that takes work away says so, and can be taken back. */
  function gone(label, fn, focus){ const was = JSON.stringify({ cur, past, typing }); fn(); done(focus);
    toast(label, { undo(){ const w = JSON.parse(was); cur = w.cur; past = w.past; typing = w.typing; done(); } }); }

  /* ---- what each press does ---- */
  const itemOfBill = id => cur.items.find(i => i.id === id), extraOfBill = id => cur.extras.find(i => i.id === id);
  function addPeople(text){ const names = String(text || "").split(/[,;\n]+/).map(n => n.trim().replace(/\s+/g, " ").slice(0, 30)).filter(Boolean); let n = 0, dup = "";
    names.forEach(name => { if (cur.people.some(p => p.name.toLowerCase() === name.toLowerCase())){ dup = name; return; } if (cur.people.length >= 30) return;
      const used = new Set(cur.people.map(p => p.c || 0)); let c = 0; while (used.has(c) && c < 40) c++; cur.people.push({ id: uid("p"), name, c }); n++; });
    if (!n && dup) toast(dup + " is already there."); return n; }
  function take(r){ cur.items = r.items.map(i => ({ id: uid("i"), name: i.name, n: i.n, a: i.a, who: {} })); cur.extras = r.extras.map(x => ({ id: uid("x"), kind: x.kind, label: x.label || KIND[x.kind], a: x.a, pct: 0, how: x.kind === "other" ? "even" : "order", who: {} }));
    cur.total = r.total || 0; if (!cur.named) cur.name = r.name || ""; if (r.date) cur.date = r.date; cur.tx = ""; cur.loans = []; delete cur.ex; typing = true; }
  const readSay = r => plural(r.items.length, "item") + " read. " + (r.fits ? `They add up to the receipt's ${r.total ? "total" : "subtotal"}.` : r.total ? "They do not add up to the receipt's total yet, so check the amounts." : "The total is added up from them.");
  async function photo(file){
    if (!file || reading) return;
    const job = reading = { say: "Opening the photo…", pct: 0 }; paint("stop");
    const say = (t, p) => { if (reading !== job) return; job.say = t; job.pct = p; const v = $("#view .bs-start"); if (!v) return; const h = v.querySelector(".bs-say"), m = v.querySelector(".bs-pct"); if (h && h.textContent !== t) h.textContent = t; if (m){ m.firstElementChild.style.width = Math.round(p * 100) + "%"; m.setAttribute("aria-valuenow", Math.round(p * 100)); } };
    try{ const r = await Reader.read(file, say); if (reading !== job) return; let pic = null; try{ pic = await Files.keep(file); }catch(e){} if (reading !== job) return;
      reading = null; if (pic) cur.photo = pic;
      if (r.items.length){ take(r); done("person"); toast(readSay(r), { ms: 6000, ...(r.fits ? {} : { tone: "neg" }) }); }
      else { typing = true; done("add"); toast("No prices could be read from that photo. A flat, well lit one taken straight on works best. The items can also be typed in here.", { ms: 8000, tone: "neg" }); } }
    catch(e){ if (reading !== job) return; reading = null; paint("photo"); toast(e && e.said ? e.message : "That photo could not be read. Paste the text or type the items in.", { ms: 7000, tone: "neg" }); } }
  /* Reading again replaces the items, so it asks first if there are some. */
  const replacing = (yes, what) => cur.items.length ? confirmDialog({ title: "Replace the items?", text: "The items and charges here now are replaced by what " + what + " says. The people stay.", action: "Replace them", danger: true }, yes) : yes();
  const fresh = () => { cur = blank(); typing = false; open.clear(); };
  function put(){ if (cur.items.length && !cur.ex) cur.kept = true, past = [cur, ...past.filter(b => b.id !== cur.id)].slice(0, MOST); }
  function example(){ const id = () => uid("i"), ana = uid("p"), ben = uid("p"), all = { me: 1, [ana]: 1, [ben]: 1 };
    cur = { ...blank(), name: "Kanto Grill", ex: true, people: [{ id: "me", name: "You", c: 0 }, { id: ana, name: "Ana", c: 1 }, { id: ben, name: "Ben", c: 2 }], total: 145750,
      items: [{ id: id(), name: "Chicken inasal", n: 2, a: 37800, who: { me: 1, [ben]: 1 } }, { id: id(), name: "Pancit canton", n: 1, a: 28500, who: { ...all } }, { id: id(), name: "Garlic rice", n: 3, a: 13500, who: { ...all } }, { id: id(), name: "Grilled squid", n: 1, a: 34700, who: { [ana]: 1 } }, { id: id(), name: "Iced tea pitcher", n: 1, a: 18000, who: {} }],
      extras: [{ id: uid("x"), kind: "service", label: KIND.service, a: 13250, pct: 0, how: "order", who: {} }] }; typing = true; }
  /* The split in words, for a message. */
  function text(b){ const s = sums(b), list = x => x.items.map(i => i.it.name + (i.w > 1 && i.heads > 1 ? " ×" + i.w : "")).join(", ");
    return [title(b) + ", " + fmtDate(b.date, true), "Total " + money(s.total), "", ...s.per.filter(x => x.total || x.items.length).map(x => (x.p.id === "me" ? "Me" : x.p.name) + ": " + money(x.total) + (x.items.length ? "\n   " + list(x) : "")), ...(s.rest.a ? ["Not split yet: " + money(s.rest.a)] : []), ...(b.extras.length ? ["", b.extras.map(x => x.label + " " + money(extraOf(x, s.sub)) + ", " + (x.how === "some" ? "only some" : x.how === "even" ? "shared equally" : "shared by what each had")).join("\n")] : [])].join("\n"); }
  const toRow = q => { const el = $(q); if (el) el.scrollIntoView({ block: "center", behavior: reduceMotion() ? "auto" : "smooth" }); return el; };
  const step = (el, by) => { const it = itemOfBill(el.dataset.id), k = el.dataset.key; if (!it) return; const v = Math.max(0, Math.min(99, (it.who[k] || 0) + by)); if (v) it.who[k] = v; else delete it.who[k]; done(); };
  const acts = {
    "bs-photo": () => replacing(() => $("#bs-file").click(), "the photo"),
    "bs-stop": () => { reading = null; Reader.stop(); paint("photo"); },
    "bs-paste": () => openDialog(`<form data-form="bs-paste">${head("Paste the receipt's text")}<div class="dlg-b"><p class="muted">On a phone, press and hold the words in a photo, choose Select all, then Copy. Google Lens does the same. Prices can be beside the items or below them.</p>${field("Text", `<textarea class="input" name="text" rows="9" placeholder="Iced tea 80.00&#10;Pizza 340.00&#10;Total 420.00" autofocus></textarea>`, { full: true })}<div class="err" role="alert"></div></div>${foot("Read it")}</form>`),
    "bs-type": () => { typing = true; paint("add"); },
    "bs-example": () => { example(); done("person"); window.scrollTo(0, 0); },
    "bs-auto": () => gone("The total is added up from the items.", () => { cur.total = 0; }, "extra"),
    "bs-keep": () => { gone(title(cur) + " is kept under Earlier splits.", () => { put(); fresh(); }, "photo"); window.scrollTo(0, 0); },
    "bs-leave": () => { const none = bare(cur), what = cur.ex ? "Example closed." : !cur.items.length ? "Cancelled." : title(cur) + (cur.kept ? " deleted." : " discarded.") + (inBooks(cur) ? " What was added to your books stays." : "");
      if (none){ fresh(); done("photo"); } else gone(what, fresh, "photo"); window.scrollTo(0, 0); },
    "bs-again": el => { const b = past.find(x => x.id === el.dataset.id); if (!b) return; put(); past = past.filter(x => x.id !== b.id); cur = b; cur.kept = true; typing = true; open.clear(); done(); window.scrollTo(0, 0); },
    "bs-del": el => { const b = past.find(x => x.id === el.dataset.id); if (!b) return; gone(title(b) + " deleted." + (inBooks(b) ? " What was added to your books stays." : ""), () => { past = past.filter(x => x.id !== b.id); }); },
    "bs-known": el => { addPeople(el.dataset.key); done("person"); },
    "bs-drop": el => { const id = el.dataset.id, p = cur.people.find(x => x.id === id); if (!p || id === "me") return; const had = [...cur.items, ...cur.extras].some(i => i.who[id]), go = () => { cur.people = cur.people.filter(x => x !== p); [...cur.items, ...cur.extras].forEach(i => { delete i.who[id]; }); open.delete(id); }; if (had) gone(p.name + " removed.", go, "person"); else { go(); done("person"); } },
    "bs-who": el => { const it = itemOfBill(el.dataset.id), k = el.dataset.key; if (!it) return; if (it.who[k]) delete it.who[k]; else it.who[k] = 1; done(); },
    "bs-less": el => step(el, -1), "bs-plus": el => step(el, 1),
    "bs-all": el => { const it = itemOfBill(el.dataset.id); if (!it) return; const every = cur.people.every(p => it.who[p.id]); it.who = every ? {} : Object.fromEntries(cur.people.map(p => [p.id, it.who[p.id] || 1])); done(); },
    "bs-even": () => { const some = cur.items.some(i => Object.keys(i.who).length), go = () => cur.items.forEach(it => { it.who = Object.fromEntries(cur.people.map(p => [p.id, 1])); }); if (some) gone("Everyone has an equal part of everything.", go, "share"); else { go(); done("share"); } },
    "bs-open": el => { const id = el.dataset.id, on = !open.has(id); on ? open.add(id) : open.delete(id); el.setAttribute("aria-expanded", String(on)); el.nextElementSibling.classList.toggle("open", on); },
    "bs-to": el => { if (el.dataset.key === "person"){ const i = $('#view [data-k="person"]'); if (i) i.focus(); return; } const it = cur.items.find(i => !cur.people.some(p => i.who[p.id])), r = it && toRow(`#view [data-item="${it.id}"]`); if (r){ const b = r.querySelector(".bs-c"); if (b) b.focus({ preventScroll: true }); } },
    "bs-item": el => { const it = itemOfBill(el.dataset.id); if (!it) return; openDialog(`<form data-form="bs-item" data-id="${it.id}">${head("Edit item")}<div class="dlg-b">${amountBox(fromCents(it.a), { label: "Price for all" })}<div class="fields">${field("Item", `<input class="input" name="name" value="${esc(it.name)}" autocomplete="off" maxlength="60" required>`)}${field("How many", `<input class="input" name="n" inputmode="numeric" value="${it.n}" autocomplete="off" maxlength="2">`)}</div><div class="err" role="alert"></div></div>${foot("Save", `<button type="button" class="btn btn-ghost btn-danger" data-act="bs-out" data-id="${it.id}">${icon("trash", 14)}Remove</button>`)}</form>`); },
    "bs-out": el => { const id = el.dataset.id, x = itemOfBill(id) || extraOfBill(id); closeDialog(); if (x) gone((x.name || x.label) + " removed.", () => { cur.items = cur.items.filter(i => i !== x); cur.extras = cur.extras.filter(i => i !== x); typing = true; }); },
    "bs-extra": el => { const x = extraOfBill(el.dataset.id) || { id: "", kind: "service", label: "", a: 0, pct: 0, how: "order", who: {} };
      openDialog(`<form data-form="bs-extra" data-id="${x.id}">${head(x.id ? "Edit " + esc(x.label.toLowerCase()) : "Add to the bill")}<div class="dlg-b"><div class="fields">
        ${field("What", `<select class="input" name="kind" autofocus>${options(Object.entries(KIND), x.kind)}</select>`)}${field("Amount, or a % of the items", `<input class="input" name="v" inputmode="text" value="${x.pct ? x.pct + "%" : x.a ? fromCents(x.a) : ""}" placeholder="150.00 or 10%" autocomplete="off">`)}
        <div class="field full"><span>Shared</span><div class="seg" role="radiogroup" aria-label="How it is shared">${Object.entries(HOW).map(([k, l]) => `<label><input type="radio" name="how" value="${k}" ${x.how === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div><small class="how-order">Whoever ordered more pays more of it.</small><small class="how-even">The same for each person.</small><small class="how-some">For a senior or PWD discount, or a fee that is one person's.</small></div>
        <div class="field full how-some"><span>Whose</span><div class="bs-w wrap">${cur.people.map(p => `<label class="bs-c"><input type="checkbox" name="who" value="${p.id}" ${x.who[p.id] ? "checked" : ""}>${icon("check", 15)}${esc(p.name)}</label>`).join("")}</div></div></div>
        <div class="err" role="alert"></div></div>${foot(x.id ? "Save" : "Add", x.id ? `<button type="button" class="btn btn-ghost btn-danger" data-act="bs-out" data-id="${x.id}">${icon("trash", 14)}Remove</button>` : "")}</form>`); },
    "bs-share": async () => { const t = text(cur); if (sends()){ try{ await navigator.share({ text: t }); return; }catch(e){ if (e && e.name === "AbortError") return; } }
      try{ await navigator.clipboard.writeText(t); toast("Copied. Paste it into a message."); }catch(e){ openDialog(`<form data-form="keys">${head("The split")}<div class="dlg-b"><textarea class="input" rows="12" readonly autofocus aria-label="The split, to copy">${esc(t)}</textarea></div></form>`); } },
    "bs-book": () => { const s = sums(cur); if (s.rest.items.length){ acts["bs-to"]({ dataset: { key: "item" } }); return toast(plural(s.rest.items.length, "item") + (s.rest.items.length === 1 ? " has" : " have") + " nobody yet. Choose who had " + (s.rest.items.length === 1 ? "it" : "them") + " first."); }
      if (s.rest.a) return toast(money(s.rest.a) + " has nobody to pay it yet. Choose who it is for first."); if (!needAccount()) return;
      const me = s.per.find(x => x.p.id === "me"), others = s.per.filter(x => x.p.id !== "me" && x.total > 0), cats = S.categories.filter(c => c.kind === "expense"), g = guessCat(cur.name, "expense") || (catOf("dining") ? "dining" : "") || (cats[0] || {}).id || "";
      openDialog(`<form data-form="bs-book" class="bs-book">${head("Add to your books")}<div class="dlg-b">
        ${others.length ? `<div class="seg" role="radiogroup" aria-label="What you paid"><label><input type="radio" name="paid" value="all" checked><span>I paid the whole bill</span></label><label><input type="radio" name="paid" value="mine"><span>I paid only my share</span></label></div>` : ""}
        <div class="bs-bk"><div class="sw-row"><span class="grow"><b>Your share</b><small>${me.total > 0 ? "Added as an expense" : "Nothing to add: you had none of it"}</small></span><b>${num(me.total)}</b></div>
        ${others.map(x => `<label class="sw-row bs-owe"><span class="grow"><b>${esc(x.p.name)} owes you</b><small>Added as a loan</small></span><b>${num(x.total)}</b><input type="checkbox" class="switch" role="switch" name="owe" value="${x.p.id}" checked aria-label="${esc(x.p.name)} owes you ${esc(money(x.total))}"></label>`).join("")}</div>
        ${others.length ? `<p class="muted bs-owe">Switch off anyone who has already paid you back.</p>` : ""}
        <div class="fields">${field("Category for your share", `<select class="input" name="category">${options(cats.map(c => [c.id, c.name]), g)}</select>`, { full: true })}${field("Paid from", `<select class="input" name="accountId">${accountOptions(firstAccount())}</select>`)}${field("Date", `<input class="input" type="date" name="date" value="${esc(cur.date)}">`)}</div><div class="err" role="alert"></div></div>${foot("Add to my books")}</form>`); }
  };
  /* What the form would take out of the account, for the line that says when that goes below zero. */
  function moves(f){ const s = sums(cur), all = !f.querySelector('[name="paid"][value="mine"]:checked'), owe = new Set($$('[name="owe"]:checked', f).map(i => i.value));
    return s.per.reduce((v, x) => v + (x.p.id === "me" || (all && owe.has(x.p.id)) ? Math.max(0, x.total) : 0), 0); }
  const forms = {
    "bs-person"(fd, form){ if (!String(fd.get("name") || "").trim()) return; const n = addPeople(fd.get("name")); form.querySelector("input").value = ""; if (n) done("person"); },
    "bs-add"(fd, form){ const name = String(fd.get("name") || "").trim(), a = toCents(fd.get("amount")), raw = String(fd.get("n") || "").trim(), n = raw ? parseInt(raw, 10) : 1;
      if (!name && !String(fd.get("amount") || "").trim()) return; if (!name) return fail(form, "Say what the item is."); if (!(a > 0)) return fail(form, "Enter its price."); if (!(n >= 1)) return fail(form, "How many has to be a whole number.");
      form.querySelectorAll("input").forEach(i => { i.value = ""; }); cur.items.push({ id: uid("i"), name, n, a, who: {} }); done("add"); },
    "bs-item"(fd, form){ const it = itemOfBill(form.dataset.id), name = String(fd.get("name") || "").trim(), a = toCents(fd.get("amount")), n = parseInt(fd.get("n"), 10) || 1; if (!it) return closeDialog();
      if (!(a > 0)) return fail(form, "Enter its price."); if (!name) return fail(form, "Say what the item is."); if (n < 1) return fail(form, "How many has to be a whole number.");
      Object.assign(it, { name, a, n }); if (n === 1) Object.keys(it.who).forEach(k => { it.who[k] = 1; }); closeDialog(); done(); },
    "bs-extra"(fd, form){ const old = extraOfBill(form.dataset.id), kind = KIND[fd.get("kind")] ? fd.get("kind") : "other", raw = String(fd.get("v") || "").trim(), pct = /%$/.test(raw) ? parseFloat(raw) : 0, a = pct ? 0 : Math.abs(toCents(raw)), how = HOW[fd.get("how")] ? fd.get("how") : "order", who = Object.fromEntries(fd.getAll("who").map(k => [k, 1]));
      if (!(pct > 0 && pct <= 100) && !(a > 0)) return fail(form, "Enter an amount, or a percentage such as 10%."); if (how === "some" && !Object.keys(who).length) return fail(form, "Choose whose it is.");
      const x = { kind, label: old && old.kind === kind ? old.label : KIND[kind], a, pct, how, who: how === "some" ? who : {} }; if (old) Object.assign(old, x); else cur.extras.push({ id: uid("x"), ...x }); closeDialog(); done(); },
    "bs-paste"(fd, form){ const r = Receipt.parse(String(fd.get("text") || "").split(/\r?\n/).slice(0, 400), today()); if (!r.items.length) return fail(form, "No items with prices were found in that text."); closeDialog(); replacing(() => { take(r); done("person"); toast(readSay(r), { ms: 6000 }); }, "the text"); },
    "bs-book"(fd, form){ const s = sums(cur), me = s.per.find(x => x.p.id === "me"), all = fd.get("paid") === "all", owe = new Set(fd.getAll("owe")), date = fd.get("date") || today(), accountId = String(fd.get("accountId") || ""), category = String(fd.get("category") || ""), now = new Date().toISOString();
      const lent = all ? s.per.filter(x => x.p.id !== "me" && x.total > 0 && owe.has(x.p.id)) : [], mine = me.total > 0; if (!accountId) return fail(form, "Choose an account."); if (!mine && !lent.length) return fail(form, "There is nothing to add: no share of yours, and nobody who owes you.");
      const b = cur, name = title(b), tx = mine ? uid("t") : "", loans = lent.map(x => ({ id: uid("l"), x })); closeDialog(); b.tx = tx; b.loans = loans.map(l => l.id); save();
      commit((mine ? "Your share of " + name + " added" : name + " added") + (loans.length ? ", and " + plural(loans.length, "loan") : ""), d => { d.settings.lastAccount = accountId;
        if (mine){ const e = { id: tx, created: now, kind: "expense", amount: me.total, date, desc: name, note: s.per.length > 1 ? "My share of " + money(s.total) + ", split " + s.per.length + " ways" : "", category, accountId, toAccountId: "" }; if (b.photo) e.files = [b.photo]; d.tx.push(e); }
        loans.forEach(({ id, x }) => { d.loans.push({ id, dir: "lent", person: x.p.name, principal: x.total, date, due: "", note: "Share of " + name, accountId, interest: null });
          d.tx.push({ id: uid("t"), created: now, kind: "lend", amount: x.total, date, desc: "", note: "", category: "", accountId, toAccountId: "", loanId: id }); }); }); }
  };
  function change(el){ const k = el.dataset.key, v = el.value.trim();
    if (k === "total"){ const a = v ? toCents(v) : 0, s = sums(cur); if (v && !(a > 0)){ toast("The total is an amount above zero, or empty to add it up from the items.", { tone: "neg" }); el.value = totalSaid(s); return; } cur.total = a === s.total ? 0 : a; }
    else if (k === "date") cur.date = v || today(); else { cur.name = v; cur.named = !!v; }
    /* The page is drawn again once the focus has moved on, so it lands where it was going. */
    save(); setTimeout(() => paint(), 0); }
  return { view, action, settle, photo, change, moves, acts, forms, sums, share, text, load: () => { load(); paint(); },
    files: () => [cur, ...past].map(b => b.photo).filter(Boolean),
    /* For undoing Erase: all the splits as they stand, and putting them back. One begun since then is kept, under Earlier splits. */
    copy: () => ({ cur: JSON.stringify(cur), past: JSON.stringify(past) }),
    restore(c){ const since = (bare(cur) ? [] : [cur]).concat(past); cur = JSON.parse(c.cur); past = since.concat(JSON.parse(c.past)).slice(0, MOST); typing = false; open.clear(); save(); },
    erase(){ cur = blank(); past = []; typing = false; open.clear(); save(); } };
})();
