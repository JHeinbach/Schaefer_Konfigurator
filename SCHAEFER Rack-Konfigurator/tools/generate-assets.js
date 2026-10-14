/* Erzeugt die mitgelieferten fotorealistischen Bilder (Pathtracing) – nur für die Entwicklung, nie beim Nutzer.
   Aufruf: index.html?gen=1 öffnen und in der Konsole
     const G = await import('/tools/generate-assets.js');
     G.start({ presets: true, options: true });     // alles
     G.start({ presets: ['dc'], views: ['perf'] });  // gezielt
   Arbeitsweise:
   • Warteschlange in localStorage – nach einem GPU-Fehler lädt die Seite neu und setzt fort (frischer Zustand,
     keine Folgefehler wie schwarze Materialien). Mit ?gen=1 startet die Fortsetzung automatisch.
   • GPU-schonend: kleine Kacheln, nach jeder Kachel Synchronisation und Pause (Photo.render gentle).
   • Jede Aufnahme wird gegen ein Echtzeitbild derselben Pose geprüft (Plausibilität).
   Nach Änderungen an Modell, Licht oder Kamera: SHOT_VERSION in 73-ui-shell.js erhöhen und neu erzeugen. */
const RK = window.RK;
const QKEY = 'rk-gen-queue', LKEY = 'rk-gen-log';
const wait = ms => new Promise(r => setTimeout(r, ms));
const up = async (path, blob) => { const r = await fetch('/__asset/' + path, { method: 'POST', body: blob }); if (!r.ok) throw new Error(path + ' ' + r.status); };
const hash = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
const toBlob = (cv, q = 0.9) => new Promise(r => cv.toBlob(r, 'image/webp', q));
export const log = JSON.parse(localStorage.getItem(LKEY) || '[]');
const note = t => { log.push(`${new Date().toLocaleTimeString('de-DE')} ${t}`); localStorage.setItem(LKEY, JSON.stringify(log.slice(-400))); console.log('[gen]', t); };
function thumb(cv, tw, th) {
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const sc = Math.max(tw / cv.width, th / cv.height), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.drawImage(cv, (tw - cv.width * sc) / 2, (th - cv.height * sc) / 2, cv.width * sc, cv.height * sc); return c;
}
async function setState(st) {
  RK.App.project = null;   // nie das Projekt des Nutzers überschreiben
  const before = RK.Stage.root.children[0];
  RK.set(() => RK.normalize(structuredClone(st)), { fit: true, quiet: true });
  for (let i = 0; i < 200 && (RK.Stage.root.children[0] === before || RK.App.building); i++) await wait(60);
  await wait(300);
  RK.Stage.setDoors('closed', true);
}
function prepare() {
  window.__noBackground = true;
  RK.Shell.setScene('studio'); Object.assign(RK.App.ui, { sides: false, dims: false, doors: false, sel: null });
}
const presetState = k => ({ ...structuredClone(RK.DEFAULT_STATE), ...structuredClone(RK.PRESETS[k].state), preset: k });

