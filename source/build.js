/* Builds the app, ../index.html, from spendly.html.
 *
 *   node source/build.js        (from the repository root)
 *
 * spendly.html is the copy that is worked on and tested here. The app is the
 * same file with these things changed for where it lives:
 *   - the manifest and icons are addressed from the root;
 *   - the service worker the earlier build used (./sw.js) is registered, so the
 *     app still opens offline and updates itself in the background;
 *   - nothing else. Bump VERSION in sw.js whenever index.html changes, or phones
 *     keep the old copy one open longer.
 */
const fs = require("fs"), path = require("path");
const here = __dirname, root = path.resolve(here, "..");
const src = path.join(here, "spendly.html"), out = path.join(root, "index.html");
if (path.basename(out) !== "index.html" || !fs.existsSync(path.join(root, "sw.js"))) throw new Error("not the repository root: " + root);
let s = fs.readFileSync(src, "utf8");
const once = (from, to, what) => { const n = s.split(from).length - 1; if (n !== 1) throw new Error(`${what}: expected 1 match, found ${n}`); s = s.replace(from, () => to); };
once('<link rel="manifest" href="../manifest.webmanifest">', '<link rel="manifest" href="manifest.webmanifest">', "manifest");
/* The icons carry a version in their names (icon-v2-…). A phone or browser that
   saved the old picture under the old name has to fetch the new one; the same
   name with new bytes was kept from the old cache. Rename again for a new picture. */
once('<link rel="apple-touch-icon" href="../icon-v2-180.png">', '<link rel="apple-touch-icon" href="icon-v2-180.png">', "touch icon");
once('<link rel="icon" href="../icon-v2.svg" type="image/svg+xml">', '<link rel="icon" href="icon-v2.svg" type="image/svg+xml">', "favicon");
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
for (const ref of ['href="manifest.webmanifest"', 'href="icon-v2.svg"', 'href="icon-v2-180.png"']) if (!s.includes(ref)) throw new Error("missing " + ref);
for (const f of ["manifest.webmanifest", "icon-v2.svg", "icon-v2-180.png", "icon-v2-192.png", "icon-v2-512.png", "sw.js"]) if (!fs.existsSync(path.join(root, f))) throw new Error("the root has no " + f);
/* The manifest and the worker's shell must name the same icons the page does. */
for (const f of ["manifest.webmanifest", "sw.js"]){ const t = fs.readFileSync(path.join(root, f), "utf8"); if (/icon-(180|192|512)\.png|[\/"']icon\.svg/.test(t)) throw new Error(f + " still names an icon without its version"); }
const re = /<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g; let m, k = 0;
while ((m = re.exec(s))) { new Function(m[1]); k++; }
fs.writeFileSync(out, s);
console.log("wrote", out, Math.round(s.length / 1024) + "KB,", k, "scripts parse");
