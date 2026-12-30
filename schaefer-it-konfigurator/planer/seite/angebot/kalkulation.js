/* =====================================================================
   Kalkulation: aus der Stückliste (kern/stueckliste.js) und den Preisen wird das Angebot
   ---------------------------------------------------------------------
   kalkulieren(p, preisliste, { nach, ohnePreise }) → {
     gruppen       [{ id, titel, unter, zeilen: [Zeile], summe (Cent), offen }]      was in der Summe steht, samt optionaler und bauseitiger Zeilen
     alternativen  [{ raum, statt, gruppen, summe, offen }]                          Varianten eines Raums, der selbst im Angebot steht
     summen        { zeilen, aufschlag, rabatt, netto, mwst, brutto, offen, artikel, optional, optionalOffen, kosten, kostenOffen, marge, margeProzent }
   }
   Zeile = Zeile der Stückliste + { nr, status: 'dabei' | 'optional' | 'bauseits', liste, quelle: 'eigen' | 'liste' | null, rabatt, rabattVon, einzel, summe, kosten }
   Alle Beträge in ganzen Cent. Gerundet wird der Einzelpreis nach Rabatt, dann mal Menge: Die Summe hängt so nicht von der Gliederung ab.
   Fehlt ein Preis, ist er null (nie 0) und offen zählt den Artikel. preisliste = { preise: { Artikelnummer: { preis, kosten } } } oder null.
   ===================================================================== */
import { gliedern, stueckliste } from '../../kern/stueckliste.js';
import { raumVon } from '../../kern/modell.js';

const cent = euro => (euro === null || euro === undefined || !Number.isFinite(Number(euro)) ? null : Math.round(Number(euro) * 100));
/** Kaufmännisch gerundet; der kleine Zuschlag gleicht Rechenfehler der Gleitkommazahlen aus, damit Excel auf dieselben Cent kommt */
const prozent = (betrag, satz) => Math.round(betrag * satz / 100 + 1e-7);

function zeileRechnen(z, a, preisliste) {
  const eigen = a.artikel[z.key] || {};
  const katalog = z.sap ? preisliste?.preise?.[z.sap] : null;
  const vonHand = z.frei ? z.preis : eigen.preis;
  const liste = cent(vonHand ?? katalog?.preis);
  const status = z.frei && z.optional ? 'optional' : eigen.status || 'dabei';
  const rabatt = eigen.rabatt ?? a.gruppen[z.gruppe] ?? 0;
  const einzel = liste === null ? null : prozent(liste, 100 - rabatt);
  const kostenJe = cent(eigen.kosten ?? katalog?.kosten);
  return {
    ...z, status, liste, quelle: liste === null ? null : vonHand === null || vonHand === undefined ? 'liste' : 'eigen',
    rabatt, rabattVon: eigen.rabatt !== undefined ? 'zeile' : a.gruppen[z.gruppe] ? 'gruppe' : null,
    einzel, summe: einzel === null ? null : Math.round(einzel * z.menge), kosten: kostenJe === null ? null : Math.round(kostenJe * z.menge), kostenJe,
  };
}
const offeneArtikel = zeilen => new Set(zeilen.filter(z => z.summe === null).map(z => z.key)).size;

function abschnitte(p, posten, preisliste, nach, vor = '') {
  return gliedern(p, posten, nach).map((g, i) => {
    const zeilen = g.zeilen.map((z, k) => ({ ...zeileRechnen(z, p.angebot, preisliste), nr: `${vor}${i + 1}.${k + 1}` }));
    const dabei = zeilen.filter(z => z.status === 'dabei');
    return { id: g.id, titel: g.titel, unter: g.unter, anzahl: g.anzahl, nr: `${vor}${i + 1}`, zeilen, summe: dabei.reduce((a, z) => a + (z.summe || 0), 0), offen: offeneArtikel(dabei) };
  });
}
/** Aufschlag, dann Rabatt auf alles, dann Mehrwertsteuer */
function abschluss(zeilen, a) {
  const aufschlag = prozent(zeilen, a.aufschlag);
  const rabatt = prozent(zeilen + aufschlag, a.rabatt);
  const netto = zeilen + aufschlag - rabatt;
  const mwst = prozent(netto, a.mwst);
  return { zeilen, aufschlag, rabatt, netto, mwst, brutto: netto + mwst };
}

/** Artikel ohne Preis mit Mengen: stimmen sie in zwei Räumen überein, ist der Preisunterschied trotzdem genau */
const ohnePreis = zeilen => {
  const m = new Map();
  for (const z of zeilen) if (z.summe === null) m.set(z.key, (m.get(z.key) || 0) + z.menge);
  return JSON.stringify([...m].sort());
};

export function kalkulieren(p, preisliste = null, { nach = p.angebot.gliederung } = {}) {
  const a = p.angebot;
  const s = stueckliste(p);
  const gruppen = abschnitte(p, s.posten.filter(x => !s.alternativen.has(x.raum)), preisliste, nach);
  const alle = gruppen.flatMap(g => g.zeilen);
  const dabei = alle.filter(z => z.status === 'dabei');
  const optional = alle.filter(z => z.status === 'optional');
  const summe = l => l.reduce((x, z) => x + (z.summe || 0), 0);
  const ende = abschluss(summe(dabei), a);
  const mitKosten = dabei.filter(z => z.kosten !== null && z.summe !== null);
  const kosten = mitKosten.reduce((x, z) => x + z.kosten, 0);
  // Marge nur auf das, wofür Preis und Kosten bekannt sind, mit denselben Auf- und Abschlägen wie die Summe
  const erloes = abschluss(summe(mitKosten), a).netto;
  const alternativen = [...s.alternativen].map(([id, statt], i) => {
    const l = abschnitte(p, s.posten.filter(x => x.raum === id), preisliste, nach === 'raum' ? 'gruppe' : nach, `A${i + 1}.`);
    const z = l.flatMap(g => g.zeilen).filter(x => x.status === 'dabei');
    const ersetzt = s.posten.filter(x => x.raum === statt);
    const zz = abschnitte(p, ersetzt, preisliste, 'artikel').flatMap(g => g.zeilen).filter(x => x.status === 'dabei');
    const netto = abschluss(summe(z), a).netto;
    return { raum: raumVon(p, id), statt: raumVon(p, statt), gruppen: l, netto, offen: offeneArtikel(z), unterschied: ohnePreis(z) !== ohnePreis(zz) ? null : netto - abschluss(summe(zz), a).netto };
  });
  return {
    gruppen, alternativen, bauseits: s.bauseits, raeume: s.raeume,
    summen: {
      ...ende, offen: offeneArtikel(dabei), artikel: new Set(dabei.map(z => z.key)).size, mitPreis: dabei.some(z => z.summe !== null),
      optional: summe(optional), optionalArtikel: new Set(optional.map(z => z.key)).size, optionalOffen: offeneArtikel(optional),
      kosten: mitKosten.length ? kosten : null, kostenOffen: new Set(dabei.filter(z => z.kosten === null || z.summe === null).map(z => z.key)).size,
      marge: mitKosten.length ? erloes - kosten : null, margeProzent: mitKosten.length && erloes > 0 ? (erloes - kosten) / erloes : null,
    },
  };
}
/** Betrag in Cent als Text; ohne Preis „auf Anfrage“ */
export const betrag = (c, sonst = 'auf Anfrage') => (c === null || c === undefined ? sonst : (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));
/** Ein kurzer Satz unter der Summe, solange Preise fehlen */
export const offenText = n => (n ? `${n.toLocaleString('de-DE')} Artikel auf Anfrage, nicht in der Summe` : '');
