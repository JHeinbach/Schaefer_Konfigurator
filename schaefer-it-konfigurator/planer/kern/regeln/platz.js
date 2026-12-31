/* =====================================================================
   Prüfregeln: Platz und Wege
   ---------------------------------------------------------------------
   aufstellung       Hinweise aus werkzeug/bau/raumplan.js pruefen(): Überschneidungen, Gänge, Einhausung
   ueberschneidung   frei Gestelltes untereinander, außerhalb des Raums oder vor einer Raumtür
   freiraum          Platz vor und hinter freien Schränken
   raumtuer, fluchtweg, fluchtlaenge, tuerbreite      ASR A2.3
   wartung           Flächen um Kühler und Kaltwassersätze
   ===================================================================== */
import { PLATZ, gaenge, pruefen } from '../../../werkzeug/bau/raumplan.js';
import { reihenAngleichen } from '../../../werkzeug/bau/raumpruefung.js';
import { grundflaeche } from '../bruecke.js';
import { platzMasse, platzMitte } from '../geometrie.js';
import { REGELN } from '../pruefung.js';
import { grenzenVon } from './grenzen.js';
import { aufzaehlen, de, hinweis, mm } from './hinweis.js';
import { abstand, draussen, lageVon, schneiden } from './lage.js';
import { vorSeite, wegnetz } from './wege.js';

const VOR_TUER = 1000;
const TUER = 1010;
/** Art eines Hinweises aus pruefen(): [Muster, Kurzname, Stufe, Titel] */
const ARTEN = [
  [/ragt aus/, 'ragt', 'fehler', 'Reihe passt nicht in den Raum'],
  [/überschneiden/, 'ueber', 'fehler', 'Reihen überschneiden sich'],
  [/Säule/, 'saeule', 'fehler', 'Reihe steht in einer Säule'],
  [/versperrt/, 'tuer', 'fehler', 'Raumtür versperrt'],
  [/: vorn nur/, 'vorn', 'warnung', 'Zu wenig Platz vorn'],
  [/: hinten nur/, 'hinten', 'warnung', 'Zu wenig Platz hinten'],
  [/Lücke/, 'luecke', 'warnung', 'Lücke im Kaltgang'],
  [/Dachelemente/, 'teilung', 'warnung', 'Einhausung passt nicht'],
  [/Einhausung/, 'gang', 'warnung', 'Einhausung passt nicht'],
];

function aufstellung(p, raum, l) {
  if (!raum.reihen.length) return [];
  const angleichen = () => l.w.einhausung === 'kalt' && gaenge(l.plan, l.w).some(g => !g.passt || !g.teilung) && reihenAngleichen(l.plan, l.w);
  let angeboten = false;
  const zaehler = new Map();
  const aus = pruefen(l.plan, l.w).map(h => {
    const [, kurz, art, titel] = ARTEN.find(([m]) => m.test(h.text)) || [null, 'platz', 'warnung', 'Aufstellung'];
    const reihe = raum.reihen[h.reihe];
    const ding = reihe && l.dinge.find(d => d.id === reihe.id);
    let id = `aufstellung-${kurz}${reihe ? `-${reihe.id}` : ''}`;
    zaehler.set(id, (zaehler.get(id) || 0) + 1);
    if (zaehler.get(id) > 1) id += `-${zaehler.get(id)}`;
    let vorschlag = null;
    if (['gang', 'teilung', 'luecke'].includes(kurz) && !angeboten && angleichen()) {
      vorschlag = { titel: 'Reihen angleichen', befehl: 'gang.angleichen', args: { raum: raum.id } };
      angeboten = true;
    } else if (kurz === 'ragt' && ding) {
      const passt = (a, b, jetzt, rand) => Math.min(60000, Math.max(jetzt, Math.ceil((Math.max(Math.abs(a), Math.abs(b)) * 2 + rand) / 100) * 100));
      const args = { raum: raum.id, breite: passt(ding.kasten.x0, ding.kasten.x1, raum.breite, 200), tiefe: passt(ding.kasten.z0, ding.kasten.z1, raum.tiefe, 200) };
      vorschlag = { titel: `Raum auf ${de(args.breite)} × ${de(args.tiefe)} mm vergrößern`, befehl: 'raum.aendern', args, nurEinzeln: true };
    }
    const seite = kurz === 'vorn' || kurz === 'hinten' ? abstand(ding.kasten, (ding.r + (kurz === 'vorn' ? 0 : 2)) % 4, l.dinge.filter(d => !draussen(d)), l.raum) : null;
    return hinweis('aufstellung', art, titel, {
      id, text: h.text, ziel: reihe ? { art: 'reihe', id: reihe.id } : null, vorschlag,
      rechnung: seite ? [['Freier Platz', mm(seite.mm)], ['Nötig', mm(PLATZ[kurz])], ['Es fehlen', mm(PLATZ[kurz] - seite.mm)]] : [],
    });
  });
  if (aus.length) return aus;
  return [hinweis('aufstellung', 'ok', 'Aufstellung', { wert: 'passt', text: `${l.plan.length === 1 ? 'Die Reihe hat' : l.plan.length === 2 ? 'Beide Reihen haben' : `Alle ${l.plan.length} Reihen haben`} vorn und hinten genug Platz.` })];
}

