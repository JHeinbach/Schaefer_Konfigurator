/* =====================================================================
   Raumplaner – interaktiver Grundriss (SVG, Maßstab in Millimetern)
   ---------------------------------------------------------------------
   Inhalt
     1. Hilfen: Zahlen, Maßlinien, Muster (Wandschraffur, Holz der Sitzbank)
     2. Zeichnen: Außen- und Zwischenwände mit Öffnungen, Räume (Name, Fläche), Einbauten, Pfeiler, Spinde (Abteile, Türaufschlag, Kennbuchstabe, Nummern),
        Maßketten (Wände, Reihen, Abstände der Auswahl, freie Gänge), Fanglinien, Ablage-Vorschau
     3. Raum bearbeiten: Ecken, Außen- und Zwischenwände ziehen, Öffnungen, Pfeiler, Einbauten, Raumnamen; Werkzeuge
        (Zwischenwand, Tür, Fenster, Durchgang, Pfeiler, Einbau, Messen) in werkzeuge2d.js
     4. Bedienung: Klick/Shift-Klick, Ziehen mit Fangen, Rahmenauswahl, Zoom am Zeiger, Verschieben
        (rechte/mittlere Taste, Leertaste, Touch), Wand wählen (Wand füllen), Ablegen aus der Liste
     5. druckSvg(): eigenständige Planzeichnung mit Schriftfeld und Stückliste (PDF/Druck, SVG)
   ===================================================================== */
import { raumGeometrie, oeffnungenGeometrie, typMasse, typFarben, artVon, stellflaeche, reihen, kennVon, zusammenfassung, achsen, tuerTyp } from '/shared/raumplan.js';
import { raeumeErkennen } from '/shared/raum-raeume.js';
import { einbau } from '/shared/raum-einbauten.js';
import * as B from '/shared/raum-bearbeiten.js';
import { RAL_COLORS } from '/shared/builders-meta.js';
import { createWerkzeuge } from './werkzeuge2d.js';

/* ---------- 1. Hilfen ---------- */
export const fmtM = mm => (mm / 1000).toFixed(2).replace('.', ',') + ' m';
const r1 = v => Math.round(v * 10) / 10;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ral = c => RAL_COLORS[String(c)]?.hex || '#C8CBC8';
const pts = a => a.map(p => `${r1(p.x)},${r1(p.y)}`).join(' ');
function defs() {
  return `<defs>
  <pattern id="rpPfeiler" patternUnits="userSpaceOnUse" width="40" height="40" patternTransform="rotate(-45)"><rect width="40" height="40" fill="#5F6770"/><line x1="0" y1="0" x2="0" y2="40" stroke="#434B54" stroke-width="10"/></pattern>
  <pattern id="rpBank" patternUnits="userSpaceOnUse" width="1000" height="70"><rect width="1000" height="70" fill="#E8D6B9"/><rect y="56" width="1000" height="14" fill="#C9A97C"/></pattern>
</defs>`;
}
/** Maßlinie von a nach b, um „ab“ nach außen versetzt (Normale n), mit Text in der Mitte */
function masslinie(a, b, n, ab, text, k, { klasse = 'rp-mass', klick = '' } = {}) {
  const A = { x: a.x + n.x * ab, y: a.y + n.y * ab }, B = { x: b.x + n.x * ab, y: b.y + n.y * ab };
  const t = 5 * k, d = { x: B.x - A.x, y: B.y - A.y }, L = Math.hypot(d.x, d.y) || 1;
  const tick = p => `<line x1="${r1(p.x - (d.x / L + n.x) * t)}" y1="${r1(p.y - (d.y / L + n.y) * t)}" x2="${r1(p.x + (d.x / L + n.x) * t)}" y2="${r1(p.y + (d.y / L + n.y) * t)}"/>`;
  let w = Math.atan2(d.y, d.x) * 180 / Math.PI; if (w > 90 || w < -90) w += 180;
  const m = { x: (A.x + B.x) / 2 + n.x * 7 * k, y: (A.y + B.y) / 2 + n.y * 7 * k }, fs = 11.5 * k;
  const genug = L / k > text.length * 7 + 16;
  return `<g class="${klasse}"${klick}><line class="hl" x1="${r1(a.x + n.x * (ab * 0.15))}" y1="${r1(a.y + n.y * (ab * 0.15))}" x2="${r1(A.x + n.x * 3 * k)}" y2="${r1(A.y + n.y * 3 * k)}"/><line class="hl" x1="${r1(b.x + n.x * (ab * 0.15))}" y1="${r1(b.y + n.y * (ab * 0.15))}" x2="${r1(B.x + n.x * 3 * k)}" y2="${r1(B.y + n.y * 3 * k)}"/>`
    + `<line x1="${r1(A.x)}" y1="${r1(A.y)}" x2="${r1(B.x)}" y2="${r1(B.y)}"/>${tick(A)}${tick(B)}`
    + (genug ? `<text x="${r1(m.x)}" y="${r1(m.y)}" font-size="${r1(fs)}" transform="rotate(${r1(w)} ${r1(m.x)} ${r1(m.y)})" dominant-baseline="middle" text-anchor="middle">${esc(text)}</text>` : '') + '</g>';
}

