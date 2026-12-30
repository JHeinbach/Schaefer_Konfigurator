/* =====================================================================
   Angebot als Druckseiten (A4 hoch): Inhalt in Blöcke zerlegen, Blöcke auf Blätter verteilen, drucken
   ---------------------------------------------------------------------
   bilderSammeln(p, k, o)     → { logo, raum: Map Raum → { foto, plan }, schrank: Map Schrank → Rahmenbild }    (3D-Bild, Grundrisse, Frontbilder)
   bloecke(p, k, o, bilder)   → [Block]   Block = { html, neu (neues Blatt), halten (nicht allein ans Ende), tabelle: { id, kopf } für eine Tabellenzeile, deckblatt }
   umbrechen(bloecke, p)      → [HTMLElement]   fertige Blätter mit Kopf, Fuß und Seitenzahl; misst im Dokument
   drucken(blaetter, name)    Druckdialog des Browsers, dort auch als PDF
   o = { preise, bild, plan, belegung, technik, bauseits, bedingungen }   was hinein soll
   ===================================================================== */
import { ANNAHMEN, annahmenVon, schrankVon } from '../../kern/modell.js';
import { textVon } from '../../kern/moduldaten/angebot.js';
import { projektKennzahlen, raumKennzahlen } from '../../kern/kennzahlen.js';
import { schrankDaten } from '../../kern/bruecke.js';
import { GRUPPEN, ortText } from '../../kern/stueckliste.js';
import { kgText, kwText, mehrzahl, zahl } from '../format.js';
import { planSvg } from '../plan/planbild.js';
import { belegungHtml, schrankhoehe } from './belegung.js';
import { rahmenBild, raumFoto } from './bilder.js';
import { betrag, offenText } from './kalkulation.js';

const LOGO = '/app/bilder/schaefer-werke-logo.png';
/** Absender: Briefkopf der SCHÄFER Ausstattungssysteme GmbH (Checkliste Standardmontage, 27.11.2025) */
const FIRMA = 'SCHÄFER Ausstattungssysteme GmbH, Pfannenbergstr. 1, 57290 Neunkirchen';
const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Maße und Mengen nicht am Zeilenende trennen: „12 × C19“, „1.200 mm“ */
const fest = t => esc(t).replace(/ × /g, '\u00a0×\u00a0').replace(/(\d) (mm|kW|HE|A|m|kg)\b/g, '$1\u00a0$2');
const absatz = t => esc(t).split(/\n{2,}/).map(x => `<p>${x.replace(/\n/g, '<br>')}</p>`).join('');
export const tagText = iso => (iso ? new Date(`${iso}T12:00:00`) : new Date()).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
export const gueltigBis = a => { const d = a.datum ? new Date(`${a.datum}T12:00:00`) : new Date(); d.setDate(d.getDate() + a.gueltig); return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }); };

/* ---------- Bilder ---------- */
/** Schränke eines Raums mit Anzahl, in der Reihenfolge ihres Vorkommens */
export function schraenkeIm(p, raum) {
  const m = new Map();
  const dazu = (id, ort) => { const x = m.get(id) || { id, n: 0, orte: [] }; x.n++; x.orte.push(ort); m.set(id, x); };
  for (const q of raum.reihen) for (const t of q.plaetze) if (t.typ !== 'K' && t.typ !== 'L') dazu(t.typ, { raum: raum.id, reihe: q.id, platz: t.id });
  for (const o of raum.objekte) if (o.art === 'schrank') dazu(o.schrank, { raum: raum.id, objekt: o.id });
  return [...m.values()].map(x => ({ ...x, schrank: schrankVon(p, x.id) })).filter(x => x.schrank);
}
export async function bilderSammeln(p, k, o) {
  const aus = { logo: LOGO, foto: '', rahmen: new Map() };
  const raeume = [...k.raeume, ...k.alternativen.map(x => x.raum)];
  if (!raeume.length || !(o.bild || o.belegung)) return aus;
  if (o.bild) {
    const gross = [...raeume].sort((a, b) => raumKennzahlen(p, b).racks - raumKennzahlen(p, a).racks)[0];
    if (gross.reihen.length || gross.objekte.length) {
      try { aus.foto = URL.createObjectURL(await raumFoto(p, gross, { breite: 2040, hoehe: 1260 })); } catch (e) { console.warn('Raumbild fehlt', e); }
    }
  }
  if (o.belegung) for (const id of new Set(raeume.flatMap(r => schraenkeIm(p, r).map(x => x.id)))) {
    const bild = await rahmenBild(p, schrankVon(p, id));
    if (bild) aus.rahmen.set(id, bild);
  }
  return aus;
}

