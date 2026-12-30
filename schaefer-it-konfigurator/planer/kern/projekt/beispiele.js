/* =====================================================================
   Beispielprojekte zum Ausprobieren
   ---------------------------------------------------------------------
   BEISPIELE = [{ id, name, text, bauen() → fertiges Projekt mit neuer Kennung }]
   Gebaut wird mit denselben Befehlen wie in der Oberfläche. Ein Test (tests/planer-projekt.test.mjs) stellt sicher, dass kein Beispiel
   Fehler oder Warnungen in der Prüfung hat. Kunden sind erfunden, IT-Geräte neutral.
   ===================================================================== */
import { ausfuehren } from '../befehle.js';
import { neuesProjekt } from '../modell.js';

const GANG = 1200;
const RACK_TIEFE = 1200;

/** Kleine Klammer: tun(name, args) ändert den Stand und liefert den Wert */
function werkbank(kopf) {
  const w = {
    projekt: neuesProjekt(kopf),
    tun(name, args) {
      const r = ausfuehren(w.projekt, name, args);
      w.projekt = r.projekt;
      return r.wert;
    },
    /** Schranktypen nach Kürzel anlegen: { s: 'server' } oder { s: { … } } → { s: Kennung } */
    schraenke(liste) {
      return Object.fromEntries(Object.entries(liste).map(([k, v]) => [k, w.tun('schrank.neu', typeof v === 'string' ? { vorlage: v } : v)]));
    },
    /** Kaltgang mitten um z: zwei Reihen, von oben gesehen beide von links nach rechts geschrieben. K = SideCooler */
    kaltgang(raum, typen, z, hinten, vorn) {
      const abstand = (GANG + RACK_TIEFE) / 2;
      const plaetze = zeile => [...zeile].map(c => (c === 'K' ? 'K' : typen[c]));
      w.tun('reihe.neu', { raum, x: 0, z: z - abstand, r: 0, plaetze: plaetze(hinten) });
      w.tun('reihe.neu', { raum, x: 0, z: z + abstand, r: 2, plaetze: plaetze(vorn).reverse() });
    },
    raum(name, masse, einstellungen) {
      const id = w.tun('raum.neu', { name, vorlage: 'leer', ...masse });
      w.tun('raum.aendern', { raum: id, w: einstellungen });
      return id;
    },
    /** Raum als Variante eines anderen kennzeichnen */
    variante(id, stamm) {
      w.projekt = { ...w.projekt, raeume: w.projekt.raeume.map(r => (r.id === id ? { ...r, varianteVon: stamm, imAngebot: false } : r)) };
    },
    notiz(raum, notiz) {
      w.tun('raum.aendern', { raum, notiz });
    },
    fertig() {
      return w.projekt;
    },
  };
  return w;
}

/** Geräte von unten nach oben: [[Gerät, Anzahl]], oben: von oben nach unten */
function bestuecken(w, schrank, unten, oben = []) {
  for (const [geraet, anzahl] of oben) w.tun('einbau.setzen', { schrank, geraet, anzahl, vonOben: true });
  for (const [geraet, anzahl] of unten) w.tun('einbau.setzen', { schrank, geraet, anzahl });
}

/* ---------- 1. Technikraum im Mittelstand ---------- */
function technikraum() {
  const w = werkbank({ name: 'Beispiel: Technikraum im Mittelstand', kunde: 'Muster Maschinenbau GmbH', ort: 'Musterstadt', notiz: 'Der alte Serverraum wird ersetzt. Kaltwasser gibt es im Gebäude nicht.' });
  const raum = w.raum('Technikraum', { breite: 6600, tiefe: 6000, hoehe: 2900, doppelboden: 400 }, { einhausung: 'kalt', kuehlerart: 'dx' });
  const t = w.schraenke({ s: 'server', n: 'netz', d: 'speicher', l: 'leer', u: { vorlage: 'usv', lastKw: 28 } });
  w.kaltgang(raum, t, 0, 'sKnd', 'sKlu');
  w.notiz(raum, 'Kaltgang mit zwei Kühlern, die mit Kältemittel arbeiten. Fällt einer aus, trägt der andere alles.');

  const klein = w.raum('Mini DC', { breite: 5400, tiefe: 4500, hoehe: 2900, doppelboden: 0 }, { einhausung: 'ohne' });
  const mini = w.tun('schrank.neu', { produkt: 'mini-dc', name: 'Mini DC', werte: { pdu: '7860208' } });
  // Drei Schränke mit je 47 HE, durchgezählt. Unten im ersten sitzen USV und Verteiler, oben im zweiten die Löscheinheit
  for (const [geraet, anzahl, he] of [['sb', 4, 21], ['sb', 8, 48], ['sa', 6, 64], ['na', 2, 82], ['pb', 1, 84], ['db', 3, 95], ['da', 2, 107]]) w.tun('einbau.setzen', { schrank: mini, geraet, anzahl, he });
  w.tun('objekt.neu', { raum: klein, art: 'schrank', schrank: mini, x: 0, z: -400 });
  w.notiz(klein, 'Drei Schränke in einem Gehäuse. Kühlung, USV und Brandfrüherkennung sind eingebaut, der Raum braucht keine eigene Kühlung.');
  w.variante(klein, raum);
  return w.fertig();
}