/* ---------- 2. Zeichnen ---------- */
/** Gesamte Zeichnung als SVG-Inhalt. s = Zustand der App, k = mm je Bildschirmpixel */
export function zeichnung(s, k, { druck = false } = {}) {
  const { raum, elemente, typen } = s, geo = raumGeometrie(raum), t = raum.wandstaerke || 240;
  const oe = oeffnungenGeometrie(raum, geo), auswahl = s.auswahl || new Set(), fehlerIds = new Set((s.befunde || []).filter(b => b.schwere === 'fehler').flatMap(b => b.ids));
  const hinweisIds = new Set((s.befunde || []).filter(b => b.schwere === 'hinweis').flatMap(b => b.ids));
  const out = [defs()];
  const bearbeiten = s.modus === 'raum', ra = s.raumAuswahl || {}, sel = (art, id) => (ra.art === art && ra.id === id ? ' sel' : '');
  // Räume: helle Flächen, gewählter Raum getönt
  const raeume = raeumeErkennen(raum, geo);
  out.push(`<polygon class="rp-wand" points="${pts(geo.umriss)}" fill="none" stroke-width="${2 * t}" stroke-linejoin="miter" stroke-miterlimit="8"/>`);
  if (bearbeiten) geo.wande.forEach(w => { if (!w.bogen) out.push(`<line class="rp-aussenwand${ra.art === 'aussenwand' && ra.i === w.i ? ' sel' : ''}" data-aussenwand="${w.i}" x1="${r1(w.a.x - w.n.x * t / 2)}" y1="${r1(w.a.y - w.n.y * t / 2)}" x2="${r1(w.b.x - w.n.x * t / 2)}" y2="${r1(w.b.y - w.n.y * t / 2)}" stroke-width="${r1(Math.max(t, 12 * k))}"/>`); });
  out.push(`<polygon class="rp-boden" points="${pts(geo.umriss)}"/>`);
  raeume.forEach((r, i) => out.push(`<polygon class="rp-raum${bearbeiten && ra.art === 'raum' && ra.i === i ? ' sel' : ''}" data-raum="${i}" points="${pts(r.poly)}"/>`));
  // Zwischenwände: ohne Umrandung gezeichnet, damit Stöße nahtlos ineinanderlaufen
  for (const w of geo.innen) {
    const ecke = (p, o) => geo.innen.some(x => x.id !== w.id && [x.a, x.b].some(q => Math.hypot(p.x - q.x, p.y - q.y) < 15) && Math.abs(x.dir.x * w.dir.x + x.dir.y * w.dir.y) < 0.9) ? o : 0;
    const va = ecke(w.a, w.dicke / 2), vb = ecke(w.b, w.dicke / 2), A = { x: w.a.x - w.dir.x * va, y: w.a.y - w.dir.y * va }, E = { x: w.b.x + w.dir.x * vb, y: w.b.y + w.dir.y * vb };
    out.push(`<line class="rp-innenwand ${w.art || 'wand'}${sel('innenwand', w.id)}" x1="${r1(A.x)}" y1="${r1(A.y)}" x2="${r1(E.x)}" y2="${r1(E.y)}" stroke-width="${w.dicke}"/>`);
    if (w.art === 'glas' || w.art === 'halbhoch') out.push(`<line class="rp-innenwand-kern" x1="${r1(A.x)}" y1="${r1(A.y)}" x2="${r1(E.x)}" y2="${r1(E.y)}" stroke-width="${r1(Math.max(8, w.dicke - 2 * Math.max(14, 1.2 * k)))}"/>`);
    if (bearbeiten) out.push(`<line class="rp-innenwand-treffer" data-innenwand="${w.id}" x1="${r1(w.a.x)}" y1="${r1(w.a.y)}" x2="${r1(w.b.x)}" y2="${r1(w.b.y)}" stroke-width="${r1(Math.max(w.dicke, 14 * k))}"/>`);
  }
  // Einbauten
  for (const o of raum.objekte || []) out.push(einbauZeichnung(o, k, sel('objekt', o.id)));
  // Öffnungen: Lücke in der Wand, Türblatt und Schwenkbogen bzw. Fensterlinien
  for (const o of oe) out.push(oeffnungZeichnung(o, sel('oeffnung', o.id), k));
  for (const p of raum.pfeiler || []) {
    out.push(p.form === 'rund' ? `<circle class="rp-pfeiler${sel('pfeiler', p.id)}" data-pfeiler="${p.id}" cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(p.b / 2)}"/>`
      : `<rect class="rp-pfeiler${sel('pfeiler', p.id)}" data-pfeiler="${p.id}" x="${r1(p.x - p.b / 2)}" y="${r1(p.y - p.t / 2)}" width="${p.b}" height="${p.t}" transform="rotate(${p.rot || 0} ${r1(p.x)} ${r1(p.y)})"/>`);
  }
  // Freie Gänge (vor gewählten Spinden bzw. bei „Maße“ vor jeder Reihe)
  const reihenListe = reihen(elemente, typen), gangIds = new Set(auswahl.size <= 6 ? auswahl : []);
  if (s.optionen?.masse || druck) for (const r of reihenListe) gangIds.add(r.ids[Math.floor(r.ids.length / 2)]);
  const gezeigt = [];
  for (const id of gangIds) {
    const g = s.gaenge?.get(id); if (!g || g.frei > 20000) continue;
    // gegenüberliegende Reihen messen denselben Gang – nur einmal beschriften
    const nah = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 400;
    if (gezeigt.some(x => (nah(x.a, g.b) && nah(x.b, g.a)) || (nah(x.a, g.a) && nah(x.b, g.b)))) continue;
    gezeigt.push(g);
    const knapp = g.frei < (s.optionen?.gang || 1200);
    out.push(`<g class="rp-gang${knapp ? ' knapp' : ''}"><line x1="${r1(g.a.x)}" y1="${r1(g.a.y)}" x2="${r1(g.b.x)}" y2="${r1(g.b.y)}"/><circle cx="${r1(g.a.x)}" cy="${r1(g.a.y)}" r="${r1(2.5 * k)}"/><circle cx="${r1(g.b.x)}" cy="${r1(g.b.y)}" r="${r1(2.5 * k)}"/>`
      + `<text x="${r1((g.a.x + g.b.x) / 2 + 6 * k)}" y="${r1((g.a.y + g.b.y) / 2)}" font-size="${r1(11 * k)}" dominant-baseline="middle">${fmtM(g.frei)}</text></g>`);
  }
  // Spinde
  const zeigeTueren = s.optionen?.tueren !== false;
  for (const e of elemente) {
    const typ = artVon(typen, e.typ), w = typFarben(typ), m = typMasse(typ), hw = m.breite / 2, cw = m.abteilbreite;
    const kl = ['rp-spind', auswahl.has(e.id) ? 'sel' : '', s.hover === e.id ? 'hov' : '', fehlerIds.has(e.id) ? 'fehler' : hinweisIds.has(e.id) ? 'hinweis' : ''].filter(Boolean).join(' ');
    let g = `<g class="${kl}" data-id="${e.id}" transform="translate(${r1(e.x)} ${r1(e.y)}) rotate(${r1(e.rot)})">`;
    if (m.sitzbank) g += `<rect class="bank" x="${-hw + 15}" y="${m.korpusTiefe + 20}" width="${m.breite - 30}" height="${m.bankTiefe - 40}"/>`;
    g += `<rect class="korpus" x="${-hw}" y="0" width="${m.breite}" height="${m.korpusTiefe}" style="--tuer:${ral(w.tuer)}"/>`;
    g += `<rect class="front" x="${-hw + 15}" y="${m.korpusTiefe - 22}" width="${m.breite - 30}" height="22" fill="${ral(w.tuer)}"/>`;
    for (let i = 1; i < m.abteile; i++) g += `<line class="teiler" x1="${-hw + 15 + i * cw}" y1="40" x2="${-hw + 15 + i * cw}" y2="${m.korpusTiefe}"/>`;
    if (zeigeTueren && cw / k > 9) for (let i = 0; i < m.abteile; i++) {
      // Band rechts (von vorn gesehen): Tür schwenkt um die rechte Kante nach vorn
      const xr = -hw + 15 + (i + 1) * cw - 2, xl = -hw + 15 + i * cw + 2, y = m.korpusTiefe, r = xr - xl;
      g += `<path class="aufschlag" d="M${xl},${y} A${r},${r} 0 0 0 ${xr},${y + r} L${xr},${y}"/>`;
    }
    g += `<rect class="treffer" x="${-hw}" y="0" width="${m.breite}" height="${m.tiefe}"/>`;
    // Beschriftung bleibt aufrecht lesbar
    if (m.breite / k > 26) {
      const c = { x: 0, y: m.korpusTiefe / 2 }, nr = s.nummern?.get(e.id);
      const zeigeNr = s.optionen?.nummern && nr && m.breite / k > 54;
      g += `<g transform="translate(${c.x} ${c.y}) rotate(${r1(-e.rot)})"><text class="kenn" font-size="${r1(Math.min(12 * k, 300))}" dominant-baseline="middle" text-anchor="middle" y="${zeigeNr ? r1(-6 * k) : 0}">${kennVon(typen, e.typ)}</text>`
        + (zeigeNr ? `<text class="nr" font-size="${r1(Math.min(9.5 * k, 220))}" dominant-baseline="middle" text-anchor="middle" y="${r1(7 * k)}">${nr[0]}–${nr[1]}</text>` : '') + '</g>';
    }
    out.push(g + '</g>');
  }
  // Raumnamen und Flächen
  if (raeume.length > 1 || raeume[0]?.name || bearbeiten) raeume.forEach(r => {
    const xs = r.poly.map(p => p.x), bpx = (Math.max(...xs) - Math.min(...xs)) / k; if (bpx < 44) return;
    // Produkte dürfen die Beschriftung nicht verdecken: sie liegt obenauf und fängt nur im Schritt Raum Klicks
    let name = r.name || (bearbeiten && raeume.length > 1 ? 'Raum benennen' : ''); if (!r.name && name.length * 7.6 > bpx - 12) name = '';
    const fs = Math.min(13.5 * k, 420, name ? (bpx - 8) * k / (name.length * 0.6) : Infinity), kl = `rp-raumname${r.name ? '' : ' leer'}`;
    out.push(`<g class="${kl}" transform="translate(${r1(r.mitte.x)} ${r1(r.mitte.y)})">${name ? `<text font-size="${r1(fs)}" text-anchor="middle" y="${r1(-fs * 0.2)}">${esc(name)}</text>` : ''}<text class="m2" font-size="${r1(fs * 0.82)}" text-anchor="middle" y="${r1(name ? fs * 0.95 : fs * 0.3)}">${(r.flaeche / 1e6).toFixed(1).replace('.', ',')} m²</text></g>`);
  });
  // Maßketten: Wände (außen), Reihen (vor der Front, mit Abteilen), Abstände der Auswahl
  const masse = [];
  geo.wande.forEach(w => {
    const n = { x: -w.n.x, y: -w.n.y }, txt = w.bogen ? `${fmtM(w.laenge)} (Bogen)` : fmtM(w.laenge);
    masse.push(masslinie(w.a, w.b, n, t + 24 * k, txt, k, { klasse: 'rp-mass wandmass', klick: s.modus === 'raum' && !w.bogen ? ` data-wandmass="${w.i}"` : '' }));
  });
  if (s.optionen?.masse !== false || druck) for (const r of reihenListe) {
    if (r.ids.length < 2 && !r.ids.some(id => auswahl.has(id))) continue;
    const ab = r.tiefe + 22 * k;
    masse.push(masslinie(r.start, r.ende, r.v, ab, `${fmtM(r.laenge)} · ${r.abteile} Abteile`, k, { klasse: 'rp-mass reihenmass' }));
  }
  // Zwischenwände: Länge und Abstände der gewählten Wand; gewählte Öffnung: Abstände links und rechts
  if (bearbeiten && ra.art === 'innenwand') {
    const w = geo.innen.find(x => x.id === ra.id);
    if (w) {
      for (const a of B.wandAbstaende(raum, w.id)) masse.push(masslinie(a.von, a.bis, { x: -a.n.y, y: a.n.x }, 0, fmtM(a.abstand), k, { klasse: 'rp-mass abstand', klick: ` data-abstand="${a.seite}"` }));
      masse.push(masslinie(w.a, w.b, w.n, w.dicke / 2 + 18 * k, fmtM(w.laenge), k, { klasse: 'rp-mass abstand', klick: ' data-wandlaenge="1"' }));
    }
  }
  if (bearbeiten && ra.art === 'oeffnung') {
    const o = oe.find(x => x.id === ra.id);
    if (o) {
      const anf = { x: o.a.x - o.dir.x * (o.pos - o.breite / 2), y: o.a.y - o.dir.y * (o.pos - o.breite / 2) }, end = { x: anf.x + o.dir.x * o.wandLaenge, y: anf.y + o.dir.y * o.wandLaenge }, ab = o.bis + 20 * k;
      for (const [p, q, kl] of [[anf, o.a, 'links'], [o.a, o.b, 'breite'], [o.b, end, 'rechts']]) if (Math.hypot(p.x - q.x, p.y - q.y) > 5) masse.push(masslinie(p, q, o.n, ab, fmtM(Math.hypot(p.x - q.x, p.y - q.y)), k, { klasse: `rp-mass abstand${kl === 'breite' ? ' fest' : ''}`, klick: ` data-oemass="${kl}"` }));
    }
  }
  // Abstand der gewählten Reihe(n) zu den Wänden entlang der Reihe
  const gewaehlteReihen = reihenListe.filter(r => r.ids.some(id => auswahl.has(id)));
  if (gewaehlteReihen.length <= 2) for (const r of gewaehlteReihen) {
    for (const [p, d] of [[r.start, { x: -r.u.x, y: -r.u.y }], [r.ende, r.u]]) {
      const hit = strahlWand(geo, { x: p.x + r.v.x * 30, y: p.y + r.v.y * 30 }, d);
      if (hit && hit.t > 5 && hit.t < 15000) masse.push(masslinie({ x: p.x + r.v.x * 30, y: p.y + r.v.y * 30 }, hit.p, { x: -r.v.x, y: -r.v.y }, -12 * k, fmtM(hit.t), k, { klasse: 'rp-mass abstand' }));
    }
  }
  out.push(`<g class="rp-masse">${masse.join('')}</g>`);
  // Fanglinien beim Ziehen
  for (const l of s.linien || []) if (l.art === 'wand') out.push(`<line class="rp-fang" x1="${r1(l.a.x)}" y1="${r1(l.a.y)}" x2="${r1(l.b.x)}" y2="${r1(l.b.y)}" stroke-width="${r1(3 * k)}"/>`);
  if (s.vorschau) { const m = typMasse(artVon(typen, s.vorschau.typ)); out.push(`<polygon class="rp-vorschau" points="${pts(stellflaeche(s.vorschau, m).ecken)}" stroke-width="${r1(1.5 * k)}"/>`); }
  // Wandwahl (Wand füllen): Wände als breite Trefferlinien
  if (s.modus === 'wand') geo.wandflaechen.forEach(w => { if (w.bogen) return; const br = w.innenwand ? Math.max(120, 12 * k) : Math.max(t, 18 * k), v = w.innenwand ? br / 2 : 0; out.push(`<line class="rp-wandwahl" data-wand="${w.wand}" x1="${r1(w.a.x + w.n.x * v)}" y1="${r1(w.a.y + w.n.y * v)}" x2="${r1(w.b.x + w.n.x * v)}" y2="${r1(w.b.y + w.n.y * v)}" stroke-width="${r1(br)}"/>`); });
  // Raum bearbeiten: Ecken, Einfügepunkte, Wölbgriffe
  if (bearbeiten && ra.art === 'innenwand') { const w = geo.innen.find(x => x.id === ra.id); if (w) for (const e of ['a', 'b']) out.push(`<circle class="rp-ecke" data-innenende="${w.id}:${e}" cx="${r1(w[e].x)}" cy="${r1(w[e].y)}" r="${r1(6.5 * k)}" stroke-width="${r1(2 * k)}"><title>Wandende ziehen</title></circle>`); }
  if (bearbeiten && (!s.werkzeug || s.werkzeug === 'waehlen')) {
    const R = 6.5 * k;
    geo.wande.forEach(w => {
      if (!w.bogen && !(ra.art === 'aussenwand' && ra.i === w.i)) return;
      const mitte = w.bogen ? w.punkte[Math.floor(w.punkte.length / 2)] : { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
      const wg = { x: (w.a.x + w.b.x) / 2 - w.n.x * (w.stich || 0), y: (w.a.y + w.b.y) / 2 - w.n.y * (w.stich || 0) };
      if (!w.bogen) out.push(`<g class="rp-einfuegen" data-einfuegen="${w.i}" transform="translate(${r1(mitte.x + w.n.x * 18 * k)} ${r1(mitte.y + w.n.y * 18 * k)})"><circle r="${r1(R)}"/><path d="M${r1(-R * 0.5)},0H${r1(R * 0.5)}M0,${r1(-R * 0.5)}V${r1(R * 0.5)}" stroke-width="${r1(1.4 * k)}"/></g>`);
      out.push(`<rect class="rp-woelben" data-woelben="${w.i}" x="${r1(wg.x - R * 0.7)}" y="${r1(wg.y - R * 0.7)}" width="${r1(R * 1.4)}" height="${r1(R * 1.4)}" rx="${r1(R * 0.3)}" transform="rotate(45 ${r1(wg.x)} ${r1(wg.y)})"><title>Wand wölben</title></rect>`);
    });
    raum.punkte.forEach((p, i) => out.push(`<circle class="rp-ecke${ra.art === 'ecke' && ra.i === i ? ' sel' : ''}" data-ecke="${i}" cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(R)}" stroke-width="${r1(2 * k)}"><title>Ecke ziehen · Doppelklick entfernt</title></circle>`));
  }
  return out.join('');
}
/** Öffnung (auch als Vorschau): o aus oeffnungenGeometrie */
export function oeffnungZeichnung(o, klasse = '', k = 10) {
  const at = (p, d) => ({ x: p.x + o.n.x * d, y: p.y + o.n.y * d }), q = 3, band = [at(o.a, o.bis + q), at(o.b, o.bis + q), at(o.b, o.von - q), at(o.a, o.von - q)];
  const linie = (p, r, kl = '') => `<line${kl ? ` class="${kl}"` : ''} x1="${r1(p.x)}" y1="${r1(p.y)}" x2="${r1(r.x)}" y2="${r1(r.y)}"/>`;
  const treffer = `<polygon class="treffer" points="${pts(k * 12 > o.dicke ? [at(o.a, o.bis + 4 * k), at(o.b, o.bis + 4 * k), at(o.b, o.von - 4 * k), at(o.a, o.von - 4 * k)] : band)}"/>`;
  // Leibungen schließen die Wand an beiden Seiten sauber ab
  let g = `<polygon class="rp-luecke" points="${pts(band)}"/>${linie(at(o.a, o.von), at(o.a, o.bis), 'leibung')}${linie(at(o.b, o.von), at(o.b, o.bis), 'leibung')}`;
  if (o.art === 'fenster') {
    g += `<polygon class="glas" points="${pts([at(o.a, o.bis), at(o.b, o.bis), at(o.b, o.von), at(o.a, o.von)])}"/>` + [0, 0.5, 1].map(u => linie(at(o.a, o.von + (o.bis - o.von) * u), at(o.b, o.von + (o.bis - o.von) * u), u === 0.5 ? 'mitte' : '')).join('');
    return `<g class="rp-fenster${klasse}" data-oeffnung="${o.id}">${g}${treffer}</g>`;
  }
  if (o.art === 'durchgang') return `<g class="rp-durchgang${klasse}" data-oeffnung="${o.id}">${g}${linie(at(o.a, o.bis), at(o.b, o.bis), 'strich')}${linie(at(o.a, o.von), at(o.b, o.von), 'strich')}${treffer}</g>`;
  const typ = tuerTyp(o), s = o.richtung === 'aussen' ? -1 : 1, kante = s > 0 ? o.bis : o.von, n = { x: o.n.x * s, y: o.n.y * s };
  const fluegel = (h, f) => { const L = Math.hypot(f.x - h.x, f.y - h.y), offen = { x: h.x + n.x * L, y: h.y + n.y * L }, sweep = ((f.x - h.x) * (offen.y - h.y) - (f.y - h.y) * (offen.x - h.x)) > 0 ? 1 : 0; return linie(h, offen, 'blatt') + `<path d="M${r1(f.x)},${r1(f.y)} A${r1(L)},${r1(L)} 0 0 ${sweep} ${r1(offen.x)},${r1(offen.y)}"/>`; };
  const a = at(o.a, kante), b = at(o.b, kante), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (typ === 'dreh') g += o.anschlag === 'rechts' ? fluegel(b, a) : fluegel(a, b);
  else if (typ === 'doppel') g += fluegel(a, m) + fluegel(b, m);
  else if (typ === 'schiebe') { const v = 40, auf = o.anschlag === 'rechts' ? 1 : -1, d = { x: o.dir.x * o.breite * auf * 0.85, y: o.dir.y * o.breite * auf * 0.85 }, A = { x: a.x + n.x * v, y: a.y + n.y * v }, E = { x: b.x + n.x * v, y: b.y + n.y * v }; g += linie({ x: A.x + d.x, y: A.y + d.y }, { x: E.x + d.x, y: E.y + d.y }, 'blatt') + linie(A, E, 'strich'); }
  else g += linie(a, b, 'blatt') + linie(at(o.a, kante + s * 350), at(o.b, kante + s * 350), 'strich') + linie(a, at(o.a, kante + s * 350), 'strich') + linie(b, at(o.b, kante + s * 350), 'strich');
  return `<g class="rp-tuer${klasse}" data-oeffnung="${o.id}">${g}${treffer}</g>`;
}
/** Einbau als Planzeichen */
export function einbauZeichnung(o, k, klasse = '') {
  const { b, t } = o, x = -b / 2, L = (x1, y1, x2, y2) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`;
  let g = `<rect class="flaeche" x="${x}" y="0" width="${b}" height="${t}" rx="${['wc', 'waschtisch'].includes(o.art) ? 40 : 4}"/>`;
  if (o.art === 'treppe') { const n = Math.max(3, Math.round(t / 270)); for (let i = 1; i < n; i++) g += L(x, t * i / n, b / 2, t * i / n); g += `<path d="M0,${t - 120} V${140} M${-b * 0.14},${140 + b * 0.16} L0,140 L${b * 0.14},${140 + b * 0.16}"/>`; }
  else if (o.art === 'aufzug' || o.art === 'sperrflaeche') g += L(x, 0, b / 2, t) + L(b / 2, 0, x, t);
  else if (o.art === 'waschtisch') g += `<ellipse cx="0" cy="${t * 0.55}" rx="${b * 0.36}" ry="${t * 0.3}"/>`;
  else if (o.art === 'wc') g += `<ellipse cx="0" cy="${t * 0.62}" rx="${b * 0.4}" ry="${t * 0.33}"/>` + L(x, t * 0.26, b / 2, t * 0.26);
  else if (o.art === 'dusche') g += L(x, 0, b / 2, t) + L(b / 2, 0, x, t) + `<circle cx="0" cy="${t / 2}" r="45"/>`;
  else if (o.art === 'heizkoerper') { for (let i = 1; i < 8; i++) g += L(x + b * i / 8, 0, x + b * i / 8, t); }
  const name = o.name || einbau(o.art).name, zeige = Math.min(b, 4000) / k > name.length * 6.2 && t / k > 24 && !['waschtisch', 'wc', 'dusche', 'heizkoerper'].includes(o.art);
  return `<g class="rp-einbau ${o.art}${klasse}" data-objekt="${o.id}" transform="translate(${r1(o.x)} ${r1(o.y)}) rotate(${r1(o.rot || 0)})">${g}${zeige ? `<g transform="translate(0 ${t / 2}) rotate(${r1(-(o.rot || 0))})"><text font-size="${r1(10.5 * k)}" text-anchor="middle" dominant-baseline="middle">${esc(name)}</text></g>` : ''}</g>`;
}
/** Erster Wandtreffer eines Strahls */
function strahlWand(geo, p, d) {
  let best = null;
  for (const s of geo.wandflaechen) {
    const e = { x: s.b.x - s.a.x, y: s.b.y - s.a.y }, den = d.x * e.y - d.y * e.x; if (Math.abs(den) < 1e-9) continue;
    const w = { x: s.a.x - p.x, y: s.a.y - p.y }, t = (w.x * e.y - w.y * e.x) / den, u = (w.x * d.y - w.y * d.x) / den;
    if (t > 0.5 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, p: { x: p.x + d.x * t, y: p.y + d.y * t } };
  }
  return best;
}

/* ---------- 3. + 4. Interaktiver Plan ---------- */
const RAUMZUG = new Set(['ecke', 'woelben', 'pfeiler', 'oeffnung', 'objekt', 'innenende', 'innenwand', 'aussenwand']);
export function createPlan2D(host, app) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'rp-plan'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Grundriss des Raums mit allen Produkten');
  const bild = document.createElementNS('http://www.w3.org/2000/svg', 'image'); bild.setAttribute('class', 'rp-hintergrund'); bild.setAttribute('preserveAspectRatio', 'none');
  const inhalt = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const werkzeugEbene = document.createElementNS('http://www.w3.org/2000/svg', 'g'); werkzeugEbene.setAttribute('class', 'rp-werkzeugebene');
  const oben = document.createElementNS('http://www.w3.org/2000/svg', 'g');     // Nachzeichnen
  svg.append(bild, inhalt, werkzeugEbene, oben); host.append(svg);
  const lasso = document.createElement('div'); lasso.className = 'rp-lasso'; lasso.hidden = true; host.append(lasso);
  let view = { cx: 4000, cy: 3000, k: 20 }, letzter = null, space = false;
  const groesse = () => ({ w: host.clientWidth || 1, h: host.clientHeight || 1 });
  function viewBox() { const { w, h } = groesse(); svg.setAttribute('viewBox', `${view.cx - w * view.k / 2} ${view.cy - h * view.k / 2} ${w * view.k} ${h * view.k}`); }
  function zuPlan(ev) { const r = svg.getBoundingClientRect(), { w, h } = groesse(); return { x: view.cx + (ev.clientX - r.left - w / 2) * view.k, y: view.cy + (ev.clientY - r.top - h / 2) * view.k }; }
  const werkzeuge = createWerkzeuge({ ebene: werkzeugEbene, app, stand: () => letzter, k: () => view.k });
  function render(s = letzter) { if (!s) return; letzter = s; viewBox(); inhalt.innerHTML = zeichnung(s, view.k); svg.dataset.werkzeug = s.modus === 'raum' ? s.werkzeug || 'waehlen' : ''; svg.dataset.modus = s.modus; werkzeuge.zeichnen(); }
  function einpassen() {
    const s = letzter; if (!s) return;
    const g = raumGeometrie(s.raum), { w, h } = groesse(), t = s.raum.wandstaerke || 240, B2 = g.box.x1 - g.box.x0 + 2 * t, H2 = g.box.y1 - g.box.y0 + 2 * t;
    // Ränder in Bildschirmpunkten: Maßketten, oben die Leiste, links die Werkzeuge, unten Varianten
    const r = app.planRaender?.() || { links: 60, rechts: 60, oben: 60, unten: 60 };
    view.k = Math.max(B2 / Math.max(80, w - r.links - r.rechts), H2 / Math.max(80, h - r.oben - r.unten), 1.2);
    view.cx = (g.box.x0 + g.box.x1) / 2 + (r.rechts - r.links) / 2 * view.k; view.cy = (g.box.y0 + g.box.y1) / 2 + (r.unten - r.oben) / 2 * view.k; render();
  }
  new ResizeObserver(() => { const b=host.getBoundingClientRect();if(b.width>0&&b.height>0)einpassen(); }).observe(host);
  svg.addEventListener('wheel', ev => {
    ev.preventDefault();
    const p = zuPlan(ev), f = Math.exp((ev.ctrlKey ? ev.deltaY * 2.2 : ev.deltaY) * 0.0016);
    view.k = Math.min(200, Math.max(1.2, view.k * f));
    const q = zuPlan(ev); view.cx += p.x - q.x; view.cy += p.y - q.y; render();
  }, { passive: false });
  addEventListener('keydown', ev => { if (ev.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { space = true; host.classList.add('pan'); } });
  addEventListener('keyup', ev => { if (ev.code === 'Space') { space = false; host.classList.remove('pan'); } });

  let zug = null;
  const touch = new Map();
  svg.addEventListener('pointerdown', ev => {
    const s = letzter; if (!s) return;
    touch.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (touch.size === 2) { const [a, b] = [...touch.values()]; zug = { art: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k }; return; }
    const p = zuPlan(ev), ziel = ev.target.closest(s.modus === 'raum' ? '[data-ecke],[data-innenende],[data-einfuegen],[data-woelben],[data-wandmass],[data-abstand],[data-wandlaenge],[data-oemass],[data-pfeiler],[data-oeffnung],[data-objekt],[data-innenwand],[data-aussenwand],[data-raum]' : '[data-id],[data-wand]');
    svg.setPointerCapture(ev.pointerId);
    if (app.nachzeichnen?.(p, ev)) { zug = null; return; }
    if (ev.button === 1 || ev.button === 2 || space || (ev.pointerType === 'touch' && !ziel && !(s.modus === 'raum' && werkzeuge.aktiv()))) { zug = { art: 'pan', sx: ev.clientX, sy: ev.clientY, cx: view.cx, cy: view.cy }; return; }
    if (ev.button !== 0) return;
    const d = ziel?.dataset || {};
    if (s.modus === 'wand') {
      if (d.wand !== undefined) { app.wandGewaehlt(/^\d+$/.test(d.wand) ? Number(d.wand) : d.wand); return; }
      // Knapp daneben geklickt: nächste gerade Wand nehmen statt den Modus still zu beenden
      let best = null;
      for (const sg of raumGeometrie(s.raum).wandflaechen) {
        if (sg.bogen) continue;
        const t = Math.max(0, Math.min(sg.laenge, (p.x - sg.a.x) * sg.dir.x + (p.y - sg.a.y) * sg.dir.y));
        const dist = Math.hypot(p.x - (sg.a.x + sg.dir.x * t), p.y - (sg.a.y + sg.dir.y * t));
        if (!best || dist < best.dist) best = { dist, wand: sg.wand };
      }
      if (best && best.dist <= Math.max(700, 36 * view.k)) app.wandGewaehlt(best.wand); else app.wandVerfehlt();
      return;
    }
    if (s.modus === 'raum') {
      if (werkzeuge.aktiv()) { werkzeuge.druecken(p, ev); zug = { art: 'werkzeug', sx: ev.clientX, sy: ev.clientY }; return; }
      const ziehen = (z, wahl) => { zug = { ...z, start: p, sx: ev.clientX, sy: ev.clientY, bewegt: false }; if (wahl) app.raumWaehle(wahl); };
      if (d.ecke !== undefined) { const i = Number(d.ecke); if (ev.detail === 2) { app.raumAendern(r => B.eckeEntfernen(r, i)); app.raumWaehle(null); return; } ziehen({ art: 'ecke', i }, { art: 'ecke', i }); return; }
      if (d.innenende) { const [id, e] = d.innenende.split(':'); ziehen({ art: 'innenende', id, e }); return; }
      if (d.einfuegen !== undefined) { const i = Number(d.einfuegen); app.raumAendern(r => B.eckeEinfuegen(r, i)); app.raumWaehle({ art: 'ecke', i: i + 1 }); return; }
      if (d.woelben !== undefined) { ziehen({ art: 'woelben', i: Number(d.woelben) }); return; }
      if (d.wandmass !== undefined) { app.wandLaengeFragen(Number(d.wandmass), ev); return; }
      if (d.abstand !== undefined || d.wandlaenge !== undefined || d.oemass !== undefined) { app.massFragen(d); return; }
      if (d.pfeiler) { const pf = s.raum.pfeiler.find(x => x.id === d.pfeiler); ziehen({ art: 'pfeiler', id: d.pfeiler, x: pf.x, y: pf.y }, { art: 'pfeiler', id: d.pfeiler }); return; }
      if (d.oeffnung) { ziehen({ art: 'oeffnung', id: d.oeffnung }, { art: 'oeffnung', id: d.oeffnung }); return; }
      if (d.objekt) { const o = s.raum.objekte.find(x => x.id === d.objekt); ziehen({ art: 'objekt', id: d.objekt, x: o.x, y: o.y }, { art: 'objekt', id: d.objekt }); return; }
      if (d.innenwand) { const w = s.raum.innenwaende.find(x => x.id === d.innenwand); ziehen({ art: 'innenwand', id: d.innenwand, a: { ...w.a }, b: { ...w.b }, mit: B.angeschlossen(s.raum, d.innenwand), weg: 0 }, { art: 'innenwand', id: d.innenwand }); return; }
      if (d.aussenwand !== undefined) { ziehen({ art: 'aussenwand', i: Number(d.aussenwand), weg: 0 }, { art: 'aussenwand', i: Number(d.aussenwand) }); return; }
      zug = { art: 'pan', sx: ev.clientX, sy: ev.clientY, cx: view.cx, cy: view.cy, raum: d.raum !== undefined ? Number(d.raum) : null, klick: true }; return;
    }
    if (d.id) {
      app.waehle(d.id, ev.shiftKey || ev.metaKey || ev.ctrlKey ? 'umschalten' : s.auswahl.has(d.id) ? 'behalten' : 'nur');
      zug = { art: 'element', id: d.id, start: p, sx: ev.clientX, sy: ev.clientY, bewegt: false };
      return;
    }
    zug = { art: 'lasso', start: p, sx: ev.clientX, sy: ev.clientY, plus: ev.shiftKey };
  });
  svg.addEventListener('pointermove', ev => {
    if (touch.has(ev.pointerId)) touch.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const s = letzter; if (!s) return;
    const p = zuPlan(ev);
    if (!zug) {
      app.nachzeichnenHover?.(p);
      if (s.modus === 'raum') { if (werkzeuge.aktiv()) werkzeuge.bewegen(p); return; }
      const id = ev.target.closest('[data-id]')?.dataset.id || null;
      if (s.modus === 'auswahl' && id !== s.hover) app.hover(id, ev); else if (id) app.hover(id, ev);
      return;
    }
    if (zug.art === 'pinch' && touch.size === 2) { const [a, b] = [...touch.values()]; view.k = Math.min(200, Math.max(1.2, zug.k * zug.d / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)))); render(); return; }
    if (zug.art === 'werkzeug') { werkzeuge.bewegen(p, Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) > 8); return; }
    if (RAUMZUG.has(zug.art) && !zug.bewegt) { if (Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) < 4) return; zug.bewegt = true; app.raumZugStart(); }
    if (zug.art === 'pan') { if (Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) > 3) zug.klick = false; view.cx = zug.cx - (ev.clientX - zug.sx) * view.k; view.cy = zug.cy - (ev.clientY - zug.sy) * view.k; render(); return; }
    if (zug.art === 'element') {
      if (!zug.bewegt && Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) < 4) return;
      if (!zug.bewegt) { zug.bewegt = true; app.ziehenStart(); }
      app.ziehen(zug.id, p.x - zug.start.x, p.y - zug.start.y, view.k); return;
    }
    if (zug.art === 'lasso') {
      const r = host.getBoundingClientRect();
      Object.assign(lasso.style, { left: Math.min(zug.sx, ev.clientX) - r.left + 'px', top: Math.min(zug.sy, ev.clientY) - r.top + 'px', width: Math.abs(ev.clientX - zug.sx) + 'px', height: Math.abs(ev.clientY - zug.sy) + 'px' });
      lasso.hidden = Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) < 4; return;
    }
    if (zug.art === 'ecke') {
      app.raumAendern(r => B.konturAendern(r, () => {
        const n = r.punkte.length, vor = r.punkte[(zug.i - 1 + n) % n], nach = r.punkte[(zug.i + 1) % n], f = 10 * view.k;
        let x = Math.round(p.x / 50) * 50, y = Math.round(p.y / 50) * 50;
        // rechtwinklig zu den Nachbarecken einrasten
        for (const q of [vor, nach]) { if (Math.abs(p.x - q.x) < f) x = q.x; if (Math.abs(p.y - q.y) < f) y = q.y; }
        Object.assign(r.punkte[zug.i], { x, y });
      }), { live: true });
      return;
    }
    if (zug.art === 'woelben') {
      app.raumAendern(r => {
        const g = raumGeometrie(r), w = g.wande[zug.i], m = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
        let st = -((p.x - m.x) * w.n.x + (p.y - m.y) * w.n.y); st = Math.round(st / 50) * 50;
        st = Math.max(-w.sehne * 0.45, Math.min(w.sehne * 0.45, st));
        if (Math.abs(st) < 120) delete r.punkte[zug.i].b; else r.punkte[zug.i].b = st;
      }, { live: true });
      return;
    }
    if (zug.art === 'pfeiler') {
      app.raumAendern(r => { const pf = r.pfeiler.find(x => x.id === zug.id); pf.x = Math.round((zug.x + p.x - zug.start.x) / 25) * 25; pf.y = Math.round((zug.y + p.y - zug.start.y) / 25) * 25; }, { live: true });
      return;
    }
    if (zug.art === 'oeffnung') {
      app.raumAendern(r => { const o = r.oeffnungen.find(x => x.id === zug.id), v = B.oeffnungVorschlag(r, p, { ...o, max: Math.max(700, 60 * view.k) }); if (v) Object.assign(o, { wand: v.wand, pos: v.pos, breite: v.breite }); }, { live: true });
      return;
    }
    if (zug.art === 'objekt') {
      app.raumAendern(r => { const o = r.objekte.find(x => x.id === zug.id), m = { x: zug.x + p.x - zug.start.x, y: zug.y + p.y - zug.start.y }, v = B.einbauVorschlag(r, einbau(o.art).wand ? p : { x: m.x, y: m.y + o.t / 2 }, o.art, { b: o.b, t: o.t, rot: o.rot, fang: 500 }); Object.assign(o, einbau(o.art).wand ? v : { x: Math.round(m.x / 25) * 25, y: Math.round(m.y / 25) * 25 }); }, { live: true });
      return;
    }
    if (zug.art === 'innenende') {
      app.raumAendern(r => { const w = r.innenwaende.find(x => x.id === zug.id), fest = zug.e === 'a' ? w.b : w.a, f = B.wandFang(r, p, { start: fest, fang: 14 * view.k, ohne: zug.id }); if (Math.hypot(f.p.x - fest.x, f.p.y - fest.y) > 150) w[zug.e] = f.p; }, { live: true });
      return;
    }
    if (zug.art === 'innenwand') {
      app.raumAendern(r => {
        const w = r.innenwaende.find(x => x.id === zug.id), L = Math.hypot(zug.b.x - zug.a.x, zug.b.y - zug.a.y) || 1, n = { x: -(zug.b.y - zug.a.y) / L, y: (zug.b.x - zug.a.x) / L };
        let d = Math.round(((p.x - zug.start.x) * n.x + (p.y - zug.start.y) * n.y) / 50) * 50;
        // Flucht mit anderen parallelen Wandachsen
        for (const x of r.innenwaende) { if (x.id === w.id) continue; const q = (x.a.x - zug.a.x) * n.x + (x.a.y - zug.a.y) * n.y, par = Math.abs((x.b.x - x.a.x) * n.x + (x.b.y - x.a.y) * n.y) < 5; if (par && Math.abs(q - d) < 8 * view.k) d = q; }
        B.innenwandVerschieben(r, zug.id, n.x * (d - zug.weg), n.y * (d - zug.weg), zug.mit); zug.weg = d;
      }, { live: true });
      return;
    }
    if (zug.art === 'aussenwand') {
      app.raumAendern(r => {
        const w = raumGeometrie(r).wande[zug.i]; let d = Math.round(((p.x - zug.start.x) * w.n.x + (p.y - zug.start.y) * w.n.y) / 50) * 50;
        B.aussenwandVerschieben(r, zug.i, d - zug.weg); zug.weg = d;
      }, { live: true });
    }
  });
  const ende = ev => {
    touch.delete(ev.pointerId);
    if (!zug) return;
    const s = letzter;
    if (zug.art === 'element' && zug.bewegt) app.ziehenEnde();
    else if (zug.art === 'lasso') {
      lasso.hidden = true;
      if (Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) < 4) app.waehleViele([], false);
      else {
        const p = zuPlan(ev), x0 = Math.min(p.x, zug.start.x), x1 = Math.max(p.x, zug.start.x), y0 = Math.min(p.y, zug.start.y), y1 = Math.max(p.y, zug.start.y);
        const ids = s.elemente.filter(e => { const c = stellflaeche(e, typMasse(artVon(s.typen, e.typ))).mitte; return c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1; }).map(e => e.id);
        app.waehleViele(ids, zug.plus);
      }
    } else if (zug.art === 'werkzeug') werkzeuge.loslassen(zuPlan(ev), Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) > 8);
    else if (zug.art === 'pan' && zug.klick) app.raumWaehle(zug.raum !== null ? { art: 'raum', i: zug.raum } : null);
    else if (RAUMZUG.has(zug.art) && zug.bewegt) app.raumZugEnde();
    zug = null;
  };
  svg.addEventListener('pointerup', ende); svg.addEventListener('pointercancel', ende);
  svg.addEventListener('dblclick', () => { if (letzter?.modus === 'raum') werkzeuge.kette(); });
  svg.addEventListener('contextmenu', ev => ev.preventDefault());
  svg.addEventListener('pointerleave', () => { if (!zug) app.hover(null); });
  svg.addEventListener('dblclick', ev => { const id = ev.target.closest('[data-id]')?.dataset.id; if (id && letzter?.modus === 'auswahl') app.reiheWaehlen(id); });
  host.addEventListener('dragover', ev => { if (!app.ablageArt()) return; ev.preventDefault(); app.ablageVorschau(zuPlan(ev), view.k); });
  host.addEventListener('dragleave', () => app.ablageVorschau(null));
  host.addEventListener('drop', ev => { if (!app.ablageArt()) return; ev.preventDefault(); app.ablegen(zuPlan(ev), view.k); });

  return {
    render, einpassen, zuPlan, svg, oben, werkzeuge,
    get k() { return view.k; },
    setHintergrund(b) {
      if (!b) { bild.removeAttribute('href'); bild.style.display = 'none'; return; }
      bild.style.display = ''; bild.setAttribute('href', b.url); if (b.rot) bild.setAttribute('transform', `rotate(${b.rot} ${b.x + b.breite / 2} ${b.y + b.hoehe / 2})`); else bild.removeAttribute('transform'); bild.setAttribute('x', b.x); bild.setAttribute('y', b.y); bild.setAttribute('width', b.breite); bild.setAttribute('height', b.hoehe); bild.style.opacity = b.deckkraft ?? 0.55;
    },
    zentriereAuf(p) { view.cx = p.x; view.cy = p.y; render(); },
    /** Ausschnitt auf ein Rechteck (mm) einpassen, z. B. das hochgeladene Bild */
    einpassenAuf(b) { const { w, h } = groesse(); view.k = Math.max(b.breite / (w - 80), b.hoehe / (h - 160), 1.2); view.cx = b.x + b.breite / 2; view.cy = b.y + b.hoehe / 2; render(); },
    /** Beim Nachzeichnen tritt der bisherige Plan zurück, das Bild liegt vorn */
    setNachzeichnen(an) { svg.classList.toggle('zeichnen', !!an); },
  };
}

/* ---------- 5. Planzeichnung für Druck/PDF und SVG-Datei ---------- */
export function druckSvg(s, { projekt = '', variante = '', datum = new Date() } = {}) {
  const geo = raumGeometrie(s.raum), t = s.raum.wandstaerke || 240, pad = t + 1500;
  const x0 = geo.box.x0 - pad, y0 = geo.box.y0 - pad, w = geo.box.x1 - geo.box.x0 + 2 * pad, h = geo.box.y1 - geo.box.y0 + 2 * pad;
  // Blatt A4 quer (297 × 210): Zeichenfläche links, Schriftfeld/Stückliste rechts (75 mm)
  const papier = ['A0','A1','A2','A3','A4'].includes(s.raum.plan?.papier) ? s.raum.plan.papier : 'A4', quer = s.raum.plan?.ausrichtung !== 'hoch';
  const [kurz,lang] = {A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297]}[papier];
  const blattW = quer ? lang : kurz, blattH = quer ? kurz : lang, rand = 10, feldW = 78, zw = blattW - 2 * rand - feldW - 6, zh = blattH - 2 * rand;
  const massstaebe = [20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 500];
  const auto = massstaebe.find(m => w / m <= zw && h / m <= zh) || Math.ceil(Math.max(w / zw, h / zh));
  const angefragt = Number(s.raum.plan?.massstab), mst = angefragt > 0 && w/angefragt<=zw && h/angefragt<=zh ? angefragt : auto;
  const k = mst / 3.1;      // ≈ 1 Bildschirmpixel → mm auf dem Blatt (Schrift ~3 mm)
  const inner = zeichnung({ ...s, auswahl: new Set(), hover: null, linien: [], vorschau: null, raumAuswahl: null, modus: 'druck', optionen: { ...(s.optionen || {}), masse: true, nummern: true } }, k, { druck: true });
  const z = zusammenfassung(s.elemente, s.typen);
  const zeilen = z.je.filter(x => x.anzahl).map((x, i) => `<g transform="translate(0 ${i * 9})"><rect x="0" y="-5" width="6" height="6" rx="1" fill="${ral(typFarben(x).tuer)}" stroke="#15191E" stroke-width=".2"/><text x="9" y="0" font-size="3.2" font-weight="600">${x.kenn}</text><text x="15" y="0" font-size="3">${esc(x.name)}</text><text x="15" y="3.6" font-size="2.5" fill="#69727C">${esc(x.produktId === 'spind' ? (RAL_COLORS[x.werte.korpus]?.name || x.werte.korpus) + ' / ' + (RAL_COLORS[x.werte.tuer]?.name || x.werte.tuer) : x.bereich === 'rack' ? 'IT-Systems' : 'Betriebseinrichtungen')}</text><text x="${feldW - 4}" y="0" font-size="3" text-anchor="end">${x.anzahl} ×</text></g>`).join('');
  const fx = blattW - rand - feldW;
  const datumText = datum.toLocaleDateString('de-DE');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${blattW} ${blattH}" width="${blattW}mm" height="${blattH}mm" font-family="Open Sans, Arial, sans-serif">
<style>${DRUCK_CSS}</style>
<rect width="${blattW}" height="${blattH}" fill="#fff"/>
<rect x="${rand / 2}" y="${rand / 2}" width="${blattW - rand}" height="${blattH - rand}" fill="none" stroke="#15191E" stroke-width=".35"/>
<svg x="${rand}" y="${rand}" width="${zw}" height="${zh}" viewBox="${x0 + w / 2 - zw * mst / 2} ${y0 + h / 2 - zh * mst / 2} ${zw * mst} ${zh * mst}">${inner}</svg>
<g transform="translate(${fx} ${rand})">
  <line x1="-3" y1="0" x2="-3" y2="${zh}" stroke="#15191E" stroke-width=".25"/>
  <image href="/assets/img/${s.typen.some(t=>t.bereich==='rack') ? 'schaefer-it-systems-logo.png' : 'schaefer-betriebseinrichtungen-logo.png'}" x="0" y="0" width="52" height="10.3"/>
  <text x="0" y="22" font-size="5" font-weight="600">${esc(projekt || 'Raumplanung')}</text>
  <text x="0" y="28" font-size="3.2" fill="#434B54">Variante: ${esc(variante)}</text>
  <text x="0" y="40" font-size="2.6" fill="#69727C" letter-spacing=".3">PRODUKTE</text>
  <g transform="translate(0 47)">${zeilen}</g>
  <g transform="translate(0 ${zh - 46})">
    <line x1="0" y1="-4" x2="${feldW - 4}" y2="-4" stroke="#D5DADF" stroke-width=".25"/>
    <text x="0" y="2" font-size="3.2">Produkte gesamt</text><text x="${feldW - 4}" y="2" font-size="3.2" text-anchor="end" font-weight="600">${z.spinde}</text>
    <text x="0" y="8" font-size="3.2">Abteile gesamt</text><text x="${feldW - 4}" y="8" font-size="3.2" text-anchor="end" font-weight="600">${z.abteile}</text>
    <text x="0" y="14" font-size="3.2">Raumfläche</text><text x="${feldW - 4}" y="14" font-size="3.2" text-anchor="end">${(geo.flaeche / 1e6).toFixed(1).replace('.', ',')} m²</text>
    <line x1="0" y1="19" x2="${feldW - 4}" y2="19" stroke="#D5DADF" stroke-width=".25"/>
    <text x="0" y="25" font-size="2.6" fill="#69727C">Maßstab 1:${mst} (${papier} ${quer?'quer':'hoch'}) · Maße in m · ${datumText}</text>
    <text x="0" y="30" font-size="2.6" fill="#69727C">Raumhöhe ${fmtM(s.raum.hoehe || 3000)} · Planungsentwurf, Maße vor Ort prüfen</text>
    <g transform="translate(0 36)"><rect width="${1000 / mst}" height="1.6" fill="#15191E"/><rect x="${1000 / mst}" width="${1000 / mst}" height="1.6" fill="#fff" stroke="#15191E" stroke-width=".2"/><text x="0" y="5" font-size="2.4">0</text><text x="${2000 / mst}" y="5" font-size="2.4" text-anchor="middle">2 m</text></g>
  </g>
</g>
</svg>`;
}
export const DRUCK_CSS = `.rp-wand{stroke:#3A424B}.rp-boden,.rp-luecke,.glas{fill:#fff}.rp-raum{fill:none}.rp-innenwand{stroke:#3A424B}.rp-innenwand-kern{stroke:#fff}.rp-tuer line,.rp-tuer path{stroke:#434B54;stroke-width:9;fill:none}.rp-tuer .blatt{stroke-width:26}.rp-tuer path{stroke-width:7}.leibung{stroke:#3A424B;stroke-width:9}.strich{stroke:#8C959D;stroke-width:7;stroke-dasharray:50 34}
.rp-fenster line{stroke:#434B54;stroke-width:10}.treffer{fill:transparent;stroke:none}.rp-einbau .flaeche,.rp-einbau ellipse,.rp-einbau circle{fill:#fff;stroke:#69727C;stroke-width:9}.rp-einbau line,.rp-einbau path{stroke:#69727C;stroke-width:7;fill:none}.rp-einbau text{fill:#434B54}.rp-raumname text{fill:#15191E;font-weight:600}.rp-raumname .m2{fill:#69727C;font-weight:400}.rp-pfeiler{fill:url(#rpPfeiler);stroke:#15191E;stroke-width:12}
.rp-spind .korpus{fill:#fff;stroke:#15191E;stroke-width:14}.rp-spind .front{stroke:#15191E;stroke-width:6}.rp-spind .teiler{stroke:#15191E;stroke-width:6}.rp-spind .bank{fill:url(#rpBank);stroke:#8E6F45;stroke-width:8}
.rp-spind .aufschlag{fill:none;stroke:#9AA2AB;stroke-width:5;stroke-dasharray:24 18}.rp-spind .kenn{font-weight:600;fill:#15191E}.rp-spind .nr{fill:#434B54}
.rp-mass line{stroke:#434B54;stroke-width:6}.rp-mass .hl{stroke:#9AA2AB;stroke-width:4}.rp-mass text{fill:#15191E}.rp-mass.reihenmass line{stroke:#0072A8}.rp-mass.reihenmass text{fill:#0072A8;font-weight:600}
.rp-gang line{stroke:#17885A;stroke-width:8;stroke-dasharray:30 20}.rp-gang circle{fill:#17885A}.rp-gang text{fill:#17885A;font-weight:600}.rp-gang.knapp line{stroke:#A86A12}.rp-gang.knapp circle,.rp-gang.knapp text{fill:#A86A12}`;
export { achsen };
