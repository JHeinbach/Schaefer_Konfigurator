/* =====================================================================
   SCHÄFER Raumplaner (Kundensicht) – Start und Steuerung
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand: Projekt, aktive Variante, Auswahl, Verlauf; Auswahlmöglichkeiten aus dem Produkt „spind“
     2. Ändern und Aktualisieren (Prüfung, Nummern, Grundriss, 3D, Kopf, Auswahlleiste, Varianten)
     3. Auswahl, Ziehen mit Fangen, Ablegen aus der Liste, Hover-Hinweis
     4. Aktionen: Drehen, Duplizieren (Reihe verlängern), Löschen, Produktausführung zuweisen, Wand füllen,
        Doppelreihe, Raum automatisch füllen, breitere/schmalere Abteile als neue Variante
     5. Planungsschritte: Raum (Spalte und Werkzeuge in panel-raum.js), Produkte, Aufstellen, Übersicht
     6. Varianten und Projekte (Leiste unten, Projektliste links, Datei); Kundenkonto: Speichern mit Versionsprüfung,
        Projekte „Im Konto“ und „Auf diesem Gerät“, Anmelden, Raumanfrage (anfrage.js)
     7. Ansichten, Werkzeuge, Drucken/Exporte, Tastatur, Start
   ===================================================================== */
import * as R from '/shared/raumplan.js';
import { RAL_COLORS } from '/shared/builders-meta.js';
import { requestJson } from '../request.js';
import { createSzene3D } from './szene3d.js';
import { createPlan2D, druckSvg, fmtM } from './plan2d.js';
import * as S from './speicher.js';
import { produktKonfiguration, produktUebernehmen } from '/shared/raum-produkte.js';
import { produktOeffnen, uebergabeLesen, uebergabeEntfernen } from '../raum-uebergabe.js';
import * as B from '/shared/raum-bearbeiten.js';
import { raeumeErkennen } from '/shared/raum-raeume.js';
import { kiStarten } from './ki.js';
import { panelRaum as raumSpalte, werkzeugLeiste, werkzeugBand, startAuswahl } from './panel-raum.js';
import { grundrissDialog } from './grundriss-import.js';
import { anmelden, anfrage } from './anfrage.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ral = c => RAL_COLORS[String(c)]?.hex || '#C8CBC8';
const ralName = c => RAL_COLORS[String(c)]?.name || 'RAL ' + c;
const zahl = v => Number(String(v).replace(',', '.'));
const mInput = mm => String(Math.round(mm) / 1000).replace('.', ',');
const ICON = {
  drehen: '<svg class="i s" viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
  kopie: '<svg class="i s" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  weg: '<svg class="i s" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  reihe: '<svg class="i s" viewBox="0 0 24 24"><rect x="3" y="7" width="5" height="10"/><rect x="9.5" y="7" width="5" height="10"/><rect x="16" y="7" width="5" height="10"/></svg>',
  wand: '<svg class="i" viewBox="0 0 24 24"><path d="M3 4h18M3 4v16"/><rect x="6" y="7" width="4" height="7"/><rect x="11" y="7" width="4" height="7"/><rect x="16" y="7" width="4" height="7"/></svg>',
  insel: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="6"/><rect x="4" y="13" width="16" height="6"/><path d="M8 5v6M12 5v6M16 5v6M8 13v6M12 13v6M16 13v6"/></svg>',
  auto: '<svg class="i" viewBox="0 0 24 24"><path d="m12 3 1.8 4.6L18.5 9l-4.7 1.5L12 15l-1.8-4.5L5.5 9l4.7-1.4z"/><path d="m19 15 .8 2 2 .8-2 .7-.8 2-.7-2-2-.7 2-.8z"/></svg>',
  plus: '<svg class="i s" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  einzel: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="4" width="8" height="16" rx="1"/><path d="M14 11v2"/></svg>',
  ki: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 15V9h5v3h5v3"/><path d="m16 4 .7-1.5L18 2l-1.3-.5"/></svg>',
  griff: '<svg class="i s" viewBox="0 0 24 24"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>',
  oeffnen: '<svg class="i s" viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  stift: '<svg class="i s" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  ok: '<svg class="i s" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  warn: '<svg class="i s" viewBox="0 0 24 24"><path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17v.5"/></svg>',
  zu: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

/* ---------------------------------------------------------------------
   1. Zustand
   --------------------------------------------------------------------- */
let projekte = S.alleLaden();
const bereich = new URLSearchParams(location.search).get('bereich') === 'rack' ? 'rack' : 'betrieb';
let P = projekte.find(p => p.id === S.aktivLaden()) || projekte[0] || S.neuesProjekt('Neue Raumplanung');
if (!projekte.length) P.varianten[0].typen = [];
const verlauf = S.createVerlauf();
const ui = { schritt: 'raum', ansicht: '3d', auswahl: new Set(), hover: null, modus: 'auswahl', raumAuswahl: null, linien: [], vorschau: null, artAktiv: null, artOffen: null,
  optionen: { masse: true, nummern: true, tueren: true }, ausrichtung: 'start', anzahlInsel: 5, ablageTyp: null, werkzeug: 'waehlen', werkzeugOpt: { wandart: 'wand', dicke: 115 }, vorlagenOffen: false, ansichtPlanung: '3d', befunde: [], gaenge: new Map(), nummern: new Map(), hintergrund: null, zeichnen: null };
const V = () => P.varianten.find(v => v.id === P.aktiv) || P.varianten[0];
// Angemeldete Person, die im Konto speichern darf (Kunde oder Mitarbeiter Betriebseinrichtungen), und Raumprojekte im Konto
let nutzer = null, kontoProjekte = [];
const sync = { laeuft: null, nochmal: false, veraltet: false };
// Auswahlmöglichkeiten wie im Produkt „spind“ (werden vom Server übernommen, wenn erreichbar)
let OPT = {
  abteile: [['2', '2 Abteile'], ['3', '3 Abteile'], ['4', '4 Abteile']], abteilbreite: [['300', '300 mm'], ['400', '400 mm']],
  unterbau: [['sockel', 'Sockel'], ['sitzbank', 'Mit Sitzbank']],
  verschluss: [['zylinder', 'Zylinderschloss'], ['sicherheitsdrehriegel', 'Sicherheits-Drehriegel'], ['drehriegel', 'Drehriegel für Vorhängeschloss']],
  korpus: [['7035', ''], ['9006', ''], ['7016', '']], tuer: [['7035', ''], ['5010', ''], ['1021', ''], ['3003', ''], ['7016', '']],
};
let REGELN = [{ when: [{ c: 'abteile', in: ['4'] }], then: { c: 'abteilbreite', only: ['300'] } }];
async function produktLaden() {
  try {
    const { definition: d } = await requestJson('/api/produkt/spind?bereich=betrieb', { timeoutMs: 12000 });
    for (const c of d.characteristics || []) if (OPT[c.id]) OPT[c.id] = c.values.map(v => [v.id, v.name]);
    if (Array.isArray(d.rules)) REGELN = d.rules.filter(r => r.then?.only && r.when?.every(w => w.c && w.in));
  } catch { /* eingebaute Auswahl gilt weiter */ }
}
/** Erlaubte Werte eines Merkmals bei den übrigen Werten (Regeln „nur“ aus dem Produkt) */
function erlaubt(c, werte) {
  let ids = OPT[c].map(([id]) => id);
  for (const r of REGELN) if (r.then.c === c && r.when.every(w => w.in.includes(String(werte[w.c])))) ids = ids.filter(id => r.then.only.includes(id));
  return ids;
}
function werteBereinigen(w) {
  const out = { ...R.STANDARD_WERTE, ...w };
  for (const c of Object.keys(OPT)) { const e = erlaubt(c, out); if (!e.includes(String(out[c]))) out[c] = e[0]; }
  return out;
}
function beispielProjekt() {
  const p = S.neuesProjekt('Umkleide Beispiel', 'rechteck', { B: 9000, T: 7000 });
  const v = p.varianten[0], a = v.typen[0];
  a.werte = { ...a.werte, abteile: '3', abteilbreite: '300', unterbau: 'sockel', tuer: '5010' };
  const b = S.neueArt({ abteile: '2', abteilbreite: '400', unterbau: 'sitzbank', korpus: '7035', tuer: '7016' });
  v.typen.push(b);
  v.elemente = [...R.wandFuellen(p.raum, 0, a.id, v.typen, { ausrichtung: 'mitte', anzahl: 8 }), ...R.doppelreihe({ x: 4500, y: 4300 }, 0, b.id, v.typen, 4)];
  return p;
}

/* ---------------------------------------------------------------------
   2. Ändern und Aktualisieren
   --------------------------------------------------------------------- */
let speicherTimer = 0, raumSchluessel = '';
function speichern() {
  clearTimeout(speicherTimer);
  speicherTimer = setTimeout(() => {
    P.geaendert = Date.now();
    const i = projekte.findIndex(p => p.id === P.id); if (i < 0) projekte.unshift(P); else projekte[i] = P;
    const f = S.alleSpeichern(projekte); if (f) toast(f);
    S.aktivMerken(P.id);
    if (nutzer) { if(P.konto)kontoSyncBald();else insKonto(P,{automatisch:true}); }
  }, 250);
}
/* Konto: Änderungen gesammelt nach kurzer Pause speichern, immer nacheinander; bei fremder Änderung nichts überschreiben */
let syncTimer = 0;
function syncAnzeige(zustand, text) {
  const el = $('sync');
  if (!nutzer) { el.hidden = true; return; }
  el.hidden = false; el.dataset.s = zustand;
  el.textContent = text || { ok: 'Im Konto gespeichert', laeuft: 'Wird gespeichert …', lokal: 'Nur auf diesem Gerät' }[zustand] || '';
}
function kontoSyncBald() {
  if (sync.veraltet) { syncAnzeige('fehler', 'Nicht gespeichert – neuerer Stand im Konto'); return; }
  syncAnzeige('laeuft'); clearTimeout(syncTimer); syncTimer = setTimeout(kontoSync, 1200);
}
function kontoSync() {
  clearTimeout(syncTimer); syncTimer = 0;
  if (!P.konto || !nutzer || sync.veraltet) return Promise.resolve();
  if (sync.laeuft) { sync.nochmal = true; return sync.laeuft; }
  const proj = P;
  sync.laeuft = (async () => {
    try { const r = await S.kontoSpeichern(proj); proj.konto.version = r.version; speichernSofort(); syncAnzeige('ok'); }
    catch (e) {
      if (e.code === 'veraltet') { sync.veraltet = true; syncAnzeige('fehler', 'Nicht gespeichert – neuerer Stand im Konto'); toast(e.message, { text: 'Aktuellen Stand laden', fn: () => kontoProjektOeffnen(proj.konto.id, true) }); }
      else if (e.status === 401) { nutzer = null; kontoAnzeige(); toast('Sie sind nicht mehr angemeldet. Ihre Änderungen bleiben in diesem Browser.', { text: 'Anmelden', fn: anmeldenAblauf }); }
      else { syncAnzeige('fehler', 'Nicht gespeichert – neuer Versuch folgt'); setTimeout(() => { if (P === proj) kontoSyncBald(); }, 8000); }
    } finally { sync.laeuft = null; if (sync.nochmal) { sync.nochmal = false; if (P === proj) kontoSyncBald(); } }
  })();
  return sync.laeuft;
}
function kontoAnzeige() {
  $('kontoName').textContent = nutzer ? (nutzer.firma || nutzer.name || 'Konto') : 'Anmelden';
  $('btnKonto').dataset.in = nutzer ? '1' : '';
  syncAnzeige(P.konto ? 'ok' : 'lokal');
}
/** Änderung mit Rückgängig-Schritt. fn bekommt das Projekt und die aktive Variante. */
function aendern(fn, { merken = true, panel = true } = {}) {
  if (merken) verlauf.merken(P);
  fn(P, V());
  P.geaendert = Date.now();
  speichern(); aktualisieren({ panel });
}
let rafId = 0;
function aktualisierenBald() { if (!rafId) rafId = requestAnimationFrame(() => { rafId = 0; aktualisieren({ panel: false }); }); }
function aktualisieren({ panel = true } = {}) {
  const v = V();
  const pr = R.pruefen(P.raum, v.elemente, v.typen, { gang: v.gang });
  ui.befunde = pr.befunde; ui.gaenge = pr.gaenge; ui.nummern = R.nummerierung(v.elemente, v.typen);
  for (const id of [...ui.auswahl]) if (!v.elemente.some(e => e.id === id)) ui.auswahl.delete(id);
  if (!v.typen.some(t => t.id === ui.artAktiv)) ui.artAktiv = v.typen[0]?.id || null;
  plan.render(planZustand());
  const rk = JSON.stringify(P.raum);
  if (rk !== raumSchluessel) { const erst = !raumSchluessel; raumSchluessel = rk; szene.setRaum(P.raum); plan.setHintergrund(ui.hintergrund); if (erst) { szene.einpassen(false); plan.einpassen(); } }
  ladeAnzeige(true);
  szene.setElemente(v.elemente, v.typen).catch(e => toast('Produktmodell konnte nicht geladen werden: ' + e.message)).finally(() => ladeAnzeige(false));
  szene.setAuswahl([...ui.auswahl]); szene.setBefunde(ui.befunde.filter(b => b.schwere === 'fehler').flatMap(b => b.ids));
  kopf(); auswahlLeiste(); variantenLeiste(); schrittLeiste(); fussZeigen(); hilfeZeigen();
  $('btnUndo').disabled = !verlauf.kannZurueck; $('btnRedo').disabled = !verlauf.kannVor;
  if ($('projektName') !== document.activeElement) $('projektName').value = P.name;
  if (!sync.laeuft && !syncTimer) syncAnzeige(P.konto ? 'ok' : 'lokal');
  if (panel) panelZeigen();
}
const planZustand = () => ({ raum: P.raum, elemente: V().elemente, typen: V().typen, auswahl: ui.auswahl, hover: ui.hover, befunde: ui.befunde, gaenge: ui.gaenge, nummern: ui.nummern,
  modus: ui.modus, werkzeug: ui.werkzeug, werkzeugOpt: ui.werkzeugOpt, raumAuswahl: ui.raumAuswahl, linien: ui.linien, vorschau: ui.vorschau, optionen: { ...ui.optionen, gang: V().gang } });
let ladeTimer = 0;
function ladeAnzeige(an) { clearTimeout(ladeTimer); if (an) ladeTimer = setTimeout(() => $('laden').classList.add('an'), 350); else $('laden').classList.remove('an'); }
function kopf() {
  const z = R.zusammenfassung(V().elemente, V().typen), f = ui.befunde.filter(b => b.schwere === 'fehler').length, h = ui.befunde.length - f;
  $('zahlen').innerHTML = `<span class="chip"><b class="num">${z.spinde}</b> ${z.spinde === 1 ? 'Produkt' : 'Produkte'}</span>${z.abteile ? `<span class="chip"><b class="num">${z.abteile}</b> Abteile</span>` : ''}`
    + (f ? `<button class="chip err" data-aktion="zuUebersicht">${ICON.warn}${f} geht so nicht</button>` : '')
    + (h ? `<button class="chip warn" data-aktion="zuUebersicht">${h} Hinweis${h > 1 ? 'e' : ''}</button>` : '')
    + (!f && !h && z.spinde ? `<span class="chip ok">${ICON.ok}Alles passt</span>` : '');
}
/* Bedienhilfe der Bühne: kurz, passend zur Ansicht und zum Modus; beim ersten Besuch auf großen Bildschirmen offen,
   auf dem Handy (kleine Bühne) nur über „?“ */
const touchGeraet = matchMedia('(pointer: coarse)').matches;
const hilfeStand = { offen: matchMedia('(min-width: 901px)').matches && (() => { try { return !localStorage.getItem('rp-hilfe-gesehen'); } catch { return true; } })() };
function hilfeText() {
  const t = touchGeraet;
  if (ui.modus === 'wand') return ['Wand füllen', 'Wand im Grundriss antippen bzw. anklicken.', 'Abbrechen mit Esc oder „Abbrechen“ oben.'];
  if (ui.modus === 'raum' && ui.ansicht !== '3d') return ['Grundriss bearbeiten', 'Links ein Werkzeug wählen und im Plan klicken.', 'Wände, Türen und Ecken anklicken und ziehen; Maße anklicken und genau eintragen.', t ? 'Zwei Finger zoomen.' : 'Mausrad zoomt, auf freier Fläche ziehen verschiebt den Plan.'];
  if (ui.ansicht === 'plan' || ui.ansicht === 'beides') return ['Grundriss', t ? 'Produkt antippen wählt, ziehen verschiebt.' : 'Klick wählt ein Produkt, Ziehen verschiebt es – es rastet an Wänden und Nachbarn ein.',
    t ? 'Mit einem Finger auf freier Fläche verschieben, mit zwei Fingern zoomen.' : 'Auf freier Fläche ziehen: Rahmen um mehrere Produkte. Ansicht verschieben: rechte Maustaste oder Leertaste + Ziehen.', t ? '' : 'Mausrad zoomt. Doppelklick wählt die ganze Reihe.'];
  if (ui.ansicht === 'seite') return ['Seitenansicht', t ? 'Produkt antippen wählt, seitlich ziehen verschiebt.' : 'Klick wählt, seitlich ziehen verschiebt ein Produkt entlang der Wand.', 'Oben rechts die Blickrichtung wählen.'];
  return ['3D-Ansicht', t ? 'Ein Finger dreht den Raum, zwei Finger zoomen und verschieben.' : 'Ziehen dreht den Raum, rechte Maustaste verschiebt, Mausrad zoomt.', t ? 'Produkt antippen wählt es, ziehen stellt es um.' : 'Produkt anklicken wählt es, ziehen stellt es um, Doppelklick zoomt hin.'];
}
function hilfeZeigen() {
  const h = $('hilfe'), [titel, ...zeilen] = hilfeText();
  h.innerHTML = `<b>${esc(titel)}</b>${zeilen.filter(Boolean).map(z => `<span>${esc(z)}</span>`).join('')}<button type="button" data-aktion="hilfeZu" aria-label="Hilfe schließen">${ICON.zu}</button>`;
  h.hidden = !hilfeStand.offen; $('btnHilfe').setAttribute('aria-expanded', String(hilfeStand.offen));
}
function hilfe(an) { hilfeStand.offen = an; if (!an) try { localStorage.setItem('rp-hilfe-gesehen', '1'); } catch { /* nur Komfort */ } hilfeZeigen(); }
function toast(text, aktion) {
  const t = $('toast'); t.innerHTML = `<span>${esc(text)}</span>` + (aktion ? `<button>${esc(aktion.text)}</button>` : ''); t.hidden = false;
  if (aktion) t.querySelector('button').onclick = () => { t.hidden = true; aktion.fn(); };
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, aktion ? 7000 : 3800);
}

