/* =====================================================================
   Kleiderspind BA26 – schlanker Einzelprodukt-Konfigurator (Startseite)
   ---------------------------------------------------------------------
   Produktdaten (Merkmale, Werte, Regeln, Nummernkreis) kommen aus dem veröffentlichten Produkt „kleiderspind-ba26“
   (/api/produkt) – Namen und Farben pflegt der Mitarbeiterbereich. Regeln prüft dieselbe Engine wie der Server
   (/shared/engine.js); die 3D-Ansicht setzt bausatz.js aus echten CAD-Teilen zusammen, angezeigt von der gemeinsamen
   Bühne (product-stage.js). Die Anfrage geht über /api/anfrage: Vorgang im Mitarbeiterbereich, E-Mail an den Vertrieb
   und Eingangsbestätigung an den Kunden.
   Zwei Ansichten derselben Inhalte: „Schritt für Schritt“ (Standard) und „Alles untereinander“.
   Schneller Start: das erste Bild entsteht in einfacher Qualität, gut eine Sekunde später schaltet die Bühne auf die gewählte
   Qualität (meist „Hoch“) – der Spind ist sofort da und wird dann sichtbar feiner.
   Inhalt
     1. Grundlagen (Hilfen, Texte, Piktogramme)  2. Zustand und Adresse  3. 3D-Bühne (Ansichten, Türen, Szene, Maße,
     schwebendes Fenster, Rahmung; Rückgängig, Merkliste, Vorlagen und Raumplaner: extras.js)  4. Bilder und 3D-Modell herunterladen  5. Schritte und Auswahl
     (Schritt „Innenleben“: frei einteilen innen-ui.js, Spind per KI ki.js)  6. Zusammenfassung
     7. Anfrage (fünfter Schritt)  8. Leiste, Dialoge, Ansicht  9. Start
   ===================================================================== */
import * as THREE from 'three';
import { createProductStage } from '/assets/js/product-stage.js';
import { createFenster } from './fenster.js';
import { initKit, defineMaterials as kitMaterials } from '/assets/js/kit.js';
import { evaluate, charById, nameOf } from '/shared/engine.js';
import { COLORS } from '/shared/surface-library.js';
import { bausatzLaden, aufbauen, auswahlAus } from './bausatz.js';
import { umriss, pose, rand } from './rahmen.js';
import { TEXT } from './texte.js';
import { createVorschau } from './vorschau.js';
import { createExtras } from './extras.js';
import { innenBereinigen, innenKurz, innenAusKurz, innenText, istStandard, standardInnen, innenBreiten } from '/betriebseinrichtung/gemeinsam/spind-innen.js';
import { createInnenUI } from './innen-ui.js';
import { createSpindKi } from './ki.js';
import { auswahlAufruesten } from '/assets/js/auswahl.js';   // einheitliche Auswahlmenüs statt der eingebauten von macOS/Windows

