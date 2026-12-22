/* =====================================================================
   Konfigurator – eine Oberfläche für jedes Produkt
   ---------------------------------------------------------------------
   Die Seite kennt kein Produkt. Sie liest aus der Adresse (z. B. /kl26), welches gemeint ist, holt die Produktdaten
   (/api/produkt/<adresse>: Merkmale, Werte, Regeln, Nummern) und lädt den 3D-Aufbau aus dem Produktpaket (aufbau.js).
   Was ein Paket liefern muss und darf: produkt.js (Vertrag) und docs/PRODUKTPAKET.md.
   Regeln prüft dieselbe Engine wie der Server (/gemeinsam/engine.js). Anfragen gehen an /api/anfrage.
   Inhalt
     1. Grundlagen (Hilfen, Piktogramme)  2. Zustand und Adresse  3. 3D-Bühne (Ansichten, Türen, Szene, Maße, Rahmung)
     4. Bilder und 3D-Modell herunterladen  5. Schritte und Auswahl  6. Zusammenfassung
     7. Anfrage und Warenkorb (warenkorb.js)  8. Leiste, Dialoge, Ansicht  9. Start
   ===================================================================== */
/* Geladen von app/konfigurator.html (<script type="module">). Nebenwirkungen überall: DOM, Netz (/api/…), localStorage
   (Schlüssel „ks-…“ nur mit Einwilligung, siehe app/einwilligung.js; Warenkorb und Merkliste ohne), Verlauf (history.replaceState).
   Feste Zeiten und Grenzen dieser Datei stehen jeweils an der Stelle; Übersicht: docs/EINSTELLUNGEN.md. */
import * as THREE from 'three';
import { createProductStage } from '/app/buehne/product-stage.js';
import { createFenster } from './fenster.js';
import { initKit, defineMaterials as kitMaterials } from '/app/buehne/kit.js';
import { evaluate, charById, nameOf } from '/gemeinsam/engine.js';
import { esc } from '/gemeinsam/html.js';
import { widerspruch, vorgaben } from '/gemeinsam/auswahl.js';
import { COLORS } from '/gemeinsam/farben.js';
import { produktLaden } from './produkt.js';
import { umriss, pose, rand } from './rahmen.js';
import { TEXT } from './texte.js';
import { createVorschau } from './vorschau.js';
import { createExtras } from './extras.js';
import { createWarenkorb } from './warenkorb.js';
import { createSzenen } from './szenen.js';

/* ---------- 1. Grundlagen ---------- */
/** Produktpaket (produkt.js) und Kennung des Produkts – gesetzt in start() */
let P = null, PRODUKT = '';
// Link zur Datenschutzerklärung im Anfrageformular (feste Adresse der SCHÄFER Werke)
const DATENSCHUTZ = 'https://www.schaefer-werke.de/de/datenschutz/';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// Wünscht das System weniger Bewegung? Dann ohne Animationen und Kamerafahrten
const reduziert = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// localStorage ohne Fehler, wenn der Browser ihn sperrt (privates Fenster)
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* privat */ } } };
// Symbole als SVG (24 × 24, Strichzeichnung; Farbe und Strichstärke aus CSS)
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
  merken: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v16l-6-4.5L6 20z"/></svg>',
  teilen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',   // wie „Speichern“ in der Kopfleiste
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  wunsch: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 14.6 9l5.9.6-4.4 4 1.3 5.9L12 16.6 6.6 19.5l1.3-5.9-4.4-4 5.9-.6z"/></svg>',
  lupe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4M8.5 11h5M11 8.5v5"/></svg>',
  stift: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5.5 4 4M4 20l1-4.5L15.5 5a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L8.5 19z"/></svg>',
  pfeilRunter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  links: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>',
  rechts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>',
};
// Merkmal mit lauter RAL-Werten → Farbfelder statt Liste
const istFarbe = ch => (ch.values || []).length > 0 && (ch.values || []).every(v => COLORS[String(v.id)]);
/** Bild einer Auswahl: gezeichnet vom Paket (piktogramm) oder Foto aus dem Paket (Wert mit „bild“) */
const piktogramm = (cid, vid, werte) => P.piktogramm(cid, vid, werte);
// Zeigt das Merkmal Bilder (mindestens ein Wert hat ein Piktogramm)?
const mitPiktogramm = ch => (ch.values || []).some(v => piktogramm(ch.id, String(v.id), S.werte));
// Kurzmeldung unten: 3400 ms sichtbar, Fehler 6500 ms; Ausblenden 300 ms
function toast(text, art = '') {
  const t = document.createElement('div'); t.className = 'toast ' + art; t.innerHTML = (art === 'fehler' ? ICON.info : ICON.haken) + `<span>${esc(text)}</span>`;
  $('#toasts').append(t); setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, art === 'fehler' ? 6500 : 3400);
}
// Aufruf der Server-Schnittstelle; mit body als JSON und Kopfzeile X-SKP (Pflicht für ändernde Aufrufe, server/api.js). Wirft Error mit hinweis, code, status.
async function api(url, opt = {}) {
  const r = await fetch(url, { method: opt.method || 'GET', credentials: 'same-origin', headers: { 'Accept': 'application/json', ...(opt.body ? { 'Content-Type': 'application/json', 'X-SKP': '1' } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined });
  let d = {}; try { d = await r.json(); } catch { /* keine Daten */ }
  return antwort(r, d);
}
/** Antwort der API prüfen: Daten oder Fehler mit Hinweis (auch für die vorab gestellte Anfrage aus vorab.js) */
function antwort(r, d) {
  if (d.code === 'zugang') location.reload();   // Vorschauzugang abgelaufen → Zugangsseite
  if (!r.ok) { const e = new Error(d.fehler || 'Die Anfrage ist fehlgeschlagen.'); e.hinweis = d.hinweis || ''; e.code = d.code || ''; e.status = r.status; throw e; }
  return d;
}
// Datei herunterladen (Blob, Name); Nebenwirkung: kurzzeitiger Link im DOM
function speichern(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

/* ---------- 2. Zustand und Adresse ---------- */
/* Zustand der Seite: def Produktdaten, werte gewählte Merkmale, ev Ergebnis der Engine, schritt/schritte Assistent,
   tueren offen?, gesendet letzte Anfrage, formular Eingaben, nummer SCHÄFER-Code, korbId bearbeitete Warenkorb-Position. */
const S = { def: null, werte: {}, ev: null, schritt: 0, schritte: [], tueren: false, bausatz: null, gesendet: null, bild: '', formular: {}, nummer: null, masse: null, korbId: null };
/* Warenkorb (warenkorb.js): mehrere Ausführungen sammeln und zusammen anfragen; S.korbId = Position, die gerade bearbeitet wird */
const Korb = createWarenkorb({ esc, api, onExtern: () => korbGeaendert(), onHinweis: t => toast(t) });
// Start im Studio (schnell da); wer zuletzt einen Raum gewählt hatte, startet in diesem Raum (startUmgebung)
// Einstellungen der Ansicht (Raum, Maße, Beispielbestückung, Qualität), gemerkt im Browser unter „ks-…“
const UI = { umgebung: LS.get('ks-umgebung') || '', masse: false, inhalt: LS.get('ks-inhalt') !== '0', qualitaet: LS.get('ks-qualitaet') || 'high' };
// Engine rechnen und Ergebnis übernehmen; pinned = gerade gewählte Merkmale (sie bleiben, andere weichen)
function auswerten(eingabe, pinned) {
  const ev = evaluate(S.def, eingabe, pinned ? { pinned } : {});
  S.ev = ev; S.werte = { ...ev.values };
  return ev;
}
/* Angaben, die das Paket zusätzlich zu den Merkmalen führt (z. B. frei eingeteiltes Innenleben, Zubehör): Schlüssel mit „_“,
   Wert als Kurztext. Sie stehen in Adresse (ohne „_“), Merkliste, Verlauf und Warenkorb und gehen als Text mit der Anfrage. */
const zustand = (w = S.werte) => ({ ...w, ...P.extras.lesen() });
// Zustand für den Warenkorb: mit Produktkennung, damit Positionen verschiedener Produkte zusammenliegen können
const korbZustand = () => ({ ...zustand(), _produkt: PRODUKT });
// Nur die Merkmale (ohne „_…“-Angaben des Pakets), so wie die Engine sie kennt
const ohneExtras = w => Object.fromEntries(Object.entries(w).filter(([k]) => !k.startsWith('_')));
/** Werte übernehmen (Merkliste, Verlauf, Adresse, Warenkorb) samt Innenausstattung und Zubehör */
function alleSetzen(w = {}) {
  const alt = P.alteWerte({ ...w });
  auswerten(ohneExtras(alt));
  P.extras.setzen(alt);
}
// Auswahl in die Adresse schreiben (?merkmal=wert…), damit Link und Neu-Laden dieselbe Ausführung zeigen; auch Verlauf für Rückgängig
function adresseSchreiben() {
  const q = new URLSearchParams(location.search);
  for (const ch of S.def.characteristics) q.set(ch.id, S.werte[ch.id]);
  q.delete('code');
  const extras = P.extras.lesen();
  for (const k of P.extras.schluessel) if (extras[k]) q.set(k.slice(1), extras[k]); else q.delete(k.slice(1));
  Extras.merken(zustand());
  history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
}
// Auswahl aus der Adresse lesen (?merkmal=wert; Angaben des Pakets ohne „_“) → { merkmal: wert }
function adresseLesen() {
  const q = new URLSearchParams(location.search), out = {};
  for (const ch of S.def.characteristics) if (q.has(ch.id)) out[ch.id] = q.get(ch.id);
  for (const k of P.extras.schluessel) if (q.get(k.slice(1))) out[k] = q.get(k.slice(1));
  return out;
}
// Überschrift der Ausführung (vom Paket, sonst Produktname)
const titelText = () => P.titel(S.werte);
// Text der Paket-Angaben für Mail und PDF (z. B. Sonderwunsch, Zubehör)
const anfrageHinweis = () => P.extras.hinweis();
// Dateiname für Downloads: SCHAEFER_<Produkt>_<Code><Endung>
const dateiname = endung => `SCHAEFER_${S.def.name.replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, '-')}_${code() || 'Konfiguration'}${endung}`;

/* ---------- 3. 3D-Bühne ---------- */
/* Grafik-Einstellungen für die Bühne: Qualitätsstufe (standard | high | ultra, Standard high, gemerkt unter ks-qualitaet)
   und Materialien der Bemaßung in SCHÄFER-Blau #009FE3 (Schwenkbereich der Türen 9 % deckend, Strichlinie 30 mm / 20 mm Lücke). */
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
    maxAniso: () => aniso,
  };
})();
// motionUntil: bis dahin pausiert die Standbild-Verfeinerung (Einblendungen der Oberfläche); lastInput: letzte Eingabe auf der Bühne
const APP = { motionUntil: 0, lastInput: 0 };
let Stage = null, Float = null, bauNr = 0, ersterAufbau = true;
// Feste Ansichtsknöpfe [id der Bühne (product-stage.js SHOTS), Name, Symbol]
const ANSICHTEN = [['hero', 'Perspektive', 'perspektive'], ['front', 'Front', 'front'], ['open', 'Innenraum', 'innen'], ['side', 'Seite', 'seite']];
// Eingebaute Räume: k = Kennung (wie szenen.js und product-stage.js BG), t = Name, bg = Vorschau im Menü „Szene“.
// Die Raumbilder (app/raeume/<k>-vorschau.webp, 240 × 160 px) sind aus den GLB-Räumen mit dem Licht der Bühne gerechnet, ohne Produkt,
// damit sie für jedes Produkt stimmen. Nach Änderungen an einem Raum neu rechnen. Die Farbe dahinter gilt, solange das Bild lädt.
const vorschau = (k, farbe) => `url(/app/raeume/${k}-vorschau.webp) center / cover no-repeat, ${farbe}`;
let UMGEBUNGEN = [
  { k: 'studio', t: 'Studio', bg: 'radial-gradient(circle at 50% 70%, #FAFBFC, #E2E5E8)' },
  { k: 'umkleide', t: 'Umkleide', bg: vorschau('umkleide', '#DAD7D1') },
  { k: 'werkstatt', t: 'Werkhalle', bg: vorschau('werkstatt', '#D9D7D1') },
  { k: 'buero', t: 'Personalraum', bg: vorschau('buero', '#E3E0DA') },
  { k: 'beton', t: 'Sichtbeton', bg: vorschau('beton', '#BDBBB6') },
];
/** Räume des Produkts: „umgebungen“ wählt aus den eingebauten aus, „raeume“ bringt eigene mit, „umgebung“ ist der bevorzugte Raum
    (Galeriebilder, wird zuerst vorgeladen). Geöffnet wird im Studio, außer der Besucher hatte zuletzt einen Raum gewählt. */
let RAUM = 'umkleide';
// Räume des Produkts zusammenstellen (eingebaute, ausgewählte, eigene) und den bevorzugten Raum RAUM bestimmen
function umgebungenBilden(def) {
  const eigene = (def.raeume || []).map(r => ({ k: r.id, t: r.name, bg: r.farbe || '#D9DCDF', datei: new URL(r.datei, location.origin + def.basis).href, licht: r.licht })), alle = [...UMGEBUNGEN, ...eigene], liste = def.umgebungen?.length ? def.umgebungen : UMGEBUNGEN.map(u => u.k).concat(eigene.map(u => u.k));
  UMGEBUNGEN = alle.filter(u => u.k === 'studio' || liste.includes(u.k));
  RAUM = [def.umgebung, 'umkleide', UMGEBUNGEN.find(u => u.k !== 'studio')?.k].find(k => UMGEBUNGEN.some(u => u.k === k)) || 'studio';
  if (!UMGEBUNGEN.some(u => u.k === UI.umgebung)) UI.umgebung = 'studio';
}
/* Laden in zwei Stufen, damit schnell ein drehbares Bild da ist:
   • Studio: zuerst nur das Produkt; danach laden alle Räume nacheinander im Hintergrund, ein Wechsel geht dann sofort.
   • Gemerkter Raum: Produkt und Raum laden zusammen und erscheinen gemeinsam (kein Raum, der nachträglich auftaucht).
   In beiden Fällen zeichnet die Bühne zuerst in „Standard“ und schaltet in Ruhe auf die gewählte Qualität hoch. */
const Start = { qualitaet: null };
// Räume nach dem ersten Bild nacheinander im Hintergrund laden
function vorladenPlanen() {
  if (navigator.connection?.saveData) return;   // Datensparmodus: Räume erst laden, wenn sie gewählt werden
  const namen = [RAUM, ...UMGEBUNGEN.map(u => u.k)].filter((k, i, a) => k !== 'studio' && a.indexOf(k) === i);
  // 2500 ms nach dem ersten Bild; kürzer = Raumwechsel früher sofort möglich, aber Konkurrenz mit den Teilen der Ausführung
  setTimeout(() => Szenen.vorladen(namen), 2500);   // erst die Teile der Ausführung und die Beispielbestückung
}
// Nach dem schlichten ersten Bild auf die gewählte Qualität umschalten, sobald niemand dreht und nichts umgebaut wird
function qualitaetNachschalten() {
  const ziel = Start.qualitaet; if (!ziel) return;
  const versuch = () => {
    if (Start.qualitaet !== ziel) return;   // inzwischen selbst gewählt
    // Höhere Qualität erst nach 2,5 s und 1,5 s ohne Eingabe, sonst alle 0,7 s erneut versuchen
    if (performance.now() - (APP.lastInput || 0) < 1500 || bauLaeuft || bauTimer) { setTimeout(versuch, 700); return; }   // nicht mitten im Drehen
    Start.qualitaet = null; GFX.quality.level = ziel; Stage.applyQuality();
    if (!$('#szene').hidden) szeneZeichnen();
  };
  setTimeout(versuch, 2500);
}
const QUALITAET = { standard: 'Standard', high: 'Hoch', ultra: 'Ultra' };
let ansicht = 'hero';
/* Rahmung: Das Produkt steht in jeder Fensterform mittig in der freien Fläche über der Werkzeugleiste (rahmen.js).
   Eigene Drehung und eigener Zoom bleiben erhalten; nach Umbau, Türbewegung und Größenänderung wird neu eingepasst. */