/* ---------------------------------------------------------------------
   3. Auswahl, Ziehen, Ablegen, Hover
   --------------------------------------------------------------------- */
const app = {
  waehle(id, art) {
    if (art === 'umschalten') { if (ui.auswahl.has(id)) ui.auswahl.delete(id); else ui.auswahl.add(id); }
    else if (art === 'nur') ui.auswahl = new Set([id]);
    const e = V().elemente.find(x => x.id === id); if (e && art !== 'umschalten') ui.artAktiv = e.typ;
    aktualisieren({ panel: ui.schritt === 'spinde' });
  },
  waehleViele(ids, dazu) { ui.auswahl = new Set(dazu ? [...ui.auswahl, ...ids] : ids); aktualisieren({ panel: false }); },
  reiheWaehlen(id) { const r = R.reihen(V().elemente, V().typen).find(x => x.ids.includes(id)); if (r) app.waehleViele(r.ids, false); },
  fokus(id) { if (ui.ansicht === '3d' || ui.ansicht === 'beides') szene.zuElement(id); },
  hover(id, ev) {
    if (id !== ui.hover) { ui.hover = id; plan.render(planZustand()); }
    const t = $('tipp');
    if (!id || !ev) { t.hidden = true; return; }
    const v = V(), e = v.elemente.find(x => x.id === id); if (!e) { t.hidden = true; return; }
    const typ = R.artVon(v.typen, e.typ), nr = ui.nummern.get(id), w = typ.werte, f = R.typFarben(typ);
    const verschluss = OPT.verschluss.find(([k]) => k === w.verschluss)?.[1] || '';
    const bef = ui.befunde.filter(b => b.ids.includes(id)).map(b => b.text);
    t.innerHTML = `<b>Produkt ${R.kennVon(v.typen, e.typ)} · ${esc(R.typName(typ))}</b>${nr ? `Abteile Nr. ${nr[0]}–${nr[1]}<br>` : ''}${typ.produktId && !['spind', 'kleiderspind-ba26'].includes(typ.produktId) ? `${mInput(R.typMasse(typ).breite)} × ${mInput(R.typMasse(typ).tiefe)} m` : `<span class="sw" style="background:${ral(f.korpus)}"></span>${esc(ralName(f.korpus))} · <span class="sw" style="background:${ral(f.tuer)}"></span>${esc(ralName(f.tuer))}${verschluss ? '<br>' + esc(verschluss) : ''}`}${bef.length ? '<br>⚠ ' + esc(bef[0]) : ''}`;
    t.hidden = false;
    const x = Math.min(innerWidth - t.offsetWidth - 12, ev.clientX + 16), y = Math.min(innerHeight - t.offsetHeight - 12, ev.clientY + 16);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  },
  ziehenStart() { verlauf.merken(P); app.orig = new Map(V().elemente.filter(e => ui.auswahl.has(e.id)).map(e => [e.id, { ...e }])); $('tipp').hidden = true; },
  ziehen(id, dx, dy, k = 18) {
    const v = V(), orig = app.orig; if (!orig?.has(id)) return;
    const andere = v.elemente.filter(e => !ui.auswahl.has(e.id)), ctx = { raum: P.raum, elemente: andere, typen: v.typen };
    const fang = Math.max(120, 16 * k);
    if (orig.size === 1) {
      const o = orig.get(id), f = R.fangen(ctx, { ...o, x: o.x + dx, y: o.y + dy }, { fang, raster: 10 });
      const e = v.elemente.find(x => x.id === id); Object.assign(e, { x: f.x, y: f.y, rot: f.rot }); ui.linien = f.linien;
    } else {
      const g = R.gruppeFangen(ctx, orig.get(id), dx, dy, { fang, raster: 10 });
      for (const e of v.elemente) if (orig.has(e.id)) { const o = orig.get(e.id); e.x = o.x + g.dx; e.y = o.y + g.dy; }
      ui.linien = g.linien;
    }
    aktualisierenBald();
  },
  ziehenEnde() { ui.linien = []; app.orig = null; speichern(); aktualisieren({ panel: ui.schritt === 'uebersicht' }); },
  ablageArt: () => ui.ablageTyp,
  ablageVorschau(p) {
    if (!p) { ui.vorschau = null; } else {
      const typ = ui.ablageTyp, m = R.typMasse(R.artVon(V().typen, typ));
      ui.vorschau = { typ, ...R.fangen({ raum: P.raum, elemente: V().elemente, typen: V().typen }, { typ, x: p.x, y: p.y - m.tiefe / 2, rot: 0 }, { fang: 600, raster: 50 }) };
    }
    plan.render(planZustand()); szene.setVorschau(ui.vorschau);
  },
  ablegen(p) {
    const typ = ui.ablageTyp; ui.ablageTyp = null;
    const z = ui.vorschau; ui.vorschau = null; szene.setVorschau(null);
    if (!p || !z) { plan.render(planZustand()); return; }
    const e = { id: R.neueId(), typ, x: z.x, y: z.y, rot: z.rot };
    aendern((_, v) => v.elemente.push(e)); ui.auswahl = new Set([e.id]); aktualisieren({ panel: false });
  },
  // Raum bearbeiten (Grundriss)
  raumWaehle(a) { ui.raumAuswahl = a; panelZeigen(); plan.render(planZustand()); },
  raumZugStart() { verlauf.merken(P); },
  raumZugEnde() { speichern(); aktualisieren(); },
  raumAendern(fn, { live = false } = {}) { if (!live) verlauf.merken(P); fn(P.raum); delete P.raum.vorlage; if (live) aktualisierenBald(); else { speichern(); aktualisieren(); } },
  hinweis(t) { toast(t); },
  planRaender() { const schmal = innerWidth <= 900, raum = ui.modus === 'raum'; return schmal ? { links: 46, rechts: 46, oben: 60, unten: raum ? 92 : 84 } : { links: raum ? 150 : 64, rechts: 64, oben: 112, unten: 104 }; },
  wandLaengeFragen(i) { const g = R.raumGeometrie(P.raum); frage(`Länge Wand ${i + 1}`, mInput(g.wande[i].laenge), 'm').then(t => { const L = zahl(t) * 1000; if (L > 200) aendern(p => B.wandLaengeSetzen(p.raum, i, L)); }); },
  massFragen(d) {
    const ra = ui.raumAuswahl, r = P.raum; if (!ra) return;
    if (d.oemass) { const o = r.oeffnungen.find(x => x.id === ra.id), a = B.oeffnungAbstaende(r, o); frage({ links: 'Abstand links', rechts: 'Abstand rechts', breite: 'Breite' }[d.oemass], mInput(d.oemass === 'breite' ? o.breite : a[d.oemass]), 'm').then(t => { const v = zahl(t) * 1000; if (v >= 0) aendern(p => B.oeffnungSetzen(p.raum, p.raum.oeffnungen.find(x => x.id === ra.id), d.oemass, v)); }); return; }
    if (d.wandlaenge) { const w = r.innenwaende.find(x => x.id === ra.id); frage('Länge der Wand', mInput(Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)), 'm').then(t => { const L = zahl(t) * 1000; if (L > 100) aendern(p => B.innenwandLaenge(p.raum, ra.id, L)); }); return; }
    const a = B.wandAbstaende(r, ra.id).find(x => x.seite === Number(d.abstand)); if (a) frage('Abstand zur nächsten Wand', mInput(a.abstand), 'm').then(t => { const v = zahl(t) * 1000; if (v >= 0) aendern(p => B.wandAbstandSetzen(p.raum, ra.id, a.seite, v)); });
  },
  wandGewaehlt(i) { wandFuellen(i); },
  wandVerfehlt() { toast('Bitte auf eine Wand klicken – oder „Abbrechen“ oben.'); },
  setModus(m) { modus(m); },
};

