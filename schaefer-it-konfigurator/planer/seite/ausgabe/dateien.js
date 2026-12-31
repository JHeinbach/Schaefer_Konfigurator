/* =====================================================================
   Was sich herunterladen lässt, nach Zweck geordnet
   ---------------------------------------------------------------------
   GRUPPEN  [{ id, titel, wahl: { name, hinweis, optionen }, dateien: [Datei] }]   wahl: eine Einstellung für die ganze Karte, die erste gilt zuerst
   Datei    { id, name, text, format, projekt (gilt fürs ganze Projekt), buehne (braucht die 3D-Szene, die es nur einmal gibt), wenn(p, raum), oeffnen(p, raum) → Dialog  |  machen(p, raum, ctx, wahl) → { inhalt, name, typ } }
   Die Teile werden erst beim Klick geladen. p ist immer schon ohneInternes(): Kosten und Marge kommen in keine Datei.
   ===================================================================== */
import { dateiName } from '../ui.js';

/** Dateiname aus Projekt, Raum und Inhalt */
const name = (p, raum, was, endung) => `${dateiName([p.name, raum?.name, was].filter(Boolean).join(' '))}.${endung}`;
const hatTechnik = (p, raum) => raum.reihen.some(q => q.plaetze.length) || raum.objekte.some(o => ['schrank', 'produkt'].includes(o.art));
const hatRacks = (p, raum) => raum.reihen.some(q => q.plaetze.some(t => t.typ !== 'K' && t.typ !== 'L')) || raum.objekte.some(o => o.art === 'schrank');
const SVG = 'image/svg+xml';
const CSV = 'text/csv;charset=utf-8';
const DXF = 'image/vnd.dxf';
const IFC = 'application/x-step';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const GRUPPEN = [
  { id: 'kunde', titel: 'Für den Kunden', dateien: [
    { id: 'mappe', buehne: true, projekt: true, name: 'Mappe', text: 'Bilder, Pläne, Klima, Strom und Daten zum Blättern', format: 'PDF', oeffnen: async () => (await import('./mappe.js')).mappeOeffnen('pdf') },
    { id: 'folien', buehne: true, projekt: true, name: 'PowerPoint', text: 'Derselbe Inhalt als Folien zum Bearbeiten', format: 'PPTX', oeffnen: async () => (await import('./mappe.js')).mappeOeffnen('folien') },
  ] },
  { id: 'planung', titel: 'Für die Planung', dateien: [
    { id: 'plan', name: 'Grundriss', text: 'Papier, Maßstab und Ebenen wählen', format: 'PDF, SVG, PNG', oeffnen: async () => (await import('../plan/ausgabe.js')).ausgabeDialog() },
    { id: 'schaltbild', name: 'Schaltbild', text: 'Stromversorgung als Übersicht', format: 'SVG', wenn: hatRacks, machen: async (p, raum) => ({ inhalt: (await import('../strom/schaltbild.js')).schaltbildSvg(p, raum, { titel: p.name || 'Stromversorgung' }), name: name(p, raum, 'Schaltbild', 'svg'), typ: SVG }) },
    { id: 'kabel', name: 'Kabelliste', text: 'Jede Verbindung mit Anschluss und Länge', format: 'CSV', wenn: hatRacks, machen: async (p, raum) => { const { kabelCsv, kabelplan } = await import('../../kern/verkabelung.js'); return { inhalt: kabelCsv(kabelplan(p, raum)), name: name(p, raum, 'Kabelliste', 'csv'), typ: CSV }; } },
    { id: 'kreise', name: 'Stromkreise', text: 'Absicherung und Leitungen', format: 'CSV', wenn: hatRacks, machen: async (p, raum) => { const [{ kreiseCsv }, { versorgung }] = await Promise.all([import('../../kern/strom/liste.js'), import('../../kern/strom/aufbau.js')]); return { inhalt: kreiseCsv(versorgung(p, raum)), name: name(p, raum, 'Stromkreise', 'csv'), typ: CSV }; } },
    { id: 'stueckliste', name: 'Stückliste', text: 'Artikel und Mengen, ohne Preise', format: 'Excel', projekt: true, machen: async p => { const [{ kalkulieren }, { excel }] = await Promise.all([import('../angebot/kalkulation.js'), import('../angebot/tabellen.js')]); return { inhalt: excel(p, kalkulieren(p), false), name: name(p, null, 'Stückliste', 'xlsx'), typ: XLSX }; } },
    { id: 'bericht', name: 'Prüfbericht', text: 'Jede Regel mit Ergebnis und Quelle', format: 'CSV', machen: async (p, raum) => { const { berichtCsv, berichtVon } = await import('../../kern/regeln/bericht.js'); return { inhalt: berichtCsv(berichtVon(p, [raum], { mitProjekt: false })), name: name(p, raum, 'Prüfbericht', 'csv'), typ: CSV }; } },
  ] },
  { id: 'cad', titel: 'Für CAD und BIM', wahl: { name: 'Genauigkeit für STEP und GLB', hinweis: 'Reduziert: ohne Kleinteile, in STEP auch ohne Geräte und Kabel', optionen: [['leicht', 'Reduziert'], ['fein', 'Voll']] }, dateien: [
    { id: 'dxf', name: 'Grundriss', text: 'Ebenen, Blöcke und echte Maße, Maßstab 1:1 in mm', format: 'DXF', machen: async (p, raum) => ({ inhalt: (await import('../../kern/ausgabe/dxfplan.js')).grundrissDxf(p, raum), name: name(p, raum, 'Grundriss', 'dxf'), typ: DXF }) },
    { id: 'dxf-ansichten', name: 'Ansichten der Reihen', text: 'Vorn und hinten mit Geräten, 1:1 in mm', format: 'DXF', wenn: hatRacks, machen: async (p, raum) => ({ inhalt: (await import('../../kern/ausgabe/dxfplan.js')).ansichtenDxf(p, raum), name: name(p, raum, 'Ansichten', 'dxf'), typ: DXF }) },
    { id: 'ifc', name: 'Gebäudemodell', text: 'Raum, Schränke und Kühler mit Artikel, Leistung und Gewicht', format: 'IFC4', machen: async (p, raum) => ({ inhalt: (await import('../../kern/ausgabe/ifc.js')).raumIfc(p, raum), name: name(p, raum, 'Gebäudemodell', 'ifc'), typ: IFC }) },
    { id: 'step', name: 'Volumenmodell', text: 'Echte Körper, nach Schränken geordnet, in mm', format: 'STEP', wenn: hatTechnik, machen: async (p, raum, ctx, wahl) => (await import('./step.js')).raumStepDatei(p, raum, ctx, { klein: wahl === 'fein' }) },
    { id: 'glb', name: '3D-Modell', text: 'Jeder Schrank einzeln, mit Farben, in Metern', format: 'GLB', machen: async (p, raum, ctx, wahl) => (await import('./modell.js')).raumGlb(p, raum, ctx, { fein: wahl === 'fein' }) },
    { id: 'usdz', name: 'Für iPhone und iPad', text: 'Die Technik in echter Größe vor Ort ansehen', format: 'USDZ', wenn: hatTechnik, machen: async (p, raum, ctx) => (await import('./modell.js')).raumUsdz(p, raum, ctx) },
  ] },
  { id: 'bilder', titel: 'Bilder', dateien: [
    { id: 'bild', buehne: true, name: 'Bild', text: 'Blick, Hintergrund und Größe wählen, bis 4K', format: 'JPG, PNG', oeffnen: async (p, raum) => (await import('./bilddialog.js')).bildOeffnen(p, raum) },
    { id: 'film', buehne: true, name: 'Film', text: 'Rundflug oder Rundgang in Full HD', format: 'MP4', oeffnen: async (p, raum) => (await import('./film.js')).filmOeffnen(p, raum) },
    { id: 'ansichten', buehne: true, name: 'Alle Ansichten', text: 'Raum in 3D, Grundriss und jede Reihe', format: 'ZIP', machen: async (p, raum, ctx) => (await import('./alleansichten.js')).alleAnsichten(p, raum, ctx) },
  ] },
];
export { hatRacks, hatTechnik, name as dateiVon };