/* ---------- 1. Grundlagen ---------- */
const PRODUKT = 'kleiderspind-ba26';
const DATENSCHUTZ = 'https://www.schaefer-betriebseinrichtungen.com/de/datenschutz/';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduziert = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* privat */ } } };
const ICON = {
  pfeilL: '<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M29 6H1M6 1 1 6l5 5"/></svg>',
  pfeilR: '<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M1 6h28M24 1l5 5-5 5"/></svg>',
  runter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
  haken: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  kopie: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  wuerfel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 0v18M4 7.5l8 4.5 8-4.5"/></svg>',
  bild: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-9 8"/></svg>',
  mappe: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 7V5h14v12h-4"/></svg>',
  ar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3"/><path d="m12 7 4.5 2.5v5L12 17l-4.5-2.5v-5L12 7Z"/></svg>',
  zurueck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg>',
  perspektive: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6.5 15 4v16l-10-2.5zM15 4l4 2.5v11L15 20M10 5.3v13.4"/></svg>',
  front: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="1"/><path d="M12 3.5v17M10 12v.01M14 12v.01"/></svg>',
  innen: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3.5" width="12" height="17" rx="1"/><path d="M6 8h12M9 11h6M12 11v2.5M18 5l3 1.5v14l-3-1"/></svg>',
  seite: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3.5" width="8" height="17" rx="1"/><path d="M8 7.5H5M8 16.5H5"/></svg>',
  anfrage: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/></svg>',
};
const ZUSATZ = TEXT.werte;
// Piktogramme der Auswahl: schlichte Strichzeichnungen des Spinds
function piktogramm(cid, vid, werte) {
  const n = cid === 'anzahl-abteile' ? Number(vid) : Number(werte['anzahl-abteile']) || 3;
  const breit = cid === 'abteilbreite' ? vid === '400' : werte.abteilbreite === '400';
  const halb = cid === 'fachhoehe' ? vid === 'halb' : werte.fachhoehe === 'halb';
  const unter = cid === 'unterbau' ? vid : 'bodenstehend';
  const w = (breit ? 13 : 10) * n, x0 = 32 - w / 2, hoch = 36;
  const sockel = { bodenstehend: 0, fuesse: 5, sockel: 5, sitzbank: 9 }[unter] || 0;
  const y0 = 46 - sockel - hoch;
  let p = `<rect x="${x0}" y="${y0}" width="${w}" height="${hoch}" rx="1"/>`;
  for (let i = 1; i < n; i++) p += `<path d="M${x0 + i * w / n} ${y0}v${hoch}"/>`;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * w / n;
    if (halb) p += `<path d="M${x0 + i * w / n} ${y0 + hoch / 2}h${w / n}"/><path d="M${cx - 1.5} ${y0 + hoch * 0.25}h3M${cx - 1.5} ${y0 + hoch * 0.75}h3" stroke-width="1.6"/>`;
    else p += `<path d="M${cx - 1.5} ${y0 + hoch / 2}h3" stroke-width="1.6"/>`;
  }
  if (unter === 'fuesse') for (const x of [x0 + 1.5, x0 + w - 1.5]) p += `<path d="M${x} ${46 - sockel}v${sockel}"/>`;
  if (unter === 'sockel') p += `<rect x="${x0 + 1}" y="${46 - sockel}" width="${w - 2}" height="${sockel}"/>`;
  if (unter === 'sitzbank') p += `<path d="M${x0 - 3} ${46 - sockel + 2}h${w + 6}M${x0} ${46 - sockel + 2}v${sockel - 2}M${x0 + w} ${46 - sockel + 2}v${sockel - 2}"/>`;
  p += '<path d="M6 46.5h52" stroke="currentColor" stroke-opacity=".35"/>';
  return `<svg viewBox="0 0 64 52" aria-hidden="true">${p}</svg>`;
}
const istFarbe = ch => (ch.values || []).length > 0 && (ch.values || []).every(v => COLORS[String(v.id)]);
const mitPiktogramm = ch => ['anzahl-abteile', 'abteilbreite', 'fachhoehe', 'unterbau'].includes(ch.id);
function toast(text, art = '') {
  const t = document.createElement('div'); t.className = 'toast ' + art; t.innerHTML = (art === 'fehler' ? ICON.info : ICON.haken) + `<span>${esc(text)}</span>`;
  $('#toasts').append(t); setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, art === 'fehler' ? 6500 : 3400);
}
async function api(url, opt = {}) {
  const r = await fetch(url, { method: opt.method || 'GET', credentials: 'same-origin', headers: { 'Accept': 'application/json', ...(opt.body ? { 'Content-Type': 'application/json' } : {}), ...(opt.method && opt.method !== 'GET' ? { 'X-SKP': '1' } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined });
  let d = {}; try { d = await r.json(); } catch { /* keine Daten */ }
  if (!r.ok) { const e = new Error(d.fehler || 'Die Anfrage ist fehlgeschlagen.'); e.hinweis = d.hinweis || ''; e.code = d.code || ''; e.status = r.status; throw e; }
  return d;
}
function speichern(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

/* ---------- 2. Zustand und Adresse ---------- */
const S = { def: null, werte: {}, ev: null, schritt: 0, schritte: [], tueren: false, bausatz: null, gesendet: null, bild: '', formular: {}, nummer: null, masse: null, innen: null, skizze: '' };
const QUALITAETEN = ['standard', 'high', 'ultra'];
const UI = { umgebung: LS.get('ks-umgebung') || 'studio', masse: false, inhalt: LS.get('ks-inhalt') !== '0', qualitaet: QUALITAETEN.includes(LS.get('ks-qualitaet')) ? LS.get('ks-qualitaet') : 'high' };
function auswerten(eingabe, pinned) {
  const ev = evaluate(S.def, eingabe, pinned ? { pinned } : {});
  S.ev = ev; S.werte = { ...ev.values };
  return ev;
}
/* Frei eingeteiltes Innenleben (S.innen, betriebseinrichtung/gemeinsam/spind-innen.js): in Adresse, Merkliste und Verlauf als „_innen“ (Kurzform) */
// Ohne Anfrage zählt das Merkmal (2–4 Abteile); in der Sonderausführung die Einteilung (auf Anfrage 1–6, Breite je Abteil)
const merkmalAnzahl = () => Math.min(4, Math.max(2, Number(S.werte['anzahl-abteile']) || 3));
const anzahlJetzt = () => (S.innen ? S.innen.abteile.length : merkmalAnzahl());
const zustand = (w = S.werte) => (S.innen ? { ...w, _innen: innenKurz(S.innen) } : { ...w });
const sonder = () => !!S.innen && !istStandard(S.innen, S.werte.fachhoehe, S.werte['anzahl-abteile']);
/** Anzahlen, die das Produkt ohne Anfrage zulässt (Regel-Engine, z. B. 400 mm nur 2–3) */
const anzahlenErlaubt = () => (S.ev?.state?.['anzahl-abteile']?.allowed || charById(S.def, 'anzahl-abteile')?.values.map(v => v.id) || []).map(Number);
/** Breite gleich dem Merkmal = keine eigene Breite (sonst gälte ein Standardspind als Sonderausführung) */
function breitenAngleichen(innen) { const b = Number(S.werte.abteilbreite) || 300; innen?.abteile.forEach(a => { if (a.breite === b) a.breite = 0; }); return innen; }
/** Werte samt Innenleben übernehmen (Merkliste, Verlauf, Adresse) */
function alleSetzen(w = {}) {
  const { _innen, ...rest } = w;
  auswerten(rest);
  S.innen = _innen ? innenAusKurz(_innen) : null;
}
/** Türen aller Abteile gleich → Merkmal „Fachhöhe“ passend halten (Typenschlüssel, Anfrage) */
function fachAngleichen() {
  if (!S.innen) return;
  const t = new Set(S.innen.abteile.map(a => a.tuer)); if (t.size !== 1) return;
  const soll = t.has('zwei') ? 'halb' : 'durchgehend';
  if (S.werte.fachhoehe !== soll && charById(S.def, 'fachhoehe')?.values.some(v => String(v.id) === soll)) auswerten({ ...S.werte, fachhoehe: soll }, ['fachhoehe']);
}
function adresseSchreiben() {
  const q = new URLSearchParams(location.search);
  for (const ch of S.def.characteristics) q.set(ch.id, S.werte[ch.id]);
  q.delete('code');
  if (S.innen) q.set('innen', innenKurz(S.innen)); else q.delete('innen');
  Extras.merken(zustand());
  history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
}
function adresseLesen() {
  const q = new URLSearchParams(location.search), out = {};
  for (const ch of S.def.characteristics) if (q.has(ch.id)) out[ch.id] = q.get(ch.id);
  if (q.has('innen')) out._innen = q.get('innen');
  return out;
}
const titelText = () => {
  if (!sonder()) return `Kleiderspind BA26 · ${S.werte['anzahl-abteile']} Abteile à ${S.werte.abteilbreite} mm`;
  const b = innenBreiten(S.innen, S.werte.abteilbreite), n = b.length;
  return `Kleiderspind BA26 · ${n} ${n === 1 ? 'Abteil' : 'Abteile'}${new Set(b).size === 1 ? ` à ${b[0]} mm` : ` (${b.join(' + ')} mm)`} · Sonderausführung`;
};
const dateiname = endung => `SCHAEFER_Kleiderspind-BA26_${code() || 'Konfiguration'}${endung}`;
// Werte für den 3D-Aufbau (Merkmal-IDs des Produkts → Bausatz)
const aufbauWerte = (w = zustand()) => auswahlAus(w, UI.inhalt);

/* ---------- 3. 3D-Bühne ---------- */
const GFX = (() => {
  const M = {}; let aniso = 8;
  return {
    quality: { level: 'standard' }, M,   // Schnellstart: erst einfach, dann die gewählte Qualität (qualitaetNachziehen)
    init(r) { aniso = r.capabilities.getMaxAnisotropy(); initKit(r); kitMaterials(); },
    defineMaterials() {
      M.dimLine = new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
      M.dimMesh = new THREE.MeshBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
      M.swing = new THREE.MeshBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide });
      M.swingLine = new THREE.LineDashedMaterial({ color: '#009FE3', dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0.8 });
    },
    maxAniso: () => aniso, canvasTex: () => null, clearCache() {},
  };
})();
const APP = { motionUntil: 0, lastInput: 0 };
let Stage = null, Float = null, bauNr = 0, ersterAufbau = true;
const ANSICHTEN = [['hero', 'Perspektive', 'perspektive'], ['front', 'Front', 'front'], ['open', 'Innenraum', 'innen'], ['side', 'Seite', 'seite']];
const UMGEBUNGEN = [
  { k: 'studio', t: 'Studio', bg: 'radial-gradient(circle at 50% 70%, #FAFBFC, #E2E5E8)' },
  { k: 'umkleide', t: 'Umkleide', bg: 'linear-gradient(180deg, transparent 0 58%, #5F6567 58% 100%), repeating-linear-gradient(0deg, #F2F4F3 0 6px, #CDD2D1 6px 7px)' },
  { k: 'werkstatt', t: 'Werkhalle', bg: 'linear-gradient(180deg, #D9DCDA 0 34%, #B5BAB8 34% 58%, #A7ACAB 58% 74%, #E3B126 74% 77%, #A7ACAB 77% 100%)' },
  { k: 'buero', t: 'Personalraum', bg: 'linear-gradient(180deg, #F1EEE8 0 58%, #C6A57E 58% 100%)' },
  { k: 'beton', t: 'Sichtbeton', bg: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,.35), transparent 40%), linear-gradient(180deg, #B9BAB7 0 58%, #9FA19E 58% 100%)' },
];
const QUALITAET = { standard: 'Standard', high: 'Hoch', ultra: 'Ultra' };
let ansicht = 'hero';
/* Rahmung: Der Spind steht in jeder Fensterform mittig in der freien Fläche über der Werkzeugleiste (rahmen.js).
   Eigene Drehung und eigener Zoom bleiben erhalten; nach Umbau, Türbewegung und Größenänderung wird neu eingepasst. */
const R = { punkte: null, letzte: null, frei: false };
const punkteFuer = offen => (R.punkte ? (offen ? R.punkte.offen : R.punkte.zu) : null);
/** Ränder der Bühne: gleichmäßig, unten die Werkzeugleiste, mit Bemaßung mehr Platz */
function raender() {
  const w = $('#stageWrap'), b = $('#pillTools'), W = w.clientWidth || 1, H = $('#stage').clientHeight || 1;
  const m = Math.max(16, Math.min(W, H) * 0.055), mass = UI.masse && Float?.state !== 'schwebt', q = mass ? Math.max(92, W * 0.14) : m, v = mass ? Math.max(30, H * 0.07) : m;   // q/v: Rand quer/oben (Bemaßung braucht Platz)
  const leiste = b && b.offsetParent && b.style.visibility !== 'hidden' ? b.offsetHeight + (parseFloat(getComputedStyle(b).bottom) || 0) : 0;
  return { links: Math.min(0.3, q / W), rechts: Math.min(0.3, q / W), oben: Math.min(0.3, v / H), unten: Math.min(0.42, (leiste + (mass ? 34 : Math.max(14, m * 0.8))) / H) };
}
function posieren(dir, { offen = S.tueren, aspect = null, ra = null } = {}) {
  const p = punkteFuer(offen); if (!p) return null;
  return pose(p, dir, { fov: Stage.camera.fov, aspect: aspect || Stage.camera.aspect, raender: ra || raender() });
}
/** Ansicht einer Bühnenaufnahme: auf der Bühne mit den echten Rändern, für Bilder (anderes Format) mit gleichem Rand ringsum */
function shotPose(id, { aspect }) {
  const sh = Stage?.shots[id]; if (!sh) return null;
  if (sh.target && sh.span) {
    const target = new THREE.Vector3(...sh.target), dir = new THREE.Vector3(...sh.dir).normalize(), vf = THREE.MathUtils.degToRad(Stage.camera.fov);
    return { target, position: target.clone().addScaledVector(dir, sh.span / (2 * Math.tan(Math.min(vf, 2 * Math.atan(Math.tan(vf / 2) * aspect)) / 2))) };
  }
  const buehne = Math.abs(aspect - Stage.camera.aspect) < 1e-6 && $('#pillTools').style.visibility !== 'hidden';
  return posieren(new THREE.Vector3(...sh.dir), { offen: sh.doors === 'open', aspect, ra: buehne ? null : { links: 0.08, rechts: 0.08, oben: 0.07, unten: 0.07 } });
}
function rahmenMerken() { R.letzte = { punkte: punkteFuer(S.tueren), ra: raender(), aspect: Stage.camera.aspect }; }
/** Neu einpassen: gleiche Blickrichtung, gleicher eigener Zoom, Spind mittig */
function rahmen(dur = 600) {
  if (!Stage || !R.punkte || ersterAufbau) return;
  const z = Stage.ziel, dir = z.position.clone().sub(z.target), dist = dir.length(); if (dist < 1e-4) return;
  let zoom = 1;
  if (R.letzte && R.letzte.punkte) zoom = dist / pose(R.letzte.punkte, dir, { fov: Stage.camera.fov, aspect: R.letzte.aspect, raender: R.letzte.ra }).dist;
  if (Math.abs(zoom - 1) < 0.08) zoom = 1;
  const neu = posieren(dir); if (!neu) return;
  zoom = THREE.MathUtils.clamp(zoom, 0.3, 2.5);
  Stage.moveTo({ target: neu.target, position: neu.target.clone().addScaledVector(dir.normalize(), neu.dist * zoom) }, reduziert() ? 0 : dur);
  rahmenMerken();
}
let bauLaeuft = 0;
async function neuAufbauen() { bauLaeuft++; try { return await umbauen(); } finally { bauLaeuft--; } }
/** Wartet, bis die Bühne den gewählten Stand zeigt (für Bilder, Exporte und Anfrage) */
const aufbauFertig = async () => { while (bauTimer || bauLaeuft) await new Promise(r => setTimeout(r, 30)); };
async function umbauen() {
  if (!Stage || !S.bausatz) return;
  const nr = ++bauNr;
  let gruppe;
  try { gruppe = aufbauen(S.bausatz, aufbauWerte()); }
  catch (e) { console.error(e); toast('Diese Ausführung kann nicht dargestellt werden.', 'fehler'); return; }
  // Umriss mit geschlossenen und mit offenen Türen (für die Rahmung), danach Türen wieder zu
  const tueren = Object.values(gruppe.userData.anims), punkte = { zu: umriss(gruppe) };
  for (const a of tueren) a.set(1);
  punkte.offen = umriss(gruppe);
  for (const a of tueren) a.set(0);
  await Stage.prepare(gruppe);
  await aktuell;   // laufendes Rendering erst fertigstellen; wartende Renderings beginnen nach dem Umbau
  if (nr !== bauNr) { Stage.disposeGroup(gruppe); return; }
  Stage.setContent(gruppe);
  S.masse = gruppe.userData.masse; S.gruppe = gruppe; R.punkte = punkte;
  if (ersterAufbau) {
    ersterAufbau = false;
    Stage.applyShot('hero', { dur: 0 }); Stage.setMode('3d'); Stage.ready(); rahmenMerken(); drehHinweis(true); qualitaetNachziehen();
  } else rahmen(700);
  if (S.tueren) Stage.doors('all', true); else if (R.offen) R.offen = Stage.Doors.list.some(x => x.target > 0.5);
  masseZeichnen(true);
  zusammenfassungAktualisieren();
  Float?.check();
}
/* Schneller Start: Das erste Bild rechnet die Bühne in einfacher Qualität (Pixeldichte 1, ohne Umgebungsverdeckung, kleine
   Schattenkarte) – so steht der Spind sofort da. Gut eine Sekunde später (Beispielbestückung möglichst schon geladen) schaltet
   sie auf die gewählte Qualität; das Standbild blendet weich über. Wählt jemand vorher selbst, gilt seine Wahl. */
let qualitaetGewaehlt = false;
function qualitaetNachziehen() {
  if (GFX.quality.level === UI.qualitaet) return;
  setTimeout(async () => {
    await Promise.race([S.bausatz?.inhaltVersprechen || Promise.resolve(), new Promise(r => setTimeout(r, 1800))]).catch(() => {});
    await aufbauFertig();
    if (qualitaetGewaehlt || !Stage || GFX.quality.level === UI.qualitaet) return;
    GFX.quality.level = UI.qualitaet; Stage.applyQuality(); bildAktualisieren();
  }, 1100);
}
const inhaltNachladen = () => S.bausatz?.inhaltLaden().then(() => {
  if (!UI.inhalt) return;
  if (S.bausatz.inhalt) return neuAufbauen();
  UI.inhalt = false; if (!$('#szene').hidden) szeneZeichnen();   // nicht ladbar: Schalter ehrlich auf „Aus“, erneutes Einschalten versucht es wieder
  toast('Die Beispielbestückung konnte nicht geladen werden.', 'fehler');
});
let bauTimer = 0;
const bauPlanen = () => { clearTimeout(bauTimer); bauTimer = setTimeout(() => { bauTimer = 0; neuAufbauen(); }, 40); };
/* Hinweis nach dem Laden: wie sich das Modell bedienen lässt (verschwindet von selbst oder beim ersten Anfassen) */
let hinweisUhr = 0;
function drehHinweis(an) {
  const h = $('#drehHinweis'); clearTimeout(hinweisUhr);
  if (!an) { h.classList.remove('an'); return; }
  const touch = matchMedia('(hover: none)').matches;
  $('b', h).textContent = touch ? 'Waagrecht ziehen zum Drehen' : 'Klicken und ziehen Sie zum Drehen';
  $('small', h).textContent = touch ? 'Zwei Finger: zoomen · Punkte antippen: Türen öffnen' : 'Mausrad: zoomen · Punkte anklicken: Türen öffnen';
  hinweisUhr = setTimeout(() => { h.classList.add('an'); hinweisUhr = setTimeout(() => h.classList.remove('an'), 3200); }, 750);
}
function ansichtenZeichnen() {
  $('#ansichten').innerHTML = ANSICHTEN.map(([id, name, icon]) => `<button class="pt" type="button" data-shot="${id}" aria-pressed="${id === ansicht}" aria-label="${name}" title="${name}">${ICON[icon]}<span>${name}</span></button>`).join('');
}
function zeigeAnsicht(id) {
  ansicht = id; S.tueren = id === 'open';
  Stage.applyShot(id, { dur: reduziert() ? 0 : 'auto' }); rahmenMerken(); tuerKnopf(); if (UI.masse) masseZeichnen(true);
  $$('#ansichten .pt').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.shot === id)));
}
function tuerKnopf() { const b = $('#tuerKnopf'); b.setAttribute('aria-pressed', String(S.tueren)); $('span', b).textContent = S.tueren ? 'Türen schließen' : 'Türen öffnen'; }
/* Bemaßung: außen immer Breite, Höhe, Tiefe; dazu Abteilbreite, Unterbau und Korpus. Mit offenen Türen zusätzlich die
   lichten Fachhöhen und die lichte Breite im ersten Abteil (Werte aus dem CAD-Modell). */
function masseZeichnen(neu = false) {
  if (!Stage) return;
  if (!UI.masse || Float?.state === 'schwebt' || Float?.state === 'geparkt') { Stage.Dims.show(false, neu); if (neu) Stage.Dims.clear(); return; }
  Stage.Dims.clear();
  const g = S.gruppe; if (!g) return;
  const d = g.userData.dims, m = g.userData.mass, V = (x, y, z) => new THREE.Vector3(x, y, z), offen = Stage.Doors.list.some(t => t.target > 0.5);
  const x0 = -d.w / 2000, x1 = d.w / 2000, hoch = d.h / 1000, zb = m.hinten, zf = m.vorn, zk = m.korpusVorn;
  const mm = v => `${Math.round(v).toLocaleString('de-DE')} mm`, dim = Stage.Dims.dim;
  const vor = offen ? Math.max(zf, zk + 0.3) : zf, eng = $('#stage').clientWidth < 520;   // vor den offenen Türen; kleines Fenster: nur das Wichtigste
  const frontal = ansicht === 'front' || ansicht === 'open', seitlich = ansicht === 'side';   // Maße, die in dieser Blickrichtung auf der Kante stehen, weglassen
  if (!seitlich) dim(V(x0, 0.002, vor), V(x1, 0.002, vor), V(0, 0, 0.16), mm(d.w));
  dim(V(x0, 0, seitlich ? zf : zk), V(x0, hoch, seitlich ? zf : zk), seitlich ? V(0, 0, 0.18) : V(m.unterbau && !eng ? -0.22 : -0.14, 0, 0), mm(d.h), '', 0.42);
  if (!frontal) dim(V(x1, 0.002, zf), V(x1, 0.002, zb), V(offen ? 0.34 : m.unterbau ? 0.3 : 0.18, 0, 0), mm(d.d));
  if (!seitlich) dim(V(x0, hoch, zk), V(x0 + m.abteil / 1000, hoch, zk), V(0, 0.08, 0), `Abteil ${mm(m.abteil)}`);
  if (m.unterbau && !seitlich) {
    if (!eng) dim(V(x0, m.unterbau / 1000, zk), V(x0, hoch, zk), V(-0.07, 0, 0), `Korpus ${mm(m.korpus)}`, 'innen', 0.76);
    if (m.bank) {
      dim(V(x1, 0, zf), V(x1, m.bank.hoehe / 1000, zf), V(0.09, 0, 0), `${eng ? 'Sitz' : 'Sitzhöhe'} ${mm(m.bank.hoehe)}`, 'innen');
      if (!eng && !frontal) dim(V(x1, m.bank.hoehe / 1000, m.bank.von), V(x1, m.bank.hoehe / 1000, zf), V(0.05, 0.05, 0), `Sitztiefe ${mm(m.bank.tiefe)}`, 'innen', 0.4);
    } else dim(V(x1, 0, zk), V(x1, m.unterbau / 1000, zk), V(0.09, 0, 0), `${m.name} ${mm(m.unterbau)}`, 'innen');
  }
  if (offen) {
    const xl = x0 + 0.019, xr = x0 + m.abteil / 1000 - 0.019, zi = zk - 0.04, xv = xr - 0.035;
    for (const f of m.faecher) dim(V(xv, f.von, zi), V(xv, f.bis, zi), V(0, 0, 0.012), `${f.name} ${mm((f.bis - f.von) * 1000)}`, 'innen', f.bis - f.von < 0.4 ? 0.72 : 0.36);
    if (!eng) dim(V(xl, m.faecher[0].von + 0.03, zi), V(xr, m.faecher[0].von + 0.03, zi), V(0, 0, 0.012), `licht ${mm(m.abteil - 38)}`, 'innen');
  } else if (!eng && !seitlich) {
    const t = m.tueren[0], xt = x1 - (m.abteilRechts || m.abteil) / 1000 + 0.022; dim(V(xt, t.von, zk + 0.022), V(xt, t.bis, zk + 0.022), V(0, 0, 0.012), `Tür ${mm((t.bis - t.von) * 1000)}`, 'innen', 0.24);
  }
  Stage.Dims.show(true, neu); Stage.invalidate();
}
/* Menü „Szene“: klappt innerhalb des 3D-Fensters über der Werkzeugleiste auf. Zwei Reiter: Darstellung (Hintergrund,
   Bemaßung, Beispielbestückung, Qualität) und Herunterladen (Bilder, Bildermappe, 3D- und AR-Modell). */