/* ---------- Optionsbilder: je Baureihe eine Referenzkonfiguration ---------- */
const COOL_SHOT = { passive: 'hero', roof2: 'top', roof4: 'top', roof6: 'top', filter: 'hero', filterL: 'hero', ntFan: 'hero', slotIn: 'open', wallCooler: 'hero', sideCooler: 'hero', backCooler: 'rear', dlc: 'rearOpen' };
function plan(series) {
  const S = RK.SERIES[series], out = [];
  if (series === 'is1') {
    out.push(...[['server', { doorFront: 'perf', doorRear: 'perf', compartments: 1 }], ['network', { doorFront: 'glass', doorRear: 'steel', compartments: 1, base: 'plinthVent' }], ['colo2', { compartments: 2, doorFront: 'perf', doorRear: 'perf' }], ['colo3', { compartments: 3, doorFront: 'perf', doorRear: 'perf' }]].map(([v, p]) => ['type', v, p, 'hero']));
    out.push(...['entry', 'closed', 'closedRaised'].map(v => ['roof', v, { roof: v, cooling: 'passive' }, 'top']));
  }
  if (series === 'px') out.push(...[['perf', { doorFront: 'perf', doorRear: 'perf' }], ['glass', { doorFront: 'glass', doorRear: 'steel' }], ['wall', { doorFront: 'glass', doorRear: 'backwall' }]].map(([v, p]) => ['pxType', v, p, 'hero']));
  if (series === 'nt') out.push(...Object.keys(S.variants).map(v => ['ntVariant', v, { ntVariant: v }, 'hero']));
  const fronts = series === 'nt' ? ['glass', 'perf'] : S.frontDoors, rears = series === 'nt' ? [] : S.rearDoors;
  out.push(...fronts.map(v => ['doorFront', v, series === 'nt' ? { doorFront: v, ntVariant: 'mini' } : { doorFront: v }, 'door']));
  out.push(...rears.map(v => ['doorRear', v, { doorRear: v }, 'rearDoor']));
  out.push(...S.bases.map(v => ['base', v, { base: v }, series === 'nt' ? 'hero' : 'base']));
  const cool = series === 'nt' ? ['passive', 'ntFan'] : S.cooling;
  out.push(...cool.map(v => ['cooling', v, { cooling: v }, COOL_SHOT[v] || 'hero']));
  const locks = series === 'nt' ? ['std', 'cyl'] : Object.keys(RK.LOCKS);
  out.push(...locks.map(v => ['lock', v, { lock: v }, 'handle']));
  return out;
}
const REF = {
  is1: () => ({ ...structuredClone(RK.DEFAULT_STATE), series: 'is1', width: 800, he: 43, depth: 1000, doorFront: 'perf', doorRear: 'perf', base: 'feet', roof: 'entry', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed', containment: 'none', compartments: 1 }),
  px: () => ({ ...structuredClone(RK.DEFAULT_STATE), ...structuredClone(RK.PRESETS.smb.state) }),
  nt: () => ({ ...structuredClone(RK.DEFAULT_STATE), ...structuredClone(RK.PRESETS.office.state) }),
};

/* ---------- Warteschlange ---------- */
export function start({ presets = false, views = null, options = false, series = ['is1', 'px', 'nt'] } = {}) {
  const jobs = [];
  const pk = presets === true ? Object.keys(RK.PRESETS) : presets || [];
  for (const k of pk) { for (const v of RK.Shell.views.list) if (!views || views.includes(v.id)) jobs.push({ t: 'view', k, v: v.id }); jobs.push({ t: 'manifest', k }); }
  if (options) for (const se of series) for (const color of RK.SERIES[se].colors) plan(se).forEach((p, i) => jobs.push({ t: 'opt', se, color, i }));
  localStorage.setItem(QKEY, JSON.stringify(jobs)); localStorage.setItem(LKEY, '[]'); log.length = 0;
  note(`Start: ${jobs.length} Aufträge`);
  return resume();
}
export function stop() { localStorage.removeItem(QKEY); note('angehalten'); }
export const pending = () => JSON.parse(localStorage.getItem(QKEY) || '[]').length;
export async function resume() {
  if (!pending()) return 'leer';
  prepare();
  const cur = { key: null };
  let jobs;
  while ((jobs = JSON.parse(localStorage.getItem(QKEY) || '[]')).length) {
    const j = jobs[0];
    const ok = await runJob(j, cur);
    if (ok === 'reload') { note(`GPU-Fehler bei ${j.t === 'view' ? j.k + '/' + j.v : JSON.stringify(j)} – Seite wird neu geladen`); await wait(1500); location.reload(); return 'neu laden'; }
    jobs = JSON.parse(localStorage.getItem(QKEY) || '[]'); jobs.shift(); localStorage.setItem(QKEY, JSON.stringify(jobs));
  }
  note('fertig'); window.genDone = true; return 'fertig';
}
async function runJob(j, cur) {
  if (j.t === 'manifest') {
    const old = await fetch('/assets/views/manifest.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const man = { version: RK.Shell.views.version, ext: 'webp', w: 2160, h: 900, hq: true, entries: old && old.version === RK.Shell.views.version ? old.entries : {} };
    if (cur.key !== 'p:' + j.k) { await setState(presetState(j.k)); cur.key = 'p:' + j.k; }
    man.entries[RK.Shell.views.keyFor(1.5)] = { dir: j.k, name: RK.PRESETS[j.k].name };
    await up('views/manifest.json', new Blob([JSON.stringify(man, null, 1)]));
    note(`Manifest: ${j.k}`); return true;
  }
  let st, shot, path, w, h, samples, final, stKey;
  if (j.t === 'view') { st = presetState(j.k); shot = j.v; path = `views/${j.k}/${j.v}`; w = 2160; h = 900; samples = 160; final = true; stKey = 'p:' + j.k; }
  else {
    const [key, v, patch, sh] = plan(j.se)[j.i];
    path = `options/${j.se}/${j.color}/${key}-${v}`; shot = sh; w = 800; h = 600; samples = 128; final = false;
    st = RK.normalize({ ...REF[j.se](), color: j.color, ...structuredClone(patch) });
    const keeps = x => Object.keys(patch).every(k => JSON.stringify(x[k]) === JSON.stringify(patch[k]));
    if (!keeps(st)) {
      await setState({ ...REF[j.se](), color: j.color }); cur.key = null;
      const n = await RK.Feas.solve(structuredClone(patch));
      if (!n || !keeps(n)) { note(`übersprungen (nicht lieferbar): ${path}`); return true; }
      st = n;
    }
    stKey = JSON.stringify(st);
  }
  if (cur.key !== stKey) { await setState(st); cur.key = stKey; }
  const t0 = performance.now();
  const ref = await RK.Stage.renderShot(shot, 720, Math.round(720 * h / w), { samples: 8, chunk: 8 });
  const cv = await RK.Photo.render(RK.App.state, `gen:${hash(stKey)}`, shot, { w, h, samples, final, ref });
  if (!cv) {
    const q = JSON.parse(localStorage.getItem(QKEY) || '[]'); q[0] = { ...j, tries: (j.tries || 0) + 1 };
    if (q[0].tries > 3) { note(`FEHLER endgültig: ${path}`); return true; }
    localStorage.setItem(QKEY, JSON.stringify(q)); return 'reload';
  }
  await up(`${path}.webp`, await toBlob(cv, j.t === 'view' ? 0.92 : 0.9));
  if (j.t === 'view') await up(`${path}-t.webp`, await toBlob(thumb(cv, 276, 156), 0.86));
  note(`${path} ${Math.round((performance.now() - t0) / 1000)} s`);
  return true;
}
