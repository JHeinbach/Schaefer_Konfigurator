/* =====================================================================
   SCHÄFER Konfigurator Live – PIM-Daten einem Produktentwurf zuordnen (ohne KI)
   ---------------------------------------------------------------------
   Inhalt
     1. Langtext aus dem PIM in ruhigen Text wandeln (HTML → Absätze/Listen, nichts Ausführbares)
     2. zuordnen(): Zwischenformat + bisherige Definition → neue Definition, Änderungsliste, Meldungen
        Feldhoheit ANTEROS (docs/PIM-SAP-IMPORT.md, Abschnitt 5.4): name, tagline, description, facts
        (nur freigegebene Merkmale), Artikeltexte, fehlende Shop-Nummern, beziehungen, Quelle.
        Nie berührt: 3D-Darstellung, Gruppen, Merkmale, Regeln, Preise, SAP-Nummern, Vorlagen, Status.
     3. Artikel finden: Paar (SAP-Materialnummer, Shop-Nummer), bei fehlender Shop-Nummer nur eindeutig

   Reine Funktion: kein SQL, keine Datei- oder Netzwerkzugriffe. Die bisherige Definition wird nicht verändert.
   ===================================================================== */

/** @typedef {import('./pim-lesen.js').PimProdukt} PimProdukt */
/** @typedef {{ stufe: 'fehler' | 'warnung' | 'hinweis', text: string, hinweis?: string }} PimMeldung */