/** Fläche vor einer Raumtür, die frei bleiben muss */
const vorTuer = t => {
  const h = t.objekt.breite / 2;
  return t.wand % 2 ? { x0: t.x - (t.wand === 1 ? VOR_TUER : 0), x1: t.x + (t.wand === 3 ? VOR_TUER : 0), z0: t.z - h, z1: t.z + h } : { x0: t.x - h, x1: t.x + h, z0: t.z - (t.wand === 2 ? VOR_TUER : 0), z1: t.z + (t.wand === 0 ? VOR_TUER : 0) };
};

function ueberschneidung(p, raum, l) {
  const frei = l.dinge.filter(d => d.art === 'objekt' && !d.bau && !draussen(d) && d.objekt.produkt !== 'backcooler');
  const umluft = l.dinge.filter(d => d.art === 'umluft');
  if (!frei.length && !umluft.length) return [];
  const aus = [];
  const R = l.raum;
  for (const d of [...frei, ...umluft]) {
    const k = d.kasten;
    if (k.x0 < R.x0 - 1 || k.x1 > R.x1 + 1 || k.z0 < R.z0 - 1 || k.z1 > R.z1 + 1) aus.push(hinweis('ueberschneidung', 'fehler', `${d.name} ragt aus dem Raum`, { id: `ueberschneidung-raum-${d.id}`, text: `${d.name} steht zum Teil außerhalb der Wände.`, ziel: { art: 'objekt', id: d.id } }));
    for (const t of l.tueren) if (schneiden(k, vorTuer(t))) aus.push(hinweis('ueberschneidung', 'fehler', `${d.name} versperrt die Raumtür`, { id: `ueberschneidung-tuer-${d.id}`, text: `Vor der Raumtür müssen ${mm(VOR_TUER)} frei bleiben.`, ziel: { art: 'objekt', id: d.id } }));
  }
  frei.forEach((a, i) => {
    for (const b of [...frei.slice(i + 1), ...l.dinge.filter(d => d.bau)]) {
      if (schneiden(a.kasten, b.kasten)) aus.push(hinweis('ueberschneidung', 'fehler', `${a.name} und ${b.name} überschneiden sich`, { id: `ueberschneidung-${a.id}-${b.id}`, text: 'Beide stehen zum Teil auf derselben Fläche.', ziel: { art: 'objekt', id: a.id } }));
    }
  });
  return aus.length ? aus : [hinweis('ueberschneidung', 'ok', 'Überschneidungen', { wert: 'keine' })];
}

