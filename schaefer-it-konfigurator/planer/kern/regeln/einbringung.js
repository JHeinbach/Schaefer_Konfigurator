/* =====================================================================
   Prüfregel: Kommt jeder Schrank durch die Raumtür?
   ---------------------------------------------------------------------
   wegDurchTuer({ breite, tiefe, hoehe }, { tuerbreite, tuerhoehe, raumhoehe, spiel }) →
     { art: 'palette' | 'aufrecht' | 'gekippt' | 'schmal' | 'niedrig' | 'raum', winkel, aufrichten, durch }
   Aufrecht geht die kleinere Seite durch die Tür, auf der Palette kommen 160 mm Höhe dazu (Checkliste für Anlieferbedingungen).
   Gekippt um den Winkel α ist der Schrank H · cos α + D · sin α hoch (D = Seite, über die er kippt). Zum Aufrichten braucht der Raum die Diagonale √(H² + D²).
   ===================================================================== */
import { REGELN } from '../pruefung.js';
import { grenzenVon } from './grenzen.js';
import { aufzaehlen, de, hinweis, mm } from './hinweis.js';
import { lageVon } from './lage.js';

/** Höhe der Palette in mm: Checkliste für Anlieferbedingungen, Stand 09.2021 */
export const PALETTE = 160;
const TUER = 1010;

/** Kleinster Winkel in Grad, bei dem ein gekippter Schrank unter die Tür passt, null = passt nie */
export function kippwinkel(H, D, tuer) {
  if (H <= tuer) return 0;
  if (D > tuer) return null;
  const diagonale = Math.hypot(H, D);
  return (Math.acos(Math.min(1, tuer / diagonale)) + Math.atan2(D, H)) * 180 / Math.PI;
}

export function wegDurchTuer(m, { tuerbreite, tuerhoehe, raumhoehe, spiel }) {
  const schmal = Math.min(m.breite, m.tiefe);
  if (schmal + spiel > tuerbreite) return { art: 'schmal', durch: schmal };
  if (m.hoehe + PALETTE <= tuerhoehe) return { art: 'palette', durch: schmal };
  if (m.hoehe <= tuerhoehe) return { art: 'aufrecht', durch: schmal };
  // Kippen über die eine oder die andere Seite: Die jeweils andere muss durch die Türbreite passen
  const wege = [[m.breite, m.tiefe], [m.tiefe, m.breite]].filter(([quer]) => quer + spiel <= tuerbreite).map(([quer, D]) => ({ durch: quer, D, winkel: kippwinkel(m.hoehe, D, tuerhoehe), aufrichten: Math.hypot(m.hoehe, D) })).filter(w => w.winkel !== null).sort((a, b) => a.aufrichten - b.aufrichten);
  if (!wege.length) return { art: 'niedrig', durch: schmal };
  const w = wege[0];
  return { ...w, art: w.aufrichten > raumhoehe ? 'raum' : 'gekippt' };
}