/* ---------- Inhalt ---------- */
const titel = (t, unter = '') => `<h2>${esc(t)}</h2>${unter ? `<p class="unter">${esc(unter)}</p>` : ''}`;
const fakten = l => `<dl class="fakten">${l.filter(Boolean).map(([n, w]) => `<div><dt>${esc(n)}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl>`;

function deckblatt(p, k, o, bilder) {
  const a = p.angebot;
  const daten = [a.nummer && ['Angebotsnummer', a.nummer], ['Datum', tagText(a.datum)], o.preise && ['Gültig bis', gueltigBis(a)], a.ansprechpartner && ['Ansprechpartner', a.ansprechpartner], a.telefon && ['Telefon', a.telefon], a.email && ['E-Mail', a.email]].filter(Boolean);
  return { deckblatt: true, neu: true, html: `<div class="deckblatt"><img class="logo" src="${bilder.logo}" alt="SCHÄFER WERKE">
    ${bilder.foto ? `<img class="bild" src="${bilder.foto}" alt="">` : '<div class="bild ohne"></div>'}
    <h1>${o.preise ? 'Angebot' : 'Stückliste'}</h1><p class="projekt">${esc(p.name)}</p>${p.kunde || p.ort ? `<p class="kunde">${esc([p.kunde, p.ort].filter(Boolean).join(', '))}</p>` : ''}
    <dl>${daten.map(([n, w]) => `<div><dt>${esc(n)}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl></div>` };
}

function zusammenfassung(p, k, o) {
  const s = k.summen;
  const a = p.angebot;
  const z = projektKennzahlen({ ...p, raeume: k.raeume.filter(r => !k.alternativen.some(x => x.raum.id === r.id)) });
  const aus = [{ neu: true, halten: true, html: titel('Zusammenfassung') }];
  if (o.preise && textVon(a, 'einleitung').trim()) aus.push({ html: `<div class="text">${absatz(textVon(a, 'einleitung'))}</div>` });
  aus.push({ html: fakten([['Räume', zahl(z.raeume)], ['Schränke', zahl(z.racks)], ['IT-Leistung', kwText(z.kw)], z.kuehlung + z.eigenKw > 0 && ['Kühlleistung', kwText(z.kuehlung + z.eigenKw)], ['Artikel', zahl(s.artikel)]]) });
  aus.push(...umfang(k, o));
  if (k.raeume.length > 1) aus.push({ halten: true, html: '<h3>Räume</h3>' });
  if (k.raeume.length > 1) for (const r of k.raeume) {
    const x = raumKennzahlen(p, r);
    const alt = k.alternativen.find(q => q.raum.id === r.id);
    aus.push({ tabelle: { id: 'raeume', kopf: '<th>Raum</th><th class="r">Fläche</th><th class="r">Schränke</th><th class="r">IT-Leistung</th><th class="r">Kühlleistung</th>' },
      html: `<tr><td>${esc(r.name)}${alt ? ` <small>Alternative zu ${esc(alt.statt.name)}</small>` : ''}</td><td class="r">${zahl(x.flaeche, 1)} m²</td><td class="r">${zahl(x.racks)}</td><td class="r">${kwText(x.kw)}</td><td class="r">${x.kuehlung + x.eigenKw ? kwText(x.kuehlung + x.eigenKw) : '–'}</td></tr>` });
  }
  if (o.preise) aus.push({ html: summenHtml(p, k) });
  return aus;
}
/** Lieferumfang in einem Blick: je Produktgruppe die drei wichtigsten Artikel und die Summe */
function umfang(k, o) {
  const zeilen = k.gruppen.flatMap(g => g.zeilen).filter(x => x.status === 'dabei');
  return GRUPPEN.map(([id, name]) => [name, zeilen.filter(x => x.gruppe === id)]).filter(([, l]) => l.length).map(([name, l]) => {
    const artikel = new Map();
    // Größen und Farben stehen bei den Positionen; hier zählt die Art
    for (const x of l) { const kurz = x.text.split(',')[0]; artikel.set(kurz, x.einheit === 'pauschal' ? 0 : (artikel.get(kurz) || 0) + x.menge); }
    const texte = [...artikel].map(([kurz, n]) => (n ? `${zahl(n, Number.isInteger(n) ? 0 : 2)} × ${kurz}` : kurz));
    const summe = l.reduce((a, x) => a + (x.summe || 0), 0);
    return { tabelle: { id: 'umfang', kopf: `<th>Lieferumfang</th><th></th>${o.preise ? '<th class="r">Summe</th>' : ''}` },
      html: `<tr><td><b>${esc(name)}</b></td><td>${esc(texte.slice(0, 3).join(', '))}${artikel.size > 3 ? ` und ${mehrzahl(artikel.size - 3, 'weiterer Artikel', 'weitere Artikel')}` : ''}</td>${o.preise ? `<td class="r">${summe ? betrag(summe) : 'auf Anfrage'}</td>` : ''}</tr>` };
  });
}
function summenHtml(p, k) {
  const s = k.summen;
  const a = p.angebot;
  if (!s.mitPreis) return '<div class="summe"><div class="netto"><span>Preis</span><b>auf Anfrage</b></div></div>';
  const z = (n, w, klasse = '') => `<div class="${klasse}"><span>${esc(n)}</span><b>${esc(w)}</b></div>`;
  return `<div class="summe">${s.aufschlag || s.rabatt ? z('Summe der Positionen', betrag(s.zeilen)) : ''}${s.aufschlag ? z(`${a.aufschlagName} ${zahl(a.aufschlag, null)} %`, betrag(s.aufschlag)) : ''}${s.rabatt ? z(`Rabatt ${zahl(a.rabatt, null)} %`, `− ${betrag(s.rabatt)}`) : ''}
    ${z('Netto', betrag(s.netto), 'netto')}${z(`Mehrwertsteuer ${zahl(a.mwst, null)} %`, betrag(s.mwst))}${z('Brutto', betrag(s.brutto), 'fett')}${s.offen ? `<p>${esc(offenText(s.offen))}</p>` : ''}${s.optionalArtikel ? z('Optional, nicht enthalten', s.optional ? betrag(s.optional) : 'auf Anfrage') : ''}</div>`;
}