const wohin = zu => (zu ? `bis zu ${zu.name}` : 'bis zur Wand');
function freiraum(p, raum, l) {
  const schraenke = l.dinge.filter(d => d.daten?.felder.length && d.eintrag.aufstellung === 'boden' && d.gerade);
  if (!schraenke.length) return [];
  const aus = [];
  for (const d of schraenke) {
    const andere = l.dinge.filter(x => x !== d && !draussen(x));
    const vorn = abstand(d.kasten, d.r, andere, l.raum);
    if (vorn.mm < PLATZ.vorn - 1) aus.push(hinweis('freiraum', 'warnung', `${d.name}: zu wenig Platz vorn`, {
      id: `freiraum-vorn-${d.id}`, wert: mm(vorn.mm), text: `Vorn sind es nur ${mm(vorn.mm)} ${wohin(vorn.zu)}, nötig sind ${mm(PLATZ.vorn)}.`, ziel: { art: 'objekt', id: d.id },
      rechnung: [['Freier Platz vorn', mm(vorn.mm)], ['Nötig', mm(PLATZ.vorn)]],
    }));
    if (!(d.daten.luft.hinten > 0.05)) continue;
    const hinten = abstand(d.kasten, (d.r + 2) % 4, andere, l.raum);
    if (hinten.mm < PLATZ.hinten - 1) aus.push(hinweis('freiraum', 'warnung', `${d.name}: zu wenig Platz hinten`, {
      id: `freiraum-hinten-${d.id}`, wert: mm(hinten.mm), text: `Hinten sind es nur ${mm(hinten.mm)} ${wohin(hinten.zu)}, nötig sind ${mm(PLATZ.hinten)}. Hier tritt die warme Luft aus, und die Kabel müssen erreichbar bleiben.`, ziel: { art: 'objekt', id: d.id },
      rechnung: [['Freier Platz hinten', mm(hinten.mm)], ['Nötig', mm(PLATZ.hinten)]],
    }));
  }
  return aus.length ? aus : [hinweis('freiraum', 'ok', 'Platz vor freien Schränken', { wert: 'passt' })];
}

/** Freie Stelle für eine neue Raumtür: möglichst in der Mitte einer Wand, davor 1.000 mm frei */
function platzFuerTuer(raum, l, breite) {
  for (const wand of [2, 1, 3, 0]) {
    const halb = (wand % 2 ? raum.tiefe : raum.breite) / 2 - TUER / 2 - 100;
    for (let ab = 0; ab <= halb; ab += 100) {
      for (const pos of ab ? [-ab, ab] : [0]) {
        const objekt = { art: 'tuer', wand, pos, breite: TUER, id: 'neu' };
        const [x, z] = [[pos, l.raum.z0], [l.raum.x1, pos], [pos, l.raum.z1], [l.raum.x0, pos]][wand];
        const t = { objekt, x, z, wand };
        if (!l.dinge.some(d => !draussen(d) && schneiden(d.kasten, vorTuer(t))) && wegnetz({ ...l, tueren: [t] }, breite).tueren) return { wand, pos };
      }
    }
  }
  return null;
}

