/* Builds the app, ../index.html, from spendly.html and the files it names.
 *
 *   node source/build.js        (from the repository root)
 *
 * spendly.html is the frame. Each "@part" line in it is replaced by that file,
 * in the order they stand there. The order matters: a later style wins over an
 * earlier one, and a script file uses what the files before it have made.
 *
 * While working, http://dev.localhost:8899/spendly.html (node source/serve.js) is the same
 * thing joined afresh at every load, without the service worker. Bump VERSION in
 * sw.js whenever index.html changes, or phones keep the old copy one open longer.
 */
const fs = require("fs"), path = require("path");
const here = __dirname, root = path.resolve(here, "..");

/* The whole page, joined. Every part must exist, and every file must be used once. */
function join(){
  const used = [], PART = /^\/\* @part (\S+) \*\/\n/gm;
  const page = fs.readFileSync(path.join(here, "spendly.html"), "utf8").replace(/^.*<!-- @note .*-->\n/gm, "")
    .replace(PART, (_, f) => { used.push(f); return fs.readFileSync(path.join(here, f), "utf8"); });
  if (/@part |@note /.test(page)) throw new Error("a @part or @note line was not understood");
  const files = ["styles", "shared", "pages", "forms"].flatMap(d => fs.readdirSync(path.join(here, d)).map(f => d + "/" + f));
  const twice = used.filter((f, i) => used.indexOf(f) !== i), left = files.filter(f => !used.includes(f));
  if (twice.length || left.length) throw new Error("named twice: " + (twice.join(", ") || "none") + "; not named in spendly.html: " + (left.join(", ") || "none"));
  return page;
}
/* index.html as it is written: the joined page, with its icon, its stamp and
   the service worker. */
function page(){
  if (!fs.existsSync(path.join(root, "sw.js"))) throw new Error("not the repository root: " + root);
  let s = join();
  const once = (from, to, what) => { const n = s.split(from).length - 1; if (n !== 1) throw new Error(`${what}: expected 1 match, found ${n}`); s = s.replace(from, () => to); };
  /* The icons carry a version in their names (icon-v2-…). A phone or browser that
     saved the old picture under the old name has to fetch the new one; the same
     name with new bytes was kept from the old cache. Rename again for a new picture. */
  /* The small icon travels inside the page, so index.html is whole by itself. */
  once('<link rel="icon" href="icons/icon-v2.svg" type="image/svg+xml">', '<link rel="icon" href="data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, "icons", "icon-v2.svg")).toString("base64") + '" type="image/svg+xml">', "favicon");
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
  once("</body>", `<script>
/* The build, stamped. The earlier build's Settings › About › "Check for a
   newer version" reads this line from the server and reloads when it differs,
   which is how a phone still on that build is brought onto this one. */
var APP_BUILD = "spendly-${stamp}";
/* Offline: the service worker keeps a copy of this page, so it opens with no
   signal, and fetches any newer copy in the background for next time. A
   worker cannot register from file://, which is how this file is opened on a
   desktop, so it is only asked for on a secure origin. */
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1"))
  addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => {}); });
</script>
</body>`, "service worker");
  for (const ref of ['href="manifest.webmanifest"', 'href="icons/icon-v2-180.png"']) if (!s.includes(ref)) throw new Error("missing " + ref);
  for (const f of ["manifest.webmanifest", "icons/icon-v2.svg", "icons/icon-v2-180.png", "icons/icon-v2-192.png", "icons/icon-v2-512.png", "sw.js"]) if (!fs.existsSync(path.join(root, f))) throw new Error("the root has no " + f);
  /* The manifest and the worker's shell must name the same icons the page does. */
  for (const f of ["manifest.webmanifest", "sw.js"]){ const t = fs.readFileSync(path.join(root, f), "utf8"); if (/icon-(180|192|512)\.png|[\/"']icon\.svg/.test(t)) throw new Error(f + " still names an icon without its version"); }
  const re = /<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g; let m, k = 0;
  while ((m = re.exec(s))) { new Function(m[1]); k++; }
  if (k < 2) throw new Error("the page has lost a script");
  return s;
}
module.exports = { join, page };

if (require.main === module){
  const out = path.join(root, "index.html"), s = page();
  fs.writeFileSync(out, s);
  console.log("wrote", out, Math.round(s.length / 1024) + "KB");
}