const JE_BLATT = 170; // nutzbare Breite in mm
function raumSeiten(p, raum, o, bilder, statt) {
  const x = raumKennzahlen(p, raum);
  const aus = [{ neu: true, halten: true, html: titel(raum.name, statt ? `Alternative zu ${statt.name}` : '') + fakten([['Fläche', `${zahl(x.flaeche, 1)} m²`], ['Schränke', zahl(x.racks)], ['IT-Leistung', kwText(x.kw)], x.kuehler > 0 && ['Kühler', zahl(x.kuehler)], raum.doppelboden > 0 && ['Doppelboden', `${zahl(raum.doppelboden)} mm`]]) }];
  if (raum.notiz.trim()) aus.push({ html: `<div class="text">${absatz(raum.notiz)}</div>` });
  if (o.plan) aus.push({ html: `<div class="grundriss">${planSvg(p, raum, { breite: JE_BLATT, hoehe: 104, schriftfeld: false, legende: true, rahmen: false }).replace(/<svg ([^>]*?)width="[^"]*"([^>]*?)height="[^"]*"/, '<svg $1$2')}</div>` });
  const l = schraenkeIm(p, raum);
  if (o.belegung && l.length) {
    const hoechste = Math.max(...l.map(q => schrankhoehe(p, q.schrank)));
    const n = Math.min(6, Math.max(3, l.length));
    const breiteste = Math.max(...l.map(q => schrankDaten(p, q.schrank).masse.breite));
    const massstab = Math.max(24, Math.ceil(hoechste / (o.plan ? 66 : 110)), Math.ceil(breiteste / (JE_BLATT / n - 8.2)));
    aus.push({ halten: true, html: `<h3>Belegung der Schränke</h3>` });
    let reihe = [];
    let breite = 0;
    const ab = () => { if (reihe.length) aus.push({ html: `<div class="belegungen">${reihe.join('')}</div>` }); reihe = []; breite = 0; };
    for (const q of l) {
      const d = schrankDaten(p, q.schrank);
      const b = belegungHtml(p, q.schrank, { massstab, rahmen: bilder.rahmen.get(q.id) || null });
      const w = Math.max(b.breite + 5, 23);
      if (breite + w > JE_BLATT) ab();
      reihe.push(`<figure style="width:${w.toFixed(1)}mm"><div class="stand" style="height:${(hoechste / massstab).toFixed(2)}mm">${b.html}</div><figcaption><b>${q.n} × ${esc(q.schrank.name)}</b>${esc(ortText(p, q.orte, 3))}<br>${d.s.watt ? kwText(d.s.watt / 1000) : 'ohne Geräte'}${d.s.kg ? `, ${kgText(d.s.kg)}` : ''}</figcaption></figure>`);
      breite += w + 3;
    }
    ab();
  }
  return aus;
}

