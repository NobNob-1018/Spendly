/* ---------- the bill splitter ------------------------------------------------
   Up to three bills, the people splitting them, and who had what. The split in
   hand is kept here as it is filled in, on this device only. Saved as a record
   it is in the books (S.splits), so in a backup and in sync, but it moves no
   money. Adding it to the books as entries and loans is a separate step.
   A split is its first bill; a second and a third are in its `more`. */
const Splitter = (() => {
  const KEY = "opus.generated.split", MOST = 20, BILLS = 3, SHOWN = 8;
  const KIND = { service: "Service charge", tax: "Tax", tip: "Tip", discount: "Discount", other: "Delivery or other" };
  const HOW = { order: "By order", even: "Equally", some: "Only some" };
  const blank = () => ({ id: uid("s"), name: "", date: today(), photo: null, people: [{ id: "me", name: "You", c: 0 }], items: [], extras: [], total: 0, tx: "", loans: [] });
  const newBill = date => ({ id: uid("b"), name: "", date, photo: null, items: [], extras: [], total: 0 });
  /* A split as it was stored, or as a backup or another device gave it: whatever is not what it should be is left out. */
  const okId = v => typeof v === "string" && /^[\w-]{1,60}$/.test(v), rows = v => (Array.isArray(v) ? v : []).filter(r => r && typeof r === "object" && okId(r.id)), whole = v => Math.round(Number(v)) || 0;
  const whoOf = w => Object.fromEntries(Object.entries(w && typeof w === "object" ? w : {}).filter(([k, v]) => okId(k) && v > 0).sort(([p], [q]) => p < q ? -1 : 1).map(([k, v]) => [k, Math.min(99, whole(v)) || 1]));
  const soundBill = b => ({ ...b, name: String(b.name || ""), date: /^\d{4}-\d\d-\d\d$/.test(b.date) ? b.date : today(), photo: b.photo && okId(b.photo.id) ? b.photo : null, total: Math.max(0, whole(b.total)),
    items: rows(b.items).map(i => ({ id: i.id, name: String(i.name || ""), n: Math.max(1, whole(i.n)), a: whole(i.a), who: whoOf(i.who) })),
    extras: rows(b.extras).map(x => ({ id: x.id, kind: KIND[x.kind] ? x.kind : "other", label: String(x.label || KIND[x.kind] || KIND.other), a: whole(x.a), pct: x.pct > 0 ? Number(x.pct) : 0, how: HOW[x.how] ? x.how : "order", who: whoOf(x.who) })) });
  function sound(b){ if (!b || typeof b !== "object" || !okId(b.id) || !Array.isArray(b.items) || !Array.isArray(b.extras)) return null;
    const people = rows(b.people).map(p => ({ id: p.id, name: String(p.name || "?"), c: Math.abs(whole(p.c)) })); if (!people.some(p => p.id === "me")) return null;
    const { u, more, ...own } = b, extra = rows(more).slice(0, BILLS - 1).map(soundBill); return { ...blank(), ...soundBill(own), people, ...(extra.length ? { more: extra } : {}) }; }
  let cur, past, typing = false, reading = null, open = new Set(), at = 0, allOld = false;
  const billsOf = b => [b, ...(b.more || [])], now = () => billsOf(cur)[at] || cur, itemsOf = b => billsOf(b).flatMap(x => x.items), linesOf = b => billsOf(b).flatMap(x => [...x.items, ...x.extras]);
  const photos = list => (list || []).flatMap(b => b ? billsOf(b) : []).map(b => b.photo).filter(Boolean);
  function load(){ let d = null; try{ d = JSON.parse(localStorage.getItem(KEY)); }catch(e){} cur = sound(d && d.cur) || blank(); past = ((d && d.past) || []).map(sound).filter(Boolean); typing = false; at = Math.min(at, billsOf(cur).length - 1); }
  const none = b => !b.items.length && !b.extras.length && !b.photo && !b.name && !b.total, bare = b => none(b) && b.people.length < 2 && !b.more;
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
  function sumBill(P, b, turn){
    const sub = b.items.reduce((s, i) => s + i.a, 0), per = P.map(p => ({ p, items: [], extras: [], sub: 0, total: 0 })), rest = { items: [], a: 0 }, lines = [];
    let loose = 0; b.items.forEach((it, k) => { const w = P.map(p => it.who[p.id] || 0), all = w.reduce((x, y) => x + y, 0);
      if (!all){ rest.items.push(it); loose += it.a; lines.push({ it, a: it.a, parts: [], rest: it.a }); return; }
      const heads = w.filter(Boolean).length, got = share(it.a, w, k + turn); lines.push({ it, a: it.a, parts: got, rest: 0 }); got.forEach((a, i) => { if (w[i]){ per[i].items.push({ it, a, w: w[i], all, heads }); per[i].sub += a; } }); });
    /* A charge follows what each had. The part that belongs to items nobody has yet waits with them. */
    rest.a = loose; let add = 0;
    b.extras.forEach((x, k) => { const a = extraOf(x, sub); add += a; let w = null;
      if (x.how === "some"){ w = P.map(p => x.who[p.id] ? 1 : 0); if (!w.some(Boolean)){ rest.a += a; lines.push({ x, a, parts: [], rest: a }); return; } }
      else if (x.how === "even" || !sub) w = P.map(() => 1); else w = per.map(p => p.sub).concat(loose);
      const got = share(a, w, k + turn); lines.push({ x, a, parts: got.slice(0, P.length), rest: got[P.length] || 0 });
      got.forEach((v, i) => { if (i >= P.length) rest.a += v; else if (w[i]){ per[i].extras.push({ x, a: v }); per[i].total += v; } }); });
    per.forEach(p => { p.total += p.sub; });
    return { b, sub, add, total: sub + add, per, rest, lines }; }
  /* Each bill is worked out on its own, so its charges follow only its own items. Then they are added up. */
  function sums(b){
    let turn = 0; const all = billsOf(b).map(x => { const r = sumBill(b.people, x, turn); turn += x.items.length; return r; }), add = f => all.reduce((v, r) => v + f(r), 0);
    return { sub: add(r => r.sub), add: add(r => r.add), total: add(r => r.total), bills: all, rest: { items: all.flatMap(r => r.rest.items), a: add(r => r.rest.a) },
      per: b.people.map((p, i) => ({ p, items: all.flatMap(r => r.per[i].items), extras: all.flatMap(r => r.per[i].extras), sub: add(r => r.per[i].sub), total: add(r => r.per[i].total) })) }; }

  /* ---- drawing it ---- */
  const num = (v, o) => `<span class="num">${money(v, o)}</span>`, hue = p => PALETTE[(p.c || 0) % PALETTE.length], face = p => `<span class="glyph" style="--c:${hue(p)}" aria-hidden="true">${esc((p.name.trim()[0] || "?").toUpperCase())}</span>`;
  const title = b => { const n = [...new Set(billsOf(b).map(x => x.name.trim()).filter(Boolean))]; return (n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n[n.length - 1] : n[0] || "Shared bill").slice(0, 120); };
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s"), here = () => ui.route === "budgets" && ui.budTab === "splitter", many = () => billsOf(cur).length > 1, billName = (b, k) => b.name.trim() || "Bill " + (k + 1);
  const busy = () => !!(itemsOf(cur).length || cur.more || typing);
  /* The record of a split has the split's own id. It is the same while nothing in it has changed since. */
  const recordOf = b => (S.splits || []).find(r => r.id === b.id), sig = b => JSON.stringify([b.people, ...billsOf(b).map(x => [x.name, x.date, x.photo && x.photo.id, x.items, x.extras, x.total])]);
  const kept = b => { const r = sound(recordOf(b)); return !!r && sig(r) === sig(sound(b)); };
  const howText = (x, b) => x.how === "some" ? (b.people.filter(p => x.who[p.id]).map(p => esc(p.name)).join(", ") || "Not accounted for") + (Object.values(x.who).some(Boolean) ? " only" : "") : x.how === "even" ? "Shared equally" : "Shared by what each had";

  /* Who had what. On anything wider than a phone, pressing an item opens it to
     show everyone, to tick who had it. On a phone one person is picked in a bar
     that stays by the thumb, and pressing an item gives it to them or takes it
     back. For an item bought more than once, − and + say how many they had. */
  let sel = "me";
  const picked = () => cur.people.length > 1 && (sel === "*" || cur.people.some(p => p.id === sel)) ? sel : "me";
  /* The first of a name is enough beside its circle. Of two people who share it, the last of it tells them apart. */
  const short = p => { const w = q => q.name.trim().split(/\s+/), [a, ...b] = w(p); return b.length && cur.people.filter(q => w(q)[0] === a).length > 1 ? b[b.length - 1] : a; };
  const tick = on => `<span class="bs-tk">${on ? icon("check", 15) : ""}</span>`;
  const steps = (it, p, k) => `<span class="bs-st" role="group" aria-label="How many ${esc(p.name)} had"><button type="button" data-act="bs-less" data-id="${it.id}" data-key="${p.id}" data-k="${k}-" aria-label="One fewer for ${esc(p.name)}">−</button><b>${it.who[p.id]}</b><button type="button" data-act="bs-plus" data-id="${it.id}" data-key="${p.id}" data-k="${k}+" aria-label="One more for ${esc(p.name)}">+</button></span>`;
  function pickRow(it){
    const P = cur.people, to = picked(), all = to === "*", w = P.map(p => it.who[p.id] || 0), heads = w.filter(Boolean).length, same = w.every(x => !x || x === Math.max(...w)), n = it.who[to] || 0, on = all ? heads === P.length : !!n, p = P.find(x => x.id === to), k = `${it.id}:${to}`;
    const who = !heads ? `<span class="warn">Not accounted for</span>` : heads === P.length && same && heads > 1 ? "Everyone" : P.filter((x, i) => w[i]).map(x => esc(short(x)) + (same ? "" : " " + it.who[x.id])).join(", ");
    return `<div class="bs-i pk ${on ? "on" : ""} ${it.n > 1 ? "lots" : ""}" data-item="${it.id}"><button type="button" class="bs-pk" data-act="${all ? "bs-all" : "bs-who"}" data-id="${it.id}" data-key="${to}" data-k="${k}" aria-pressed="${on}">${tick(on)}<span class="grow"><b><span class="truncate">${esc(it.name)}</span>${it.n > 1 ? `<i>×${it.n}</i>` : ""}</b><small class="truncate">${who}</small></span><span class="sr">for ${all ? "everyone" : esc(p.name)}</span></button>
      <button type="button" class="bs-pr" data-act="bs-item" data-id="${it.id}" data-k="n:${it.id}" aria-label="Edit ${esc(it.name)}, ${esc(money(it.a))}"><b>${num(it.a)}</b>${icon("chevron", 14)}</button>${n && it.n > 1 ? steps(it, p, k) : ""}</div>`; }
  /* On anything wider: a line for each item, with who had it so far. The whole
     line opens it, to show everyone. */
  function lineRow(it){
    const P = cur.people, had = P.filter(p => it.who[p.id]), n = had.length, same = had.every(p => it.who[p.id] === it.who[had[0].id]), most = n > 5 ? 4 : 5, on = open.has(it.id);
    const who = !n ? `<span class="warn">Not accounted for</span>` : n > 1 && n === P.length && same ? "Everyone" : had.slice(0, most).map(p => esc(short(p)) + (same ? "" : " " + it.who[p.id])).join(", ") + (n > most ? ` and ${n - most} more` : "");
    const each = it.n > 1 ? it.n + " × " + num(Math.round(it.a / it.n)) : n > 1 && same ? num(Math.round(it.a / n)) + " each" : "";
    return `<div class="bs-i ln ${on ? "open" : ""}" data-item="${it.id}"><button type="button" class="bs-o" data-act="bs-line" data-id="${it.id}" data-k="o:${it.id}" aria-expanded="${on}"><span class="grow"><b>${esc(it.name)}</b><small>${who}</small></span><span class="bs-am"><b>${num(it.a)}</b>${each ? `<small>${each}</small>` : ""}</span>${icon("chevron", 16)}</button><div class="sp-more ${on ? "open" : ""}"><div>${on ? everyone(it) : ""}</div></div></div>`; }
  function everyone(it){
    const P = cur.people, had = P.filter(p => it.who[p.id]), parts = had.reduce((a, p) => a + it.who[p.id], 0), all = had.length === P.length, lots = it.n > 1 || had.some(p => it.who[p.id] > 1), btn = (act, on, k, key, said) => `<button type="button" class="bs-pk" data-act="${act}" data-id="${it.id}" data-key="${key}" data-k="${k}" aria-pressed="${on}">${tick(on)}${said}</button>`;
    return `<div class="bs-ev ${P.length > 8 && !lots ? "many" : ""}" role="group" aria-label="Who had ${esc(it.name)}">${P.length > 1 ? `<div class="bs-pn all ${all ? "on" : ""}">${btn("bs-all", all, "e:" + it.id, "*", "<span>Everyone</span>")}</div>` : ""}${P.map(p => { const on = !!it.who[p.id], k = `q:${it.id}:${p.id}`; return `<div class="bs-pn ${on ? "on" : ""}">${btn("bs-who", on, k, p.id, face(p) + `<span class="truncate">${esc(p.name)}</span>`)}${on && lots ? steps(it, p, k) : ""}</div>`; }).join("")}
      <div class="bs-ef">${P.length < 2 ? `<button type="button" class="btn btn-ghost btn-sm" data-act="bs-to" data-key="person" data-k="more:${it.id}">${icon("plus", 14)}Add who else is splitting it</button>` : `<span>${lots && parts ? `${plural(parts, "share")} of ${num(Math.round(it.a / parts))}` : ""}</span>`}<button type="button" class="btn btn-ghost btn-sm" data-act="bs-item" data-id="${it.id}" data-k="n:${it.id}">Edit item</button></div></div>`; }
  /* Opens or closes a line in place. It is filled in as it opens. */
  function line(r, on, now){ const id = r.dataset.item, m = r.lastElementChild; on ? open.add(id) : open.delete(id); if (now) m.style.transition = "none"; m.offsetHeight; r.classList.toggle("open", on); r.firstElementChild.setAttribute("aria-expanded", String(on)); m.classList.toggle("open", on); if (now){ m.offsetHeight; m.style.transition = ""; } }
  function pickBar(s){ if (cur.people.length < 2) return ""; const to = picked(), x = s.per.find(q => q.p.id === to), one = (id, pic, name, label) => `<button type="button" data-act="bs-pick" data-key="${id}" data-k="d:${id}" aria-pressed="${id === to}" aria-label="${esc(label)}">${pic}<span class="truncate">${esc(name)}</span></button>`;
    return `<div class="bs-dk" role="group" aria-label="Whose items"><p>Tap what <b>${x ? x.p.id === "me" ? "you" : esc(short(x.p)) : "everyone"}</b> ${x ? "had · " + num(x.total) + " so far" : "shared"}</p><div class="bs-dw" data-w="dock">${one("*", `<span class="glyph k" aria-hidden="true">All</span>`, "Shared", "Everyone")}${cur.people.map(p => one(p.id, face(p), short(p), p.name)).join("")}</div></div>`; }
  const extraRow = (x, s) => `<div class="bs-i x"><button type="button" class="bs-n" data-act="bs-extra" data-id="${x.id}" data-k="n:${x.id}" aria-label="Edit ${esc(x.label)}"><span class="grow"><b class="truncate">${esc(x.label)}${x.pct ? " " + x.pct + "%" : ""}</b><span class="desc-sub">${howText(x, cur)}</span></span><b>${num(extraOf(x, s.sub))}</b></button></div>`;
  /* The bill's own total is 0 while it is the sum of its items: it is kept only when the receipt, or you, said another. */
  function against(s){ const said = s.b.total; if (!said) return ""; const d = s.total - said;
    return d ? `<div class="bs-off"><p class="bs-chk warn">${icon("info", 16)}<span>${num(Math.abs(d))} ${d > 0 ? "more" : "less"} than the ${num(said)} on the receipt. Check the amounts.</span></p>${s.total > 0 ? `<button type="button" class="btn btn-sm" data-act="bs-auto" data-k="auto">Use the items' total</button>` : ""}</div>` : `<p class="bs-chk pos">${icon("check", 16)}<span>The same as the total on the receipt.</span></p>`; }

  const readBox = () => `<section class="panel bs-start" aria-live="polite"><div class="empty">${icon("bills", 26)}<h3 class="bs-say">${esc(reading.say)}</h3><p>The photo stays on this device.</p><div class="meter pos bs-pct" role="progressbar" aria-label="Reading the receipt" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.round(reading.pct * 100)}%"></i></div><button type="button" class="btn" data-act="bs-stop" data-k="stop">Cancel</button></div></section>`;
  const startBox = () => `<section class="panel bs-start"><div class="empty">${icon("bills", 26)}<h3>Start with the receipt</h3><p>Read it from a photo, paste its text, or type the items in. Then add who was there and tap who had what.</p>
      <div class="empty-acts"><button type="button" class="btn btn-primary" data-act="bs-photo" data-k="photo">${icon("camera", 16)}Read a photo</button><button type="button" class="btn" data-act="bs-paste" data-k="paste">${icon("copy", 15)}Paste text</button><button type="button" class="btn" data-act="bs-type" data-k="type">${icon("edit", 15)}Type it in</button></div>
      <button type="button" class="btn btn-ghost btn-sm" data-act="bs-example" data-k="example">Try it with an example</button></div></section>
    <p class="fine">Photos are read on this device and are never sent anywhere. The first one fetches a text reader, about 15 MB, and keeps it.</p>`;

  const totalSaid = s => s.b.total ? fromCents(s.b.total) : s.total > 0 ? fromCents(s.total) : "";
  /* One bill is shown at a time; the people are the same on all of them. */
  const billBox = s => { const b = s.b, all = billsOf(cur); return `<section class="panel bs-bill"><header class="panel-h"><h2>${many() ? "The bills" : "The bill"}</h2><div class="aside">${b.items.length ? "" : `<button type="button" class="btn btn-sm" data-act="bs-paste" data-k="paste">${icon("copy", 14)}Paste text</button>`}<button type="button" class="btn btn-sm" data-act="bs-photo" data-k="photo">${icon("camera", 14)}${b.photo ? "Another photo" : "Read a photo"}</button></div></header>
      ${many() ? `<div class="bs-tabs"><div class="seg" role="group" aria-label="Which bill">${all.map((x, k) => `<button type="button" data-act="bs-bill" data-key="${k}" data-k="b:${k}" aria-pressed="${k === at}"><span class="truncate">${esc(billName(x, k))}</span></button>`).join("")}</div></div>` : ""}
      <div class="panel-b bs-top">${b.photo ? `<button type="button" class="att-o" data-act="file-open" data-id="${esc(b.photo.id)}" aria-label="Open the photo of the receipt"><span>${icon("file", 20)}Photo</span></button>` : ""}
        <div class="fields">${field("Where", `<input class="input" data-change="bs-field" data-key="name" data-k="f:name" value="${esc(b.name)}" placeholder="A place, or what it was for" autocomplete="off" maxlength="60">`, { full: true })}
        ${field("Date", `<input class="input" type="date" data-change="bs-field" data-key="date" data-k="f:date" value="${esc(b.date)}">`)}
        ${field("Total", `<input class="input num" inputmode="decimal" data-change="bs-field" data-key="total" data-k="f:total" value="${totalSaid(s)}" placeholder="0.00" autocomplete="off">`, { help: !b.total ? "Added up from the items." : b.total === s.total ? "Matches the items." : s.total > 0 ? `The items come to ${num(s.total)}.` : "Add the items to check them against it." })}</div></div>
      <div class="bs-more">${all.length < BILLS ? `<button type="button" class="btn btn-ghost btn-sm" data-act="bs-another" data-k="another">${icon("plus", 14)}Add another bill</button><span class="muted">${all.length} of ${BILLS}</span>` : `<span class="muted full">${BILLS} of ${BILLS} bills</span>`}${many() ? `<button type="button" class="btn btn-ghost btn-sm btn-danger" data-act="bs-unbill" data-k="unbill">${icon("trash", 14)}Remove this bill</button>` : ""}</div></section>`; };
  const peopleBox = () => `<section class="panel"><header class="panel-h"><h2>Who is splitting ${many() ? "them" : "it"}?</h2><div class="aside">${plural(cur.people.length, "person").replace("persons", "people")}</div></header>
      <div class="panel-b bs-ppl"><ul class="bs-ps">${cur.people.map(p => `<li>${face(p)}<span class="truncate">${esc(p.name)}</span>${p.id === "me" ? "" : `<button type="button" class="bs-x" data-act="bs-drop" data-id="${p.id}" data-k="x:${p.id}" aria-label="Remove ${esc(p.name)}">${icon("x", 14)}</button>`}</li>`).join("")}</ul>
        <form class="bs-add1" data-form="bs-person"><input class="input" name="name" data-k="person" data-hold placeholder="Add a name" aria-label="Name to add" autocomplete="off" autocapitalize="words" maxlength="80"><button class="btn btn-tint" type="submit">Add</button></form></div></section>`;
  const itemsBox = (s, all) => { const b = s.b, done = b.items.length && b.items.every(it => cur.people.every(p => it.who[p.id]));
    return `<section class="panel bs-items"><header class="panel-h"><h2>Who had what?${many() ? `<small class="truncate">${esc(billName(b, at))}</small>` : ""}</h2><div class="aside">${b.items.length && cur.people.length > 1 ? `<button type="button" class="btn btn-sm" data-act="bs-even" data-k="even" ${done ? "disabled" : ""}>Split Evenly</button>` : ""}</div></header>
      <div class="panel-b flush">${!b.items.length ? "" : phone() ? `<div class="bs-pks">${b.items.map(pickRow).join("")}${pickBar(all)}</div>` : `<p class="bs-hint">${touchOnly() ? "Tap" : "Click"} an item to choose who had it.</p><div class="bs-ls">${b.items.map(lineRow).join("")}</div>`}
        <form class="bs-add" data-form="bs-add"><input class="input" name="name" data-k="add" data-hold placeholder="${b.items.length ? "Another item" : "First item"}" aria-label="Item" autocomplete="off" maxlength="60"><input class="input" name="n" data-k="addn" data-hold inputmode="numeric" placeholder="Qty" aria-label="How many" autocomplete="off" maxlength="2"><input class="input" name="amount" data-k="adda" data-hold inputmode="decimal" placeholder="Price for all" aria-label="Price for all of them" autocomplete="off"><button class="btn btn-tint" type="submit">Add</button><div class="err" role="alert"></div></form>
        ${b.extras.map(x => extraRow(x, s)).join("")}
        <div class="bs-more"><button type="button" class="btn btn-ghost btn-sm" data-act="bs-extra" data-k="extra">${icon("plus", 14)}Service charge, tip, tax or discount</button></div>
        <div class="bs-sum">${s.add ? `<div><span>Items</span>${num(s.sub)}</div>` : ""}<div class="t"><span>${many() ? "Total of this bill" : "Total"}</span>${num(s.total)}</div>${against(s)}</div></div></section>`; };
  /* Who an item was split with, seen from one of them. A line can break after a slash. */
  const withWho = (it, id) => cur.people.filter(p => p.id !== id && it.who[p.id]).map(p => p.id === "me" ? "you" : esc(p.name)).join("/<wbr>");
  const cut = (i, id) => { const w = Object.values(i.it.who).filter(Boolean); return (w.every(v => v === w[0]) ? "" : `${i.w} of ${i.all} shares · `) + "Split with " + withWho(i.it, id); };
  const had = (x, id, k) => x.items.map(i => `<li><span><span class="truncate">${esc(i.it.name)}</span>${i.heads > 1 ? `<small>${cut(i, id)}</small>` : ""}</span>${num(i.a)}</li>`).join("") + (x.extras.length && k < 0 ? `<li class="s"><span>Items</span>${num(x.sub)}</li>` : "")
    + x.extras.map(e => `<li><span><span class="truncate">${esc(e.x.label)}</span><small>${e.x.how === "even" ? "shared equally" : e.x.how === "some" ? (id === "me" ? "yours" : "theirs") : id === "me" ? "by what you had" : "by what they had"}</small></span>${num(e.a)}</li>`).join("");
  function sumBox(s){
    const left = s.rest.items.length, looseX = !left && s.rest.a, booked = inBooks(cur), items = itemsOf(cur).length, bar = s.total > 0 ? s.per.filter(x => x.total > 0).map(x => `<i style="--c:${hue(x.p)};width:${(x.total / s.total * 100).toFixed(2)}%"></i>`).join("") : "";
    const person = x => { const on = open.has(x.p.id);
      return `<button type="button" class="bs-r" data-act="bs-open" data-id="${x.p.id}" data-k="r:${x.p.id}" aria-expanded="${on}">${face(x.p)}<span class="grow"><b class="truncate">${esc(x.p.name)}</b><span class="desc-sub">${x.items.length ? plural(x.items.length, "item") : "Nothing yet"}</span></span><b>${num(x.total)}</b>${icon("chevron", 16)}</button>
        <div class="sp-more ${on ? "open" : ""}"><div><ul class="bs-d">${s.bills.length < 2 ? had(x, x.p.id, -1) : s.bills.map((t, k) => { const m = t.per.find(q => q.p.id === x.p.id); return m.items.length || m.extras.length ? `<li class="s"><span class="truncate">${esc(billName(t.b, k))}</span>${num(m.total)}</li>` + had(m, x.p.id, k) : ""; }).join("")}${!x.items.length && !x.extras.length ? `<li><span class="muted">Choose what ${x.p.id === "me" ? "you" : "they"} had under Who had what?</span></li>` : ""}</ul></div></div>`; };
    /* What each bill came to, and which one is showing. */
    const each = s.bills.length < 2 ? "" : `<div class="bs-bl" role="group" aria-label="What each bill came to">${s.bills.map((t, k) => { const m = t.rest.items.length; return `<button type="button" data-act="bs-bill" data-key="${k}" data-k="s:${k}" aria-pressed="${k === at}"><span class="grow"><b class="truncate">${esc(billName(t.b, k))}</b><small ${m ? 'class="warn"' : ""}>${m ? plural(m, "item") + " not accounted for" : t.b.items.length ? plural(t.b.items.length, "item") : "No items yet"}</small></span>${num(t.total)}</button>`; }).join("")}<p><span>Total of ${s.bills.length} bills</span>${num(s.total)}</p></div>`;
    const todo = !items ? `<p class="bs-chk">${icon("info", 16)}<span>Add the items first.</span></p>` : cur.people.length < 2 ? `<button type="button" class="bs-chk" data-act="bs-to" data-key="person" data-k="todo">${icon("info", 16)}<span>Add who else is splitting it.</span></button>`
      : left ? `<button type="button" class="bs-chk warn" data-act="bs-to" data-key="item" data-k="todo">${icon("info", 16)}<span>${plural(left, "item")} not accounted for: ${num(s.rest.a)}</span></button>` : looseX ? `<p class="bs-chk warn">${icon("info", 16)}<span>${num(s.rest.a)} is for only some people, and nobody is chosen for it.</span></p>` : `<p class="bs-chk pos">${icon("check", 16)}<span>All items accounted for</span></p>`;
    const rec = kept(cur) ? `<span class="bs-in pos">${icon("check", 16)}Saved as a record</span>` : `<button type="button" class="btn" data-act="bs-record" data-k="record" ${items ? "" : "disabled"}>${recordOf(cur) ? "Save the changes" : "Save as record"}</button>`;
    return `<section class="panel bs-sumr" aria-label="Each one's share"><header class="panel-h"><h2>Each one's share</h2><div class="aside">${num(s.total)}</div></header>
      ${bar ? `<div class="sp-bar" aria-hidden="true">${bar}</div>` : ""}${each}<div class="bs-rs">${s.per.map(person).join("")}</div>${todo}
      <div class="bs-acts"><button type="button" class="btn btn-primary" data-act="bs-share" data-k="share" ${items ? "" : "disabled"}>${icon("upload", 15)}Share or export</button>${rec}${booked ? (inStep(cur, s) ? `<span class="bs-in pos">${icon("check", 16)}In your books</span>` : `<span class="bs-in warn">${icon("info", 16)}In your books, as it was before you changed it</span>`) : `<button type="button" class="btn" data-act="bs-book" data-k="book" ${items ? "" : "disabled"}>Add to my books</button>`}</div></section>`; }
  /* Records, and splits closed before there were records, which are on this device only until they are opened and saved. */
  const saved = () => [...(S.splits || []).map(r => ({ b: sound(r), u: r.u || 0 })), ...past.map(b => ({ b, u: 0, old: true }))].filter(x => x.b).sort((p, q) => p.b.date < q.b.date ? 1 : p.b.date > q.b.date ? -1 : q.u - p.u);
  function pastBox(){ const all = saved(), show = allOld ? all : all.slice(0, SHOWN); if (!all.length) return "";
    return `<section class="panel bs-past"><header class="panel-h"><h2>Saved splits</h2><div class="aside">${all.length}</div></header><div class="list">${show.map(({ b, old }) => { const s = sums(b), on = b.id === cur.id && busy(), k = s.bills.length, left = s.rest.items.length;
      return `<div class="li bs-old"><button type="button" class="bs-n" data-act="bs-again" data-id="${b.id}" data-k="p:${b.id}" aria-label="Open ${esc(title(b))}" ${on ? "disabled" : ""}><span class="grow"><b class="truncate">${esc(title(b))}</b><span class="desc-sub">${fmtDate(b.date, true)} · ${b.people.length === 1 ? "only you" : b.people.length + " people"}${k > 1 ? " · " + k + " bills" : ""}${left ? " · " + plural(left, "item") + " not accounted for" : ""}${inBooks(b) ? " · in your books" : ""}${old ? " · on this device only" : ""}${on ? " · open now" : ""}</span></span><b>${num(s.total)}</b></button>${on ? "" : `<button type="button" class="icon-btn" data-act="bs-del" data-id="${b.id}" aria-label="Delete ${esc(title(b))}" data-label="Delete">${icon("trash", 16)}</button>`}</div>`; }).join("")}</div>${all.length > SHOWN ? `<div class="bs-more"><button type="button" class="btn btn-ghost btn-sm" data-act="bs-all-old" data-k="allold" aria-expanded="${allOld}">${allOld ? "Show fewer" : "Show all " + all.length}</button></div>` : ""}</section>`; }
  /* Whether what was added is still what the split comes to, or something in it has changed since. */
  const inStep = (b, s) => s.per.every(x => { const e = x.p.id === "me" ? S.tx.find(t => t.id === b.id + "-me") : S.loans.find(l => l.id === b.id + "-" + x.p.id); return !e || (x.p.id === "me" ? e.amount : e.principal) === x.total; });
  /* What a split adds to the books has the split's id in its own, so any device can tell that it has been added. */
  const inBooks = b => S.tx.some(t => t.id === b.id + "-me" || (b.tx && t.id === b.tx)) || S.loans.some(l => (b.loans || []).includes(l.id) || b.people.some(p => l.id === b.id + "-" + p.id));
  /* On a phone things are shared; on anything wider they are copied or saved, also where the only pointer is a finger. */
  const sends = () => touchOnly() && !!navigator.share && matchMedia("(max-width:820px)").matches;
  function view(){
    if (reading) return `<div class="stack bs" data-mode="read">${readBox()}</div>`;
    if (!busy()) return `<div class="stack bs" data-mode="start">${startBox()}${pastBox()}</div>`;
    const s = sums(cur), t = s.bills[at] || s.bills[0];
    return `<div class="stack bs" data-mode="bill"><div class="bs-g"><div class="stack">${billBox(t)}${peopleBox()}${itemsBox(t, s)}</div><div class="bs-side">${sumBox(s)}</div></div>${pastBox()}<p class="fine">Save as record keeps the split itself, with your records, in a backup and in sync. No balance changes. Add to my books is what makes entries and loans from it.</p></div>`; }
  /* A split can always be left: thrown away, or kept for later. With nothing in it there is nothing to keep. */
  const ways = () => { if (!busy() || reading) return ""; const out = (label, cls) => `<button type="button" class="btn ${cls}" data-act="bs-leave" data-k="leave">${label}</button>`;
    return cur.ex ? out("Close the example", "") : !itemsOf(cur).length ? out("Cancel", "") : out(cur.kept || recordOf(cur) ? "Delete" : "Discard", "btn-ghost btn-danger") + `<button type="button" class="btn" data-act="bs-keep" data-k="keep" aria-label="Save and close">Save<span class="more"> and close</span></button>`; };
  const action = () => `<span class="bs-way" id="bs-way" data-now="${esc(ways())}">${ways()}</span>`;

  /* What was typed and not yet added, for when a change to the books draws the whole page again. */
  function holding(){ const was = new Map($$("#view .bs [data-hold]").map(i => [i.dataset.k, i.value]));
    return focus => { $$("#view .bs [data-hold]").forEach(i => { if (was.has(i.dataset.k)) i.value = was.get(i.dataset.k); }); const el = $$("#view .bs [data-k]").find(x => x.dataset.k === focus); if (el) el.focus({ preventScroll: true }); }; }
  /* Drawn again in place: what was typed, where each row was scrolled to and
     what had the focus all stay as they were. */
  function paint(focus){
    if (!here()) return; const v = $("#view .bs"); if (!v) return render();
    const mode = reading ? "read" : busy() ? "bill" : "start", a = document.activeElement, was = focus || (a && v.contains(a) && a.dataset.k) || "", held = new Map($$("[data-hold]", v).map(i => [i.dataset.k, i.value])), bar = $(".bs-dw", v), left = bar ? bar.scrollLeft : 0, pic = v.querySelector(".att-o[data-ok]");
    /* From one stage to the next the whole page is drawn: a short page and a long one need a title of their own. */
    let n; if (v.dataset.mode !== mode){ render(); n = $("#view .bs"); } else { const t = document.createElement("div"); t.innerHTML = view(); n = t.firstElementChild; }
    $$("[data-hold]", n).forEach(i => { if (held.has(i.dataset.k)) i.value = held.get(i.dataset.k); });
    const np = pic && n.querySelector(`.att-o[data-id="${pic.dataset.id}"]`); if (np) np.replaceWith(pic);
    if (!n.isConnected) v.replaceWith(n); if (left && $(".bs-dw", n)) $(".bs-dw", n).scrollLeft = left;
    const b = $("#bs-way"), w1 = ways(); if (b && b.dataset.now !== w1){ b.dataset.now = w1; b.innerHTML = w1; }
    /* A name field is not given the focus on a phone unless it had it: that would raise the keyboard. */
    if (was && !(focus && touchOnly() && /^(person|add|f:name)$/.test(focus) && !(a && a.tagName === "INPUT"))){ const el = $$("[data-k]", n).find(x => x.dataset.k === was) || $$("[data-k]", n).find(x => x.dataset.k === was.replace(/[-+]$/, "")); if (el) el.focus({ preventScroll: true }); }
    settle(); }
  /* People that run on past the edge of the bar fade there, so it does not look like the end of them. */
  const edge = () => { const w = $("#view .bs-dw"); if (w) rowEdge(w); };
  function settle(){ const v = $("#view .bs"); if (!v) return; edge(); stuckHeads(); Files.fill(v); }
  document.addEventListener("scroll", ev => { const w = ev.target; if (w.classList && w.classList.contains("bs-dw")) edge(); }, { capture: true, passive: true });
  addEventListener("resize", () => { if (here()) edge(); });
  /* Esc closes the item it is pressed in, and leaves the focus on its line. */
  document.addEventListener("keydown", ev => { const r = ev.key === "Escape" && here() && !dlg.open && ev.target.closest && ev.target.closest("#view .ln.open"); if (r){ ev.preventDefault(); line(r, false); r.firstElementChild.focus({ preventScroll: true }); } });
  addEventListener("storage", ev => { if (ev.key === KEY){ load(); paint(); } });
  const done = focus => { save(); paint(focus); };
  /* Anything that takes work away says so, and can be taken back. */
  function gone(label, fn, focus){ const was = JSON.stringify({ cur, past, typing, at }), c0 = lastChange(); fn(); const c1 = lastChange(); done(focus);
    toast(label, { undo(){ const w = JSON.parse(was); if (c1 !== c0 && lastChange() === c1) undo({ quiet: true }); cur = w.cur; past = w.past; typing = w.typing; at = w.at; done(); } }); }
  /* The split in hand, written into the books as a record. Empty bills are left out of it. False if the books cannot be written to. */
  function record(label, quiet){
    if (broken){ toast("Bring your records back first. Nothing is saved until then.", { tone: "neg" }); return false; }
    const full = billsOf(cur).filter(b => !none(b)); if (full.length && full.length < billsOf(cur).length) setBills(full);
    delete cur.ex; delete cur.kept; if (kept(cur)) return true;
    const { tx, loans, named, ...r } = sound(cur); past = past.filter(b => b.id !== cur.id); save();
    commit(label, d => { d.splits = d.splits || []; const i = d.splits.findIndex(x => x.id === r.id), rec = JSON.parse(JSON.stringify(r)); if (i >= 0) d.splits[i] = rec; else d.splits.push(rec); }, { quiet });
    return true; }
  /* The first bill is the split itself, so its parts are put there. */
  function setBills(list){ const { id, more, people, ...first } = list[0]; ["name", "date", "photo", "items", "extras", "total"].forEach(k => { cur[k] = first[k]; }); cur.named = first.named; if (list.length > 1) cur.more = list.slice(1); else delete cur.more; at = Math.min(at, list.length - 1); }

  /* ---- what each press does ---- */
  const itemOfBill = id => itemsOf(cur).find(i => i.id === id), extraOfBill = id => billsOf(cur).flatMap(b => b.extras).find(i => i.id === id);
  function addPeople(text){ const names = String(text || "").split(/[,;\n]+/).map(n => n.trim().replace(/\s+/g, " ").slice(0, 30)).filter(Boolean); let n = 0, dup = "";
    names.forEach(name => { if (cur.people.some(p => p.name.toLowerCase() === name.toLowerCase())){ dup = name; return; } if (cur.people.length >= 30) return;
      const used = new Set(cur.people.map(p => p.c || 0)); let c = 0; while (used.has(c) && c < 40) c++; cur.people.push({ id: uid("p"), name, c }); n++; });
    if (!n && dup) toast(dup + " is already there."); return n; }
  /* A receipt fills in the bill that is showing. In place of one already in the books, it is a split of its own. */
  function take(r){ const b = now(); if (!many() && inBooks(cur)) Object.assign(cur, { id: uid("s"), tx: "", loans: [] });
    b.items = r.items.map(i => ({ id: uid("i"), name: i.name, n: i.n, a: i.a, who: {} })); b.extras = r.extras.map(x => ({ id: uid("x"), kind: x.kind, label: x.label || KIND[x.kind], a: x.a, pct: 0, how: x.kind === "other" ? "even" : "order", who: {} }));
    b.total = r.total || 0; if (!b.named) b.name = r.name || ""; if (r.date) b.date = r.date; delete cur.ex; typing = true; }
  const nextUp = () => cur.people.length > 1 ? "even" : "person";
  const readSay = r => plural(r.items.length, "item") + " read. " + (r.fits ? `They add up to the receipt's ${r.total ? "total" : "subtotal"}.` : r.total ? "They do not add up to the receipt's total yet, so check the amounts." : "The total is added up from them.");
  async function photo(file){
    if (!file || reading) return;
    const job = reading = { say: "Opening the photo…", pct: 0 }; paint("stop");
    const say = (t, p) => { if (reading !== job) return; job.say = t; job.pct = p; const v = $("#view .bs-start"); if (!v) return; const h = v.querySelector(".bs-say"), m = v.querySelector(".bs-pct"); if (h && h.textContent !== t) h.textContent = t; if (m){ m.firstElementChild.style.width = Math.round(p * 100) + "%"; m.setAttribute("aria-valuenow", Math.round(p * 100)); } };
    try{ const r = await Reader.read(file, say); if (reading !== job) return; let pic = null; try{ pic = await Files.keep(file); }catch(e){} if (reading !== job) return;
      reading = null; if (pic) now().photo = pic;
      if (r.items.length){ take(r); done(nextUp()); toast(readSay(r), { ms: 6000, ...(r.fits ? {} : { tone: "neg" }) }); }
      else { typing = true; done("add"); toast("No prices could be read from that photo. A flat, well lit one taken straight on works best. The items can also be typed in here.", { ms: 8000, tone: "neg" }); } }
    catch(e){ if (reading !== job) return; reading = null; paint("photo"); toast(e && e.said ? e.message : "That photo could not be read. Paste the text or type the items in.", { ms: 7000, tone: "neg" }); } }
  /* Reading again replaces the items, so it asks first if there are some. */
  const replacing = (yes, what) => now().items.length ? confirmDialog({ title: "Replace the items?", text: "The items and charges here now are replaced by what " + what + " says. The people stay.", action: "Replace them", danger: true }, yes) : yes();
  const fresh = () => { cur = blank(); typing = false; at = 0; sel = "me"; open.clear(); };
  /* Whatever is in hand when another is opened is saved first. The example is not. */
  const put = () => !itemsOf(cur).length || cur.ex || record(title(cur) + " saved as a record", true);
  const booked = b => inBooks(b) ? ", but not what was added to your books" : "";
  const strike = (id, label) => commit(label, d => { d.splits = (d.splits || []).filter(r => r.id !== id); }, { quiet: true });
  function example(){ const id = () => uid("i"), ana = uid("p"), ben = uid("p"), all = { me: 1, [ana]: 1, [ben]: 1 };
    cur = { ...blank(), name: "Kanto Grill", ex: true, people: [{ id: "me", name: "You", c: 0 }, { id: ana, name: "Ana", c: 1 }, { id: ben, name: "Ben", c: 2 }], total: 145750,
      items: [{ id: id(), name: "Chicken inasal", n: 2, a: 37800, who: { me: 1, [ben]: 1 } }, { id: id(), name: "Pancit canton", n: 1, a: 28500, who: { ...all } }, { id: id(), name: "Garlic rice", n: 3, a: 13500, who: { ...all } }, { id: id(), name: "Grilled squid", n: 1, a: 34700, who: { [ana]: 1 } }, { id: id(), name: "Iced tea pitcher", n: 1, a: 18000, who: {} }],
      extras: [{ id: uid("x"), kind: "service", label: KIND.service, a: 13250, pct: 0, how: "order", who: {} }] }; typing = true; }
  /* The split in words, for a message. */
  function text(b){ const s = sums(b), list = x => x.items.map(i => i.it.name + (i.w > 1 && i.heads > 1 ? " ×" + i.w : "")).join(", ");
    return [title(b) + ", " + fmtDate(b.date, true), "Total " + money(s.total), ...(s.bills.length > 1 ? s.bills.map((t, k) => "   " + billName(t.b, k) + ": " + money(t.total)) : []), "", ...s.per.filter(x => x.total || x.items.length).map(x => (x.p.id === "me" ? "Me" : x.p.name) + ": " + money(x.total) + (x.items.length ? "\n   " + list(x) : "")), ...(s.rest.a ? ["Not accounted for: " + money(s.rest.a)] : []), ...(s.bills.some(t => t.b.extras.length) ? ["", s.bills.flatMap(t => t.b.extras.map(x => x.label + " " + money(extraOf(x, t.sub)) + ", " + (x.how === "some" ? "only some" : x.how === "even" ? "shared equally" : "shared by what each had"))).join("\n")] : [])].join("\n"); }
  /* ---- sending it ----
     The files are made when the window opens, not when a button is pressed: a
     browser lets a page share or copy only in the moment of the press. */
  let out = null;
  async function sending(){
    const g = SplitSheet.grid(cur, sums(cur), title(cur)), job = out = { g, words: text(cur), cells: SplitSheet.cells(g), book: SplitSheet.xlsx(g), pic: null }, phone = sends(), b = (k, label, ic, first) => `<button type="button" class="btn btn-sm ${first ? "btn-tint" : ""}" data-act="bs-send" data-key="${k}" ${/^pic/.test(k) ? "disabled" : ""}>${icon(ic, 14)}${label}</button>`;
    const row = (ic, name, about, btns) => `<div class="set-row">${icon(ic, 20)}<div class="t"><b>${name}</b><span>${about}</span></div><div class="bs-sb">${btns}</div></div>`;
    openDialog(`<form data-form="keys" class="bs-send">${head("Share or export")}<div class="dlg-b"><div class="bs-pic" aria-busy="true"></div><div class="bs-sl">
      ${row("image", "Picture", "The table as an image, for a chat or a post.", phone ? b("pic-share", "Share", "upload", true) + b("pic-save", "Save", "download") : b("pic-copy", "Copy", "copy", true) + b("pic-save", "Save", "download"))}
      ${row("table", "Google Sheets or Excel", phone ? "A spreadsheet file, with its sums." : "Copy the cells and paste them into a sheet, or save the file.", phone ? b("book-share", "Share", "upload", true) + b("book-save", "Save", "download") : b("cells-copy", "Copy", "copy", true) + b("book-save", "Save", "download"))}
      ${row("edit", "Words", "Who owes what, as a message.", phone ? b("words-share", "Share", "upload", true) + b("words-copy", "Copy", "copy") : b("words-copy", "Copy", "copy", true))}</div></div></form>`, "wide");
    const box = dlg.querySelector(".bs-pic"), end = () => { box.removeAttribute("aria-busy"); };
    try{ const pic = await SplitSheet.picture(g); if (out !== job) return; job.pic = pic; if (!box.isConnected) return; const u = URL.createObjectURL(pic), im = new Image(); im.alt = "The split as a table: " + g.names.map((n, i) => n + " " + money(g.s.per[i].total)).join(", "); im.onload = im.onerror = () => URL.revokeObjectURL(u); im.src = u; box.replaceChildren(im); end(); $$('[data-key^="pic-"]', dlg).forEach(x => { x.disabled = false; }); }
    catch(e){ if (!box.isConnected) return; end(); box.innerHTML = `<p class="muted">The picture could not be made here. The spreadsheet and the words still can.</p>`; } }
  async function send(what){
    const o = out, [k, how] = what.split("-"); if (!o || (k === "pic" && !o.pic)) return;
    const file = k === "pic" ? new File([o.pic], SplitSheet.fileName(o.g, "png"), { type: "image/png" }) : k === "book" ? new File([o.book], SplitSheet.fileName(o.g, "xlsx"), { type: SplitSheet.XLSX }) : null;
    const keep = said => { download(file.name, file, file.type); toast(said || (k === "pic" ? "Picture saved." : "Spreadsheet saved. Excel opens it, and so does Google Sheets, from File › Import.")); };
    if (how === "save") return keep();
    if (how === "share"){ const what = file ? { files: [file] } : { text: o.words };
      try{ if (file && navigator.canShare && !navigator.canShare(what)) throw new Error("This kind of file cannot be shared here."); await navigator.share(what); }
      catch(e){ if (e && e.name === "AbortError") return; if (file) keep("This browser does not send " + (k === "pic" ? "pictures" : "spreadsheets") + " straight from an app, so it was saved. Attach it from your downloads."); else toast("It could not be shared from here. Copy it instead.", { tone: "neg" }); }
      return; }
    try{ if (k === "words") await navigator.clipboard.writeText(o.words);
      else if (k === "pic") await navigator.clipboard.write([new ClipboardItem({ "image/png": o.pic })]);
      else await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([o.cells.html], { type: "text/html" }), "text/plain": new Blob([o.cells.text], { type: "text/plain" }) })]);
      toast(k === "cells" ? "Copied. Paste it into a blank Google Sheet or Excel sheet." : k === "pic" ? "Picture copied. Paste it into a chat." : "Copied. Paste it into a message."); }
    catch(e){ if (k === "words") openDialog(`<form data-form="keys">${head("The split")}<div class="dlg-b"><textarea class="input" rows="12" readonly autofocus aria-label="The split, to copy">${esc(o.words)}</textarea></div></form>`); else toast("This browser would not copy it. Save it instead.", { tone: "neg" }); } }
  const toRow = q => { const el = $(q); if (el) el.scrollIntoView({ block: "center", behavior: reduceMotion() ? "auto" : "smooth" }); return el; };
  const step = (el, by) => { const it = itemOfBill(el.dataset.id), k = el.dataset.key; if (!it) return; const v = Math.max(0, Math.min(99, (it.who[k] || 0) + by)); if (v) it.who[k] = v; else delete it.who[k]; done(); };
  const acts = {
    "bs-photo": () => replacing(() => $("#bs-file").click(), "the photo"),
    "bs-stop": () => { reading = null; Reader.stop(); paint("photo"); },
    "bs-paste": () => openDialog(`<form data-form="bs-paste">${head("Paste the receipt's text")}<div class="dlg-b"><p class="muted">On a phone, press and hold the words in a photo, choose Select all, then Copy. Google Lens does the same. Prices can be beside the items or below them.</p>${field("Text", `<textarea class="input" name="text" rows="9" placeholder="Iced tea 80.00&#10;Pizza 340.00&#10;Total 420.00" autofocus></textarea>`, { full: true })}<div class="err" role="alert"></div></div>${foot("Read it")}</form>`),
    "bs-type": () => { typing = true; paint("add"); },
    "bs-example": () => { example(); done("person"); window.scrollTo(0, 0); },
    "bs-auto": () => gone("The total is added up from the items.", () => { now().total = 0; }, "extra"),
    /* The bills: which one is showing, one more, and one fewer. */
    "bs-bill": el => { at = Math.max(0, Math.min(billsOf(cur).length - 1, +el.dataset.key || 0)); paint(); if (/^s:/.test(el.dataset.k || "")) toRow("#view .bs-bill"); },
    "bs-another": () => { if (billsOf(cur).length >= BILLS) return; cur.more = [...(cur.more || []), newBill(now().date)]; at = cur.more.length; delete cur.ex; typing = true; done("f:name"); toRow("#view .bs-bill"); },
    "bs-unbill": () => { if (!many()) return; const b = now(), k = at, go = () => setBills(billsOf(cur).filter((x, i) => i !== k)); if (none(b)){ go(); done("another"); } else gone(billName(b, k) + " removed from this split.", go, "another"); },
    "bs-record": () => { const back = holding(), name = title(cur), was = !!recordOf(cur); if (!record(name + (was ? " saved" : " saved as a record"), true)) return; back("share"); toast(was ? name + " saved." : name + " saved as a record. No balance has changed.", { undo: true }); },
    "bs-keep": () => { if (broken) return record(); const name = title(cur); gone(name + " is saved, under Saved splits.", () => { if (put()) fresh(); }, "photo"); window.scrollTo(0, 0); },
    "bs-leave": () => { const r = recordOf(cur), empty = bare(cur), what = cur.ex ? "Example closed." : !itemsOf(cur).length ? "Cancelled." : title(cur) + (cur.kept || r ? " deleted" : " discarded") + booked(cur) + ".";
      if (empty){ fresh(); done("photo"); } else gone(what, () => { if (r) strike(r.id, title(cur) + " deleted"); fresh(); }, "photo"); window.scrollTo(0, 0); },
    "bs-again": el => { const id = el.dataset.id, from = saved().find(x => x.b.id === id); if (!from || !put()) return; const b = JSON.parse(JSON.stringify(from.b)); past = past.filter(x => x.id !== id); cur = b; if (from.old) cur.kept = true; typing = true; at = 0; open.clear(); done(); window.scrollTo(0, 0); },
    "bs-del": el => { const x = saved().find(x => x.b.id === el.dataset.id); if (!x) return; gone(title(x.b) + " deleted" + booked(x.b) + ".", () => { if (x.old) past = past.filter(b => b.id !== x.b.id); else strike(x.b.id, title(x.b) + " deleted"); }); },
    "bs-all-old": () => { allOld = !allOld; paint(); },
    "bs-drop": el => { const id = el.dataset.id, p = cur.people.find(x => x.id === id); if (!p || id === "me") return; const had = linesOf(cur).some(i => i.who[id]), go = () => { cur.people = cur.people.filter(x => x !== p); linesOf(cur).forEach(i => { delete i.who[id]; }); open.delete(id); }; if (had) gone(p.name + " removed.", go, "person"); else { go(); done("person"); } },
    "bs-who": el => { const it = itemOfBill(el.dataset.id), k = el.dataset.key; if (!it) return; if (it.who[k]) delete it.who[k]; else it.who[k] = 1; done(); },
    /* Whoever is picked comes to the middle of the bar, so the ones on either side are always there to press. */
    "bs-pick": el => { sel = el.dataset.key; paint(); const w = $("#view .bs-dw"), on = w && $('[aria-pressed="true"]', w); if (on && w.scrollWidth > w.clientWidth) w.scrollTo({ left: on.offsetLeft - w.offsetLeft - (w.clientWidth - on.offsetWidth) / 2, behavior: reduceMotion() ? "auto" : "smooth" }); },
    /* An item opened to show everyone. Opening one closes the one before it.
       If there is no room for it where it would be, the lines change at once and
       the page moves instead, so what was pressed stays in sight. */
    "bs-line": el => { const r = el.parentElement, it = itemOfBill(el.dataset.id), top = () => r.getBoundingClientRect().top; if (!it) return; if (open.has(it.id)) return line(r, false);
      const z = zoomNow(), was = $$("#view .ln.open"), body = r.lastElementChild.firstElementChild, y = top(), end = y - was.filter(x => x.offsetTop < r.offsetTop).reduce((a, x) => a + x.lastElementChild.getBoundingClientRect().height, 0);
      body.innerHTML = everyone(it); const to = Math.max(88 * z, Math.min(end, innerHeight - 20 * z - el.getBoundingClientRect().height - body.scrollHeight * z)), now = Math.abs(to - end) > 1;
      itemsOf(cur).forEach(i => open.delete(i.id)); was.forEach(x => line(x, false, now)); line(r, true, now);
      if (now){ scrollBy({ top: top() - y, behavior: "instant" }); scrollBy({ top: top() - to, behavior: reduceMotion() ? "instant" : "smooth" }); } },
    "bs-less": el => step(el, -1), "bs-plus": el => step(el, 1),
    "bs-all": el => { const it = itemOfBill(el.dataset.id); if (!it) return; const every = cur.people.every(p => it.who[p.id]); it.who = every ? {} : Object.fromEntries(cur.people.map(p => [p.id, it.who[p.id] || 1])); done(); },
    "bs-even": () => { const b = now(), some = b.items.some(i => Object.keys(i.who).length), go = () => b.items.forEach(it => { it.who = Object.fromEntries(cur.people.map(p => [p.id, 1])); }); if (some) gone("Everyone has an equal part of " + (many() ? billName(b, at) : "everything") + ".", go, "share"); else { go(); done("share"); } },
    "bs-open": el => { const id = el.dataset.id, on = !open.has(id); on ? open.add(id) : open.delete(id); el.setAttribute("aria-expanded", String(on)); el.nextElementSibling.classList.toggle("open", on); },
    "bs-to": el => { if (el.dataset.key === "person"){ const i = $('#view [data-k="person"]'); if (i) i.focus(); return; } const it = itemsOf(cur).find(i => !cur.people.some(p => i.who[p.id])), k = it ? billsOf(cur).findIndex(b => b.items.includes(it)) : at; if (k !== at){ at = k; paint(); } if (!it) return; const at1 = `#view [data-item="${it.id}"]`, b = $(at1 + " > button"); if (b && !phone() && !open.has(it.id)) acts["bs-line"](b); else toRow(at1); if (b) b.focus({ preventScroll: true }); },
    "bs-item": el => { const it = itemOfBill(el.dataset.id); if (!it) return; openDialog(`<form data-form="bs-item" data-id="${it.id}">${head("Edit item")}<div class="dlg-b">${amountBox(fromCents(it.a), { label: "Price for all" })}<div class="fields">${field("Item", `<input class="input" name="name" value="${esc(it.name)}" autocomplete="off" maxlength="60" required>`)}${field("How many", `<input class="input" name="n" inputmode="numeric" value="${it.n}" autocomplete="off" maxlength="2">`)}</div><div class="err" role="alert"></div></div>${foot("Save", `<button type="button" class="btn btn-ghost btn-danger" data-act="bs-out" data-id="${it.id}">${icon("trash", 14)}Remove</button>`)}</form>`); },
    "bs-out": el => { const id = el.dataset.id, x = itemOfBill(id) || extraOfBill(id); closeDialog(); if (x) gone((x.name || x.label) + " removed.", () => { billsOf(cur).forEach(b => { b.items = b.items.filter(i => i !== x); b.extras = b.extras.filter(i => i !== x); }); typing = true; }); },
    "bs-extra": el => { const x = extraOfBill(el.dataset.id) || { id: "", kind: "service", label: "", a: 0, pct: 0, how: "order", who: {} };
      openDialog(`<form data-form="bs-extra" data-id="${x.id}">${head(x.id ? "Edit " + esc(x.label.toLowerCase()) : "Add to the bill")}<div class="dlg-b"><div class="fields">
        ${field("What", `<select class="input" name="kind" autofocus>${options(Object.entries(KIND), x.kind)}</select>`)}${field("Amount, or a % of the items", `<input class="input" name="v" inputmode="text" value="${x.pct ? x.pct + "%" : x.a ? fromCents(x.a) : ""}" placeholder="150.00 or 10%" autocomplete="off">`)}
        <div class="field full"><span>Shared</span><div class="seg" role="radiogroup" aria-label="How it is shared">${Object.entries(HOW).map(([k, l]) => `<label><input type="radio" name="how" value="${k}" ${x.how === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div><small class="how-order">Whoever ordered more pays more of it.</small><small class="how-even">The same for each person.</small><small class="how-some">For a senior or PWD discount, or a fee that is one person's.</small></div>
        <div class="field full how-some"><span>Whose</span><div class="bs-w">${cur.people.map(p => `<label class="bs-c"><input type="checkbox" name="who" value="${p.id}" ${x.who[p.id] ? "checked" : ""}>${icon("check", 15)}${esc(p.name)}</label>`).join("")}</div></div></div>
        <div class="err" role="alert"></div></div>${foot(x.id ? "Save" : "Add", x.id ? `<button type="button" class="btn btn-ghost btn-danger" data-act="bs-out" data-id="${x.id}">${icon("trash", 14)}Remove</button>` : "")}</form>`); },
    "bs-share": () => { sending(); }, "bs-send": el => { send(el.dataset.key); },
    "bs-book": () => { const s = sums(cur); if (s.rest.items.length){ acts["bs-to"]({ dataset: { key: "item" } }); return toast(plural(s.rest.items.length, "item") + " not accounted for. Choose who had " + (s.rest.items.length === 1 ? "it" : "them") + " first."); }
      if (s.rest.a) return toast(money(s.rest.a) + " not accounted for. Choose who it is for first."); if (!needAccount()) return;
      const me = s.per.find(x => x.p.id === "me"), others = s.per.filter(x => x.p.id !== "me" && x.total > 0), cats = S.categories.filter(c => c.kind === "expense"), g = guessCat(title(cur), "expense") || (catOf("dining") ? "dining" : "") || (cats[0] || {}).id || "";
      openDialog(`<form data-form="bs-book" class="bs-book">${head("Add to your books")}<div class="dlg-b">
        ${others.length ? `<div class="seg" role="radiogroup" aria-label="What you paid"><label><input type="radio" name="paid" value="all" checked><span>${many() ? "I paid all the bills" : "I paid the whole bill"}</span></label><label><input type="radio" name="paid" value="mine"><span>I paid only my share</span></label></div>` : ""}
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
      form.querySelectorAll("input").forEach(i => { i.value = ""; }); now().items.push({ id: uid("i"), name, n, a, who: {} }); done("add"); },
    "bs-item"(fd, form){ const it = itemOfBill(form.dataset.id), name = String(fd.get("name") || "").trim(), a = toCents(fd.get("amount")), n = parseInt(fd.get("n"), 10) || 1; if (!it) return closeDialog();
      if (!(a > 0)) return fail(form, "Enter its price."); if (!name) return fail(form, "Say what the item is."); if (n < 1) return fail(form, "How many has to be a whole number.");
      Object.assign(it, { name, a, n }); if (n === 1) Object.keys(it.who).forEach(k => { it.who[k] = 1; }); closeDialog(); done(); },
    "bs-extra"(fd, form){ const old = extraOfBill(form.dataset.id), kind = KIND[fd.get("kind")] ? fd.get("kind") : "other", raw = String(fd.get("v") || "").trim(), pct = /%$/.test(raw) ? parseFloat(raw) : 0, a = pct ? 0 : Math.abs(toCents(raw)), how = HOW[fd.get("how")] ? fd.get("how") : "order", who = Object.fromEntries(fd.getAll("who").map(k => [k, 1]));
      if (!(pct > 0 && pct <= 100) && !(a > 0)) return fail(form, "Enter an amount, or a percentage such as 10%."); if (how === "some" && !Object.keys(who).length) return fail(form, "Choose whose it is.");
      const x = { kind, label: old && old.kind === kind ? old.label : KIND[kind], a, pct, how, who: how === "some" ? who : {} }; if (old) Object.assign(old, x); else now().extras.push({ id: uid("x"), ...x }); closeDialog(); done(); },
    "bs-paste"(fd, form){ const r = Receipt.parse(String(fd.get("text") || "").split(/\r?\n/).slice(0, 400), today()); if (!r.items.length) return fail(form, "No items with prices were found in that text."); closeDialog(); replacing(() => { take(r); done(nextUp()); toast(readSay(r), { ms: 6000 }); }, "the text"); },
    "bs-book"(fd, form){ const s = sums(cur), me = s.per.find(x => x.p.id === "me"), all = fd.get("paid") === "all", owe = new Set(fd.getAll("owe")), date = fd.get("date") || today(), accountId = String(fd.get("accountId") || ""), category = String(fd.get("category") || ""), now = new Date().toISOString();
      const lent = all ? s.per.filter(x => x.p.id !== "me" && x.total > 0 && owe.has(x.p.id)) : [], mine = me.total > 0; if (!accountId) return fail(form, "Choose an account."); if (!mine && !lent.length) return fail(form, "There is nothing to add: no share of yours, and nobody who owes you.");
      const b = cur, name = title(b), pics = photos([b]), rest = b.people.filter(p => p.id !== "me").map(p => p.name).join("/"), tx = mine ? b.id + "-me" : "", loans = lent.map(x => ({ id: b.id + "-" + x.p.id, x })); closeDialog(); b.tx = tx; b.loans = loans.map(l => l.id); save();
      commit((mine ? "Your share of " + name + " added" : name + " added") + (loans.length ? ", and " + plural(loans.length, "loan") : ""), d => { d.settings.lastAccount = accountId;
        if (mine){ const e = { id: tx, created: now, kind: "expense", amount: me.total, date, desc: name, note: s.per.length > 1 ? "My share of " + money(s.total) + ", split with " + rest : "", category, accountId, toAccountId: "" }; if (pics.length) e.files = pics; d.tx.push(e); }
        loans.forEach(({ id, x }) => { d.loans.push({ id, dir: "lent", person: x.p.name, principal: x.total, date, due: "", note: "Share of " + name, accountId, interest: null });
          d.tx.push({ id: uid("t"), created: now, kind: "lend", amount: x.total, date, desc: "", note: "", category: "", accountId, toAccountId: "", loanId: id }); }); }); }
  };
  function change(el){ const k = el.dataset.key, v = el.value.trim(), b = now();
    if (k === "total"){ const a = v ? toCents(v) : 0, s = sums(cur).bills[at]; if (v && !(a > 0)){ toast("The total is an amount above zero, or empty to add it up from the items.", { tone: "neg" }); el.value = totalSaid(s); return; } b.total = a === s.total ? 0 : a; }
    else if (k === "date") b.date = v || today(); else { b.name = v; b.named = !!v; }
    /* The page is drawn again once the focus has moved on, so it lands where it was going. */
    save(); setTimeout(() => paint(), 0); }
  return { view, action, settle, photo, change, moves, acts, forms, sums, share, text, title, photos, load: () => { load(); paint(); },
    files: () => photos([cur, ...past, ...(S.splits || [])]),
    /* For undoing Erase: the split in hand and those on this device only, and putting them back. One begun since then is kept, under Saved splits. */
    copy: () => ({ cur: JSON.stringify(cur), past: JSON.stringify(past) }),
    restore(c){ const since = (bare(cur) ? [] : [cur]).concat(past); cur = JSON.parse(c.cur); past = since.concat(JSON.parse(c.past)).slice(0, MOST); typing = false; at = 0; open.clear(); save(); },
    erase(){ cur = blank(); past = []; typing = false; at = 0; open.clear(); save(); } };
})();
