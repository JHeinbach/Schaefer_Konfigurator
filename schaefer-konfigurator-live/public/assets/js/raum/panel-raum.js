/* =====================================================================
   Raumplaner – Schritt „Raum“: Werkzeugleiste, Eigenschaften, Startauswahl
   ---------------------------------------------------------------------
   Inhalt
     1. Werkzeuge der Leiste am Grundriss (Zeichen, Namen, Hinweise)  2. Eigenschaften des gewählten Teils (Wand, Öffnung,
     Raum, Pfeiler, Einbau)  3. Spalte ohne Auswahl: Grundriss, Form, Räume, Oberflächen  4. Startauswahl für neue Planungen
   ===================================================================== */
import * as R from '/shared/raumplan.js';
import * as B from '/shared/raum-bearbeiten.js';
import { raeumeErkennen } from '/shared/raum-raeume.js';
import { EINBAUTEN, einbau, BOEDEN, WANDFARBEN } from '/shared/raum-einbauten.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const m = mm => String(Math.round(mm) / 1000).replace('.', ',');
const m2 = f => (f / 1e6).toFixed(1).replace('.', ',');
const svg = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const weg = '<svg class="i s" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

/* ---------- 1. Werkzeuge ---------- */
export const WERKZEUGE = [
  ['waehlen', 'Auswählen', '<path d="m5 4 6.5 15 2.2-6.3L20 10.5z"/>', ''],
  ['wand', 'Wand', '<path d="M4 20V4h16"/><path d="M8 20V8h12"/>', 'Anfang und Ende der Wand anklicken. Am Ende an einer Wand ist sie fertig, sonst geht es weiter – Doppelklick beendet.'],
  ['tuer', 'Tür', '<path d="M5 20V5"/><path d="M5 5a15 15 0 0 1 14.5 15H5"/>', 'Auf eine Wand klicken. Die Seite, auf die Sie zeigen, bestimmt die Öffnungsrichtung.'],
  ['fenster', 'Fenster', '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16M4 12h16"/>', 'Auf eine Wand klicken.'],
  ['durchgang', 'Durchgang', '<path d="M6 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14"/><path d="M3 20h5M16 20h5"/>', 'Auf eine Wand klicken.'],
  ['pfeiler', 'Pfeiler', '<rect x="7" y="7" width="10" height="10"/><path d="m7 12 5-5M8 17l9-9M13 17l4-4"/>', 'Stelle im Raum anklicken.'],
  ['einbau', 'Einbauten', '<path d="M4 20v-4h4v-4h4V8h4V4h4"/><path d="M4 20h16V4"/>', 'Stelle im Raum anklicken – wandnahe Einbauten rasten an der Wand ein.'],
  ['messen', 'Messen', '<path d="m3 16 13-13 5 5L8 21z"/><path d="m7 12 2 2M10 9l2 2M13 6l2 2"/>', 'Zwei Punkte anklicken.'],
];
const UNTER = {
  tuer: Object.entries(R.TUERARTEN).map(([k, v]) => ['tuer:' + k, v.name]),
  pfeiler: [['pfeiler', 'Eckig'], ['stuetze', 'Rund']],
  einbau: Object.entries(EINBAUTEN).map(([k, v]) => ['einbau:' + k, v.name]),
};
const WANDARTEN = [['wand', 'Massiv'], ['leicht', 'Trockenbau'], ['glas', 'Glas'], ['halbhoch', 'Halbhoch']];
const gruppeVon = w => (w === 'stuetze' ? 'pfeiler' : String(w).split(':')[0]);
export function werkzeugLeiste(ui) {
  const g = gruppeVon(ui.werkzeug);
  return WERKZEUGE.map(([id, name, icon]) => `<button type="button" data-aktion="werkzeug" data-w="${id}" aria-pressed="${g === id}" title="${name}">${svg(icon)}<span>${name}</span></button>`).join('');
}
export function werkzeugBand(ui) {
  const g = gruppeVon(ui.werkzeug), w = WERKZEUGE.find(x => x[0] === g); if (!w || g === 'waehlen') return '';
  const unter = UNTER[g] ? `<span class="unter">${UNTER[g].map(([id, n]) => `<button type="button" data-aktion="werkzeug" data-w="${id}" aria-pressed="${ui.werkzeug === id || (id === 'tuer:dreh' && ui.werkzeug === 'tuer')}">${n}</button>`).join('')}</span>`
    : g === 'wand' ? `<span class="unter">${WANDARTEN.map(([id, n]) => `<button type="button" data-aktion="wandart" data-v="${id}" aria-pressed="${ui.werkzeugOpt.wandart === id}">${n}</button>`).join('')}<i></i>${[100, 115, 175, 240].map(d => `<button type="button" data-aktion="wanddicke" data-v="${d}" aria-pressed="${ui.werkzeugOpt.dicke === d}">${String(d / 10).replace('.', ',')} cm</button>`).join('')}</span>` : '';
  return `<span class="text">${w[3]}</span>${unter}<button type="button" class="fertig" data-aktion="werkzeug" data-w="waehlen">Fertig</button>`;
}

