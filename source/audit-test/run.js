/* Runs every check, in a browser nobody sees, and says what failed.
 *
 *   node source/audit-test/run.js           (from the repository root)
 *
 * GitHub runs this after every push (.github/workflows/checks.yml). It needs
 * Node 22 or newer and Chrome or Edge, and installs nothing. Each check gets a
 * page, a size and an address of its own, so none sees another's records, and
 * several run side by side. CDP=9333 uses a browser that is already open for
 * testing on that port, instead of starting one.
 *
 * Something that fails is run once more on its own, since a slow machine or
 * midnight can upset a timing. If it passes then, both are said.
 */
const fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process");
const ROOT = path.resolve(__dirname, "..", ".."), SITE = 8899, SIDE = Math.max(2, Math.min(6, os.cpus().length));
const wait = ms => new Promise(r => setTimeout(r, ms)), secs = t => Math.round((Date.now() - t) / 1000) + "s";
const DESK = [1360, 860], PHONE = [375, 812];
const JOBS = [["audit.js", ...DESK], ["audit.js", ...PHONE], ["selftest.js", ...DESK], ["selftest.js", ...PHONE], ["safetest.js", ...DESK], ["safetest.js", ...PHONE], ["synctest.js", ...DESK],
  ...[[320, 640], [360, 740], [375, 812], [412, 892], [821, 900], [1001, 900], [1200, 900], [1360, 900]].map(s => ["probe.js", ...s])];

