/* =====================================================================
   Ausgabe als Tabelle: Excel mit Formeln und CSV für SAP (ohne DOM, läuft auch in Node)
   ---------------------------------------------------------------------
   excel(p, k, mitPreis)  → Uint8Array   Blätter: Angebot, Artikel, Stellt der Kunde, Räume
   sapCsv(k)              → { text, artikel, ohneNummer: [Text] }   Material;Menge;ME;Kurztext, je Artikel eine Zeile
   Optionale und bauseitige Zeilen stehen im Blatt „Angebot“ mit ihrem Status, zählen aber weder in der Summe noch für SAP. Kosten und Marge kommen nie vor.
   ===================================================================== */
import { ortText } from '../../kern/stueckliste.js';
import { raumKennzahlen } from '../../kern/kennzahlen.js';
import { adresse, mappe } from './xlsx.js';

const STATUS = { dabei: 'enthalten', optional: 'optional', bauseits: 'stellt der Kunde' };
const tag = iso => { const d = iso ? new Date(`${iso}T12:00:00`) : new Date(); return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }); };

/** Summe, die ohne jeden Preis „auf Anfrage“ zeigt statt 0 €. Trägt jemand in Excel einen Preis ein, rechnet sie von selbst */
const oderAnfrage = (f, cent, offen) => (offen ? { f: `IF(${f}=0,"auf Anfrage",${f})`, v: cent ? cent / 100 : 'auf Anfrage' } : { f, v: cent / 100 });

