/* =====================================================================
   Mitarbeiterbereich – Produkt-Assistent: Schritt „Varianten“ (alle Konfigurationen auf einen Blick)
   ---------------------------------------------------------------------
   Inhalt
     1. Varianten bestimmen (shared/model-variants.js): alle Kombinationen der Merkmale, die das Modell verändern
     2. Jede Variante bauen, prüfen und als kleines Bild zeichnen (ein gemeinsamer Zeichner, nacheinander)
        Prüfungen: steht auf dem Boden, Einbauten passen, Einbauten überschneiden sich nicht, kein Teil
        ist zusammengeschrumpft, Modell ließ sich bauen
     3. Klick auf eine Variante: groß ansehen, Auswahl und Befunde; „Regel vorschlagen“, wenn ein Einbau
        mit Bedingung bei dieser Auswahl nicht passt
   ===================================================================== */
import { variantCandidates, geometryChars } from '/shared/model-variants.js';

const THUMB = [300, 240];
/**
 * @param {{ E: any, card: Function, btn: Function, esc: Function, icon: Function, changed: Function, toast: Function, paintStep: Function, frontless: Function, measure?: Function }} ctx
 *   frontless: Entwurf ohne Türen/Fronten (CAD), damit Einbauten auf den Bildern zu sehen sind
 */
