/* =====================================================================
   Kleiner Schreiber für Excel-Dateien (.xlsx, Office Open XML), ohne Bibliothek außer fflate zum Packen
   ---------------------------------------------------------------------
   mappe([{ name, spalten: [Breite in Zeichen], zeilen: [[Zelle]], kopf: Nummer der Kopfzeile (ab 1), quer }]) → Uint8Array
   Zelle: null | Text | Zahl | { v: Wert, f: Formel ohne „=“, s: Stil, ueber: Zahl der verbundenen Spalten }
   Stile: siehe STILE. Text bleibt Text, auch wenn er mit „=“ beginnt oder nur aus Ziffern besteht (Artikelnummern).
   Zu jeder Formel gehört der fertige Wert v: Vorschauen zeigen ihn, Excel rechnet beim Öffnen neu.
   adresse(spalte, zeile) → „C7“ (Spalte ab 0, Zeile ab 1)
   ===================================================================== */
import { strToU8, zipSync } from '../../../app/vendor/three/examples/jsm/libs/fflate.module.js';

const FORMATE = { euro: '#,##0.00\\ "€"', prozent: '0.0\\ %', menge: '#,##0.##', eins: '#,##0.0', datum: 'dd\\.mm\\.yyyy' };
const FORMAT_NR = Object.fromEntries(Object.keys(FORMATE).map((k, i) => [k, 164 + i]));
/** [Schrift, Füllung, Rahmen, Zahlenformat, Ausrichtung] */
const STILE = {
  text: [0, 0, 0, 0, 'wrap'], leise: [1, 0, 0, 0, 'wrap'], fett: [2, 0, 0, 0, ''], titel: [3, 0, 0, 0, ''], gruppe: [4, 0, 1, 0, ''],
  kopf: [5, 2, 0, 0, ''], kopfRechts: [5, 2, 0, 0, 'right'],
  menge: [0, 0, 0, 'menge', ''], eins: [0, 0, 0, 'eins', ''], euro: [0, 0, 0, 'euro', 'right'], prozent: [0, 0, 0, 'prozent', ''],
  euroFett: [2, 0, 1, 'euro', 'right'], euroGross: [4, 0, 1, 'euro', 'right'], fettLinie: [2, 0, 1, 0, ''], mengeRechts: [0, 0, 0, 'menge', 'right'],
};
const STIL_NR = Object.fromEntries(Object.keys(STILE).map((k, i) => [k, i + 1]));

// eslint-disable-next-line no-control-regex
const xml = t => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const KOPF = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
export function adresse(spalte, zeile) {
  let s = '';
  for (let i = spalte + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s + zeile;
}

function zelle(z, spalte, zeile) {
  if (z === null || z === undefined || z === '') return '';
  const o = typeof z === 'object' ? z : { v: z };
  const s = o.s ? ` s="${STIL_NR[o.s]}"` : ` s="${STIL_NR[typeof o.v === 'number' ? 'menge' : 'text']}"`;
  const r = `r="${adresse(spalte, zeile)}"`;
  const f = o.f ? `<f>${xml(o.f)}</f>` : '';
  if (typeof o.v === 'number' && Number.isFinite(o.v)) return `<c ${r}${s}>${f}<v>${o.v}</v></c>`;
  if (o.f) return `<c ${r}${s} t="str">${f}<v>${xml(o.v ?? '')}</v></c>`;
  if (o.v === null || o.v === undefined || o.v === '') return `<c ${r}${s}/>`;
  return `<c ${r}${s} t="inlineStr"><is><t xml:space="preserve">${xml(o.v)}</t></is></c>`;
}
function blatt(b) {
  const verbunden = [];
  const zeilen = b.zeilen.map((l, i) => {
    const c = l.map((z, k) => { if (z?.ueber > 1) verbunden.push(`${adresse(k, i + 1)}:${adresse(k + z.ueber - 1, i + 1)}`); return zelle(z, k, i + 1); }).join('');
    return `<row r="${i + 1}">${c}</row>`;
  }).join('');
  const breite = b.spalten.length;
  const fest = b.kopf ? `<pane ySplit="${b.kopf}" topLeftCell="A${b.kopf + 1}" activePane="bottomLeft" state="frozen"/>` : '';
  const filter = b.kopf && b.filter ? `<autoFilter ref="A${b.kopf}:${adresse(breite - 1, b.zeilen.length)}"/>` : '';
  return `${KOPF}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">${fest}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${b.spalten.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${zeilen}</sheetData>${filter}${verbunden.length ? `<mergeCells count="${verbunden.length}">${verbunden.map(r => `<mergeCell ref="${r}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${b.quer ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
const STILBLATT = `${KOPF}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="${Object.keys(FORMATE).length}">${Object.entries(FORMATE).map(([k, f]) => `<numFmt numFmtId="${FORMAT_NR[k]}" formatCode="${xml(f)}"/>`).join('')}</numFmts>
<fonts count="6"><font><sz val="10"/><color rgb="FF1A1A1A"/><name val="Arial"/></font><font><sz val="9"/><color rgb="FF666A6E"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FF1A1A1A"/><name val="Arial"/></font><font><sz val="20"/><color rgb="FF1A1A1A"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FF1A1A1A"/><name val="Arial"/></font><font><b/><sz val="9"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0077B3"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FFCDD0D3"/></top><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${Object.keys(STILE).length + 1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${Object.values(STILE).map(([schrift, fuellung, rahmen, format, lage]) => `<xf numFmtId="${format ? FORMAT_NR[format] : 0}" fontId="${schrift}" fillId="${fuellung}" borderId="${rahmen}" xfId="0" applyFont="1"${fuellung ? ' applyFill="1"' : ''}${rahmen ? ' applyBorder="1"' : ''}${format ? ' applyNumberFormat="1"' : ''} applyAlignment="1"><alignment vertical="top"${lage === 'right' ? ' horizontal="right"' : ''}${lage === 'wrap' ? ' wrapText="1"' : ''}/></xf>`).join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Blattnamen: höchstens 31 Zeichen, ohne Sonderzeichen, jeder nur einmal */
export function blattNamen(namen) {
  const da = new Set();
  return namen.map(n => {
    const grund = String(n).replace(/[\\/?*[\]:']/g, ' ').trim().slice(0, 28) || 'Blatt';
    let aus = grund;
    for (let i = 2; da.has(aus.toLowerCase()); i++) aus = `${grund.slice(0, 27)} ${i}`;
    da.add(aus.toLowerCase());
    return aus;
  });
}
export function mappe(blaetter, { titel = '' } = {}) {
  const namen = blattNamen(blaetter.map(b => b.name));
  const teile = {
    '[Content_Types].xml': `${KOPF}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${blaetter.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${KOPF}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'docProps/core.xml': `${KOPF}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(titel)}</dc:title><dc:creator>SCHÄFER IT-Systems</dc:creator></cp:coreProperties>`,
    'xl/workbook.xml': `${KOPF}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${namen.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${blaetter.some(b => b.filter && b.kopf) ? `<definedNames>${blaetter.map((b, i) => (b.filter && b.kopf ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(namen[i])}'!$A$${b.kopf}:$${adresse(b.spalten.length - 1, '')}$${b.zeilen.length}</definedName>` : '')).join('')}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${KOPF}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${blaetter.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${blaetter.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STILBLATT,
    ...Object.fromEntries(blaetter.map((b, i) => [`xl/worksheets/sheet${i + 1}.xml`, blatt(b)])),
  };
  return zipSync(Object.fromEntries(Object.entries(teile).map(([n, t]) => [n, strToU8(t)])), { level: 6 });
}