/** Blatt „Angebot“: Positionen mit Formeln, darunter die Summen */
function angebotBlatt(p, k, mitPreis) {
  const a = p.angebot;
  const spalten = ['Pos.', 'Artikelnummer', 'Bezeichnung', 'Verwendet in', 'Menge', 'Einheit', 'Status', ...(mitPreis ? ['Listenpreis', 'Rabatt', 'Einzelpreis', 'Gesamt'] : [])];
  const [E, G, H, I, J, K] = [4, 6, 7, 8, 9, 10];
  const zeilen = [
    [{ v: mitPreis ? 'Angebot' : 'Stückliste', s: 'titel', ueber: 4 }],
    [{ v: [p.name, p.kunde, p.ort].filter(Boolean).join(', '), s: 'fett', ueber: 4 }],
    [{ v: [a.nummer && `Nummer ${a.nummer}`, `Datum ${tag(a.datum)}`, `gültig ${a.gueltig} Tage`].filter(Boolean).join(', '), s: 'leise', ueber: 4 }],
    [],
    spalten.map((v, i) => ({ v, s: i === E || i >= H ? 'kopfRechts' : 'kopf' })),
  ];
  const kopf = zeilen.length;
  const zeile = (z, statusFest) => {
    const n = zeilen.length + 1;
    const l = [{ v: z.nr, s: 'leise' }, z.sap || (z.frei ? null : { v: 'ohne Nummer', s: 'leise' }), z.text, { v: ortText(p, z.orte, 6), s: 'leise' }, { v: z.menge, s: 'menge' }, z.einheit, { v: statusFest || STATUS[z.status], s: 'leise' }];
    if (mitPreis) {
      const offen = 'auf Anfrage';
      l.push(
        z.liste === null ? { v: offen, s: 'euro' } : { v: z.liste / 100, s: 'euro' },
        { v: z.rabatt / 100, s: 'prozent' },
        { f: `IF(ISNUMBER(${adresse(H, n)}),ROUND(${adresse(H, n)}*(1-${adresse(I, n)}),2),"${offen}")`, v: z.einzel === null ? offen : z.einzel / 100, s: 'euro' },
        { f: `IF(ISNUMBER(${adresse(J, n)}),ROUND(${adresse(J, n)}*${adresse(E, n)},2),"${offen}")`, v: z.summe === null ? offen : z.summe / 100, s: 'euro' },
      );
    }
    zeilen.push(l);
  };
  const gruppen = (l, fest) => {
    for (const g of l) {
      const n = zeilen.length + 1;
      const [von, bis] = [n + 1, n + g.zeilen.length];
      zeilen.push([{ v: g.nr, s: 'gruppe' }, { v: g.titel + (g.unter ? `, ${g.unter}` : ''), s: 'gruppe' }, { v: '', s: 'gruppe' }, { v: '', s: 'gruppe' }, { v: '', s: 'gruppe' }, { v: '', s: 'gruppe' }, { v: '', s: 'gruppe' },
        ...(mitPreis ? [{ v: '', s: 'gruppe' }, { v: '', s: 'gruppe' }, { v: '', s: 'gruppe' }, { ...oderAnfrage(`SUMIF(${adresse(G, von)}:${adresse(G, bis)},"${fest || STATUS.dabei}",${adresse(K, von)}:${adresse(K, bis)})`, g.summe, g.offen > 0), s: 'euroGross' }] : [])]);
      for (const z of g.zeilen) zeile(z, fest && z.status === 'dabei' ? fest : undefined);
    }
  };
  gruppen(k.gruppen);
  const ende = zeilen.length;
  const s = k.summen;
  if (mitPreis) {
    const bereich = (sp, von = kopf + 1) => `${adresse(sp, von)}:${adresse(sp, Math.max(ende, von))}`;
    // Überschriften der Abschnitte haben keinen Status und zählen deshalb nicht doppelt
    const summe = (name, f, v, stil = 'euro', davor = null) => { zeilen.push([null, null, { v: name, s: stil === 'euro' ? 'text' : 'fettLinie' }, ...Array(5).fill(stil === 'euro' ? null : { v: '', s: 'fettLinie' }), davor ?? (stil === 'euro' ? null : { v: '', s: 'fettLinie' }), stil === 'euro' ? null : { v: '', s: 'fettLinie' }, { f, v, s: stil }]); return zeilen.length; };
    const alles = `SUMIF(${bereich(G)},"${STATUS.dabei}",${bereich(K)})`;
    zeilen.push([]);
    if (s.mitPreis) {
      const pos = summe('Summe der Positionen', alles, s.zeilen / 100);
      let letzte = adresse(K, pos);
      const auf = a.aufschlag > 0 ? summe(a.aufschlagName, `ROUND(${letzte}*${adresse(I, zeilen.length + 1)},2)`, s.aufschlag / 100, 'euro', { v: a.aufschlag / 100, s: 'prozent' }) : 0;
      const basis = auf ? `(${letzte}+${adresse(K, auf)})` : letzte;
      const rab = a.rabatt > 0 ? summe('Rabatt', `-ROUND(${basis}*${adresse(I, zeilen.length + 1)},2)`, -s.rabatt / 100, 'euro', { v: a.rabatt / 100, s: 'prozent' }) : 0;
      letzte = [adresse(K, pos), auf && adresse(K, auf), rab && adresse(K, rab)].filter(Boolean).join('+');
      const netto = summe('Netto', letzte, s.netto / 100, 'euroFett');
      const mwst = summe('Mehrwertsteuer', `ROUND(${adresse(K, netto)}*${adresse(I, zeilen.length + 1)},2)`, s.mwst / 100, 'euro', { v: a.mwst / 100, s: 'prozent' });
      summe('Brutto', `${adresse(K, netto)}+${adresse(K, mwst)}`, s.brutto / 100, 'euroFett');
    } else { const x = oderAnfrage(alles, 0, true); summe('Netto', x.f, x.v, 'euroFett'); }
    if (s.offen) zeilen.push([null, null, { v: `${s.offen} Artikel auf Anfrage, nicht in der Summe`, s: 'leise' }]);
    if (s.optionalArtikel) { const x = oderAnfrage(`SUMIF(${bereich(G)},"${STATUS.optional}",${bereich(K)})`, s.optional, s.optionalOffen > 0); summe('Optional, nicht enthalten', x.f, x.v); }
  }
  for (const x of k.alternativen) {
    zeilen.push([], [{ v: `Alternative: ${x.raum.name} statt ${x.statt.name}, nicht in der Summe`, s: 'fett', ueber: 4 }]);
    gruppen(x.gruppen, 'Alternative');
  }
  return { name: mitPreis ? 'Angebot' : 'Stückliste', quer: true, kopf, spalten: [7, 16, 62, 34, 9, 10, 15, ...(mitPreis ? [14, 9, 14, 15] : [])], zeilen };
}