/* 1. Langtext: Absätze und Listen bleiben erkennbar, alles andere wird reiner Text */
export function ruhigerText(html = '') {
  return String(html)
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\s*li[^>]*>/gi, '\n• ').replace(/<\s*\/\s*(p|div|ul|ol|h\d)\s*>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .split('\n').map(z => z.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const ersterSatz = (s = '') => { const t = s.replace(/\s+/g, ' ').trim(); const m = /^(.{20,200}?[.!?])(\s|$)/.exec(t); return m ? m[1] : t.slice(0, 200); };
const gleich = (/** @type {unknown} */ a, /** @type {unknown} */ b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const norm = (/** @type {unknown} */ s) => String(s ?? '').replace(/\s+/g, '').toUpperCase();

/**
 * 2. Zuordnung
 * @param {{ definition: any, produkte: PimProdukt[], externeId: string, fakten?: string[], datum?: string }} eingabe
 *   externeId: ANTEROS-Produkt- bzw. Familien-ID, die zu diesem Konfigurator-Produkt gehört (Verknüpfung, Abschnitt 5.1)
 *   fakten: Merkmalsnamen aus dem PIM, die als kurze „Fakten“ in der Kundensicht erscheinen dürfen (ruhig halten)
 * @returns {{ definition: any, aenderungen: { feld: string, alt: unknown, neu: unknown }[], meldungen: PimMeldung[], status: 'geaendert' | 'unveraendert', zugeordnet: number }}
 */
export function zuordnen({ definition, produkte, externeId, fakten = [], datum = new Date().toISOString().slice(0, 10) }) {
  const def = structuredClone(definition), aenderungen = /** @type {{ feld: string, alt: unknown, neu: unknown }[]} */ ([]), meldungen = /** @type {PimMeldung[]} */ ([]);
  const setze = (/** @type {string} */ feld, /** @type {(d: any) => unknown} */ lesen, /** @type {(d: any, v: unknown) => void} */ schreiben, /** @type {unknown} */ neu) => {
    const alt = lesen(def); if (gleich(alt, neu)) return; schreiben(def, neu); aenderungen.push({ feld, alt, neu });
  };
  const familie = produkte.find(p => p.externeId === externeId);
  if (!familie) {
    meldungen.push({ stufe: 'fehler', text: `Im Export fehlt der Datensatz „${externeId}“, der mit „${def.name || def.id}“ verknüpft ist.`, hinweis: 'Prüfen, ob das Exportprofil die Produktfamilie enthält, oder die Verknüpfung korrigieren.' });
    return { definition: def, aenderungen, meldungen, status: 'unveraendert', zugeordnet: 0 };
  }

  // Produkttexte
  if (familie.name) setze('name', d => d.name, (d, v) => { d.name = v; }, familie.name.slice(0, 120));
  else meldungen.push({ stufe: 'warnung', text: 'Der Export enthält keinen Produktnamen.', hinweis: 'Der bisherige Name bleibt erhalten.' });
  if (familie.kurztext) {
    const zeile = ersterSatz(familie.kurztext);
    if (zeile.length < familie.kurztext.replace(/\s+/g, ' ').trim().length) meldungen.push({ stufe: 'hinweis', text: 'Der Kurztext war länger als ein Satz und wurde gekürzt.', hinweis: 'In ANTEROS eine kurze Werbezeile pflegen – sie erscheint unter dem Produktnamen.' });
    setze('tagline', d => d.tagline, (d, v) => { d.tagline = v; }, zeile);
  }
  if (familie.langtext) setze('description', d => d.description, (d, v) => { d.description = v; }, ruhigerText(familie.langtext).slice(0, 4000));

  // Fakten: nur Merkmale aus der freigegebenen Liste, Reihenfolge der Liste; andere Fakten bleiben stehen
  if (fakten.length) {
    const neu = fakten.map(n => familie.merkmale.find(m => m.name.toLowerCase() === n.toLowerCase())).filter(m => !!m)
      .map(m => ({ label: m.name, value: m.einheit && !m.wert.endsWith(m.einheit) ? `${m.wert} ${m.einheit}` : m.wert }));
    const namen = new Set(neu.map(f => f.label.toLowerCase()));
    setze('facts', d => d.facts, (d, v) => { d.facts = v; }, [...neu, ...(def.facts || []).filter((/** @type {any} */ f) => !namen.has(String(f.label).toLowerCase()))]);
    const fehlend = fakten.filter(n => !familie.merkmale.some(m => m.name.toLowerCase() === n.toLowerCase()));
    if (fehlend.length) meldungen.push({ stufe: 'hinweis', text: `Merkmale ohne Wert im Export: ${fehlend.join(', ')}.`, hinweis: 'Die bisherigen Fakten dazu bleiben erhalten.' });
  } else if (familie.merkmale.length) meldungen.push({ stufe: 'hinweis', text: `${familie.merkmale.length} Merkmale im Export, aber keine Liste freigegebener Fakten.`, hinweis: 'Mit --fakten "Material,Schutzart" festlegen, welche Merkmale Kunden als kurze Fakten sehen. Ohne Liste bleiben die Fakten unverändert.' });

  // Beziehungen (Zubehör, Ersatzteile …) – zunächst nur speichern (Abschnitt 9)
  if (familie.beziehungen.length) setze('beziehungen', d => d.beziehungen, (d, v) => { d.beziehungen = v; }, familie.beziehungen.map(b => ({ art: b.art, ziel: b.ziel })));

  // 3. Artikel
  const zeilen = (def.positions || []).flatMap((/** @type {any} */ pos, pi) => (pos.rows || []).map((/** @type {any} */ row, ri) => ({ pos, pi, row, ri })));
  let zugeordnet = 0;
  for (const a of produkte) {
    if (a === familie || (!a.sap && !a.shop)) continue;
    let treffer = zeilen.filter(z => (!a.sap || norm(z.row.sap) === norm(a.sap)) && (!a.shop || norm(z.row.shop) === norm(a.shop)));
    if (a.sap && !a.shop && treffer.length > 1) { meldungen.push({ stufe: 'warnung', text: `Materialnummer ${a.sap} passt zu ${treffer.length} Artikelzeilen.`, hinweis: 'Bitte im Export die Shop-Nummer ergänzen – erst das Paar (SAP, Shop) ist eindeutig.' }); continue; }
    if (!treffer.length && a.sap && a.shop) {
      // SAP stimmt, Shop-Nummer fehlt im Konfigurator: ergänzen statt still überschreiben
      const nurSap = zeilen.filter(z => norm(z.row.sap) === norm(a.sap));
      if (nurSap.length === 1 && !nurSap[0].row.shop) treffer = nurSap;
      else if (nurSap.length === 1) { meldungen.push({ stufe: 'warnung', text: `Materialnummer ${a.sap}: Shop-Nummer im Export ${a.shop}, im Konfigurator ${nurSap[0].row.shop}.`, hinweis: 'Nicht überschrieben. Bitte klären, welche Nummer stimmt.' }); continue; }
    }
    if (!treffer.length) { meldungen.push({ stufe: 'hinweis', text: `Artikel ${a.externeId} (SAP ${a.sap || '–'}, Shop ${a.shop || '–'}) gibt es im Konfigurator nicht.`, hinweis: 'Wird ignoriert. Neue Ausführungen legt das Produktmanagement im Produkt-Assistenten an (Artikel & Preise).' }); continue; }
    const z = treffer[0]; zugeordnet++;
    const pfad = `positions[${z.pi}].rows[${z.ri}]`;
    if (a.name) setze(`${pfad}.text`, d => d.positions[z.pi].rows[z.ri].text, (d, v) => { d.positions[z.pi].rows[z.ri].text = v; }, a.name.slice(0, 300));
    if (a.shop && !z.row.shop) setze(`${pfad}.shop`, d => d.positions[z.pi].rows[z.ri].shop, (d, v) => { d.positions[z.pi].rows[z.ri].shop = v; }, a.shop);
  }
  const ohne = zeilen.length - zugeordnet;
  if (zeilen.length && ohne > 0) meldungen.push({ stufe: 'hinweis', text: `${ohne} von ${zeilen.length} Artikelzeilen haben keinen Datensatz im Export.`, hinweis: 'Deren Texte bleiben unverändert.' });

  // Medien folgen in einem eigenen Schritt (ZIP, Prüfung, Blob-Speicher) – hier nur ansagen
  const bilder = familie.medien.filter(m => !/data_sheet|pdf/i.test(m.zweck + m.typ)).length;
  if (bilder) meldungen.push({ stufe: 'hinweis', text: `${bilder} Bild${bilder > 1 ? 'er' : ''} im Export.`, hinweis: 'Bilder werden mit dem Medien-ZIP übernommen (Stufe 1, Schritt 4). Bis dahin bleiben die Bilder des Konfigurators.' });

  if (aenderungen.length) {
    const quellen = (def.sources || []).filter((/** @type {any} */ s) => s.title !== 'ANTEROS-Export');
    def.sources = [...quellen, { title: 'ANTEROS-Export', date: datum }];
  }
  return { definition: def, aenderungen, meldungen, status: aenderungen.length ? 'geaendert' : 'unveraendert', zugeordnet };
}