function wege(p, raum, l) {
  const g = grenzenVon(raum);
  const ziele = l.dinge.filter(d => d.art === 'reihe' || d.daten?.felder.length || d.eintrag?.gruppe === 'kuehlung').filter(d => !draussen(d) && d.objekt?.produkt !== 'backcooler');
  if (!ziele.length) return [];
  if (!l.tueren.length) {
    const stelle = platzFuerTuer(raum, l, g.fluchtweg);
    return [hinweis('raumtuer', 'warnung', 'Es fehlt eine Raumtür', { text: 'Fluchtweg und Einbringung lassen sich ohne Tür nicht prüfen.', vorschlag: stelle && { titel: 'Raumtür setzen', befehl: 'objekt.neu', args: { raum: raum.id, art: 'tuer', ...stelle }, nurEinzeln: true } })];
  }
  const aus = [];
  const netz = wegnetz(l, g.fluchtweg);
  const rechnung = [['Breite des Wegs', mm(g.fluchtweg)], ['Raumtüren', de(l.tueren.length)]];
  if (!netz.tueren) {
    aus.push(hinweis('fluchtweg', 'warnung', 'Fluchtweg versperrt', { id: 'fluchtweg-tuer', text: `Vor der Raumtür ist kein ${mm(g.fluchtweg)} breiter Weg frei.`, ziel: { art: 'objekt', id: l.tueren[0].objekt.id }, rechnung }));
  } else {
    const gemeldet = new Set(pruefen(l.plan, l.w).filter(h => /ragt|überschneiden|Säule|: (vorn|hinten) nur/.test(h.text)).map(h => `${raum.reihen[h.reihe]?.id}|${/: hinten nur/.test(h.text) ? 'hinten' : /: vorn nur/.test(h.text) ? 'vorn' : ''}`));
    const erreicht = [];
    for (const d of ziele) {
      const teile = d.art === 'reihe' ? d.reihe.plaetze.map((t, i) => ({ t, i })).filter(x => x.t.typ !== 'L').map(({ t, i }) => {
        const [x, z] = platzMitte(p, raum, d.reihe, i);
        return grundflaeche({ x, z, dreh: d.r * 90 }, platzMasse(p, raum, t.typ));
      }) : [d.kasten];
      for (const [seite, r] of d.art === 'reihe' ? [['vorn', d.r], ['hinten', (d.r + 2) % 4]] : [['vorn', d.r]]) {
        if (gemeldet.has(`${d.id}|${seite}`) || gemeldet.has(`${d.id}|`)) continue;
        const wege = teile.map(k => vorSeite(netz, k, r, g.fluchtweg));
        const zu = wege.filter(v => v === null).length;
        erreicht.push(...wege.filter(v => v !== null));
        if (zu) aus.push(hinweis('fluchtweg', 'warnung', `${d.name} ist ${seite} nicht erreichbar`, {
          id: `fluchtweg-${seite}-${d.id}`, text: `Zu ${zu === teile.length ? '' : `${zu} von ${teile.length} Plätzen von `}${d.name} führt ${seite} kein ${mm(g.fluchtweg)} breiter Weg von der Raumtür.`, ziel: { art: d.art, id: d.id }, rechnung,
        }));
      }
    }
    if (!aus.length) aus.push(hinweis('fluchtweg', 'ok', 'Fluchtweg', { wert: mm(g.fluchtweg), text: 'So breit ist der Weg von der Raumtür zu jedem Schrank mindestens.', rechnung: [...rechnung, ...(erreicht.length ? [['Längster Weg zu einem Schrank', `${de(Math.max(...erreicht) / 1000, 1)} m`]] : [])] }));
    const weit = netz.weiteste.mm / 1000;
    aus.push(hinweis('fluchtlaenge', weit > g.fluchtlaenge ? 'warnung' : 'ok', 'Länge des Fluchtwegs', {
      wert: `${de(weit, 1)} m`, text: `So weit ist es vom entferntesten Punkt bis zur Raumtür. Erlaubt sind ${de(g.fluchtlaenge, 1)} m.${weit > g.fluchtlaenge ? ' Eine zweite Raumtür verkürzt den Weg.' : ''}`,
      ziel: null, lage: weit > g.fluchtlaenge ? { x0: netz.weiteste.x - 600, x1: netz.weiteste.x + 600, z0: netz.weiteste.z - 600, z1: netz.weiteste.z + 600 } : null,
      rechnung: [['Weg um die Schränke herum', `${de(weit, 1)} m`], ['Erlaubt', `${de(g.fluchtlaenge, 1)} m`]],
    }));
  }
  const noetig = g.fluchtweg < 1000 ? 800 : 900;
  const breiteste = [...l.tueren].sort((a, b) => b.objekt.breite - a.objekt.breite)[0].objekt;
  const eng = breiteste.breite < noetig;
  aus.push(hinweis('tuerbreite', eng ? 'warnung' : 'ok', 'Breite der Raumtür', {
    wert: mm(breiteste.breite), text: eng ? `Die Raumtür ist ${mm(breiteste.breite)} breit, nötig sind ${mm(noetig)}.` : '', ziel: { art: 'objekt', id: breiteste.id },
    vorschlag: eng ? { titel: `Raumtür auf ${mm(TUER)} verbreitern`, befehl: 'objekt.aendern', args: { objekt: breiteste.id, breite: TUER }, nurEinzeln: true } : null,
    rechnung: [['Breite der Tür', mm(breiteste.breite)], ['Nötig', mm(noetig)]],
  }));
  return aus;
}