function positionen(p, k, o) {
  const kopf = `<th>Pos.</th><th>Bezeichnung</th><th class="r">Menge</th>${o.preise ? '<th class="r">Einzelpreis</th><th class="r">Gesamt</th>' : ''}`;
  const tabelle = { id: 'positionen', kopf };
  const breite = o.preise ? 5 : 3;
  const zeile = (z, status = z.status) => `<tr class="${status === 'dabei' ? '' : 'neben'}"><td>${esc(z.nr)}</td><td>${fest(z.text)}<small>${esc([z.sap || (z.frei ? '' : 'Nummer auf Anfrage'), status === 'optional' ? 'optional, nicht in der Summe' : status === 'bauseits' ? 'bauseits, nicht in der Summe' : ''].filter(Boolean).join(', '))}</small></td><td class="r">${zahl(z.menge, Number.isInteger(z.menge) ? 0 : 2)} ${esc(z.einheit)}</td>${o.preise ? (status === 'bauseits' ? '<td></td><td></td>' : `<td class="r">${z.einzel === null ? 'auf Anfrage' : betrag(z.einzel)}</td><td class="r">${z.summe === null ? '' : betrag(z.summe)}</td>`) : ''}</tr>`;
  const gruppen = l => l.flatMap(g => [
    { tabelle, halten: true, html: `<tr class="gruppe"><td>${esc(g.nr)}</td><td colspan="${o.preise ? breite - 2 : breite - 1}">${esc(g.titel)}${g.unter ? `<small>${esc(g.unter)}</small>` : ''}</td>${o.preise ? `<td class="r">${g.summe ? betrag(g.summe) : g.offen ? 'auf Anfrage' : ''}</td>` : ''}</tr>` },
    ...g.zeilen.map(z => ({ tabelle, html: zeile(z) })),
  ]);
  const aus = [{ neu: true, halten: true, html: titel('Positionen') }, ...gruppen(k.gruppen)];
  if (o.preise) {
    // Die Summe steht nie allein auf einer Seite: die letzten Zeilen gehen mit
    for (const b of aus.slice(-3)) b.halten = true;
    aus.push({ html: summenHtml(p, k) });
  }
  k.alternativen.forEach((x, i) => {
    aus.push({ neu: true, halten: true, html: titel(`Alternative: ${x.raum.name}`, `Statt ${x.statt.name}${!o.preise ? '' : x.unterschied === null ? ', Preis auf Anfrage' : `, ${x.unterschied >= 0 ? 'Mehrpreis' : 'Minderpreis'} ${betrag(Math.abs(x.unterschied))} netto`}. Nicht in der Summe enthalten.`) });
    for (const b of gruppen(x.gruppen)) aus.push({ ...b, tabelle: { ...b.tabelle, id: `alt${i}` } });
  });
  return aus;
}

function technik(p, k) {
  const raeume = [...k.raeume];
  const aus = [{ neu: true, halten: true, html: titel('Technische Daten') }];
  const kopf = `<th>Raum</th>${raeume.slice(0, 5).map(r => `<th class="r">${esc(r.name)}</th>`).join('')}`;
  const l = raeume.slice(0, 5).map(r => [r, raumKennzahlen(p, r)]);
  const reihe = (n, w) => aus.push({ tabelle: { id: 'technik-raum', kopf }, html: `<tr><td>${esc(n)}</td>${l.map(([r, x]) => `<td class="r">${esc(w(x, r))}</td>`).join('')}</tr>` });
  reihe('Maße', (x, r) => `${zahl(r.breite / 1000, 2)} × ${zahl(r.tiefe / 1000, 2)} × ${zahl(r.hoehe / 1000, 2)} m`);
  reihe('Schränke', x => zahl(x.racks));
  reihe('Höheneinheiten', x => `${zahl(x.he)}, davon ${zahl(x.heFrei + x.ouFrei)} frei`);
  reihe('IT-Leistung', x => kwText(x.kw));
  reihe('Leistung je Schrank', x => kwText(x.kwJeRack));
  reihe('Kühler', x => zahl(x.kuehler));
  reihe('Kühlleistung bei 38 °C Rückluft', x => (x.kuehlung ? kwText(x.kuehlung) : '–'));
  reihe('Steckdosenleisten', x => zahl(x.pdus));
  reihe('Gewicht der Geräte', x => kgText(x.kg));
  const schraenke = [...new Map(k.raeume.flatMap(r => schraenkeIm(p, r)).map(x => [x.id, x.schrank])).values()];
  if (schraenke.length) aus.push({ halten: true, html: '<h3>Schränke</h3>' });
  for (const s of schraenke) {
    const d = schrankDaten(p, s);
    aus.push({ tabelle: { id: 'technik-schrank', kopf: '<th>Schrank</th><th>Bauart</th><th class="r">B × H × T in mm</th><th class="r">Leistung</th><th class="r">Geräte</th><th class="r">Traglast</th>' },
      html: `<tr><td>${esc(s.name)}</td><td>${esc(d.eintrag.name)}</td><td class="r">${zahl(d.masse.breite)} × ${zahl(d.masse.hoehe)} × ${zahl(d.masse.tiefe)}</td><td class="r">${d.s.watt ? kwText(d.s.watt / 1000) : '–'}</td><td class="r">${d.s.kg ? kgText(d.s.kg) : '–'}</td><td class="r">${d.traglast ? kgText(d.traglast) : 'auf Anfrage'}</td></tr>` });
  }
  return aus;
}