/* index.html has to be what the source makes, whatever minute it was built. */
function sameAsSource(){
  const s = require("../build.js").page(), same = t => t.replace(/\r\n/g, "\n").replace(/"spendly-\d{8}-\d{4}"/, '"spendly-"');
  if (same(s) !== same(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"))) return "index.html is not what the source makes. Run: node source/build.js";
  try{ new Function(fs.readFileSync(path.join(ROOT, "sw.js"), "utf8")); }catch(e){ return "sw.js: " + e.message; }
  return "";
}
async function site(){
  const up = async () => { try{ return (await fetch("http://localhost:" + SITE + "/spendly.html")).ok; }catch(e){ return false; } };
  if (!await up()){ require("../serve.js"); for (let i = 0; i < 50 && !await up(); i++) await wait(100); }
  if (!await up()) throw new Error("the local server did not start on " + SITE);
}
function findBrowser(){
  const w = [process.env["ProgramFiles"], process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA].filter(Boolean);
  const l = [process.env.CHROME, ...w.flatMap(d => [d + "/Google/Chrome/Application/chrome.exe", d + "/Microsoft/Edge/Application/msedge.exe"]),
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/microsoft-edge", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
  const f = l.find(x => x && fs.existsSync(x)); if (!f) throw new Error("no Chrome or Edge found; set CHROME to where it is"); return f;
}
/* One line to the browser. Every page is spoken to through it. */
async function connect(url){
  const ws = new WebSocket(url), asked = new Map(); let k = 0; await new Promise((y, n) => { ws.onopen = y; ws.onerror = () => n(new Error("the browser did not answer")); });
  ws.onmessage = m => { const j = JSON.parse(m.data), q = asked.get(j.id); if (!q) return; asked.delete(j.id); if (j.error) q[1](new Error(j.error.message)); else q[0](j.result); };
  ws.onclose = () => { asked.forEach(q => q[1](new Error("the browser closed"))); asked.clear(); };
  return (method, params = {}, sessionId) => new Promise((y, n) => { asked.set(++k, [y, n]); ws.send(JSON.stringify({ id: k, method, params, sessionId })); });
}
async function browser(){
  if (process.env.CDP) return { send: await connect((await (await fetch(`http://127.0.0.1:${process.env.CDP}/json/version`)).json()).webSocketDebuggerUrl), end: async () => {} };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spendly-checks-"));
  const p = spawn(findBrowser(), ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + dir, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--mute-audio", ...(process.platform === "linux" ? ["--no-sandbox"] : []), "about:blank"], { stdio: "ignore" });
  const gone = new Promise(r => p.once("exit", r)); let at = null;
  for (let i = 0; i < 300 && !at; i++){ await wait(100); try{ at = fs.readFileSync(path.join(dir, "DevToolsActivePort"), "utf8").trim().split("\n"); if (at.length < 2) at = null; }catch(e){} }
  if (!at){ p.kill(); throw new Error("the browser did not start"); }
  const send = await connect(`ws://127.0.0.1:${at[0].trim()}${at[1].trim()}`);
  /* Asked to close, not stopped: a browser that is cut off can leave empty windows behind. */
  return { send, end: async () => { send("Browser.close").catch(() => {}); await Promise.race([gone, wait(8000).then(() => p.kill())]); for (let i = 0; i < 10; i++){ try{ fs.rmSync(dir, { recursive: true, force: true }); break; }catch(e){ await wait(300); } } } };
}
let made = 0;
async function check(send, [file, w, h]){
  const t0 = Date.now(), { targetId } = await send("Target.createTarget", { url: "about:blank", newWindow: true });   /* a page behind another is not drawn */
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }), tell = (m, p) => send(m, p, sessionId);
  const run = async e => { const r = await tell("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true, replMode: true, userGesture: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result.value; };
  const until = async (e, ms) => { const t = Date.now(); while (Date.now() - t < ms){ try{ if (await run(e)) return true; }catch(x){} await wait(250); } return false; };
  try{
    await tell("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await tell("Emulation.setTimezoneOverride", { timezoneId: "Asia/Manila" });
    /* GitHub's machine has animations turned off. They are part of what is checked. */
    await tell("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
    await tell("Page.navigate", { url: `http://check${++made}.localhost:${SITE}/index.html#/overview` });
    if (!await until(`!!document.querySelector('#view [data-act="sample"]')`, 30000)) throw new Error("the app did not open");
    await run(`document.querySelector('#view [data-act="sample"]').click(); 1`); if (!await until(`!!document.querySelector("#view .hero-v")`, 15000)) throw new Error("the sample data did not load");
    await wait(600); await tell("Page.reload"); await wait(1500); if (!await until(`!!(window.__opus && document.querySelector("#view .hero-v"))`, 30000)) throw new Error("the app did not open again"); await wait(1200);
    const kept = `JSON.stringify([...Object.keys(localStorage), ...(indexedDB.databases ? (await indexedDB.databases()).map(d => "store " + d.name) : [])])`, had = JSON.parse(await run(kept));
    await run(`window.__r = 0; (async () => (0, eval)(await fetch("/source/audit-test/${file}", { cache: "reload" }).then(r => r.text())))().then(r => { __r = r; }, e => { __r = { err: String(e && e.stack || e) }; }); 1`);
    if (!await until("!!window.__r", 480000)) throw new Error("it did not finish in 8 minutes");
    const r = JSON.parse(await run("JSON.stringify(__r)"));
    await wait(300); const left = JSON.parse(await run(kept)).filter(k => !had.includes(k)).map(k => "left behind: " + k);
    if (r.err || r.refused) return { bad: [r.err || r.refused], time: secs(t0) };
    if (file === "probe.js"){ const bad = left.concat(["overflow", "contrast", "clipped"].flatMap(k => r[k].map(x => k + ": " + (typeof x === "string" ? x : JSON.stringify(x))))); return { bad, said: "nothing runs over, is cut off or is too faint", time: secs(t0) }; }
    return { bad: r.total > 0 ? r.fails.concat(left) : ["it ran no checks"], said: r.passed + " of " + r.total, time: secs(t0) };
  }catch(e){ return { bad: [e.message], time: secs(t0) }; }
  finally{ await run("localStorage.clear(); 1").catch(() => {}); await send("Target.closeTarget", { targetId }).catch(() => {}); }
}
(async () => {
  const t0 = Date.now(), old = sameAsSource(); if (old && process.env.GITHUB_ACTIONS) console.log("::error::" + old); console.log(old ? "FAIL  " + old : "ok    index.html is what the source makes");
  await site(); const b = await browser(), name = ([f, w, h]) => `${f.replace(".js", "")} ${w}×${h}`, again = []; let bad = old ? 1 : 0;
  const say = (j, r) => console.log((r.bad.length ? "FAIL  " : "ok    ") + name(j) + "  " + (r.said || "") + "  " + r.time + r.bad.map(x => "\n        " + x).join(""));
  /* On GitHub a failure is also a note on the run's page, readable without opening the log. */
  const note = (j, r) => { if (process.env.GITHUB_ACTIONS) console.log("::error title=" + name(j).replace(/[:,]/g, " ") + "::" + r.bad.slice(0, 12).join("\n").slice(0, 3000).replace(/%/g, "%25").replace(/\r/g, "").replace(/\n/g, "%0A")); };
  const line = JOBS.slice();
  await Promise.all(Array.from({ length: SIDE }, async () => { while (line.length){ const j = line.shift(), r = await check(b.send, j); say(j, r); if (r.bad.length) again.push(j); } }));
  for (const j of again){ console.log("once more, on its own:"); const r = await check(b.send, j); say(j, r); if (r.bad.length){ bad++; note(j, r); } }
  await b.end(); console.log(bad ? `\n${bad} did not pass, ${secs(t0)}` : `\nAll passed${again.length ? ", " + again.length + " only at the second go" : ""}, ${secs(t0)}`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("FAIL  " + e.message); process.exit(1); });
