/* A static server for trying the app locally. It serves the REPO ROOT (its own
   parent), so index.html is at /, on http://localhost:8899.
   /spendly.html is the app as it is worked on: the files in source/, joined
   afresh at every load.

   no-store on everything: a cached copy would show the build before the last
   edit. */
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".json":"application/json",
  ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json",
  ".css":"text/css", ".md":"text/plain" };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  if (p === "/spendly.html"){
    let page, code = 200;
    try { page = require("../source/build.js").join(); } catch (e) { code = 500; page = "<pre>" + e.message.replace(/</g, "&lt;") + "</pre>"; }
    res.writeHead(code, { "Content-Type": "text/html", "Cache-Control": "no-store, no-cache, must-revalidate" }); res.end(page); return;
  }
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end("403"); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end("404 " + p); return; }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Pragma": "no-cache"
    });
    res.end(data);
  });
}).listen(8899, () => console.log("serving " + ROOT + " on 8899"));