const seg = (name, items, cur, beschriftung) => `<div class="seg" role="group" aria-label="${beschriftung}" style="--n:${items.length};--i:${Math.max(0, items.findIndex(([v]) => String(v) === String(cur)))}"><i aria-hidden="true"></i>${items.map(([v, t]) => `<button type="button" data-${name}="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
const schalter = (name, text, an) => `<button type="button" class="schalter" role="switch" aria-checked="${an}" data-${name}="${an ? 0 : 1}"><span>${text}</span><i aria-hidden="true"></i></button>`;
function szeneZeichnen() {
  const tab = UI.tab || 'darstellung', u = UMGEBUNGEN.find(x => x.k === UI.umgebung) || UMGEBUNGEN[0];
  const ld = (art, icon, titel, text) => `<button type="button" data-laden="${art}">${icon}<span><b>${titel}</b><small>${text}</small></span></button>`;
  const inhalt = tab === 'laden'
    ? `<div class="ll">${ld('mappe', ICON.mappe, 'Bildermappe', 'Elf Ansichten als ZIP')}${ld('png4k', ICON.bild, 'Bild in 4K', 'Aktueller Blickwinkel')}${ld('png8k', ICON.bild, 'Bild in 8K', 'Für Druck und Großformat')}${ld('glb', ICON.wuerfel, '3D-Modell', 'GLB, vereinfacht')}${ld('usdz', ICON.ar, istIOS() ? 'In AR ansehen' : 'AR-Modell', istIOS() ? 'Im Raum aufstellen' : 'Für iPhone und iPad')}</div>`
    : `<div class="sz-gruppe"><div class="sz-l"><span>Hintergrund</span><b>${u.t}</b></div><div class="sz-bgs">${UMGEBUNGEN.map(x => `<button type="button" class="sz-bg" data-umgebung="${x.k}" aria-pressed="${UI.umgebung === x.k}" aria-label="${x.t}" title="${x.t}"><i style="background:${x.bg}"></i></button>`).join('')}</div></div>
      ${schalter('masse', 'Bemaßung', UI.masse)}${schalter('inhalt', 'Beispielbestückung', UI.inhalt)}
      <div class="sz-zeile"><span>Qualität</span>${seg('qualitaet', Object.entries(QUALITAET), UI.qualitaet, 'Darstellungsqualität')}</div>`;
  // Neu zeichnen, ohne den Tastaturfokus zu verlieren
  const akt = document.activeElement, merk = akt && akt.closest('#szene') ? ['tab', 'umgebung', 'qualitaet', 'masse', 'inhalt'].map(k => [k, akt.dataset[k]]).find(([, v]) => v !== undefined) : null;
  $('#szene').innerHTML = `<div class="sz-kopf">${seg('tab', [['darstellung', 'Darstellung'], ['laden', 'Herunterladen']], tab, 'Bereich')}<button type="button" class="sz-zu" data-szene-zu aria-label="Schließen">${ICON.x}</button></div><div class="sz-inhalt">${inhalt}</div>`;
  if (merk) $(['masse', 'inhalt'].includes(merk[0]) ? `#szene [data-${merk[0]}]` : `#szene [data-${merk[0]}="${merk[1]}"]`)?.focus({ preventScroll: true });
}
function szeneOffen(an, mitTaste = false) {
  const el = $('#szene'), b = $('#szeneKnopf'), auf = an ?? el.hidden;
  if (auf === !el.hidden) return;
  const drin = el.contains(document.activeElement);
  if (auf) szeneZeichnen();
  el.hidden = !auf; b.setAttribute('aria-expanded', String(auf));
  if (auf && mitTaste) $('#szene [data-tab][aria-pressed="true"]')?.focus({ preventScroll: true });
  if (!auf && drin) b.focus({ preventScroll: true });
  if (auf && !reduziert()) el.animate([{ opacity: 0, transform: 'translateY(8px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' });
}
/** Einzelne Tür umschalten (Knopf oder Klick auf die Tür) */
function tuerUmschalten(id) {
  const d = Stage.Doors.list.find(x => x.id === id); if (!d) return;
  Stage.Doors.toggle(d); Stage.renderer.shadowMap.needsUpdate = true; Stage.invalidate(true);
  S.tueren = Stage.Doors.list.every(x => x.target > 0.5); tuerKnopf(); if (UI.masse) masseZeichnen(true);
  Stage.Doors.list.some(x => x.target > 0.5) ? (R.offen = true) : (R.offen = false);
}
function umgebungSetzen(k) { UI.umgebung = k; LS.set('ks-umgebung', k); Stage.setEnvironment(k); if (k !== 'studio' && ansicht !== 'hero') zeigeAnsicht('hero'); szeneZeichnen(); }
function buehneStarten() {
  Stage = createProductStage({ host: $('#stage'), labelHost: $('#stageLabels'), GFX, getApp: () => APP, adapter: { shotPose } });
  Stage.applyQuality();
  Stage.setEnvironment(UMGEBUNGEN.some(u => u.k === UI.umgebung) ? UI.umgebung : 'studio');
  ansichtenZeichnen();
  $('#ansichten').addEventListener('click', e => { const b = e.target.closest('[data-shot]'); if (b) zeigeAnsicht(b.dataset.shot); });
  $('#tuerKnopf').addEventListener('click', () => { S.tueren = !S.tueren; Stage.doors('all', S.tueren); tuerKnopf(); rahmen(800); if (UI.masse) masseZeichnen(true); });
  $('#stageWrap').addEventListener('pointerdown', () => drehHinweis(false)); $('#stage').addEventListener('wheel', () => drehHinweis(false), { passive: true });
  Stage.onHotspot(h => tuerUmschalten(h.anim));
  Stage.onPick(h => { if (h && h.info && h.info.anim) tuerUmschalten(h.info.anim); });
  Stage.onHover?.(h => Stage.hoverHotspot(h && h.info ? h.info.anim : null));
  // Fenster, Spaltenbreite, Vollbild: sofort neu einpassen
  let groesse = ''; new ResizeObserver(() => { const g = $('#stage').clientWidth + 'x' + $('#stage').clientHeight; if (g === groesse) return; groesse = g; if (rendert) { groesseGeaendert = true; return; } Stage.resize(); rahmen(0); masseZeichnen(); }).observe($('#stage'));
  $('#szeneKnopf').addEventListener('click', e => szeneOffen(undefined, e.detail === 0));
  $('#szene').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-szene-zu')) { szeneOffen(false); return; }
    if (t.dataset.tab) { UI.tab = t.dataset.tab; szeneZeichnen(); }
    else if (t.dataset.umgebung) umgebungSetzen(t.dataset.umgebung);
    else if (t.dataset.masse !== undefined) { UI.masse = t.dataset.masse === '1'; masseZeichnen(); rahmen(500); szeneZeichnen(); }
    else if (t.dataset.inhalt !== undefined) { UI.inhalt = t.dataset.inhalt === '1'; LS.set('ks-inhalt', UI.inhalt ? '1' : '0'); if (UI.inhalt) inhaltNachladen(); else bauPlanen(); szeneZeichnen(); }
    else if (t.dataset.qualitaet) { qualitaetGewaehlt = true; GFX.quality.level = UI.qualitaet = t.dataset.qualitaet; LS.set('ks-qualitaet', t.dataset.qualitaet); Stage.applyQuality(); szeneZeichnen(); toast(`Darstellungsqualität: ${QUALITAET[t.dataset.qualitaet]}${t.dataset.qualitaet === 'standard' ? ' – schont ältere Grafikkarten' : t.dataset.qualitaet === 'ultra' ? ' – maximale Detailtiefe' : ''}`); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#szene, #szeneKnopf')) szeneOffen(false); });
  $('#vollbild').addEventListener('click', () => {
    if (Float && Float.enabled) { Float.toggleFull(); return; }
    const w = $('#stageWrap'); if (document.fullscreenElement) document.exitFullscreen(); else w.requestFullscreen?.().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => setTimeout(() => Stage.resize(), 60));
  // Hinweisleisten über dem Kopf (z. B. lokale Testdatenbank) mitrechnen, damit die Bühne ganz ins Fenster passt
  const versatz = () => document.documentElement.style.setProperty('--versatz', Math.max(0, Math.round($('.arbeit').getBoundingClientRect().top + scrollY - $('#kopf').offsetHeight)) + 'px');
  versatz(); new ResizeObserver(versatz).observe(document.body);
  // Telefon: Beim Scrollen löst sich die Bühne als kleines Fenster (fenster.js)
  Float = createFenster({
    wrap: $('#stageWrap'), spalte: $('.buehne-spalte'), slot: $('.stage-slot'), kopf: $('#kopf'), ctl: $('#fensterCtl'), lasche: $('#fensterLasche'), schliessen: $('#stageClose'),
    // beim Ausfüllen der Anfrage (Schrittansicht) bleibt der Platz für das Formular frei
    erlaubt: () => !!S.bausatz && !(S.schritte[S.schritt]?.id === 'anfrage' && !listeAn()),
    onWechsel(z) { Stage.controls.touchScroll = z === 'angedockt'; masseZeichnen(true); if (z === 'schwebt') szeneOffen(false); },
  });
}

/* Rückgängig, Merkliste, Vorlagen, Raumplaner (extras.js) */
const Extras = createExtras({
  esc, toast, dialog: (html, f) => dialog(html, f), werte: () => zustand(), titel: () => titelText(), masse: () => S.masse, def: () => S.def,
  setzen(w) { if (sendet) return; alleSetzen(w); S.gesendet = null; adresseSchreiben(); zeichnen(); bauPlanen(); },
  bild: async w => { if (!Vorschau) throw new Error('noch nicht bereit'); const c = Vorschau.rechnen({ ...evaluate(S.def, w).values, ...(w._innen ? { _innen: w._innen } : {}) }, 'ganz'), k = document.createElement('canvas'); k.width = 260; k.height = 195; k.getContext('2d').drawImage(c, 0, 0, 260, 195); return k.toDataURL('image/jpeg', 0.82); },
  fertig: async () => { await aufbauFertig(); while (rendert || sendet) await new Promise(r => setTimeout(r, 80)); },
});
/* Vorschaublase: aktuelle Konfiguration mit der überstrichenen Auswahl (vorschau.js) */
const AUSSCHNITT = { unterbau: 'unten', fachhoehe: 'innen' };
let Vorschau = null;
function vorschauStarten() {
  Vorschau = createVorschau({
    stage: () => Stage,
    darf: () => !!S.gruppe && !rendert && !sendet && !bauLaeuft,
    bauen: werte => { try { return aufbauen(S.bausatz, aufbauWerte(werte)); } catch { return null; } },
    inhalt(cid, vid) {
      const ch = charById(S.def, cid); if (!ch) return null;
      const erlaubt = S.ev.state[cid]?.allowed, frei = !erlaubt || erlaubt.map(String).includes(String(vid));
      const titel = `${ch.name}: ${anzeigeWert(ch, vid)}`;
      if (!frei) return null;   // Begründung steht am „i“
      const werte = zustand(evaluate(S.def, { ...S.werte, [cid]: vid }, { pinned: [cid] }).values), ausschnitt = AUSSCHNITT[cid] || 'ganz';
      const text = istFarbe(ch) ? TEXT.farbwirkung[vid] : TEXT.werthilfe?.[vid] || TEXT.merkmale[cid] || '';
      return { titel, text: text || '', werte, ausschnitt, schluessel: JSON.stringify([aufbauWerte(werte), ausschnitt, !!S.bausatz.inhalt]) };
    },
  });
}

/* Schritt „Innenleben“ (innen-ui.js) und Spind per KI (ki.js) */
/* Kunden- und Vertriebsansicht (Umschalter im Fuß): Kunden sehen die schlanke Auswahl; die Vertriebsansicht ergänzt den
   Schritt „Sonderausführung“ und die KI. Eine Sonderausführung aus einem geteilten Link bleibt auch in der Kundenansicht sichtbar. */
const vertrieb = () => document.documentElement.dataset.modus === 'vertrieb';
/** Raumplaner nur in der Vertriebsansicht: Kunden planen keine Räume (Kopfzeile ohne Verweis) */
const RAUM_KNOPF = '<a class="kopf-raum" href="/raum" title="Grundriss hochladen und Räume planen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3z"/><path d="M11 4v7M11 15v5M11 11h4M19 11h2"/></svg><span>Raumplaner</span></a>';
/** Dezente Marke im Kopf, solange die Vertriebsansicht läuft (Klick beendet sie) */
const VERTRIEB_MARKE = '<button type="button" class="vertrieb-marke" data-modus-wahl="kunde" title="Vertriebsansicht beenden"><i aria-hidden="true"></i>Vertrieb<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button>';
function kopfWege() { $('.kopf-raum')?.remove(); $('.vertrieb-marke')?.remove(); if (vertrieb()) $('.kopf-wege')?.insertAdjacentHTML('afterbegin', VERTRIEB_MARKE + RAUM_KNOPF); }
/** Ansicht setzen (nur nach Prüfung durch den Server, siehe modusWahl); still = ohne Hinweis (beim Laden) */
function modusSetzen(m, { still = false } = {}) {
  const id = S.schritte[S.schritt]?.id;
  document.documentElement.dataset.modus = m === 'vertrieb' ? 'vertrieb' : 'kunde';
  Ki.zuruecksetzen(); kopfWege(); if (vertrieb()) Ki.pruefen().then(() => zeichnen());
  schritteBilden();
  const i = S.schritte.findIndex(x => x.id === id);
  S.schritt = i >= 0 ? i : Math.max(0, S.schritte.findIndex(x => x.id === 'zusammenfassung'));
  zeichnen(); if (!still) toast(vertrieb() ? 'Vertriebsansicht freigeschaltet.' : 'Kundenansicht.');
}
/* Kleiner Knopf „Vertrieb“ unten im Fuß: in die Vertriebsansicht nur mit dem Entwicklerpasswort (Server prüft, setzt ein eigenes
   Cookie); „Vertrieb ×“ im Kopf bzw. „Vertriebsansicht beenden“ im Fuß beendet die Freischaltung – das nächste Umschalten fragt wieder */
async function modusWahl(m) {
  if (m === (vertrieb() ? 'vertrieb' : 'kunde')) return;
  if (m === 'kunde') { await api('/api/vertrieb', { method: 'DELETE' }).catch(() => {}); modusSetzen('kunde'); return; }
  dialog(`<h2>Vertriebsansicht</h2><p>Bitte das Passwort eingeben.</p>
    <div class="feld"><label for="vPw">Passwort</label><input id="vPw" class="eingabe" type="password" required autocomplete="current-password"></div>
    <p class="ki-status" id="vStatus" role="status" aria-live="polite"></p>
    <div class="knoepfe"><button class="btn rand" type="button" data-schliessen>Abbrechen</button><button class="btn voll" type="submit">Freischalten</button></div>`, async d => {
    const pw = $('#vPw', d), st = $('#vStatus', d);
    try { await api('/api/vertrieb', { method: 'POST', body: { passwort: pw.value } }); modusSetzen('vertrieb'); return true; }
    catch (e) { st.className = 'ki-status fehler'; st.textContent = e.message + (e.hinweis ? ' ' + e.hinweis : ''); pw.select(); return false; }
  });
  setTimeout(() => $('#vPw')?.focus(), 50);
}

/* Schritt „Sonderausführung“ (innen-ui.js) und Spind per KI (ki.js).
   Zurück auf „Standard“ merkt sich die eigene Einteilung (auch über Neuladen), „Frei einteilen“ holt sie wieder. */
const MERK = 'ks-sonder-merk';
function merkenSonder() { if (S.innen && sonder()) { S.innenMerk = S.innen; LS.set(MERK, innenKurz(S.innen)); } }
function innenSetzen(innen, { still = false } = {}) {
  if (sendet) return;
  if (still) { S.innen = innen; bauPlanen(); return; }   // während des Ziehens: nur 3D
  S.innen = innen ? breitenAngleichen(innenBereinigen(innen)) : null;
  merkenSonder();
  fachAngleichen(); S.gesendet = null; adresseSchreiben(); bauPlanen();
  innenZeichnen();
}
/** Nur das Bedienfeld der Sonderausführung neu zeichnen; der Tastaturfokus bleibt auf demselben Bedienelement
    (bei Auswahlmenüs auf dem Knopf aus auswahl.js) */
const FOKUS_MERKMALE = ['data-il-h', 'data-il-farbe', 'data-il-schloss', 'data-il-tab', 'data-il-tuer', 'data-il-breite', 'data-il-wandfach', 'data-il-neu', 'data-il-abteil', 'data-il'];
function innenZeichnen() {
  const el = $('.il'); if (!el) { zeichnen(); return; }
  let a = document.activeElement;
  if (a?.classList.contains('aw-knopf') && a.previousElementSibling?.tagName === 'SELECT') a = a.previousElementSibling;
  const merkmal = a?.closest('.il') ? FOKUS_MERKMALE.find(k => a.hasAttribute(k)) : null;
  const ziel = merkmal ? `${a.tagName.toLowerCase()}[${merkmal}="${CSS.escape(a.getAttribute(merkmal))}"]` : null;
  el.outerHTML = Innen.html();
  const neu = $('.il'); auswahlAufruesten(neu);
  const z = ziel && $(ziel, neu); if (!z) return;
  (z.tagName === 'SELECT' && z.nextElementSibling?.classList.contains('aw-knopf') ? z.nextElementSibling : z).focus({ preventScroll: true });
}
const Innen = createInnenUI({
  esc, innen: () => S.innen, anzahl: anzahlJetzt, breite: () => Number(S.werte.abteilbreite) || 300, fach: () => S.werte.fachhoehe,
  farben: () => ({ korpus: S.werte.gehaeusefarbe, tuer: S.werte.tuerfarbe }),
  setzen: (i, o) => innenSetzen(i, o), zeichnen: () => innenZeichnen(), ki: () => Ki.oeffnen(), kiDa: () => Ki.da(),
  standardAnzahl: anzahlenErlaubt, vertrieb,
  // Anzahl ändern: neue Abteile wie das letzte; geht die Zahl auch ohne Anfrage, folgt das Merkmal
  abteile(n) {
    if (!S.innen) return;
    const innen = innenBereinigen(S.innen, n);
    if (anzahlenErlaubt().includes(innen.abteile.length) && String(innen.abteile.length) !== String(S.werte['anzahl-abteile'])) auswerten({ ...S.werte, 'anzahl-abteile': String(innen.abteile.length) }, ['anzahl-abteile']);
    innenSetzen(innen);
  },
  standard() { merkenSonder(); innenSetzen(null); },
  frei() {
    // gemerkte Einteilung zurückholen; ihre Abteilzahl bleibt nur, wenn sie ohne Anfrage gar nicht ginge
    const m = S.innenMerk || innenAusKurz(LS.get(MERK) || '');
    const n = m && !anzahlenErlaubt().includes(m.abteile.length) ? m.abteile.length : merkmalAnzahl();
    innenSetzen(m ? innenBereinigen(m, n) : innenBereinigen(standardInnen(n, S.werte.fachhoehe), n));
  },
});
const Ki = createSpindKi({
  esc, toast, api, dialog: (html, f) => dialog(html, f),
  stand: () => ({ werte: S.werte, innen: S.innen ? innenKurz(S.innen) : '' }),
  modus: () => (S.innen || S.kiBenutzt ? 'aendern' : 'neu'),
  anwenden(r, skizze, modus) {
    // Die KI liefert den ganzen neuen Stand (Merkmale und Sonderausführung); die Regel-Engine prüft die Merkmale
    const neu = r.werte || {};
    auswerten(modus === 'neu' ? neu : { ...S.werte, ...neu }, Object.keys(neu));
    S.innen = r.innen ? breitenAngleichen(innenBereinigen(r.innen)) : null;
    merkenSonder(); fachAngleichen(); S.kiBenutzt = true;
    if (skizze) S.skizze = skizze; else if (modus === 'neu') S.skizze = '';
    S.gesendet = null; adresseSchreiben(); bauPlanen();
    const ziel = S.schritte.findIndex(x => x.id === (r.innen ? 'innenleben' : 'zusammenfassung'));
    zeichnen(); schrittWechseln(ziel);
    const hinweise = (r.hinweise || []).filter(Boolean);
    if (hinweise.length) dialog(`<h2>${modus === 'neu' ? 'Spind erstellt' : 'Spind geändert'}</h2>${r.zusammenfassung ? `<p>${esc(r.zusammenfassung)}</p>` : ''}<p><b>Bitte beachten:</b></p><ul class="ki-hinweise">${hinweise.map(h => `<li>${esc(h)}</li>`).join('')}</ul><p>Alles lässt sich jetzt noch anpassen. Was der Bausatz nicht kann, gehört als Sonderwunsch in die Anfrage.</p><div class="knoepfe"><button class="btn voll" value="ok">Weiter bearbeiten</button></div>`);
    else toast(r.zusammenfassung || (modus === 'neu' ? 'Spind erstellt.' : 'Spind geändert.'));
  },
});
// Vertrieb: dezenter KI-Knopf über der Auswahl (kein Kasten – eine schmale Pille mit feinem Verlauf)
const kiKarte = () => (!vertrieb() || Ki.da() === false ? '' : `<div class="ki-zeile"><button type="button" class="ki-pill" data-akt="ki" title="Skizze, Foto, PDF oder Beschreibung – neuer Spind oder nur die genannten Änderungen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg><span>Mit KI erstellen</span></button></div>`);

/* ---------- 4. Bilder und 3D-Modell herunterladen ---------- */
const istIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function arbeiten(text, fn) {
  const el = $('#arbeitet'), bal = $('#arbeitetBalken');
  $('#arbeitetText').textContent = text; bal.style.width = '0%'; el.hidden = false;
  try { return await fn(p => { bal.style.width = Math.round(p * 100) + '%'; }); }
  catch (e) { console.error(e); toast((e.message || 'Das hat leider nicht geklappt.') + (e.hinweis ? ' ' + e.hinweis : ''), 'fehler'); return null; }
  finally { el.hidden = true; }
}
// Bild so zuschneiden bzw. auffüllen, dass das Produkt mittig steht (gleicher Rand links und rechts)
async function zentriert(quelle, w, h, { rand = 0.1, typ = 'image/jpeg', qualitaet = 0.9, grund = '#F4F5F6' } = {}) {
  const img = new Image(); img.src = typeof quelle === 'string' ? quelle : URL.createObjectURL(quelle); await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, hg = [d[0], d[1], d[2], d[3]];
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  const schritt = Math.max(1, Math.round(c.width / 900));
  for (let y = 0; y < c.height; y += schritt) for (let x = 0; x < c.width; x += schritt) {
    const i = (y * c.width + x) * 4;
    const anders = hg[3] < 10 ? d[i + 3] > 24 : Math.abs(d[i] - hg[0]) + Math.abs(d[i + 1] - hg[1]) + Math.abs(d[i + 2] - hg[2]) > 40;
    if (anders) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (typeof quelle !== 'string') URL.revokeObjectURL(img.src);
  const o = document.createElement('canvas'); o.width = w; o.height = h;
  const og = o.getContext('2d'); og.imageSmoothingQuality = 'high';
  // Hintergrund: Farbe des Renderings, bei freigestelltem Bild (Alpha) ein ruhiges Hellgrau – PNG bleibt freigestellt
  if (hg[3] >= 10) { og.fillStyle = `rgb(${hg[0]},${hg[1]},${hg[2]})`; og.fillRect(0, 0, w, h); }
  else if (typ !== 'blob') { og.fillStyle = grund; og.fillRect(0, 0, w, h); }   // freigestellt → ruhiger Grund (außer 'blob')
  if (x1 <= x0 || y1 <= y0) { og.drawImage(c, 0, 0, w, h); }
  else {
    // Produktrahmen + Rand in das Zielformat einpassen, ohne zu verzerren; fehlende Fläche in Hintergrundfarbe
    const bw = x1 - x0, bh = y1 - y0, s = Math.min(w * (1 - 2 * rand) / bw, h * (1 - 2 * rand) / bh);
    const dx = w / 2 - (x0 + bw / 2) * s, dy = h / 2 - (y0 + bh / 2) * s;
    og.drawImage(c, dx, dy, c.width * s, c.height * s);
  }
  // 'blob' = PNG (freigestellt bleibt freigestellt), 'png' = PNG auf ruhigem Grund, sonst data:-Adresse (JPEG)
  return typ === 'blob' || typ === 'png' ? new Promise(r => o.toBlob(r, 'image/png')) : o.toDataURL(typ, qualitaet);
}
// Renderings nacheinander (die Bühne rechnet immer nur ein großes Bild gleichzeitig)
let renderKette = Promise.resolve();
let rendert = 0, groesseGeaendert = false, aktuell = Promise.resolve();
const nacheinander = fn => {
  const job = renderKette.then(async () => {
    await aufbauFertig();
    rendert++;
    const lauf = fn(); aktuell = lauf.catch(() => {});
    try { return await lauf; }
    finally { rendert--; if (!rendert && groesseGeaendert) { groesseGeaendert = false; Stage.resize(); rahmen(0); masseZeichnen(); } }
  });
  renderKette = job.catch(() => {}); return job;
};
/** Türen für eine Aufnahme stellen; gibt die Funktion zum Wiederherstellen zurück (ein zwischenzeitlicher Türbefehl gewinnt) */
function tuerenMerken() {
  const stand = Stage.Doors.list.map(d => [d, d.target, d.ang]), wunsch = S.tueren;
  return () => {
    for (const [d, t, a] of stand) { d.target = t; d.ang = a; d.anim.value = a; d.set(a); }
    if (S.tueren !== wunsch) Stage.doors('all', S.tueren);
    Stage.renderer.shadowMap.needsUpdate = true; Stage.CS.mark(); Stage.invalidate(true);   // Schatten der Aufnahme nicht stehen lassen
  };
}
/* Produktbild für Zusammenfassung, Anfrage, E-Mail und Angebotsunterlagen: Perspektive, freigestellt (unabhängig vom
   gewählten Hintergrund), Türen geschlossen, mittig mit gleichmäßigem Rand */
function produktbild(w, h, { samples = 12, shot = 'hero', qualitaet = 0.9 } = {}) {
  return nacheinander(async () => {
    const zurueck = tuerenMerken();
    Stage.setDoors(Stage.shotDoors(shot) || 'closed', true, true);
    try {
      const roh = await Stage.renderBlob(Math.round(w * 1.5), Math.round(h * 1.5), { pose: Stage.shotPose(shot, w / h), samples, transparent: true });
      return await zentriert(roh, w, h, { rand: 0.07, qualitaet });
    } finally { zurueck(); }
  });
}
// Vereinfachtes Modell für den Export: ohne Innenleben, Beispielbestückung und Kleinteile, Türen geschlossen
function exportGruppe() {
  const src = S.gruppe; if (!src) throw new Error('Das 3D-Modell ist noch nicht geladen.');
  const tueren = Stage.Doors.list.map(d => [d, d.ang]); for (const [d] of tueren) d.anim.set(0);
  const c = src.clone(true);
  for (const [d, a] of tueren) d.anim.set(a);
  const weg = []; c.traverse(o => { if (o.userData.detail) weg.push(o); });
  weg.forEach(o => o.parent && o.parent.remove(o));
  c.name = `SCHÄFER Kleiderspind BA26 – ${code()}`;
  c.userData = { hersteller: 'SCHÄFER Betriebseinrichtungen', konfigurationscode: code(), typenschluessel: typ(), abmessungen_mm: S.masse ? `${S.masse.breite}x${S.masse.hoehe}x${S.masse.tiefe}` : '', einheiten: 'Meter, Y oben' };
  c.traverse(o => { if (o.isMesh && Array.isArray(o.material) === false && o.material) o.material = o.material.clone(); });
  return c;
}
let arAdresse = '';
async function laden(art) {
  if (!Stage || !S.gruppe) { toast('Das 3D-Modell wird noch geladen.', 'fehler'); return; }
  await aufbauFertig(); await renderKette;   // Geometrie, Code und Dateiname gehören zum selben Stand
  if (art === 'png4k' || art === 'png8k') {
    const [w, h] = art === 'png8k' ? [7680, 4320] : [3840, 2160];
    const blob = await arbeiten(`Bild in ${art === 'png8k' ? '8K' : '4K'} wird berechnet …`, p => nacheinander(() => Stage.renderBlob(w, h, { samples: art === 'png8k' ? 32 : 48, pose: posieren(Stage.ziel.position.clone().sub(Stage.ziel.target), { aspect: w / h, ra: { links: 0.07, rechts: 0.07, oben: 0.07, unten: 0.07 } }), onProgress: p })));
    if (blob) { speichern(blob, dateiname(art === 'png8k' ? '_8K.png' : '_4K.png')); toast('Bild gespeichert.'); }
  } else if (art === 'mappe') {
    const zip = await arbeiten('Bildermappe wird erstellt …', fortschritt => nacheinander(async () => {
      const { zipSync } = await import('three/addons/libs/fflate.module.js');
      const zurueck = tuerenMerken();
      // frei = freigestellt, exakt mittig auf ruhigem Grund · nah = Detail, füllt das Bild · raum = ganzes Bild im Raum
      const raum = UI.umgebung === 'studio' ? 'umkleide' : UI.umgebung;
      const BILDER = [['hero', 'Perspektive', 'frei'], ['v-offen', 'Perspektive-offen', 'frei'], ['front', 'Front', 'frei'], ['open', 'Innenraum', 'frei'], ['side', 'Seite', 'frei'],
        ['top', 'Von-oben', 'frei'], ['back', 'Rueckseite', 'frei'], ['v-schloss', 'Detail-Schloss', 'nah'], ['v-ablage', 'Detail-Innenraum', 'nah'],
        ['hero', 'Raum-Perspektive', 'raum'], ['open', 'Raum-Innenraum', 'raum']].filter(([id]) => Stage.shots[id]);
      const dateien = {}, leiste = $('#pillTools');
      leiste.style.visibility = 'hidden';   // die Werkzeugleiste verschiebt sonst den Bildausschnitt
      try {
        for (const [k, [id, name, art]] of BILDER.entries()) {
          Stage.setDoors(Stage.shotDoors(id) || 'closed', true, true);
          const p = q => fortschritt((k + q) / BILDER.length), soll = art === 'raum' ? raum : 'studio';
          if (Stage.env !== soll) Stage.setEnvironment(soll);
          const pose = Stage.shotPose(id, 4 / 3);
          const roh = art === 'frei' ? await Stage.renderBlob(3200, 2400, { pose, samples: 32, transparent: true, onProgress: p }) : await Stage.renderBlob(2560, 1920, { pose, samples: 32, onProgress: p });
          const bild = art === 'frei' ? await zentriert(roh, 2560, 1920, { rand: 0.07, typ: 'png' }) : roh;
          dateien[`${zwei(k + 1)}_${name}.png`] = new Uint8Array(await bild.arrayBuffer());
        }
      } finally {
        leiste.style.visibility = '';
        Stage.setEnvironment(UI.umgebung);
        zurueck();
      }
      dateien['Konfiguration.txt'] = new TextEncoder().encode(beschreibung());
      return new Blob([zipSync(dateien, { level: 0 })], { type: 'application/zip' });
    }));
    if (zip) { speichern(zip, dateiname('_Bildermappe.zip')); toast('Bildermappe gespeichert.'); }
  } else if (art === 'glb') {
    const blob = await arbeiten('3D-Modell wird erstellt …', async () => {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const data = await new GLTFExporter().parseAsync(exportGruppe(), { binary: true, onlyVisible: true, maxTextureSize: 1024 });
      return new Blob([data], { type: 'model/gltf-binary' });
    });
    if (blob) { speichern(blob, dateiname('.glb')); toast('3D-Modell gespeichert.'); }
  } else if (art === 'usdz') {
    const blob = await arbeiten('AR-Modell wird erstellt …', async () => {
      const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
      const data = await new USDZExporter().parseAsync(exportGruppe(), { quickLookCompatible: true, maxTextureSize: 1024 });
      return new Blob([data], { type: 'model/vnd.usdz+zip' });
    });
    if (!blob) return;
    if (istIOS()) {
      // AR Quick Look: Verweis mit rel="ar" und Bild als erstes Kind öffnet den Spind direkt in der Kamera
      if (arAdresse) URL.revokeObjectURL(arAdresse);   // vorheriges AR-Modell freigeben
      const a = document.createElement('a'); a.rel = 'ar'; a.href = arAdresse = URL.createObjectURL(blob); a.download = dateiname('.usdz');
      const img = document.createElement('img'); img.alt = ''; a.append(img); document.body.append(a); a.click(); setTimeout(() => a.remove(), 4000);
    } else { speichern(blob, dateiname('.usdz')); toast('AR-Modell gespeichert – auf dem iPhone oder iPad öffnen.'); }
  }
}
function beschreibung() {
  const zeilen = S.schritte.flatMap(s => s.merkmale).filter(sichtbar).map(ch => `${ch.name}: ${anzeigeWert(ch, S.werte[ch.id])}`);
  return ['SCHÄFER Betriebseinrichtungen – Kleiderspind BA26', '', titelText(), `Konfigurationscode: ${code()}`,
    S.masse ? `Außenmaße (B × H × T): ca. ${S.masse.breite} × ${S.masse.hoehe} × ${S.masse.tiefe} mm` : '', '', ...zeilen, ...(sonder() ? ['', ...innenText(S.innen, S.werte.abteilbreite).split('\n')] : []), '', `Konfiguration öffnen: ${location.origin}/?${new URLSearchParams([...S.def.characteristics.map(ch => [ch.id, S.werte[ch.id]]), ...(S.innen ? [['innen', innenKurz(S.innen)]] : [])])}`,
    '', 'Die Beispielbestückung (Jacke, Helm, Arbeitsschuhe, Handschuhe) dient nur der Darstellung.'].filter(z => z !== null).join('\r\n');
}

/* ---------- 5. Schritte und Auswahl ---------- */
function schritteBilden() {
  const gruppen = (S.def.groups || []).filter(g => S.def.characteristics.some(c => c.group === g.id));
  const ohne = S.def.characteristics.filter(c => !gruppen.some(g => g.id === c.group));
  S.schritte = [...gruppen.map(g => ({ id: g.id, name: g.name, merkmale: S.def.characteristics.filter(c => c.group === g.id) })),
    ...(ohne.length ? [{ id: 'weitere', name: 'Weitere Angaben', merkmale: ohne }] : []),
    ...(vertrieb() || S.sonderGesehen ? [{ id: 'innenleben', name: 'Sonderausführung', merkmale: [] }] : []),
    { id: 'zusammenfassung', name: 'Zusammenfassung', merkmale: [] }, { id: 'anfrage', name: 'Anfrage', merkmale: [] }];
}
const listeAn = () => document.documentElement.dataset.design === 'liste';
const zwei = n => String(n).padStart(2, '0');
function sichtbar(ch) { const st = S.ev.state[ch.id]; return !(st && st.hidden); }
const auswahlText = schritt => (schritt.id === 'innenleben' ? (sonder() ? 'Sonderausführung' : 'Standard') : schritt.merkmale.filter(sichtbar).map(ch => anzeigeWert(ch, S.werte[ch.id])).join(' · '));
const anzeigeWert = (ch, v) => ch.id === 'anzahl-abteile' ? `${v} Abteile` : nameOf(ch, v);
// Erklärung für nicht wählbare Werte: Regeltext, sonst aus der Regel abgeleitet (kein „Geht nicht“)
function grund(ch, vid) {
  for (const r of S.def.rules || []) {
    const then = Array.isArray(r.then) ? r.then : [r.then];
    if (!then.some(t => t && t.c === ch.id)) continue;
    if (!(r.when || []).every(c => (c.in || []).map(String).includes(String(S.werte[c.c])))) continue;
    if (r.message && r.message.trim().length > 14) return r.message.trim();
    const w = (r.when || [])[0], wc = w && charById(S.def, w.c);
    if (wc) return `${anzeigeWert(ch, vid)} gibt es nicht mit ${wc.name} ${(w.in || []).map(x => nameOf(wc, x)).join(' oder ')}.`;
  }
  return (S.ev.state[ch.id]?.reasons || {})[vid] || 'Diese Kombination ist nicht möglich.';
}
const argumente = () => `<ul class="argumente">${TEXT.argumente.map(a => `<li>${ICON.haken}<span><b>${esc(a.titel)}</b>${esc(a.text)}</span></li>`).join('')}</ul>`;
function merkmalHtml(ch) {
  const st = S.ev.state[ch.id] || {}, erlaubt = st.allowed ? new Set(st.allowed) : null, aktuell = S.werte[ch.id];
  const kopf = `<div class="gruppe-kopf"><h3 id="m-${esc(ch.id)}">${esc(ch.name)}</h3><span class="gewaehlt">${esc(anzeigeWert(ch, aktuell))}</span></div>`;
  const frei = v => !erlaubt || erlaubt.has(String(v.id));
  // Nicht wählbar: grau, ohne Wirkung; die Begründung steht hinter dem „i“ im Feld
  const info = v => frei(v) ? '' : `<span class="opt-i" tabindex="0" role="note" aria-label="${esc(grund(ch, v.id))}">i<span class="opt-tip" role="tooltip">${esc(grund(ch, v.id))}</span></span>`;
  if (istFarbe(ch)) {
    const knoepfe = ch.values.map(v => {
      const c = COLORS[String(v.id)], h = c.hex.replace('#', ''), hell = (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000 > 150;
      return `<button type="button" role="radio" class="farbe${c.metallic ? ' metall' : ''}" style="--c:${esc(c.hex)};--haken:${hell ? '#1A1A1A' : '#FFFFFF'}" data-m="${esc(ch.id)}" data-v="${esc(v.id)}" aria-checked="${String(v.id) === String(aktuell)}"${frei(v) ? '' : ' aria-disabled="true"'} aria-label="${esc(v.name)}">${info(v)}</button>`;
    }).join('');
    return `<div class="gruppe" data-merkmal="${esc(ch.id)}">${kopf}<div class="farben" role="radiogroup" aria-labelledby="m-${esc(ch.id)}">${knoepfe}</div></div>`;
  }
  const bild = mitPiktogramm(ch);
  const knoepfe = (ch.values || []).map(v => {
    const name = ch.id === 'anzahl-abteile' ? `${v.name} Abteile` : v.name, zusatz = ZUSATZ[v.id];
    return `<button type="button" role="radio" class="opt${bild ? ' bild' : ''}" data-m="${esc(ch.id)}" data-v="${esc(v.id)}" aria-checked="${String(v.id) === String(aktuell)}"${frei(v) ? '' : ' aria-disabled="true"'}>${bild ? piktogramm(ch.id, String(v.id), S.werte) : ''}<span>${esc(name)}${zusatz ? `<span class="zusatz">${esc(zusatz)}</span>` : ''}</span>${info(v)}</button>`;
  }).join('');
  return `<div class="gruppe" data-merkmal="${esc(ch.id)}">${kopf}<div class="optionen" role="radiogroup" aria-labelledby="m-${esc(ch.id)}">${knoepfe}</div></div>`;
}
function abschnittHtml(s, i, neu = false) {
  const liste = listeAn();
  const kopf = liste
    ? `<div class="karte-kopf"><span class="nr">${zwei(i + 1)}</span><h2 id="h-${esc(s.id)}">${esc(s.name)}</h2><span class="karte-wahl">${esc(auswahlText(s))}</span></div>`
    : `<div class="abschnitt-kopf"><h2 id="h-${esc(s.id)}">${esc(s.name)}</h2>${i === 0 && s.merkmale.length ? kiKarte() : ''}</div>`;
  const vorlagen = i === 0 && s.merkmale.length ? (Extras.ausRaum && vertrieb() ? Extras.raumHtml() : '') + (liste ? kiKarte() : '') + Extras.vorlagenHtml() : '';
  // Abteile und Breiten der Sonderausführung weichen vom Merkmal ab: hier sagen, wo sie eingestellt werden
  const bs = S.innen ? innenBreiten(S.innen, S.werte.abteilbreite) : [];
  const abweichend = s.id === 'masse' && S.innen && (bs.length !== Number(S.werte['anzahl-abteile']) || bs.some(b => b !== Number(S.werte.abteilbreite)));
  const si = S.schritte.findIndex(x => x.id === 'innenleben');
  const sonderHinweis = abweichend ? `<p class="il-text klein sonder-hinweis">Sonderausführung auf Anfrage: ${bs.length} ${bs.length === 1 ? 'Abteil' : 'Abteile'}, ${bs.reduce((x, y) => x + y, 0).toLocaleString('de-DE')} mm breit.${si >= 0 ? ` <button type="button" class="il-link" data-geh="${si}">Unter „Sonderausführung“ ändern</button>` : ''}</p>` : '';
  const body = vorlagen + sonderHinweis + (s.id === 'zusammenfassung' ? zusammenfassungHtml() : s.id === 'anfrage' ? anfrageHtml() : s.id === 'innenleben' ? Innen.html() : s.merkmale.filter(sichtbar).map(merkmalHtml).join(''));
  const naechster = S.schritte[i + 1];
  const weiter = naechster ? `<div class="weiter"><button class="btn voll" type="button" data-ds="weiter">Weiter: ${esc(naechster.name)} ${ICON.pfeilR}</button></div>` : '';
  return `<section class="abschnitt${liste ? ' karte' : ''}${neu ? ' neu' : ''}" data-schritt="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">${kopf}${body}${weiter}</section>`;
}
function navHtml() {
  const s = S.schritte[S.schritt], n = S.schritte.length;
  const segs = S.schritte.map((x, i) => `<button type="button" class="ds-seg${i < S.schritt ? ' fertig' : i === S.schritt ? ' an' : ''}" data-geh="${i}" aria-label="${zwei(i + 1)} ${esc(x.name)}"><i></i></button>`).join('');
  return `<div class="ds-row"><button class="ds-arr" type="button" data-ds="zurueck" aria-label="Vorheriger Schritt"${S.schritt === 0 ? ' disabled' : ''}>${ICON.pfeilL}</button>
    <button class="ds-cur" type="button" aria-haspopup="true" aria-expanded="false" id="dsCur"><span class="n">${zwei(S.schritt + 1)} / ${zwei(n)}</span><span class="t">${esc(s.name)}</span>${ICON.runter}</button>
    <button class="ds-arr" type="button" data-ds="weiter" aria-label="Nächster Schritt"${S.schritt === n - 1 ? ' disabled' : ''}>${ICON.pfeilR}</button></div><div class="ds-segs">${segs}</div>`;
}
function zeichnen({ neu = false, fokus = null } = {}) {
  if (!S.def) return;
  // Kunden sehen den Schritt „Sonderausführung“, sobald eine im Spiel ist (Link, Code, Merkliste) – er bleibt dann sichtbar
  if (sonder() && !S.sonderGesehen) { S.sonderGesehen = true; const id = S.schritte[S.schritt]?.id; schritteBilden(); S.schritt = Math.max(0, S.schritte.findIndex(x => x.id === id)); }
  const scroll = window.scrollY;
  if (listeAn()) {
    $('#schritte').innerHTML = '';
    $('#inhalt').innerHTML = S.schritte.map((s, i) => abschnittHtml(s, i)).join('');
  } else {
    $('#schritte').innerHTML = navHtml();
    $('#inhalt').innerHTML = abschnittHtml(S.schritte[S.schritt], S.schritt, neu);
  }
  const jetzt = S.schritte[S.schritt]?.id;
  document.documentElement.dataset.schritt = listeAn() ? '' : jetzt;
  for (const [akt, id] of [['zusammenfassung', 'zusammenfassung'], ['anfragen', 'anfrage']]) { const b = $(`.kopf-r [data-akt="${akt}"]`); if (b) { if (!listeAn() && jetzt === id) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); } }
  bildAktualisieren();
  if (fokus) { const el = $(`[data-m="${CSS.escape(fokus.m)}"][data-v="${CSS.escape(fokus.v)}"]`); el?.focus({ preventScroll: true }); window.scrollTo(0, scroll); }
  Float?.check();
}
function schrittWechseln(i) {
  if (sendet) return;
  i = Math.max(0, Math.min(S.schritte.length - 1, i));
  S.schritt = i;
  if (listeAn()) { if (S.schritte[i].id === 'anfrage') codeRegistrieren(); const el = $(`.abschnitt[data-schritt="${S.schritte[i].id}"]`); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - $('#kopf').offsetHeight - (Float?.hoehe || 0) - 14, behavior: reduziert() ? 'auto' : 'smooth' }); return; }
  zeichnen({ neu: true });
  // Kopf der Auswahl in Sicht bringen
  // Telefon: unter das kleine 3D-Fenster (beim Formular direkt unter die Kopfleiste), sonst nur zurück nach oben
  const schmal = !!Float?.enabled, fenster = schmal ? Float.hoehe : 0;
  // gemessen am Inhalt – die Schrittleiste selbst haftet und hat beim Scrollen keine feste Lage
  const nav = $('#schritte'), top = Math.max(0, $('#inhalt').getBoundingClientRect().top - nav.offsetHeight + window.scrollY - $('#kopf').offsetHeight - fenster - 8);
  if (schmal ? Math.abs(window.scrollY - top) > 8 : window.scrollY > top) window.scrollTo({ top, behavior: reduziert() ? 'auto' : 'smooth' });
  if (['zusammenfassung', 'anfrage'].includes(S.schritte[i].id)) { codeRegistrieren(); if (Stage && ansicht === 'open') zeigeAnsicht('hero'); else if (S.tueren) { S.tueren = false; Stage?.doors('all', false); tuerKnopf(); } }
  if (S.schritte[i].id === 'innenleben' && Stage && S.gruppe && ansicht !== 'open') zeigeAnsicht('open');   // Innenleben bei offenen Türen zeigen
}
function waehlen(cid, vid) {
  if (sendet) return;
  const ch = charById(S.def, cid); if (!ch) return;
  if (String(S.werte[cid]) === String(vid)) return;
  const vorher = { ...S.werte };
  auswerten({ ...S.werte, [cid]: vid }, [cid]); S.gesendet = null;
  // Musste ein Zahlenwert weichen, den nächstgelegenen erlaubten nehmen (4 Abteile → 3, nicht 2)
  const pins = [cid];
  for (const c of S.def.characteristics) {
    const alt = Number(vorher[c.id]), erlaubt = S.ev.state[c.id]?.allowed;
    if (c.id === cid || String(vorher[c.id]) === String(S.werte[c.id]) || !erlaubt || !Number.isFinite(alt) || !erlaubt.every(a => Number.isFinite(Number(a)))) continue;
    const best = [...erlaubt].sort((a, b) => Math.abs(a - alt) - Math.abs(b - alt) || b - a)[0];
    if (best !== undefined && String(best) !== String(S.werte[c.id])) { pins.push(c.id); auswerten({ ...S.werte, [c.id]: best }, pins); }
  }
  // Frei eingeteiltes Innenleben folgt Anzahl der Abteile und Fachhöhe (Türen aller Abteile)
  if (S.innen) {
    if (cid === 'fachhoehe') S.innen.abteile.forEach(a => { a.tuer = vid === 'halb' ? 'zwei' : 'eine'; });
    if (cid === 'abteilbreite') S.innen.abteile.forEach(a => { a.breite = 0; });
    S.innen = innenBereinigen(S.innen, cid === 'anzahl-abteile' ? merkmalAnzahl() : anzahlJetzt());
  }
  const geaendert = S.def.characteristics.filter(c => c.id !== cid && String(vorher[c.id]) !== String(S.werte[c.id]));
  if (geaendert.length) toast(geaendert.map(c => `${c.name}: ${anzeigeWert(c, S.werte[c.id])}`).join(' · ') + ' – passend zu Ihrer Wahl angepasst.');
  adresseSchreiben(); zeichnen({ fokus: { m: cid, v: vid } }); bauPlanen();
}

/* ---------- 6. Zusammenfassung ---------- */
const masseText = () => S.masse ? `ca. ${S.masse.breite.toLocaleString('de-DE')} × ${S.masse.hoehe.toLocaleString('de-DE')} × ${S.masse.tiefe.toLocaleString('de-DE')} mm` : '';
// Konfigurationscode: die beim Server vergebene Nummer (gleich wie in E-Mail und Vorgang), bis dahin die berechnete
// Sonderausführung: eigener Code mit Werten UND Einteilung (Server, special_configurations) – bis er da ist, kein Platzhalter-Code
const schluessel = () => JSON.stringify([S.werte, sonder() ? innenKurz(S.innen) : '']);
const code = () => (S.nummer && S.nummer.key === schluessel() ? S.nummer.nr : sonder() ? '' : (S.ev && S.ev.numbers && S.ev.numbers.configuredNumber)) || '';
const codeAnzeige = () => code() || 'wird vergeben …';
const SONDER_WARNUNG = '<p class="sonder-warnung" role="note"><b>Sonderausführung</b> – weicht vom Standardprogramm ab. Ob sie so gefertigt werden kann, prüft unser Vertrieb mit Ihrer Anfrage.</p>';
// Typenschlüssel: Produkt und Ausführung im Klartext der SAP-Codes (intern, z. B. „KLEID 400 3 SITZBA HALB 7035 3020“)
const typ = () => (S.ev && S.ev.numbers && S.ev.numbers.typeKey) || '';
function zusammenfassungHtml() {
  const zeilen = S.schritte.flatMap((s, si) => s.merkmale.filter(sichtbar).map(ch => `<div><dt>${esc(ch.name)}</dt><dd><span>${istFarbe(ch) ? `<i class="punkt" style="--c:${esc(COLORS[String(S.werte[ch.id])].hex)}"></i>` : ''}${esc(anzeigeWert(ch, S.werte[ch.id])).replace(/ (\(.*\))$/, ' <span class="zus-ral">$1</span>')}</span><button type="button" data-geh="${si}" aria-label="${esc(ch.name)} ändern">Ändern</button></dd></div>`)).join('');
  const si = S.schritte.findIndex(x => x.id === 'innenleben');
  const innenZeile = si < 0 && !sonder() ? '' : `<div><dt>Ausführung</dt><dd><span>${sonder() ? 'Sonderausführung' : 'Standard'}</span>${si < 0 ? `<button type="button" data-akt="sonder-weg" aria-label="Sonderausführung auf Standard zurücksetzen">Standard</button>` : `<button type="button" data-geh="${si}" aria-label="Sonderausführung ändern">Ändern</button>`}</dd></div>`;
  const innenListe = sonder() ? `<p class="zus-innen">${innenText(S.innen, S.werte.abteilbreite).split('\n').slice(1).map(esc).join('<br>')}</p>` : '';
  return `<div class="zus">
      <div class="zus-kopf"><figure><img id="zusBild" alt="Ihr Kleiderspind" ${S.bild ? `src="${S.bild}"` : ''}></figure><div class="zus-titel"><b>${esc(titelText())}</b><span id="zusMasse">${esc(masseText())}</span></div></div>
      <dl class="zus-liste">${zeilen}${innenZeile}</dl>${innenListe}${sonder() && !vertrieb() ? SONDER_WARNUNG : ''}
      <div class="code-feld"><small>${sonder() ? 'Code der Sonderausführung' : 'Konfigurationscode'}</small><b id="zusCode">${esc(codeAnzeige())}</b><button class="mini" type="button" data-akt="code-kopieren" aria-label="Code kopieren">${ICON.kopie}</button>
        <p class="code-hinweis">${sonder() ? 'Enthält die ganze Sonderausführung – zum Speichern, Weitergeben und unter „Code eingeben“ wieder öffnen.' : 'Öffnet diese Ausführung jederzeit wieder – auch unser Vertrieb findet sie damit sofort.'}</p></div>
    </div>
    <p class="zus-bruecke">Bilder, Bildermappe, 3D- und AR-Modell finden Sie im 3D-Fenster unter <button type="button" data-akt="downloads">Szene › Herunterladen</button></p>
    ${vertrieb() ? Extras.raumHtml() : ''}
    ${argumente()}`;
}
let bildTimer = 0, bildNr = 0;
function bildAktualisieren() {
  if (!($('#zusBild') || $('#anfrageBild')) || !Stage || !S.gruppe) return;
  clearTimeout(bildTimer);
  bildTimer = setTimeout(async () => {
    const nr = ++bildNr;
    try { const b = await produktbild(800, 600, { samples: 10 }); if (nr !== bildNr) return; S.bild = b; for (const id of ['#zusBild', '#anfrageBild']) { const img = $(id); if (img) img.src = b; } } catch (e) { console.warn('Vorschaubild', e); }
  }, 150);
}
function zusammenfassungAktualisieren() {
  if ($('#zusCode') || $('#anfrageCode')) codeRegistrieren();
  if ($('#zusMasse')) $('#zusMasse').textContent = masseText();
  if ($('#zusCode')) $('#zusCode').textContent = codeAnzeige();
  if ($('#anfrageCode')) $('#anfrageCode').textContent = codeAnzeige();
  bildAktualisieren();
}
let registriert = '';
function codeRegistrieren() {
  const key = schluessel(); if (registriert === key) return;
  registriert = key;
  // Nummer beim Server vergeben lassen, damit „Code eingeben“ sie später wiederfindet
  api('/api/nummer', { method: 'POST', body: { productId: PRODUKT, values: S.werte, ...(sonder() ? { innen: innenKurz(S.innen) } : {}) } })
    .then(r => { if (r && r.nummer) { S.nummer = { key, nr: r.nummer }; zusammenfassungAktualisieren(); } })
    .catch(() => { registriert = ''; });
}

/* ---------- 7. Anfrage (fünfter Schritt) ---------- */
function anfrageHtml() {
  if (S.gesendet) {
    return `<div class="af-danke"><div class="haken">${ICON.haken}</div><h3 id="anfrageTitel" tabindex="-1">${esc(TEXT.anfrage.danke_titel)}</h3>
      <p>${esc(S.gesendet.mail ? TEXT.anfrage.danke_text : TEXT.anfrage.danke_ohne_mail)}</p>
      <dl class="af-beleg"><div><dt>Vorgang</dt><dd>${esc(S.gesendet.vorgang)}</dd></div><div><dt>${/-S-/.test(S.gesendet.code) ? 'Code der Sonderausführung' : 'Konfigurationscode'}</dt><dd>${esc(S.gesendet.code)}</dd></div><div><dt>${S.gesendet.mail ? 'Bestätigung an' : 'E-Mail'}</dt><dd>${esc(S.gesendet.email)}</dd></div></dl>
      <ol class="af-ablauf">${TEXT.anfrage.ablauf.map(([t, x]) => `<li><b>${esc(t)}</b>${esc(x)}</li>`).join('')}</ol>
      <button class="btn rand" type="button" data-af="neu">${ICON.zurueck} Weitere Konfiguration anfragen</button></div>`;
  }
  const f = S.formular, kurz = [...S.schritte.flatMap(s => s.merkmale).filter(sichtbar).map(ch => anzeigeWert(ch, S.werte[ch.id])), ...(sonder() ? ['Innenleben frei eingeteilt'] : [])].join(' · ');
  return `<form class="af" id="anfrage" novalidate>
    <div class="af-konf">
      <figure><img alt="Ihr Kleiderspind" ${S.bild ? `src="${S.bild}"` : ''} id="anfrageBild"></figure>
      <div><b>${esc(titelText())}</b><p>${esc(kurz)}</p><p class="af-code">${sonder() ? 'Code der Sonderausführung' : 'Konfigurationscode'} <b id="anfrageCode">${esc(codeAnzeige())}</b></p></div>
    </div>${sonder() && !vertrieb() ? SONDER_WARNUNG : ''}
    <h3 class="af-teil">Ihr Bedarf</h3>
    <div class="felder">
      <div class="feld"><label for="fMenge">Stückzahl</label><div class="stepper"><button type="button" data-menge="-1" aria-label="Eins weniger">−</button><input id="fMenge" name="menge" type="number" min="1" max="999" inputmode="numeric" value="${esc(f.menge || 1)}"><button type="button" data-menge="1" aria-label="Eins mehr">+</button></div></div>
      <div class="feld"><span class="feld-l">Montage</span><label class="wahl"><input type="checkbox" name="montage"${f.montage ? ' checked' : ''}><span>Bitte mit anbieten</span></label></div>
      <div class="feld ganz"><label for="fNotiz">Nachricht <small>optional</small></label><textarea id="fNotiz" name="kommentar" maxlength="1900" rows="3" placeholder="z. B. Liefertermin, Aufstellort, Fragen zur Ausführung">${esc(f.kommentar || '')}</textarea></div>
    </div>
    <h3 class="af-teil">Ihr Kontakt</h3>
    <div class="felder">
      <div class="feld"><label for="fName">Name</label><input id="fName" name="name" autocomplete="name" required maxlength="120" value="${esc(f.name || '')}"></div>
      <div class="feld"><label for="fMail">E-Mail</label><input id="fMail" name="email" type="email" autocomplete="email" required maxlength="160" inputmode="email" value="${esc(f.email || '')}"></div>
      <div class="feld"><label for="fFirma">Firma <small>optional</small></label><input id="fFirma" name="unternehmen" autocomplete="organization" maxlength="160" value="${esc(f.unternehmen || '')}"></div>
      <div class="feld"><label for="fTel">Telefon <small>optional</small></label><input id="fTel" name="telefon" type="tel" autocomplete="tel" maxlength="60" value="${esc(f.telefon || '')}"></div>
      <div class="feld ganz"><label for="fPlz">PLZ und Ort <small>optional</small></label><input id="fPlz" name="ort" autocomplete="address-level2" maxlength="90" value="${esc(f.ort || '')}"></div>
    </div>
    <div class="honig" aria-hidden="true"><label for="fWeb">Webseite</label><input id="fWeb" name="website" tabindex="-1" autocomplete="off"></div>
    <label class="zustimmung"><input type="checkbox" name="einwilligung" required${f.einwilligung ? ' checked' : ''}><span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung dieser Anfrage speichert und mich dazu kontaktiert. Hinweise in der <a href="${DATENSCHUTZ}" target="_blank" rel="noopener">Datenschutzerklärung</a>.</span></label>
    <div class="senden"><button class="btn voll breit gross" type="submit">${esc(TEXT.anfrage.knopf)}</button><small>${esc(TEXT.anfrage.hinweis)}</small></div>
  </form>`;
}
function formularLesen() {
  const f = $('#anfrage'); if (!f) return;
  const d = new FormData(f);
  S.formular = { name: d.get('name'), email: d.get('email'), unternehmen: d.get('unternehmen'), telefon: d.get('telefon'), ort: d.get('ort'), menge: d.get('menge'), kommentar: d.get('kommentar'), montage: !!d.get('montage'), einwilligung: !!d.get('einwilligung') };
}
function feldFehler(input, text) {
  input.setAttribute('aria-invalid', 'true');
  const feld = input.closest('.feld') || input.closest('label') || input.parentElement;
  let m = feld.querySelector('.fehler');
  if (!m) { m = document.createElement('span'); m.className = 'fehler'; feld.append(m); }
  m.textContent = text;
  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); m.remove(); }, { once: true });
}
let sendet = false, anfrageId = '', anfrageStand = '';
async function senden() {
  const f = $('#anfrage'); if (!f || sendet) return;
  formularLesen();
  const d = { ...S.formular }, menge = Number(d.menge), website = $('#fWeb').value;
  let fehler = null;
  const melden = (feld, text) => { feldFehler(feld, text); fehler ||= feld; };
  if (!Number.isInteger(menge) || menge < 1 || menge > 999) melden($('#fMenge'), 'Bitte eine Stückzahl von 1 bis 999 angeben.');
  if (!String(d.name || '').trim()) melden($('#fName'), 'Bitte Ihren Namen angeben.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim())) melden($('#fMail'), 'Bitte eine gültige E-Mail-Adresse angeben.');
  if (!d.einwilligung) melden($('[name="einwilligung"]'), 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.');
  if (fehler) { fehler.focus(); return; }
  // Ausführung und Angaben dieses Moments: Bilder, Vorgang und Nummer gehören zusammen
  const werte = { ...S.werte }, titel = titelText(), key = schluessel(), innen = sonder() ? innenText(S.innen, S.werte.abteilbreite) : '', skizze = S.skizze;
  const stand = JSON.stringify([zustand(), d, menge, !!skizze]);
  if (anfrageStand !== stand) { anfrageStand = stand; anfrageId = crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(36).slice(2); }   // gleicher Inhalt erneut gesendet = gleiche Anfrage
  sendet = true;
  let r = null;
  await arbeiten('Ihre Anfrage wird gesendet …', async p => {
    let bild = ''; const bilder = [];
    if (Stage && S.gruppe) {
      try { bild = await produktbild(1200, 900, { samples: 16 }); if (bild.length > 390000) bild = await produktbild(800, 600, { samples: 10 }); } catch { /* ohne Bild */ }
      p(0.4);
      for (const [shot, t] of [['front', 'Front'], ['open', UI.inhalt && S.bausatz?.inhalt ? 'Innenraum mit Beispielbestückung' : 'Innenraum']]) {
        try { const b = await produktbild(900, 900, { samples: 14, shot, qualitaet: 0.86 }); if (b.length <= 220000) bilder.push({ titel: t, bild: b }); } catch { /* ohne diese Ansicht */ }
        p(shot === 'front' ? 0.6 : 0.8);
      }
    }
    if (skizze && skizze.length <= 220000) bilder.push({ titel: 'Vorlage des Kunden (KI-Upload)', bild: skizze });
    // Sonderausführung: Code sicher vergeben, damit der Vertrieb sie mit einem Klick öffnen kann
    if (sonder() && !code()) { try { const n = await api('/api/nummer', { method: 'POST', body: { productId: PRODUKT, values: werte, innen: innenKurz(S.innen) } }); if (n.nummer) S.nummer = { key, nr: n.nummer }; } catch { /* Anfrage geht trotzdem raus, mit Klartext */ } }
    const sonderCode = sonder() ? code() : '';
    const [plz, ...ortTeile] = String(d.ort || '').trim().split(/\s+/), istPlz = /^\d{4,5}$/.test(plz || '');
    r = await api('/api/anfrage', { method: 'POST', body: {
      productId: PRODUKT, values: werte, title: titel, quantity: menge, anfrageId, thumb: bild, bilder,
      kommentar: [sonderCode ? `Code der Sonderausführung: ${sonderCode}` : '', innen, d.montage ? 'Montage bitte mit anbieten.' : '', String(d.kommentar || '').trim()].filter(Boolean).join('\n'),
      kontakt: { name: d.name.trim(), email: d.email.trim(), unternehmen: String(d.unternehmen || '').trim(), telefon: String(d.telefon || '').trim(), plz: istPlz ? plz : '', ort: istPlz ? ortTeile.join(' ') : String(d.ort || '').trim() },
      einwilligung: true, website } });
    p(1);
  });
  sendet = false;
  if (!r) return;   // Meldung kam schon
  S.gesendet = { vorgang: r.vorgang, email: d.email.trim(), code: (sonder() && code()) || r.nummer || code(), mail: r.bestaetigung !== false };
  anfrageStand = '';
  if (r.nummer && !sonder()) S.nummer = { key, nr: r.nummer };
  zeichnen(); schrittWechseln(S.schritte.findIndex(x => x.id === 'anfrage')); $('#anfrageTitel')?.focus({ preventScroll: true });
}

/* ---------- 8. Leiste, Dialoge, Ansicht ---------- */
function dialog(html, onSubmit) {
  const d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = `<form method="dialog">${html}</form>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  $('form', d).addEventListener('submit', async e => { if (!onSubmit) return; e.preventDefault(); if (await onSubmit(d) !== false) d.close(); });
  $('[data-schliessen]', d)?.addEventListener('click', () => d.close());
  return d;
}
async function teilen() {
  adresseSchreiben();
  const u = new URL(location.href); u.searchParams.delete('raum'); const url = u.href;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: titelText(), url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link zu Ihrer Konfiguration kopiert.'); }
  catch { dialog(`<h2>Link zu Ihrer Konfiguration</h2><p>Bitte kopieren:</p><input readonly value="${esc(url)}" class="eingabe"><div class="knoepfe"><button class="btn voll" value="ok">Fertig</button></div>`); }
}
function codeDialog() {
  dialog(`<h2>Konfigurationscode eingeben</h2><p>Mit dem Code aus Ihrer Zusammenfassung oder E-Mail öffnen Sie eine gespeicherte Ausführung.</p>
    <div class="feld"><label for="dCode">Code</label><input id="dCode" class="eingabe" required autocomplete="off" autocapitalize="characters" placeholder="z. B. KLEID-1A2B3C4D-X" style="text-transform:uppercase"></div>
    <div class="knoepfe"><button class="btn rand" type="button" data-schliessen>Abbrechen</button><button class="btn voll" type="submit">Öffnen</button></div>`, async d => {
    const input = $('#dCode', d), nr = input.value.trim().toUpperCase();
    if (!nr) { input.focus(); return false; }
    try {
      const r = await api('/api/nummer/' + encodeURIComponent(nr));
      if (r.productId !== PRODUKT) { feldFehler(input, 'Dieser Code gehört zu einem anderen Produkt.'); return false; }
      auswerten(r.values); S.innen = r.innen ? innenAusKurz(r.innen) : null; S.skizze = '';
      if (S.innen) { S.nummer = { key: schluessel(), nr: r.nummer }; merkenSonder(); }
      schritteBilden(); adresseSchreiben(); S.gesendet = null; zeichnen(); bauPlanen();
      toast(S.innen ? 'Sonderausführung geöffnet.' : 'Konfiguration geöffnet.');
    } catch (e) { feldFehler(input, e.message); return false; }
  });
}
function listeOffen(an) {
  const cur = $('#dsCur'); if (!cur) return;
  $('.ds-liste')?.remove();
  cur.setAttribute('aria-expanded', String(an));
  if (!an) return;
  const box = document.createElement('div'); box.className = 'ds-liste'; box.setAttribute('role', 'menu');
  box.innerHTML = S.schritte.map((s, i) => `<button type="button" role="menuitem" data-geh="${i}"${i === S.schritt ? ' aria-current="step"' : ''}><span class="n">${zwei(i + 1)}</span><span>${esc(s.name)}</span><span class="w">${esc(auswahlText(s))}</span></button>`).join('');
  $('#schritte').append(box);
  setTimeout(() => document.addEventListener('click', e => { if (!e.target.closest('.ds-liste, #dsCur')) listeOffen(false); }, { once: true }), 0);
}
function bedienungBinden() {
  // Begründung am „i“: innerhalb des Fensters halten
  const tippHalten = e => {
    const i = e.target.closest?.('.opt-i'); if (!i) return;
    const t = $('.opt-tip', i); t.style.removeProperty('--dx');
    const r = t.getBoundingClientRect(), dx = r.left < 12 ? 12 - r.left : r.right > innerWidth - 12 ? innerWidth - 12 - r.right : 0;
    t.style.setProperty('--dx', dx + 'px');
  };
  document.addEventListener('pointerover', tippHalten); document.addEventListener('focusin', tippHalten);
  // Schritt „Innenleben“: Klicks, Eingaben (beim Bestätigen), Ziehen in der Zeichnung
  document.addEventListener('click', e => { if (e.target.closest('.il') && Innen.klick(e)) e.stopImmediatePropagation(); }, true);
  document.addEventListener('change', e => { if (e.target.closest('.il')) Innen.eingabe(e); });
  document.addEventListener('keydown', e => {
    if (e.target.closest?.('.il') && Innen.taste(e)) return;
    if (e.key === 'Enter' && e.target.matches?.('.il [data-il-h]')) { e.preventDefault(); Innen.eingabe(e); }
    // Abteil in der Übersicht per Tastatur wählen (SVG-Gruppe mit role="button")
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.il-ue [data-il-abteil]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  document.addEventListener('pointerdown', e => { if (e.target.closest('[data-il-svg]')) Innen.runter(e); });
  document.addEventListener('pointermove', e => Innen.ziehen(e));
  document.addEventListener('pointerup', e => Innen.hoch(e)); document.addEventListener('pointercancel', e => Innen.hoch(e));
  document.addEventListener('click', e => {
    if (e.target.closest('.opt-i')) { e.preventDefault(); e.target.closest('.opt-i').focus(); return; }   // „i“ zeigt nur die Begründung
    const opt = e.target.closest('[data-m][data-v]');
    if (opt) { if (opt.getAttribute('aria-disabled') !== 'true') waehlen(opt.dataset.m, opt.dataset.v); return; }
    const ds = e.target.closest('[data-ds]');
    if (ds) { schrittWechseln(S.schritt + (ds.dataset.ds === 'weiter' ? 1 : -1)); return; }
    const geh = e.target.closest('[data-geh]');
    if (geh) { listeOffen(false); schrittWechseln(Number(geh.dataset.geh)); return; }
    if (e.target.closest('#dsCur')) { listeOffen($('#dsCur').getAttribute('aria-expanded') !== 'true'); return; }
    const ld = e.target.closest('[data-laden]'); if (ld) { laden(ld.dataset.laden); return; }
    const af = e.target.closest('[data-af]')?.dataset.af;
    if (af === 'neu') { S.gesendet = null; S.formular.kommentar = ''; S.formular.menge = 1; zeichnen(); schrittWechseln(0); return; }
    const m = e.target.closest('[data-menge]');
    if (m) { const i = $('#fMenge'); i.value = Math.max(1, Math.min(999, (Number(i.value) || 1) + Number(m.dataset.menge))); formularLesen(); return; }
    const vl = e.target.closest('[data-vorlage]'); if (vl) { Extras.vorlage(Number(vl.dataset.vorlage)); return; }
    const akt = e.target.closest('[data-akt]')?.dataset.akt;
    if (akt === 'raum') { e.preventDefault(); if (vertrieb()) Extras.raum(); }
    else if (akt === 'rueck') Extras.zurueck();
    else if (akt === 'vor') Extras.vor();
    else if (akt === 'merken') Extras.speichern();
    else if (akt === 'merkliste') Extras.liste();
    else if (akt === 'teilen') teilen();
    else if (akt === 'code') codeDialog();
    else if (akt === 'ki') Ki.oeffnen();
    else if (akt === 'sonder-weg') { merkenSonder(); innenSetzen(null); toast('Standardausführung – die Sonderausführung ist gemerkt.'); }
    else if (akt === 'neu') { auswerten({ 'anzahl-abteile': '3' }); S.innen = null; S.skizze = ''; S.gesendet = null; S.schritt = 0; adresseSchreiben(); zeichnen(); bauPlanen(); toast('Neue Konfiguration begonnen.'); }
    else if (akt === 'zusammenfassung' || akt === 'anfragen') schrittWechseln(S.schritte.findIndex(x => x.id === (akt === 'anfragen' ? 'anfrage' : 'zusammenfassung')));
    else if (akt === 'downloads') { UI.tab = 'laden'; $('#szene').hidden = true; szeneOffen(true); if (Float?.enabled) window.scrollTo({ top: 0, behavior: reduziert() ? 'auto' : 'smooth' }); }
    else if (akt === 'code-kopieren' && code()) navigator.clipboard?.writeText(code()).then(() => toast(sonder() ? 'Code der Sonderausführung kopiert.' : 'Konfigurationscode kopiert.'), () => {});
    // eigenes Attribut: <html data-modus> darf hier nie als Knopf gelten (sonst schaltete jeder Klick die Ansicht neu)
    const md = e.target.closest('button[data-modus-wahl]'); if (md) { modusWahl(md.dataset.modusWahl); return; }
  });
  // Anfrageformular (Schritt 5): Eingaben merken, damit sie beim Wechseln der Schritte erhalten bleiben
  document.addEventListener('input', e => { if (e.target.closest('#anfrage')) formularLesen(); });
  document.addEventListener('submit', e => { if (e.target.id === 'anfrage') { e.preventDefault(); senden(); } });
  // Pfeiltasten in Auswahlgruppen (Radiogruppe)
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { listeOffen(false); szeneOffen(false); }
    const opt = e.target.closest?.('[role="radio"]'); if (!opt || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const alle = $$('[role="radio"]', opt.parentElement).filter(b => b.getAttribute('aria-disabled') !== 'true');
    const i = alle.indexOf(opt), j = (i + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) + alle.length) % alle.length;
    e.preventDefault(); waehlen(alle[j].dataset.m, alle[j].dataset.v);
  });
  // Ansicht „Alles untereinander“: Schrittzähler folgt dem Scrollen
  window.addEventListener('scroll', () => {
    if (!listeAn()) return;
    const secs = $$('.abschnitt'); let cur = 0;
    secs.forEach((s, i) => { if (s.getBoundingClientRect().top < window.innerHeight * 0.4) cur = i; });
    S.schritt = cur;
  }, { passive: true });
}

/* ---------- 9. Start ---------- */
// Prüfhilfe nur lokal (Entwicklung): Zustand, Bühne und Auswahl von außen erreichbar
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__ks = { S, UI, R, GFX, modus: m => modusSetzen(m), innenSetzen: (i, o) => innenSetzen(i, o), Innen: () => Innen, Ki: () => Ki, rand: () => rand(punkteFuer(S.tueren), Stage.camera, Stage.controls.target), raender, bau: () => !!(bauTimer || bauLaeuft), get Stage() { return Stage; }, waehlen, zeigeAnsicht, laden, zentriert, exportGruppe, produktbild };
function fehlerSeite(text) { if (text) $('#fehlerText').textContent = text; $('#fehlerSeite').hidden = false; }
async function start() {
  if (!window.__ksWebGL) { fehlerSeite(); return; }
  bedienungBinden();
  let def;
  try { def = (await api(`/api/produkt/${PRODUKT}?bereich=betrieb`)).definition; }
  catch (e) { fehlerSeite(e.status === 404 ? 'Der Kleiderspind BA26 ist gerade nicht verfügbar. Bitte versuchen Sie es später erneut.' : 'Die Produktdaten konnten nicht geladen werden. Bitte prüfen Sie Ihre Internetverbindung und laden Sie die Seite neu.'); return; }
  S.def = def;
  schritteBilden(); kopfWege();
  // Start: Code aus der Adresse, sonst Werte aus der Adresse, sonst 3 Abteile wie im CAD-Modell
  const q = new URLSearchParams(location.search);
  // Aus dem Raumplaner zum Bearbeiten geöffnet: dieselbe Ausführung zeigen
  let start = Extras.ausRaum?.konfiguration?.werte || adresseLesen();
  if (q.get('code')) { try { const r = await api('/api/nummer/' + encodeURIComponent(q.get('code').toUpperCase())); if (r.productId === PRODUKT) start = { ...r.values, ...(r.innen ? { _innen: r.innen } : {}) }; else throw new Error(); } catch { setTimeout(() => toast('Dieser Konfigurationscode ist nicht bekannt – Sie sehen die Grundausführung.', 'fehler'), 1200); } }
  alleSetzen(Object.keys(start).length ? start : { 'anzahl-abteile': '3' });
  Extras.merken(zustand());
  if (Object.keys(start).length) adresseSchreiben();
  zeichnen();
  // Vertrieb in diesem Browser noch freigeschaltet (Cookie, 12 Stunden)? Dann gleich in der Vertriebsansicht weiter
  api('/api/vertrieb').then(v => { if (v.aktiv) modusSetzen('vertrieb', { still: true }); }).catch(() => {});
  try { buehneStarten(); }
  catch (e) { console.error(e); fehlerSeite('Die 3D-Darstellung konnte nicht gestartet werden. Bitte laden Sie die Seite neu.'); return; }
  try {
    S.bausatz = await bausatzLaden();
    await neuAufbauen();
    vorschauStarten(); Extras.vorlagenBilder();
    if (UI.inhalt) inhaltNachladen();
  } catch (e) {
    console.error(e);
    $('#ladeText').textContent = 'Das 3D-Modell konnte nicht geladen werden. Ihre Auswahl funktioniert trotzdem – bitte die Seite später neu laden.';
    $('.lader-balken')?.remove();
  }
}
start();
