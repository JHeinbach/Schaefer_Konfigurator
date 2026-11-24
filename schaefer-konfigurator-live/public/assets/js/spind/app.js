/* =====================================================================
   Kleiderspind BA26 – schlanker Einzelprodukt-Konfigurator (Startseite)
   ---------------------------------------------------------------------
   Produktdaten (Merkmale, Werte, Regeln, Nummernkreis) kommen aus dem veröffentlichten Produkt „kleiderspind-ba26“
   (/api/produkt) – Namen und Farben pflegt der Mitarbeiterbereich. Regeln prüft dieselbe Engine wie der Server
   (/shared/engine.js); die 3D-Ansicht setzt bausatz.js aus echten CAD-Teilen zusammen, angezeigt von der gemeinsamen
   Bühne (product-stage.js). Die Anfrage geht über /api/anfrage: Vorgang im Mitarbeiterbereich, E-Mail an den Vertrieb
   und Eingangsbestätigung an den Kunden.
   Zwei Ansichten derselben Inhalte: „Schritt für Schritt“ (Standard) und „Alles untereinander“ – Umschalter im Fuß.
   Inhalt
     1. Grundlagen (Hilfen, Texte, Piktogramme)  2. Zustand und Adresse  3. 3D-Bühne (Ansichten, Türen, Szene, Maße,
     schwebendes Fenster)  4. Bilder und 3D-Modell herunterladen  5. Schritte und Auswahl  6. Zusammenfassung
     7. Anfrage (Dialog)  8. Leiste, Dialoge, Ansicht  9. Start
   ===================================================================== */
