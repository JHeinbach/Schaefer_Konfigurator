/* =====================================================================
   PROJEKTE – automatische Speicherung (IndexedDB) + verknüpfter Ordner
   (File System Access API: Chrome/Edge). Jedes Projekt = eigene Datei
   „<Name>.rack.json“ im gewählten Projektverzeichnis.
   ---------------------------------------------------------------------
   Inhalt (alles im Modul Projects)
     1. IndexedDB öffnen (open)
     2. Projekt anlegen, Namen vergeben, Zustand bereinigen (newProject, nextName, stripState)
     3. Automatisch speichern (autosave)
     4. Verknüpfter Ordner (File System Access API)
     5. Datei-Format: exportable() / parseFile()
   ===================================================================== */
const Projects = (() => {
  const DB = 'schaefer-rack-konfigurator', VER = 1;
  let db = null, dirHandle = null, dirName = '', listeners = [];
  const supportsDir = 'showDirectoryPicker' in window;

  function open() {
    return new Promise((res, rej) => {
      if (!('indexedDB' in window)) { rej(new Error('IndexedDB nicht verfügbar')); return; }
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('projects')) { const s = d.createObjectStore('projects', { keyPath: 'id' }); s.createIndex('updated', 'updated'); }
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
      };
      r.onsuccess = () => { db = r.result; res(db); };
      r.onerror = () => rej(r.error);
    });
  }
  const tx = (store, mode = 'readonly') => db.transaction(store, mode).objectStore(store);
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function list() { if (!db) return []; const all = await req(tx('projects').getAll()); return all.sort((a, b) => b.updated - a.updated); }
  async function get(id) { return db ? req(tx('projects').get(id)) : null; }
  async function put(p) { if (!db) throw new Error('Die Gerätesicherung ist nicht verfügbar. Bitte die Konfiguration als Datei exportieren.'); await new Promise((resolve,reject)=>{const t=db.transaction('projects','readwrite');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||new Error('Sicherung abgebrochen'));t.objectStore('projects').put(p);}); emit(); if (dirHandle) try{await writeFile(p);}catch(e){statusCb('error',new Error('Gerätesicherung vorhanden; der verknüpfte Ordner konnte nicht aktualisiert werden.'));} }
  async function remove(id) { const p = await get(id); if (!p) return; await req(tx('projects', 'readwrite').delete(id)); emit(); if (dirHandle) { try { await dirHandle.removeEntry(fileName(p)); } catch (e) {} } }
  async function meta(key, val) { if (!db) return null; if (val === undefined) { const r = await req(tx('meta').get(key)); return r ? r.val : null; } await req(tx('meta', 'readwrite').put({ key, val })); }

  function newProject(state, name) {
    const now = Date.now();
    return { savedExplicit: false, id: 'p' + now.toString(36) + Math.random().toString(36).slice(2, 7), name: name || nextName(), customer: '', site: '', note: '', created: now, updated: now, state: stripState(state), thumb: null, net: 0, code: '' };
  }
  let counter = 0;
  function nextName() { const d = new Date(); counter++; return `Projekt ${d.toLocaleDateString('de-DE')} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`; }
  function stripState(s) { const o = clone(s); delete o._dropped; delete o._sysDropped; delete o._fixed; return o; }
  const safe = n => n.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Projekt';
  const fileName = p => `${safe(p.name)} (${p.id.slice(-5)}).rack.json`;

  // Automatisches Speichern (entprellt)
  let pending = null, timer = null, statusCb = () => {};
  function autosave(project, state, extra = {}) {
    Object.assign(project, extra, { state: stripState(state), updated: Date.now() });
    pending = clone(project); clearTimeout(timer); statusCb('saving');
    timer = setTimeout(async () => { const p = pending; pending = null; try { await put(p); statusCb('saved', p); } catch (e) { statusCb('error', e); } }, 600);
  }
  async function flush() { if (pending) { clearTimeout(timer); const p = pending; pending = null; await put(p); statusCb('saved', p); } }

  /* ---------- Ordner ---------- */
  async function linkFolder() {
    if (!supportsDir) throw new Error('Ihr Browser unterstützt keine Ordnerverknüpfung (Chrome oder Edge verwenden).');
    const h = await window.showDirectoryPicker({ id: 'schaefer-rack-projekte', mode: 'readwrite', startIn: 'documents' });
    dirHandle = h; dirName = h.name; await meta('dir', h);
    for (const p of await list()) await writeFile(p);
    emit(); return dirName;
  }
  async function restoreFolder(interactive = false) {
    const h = await meta('dir'); if (!h) return null;
    const perm = await h.queryPermission({ mode: 'readwrite' });
    if (perm === 'granted' || (interactive && (await h.requestPermission({ mode: 'readwrite' })) === 'granted')) { dirHandle = h; dirName = h.name; emit(); return dirName; }
    dirName = h.name; return null;
  }
  async function unlinkFolder() { dirHandle = null; dirName = ''; await meta('dir', null); emit(); }
  async function writeFile(p) {
    if (!dirHandle) return;
    const folder = p.savedExplicit === false ? await dirHandle.getDirectoryHandle('Angefangene Konfigurationen', {create:true}) : dirHandle;
    const fh = await folder.getFileHandle(fileName(p), { create: true });
    const w = await fh.createWritable(); await w.write(JSON.stringify(exportable(p), null, 2)); await w.close();
  }
  async function importFromFolder() {
    if (!dirHandle) return 0; let n = 0;
    for await (const [name, h] of dirHandle.entries()) {
      if (h.kind !== 'file' || !name.endsWith('.rack.json')) continue;
      try { const p = parseFile(await (await h.getFile()).text()); const ex = await get(p.id); if (!ex || ex.updated < p.updated) { await req(tx('projects', 'readwrite').put(p)); n++; } } catch (e) {}
    }
    emit(); return n;
  }
  function exportable(p) { return { format: 'schaefer-rack-projekt', version: 2, ...p }; }
  function parseFile(text) {
    const o = JSON.parse(text);
    if (o.format !== 'schaefer-rack-projekt' || !o.state) throw new Error('Keine gültige Projektdatei');
    delete o.format; delete o.version; return o;
  }
  async function importFile(file) { const p = parseFile(await file.text()); if (await get(p.id)) p.id = newProject(p.state).id; p.updated = Date.now(); await put(p); return p; }

  function emit() { listeners.forEach(f => f()); }
  return {
    open, list, get, put, remove, newProject, autosave, flush, linkFolder, restoreFolder, unlinkFolder, importFromFolder, importFile, exportable, fileName,
    onChange(f) { listeners.push(f); }, onStatus(f) { statusCb = f; },
    get folder() { return { linked: !!dirHandle, name: dirName, supported: supportsDir }; },
    meta,
  };
})();