/* ---------- 2. Rechenzentrum mit zwei Kaltgängen ---------- */
function rechenzentrum() {
  const w = werkbank({ name: 'Beispiel: Rechenzentrum mit zwei Kaltgängen', kunde: 'Musterstadt IT-Dienste', ort: 'Musterstadt', notiz: 'Neubau mit zwei Brandabschnitten. Der zweite Kaltgang wird später belegt.' });
  const masse = { breite: 11400, tiefe: 11400, hoehe: 3200, doppelboden: 600 };
  const raum = w.raum('Rechenzentrum', masse, { einhausung: 'kalt', kuehlerart: 'enterprise' });
  const t = w.schraenke({ s: 'server', n: 'netz', c: 'core', d: 'speicher', u: { vorlage: 'usv', lastKw: 120 } });
  w.kaltgang(raum, t, -2700, 'sKssKnsKs', 'dKssKcsKu');
  w.kaltgang(raum, t, 2700, 'sKssKnsKs', 'dKssKssKu');
  w.notiz(raum, 'Zwölf SideCooler. Fällt einer aus, bleiben alle Schränke im erlaubten Bereich.');

  const hoch = w.raum('Weniger, größere Kühler', masse, { einhausung: 'kalt', kuehlerart: 'hpc' });
  const h = w.schraenke(Object.fromEntries(Object.entries({ s: 'server', n: 'netz', c: 'core', d: 'speicher', u: 'usv' }).map(([k, vorlage]) => [k, { vorlage, werte: { hoehe: '2200' }, lastKw: 120 }])));
  w.kaltgang(hoch, h, -2700, 'ssKsnKss', 'dsKscKsu');
  w.kaltgang(hoch, h, 2700, 'ssKsnKss', 'dsKssKsu');
  w.notiz(hoch, 'Acht größere Kühler statt zwölf, dafür Racks mit 47 Höheneinheiten.');
  w.variante(hoch, raum);
  return w.fertig();
}

/* ---------- 3. KI-Raum mit Flüssigkühlung ---------- */
function kiRaum() {
  const w = werkbank({ name: 'Beispiel: KI-Raum mit Flüssigkühlung', kunde: 'Muster Forschungsinstitut', ort: 'Musterstadt', notiz: 'Rechenleistung für KI-Modelle. Das Wasser nimmt den größten Teil der Wärme direkt an den Prozessoren ab.' });
  const masse = { breite: 9000, tiefe: 6600, hoehe: 3200, doppelboden: 600 };
  const raum = w.raum('KI-Raum, flüssig gekühlt', masse, { einhausung: 'kalt', kuehlerart: 'hpc' });
  const werte = { hoehe: '2200' };
  const t = w.schraenke({ k: { vorlage: 'leer', name: 'KI-Rack, flüssig', farbe: '#7A5C1E', werte: { ...werte, pdus: '2' } }, d: { vorlage: 'speicher', werte }, c: { vorlage: 'core', werte }, u: { vorlage: 'usv', werte, lastKw: 125 } });
  bestuecken(w, t.k, [['k4', 2]], [['pl', 1], ['n6', 1], ['na', 1]]);
  w.kaltgang(raum, t, 0, 'kkKkkKdu', 'kkKkkKcu');
  w.notiz(raum, 'Etwa 85 % der Wärme der KI-Server gehen ins Wasser, den Rest holen die SideCooler.');

  const luft = w.raum('KI-Raum, luftgekühlt', masse, { einhausung: 'kalt', kuehlerart: 'hpc' });
  const l = w.schraenke({ k: { vorlage: 'leer', name: 'KI-Rack, Luft', farbe: '#94473A', werte: { ...werte, pdus: '2' } } });
  bestuecken(w, l.k, [['k8', 2]], [['pl', 1], ['n6', 1], ['na', 1]]);
  w.kaltgang(luft, { ...t, ...l }, 0, 'kKkkKkKdu', 'kKkkKkKcu');
  w.notiz(luft, 'Zum Vergleich: ebenso viele KI-Server, nur mit Luft gekühlt. Dafür braucht der Raum zwei Kühler mehr.');
  w.variante(luft, raum);
  return w.fertig();
}

export const BEISPIELE = [
  { id: 'technikraum', name: 'Technikraum im Mittelstand', text: 'Kleiner Kaltgang, zum Vergleich ein Mini DC', bauen: technikraum },
  { id: 'rechenzentrum', name: 'Rechenzentrum', text: 'Zwei Kaltgänge mit zwei Kühlerarten im Vergleich', bauen: rechenzentrum },
  { id: 'ki', name: 'KI-Raum mit Flüssigkühlung', text: 'Flüssig und mit Luft gekühlt im Vergleich', bauen: kiRaum },
];
