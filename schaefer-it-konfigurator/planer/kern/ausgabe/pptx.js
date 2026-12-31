/* =====================================================================
   Kleiner Schreiber für PowerPoint-Dateien (.pptx, Office Open XML nach ISO/IEC 29500), nur fflate zum Packen
   ---------------------------------------------------------------------
   pptx({ titel, fuss, logo: { daten, breite, hoehe }, folien: [Folie], bilder: Map Kennung → { daten: Uint8Array, typ: 'png' | 'jpeg' } }) → Uint8Array
   Folie  { deck, titel, unter, formen: [Form] }      deck: Titelfolie, ihr Titel ist die Textform mit titel: true
   Form   alle Maße in mm auf der Folie (338,667 × 190,5), Schrift in Punkt
     { art: 'text', x, y, b, h, absaetze: [[{ t, pt, fett, leise, farbe }]], lage: 'l' | 'm' | 'r', punkte, titel }
     { art: 'bild', x, y, b, h, bild: Kennung, alt }
     { art: 'tabelle', x, y, b, h, spalten: [{ b, r, luft }], zeilen: [{ hoehe, kopf, zellen: [{ t, pt, fett, leise }] }] }
     { art: 'flaeche', x, y, b, h, farbe: '#rrggbb', deckung: 0…1 }
   Text bleibt Text, Tabellen sind echte Tabellen. Logo, Fußzeile und Foliennummer kommen aus den Layouts.
   Reihenfolge der Elemente streng nach Schema: PowerPoint meldet sonst eine beschädigte Datei.
   ===================================================================== */
import { strToU8, zipSync } from '../../../app/vendor/three/examples/jsm/libs/fflate.module.js';

export const FOLIE = { breite: 12192000 / 36000, hoehe: 6858000 / 36000 };
const KOPF = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PAKET = 'http://schemas.openxmlformats.org/package/2006';
const PML = 'application/vnd.openxmlformats-officedocument.presentationml';
const RAND = 18.25;
const FARBE = { text: '1A1A1A', leise: '63676B', linie: 'D5D8DA', blau: '009FE3' };

