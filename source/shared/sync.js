/* =============================================================================
   11. WIRING
   ============================================================================= */
/* =============================================================================
   10b. SYNC - optional. The books go to one place only: a private gist on the
   person's own GitHub account, and only once a token has been given here.
   The token is kept under its own key, outside the books, so it can never be
   part of a backup, an export or the gist itself.
   ============================================================================= */
const SYNC_KEY = "opus.generated.sync", GIST_FILE = "opus-generated-books.json", API = "https://api.github.com";
const readSync = () => { try{ return JSON.parse(localStorage.getItem(SYNC_KEY) || "null") || {}; }catch(e){ return {}; } };
let sync = readSync(), syncBusy = false, syncAgain = false, syncT = 0, stale = false;
const syncOn = () => !!(sync.token && sync.gist);
/* Another window may have connected or disconnected since. What is stored is what counts. */
const syncFresh = () => { try{ localStorage.getItem(SYNC_KEY); }catch(e){ return true; } const s = readSync(); if (s.token === sync.token && s.gist === sync.gist) return true; sync = s; return false; };
const saveSync = () => { try{ if (sync.token) localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); else localStorage.removeItem(SYNC_KEY); }catch(e){} };
/* What travels: the records and the limits. Theme, density, currency and the
   chosen period belong to each device and stay on it. */
function syncPayload(d){
  const out = { app: "opus-generated", v: 1, sample: !!(d.meta && d.meta.sample), budgets: d.budgets || {}, budgetU: d.budgetU || {}, gone: d.gone || {} };
  SYNCED.forEach(k => { out[k] = d[k] || []; });
  return out;
}
/* Two devices holding the same books must agree that they do, whatever order
   their lists are in - or each reads the other's order as a change and they
   overwrite each other for ever. So the comparison sorts; the gist keeps the
   order the person arranged. */
const canonical = v => Array.isArray(v) ? "[" + v.map(canonical).join(",") + "]"
  : v && typeof v === "object" ? "{" + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}"
  : JSON.stringify(v === undefined ? null : v);
const byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
function canon(d, recordsOnly){
  const o = { budgets: d.budgets || {} };
  SYNCED.forEach(k => { o[k] = [...(d[k] || [])].sort(byId); });
  if (!recordsOnly){ o.gone = d.gone || {}; o.budgetU = d.budgetU || {}; }
  return canonical(o);
}
/* An entry changed in two places keeps the later change. One deleted anywhere
   stays deleted - unless it was changed again after the deletion. Merging A
   into B gives the same books as B into A. */
function mergeBooks(mine, theirs){
  const gone = { ...(theirs.gone || {}) };
  Object.entries(mine.gone || {}).forEach(([id, t]) => { if (!(gone[id] >= t)) gone[id] = t; });
  const out = { ...mine, gone };
  SYNCED.forEach(k => {
    const there = new Map((theirs[k] || []).map(r => [r.id, r])), seen = new Set(), list = [];
    (mine[k] || []).forEach(r => { const o = there.get(r.id); seen.add(r.id); list.push(o && (o.u || 0) > (r.u || 0) ? o : r); });
    (theirs[k] || []).forEach(r => { if (!seen.has(r.id)) list.push(r); });
    out[k] = list.filter(r => !(gone[r.id] > (r.u || 0)));
  });
  const a = mine.budgetU || {}, b = theirs.budgetU || {};
  out.budgets = {}; out.budgetU = {};
  new Set([...Object.keys(mine.budgets || {}), ...Object.keys(theirs.budgets || {}), ...Object.keys(a), ...Object.keys(b)]).forEach(c => {
    const src = (b[c] || 0) > (a[c] || 0) ? theirs : mine, v = (src.budgets || {})[c];
    out.budgetU[c] = Math.max(a[c] || 0, b[c] || 0);
    if (v > 0) out.budgets[c] = v;
  });
  return out;
}
/* GitHub, asked directly. The token goes in a header, never in an address. */
async function gh(method, path, body, token = sync.token){
  let res;
  try{ res = await fetch(API + path, { method, cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }); }
  catch(e){ throw new Error("GitHub could not be reached. Sync will try again."); }
  if (!res.ok){ const e = new Error(res.status === 401 ? "GitHub no longer accepts the token. Connect again with a new one."
    : res.status === 403 ? "GitHub refused. The token may be missing the gist scope, or the hourly limit was reached."
    : res.status === 404 ? "The sync gist was not found. It may have been deleted on GitHub."
    : "GitHub answered " + res.status + ". Sync will try again."); e.status = res.status; throw e; }
  return res;
}
async function readGist(id, token){
  const g = await (await gh("GET", "/gists/" + encodeURIComponent(id), null, token)).json(), f = g.files && g.files[GIST_FILE];
  if (!f) return null;
  let d = null;
  try{ const text = f.truncated ? await (await fetch(f.raw_url, { cache: "no-store" })).text() : f.content; d = text ? JSON.parse(text) : null; }
  catch(e){ throw new Error("The file in the gist could not be read."); }
  if (d && d.app !== "opus-generated") throw new Error("The gist holds a file this app did not write. Sync is paused.");
  return d;
}
const writeGist = (id, d) => gh("PATCH", "/gists/" + encodeURIComponent(id), { files: { [GIST_FILE]: { content: JSON.stringify(syncPayload(d)) } } });
function scheduleSync(ms = 1500){ if (!syncOn()) return; clearTimeout(syncT); syncT = setTimeout(() => syncNow({ quiet: true }), ms); }
/* Changes arriving while a field on the page is being typed into wait until it
   is left, so a background sync never takes a half-typed figure away. */
