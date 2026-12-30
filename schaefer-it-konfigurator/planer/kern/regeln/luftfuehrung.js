/* =====================================================================
   Prüfregeln: Blindblenden und Schottung, Luftrichtung der Geräte und der Reihen
   ===================================================================== */
import { brauchtSchott } from '../../../werkzeug/bau/raumplan.js';
import { REGELN } from '../pruefung.js';
import { auslastung } from '../schrankwerte.js';
import { aufzaehlen, de, hinweis, mm } from './hinweis.js';
import { abstand, draussen, lageVon } from './lage.js';

/** So nah wirkt warme Abluft auf die Front der nächsten Reihe (mm), wie die Suche nach Gängen in raumplan.js */
const NAH = 2400;

function blenden(raum, l) {
  const racks = l.typen.filter(t => t.inReihe && t.schrank.produkt === 'is1-rack');
  if (!racks.length) return [];
  const noetig = brauchtSchott(l.plan, l.w);
  const offen = racks.map(t => ({ t, he: Math.max(0, t.daten.frei - t.daten.blenden) })).filter(x => x.he > 0);
  const ohneSchott = racks.filter(t => t.daten.v.schottung !== 'ja');
  const summe = offen.reduce((a, x) => a + x.he * x.t.zahl, 0);
  const rechnung = [['Freie Höheneinheiten ohne Blende', de(summe)], ['Schränke ohne Schottset', de(ohneSchott.reduce((a, t) => a + t.zahl, 0))], ...offen.slice(0, 4).map(x => [x.t.name, `${de(x.he)} HE offen${x.t.zahl > 1 ? `, ${de(x.t.zahl)} Mal` : ''}`])];
  if (!summe && !ohneSchott.length) return [hinweis('blenden', 'ok', 'Blindblenden und Schottung', { wert: 'kalt und warm getrennt', text: 'Alle freien Höheneinheiten sind geschlossen.', rechnung })];
  const was = [ohneSchott.length && 'Schottsets', summe && 'Blindblenden'].filter(Boolean).join(' und ');
  return [hinweis('blenden', noetig ? 'warnung' : 'info', `${was} fehlen`, {
    wert: summe ? `${de(summe)} HE offen` : '',
    text: `${noetig ? 'Mit Einhausung oder SideCooler sind sie nötig.' : 'Warme Abluft kann durch die Schränke nach vorn strömen.'} Betroffen: ${aufzaehlen([...new Set([...offen.map(x => x.t.name), ...ohneSchott.map(t => t.name)])])}.`,
    ziel: { art: 'schrank', id: (offen[0]?.t || ohneSchott[0]).schrank.id }, rechnung,
    vorschlag: { titel: 'Blenden und Schottsets planen', befehl: 'klima.uebernehmen', args: { raum: raum.id, schottung: 'ja' } },
  })];
}

function geraete(p, l) {
  const gemischt = l.typen.map(t => ({ t, a: auslastung(p, t.schrank) })).filter(({ a }) => a.luft.verkehrt.length && a.geraete > a.luft.verkehrt.length);
  if (!gemischt.length) return l.typen.some(t => t.daten.s.watt > 0) ? [hinweis('luftrichtung', 'ok', 'Luftrichtung der Geräte', { wert: 'einheitlich', text: 'Kein Gerät bläst gegen die Richtung der anderen.' })] : [];
  return gemischt.map(({ t, a }) => {
    const n = a.luft.verkehrt.length;
    const watt = a.luft.verkehrt.reduce((s, q) => s + (q.einbau?.watt ?? 0), 0);
    return hinweis('luftrichtung', 'info', `${t.name}: Luft in beide Richtungen`, {
      id: `luftrichtung-${t.schrank.id}`, wert: `${de(n)} ${n === 1 ? 'Gerät' : 'Geräte'}`, ziel: { art: 'schrank', id: t.schrank.id },
      text: `${n === 1 ? 'Ein Gerät bläst' : `${de(n)} Geräte bläst`.replace('bläst', 'blasen')} von hinten nach vorn. Bitte Geräte mit gleicher Luftrichtung wählen oder sie umgekehrt einbauen.`,
      rechnung: [['Geräte im Schrank', de(a.geraete)], ['Von hinten nach vorn', de(n)], ...(watt ? [['Ihre Leistung', `${de(watt)} W`]] : [])],
    });
  });
}

function reihen(raum, l) {
  const r = l.dinge.filter(d => d.art === 'reihe');
  if (r.length < 2) return [];
  const aus = [];
  for (const d of r) {
    const { mm: ab, zu } = abstand(d.kasten, d.r, l.dinge.filter(x => x !== d && !draussen(x)), l.raum);
    if (!zu || zu.art !== 'reihe' || zu.r !== d.r || ab > NAH) continue;
    aus.push(hinweis('reihenrichtung', 'warnung', `${d.name} saugt warme Luft an`, {
      id: `reihenrichtung-${d.id}`, ziel: { art: 'reihe', id: d.id }, text: `${zu.name} bläst ihre warme Abluft vor die Front von ${d.name}. Besser stehen sich zwei Fronten gegenüber.`,
      rechnung: [['Abstand der Reihen', mm(ab)], [`Front von ${d.name}`, `zeigt auf den Rücken von ${zu.name}`]],
      vorschlag: r.length === 2 ? { titel: `${zu.name} umdrehen`, befehl: 'reihe.aendern', args: { reihe: zu.id, r: (zu.r + 2) % 4 } } : null,
    }));
  }
  return aus.length ? aus : [hinweis('reihenrichtung', 'ok', 'Richtung der Reihen', { wert: 'passt', text: 'Keine Reihe bläst ihre Abluft vor die Front einer anderen.' })];
}

export function luftfuehrungRegeln(p, raum) {
  const l = lageVon(p, raum);
  return [...blenden(raum, l), ...geraete(p, l), ...reihen(raum, l)];
}
REGELN.push(luftfuehrungRegeln);
