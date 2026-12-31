/* ---- photos and files ----
   An entry can hold up to six. What it keeps is only their names and sizes;
   the files themselves sit in this browser's own file store (IndexedDB),
   apart from the books, so they never slow a save, a sync or a backup. A
   photo is made smaller first, to 1,600 pixels on its long side, which keeps
   a receipt readable at a few hundred KB. Files stay on the device they were
   added on: other devices see that there is one, not what is in it.
   A file nothing refers to any more is cleared a day later, at start-up; one
   whose entry was deleted is kept for as long as that can be undone. */
const Files = (() => {
  const DB = "opus.generated.files", MAX = 6, CAP = 5 * 1024 * 1024, EDGE = 1600, PIC = /^image\/(jpeg|png|gif|webp|avif|bmp)$/i, ID = /^f_[a-z0-9]+$/;
  let db = null, busy = 0;
  const flag = v => { try{ if (v === undefined) return localStorage.getItem(DB); if (v) localStorage.setItem(DB, v); else localStorage.removeItem(DB); }catch(e){} return null; };
  const open = () => db || (db = new Promise((yes, no) => { const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("files", { keyPath: "id" });
    q.onsuccess = () => { const d = q.result; d.onversionchange = () => { d.close(); db = null; }; d.onclose = () => { db = null; }; yes(d); };
    q.onerror = () => no(q.error); }).catch(e => { db = null; throw e; }));
  const run = async (mode, fn) => { const d = await open(); return new Promise((yes, no) => { const t = d.transaction("files", mode), q = fn(t.objectStore("files")); t.oncomplete = () => yes(q ? q.result : undefined); t.onerror = t.onabort = () => no(t.error || new Error("The file store failed.")); }); };
  const put = async list => { await run("readwrite", s => { list.forEach(r => s.put(r)); }); if (!flag()) flag("1"); };
  const get = async id => flag() ? run("readonly", s => s.get(id)) : undefined;
  const sizeText = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, "") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  const ext = m => ((/\.([a-z0-9]{1,5})$/i.exec(m.name) || [])[1] || "file").toUpperCase();
  /* A photo is redrawn smaller. Anything that cannot be drawn, or would not get smaller, is kept as it is. */
  async function small(f){
    const as = { name: String(f.name || "Photo").slice(-120), type: String(f.type || "").toLowerCase(), blob: f };
    if (!/^image\//.test(as.type) || /gif|svg/.test(as.type)) return as;
    try{
      const b = await createImageBitmap(f, { imageOrientation: "from-image" }), k = Math.min(1, EDGE / Math.max(b.width, b.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close();
      const out = await new Promise(r => c.toBlob(r, "image/jpeg", .8)); c.width = c.height = 0;
      if (out && (out.size < f.size || !PIC.test(as.type))) return { name: as.name.replace(/\.[a-z0-9]{1,5}$/i, "") + ".jpg", type: "image/jpeg", blob: out };
    }catch(e){}
    return as;
  }
  const formOf = () => dlg.querySelector('form[data-form="tx"]');
  const said = d => busy ? "Adding…" : !(d.files || []).length ? "None" : d.files.length + " · " + sizeText(d.files.reduce((s, m) => s + m.size, 0));
  const tiles = d => (d.files || []).map(m => `<div class="att-t"><button type="button" class="att-o" data-act="file-open" data-id="${esc(m.id)}" aria-label="Open ${esc(m.name)}" title="${esc(m.name)}"><span>${icon("file", 20)}${esc(ext(m))}</span></button><button type="button" class="att-x" data-act="file-drop" data-id="${esc(m.id)}" aria-label="Remove ${esc(m.name)}">${icon("x", 13)}</button><small class="truncate">${esc(m.name)}</small></div>`).join("");
  const row = d => `<div class="field full att"><button type="button" class="btn adv-btn" data-act="file-add">${icon("clip", 16)}<span>Photos and files</span><span class="adv-v">${said(d)}</span>${icon("plus", 14)}</button><div class="att-l">${tiles(d)}</div><input type="file" multiple hidden data-attach aria-label="Photos and files"></div>`;
  function paint(){ const f = formOf(); if (!f || !draft) return; f.querySelector(".att .adv-v").textContent = said(draft); f.querySelector(".att-l").innerHTML = tiles(draft); fill(f); moreSum(f); }
  /* The pictures are put in once they have been read; a file that is not here says so by staying a name. */
  async function fill(root){
    for (const el of root.querySelectorAll(".att-o:not([data-ok])")){ el.dataset.ok = "1"; let r; try{ r = await get(el.dataset.id); }catch(e){}
      if (!el.isConnected) continue;
      if (!r){ el.classList.add("away"); el.title = "On the device it was added on"; continue; }
      if (!PIC.test(r.type)) continue;
      const u = URL.createObjectURL(new Blob([r.blob], { type: r.type })), im = new Image(); im.alt = ""; im.onload = () => { if (el.isConnected) el.replaceChildren(im); URL.revokeObjectURL(u); }; im.onerror = () => URL.revokeObjectURL(u); im.src = u; }
  }
  async function add(list){
    const d = draft, no = []; if (!d || !list.length) return;
    d.files = d.files || []; busy++; paint();
    try{ for (const f of list){
      if (d.files.length >= MAX){ no.push("An entry holds up to " + MAX + " files, so the rest were left out."); break; }
      const s = await small(f);
      if (!s.blob.size){ no.push("“" + s.name + "” is empty."); continue; }
      if (s.blob.size > CAP){ no.push("“" + s.name + "” is " + sizeText(s.blob.size) + ". A file can be up to 5 MB."); continue; }
      const m = { id: uid("f"), name: s.name, type: s.type, size: s.blob.size };
      await put([{ ...m, blob: s.blob, at: Date.now() }]); d.files.push(m); if (draft === d) paint(); } }
    catch(e){ no.push("The file could not be kept. This browser's storage is full, or it does not allow files to be stored."); }
    finally{ busy--; if (draft === d) paint(); no.forEach(t => toast(t, { tone: "neg", ms: 6000 })); }
    /* Asked once, so the browser does not clear the files when it runs short of room. */
    try{ if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) navigator.storage.persist().catch(() => {}); }catch(e){}
  }
  /* One file kept for something other than an entry: the photo of a receipt being split. */
  async function keep(f){ const s = await small(f); if (!s.blob.size || s.blob.size > CAP) return null; const m = { id: uid("f"), name: s.name, type: s.type, size: s.blob.size }; await put([{ ...m, blob: s.blob, at: Date.now() }]); return m; }
  const drop = id => { if (!draft) return; draft.files = (draft.files || []).filter(m => m.id !== id); paint(); const b = dlg.querySelector('[data-act="file-add"]'); if (b) b.focus({ preventScroll: true }); };
  /* Pictures open here. A PDF opens in its own tab. Anything else is only ever
     downloaded: opened here, a page or a drawing could run as part of this app. */
  let url = "";
  async function show(id){
    const m = ((draft && draft.files) || []).concat(Splitter.files()).find(x => x.id === id); if (!m) return; let r; try{ r = await get(id); }catch(e){}
    if (!r) return toast("“" + m.name + "” is on the device it was added on. Files do not travel with sync.", { ms: 5000 });
    const pic = PIC.test(r.type), pdf = r.type === "application/pdf"; free(); url = URL.createObjectURL(new Blob([r.blob], { type: pic || pdf ? r.type : "application/octet-stream" }));
    fdlg.innerHTML = `<header class="dlg-h"><h2 id="fv-t" class="truncate">${esc(m.name)}</h2><button type="button" class="icon-btn" data-act="file-close" aria-label="Close" data-label="Close">${icon("x")}</button></header>
      <div class="fv-b">${pic ? `<img src="${url}" alt="${esc(m.name)}">` : `<div class="fv-f">${icon("file", 40)}<b>${esc(ext(m))}</b></div>`}</div>
      <footer class="dlg-f"><span class="muted">${sizeText(m.size)}</span><span class="grow"></span><a class="btn" href="${url}" download="${esc(m.name)}">${icon("download", 15)}Download</a>${pdf ? `<a class="btn btn-primary" href="${url}" target="_blank" rel="noopener">Open</a>` : ""}</footer>`;
    if (!fdlg.open) fdlg.showModal();
  }
  const free = () => { const u = url; url = ""; if (u) setTimeout(() => URL.revokeObjectURL(u), 60000); };
  fdlg.addEventListener("close", () => { free(); fdlg.innerHTML = ""; });
  /* Every file some entry refers to, now or if a change is undone. */
  function wanted(){ const s = new Set(), add = t => ((t && t.files) || []).forEach(m => s.add(m.id)); S.tx.forEach(add); add({ files: Splitter.files() });
    const bills = list => add({ files: Splitter.photos(list) });
    [...past, ...future].forEach(h => { [h.before, h.after].forEach(b => { if (b){ const d = JSON.parse(b); d.tx.forEach(add); bills(d.splits); } }); if (h.split) bills([JSON.parse(h.split.cur), ...JSON.parse(h.split.past)]); });
    [...past, ...future, ...log].forEach(h => { const p = h.patch || {}; (p.tx || []).forEach(([, b, a]) => { add(b); add(a); }); (p.splits || []).forEach(([, b, a]) => bills([b, a])); }); return s; }
  async function sweep(){
    const f = flag(); if (!f || broken) return;   /* with the records unreadable, no file can be told to be unwanted */
    try{ const all = await run("readonly", s => s.getAll()), keep = wanted(), old = Date.now() - 864e5, go = all.filter(r => !keep.has(r.id) && (f === "erase" || !(r.at > old)));
      if (go.length) await run("readwrite", s => { go.forEach(r => s.delete(r.id)); });
      if (go.length === all.length){ (await open()).close(); db = null; indexedDB.deleteDatabase(DB); flag(""); } else if (f === "erase") flag("1"); }catch(e){}
  }
  /* Every file the records name, once each: a receipt can be on a split and on its entry. */
  const listed = () => [...new Map(S.tx.flatMap(t => t.files || []).concat(Splitter.photos(S.splits)).map(m => [m.id, m])).values()];
  /* A backup that holds the files too, each as text. */
  async function pack(){ const out = {};
    for (const m of listed()){ let r; try{ r = await get(m.id); }catch(e){} if (!r) continue;
      out[m.id] = await new Promise((yes, no) => { const q = new FileReader(); q.onload = () => yes(String(q.result).split(",")[1] || ""); q.onerror = () => no(q.error); q.readAsDataURL(r.blob); }); }
    return out; }
  async function unpack(files){ const list = [];
    for (const m of listed()){ const t = files && Object.prototype.hasOwnProperty.call(files, m.id) ? files[m.id] : null; if (typeof t !== "string" || !ID.test(m.id)) continue;
      try{ const b = Uint8Array.from(atob(t), c => c.charCodeAt(0)); list.push({ id: m.id, name: String(m.name), type: String(m.type || ""), size: b.length, blob: new Blob([b], { type: String(m.type || "") }), at: Date.now() }); }catch(e){} }
    if (list.length) await put(list); return list.length; }
  return { row, fill, add, keep, drop, show, sweep, pack, unpack, listed, sizeText, erase: () => { if (flag()) flag("erase"); }, get busy(){ return busy > 0; } };
})();