/* ---------------------------------------------------------------------
   4. Aktionen
   --------------------------------------------------------------------- */
const gewaehlte = () => V().elemente.filter(e => ui.auswahl.has(e.id));
function drehen(grad = 90) {
  const els = gewaehlte(); if (!els.length) return;
  const v = V(), mitten = els.map(e => R.stellflaeche(e, R.typMasse(R.artVon(v.typen, e.typ))).mitte);
  const c = { x: mitten.reduce((s, p) => s + p.x, 0) / mitten.length, y: mitten.reduce((s, p) => s + p.y, 0) / mitten.length };
  const r = grad * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
  aendern((_, v) => { for (const e of v.elemente) if (ui.auswahl.has(e.id)) { const dx = e.x - c.x, dy = e.y - c.y; e.x = c.x + dx * cs - dy * sn; e.y = c.y + dx * sn + dy * cs; e.rot = ((e.rot + grad) % 360 + 360) % 360; } }, { panel: false });
}
function duplizieren() {
  const els = gewaehlte(); if (!els.length) return;
  const v = V(), ax = R.achsen(els[0].rot);
  // Ausdehnung der Auswahl entlang der Reihe: Kopien schließen lückenlos an (= Reihe verlängern)
  let lo = Infinity, hi = -Infinity;
  for (const e of els) { const hw = R.typMasse(R.artVon(v.typen, e.typ)).breite / 2, u = e.x * ax.u.x + e.y * ax.u.y; lo = Math.min(lo, u - hw); hi = Math.max(hi, u + hw); }
  const d = hi - lo, neu = els.map(e => ({ ...e, id: R.neueId(), x: e.x + ax.u.x * d, y: e.y + ax.u.y * d }));
  aendern((_, v) => v.elemente.push(...neu), { panel: false }); ui.auswahl = new Set(neu.map(e => e.id)); aktualisieren({ panel: false });
}
function loeschen() {
  const n = ui.auswahl.size; if (!n) return;
  aendern((_, v) => { v.elemente = v.elemente.filter(e => !ui.auswahl.has(e.id)); }, { panel: false });
  ui.auswahl.clear(); aktualisieren();
  toast(`${n} Produkt${n > 1 ? 'e' : ''} entfernt.`, { text: 'Rückgängig', fn: rueckgaengig });
}
function artZuweisen(typ) {
  const v = V(), alt = v.elemente, nachher = alt.map(e => (ui.auswahl.has(e.id) ? { ...e, typ } : e));
  aendern((_, v) => { v.elemente = R.reihenNeuPacken(alt, v.typen, v.typen, nachher); });
  folgenMelden('Produktausführung geändert');
}
/** Nach Maßänderungen kurz sagen, was nun nicht mehr passt */
function folgenMelden(was) {
  const f = ui.befunde.filter(b => b.schwere === 'fehler');
  if (f.length) toast(`${was}: ${f.length} Stelle${f.length > 1 ? 'n passen' : ' passt'} nicht mehr – rot markiert.`, { text: 'Anzeigen', fn: () => { ui.auswahl = new Set(f.flatMap(b => b.ids)); schritt('uebersicht'); } });
}
/** Passt ein neues Element zu den bestehenden (keine Wand, Tür, Pfeiler, Überschneidung)? */
function passt(el, bestehend, typen) {
  if (R.pruefen(P.raum, [el], typen).befunde.some(b => b.schwere === 'fehler' && b.art !== 'gang')) return false;
  const f = R.stellflaeche(el, R.typMasse(R.artVon(typen, el.typ))).ecken;
  return !bestehend.some(o => R.ueberlappen(f, R.stellflaeche(o, R.typMasse(R.artVon(typen, o.typ))).ecken));
}
function wandFuellen(i) {
  if(!V().typen.length){produktWaehlen();return;}
  const v = V(), typ = ui.artAktiv || v.typen[0].id;
  const kandidaten = R.wandFuellen(P.raum, i, typ, v.typen, { ausrichtung: ui.ausrichtung });
  const neu = []; for (const e of kandidaten) if (passt(e, [...v.elemente, ...neu], v.typen)) neu.push(e);
  modus('auswahl');
  if (!neu.length) { toast('An dieser Wand ist kein Platz mehr für diese Produktausführung.'); return; }
  aendern((_, v) => v.elemente.push(...neu)); ui.auswahl = new Set(neu.map(e => e.id)); aktualisieren({ panel: false });
  toast(`${neu.length} Produkte an ${R.wandName(P.raum, i)} aufgestellt (${neu.length * R.typMasse(R.artVon(v.typen, typ)).abteile} Abteile).`);
}
function inselSetzen() {
  if(!V().typen.length){produktWaehlen();return;}
  const v = V(), typ = ui.artAktiv || v.typen[0].id, g = R.raumGeometrie(P.raum);
  const els = R.doppelreihe({ x: (g.box.x0 + g.box.x1) / 2, y: (g.box.y0 + g.box.y1) / 2 }, 0, typ, v.typen, ui.anzahlInsel);
  aendern((_, v) => v.elemente.push(...els)); ui.auswahl = new Set(els.map(e => e.id)); aktualisieren({ panel: false });
  toast('Doppelreihe steht in der Raummitte – zum Verschieben einfach ziehen.');
}
function einzelnSetzen(typ = ui.artAktiv) {
  if (!V().typen.length) { produktWaehlen(); return; }
  const v = V(), g = R.raumGeometrie(P.raum), m = R.typMasse(R.artVon(v.typen, typ));
  // Nächster freier Platz zur Raummitte (Raster 25 cm, rund um die Mitte), damit nichts in einer Reihe landet
  const c = { x: (g.box.x0 + g.box.x1) / 2, y: (g.box.y0 + g.box.y1) / 2 - m.tiefe / 2 }, kandidaten = [];
  for (let dx = -12000; dx <= 12000; dx += 250) for (let dy = -12000; dy <= 12000; dy += 250) kandidaten.push({ x: c.x + dx, y: c.y + dy, d: dx * dx + dy * dy });
  kandidaten.sort((a, b) => a.d - b.d);
  // frei = keine Überschneidung und keine neue Problemstelle (auch kein zu enger Gang vor diesem oder anderen Produkten)
  const fehler = els => R.pruefen(P.raum, els, v.typen, { gang: v.gang }).befunde.filter(b => b.schwere === 'fehler').length, basis = fehler(v.elemente);
  const frei = kandidaten.find(k => { const e = { id: 'neu', typ, x: k.x, y: k.y, rot: 0 }; return passt(e, v.elemente, v.typen) && fehler([...v.elemente, e]) <= basis; });
  if (!frei) { toast('Im Raum ist kein freier Platz mehr für dieses Produkt.'); return; }
  const e = { id: R.neueId(), typ, x: frei.x, y: frei.y, rot: 0 };
  aendern((_, v) => v.elemente.push(e)); ui.auswahl = new Set([e.id]); aktualisieren({ panel: false });
}
/** Freie Wände füllen; bei mehreren Räumen erst fragen, in welchem */
function automatisch() {
  if (!V().typen.length) { produktWaehlen(); return; }
  const rr = raeumeErkennen(P.raum);
  if (rr.length < 2) { automatischIn(null); return; }
  raumListe(rr, 'Welchen Raum füllen?', i => automatischIn(rr[i]));
}
function automatischIn(zone) {
  const v = V(), typ = ui.artAktiv || v.typen[0].id, m = R.typMasse(R.artVon(v.typen, typ)), neu = [];
  const fehler = els => R.pruefen(P.raum, els, v.typen, { gang: v.gang }).befunde.filter(b => b.schwere === 'fehler').length;
  let stand = fehler(v.elemente);
  for (const w of R.aufstellWaende(P.raum)) for (const e of R.wandFuellen(P.raum, w.ref, typ, v.typen, { ausrichtung: 'mitte' })) {
    if (zone && !R.imPolygon(R.stellflaeche(e, m).mitte, zone.poly)) continue;
    if (!passt(e, [...v.elemente, ...neu], v.typen)) continue;
    // nichts aufstellen, was einen Gang zustellt
    const f = fehler([...v.elemente, ...neu, e]); if (f > stand) continue;
    neu.push(e); stand = f;
  }
  if (!neu.length) { toast('Hier ist kein freier Wandplatz mehr übrig.'); return; }
  aendern((_, v) => v.elemente.push(...neu)); ui.auswahl.clear(); aktualisieren();
  toast(`${neu.length} Produkte${zone?.name ? ` in „${zone.name}“` : ''} aufgestellt.`, { text: 'Rückgängig', fn: rueckgaengig });
}

/* ---------------------------------------------------------------------
   5. Planungsschritte
   --------------------------------------------------------------------- */