export function createVariantsStep(ctx) {
  const { E, card, btn, esc, icon } = ctx;
  let run = 0;

  function html() {
    const m = E.def.model || {};
    if (!['glb', 'builder'].includes(m.type)) return card('Varianten', '', `<div class="note">${icon('info')}<span>Für diese Darstellung gibt es keine 3D-Varianten. Mit einem Baukasten oder einer CAD-Datei im Schritt „Grundprodukt“ zeigt dieser Schritt alle Konfigurationen als Bilder.</span></div>`);
    const list = variantCandidates(E.def, 48), geo = geometryChars(E.def);
    E.variants = { list, results: E.variants?.key === key(list) ? E.variants.results : [], key: key(list) };
    const open = E.variantOpen ?? null;
    const head = `<p class="lead-line">${list.length} Variante${list.length === 1 ? '' : 'n'} aus ${geo.length ? geo.map(c => `„${esc(c.name || c.id)}“`).join(', ') : 'der Standardauswahl'}${list.length >= 48 ? ' (Auswahl: jede Ausprägung mindestens einmal)' : ''}. Farben werden nicht einzeln gezeigt.</p><div id="variantSummary" class="variant-summary" aria-live="polite"></div>`;
    const grid = `<div class="variant-grid" id="variantGrid">${list.map((v, i) => `<button type="button" class="variant-card" data-act="openVariant" data-arg="${i}" aria-pressed="${open === i}"><span class="vimg" id="vimg-${i}"><span class="spinner"></span></span><span class="vlabel">${esc(v.label)}</span><span class="vstate" id="vstate-${i}">wird geprüft …</span></button>`).join('')}</div>`;
    return card('Alle Konfigurationen prüfen', 'Jede Variante wird gebaut, geprüft und gezeigt: steht auf dem Boden, Einbauten passen in ihr Fach, nichts überschneidet sich, nichts verschwindet. Klicken öffnet die Variante groß.', head + `<div id="variantDetail"></div>` + grid, btn('rerunVariants', '', 'Neu prüfen', 'ghost sm', 'rotate'));
  }
  const key = list => JSON.stringify([E.def.model, E.def.rules, E.def.characteristics, list.map(v => v.values)]);

  /** Nach dem Zeichnen des Schritts: Varianten nacheinander bauen, prüfen, abbilden */
  async function after() {
    if (E.step !== 'varianten' || !E.variants?.list.length) return;
    const gen = ++run, { list } = E.variants;
    await ctx.measure?.();   // Bauteilarten kennen, damit Türen auf den Bildern ausgeblendet werden können
    const [{ buildModel }, THREE, { disposeOwned }, kit] = await Promise.all([import('../builders/index.js'), import('three'), import('../stage.js'), import('../kit.js')]);
    const painter = E.variantPainter ||= createPainter(THREE, kit);
    for (let i = 0; i < list.length; i++) {
      if (gen !== run || E.step !== 'varianten') return;
      if (!E.variants.results[i]) {
        const result = { issues: [], img: '' };
        let root = null;
        try {
          root = await buildModel(ctx.frontless(), list[i].values);
          if (!root) result.issues.push({ level: 'fehler', message: 'Kein 3D-Modell für diese Auswahl.' });
          else { result.issues.push(...checkVariant(THREE, root)); result.img = painter.draw(root, THUMB); }
        } catch (e) { result.issues.push({ level: 'fehler', message: 'Modell lässt sich nicht bauen: ' + (e instanceof Error ? e.message : String(e)) }); }
        finally { if (root) disposeOwned?.(root); }
        if (gen !== run) return;
        E.variants.results[i] = result;
      }
      paintCard(i);
      await new Promise(r => setTimeout(r, 0));
    }
    paintSummary();
    if (E.variantOpen !== null && E.variantOpen !== undefined) openDetail(E.variantOpen);
  }
  function paintCard(i) {
    const r = E.variants.results[i]; if (!r) return;
    const img = document.getElementById('vimg-' + i), state = document.getElementById('vstate-' + i);
    if (img) img.innerHTML = r.img ? `<img src="${r.img}" alt="">` : icon('cube', 'xl');
    const bad = r.issues.filter(x => x.level === 'fehler').length, warn = r.issues.length - bad;
    if (state) { state.className = 'vstate ' + (bad ? 'bad' : warn ? 'warn' : 'good'); state.innerHTML = bad ? `${icon('warn', 's')} ${bad} Fehler` : warn ? `${icon('info', 's')} ${warn} Hinweis${warn === 1 ? '' : 'e'}` : `${icon('check', 's')} in Ordnung`; }
  }
  function paintSummary() {
    const res = E.variants.results.filter(Boolean), bad = res.filter(r => r.issues.length).length;
    const el = document.getElementById('variantSummary'); if (!el) return;
    el.className = 'variant-summary ' + (bad ? 'warn' : 'good');
    el.innerHTML = bad ? `${icon('warn', 's')} ${bad} von ${res.length} Varianten brauchen Ihre Aufmerksamkeit – Variante anklicken für Details.` : `${icon('check', 's')} Alle ${res.length} Varianten in Ordnung.`;
  }
  async function openDetail(i) {
    E.variantOpen = i;
    for (const b of document.querySelectorAll('.variant-card')) b.setAttribute('aria-pressed', String(b.dataset.arg === String(i)));
    const v = E.variants.list[i], r = E.variants.results[i], el = document.getElementById('variantDetail'); if (!el || !v) return;
    const suggest = (r?.issues || []).filter(x => x.insert && (E.def.model.inserts || []).find(ins => ins.id === x.insert)?.when?.length);
    el.innerHTML = `<div class="variant-detail"><div class="vbig" id="vbig"><span class="spinner"></span></div><div><h4>${esc(v.label)}</h4>${v.adjusted ? '<p class="small muted">Durch Regeln angepasst.</p>' : ''}
      ${r?.issues.length ? r.issues.map(x => `<div class="note ${x.level === 'fehler' ? 'err' : 'warn'}">${icon('info')}<span>${esc(x.message)}</span></div>`).join('') : `<div class="note">${icon('check')}<span>Keine Befunde.</span></div>`}
      ${suggest.length ? `<p class="help">Der Einbau ist nur unter einer Bedingung vorhanden. Mit einer Regel bieten Sie diese Kombination Kunden gar nicht erst an.</p>${btn('suggestRule', String(i), 'Regel vorschlagen', 'primary sm', 'plus')}` : r?.issues.some(x => x.insert) ? '<p class="help">Tipp: Beim Einbau unter „Bedingung und Grenzen“ eine Bedingung setzen (z. B. nur mit Schubladen). Dann kann der Assistent eine passende Regel vorschlagen.</p>' : ''}
      ${btn('closeVariant', '', 'Schließen', 'ghost sm')}</div></div>`;
    try {
      const [{ buildModel }, THREE, { disposeOwned }, kit] = await Promise.all([import('../builders/index.js'), import('three'), import('../stage.js'), import('../kit.js')]);
      const painter = E.variantPainter ||= createPainter(THREE, kit);
      const root = await buildModel(ctx.frontless(), v.values);
      const big = document.getElementById('vbig'); if (big && root) big.innerHTML = `<img src="${painter.draw(root, [720, 560])}" alt="${esc(v.label)}">`;
      if (root) disposeOwned?.(root);
    } catch { /* Fehler stehen schon in den Befunden */ }
  }
  const actions = {
    openVariant: i => openDetail(Number(i)),
    closeVariant: () => { E.variantOpen = null; const el = document.getElementById('variantDetail'); if (el) el.innerHTML = ''; for (const b of document.querySelectorAll('.variant-card')) b.setAttribute('aria-pressed', 'false'); },
    rerunVariants: () => { E.variants = null; ctx.paintStep(); },
    suggestRule: i => {
      const v = E.variants.list[Number(i)], r = E.variants.results[Number(i)], def = E.def;
      const sizeChars = (def.model.stretch || []).map(z => z.merkmal).filter((x, k, a) => x && a.indexOf(x) === k);
      let added = 0;
      for (const issue of r.issues.filter(x => x.insert)) {
        const ins = def.model.inserts.find(x => x.id === issue.insert), cond = ins?.when?.[0]; if (!cond?.c) continue;
        const when = sizeChars.filter(c => c !== cond.c).map(c => ({ c, in: [String(v.values[c])] }));
        if (!when.length) continue;
        def.rules.push({ when, then: { c: cond.c, not: [...(cond.in || [])] }, message: `${ins.label || 'Der Einbau'} passt bei dieser Ausführung nicht ins Fach.`, enabled: true });
        added++;
      }
      if (!added) { ctx.toast('Keine passende Regel gefunden. Bitte im Schritt „Auswahl & Regeln“ von Hand anlegen.', { kind: 'err' }); return; }
      ctx.toast(`${added} Regel${added === 1 ? '' : 'n'} angelegt – bitte die Begründung im Schritt „Auswahl & Regeln“ prüfen.`, { kind: 'ok', ms: 7000 });
      E.variants = null; ctx.changed({ rerender: true });
    }
  };
  return { html, after, actions };
}