function bauseits(p, k) {
  const tabelle = { id: 'bauseits', kopf: '<th>Bezeichnung</th><th>Ort</th><th class="r">Menge</th>' };
  return [{ neu: true, halten: true, html: titel('Leistungen des Auftraggebers', 'Nicht im Angebot enthalten. Leistung, Gewicht und Luftmenge der IT-Geräte sind Richtwerte.') },
    ...['Raum', 'Stromanschlüsse', 'Kälte', 'IT-Technik'].flatMap(g => {
      const l = k.bauseits.filter(x => x.gruppe === g);
      return l.length ? [{ tabelle, halten: true, html: `<tr class="gruppe"><td colspan="3">${esc(g)}</td></tr>` },
        ...l.map(x => ({ tabelle, html: `<tr><td>${esc(x.text)}</td><td>${esc(ortText(p, x.orte, 3))}</td><td class="r">${zahl(x.menge, Number.isInteger(x.menge) ? 0 : 1)} ${esc(x.einheit)}</td></tr>` }))] : [];
    })];
}

function bedingungen(p, o) {
  const a = p.angebot;
  const w = annahmenVon(p);
  const eigene = Object.keys(p.annahmen);
  const aus = [{ neu: true, halten: true, html: titel(o.preise ? 'Bedingungen und Annahmen' : 'Annahmen') }];
  if (o.preise) {
    for (const [id, name] of [['lieferung', 'Lieferung'], ['zahlung', 'Zahlung'], ['hinweise', 'Hinweise']]) if (textVon(a, id).trim()) aus.push({ html: `<div class="text"><h3>${name}</h3>${absatz(textVon(a, id))}</div>` });
    aus.push({ html: `<div class="text"><h3>Gültigkeit</h3><p>Dieses Angebot gilt bis ${esc(gueltigBis(a))}.</p></div>` });
  }
  aus.push({ halten: true, html: '<h3>Grundlagen der Planung</h3>' });
  const zeigen = ['zuluft', 'auslastung', ...eigene.filter(x => !['zuluft', 'auslastung'].includes(x))].filter(x => ANNAHMEN[x]);
  const texte = ['Leistung, Gewicht und Luftmenge der IT-Geräte sind Richtwerte und keine Angaben der Hersteller.', 'Mengen und Maße sind aus der Planung gerechnet. Ein Aufmaß vor Ort geht vor.', 'Leitungswege und Kaltwasserleitungen werden nach Aufmaß festgelegt.', ...zeigen.map(x => `${ANNAHMEN[x].name}: ${ANNAHMEN[x].einheit ? `${zahl(w[x], w[x] % 1 ? 2 : 0)} ${ANNAHMEN[x].einheit}` : `${zahl(w[x] * 100)} %`}`)];
  aus.push({ html: `<ul class="annahmen">${texte.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` });
  if (o.preise && textVon(a, 'schluss').trim()) aus.push({ html: `<div class="text schluss">${absatz(textVon(a, 'schluss'))}${a.ansprechpartner ? `<p>${esc(a.ansprechpartner)}<br>SCHÄFER IT-Systems</p>` : ''}</div>` });
  return aus;
}