const SEITEN = ['vorn', 'rechts', 'hinten', 'links'];
function wartung(p, raum, l) {
  const g = grenzenVon(raum);
  const geraete = l.dinge.filter(d => (d.eintrag?.gruppe === 'kuehlung' && d.eintrag.aufstellung === 'boden') || d.eintrag?.wartung || (d.eintrag && draussen(d)));
  if (!geraete.length) return [];
  const aus = [];
  for (const d of geraete) {
    const ziel = { art: 'objekt', id: d.id };
    if (draussen(d)) {
      if (schneiden(d.kasten, l.raum)) {
        aus.push(hinweis('wartung', 'warnung', `${d.name} gehört ins Freie`, { id: `wartung-innen-${d.id}`, text: 'Der Kaltwassersatz gibt seine Wärme an die Außenluft ab. Bitte außerhalb des Raums aufstellen.', ziel, quelle: 'Bedienungsanleitung Kaltwassersatz S. 26' }));
        continue;
      }
      if (!d.eintrag.wartung?.(d.werte)) {
        aus.push(hinweis('wartung', 'info', `${d.name}: Abstände klären`, { id: `wartung-offen-${d.id}`, text: 'Für dieses Gerät nennt keine Unterlage einen Mindestabstand. Bitte beim Service erfragen.', ziel }));
        continue;
      }
    }
    const soll = d.eintrag.wartung?.(d.werte) || { vorn: g.wartung, hinten: g.wartung };
    if (!d.gerade) continue;
    const andere = l.dinge.filter(x => x !== d && draussen(x) === draussen(d));
    if (draussen(d)) andere.push({ name: 'Gebäude', kasten: l.raum });
    const frei = Object.fromEntries(SEITEN.map((s, i) => [s, abstand(d.kasten, (d.r + i) % 4, andere, draussen(d) ? null : l.raum).mm]));
    const eng = ['vorn', 'hinten'].filter(s => soll[s] && frei[s] < soll[s] - 1).map(s => ({ s, ist: frei[s], soll: soll[s] }));
    // Eine Seite braucht das volle Maß, die andere höchstens 500 mm
    if (soll.seiten) {
      const [schmal, weit] = [['links', frei.links], ['rechts', frei.rechts]].sort((a, b) => a[1] - b[1]);
      if (weit[1] < soll.seiten - 1) eng.push({ s: weit[0], ist: weit[1], soll: soll.seiten });
      else if (schmal[1] < Math.min(500, soll.seiten) - 1) eng.push({ s: schmal[0], ist: schmal[1], soll: Math.min(500, soll.seiten) });
    }
    if (eng.length) aus.push(hinweis('wartung', 'warnung', `${d.name}: zu wenig Platz`, {
      id: `wartung-${d.id}`, ziel, text: `${eng.map(e => `${e.s} ${mm(e.ist)} statt ${mm(e.soll)}`).join(', ')}.`.replace(/^./, c => c.toUpperCase()),
      rechnung: eng.map(e => [`Platz ${e.s}`, `${mm(e.ist)}, nötig ${mm(e.soll)}`]), ...(d.eintrag.wartung ? { quelle: 'Bedienungsanleitung Kaltwassersatz S. 32' } : { quelle: 'ASR A1.8 [20]: Gänge nur für Wartung' }),
    }));
  }
  if (!aus.length) aus.push(hinweis('wartung', 'ok', 'Wartungsflächen', { wert: 'frei', text: `${aufzaehlen(geraete.map(d => d.name))}: genug Platz rundum.` }));
  return aus;
}

export function platzRegeln(p, raum) {
  const l = lageVon(p, raum);
  return [...aufstellung(p, raum, l), ...ueberschneidung(p, raum, l), ...freiraum(p, raum, l), ...wege(p, raum, l), ...wartung(p, raum, l)];
}
REGELN.push(platzRegeln);