const SCHRITTE = [['raum', 'Grundriss'], ['spinde', 'Produkte'], ['aufstellen', 'Aufstellen'], ['uebersicht', 'Übersicht']];
function schritt(s) {
  const vorher = ui.schritt; ui.schritt = s;
  if (s === 'raum') { if (vorher !== 'raum') ui.ansichtPlanung = ui.ansicht; raumModus(); }
  else if (ui.modus === 'raum') { ui.werkzeug = 'waehlen'; ui.raumAuswahl = null; ui.modus = 'auswahl'; ansicht(ui.ansichtPlanung === 'beides' && !breit() ? '3d' : ui.ansichtPlanung || '3d'); aktualisieren(); }
  panelZeigen(); $('inhalt').scrollTop = 0;
}
const breit = () => innerWidth > 1280;
/** Schritt „Raum“: Plan zum Bearbeiten, auf breiten Bildschirmen daneben der 3D-Raum */
function raumModus() { ui.auswahl.clear(); ui.modus = 'raum'; ansicht(breit() ? 'beides' : 'plan'); aktualisieren(); }
/** Ein Schritt gilt als erledigt, sobald es dort etwas gibt (Produkte gewählt, Produkte aufgestellt) */
function schrittErledigt(s) {
  const v = V();
  return { raum: !!(P.raum.punkte || []).length && (!!v.typen.length || !!v.elemente.length), spinde: !!v.typen.length, aufstellen: !!v.elemente.length, uebersicht: false }[s];
}
function schrittLeiste() {
  for (const b of $('schritte').querySelectorAll('button')) {
    b.setAttribute('aria-selected', String(b.dataset.schritt === ui.schritt));
    b.dataset.erledigt = schrittErledigt(b.dataset.schritt) ? '1' : '';
  }
}
function panelZeigen() {
  schrittLeiste();
  $('inhalt').innerHTML = ({ raum: panelRaum, spinde: panelProdukte, aufstellen: panelAufstellen, uebersicht: panelUebersicht })[ui.schritt]();
  fussZeigen();
}
/* Zurück/Weiter stehen immer sichtbar unter der Planungsspalte – niemand muss bis ans Ende scrollen */
function fussZeigen() {
  const i = SCHRITTE.findIndex(([s]) => s === ui.schritt), zurueck = SCHRITTE[i - 1], weiter = SCHRITTE[i + 1];
  const staff = nutzer?.kind === 'staff';
  let haupt;
  if (ui.schritt === 'spinde' && !V().typen.length) haupt = `<button class="knopf primaer" data-aktion="artNeu">${ICON.plus}Produkt wählen</button>`;
  else if (weiter) haupt = `<button class="knopf primaer" data-aktion="weiter" data-zu="${weiter[0]}">Weiter: ${weiter[1]}</button>`;
  else haupt = `<button class="knopf primaer" data-aktion="anfragen">${staff ? 'Als Vorgänge anlegen' : 'Unverbindlich anfragen'}</button>`;
  $('fuss').innerHTML = `${zurueck ? `<button class="knopf zart" data-aktion="weiter" data-zu="${zurueck[0]}" aria-label="Zurück: ${zurueck[1]}">← ${zurueck[1]}</button>` : '<span></span>'}${haupt}`;
}
function umrissBild(raum, w = 88, h = 56) {
  const g = R.raumGeometrie(raum), b = g.box, s = Math.min((w - 10) / (b.x1 - b.x0), (h - 10) / (b.y1 - b.y0)), ox = (w - (b.x1 - b.x0) * s) / 2 - b.x0 * s, oy = (h - (b.y1 - b.y0) * s) / 2 - b.y0 * s;
  const pts = g.umriss.map(p => `${(p.x * s + ox).toFixed(1)},${(p.y * s + oy).toFixed(1)}`).join(' ');
  return `<svg class="vorschau" viewBox="0 0 ${w} ${h}"><polygon points="${pts}" fill="#fff" stroke="#434B54" stroke-width="1.6" stroke-linejoin="round"/>${(raum.innenwaende || []).map(w => `<line x1="${(w.a.x * s + ox).toFixed(1)}" y1="${(w.a.y * s + oy).toFixed(1)}" x2="${(w.b.x * s + ox).toFixed(1)}" y2="${(w.b.y * s + oy).toFixed(1)}" stroke="#434B54" stroke-width="1.1"/>`).join('')}${(raum.pfeiler || []).map(p => `<rect x="${(p.x * s + ox - 2.5).toFixed(1)}" y="${(p.y * s + oy - 2.5).toFixed(1)}" width="5" height="5" rx="${p.form === 'rund' ? 2.5 : 0.5}" fill="#5F6770"/>`).join('')}</svg>`;
}
const panelRaum = () => raumSpalte({ raum: P.raum, ui, umrissBild, hatBild: !!ui.hintergrund, ICON });
function spindBild(werte) {
  const m = R.spindMasse(werte), W = m.breite, sock = werte.unterbau === 'sockel' ? 100 : 420, H = 2140, KH = 1700, y0 = H - sock - KH, cw = m.abteilbreite;
  let s = `<svg viewBox="-60 0 ${W + 120} ${H}" preserveAspectRatio="xMidYMax meet"><rect x="0" y="${y0}" width="${W}" height="${KH}" rx="8" fill="${ral(werte.korpus)}" stroke="rgba(0,0,0,.25)" stroke-width="8"/>`;
  for (let i = 0; i < m.abteile; i++) { const x = 15 + i * cw + 4; s += `<rect x="${x}" y="${y0 + 26}" width="${cw - 8}" height="${KH - 52}" rx="4" fill="${ral(werte.tuer)}"/><g stroke="rgba(0,0,0,.28)" stroke-width="10">${[0, 1, 2, 3].map(k => `<line x1="${x + cw * 0.3}" x2="${x + cw * 0.7}" y1="${y0 + 120 + k * 40}" y2="${y0 + 120 + k * 40}"/>`).join('')}</g><rect x="${x + 24}" y="${y0 + KH * 0.48}" width="16" height="60" rx="4" fill="#C8CCD0"/>`; }
  if (werte.unterbau === 'sockel') s += `<rect x="20" y="${H - sock}" width="${W - 40}" height="${sock}" fill="#2B2E31"/>`;
  else s += `<rect x="40" y="${H - sock}" width="30" height="${sock}" fill="#2B2E31"/><rect x="${W - 70}" y="${H - sock}" width="30" height="${sock}" fill="#2B2E31"/><rect x="-40" y="${H - 200}" width="${W + 80}" height="60" rx="10" fill="#C9A06A"/>`;
  return s + '</svg>';
}
function produktBild(t) {
  if (!t.produktId || t.produktId === 'spind') return spindBild(t.werte);
  if (t.produktId === 'kleiderspind-ba26') return spindBild({ abteile: t.werte['anzahl-abteile'], abteilbreite: t.werte.abteilbreite, unterbau: t.werte.unterbau === 'sitzbank' ? 'sitzbank' : 'sockel', korpus: t.werte.gehaeusefarbe, tuer: t.werte.tuerfarbe });
  return `<svg viewBox="0 0 80 100" aria-hidden="true"><rect x="15" y="8" width="50" height="84" rx="3" fill="#d8dfe4" stroke="#697786" stroke-width="2"/><path d="M20 20h40M20 30h40M20 40h40M20 50h40M20 60h40M20 70h40M20 80h40" stroke="#697786"/></svg>`;
}
function panelProdukte() {
  const v = V(), z = R.zusammenfassung(v.elemente, v.typen), offen = v.typen.find(t => t.id === ui.artOffen);
  return `<h2>Produkte für Ihren Raum</h2><p class="lead">Die Ausstattung bearbeiten Sie im Produktkonfigurator. Hier stellen Sie fertige Ausführungen auf und ordnen sie zu Reihen.</p>
    <div class="arten">${z.je.map(x => { const t = R.artVon(v.typen, x.id); return `<div class="art" role="button" tabindex="0" draggable="true" data-aktion="artOeffnen" data-id="${x.id}" aria-pressed="${x.id === ui.artOffen}">${produktBild(t)}<span><span class="name"><span class="kb">${x.kenn}</span>${esc(x.name)}</span><span class="zeile">${t.bereich === 'rack' ? 'IT-Systems' : 'Betriebseinrichtungen'}</span><span class="zeile">${fmtM(x.masse.breite)} × ${fmtM(x.masse.hoehe)} × ${fmtM(x.masse.tiefe)}</span></span><span class="anz"><b class="num">${x.anzahl}</b>im Raum</span></div>`; }).join('')}</div>
    <button class="knopf zart voll" style="margin-top:10px" data-aktion="artNeu">${ICON.plus}Produkt konfigurieren</button>
    ${offen ? `<div class="bearbeiten" style="margin-top:14px"><b>${esc(R.typName(offen))}</b><p class="klein">Eine Ausführung kann mehrfach im Raum stehen. Änderungen lassen sich gezielt auf einzelne Produkte, eine Reihe oder alle Exemplare übertragen.</p>
      <div class="knoepfe"><button class="knopf primaer" data-aktion="produktBearbeiten" data-id="${offen.id}">${ICON.stift}Im Konfigurator bearbeiten</button><button class="knopf" data-aktion="einzeln" data-id="${offen.id}">${ICON.plus}In den Raum stellen</button>${v.typen.length > 1 && !v.elemente.some(e=>e.typ===offen.id) ? `<button class="knopf klein gefahr" data-aktion="artWeg" data-id="${offen.id}">${ICON.weg}Ausführung entfernen</button>` : ''}</div></div>` : ''}`;
}
async function produktWaehlen() {
  const d = $('dialog'); d.className = 'rp-dialog breit';
  d.innerHTML = '<div class="kopf"><h2>Produkt konfigurieren</h2><button data-zu aria-label="Schließen">×</button></div><div class="koerper">Produkte werden geladen …</div>';
  d.querySelector('[data-zu]').onclick = () => d.close(); d.showModal();
  try {
    const listen = await Promise.all(['betrieb', 'rack'].map(async b => ({ bereich: b, items: (await requestJson('/api/katalog?bereich=' + b)).items.filter(p => p.live && !p.external) })));
    if (!d.open) return;
    // Aufstellen braucht Maße aus einem 3D-Modell: Produkte nur mit Bildern bleiben sichtbar, sind aber nicht wählbar
    const raumfaehig = p => ['builder', 'glb', 'rack'].includes(p.modelType) || p.area === 'rack';
    d.querySelector('.koerper').innerHTML = listen.sort((a, b) => (a.bereich === bereich ? -1 : 1)).map(l => `<h3>${l.bereich === 'rack' ? 'IT-Systems' : 'Betriebseinrichtungen'}</h3><div class="produktwahl">${l.items.map(p => {
      const ok = raumfaehig(p);
      return `<button class="pw" ${ok ? `data-produkt="${esc(p.id)}" data-bereich="${l.bereich}"` : 'disabled'} title="${ok ? 'Im Konfigurator einstellen und danach in den Raum übernehmen' : 'Für dieses Produkt gibt es noch kein 3D-Modell – es lässt sich nicht im Raum aufstellen.'}">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=&quot;ohne&quot;></span>'">` : '<span class="ohne"></span>'}<b>${esc(p.name)}</b>${ok ? '' : '<small>Ohne 3D-Modell – nicht im Raum planbar</small>'}</button>`;
    }).join('') || '<p>Zurzeit keine veröffentlichten Produkte.</p>'}</div>`).join('');
    d.querySelectorAll('[data-produkt]').forEach(b => b.onclick = () => { try { if (!speichernSofort()) return; S.aktivMerken(P.id); produktOeffnen(null, { projekt: P.id, variante: V().id, original: JSON.stringify(V()), ids: [], produktId: b.dataset.produkt, bereich: b.dataset.bereich }); } catch (e) { toast(e.message); } });
  } catch (e) { d.querySelector('.koerper').textContent = e.message; }
}
function produktBearbeiten(id) {
  const v = V(), t = R.artVon(v.typen, id || gewaehlte()[0]?.typ || ui.artAktiv);
  const konfiguration = produktKonfiguration({ ...t, produktId: t.produktId || 'spind', bereich: t.bereich || 'betrieb', name: R.typName(t), masse: R.typMasse(t) });
  const alle = v.elemente.filter(e => e.typ === t.id).map(e => e.id), auswahl = gewaehlte().filter(e => e.typ === t.id).map(e => e.id);
  const reihe = auswahl.length ? (R.reihen(v.elemente, v.typen).find(r => r.ids.includes(auswahl[0]))?.ids || []).filter(id => alle.includes(id)) : [];
  const gehen = ids => { try { if (!speichernSofort()) return; S.aktivMerken(P.id); produktOeffnen(konfiguration, { projekt: P.id, variante: v.id, original: JSON.stringify(v), ids }); } catch (e) { toast(e.message); } };
  if (!alle.length) { gehen([]); return; }
  const d = $('dialog'); d.className = 'rp-dialog';
  d.innerHTML = `<div class="kopf"><h2>Welche Produkte ändern?</h2><button data-zu aria-label="Schließen">×</button></div><div class="koerper"><p>Die neue Ausführung wird nach Ihrer Rückkehr auf diese Produkte angewendet. Andere Ausführungen bleiben erhalten.</p><div class="knoepfe">${auswahl.length ? `<button class="knopf primaer" data-scope="auswahl">Auswahl (${auswahl.length})</button>` : ''}${reihe.length > auswahl.length ? `<button class="knopf" data-scope="reihe">Ganze Reihe (${reihe.length})</button>` : ''}<button class="knopf" data-scope="alle">Alle dieser Ausführung (${alle.length})</button><button class="knopf zart" data-scope="neu">Als neue Ausführung</button></div></div>`;
  d.querySelector('[data-zu]').onclick = () => d.close();
  d.querySelectorAll('[data-scope]').forEach(b => b.onclick = () => gehen({ auswahl, reihe, alle, neu: [] }[b.dataset.scope])); d.showModal();
}
function rueckkehrUebernehmen() {
  const id = new URLSearchParams(location.search).get('uebernahme'); if (!id) return;
  const paket = uebergabeLesen(id);
  if (!paket?.fertig) { toast('Diese Produktübergabe ist nicht mehr vorhanden. Bitte erneut im Konfigurator übernehmen.'); return; }
  try {
    const ctx = paket.kontext;
    if (ctx) {
      const ziel = projekte.find(p => p.id === ctx.projekt); if (!ziel) throw new Error('Der ursprüngliche Raum fehlt auf diesem Gerät. Die Produktübergabe bleibt gespeichert.');
      const variante = ziel.varianten.find(v => v.id === ctx.variante);
      if (!variante || JSON.stringify(variante) !== ctx.original) throw new Error('Der Raum wurde während der Produktbearbeitung geändert. Die Übergabe bleibt erhalten; bitte erneut vom aktuellen Raum aus bearbeiten.');
      P = ziel; P.aktiv = variante.id;
    }
    let t;
    aendern((_, v) => { t = produktUebernehmen(v, paket.konfiguration, ctx?.ids || []); });
    ui.artOffen = ui.artAktiv = t.id; ui.schritt = 'spinde';
    if (!ctx?.ids?.length) einzelnSetzen(t.id);
    if (!speichernSofort()) return;
    S.aktivMerken(P.id); uebergabeEntfernen(id);
    history.replaceState(null, '', '/raum?bereich=' + bereich);
    folgenMelden('Produkt übernommen');
  } catch (e) { toast(e.message); }
}
function panelAufstellen() {
  if (!V().typen.length) return '<h2>Produkte aufstellen</h2><p>Konfigurieren Sie zuerst ein Produkt. Danach können Sie es einzeln, als Reihe oder an einer Wand aufstellen.</p><button class="knopf primaer" data-aktion="artNeu">Produkt konfigurieren</button>';
  const v = V(), g = R.raumGeometrie(P.raum), aktiv = R.artVon(v.typen, ui.artAktiv);
  const wahlArt = `<div class="wahl">${v.typen.map(t => `<button data-aktion="artAktiv" data-id="${t.id}" aria-pressed="${t.id === ui.artAktiv}"><b>${R.kennVon(v.typen, t.id)}</b> · ${esc(R.typName(t))}</button>`).join('')}</div>`;
  return `<h2>Aufstellen</h2><p class="lead">Ganze Reihen mit einem Klick – danach einzeln oder gemeinsam verschieben. Produkte rasten an Wänden und aneinander ein.</p>
  <div class="feldname">Mit dieser Produktausführung</div>${wahlArt}
  <h3>Schnell aufstellen</h3>
  <button class="aktion" data-aktion="wandModus"><span class="ic">${ICON.wand}</span><span><b>Wand füllen</b><span>Wand im Grundriss anklicken – so viele Produkte wie passen, Türen bleiben frei.</span></span></button>
  <div class="wahl" style="margin:8px 0 4px"><button data-aktion="ausrichtung" data-v="start" aria-pressed="${ui.ausrichtung === 'start'}">Ab Wandanfang</button><button data-aktion="ausrichtung" data-v="mitte" aria-pressed="${ui.ausrichtung === 'mitte'}">Mittig</button><button data-aktion="ausrichtung" data-v="ende" aria-pressed="${ui.ausrichtung === 'ende'}">Bis Wandende</button></div>
  <button class="aktion" data-aktion="insel"><span class="ic">${ICON.insel}</span><span><b>Doppelreihe Rücken an Rücken</b><span>${ui.anzahlInsel} Produkte je Seite, frei im Raum – ideal mit Sitzbank.</span></span></button>
  <div class="wahl" style="margin:8px 0 4px">${[3, 4, 5, 6, 8].map(n => `<button data-aktion="inselAnzahl" data-v="${n}" aria-pressed="${ui.anzahlInsel === n}">${n} je Seite</button>`).join('')}</div>
  <button class="aktion" data-aktion="einzeln"><span class="ic">${ICON.einzel}</span><span><b>Einzelnes Produkt setzen</b><span>Erscheint in der Raummitte und lässt sich frei ziehen.</span></span></button>
  <button class="aktion" data-aktion="automatisch"><span class="ic">${ICON.auto}</span><span><b>Raum automatisch füllen</b><span>Freie Wände mit Produkten ${R.kennVon(v.typen, aktiv.id)} belegen – Türen, Pfeiler und Gänge bleiben frei.</span></span></button>
  ${v.elemente.length ? `<div class="knoepfe" style="margin-top:16px"><button class="knopf zart" data-aktion="alleWaehlen">${ICON.reihe}Alle auswählen</button><button class="knopf zart gefahr" data-aktion="alleWeg">${ICON.weg}Alle entfernen</button></div>` : ''}
  <div class="tipps"><b>Bedienung:</b> Klick wählt ein Produkt, Rahmen ziehen wählt einen Bereich, Doppelklick wählt die ganze Reihe. Drehen, Verlängern und Entfernen über die Leiste am gewählten Produkt. Produkte rasten an Wänden, Nachbarn und Rücken an Rücken ein.</div>`;
}
function panelUebersicht() {
  const v = V(), z = R.zusammenfassung(v.elemente, v.typen), g = R.raumGeometrie(P.raum);
  const befunde = ui.befunde.slice(0, 40);
  return `<h2>Übersicht</h2><p class="lead">${esc(P.name)} · ${esc(v.name)}</p>
  <div class="kennzahlen"><div><b>${z.spinde}</b><span>Produkte</span></div>${z.abteile ? `<div><b>${z.abteile}</b><span>Abteile</span></div>` : ''}<div><b>${(g.flaeche / 1e6).toFixed(0)}</b><span>m² Raum</span></div></div>
  <h3>Produkte</h3><table class="liste"><tr><th></th><th>Produktausführung</th><th class="r">Stück</th><th class="r">Abteile</th></tr>
  ${z.je.map(x => `<tr><td><span class="kb" style="display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;background:${ral(R.typFarben(x).tuer)};color:#fff;font-size:11px;font-weight:600;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)">${x.kenn}</span></td><td>${esc(x.name)}<div class="klein" style="margin:0">${esc(['spind', 'kleiderspind-ba26'].includes(x.produktId) ? ralName(R.typFarben(x).korpus) + ' / ' + ralName(R.typFarben(x).tuer) : x.bereich === 'rack' ? 'IT-Systems' : 'Betriebseinrichtungen')}</div></td><td class="r">${x.anzahl}</td><td class="r">${x.abteile}</td></tr>`).join('')}
  <tr><td></td><td><b>Gesamt</b></td><td class="r"><b>${z.spinde}</b></td><td class="r"><b>${z.abteile}</b></td></tr></table>
  <h3>Prüfung <span class="klein" style="margin:0;font-weight:400">${befunde.length ? `${befunde.length} Punkt${befunde.length > 1 ? 'e' : ''}` : ''}</span></h3>
  ${befunde.length ? `<div class="befunde">${befunde.map((b, i) => `<button class="befund ${b.schwere}" data-aktion="befund" data-i="${i}">${b.schwere === 'fehler' ? ICON.warn : ICON.warn}<span><span class="t">${esc(b.text)}</span><small>${b.ids.map(id => { const e = v.elemente.find(x => x.id === id); const nr = ui.nummern.get(id); return e ? `Produkt ${R.kennVon(v.typen, e.typ)}${nr ? ` (Abteile ${nr[0]}–${nr[1]})` : ''}` : ''; }).join(', ')} – anzeigen</small></span></button>`).join('')}</div>` : `<div class="alles-gut">${ICON.ok}Alles passt: keine Überschneidungen, Türen frei, genug Platz vor den Produkten.</div>`}
  <div class="feldname" style="margin-top:16px">Freier Gang vor den Produkten <span>Richtwert</span></div>
  <div class="wahl">${[900, 1200, 1500].map(n => `<button data-aktion="gang" data-v="${n}" aria-pressed="${v.gang === n}">${fmtM(n)}</button>`).join('')}</div>
  <h3>Varianten vergleichen</h3>
  <table class="vergleich"><tr><th>Variante</th><th>Produkte</th><th>Abteile</th><th>Punkte</th><th></th></tr>
  ${P.varianten.map(x => { const zz = R.zusammenfassung(x.elemente, x.typen), bb = x.id === v.id ? ui.befunde.length : R.pruefen(P.raum, x.elemente, x.typen, { gang: x.gang }).befunde.length;
    return `<tr class="${x.id === v.id ? 'aktiv' : ''}"><td>${esc(x.name)}</td><td>${zz.spinde}</td><td>${zz.abteile}</td><td>${bb || '–'}</td><td>${x.id === v.id ? '' : `<button class="knopf klein zart" data-aktion="variante" data-id="${x.id}">Öffnen</button>`}</td></tr>`; }).join('')}</table>
  <div class="knoepfe" style="margin-top:10px"><button class="knopf klein" data-aktion="varianteKopie">${ICON.kopie}Kopie dieser Variante</button></div>
  <h3>Anfrage</h3>
  ${(P.anfragen || []).length || P.konto?.vorgaenge?.length ? `<p class="klein" style="margin:0 0 10px">Bereits angefragt: ${[...new Set([...(P.konto?.vorgaenge || []), ...(P.anfragen || []).flatMap(a => a.vorgaenge)])].map(esc).join(', ')}</p>` : ''}
  <p class="klein" style="margin-top:0">${nutzer?.kind === 'staff' ? 'Je Produktausführung ein Vorgang (Entwurf) mit Preisen und SAP-Positionen.' : 'Ihr SCHÄFER-Vertrieb erhält die Planung und meldet sich innerhalb von zwei Werktagen mit einem Angebot.'}</p>
  <h3>Weitergeben</h3>
  <div class="knoepfe zwei"><button class="knopf" data-aktion="drucken">Plan drucken / PDF</button><button class="knopf" data-aktion="svg">Plan als Zeichnung (SVG)</button><button class="knopf" data-aktion="png">3D-Bild speichern</button><button class="knopf" data-aktion="datei">Projekt als Datei</button></div>
  <p class="klein">Planungsentwurf: Bitte die Maße vor Ort prüfen. Ihr SCHÄFER-Vertrieb stimmt die Ausführung mit Ihnen ab.</p>`;
}

/* ---------------------------------------------------------------------
   6. Varianten und Projekte
   --------------------------------------------------------------------- */
function variantenLeiste() {
  $('varianten').innerHTML = `<span class="k-label">Varianten</span>` + P.varianten.map(x => { const z = R.zusammenfassung(x.elemente, x.typen);
    return `<button class="var" data-aktion="variante" data-id="${x.id}" aria-current="${x.id === P.aktiv}" title="Doppelklick zum Umbenennen">${esc(x.name)} <small>${z.abteile ? z.abteile + ' Abt.' : z.spinde + ' Produkte'}</small></button>`; }).join('')
    + `<button class="var neu" data-aktion="varianteKopie" title="Aktuelle Variante kopieren und weiter ausprobieren">${ICON.plus}Variante</button>`;
}
function auswahlLeiste() {
  const els = gewaehlte(), el = $('auswahlLeiste');
  if (!els.length || ui.modus !== 'auswahl') { el.hidden = true; return; }
  const v = V(), typen = new Set(els.map(e => e.typ)), abt = els.reduce((s, e) => s + R.typMasse(R.artVon(v.typen, e.typ)).abteile, 0);
  const nr = els.length === 1 ? ui.nummern.get(els[0].id) : null;
  el.innerHTML = `<span class="info"><b>${els.length === 1 ? `Produkt ${R.kennVon(v.typen, els[0].typ)}` : `${els.length} Produkte`}</b><small>${nr ? `Abteile ${nr[0]}–${nr[1]}` : abt ? `${abt} Abteile` : R.typName(R.artVon(v.typen,els[0].typ))}</small></span>
    <select data-aktion="zuweisen" aria-label="Produktausführung">${typen.size > 1 ? '<option value="">Gemischt …</option>' : ''}${v.typen.map(t => `<option value="${t.id}" ${typen.size === 1 && typen.has(t.id) ? 'selected' : ''}>${R.kennVon(v.typen, t.id)} · ${esc(R.typName(t))}</option>`).join('')}</select>
    <button data-aktion="produktBearbeiten">${ICON.stift}Konfigurieren</button><span class="trenn"></span><button data-aktion="drehen" title="Drehen">${ICON.drehen}Drehen</button><button data-aktion="duplizieren" title="Reihe verlängern">${ICON.kopie}Verlängern</button>
    <button data-aktion="reihe" title="Ganze Reihe wählen">${ICON.reihe}Reihe</button><span class="trenn"></span><button class="weg" data-aktion="loeschen" title="Entfernen (Entf)">${ICON.weg}</button>`;
  el.hidden = false;
}
function projektOeffnen(p) { speichernSofort(); sync.veraltet = false; P = p; verlauf.leeren(); ui.auswahl.clear(); ui.raumAuswahl = null; ui.hintergrund = S.bildLaden(P.id); raumSchluessel = ''; S.aktivMerken(P.id); aktualisieren(); }
function speichernSofort() { clearTimeout(speicherTimer); const i = projekte.findIndex(p => p.id === P.id); if (i < 0) projekte.unshift(P); else projekte[i] = P; const f = S.alleSpeichern(projekte); if (f) toast(f); return !f; }
function projektZeile(p, { kid = '', status = '', kunde = '' } = {}) {
  const z = (p.varianten || []).reduce((s, v) => Math.max(s, R.zusammenfassung(v.elemente, v.typen).abteile), 0);
  const ref = kid ? `data-kid="${kid}"` : `data-id="${p.id}"`, aktuell = kid ? P.konto?.id === kid : p.id === P.id && !P.konto;
  const info = p.varianten ? `${p.varianten.length} Variante${p.varianten.length > 1 ? 'n' : ''} · bis ${z} Abteile` : `${p.anzahlVarianten || 1} Variante${(p.anzahlVarianten || 1) > 1 ? 'n' : ''}`;
  return `<div class="projekt" aria-current="${aktuell}"><span>${p.raum?.punkte ? umrissBild(p.raum, 76, 56) : ''}</span><button style="all:unset;cursor:pointer" data-aktion="${kid ? 'kontoOeffnen' : 'projektOeffnen'}" ${ref}><b>${esc(p.name)}${status === 'angefragt' ? '<span class="status">angefragt</span>' : ''}</b><span>${kunde ? esc(kunde) + ' · ' : ''}${info} · ${new Date(p.geaendert).toLocaleDateString('de-DE')}</span></button>
    <span class="mehr">${!kid && nutzer ? `<button data-aktion="insKonto" data-id="${p.id}" title="Ins Konto übernehmen">${ICON.oeffnen}</button>` : ''}<button data-aktion="projektKopie" ${ref} title="Kopieren">${ICON.kopie}</button><button data-aktion="projektWeg" ${ref} title="Löschen">${ICON.weg}</button></span></div>`;
}
function projekteZeigen(an = true, neuLaden = true) {
  $('projekte').hidden = $('schleier').hidden = !an; if (!an) return;
  speichernSofort();
  const lokal = projekte.filter(p => !p.konto).sort((a, b) => b.geaendert - a.geaendert);
  const imKonto = kontoProjekte.map(it => { const c = projekte.find(p => p.konto?.id === it.id); return { p: c && c.konto.version >= it.version ? c : { name: it.name, ablage:it.ablage, raum: it.raum, anzahlVarianten: it.varianten, geaendert: Date.parse(it.geaendert) }, it }; });
  const staff = nutzer?.kind === 'staff';
  $('projekte').innerHTML = `<header><h2>Projekte</h2><button class="knopf zart klein" data-aktion="projekteZu" aria-label="Schließen">${ICON.zu}</button></header>
  <div class="liste">${nutzer ? `<div class="gruppe">${staff ? 'Raumprojekte (Ihre und betreute Kunden)' : 'In Ihrem Kundenkonto'}</div>${imKonto.filter(({p})=>p.ablage!=='angefangen').map(({ p, it }) => projektZeile(p, { kid: it.id, status: it.status, kunde: staff ? it.kunde : '' })).join('') || '<p class="klein" style="margin:4px">Noch keine Raumprojekte im Konto.</p>'}`
    : `<div class="anmelden"><b>Raumplanungen im Kundenkonto</b>Angemeldet liegen Ihre Projekte auf jedem Gerät bereit, und Ihr SCHÄFER-Vertrieb kann mit Ihnen daran arbeiten.<button class="knopf primaer klein" data-aktion="anmelden">Anmelden</button></div>`}
    ${lokal.length ? `<div class="gruppe">Auf diesem Gerät</div>${lokal.filter(p=>p.ablage!=='angefangen').map(p => projektZeile(p)).join('')}` : ''}<details open><summary class="gruppe">Angefangene Raumplanungen</summary>${imKonto.filter(({p})=>p.ablage==='angefangen').map(({p,it})=>projektZeile(p,{kid:it.id,status:it.status})).join('')}${lokal.filter(p=>p.ablage==='angefangen').map(p=>projektZeile(p)).join('')}</details></div>
  <footer><button class="knopf primaer" data-aktion="projektNeu">${ICON.plus}Neues Raumprojekt</button><button class="knopf zart" data-aktion="projektImport">Projekt aus Datei öffnen</button>
    <span class="hinweis">${nutzer ? `Angemeldet als ${esc(nutzer.name || nutzer.email)}${nutzer.firma ? ` (${esc(nutzer.firma)})` : ''} · <a href="#" data-aktion="abmelden">Abmelden</a>` : 'Ohne Anmeldung bleiben Projekte in diesem Browser. Als Datei gesichert, lassen sie sich auf jedem Gerät öffnen.'}</span></footer>`;
  if (nutzer && neuLaden) S.kontoListe().then(l => { kontoProjekte = l; if (!$('projekte').hidden) projekteZeigen(true, false); }).catch(e => toast(e.message));
}
/** Projekt aus dem Konto öffnen: Zwischenstand im Browser nur, wenn er so neu ist wie der im Konto */
async function kontoProjektOeffnen(id, erzwingen = false) {
  const it = kontoProjekte.find(x => x.id === id), c = projekte.find(p => p.konto?.id === id);
  let q = c;
  if (!c || erzwingen || (it && it.version > c.konto.version)) {
    try { q = await S.kontoLaden(id); } catch (e) { toast(e.message); return; }
    if (c) Object.assign(c, q, { id: c.id }); else projekte.unshift(q);
    q = c || q;
  }
  projektOeffnen(q);
}
const kontoAnlagen = new Map();
async function insKonto(p, {automatisch=false} = {}) {
  if(!p || !nutzer)return;
  if(p.konto){if(!automatisch){p.ablage='gespeichert';speichern();}return;}
  if(kontoAnlagen.has(p.id))return kontoAnlagen.get(p.id);
  if(!automatisch)p.ablage='gespeichert';
  const job = (async()=>{
  try { const r = await S.kontoAnlegen(p); p.konto = { id: r.id, version: r.version, status: r.status, vorgaenge: [] }; kontoProjekte.unshift(r); speichernSofort(); if (p === P) aktualisieren({ panel: false }); if(!automatisch)toast(`„${p.name}“ liegt jetzt in Ihrem Konto.`); if(p===P)kontoSyncBald(); }
  catch (e) { toast('Gerätesicherung vorhanden; Kontosicherung fehlgeschlagen: '+e.message); }
  finally{kontoAnlagen.delete(p.id);}
  })();kontoAnlagen.set(p.id,job);return job;
}
async function anmeldenAblauf() {
  if (!(await anmelden())) return false;
  try { nutzer = kontoFaehig((await requestJson('/api/auth/ich')).user); } catch { nutzer = null; }
  kontoAnzeige();
  if (nutzer && !P.konto) await insKonto(P,{automatisch:true});
  if (!$('projekte').hidden) projekteZeigen();
  return !!nutzer;
}
/** Nur Kunden und Mitarbeiter mit Konfigurationen im Bereich Betriebseinrichtungen speichern im Konto */
const kontoFaehig = u => (u?.kind === 'kunde' || (u?.kind === 'staff' && (u.perms || []).includes('konfigurationen')) ? u : null);
function anfrageStarten() {
  anfrage({ P, user: nutzer, R, ral, ralName, optVerschluss: OPT.verschluss, aktuellerNutzer: () => nutzer, anmelden: anmeldenAblauf,
    bild: () => new Promise((res, rej) => { const img = new Image(); img.onload = () => { const w = 640, h = Math.round(img.height * w / img.width), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); res(c.toDataURL('image/jpeg', 0.82)); }; img.onerror = rej; img.src = szene.bild(); }),
    vorSenden: async () => { if (P.konto && nutzer) { speichernSofort(); await kontoSync(); if (sync.veraltet) throw new Error('Im Konto liegt ein neuerer Stand. Bitte zuerst den aktuellen Stand laden.'); } },
    nachSenden: (r, v) => {
      (P.anfragen ||= []).push({ am: Date.now(), variante: v.name, vorgaenge: r.vorgaenge, entwurf: !!r.entwurf });
      if (nutzer && r.projekt && !P.konto) { P.konto = { id: r.projekt, version: 1, status: 'angefragt', vorgaenge: [] }; S.kontoLaden(r.projekt).then(k => { P.konto.version = k.konto.version; speichernSofort(); }).catch(() => {}); }
      if (P.konto) { P.konto.status = 'angefragt'; P.konto.vorgaenge = [...(P.konto.vorgaenge || []), ...r.vorgaenge]; }
      speichernSofort(); aktualisieren();
    } });
}

/* ---------------------------------------------------------------------
   7. Ansichten, Werkzeuge, Exporte, Tastatur, Start
   --------------------------------------------------------------------- */
const SEITEN = ['Von vorn', 'Von rechts', 'Von hinten', 'Von links'];
function ansicht(a) {
  ui.ansicht = a; $('flaechen').dataset.ansicht = a;
  for (const b of $('ansichten').querySelectorAll('button')) b.setAttribute('aria-selected', String(b.dataset.ansicht === a));
  // erst die neue Flächengröße übernehmen, dann die Kamera darauf einpassen
  requestAnimationFrame(() => {
    szene.groesse();
    if (a === '3d' || a === 'beides') szene.setAnsicht('3d'); else if (a === 'seite') szene.setAnsicht('seite', szene.seite);
    if (a === 'plan' || a === 'beides') plan.einpassen();
  });
  if (ui.schritt !== 'raum') ui.ansichtPlanung = a;
  werkzeuge(); werkzeugeZeigen(); hilfeZeigen();
}
function werkzeuge() {
  const a = ui.ansicht, w = $('werkzeuge');
  const plan2d = `<div class="rp-seg">${[['masse', 'Maße'], ['nummern', 'Nummern'], ['tueren', 'Türaufschlag']].map(([k, n]) => `<button data-aktion="option" data-k="${k}" aria-pressed="${ui.optionen[k]}">${n}</button>`).join('')}</div>`;
  const e = szene.einst, raeume = raeumeErkennen(P.raum);
  const drei = `<div class="rp-seg" role="group" aria-label="Wandhöhe">${[['ganz', 'Wände ganz'], ['halb', 'Halb'], ['flach', 'Flach']].map(([k, n]) => `<button data-aktion="wandhoehe" data-k="${k}" aria-pressed="${e.wandhoehe === k}">${n}</button>`).join('')}</div>`;
  if (a === '3d') w.innerHTML = `<div class="rp-seg"><button data-aktion="kamera" data-k="uebersicht">Übersicht</button><button data-aktion="kamera" data-k="oben">Von oben</button><button data-aktion="betreten">${raeume.length > 1 ? 'Raum betreten' : 'Augenhöhe'}</button></div>${drei}<div class="rp-seg"><button data-aktion="tueren3d" aria-pressed="${e.tuerenOffen}">Türen offen</button></div>`;
  else if (a === 'beides') w.innerHTML = drei;
  else if (a === 'seite') w.innerHTML = `<div class="rp-seg">${SEITEN.map((n, i) => `<button data-aktion="seite" data-k="${i}" aria-pressed="${szene.seite === i}">${n}</button>`).join('')}</div>`;
  else if (ui.modus === 'raum') w.innerHTML = '<div class="rp-seg"><button data-aktion="einpassen">Einpassen</button></div>';
  else w.innerHTML = plan2d + `<div class="rp-seg"><button data-aktion="einpassen">Einpassen</button></div>`;
}
/** Werkzeugleiste und Hinweisband am Grundriss (nur im Schritt „Raum“, wenn der Plan zu sehen ist) */
function werkzeugeZeigen() {
  werkzeuge();
  const an = ui.modus === 'raum' && ['plan', 'beides'].includes(ui.ansicht), l = $('werkzeugleiste');
  l.hidden = !an; $('buehne').dataset.raum = an ? '1' : ''; if (an) l.innerHTML = werkzeugLeiste(ui);
  if (ui.modus === 'wand') return;
  const band = $('modusband'), t = an ? werkzeugBand(ui) : ''; band.hidden = !t; band.classList.toggle('werkzeug', !!t); if (t) band.innerHTML = t;
}
function werkzeugWaehlen(w) {
  const std = { tuer: 'tuer:dreh', einbau: 'einbau:treppe' }[w] || w;
  if (!['plan', 'beides'].includes(ui.ansicht)) ansicht(breit() ? 'beides' : 'plan');
  ui.werkzeug = std; plan.werkzeuge.abbrechen(); if (std !== 'waehlen') ui.raumAuswahl = null;
  werkzeugeZeigen(); panelZeigen(); plan.render(planZustand());
}
function modus(m) {
  ui.modus = m === 'auswahl' && ui.schritt === 'raum' ? 'raum' : m; ui.raumAuswahl = null;
  const band = $('modusband'); band.classList.remove('werkzeug');
  if (m === 'wand') { band.innerHTML = `<span class="text">Wandseite anklicken, die mit Produkten ${R.kennVon(V().typen, ui.artAktiv)} gefüllt werden soll</span><button class="fertig" data-aktion="modusEnde">Abbrechen</button>`; band.hidden = false; if (ui.ansicht === '3d' || ui.ansicht === 'seite') ansicht('plan'); }
  else band.hidden = true;
  werkzeugeZeigen(); aktualisieren();
}
// Der Kontostand (Version) gehört nicht zum Verlauf – sonst käme nach Rückgängig eine veraltete Version zum Server
function rueckgaengig() { const s = verlauf.rueckgaengig(P); if (s) { s.konto = P.konto; P = s; aktualisieren(); speichern(); } }
function wiederholen() { const s = verlauf.wiederholen(P); if (s) { s.konto = P.konto; P = s; aktualisieren(); speichern(); } }
function herunterladen(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const dateiname = (endung) => `${P.name} – ${V().name}`.replace(/[\\/:*?"<>|]+/g, '-') + endung;
function drucken() {
  const svg = druckSvg(planZustand(), { projekt: P.name, variante: V().name });
  const papier = ['A0','A1','A2','A3','A4'].includes(P.raum.plan?.papier) ? P.raum.plan.papier : 'A4', quer=P.raum.plan?.ausrichtung !== 'hoch';
  const w = open('', '_blank'); if (!w) { toast('Bitte Pop-ups für diese Seite erlauben, um den Plan zu drucken.'); return; }
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(dateiname(''))}</title><link rel="stylesheet" href="/vendor/fonts/open-sans.css"><style>@page{size:${papier} ${quer?'landscape':'portrait'};margin:0}html,body{margin:0;background:#fff}svg{display:block}</style></head><body>${svg}<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>`);
  w.document.close();
}
// Delegierte Klicks für Panel, Leisten, Projekte
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-aktion]'); if (!b || b.tagName === 'SELECT') return;
  const d = b.dataset, v = V();
  const A = {
    weiter: () => schritt(d.zu), zuUebersicht: () => schritt('uebersicht'), ki: () => kiStarten(kiApp), grundrissKi: () => grundrissDialog(kiApp),
    vorlage: () => { const alt = P.raum; ui.raumAuswahl = null; ui.vorlagenOffen = true; aendern(p => { p.raum = { ...R.raumAusVorlage(d.id), hoehe: alt.hoehe, name: alt.name, ...(alt.boden ? { boden: alt.boden } : {}), ...(alt.wandfarbe ? { wandfarbe: alt.wandfarbe } : {}) }; }); szene.einpassen(); plan.einpassen(); },
    werkzeug: () => werkzeugWaehlen(d.w), wandart: () => { ui.werkzeugOpt.wandart = d.v; if (d.v === 'glas') ui.werkzeugOpt.dicke = 100; werkzeugeZeigen(); }, wanddicke: () => { ui.werkzeugOpt.dicke = Number(d.v); werkzeugeZeigen(); },
    raumAuswahlAus: () => app.raumWaehle(null), raumWaehlen: () => app.raumWaehle({ art: 'raum', i: Number(d.i) }),
    raumTeilWeg: () => { const ra = ui.raumAuswahl; ui.raumAuswahl = null; aendern(p => { const r = p.raum; if (ra.art === 'innenwand') B.innenwandEntfernen(r, ra.id); r.pfeiler = r.pfeiler.filter(x => !(ra.art === 'pfeiler' && x.id === ra.id)); r.oeffnungen = r.oeffnungen.filter(x => !(ra.art === 'oeffnung' && x.id === ra.id)); r.objekte = (r.objekte || []).filter(x => !(ra.art === 'objekt' && x.id === ra.id)); }); toast('Entfernt.', { text: 'Rückgängig', fn: rueckgaengig }); },
    oeffnungTyp: () => oeffnungAendern((r, o) => { const alt = R.TUERARTEN[R.tuerTyp(o)], neu = R.TUERARTEN[d.v]; o.typ = d.v; if (o.hoehe === alt.hoehe || !o.hoehe) o.hoehe = Math.min(neu.hoehe, r.hoehe); B.oeffnungSetzen(r, o, 'breite', neu.breite); }),
    oeffnungBreite: () => oeffnungAendern((r, o) => B.oeffnungSetzen(r, o, 'breite', Number(d.v))), oeffnungMitte: () => oeffnungAendern((r, o) => { const a = B.oeffnungAbstaende(r, o); o.pos = Math.round(a.laenge / 2); }),
    anschlag: () => oeffnungAendern((r, o) => { o.anschlag = d.v; }), richtung: () => oeffnungAendern((r, o) => { o.richtung = d.v; }),
    oeffnungInWand: () => { const ref = /^\d+$/.test(d.wand) ? Number(d.wand) : d.wand, w = R.wandVon(R.raumGeometrie(P.raum), ref), frei = R.freieAbschnitte(P.raum, typeof ref === 'number' ? ref : ref + ':+').sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0] || [0, w.laenge], t = (frei[0] + frei[1]) / 2; let id = null; aendern(p => { const v = B.oeffnungVorschlag(p.raum, { x: w.a.x + w.dir.x * t + w.n.x, y: w.a.y + w.dir.y * t + w.n.y }, { art: d.art }); if (v) id = B.oeffnungNeu(p.raum, v).id; }); if (id) app.raumWaehle({ art: 'oeffnung', id }); else toast('In dieser Wand ist dafür kein Platz.'); },
    innenwandArt: () => aendern(p => { const w = p.raum.innenwaende.find(x => x.id === ui.raumAuswahl.id); w.art = d.v; if (d.v === 'halbhoch') w.hoehe ||= 1100; else delete w.hoehe; }), innenwandDicke: () => aendern(p => { p.raum.innenwaende.find(x => x.id === ui.raumAuswahl.id).dicke = Number(d.v); }),
    raumName: () => raumSetzen({ name: d.v }), raumBoden: () => raumSetzen({ boden: d.v }), boden: () => aendern(p => { p.raum.boden = d.v; }), wandfarbe: () => aendern(p => { p.raum.wandfarbe = d.v; }),
    objektDrehen: () => aendern(p => { const o = p.raum.objekte.find(x => x.id === ui.raumAuswahl.id), f = R.stellflaeche(o, { breite: o.b, tiefe: o.t }), ax = R.achsen(o.rot + 90); o.rot = (o.rot + 90) % 360; o.x = Math.round(f.mitte.x - ax.v.x * o.t / 2); o.y = Math.round(f.mitte.y - ax.v.y * o.t / 2); }),
    begehen: () => betreten(Number(d.i)), betreten: () => { const rr = raeumeErkennen(P.raum); if (rr.length < 2) betreten(0); else raumListe(rr); },
    wandhoehe: () => { szene.einstellung('wandhoehe', d.k); werkzeuge(); }, tueren3d: () => { szene.einstellung('tuerenOffen', !szene.einst.tuerenOffen); werkzeuge(); },
    bildWeg: () => { ui.hintergrund = null; S.bildSpeichern(P.id, null); plan.setHintergrund(null); panelZeigen(); },
    artOeffnen: () => { ui.artOffen = ui.artOffen === d.id ? null : d.id; ui.artAktiv = d.id; panelZeigen(); },
    artNeu: produktWaehlen, produktBearbeiten: () => produktBearbeiten(d.id),
    artWeg: () => { const n = v.elemente.filter(e => e.typ === d.id).length; if(n){toast('Diese Ausführung wird noch im Raum verwendet.');return;} const rest = v.typen.find(t => t.id !== d.id); aendern((_, v) => { v.typen = v.typen.filter(t => t.id !== d.id); v.elemente = v.elemente.filter(e => e.typ !== d.id); }); ui.artOffen = null; ui.artAktiv = rest.id; panelZeigen(); if (n) toast(`Produktausführung und ${n} Produkte entfernt.`, { text: 'Rückgängig', fn: rueckgaengig }); },
    einzeln: () => einzelnSetzen(d.id || ui.artAktiv),
    artAktiv: () => { ui.artAktiv = d.id; panelZeigen(); },
    wandModus: () => modus('wand'), ausrichtung: () => { ui.ausrichtung = d.v; panelZeigen(); },
    insel: inselSetzen, inselAnzahl: () => { ui.anzahlInsel = Number(d.v); panelZeigen(); }, automatisch,
    alleWaehlen: () => app.waehleViele(v.elemente.map(e => e.id), false),
    alleWeg: () => { const n = v.elemente.length; aendern((_, v) => { v.elemente = []; }); toast(`${n} Produkte entfernt.`, { text: 'Rückgängig', fn: rueckgaengig }); },
    befund: () => { const b = ui.befunde[Number(d.i)]; ui.auswahl = new Set(b.ids); aktualisieren({ panel: false }); szene.zuElement(b.ids[0]); },
    gang: () => aendern((_, v) => { v.gang = Number(d.v); }),
    variante: () => { if (ev.detail === 2) { frage('Variante umbenennen', v.name, '').then(n => { if (n?.trim()) aendern((_, v) => { v.name = n.trim().slice(0, 40); }); }); return; } if (d.id !== P.aktiv) { aendern(p => { p.aktiv = d.id; }, { merken: false }); ui.auswahl.clear(); } },
    varianteKopie: () => { const k = { ...structuredClone(v), id: R.neueId('v'), name: S.naechsterName(P), erstellt: Date.now() }; aendern(p => { p.varianten.push(k); p.aktiv = k.id; }); toast(`${k.name} angelegt – ändern Sie nach Belieben, ${v.name} bleibt erhalten.`); },
    drucken, svg: () => herunterladen(new Blob([druckSvg(planZustand(), { projekt: P.name, variante: V().name })], { type: 'image/svg+xml' }), dateiname('.svg')),
    png: () => fetch(szene.bild()).then(r => r.blob()).then(b => herunterladen(b, dateiname('.png'))),
    datei: () => herunterladen(S.alsDatei(P), dateiname('.raumplan.json')),
    drehen: () => drehen(), duplizieren, loeschen, reihe: () => app.reiheWaehlen(gewaehlte()[0].id),
    option: () => { ui.optionen[d.k] = !ui.optionen[d.k]; werkzeuge(); plan.render(planZustand()); },
    kamera: () => szene.kameraVorgabe(d.k), seite: () => { szene.setAnsicht('seite', Number(d.k)); werkzeuge(); }, einpassen: () => plan.einpassen(),
    modusEnde: () => modus('auswahl'), hilfeZu: () => hilfe(false),
    projekteZu: () => projekteZeigen(false),
    projektOeffnen: () => { projektOeffnen(projekte.find(p => p.id === d.id)); projekteZeigen(false); },
    projektKopie: async () => {
      let quelle = d.kid ? projekte.find(p => p.konto?.id === d.kid) : projekte.find(p => p.id === d.id);
      if (!quelle && d.kid) { try { quelle = await S.kontoLaden(d.kid); } catch (e) { toast(e.message); return; } }
      const q = { ...structuredClone(quelle), id: R.neueId('p'), geaendert: Date.now() }; delete q.konto; delete q.anfragen; q.name += ' (Kopie)';
      projekte.unshift(q); S.alleSpeichern(projekte);
      if (nutzer) await insKonto(q);
      projekteZeigen();
    },
    projektWeg: () => {
      const q = d.kid ? (projekte.find(p => p.konto?.id === d.kid) || kontoProjekte.find(x => x.id === d.kid)) : projekte.find(p => p.id === d.id);
      const imKonto = !!d.kid;
      frageJa(`„${q.name}“ löschen?`, imKonto ? 'Das Raumprojekt mit allen Varianten wird aus Ihrem Konto entfernt. Bereits gesendete Anfragen bleiben beim Vertrieb erhalten.' : 'Das Projekt mit allen Varianten wird aus diesem Browser entfernt.').then(async ok => {
        if (!ok) return;
        if (imKonto) { try { await S.kontoLoeschen(d.kid); } catch (e) { toast(e.message); return; } kontoProjekte = kontoProjekte.filter(x => x.id !== d.kid); }
        const weg = projekte.filter(p => (imKonto ? p.konto?.id === d.kid : p.id === d.id));
        projekte = projekte.filter(p => !weg.includes(p)); weg.forEach(p => S.bildSpeichern(p.id, null));
        if (!projekte.length) projekte.push(S.neuesProjekt());
        S.alleSpeichern(projekte);
        if (weg.includes(P)) projektOeffnen(projekte[0]);
        projekteZeigen(true, false);
      });
    },
    projektNeu: () => { frage('Name des neuen Raums', 'Umkleide', '').then(async n => { if (!n) return; const q = S.neuesProjekt(n.trim().slice(0, 80) || 'Neue Raumplanung'); q.varianten[0].typen=[];q.ablage='gespeichert'; projekte.unshift(q); projektOeffnen(q); projekteZeigen(false); schritt('raum'); start0(); if (nutzer) await insKonto(q); }); },
    kontoOeffnen: () => { kontoProjektOeffnen(d.kid); projekteZeigen(false); },
    insKonto: async () => { await insKonto(projekte.find(p => p.id === d.id)); projekteZeigen(true, false); },
    anmelden: () => anmeldenAblauf(),
    abmelden: async () => { try { await requestJson('/api/auth/abmelden', { method: 'POST' }); } catch { /* Sitzung ist ohnehin weg */ } nutzer = null; kontoProjekte = []; kontoAnzeige(); projekteZeigen(true, false); toast('Abgemeldet. Projekte aus dem Konto bleiben als Zwischenstand in diesem Browser.'); },
    anfragen: () => anfrageStarten(),
    projektImport: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const q = S.ausDatei(await i.files[0].text()); projekte.unshift(q); projektOeffnen(q); projekteZeigen(false); toast(`„${q.name}“ geöffnet.`); } catch (e) { toast(e.message || 'Die Datei konnte nicht gelesen werden.'); } }; i.click(); },
  };
  if (A[d.aktion]) { ev.preventDefault(); A[d.aktion](); }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.matches('select[data-aktion="zuweisen"]') && t.value) artZuweisen(t.value);
  if (t.matches('input[data-param]')) { const werte = { ...P.raum.vorlageWerte, [t.dataset.param]: zahl(t.value) * 1000 }; const alt = P.raum; aendern(p => { p.raum = { ...R.raumAusVorlage(alt.vorlage, werte), hoehe: alt.hoehe, name: alt.name, pfeiler: alt.vorlage === 'pfeiler' ? R.raumAusVorlage(alt.vorlage, werte).pfeiler : alt.pfeiler }; }); }
  if (t.matches('input[data-hoehe]')) aendern(p => { p.raum.hoehe = Math.max(2000, Math.round(zahl(t.value) * 1000)) || 3000; });
  if (t.matches('input[data-pf]')) aendern(p => { const pf = p.raum.pfeiler.find(x => x.id === ui.raumAuswahl.id), k = t.dataset.pf; if (k === 'rot') { pf.rot = Math.round(zahl(t.value)) % 360 || 0; return; } pf[k] = Math.max(50, Math.round(zahl(t.value) * 1000)) || 400; if (pf.form === 'rund') pf.t = pf.b; });
  if (t.matches('input[data-oe]')) oeffnungAendern((r, o) => { const k = t.dataset.oe, v = Math.round(zahl(t.value) * 1000); if (!Number.isFinite(v)) return; if (['breite', 'links', 'rechts'].includes(k)) B.oeffnungSetzen(r, o, k, Math.max(0, v)); else if (k === 'hoehe') o.hoehe = Math.max(300, Math.min(v, r.hoehe - R.oeffnungUnten(o))); else o.bruestung = Math.max(0, Math.min(v, r.hoehe - 300)); });
  if (t.matches('input[data-iw]')) aendern(p => { const w = p.raum.innenwaende.find(x => x.id === ui.raumAuswahl.id), k = t.dataset.iw, v = zahl(t.value); if (!(v >= 0)) return; if (k === 'laenge') B.innenwandLaenge(p.raum, w.id, v * 1000); else if (k === 'hoehe') w.hoehe = Math.max(200, Math.min(p.raum.hoehe, Math.round(v * 1000))); else if (k === 'dicke') w.dicke = Math.max(40, Math.min(800, Math.round(v * 10))); else B.wandAbstandSetzen(p.raum, w.id, Number(t.dataset.seite), v * 1000); });
  if (t.matches('input[data-aw]')) aendern(p => { const v = zahl(t.value); if (t.dataset.aw === 'laenge') { if (v > 0.2) B.wandLaengeSetzen(p.raum, ui.raumAuswahl.i, v * 1000); } else if (v >= 5) p.raum.wandstaerke = Math.min(1000, Math.round(v * 10)); });
  if (t.matches('input[data-ob]')) aendern(p => { const o = p.raum.objekte.find(x => x.id === ui.raumAuswahl.id), v = Math.round(zahl(t.value) * 1000); if (v >= 50) o[t.dataset.ob] = Math.min(50000, v); });
  if (t.matches('input[data-obname]')) aendern(p => { const o = p.raum.objekte.find(x => x.id === ui.raumAuswahl.id); if (t.value.trim()) o.name = t.value.trim().slice(0, 60); else delete o.name; });
  if (t.matches('input[data-rname]')) raumSetzen({ name: t.value.trim().slice(0, 60) });
});
document.addEventListener('input', ev => { if (ev.target.matches('input[data-deckkraft]') && ui.hintergrund) { ui.hintergrund.deckkraft = Number(ev.target.value) / 100; plan.setHintergrund(ui.hintergrund); } });
document.addEventListener('toggle', ev => { if (ev.target.matches?.('.rp-vorlagen')) ui.vorlagenOffen = ev.target.open; }, true);
function oeffnungAendern(fn) { aendern(p => { const o = p.raum.oeffnungen.find(x => x.id === ui.raumAuswahl?.id); if (o) fn(p.raum, o); }); }
/** Name oder Belag eines erkannten Raums: hängt an einem Punkt in seiner Mitte, damit er Umbauten übersteht */
function raumSetzen(w) {
  const i = ui.raumAuswahl?.i, z = raeumeErkennen(P.raum)[i]; if (!z) return;
  aendern(p => { const l = (p.raum.raeume ||= []); let e = z.id && l.find(x => x.id === z.id); if (!e) { e = { id: R.neueId('r'), name: '', x: Math.round(z.mitte.x), y: Math.round(z.mitte.y) }; l.push(e); } Object.assign(e, w); });
}
function betreten(i) { const z = raeumeErkennen(P.raum)[i]; if (!z) return; if (ui.ansicht !== '3d') ansicht('3d'); szene.einstellung('wandhoehe', 'ganz'); werkzeuge(); setTimeout(() => szene.begehen(z.mitte, z.poly), 60); }
function raumListe(rr, titel = 'Raum betreten', fn = betreten) {
  const d = $('dialog'); d.className = 'rp-dialog';
  d.innerHTML = `<div class="kopf"><h2>${esc(titel)}</h2><button data-zu aria-label="Schließen">${ICON.zu}</button></div><div class="koerper"><div class="rp-raumliste">${rr.map((z, i) => `<button type="button" data-i="${i}"><span>${esc(z.name) || `Raum ${i + 1}`}</span><b>${(z.flaeche / 1e6).toFixed(1).replace('.', ',')} m²</b></button>`).join('')}</div></div>`;
  d.querySelector('[data-zu]').onclick = () => d.close(); d.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { d.close(); fn(Number(b.dataset.i)); }; }); d.showModal();
}
// Produktausführung aus der Liste in die Ansicht ziehen
document.addEventListener('dragstart', ev => { const a = ev.target.closest?.('.art[data-id]'); if (!a) return; ui.ablageTyp = a.dataset.id; ev.dataTransfer.setData('text/plain', 'spind'); ev.dataTransfer.effectAllowed = 'copy'; });
document.addEventListener('dragend', () => { if (ui.ablageTyp) { ui.ablageTyp = null; ui.vorschau = null; szene.setVorschau(null); plan.render(planZustand()); } });
$('schritte').addEventListener('click', ev => { const b = ev.target.closest('[data-schritt]'); if (b) schritt(b.dataset.schritt); });
$('werkzeugleiste').addEventListener('keydown', ev => { if (!['ArrowDown', 'ArrowUp'].includes(ev.key)) return; const l = [...$('werkzeugleiste').querySelectorAll('button')], i = l.indexOf(document.activeElement); if (i >= 0) { ev.preventDefault(); l[(i + (ev.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); } });
$('ansichten').addEventListener('click', ev => { const b = ev.target.closest('[data-ansicht]'); if (b) ansicht(b.dataset.ansicht); });
$('btnUndo').onclick = rueckgaengig; $('btnRedo').onclick = wiederholen; $('btnPdf').onclick = drucken;
$('btnAnfrage').onclick = anfrageStarten; $('btnKonto').onclick = () => (nutzer ? projekteZeigen(true) : anmeldenAblauf());
$('btnHilfe').onclick = () => hilfe(!hilfeStand.offen);
$('btnProjekte').onclick = () => projekteZeigen(true); $('schleier').onclick = () => projekteZeigen(false);
$('projektName').addEventListener('change', ev => aendern(p => { p.name = ev.target.value.trim().slice(0, 80) || 'Umkleide'; }));
addEventListener('keydown', ev => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || $('dialog').open) return;
  const cmd = ev.metaKey || ev.ctrlKey, k = ev.key;
  if (cmd && k.toLowerCase() === 'z') { ev.preventDefault(); if (ev.shiftKey) wiederholen(); else rueckgaengig(); return; }
  if (cmd && k.toLowerCase() === 'y') { ev.preventDefault(); wiederholen(); return; }
  if (cmd && k.toLowerCase() === 'd') { ev.preventDefault(); duplizieren(); return; }
  if (cmd && k.toLowerCase() === 'a') { ev.preventDefault(); app.waehleViele(V().elemente.map(e => e.id), false); return; }
  if (k === 'Escape') { if (ui.modus === 'raum') { if (!plan.werkzeuge.abbrechen()) { if (ui.werkzeug !== 'waehlen') werkzeugWaehlen('waehlen'); else app.raumWaehle(null); } } else if (ui.modus !== 'auswahl') modus('auswahl'); else if (!$('projekte').hidden) projekteZeigen(false); else app.waehleViele([], false); return; }
  if (k === 'Delete' || k === 'Backspace') { if (ui.modus === 'raum' && ['innenwand', 'oeffnung', 'pfeiler', 'objekt'].includes(ui.raumAuswahl?.art)) { ev.preventDefault(); document.querySelector('#inhalt [data-aktion="raumTeilWeg"]')?.click(); return; } if (ui.auswahl.size) { ev.preventDefault(); loeschen(); } return; }
  if (k === 'r' || k === 'R') { drehen(ev.shiftKey ? -90 : 90); return; }
  if (['1', '2', '3', '4'].includes(k)) { ansicht(['3d', 'seite', 'plan', 'beides'][Number(k) - 1]); return; }
  const pfeil = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (pfeil && ui.auswahl.size) { ev.preventDefault(); const s = ev.shiftKey ? 100 : 10; aendern((_, v) => { for (const e of v.elemente) if (ui.auswahl.has(e.id)) { e.x += pfeil[0] * s; e.y += pfeil[1] * s; } }, { panel: false }); }
});