// eslint-disable-next-line no-control-regex
const xml = t => String(t ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const emu = mm => Math.round(mm * 36000);
const grad = pt => Math.round(pt * 100);
const farbe = f => `<a:solidFill><a:srgbClr val="${f.replace('#', '').toUpperCase()}"/></a:solidFill>`;
const lage = ({ x, y, b, h }, name = 'a:xfrm') => `<${name}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(b)}" cy="${emu(h)}"/></${name}>`;
const beziehungen = l => `${KOPF}<Relationships xmlns="${PAKET}/relationships">${l.map(([id, art, ziel]) => `<Relationship Id="${id}" Type="${art.startsWith('http') ? art : `${REL}/${art}`}" Target="${ziel}"/>`).join('')}</Relationships>`;

/* ---------- Text ---------- */
function lauf(l, vorgabe = {}) {
  const q = { ...vorgabe, ...l };
  const f = q.farbe ? farbe(q.farbe) : q.leise ? farbe(FARBE.leise) : '';
  return `<a:r><a:rPr lang="de-DE"${q.pt ? ` sz="${grad(q.pt)}"` : ''}${q.fett ? ' b="1"' : ''} dirty="0">${f}</a:rPr><a:t>${xml(q.t)}</a:t></a:r>`;
}
const RICHTUNG = { l: 'l', m: 'ctr', r: 'r' };
function absatz(l, { seite = 'l', punkte = false, abstand = 0, pt = null } = {}) {
  const art = punkte ? ` marL="${emu(5)}" indent="-${emu(5)}"` : '';
  const inhalt = `${abstand ? `<a:spcAft><a:spcPts val="${grad(abstand)}"/></a:spcAft>` : ''}${punkte ? `<a:buClr><a:srgbClr val="${FARBE.blau}"/></a:buClr><a:buFont typeface="Arial"/><a:buChar char="&#8226;"/>` : ''}`;
  const eigen = art || inhalt || seite !== 'l' ? `<a:pPr${art}${seite === 'l' ? '' : ` algn="${RICHTUNG[seite]}"`}>${inhalt}</a:pPr>` : '';
  return `<a:p>${eigen}${l.length ? l.map(q => lauf(q)).join('') : `<a:endParaRPr lang="de-DE"${pt ? ` sz="${grad(pt)}"` : ''} dirty="0"/>`}</a:p>`;
}
const OHNE_RAND = 'lIns="0" tIns="0" rIns="0" bIns="0"';

/* ---------- Formen einer Folie ---------- */
const eigenschaften = (id, name, alt = '') => `<p:cNvPr id="${id}" name="${xml(name)}"${alt ? ` descr="${xml(alt)}"` : ''}/>`;
/** Platzhalter erben Lage und Schrift aus dem Layout. Mit eigener Lage brauchen sie eine Grundform, sonst lässt Keynote sie weg */
function platzhalter(id, name, ph, absaetze, ort = null, koerper = '<a:bodyPr/>') {
  return `<p:sp><p:nvSpPr>${eigenschaften(id, name)}<p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph ${ph}/></p:nvPr></p:nvSpPr><p:spPr>${ort ? `${lage(ort)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>` : ''}</p:spPr><p:txBody>${koerper}<a:lstStyle/>${absaetze}</p:txBody></p:sp>`;
}
function textForm(id, f) {
  const abs = f.absaetze.map(l => absatz(l, { seite: f.lage || 'l', punkte: f.punkte, abstand: f.punkte ? 6 : 0 })).join('');
  return `<p:sp><p:nvSpPr>${eigenschaften(id, `Text ${id}`)}<p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${lage(f)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" ${OHNE_RAND} rtlCol="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>${abs}</p:txBody></p:sp>`;
}
const bildForm = (id, f, rid) => `<p:pic><p:nvPicPr>${eigenschaften(id, `Bild ${id}`, f.alt)}<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${lage(f)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
const flaecheForm = (id, f) => `<p:sp><p:nvSpPr>${eigenschaften(id, `Farbe ${id}`)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${lage(f)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${f.farbe.replace('#', '').toUpperCase()}"><a:alpha val="${Math.round((f.deckung ?? 1) * 100000)}"/></a:srgbClr></a:solidFill><a:ln w="9525">${farbe(f.farbe)}</a:ln></p:spPr></p:sp>`;

const strich = (kante, breite, f) => (f ? `<a:${kante} w="${breite}" cap="flat" cmpd="sng" algn="ctr">${farbe(f)}<a:prstDash val="solid"/></a:${kante}>` : `<a:${kante} w="0"><a:noFill/></a:${kante}>`);
function tabellenForm(id, f) {
  const n = f.spalten.length;
  const zeilen = f.zeilen.map(z => `<a:tr h="${emu(z.hoehe)}">${z.zellen.map((c, i) => {
    const text = String(c.t ?? '') === '' ? `<a:p><a:endParaRPr lang="de-DE" sz="${grad(c.pt)}" dirty="0"/></a:p>` : absatz([{ ...c, leise: c.leise || z.kopf }], { seite: f.spalten[i].r ? 'r' : 'l' });
    const unten = z.kopf ? strich('lnB', 12700, FARBE.text) : strich('lnB', 6350, FARBE.linie);
    return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${text}</a:txBody><a:tcPr marL="${i ? emu(f.spalten[i].luft || 1.7) : 0}" marR="${i < n - 1 ? emu(1.7) : 0}" marT="${emu(0.5)}" marB="${emu(0.5)}" anchor="${z.kopf ? 'b' : 'ctr'}">${strich('lnL')}${strich('lnR')}${strich('lnT')}${unten}<a:noFill/></a:tcPr></a:tc>`;
  }).join('')}</a:tr>`).join('');
  return `<p:graphicFrame><p:nvGraphicFramePr>${eigenschaften(id, `Tabelle ${id}`)}<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>${lage(f, 'p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr${f.zeilen[0]?.kopf ? ' firstRow="1"' : ''}/><a:tblGrid>${f.spalten.map(s => `<a:gridCol w="${emu(s.b)}"/>`).join('')}</a:tblGrid>${zeilen}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}

const GRUPPE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const NUMMER = '<a:p><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="de-DE" dirty="0"/><a:t>‹Nr.›</a:t></a:fld><a:endParaRPr lang="de-DE" dirty="0"/></a:p>';
const FUSS = { x: RAND, y: FOLIE.hoehe - 12, b: 200, h: 6 };
const NR = { x: FOLIE.breite - RAND - 40, y: FOLIE.hoehe - 12, b: 40, h: 6 };

function folie(f, fuss, bildRel) {
  let id = 1;
  const teile = [];
  if (!f.deck) teile.push(platzhalter(++id, 'Titel', 'type="title"', absatz([{ t: f.titel }])));
  if (!f.deck && f.unter) teile.push(platzhalter(++id, 'Untertitel', 'type="body" sz="quarter" idx="13"', absatz([{ t: f.unter }])));
  for (const q of f.formen) {
    id++;
    if (q.art === 'text' && q.titel) teile.push(platzhalter(id, 'Titel', 'type="ctrTitle"', q.absaetze.map(l => absatz(l.map(({ t }) => ({ t })))).join(''), q));
    else if (q.art === 'text') teile.push(textForm(id, q));
    else if (q.art === 'bild') teile.push(bildForm(id, q, bildRel(q.bild)));
    else if (q.art === 'tabelle') teile.push(tabellenForm(id, q));
    else if (q.art === 'flaeche') teile.push(flaecheForm(id, q));
  }
  if (!f.deck) teile.push(platzhalter(++id, 'Fußzeile', 'type="ftr" sz="quarter" idx="11"', absatz([{ t: fuss }])), platzhalter(++id, 'Foliennummer', 'type="sldNum" sz="quarter" idx="12"', NUMMER));
  return `${KOPF}<p:sld ${NS}><p:cSld><p:spTree>${GRUPPE}${teile.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

/* ---------- Master und Layouts ---------- */
const KASTEN = `<a:bodyPr vert="horz" wrap="square" ${OHNE_RAND} rtlCol="0" anchor="t"><a:normAutofit/></a:bodyPr>`;
const TITELORT = { x: RAND, y: 11, b: 232, h: 12 };
const TEXTORT = { x: RAND, y: 38.77, b: FOLIE.breite - 2 * RAND, h: 128 };
const stufe = (nr, pt, mehr = '', f = 'tx1', links = 0, punkt = '<a:buNone/>') => `<a:lvl${nr}pPr marL="${emu(links)}"${links ? ` indent="-${emu(5)}"` : ' indent="0"'} algn="l" defTabSz="914400" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1">${mehr}${punkt}<a:defRPr sz="${grad(pt)}" kern="1200"><a:solidFill><a:schemeClr val="${f}"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${nr}pPr>`;
const kleineSchrift = seite => `<a:lstStyle><a:lvl1pPr algn="${seite}"><a:defRPr sz="900"><a:solidFill><a:srgbClr val="${FARBE.leise}"/></a:solidFill></a:defRPr></a:lvl1pPr></a:lstStyle>`;
const fussForm = (id, text) => platzhalter(id, 'Fußzeile', 'type="ftr" sz="quarter" idx="11"', absatz([{ t: text }]), FUSS, `<a:bodyPr vert="horz" ${OHNE_RAND} rtlCol="0" anchor="ctr"/>`).replace('<a:lstStyle/>', kleineSchrift('l'));
const nrForm = id => platzhalter(id, 'Foliennummer', 'type="sldNum" sz="quarter" idx="12"', NUMMER, NR, `<a:bodyPr vert="horz" ${OHNE_RAND} rtlCol="0" anchor="ctr"/>`).replace('<a:lstStyle/>', kleineSchrift('r'));
function logoForm(id, logo, hoehe, oben) {
  if (!logo) return '';
  const b = hoehe * logo.breite / logo.hoehe;
  return `<p:pic><p:nvPicPr>${eigenschaften(id, 'Logo', 'SCHÄFER WERKE')}<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr userDrawn="1"/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${lage({ x: FOLIE.breite - RAND - b, y: oben, b, h: hoehe })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}
function master(fuss) {
  const text = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => stufe(i, i === 1 ? 14 : 12, '<a:spcBef><a:spcPts val="600"/></a:spcBef>', 'tx1', i * 5, '<a:buFont typeface="Arial"/><a:buChar char="&#8226;"/>')).join('');
  const andere = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => stufe(i, 12, '', 'tx1', 0, '')).join('');
  return `${KOPF}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GRUPPE}${platzhalter(2, 'Titel', 'type="title"', absatz([{ t: 'Titel' }]), TITELORT, KASTEN)}${platzhalter(3, 'Text', 'type="body" idx="1"', absatz([{ t: 'Text' }]), TEXTORT, KASTEN)}${fussForm(4, fuss)}${nrForm(5)}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/><p:sldLayoutId id="2147483650" r:id="rId2"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l" defTabSz="914400" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:lnSpc><a:spcPct val="95000"/></a:lnSpc><a:spcBef><a:spcPct val="0"/></a:spcBef><a:buNone/><a:defRPr sz="2400" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/><a:ea typeface="+mj-ea"/><a:cs typeface="+mj-cs"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle>${text}</p:bodyStyle><p:otherStyle><a:defPPr><a:defRPr lang="de-DE"/></a:defPPr>${andere}</p:otherStyle></p:txStyles></p:sldMaster>`;
}
const layout = (art, name, inhalt) => `${KOPF}<p:sldLayout ${NS} type="${art}" preserve="1"><p:cSld name="${name}"><p:spTree>${GRUPPE}${inhalt}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
const layoutTitel = logo => layout('title', 'Titelfolie', `${logoForm(4, logo, 13.7, 13.7)}${platzhalter(2, 'Titel', 'type="ctrTitle"', absatz([{ t: 'Titel' }]), { x: RAND, y: 142, b: 220, h: 20 }, `<a:bodyPr anchor="t"><a:normAutofit/></a:bodyPr>`).replace('<a:lstStyle/>', '<a:lstStyle><a:lvl1pPr algn="l"><a:defRPr sz="3800"/></a:lvl1pPr></a:lstStyle>')}`);
const UNTER = `<a:lstStyle><a:lvl1pPr marL="0" indent="0"><a:spcBef><a:spcPts val="0"/></a:spcBef><a:buNone/><a:defRPr sz="1050"><a:solidFill><a:srgbClr val="${FARBE.leise}"/></a:solidFill></a:defRPr></a:lvl1pPr></a:lstStyle>`;
const layoutInhalt = (logo, fuss) => layout('titleOnly', 'Titel und Inhalt', `${logoForm(6, logo, 8.67, 12.5)}${platzhalter(2, 'Titel', 'type="title"', absatz([{ t: 'Titel' }]))}${platzhalter(3, 'Untertitel', 'type="body" sz="quarter" idx="13"', absatz([{ t: 'Untertitel' }]), { x: RAND, y: 23.4, b: FOLIE.breite - 2 * RAND, h: 6 }).replace('<a:lstStyle/>', UNTER)}${fussForm(4, fuss)}${nrForm(5)}`);

const verlauf = s => `<a:gs pos="${s}"><a:schemeClr val="phClr"/></a:gs>`;
const THEMA = `${KOPF}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="SCHÄFER"><a:themeElements><a:clrScheme name="SCHÄFER"><a:dk1><a:srgbClr val="1A1A1A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="4D4D4D"/></a:dk2><a:lt2><a:srgbClr val="F0F1F3"/></a:lt2><a:accent1><a:srgbClr val="009FE3"/></a:accent1><a:accent2><a:srgbClr val="0077B3"/></a:accent2><a:accent3><a:srgbClr val="4D4D4D"/></a:accent3><a:accent4><a:srgbClr val="9AA2A9"/></a:accent4><a:accent5><a:srgbClr val="1F9D61"/></a:accent5><a:accent6><a:srgbClr val="E0A020"/></a:accent6><a:hlink><a:srgbClr val="0077B3"/></a:hlink><a:folHlink><a:srgbClr val="4D4D4D"/></a:folHlink></a:clrScheme><a:fontScheme name="SCHÄFER"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="SCHÄFER"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:gradFill rotWithShape="1"><a:gsLst>${verlauf(0)}${verlauf(100000)}</a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst>${[6350, 12700, 19050].map(w => `<a:ln w="${w}" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>`).join('')}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;

/* ---------- Paket ---------- */
export function pptx({ titel = '', fuss = '', logo = null, folien, bilder = new Map(), datum = new Date() }) {
  const teile = new Map();
  const text = (pfad, inhalt) => teile.set(pfad, strToU8(inhalt));
  const nummern = new Map([...bilder.keys()].map((k, i) => [k, i + 1]));
  const datei = k => `bild${nummern.get(k)}.${bilder.get(k).typ === 'jpeg' ? 'jpg' : 'png'}`;
  const zeit = datum.toISOString().replace(/\.\d+Z$/, 'Z');
  const N = folien.length;

  text('[Content_Types].xml', `${KOPF}<Types xmlns="${PAKET}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="${PML}.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${PML}.slideMaster+xml"/>${[1, 2].map(i => `<Override PartName="/ppt/slideLayouts/slideLayout${i}.xml" ContentType="${PML}.slideLayout+xml"/>`).join('')}${folien.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${PML}.slide+xml"/>`).join('')}<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/presProps.xml" ContentType="${PML}.presProps+xml"/><Override PartName="/ppt/viewProps.xml" ContentType="${PML}.viewProps+xml"/><Override PartName="/ppt/tableStyles.xml" ContentType="${PML}.tableStyles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`);
  text('_rels/.rels', beziehungen([['rId1', 'officeDocument', 'ppt/presentation.xml'], ['rId2', `${PAKET}/relationships/metadata/core-properties`, 'docProps/core.xml'], ['rId3', 'extended-properties', 'docProps/app.xml']]));
  text('docProps/core.xml', `${KOPF}<cp:coreProperties xmlns:cp="${PAKET}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(titel)}</dc:title><dc:creator>SCHÄFER IT-Systems</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${zeit}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${zeit}</dcterms:modified></cp:coreProperties>`);
  text('docProps/app.xml', `${KOPF}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>SCHÄFER IT-Planer</Application><PresentationFormat>Breitbild</PresentationFormat><Slides>${N}</Slides></Properties>`);

  text('ppt/presentation.xml', `${KOPF}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${folien.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 6}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${emu(FOLIE.breite)}" cy="${emu(FOLIE.hoehe)}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:defPPr><a:defRPr lang="de-DE"/></a:defPPr>${stufe(1, 12, '', 'tx1', 0, '')}</p:defaultTextStyle></p:presentation>`);
  text('ppt/_rels/presentation.xml.rels', beziehungen([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'presProps', 'presProps.xml'], ['rId3', 'viewProps', 'viewProps.xml'], ['rId4', 'theme', 'theme/theme1.xml'], ['rId5', 'tableStyles', 'tableStyles.xml'], ...folien.map((_, i) => [`rId${i + 6}`, 'slide', `slides/slide${i + 1}.xml`])]));
  text('ppt/presProps.xml', `${KOPF}<p:presentationPr ${NS}/>`);
  text('ppt/viewProps.xml', `${KOPF}<p:viewPr ${NS}/>`);
  text('ppt/tableStyles.xml', `${KOPF}<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`);
  text('ppt/theme/theme1.xml', THEMA);

  text('ppt/slideMasters/slideMaster1.xml', master(fuss));
  text('ppt/slideMasters/_rels/slideMaster1.xml.rels', beziehungen([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'slideLayout', '../slideLayouts/slideLayout2.xml'], ['rId3', 'theme', '../theme/theme1.xml']]));
  text('ppt/slideLayouts/slideLayout1.xml', layoutTitel(logo));
  text('ppt/slideLayouts/slideLayout2.xml', layoutInhalt(logo, fuss));
  for (const i of [1, 2]) text(`ppt/slideLayouts/_rels/slideLayout${i}.xml.rels`, beziehungen([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml'], ...(logo ? [['rId2', 'image', '../media/logo.png']] : [])]));
  if (logo) teile.set('ppt/media/logo.png', [logo.daten, { level: 0 }]);

  folien.forEach((f, i) => {
    const rel = [['rId1', 'slideLayout', `../slideLayouts/slideLayout${f.deck ? 1 : 2}.xml`]];
    const da = new Map();
    const bildRel = k => {
      if (!da.has(k)) {
        da.set(k, `rId${rel.length + 1}`);
        rel.push([da.get(k), 'image', `../media/${datei(k)}`]);
      }
      return da.get(k);
    };
    text(`ppt/slides/slide${i + 1}.xml`, folie({ ...f, formen: f.formen.filter(q => q.art !== 'bild' || bilder.has(q.bild)) }, fuss, bildRel));
    text(`ppt/slides/_rels/slide${i + 1}.xml.rels`, beziehungen(rel));
  });
  // Bilder sind schon gepackt: nur ablegen
  for (const k of bilder.keys()) teile.set(`ppt/media/${datei(k)}`, [bilder.get(k).daten, { level: 0 }]);
  return zipSync(Object.fromEntries(teile), { level: 6 });
}