export function bloecke(p, k, o, bilder) {
  return [
    deckblatt(p, k, o, bilder), ...zusammenfassung(p, k, o),
    ...(o.plan || o.belegung ? k.raeume.flatMap(r => (r.reihen.length || r.objekte.length ? raumSeiten(p, r, o, bilder, k.alternativen.find(x => x.raum.id === r.id)?.statt) : [])) : []),
    ...positionen(p, k, o), ...(o.technik ? technik(p, k) : []), ...(o.bauseits && k.bauseits.length ? bauseits(p, k) : []), ...(o.bedingungen ? bedingungen(p, o) : []),
  ];
}

/* ---------- Blätter ---------- */
const knoten = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content; };
export function umbrechen(liste, p, { name = 'Angebot', logo = LOGO } = {}) {
  const bank = document.createElement('div');
  bank.className = 'angebot-druck angebot-messen';
  document.body.append(bank);
  const blaetter = [];
  let blatt = null;
  let inhalt = null;
  let drauf = [];
  const neuesBlatt = deck => {
    blatt = document.createElement('section');
    blatt.className = `angebot-blatt${deck ? ' deck' : ''}`;
    blatt.innerHTML = deck ? '<div class="inhalt"></div>' : `<header><span>${esc([name, p.angebot.nummer, p.name].filter(Boolean).join(' · '))}</span><img src="${logo}" alt="SCHÄFER WERKE"></header><div class="inhalt"></div><footer><span>${esc(FIRMA)}</span><span class="nr"></span></footer>`;
    inhalt = blatt.querySelector('.inhalt');
    bank.append(blatt);
    blaetter.push(blatt);
    drauf = [];
  };
  const legen = b => {
    if (b.tabelle) {
      let t = inhalt.lastElementChild;
      if (t?.tagName !== 'TABLE' || t.dataset.id !== b.tabelle.id) { inhalt.append(knoten(`<table data-id="${esc(b.tabelle.id)}"><thead><tr>${b.tabelle.kopf}</tr></thead><tbody></tbody></table>`)); t = inhalt.lastElementChild; }
      const z = knoten(b.html.replace(/^<tr/, '<tbody><tr').replace(/<\/tr>$/, '</tr></tbody>')).firstElementChild.firstElementChild;
      t.tBodies[0].append(z);
      drauf.push({ b, l: [z] });
    } else {
      const l = [...knoten(b.html).childNodes];
      inhalt.append(...l);
      drauf.push({ b, l });
    }
  };
  const abheben = () => {
    const x = drauf.pop();
    for (const e of x.l) { const t = e.closest?.('table'); e.remove(); if (x.b.tabelle && t && !t.tBodies[0].rows.length) t.remove(); }
    return x.b;
  };
  const passt = () => inhalt.scrollHeight <= inhalt.clientHeight + 1;
  for (const b of liste) {
    if (!blatt || b.neu) neuesBlatt(b.deckblatt);
    legen(b);
    if (b.deckblatt || passt()) continue;
    const mit = [abheben()];
    while (drauf.length > 1 && drauf.at(-1).b.halten) mit.unshift(abheben());
    // Ein Block, der allein auf dem Blatt nicht passt, bleibt stehen; ein leeres Blatt davor wäre schlimmer
    if (drauf.length) neuesBlatt(false);
    mit.forEach(legen);
  }
  blaetter.forEach((x, i) => { const n = x.querySelector('.nr'); if (n) n.textContent = `Seite ${i + 1} von ${blaetter.length}`; });
  bank.remove();
  return blaetter;
}

/** Nur die Blätter drucken; der Titel des Fensters wird zum Vorschlag für den Dateinamen */
export async function drucken(blaetter, name) {
  const alles = document.createElement('div');
  alles.className = 'angebot-druck';
  alles.append(...blaetter.map(b => b.cloneNode(true)));
  const stil = document.createElement('style');
  stil.textContent = '@page { size: A4 portrait; margin: 0 } @media print { html, body { height: auto !important; overflow: visible !important; background: #fff !important } body > *:not(.angebot-druck) { display: none !important } }';
  document.body.append(stil, alles);
  await Promise.all([...alles.querySelectorAll('img')].map(b => b.decode().catch(() => {})));
  const alt = document.title;
  document.title = name;
  const weg = () => { stil.remove(); alles.remove(); document.title = alt; };
  addEventListener('afterprint', weg, { once: true });
  print();
}
export const seitenText = n => mehrzahl(n, 'Seite', 'Seiten');