const R = { punkte: null, letzte: null };
// Umriss für die Rahmung: mit offenen oder geschlossenen Türen
const punkteFuer = offen => (R.punkte ? (offen ? R.punkte.offen : R.punkte.zu) : null);
/* Räume im Maßstab (szenen.js) */
const Szenen = createSzenen({ produktBreite: () => (S.masse ? S.masse.breite / 1000 : 0.9), eigeneRaeume: () => UMGEBUNGEN.filter(u => u.datei) });
/** Ränder der Bühne: gleichmäßig, unten die Werkzeugleiste, mit Bemaßung mehr Platz */
function raender() {
  const w = $('#stageWrap'), b = $('#pillTools'), W = w.clientWidth || 1, H = $('#stage').clientHeight || 1;
  // Rand 5,5 % der kürzeren Seite, mindestens 16 px; mit Bemaßung quer 14 % (≥ 92 px), oben 7 % (≥ 30 px). Je Seite höchstens 30 % (unten 42 %).
  const m = Math.max(16, Math.min(W, H) * 0.055), mass = UI.masse, q = mass ? Math.max(92, W * 0.14) : m, v = mass ? Math.max(30, H * 0.07) : m;   // q/v: Rand quer/oben (Bemaßung braucht Platz)
  const da = b && b.offsetParent && b.style.visibility !== 'hidden', cs = da ? getComputedStyle(b) : null;
  // Telefon: Leiste hochkant am linken Rand → Platz links statt unten
  if (cs && cs.flexDirection === 'column') {
    const breit = b.offsetWidth + (parseFloat(cs.left) || 0) + Math.max(8, m * 0.4);
    return { links: Math.min(0.4, Math.max(q, breit) / W), rechts: Math.min(0.3, q / W), oben: Math.min(0.3, v / H), unten: Math.min(0.3, (mass ? 34 : Math.max(12, m * 0.7)) / H) };
  }
  const leiste = da ? b.offsetHeight + (parseFloat(cs.bottom) || 0) : 0;
  return { links: Math.min(0.3, q / W), rechts: Math.min(0.3, q / W), oben: Math.min(0.3, v / H), unten: Math.min(0.42, (leiste + (mass ? 34 : Math.max(14, m * 0.8))) / H) };
}
// Kamerapose für eine Blickrichtung, eingepasst in die freie Fläche (rahmen.js). ra: eigene Ränder statt der Bühnenränder.
function posieren(dir, { offen = S.tueren, aspect = null, ra = null } = {}) {
  const p = punkteFuer(offen); if (!p) return null;
  return pose(p, dir, { fov: Stage.camera.fov, aspect: aspect || Stage.camera.aspect, raender: ra || raender() });
}
/** Ansicht einer Bühnenaufnahme: auf der Bühne mit den echten Rändern, für Bilder (anderes Format) mit gleichem Rand ringsum */
function shotPose(id, { aspect }) {
  // Produktfoto (Speichern-Dialog): Blick leicht von vorn rechts aus etwa Augenhöhe; mit langer Brennweite gerechnet (siehe produktfoto)
  // Produktfoto: Blickrichtung (0,58 | 0,1 | 1,5), Ränder 10 % (oben 8 %)
  if (id === 'portrait') return posieren(new THREE.Vector3(0.58, 0.1, 1.5), { offen: false, aspect, ra: { links: 0.1, rechts: 0.1, oben: 0.08, unten: 0.1 } });
  const sh = Stage?.shots[id]; if (!sh) return null;
  if (sh.target && sh.span) {
    const target = new THREE.Vector3(...sh.target), dir = new THREE.Vector3(...sh.dir).normalize(), vf = THREE.MathUtils.degToRad(Stage.camera.fov);
    return { target, position: target.clone().addScaledVector(dir, sh.span / (2 * Math.tan(Math.min(vf, 2 * Math.atan(Math.tan(vf / 2) * aspect)) / 2))) };
  }
  const buehne = Math.abs(aspect - Stage.camera.aspect) < 1e-6 && $('#pillTools').style.visibility !== 'hidden';
  return posieren(new THREE.Vector3(...sh.dir), { offen: sh.doors === 'open', aspect, ra: buehne ? null : { links: 0.08, rechts: 0.08, oben: 0.07, unten: 0.07 } });
}
// Rahmung merken, um den eigenen Zoom der Person beim nächsten Einpassen zu erhalten
function rahmenMerken() { R.letzte = { punkte: punkteFuer(S.tueren), ra: raender(), aspect: Stage.camera.aspect }; }
/** Neu einpassen: gleiche Blickrichtung, gleicher eigener Zoom, Produkt mittig */
function rahmen(dur = 600) {
  if (!Stage || !R.punkte || ersterAufbau) return;
  const z = Stage.ziel, dir = z.position.clone().sub(z.target), dist = dir.length(); if (dist < 1e-4) return;
  let zoom = 1;
  if (R.letzte && R.letzte.punkte) zoom = dist / pose(R.letzte.punkte, dir, { fov: Stage.camera.fov, aspect: R.letzte.aspect, raender: R.letzte.ra }).dist;
  // Eigener Zoom unter 8 % Abweichung wird verworfen (Produkt rastet auf die Einpassung); erlaubt 0,3–2,5-fach
  if (Math.abs(zoom - 1) < 0.08) zoom = 1;
  const neu = posieren(dir); if (!neu) return;
  zoom = THREE.MathUtils.clamp(zoom, 0.3, 2.5);
  Stage.moveTo({ target: neu.target, position: neu.target.clone().addScaledVector(dir.normalize(), neu.dist * zoom) }, reduziert() ? 0 : dur);
  rahmenMerken();
}
let bauLaeuft = 0;
// Umbau mit Zähler bauLaeuft (andere Abläufe warten darauf, siehe aufbauFertig)
async function neuAufbauen() { bauLaeuft++; try { return await umbauen(); } finally { bauLaeuft--; } }
/** Wartet, bis die Bühne den gewählten Stand zeigt (für Bilder, Exporte und Anfrage) */
const aufbauFertig = async () => { while (bauTimer || bauLaeuft) await new Promise(r => setTimeout(r, 30)); };
/* 3D-Modell der aktuellen Auswahl bauen: Teile nachladen, aufbauen (Paket), Umriss messen, Shader vorbereiten, auf der Bühne zeigen.
   Ein neuerer Umbau (bauNr) verwirft ältere. Beim ersten Mal startet die Bühne (Ansicht, Vorladen, Qualität). */
async function umbauen() {
  if (!Stage || !S.bausatz) return;
  const nr = ++bauNr;
  await P.vorbereiten(S.bausatz, zustand());   // Teile dieser Ausführung nachladen
  if (nr !== bauNr) return;
  let gruppe;
  try { gruppe = P.aufbauen(S.bausatz, zustand(), { inhalt: UI.inhalt }); }
  catch (e) { console.error(e); toast('Diese Ausführung kann nicht dargestellt werden.', 'fehler'); return; }
  // Umriss mit geschlossenen und mit offenen Türen (für die Rahmung), danach Türen wieder zu
  const tueren = Object.values(gruppe.userData.anims), punkte = { zu: umriss(gruppe) };
  for (const a of tueren) a.set(1);
  punkte.offen = umriss(gruppe);
  for (const a of tueren) a.set(0);
  await Stage.prepare(gruppe);
  await aktuell;   // laufendes Rendering erst fertigstellen; wartende Renderings beginnen nach dem Umbau
  if (nr !== bauNr) { Stage.disposeGroup(gruppe); return; }
  // Erstes Bild im gemerkten Raum: Produkt und Raum erscheinen zusammen
  if (ersterAufbau && Stage.env !== 'studio') { await Szenen.bereit(Stage.env); if (nr !== bauNr) { Stage.disposeGroup(gruppe); return; } }
  Stage.setContent(gruppe);
  S.masse = gruppe.userData.masse; S.gruppe = gruppe; GALERIE = GALERIE_ALLE.filter(g => !g.offen || beweglich()); ansichtenZeichnen(); tuerKnopf(); R.punkte = punkte; Szenen.aktualisieren();
  if (ersterAufbau) {
    ersterAufbau = false;
    Stage.applyShot('hero', { dur: 0 }); Stage.setMode('3d'); Stage.ready(); rahmenMerken(); drehHinweis(true);
    vorladenPlanen(); qualitaetNachschalten();
  } else rahmen(700);
  if (S.tueren) Stage.doors('all', true);
  masseZeichnen(true);
  zusammenfassungAktualisieren();
}
// Beispielbestückung nachladen und neu aufbauen; geht das nicht, Schalter auf „Aus“
const inhaltNachladen = () => P.inhaltLaden && S.bausatz && Promise.resolve(P.inhaltLaden(S.bausatz)).then(da => {
  if (!UI.inhalt) return;
  if (da !== false) return neuAufbauen();
  UI.inhalt = false; if (!$('#szene').hidden) szeneZeichnen();   // nicht ladbar: Schalter ehrlich auf „Aus“, erneutes Einschalten versucht es wieder
  toast('Die Beispielbestückung konnte nicht geladen werden.', 'fehler');
});
let bauTimer = 0;
// Umbau 40 ms nach der letzten Änderung (mehrere Klicks = ein Umbau)
const bauPlanen = () => { clearTimeout(bauTimer); bauTimer = setTimeout(() => { bauTimer = 0; neuAufbauen(); }, 40); };
/* Hinweis nach dem Laden: wie sich das Modell bedienen lässt (verschwindet von selbst oder beim ersten Anfassen) */
let hinweisUhr = 0;
// Bedienhinweis über der Bühne zeigen (an) oder ausblenden
function drehHinweis(an) {
  const h = $('#drehHinweis'); clearTimeout(hinweisUhr);
  if (!an) { h.classList.remove('an'); return; }
  const touch = matchMedia('(hover: none)').matches;
  $('b', h).textContent = touch ? 'Waagrecht ziehen zum Drehen' : 'Klicken und ziehen Sie zum Drehen';
  $('small', h).textContent = touch ? `Zwei Finger: zoomen${beweglich() ? ' · Punkte antippen: ' + P.texte.oeffnen : ''}` : `Mausrad: zoomen${beweglich() ? ' · Punkte anklicken: ' + P.texte.oeffnen : ''}`;
  // Bedienhinweis nach 750 ms einblenden, 3200 ms stehen lassen
  hinweisUhr = setTimeout(() => { h.classList.add('an'); hinweisUhr = setTimeout(() => h.classList.remove('an'), 3200); }, 750);
}
/** Hat das Produkt etwas zum Öffnen (Türen, Schubladen)? Sonst fallen Knopf und Ansicht „Innenraum“ weg */
const beweglich = () => !!S.gruppe && Object.values(S.gruppe.userData.anims || {}).some(a => a.door !== false);
/** Feste Ansichten, dazu die des Pakets (b.fertig({ ansichten })), z. B. Rückseite oder ein Detail */
const ansichten = () => [...ANSICHTEN.filter(([id]) => id !== 'open' || beweglich()), ...(S.gruppe?.userData.views || []).filter(v => v.knopf && Stage?.shots['v-' + v.id]).map(v => ['v-' + v.id, v.name, v.target ? 'lupe' : 'perspektive'])];
// Ansichtsknöpfe der Werkzeugleiste zeichnen; „Öffnen“ nur, wenn sich etwas öffnen lässt
function ansichtenZeichnen() {
  $('#tuerKnopf').hidden = !beweglich(); $('#tuerKnopf').previousElementSibling.hidden = !beweglich();
  $('#ansichten').innerHTML = ansichten().map(([id, name, icon]) => `<button class="pt" type="button" data-shot="${id}" aria-pressed="${id === ansicht}" aria-label="${name}" title="${name}">${ICON[icon]}<span>${name}</span></button>`).join('');
  ansichtInSicht();
}
// Leiste hochkant (Telefon) oder quer
const leisteHoch = () => getComputedStyle($('#pillTools')).flexDirection === 'column';
/** Gewählte Ansicht in der Leiste sichtbar machen, falls nicht alle Knöpfe hineinpassen */
function ansichtInSicht() {
  const g = $('#ansichten'), b = $('[aria-pressed="true"]', g), hoch = leisteHoch();
  if (b) g.scrollTo({ [hoch ? 'top' : 'left']: hoch ? b.offsetTop - g.offsetTop - (g.clientHeight - b.offsetHeight) / 2 : b.offsetLeft - g.offsetLeft - (g.clientWidth - b.offsetWidth) / 2, behavior: reduziert() ? 'auto' : 'smooth' });
  ansichtKanten();
}
/** Weiche Kante (26 px) an der Seite, an der noch Knöpfe folgen */
function ansichtKanten() {
  const g = $('#ansichten'), hoch = leisteHoch(), [weg, ganz, da] = hoch ? [g.scrollTop, g.scrollHeight, g.clientHeight] : [g.scrollLeft, g.scrollWidth, g.clientWidth];
  g.classList.toggle('rollt', ganz > da + 1);
  g.style.setProperty('--quer', hoch ? '180deg' : '90deg'); g.style.setProperty('--l', weg > 2 ? '26px' : '0px'); g.style.setProperty('--r', weg < ganz - da - 2 ? '26px' : '0px');
}
// Feste Ansicht anfahren; Türen öffnen bzw. schließen je nach Ansicht
function zeigeAnsicht(id) {
  ansicht = id; S.tueren = id === 'open' || Stage.shots[id]?.doors === 'open';
  Stage.applyShot(id, { dur: reduziert() ? 0 : 'auto' }); rahmenMerken(); tuerKnopf(); if (UI.masse) masseZeichnen(true);
  $$('#ansichten .pt').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.shot === id)));
  ansichtInSicht();
}
// Beschriftung und Zustand des Knopfs „Öffnen/Schließen“
function tuerKnopf() { const b = $('#tuerKnopf'); b.setAttribute('aria-pressed', String(S.tueren)); $('span', b).textContent = S.tueren ? P.texte.schliessen : P.texte.oeffnen; }
/* Bemaßung: außen immer Breite, Höhe, Tiefe; weitere Maße zeichnet das Paket (bemassen) */
function masseZeichnen(neu = false) {
  if (!Stage) return;
  if (!UI.masse) { Stage.Dims.show(false, neu); if (neu) Stage.Dims.clear(); return; }
  Stage.Dims.clear();
  if (!S.gruppe) return;
  // eng: Bühne schmaler als 520 px (Paket kann dann weniger Maße zeichnen)
  P.bemassen({ THREE, gruppe: S.gruppe, dim: Stage.Dims.dim, offen: Stage.Doors.list.some(t => t.target > 0.5), eng: $('#stage').clientWidth < 520, ansicht });
  Stage.Dims.show(true, neu); Stage.invalidate();
}
/* Menü „Szene“: klappt innerhalb des 3D-Fensters über der Werkzeugleiste auf. Zwei Reiter: Darstellung (Hintergrund,
   Bemaßung, Beispielbestückung, Qualität) und Herunterladen (Bilder, Bildermappe, 3D- und AR-Modell). */
