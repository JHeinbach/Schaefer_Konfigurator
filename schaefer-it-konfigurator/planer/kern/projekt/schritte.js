/* =====================================================================
   Nächste Schritte: was dem Projekt noch fehlt
   ---------------------------------------------------------------------
   naechsteSchritte(p) → [{ id, titel, text, fertig, ziel }]
     ziel  { modul, raum?, schrank? } wohin ein Klick führt, oder { feld } für die Projektdaten
   Alles wird aus dem Projekt berechnet, nichts gespeichert. Eigene Aufgaben: moduldaten/projekt.js (schritte).
   ===================================================================== */
import { raumKennzahlen } from '../kennzahlen.js';
import { ampel, raumPruefen } from '../pruefung.js';

const mehr = (l, wort) => (l.length === 1 ? `„${l[0].name}“` : `${l.length} ${wort}`);

export function naechsteSchritte(p) {
  const raeume = p.raeume.filter(r => r.imAngebot);
  const zahlen = raeume.map(raum => ({ raum, name: raum.name, k: raumKennzahlen(p, raum) }));
  const leer = zahlen.filter(x => !x.k.racks);
  const benutzt = new Map();
  for (const { raum, k } of zahlen) for (const id of k.schraenke.keys()) if (!benutzt.has(id)) benutzt.set(id, raum);
  const ohneGeraete = p.schraenke.filter(s => benutzt.has(s.id) && !s.bestueckung.length);
  const belegt = zahlen.filter(x => x.k.racks);
  const warm = belegt.filter(x => x.k.kw > 0.05 && x.k.kaeltereserve < -0.05);
  const hinweise = belegt.map(x => ({ ...x, a: ampel(raumPruefen(p, x.raum)) }));
  const fehler = hinweise.filter(x => x.a.fehler);
  const warnung = hinweise.filter(x => x.a.warnungen);
  const mitLast = belegt.some(x => x.k.kw > 0.05);

  return [
    {
      id: 'kunde',
      titel: 'Kunde und Ort eintragen',
      text: '',
      fertig: Boolean(p.kunde && p.ort),
      ziel: { feld: 'kunde' },
    },
    {
      id: 'schraenke',
      titel: 'Schränke aufstellen',
      text: !raeume.length ? 'Noch kein Raum' : leer.length ? `${mehr(leer, 'Räume')} noch leer` : '',
      fertig: raeume.length > 0 && !leer.length,
      ziel: { modul: 'raum', raum: leer[0]?.raum.id },
    },
    {
      id: 'geraete',
      titel: 'Geräte einbauen',
      text: ohneGeraete.length && mitLast ? `${mehr(ohneGeraete, 'Schränke')} ohne Geräte` : '',
      fertig: mitLast && !ohneGeraete.length,
      ziel: { modul: 'schrank', schrank: ohneGeraete[0]?.id, raum: benutzt.get(ohneGeraete[0]?.id)?.id },
    },
    {
      id: 'kuehlung',
      titel: 'Kühlung auslegen',
      text: warm.length ? `${mehr(warm, 'Räume')}: Kühlung reicht nicht` : '',
      fertig: mitLast && !warm.length,
      ziel: { modul: 'klima', raum: (warm[0] || belegt[0])?.raum.id },
    },
    {
      id: 'pruefung',
      titel: 'Hinweise klären',
      text: fehler.length ? `Fehler in ${mehr(fehler, 'Räumen')}` : warnung.length ? `Hinweise in ${mehr(warnung, 'Räumen')}` : '',
      fertig: belegt.length > 0 && !leer.length && !fehler.length && !warnung.length,
      ziel: { modul: 'raum', raum: (fehler[0] || warnung[0])?.raum.id },
    },
  ];
}