const typingInView = () => { const a = document.activeElement; return !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.closest("#view")); };
function freshen(){ if (typingInView()){ stale = true; return; } stale = false; render(); }
const sampleClash = remote => remote && !!remote.sample !== !!S.meta.sample;
async function syncNow(o = {}){
  syncFresh(); if (!syncOn() || broken) return false;
  if (syncBusy){ syncAgain = true; return false; }
  syncBusy = true; paintSync(); const was = sync.error;
  try{
    const remote = await readGist(sync.gist);
    if (!syncFresh() || broken) return false;
    if (catchUp()) showCaught();
    if (sampleClash(remote)) throw new Error(S.meta.sample ? "This device holds sample figures and the gist holds real books. Sync is paused so they are not mixed." : "The gist holds sample figures. Sync is paused so they are not mixed into these books.");
    if (remote){
      /* Merged into the books as they are NOW, after the wait - not as they were
         when the read began, or a change made meanwhile would be lost. */
      const merged = mergeBooks(S, remote), news = canon(merged, true) !== canon(S, true);
      if (canon(merged) !== canon(S)){ S = merged; save(); bump(); primeSigs(); if (accrue()) save();
        if (news){ past.length = 0; countNext = true; freshen(); toast("Brought in changes from another device."); } }
    }
    /* Compared with the gist just read, not with our own last push: another
       device may have overwritten it from an older read. */
    if (!remote || canon(S) !== canon(remote)) await writeGist(sync.gist, S);
    sync.last = Date.now(); sync.error = ""; saveSync();
    return true;
  }catch(e){
    if (!syncFresh() || !syncOn()) return false;
    sync.error = e && e.message ? e.message : "Sync did not finish."; saveSync();
    if (!o.quiet || sync.error !== was) toast(sync.error, { tone: "neg" });
    return false;
  }finally{ syncBusy = false; paintSync(); if (syncAgain){ syncAgain = false; scheduleSync(300); } }
}
async function connectSync(token){
  token = String(token || "").trim();
  if (!token) throw new Error("Paste the token first.");
  if (/\s/.test(token)) throw new Error("That does not look like a token: it has spaces in it.");
  let res;
  try{ res = await fetch(API + "/user", { cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token } }); }
  catch(e){ throw new Error("GitHub could not be reached. Check the connection and try again."); }
  if (res.status === 401) throw new Error("GitHub did not accept this token. Check it was copied whole.");
  if (!res.ok) throw new Error("GitHub answered " + res.status + ". Try again in a minute.");
  /* A classic token says what it can do. It must be able to write gists and
     nothing else. A fine-grained token says nothing here; give it Gists only. */
  const scopes = res.headers.get("x-oauth-scopes");
  if (scopes !== null){
    const list = scopes.split(",").map(s => s.trim()).filter(Boolean), extra = list.filter(s => s !== "gist");
    if (!list.includes("gist")) throw new Error("This token cannot write gists. Make one with the gist scope ticked.");
    if (extra.length) throw new Error("This token can also reach " + extra.join(", ") + ". For sync it should have the gist scope and nothing else, so make a new one.");
  }
  const me = await res.json().catch(() => ({}));
  /* Look for the gist first. A second device has the token but not the gist,
     and creating another would leave two gists, each syncing with itself. */
  let found = null;
  for (let page = 1; page <= 10 && !found; page++){
    const list = await (await gh("GET", "/gists?per_page=100&page=" + page, null, token)).json();
    found = (Array.isArray(list) ? list : []).find(g => g && g.public === false && g.files && g.files[GIST_FILE]) || null;
    if (!Array.isArray(list) || list.length < 100) break;
  }
  if (found){
    const remote = await readGist(found.id, token);
    if (sampleClash(remote)) throw new Error(S.meta.sample ? "Your gist holds your real books, and these here are sample figures. Erase them first (Settings › Data) so the two are not mixed." : "Your gist holds sample figures from another device. Erase them there, or delete that gist on GitHub, then connect again.");
  } else {
    found = await (await gh("POST", "/gists", { description: "Spend Tracker sync. Private books for one person; keep this gist secret.", public: false, files: { [GIST_FILE]: { content: JSON.stringify(syncPayload(S)) } } }, token)).json();
  }
  sync = { token, gist: found.id, login: me.login || "", last: 0, error: "" }; saveSync();
  await syncNow();
}
/* The line under net worth, and Settings › Sync when it is open. */
function paintSyncLine(){
  const el = $("#side-sync"); if (!el) return;
  el.hidden = !syncOn();
  const was = (el.querySelector("span") || {}).textContent;
  if (syncOn()) el.innerHTML = `<i class="${sync.error ? "bad" : syncBusy ? "busy" : ""}"></i><span>${sync.error ? "Sync paused" : syncBusy ? "Syncing…" : sync.last ? "Synced " + ago(sync.last) : "Sync waiting"}</span>`;
  const now = el.querySelector("span");
  if (syncOn() && was && now && was !== now.textContent && !reduceMotion() && !document.hidden) now.animate([{ transform: "translateY(70%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.23,1,.32,1)" });
}
function paintSync(){ paintSyncLine(); if (ui.route === "settings" && ui.setTab === "sync" && !ui.connecting) freshen(); }
function syncPanel(){
  if (!syncOn()) return `<section class="panel"><header class="panel-h"><h2>Sync between devices</h2><div class="aside">Off</div></header>
    <div class="panel-b sync-b">
      <p>Keep this device and your others in step through a private gist on your own GitHub account. Nothing goes anywhere else, and nothing leaves this device until you connect.</p>
      <ol class="steps"><li><a class="link" href="https://github.com/settings/tokens/new?scopes=gist&amp;description=Spend%20Tracker%20sync" target="_blank" rel="noopener noreferrer">Make a token on GitHub</a> with only the <b>gist</b> scope ticked.</li><li>Paste it here and connect. Do the same on each device.</li></ol>
      <form class="sync-f" data-form="sync-connect"><input class="input" type="password" name="token" placeholder="Paste the token" autocomplete="off" spellcheck="false" aria-label="GitHub token" ${ui.connecting ? "disabled" : ""}><button class="btn btn-primary" type="submit" ${ui.connecting ? "disabled" : ""}>${ui.connecting ? "Connecting…" : "Connect"}</button></form>
      <div class="err" role="alert">${esc(ui.syncErr || "")}</div>
      <p class="desc-sub">The token stays on this device. It is never put in a backup, an export or the gist.</p>
    </div></section>`;
  return `<section class="panel"><header class="panel-h"><h2>Sync between devices</h2><div class="aside"><span class="dot ${sync.error ? "bad" : ""}"></span>${sync.error ? "Paused" : "On"}</div></header>
      ${setRow("GitHub account", sync.login ? "@" + esc(sync.login) : "Connected", "")}
      ${setRow("Last synced", sync.error ? `<span class="warn">${esc(sync.error)}</span>` : syncBusy ? "Syncing now…" : sync.last ? ago(sync.last) : "Not yet", `<button class="btn btn-sm" data-act="sync-now" ${syncBusy ? "disabled" : ""}>Sync now</button>`)}
      ${setRow("The gist", "Private, on your account. Every device reads and writes this one file.", `<a class="btn btn-sm btn-ghost" href="https://gist.github.com/${encodeURIComponent(sync.gist)}" target="_blank" rel="noopener noreferrer">Open on GitHub</a>`)}
      ${setRow("Disconnect", "Removes the token from this device. The gist and your other devices are not touched.", `<button class="btn btn-sm btn-danger" data-act="sync-off">Disconnect</button>`)}
    </section>
    <p class="fine">Accounts, entries, loans, categories, limits and saved bill splits sync. Theme, density, currency and the chosen period stay with each device. Photos and files stay on the device they were added on. An entry changed on two devices keeps the later change; one deleted on either stays deleted.</p>`;
}