export function einbringungRegeln(p, raum) {
  const l = lageVon(p, raum);
  if (!l.tueren.length) return [];
  const g = grenzenVon(raum);
  const tuer = [...l.tueren].sort((a, b) => b.objekt.breite - a.objekt.breite)[0].objekt;
  // Schränke gleicher Größe brauchen nur einen Hinweis
  const groessen = new Map();
  const dazu = (masse, name, ziel, loesung) => {
    const key = [masse.breite, masse.tiefe, masse.hoehe].map(Math.round).join('x');
    if (!groessen.has(key)) groessen.set(key, { masse, namen: [], ziel, loesung });
    groessen.get(key).namen.push(name);
  };
  for (const t of l.typen) if (t.daten.eintrag.aufstellung === 'boden') dazu(t.daten.masse, t.name, { art: 'schrank', id: t.schrank.id }, t.daten.eintrag.gruppe === 'loesung');
  if (l.kuehler) dazu({ breite: 300, tiefe: Number(l.w.tiefe), hoehe: l.w.kuehlerart === 'hpc' ? 2200 : Number(l.w.hoehe) }, 'SideCooler', null, false);
  for (const d of l.dinge) if (d.eintrag?.aufstellung === 'boden' && !d.schrank && d.eintrag.gruppe === 'kuehlung') dazu(d.masse, d.name, { art: 'objekt', id: d.id }, false);
  if (!groessen.size) return [];

  const aus = [];
  for (const [key, q] of groessen) {
    const { masse: m } = q;
    const w = wegDurchTuer(m, { tuerbreite: tuer.breite, tuerhoehe: g.tuerhoehe, raumhoehe: raum.hoehe, spiel: g.spiel });
    if (w.art === 'palette') continue;
    const wer = aufzaehlen(q.namen);
    const mehrere = new Set(q.namen).size > 1;
    const rechnung = [
      ['Schrank, Breite × Tiefe × Höhe', `${de(m.breite)} × ${de(m.tiefe)} × ${de(m.hoehe)} mm`],
      ['Raumtür, Breite × Höhe', `${de(tuer.breite)} × ${de(g.tuerhoehe)} mm`],
      ['Aufrecht auf der Palette', `${de(m.hoehe)} + ${PALETTE} = ${mm(m.hoehe + PALETTE)}`],
      ['Schmale Seite mit Luft', `${de(w.durch)} + ${de(g.spiel)} = ${mm(w.durch + g.spiel)}`],
      ...(w.winkel ? [['Kippen über', mm(w.D)], ['Nötiger Winkel', `${de(Math.ceil(w.winkel))}°`], ['Zum Aufrichten', `√(${de(m.hoehe)}² + ${de(w.D)}²) = ${mm(Math.ceil(w.aufrichten))}`], ['Raumhöhe', mm(raum.hoehe)]] : []),
    ];
    const grund = { id: `einbringung-${key}`, ziel: q.ziel || { art: 'objekt', id: tuer.id }, rechnung };
    const breiter = Math.max(TUER, Math.ceil((Math.min(m.breite, m.tiefe) + g.spiel) / 10) * 10);
    if (w.art === 'aufrecht') aus.push(hinweis('einbringung', 'info', 'Ohne Palette durch die Tür', { ...grund, text: `${wer} ${mehrere ? 'passen' : 'passt'} aufrecht durch die Tür, aber nicht auf der Palette. Vor der Tür abladen und von Hand einbringen.` }));
    else if (w.art === 'gekippt') aus.push(hinweis('einbringung', 'info', 'Gekippt durch die Tür', { ...grund, text: `${wer} ${mehrere ? 'müssen' : 'muss'} leer um etwa ${de(Math.ceil(w.winkel))}° gekippt werden. Der Raum ist hoch genug zum Aufrichten.` }));
    else if (w.art === 'raum') aus.push(hinweis('einbringung', 'warnung', 'Raum zu niedrig zum Aufrichten', { ...grund, text: `${wer}: gekippt durch die Tür geht, zum Aufrichten ${mehrere ? 'brauchen sie' : 'braucht der Schrank'} aber ${mm(Math.ceil(w.aufrichten))} Raumhöhe.` }));
    else if (w.art === 'niedrig') aus.push(hinweis('einbringung', 'warnung', 'Raumtür zu niedrig', { ...grund, text: `${wer} ${mehrere ? 'passen' : 'passt'} weder aufrecht noch gekippt durch die ${mm(g.tuerhoehe)} hohe Tür.` }));
    else if (q.loesung) aus.push(hinweis('einbringung', 'info', 'Passt nicht am Stück durch die Tür', { ...grund, text: `${wer} ${mehrere ? 'sind' : 'ist'} breiter als die Raumtür. Ob die Lieferung in Teilen möglich ist, klärt der Vertrieb.` }));
    else aus.push(hinweis('einbringung', 'warnung', 'Raumtür zu schmal', { ...grund, text: `${wer} ${mehrere ? 'brauchen' : 'braucht'} mindestens ${mm(Math.min(m.breite, m.tiefe) + g.spiel)}, die Raumtür ist ${mm(tuer.breite)} breit.`, vorschlag: { titel: `Raumtür auf ${mm(breiter)} verbreitern`, befehl: 'objekt.aendern', args: { objekt: tuer.id, breite: breiter } } }));
  }
  if (!aus.length) aus.push(hinweis('einbringung', 'ok', 'Weg durch die Raumtür', { wert: 'passt', text: 'Alle Schränke passen aufrecht auf der Palette durch die Tür.', rechnung: [['Raumtür, Breite × Höhe', `${de(tuer.breite)} × ${de(g.tuerhoehe)} mm`]] }));
  return aus;
}
REGELN.push(einbringungRegeln);