/** Prüfungen an einer gebauten Variante */
function checkVariant(THREE, root) {
  const issues = [...(root.userData.insertIssues || [])];
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverseVisible(o => { if (o.isMesh && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  if (box.isEmpty()) issues.push({ level: 'fehler', message: 'Es ist kein Bauteil sichtbar.' });
  else if (Math.abs(box.min.y) > 0.0005) issues.push({ level: 'fehler', message: `Steht nicht auf dem Boden (${Math.round(box.min.y * 1000)} mm).` });
  // Zusammengeschrumpfte oder umgeklappte Teile (z. B. falscher Dehnbereich)
  let shrunk = 0; const s = new THREE.Vector3();
  root.traverseVisible(o => { if (!o.isMesh) return; o.getWorldScale(s); if (Math.min(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)) < 1e-6 || s.x < 0 || s.y < 0 || s.z < 0) shrunk++; });
  if (shrunk) issues.push({ level: 'fehler', message: `${shrunk} Bauteil${shrunk === 1 ? ' ist' : 'e sind'} zusammengeschrumpft oder gespiegelt – Dehnbereich im Schritt „Grundprodukt“ prüfen.` });
  // Einbauten dürfen sich nicht überschneiden
  const holder = root.getObjectByName('Einbauten');
  const parts = (holder?.children || []).map(o => ({ name: o.name, box: new THREE.Box3().setFromObject(o).expandByScalar(-0.0005) }));
  const seen = new Set();
  for (let a = 0; a < parts.length; a++) for (let b = a + 1; b < parts.length; b++) {
    if (!parts[a].box.intersectsBox(parts[b].box)) continue;
    const k = [parts[a].name, parts[b].name].sort().join(' / '); if (seen.has(k)) continue; seen.add(k);
    issues.push({ level: 'warnung', message: `Einbauten überschneiden sich: ${k}.` });
  }
  return issues;
}

/** Ein gemeinsamer, unsichtbarer Zeichner für alle Vorschaubilder (Materialien der Baukästen wie in der 3D-Bühne) */
function createPainter(THREE, kit) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping;
  if (!kit.M.plastic) { kit.initKit(renderer); kit.defineMaterials(); }
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#eceef0');
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9bfc6', 2.2));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.position.set(-2, 4, 3); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  return {
    draw(root, [w, h]) {
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      scene.add(root); root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const radius = Math.max(size.x, size.y, size.z) * 0.62 || 1, dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.copy(center).add(new THREE.Vector3(0.55, 0.35, 1).normalize().multiplyScalar(dist)); camera.lookAt(center);
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      scene.remove(root);
      return url;
    }
  };
}
