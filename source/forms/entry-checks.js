/* ---- a new payee, filed by its words ----
   A payee used before keeps whatever it was filed under last time, so a
   correction is remembered. One never used before is filed by the words in
   it: one of your own category names first ("Pets" for "Pet food"), then a
   list of common ones ("Grab" under Transport, "Meralco" under Utilities). A
   category chosen by hand is never changed. */
const KEYWORDS = [
  ["dining", "restaurant,food,coffee,lunch,dinner,breakfast,snack,cafe,takeout,take out,pizza,burger,meal,milk tea,bubble tea,starbucks,mcdo,mcdonald,mcdonalds,jollibee,chowking,kfc,grabfood,grab food,foodpanda,bakery"],
  ["groceries", "grocery,groceries,supermarket,market,puregold,savemore,palengke,7 eleven,alfamart"],
  ["transport", "uber,lyft,taxi,gas,fuel,parking,transport,bus,train,mrt,lrt,grab,toll,jeep,jeepney,tricycle,gasoline,car wash,angkas,joyride,beep,autosweep,easytrip"],
  ["travel", "flight,airfare,hotel,airbnb,agoda,booking,cebu pacific,airasia,philippine airlines"],
  ["subscriptions", "netflix,spotify,disney,hbo,youtube premium,streaming,subscription,icloud,google one,prime video"],
  ["utilities", "electricity,electric bill,meralco,water bill,maynilad,manila water,internet,wifi,pldt,globe,smart,converge,postpaid,load,phone bill,utility,utilities"],
  ["housing", "rent,condo dues,association dues,mortgage"],
  ["shopping", "amazon,shopping,clothes,clothing,shoes,mall,store,lazada,shopee,zara,uniqlo,electronics,gadget,ikea"],
  ["health", "pharmacy,doctor,hospital,medicine,health,gym,dental,clinic,vitamins,checkup,therapy,fitness,mercury drug,watsons"],
  ["leisure", "movie,movies,cinema,concert,game,games,amusement"],
  ["education", "tuition,school,course,books,udemy"],
  ["salary", "salary,payroll,sweldo"], ["business", "sales,client,invoice,freelance"], ["interest", "interest"], ["gifts", "gift,regalo"]
];
const words = v => " " + String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
function guessCat(desc, kind){
  const w = words(desc); if (w.trim() === "") return "";
  const own = S.categories.find(c => c.kind === kind && c.name.trim() && w.includes(words(c.name))); if (own) return own.id;
  for (const [id, list] of KEYWORDS){ const c = catOf(id); if (!c || c.kind !== kind) continue;
    if (list.split(",").some(k => w.includes(words(k)))) return id; }
  return "";
}

/* ---- spending more than an account holds ----
   The earlier version stopped an account at zero and dropped the rest, which
   lost money silently. Here an account can go below zero, but never without
   saying so: every form that takes money out of an account says, as it is
   typed, which account it would take below zero and to what. */
const OVER_FORMS = new Set(["tx", "loan", "pay", "item", "itemcost", "bs-book"]);
function formMoves(f){
  if (f.dataset.form === "bs-book") return new Map([[(f.querySelector('[name="accountId"]') || {}).value || "", -Splitter.moves(f)]]);
  const g = n => (f.querySelector(`[name="${n}"]:checked`) || f.querySelector(`[name="${n}"]`) || {}).value || "";
  const a = toCents(g("amount")), m = new Map(), add = (id, v) => { if (id && v) m.set(id, (m.get(id) || 0) + v); };
  if (!(a > 0)) return m;
  const kind = f.dataset.form, acc = g("accountId"); let old = null;
  if (kind === "tx"){ const k = g("kind"); if (k === "expense") add(acc, -a); else if (k === "income") add(acc, a); else if (k === "transfer"){ add(acc, -a); add(g("toAccountId"), a); }
    old = draft && draft.id ? S.tx.find(t => t.id === draft.id) : null; }
  else if (kind === "loan"){ const l = f.dataset.id && S.loans.find(x => x.id === f.dataset.id), dir = l ? l.dir : g("dir") === "borrowed" ? "borrowed" : "lent";
    add(acc, dir === "lent" ? -a : a); old = l ? S.tx.find(t => t.loanId === l.id && (t.kind === "lend" || t.kind === "borrow")) : null; }
  else if (kind === "pay"){ const l = S.loans.find(x => x.id === f.dataset.id); if (l) add(acc, l.dir === "lent" ? a : -a); old = f.dataset.tx ? S.tx.find(t => t.id === f.dataset.tx) : null; }
  else if (kind === "item"){ add(acc, -a); const it = f.dataset.id && itemOf(f.dataset.id); old = it ? itemParts(it).buy : null; }
  else if (kind === "itemcost"){ add(acc, -a); old = f.dataset.tx ? S.tx.find(t => t.id === f.dataset.tx) : null; }
  if (old) txEffects(old).forEach((v, k) => add(k, -v));
  return m;
}
function overPaint(f){
  if (isSplit(draft)) splitPaint(f);
  if (!f || !OVER_FORMS.has(f.dataset.form)) return;
  let o = f.querySelector(".over-line");
  if (!o){ const e = f.querySelector(".err"); if (!e) return; o = document.createElement("p"); o.className = "over-line"; o.setAttribute("role", "status"); e.before(o); }
  const below = [...formMoves(f)].filter(([id, v]) => v < 0 && accOf(id) && balanceOf(id) + v < 0).map(([id, v]) => esc(accOf(id).name) + ` to <b>${money(balanceOf(id) + v)}</b>`);
  o.innerHTML = below.length ? icon("info", 15) + `<span>This takes ${below.join(" and ")}, below zero. It can still be saved.</span>` : "";
}
