/* SYNC TEST for spendly.html - against a pretend GitHub, never the real one.
 *
 *   await eval(await fetch("/source/audit-test/synctest.js", { cache: "reload" }).then(r => r.text()))
 *
 * For the length of the test window.fetch is replaced by a stand-in that plays
 * GitHub's part from memory, so nothing leaves the machine. The token is a
 * made-up string. It runs on sample books only, with sync off, and puts the
 * books, the sync settings and fetch back exactly as they were.
 */
(async function(){
  "use strict";
  const KEY = "opus.generated.v1", SK = "opus.generated.sync", FILE = "opus-generated-books.json";
  const D = () => JSON.parse(localStorage.getItem(KEY) || "{}");
  const no = why => ({ refused: why, passed: 0, total: 0, fails: [] });
  if (!window.__opus) return no("This page is not spendly.html.");
  if (localStorage.getItem(SK)) return no("Sync is connected here. Disconnect it first, so the test cannot touch your real gist.");
  if (!(D().meta && D().meta.sample)) return no("Load sample data first (Settings › Data). This test changes the books, then puts them back.");

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (test, ms = 3000) => { const t0 = Date.now(); while (!test() && Date.now() - t0 < ms) await sleep(40); return test(); };
  const R = []; const ok = (n, p, d) => R.push((p ? "PASS  " : "FAIL  ") + n + (d !== undefined ? "   (" + d + ")" : ""));
  const dlg = document.getElementById("dlg"), view = document.getElementById("view");
  const saved = localStorage.getItem(KEY), realFetch = window.fetch, TOKEN = "made_up_" + Math.random().toString(36).slice(2, 12);
  /* The line of changes is kept beside the books; it is put back with them. */
  const JK = "opus.generated.journal", savedJ = localStorage.getItem(JK);

  /* The pretend GitHub. */
  let scopes = "gist, repo", gist = null, outside = 0, posts = 0, patches = 0;
  const reply = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
  window.fetch = async (url, o = {}) => {
    url = String(url); const m = (o.method || "GET").toUpperCase();
    if (!url.startsWith("https://api.github.com/")){ outside++; throw new TypeError("blocked by the test"); }
    if ((o.headers || {}).Authorization !== "Bearer " + TOKEN) return reply({ message: "Bad credentials" }, 401);
    const p = url.slice("https://api.github.com".length);
    if (p === "/user") return reply({ login: "someone" }, 200, { "X-OAuth-Scopes": scopes });
    if (p.startsWith("/gists?")) return reply(gist ? [{ id: gist.id, public: false, files: { [FILE]: { filename: FILE } } }] : []);
    if (p === "/gists" && m === "POST"){ posts++; const b = JSON.parse(o.body); gist = { id: "g_test", public: b.public, content: b.files[FILE].content }; return reply({ id: gist.id, public: b.public }, 201); }
    if (gist && p === "/gists/" + gist.id && m === "GET") return reply({ id: gist.id, files: { [FILE]: { filename: FILE, truncated: false, content: gist.content } } });
    if (gist && p === "/gists/" + gist.id && m === "PATCH"){ patches++; gist.content = JSON.parse(o.body).files[FILE].content; return reply({ id: gist.id }); }
    return reply({ message: "Not Found" }, 404);
  };
  const errText = () => ((view.querySelector(".sync-b .err") || {}).textContent || "").trim();
  const connect = async () => {
    const f = view.querySelector('[data-form="sync-connect"]'); f.querySelector('[name="token"]').value = TOKEN; f.requestSubmit();
    await until(() => !view.querySelector('[data-form="sync-connect"] [disabled]') && (!!localStorage.getItem(SK) || !!errText())); await sleep(80);
  };

  try{
    location.hash = "#/settings/sync"; await sleep(160);
    await connect();
    ok("a token that can reach more than gists is refused, and the refusal names what else", !localStorage.getItem(SK) && /repo/.test(errText()), errText());
    ok("and nothing was created on GitHub", posts === 0);
    scopes = "gist"; await connect();
    const st = JSON.parse(localStorage.getItem(SK) || "{}");
    ok("a gist-only token connects and makes one private gist", st.gist === "g_test" && posts === 1 && gist.public === false);
    const g1 = JSON.parse(gist.content), d1 = D();
    ok("the gist carries every account, entry, loan and category", ["accounts", "tx", "loans", "categories"].every(k => g1[k].length === d1[k].length));
    ok("the token is in neither the gist nor the books, so never in a backup", !gist.content.includes(TOKEN) && !localStorage.getItem(KEY).includes(TOKEN));
    ok("theme, density and period stay on this device", !("settings" in g1));

    /* Another device adds one entry and deletes another. */
    const other = JSON.parse(gist.content), victim = [...other.tx].sort((a, b) => (a.u || 0) - (b.u || 0))[0];
    const cat = other.categories.find(c => c.kind === "expense"), t = Date.now();
    other.tx.push({ id: "t_synctest_remote", created: new Date(t - 5000).toISOString(), kind: "expense", amount: 4200, date: d1.tx[0].date, desc: "Synctest remote", note: "", category: cat.id, accountId: other.accounts[0].id, toAccountId: "", u: t - 5000 });
    other.tx = other.tx.filter(x => x.id !== victim.id); other.gone = { ...(other.gone || {}), [victim.id]: t - 1 };
    gist.content = JSON.stringify(other);
    view.querySelector('[data-act="sync-now"]').click();
    await until(() => D().tx.some(x => x.id === "t_synctest_remote"));
    const d2 = D();
    ok("an entry added on another device arrives here", d2.tx.some(x => x.id === "t_synctest_remote"));
    ok("an entry deleted on another device goes here too", !d2.tx.some(x => x.id === victim.id));

    /* A change made here goes up on its own. */
    const p0 = patches;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "n", bubbles: true })); await sleep(80);
    const set = (n, v) => { const el = dlg.querySelector(`[name="${n}"]`); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    set("amount", "12.34"); set("desc", "Synctest local"); dlg.querySelector("form").requestSubmit();
    await until(() => patches > p0 && gist.content.includes("Synctest local"), 5000);
    const g3 = JSON.parse(gist.content);
    ok("a change made here goes up by itself, without a press", g3.tx.some(x => x.desc === "Synctest local"));
    ok("and the gist still has the other device's entry, and its deletion", g3.tx.some(x => x.id === "t_synctest_remote") && !g3.tx.some(x => x.id === victim.id) && g3.gone[victim.id] > 0);

    /* Sample figures and real books are never mixed. */
    const real = JSON.parse(gist.content); real.sample = false; gist.content = JSON.stringify(real);
    const n0 = D().tx.length;
    view.querySelector('[data-act="sync-now"]') ? view.querySelector('[data-act="sync-now"]').click() : null;
    await until(() => /paused/i.test(JSON.parse(localStorage.getItem(SK) || "{}").error || ""));
    ok("sample figures here and real books in the gist are not merged: sync pauses", /paused/i.test(JSON.parse(localStorage.getItem(SK) || "{}").error || "") && D().tx.length === n0);

    /* The merge rule itself. */
    const M = window.__opus.merge, A = { tx: [{ id: "x", amount: 1, u: 10 }] }, Bk = { tx: [{ id: "x", amount: 2, u: 20 }] };
    ok("an entry changed on two devices keeps the later change, in either order", M(A, Bk).tx[0].amount === 2 && M(Bk, A).tx[0].amount === 2);
    ok("a deletion beats an older change, in either order", M(A, { tx: [], gone: { x: 15 } }).tx.length === 0 && M({ tx: [], gone: { x: 15 } }, A).tx.length === 0);
    ok("a change made after the deletion brings the entry back", M(Bk, { tx: [], gone: { x: 15 } }).tx.length === 1);
    ok("a removed limit stays removed; a limit set after the removal wins",
      M({ budgets: {}, budgetU: { c: 30 } }, { budgets: { c: 500 }, budgetU: { c: 20 } }).budgets.c === undefined &&
      M({ budgets: { c: 500 }, budgetU: { c: 20 } }, { budgets: {}, budgetU: { c: 30 } }).budgets.c === undefined &&
      M({ budgets: { c: 700 }, budgetU: { c: 40 } }, { budgets: {}, budgetU: { c: 30 } }).budgets.c === 700);
    { /* Items bought to sell sync like the rest: added on either device, the later edit wins, a deletion holds. */
      const I1 = { items: [{ id: "i1", name: "Bike", expect: 100, u: 10 }] }, I2 = { items: [{ id: "i1", name: "Bike", expect: 200, u: 20 }, { id: "i2", name: "Lamp", u: 5 }] };
      const m = M(I1, I2), gone = M(I2, { items: [], gone: { i2: 9 } });
      ok("items sync: one added on either device is kept, the later edit wins, a deletion holds",
        m.items.length === 2 && m.items.find(i => i.id === "i1").expect === 200 && M(I2, I1).items.find(i => i.id === "i1").expect === 200 && !gone.items.some(i => i.id === "i2") && gone.items.some(i => i.id === "i1")); }

    /* Disconnect. */
    view.querySelector('[data-act="sync-off"]').click(); await sleep(80); dlg.querySelector("form").requestSubmit(); await sleep(100);
    ok("Disconnect removes the token from this device", !localStorage.getItem(SK));
    ok("nothing was sent anywhere but the pretend GitHub", outside === 0);
  }catch(e){ ok("the test ran to the end", false, e && e.message); }
  finally{
    window.fetch = realFetch;
    localStorage.setItem(KEY, saved); localStorage.removeItem(SK);
    if (savedJ === null) localStorage.removeItem(JK); else localStorage.setItem(JK, savedJ);
    if (dlg.open) dlg.close();
    window.__opus.reload();
  }
  ok("the books, the line of changes and the sync settings are back as they were", localStorage.getItem(KEY) === saved && localStorage.getItem(JK) === savedJ && !localStorage.getItem(SK));
  location.hash = "#/overview";
  const fails = R.filter(r => r.startsWith("FAIL"));
  return { passed: R.length - fails.length, total: R.length, fails, all: R };
})()