/* Kleine Dialoge (Eingabe, Bestätigung) */
function frage(titel, wert, einheit) {
  return new Promise(res => {
    const d = $('dialog'); d.className = 'rp-dialog';
    d.innerHTML = `<form method="dialog"><div class="kopf"><h2>${esc(titel)}</h2></div><div class="koerper"><label class="feld"><span class="eingabe"><input name="w" value="${esc(wert)}" ${einheit ? 'inputmode="decimal"' : ''} autocomplete="off"><span class="einheit">${esc(einheit)}</span></span></label></div><div class="fuss"><button type="button" class="knopf zart" onclick="this.closest('dialog').close('')">Abbrechen</button><button class="knopf primaer" value="ok">Übernehmen</button></div></form>`;
    d.onclose = () => res(d.returnValue === 'ok' ? d.querySelector('input').value : null);
    d.returnValue = ''; d.showModal(); d.querySelector('input').select();   // Esc lässt returnValue sonst vom letzten Dialog stehen
  });
}
function frageJa(titel, text) {
  return new Promise(res => {
    const d = $('dialog'); d.className = 'rp-dialog';
    d.innerHTML = `<form method="dialog"><div class="kopf"><h2>${esc(titel)}</h2></div><div class="koerper"><p class="lead" style="margin:0">${esc(text)}</p></div><div class="fuss"><button type="button" class="knopf zart" onclick="this.closest('dialog').close('')">Abbrechen</button><button class="knopf primaer gefahr" value="ok">Löschen</button></div></form>`;
    d.onclose = () => res(d.returnValue === 'ok'); d.returnValue = ''; d.showModal();
  });
}

