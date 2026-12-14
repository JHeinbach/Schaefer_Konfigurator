/* =====================================================================
   Admin – Bauteile: ein 3D-Teil herunterladen, bearbeitet wieder hochladen
   ---------------------------------------------------------------------
   Ablauf: Teil wählen → als GLB laden → in Blender o. Ä. ändern → hier ablegen → „Bisher“ und „Neu“ vergleichen → als Entwurf
   speichern. Veröffentlicht wird wie jede andere Version. Geändert wird nur die Form des gewählten Teils; Name, Eigenschaften
   und alle anderen Teile bleiben, wie sie sind (gemeinsam/glb.js erklärt, wie und warum).
   Inhalt
     1. bauteileDialog(): Liste der Teile links, Ansicht und Aktionen rechts
     2. Hochgeladenes Teil: Größe, Lage, Werkstoffe, Hinweise (pruefbild())
     3. Speichern als neue Version
     4. createAnsicht(): kleine 3D-Ansicht
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshoptEncoder } from '/app/vendor/meshoptimizer/meshopt_encoder.module.js';
import { oeffnen, packen, bauteile, teilAlsGlb, neueForm, anpassung, teilErsetzen, zuordnungVorschlag } from '/gemeinsam/glb.js';
import { endung, glbLesen, MAX } from '/gemeinsam/paket.js';
import { $, $$, esc, api, dialog, frage, meldeFehler, arbeitet, befundeHtml, toast } from './hilfen.js';
import { dateienAblegen } from './paket.js';

const mb = n => `${(n / 1048576).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`, zahl = n => Math.round(n).toLocaleString('de-DE');
const WERKZEUG = { dekoder: MeshoptDecoder, packer: MeshoptEncoder };

/* ---------- 1. Dialog ---------- */
/** @param {{ produkt: { id: string, name: string, adresse: string }, fertig: () => void }} o */
export async function bauteileDialog({ produkt, fertig }) {
  const version = await api(`/produkte/${produkt.id}/dateien`), pfade = version.dateien.map(f => f.pfad).filter(p => endung(p) === '.glb');
  const d = dialog(`<div class="pk-kopf"><h2>${esc(produkt.name)} · Bauteile</h2><button class="zu" type="button" data-zu aria-label="Schließen">×</button></div>
    <div class="bt"><nav class="bt-liste" aria-label="Bauteile"><p class="leise">3D-Modelle werden geladen …</p></nav>
      <div class="bt-teil"><div class="bt-buehne"><canvas aria-label="3D-Ansicht des Bauteils"></canvas><div class="bt-wechsel" role="group" aria-label="Vergleich" hidden><button type="button" data-zeige="alt">Bisher</button><button type="button" data-zeige="neu">Neu</button></div></div><div id="btFeld"></div></div></div>`, 'gross');
  const feld = $('#btFeld', d), ansicht = createAnsicht($('canvas', d));
  /** Pfad → geöffnete Datei mit ihren Bauteilen */
  const dateien = new Map();
  /** Auswahl: pfad, teil, altBytes; nach dem Hochladen zusätzlich neu = { name, glb, form, wahl, zuordnung, ergebnis, bytes } */
  let W = null, beschaeftigt = false;
  d.addEventListener('close', () => ansicht.ende());
  if (!pfade.length) { $('.bt', d).innerHTML = '<p class="leer">Dieses Produkt hat keine 3D-Dateien. Sein Modell entsteht vollständig in aufbau.js.</p>'; return; }
  try {
    await Promise.all(pfade.map(async pfad => { const a = await fetch(version.basis + pfad); if (!a.ok) throw new Error(`${pfad} konnte nicht geladen werden.`); const bytes = new Uint8Array(await a.arrayBuffer()), glb = oeffnen(bytes); dateien.set(pfad, { glb, bytes: bytes.length, teile: bauteile(glb) }); }));
  } catch (e) { d.close(); throw e; }
  // Die Einheit steht nicht in der Datei: CAD-Dateien in Millimetern erkennt man an Teilen von über 50 „Metern“
  for (const x of dateien.values()) x.inMm = Math.max(...x.teile.flatMap(t => [0, 1, 2].map(k => t.max[k] - t.min[k]))) > 50 ? 1 : 1000;
  $('.bt-liste', d).innerHTML = pfade.map(p => `<h3>${esc(p.split('/').pop())}</h3><ul>${dateien.get(p).teile.map(t => `<li><button type="button" data-datei="${esc(p)}" data-nr="${t.nr}">${esc(t.name)}${t.anzahl > 1 ? ` <small>${t.anzahl}×</small>` : ''}</button></li>`).join('')}</ul>`).join('');

  const masse = (t, x = dateien.get(W.pfad)) => [0, 1, 2].map(k => (t.max[k] - t.min[k]) * x.inMm);
  const masseText = t => { const [b, h, tief] = masse(t).map(v => (v < 10 ? v.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : zahl(v))); return `${b} × ${h} × ${tief} mm`; };
  async function waehlen(pfad, nr) {
    if (W?.neu && !(await frage('Änderung verwerfen?', `Das neue Teil „${W.teil.name}“ ist noch nicht gespeichert.`, 'Verwerfen', true))) return;
    const x = dateien.get(pfad), teil = x.teile.find(t => t.nr === nr); W = { pfad, teil, altBytes: await teilAlsGlb(x.glb, nr, MeshoptDecoder), neu: null };
    $$('[data-nr]', d).forEach(b => b.setAttribute('aria-current', String(b.dataset.datei === pfad && Number(b.dataset.nr) === nr)));
    await ansicht.laden({ alt: W.altBytes }); zeichnen();
  }
  function zeichnen() {
    const { teil: t, neu: n } = W, eigen = Object.entries(t.eigenschaften).filter(([k]) => !['min', 'max'].includes(k));
    $('.bt-wechsel', d).hidden = !n; $$('[data-zeige]', d).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.zeige === ansicht.zeigt)));
    feld.innerHTML = `<div class="bt-kopf"><div><b>${esc(t.name)}</b><span>${masseText(t)} <small>(Breite × Höhe × Tiefe)</small></span></div>
        ${n ? '' : '<div class="knoepfe"><button class="btn" type="button" data-t="laden">Teil herunterladen</button><label class="btn voll">Geändertes Teil hochladen<input type="file" accept=".glb" hidden></label></div>'}</div>
      ${n ? neuHtml() : `<p class="leise">Als GLB laden, zum Beispiel in Blender ändern und wieder hier ablegen. Es ändert sich nur dieses Teil.${t.anzahl > 1 ? ` Es kommt im Modell ${t.anzahl}-mal vor, alle ändern sich mit.` : ''}</p>`}
      ${eigen.length ? `<details class="bt-eigen"><summary>Eigenschaften (bleiben erhalten)</summary><dl>${eigen.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</dd></div>`).join('')}</dl></details>` : ''}`;
  }

  /* ---------- 2. Hochgeladenes Teil ---------- */
  async function annehmen(datei) {
    if (!W || beschaeftigt) return; beschaeftigt = true;
    try {
      if (endung(datei.name) !== '.glb') throw new Error('Bitte eine GLB-Datei hochladen. Andere Formate lassen sich in Blender als „glTF 2.0 (.glb)“ exportieren.');
      if (datei.size > MAX.datei) throw new Error('Die Datei ist größer als 150 MB.');
      const bytes = new Uint8Array(await datei.arrayBuffer()); glbLesen(bytes);   // dieselbe Prüfung wie beim Hochladen eines Pakets
      const glb = oeffnen(bytes), form = await neueForm(glb, W.teil.name, MeshoptDecoder);
      W.neu = { name: datei.name, glb, form, wahl: {}, zuordnung: zuordnungVorschlag(dateien.get(W.pfad).glb, W.teil.nr, form) };
      await pruefbild('neu');
    } catch (e) { W.neu = null; zeichnen(); meldeFehler(e); }
    finally { beschaeftigt = false; }
  }
  /** Neue Datei bauen und genau das Ergebnis zeigen, das gespeichert würde */
  async function pruefbild(zeigen = ansicht.zeigt) {
    const n = W.neu, x = dateien.get(W.pfad); n.an = anpassung(W.teil, n.form, n.wahl);
    const ergebnis = await teilErsetzen(x.glb, W.teil.nr, n.glb, n.form, { ...WERKZEUG, anpassung: n.an, zuordnung: n.zuordnung });
    n.bytes = packen(ergebnis); n.teil = bauteile(ergebnis).find(t => t.nr === W.teil.nr);
    await ansicht.laden({ alt: W.altBytes, neu: await teilAlsGlb(ergebnis, W.teil.nr, MeshoptDecoder) }, zeigen); zeichnen();
  }
  function neuHtml() {
    const n = W.neu, x = dateien.get(W.pfad), hinweise = [], stoffe = [...new Set((x.glb.json.materials || []).map(m => m.name).filter(Boolean))], auswahl = (name, l, jetzt) => `<select name="${name}">${l.map(([v, t]) => `<option value="${esc(v)}"${v === jetzt ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    if (n.form.ausgelassen.length) hinweise.push({ art: 'hinweis', text: `Übernommen wird nur „${W.teil.name}“. Nicht übernommen: ${n.form.ausgelassen.slice(0, 6).join(', ')}${n.form.ausgelassen.length > 6 ? ' …' : ''}.` });
    const a = masse(W.teil), b = masse(n.teil); if (a.some((v, k) => Math.abs(v - b[k]) > Math.max(2, v * 0.02))) hinweise.push({ art: 'hinweis', text: 'Die Außenmaße sind anders als bisher. Bitte im Entwurf prüfen, ob die Nachbarteile noch passen.' });
    if (n.teil.dreiecke > 150000 && n.teil.dreiecke > W.teil.dreiecke * 2) hinweise.push({ art: 'hinweis', text: `Sehr feines Modell (${zahl(n.teil.dreiecke)} Dreiecke, bisher ${zahl(W.teil.dreiecke)}). Auf dem Telefon lädt es langsam; in Blender hilft „Decimate“.` });
    if (n.bytes.length > x.bytes + 2 * 1048576) hinweise.push({ art: 'hinweis', text: `Die Datei wächst von ${mb(x.bytes)} auf ${mb(n.bytes.length)}.` });
    return `<dl class="bt-vergleich"><div><dt>Datei</dt><dd>${esc(n.name)}</dd></div><div><dt>Maße neu</dt><dd>${masseText(n.teil)}</dd></div></dl>
      <div class="bt-wahl"><label class="feld">Größe ${auswahl('groesse', [['datei', 'Wie in der Datei'], ...(n.an.groesse === 'einheit' ? [['einheit', 'Einheit umgerechnet']] : []), ['hoehe', 'Auf bisherige Höhe']], n.an.groesse)}</label>
        <label class="feld">Lage ${auswahl('lage', [['datei', 'Wie in der Datei'], ['alt', 'An der bisherigen Stelle']], n.an.lage)}</label>
        <div class="feld">Ausrichtung<span class="knoepfe links"><button class="btn" type="button" data-t="drehen">Drehen</button><button class="btn" type="button" data-t="kippen">Kippen</button></span></div></div>
      ${n.form.werkstoffe.map((w, i) => `<label class="feld bt-stoff"><span>${n.form.werkstoffe.length > 1 || w.name ? `Oberfläche „${esc(w.name || 'ohne Namen')}“ wird` : 'Oberfläche wird'}</span> ${auswahl('stoff' + i, [...stoffe.map(s => [s, s]), ...(w.nr === undefined ? [] : [['', 'wie in der neuen Datei']])], n.zuordnung.get(w.nr) ?? '')}</label>`).join('')}
      ${befundeHtml(hinweise)}<div id="btBefunde"></div>
      <div class="knoepfe"><button class="btn" type="button" data-t="verwerfen">Verwerfen</button><button class="btn voll" type="button" data-t="speichern">Als Entwurf speichern und ansehen</button></div>`;
  }

  /* ---------- 3. Speichern ---------- */
  async function speichern() {
    const { pfad, teil, neu } = W, ort = $('#btBefunde', d), fenster = window.open('', '_blank');   // sofort öffnen, nach dem Warten blockt der Browser es
    try {
      const [{ sha }] = await dateienAblegen([[pfad, new Blob([neu.bytes])]], (t, a) => { ort.innerHTML = `<div class="lauf"><span>${esc(t)}</span><progress max="1" value="${a}"></progress></div>`; });
      const r = await api('/pakete/uebernehmen', { methode: 'POST', daten: { dateien: version.dateien.map(f => ({ pfad: f.pfad, sha: f.pfad === pfad ? sha : f.sha })), ergaenzen: false, grundlage: version.version, notiz: `Bauteil „${teil.name}“ ersetzt` } });
      if (fenster) fenster.location = `/${r.adresse}?entwurf=1`;
      toast(`„${teil.name}“ ersetzt: Version ${r.version} als Entwurf gespeichert`); W.neu = null; d.close(); fertig();
    } catch (e) { fenster?.close(); ort.innerHTML = Array.isArray(e.details) ? befundeHtml(e.details) : ''; if (!Array.isArray(e.details)) throw e; }
  }
  async function herunterladen() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([W.altBytes], { type: 'model/gltf-binary' })); a.download = `${produkt.id}_${W.teil.name.replace(/[^\w.-]+/g, '-')}.glb`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ---------- Ereignisse ---------- */
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.nr) waehlen(b.dataset.datei, Number(b.dataset.nr)).catch(meldeFehler);
    if (b.dataset.zeige) { ansicht.zeige(b.dataset.zeige); zeichnen(); }
    const t = b.dataset.t, n = W?.neu;
    if (t === 'laden') arbeitet(b, herunterladen);
    if (t === 'verwerfen') { W.neu = null; ansicht.laden({ alt: W.altBytes }).then(zeichnen, meldeFehler); }
    if (t === 'speichern') arbeitet(b, speichern);
    if (t === 'drehen' || t === 'kippen') arbeitet(b, () => { n.wahl[t] = ((n.wahl[t] || 0) + 1) % 4; return pruefbild('neu'); });
  });
  d.addEventListener('change', e => {
    const x = e.target, n = W?.neu;
    if (x.type === 'file') { const f = x.files[0]; x.value = ''; if (f) annehmen(f); return; }
    if (!n) return;
    if (x.name.startsWith('stoff')) n.zuordnung.set(n.form.werkstoffe[Number(x.name.slice(5))].nr, x.value || null);
    else n.wahl[x.name] = x.value === 'einheit' ? 'auto' : x.value;
    pruefbild('neu').catch(meldeFehler);
  });
  d.addEventListener('dragover', e => { e.preventDefault(); $('.bt-buehne', d).classList.add('an'); });
  d.addEventListener('dragleave', e => { if (!d.contains(e.relatedTarget)) $('.bt-buehne', d).classList.remove('an'); });
  d.addEventListener('drop', e => { e.preventDefault(); $('.bt-buehne', d).classList.remove('an'); const f = e.dataTransfer.files[0]; if (f) annehmen(f); });
  // Schließen mit ungespeichertem Teil nur nach Rückfrage: Escape (cancel) und × (vor dem allgemeinen Schließen aus hilfen.js)
  const schliessen = e => { if (!W?.neu) return; e.preventDefault(); e.stopImmediatePropagation(); frage('Änderung verwerfen?', `Das neue Teil „${W.teil.name}“ ist noch nicht gespeichert.`, 'Verwerfen', true).then(ja => { if (ja) d.close(); }); };
  d.addEventListener('cancel', schliessen); d.addEventListener('click', e => { if (e.target.closest('[data-zu]')) schliessen(e); }, true);
  const erste = pfade.find(p => dateien.get(p).teile.length); if (erste) await waehlen(erste, dateien.get(erste).teile[0].nr);
}

/* ---------- 4. 3D-Ansicht ---------- */
/** Zeigt ein Bauteil; „alt“ und „neu“ liegen in derselben Szene, damit beim Umschalten Blickwinkel und Maßstab gleich bleiben */
function createAnsicht(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const szene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(32, 1, 0.001, 1000), steuer = new OrbitControls(kamera, canvas), lader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  szene.add(new THREE.HemisphereLight('#ffffff', '#b9c0c6', 2.2)); for (const [f, s, x, y, z] of /** @type {const} */ ([['#ffffff', 2.4, 3, 5, 4], ['#dfeaf5', 1.2, -4, 2, -3]])) { const l = new THREE.DirectionalLight(f, s); l.position.set(x, y, z); szene.add(l); }
  /** @type {Record<string, THREE.Object3D>} */ let da = {}, zeigt = 'alt', zu = false;
  const malen = () => { if (zu) return; const { clientWidth: b, clientHeight: h } = canvas; if (!b || !h) return; renderer.setSize(b, h, false); kamera.aspect = b / h; kamera.updateProjectionMatrix(); renderer.render(szene, kamera); };
  steuer.addEventListener('change', malen); const groesse = new ResizeObserver(malen); groesse.observe(canvas);
  const leeren = o => { szene.remove(o); o.traverse(x => { if (x.isMesh) { x.geometry.dispose(); for (const m of [x.material].flat()) { for (const t of Object.values(m)) if (t?.isTexture) t.dispose(); m.dispose(); } } }); };
  const zeige = w => { zeigt = da[w] ? w : 'alt'; for (const [k, o] of Object.entries(da)) o.visible = k === zeigt; malen(); };
  return {
    get zeigt() { return zeigt; }, zeige,
    /** @param {Record<string, Uint8Array>} bytes @param {string} [dann] */
    async laden(bytes, dann = 'alt') {
      const neu = Object.fromEntries(await Promise.all(Object.entries(bytes).map(async ([k, b]) => [k, (await lader.parseAsync(b.slice().buffer, '')).scene]))), erstes = !bytes.neu || !Object.keys(da).length;
      Object.values(da).forEach(leeren); da = neu; for (const o of Object.values(da)) { o.traverse(x => { if (x.isMesh) for (const m of [x.material].flat()) m.side = THREE.DoubleSide; }); szene.add(o); }
      if (erstes) {
        const k = new THREE.Box3().setFromObject(da.alt).getBoundingSphere(new THREE.Sphere()), r = k.radius || 1, weit = r / Math.sin(kamera.fov * Math.PI / 360) * 1.2;
        steuer.target.copy(k.center); kamera.position.copy(k.center).add(new THREE.Vector3(-0.55, 0.4, 1).normalize().multiplyScalar(weit)); kamera.near = weit / 100; kamera.far = weit * 20; steuer.update();
      }
      zeige(dann);
    },
    ende() { zu = true; groesse.disconnect(); steuer.dispose(); Object.values(da).forEach(leeren); renderer.dispose(); },
  };
}