const seg = (name, items, cur, beschriftung) => `<div class="seg" role="group" aria-label="${beschriftung}" style="--n:${items.length};--i:${Math.max(0, items.findIndex(([v]) => String(v) === String(cur)))}"><i aria-hidden="true"></i>${items.map(([v, t]) => `<button type="button" data-${name}="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
// HTML eines Ein/Aus-Schalters im Menü „Szene“
const schalter = (name, text, an) => `<button type="button" class="schalter" role="switch" aria-checked="${an}" data-${name}="${an ? 0 : 1}"><span>${text}</span><i aria-hidden="true"></i></button>`;
// Menü „Szene“ zeichnen: Reiter Darstellung (Raum, Bemaßung, Beispielbestückung, Qualität) und Herunterladen
function szeneZeichnen() {
  const tab = UI.tab || 'darstellung', u = UMGEBUNGEN.find(x => x.k === UI.umgebung) || UMGEBUNGEN[0];
  const ld = (art, icon, titel, text) => `<button type="button" data-laden="${art}">${icon}<span><b>${titel}</b><small>${text}</small></span></button>`;
  const inhalt = tab === 'laden'
    ? `<div class="ll">${ld('mappe', ICON.mappe, 'Bildermappe', 'Alle Ansichten als ZIP')}${ld('png4k', ICON.bild, 'Bild in 4K', 'Aktueller Blickwinkel')}${ld('png8k', ICON.bild, 'Bild in 8K', 'Für Druck und Großformat')}${ld('glb', ICON.wuerfel, '3D-Modell', 'GLB, vereinfacht')}${ld('usdz', ICON.ar, istIOS() ? 'In AR ansehen' : 'AR-Modell', istIOS() ? 'Im Raum aufstellen' : 'Für iPhone und iPad')}</div>`
    : `<div class="sz-gruppe"><div class="sz-l"><span>Hintergrund</span><b>${u.t}</b></div><div class="sz-bgs">${UMGEBUNGEN.map(x => `<button type="button" class="sz-bg" data-umgebung="${x.k}" aria-pressed="${UI.umgebung === x.k}" aria-label="${x.t}" title="${x.t}"><i style="background:${x.bg}"></i></button>`).join('')}</div></div>
      ${schalter('masse', 'Bemaßung', UI.masse)}${P.inhaltLaden ? schalter('inhalt', 'Beispielbestückung', UI.inhalt) : ''}
      <div class="sz-zeile"><span>Qualität</span>${seg('qualitaet', Object.entries(QUALITAET), Start.qualitaet || GFX.quality.level, 'Darstellungsqualität')}</div>`;
  // Neu zeichnen, ohne den Tastaturfokus zu verlieren
  const akt = document.activeElement, merk = akt && akt.closest('#szene') ? ['tab', 'umgebung', 'qualitaet', 'masse', 'inhalt'].map(k => [k, akt.dataset[k]]).find(([, v]) => v !== undefined) : null;
  $('#szene').innerHTML = `<div class="sz-kopf">${seg('tab', [['darstellung', 'Darstellung'], ['laden', 'Herunterladen']], tab, 'Bereich')}<button type="button" class="sz-zu" data-szene-zu aria-label="Schließen">${ICON.x}</button></div><div class="sz-inhalt">${inhalt}</div>`;
  if (merk) $(['masse', 'inhalt'].includes(merk[0]) ? `#szene [data-${merk[0]}]` : `#szene [data-${merk[0]}="${merk[1]}"]`)?.focus({ preventScroll: true });
}
// Menü „Szene“ öffnen/schließen (an: true/false, undefined = umschalten); mitTaste: Fokus in das Menü setzen
function szeneOffen(an, mitTaste = false) {
  const el = $('#szene'), b = $('#szeneKnopf'), auf = an ?? el.hidden;
  if (auf === !el.hidden) return;
  const drin = el.contains(document.activeElement);
  if (auf) szeneZeichnen();
  el.hidden = !auf; b.setAttribute('aria-expanded', String(auf));
  if (auf && mitTaste) $('#szene [data-tab][aria-pressed="true"]')?.focus({ preventScroll: true });
  if (!auf && drin) b.focus({ preventScroll: true });
  // Menü „Szene“ öffnet in 200 ms
  if (auf && !reduziert()) el.animate([{ opacity: 0, transform: 'translateY(8px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' });
}
/** Einzelne Tür umschalten (Knopf oder Klick auf die Tür) */
function tuerUmschalten(id) {
  const d = Stage.Doors.list.find(x => x.id === id); if (!d) return;
  Stage.Doors.toggle(d); Stage.renderer.shadowMap.needsUpdate = true; Stage.invalidate(true);
  S.tueren = Stage.Doors.list.filter(x => x.door).every(x => x.target > 0.5); tuerKnopf();   // Schubladen hinter Türen zählen nicht mit
  if (UI.masse) masseZeichnen(true);
}
// Raum wechseln und merken (ks-umgebung); im Raum zur Perspektive wechseln
function umgebungSetzen(k) {
  UI.umgebung = k; LS.set('ks-umgebung', k); Szenen.freigeben(); Stage.setEnvironment(k);
  if (k !== 'studio' && ansicht !== 'hero') zeigeAnsicht('hero'); else rahmen(700);
  szeneZeichnen();
  // Zusammenfassung offen: Überschrift und Bilder in der neuen Umgebung
  if (S.schritte[S.schritt]?.id === 'zusammenfassung') { zusUntenZeichnen(true); galerieStarten(); }
}
// Bühne anlegen und alle Bedienelemente rund um das 3D-Fenster verbinden
function buehneStarten() {
  // Fenster, Spaltenbreite, Vollbild: die Bühne meldet die neue Größe und zeichnet gleich danach – hier nur neu einpassen
  // (kein eigenes Zeichnen, kein Kamera-Flug: Modell und Blick bleiben, nur das Format ändert sich)
  const groesseNeu = () => { if (!Stage) return; if (rendert) { groesseGeaendert = true; return; } rahmen(0); masseZeichnen(); };
  // Adapter der Bühne: eigene Räume des Pakets, Kameraposen (shotPose, rahmen.js), Kulisse (szenen.js), neu einpassen bei Größenänderung
  Stage = createProductStage({ host: $('#stage'), labelHost: $('#stageLabels'), GFX, getApp: () => APP, adapter: { umgebungen: UMGEBUNGEN.filter(u => u.datei), shotPose, createScenery: Szenen, onResize: groesseNeu } });
  Stage.applyQuality();
  Stage.setEnvironment(UMGEBUNGEN.some(u => u.k === UI.umgebung) ? UI.umgebung : 'studio');
  ansichtenZeichnen();
  $('#ansichten').addEventListener('scroll', ansichtKanten, { passive: true }); new ResizeObserver(ansichtKanten).observe($('#pillTools'));
  $('#ansichten').addEventListener('wheel', e => { const g = e.currentTarget; if (g.scrollWidth > g.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { g.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });   // Mausrad rollt die Leiste quer
  $('#ansichten').addEventListener('click', e => { const b = e.target.closest('[data-shot]'); if (b) zeigeAnsicht(b.dataset.shot); });
  $('#tuerKnopf').addEventListener('click', () => { S.tueren = !S.tueren; Stage.doors('all', S.tueren); tuerKnopf(); rahmen(800); if (UI.masse) masseZeichnen(true); });
  $('#stageWrap').addEventListener('pointerdown', () => drehHinweis(false)); $('#stage').addEventListener('wheel', () => drehHinweis(false), { passive: true });
  Stage.onHotspot(h => tuerUmschalten(h.anim));
  Stage.onPick(h => { if (h && h.info && h.info.anim) tuerUmschalten(h.info.anim); });
  Stage.onHover?.(h => Stage.hoverHotspot(h && h.info ? h.info.anim : null));
  $('#szeneKnopf').addEventListener('click', e => szeneOffen(undefined, e.detail === 0));
  $('#szene').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-szene-zu')) { szeneOffen(false); return; }
    if (t.dataset.tab) { UI.tab = t.dataset.tab; szeneZeichnen(); }
    else if (t.dataset.umgebung) umgebungSetzen(t.dataset.umgebung);
    else if (t.dataset.masse !== undefined) { UI.masse = t.dataset.masse === '1'; masseZeichnen(); rahmen(500); szeneZeichnen(); }
    else if (t.dataset.inhalt !== undefined) { UI.inhalt = t.dataset.inhalt === '1'; LS.set('ks-inhalt', UI.inhalt ? '1' : '0'); if (UI.inhalt) inhaltNachladen(); else bauPlanen(); szeneZeichnen(); }
    else if (t.dataset.qualitaet) { Start.qualitaet = null; GFX.quality.level = t.dataset.qualitaet; LS.set('ks-qualitaet', t.dataset.qualitaet); Stage.applyQuality(); szeneZeichnen(); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#szene, #szeneKnopf')) szeneOffen(false); });
  $('#vollbild').addEventListener('click', () => {
    if (Float && Float.enabled) { Float.toggleFull(); return; }
    const w = $('#stageWrap'); if (document.fullscreenElement) document.exitFullscreen(); else w.requestFullscreen?.().catch(() => {});
  });
  // 60 ms warten, bis der Browser die neue Größe gemeldet hat
  document.addEventListener('fullscreenchange', () => setTimeout(() => Stage.resize(), 60));
  // Hinweisleisten über dem Kopf (z. B. lokale Testdatenbank) mitrechnen, damit die Bühne ganz ins Fenster passt
  const versatz = () => document.documentElement.style.setProperty('--versatz', Math.max(0, Math.round($('.arbeit').getBoundingClientRect().top + scrollY - $('#kopf').offsetHeight)) + 'px');
  versatz(); new ResizeObserver(versatz).observe(document.body);
  // Telefon: 3D-Ansicht fest oben, Großansicht per Knopf (fenster.js)
  Float = createFenster({
    wrap: $('#stageWrap'), spalte: $('.buehne-spalte'), schliessen: $('#stageClose'),
    // beim Ausfüllen der Anfrage (Schrittansicht) bleibt der Platz für das Formular frei
    erlaubt: () => !!S.bausatz && S.schritte[S.schritt]?.id !== 'anfrage',
    onWechsel(z) { Stage.controls.touchScroll = z === 'angedockt'; masseZeichnen(true); },
  });
}

/* Rückgängig, Merkliste (extras.js) */
const Extras = createExtras({
  esc, toast, dialog: (html, f) => dialog(html, f), werte: () => zustand(), titel: () => titelText(),
  produkt: () => PRODUKT,
  setzen(w) { if (sendet) return; alleSetzen(w); S.gesendet = null; adresseSchreiben(); zeichnen(); bauPlanen(); },
  bild: async w => { if (!Vorschau) throw new Error('noch nicht bereit'); const c = await Vorschau.rechnenFertig({ ...evaluate(S.def, ohneExtras(w)).values, ...Object.fromEntries(Object.entries(w).filter(([k]) => k.startsWith('_'))) }, 'ganz'), k = document.createElement('canvas'); k.width = 260; k.height = 195; k.getContext('2d').drawImage(c, 0, 0, 260, 195); return k.toDataURL('image/jpeg', 0.82); },
});
/* Vorschaublase: aktuelle Konfiguration mit der überstrichenen Auswahl (vorschau.js) */
let Vorschau = null;
// Vorschaublase starten (nach dem ersten Aufbau)
function vorschauStarten() {
  Vorschau = createVorschau({
    stage: () => Stage,
    darf: () => !!S.gruppe && !rendert && !sendet && !bauLaeuft,
    bauen: werte => { try { return P.aufbauen(S.bausatz, werte, { inhalt: UI.inhalt }); } catch { return null; } },
    inhalt(cid, vid) {
      const ch = charById(S.def, cid); if (!ch) return null;
      const frei = wertFrei(ch, vid);
      const titel = `${ch.name}: ${anzeigeWert(ch, vid)}`;
      if (!frei) return null;   // Begründung steht am „i“
      const neu = mitWahl(S.werte, cid, vid).values, werte = { ...neu, ...P.extras.fuerVorschau(cid) }, ausschnitt = P.ausschnitt[cid] || 'ganz';
      if (!P.bereit(S.bausatz, werte)) { P.vorbereiten(S.bausatz, werte); return null; }   // erst zeigen, wenn die Teile da sind
      const wert = (ch.values || []).find(v => String(v.id) === String(vid)) || {};
      let text = wert.hilfe || ch.hilfe || '';
      const z = String(P.zusatz(ch, wert, S.werte)).toLowerCase(), n = String(anzeigeWert(ch, vid)).toLowerCase(), tl = text.toLowerCase().replace(/[.\s]+$/, '');
      if (tl && (tl === n || (z && tl.includes(z) && tl.length < n.length + z.length + 12))) text = '';
      return { titel, text, werte, ausschnitt, schluessel: JSON.stringify([werte, ausschnitt, UI.inhalt, bauNr]) };
    },
  });
}

/* ---------- 4. Bilder und 3D-Modell herunterladen ---------- */
const istIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Fortschrittsleiste während langer Arbeiten (Renderings, ZIP); fn bekommt p(0–1). Fehler als Meldung, Rückgabe dann null.
async function arbeiten(text, fn) {
  const el = $('#arbeitet'), bal = $('#arbeitetBalken');
  $('#arbeitetText').textContent = text; bal.style.width = '0%'; el.hidden = false;
  try { return await fn(p => { bal.style.width = Math.round(p * 100) + '%'; }); }
  catch (e) { console.error(e); toast((e.message || 'Das hat leider nicht geklappt.') + (e.hinweis ? ' ' + e.hinweis : ''), 'fehler'); return null; }
  finally { el.hidden = true; }
}
// Bild so zuschneiden bzw. auffüllen, dass das Produkt mittig steht (gleicher Rand links und rechts)
/* Produkt im Bild suchen (Pixel, die mehr als 40 Farbstufen vom Eckpixel abweichen bzw. Alpha > 24) und mittig mit rand (Anteil, 10 %)
   ins Zielformat w × h setzen. Abgetastet wird jedes n-te Pixel (etwa 900 Stellen je Zeile). qualitaet: JPEG 0–1. */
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
// Aufgabe fn in die Warteschlange der Renderings stellen; Rückgabe: Promise mit ihrem Ergebnis
const nacheinander = fn => {
  const job = renderKette.then(async () => {
    await aufbauFertig();
    rendert++;
    const lauf = fn(); aktuell = lauf.catch(() => {});
    try { return await lauf; }
    finally { rendert--; if (!rendert && groesseGeaendert) { groesseGeaendert = false; Stage.resize(true); } }
  });
  renderKette = job.catch(() => {}); return job;
};
/** Türen für eine Aufnahme stellen; gibt die Funktion zum Wiederherstellen zurück (ein zwischenzeitlicher Türbefehl gewinnt) */
function tuerenMerken() {
  const stand = Stage.Doors.list.map(d => [d, d.target, d.ang]), wunsch = S.tueren;
  return () => {
    for (const [d, t, a] of stand) { d.target = t; d.ang = a; d.anim.value = a; d.set(a); }
    if (S.tueren !== wunsch) Stage.doors('all', S.tueren);
    Stage.renderer.shadowMap.needsUpdate = true; Stage.invalidate(true);   // Schatten der Aufnahme nicht stehen lassen
  };
}
/* Produktbild für Zusammenfassung, Anfrage, E-Mail und Angebotsunterlagen: Perspektive, freigestellt (unabhängig vom
   gewählten Hintergrund), Türen geschlossen, mittig mit gleichmäßigem Rand */
// Produktbild in w × h px: gerechnet in 1,5-facher Größe mit samples Durchläufen (Standard 12), dann zentriert mit 7 % Rand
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
// Teile mit userData.detail fallen im Export weg (Paket entscheidet, was Detail ist)
function exportGruppe() {
  const src = S.gruppe; if (!src) throw new Error('Das 3D-Modell ist noch nicht geladen.');
  const tueren = Stage.Doors.list.map(d => [d, d.ang]); for (const [d] of tueren) d.anim.set(0);
  const c = src.clone(true);
  for (const [d, a] of tueren) d.anim.set(a);
  const weg = []; c.traverse(o => { if (o.userData.detail) weg.push(o); });
  weg.forEach(o => o.parent && o.parent.remove(o));
  // Mehrfach gezeichnete Teile (InstancedMesh) als einzelne Netze mit gemeinsamer Geometrie: andere Programme und AR kennen sie sonst nicht
  const viele = []; c.traverse(o => { if (o.isInstancedMesh) viele.push(o); });
  for (const o of viele) { const g = new THREE.Group(); g.name = o.name; g.applyMatrix4(o.matrix); for (let i = 0; i < o.count; i++) { const m = new THREE.Mesh(o.geometry, o.material); m.name = o.name; o.getMatrixAt(i, m.matrix); m.matrix.decompose(m.position, m.quaternion, m.scale); g.add(m); } o.parent.add(g); o.removeFromParent(); }
  c.name = `SCHÄFER ${S.def.name} – ${code()}`;
  c.userData = { hersteller: S.def.kontakt?.name || 'SCHÄFER Werke', konfigurationscode: code(), typenschluessel: typ(), abmessungen_mm: S.masse ? `${S.masse.breite}x${S.masse.hoehe}x${S.masse.tiefe}` : '', einheiten: 'Meter, Y oben' };
  c.traverse(o => { if (o.isMesh && Array.isArray(o.material) === false && o.material) o.material = o.material.clone(); });
  return c;
}
let arAdresse = '';
// Download art: png4k, png8k, mappe (ZIP mit Bildern), glb (3D-Modell), usdz (AR, auf iPhone/iPad direkt in AR Quick Look)
async function laden(art) {
  if (!Stage || !S.gruppe) { toast('Das 3D-Modell wird noch geladen.', 'fehler'); return; }
  await aufbauFertig(); await renderKette;   // Geometrie, Code und Dateiname gehören zum selben Stand
  if (art === 'png4k' || art === 'png8k') {
    // 8K = 7680 × 4320 px mit 32 Durchläufen, 4K = 3840 × 2160 px mit 48 (weniger bei 8K, weil jeder Durchlauf viermal so viele Pixel hat)
    const [w, h] = art === 'png8k' ? [7680, 4320] : [3840, 2160];
    const blob = await arbeiten(`Bild in ${art === 'png8k' ? '8K' : '4K'} wird berechnet …`, p => nacheinander(() => Stage.renderBlob(w, h, { samples: art === 'png8k' ? 32 : 48, pose: posieren(Stage.ziel.position.clone().sub(Stage.ziel.target), { aspect: w / h, ra: { links: 0.07, rechts: 0.07, oben: 0.07, unten: 0.07 } }), onProgress: p })));
    if (blob) { speichern(blob, dateiname(art === 'png8k' ? '_8K.png' : '_4K.png')); }
  } else if (art === 'mappe') {
    const zip = await arbeiten('Bildermappe wird erstellt …', fortschritt => nacheinander(async () => {
      const { zipSync } = await import('three/addons/libs/fflate.module.js');
      const zurueck = tuerenMerken();
      // frei = freigestellt, exakt mittig auf ruhigem Grund · nah = Detail, füllt das Bild · raum = ganzes Bild im Raum
      const raum = galerieUmgebung();
      /* Bildermappe: [Ansicht, Dateiname, Art]. Freigestellt 3200 × 2400 → 2560 × 1920 px, Raum 2560 × 1920 px, je 32 Durchläufe.
         Die Ansichten v-offen, v-schloss, v-ablage stammen aus einem Paket (KL26); fehlen sie in einem Produkt, entfallen die Bilder. */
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
    if (zip) { speichern(zip, dateiname('_Bildermappe.zip')); }
  } else if (art === 'glb') {
    const blob = await arbeiten('3D-Modell wird erstellt …', async () => {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      // Texturen im Export höchstens 1024 px (kleinere Datei; für 3D-Ansicht in CAD und Präsentationen genügt das)
      const data = await new GLTFExporter().parseAsync(exportGruppe(), { binary: true, onlyVisible: true, maxTextureSize: 1024 });
      return new Blob([data], { type: 'model/gltf-binary' });
    });
    if (blob) { speichern(blob, dateiname('.glb')); }
  } else if (art === 'usdz') {
    const blob = await arbeiten('AR-Modell wird erstellt …', async () => {
      const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
      const data = await new USDZExporter().parseAsync(exportGruppe(), { quickLookCompatible: true, maxTextureSize: 1024 });
      return new Blob([data], { type: 'model/vnd.usdz+zip' });
    });
    if (!blob) return;
    if (istIOS()) {
      // AR Quick Look: Verweis mit rel="ar" und Bild als erstes Kind öffnet das Produkt direkt in der Kamera
      if (arAdresse) URL.revokeObjectURL(arAdresse);   // vorheriges AR-Modell freigeben
      const a = document.createElement('a'); a.rel = 'ar'; a.href = arAdresse = URL.createObjectURL(blob); a.download = dateiname('.usdz');
      // Link 4000 ms im DOM lassen, damit Safari ihn sicher verarbeitet
      const img = document.createElement('img'); img.alt = ''; a.append(img); document.body.append(a); a.click(); setTimeout(() => a.remove(), 4000);
    } else { speichern(blob, dateiname('.usdz')); }
  }
}
// Text der Konfiguration (Konfiguration.txt in der Bildermappe), Zeilenende \r\n für Windows-Editoren
function beschreibung() {
  const zeilen = S.schritte.flatMap(s => s.merkmale).filter(sichtbar).map(ch => `${ch.name}: ${anzeigeWert(ch, S.werte[ch.id])}`);
  return [`${S.def.kontakt?.name || 'SCHÄFER Werke'} – ${S.def.name}`, '', titelText(), `Typ: ${typ()}`, `SCHÄFER-Code: ${code()}`,
    S.masse ? `Außenmaße (B × H × T): ca. ${S.masse.breite} × ${S.masse.hoehe} × ${S.masse.tiefe} mm` : '', '', ...zeilen, ...(anfrageHinweis() ? ['', ...anfrageHinweis().split('\n')] : []), '', `Konfiguration öffnen: ${konfigLink()}`,
    ...(P.inhaltLaden ? ['', 'Die Beispielbestückung dient nur der Darstellung und gehört nicht zum Lieferumfang.'] : [])].filter(z => z !== null).join('\r\n');
}

/* ---------- 5. Schritte und Auswahl ---------- */
// Schritte des Assistenten: je Gruppe aus produkt.json einer (leere fallen weg), dann eigene Schritte des Pakets, dann Zusammenfassung und Anfrage
function schritteBilden() {
  const gruppen = (S.def.groups || []).filter(g => S.def.characteristics.some(c => c.group === g.id));
  const ohne = S.def.characteristics.filter(c => !gruppen.some(g => g.id === c.group));
  const merkmalSchritte = [...gruppen.map(g => ({ id: g.id, name: g.name, ansicht: g.ansicht, merkmale: S.def.characteristics.filter(c => c.group === g.id) })),
    ...(ohne.length ? [{ id: 'weitere', name: 'Weitere Angaben', merkmale: ohne }] : [])].filter(s => !S.ev || s.merkmale.some(sichtbar));   // gibt es bei dieser Auswahl nichts zu entscheiden, entfällt der Schritt
  for (const x of P.schritte) { const i = x.vor ? merkmalSchritte.findIndex(s => s.id === x.vor) : -1, neu = { id: x.id, name: x.name, merkmale: [], eigen: x }; if (i < 0) merkmalSchritte.push(neu); else merkmalSchritte.splice(i, 0, neu); }   // eigene Schritte des Pakets, auf Wunsch vor einer Gruppe
  S.schritte = [...merkmalSchritte, { id: 'zusammenfassung', name: 'Zusammenfassung', merkmale: [] }, { id: 'anfrage', name: 'Anfrage', merkmale: [] }];
}
// Zahl zweistellig („03“)
const zwei = n => String(n).padStart(2, '0');
/** Sichtbar: nicht von einer Regel ausgeblendet und nicht von einer Regel fest gesetzt (nur ein möglicher Wert, z. B. die
    Höhe folgt der Produktgruppe) – dann gibt es nichts zu wählen */
function sichtbar(ch) { const st = S.ev.state[ch.id]; return !ch.internal && !(st && st.hidden) && !(st && st.locked && Array.isArray(st.allowed) && st.allowed.length === 1); }
// Kurzer Text der Auswahl eines Schritts (Schrittliste)
const auswahlText = schritt => schritt.eigen ? schritt.eigen.text() : schritt.merkmale.filter(sichtbar).map(ch => anzeigeWert(ch, S.werte[ch.id])).join(' · ');
// Anzeigename eines Werts: vom Paket (anzeige) oder aus produkt.json
const anzeigeWert = (ch, v) => P.anzeige(ch, v) ?? nameOf(ch, v);
/* Wählbar: gemeinsam/auswahl.js – frühere Schritte und dieser Schritt bleiben, wie sie sind; spätere passen sich an */
const wertKonflikt = (ch, vid) => widerspruch(S.def, S.ev, ch, vid), wertFrei = (ch, vid) => !wertKonflikt(ch, vid);
// Erklärung für nicht wählbare Werte: Regeltext, sonst aus der Regel abgeleitet (kein „Geht nicht“)
// Regeltexte unter 15 Zeichen gelten als zu knapp; dann wird ein Satz aus der Bedingung gebildet
function grund(ch, vid) {
  const al = S.ev.state[ch.id]?.allowed, m = !al || al.map(String).includes(String(vid)) ? wertKonflikt(ch, vid) : null;
  if (m && m.id !== ch.id) return `${anzeigeWert(ch, vid)} gibt es nicht mit ${anzeigeWert(m, S.werte[m.id])} – erst ${m.name} ändern.`;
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
// HTML eines Merkmals: Zahl (Stepper), Text (Eingabefeld), Farbfelder (lauter RAL-Werte) oder Wahlknöpfe mit Piktogramm
function merkmalHtml(ch) {
  const st = S.ev.state[ch.id] || {}, aktuell = S.werte[ch.id];
  const kopf = `<div class="gruppe-kopf"><h3 id="m-${esc(ch.id)}">${esc(ch.name)}</h3><span class="gewaehlt">${esc(anzeigeWert(ch, aktuell))}</span></div>`;
  if (ch.type === 'quantity') {
    const min = st.min ?? 0, max = st.max ?? 9999, schritt = ch.step || 1, n = Number(aktuell), grenze = v => esc((v > max ? st.reasons?.max : st.reasons?.min) || '');
    return `<div class="gruppe" data-merkmal="${esc(ch.id)}">${kopf}<div class="zahl"><div class="stepper" role="group" aria-labelledby="m-${esc(ch.id)}"><button type="button" data-mz="${esc(ch.id)}" data-um="${-schritt}" aria-label="Weniger"${n - schritt < min ? ` disabled title="${grenze(min - 1)}"` : ''}>−</button><input type="number" inputmode="numeric" data-mz="${esc(ch.id)}" value="${n}" min="${min}" max="${max}" step="${schritt}" aria-labelledby="m-${esc(ch.id)}"><button type="button" data-mz="${esc(ch.id)}" data-um="${schritt}" aria-label="Mehr"${n + schritt > max ? ` disabled title="${grenze(max + 1)}"` : ''}>+</button></div><span class="zusatz">${esc(P.zusatz(ch, null, S.werte) || (max < 9999 ? `${min.toLocaleString('de-DE')} bis ${max.toLocaleString('de-DE')}${ch.unit ? ' ' + ch.unit : ''}` : ch.unit || ''))}</span></div></div>`;
  }
  if (ch.type === 'text') return `<div class="gruppe" data-merkmal="${esc(ch.id)}"><div class="gruppe-kopf"><h3 id="m-${esc(ch.id)}">${esc(ch.name)}</h3></div><div class="feld"><input type="text" data-mt="${esc(ch.id)}" value="${esc(aktuell)}" maxlength="${ch.maxLength || 200}" placeholder="${esc(ch.placeholder || '')}" aria-labelledby="m-${esc(ch.id)}"></div></div>`;
  const frei = v => wertFrei(ch, v.id);
  // Nicht wählbar (gibt es in keiner Kombination): grau, ohne Wirkung; die Begründung steht hinter dem „i“ im Feld
  const info = v => frei(v) ? '' : `<span class="opt-i" tabindex="0" role="note" aria-label="${esc(grund(ch, v.id))}">i<span class="opt-tip" role="tooltip">${esc(grund(ch, v.id))}</span></span>`;
  if (istFarbe(ch)) {
    const knoepfe = ch.values.map(v => {
      // Haken dunkel auf hellen Farben: Helligkeit nach YIQ (0,299 R + 0,587 G + 0,114 B) über 150 von 255
      const c = COLORS[String(v.id)], h = c.hex.replace('#', ''), hell = (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000 > 150;
      return `<button type="button" role="radio" class="farbe${c.metallic ? ' metall' : ''}" style="--c:${esc(c.hex)};--haken:${hell ? '#1A1A1A' : '#FFFFFF'}" data-m="${esc(ch.id)}" data-v="${esc(v.id)}" aria-checked="${String(v.id) === String(aktuell)}"${frei(v) ? '' : ' aria-disabled="true"'} aria-label="${esc(v.name)}">${info(v)}</button>`;
    }).join('');
    return `<div class="gruppe" data-merkmal="${esc(ch.id)}">${kopf}<div class="farben" role="radiogroup" aria-labelledby="m-${esc(ch.id)}">${knoepfe}</div></div>`;
  }
  const bild = mitPiktogramm(ch);
  const knoepfe = (ch.values || []).map(v => {
    const name = anzeigeWert(ch, v.id), zusatz = P.zusatz(ch, v, S.werte);
    return `<button type="button" role="radio" class="opt${bild ? ' bild' : ''}" data-m="${esc(ch.id)}" data-v="${esc(v.id)}" aria-checked="${String(v.id) === String(aktuell)}"${frei(v) ? '' : ' aria-disabled="true"'}>${bild ? piktogramm(ch.id, String(v.id), S.werte) : ''}<span>${esc(name)}${zusatz ? `<span class="zusatz">${esc(zusatz)}</span>` : ''}</span>${info(v)}</button>`;
  }).join('');
  return `<div class="gruppe" data-merkmal="${esc(ch.id)}">${kopf}<div class="optionen" role="radiogroup" aria-labelledby="m-${esc(ch.id)}">${knoepfe}</div></div>`;
}
// HTML eines Schritts mit Kopf, Inhalt und Knopf „Weiter“
function abschnittHtml(s, i, neu = false) {
  const kopf = `<div class="abschnitt-kopf"><h2 id="h-${esc(s.id)}">${esc(s.name)}</h2></div>`;
  const body = s.id === 'zusammenfassung' ? zusammenfassungHtml() : s.id === 'anfrage' ? anfrageHtml() : s.eigen ? s.eigen.html()
    : s.merkmale.filter(sichtbar).map(merkmalHtml).join('');
  const naechster = S.schritte[i + 1];
  const weiter = naechster ? `<div class="weiter"><button class="btn voll" type="button" data-ds="weiter">Weiter: ${esc(naechster.name)} ${ICON.pfeilR}</button></div>` : '';
  return `<section class="abschnitt${neu ? ' neu' : ''}" data-schritt="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">${korbBalkenHtml()}${kopf}${body}${weiter}</section>`;
}
// Schrittleiste: Pfeile, aktueller Schritt mit Liste, Fortschritt
function navHtml() {
  const s = S.schritte[S.schritt], n = S.schritte.length;
  const segs = S.schritte.map((x, i) => `<button type="button" class="ds-seg${i < S.schritt ? ' fertig' : i === S.schritt ? ' an' : ''}" data-geh="${i}" aria-label="${zwei(i + 1)} ${esc(x.name)}"><i></i></button>`).join('');
  return `<div class="ds-row"><button class="ds-arr" type="button" data-ds="zurueck" aria-label="Vorheriger Schritt"${S.schritt === 0 ? ' disabled' : ''}>${ICON.pfeilL}</button>
    <button class="ds-cur" type="button" aria-haspopup="true" aria-expanded="false" id="dsCur"><span class="n">${zwei(S.schritt + 1)} / ${zwei(n)}</span><span class="t">${esc(s.name)}</span>${ICON.runter}</button>
    <button class="ds-arr" type="button" data-ds="weiter" aria-label="Nächster Schritt"${S.schritt === n - 1 ? ' disabled' : ''}>${ICON.pfeilR}</button></div><div class="ds-segs">${segs}</div>`;
}
// Schrittleiste und aktuellen Schritt neu zeichnen (ganzer Inhalt wird ersetzt); fokus: Auswahl, die danach den Fokus bekommt
function zeichnen({ neu = false, fokus = null } = {}) {
  if (!S.def) return;
  const scroll = window.scrollY, hier = S.schritte[S.schritt]?.id;
  schritteBilden(); S.schritt = Math.max(0, S.schritte.findIndex(s => s.id === hier));
  $('#schritte').innerHTML = navHtml();
  $('#inhalt').innerHTML = abschnittHtml(S.schritte[S.schritt], S.schritt, neu);
  const jetzt = S.schritte[S.schritt]?.id;
  document.documentElement.dataset.schritt = jetzt;
  for (const [akt, id] of [['zusammenfassung', 'zusammenfassung'], ['anfragen', 'anfrage']]) { const b = $(`.kopf-r [data-akt="${akt}"]`); if (b) { if (jetzt === id) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); } }
  bildAktualisieren();
  zusUntenZeichnen(jetzt === 'zusammenfassung');
  if (jetzt === 'zusammenfassung') galerieStarten();
  if (fokus) { const el = $(`[data-m="${CSS.escape(fokus.m)}"][data-v="${CSS.escape(fokus.v)}"]`); el?.focus({ preventScroll: true }); window.scrollTo(0, scroll); }
}
// Zu Schritt i wechseln, Kopf in Sicht scrollen, passende Ansicht wählen (Zusammenfassung/Anfrage: Code vergeben, Türen zu)
function schrittWechseln(i) {
  if (sendet) return;
  i = Math.max(0, Math.min(S.schritte.length - 1, i));
  S.schritt = i;
  zeichnen({ neu: true });
  // Kopf der Auswahl in Sicht bringen
  // Telefon: unter das kleine 3D-Fenster (beim Formular direkt unter die Kopfleiste), sonst nur zurück nach oben
  const schmal = !!Float?.enabled, fenster = schmal ? Float.hoehe : 0;
  // gemessen am Inhalt – die Schrittleiste selbst haftet und hat beim Scrollen keine feste Lage
  const kopfH = getComputedStyle($('#kopf')).position === 'sticky' ? $('#kopf').offsetHeight : 0;   // Telefon: Kopf scrollt mit weg
  // 8 px Luft unter Kopf, Schrittleiste und (Telefon) 3D-Fenster
  const nav = $('#schritte'), top = Math.max(0, $('#inhalt').getBoundingClientRect().top - nav.offsetHeight + window.scrollY - kopfH - fenster - 8);
  if (schmal ? Math.abs(window.scrollY - top) > 8 : window.scrollY > top) window.scrollTo({ top, behavior: reduziert() ? 'auto' : 'smooth' });
  if (['zusammenfassung', 'anfrage'].includes(S.schritte[i].id)) { codeRegistrieren(); if (Stage && ansicht === 'open') zeigeAnsicht('hero'); else if (S.tueren) { S.tueren = false; Stage?.doors('all', false); tuerKnopf(); } }
  const an = S.schritte[i].eigen?.ansicht || S.schritte[i].ansicht; if (an && Stage && S.gruppe && ansicht !== an && ansichten().some(([id]) => id === an || id === 'v-' + an)) zeigeAnsicht(Stage.shots[an] ? an : 'v-' + an);   // z. B. Innenausstattung bei offenen Türen
}
/** Auswahl cid = vid auf die Werte „vorher“ anwenden – dieselbe Rechnung für Klick und Vorschaublase. Musste ein Zahlenwert
    weichen, den nächstgelegenen erlaubten nehmen (4 Abteile → 3, nicht 2; bei Gleichstand den größeren, 3 → 4 bei Doppel-Abteilen) */
function mitWahl(vorher, cid, vid) {
  const pins = [cid]; vorher = { ...vorher, ...vorgaben(charById(S.def, cid), vid) };   // Schrankart o. Ä. bringt ihre Ausstattung mit
  let ev = evaluate(S.def, { ...vorher, [cid]: vid }, { pinned: pins });
  for (const c of S.def.characteristics) {
    const alt = Number(vorher[c.id]), erlaubt = ev.state[c.id]?.allowed;
    if (c.id === cid || String(vorher[c.id]) === String(ev.values[c.id]) || !erlaubt || !Number.isFinite(alt) || !erlaubt.every(a => Number.isFinite(Number(a)))) continue;
    const best = [...erlaubt].sort((a, b) => Math.abs(a - alt) - Math.abs(b - alt) || b - a)[0];
    if (best !== undefined && String(best) !== String(ev.values[c.id])) { pins.push(c.id); ev = evaluate(S.def, { ...ev.values, [c.id]: best }, { pinned: pins }); }
  }
  return ev;
}
// Auswahl übernehmen: Engine rechnen, Adresse schreiben, neu zeichnen, 3D-Umbau planen
function waehlen(cid, vid) {
  if (sendet) return;
  const ch = charById(S.def, cid); if (!ch) return;
  if (String(S.werte[cid]) === String(vid)) return;
  const ev = mitWahl(S.werte, cid, vid);
  S.ev = ev; S.werte = { ...ev.values }; S.gesendet = null;
  P.extras.gewaehlt(cid);
  adresseSchreiben(); zeichnen({ fokus: { m: cid, v: vid } }); bauPlanen();
}

/** Zahlenmerkmal: in die Grenzen holen (evaluate rundet auf die Schrittweite); Fokus bleibt auf dem gedrückten Knopf */
function zahlWaehlen(cid, n, knopf = '') {
  const st = S.ev.state[cid] || {}, v = Number.isFinite(n) ? Math.min(st.max ?? 9999, Math.max(st.min ?? 0, n)) : Number(S.werte[cid]);
  if (String(v) === String(S.werte[cid])) { zeichnen(); return; }
  waehlen(cid, v); (knopf ? $(`button[data-mz="${CSS.escape(cid)}"][data-um="${knopf}"]:not(:disabled)`) : $(`input[data-mz="${CSS.escape(cid)}"]`))?.focus({ preventScroll: true });
}

/* ---------- 6. Zusammenfassung ---------- */
const masseText = () => S.masse ? `ca. ${S.masse.breite.toLocaleString('de-DE')} × ${S.masse.hoehe.toLocaleString('de-DE')} × ${S.masse.tiefe.toLocaleString('de-DE')} mm` : '';
// Konfigurationscode: die beim Server vergebene Nummer (gleich wie in E-Mail und Vorgang), bis dahin die berechnete
const schluessel = () => JSON.stringify(S.werte);
// SCHÄFER-Code: vom Server vergebener (gleich wie in Mail und Vorgang), bis dahin der berechnete
const code = () => (S.nummer && S.nummer.key === schluessel() ? S.nummer.nr : (S.ev && S.ev.numbers && S.ev.numbers.configuredNumber)) || '';
// Typenschlüssel (Typ): Grundausführung nach SCHÄFER-Typenübersicht, z. B. „KL26-G 3/2 400 K DV SBU G7016 T5010“ – Vorlage numbering.typeKey
const typ = () => (S.ev && S.ev.numbers && S.ev.numbers.typeKey) || '';
/* Zusammenfassung: Die 3D-Ansicht bleibt; rechts daneben Titel, Typ, SCHÄFER-Code und die
   nächsten Schritte (Anfragen, Warenkorb, Speichern, Bilder). Darunter – über den Pfeil erreichbar – Renderings in der gewählten
   Umgebung und die gewählte Ausstattung in der Reihenfolge der Schritte (#zsUnten außerhalb der Arbeitsfläche, volle Breite). */
// Formate passen zu den Kacheln (3 : 2 Spalten, gleiche Zeilenhöhe) – nichts wird beschnitten
/* Renderings der Zusammenfassung: aspekt = Breite/Höhe (2,1 breit, 1,4 schmal), dir oder shot = Blick, rand = Luft um das Produkt (Anteil),
   offen = Türen offen. Gerechnet im gewählten Raum (Studio → bevorzugter Raum des Pakets). */
const GALERIE_ALLE = [
  { alt: 'Im Raum', aspekt: 2.1, dir: [0.62, 0.2, 1.3], rand: 0.14, offen: false, klasse: 'breit' },
  { alt: 'Innenraum', aspekt: 1.4, shot: 'open', rand: 0.07, offen: true, klasse: 'schmal' },
  { alt: 'Front', aspekt: 1.4, shot: 'front', rand: 0.1, offen: false, klasse: 'schmal' },
  { alt: 'Perspektive', aspekt: 2.1, shot: 'hero', rand: 0.08, offen: false, klasse: 'breit' },
];
let GALERIE = GALERIE_ALLE;   // ohne „Innenraum“, wenn sich nichts öffnen lässt (umbauen())
// Raum der Galerie: der gewählte, im Studio der bevorzugte Raum des Produkts
const galerieUmgebung = () => (UI.umgebung === 'studio' ? RAUM : UI.umgebung);
// Anzeigename eines Raums
const UMGEBUNG_NAME = k => (UMGEBUNGEN.find(u => u.k === k) || {}).t || k;
// Gewählte Ausstattung je Schritt als Zeilen { bild, name, wert } (Zusammenfassung)
function ausstattungGruppen() {
  return S.schritte.map((s, si) => {
    if (['zusammenfassung', 'anfrage'].includes(s.id)) return null;
    let zeilen;
    if (s.eigen) zeilen = s.eigen.zeilen(ICON);
    else zeilen = s.merkmale.filter(sichtbar).map(ch => {
      const v = String(S.werte[ch.id]);
      const bild = istFarbe(ch) ? `<i class="zs-farbe" style="--c:${esc(COLORS[v].hex)}"></i>` : mitPiktogramm(ch) ? `<span class="zs-pikto">${piktogramm(ch.id, v, S.werte)}</span>` : `<span class="zs-sym">${ICON.haken}</span>`;
      return { bild, name: ch.name, wert: anzeigeWert(ch, S.werte[ch.id]) };
    });
    return { s, si, zeilen };
  }).filter(g => g && g.zeilen.length);
}
// Knopf zum Warenkorb in der Zusammenfassung: hineinlegen, ansehen oder ersetzen
function zusKorbKnopf() {
  if (S.gesendet) return '';
  if (bearbeitetePos()) return ersetzenKnoepfe().replaceAll('class="btn voll"', 'class="btn rand gross breit"').replaceAll('class="btn rand"', 'class="btn rand gross breit"');
  if (Korb.finden(korbZustand())) return `<button class="btn rand gross breit" type="button" data-akt="warenkorb">${ICON.haken} Im Warenkorb – ansehen</button>`;
  return Korb.anzahl() < Korb.MAX ? '<button class="btn rand gross breit" type="button" data-akt="korb-rein">In den Warenkorb</button>' : '';
}
/** Rechte Spalte im Schritt „Zusammenfassung“ */
function zusammenfassungHtml() {
  const extra = !!anfrageHinweis();   // Code kennt nur die Merkmale
  return `<div class="zs-panel">
    <header class="zs-kopf"><p class="zs-auge">Ihre Konfiguration</p><h3 class="zs-titel">${esc(titelText())}</h3><p class="zs-masse" id="zusMasse">${esc(masseText())}</p></header>
    <dl class="zs-codes">
      <div><dt>Typ</dt><dd><b id="zusTyp">${esc(typ())}</b><button class="zs-kopie" type="button" data-akt="typ-kopieren" aria-label="Typ kopieren">${ICON.kopie}<span>Kopieren</span></button></dd></div>
      <div><dt>SCHÄFER-Code</dt><dd><b id="zusCode">${esc(code())}</b><button class="zs-kopie" type="button" data-akt="code-kopieren" aria-label="SCHÄFER-Code kopieren">${ICON.kopie}<span>Kopieren</span></button></dd></div>
    </dl>
    ${extra ? '<p class="zs-hinweis">Typ und Code beschreiben die Grundausführung; alle weiteren Wünsche gehen mit Ihrer Anfrage.</p>' : ''}
    <div class="zs-preis"><span>Preis</span><b>Auf Anfrage</b></div>
    <div class="zs-knoepfe">
      <button class="btn voll gross breit" type="button" data-akt="anfragen">Unverbindlich anfragen</button>
      ${zusKorbKnopf()}
      <div class="zs-zwei"><button class="btn grau gross" type="button" data-akt="speichern">${ICON.teilen} Speichern</button><button class="btn grau gross" type="button" data-laden="mappe">${ICON.bild} Bildermappe</button></div>
    </div>
    <button class="zs-runter" type="button" data-akt="zs-runter"><span>Bilder und Ihre Ausstattung</span>${ICON.pfeilRunter}</button>
  </div>`;
}
/** Unter Bühne und Panel: Renderings und gewählte Ausstattung (volle Breite) */
function zusammenfassungUntenHtml() {
  const bilder = GALERIE.map((g, i) => `<figure class="zs-bild ${g.klasse}${S.galerie?.urls[i] ? ' da' : ''}" data-zs-bild="${i}"><img alt="${esc(g.alt)}" ${S.galerie?.urls[i] ? `src="${S.galerie.urls[i]}"` : ''}><button type="button" class="zs-lupe" data-zs-bild="${i}" aria-label="${esc(g.alt)} vergrößern">${ICON.lupe}</button></figure>`).join('');
  const gruppen = ausstattungGruppen().map((g, k) => `<section class="zs-gruppe"><header><span class="zs-nr">${zwei(k + 1)}</span><h4>${esc(g.s.name)}</h4>
      <button type="button" class="zs-aendern" data-geh="${g.si}" aria-label="${esc(g.s.name)} ändern">${ICON.stift}<span>Ändern</span></button></header>
      <div class="zs-zeilen">${g.zeilen.map(z => `<div class="zs-zeile"><span class="zs-zbild">${z.bild}</span><span class="zs-ztext"><span class="zs-zname">${esc(z.name)}</span><b class="zs-zwert">${esc(z.wert)}</b></span></div>`).join('')}</div></section>`).join('');
  return `<div class="zs-unten-innen">
    <div class="zs-galerie-kopf"><h3>Ihre Konfiguration im Raum</h3><p>Umgebung „${esc(UMGEBUNG_NAME(galerieUmgebung()))}“${P.inhaltLaden ? ' · Die Beispielbestückung gehört nicht zum Lieferumfang.' : ''}</p></div>
    <div class="zs-galerie" id="zsGalerie">${bilder}</div>
    <section class="zs-liste" aria-labelledby="zsListeTitel"><h3 id="zsListeTitel">Ihre gewählte Ausstattung</h3>${gruppen}</section>
  </div>`;
}
// Bereich unter der Zusammenfassung zeigen (an) oder leeren
function zusUntenZeichnen(an) {
  const el = $('#zsUnten'); if (!el) return;
  el.hidden = !an; el.innerHTML = an ? zusammenfassungUntenHtml() : '';
}
/* Renderings der Zusammenfassung: nacheinander in der gewählten Umgebung (im Studio: im Startraum des Produkts), je Ausführung einmal */
let galerieLauf = 0;
// Je Ausführung und Raum einmal gerechnet; Bühne pausiert solange. Fehler nur im Log, die Kacheln bleiben leer.
async function galerieStarten() {
  if (!Stage || !S.gruppe || !$('#zsGalerie')) return;
  const env = galerieUmgebung(), key = JSON.stringify([zustand(), env]);
  if (S.galerie?.key === key) { galerieZeigen(); return; }
  const lauf = ++galerieLauf;
  S.galerie?.urls.forEach(u => u && URL.revokeObjectURL(u));
  S.galerie = { key, urls: [] };
  galerieZeigen();
  await nacheinander(async () => {
    const zurueck = tuerenMerken(), vorher = Stage.env;
    Stage.pause(true);   // das 3D-Fenster bleibt stehen, während im Hintergrund in der Umgebung gerechnet wird
    try {
      if (Stage.env !== env) Stage.setEnvironment(env);
      await Szenen.bereit(env);
      for (const [i, g] of GALERIE.entries()) {
        // abbrechen, wenn eine neue Galerie startet, das Produkt umgebaut wird oder die Zusammenfassung verlassen wurde
        if (lauf !== galerieLauf) return;
        if (bauTimer || bauLaeuft || S.schritte[S.schritt]?.id !== 'zusammenfassung') { S.galerie.key = ''; return; }
        if (Stage.env !== env) { Stage.setEnvironment(env); await Szenen.bereit(env); }
        Stage.setDoors(g.offen ? 'open' : 'closed', true, true);
        const dir = new THREE.Vector3(...(g.dir || Stage.shots[g.shot]?.dir || [0.6, 0.2, 1.3]));
        // Breite Kacheln 1680 px, schmale 1120 px; 14 Durchläufe je Bild (mehr = glatter, länger)
        const w = g.aspekt > 1.8 ? 1680 : 1120, h = Math.round(w / g.aspekt);
        const pose = posieren(dir, { offen: g.offen, aspect: g.aspekt, ra: { links: g.rand, rechts: g.rand, oben: g.rand, unten: g.rand } });
        const blob = await Stage.renderBlob(w, h, { pose, samples: 14 });
        if (lauf !== galerieLauf) return;
        S.galerie.urls[i] = URL.createObjectURL(blob); galerieZeigen();
      }
    } finally { const soll = UI.umgebung || vorher; if (Stage.env !== soll) Stage.setEnvironment(soll); zurueck(); Stage.pause(false); Stage.invalidate(true); }
  }).catch(e => { console.warn('Renderings der Zusammenfassung', e); if (lauf === galerieLauf && S.galerie) S.galerie.key = ''; });
}
// Fertige Renderings in die Kacheln setzen
function galerieZeigen() {
  for (const f of $$('figure[data-zs-bild]')) {
    const u = S.galerie?.urls[Number(f.dataset.zsBild)], img = $('img', f);
    if (u && img.getAttribute('src') !== u) { img.onload = () => f.classList.add('da'); img.src = u; }
    else if (!u) { f.classList.remove('da'); img.removeAttribute('src'); }
  }
}
/** Großansicht mit Blättern durch alle Bilder (Pfeile, Tastatur, Wischen) */
function bildGross(start) {
  const urls = GALERIE.map((g, i) => S.galerie?.urls[i]).filter(Boolean); if (!urls.length) return;
  let i = Math.max(0, urls.indexOf(S.galerie.urls[start]));
  const d = document.createElement('dialog'); d.className = 'bild-dlg';
  d.innerHTML = `<figure><img alt=""><figcaption><span></span></figcaption></figure>
    <button class="bd-pfeil links" type="button" data-bd="-1" aria-label="Vorheriges Bild">${ICON.links}</button><button class="bd-pfeil rechts" type="button" data-bd="1" aria-label="Nächstes Bild">${ICON.rechts}</button>
    <button class="sp-zu" type="button" data-bd="zu" aria-label="Schließen">${ICON.x}</button>`;
  const zeigen = () => { const k = S.galerie.urls.indexOf(urls[i]); $('img', d).src = urls[i]; $('img', d).alt = GALERIE[k].alt; $('figcaption span', d).textContent = `${i + 1} / ${urls.length}`; };
  const gehe = n => { i = (i + n + urls.length) % urls.length; zeigen(); };
  document.body.append(d); d.showModal(); zeigen();
  d.addEventListener('click', e => { const b = e.target.closest('[data-bd]'); if (b) { if (b.dataset.bd === 'zu') d.close(); else gehe(Number(b.dataset.bd)); } else if (e.target === d || e.target.tagName === 'FIGURE') d.close(); });
  d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') gehe(-1); else if (e.key === 'ArrowRight') gehe(1); });
  // Wischen ab 50 px blättert
  let x0 = null; d.addEventListener('pointerdown', e => { x0 = e.clientX; }); d.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) gehe(e.clientX < x0 ? 1 : -1); x0 = null; }); d.addEventListener('pointercancel', () => { x0 = null; });
  d.addEventListener('close', () => d.remove());
}

/* Konfiguration speichern: großes Bild des Produkts auf einem Grund, der sich nach der
   Türfarbe richtet; darunter „Auf diesem Gerät merken“ und „SCHÄFER-Code kopieren“ bzw. den Link. */
function rgbVon(hex) { const h = String(hex || '#C9CDCF').replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
/* Hintergrund des Speichern-Dialogs aus der letzten Farbe im Ablauf: helle Türen (Helligkeit > 0,62) auf Grau #70767D (55 % gemischt),
   dunkle/farbige auf ihrer um 48 % aufgehellten Farbe; nach unten Verlauf zu #F7F8F9. */
function grundVerlauf() {
  const farbe = S.def.characteristics.filter(istFarbe).at(-1);   // letzte Farbe im Ablauf prägt die Front
  const c = rgbVon(COLORS[String(farbe && S.werte[farbe.id])]?.hex), L = (c[0] * 299 + c[1] * 587 + c[2] * 114) / 255000;
  const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)), rgb = a => `rgb(${a.join(',')})`;
  // helle Türen auf mittlerem Grau, dunkle und farbige auf einer aufgehellten Fassung ihrer Farbe – das Produkt hebt sich ab
  const oben = L > 0.62 ? mix(c, [112, 118, 125], 0.55) : mix(c, [255, 255, 255], 0.48);
  return `linear-gradient(180deg, ${rgb(oben)} 0%, ${rgb(mix(oben, [236, 238, 240], 0.5))} 52%, #F7F8F9 100%)`;
}
// Link auf die aktuelle Ausführung (Adresse wird vorher aktualisiert)
const konfigLink = () => { adresseSchreiben(); const u = new URL(location.href); return u.href; };
/** Freigestelltes Produktfoto für den Speichern-Dialog: je Ausführung einmal gerechnet und gemerkt */
let freiBild = { key: '', url: '' };
// Freigestelltes Produktfoto für den Speichern-Dialog (Blob-Adresse), je Ausführung einmal gerechnet
function freigestellt() {
  const key = JSON.stringify(zustand());
  if (freiBild.key === key && freiBild.url) return Promise.resolve(freiBild.url);
  if (freiBild.laeuft && freiBild.laeuftKey === key) return freiBild.laeuft;   // Dialog mehrmals geöffnet: dasselbe Bild abwarten
  freiBild.laeuftKey = key;
  return (freiBild.laeuft = nacheinander(async () => {
    const zurueck = tuerenMerken();
    Stage.setDoors('closed', true, true); Stage.pause(true);
    try {
      /* Produktfoto wie im Katalog: lange Brennweite (18° statt der Bühnenoptik) aus etwa Augenhöhe – senkrechte Kanten bleiben
         senkrecht, nichts kippt. Gerechnet im Fotomodus der Bühne: Studiolicht und ein echter, weicher Schatten auf dem Boden,
         der an Füßen, Sockel oder Sitzbank ansetzt; freigestellt (Alpha), damit der Hintergrund des Dialogs durchscheint. */
      // Produktfoto 2100 × 1500 px, 24 Durchläufe in Häppchen zu 4, Brennweite 18° (Bühne 28°), dann 1500 × 1000 px mit 4,5 % Rand
      const roh = await Stage.renderShot('portrait', 2100, 1500, { samples: 24, chunk: 4, presentation: 'editorial', allowPaused: true, fov: 18 });
      if (!roh) throw new Error('Bild nicht gerechnet');
      const blob = await zentriert(await new Promise(r => roh.toBlob(r, 'image/png')), 1500, 1000, { rand: 0.045, typ: 'blob' });
      if (freiBild.url) URL.revokeObjectURL(freiBild.url);
      freiBild = { key, url: URL.createObjectURL(blob) };
      return freiBild.url;
    } finally { Stage.pause(false); zurueck(); Stage.invalidate?.(true); }
  }).finally(() => { freiBild.laeuft = null; }));
}
/** Text kopieren und am Knopf kurz „Kopiert“ zeigen; false, wenn die Zwischenablage nicht erlaubt ist */
async function kopieren(knopf, text) {
  if (knopf.classList.contains('kopiert')) return true;   // doppelt geklickt: Anzeige läuft schon
  try { await navigator.clipboard.writeText(text); } catch { if (!knopf.closest('dialog')) toast(text); return false; }
  const vorher = knopf.innerHTML; knopf.classList.add('kopiert'); knopf.innerHTML = `${ICON.haken}<span>Kopiert</span>`;
  // „Kopiert“ 1600 ms zeigen
  setTimeout(() => { if (knopf.isConnected) { knopf.classList.remove('kopiert'); knopf.innerHTML = vorher; } }, 1600);
  return true;
}
/** Hinweis bzw. Text zum Kopieren unten im Speichern-Dialog (Toasts lägen hinter dem modalen Dialog) */
function spHinweis(d, text, feld = false) {
  let h = $('.sp-hinweis', d); if (!h) { h = document.createElement('div'); h.className = 'sp-hinweis'; h.setAttribute('role', 'status'); $('.sp-text', d).append(h); }
  if (feld) { h.innerHTML = '<span>Bitte markieren und kopieren:</span><input readonly>'; const i = $('input', h); i.value = text; i.focus(); i.select(); }
  else h.textContent = text;
}
// Dialog „Speichern“: merken auf diesem Gerät, Code oder Link kopieren; Produktfoto auf passendem Grund
function speichernDialog() {
  codeRegistrieren();
  const d = document.createElement('dialog'); d.className = 'sp-dlg'; d.setAttribute('aria-labelledby', 'spTitel');
  d.style.setProperty('--grund', grundVerlauf());
  const gemerkt = Extras.gemerkt?.();
  d.innerHTML = `<button class="sp-zu" type="button" data-sp="zu" aria-label="Schließen">${ICON.x}</button>
    <div class="sp-buehne"><img alt="${esc(titelText())}"><i class="kreis sp-laedt"></i></div>
    <div class="sp-text">
      <h2 id="spTitel">Wie möchten Sie Ihre Konfiguration speichern?</h2>
      <div class="sp-spalten">
        <section><h3>Auf diesem Gerät merken</h3><p>Ohne Konto: Ihre Ausführung liegt danach in der Merkliste dieses Browsers – zum Vergleichen oder Weitermachen.</p>
          <div class="sp-knoepfe"><button class="sp-btn" type="button" data-sp="merken"${gemerkt ? ' aria-pressed="true"' : ''}>${gemerkt ? ICON.haken : ICON.merken}<span>${gemerkt ? 'Gemerkt' : 'Merken'}</span></button></div></section>
        <section><h3>SCHÄFER-Code kopieren</h3><p>Mit dem Code teilen Sie Ihre Konfiguration und öffnen sie später wieder – über „Code eingeben“, auf jedem Gerät.</p>
          <div class="sp-knoepfe"><button class="sp-btn" type="button" data-sp="code">${ICON.kopie}<span><b id="spCode">${esc(code())}</b> Code kopieren</span></button>
            <button class="sp-btn" type="button" data-sp="link">${ICON.link}<span>Konfigurationslink kopieren</span></button></div></section>
      </div>
    </div>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', async e => {
    if (e.target === d) { d.close(); return; }
    const b = e.target.closest('[data-sp]'); if (!b) return;
    const art = b.dataset.sp;
    if (art === 'zu') { d.close(); return; }
    if (art === 'merken') {
      if (b.getAttribute('aria-pressed') === 'true') return;
      const ok = await Extras.speichern({ still: true });
      if (ok === false) { spHinweis(d, 'Der Speicher dieses Browsers ist voll oder gesperrt. Kopieren Sie stattdessen den SCHÄFER-Code.'); return; }
      b.setAttribute('aria-pressed', 'true'); b.innerHTML = `${ICON.haken}<span>Gemerkt</span>`; return;
    }
    const text = art === 'code' ? code() : konfigLink();
    // ohne Zwischenablage (verweigert, unsicherer Kontext): Text im Dialog zum Markieren zeigen – ein Toast läge hinter dem Dialog
    if (!(await kopieren(b, text))) spHinweis(d, text, true);
  });
  const img = $('.sp-buehne img', d);
  freigestellt().then(u => { if (!d.open || !u) return; img.onload = () => d.classList.add('bild-da'); img.src = u; }).catch(() => d.classList.add('bild-da'));
}

let bildTimer = 0, bildNr = 0;
// Kleines Produktbild für Zusammenfassung, Anfrage und Warenkorb neu rechnen (150 ms nach der letzten Änderung)
function bildAktualisieren() {
  if (!($('#zusBild') || $('#anfrageBild') || $('[data-bild-aktuell]')) || !Stage || !S.gruppe) return;
  clearTimeout(bildTimer);
  bildTimer = setTimeout(async () => {
    const nr = ++bildNr;
    // Bild der Zusammenfassung 800 × 600 px mit 10 Durchläufen, 150 ms nach der letzten Änderung
    try { const b = await produktbild(800, 600, { samples: 10 }); if (nr !== bildNr) return; S.bild = b; for (const id of ['#zusBild', '#anfrageBild', '[data-bild-aktuell]']) { const img = $(id); if (img) img.src = b; } } catch (e) { console.warn('Vorschaubild', e); }
  }, 150);
}
// Maße, Code, Typ und Bild in den offenen Ansichten auffrischen, ohne alles neu zu zeichnen
function zusammenfassungAktualisieren() {
  if ($('#zusCode') || $('#anfrageCode')) codeRegistrieren();
  if ($('#zusMasse')) $('#zusMasse').textContent = masseText();
  if ($('#zusCode')) $('#zusCode').textContent = code();
  if ($('#zusTyp')) $('#zusTyp').textContent = typ();
  if ($('#spCode')) $('#spCode').textContent = code();
  if ($('#anfrageCode')) $('#anfrageCode').textContent = code();
  bildAktualisieren();
}
let registriert = '';
// Code beim Server vergeben lassen (einmal je Auswahl). Nebenwirkung: Netz, schreibt in der Datenbank (nummern).
function codeRegistrieren() {
  const key = schluessel(); if (registriert === key) return;
  registriert = key;
  // Nummer beim Server vergeben lassen, damit „Code eingeben“ sie später wiederfindet
  api('/api/nummer', { method: 'POST', body: { produkt: PRODUKT, werte: S.werte } })
    .then(r => { if (r && r.nummer) { S.nummer = { key, nr: r.nummer }; zusammenfassungAktualisieren(); } })
    .catch(() => { registriert = ''; });
}

/* ---------- 7. Anfrage und Warenkorb ---------- */
/** Kurzbeschreibung für Warenkorb und Anfrage: Merkmale außer Anzahl und Breite (stehen im Titel), Farben ohne RAL-Nummer */
function kurzText() {
  const ms = S.schritte.flatMap(s => s.merkmale).filter(sichtbar).filter(ch => !ch.scene && !P.imTitel.includes(ch.id));   // scene: nur Darstellung
  const ohneRal = ch => anzeigeWert(ch, S.werte[ch.id]).replace(/\s*\(RAL [^)]*\)$/, '');
  const farben = [...new Set(ms.filter(istFarbe).map(ohneRal))].join(' / ');   // Korpus / Tür, gleiche Farbe nur einmal
  return [...ms.filter(ch => !istFarbe(ch)).map(ohneRal), ...(farben ? [farben] : []),
    ...P.extras.kurz()].join(' · ');
}
const KORB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.3 11h10.2l2.1-8H6.4"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/></svg>';
// „1 Ausführung“ / „n Ausführungen“
const ausf = n => `${n} ${n === 1 ? 'Ausführung' : 'Ausführungen'}`;
// Summe des Warenkorbs als Text
const summeText = () => ` · ${ausf(Korb.anzahl())}, ${Korb.stueck()} Stück`;
// Ist der Schritt „Anfrage“ offen?
const istAnfrage = () => S.schritte[S.schritt]?.id === 'anfrage';
/* Warenkorb: Einmal hineingelegt, bleibt eine Position, wie sie ist. Wer eine Position bearbeitet (S.korbId), entscheidet am
   Ende ausdrücklich: gespeicherte ersetzen oder als neue Position dazulegen. */
const bearbeitetePos = () => { const l = Korb.lesen(), i = S.korbId ? l.findIndex(x => x.id === S.korbId) : -1; return i < 0 ? null : { nr: i + 1, x: l[i] }; };
// Unterscheidet sich die bearbeitete Position vom gespeicherten Stand?
const geaendert = () => { const b = bearbeitetePos(); return !!b && Korb.finden(korbZustand())?.id !== b.x.id; };
/** Knöpfe „Ersetzen“ / „Als neue Position“ beim Bearbeiten (ohne Änderung gesperrt) */
const ersetzenKnoepfe = () => { const aus = geaendert() ? '' : ' disabled'; return `<button class="btn voll" type="button" data-akt="korb-ersetzen"${aus}>Ersetzen</button>${Korb.anzahl() < Korb.MAX ? `<button class="btn rand" type="button" data-akt="korb-rein"${aus}>Als neue Position</button>` : ''}`; };
/** Leiste über jedem Schritt, solange eine Position bearbeitet wird */
function korbBalkenHtml() {
  const b = bearbeitetePos(); if (!b || S.gesendet) return '';
  return `<div class="korb-balken" id="korbBalken"><span><b>Position ${b.nr} bearbeiten</b><small>${geaendert() ? 'Geändert' : 'Noch unverändert'}</small></span>
    <span class="korb-balken-k">${ersetzenKnoepfe()}<button class="mini" type="button" data-akt="korb-ende" aria-label="Bearbeiten beenden">${ICON.x}</button></span></div>`;
}
/** Nach einer Texteingabe nur die Leiste auffrischen */
function korbBalken() { const el = $('#korbBalken'); if (el) el.outerHTML = korbBalkenHtml(); }
/** Block unter Zusammenfassung bzw. Konfiguration */
function korbHtml() {
  if (S.gesendet) return '';
  const n = Korb.anzahl(), b = bearbeitetePos();
  if (b) return `<div class="korb-hinweis">${KORB}<div><b>Position ${b.nr} bearbeiten</b></div><div class="korb-hinweis-knoepfe">${ersetzenKnoepfe()}</div></div>`;
  if (Korb.finden(korbZustand())) return `<div class="korb-hinweis drin">${ICON.haken}<div><b>Im Warenkorb</b></div>
    <div class="korb-hinweis-knoepfe">${n < Korb.MAX ? '<button class="btn rand" type="button" data-akt="korb-weiter">Weitere Ausführung konfigurieren</button>' : ''}${istAnfrage() ? '' : '<button class="btn voll" type="button" data-akt="warenkorb">Zum Warenkorb</button>'}</div></div>`;
  if (n >= Korb.MAX) return '';
  return `<div class="korb-hinweis">${KORB}<div><b>Warenkorb</b></div>
    <div class="korb-hinweis-knoepfe"><button class="btn rand" type="button" data-akt="korb-rein">In den Warenkorb</button>${n ? '<button class="btn rand" type="button" data-akt="warenkorb">Zum Warenkorb</button>' : ''}</div></div>`;
}
/** Schritt „Anfrage“ mit gefülltem Warenkorb: alle Positionen, dazu die aktuelle Ausführung, falls sie noch fehlt */
function korbTeilHtml() {
  const n = Korb.anzahl(), b = bearbeitetePos();
  const aktuell = Korb.finden(korbZustand()) ? '' : `<div class="korb-aktuell"><img alt="" id="anfrageBild" ${S.bild ? `src="${S.bild}"` : ''}><div><small>${b ? `Position ${b.nr} geändert` : 'Noch nicht im Warenkorb'}</small><b>${esc(titelText())}</b></div>
    <div class="korb-aktuell-k">${b ? ersetzenKnoepfe() : n < Korb.MAX ? '<button class="btn rand" type="button" data-akt="korb-rein">Hinzufügen</button>' : ''}</div></div>`;
  return `<h3 class="af-teil erste">Ihr Warenkorb<span class="korb-summe" id="korbSumme">${esc(summeText())}</span></h3>
    ${Korb.listeHtml({ bearbeitet: S.korbId, gesperrt: sendet })}${aktuell}
    <div class="korb-mehr">${n < Korb.MAX ? '<button class="btn leise" type="button" data-akt="korb-weiter"><span aria-hidden="true">+</span> Weitere Ausführung konfigurieren</button>' : `<small>Höchstens ${Korb.MAX} Ausführungen je Anfrage.</small>`}</div>`;
}
// Summen des Warenkorbs auffrischen (Schritt „Anfrage“ und Seitenleiste)
const korbSumme = () => { const s = $('#korbSumme'); if (s) s.textContent = summeText(); const f = $('#korbFussSumme'); if (f) f.textContent = `${ausf(Korb.anzahl())} · ${Korb.stueck()} Stück`; };
/* Seitenleiste „Warenkorb“: öffnet sich über den Knopf im Kopf und nach „In den Warenkorb“ (zeigt die neue Position) */
let korbFokus = null, korbNeu = null;
// Seitenleiste „Warenkorb“ zeichnen (nur wenn offen)
function korbLeisteZeichnen() {
  const leiste = $('#korbLeiste'); if (!leiste || leiste.hidden) return;
  const n = Korb.anzahl(), b = bearbeitetePos(), drin = Korb.finden(korbZustand());
  $('#korbZahl').textContent = n ? ausf(n) : '';
  const v = Korb.verbindung(), nr = $('#korbNr'); if (nr) { nr.textContent = v ? `Nr. ${v.nummer}` : ''; nr.hidden = !v; }
  const aktuell = drin || (!b && n >= Korb.MAX) ? '' : `<div class="kl-aktuell"><img alt="" ${S.bild ? `src="${S.bild}"` : ''} data-bild-aktuell><div><small>${b ? `Position ${b.nr} geändert` : 'Aktuelle Konfiguration'}</small><b>${esc(titelText())}</b>
      <div class="korb-hinweis-knoepfe">${b ? ersetzenKnoepfe() : `<button class="btn ${n ? 'rand' : 'voll'}" type="button" data-akt="korb-rein">${KORB} In den Warenkorb</button>`}</div></div></div>`;
  $('#korbInhalt').innerHTML = (n
    ? `${Korb.listeHtml({ bearbeitet: S.korbId, gesperrt: sendet, neu: korbNeu, code: false })}${aktuell}`
    : `<div class="kl-leer"><span class="kl-leer-ic">${KORB}</span><b>Ihr Warenkorb ist leer</b></div>${aktuell}`) + korbSchluesselHtml();
  if (korbSchl.fokus) { $('#ksEingabe')?.focus(); korbSchl.fokus = false; }
  $('#korbFuss').innerHTML = n ? `<div class="kl-summe"><span id="korbFussSumme">${esc(`${ausf(n)} · ${Korb.stueck()} Stück`)}</span><small>Preise auf Anfrage</small></div>
    <div class="kl-knoepfe">${n < Korb.MAX ? '<button class="btn rand" type="button" data-akt="korb-weiter">Weitere Ausführung konfigurieren</button>' : ''}<button class="btn voll" type="button" data-akt="korb-anfragen">${n > 1 ? `${ausf(n)} anfragen` : 'Unverbindlich anfragen'}</button></div>` : '';
  korbNeu = null;
  if (!S.bild && $('[data-bild-aktuell]')) bildAktualisieren();
}
// Seitenleiste öffnen/schließen; neu = Kennung der gerade hinzugefügten Position (leuchtet auf)
function korbOffen(an, { neu = null } = {}) {
  const leiste = $('#korbLeiste'), schleier = $('#korbSchleier'); if (!leiste) return;
  if (an) {
    korbNeu = neu;
    if (leiste.hidden) { korbFokus = document.activeElement; leiste.hidden = false; schleier.hidden = false; document.documentElement.classList.add('korb-offen'); requestAnimationFrame(() => { leiste.classList.add('an'); schleier.classList.add('an'); }); }
    korbLeisteZeichnen();
    $('[data-korb-zu]', leiste)?.focus({ preventScroll: true });
    $$('[data-akt="warenkorb"]').forEach(b => b.setAttribute('aria-expanded', 'true'));
  } else if (!leiste.hidden) {
    leiste.classList.toggle('an', false); schleier.classList.toggle('an', false); document.documentElement.classList.toggle('korb-offen', false);
    $$('[data-akt="warenkorb"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    // 260 ms = Dauer der Ausblende-Animation der Seitenleiste (.korb-leiste, .26s in konfigurator.css); bei Änderung beide anpassen
    setTimeout(() => { if (!leiste.classList.contains('an')) { leiste.hidden = true; schleier.hidden = true; } }, reduziert() ? 0 : 260);
    if (korbFokus && document.contains(korbFokus)) korbFokus.focus({ preventScroll: true });
    korbFokus = null;
  }
}
/* Warenkorb mit Schlüssel (ohne Konto) – warenkorb.js Abschnitt 4: speichern, auf anderen Geräten öffnen, Nummer im Kopf */
const SCHLUESSEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M18.5 4.5 21 7"/></svg>';
const korbSchl = { modus: '', art: 'auto', wert: '', fehler: '', hinweis: '', zeigen: false, laeuft: false, fokus: false };
// Karte „Warenkorb mit Schlüssel“ je nach Zustand: verbunden, Auswahl, öffnen oder anlegen
function korbSchluesselHtml() {
  const v = Korb.verbindung(), k = korbSchl, aus = k.laeuft ? ' disabled' : '';
  const fehler = k.fehler ? `<p class="ks-fehler" role="alert"><b>${esc(k.fehler)}</b>${k.hinweis ? ` ${esc(k.hinweis)}` : ''}</p>` : '';
  if (v) return `<section class="ks-karte an" aria-label="Gespeicherter Warenkorb"><div class="ks-kopf">${SCHLUESSEL}<div><b>Gespeichert als Warenkorb ${v.nummer}</b><small>Mit diesem Schlüssel öffnen Sie ihn auf jedem Gerät. Änderungen werden automatisch gespeichert.</small></div></div>
    <div class="ks-schluessel"><code>${v.eigen && !k.zeigen ? '•'.repeat(Math.min(16, v.schluessel.length)) : esc(v.schluessel)}</code>${v.eigen ? `<button type="button" class="ks-link" data-akt="korb-schl-zeigen">${k.zeigen ? 'Verbergen' : 'Anzeigen'}</button>` : ''}<button type="button" class="btn rand" data-akt="korb-schl-kopieren">Kopieren</button></div>
    <p class="ks-klein">Wer den Schlüssel kennt, kann diesen Warenkorb sehen und ändern. <button type="button" class="ks-link" data-akt="korb-schl-trennen">Auf diesem Gerät trennen</button></p></section>`;
  if (!k.modus) return `<section class="ks-karte" aria-label="Warenkorb speichern"><div class="ks-kopf">${SCHLUESSEL}<div><b>Auf einem anderen Gerät weitermachen</b><small>Warenkorb mit einem Schlüssel speichern – ganz ohne Konto.</small></div></div>
    <div class="ks-knoepfe">${Korb.anzahl() ? '<button type="button" class="btn rand" data-akt="korb-schl-modus" data-modus="anlegen">Schlüssel anlegen</button>' : ''}<button type="button" class="ks-link" data-akt="korb-schl-modus" data-modus="oeffnen">Ich habe schon einen Schlüssel</button></div></section>`;
  if (k.modus === 'oeffnen') return `<section class="ks-karte offen" aria-label="Warenkorb öffnen"><div class="ks-kopf">${SCHLUESSEL}<div><b>Warenkorb öffnen</b><small>${Korb.anzahl() ? 'Was hier schon im Warenkorb liegt, wird dazugelegt.' : 'Schlüssel eingeben, so wie er angelegt wurde.'}</small></div></div>
    <input class="ks-eingabe" id="ksEingabe" data-ks-eingabe type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="z. B. K7QM-4TZP-9WXC" value="${esc(k.wert)}" aria-label="Schlüssel">${fehler}
    <div class="ks-knoepfe"><button type="button" class="btn voll" data-akt="korb-schl-oeffnen"${aus}>Öffnen</button><button type="button" class="ks-link" data-akt="korb-schl-abbrechen">Abbrechen</button></div></section>`;
  const eigen = k.art === 'eigen';
  return `<section class="ks-karte offen" aria-label="Schlüssel anlegen"><div class="ks-kopf">${SCHLUESSEL}<div><b>Schlüssel anlegen</b><small>Damit öffnen Sie diesen Warenkorb auf jedem Gerät – auch zusammen mit unserem Vertrieb.</small></div></div>
    <div class="ks-art" role="radiogroup" aria-label="Art des Schlüssels"><button type="button" role="radio" aria-checked="${!eigen}" data-akt="korb-schl-art" data-art="auto">Erzeugen lassen</button><button type="button" role="radio" aria-checked="${eigen}" data-akt="korb-schl-art" data-art="eigen">Selbst ausdenken</button></div>
    ${eigen ? `<input class="ks-eingabe" id="ksEingabe" data-ks-eingabe type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="Ihr Schlüssel" value="${esc(k.wert)}" aria-label="Eigener Schlüssel" aria-describedby="ksRegel"><p class="ks-klein" id="ksRegel">Mindestens 8 Zeichen mit Buchstaben und Zahl. Groß- und Kleinschreibung zählt.</p>`
      : '<p class="ks-klein">Sie bekommen einen Schlüssel wie <code>K7QM-4TZP-9WXC</code> – sicher und leicht abzuschreiben.</p>'}${fehler}
    <div class="ks-knoepfe"><button type="button" class="btn voll" data-akt="korb-schl-anlegen"${aus}>Speichern</button><button type="button" class="ks-link" data-akt="korb-schl-abbrechen">Abbrechen</button></div></section>`;
}
// Aktionen der Schlüssel-Karte (Modus, Art, Anlegen, Öffnen, Trennen, Kopieren). Nebenwirkung: Netz, localStorage.
async function korbSchluesselTun(akt, el) {
  const k = korbSchl, wert = () => ($('#ksEingabe')?.value || k.wert || '').trim();
  if (akt === 'korb-schl-modus') Object.assign(k, { modus: el.dataset.modus, fehler: '', hinweis: '', wert: '', fokus: el.dataset.modus === 'oeffnen' });
  else if (akt === 'korb-schl-art') Object.assign(k, { art: el.dataset.art, fehler: '', hinweis: '', fokus: el.dataset.art === 'eigen' });
  else if (akt === 'korb-schl-abbrechen') Object.assign(k, { modus: '', fehler: '', hinweis: '', wert: '' });
  else if (akt === 'korb-schl-zeigen') k.zeigen = !k.zeigen;
  else if (akt === 'korb-schl-trennen') { Korb.trennen(); Object.assign(k, { modus: '', zeigen: false }); toast('Getrennt – der Warenkorb bleibt unter dem Schlüssel gespeichert.'); }
  else if (akt === 'korb-schl-kopieren') { const v = Korb.verbindung(); if (v) { try { await navigator.clipboard.writeText(v.schluessel); toast('Schlüssel kopiert'); } catch { k.zeigen = true; toast('Bitte den Schlüssel abschreiben.'); } } }
  else if (akt === 'korb-schl-anlegen' || akt === 'korb-schl-oeffnen') {
    if (k.laeuft) return;
    k.wert = wert();
    if (akt === 'korb-schl-oeffnen' && !k.wert) { Object.assign(k, { fehler: 'Bitte den Schlüssel eingeben.', hinweis: '', fokus: true }); korbLeisteZeichnen(); return; }
    k.laeuft = true; korbLeisteZeichnen();
    try {
      if (akt === 'korb-schl-anlegen') { const r = await Korb.anlegen(k.art === 'eigen' ? k.wert : ''); toast(`Gespeichert als Warenkorb ${r.nummer}`); Object.assign(k, { zeigen: true }); }
      else { const r = await Korb.verbinden(k.wert); toast(`Warenkorb ${r.nummer} geöffnet${r.dazu ? ` – ${r.dazu === 1 ? 'eine Ausführung' : `${r.dazu} Ausführungen`} von diesem Gerät dazugelegt` : ''}`); }
      Object.assign(k, { modus: '', wert: '', fehler: '', hinweis: '' });
      Korb.zaehler(); zeichnen();
    } catch (e) { Object.assign(k, { fehler: e.message, hinweis: e.hinweis || '', fokus: true }); }
    finally { k.laeuft = false; }
  }
  korbLeisteZeichnen();
}
/** Nach jeder Änderung am Warenkorb: Zähler, Schritt und Seitenleiste */
function korbGeaendert() { Korb.zaehler(); zeichnen(); korbLeisteZeichnen(); }
/** Aktuelle Ausführung als neue Position in den Warenkorb – oder (ersetzen) die bearbeitete Position damit überschreiben;
    Bild klein genug für Speicher und Anfrage */
let korbLaeuft = false;
// Aktuelle Ausführung in den Warenkorb legen (ersetzen: bearbeitete Position überschreiben); mit kleinem Bild
async function inKorb({ ersetzen = false } = {}) {
  if (korbLaeuft || sendet) return;
  korbLaeuft = true;
  try {
    formularLesen();
    let bild = '';
    if (Stage && S.gruppe) {
      // Positionsbild: 640 × 480 px JPEG 0,82; über 70 000 Zeichen (≈ 52 KB) zweiter Versuch 480 × 360 px, sonst ohne Bild.
      // Grenze klein halten: der Warenkorb liegt im localStorage (meist 5 MB) und der Server nimmt höchstens 160 000 Zeichen je Bild an.
      try { bild = await produktbild(640, 480, { samples: 10, qualitaet: 0.82 }); if (bild.length > 70000) bild = await produktbild(480, 360, { samples: 8, qualitaet: 0.76 }); } catch { /* ohne Bild */ }
      if (bild.length > 70000) bild = '';
    }
    const p = { zustand: korbZustand(), adresse: S.def.adresse, titel: titelText(), kurz: kurzText(), code: code(), typ: typ(), hinweis: anfrageHinweis(), bild };
    const alt = ersetzen && S.korbId ? Korb.holen(S.korbId) : null;
    const ok = alt ? Korb.ersetzen(alt.id, p) : Korb.hinzufuegen({ ...p, menge: (S.korbId ? 1 : Number(S.formular.menge)) || 1 });
    if (!ok) { toast(Korb.anzahl() >= Korb.MAX ? `Höchstens ${Korb.MAX} Ausführungen je Anfrage – bitte zuerst diese anfragen.` : 'Der Speicher dieses Browsers ist voll oder gesperrt.', 'fehler'); return; }
    S.korbId = null; S.formular.menge = 1;
    zeichnen();
    // Rückmeldung ohne Einblendung: Zähler hüpft, die Seitenleiste zeigt die neue Position
    for (const b of $$('.korb-knopf')) { b.classList.toggle('hupf', false); void b.offsetWidth; b.classList.toggle('hupf', true); }
    korbOffen(true, { neu: ok.id });
  } finally { korbLaeuft = false; }
}
/** Position zum Bearbeiten in den Konfigurator laden */
function korbBearbeiten(id) {
  const x = Korb.holen(id); if (!x || sendet) return;
  // Position eines anderen Produkts: dort weiterbearbeiten
  if (x.zustand._produkt !== PRODUKT) { location.href = `/${encodeURIComponent(x.adresse)}?korb=${encodeURIComponent(id)}`; return; }
  formularLesen();
  alleSetzen(x.zustand); S.korbId = id; S.gesendet = null; korbOffen(false); adresseSchreiben(); zeichnen(); bauPlanen(); schrittWechseln(0);
}

/* Formular „Anfrage“ (bzw. Dank nach dem Senden). Längen im Formular: Nachricht 1900, Name 120, E-Mail 160, Firma 160, Telefon 60,
   PLZ/Ort 90 Zeichen; der Server kürzt unabhängig davon (server/anfragen.js). Feld „website“ ist die Falle für Roboter (unsichtbar). */
function anfrageHtml() {
  if (S.gesendet) {
    const g = S.gesendet, viele = (g.positionen || []).length > 1;
    const beleg = viele
      ? g.positionen.map(p => `<div><dt>${esc(p.vorgang)}</dt><dd>${esc(p.menge)} × ${esc(p.titel)}</dd></div>`).join('')
      : `<div><dt>Vorgang</dt><dd>${esc(g.vorgang)}</dd></div><div><dt>SCHÄFER-Code</dt><dd>${esc(g.code)}</dd></div>`;
    return `<div class="af-danke"><div class="haken">${ICON.haken}</div><h3 id="anfrageTitel" tabindex="-1">${esc(TEXT.anfrage.danke_titel)}</h3>
      <p>${esc(g.mail ? TEXT.anfrage.danke_text : TEXT.anfrage.danke_ohne_mail)}</p>
      <dl class="af-beleg">${beleg}<div><dt>${g.mail ? 'Bestätigung an' : 'E-Mail'}</dt><dd>${esc(g.email)}</dd></div></dl>
      <ol class="af-ablauf">${TEXT.anfrage.ablauf.map(([t, x]) => `<li><b>${esc(t)}</b>${esc(x)}</li>`).join('')}</ol>
      <button class="btn rand" type="button" data-af="neu">${ICON.zurueck} Weitere Konfiguration anfragen</button></div>`;
  }
  const f = S.formular, korb = Korb.anzahl() > 0;
  const oben = korb ? korbTeilHtml() : `<div class="af-konf">
      <figure><img alt="Ihre Konfiguration" ${S.bild ? `src="${S.bild}"` : ''} id="anfrageBild"></figure>
      <div><b>${esc(titelText())}</b><p>${esc(kurzText())}</p><p class="af-code">Typ <b>${esc(typ())}</b></p><p class="af-code">SCHÄFER-Code <b id="anfrageCode">${esc(code())}</b></p></div>
    </div>${korbHtml()}`;
  const menge = korb ? '' : `<div class="feld"><label for="fMenge">Stückzahl</label><div class="stepper"><button type="button" data-menge="-1" aria-label="Eins weniger">−</button><input id="fMenge" name="menge" type="number" min="1" max="999" inputmode="numeric" value="${esc(f.menge || 1)}"><button type="button" data-menge="1" aria-label="Eins mehr">+</button></div></div>`;
  return `<form class="af" id="anfrage" novalidate>
    ${oben}
    <h3 class="af-teil">Ihr Bedarf</h3>
    <div class="felder">
      ${menge}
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
    <div class="senden"><button class="btn voll breit gross" type="submit">${esc(korb && Korb.anzahl() > 1 ? `${ausf(Korb.anzahl())} unverbindlich anfragen` : TEXT.anfrage.knopf)}</button><small>${esc(TEXT.anfrage.hinweis)}</small></div>
  </form>`;
}
// Eingaben des Anfrageformulars in S.formular übernehmen (bleiben beim Wechsel der Schritte erhalten)
function formularLesen() {
  const f = $('#anfrage'); if (!f) return;
  const d = new FormData(f);
  S.formular = { name: d.get('name'), email: d.get('email'), unternehmen: d.get('unternehmen'), telefon: d.get('telefon'), ort: d.get('ort'), menge: d.get('menge') ?? S.formular.menge, kommentar: d.get('kommentar'), einwilligung: !!d.get('einwilligung') };
}
// Fehlermeldung an einem Feld zeigen; verschwindet bei der nächsten Eingabe
function feldFehler(input, text) {
  input.setAttribute('aria-invalid', 'true');
  const feld = input.closest('.feld') || input.closest('label') || input.parentElement;
  let m = feld.querySelector('.fehler');
  if (!m) { m = document.createElement('span'); m.className = 'fehler'; feld.append(m); }
  m.textContent = text;
  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); m.remove(); }, { once: true });
}
let sendet = false, anfrageId = '', anfrageStand = '';
// Anfrage absenden (Warenkorb oder einzelne Ausführung). Nebenwirkung: Netz (/api/anfrage), danach Warenkorb leeren, Dank anzeigen.
async function senden() {
  const f = $('#anfrage'); if (!f || sendet) return;
  formularLesen();
  const korb = Korb.lesen();
  const d = { ...S.formular }, menge = korb.length ? 1 : Number(d.menge), website = $('#fWeb').value;
  let fehler = null;
  const melden = (feld, text) => { feldFehler(feld, text); fehler ||= feld; };
  if (!korb.length && (!Number.isInteger(menge) || menge < 1 || menge > 999)) melden($('#fMenge'), 'Bitte eine Stückzahl von 1 bis 999 angeben.');
  if (!String(d.name || '').trim()) melden($('#fName'), 'Bitte Ihren Namen angeben.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim())) melden($('#fMail'), 'Bitte eine gültige E-Mail-Adresse angeben.');
  if (!d.einwilligung) melden($('[name="einwilligung"]'), 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.');
  if (fehler) { fehler.focus(); return; }
  // Ausführung und Angaben dieses Moments: Bilder, Vorgang und Nummer gehören zusammen
  const werte = { ...S.werte }, titel = titelText(), key = schluessel(), extras = anfrageHinweis();
  const stand = JSON.stringify([zustand(), d, menge, korb.map(x => [x.id, x.menge, x.zeit])]);
  if (anfrageStand !== stand) { anfrageStand = stand; anfrageId = crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(36).slice(2); }   // gleicher Inhalt erneut gesendet = gleiche Anfrage
  // Erstes Wort mit 4–5 Ziffern gilt als PLZ, der Rest als Ort
  const [plz, ...ortTeile] = String(d.ort || '').trim().split(/\s+/), istPlz = /^\d{4,5}$/.test(plz || '');
  const kontakt = { name: d.name.trim(), email: d.email.trim(), unternehmen: String(d.unternehmen || '').trim(), telefon: String(d.telefon || '').trim(), plz: istPlz ? plz : '', ort: istPlz ? ortTeile.join(' ') : String(d.ort || '').trim() };
  const gemeinsam = String(d.kommentar || '').trim();
  sendet = true;
  let r = null;
  if (korb.length) {
    // Warenkorb: alle Positionen in einer Anfrage, Bilder kommen aus dem Warenkorb
    r = await arbeiten(korb.length > 1 ? `Ihre Anfrage mit ${ausf(korb.length)} wird gesendet …` : 'Ihre Anfrage wird gesendet …', async p => {
      p(0.3);
      const antwort = await api('/api/anfrage', { method: 'POST', body: {
        positionen: korb.map(x => { return { produkt: x.zustand._produkt, werte: ohneExtras(x.zustand), titel: x.titel, menge: x.menge, bild: x.bild || undefined, hinweis: x.hinweis }; }),
        anfrageId, kommentar: gemeinsam, kontakt, einwilligung: true, website } });
      p(1); return antwort;
    });
  } else {
    await arbeiten('Ihre Anfrage wird gesendet …', async p => {
      let bild = ''; const bilder = [];
      if (Stage && S.gruppe) {
        /* Bilder für Mail und PDF: Hauptbild 1200 × 900 px (16 Durchläufe), über 390 000 Zeichen kleiner 800 × 600; Zusatzansichten Front und
           Innenraum je 900 × 900 px, nur bis 220 000 Zeichen. Server-Grenzen: 400 000 bzw. 300 000 Zeichen (server/anfragen.js). */
        try { bild = await produktbild(1200, 900, { samples: 16 }); if (bild.length > 390000) bild = await produktbild(800, 600, { samples: 10 }); } catch { /* ohne Bild */ }
        p(0.4);
        for (const [shot, t] of [['front', 'Front'], ...(beweglich() ? [['open', 'Innenraum']] : [])]) {
          try { const b = await produktbild(900, 900, { samples: 14, shot, qualitaet: 0.86 }); if (b.length <= 220000) bilder.push({ titel: t, bild: b }); } catch { /* ohne diese Ansicht */ }
          p(shot === 'front' ? 0.6 : 0.8);
        }
      }
      r = await api('/api/anfrage', { method: 'POST', body: {
        positionen: [{ produkt: PRODUKT, werte, titel, menge, bild: bild || undefined, hinweis: extras }], anfrageId, bilder, kommentar: gemeinsam, kontakt, einwilligung: true, website } });
      p(1);
    });
  }
  sendet = false;
  if (!r) { zeichnen(); return; }   // Meldung kam schon
  if (korb.length) {
    S.gesendet = { vorgang: r.vorgang, email: kontakt.email, code: r.nummer || korb[0].code, mail: r.bestaetigung !== false,
      positionen: (r.vorgaenge || []).map((v, i) => ({ vorgang: v.vorgang, titel: korb[i] ? korb[i].titel : '', menge: korb[i] ? korb[i].menge : 1 })) };
    Korb.leeren(); S.korbId = null;
  } else {
    S.gesendet = { vorgang: r.vorgang, email: kontakt.email, code: r.nummer || code(), mail: r.bestaetigung !== false };
    if (r.nummer) S.nummer = { key, nr: r.nummer };
  }
  anfrageStand = '';
  zeichnen(); schrittWechseln(S.schritte.findIndex(x => x.id === 'anfrage')); $('#anfrageTitel')?.focus({ preventScroll: true });
}

/* ---------- 8. Leiste, Dialoge, Ansicht ---------- */
// Modaler Dialog mit Formular; onSubmit gibt false zurück, um offen zu bleiben
function dialog(html, onSubmit) {
  const d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = `<form method="dialog">${html}</form>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  $('form', d).addEventListener('submit', async e => { if (!onSubmit) return; e.preventDefault(); if (await onSubmit(d) !== false) d.close(); });
  $('[data-schliessen]', d)?.addEventListener('click', () => d.close());
  return d;
}
// Code eingeben: gehört er zu einem anderen Produkt, wird dorthin weitergeleitet
function codeDialog() {
  dialog(`<h2>SCHÄFER-Code eingeben</h2><p>Mit dem Code aus Ihrer Zusammenfassung oder E-Mail öffnen Sie eine gespeicherte Ausführung.</p>
    <div class="feld"><label for="dCode">Code</label><input id="dCode" class="eingabe" required autocomplete="off" autocapitalize="characters" placeholder="z. B. KLEID-1A2B3C4D-X" style="text-transform:uppercase"></div>
    <div class="knoepfe"><button class="btn rand" type="button" data-schliessen>Abbrechen</button><button class="btn voll" type="submit">Öffnen</button></div>`, async d => {
    const input = $('#dCode', d), nr = input.value.trim().toUpperCase();
    if (!nr) { input.focus(); return false; }
    try {
      const r = await api('/api/nummer/' + encodeURIComponent(nr));
      if (r.produkt !== PRODUKT) { location.href = `/${encodeURIComponent(r.adresse)}?code=${encodeURIComponent(r.nummer)}`; return false; }
      alleSetzen(r.werte); adresseSchreiben(); S.gesendet = null; zeichnen(); bauPlanen();
    } catch (e) { feldFehler(input, e.message); return false; }
  });
}
// Liste aller Schritte unter „02 / 04 Name“ öffnen oder schließen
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
// Alle Klicks, Eingaben und Tasten der Seite über wenige Listener am document (Inhalte werden ständig neu gezeichnet)
function bedienungBinden() {
  // Begründung am „i“: innerhalb des Fensters halten
  const tippHalten = e => {
    const i = e.target.closest?.('.opt-i'); if (!i) return;
    const t = $('.opt-tip', i); t.style.removeProperty('--dx');
    // 12 px Abstand zum Fensterrand
    const r = t.getBoundingClientRect(), dx = r.left < 12 ? 12 - r.left : r.right > innerWidth - 12 ? innerWidth - 12 - r.right : 0;
    t.style.setProperty('--dx', dx + 'px');
  };
  document.addEventListener('pointerover', tippHalten); document.addEventListener('focusin', tippHalten);
  document.addEventListener('click', e => {
    if (e.target.closest('.opt-i')) { e.preventDefault(); e.target.closest('.opt-i').focus(); return; }   // „i“ zeigt nur die Begründung
    const opt = e.target.closest('[data-m][data-v]');
    if (opt) { if (opt.getAttribute('aria-disabled') !== 'true') waehlen(opt.dataset.m, opt.dataset.v); return; }
    const mz = e.target.closest('button[data-mz]'); if (mz) { zahlWaehlen(mz.dataset.mz, Number(S.werte[mz.dataset.mz]) + Number(mz.dataset.um), mz.dataset.um); return; }
    const ds = e.target.closest('[data-ds]');
    if (ds) { schrittWechseln(S.schritt + (ds.dataset.ds === 'weiter' ? 1 : -1)); return; }
    const geh = e.target.closest('[data-geh]');
    if (geh) { listeOffen(false); schrittWechseln(Number(geh.dataset.geh)); return; }
    if (e.target.closest('#dsCur')) { listeOffen($('#dsCur').getAttribute('aria-expanded') !== 'true'); return; }
    const ld = e.target.closest('[data-laden]'); if (ld) { laden(ld.dataset.laden); return; }
    const zb = e.target.closest('[data-zs-bild]'); if (zb) { bildGross(Number(zb.dataset.zsBild)); return; }
    const af = e.target.closest('[data-af]')?.dataset.af;
    if (af === 'neu') { S.gesendet = null; S.formular.kommentar = ''; S.formular.menge = 1; zeichnen(); schrittWechseln(0); return; }
    // Warenkorb im Schritt „Anfrage“: Stückzahl, Bearbeiten, Entfernen
    const kp = e.target.closest('[data-korb]'), km = e.target.closest('[data-korb-menge]');
    if (kp && km) { const i = $('[data-korb-eingabe]', kp); i.value = Korb.setzeMenge(kp.dataset.korb, (Number(i.value) || 1) + Number(km.dataset.korbMenge)); korbSumme(); $$(`[data-korb="${CSS.escape(kp.dataset.korb)}"] [data-korb-eingabe]`).forEach(x => { x.value = i.value; }); return; }
    if (kp && e.target.closest('[data-korb-bearbeiten]')) { korbBearbeiten(kp.dataset.korb); return; }
    if (kp && e.target.closest('[data-korb-weg]')) { formularLesen(); Korb.entfernen(kp.dataset.korb); if (S.korbId === kp.dataset.korb) S.korbId = null; korbGeaendert(); return; }
    if (e.target.closest('[data-korb-zu]') || e.target.id === 'korbSchleier') { korbOffen(false); return; }
    const ks = e.target.closest('[data-akt^="korb-schl-"]'); if (ks) { korbSchluesselTun(ks.dataset.akt, ks); return; }
    if (P.schritte.some(x => x.klick?.(e))) return;   // eigene Schritte des Pakets
    const m = e.target.closest('[data-menge]');
    if (m) { const i = $('#fMenge'); i.value = Math.max(1, Math.min(999, (Number(i.value) || 1) + Number(m.dataset.menge))); formularLesen(); return; }
    const akt = e.target.closest('[data-akt]')?.dataset.akt;
    if (akt === 'rueck') Extras.zurueck();
    else if (akt === 'vor') Extras.vor();
    else if (akt === 'merken') Extras.speichern();
    else if (akt === 'merkliste') Extras.liste();
    else if (akt === 'speichern') speichernDialog();
    else if (akt === 'zs-runter') $('#zsUnten')?.scrollIntoView({ behavior: reduziert() ? 'auto' : 'smooth', block: 'start' });
    else if (akt === 'warenkorb') { formularLesen(); korbOffen($('#korbLeiste').hidden); }
    else if (akt === 'korb-anfragen') { formularLesen(); korbOffen(false); schrittWechseln(S.schritte.findIndex(x => x.id === 'anfrage')); }
    else if (akt === 'korb-rein') inKorb();
    else if (akt === 'korb-ersetzen') inKorb({ ersetzen: true });
    else if (akt === 'korb-ende') { S.korbId = null; zeichnen(); }
    else if (akt === 'korb-weiter') { formularLesen(); korbOffen(false); S.korbId = null; S.gesendet = null; zeichnen(); schrittWechseln(0); }
    else if (akt === 'code') codeDialog();
    else if (akt === 'neu') { alleSetzen(S.def.start || {}); S.gesendet = null; S.schritt = 0; adresseSchreiben(); zeichnen(); bauPlanen(); }
    else if (akt === 'zusammenfassung' || akt === 'anfragen') schrittWechseln(S.schritte.findIndex(x => x.id === (akt === 'anfragen' ? 'anfrage' : 'zusammenfassung')));
    else if (akt === 'code-kopieren' || akt === 'typ-kopieren') kopieren(e.target.closest('[data-akt]'), akt === 'code-kopieren' ? (codeRegistrieren(), code()) : typ());
  });
  // Zahlen- und Textmerkmale übernehmen; Eingaben im Anfrageformular merken, damit sie beim Wechseln der Schritte erhalten bleiben
  document.addEventListener('change', e => { const t = e.target; if (t.dataset?.mz) zahlWaehlen(t.dataset.mz, t.valueAsNumber); else if (t.dataset?.mt) waehlen(t.dataset.mt, t.value.trim()); });
  document.addEventListener('input', e => { if (e.target.closest('#anfrage')) formularLesen(); else P.schritte.forEach(x => x.eingabe?.(e)); });
  document.addEventListener('change', e => { const i = e.target.closest?.('[data-korb-eingabe]'); if (i) { i.value = Korb.setzeMenge(i.closest('[data-korb]').dataset.korb, i.value); korbSumme(); } });
  // Ziehen in eigenen Schritten des Pakets (z. B. Fachböden)
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) document.addEventListener(t, e => P.schritte.forEach(x => x.zeiger?.(e)));
  document.addEventListener('submit', e => { if (e.target.id === 'anfrage') { e.preventDefault(); senden(); } });
  // Pfeiltasten in Auswahlgruppen (Radiogruppe)
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { listeOffen(false); szeneOffen(false); korbOffen(false); }
    const opt = e.target.closest?.('[role="radio"]'); if (!opt || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const alle = $$('[role="radio"]', opt.parentElement).filter(b => b.getAttribute('aria-disabled') !== 'true');
    const i = alle.indexOf(opt), j = (i + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) + alle.length) % alle.length;
    e.preventDefault(); waehlen(alle[j].dataset.m, alle[j].dataset.v);
  });
}

/* ---------- 9. Start ---------- */
// Prüfhilfe nur lokal (Entwicklung): Zustand, Bühne und Auswahl von außen erreichbar
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__ks = { S, UI, R, rand: () => rand(punkteFuer(S.tueren), Stage.camera, Stage.controls.target), raender, bau: () => !!(bauTimer || bauLaeuft), get Stage() { return Stage; }, waehlen, zeigeAnsicht, laden, zentriert, exportGruppe, produktbild };
// Fehlerseite statt des Konfigurators zeigen (ohne WebGL oder ohne Produktdaten)
function fehlerSeite(text) { if (text) $('#fehlerText').textContent = text; $('#fehlerSeite').hidden = false; }
/** Beratung kommt vom Geschäftsbereich des Produkts (server/bereiche.js) */
function kontaktZeigen(k) {
  if (!k) return;
  for (const a of $$('[data-tel]')) { const klein = $('small', a), ziel = klein ? klein.parentElement : a; a.href = 'tel:' + k.telefon.replace(/[^+0-9]/g, ''); a.title = `${k.name}, Beratung ${k.telefon}`; if (klein) klein.textContent = a.classList.contains('fuss-tel') ? k.name : 'Beratung'; ziel.replaceChildren(...(klein ? [klein] : []), k.telefon); }
}
/* Ablauf: WebGL prüfen, Produktdaten (meist schon von vorab.js geholt), Paket laden, Startausführung bestimmen (Warenkorb-Position,
   ?code=, Werte in der Adresse, sonst „start“ aus produkt.json), zeichnen, Bühne starten, 3D aufbauen. Fehler zeigen die Fehlerseite. */
async function start() {
  if (!window.__ksWebGL) { fehlerSeite(); return; }
  // Schlüsselfeld: Eingabe merken, Enter = Öffnen bzw. Speichern
  document.addEventListener('input', e => { if (e.target.matches?.('[data-ks-eingabe]')) korbSchl.wert = e.target.value; });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-ks-eingabe]')) { e.preventDefault(); korbSchluesselTun(korbSchl.modus === 'oeffnen' ? 'korb-schl-oeffnen' : 'korb-schl-anlegen', e.target); } });
  const adresse = decodeURIComponent(location.pathname.split('/')[1] || '').toLowerCase(), q = new URLSearchParams(location.search);
  // Vorschau eines Entwurfs aus dem Admin-Bereich: /kl26?entwurf=1 (nur angemeldet)
  const produktUrl = `/api/produkt/${encodeURIComponent(adresse)}${q.get('entwurf') === '1' ? '?entwurf=1' : ''}`, vorab = window.__ksProdukt;
  // vorab.js hat die Produktdaten meist schon angefragt, während der 3D-Code lud
  try { S.def = (vorab?.url === produktUrl ? await vorab.antwort.then(({ r, d }) => antwort(r, d)) : await api(produktUrl)).produkt; }
  catch (e) { fehlerSeite(e.status === 404 ? 'Dieses Produkt gibt es nicht oder es ist gerade nicht verfügbar.' : 'Die Produktdaten konnten nicht geladen werden. Bitte prüfen Sie Ihre Internetverbindung und laden Sie die Seite neu.'); return; }
  PRODUKT = S.def.id; umgebungenBilden(S.def); kontaktZeigen(S.def.kontakt);
  document.title = `${S.def.name} konfigurieren – SCHÄFER`; $('.titel').textContent = S.def.name; $('#auswahl').setAttribute('aria-label', `${S.def.name} konfigurieren`);
  try {
    P = await produktLaden(S.def, {
      THREE, esc, toast, ICON, werte: () => S.werte, kit: () => S.bausatz, gesperrt: () => sendet,
      /** Angaben des Pakets haben sich geändert. nur3d: während des Ziehens; text: Eingabefeld nicht neu zeichnen */
      geaendert({ nur3d = false, text = false, ohne3d = false } = {}) {
        if (nur3d) { bauPlanen(); return; }
        S.gesendet = null; adresseSchreiben();
        if (text) { korbBalken(); return; }
        zeichnen(); if (!ohne3d) bauPlanen();
      },
      /** Artikel dieser Auswahl: [{ menge, nr, name, gruppe }], ohne Preise */
      artikel: () => (S.ev?.bom.lines || []).map(l => ({ menge: l.qty, nr: l.sap || '', name: l.text || l.name, gruppe: l.group || '' })),
      /** Merkmale aus einem eigenen Schritt setzen: { merkmal: wert }. Es gelten dieselben Regeln wie bei einem Klick auf eine Auswahl */
      waehlen(neu) {
        if (sendet) return; const ids = Object.keys(neu).filter(id => charById(S.def, id)); if (!ids.length) return;
        auswerten({ ...S.werte, ...Object.fromEntries(ids.map(id => [id, neu[id]])) }, ids); S.gesendet = null; adresseSchreiben(); zeichnen(); bauPlanen();
      },
    });
  } catch (e) { console.error(e); fehlerSeite('Der 3D-Aufbau dieses Produkts konnte nicht geladen werden. Bitte laden Sie die Seite neu.'); return; }
  bedienungBinden(); Korb.zaehler(); Korb.aktualisieren(); Extras.zeigen();
  schritteBilden();
  // Start: Position aus dem Warenkorb, Code aus der Adresse, Werte aus der Adresse, sonst die Startausführung des Produkts
  let start = adresseLesen();
  const pos = q.get('korb') ? Korb.holen(q.get('korb')) : null;
  if (pos && pos.zustand._produkt === PRODUKT) { start = pos.zustand; S.korbId = pos.id; history.replaceState(null, '', location.pathname); }
  if (q.get('code')) { try { const r = await api('/api/nummer/' + encodeURIComponent(q.get('code').toUpperCase())); if (r.produkt === PRODUKT) start = r.werte; else throw new Error(); } catch { setTimeout(() => toast('Dieser SCHÄFER-Code ist nicht bekannt – Sie sehen die Grundausführung.', 'fehler'), 1200); } }
  alleSetzen(Object.keys(start).length ? start : S.def.start || {});
  Extras.merken(zustand());
  if (Object.keys(start).length) adresseSchreiben();
  zeichnen();
  // Erst schlicht zeichnen, die gewählte Qualität kommt nach dem ersten Bild (qualitaetNachschalten)
  if (GFX.quality.level !== 'standard') { Start.qualitaet = GFX.quality.level; GFX.quality.level = 'standard'; }
  // Gemerkter Raum: gleich mitladen (das erste Bild wartet darauf); sonst laden die Räume erst nach dem ersten Bild
  if (UI.umgebung !== 'studio') Szenen.freigeben();
  try { buehneStarten(); }
  catch (e) { console.error(e); fehlerSeite('Die 3D-Darstellung konnte nicht gestartet werden. Bitte laden Sie die Seite neu.'); return; }
  try {
    S.bausatz = await P.laden();
    await neuAufbauen();
    vorschauStarten();
    if (UI.inhalt) inhaltNachladen();
    // 1500 ms nach dem ersten Bild lädt das Paket weitere Teile im Hintergrund (vorabLaden)
    setTimeout(() => P.vorabLaden?.(S.bausatz, S.werte), 1500);
  } catch (e) {
    console.error(e);
    $('#ladeText').textContent = 'Das 3D-Modell konnte nicht geladen werden. Ihre Auswahl funktioniert trotzdem – bitte die Seite später neu laden.';
    $('.lader-balken')?.remove();
  }
}
start();