/** Je Artikel eine Zeile, zum Bestellen: nur Enthaltenes, über alle Räume summiert */
export function bestellung(k) {
  const m = new Map();
  for (const z of k.gruppen.flatMap(g => g.zeilen)) {
    if (z.status !== 'dabei') continue;
    const key = z.sap || z.key;
    const alt = m.get(key);
    if (alt) alt.menge = Math.round((alt.menge + z.menge) * 1000) / 1000;
    else m.set(key, { sap: z.sap, text: z.text, menge: z.menge, einheit: z.einheit, frei: !!z.frei });
  }
  return [...m.values()];
}
const artikelBlatt = k => {
  const l = bestellung(k).sort((a, b) => Number(!a.sap) - Number(!b.sap));
  return { name: 'Artikel', kopf: 1, filter: true, spalten: [18, 80, 10, 10], zeilen: [['Artikelnummer', 'Bezeichnung', 'Menge', 'Einheit'].map((v, i) => ({ v, s: i === 2 ? 'kopfRechts' : 'kopf' })), ...l.map(x => [x.sap || { v: 'ohne Nummer', s: 'leise' }, x.text, x.menge, x.einheit])] };
};
const bauseitsBlatt = (p, k) => ({
  name: 'Stellt der Kunde', kopf: 1, spalten: [20, 52, 10, 10, 50],
  zeilen: [['Bereich', 'Bezeichnung', 'Menge', 'Einheit', 'Verwendet in'].map((v, i) => ({ v, s: i === 2 ? 'kopfRechts' : 'kopf' })), ...k.bauseits.map(x => [x.gruppe, x.text, x.menge, x.einheit, { v: ortText(p, x.orte, 8), s: 'leise' }])],
});
function raeumeBlatt(p, k) {
  const l = k.raeume.map(r => [r, raumKennzahlen(p, r)]);
  const reihe = (name, einheit, wert, s = 'menge') => [name, { v: einheit, s: 'leise' }, ...l.map(([r, x]) => ({ v: wert(x, r), s }))];
  return {
    name: 'Räume', kopf: 1, spalten: [30, 10, ...l.map(() => 18)],
    zeilen: [['Technische Daten', '', ...l.map(([r]) => r.name)].map((v, i) => ({ v, s: i > 1 ? 'kopfRechts' : 'kopf' })),
      reihe('Fläche', 'm²', x => Math.round(x.flaeche * 10) / 10, 'eins'), reihe('Raumhöhe', 'mm', (x, r) => r.hoehe), reihe('Doppelboden', 'mm', (x, r) => r.doppelboden), reihe('Schränke', '', x => x.racks), reihe('Höheneinheiten frei', 'HE', x => x.heFrei),
      reihe('IT-Leistung', 'kW', x => Math.round(x.kw * 10) / 10, 'eins'), reihe('Leistung je Schrank', 'kW', x => Math.round(x.kwJeRack * 10) / 10, 'eins'), reihe('Kühler', '', x => x.kuehler), reihe('Kühlleistung', 'kW', x => Math.round(x.kuehlung * 10) / 10, 'eins'), reihe('PDUs', '', x => x.pdus), reihe('Gewicht der Geräte', 'kg', x => Math.round(x.kg))],
  };
}
export function excel(p, k, mitPreis) {
  return mappe([angebotBlatt(p, k, mitPreis), artikelBlatt(k), ...(k.bauseits.length ? [bauseitsBlatt(p, k)] : []), ...(k.raeume.length ? [raeumeBlatt(p, k)] : [])], { titel: `${mitPreis ? 'Angebot' : 'Stückliste'} ${p.name}` });
}

/* ---------- CSV für SAP ---------- */
const ME = { Stück: 'ST', Paar: 'ST', VE: 'ST', pauschal: 'LE', 'Std.': 'STD', Tag: 'TAG', m: 'M', 'm²': 'M2' };
/** Felder mit Trennzeichen in Anführungszeichen; was wie eine Formel beginnt, wird Text */
const feld = t => { const s = String(t).replace(/[\r\n]+/g, ' ').replace(/^(?=[=+\-@\t])/, "'"); return /[";]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function sapCsv(k) {
  const l = bestellung(k);
  const mit = l.filter(x => x.sap);
  const zeilen = [['Material', 'Menge', 'ME', 'Kurztext'], ...mit.map(x => [x.sap, String(x.menge).replace('.', ','), ME[x.einheit] || 'ST', x.text.slice(0, 40)])];
  return { text: `﻿${zeilen.map(z => z.map(feld).join(';')).join('\r\n')}\r\n`, artikel: mit.length, ohneNummer: l.filter(x => !x.sap).map(x => x.text) };
}