/* ---------- 2. Eigenschaften ---------- */
const feld = (name, wert, attr, einheit = 'm') => `<label class="feld"><span>${esc(name)}</span><span class="eingabe"><input inputmode="decimal" value="${esc(wert)}" ${attr}><span class="einheit">${einheit}</span></span></label>`;
const wahl = (aktion, liste, cur, extra = '') => `<div class="wahl">${liste.map(([v, n]) => `<button type="button" data-aktion="${aktion}" data-v="${v}" ${extra} aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`;
const kopf = (titel, unter = '') => `<div class="rp-eig-kopf"><button type="button" class="zurueck" data-aktion="raumAuswahlAus" aria-label="Zurück zum Grundriss">${svg('<path d="m14 6-6 6 6 6"/>')}</button><div><h2>${esc(titel)}</h2>${unter ? `<p>${esc(unter)}</p>` : ''}</div></div>`;
const entfernen = text => `<button type="button" class="knopf zart gefahr" data-aktion="raumTeilWeg">${weg}${text}</button>`;
const TUERBREITEN = [760, 885, 1010, 1260];
/** Seiten einer Zwischenwand so benennen, wie sie im Plan liegen */
function seiten(r, o) {
  const w = R.wandVon(R.raumGeometrie(r), o.wand), quer = Math.abs(w.n.x) > Math.abs(w.n.y), plus = quer ? (w.n.x > 0 ? 'Rechts' : 'Links') : (w.n.y > 0 ? 'Unten' : 'Oben'), gegen = { Rechts: 'Links', Links: 'Rechts', Unten: 'Oben', Oben: 'Unten' };
  return [['innen', plus], ['aussen', gegen[plus]]];
}
function eigOeffnung(r, o) {
  const a = B.oeffnungAbstaende(r, o), typ = R.tuerTyp(o), dreh = o.art === 'tuer' && typ === 'dreh';
  return kopf(R.oeffnungName(o), `in ${R.wandName(r, o.wand)} · ${m(a.laenge)} m lang`)
    + (o.art === 'tuer' ? `<div class="feldname">Türart</div>${wahl('oeffnungTyp', Object.entries(R.TUERARTEN).map(([k, v]) => [k, v.name]), typ)}` : '')
    + (dreh ? `<div class="feldname">Lichte Breite</div>${wahl('oeffnungBreite', TUERBREITEN.map(b => [b, m(b) + ' m']), o.breite)}` : '')
    + `<div class="feldname">Maße</div><div class="felder">${feld('Breite', m(o.breite), 'data-oe="breite"')}${feld('Höhe', m(R.oeffnungHoehe(o)), 'data-oe="hoehe"')}${o.art === 'fenster' ? feld('Brüstung', m(o.bruestung ?? 900), 'data-oe="bruestung"') : ''}</div>
    <div class="feldname">Lage in der Wand</div><div class="felder">${feld('Abstand links', m(a.links), 'data-oe="links"')}${feld('Abstand rechts', m(a.rechts), 'data-oe="rechts"')}</div>
    <button type="button" class="knopf zart voll" style="margin-top:8px" data-aktion="oeffnungMitte">Mittig in die Wand setzen</button>`
    + (o.art === 'tuer' && typ !== 'doppel' && typ !== 'tor' ? `<div class="feldname">${typ === 'schiebe' ? 'Schiebt nach' : 'Anschlag'}</div>${wahl('anschlag', [['links', 'Links'], ['rechts', 'Rechts']], o.anschlag || 'links')}` : '')
    + (o.art === 'tuer' ? `<div class="feldname">${typ === 'schiebe' || typ === 'tor' ? 'Auf welcher Seite' : 'Öffnet nach'}</div>${wahl('richtung', typeof o.wand === 'number' ? [['innen', 'Innen'], ['aussen', 'Außen']] : seiten(r, o), o.richtung || 'innen')}` : '')
    + `<div class="knoepfe fussreihe">${entfernen('Entfernen')}</div><p class="klein">Im Grundriss ziehen verschiebt – auch auf eine andere Wand.</p>`;
}
function eigInnenwand(r, w) {
  const abst = B.wandAbstaende(r, w.id), senkrecht = Math.abs(w.b.y - w.a.y) > Math.abs(w.b.x - w.a.x), n = { x: -(w.b.y - w.a.y), y: w.b.x - w.a.x };
  const name = s => { const q = s * (senkrecht ? n.x : n.y); return senkrecht ? (q > 0 ? 'Abstand rechts' : 'Abstand links') : (q > 0 ? 'Abstand unten' : 'Abstand oben'); };
  return kopf(R.wandName(r, w.id), `${m(Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y))} m lang`)
    + `<div class="feldname">Ausführung</div>${wahl('innenwandArt', WANDARTEN, w.art || 'wand')}
    <div class="feldname">Dicke</div>${wahl('innenwandDicke', [100, 115, 175, 240].map(d => [d, String(d / 10).replace('.', ',') + ' cm']), w.dicke)}
    <div class="feldname">Maße</div><div class="felder">${feld('Länge', m(Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)), 'data-iw="laenge"')}${w.art === 'halbhoch' ? feld('Höhe', m(w.hoehe || 1100), 'data-iw="hoehe"') : feld('Dicke', String(w.dicke / 10).replace('.', ','), 'data-iw="dicke"', 'cm')}${abst.map(a => feld(name(a.seite), m(a.abstand), `data-iw="abstand" data-seite="${a.seite}"`)).join('')}</div>
    <div class="feldname">In diese Wand</div><div class="knoepfe">${[['tuer', 'Tür'], ['durchgang', 'Durchgang'], ['fenster', 'Fenster']].map(([a, n2]) => `<button type="button" class="knopf klein" data-aktion="oeffnungInWand" data-art="${a}" data-wand="${w.id}">+ ${n2}</button>`).join('')}</div>
    <div class="knoepfe fussreihe">${entfernen('Wand entfernen')}</div><p class="klein">Wand ziehen verschiebt sie samt angeschlossener Wände, die Punkte an den Enden ändern die Länge.</p>`;
}
function eigAussenwand(r, i) {
  const w = R.raumGeometrie(r).wande[i]; if (!w) return '';
  return kopf(`Wand ${i + 1}`, 'Außenwand')
    + `<div class="felder">${feld('Länge', m(w.laenge), 'data-aw="laenge"')}${feld('Wanddicke (alle)', String((r.wandstaerke || 240) / 10).replace('.', ','), 'data-aw="dicke"', 'cm')}</div>
    <div class="feldname">In diese Wand</div><div class="knoepfe">${[['tuer', 'Tür'], ['fenster', 'Fenster'], ['durchgang', 'Durchgang']].map(([a, n]) => `<button type="button" class="knopf klein" data-aktion="oeffnungInWand" data-art="${a}" data-wand="${i}">+ ${n}</button>`).join('')}</div>
    <p class="klein">Wand ziehen verschiebt sie. Mit <b>+</b> entsteht eine neue Ecke, mit <b>◆</b> eine Rundung. Das Maß im Plan lässt sich anklicken.</p>`;
}
function eigRaum(r, i, raeume) {
  const z = raeume[i]; if (!z) return '';
  return kopf(z.name || 'Raum', `${m2(z.flaeche)} m²`)
    + `<label class="feld"><span>Name</span><span class="eingabe"><input class="ohne" data-rname value="${esc(z.name)}" maxlength="60" placeholder="z. B. Umkleide Herren"></span></label>
    <div class="vorschlaege">${['Umkleide', 'Duschen', 'WC', 'Flur', 'Büro', 'Lager', 'Pausenraum', 'Serverraum'].map(n => `<button type="button" data-aktion="raumName" data-v="${n}">${n}</button>`).join('')}</div>
    <div class="feldname">Boden</div>${bodenWahl('raumBoden', z.boden || r.boden || 'fliese')}
    <button type="button" class="knopf zart voll fussreihe" data-aktion="begehen" data-i="${i}">In 3D betreten</button>`;
}
function eigPfeiler(p) {
  return kopf(p.form === 'rund' ? 'Runde Stütze' : 'Pfeiler') + `<div class="felder">${feld(p.form === 'rund' ? 'Durchmesser' : 'Breite', m(p.b), 'data-pf="b"')}${p.form === 'rund' ? '' : feld('Tiefe', m(p.t), 'data-pf="t"') + feld('Drehung', String(p.rot || 0), 'data-pf="rot"', '°')}</div><div class="knoepfe fussreihe">${entfernen('Entfernen')}</div>`;
}
function eigObjekt(o) {
  const e = einbau(o.art);
  return kopf(o.name || e.name) + `<div class="felder">${feld('Breite', m(o.b), 'data-ob="b"')}${feld('Tiefe', m(o.t), 'data-ob="t"')}${o.art === 'sperrflaeche' || o.art === 'aufzug' ? '' : feld('Höhe', m(o.h), 'data-ob="h"')}</div>
    <label class="feld" style="margin-top:10px"><span>Bezeichnung</span><span class="eingabe"><input class="ohne" data-obname value="${esc(o.name || '')}" maxlength="60" placeholder="${esc(e.name)}"></span></label>
    <div class="knoepfe fussreihe"><button type="button" class="knopf" data-aktion="objektDrehen">Drehen</button>${entfernen('Entfernen')}</div>${e.flach ? '<p class="klein">Diese Fläche bleibt frei – Produkte darauf werden gemeldet.</p>' : ''}`;
}
const bodenWahl = (aktion, cur) => `<div class="muster">${Object.entries(BOEDEN).map(([k, b]) => `<button type="button" data-aktion="${aktion}" data-v="${k}" aria-pressed="${k === cur}"><i class="${k}" style="--c:${b.hex}"></i>${b.name}</button>`).join('')}</div>`;

/* ---------- 3. Spalte ---------- */
export function panelRaum({ raum: r, ui, umrissBild, hatBild, ICON }) {
  const g = R.raumGeometrie(r), ra = ui.raumAuswahl, raeume = raeumeErkennen(r, g);
  if (ra?.art === 'oeffnung') { const o = r.oeffnungen.find(x => x.id === ra.id); if (o) return eigOeffnung(r, o); }
  if (ra?.art === 'innenwand') { const w = (r.innenwaende || []).find(x => x.id === ra.id); if (w) return eigInnenwand(r, w); }
  if (ra?.art === 'aussenwand') return eigAussenwand(r, ra.i);
  if (ra?.art === 'raum') return eigRaum(r, ra.i, raeume);
  if (ra?.art === 'pfeiler') { const p = r.pfeiler.find(x => x.id === ra.id); if (p) return eigPfeiler(p); }
  if (ra?.art === 'objekt') { const o = (r.objekte || []).find(x => x.id === ra.id); if (o) return eigObjekt(o); }
  const vorlage = R.VORLAGEN.find(v => v.id === r.vorlage), tueren = r.oeffnungen.filter(o => o.art === 'tuer').length, fen = r.oeffnungen.filter(o => o.art === 'fenster').length;
  const zahl = (n, e, p) => `<span><b>${n}</b> ${n === 1 ? e : p}</span>`;
  return `<h2>Grundriss</h2><p class="lead">Hochladen, Vorlage wählen oder zeichnen. Alles im Plan lässt sich anklicken und ziehen.</p>
  <button class="ki-karte" data-aktion="ki"><span class="ic">${ICON.ki}</span><span><b>Grundriss hochladen</b><span>PDF, Foto oder Skizze wird zum 3D-Raum</span></span></button>
  <div class="rp-zahlreihe">${zahl(m2(raeume.reduce((s, z) => s + z.flaeche, 0) || g.flaeche), 'm²', 'm²')}${zahl(raeume.length, 'Raum', 'Räume')}${zahl(tueren, 'Tür', 'Türen')}${zahl(fen, 'Fenster', 'Fenster')}</div>
  ${hatBild ? `<div class="rp-vorlagebild"><span>Vorlage im Plan</span><input type="range" min="0" max="100" value="${Math.round((ui.hintergrund?.deckkraft ?? 0.45) * 100)}" data-deckkraft aria-label="Sichtbarkeit der Vorlage"><button type="button" class="knopf klein zart" data-aktion="bildWeg">Entfernen</button></div>` : ''}
  ${vorlage ? `<h3>Maße</h3><div class="felder">${vorlage.params.map(([k, n]) => feld(n, m(r.vorlageWerte?.[k] ?? 0), `data-param="${k}"`)).join('')}${feld('Raumhöhe', m(r.hoehe), 'data-hoehe')}</div>`
    : `<h3>Maße</h3><div class="felder">${feld('Raumhöhe', m(r.hoehe), 'data-hoehe')}${feld('Außenwand', String((r.wandstaerke || 240) / 10).replace('.', ','), 'data-aw="dicke"', 'cm')}</div><p class="klein">Längen im Plan anklicken, um sie genau einzutragen.</p>`}
  ${raeume.length > 1 ? `<h3>Räume</h3><div class="rp-raumliste">${raeume.map((z, i) => `<button type="button" data-aktion="raumWaehlen" data-i="${i}"><i class="punkt ${z.boden || r.boden || 'fliese'}" style="--c:${BOEDEN[z.boden || r.boden || 'fliese'].hex}"></i><span>${esc(z.name) || '<em>Ohne Namen</em>'}</span><b>${m2(z.flaeche)} m²</b></button>`).join('')}</div>` : ''}
  <h3>Boden und Wände</h3>${bodenWahl('boden', r.boden || 'fliese')}
  <div class="rp-wandfarben">${Object.entries(WANDFARBEN).map(([k, f]) => `<button type="button" data-aktion="wandfarbe" data-v="${k}" aria-pressed="${k === (r.wandfarbe || 'weiss')}" title="${f.name}" aria-label="Wandfarbe ${f.name}" style="--c:${f.hex}"></button>`).join('')}</div>
  <details class="rp-vorlagen"${ui.vorlagenOffen ? ' open' : ''}><summary>Andere Raumform wählen</summary><div class="rp-raster">${R.VORLAGEN.map(v => `<button class="karte" data-aktion="vorlage" data-id="${v.id}" aria-pressed="${r.vorlage === v.id}">${umrissBild(v.bauen(Object.fromEntries(v.params.map(([k, , d]) => [k, d]))))}<span class="t">${esc(v.name)}</span></button>`).join('')}</div></details>`;
}

/* ---------- 4. Startauswahl ---------- */
export function startAuswahl({ dialog, umrissBild, hochladen, vorlage, projekte, hatProjekte }) {
  dialog.className = 'rp-dialog start';
  dialog.innerHTML = `<div class="kopf"><div><h2>Womit möchten Sie beginnen?</h2><p>Alles lässt sich später ändern.</p></div><button type="button" data-zu aria-label="Schließen">${svg('<path d="M6 6l12 12M18 6 6 18"/>')}</button></div>
  <div class="koerper"><label class="start-hoch" id="startAblage"><input type="file" accept="image/*,application/pdf" hidden id="startDatei"><span class="ic">${svg('<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>')}</span><span><b>Grundriss hochladen</b><span>PDF, Foto oder Skizze hierher ziehen oder auswählen. Wände, Türen und Fenster werden erkannt und als 3D-Raum aufgebaut.</span></span><em>Empfohlen</em></label>
  <div class="start-zeile">${['rechteck', 'l', 'u', 'pfeiler'].map(id => { const v = R.VORLAGEN.find(x => x.id === id); return `<button type="button" class="start-form" data-form="${id}">${umrissBild(v.bauen(Object.fromEntries(v.params.map(([k, , d]) => [k, d]))), 120, 72)}<span>${esc(v.name)}</span></button>`; }).join('')}</div>
  <p class="start-fuss">Mit einer Form beginnen und Wände, Türen und Fenster selbst einzeichnen.${hatProjekte ? ' <button type="button" data-projekte>Gespeicherte Planung öffnen</button>' : ''}</p></div>`;
  const zu = () => dialog.close();
  dialog.querySelector('[data-zu]').onclick = zu;
  const ablage = dialog.querySelector('#startAblage'), datei = dialog.querySelector('#startDatei');
  const nehmen = f => { if (f) { zu(); hochladen(f); } };
  datei.onchange = () => nehmen(datei.files[0]);
  ablage.ondragover = ev => { ev.preventDefault(); ablage.classList.add('drueber'); }; ablage.ondragleave = () => ablage.classList.remove('drueber');
  ablage.ondrop = ev => { ev.preventDefault(); nehmen(ev.dataTransfer.files[0]); };
  dialog.querySelectorAll('[data-form]').forEach(b => { b.onclick = () => { zu(); vorlage(b.dataset.form); }; });
  const pr = dialog.querySelector('[data-projekte]'); if (pr) pr.onclick = () => { zu(); projekte(); };
  dialog.showModal();
}