/** Planvorlage verkleinert auf diesem Gerät merken (der Speicher des Browsers ist klein) */
function bildMerken(id, bild) {
  if (!bild) { S.bildSpeichern(id, null); return; }
  const img = new Image(); img.onload = () => { const f = Math.min(1, 1300 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); S.bildSpeichern(id, { ...bild, url: c.toDataURL('image/jpeg', 0.72) }); }; img.src = bild.url;
}
/* Schnittstelle für den Grundriss-Import (ki.js) */
const kiApp = {
  get plan() { return plan; }, toast, frage, esc,
  raumUebernehmen(raum, bild, in3d = false) {
    ui.raumAuswahl = null; ui.werkzeug = 'waehlen';
    aendern(p => { p.raum = { pfeiler: [], oeffnungen: [], innenwaende: [], objekte: [], raeume: [], ...raum, name: raum.name || p.raum.name }; });
    ui.hintergrund = bild; bildMerken(P.id, bild); plan.setHintergrund(bild);
    raumSchluessel = ''; ui.schritt = 'raum'; ui.modus = 'raum'; aktualisieren(); ansicht(in3d && !breit() ? '3d' : breit() ? 'beides' : 'plan'); requestAnimationFrame(() => { szene.einpassen(); plan.einpassen(); }); panelZeigen();
  },
  auffrischen() { raumSchluessel = ''; plan.setHintergrund(ui.hintergrund); werkzeugeZeigen(); aktualisieren(); plan.einpassen(); },
  jsonImport() { $('dialog').close(); grundrissDialog(kiApp); },
  ansichtPlan() { ansicht('plan'); },
  set nachzeichnen(fn) { app.nachzeichnen = fn; }, set nachzeichnenHover(fn) { app.nachzeichnenHover = fn; },
};