import * as THREE from 'three';
import { createProductStage } from '/assets/js/product-stage.js';
import { createStageFloat } from '/assets/js/stage-float.js';
import { initKit, defineMaterials as kitMaterials } from '/assets/js/kit.js';
import { evaluate, charById, nameOf } from '/shared/engine.js';
import { COLORS } from '/shared/surface-library.js';
import { bausatzLaden, aufbauen } from './bausatz.js';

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
  anfrage: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/></svg>',
};
// Einleitung je Schritt: was hier entschieden wird – ohne Kennwerte
const LEAD = {
  masse: 'Legen Sie fest, wie viele Abteile Ihr Spind hat, wie breit sie sind und ob jedes Abteil eine durchgehende Tür oder zwei Fächer übereinander bekommt.',
  ausstattung: 'Wählen Sie, worauf der Spind steht – direkt auf dem Boden, auf Füßen, auf einem Sockel oder mit angebauter Sitzbank.',
  farbe: 'Gehäuse und Türen werden pulverbeschichtet. Kombinieren Sie die Farben nach Ihrem Firmen- oder Raumkonzept.',
  zusammenfassung: 'Ihre Ausführung auf einen Blick – mit Konfigurationscode, Bildern und 3D-Modell zum Herunterladen.',
};
// Zusatz unter dem Wert (verständlich, ohne Zahlenkolonnen)
const ZUSATZ = { durchgehend: 'eine Tür je Abteil', halb: 'zwei Fächer übereinander', bodenstehend: 'direkt auf dem Boden', fuesse: 'auf Stellfüßen', sockel: 'geschlossener Sockel', sitzbank: 'Sitzbank mit Buchenlatten' };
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
  const r = await fetch(url, { method: opt.method || 'GET', credentials: 'same-origin', headers: { 'Accept': 'application/json', ...(opt.body ? { 'Content-Type': 'application/json', 'X-SKP': '1' } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined });
  let d = {}; try { d = await r.json(); } catch { /* keine Daten */ }
  if (!r.ok) { const e = new Error(d.fehler || 'Die Anfrage ist fehlgeschlagen.'); e.hinweis = d.hinweis || ''; e.code = d.code || ''; e.status = r.status; throw e; }
  return d;
}
function speichern(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

/* ---------- 2. Zustand und Adresse ---------- */
const S = { def: null, werte: {}, ev: null, schritt: 0, schritte: [], tueren: false, bausatz: null, gesendet: null, bild: '', formular: {}, nummer: null, masse: null };
const UI = { umgebung: LS.get('ks-umgebung') || 'studio', masse: false, inhalt: LS.get('ks-inhalt') !== '0', qualitaet: LS.get('ks-qualitaet') || 'high' };
function auswerten(eingabe, pinned) {
  const ev = evaluate(S.def, eingabe, pinned ? { pinned } : {});
  S.ev = ev; S.werte = { ...ev.values };
  return ev;
}
function adresseSchreiben() {
  const q = new URLSearchParams(location.search);
  for (const ch of S.def.characteristics) q.set(ch.id, S.werte[ch.id]);
  q.delete('code');
  history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
}
function adresseLesen() {
  const q = new URLSearchParams(location.search), out = {};
  for (const ch of S.def.characteristics) if (q.has(ch.id)) out[ch.id] = q.get(ch.id);
  return out;
}
const titelText = () => `Kleiderspind BA26 · ${S.werte['anzahl-abteile']} Abteile à ${S.werte.abteilbreite} mm`;
const dateiname = endung => `SCHAEFER_Kleiderspind-BA26_${code() || 'Konfiguration'}${endung}`;
// Werte für den 3D-Aufbau (Merkmal-IDs des Produkts → Bausatz)
const aufbauWerte = () => ({
  breite: S.werte.abteilbreite === '400' ? 400 : 300,
  anzahl: Math.min(4, Math.max(2, Number(S.werte['anzahl-abteile']) || 3)),
  unterbau: ['bodenstehend', 'fuesse', 'sockel', 'sitzbank'].includes(S.werte.unterbau) ? S.werte.unterbau : 'bodenstehend',
  fach: S.werte.fachhoehe === 'halb' ? 'halb' : 'durchgehend',
  gehaeuse: S.werte.gehaeusefarbe || '7035', tuer: S.werte.tuerfarbe || '7035', inhalt: UI.inhalt,
});

/* ---------- 3. 3D-Bühne ---------- */
const GFX = (() => {
  const M = {}; let aniso = 8;
  return {
    quality: { level: ['standard', 'high', 'ultra'].includes(UI.qualitaet) ? UI.qualitaet : 'high' }, M,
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
const ANSICHTEN = [['hero', 'Perspektive'], ['front', 'Front'], ['open', 'Innenraum'], ['side', 'Seite']];
const UMGEBUNGEN = [
  { k: 'studio', t: 'Studio', bg: 'radial-gradient(circle at 50% 70%, #FAFBFC, #E2E5E8)' },
  { k: 'umkleide', t: 'Umkleide', bg: 'linear-gradient(180deg, transparent 0 58%, #5F6567 58% 100%), repeating-linear-gradient(0deg, #F2F4F3 0 6px, #CDD2D1 6px 7px)' },
  { k: 'werkstatt', t: 'Werkhalle', bg: 'linear-gradient(180deg, #D9DCDA 0 34%, #B5BAB8 34% 58%, #A7ACAB 58% 74%, #E3B126 74% 77%, #A7ACAB 77% 100%)' },
  { k: 'buero', t: 'Personalraum', bg: 'linear-gradient(180deg, #F1EEE8 0 58%, #C6A57E 58% 100%)' },
  { k: 'beton', t: 'Sichtbeton', bg: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,.35), transparent 40%), linear-gradient(180deg, #B9BAB7 0 58%, #9FA19E 58% 100%)' },
];
const QUALITAET = { standard: 'Standard', high: 'Hoch', ultra: 'Ultra' };
let ansicht = 'hero';
async function neuAufbauen() {
  if (!Stage || !S.bausatz) return;
  const nr = ++bauNr;
  let gruppe;
  try { gruppe = aufbauen(S.bausatz, aufbauWerte()); }
  catch (e) { console.error(e); toast('Diese Ausführung kann nicht dargestellt werden.', 'fehler'); return; }
  await Stage.prepare(gruppe);
  await renderKette;   // laufendes Rendering erst fertigstellen
  if (nr !== bauNr) { Stage.disposeGroup(gruppe); return; }
  Stage.setContent(gruppe);
  S.masse = gruppe.userData.masse; S.gruppe = gruppe;
  if (ersterAufbau) {
    ersterAufbau = false;
    Stage.applyShot('hero', { dur: 0 }); Stage.setMode('3d'); Stage.ready();
  } else Stage.reframe(reduziert() ? 0 : 700);
  if (S.tueren) Stage.doors('all', true);
  masseZeichnen(true);
  zusammenfassungAktualisieren();
  Float?.check();
}
const inhaltNachladen = () => S.bausatz?.inhaltLaden().then(() => { if (UI.inhalt) neuAufbauen(); });
let bauTimer = 0;
const bauPlanen = () => { clearTimeout(bauTimer); bauTimer = setTimeout(neuAufbauen, 40); };
function ansichtenZeichnen() {
  $('#ansichten').innerHTML = ANSICHTEN.map(([id, name]) => `<button class="pt" type="button" data-shot="${id}" aria-pressed="${id === ansicht}"><span>${name}</span></button>`).join('');
}
function zeigeAnsicht(id) {
  ansicht = id; Stage.applyShot(id, { dur: reduziert() ? 0 : 'auto' });
  S.tueren = id === 'open'; tuerKnopf();
  $$('#ansichten .pt').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.shot === id));
    if (b.dataset.shot === id) { const g = b.parentElement; g.scrollTo({ left: b.offsetLeft - g.offsetLeft - (g.clientWidth - b.offsetWidth) / 2, behavior: reduziert() ? 'auto' : 'smooth' }); }
  });
}
function tuerKnopf() { const b = $('#tuerKnopf'); b.setAttribute('aria-pressed', String(S.tueren)); $('span', b).textContent = S.tueren ? 'Türen schließen' : 'Türen öffnen'; }
// Bemaßung: Breite, Höhe, Tiefe außen (wie im allgemeinen Konfigurator)
function masseZeichnen(neu = false) {
  if (!Stage) return;
  if (!UI.masse) { Stage.Dims.show(false, neu); if (neu) Stage.Dims.clear(); return; }
  Stage.Dims.clear();
  const b = Stage.contentBox, g = S.gruppe; if (!b || b.isEmpty() || !g) return;
  const d = g.userData.dims || {}, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const x0 = b.min.x, x1 = b.max.x, zf = b.max.z, zb = b.min.z;
  const mm = v => `${Number(v).toLocaleString('de-DE')} mm`;
  Stage.Dims.dim(V(x0, 0.002, zf), V(x1, 0.002, zf), V(0, 0, 0.2), mm(d.w));
  Stage.Dims.dim(V(x0, 0, zf), V(x0, b.max.y, zf), V(-0.2, 0, 0), mm(d.h));
  Stage.Dims.dim(V(x1, 0.002, zf), V(x1, 0.002, zb), V(0.2, 0, 0), mm(d.d));
  Stage.Dims.show(true, neu); Stage.invalidate();
}
// Szene anpassen: Hintergrund, Maße, Darstellungsqualität, Beispielbestückung – klappt über der Werkzeugleiste auf
const seg = (name, items, cur) => `<div class="seg" role="group" style="--n:${items.length};--i:${Math.max(0, items.findIndex(([v]) => String(v) === String(cur)))}"><i aria-hidden="true"></i>${items.map(([v, t]) => `<button type="button" data-${name}="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
function szeneZeichnen() {
  $('#szene').innerHTML = `<div class="sz-kopf"><b>Szene anpassen</b><button type="button" class="sz-zu" data-szene-zu aria-label="Schließen">${ICON.x}</button></div>
    <div class="sz-reihe"><span class="sz-l">Hintergrund</span><div class="sz-bgs">${UMGEBUNGEN.map(u => `<button type="button" class="sz-bg" data-umgebung="${u.k}" aria-pressed="${UI.umgebung === u.k}"><i style="background:${u.bg}"></i><span>${u.t}</span></button>`).join('')}</div></div>
    <div class="sz-raster">
      <div class="sz-reihe"><span class="sz-l">Bemaßung</span>${seg('masse', [[0, 'Aus'], [1, 'An']], UI.masse ? 1 : 0)}</div>
      <div class="sz-reihe"><span class="sz-l">Beispielbestückung</span>${seg('inhalt', [[0, 'Aus'], [1, 'An']], UI.inhalt ? 1 : 0)}</div>
      <div class="sz-reihe breit"><span class="sz-l">Darstellungsqualität</span>${seg('qualitaet', Object.entries(QUALITAET), GFX.quality.level)}</div>
    </div>`;
}
function popover(id, knopf, an) {
  const el = $(id), b = $(knopf), auf = an ?? el.hidden;
  for (const [p, k] of [['#szene', '#szeneKnopf'], ['#ladeliste', '#ladeKnopf']]) if (p !== id && !$(p).hidden) { $(p).hidden = true; $(k).setAttribute('aria-expanded', 'false'); }
  // schmal: Blatt von unten über der ganzen Seite, sonst Fenster in der Bühne (auch im Vollbild)
  if (auf) { (matchMedia('(max-width: 920px)').matches ? document.body : $('#stageWrap')).append(el); if (id === '#szene') szeneZeichnen(); else ladelisteZeichnen(); }
  el.hidden = !auf; b.setAttribute('aria-expanded', String(auf));
  if (auf && !reduziert()) el.animate([{ opacity: 0, transform: 'translateY(8px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' });
}
function umgebungSetzen(k) { UI.umgebung = k; LS.set('ks-umgebung', k); Stage.setEnvironment(k); if (k !== 'studio' && ansicht !== 'hero') zeigeAnsicht('hero'); szeneZeichnen(); }
function buehneStarten() {
  Stage = createProductStage({ host: $('#stage'), labelHost: $('#stageLabels'), GFX, getApp: () => APP });
  Stage.applyQuality();
  Stage.setEnvironment(UMGEBUNGEN.some(u => u.k === UI.umgebung) ? UI.umgebung : 'studio');
  ansichtenZeichnen();
  $('#ansichten').addEventListener('click', e => { const b = e.target.closest('[data-shot]'); if (b) zeigeAnsicht(b.dataset.shot); });
  $('#tuerKnopf').addEventListener('click', () => { S.tueren = !S.tueren; Stage.doors('all', S.tueren); tuerKnopf(); });
  $('#szeneKnopf').addEventListener('click', () => popover('#szene', '#szeneKnopf'));
  $('#ladeKnopf').addEventListener('click', () => popover('#ladeliste', '#ladeKnopf'));
  $('#szene').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-szene-zu')) { popover('#szene', '#szeneKnopf', false); return; }
    if (t.dataset.umgebung) umgebungSetzen(t.dataset.umgebung);
    else if (t.dataset.masse !== undefined) { UI.masse = t.dataset.masse === '1'; masseZeichnen(); szeneZeichnen(); }
    else if (t.dataset.inhalt !== undefined) { UI.inhalt = t.dataset.inhalt === '1'; LS.set('ks-inhalt', UI.inhalt ? '1' : '0'); if (UI.inhalt) inhaltNachladen(); else bauPlanen(); szeneZeichnen(); }
    else if (t.dataset.qualitaet) { GFX.quality.level = t.dataset.qualitaet; LS.set('ks-qualitaet', t.dataset.qualitaet); Stage.applyQuality(); szeneZeichnen(); toast(`Darstellungsqualität: ${QUALITAET[t.dataset.qualitaet]}${t.dataset.qualitaet === 'standard' ? ' – schont ältere Grafikkarten' : t.dataset.qualitaet === 'ultra' ? ' – maximale Detailtiefe' : ''}`); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#szene, #szeneKnopf, #ladeliste, #ladeKnopf')) { popover('#szene', '#szeneKnopf', false); popover('#ladeliste', '#ladeKnopf', false); } });
  $('#vollbild').addEventListener('click', () => {
    if (Float && Float.enabled) { Float.toggleFull(); return; }
    const w = $('#stageWrap'); if (document.fullscreenElement) document.exitFullscreen(); else w.requestFullscreen?.().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => setTimeout(() => Stage.resize(), 60));
  // Telefon: Beim Scrollen löst sich die Bühne als kleines Fenster (verschiebbar, an den Rand legbar, groß anzeigbar)
  Float = createStageFloat({
    wrap: $('#stageWrap'), col: $('.stage-col'), panel: $('#auswahl'), tab: $('#floatTab'), ctl: $('#floatCtl'), close: $('#stageClose'), stage: $('#stage'), shadow: $('.stage-shadow'),
    allowed: () => !!S.bausatz && !$('#anfrageDialog').open,
    topInset: () => $('#cbar').getBoundingClientRect().bottom,
    setZoom: (z, ms) => Stage.setViewZoom(z, ms),
    onChange(st) {
      Stage.controls.touchScroll = st === 'docked';
      if (st === 'full') { Stage.resize(); Stage.applyShot(ansicht, { dur: 0, keepDoors: true }); }
    },
  });
  addEventListener('resize', () => Float?.check(), { passive: true });
}

/* ---------- 4. Bilder und 3D-Modell herunterladen ---------- */
const istIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function ladelisteZeichnen() {
  const e = (art, icon, titel, text) => `<button type="button" role="menuitem" data-laden="${art}">${icon}<span><b>${titel}</b><small>${text}</small></span></button>`;
  $('#ladeliste').innerHTML = `<div class="sz-kopf"><b>Herunterladen</b><button type="button" class="sz-zu" data-laden-zu aria-label="Schließen">${ICON.x}</button></div>
    <div role="menu" class="ll">
      ${e('png4k', ICON.bild, 'Bild in 4K', 'Aktueller Blickwinkel, 3840 × 2160 Pixel')}
      ${e('png8k', ICON.bild, 'Bild in 8K', 'Für Druck und große Formate, 7680 × 4320 Pixel')}
      ${e('mappe', ICON.mappe, 'Bildermappe', 'Elf Ansichten, Details und Raumbilder als ZIP')}
      ${e('glb', ICON.wuerfel, '3D-Modell (GLB)', 'Vereinfacht, für Planung und Präsentation')}
      ${e('usdz', ICON.ar, istIOS() ? 'In AR ansehen' : 'AR-Modell für iPhone und iPad', istIOS() ? 'Spind maßstabsgetreu in den Raum stellen' : 'USDZ-Datei für die Ansicht in AR')}
    </div>`;
}
async function arbeiten(text, fn) {
  const el = $('#arbeitet'), bal = $('#arbeitetBalken');
  $('#arbeitetText').textContent = text; bal.style.width = '0%'; el.hidden = false;
  try { return await fn(p => { bal.style.width = Math.round(p * 100) + '%'; }); }
  catch (e) { console.error(e); toast(e.message || 'Das hat leider nicht geklappt.', 'fehler'); return null; }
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
const nacheinander = fn => { const job = renderKette.then(fn); renderKette = job.catch(() => {}); return job; };
/* Produktbild für Zusammenfassung, Anfrage, E-Mail und Angebotsunterlagen: Perspektive, freigestellt (unabhängig vom
   gewählten Hintergrund), Türen geschlossen, mittig mit gleichmäßigem Rand */
function produktbild(w, h, { samples = 12, shot = 'hero', qualitaet = 0.9 } = {}) {
  return nacheinander(async () => {
    const offen = Stage.Doors.list.map(d => [d, d.target, d.ang]);
    Stage.setDoors(Stage.shotDoors(shot) || 'closed', true, true);
    try {
      const roh = await Stage.renderBlob(Math.round(w * 1.5), Math.round(h * 1.5), { pose: Stage.shotPose(shot, w / h), samples, transparent: true });
      return await zentriert(roh, w, h, { rand: 0.07, qualitaet });
    } finally {
      for (const [d, t, a] of offen) { d.target = t; d.ang = a; d.anim.value = a; d.set(a); }
      Stage.invalidate();
    }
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
async function laden(art) {
  popover('#ladeliste', '#ladeKnopf', false);
  if (!Stage || !S.gruppe) { toast('Das 3D-Modell wird noch geladen.', 'fehler'); return; }
  if (art === 'png4k' || art === 'png8k') {
    const [w, h] = art === 'png8k' ? [7680, 4320] : [3840, 2160];
    const blob = await arbeiten(`Bild in ${art === 'png8k' ? '8K' : '4K'} wird berechnet …`, p => nacheinander(() => Stage.renderBlob(w, h, { samples: art === 'png8k' ? 32 : 48, framing: 'current', onProgress: p })));
    if (blob) { speichern(blob, dateiname(art === 'png8k' ? '_8K.png' : '_4K.png')); toast('Bild gespeichert.'); }
  } else if (art === 'mappe') {
    const zip = await arbeiten('Bildermappe wird erstellt …', fortschritt => nacheinander(async () => {
      const { zipSync } = await import('three/addons/libs/fflate.module.js');
      const offen = Stage.Doors.list.map(d => [d, d.target, d.ang]);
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
        for (const [d, t, a] of offen) { d.target = t; d.ang = a; d.anim.value = a; d.set(a); }
        Stage.invalidate();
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
      const a = document.createElement('a'); a.rel = 'ar'; a.href = URL.createObjectURL(blob); a.download = dateiname('.usdz');
      const img = document.createElement('img'); img.alt = ''; a.append(img); document.body.append(a); a.click(); setTimeout(() => a.remove(), 4000);
    } else { speichern(blob, dateiname('.usdz')); toast('AR-Modell gespeichert – auf dem iPhone oder iPad öffnen.'); }
  }
}
function beschreibung() {
  const zeilen = S.schritte.flatMap(s => s.merkmale).filter(sichtbar).map(ch => `${ch.name}: ${anzeigeWert(ch, S.werte[ch.id])}`);
  return ['SCHÄFER Betriebseinrichtungen – Kleiderspind BA26', '', titelText(), `Konfigurationscode: ${code()}`,
    S.masse ? `Außenmaße (B × H × T): ca. ${S.masse.breite} × ${S.masse.hoehe} × ${S.masse.tiefe} mm` : '', '', ...zeilen, '', `Konfiguration öffnen: ${location.origin}/?code=${code()}`,
    '', 'Die Beispielbestückung (Jacke, Helm, Stiefel, Handschuhe) dient nur der Darstellung.'].filter(z => z !== null).join('\r\n');
}

/* ---------- 5. Schritte und Auswahl ---------- */
function schritteBilden() {
  const gruppen = (S.def.groups || []).filter(g => S.def.characteristics.some(c => c.group === g.id));
  const ohne = S.def.characteristics.filter(c => !gruppen.some(g => g.id === c.group));
  S.schritte = [...gruppen.map(g => ({ id: g.id, name: g.name, merkmale: S.def.characteristics.filter(c => c.group === g.id) })),
    ...(ohne.length ? [{ id: 'weitere', name: 'Weitere Angaben', merkmale: ohne }] : []),
    { id: 'zusammenfassung', name: 'Zusammenfassung', merkmale: [] }];
}
const listeAn = () => document.documentElement.dataset.design === 'liste';
const zwei = n => String(n).padStart(2, '0');
function sichtbar(ch) { const st = S.ev.state[ch.id]; return !(st && st.hidden); }
const auswahlText = schritt => schritt.merkmale.filter(sichtbar).map(ch => anzeigeWert(ch, S.werte[ch.id])).join(' · ');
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
function merkmalHtml(ch) {
  const st = S.ev.state[ch.id] || {}, erlaubt = st.allowed ? new Set(st.allowed) : null, aktuell = S.werte[ch.id];
  const kopf = `<div class="gruppe-kopf"><h3 id="m-${esc(ch.id)}">${esc(ch.name)}</h3><span class="gewaehlt">${esc(anzeigeWert(ch, aktuell))}</span></div>`;
  const frei = v => !erlaubt || erlaubt.has(String(v.id));
  // Nicht wählbar: grau, ohne Wirkung; die Begründung steht hinter dem „i“ im Feld
  const info = v => frei(v) ? '' : `<span class="opt-i" tabindex="0" role="note" aria-label="${esc(grund(ch, v.id))}">i<span class="opt-tip" role="tooltip">${esc(grund(ch, v.id))}</span></span>`;
  if (istFarbe(ch)) {
    const knoepfe = ch.values.map(v => {
      const c = COLORS[String(v.id)], h = c.hex.replace('#', ''), hell = (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000 > 150;
      return `<button type="button" role="radio" class="farbe${c.metallic ? ' metall' : ''}" style="--c:${esc(c.hex)};--haken:${hell ? '#1A1A1A' : '#FFFFFF'}" data-m="${esc(ch.id)}" data-v="${esc(v.id)}" aria-checked="${String(v.id) === String(aktuell)}"${frei(v) ? '' : ' aria-disabled="true"'} aria-label="${esc(v.name)}" title="${esc(v.name)}">${info(v)}</button>`;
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
    : `<div class="abschnitt-kopf"><h2 id="h-${esc(s.id)}">${esc(s.name)}</h2></div>`;
  const lead = LEAD[s.id] ? `<p class="lead">${esc(LEAD[s.id])}</p>` : '';
  const body = s.id === 'zusammenfassung' ? zusammenfassungHtml() : s.merkmale.filter(sichtbar).map(merkmalHtml).join('');
  const naechster = S.schritte[i + 1];
  const weiter = naechster ? `<div class="weiter"><button class="btn voll" type="button" data-ds="weiter">Weiter: ${esc(naechster.name)} ${ICON.pfeilR}</button></div>` : '';
  return `<section class="abschnitt${liste ? ' karte' : ''}${neu ? ' neu' : ''}" data-schritt="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">${kopf}${lead}${body}${weiter}</section>`;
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
  const scroll = window.scrollY;
  if (listeAn()) {
    $('#schritte').innerHTML = '';
    $('#inhalt').innerHTML = S.schritte.map((s, i) => abschnittHtml(s, i)).join('');
  } else {
    $('#schritte').innerHTML = navHtml();
    $('#inhalt').innerHTML = abschnittHtml(S.schritte[S.schritt], S.schritt, neu);
  }
  bildAktualisieren();
  if (fokus) { const el = $(`[data-m="${CSS.escape(fokus.m)}"][data-v="${CSS.escape(fokus.v)}"]`); el?.focus({ preventScroll: true }); window.scrollTo(0, scroll); }
  Float?.check();
}
function schrittWechseln(i) {
  i = Math.max(0, Math.min(S.schritte.length - 1, i));
  S.schritt = i;
  if (listeAn()) { $(`[data-schritt="${S.schritte[i].id}"]`)?.scrollIntoView({ behavior: reduziert() ? 'auto' : 'smooth', block: 'start' }); return; }
  zeichnen({ neu: true });
  // Kopf der Auswahl in Sicht bringen
  const nav = $('#schritte'), top = nav.getBoundingClientRect().top + window.scrollY - $('#cbar').offsetHeight - 12;
  if (window.scrollY > top) window.scrollTo({ top, behavior: reduziert() ? 'auto' : 'smooth' });
  if (S.schritte[i].id === 'zusammenfassung') { codeRegistrieren(); if (S.tueren) { S.tueren = false; Stage?.doors('all', false); tuerKnopf(); } }
}
function waehlen(cid, vid) {
  const ch = charById(S.def, cid); if (!ch) return;
  if (String(S.werte[cid]) === String(vid)) return;
  const vorher = { ...S.werte };
  auswerten({ ...S.werte, [cid]: vid }, [cid]);
  // Musste ein Zahlenwert weichen, den nächstgelegenen erlaubten nehmen (4 Abteile → 3, nicht 2)
  const pins = [cid];
  for (const c of S.def.characteristics) {
    const alt = Number(vorher[c.id]), erlaubt = S.ev.state[c.id]?.allowed;
    if (c.id === cid || String(vorher[c.id]) === String(S.werte[c.id]) || !erlaubt || !Number.isFinite(alt) || !erlaubt.every(a => Number.isFinite(Number(a)))) continue;
    const best = [...erlaubt].sort((a, b) => Math.abs(a - alt) - Math.abs(b - alt) || b - a)[0];
    if (best !== undefined && String(best) !== String(S.werte[c.id])) { pins.push(c.id); auswerten({ ...S.werte, [c.id]: best }, pins); }
  }
  const geaendert = S.def.characteristics.filter(c => c.id !== cid && String(vorher[c.id]) !== String(S.werte[c.id]));
  if (geaendert.length) toast(geaendert.map(c => `${c.name}: ${anzeigeWert(c, S.werte[c.id])}`).join(' · ') + ' – passend zu Ihrer Wahl angepasst.');
  adresseSchreiben(); zeichnen({ fokus: { m: cid, v: vid } }); bauPlanen();
}

/* ---------- 6. Zusammenfassung ---------- */
const masseText = () => S.masse ? `ca. ${S.masse.breite.toLocaleString('de-DE')} × ${S.masse.hoehe.toLocaleString('de-DE')} × ${S.masse.tiefe.toLocaleString('de-DE')} mm` : '';
// Konfigurationscode: die beim Server vergebene Nummer (gleich wie in E-Mail und Vorgang), bis dahin die berechnete
const schluessel = () => JSON.stringify(S.werte);
const code = () => (S.nummer && S.nummer.key === schluessel() ? S.nummer.nr : (S.ev && S.ev.numbers && S.ev.numbers.configuredNumber)) || '';
// Typenschlüssel: Produkt und Ausführung im Klartext der SAP-Codes (intern, z. B. „KLEID 400 3 SITZBA HALB 7035 3020“)
const typ = () => (S.ev && S.ev.numbers && S.ev.numbers.typeKey) || '';
function zusammenfassungHtml() {
  const zeilen = S.schritte.flatMap((s, si) => s.merkmale.filter(sichtbar).map(ch => `<div><dt>${esc(ch.name)}</dt><dd><span>${esc(anzeigeWert(ch, S.werte[ch.id]))}</span><button type="button" data-geh="${si}" aria-label="${esc(ch.name)} ändern">Ändern</button></dd></div>`)).join('');
  const ld = (art, icon, t) => `<button type="button" class="zl" data-laden="${art}">${icon}<span>${t}</span></button>`;
  return `<div class="zus">
      <figure class="zus-bild"><img id="zusBild" alt="Ihr Kleiderspind" ${S.bild ? `src="${S.bild}"` : ''}></figure>
      <div class="zus-titel"><b>${esc(titelText())}</b><span id="zusMasse">${esc(masseText())}</span></div>
      <dl class="zus-liste">${zeilen}</dl>
      <div class="codes"><div class="code-feld"><small>Konfigurationscode</small><b id="zusCode">${esc(code())}</b><button class="mini" type="button" data-akt="code-kopieren" aria-label="Konfigurationscode kopieren">${ICON.kopie}</button></div></div>
      <p class="code-hinweis">Mit dem Konfigurationscode öffnen Sie diese Ausführung jederzeit wieder („Code eingeben“) – auch unser Vertrieb findet sie damit sofort.</p>
    </div>
    <div class="zus-laden"><span class="zl-t">Herunterladen</span><div class="zl-reihe">${ld('mappe', ICON.mappe, 'Bildermappe')}${ld('png4k', ICON.bild, 'Bild in 4K')}${ld('png8k', ICON.bild, 'Bild in 8K')}${ld('glb', ICON.wuerfel, '3D-Modell')}${ld('usdz', ICON.ar, istIOS() ? 'In AR ansehen' : 'AR-Modell')}</div></div>
    <div class="zus-aktion"><button class="btn voll breit gross" type="button" data-akt="anfragen">${ICON.anfrage} Unverbindlich anfragen</button><small>Kostenlos und unverbindlich – Sie erhalten ein Angebot für genau diese Ausführung.</small></div>`;
}
let bildTimer = 0, bildNr = 0;
function bildAktualisieren() {
  if (!$('#zusBild') || !Stage || !S.gruppe) return;
  clearTimeout(bildTimer);
  bildTimer = setTimeout(async () => {
    const nr = ++bildNr;
    try { const b = await produktbild(800, 600, { samples: 10 }); if (nr !== bildNr) return; S.bild = b; const img = $('#zusBild'); if (img) img.src = b; } catch (e) { console.warn('Vorschaubild', e); }
  }, 150);
}
function zusammenfassungAktualisieren() {
  if ($('#zusCode')) codeRegistrieren();
  if ($('#zusMasse')) $('#zusMasse').textContent = masseText();
  if ($('#zusCode')) $('#zusCode').textContent = code();
  if ($('#anfrageCode')) $('#anfrageCode').textContent = code();
  bildAktualisieren();
}
let registriert = '';
function codeRegistrieren() {
  const key = schluessel(); if (registriert === key) return;
  registriert = key;
  // Nummer beim Server vergeben lassen, damit „Code eingeben“ sie später wiederfindet
  api('/api/nummer', { method: 'POST', body: { productId: PRODUKT, values: S.werte } })
    .then(r => { if (r && r.nummer) { S.nummer = { key, nr: r.nummer }; zusammenfassungAktualisieren(); } })
    .catch(() => { registriert = ''; });
}

/* ---------- 7. Anfrage (Dialog) ---------- */
function anfrageHtml() {
  if (S.gesendet) {
    return `<div class="af-danke"><div class="haken">${ICON.haken}</div><h2 id="anfrageTitel">Vielen Dank – Ihre Anfrage ist eingegangen</h2>
      <p>Vorgang <b>${esc(S.gesendet.vorgang)}</b> · Konfigurationscode <b>${esc(S.gesendet.code)}</b></p>
      <p>Eine Bestätigung mit Ihrer Konfiguration und den Angebotsunterlagen ist per E-Mail an <b>${esc(S.gesendet.email)}</b> unterwegs. Unser Vertrieb meldet sich mit einem unverbindlichen Angebot.</p>
      <div class="af-knoepfe"><button class="btn rand" type="button" data-af="neu">Weitere Konfiguration anfragen</button><button class="btn voll" type="button" data-af="zu">Fertig</button></div></div>`;
  }
  const f = S.formular, zeilen = S.schritte.flatMap(s => s.merkmale).filter(sichtbar).map(ch => `<li><span>${esc(ch.name)}</span><b>${esc(anzeigeWert(ch, S.werte[ch.id]))}</b></li>`).join('');
  return `<form class="af" id="anfrage" novalidate>
    <header class="af-kopf"><div><p class="marke">Unverbindliche Anfrage</p><h2 id="anfrageTitel">${esc(titelText())}</h2></div><button class="sz-zu" type="button" data-af="zu" aria-label="Schließen">${ICON.x}</button></header>
    <div class="af-raster">
      <aside class="af-konf">
        <figure><img alt="" ${S.bild ? `src="${S.bild}"` : ''} id="anfrageBild"></figure>
        <ul>${zeilen}</ul>
        <p class="af-code">Konfigurationscode <b id="anfrageCode">${esc(code())}</b></p>
      </aside>
      <div class="af-felder">
        <div class="felder">
          <div class="feld"><label for="fName">Name</label><input id="fName" name="name" autocomplete="name" required maxlength="120" value="${esc(f.name || '')}"></div>
          <div class="feld"><label for="fMail">E-Mail</label><input id="fMail" name="email" type="email" autocomplete="email" required maxlength="160" inputmode="email" value="${esc(f.email || '')}"></div>
          <div class="feld"><label for="fFirma">Firma <small>optional</small></label><input id="fFirma" name="unternehmen" autocomplete="organization" maxlength="160" value="${esc(f.unternehmen || '')}"></div>
          <div class="feld"><label for="fTel">Telefon <small>optional</small></label><input id="fTel" name="telefon" type="tel" autocomplete="tel" maxlength="60" value="${esc(f.telefon || '')}"></div>
          <div class="feld"><label for="fPlz">PLZ und Ort <small>optional</small></label><input id="fPlz" name="ort" autocomplete="address-level2" maxlength="90" value="${esc(f.ort || '')}"></div>
          <div class="feld"><label for="fMenge">Stückzahl</label><div class="stepper"><button type="button" data-menge="-1" aria-label="Eins weniger">−</button><input id="fMenge" name="menge" type="number" min="1" max="999" inputmode="numeric" value="${esc(f.menge || 1)}" aria-label="Stückzahl"><button type="button" data-menge="1" aria-label="Eins mehr">+</button></div></div>
          <div class="feld ganz"><label for="fNotiz">Nachricht <small>optional</small></label><textarea id="fNotiz" name="kommentar" maxlength="2000" rows="3" placeholder="z. B. Liefertermin, Aufstellort, Fragen zur Ausführung">${esc(f.kommentar || '')}</textarea></div>
        </div>
        <div class="honig" aria-hidden="true"><label for="fWeb">Webseite</label><input id="fWeb" name="website" tabindex="-1" autocomplete="off"></div>
        <label class="zustimmung"><input type="checkbox" name="einwilligung" required${f.einwilligung ? ' checked' : ''}><span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung dieser Anfrage speichert und mich dazu kontaktiert. Hinweise in der <a href="${DATENSCHUTZ}" target="_blank" rel="noopener">Datenschutzerklärung</a>.</span></label>
        <div class="senden"><button class="btn voll breit gross" type="submit">Anfrage senden</button><small>Sie erhalten sofort eine Bestätigung mit den Angebotsunterlagen per E-Mail.</small></div>
      </div>
    </div>
  </form>`;
}
function anfrageOeffnen() {
  const d = $('#anfrageDialog');
  codeRegistrieren();
  d.innerHTML = anfrageHtml();
  if (!d.open) d.showModal();
  if (!S.bild && Stage && S.gruppe) produktbild(800, 600, { samples: 10 }).then(b => { S.bild = b; const i = $('#anfrageBild'); if (i) i.src = b; }).catch(() => {});
  const f = $('#anfrage');
  if (f) { f.addEventListener('input', formularLesen); f.addEventListener('submit', e => { e.preventDefault(); senden(); }); setTimeout(() => $('#fName')?.focus(), 60); }
}
function formularLesen() {
  const f = $('#anfrage'); if (!f) return;
  const d = new FormData(f);
  S.formular = { name: d.get('name'), email: d.get('email'), unternehmen: d.get('unternehmen'), telefon: d.get('telefon'), ort: d.get('ort'), menge: d.get('menge'), kommentar: d.get('kommentar'), einwilligung: !!d.get('einwilligung') };
}
function feldFehler(input, text) {
  input.setAttribute('aria-invalid', 'true');
  const feld = input.closest('.feld') || input.closest('label') || input.parentElement;
  let m = feld.querySelector('.fehler');
  if (!m) { m = document.createElement('span'); m.className = 'fehler'; feld.append(m); }
  m.textContent = text;
  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); m.remove(); }, { once: true });
}
let sendet = false;
async function senden() {
  const f = $('#anfrage'); if (!f || sendet) return;
  formularLesen();
  const d = S.formular;
  let fehler = null;
  if (!String(d.name || '').trim()) { feldFehler($('#fName'), 'Bitte Ihren Namen angeben.'); fehler ||= $('#fName'); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim())) { feldFehler($('#fMail'), 'Bitte eine gültige E-Mail-Adresse angeben.'); fehler ||= $('#fMail'); }
  if (!d.einwilligung) { feldFehler($('[name="einwilligung"]'), 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'); fehler ||= $('[name="einwilligung"]'); }
  if (fehler) { fehler.focus(); return; }
  const knopf = $('button[type="submit"]', f); sendet = true; knopf.disabled = true; knopf.textContent = 'Wird gesendet …';
  try {
    let bild = '';
    try { bild = await produktbild(1200, 900, { samples: 16 }); if (bild.length > 390000) bild = await produktbild(800, 600, { samples: 10 }); } catch { /* ohne Bild */ }
    const bilder = [];
    for (const [shot, titel] of [['front', 'Front'], ['open', UI.inhalt ? 'Innenraum mit Beispielbestückung' : 'Innenraum']]) {
      try { const b = await produktbild(900, 900, { samples: 14, shot, qualitaet: 0.86 }); if (b.length <= 220000) bilder.push({ titel, bild: b }); } catch { /* ohne diese Ansicht */ }
    }
    const [plz, ...ortTeile] = String(d.ort || '').trim().split(/\s+/);
    const istPlz = /^\d{4,5}$/.test(plz || '');
    const r = await api('/api/anfrage', { method: 'POST', body: {
      productId: PRODUKT, values: S.werte, title: titelText(), quantity: Math.max(1, Math.min(999, Number(d.menge) || 1)), kommentar: String(d.kommentar || '').trim(), thumb: bild, bilder,
      kontakt: { name: d.name.trim(), email: d.email.trim(), unternehmen: String(d.unternehmen || '').trim(), telefon: String(d.telefon || '').trim(), plz: istPlz ? plz : '', ort: istPlz ? ortTeile.join(' ') : String(d.ort || '').trim() },
      einwilligung: true, website: $('#fWeb').value } });
    S.gesendet = { vorgang: r.vorgang, email: d.email.trim(), code: r.nummer || code() };
    if (r.nummer) S.nummer = { key: schluessel(), nr: r.nummer };
    $('#anfrageDialog').innerHTML = anfrageHtml();
  } catch (e) {
    toast(e.message + (e.hinweis ? ' ' + e.hinweis : ''), 'fehler');
    knopf.disabled = false; knopf.textContent = 'Anfrage senden';
  } finally { sendet = false; }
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
  const url = location.href;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: titelText(), url }); return; } catch { /* abgebrochen */ } }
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
      auswerten(r.values); adresseSchreiben(); S.gesendet = null; zeichnen(); bauPlanen(); toast('Konfiguration geöffnet.');
    } catch (e) { feldFehler(input, e.message); return false; }
  });
}
function ansichtSetzen(a) {
  document.documentElement.dataset.design = a === 'liste' ? 'liste' : 'schaefer';
  LS.set('ks-ansicht', a === 'liste' ? 'liste' : 'schaefer');
  zeichnen();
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
    if (e.target.closest('[data-laden-zu]')) { popover('#ladeliste', '#ladeKnopf', false); return; }
    const af = e.target.closest('[data-af]')?.dataset.af;
    if (af === 'zu') { $('#anfrageDialog').close(); return; }
    if (af === 'neu') { S.gesendet = null; $('#anfrageDialog').close(); return; }
    const m = e.target.closest('[data-menge]');
    if (m) { const i = $('#fMenge'); i.value = Math.max(1, Math.min(999, (Number(i.value) || 1) + Number(m.dataset.menge))); formularLesen(); return; }
    const akt = e.target.closest('[data-akt]')?.dataset.akt;
    if (akt === 'teilen') teilen();
    else if (akt === 'code') codeDialog();
    else if (akt === 'neu') { auswerten({ 'anzahl-abteile': '3' }); S.gesendet = null; S.schritt = 0; adresseSchreiben(); zeichnen(); bauPlanen(); toast('Neue Konfiguration begonnen.'); }
    else if (akt === 'zusammenfassung') schrittWechseln(S.schritte.length - 1);
    else if (akt === 'anfragen') anfrageOeffnen();
    else if (akt === 'code-kopieren') navigator.clipboard?.writeText(code()).then(() => toast('Konfigurationscode kopiert.'), () => {});
    const an = e.target.closest('[data-ansicht]');
    if (an) ansichtSetzen(an.dataset.ansicht);
  });
  // Dialog: Klick auf die abgedunkelte Fläche schließt
  $('#anfrageDialog').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#anfrageDialog').addEventListener('close', () => { if (S.gesendet) { S.gesendet = null; } Float?.check(); });
  // Pfeiltasten in Auswahlgruppen (Radiogruppe)
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { listeOffen(false); popover('#szene', '#szeneKnopf', false); popover('#ladeliste', '#ladeKnopf', false); }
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
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__ks = { S, UI, get Stage() { return Stage; }, waehlen, zeigeAnsicht, laden, zentriert, exportGruppe, produktbild };
function fehlerSeite(text) { if (text) $('#fehlerText').textContent = text; $('#fehlerSeite').hidden = false; }
async function start() {
  if (!window.__ksWebGL) { fehlerSeite(); return; }
  bedienungBinden();
  let def;
  try { def = (await api(`/api/produkt/${PRODUKT}?bereich=betrieb`)).definition; }
  catch (e) { fehlerSeite(e.status === 404 ? 'Der Kleiderspind BA26 ist gerade nicht verfügbar. Bitte versuchen Sie es später erneut.' : 'Die Produktdaten konnten nicht geladen werden. Bitte prüfen Sie Ihre Internetverbindung und laden Sie die Seite neu.'); return; }
  S.def = def;
  schritteBilden();
  // Start: Code aus der Adresse, sonst Werte aus der Adresse, sonst 3 Abteile wie im CAD-Modell
  const q = new URLSearchParams(location.search);
  let start = adresseLesen();
  if (q.get('code')) { try { const r = await api('/api/nummer/' + encodeURIComponent(q.get('code').toUpperCase())); if (r.productId === PRODUKT) start = r.values; } catch { /* unbekannt */ } }
  auswerten(Object.keys(start).length ? start : { 'anzahl-abteile': '3' });
  if (Object.keys(start).length) adresseSchreiben();
  zeichnen();
  try { buehneStarten(); }
  catch (e) { console.error(e); fehlerSeite('Die 3D-Darstellung konnte nicht gestartet werden. Bitte laden Sie die Seite neu.'); return; }
  try {
    S.bausatz = await bausatzLaden(p => { const b = $('#ladeBalken'); if (b) b.style.width = Math.round(p * 100) + '%'; });
    await neuAufbauen();
    if (UI.inhalt) inhaltNachladen();
  } catch (e) {
    console.error(e);
    $('#ladeText').textContent = 'Das 3D-Modell konnte nicht geladen werden. Ihre Auswahl funktioniert trotzdem – bitte die Seite später neu laden.';
    $('.kreis')?.remove();
  }
}
start();
