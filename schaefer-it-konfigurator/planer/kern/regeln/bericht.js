/* =====================================================================
   Prüfbericht: Ergebnis je Regel für Druck, CSV und die Bereichsliste
   ---------------------------------------------------------------------
   regelnNach(hinweise, { projekt }) → [{ id, name, ampel, regeln: [{ regel, name, quelle, ergebnis, hinweise }] }]   je Bereich
     ergebnis   'fehler' | 'warnung' | 'info' | 'kenntnis' (alles begründet) | 'ok' | 'ohne' (kein Hinweis)
   berichtVon(p, raeume)   → { am, projekt, ampel, teile: [{ raum | null, ampel, bereiche, grenzen, offen }], annahmen }
   berichtCsv(bericht)     → Text mit Strichpunkt, eine Zeile je Hinweis oder Regel
   ===================================================================== */
import { ANNAHMEN, annahmenVon } from '../modell.js';
import { BEREICHE, RANG, REGELN_VERZEICHNIS, ampel, projektPruefen, raumPruefen } from '../pruefung.js';
import { VORLAUF } from './betrieb.js';
import { GRENZEN, geaendert, grenzenVon } from './grenzen.js';
import { de } from './hinweis.js';

export const PROJEKT_REGEL = new Set(['aufgestellt', 'varianten', 'angebotsluecken']);
export const ERGEBNIS = { fehler: 'Fehler', warnung: 'Hinweis', info: 'Zu beachten', kenntnis: 'Zur Kenntnis genommen', ok: 'In Ordnung', ohne: 'Ohne Befund' };

function ergebnisVon(l) {
  if (!l.length) return 'ohne';
  const offen = l.filter(x => !x.kenntnis);
  if (!offen.length) return 'kenntnis';
  const schlimm = offen.reduce((a, x) => (RANG[x.art] > RANG[a.art] ? x : a)).art;
  return schlimm === 'ok' && l.some(x => x.kenntnis) ? 'kenntnis' : schlimm;
}
export function regelnNach(hinweise, { projekt = false } = {}) {
  return Object.entries(BEREICHE).map(([id, name]) => {
    const regeln = Object.entries(REGELN_VERZEICHNIS).filter(([regel, r]) => r.bereich === id && PROJEKT_REGEL.has(regel) === projekt).map(([regel, r]) => {
      const l = hinweise.filter(x => x.regel === regel);
      return { regel, name: r.name, quelle: r.quelle, ergebnis: ergebnisVon(l), hinweise: l };
    });
    return { id, name, regeln, ampel: ampel(regeln.flatMap(r => r.hinweise)) };
  }).filter(b => b.regeln.length);
}

export const wertMit = (g, v) => (g.klasse === 'O' && !v ? 'nicht bekannt' : `${de(v, 2)}${g.einheit ? ` ${g.einheit}` : ''}`);
const grenzenListe = raum => {
  const eigen = new Set(geaendert(raum));
  const werte = grenzenVon(raum);
  return Object.entries(GRENZEN).map(([id, g]) => ({ id, name: g.name, wert: wertMit(g, werte[id]), vorgabe: wertMit(g, g.wert), geaendert: eigen.has(id), klasse: g.klasse, quelle: g.quelle }));
};

/** raeume = Räume des Projekts, die in den Bericht gehören. mitProjekt = auch, was nicht zu einem Raum gehört */
export function berichtVon(p, raeume, { mitProjekt = true, am = new Date() } = {}) {
  const teile = raeume.map(raum => {
    const l = raumPruefen(p, raum);
    const offen = new Map(l.flatMap(x => x.annahmen.map(a => [a.nr, a.text])));
    return { raum, ampel: ampel(l), bereiche: regelnNach(l), grenzen: grenzenListe(raum), offen: [...offen].sort((a, b) => a[0] - b[0]).map(([nr, text]) => ({ nr, text })), vorlauf: raum.strom?.energie?.vorlauf ?? VORLAUF };
  });
  const ganz = mitProjekt ? projektPruefen(p) : [];
  if (mitProjekt) teile.push({ raum: null, ampel: ampel(ganz), bereiche: regelnNach(ganz, { projekt: true }), grenzen: [], offen: [] });
  const werte = annahmenVon(p);
  return {
    am, projekt: { name: p.name, kunde: p.kunde, ort: p.ort, stand: p.geaendert }, ampel: ampel([...raeume.flatMap(r => raumPruefen(p, r)), ...ganz]), teile,
    annahmen: ['zuluft', 'wachstum'].map(id => ({ name: ANNAHMEN[id].name, wert: `${de(werte[id], 1)} ${ANNAHMEN[id].einheit}`, quelle: ANNAHMEN[id].quelle, geaendert: werte[id] !== ANNAHMEN[id].wert })),
  };
}

/** Text für eine Zelle; ein Zeichen wie = am Anfang darf in Excel keine Formel werden */
const zelle = x => {
  const t = String(x ?? '').replace(/\r?\n/g, ' ');
  const s = /^[=+\-@\t]/.test(t) ? `'${t}` : t;
  return /[;"]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const tag = d => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
export function berichtCsv(b) {
  const zeilen = [['Datum', 'Stand der Planung', 'Projekt', 'Raum', 'Bereich', 'Regel', 'Ergebnis', 'Wert', 'Hinweis', 'Begründung', 'Quelle']];
  const stand = b.projekt.stand ? `${tag(b.projekt.stand)}, ${new Date(b.projekt.stand).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : '';
  const dazu = (raum, ...rest) => zeilen.push([tag(b.am), stand, b.projekt.name, raum, ...rest]);
  for (const t of b.teile) {
    const raum = t.raum?.name || 'Ganzes Projekt';
    for (const bereich of t.bereiche) {
      for (const r of bereich.regeln) {
        if (!r.hinweise.length) dazu(raum, bereich.name, r.name, ERGEBNIS.ohne, '', '', '', r.quelle);
        for (const x of r.hinweise) dazu(raum, bereich.name, r.name, x.kenntnis ? ERGEBNIS.kenntnis : ERGEBNIS[x.art], x.wert, [x.titel === r.name ? '' : x.titel, x.text].filter(Boolean).join(': '), x.kenntnis ? `${x.kenntnis.grund} (${tag(x.kenntnis.am)})` : '', x.quelle);
      }
    }
    for (const g of t.grenzen) dazu(raum, 'Grenzwerte', g.name, g.geaendert ? 'Geändert' : 'Vorgabe', g.wert, g.geaendert ? `Vorgabe: ${g.vorgabe}` : '', '', g.quelle);
    for (const o of t.offen) dazu(raum, 'Annahmen', `Offener Punkt ${o.nr}`, 'Noch zu klären', '', o.text, '', 'Liste der offenen Punkte');
  }
  for (const a of b.annahmen) dazu('Ganzes Projekt', 'Annahmen', a.name, a.geaendert ? 'Geändert' : 'Vorgabe', a.wert, '', '', a.quelle);
  return `﻿${zeilen.map(z => z.map(zelle).join(';')).join('\r\n')}\r\n`;
}