/* Start */
const szene = createSzene3D($('v3d'), app);
const plan = createPlan2D($('v2d'), app);
// Aus dem Konfigurator: ?a=3&b=300&u=sitzbank&v=zylinder&k=7035&t=5010 übernimmt den dort gewählten Produkt als Produktausführung
async function start() {
  const [, ich] = await Promise.all([produktLaden(), requestJson('/api/auth/ich', { timeoutMs: 10000 }).catch(() => null)]);
  nutzer = kontoFaehig(ich?.user);
  if (nutzer?.kind === 'staff') $('btnAnfrage').querySelector('span').textContent = 'Als Vorgänge anlegen';
  // Link mit ?projekt=<Konto-Id> (Portal, Mitarbeiterbereich, Papierkorb): Projekt aus dem Konto öffnen
  const pid = new URLSearchParams(location.search).get('projekt');
  if (pid) {
    history.replaceState(null, '', location.pathname);
    if (!nutzer && !(await anmelden({ grund: 'Bitte melden Sie sich an, um diese Raumplanung zu öffnen.' }))) toast('Ohne Anmeldung lässt sich diese Raumplanung nicht öffnen.');
    else {
      if (!nutzer) { try { nutzer = kontoFaehig((await requestJson('/api/auth/ich')).user); } catch { nutzer = null; } }
      try { const q = await S.kontoLaden(pid); const c = projekte.find(p => p.konto?.id === pid); if (c) Object.assign(c, q, { id: c.id }); else projekte.unshift(q); P = c || q; }
      catch (e) { toast(e.message); }
    }
  }
  kontoAnzeige();
  if (nutzer && P.konto) await S.kontoListe().then(l => { kontoProjekte = l; const it = l.find(x => x.id === P.konto.id); if (it && it.version > P.konto.version) return kontoProjektOeffnen(it.id, true); }).catch(() => {});
  const q = new URLSearchParams(location.search), k = { a: 'abteile', b: 'abteilbreite', u: 'unterbau', v: 'verschluss', k: 'korpus', t: 'tuer' };
  if ([...q.keys()].some(x => k[x])) {
    const werte = werteBereinigen(Object.fromEntries(Object.entries(k).filter(([x]) => q.has(x)).map(([x, c]) => [c, q.get(x)])));
    const v = V(), gleich = v.typen.find(t => JSON.stringify(t.werte) === JSON.stringify(werte));
    if (gleich) ui.artAktiv = gleich.id;
    else { const t = S.neueArt(werte); v.typen.push(t); ui.artAktiv = t.id; ui.artOffen = t.id; }
    ui.schritt = 'spinde'; history.replaceState(null, '', location.pathname);
  }
  ui.hintergrund = S.bildLaden(P.id);
  const kommtZurueck = new URLSearchParams(location.search).has('uebernahme');
  rueckkehrUebernehmen();
  if (ui.schritt === 'raum') { ui.modus = 'raum'; aktualisieren(); ansicht(breit() ? 'beides' : 'plan'); } else { aktualisieren(); ansicht('3d'); }
  speichern();
  if (!kommtZurueck && !pid && frisch()) start0();
}
/** Noch nichts geplant: Startauswahl zeigen */
const frisch = () => !P.konto && !(P.raum.innenwaende || []).length && P.raum.vorlage === 'rechteck' && !P.varianten.some(v => v.elemente.length) && P.ablage !== 'gespeichert';
function start0() {
  startAuswahl({ dialog: $('dialog'), umrissBild, hatProjekte: projekte.some(p => p !== P && p.ablage === 'gespeichert') || !!nutzer, hochladen: f => kiStarten(kiApp, f), projekte: () => projekteZeigen(true),
    vorlage: id => { if (P.raum.vorlage !== id) { aendern(p => { p.raum = { ...R.raumAusVorlage(id), hoehe: p.raum.hoehe, name: p.raum.name }; }); } szene.einpassen(); plan.einpassen(); } });
}
if (bereich === 'rack') { const logo = document.querySelector('.gh-logo'); logo.href = '/rack'; logo.querySelector('img').src = '/assets/img/schaefer-it-systems-logo.png'; logo.querySelector('img').alt = 'SCHÄFER IT-Systems'; }
$('btnSpeichern').onclick = async () => { const name = await frage('Raumplanung speichern',P.name,'');if(!name?.trim())return;P.name=name.trim().slice(0,80);P.ablage='gespeichert';speichernSofort();if(nutzer){if(P.konto)await kontoSync();else await insKonto(P);}aktualisieren();toast('Raumplanung unter ihrem Namen gespeichert.'); };
window.addEventListener('pagehide', speichernSofort);
document.addEventListener('visibilitychange', () => { if (document.hidden) speichernSofort(); });
start().catch(e => { console.error(e); $('fehler').hidden = false; });
