/* =====================================================================
   AST31 – Konfigurator (Ablauf und Oberfläche)
   ---------------------------------------------------------------------
   Gleiche Bedienung wie der Kleiderspind BA26: Kopfleiste (Merken, Teilen, Code, Rückgängig, Neu), 3D-Fenster links
   mit Werkzeugleiste und Menü „Szene“, Auswahl rechts „Schritt für Schritt“ oder „Alles untereinander“,
   Kunden- und Vertriebsansicht (Preise, Artikelnummern). Regeln: regeln.js, 3D: modell/, Bühne: buehne.js.
   Inhalt  1. Grundlagen  2. Zustand, Verlauf, Adresse  3. 3D  4. Piktogramme  5. Schritte und Auswahl
           6. Anordnung  7. Zusammenfassung  8. Anfrage  9. Leiste, Dialoge, Downloads  10. Start
   ===================================================================== */
import { FARBEN, PLATTEN, ANTRIEBE, BREITEN, PORTALE, HALTER, SCHUBLADENBLOCK, ENERGIELEISTE, VORLAGEN, PREIS_HINWEIS, LOCHWAND, VERSTELLBODEN } from './daten.js';
import { grundzustand, pruefen, sperren, grenzen, hoehenBereich, autoAnordnung, anordnung, anordnungHinweise, portalBereich, raster, haltertListe, orteFuer, ORTE,
  stueckliste, summe, codeAus, codeLesen, titel, aussenmasse, HALTER_IDS } from './regeln.js';
import { createBuehne, HINTERGRUENDE, QUALITAET } from './buehne.js';
import { modellBauen } from './modell/index.js';

/* ---------- 1. Grundlagen ---------- */
const ANFRAGE_AN = 'konfigurator@schaefer-werke.de';   // Ziel der Anfrage (README: Postfach von der IT einrichten lassen)
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* privat */ } } };
const reduziert = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const euro = v => v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const mmT = v => `${Math.round(v).toLocaleString('de-DE')} mm`;
const zwei = n => String(n).padStart(2, '0');
const vertrieb = () => document.documentElement.dataset.modus === 'vertrieb';
const listeAn = () => document.documentElement.dataset.design === 'liste';
const ICON = {
  pfeilL: '<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M29 6H1M6 1 1 6l5 5"/></svg>',
  pfeilR: '<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M1 6h28M24 1l5 5-5 5"/></svg>',
  runter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  haken: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  kopie: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  bild: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-9 8"/></svg>',
  wuerfel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 0v18M4 7.5l8 4.5 8-4.5"/></svg>',
  liste: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  drucker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/></svg>',
  perspektive: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6.5 15 4v16l-10-2.5zM15 4l4 2.5v11L15 20M10 5.3v13.4"/></svg>',
  vorne: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="3" rx=".5"/><path d="M5 11v9M19 11v9"/></svg>',
  seite: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="8" width="10" height="3" rx=".5"/><path d="M9 11v9M15 11v9"/></svg>',
  oben: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="1"/><path d="M3 9h18"/></svg>',
};
function toast(text, art = '') {
  const t = document.createElement('div'); t.className = `toast ${art}`; t.innerHTML = `${art === 'fehler' ? ICON.x : ICON.haken}<span>${esc(text)}</span>`;
  $('#toasts').append(t); setTimeout(() => t.remove(), 3200);
}
function speichern(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
const dataUrlBlob = async url => (await fetch(url)).blob();

/* ---------- 2. Zustand, Verlauf, Adresse ---------- */
const S = { s: pruefen(grundzustand()), schritt: 0, zurueck: [], vor: [], deko: LS.get('ast31-deko') !== '0', licht: true, bild: '', schub: false };
// rendern: false hält die Oberfläche stehen (während ein Regler oder ein Teil in der Zeichnung gezogen wird)
function setze(aenderung, { verlauf = true, bauen = true, rendern = true } = {}) {
  const neu = pruefen({ ...S.s, ...aenderung });
  if (JSON.stringify(neu) === JSON.stringify(S.s)) return false;
  if (verlauf) { S.zurueck.push(S.s); if (S.zurueck.length > 80) S.zurueck.shift(); S.vor = []; }
  S.s = neu; S.gesendet = false;
  adresseSchreiben(); if (rendern) zeichnen(); if (bauen) bauPlanen(); knoepfe();
  return true;
}
function knoepfe() { $('[data-akt="rueck"]').disabled = !S.zurueck.length; $('[data-akt="vor"]').disabled = !S.vor.length; }
function rueck() { if (!S.zurueck.length) return; S.vor.push(S.s); S.s = S.zurueck.pop(); adresseSchreiben(); zeichnen(); bauPlanen(); knoepfe(); }
function wieder() { if (!S.vor.length) return; S.zurueck.push(S.s); S.s = S.vor.pop(); adresseSchreiben(); zeichnen(); bauPlanen(); knoepfe(); }
const code = () => codeAus(S.s);
const link = () => `${location.origin}${location.pathname}?c=${encodeURIComponent(code())}`;
function adresseSchreiben() { history.replaceState(null, '', `${location.pathname}?c=${encodeURIComponent(code())}${location.hash}`); }
function adresseLesen() {
  const c = new URLSearchParams(location.search).get('c');
  if (c) { const s = codeLesen(c); if (s) S.s = s; else toast('Der Konfigurationscode im Link ist ungültig.', 'fehler'); }
}

/* ---------- 3. 3D ---------- */
let Buehne = null, M = null, bauTimer = 0;
function bauPlanen() { cancelAnimationFrame(bauTimer); bauTimer = requestAnimationFrame(bauen); }
function bauen() {
  if (!Buehne) return;
  const erstes = !M;
  M = modellBauen(S.s, { deko: S.deko, licht: S.licht });
  if (M.licht) M.licht.userData.an = S.licht;
  Buehne.setModell(M);
  if (S.schub && M.hatSchubladen) M.setSchubladen(1); else S.schub = false;
  $('#schubKnopf').hidden = !M.hatSchubladen; schubKnopf();
  hoeheAnzeigen(S.s.hoehe);
  if (erstes) { Buehne.ansicht('perspektive', 0); $('#stageLoader').classList.add('hide'); }
  bildPlanen();
}
function hoeheAnzeigen(h) { $('#hoeheWert').textContent = mmT(h); const o = $('#hoeheAusgabe'); if (o) o.textContent = mmT(h); const r = $('#hoeheSchieber'); if (r && document.activeElement !== r) r.value = h; }
// Höhe fahren: Taste halten (Bühne oder Bedienteil am EL-Tisch), loslassen hält an
async function fahren(richtung, an) {
  if (!M) return;
  if (!an) { Buehne.stopp(); return hoeheUebernehmen(); }
  const [lo, hi] = M.bereich;
  await Buehne.hoeheFahren(richtung === 'hoch' ? hi : lo, { geschwindigkeit: S.s.antrieb === 'el' ? 38 : 120, beiSchritt: hoeheAnzeigen });
  hoeheUebernehmen();
}
function hoeheUebernehmen() { if (!M) return; const h = Math.round(M.hoehe / 5) * 5; if (h !== S.s.hoehe) { S.s = pruefen({ ...S.s, hoehe: h }); adresseSchreiben(); const o = $('#hoeheAusgabe'); if (o) o.textContent = mmT(h); bildPlanen(); } }
function schubKnopf() { const b = $('#schubKnopf'); b.setAttribute('aria-pressed', String(S.schub)); $('span', b).textContent = S.schub ? 'Schubladen schließen' : 'Schubladen öffnen'; }
let bildTimer = 0;
function bildPlanen() {
  if (!Buehne || !($('#zusBild') || $('#anfrageBild'))) return;
  clearTimeout(bildTimer);
  bildTimer = setTimeout(() => { try { S.bild = Buehne.bild(800, 600, { ansichtId: 'perspektive', typ: 'image/jpeg' }); for (const id of ['#zusBild', '#anfrageBild']) { const i = $(id); if (i) i.src = S.bild; } } catch (e) { console.warn(e); } }, 200);
}

/* ---------- 4. Piktogramme (Strichzeichnungen 64 × 52) ---------- */
const P = {
  tisch: (beine = 'manuell', extra = '') => `<svg viewBox="0 0 64 52" aria-hidden="true"><path d="M6 20h52"/>${beine === 'el'
    ? '<path d="M15 21v24M49 21v24M8 46h14M42 46h14M15 31h0"/><rect x="13" y="22" width="4" height="10"/><rect x="47" y="22" width="4" height="10"/>'
    : '<path d="M10 21v25M54 21v25M10 40h44M8 46h4M52 46h4"/>'}${extra}</svg>`,
  aufbau: h => P.tisch('manuell', h === 'ohne' ? '' : `<path d="M8 20V${h === 'hoch' ? 3 : 9}M56 20V${h === 'hoch' ? 3 : 9}M8 ${h === 'hoch' ? 3 : 9}h48"/><rect x="11" y="${h === 'hoch' ? 9 : 11}" width="42" height="7" stroke-dasharray="2 2"/>`),
  blende: v => P.tisch('manuell', `${['links', 'beide'].includes(v) ? '<rect x="7" y="22" width="6" height="10" fill="currentColor" opacity=".35"/>' : ''}${['rechts', 'beide'].includes(v) ? '<rect x="51" y="22" width="6" height="10" fill="currentColor" opacity=".35"/>' : ''}`),
  block: v => P.tisch('manuell', `${['links', 'beide'].includes(v) ? '<rect x="14" y="21" width="12" height="11"/><path d="M14 26.5h12"/>' : ''}${['rechts', 'beide'].includes(v) ? '<rect x="38" y="21" width="12" height="11"/><path d="M38 26.5h12"/>' : ''}`),
  ablage: v => P.tisch('manuell', v === 'kein' ? '' : '<rect x="12" y="36" width="40" height="3" fill="currentColor" opacity=".4"/>'),
  rollwagen: v => `<svg viewBox="0 0 64 52" aria-hidden="true"><path d="M${v === 'links' ? 30 : 4}h${v === 'kein' ? 0 : 0}"/><path d="M${v === 'links' ? 34 : 4} 20h26M${v === 'links' ? 38 : 8} 21v24M${v === 'links' ? 56 : 26} 21v24M${v === 'links' ? 38 : 8} 40h18"/>${v === 'kein' ? '' : `<rect x="${v === 'links' ? 4 : 36}" y="24" width="20" height="18" rx="1"/><path d="M${v === 'links' ? 4 : 36} 33h20"/><circle cx="${v === 'links' ? 8 : 40}" cy="45" r="2"/><circle cx="${v === 'links' ? 20 : 52}" cy="45" r="2"/>`}</svg>`,
  halter: k => ({
    monitor: '<svg viewBox="0 0 32 32"><rect x="5" y="6" width="22" height="14" rx="1"/><path d="M16 20v5M11 26h10"/></svg>',
    monitorTast: '<svg viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="12" rx="1"/><path d="M16 16v3"/><rect x="5" y="21" width="22" height="6" rx="1"/></svg>',
    tablet: '<svg viewBox="0 0 32 32"><rect x="7" y="5" width="18" height="22" rx="2"/><path d="M14 24h4"/></svg>',
    handy: '<svg viewBox="0 0 32 32"><rect x="10" y="4" width="12" height="24" rx="2"/><path d="M15 25h2"/></svg>',
    becherOffen: '<svg viewBox="0 0 32 32"><ellipse cx="16" cy="9" rx="9" ry="3"/><path d="M8 10l3 16h10l3-16"/></svg>',
    becherZu: '<svg viewBox="0 0 32 32"><path d="M7 7h18l-2 20H9z"/><path d="M7 7c0 2 18 2 18 0"/></svg>',
    spreiz: '<svg viewBox="0 0 32 32"><rect x="11" y="8" width="10" height="10"/><path d="M16 18v8M13 26h6"/></svg>',
  })[k],
};

/* ---------- 5. Schritte und Auswahl ---------- */
const SCHRITTE = [
  { id: 'tisch', name: 'Tisch' }, { id: 'unterbau', name: 'Blenden und Unterbau' }, { id: 'aufbau', name: 'Aufbau' },
  { id: 'zubehoer', name: 'Halter und Zubehör' }, { id: 'anordnung', name: 'Anordnung' },
  { id: 'zusammenfassung', name: 'Zusammenfassung' }, { id: 'anfrage', name: 'Anfrage' },
];
const tip = text => `<span class="opt-i" tabindex="0" role="note" aria-label="${esc(text)}">i<span class="opt-tip" role="tooltip">${esc(text)}</span></span>`;
// Auswahlgruppe: Werte als Knöpfe; gesperrte Werte grau mit „i“ und Begründung
function wahl(key, titelText, werte, { bild = false, gewaehlt } = {}) {
  const sp = sperren(S.s), aktuell = key.includes('.') ? S.s.halter[key.split('.')[1]] : S.s[key];
  const knoepfe = werte.map(w => {
    const grund = sp[`${key}:${w.v}`];
    return `<button type="button" role="radio" class="opt${bild ? ' bild' : ''}" data-k="${esc(key)}" data-v="${esc(JSON.stringify(w.v))}" aria-checked="${String(w.v) === String(aktuell)}"${grund ? ' aria-disabled="true"' : ''}>${bild && w.bild ? w.bild : ''}<span>${esc(w.t)}${w.z ? `<span class="zusatz">${esc(w.z)}</span>` : ''}</span>${grund ? tip(grund) : ''}</button>`;
  }).join('');
  const wert = gewaehlt ?? werte.find(w => String(w.v) === String(aktuell))?.t ?? '';
  return `<div class="gruppe"><div class="gruppe-kopf"><h3 id="g-${esc(key)}">${esc(titelText)}</h3><span class="gewaehlt">${esc(wert)}</span></div><div class="optionen" role="radiogroup" aria-labelledby="g-${esc(key)}">${knoepfe}</div></div>`;
}
function farbWahl(key, titelText, liste, { namen = true } = {}) {
  const sp = sperren(S.s), aktuell = S.s[key];
  const knopf = r => {
    const f = FARBEN[r], hell = parseInt(f.hex.slice(1, 3), 16) * 0.299 + parseInt(f.hex.slice(3, 5), 16) * 0.587 + parseInt(f.hex.slice(5, 7), 16) * 0.114 > 150, grund = sp[`${key}:${r}`];
    return `<span class="farbe-l"><button type="button" role="radio" class="farbe${f.metall ? ' metall' : ''}" style="--c:${f.hex};--haken:${hell ? '#1A1A1A' : '#fff'}" data-k="${esc(key)}" data-v="${esc(JSON.stringify(r))}" aria-checked="${r === aktuell}" aria-label="${esc(`${f.name} ${f.ral}`)}"${grund ? ' aria-disabled="true"' : ''}>${grund ? tip(grund) : ''}</button>${namen ? `<small>${esc(f.name)}</small>` : ''}</span>`;
  };
  const f = FARBEN[aktuell];
  return `<div class="gruppe"><div class="gruppe-kopf"><h3>${esc(titelText)}</h3><span class="gewaehlt">${esc(`${f.name} (${f.ral})`)}</span></div><div class="farben mit-namen" role="radiogroup">${liste.map(knopf).join('')}</div></div>`;
}
function blockFarbWahl() {
  const aktuell = S.s.blockFarbe, a = SCHUBLADENBLOCK.farben[aktuell];
  const knoepfe = Object.entries(SCHUBLADENBLOCK.farben).map(([k, f]) => `<span class="farbe-l"><button type="button" role="radio" class="farbe duo" style="--c:${FARBEN[f.korpus].hex};--c2:${FARBEN[f.front].hex};--haken:#fff" data-k="blockFarbe" data-v="${esc(JSON.stringify(k))}" aria-checked="${k === aktuell}" aria-label="Korpus ${FARBEN[f.korpus].name}, Blende ${FARBEN[f.front].name}"></button><small>${esc(FARBEN[f.korpus].name)} / ${esc(FARBEN[f.front].name)}</small></span>`).join('');
  return `<div class="gruppe"><div class="gruppe-kopf"><h3>Farbe Korpus / Blende</h3><span class="gewaehlt">${esc(`${FARBEN[a.korpus].ral} / ${FARBEN[a.front].ral}`)}</span></div><div class="farben mit-namen">${knoepfe}</div></div>`;
}
function mengeZeile(key, name, zusatz, symbol, max, wert, grund) {
  const aus = max === 0;
  return `<div class="menge-zeile${wert ? ' an' : ''}${aus ? ' aus' : ''}">${symbol}<div><b>${esc(name)}${aus && grund ? tip(grund) : ''}</b>${zusatz ? `<small>${esc(zusatz)}</small>` : ''}</div>
    <span class="zaehler" role="group" aria-label="${esc(name)} Anzahl"><button type="button" data-menge="${esc(key)}" data-d="-1" aria-label="weniger"${wert <= 0 ? ' disabled' : ''}>−</button><output>${wert}</output><button type="button" data-menge="${esc(key)}" data-d="1" aria-label="mehr"${wert >= max ? ' disabled' : ''}>+</button></span></div>`;
}
const zahlen = (n, eins, mehr, keine = 'Keine') => [...Array(n + 1).keys()].map(i => ({ v: i, t: i === 0 ? keine : `${i} ${i === 1 ? eins : mehr}` }));

function tischHtml() {
  const s = S.s, [lo, hi] = hoehenBereich(s);
  return vorlagenHtml()
    + wahl('antrieb', 'Höhenverstellung', [
      { v: 'manuell', t: 'Manuell', z: `${ANTRIEBE.manuell.hoehe[s.platte].join('–')} mm · bis 500 kg`, bild: P.tisch('manuell') },
      { v: 'el', t: 'Elektrisch', z: `${ANTRIEBE.el.hoehe[s.platte].join('–')} mm · bis 400 kg`, bild: P.tisch('el') }], { bild: true })
    + wahl('breite', 'Breite × Tiefe', BREITEN.map(b => ({ v: b, t: `${b.toLocaleString('de-DE')} mm`, z: '× 800 mm' })))
    + wahl('platte', 'Arbeitsplatte', Object.entries(PLATTEN).map(([k, p]) => ({ v: k, t: p.name, z: `${p.dicke} mm${k === 'MP' ? ', gerundete Kanten' : ', ABS-Kante'}` })))
    + farbWahl('gestell', 'Gestellfarbe', ['7035', '9006'])
    + `<div class="gruppe"><div class="gruppe-kopf"><h3>Arbeitshöhe</h3><span class="gewaehlt">${s.antrieb === 'el' ? 'per Knopfdruck' : 'Rohr-in-Rohr'}</span></div>
      <div class="schieber"><input type="range" id="hoeheSchieber" min="${lo}" max="${hi}" step="5" value="${s.hoehe}" aria-label="Arbeitshöhe"><output id="hoeheAusgabe">${mmT(s.hoehe)}</output>
      <small>${lo}–${hi} mm. ${s.antrieb === 'el' ? 'Am Tisch: Tasten am Bedienteil vorn links anklicken und halten.' : 'Im 3D-Fenster: Pfeile oben links halten.'}</small></div></div>`;
}
function vorlagenHtml() {
  return `<div class="vorlagen"><div class="gruppe-kopf"><h3>Beispielkonfigurationen von SCHÄFER</h3></div><div class="vorlagen-zeile" style="grid-template-columns:repeat(2,minmax(0,1fr))">${VORLAGEN.map(v => `<button type="button" class="vorlage" data-vorlage="${v.id}"><span class="vorlage-bild">${S.vorschau?.[v.id] ? `<img src="${S.vorschau[v.id]}" alt="">` : ''}</span><b>${esc(v.name)}</b><small>${esc(v.text)}</small></button>`).join('')}</div></div>`;
}
function unterbauHtml() {
  const s = S.s, g = grenzen(s);
  return wahl('seitenblende', 'Seitenblenden', ['keine', 'links', 'rechts', 'beide'].map(v => ({ v, t: v === 'keine' ? 'Keine' : v === 'beide' ? 'Beidseitig' : v[0].toUpperCase() + v.slice(1), bild: P.blende(v) })), { bild: true })
    + (s.seitenblende !== 'keine' ? farbWahl('blendeFarbe', 'Farbe der Seitenblenden', ['7016', '7035', '9006', '5010']) : '')
    + wahl('block', 'Schubladenblock, hängend', ['kein', 'links', 'rechts', 'beide'].map(v => ({ v, t: v === 'kein' ? 'Ohne' : v === 'beide' ? 'Beidseitig' : v[0].toUpperCase() + v.slice(1), bild: P.block(v) })), { bild: true })
    + (s.block !== 'kein' ? blockFarbWahl() + `<div class="gruppe">${mengeZeile('einsatz', 'Sortimentskästen 18x27E H75', 'Einsatzkastenset ABS rot, je Schublade', P.halter('spreiz'), g.einsatz, s.einsatz, '')}</div>` : '')
    + wahl('ablage', 'Ablageboden unten', [{ v: 'kein', t: 'Ohne', bild: P.ablage('kein') }, { v: 'D11', t: 'Melaminharz', z: '25 mm, bis 30 kg', bild: P.ablage('D11') }, { v: 'MP', t: 'Multiplex Buche', z: '30 mm, bis 200 kg', bild: P.ablage('MP') }], { bild: true });
}
function aufbauHtml() {
  const s = S.s;
  return wahl('aufbau', 'Tischaufbau (Aufbauportal)', ['ohne', 'niedrig', 'hoch'].map(v => ({ v, t: v === 'ohne' ? 'Ohne' : PORTALE[v].name.replace('Aufbau ', '').replace(/^./, c => c.toUpperCase()), z: v === 'ohne' ? '' : `H ${PORTALE[v].hoehe} mm`, bild: P.aufbau(v) })), { bild: true })
    + wahl('lochwaende', 'Lochwände 380 mm', zahlen(3, 'Lochwand', 'Lochwände').map(w => ({ ...w, z: w.v ? 'bis 150 kg' : '' })))
    + (s.lochwaende ? farbWahl('lochwandFarbe', 'Farbe der Lochwände', LOCHWAND.farben) : '')
    + wahl('boeden', 'Verstellböden', zahlen(4, 'Boden', 'Böden').map(w => ({ ...w, z: w.v ? 'T 400, bis 30 kg' : '' })))
    + (s.boeden ? farbWahl('bodenFarbe', 'Farbe der Verstellböden', VERSTELLBODEN.farben) : '')
    + wahl('laufschienen', 'Laufschienen mit Zubehörset', zahlen(2, 'Laufschiene', 'Laufschienen'))
    + wahl('energie', `Energieleiste${s.aufbau === 'hoch' ? ` (${ENERGIELEISTE.steckdosen[s.breite]} Steckdosen)` : ''}`, [{ v: false, t: 'Ohne' }, { v: true, t: 'Mit Energieleiste', z: `B ${ENERGIELEISTE.breite[s.breite]} mm, 1 Schalter` }])
    + wahl('lightbar', 'LED-Arbeitsleuchte', [{ v: false, t: 'Ohne' }, { v: true, t: 'LightBar Matrix', z: 'mit Befestigung' }])
    + (s.aufbau === 'ohne' ? '<p class="hinweis-box">Mit Aufbau lassen sich Lochwände, Verstellböden, Laufschienen, Licht, Energie und Halter für Monitor, Tablet und Telefon anbauen.</p>' : '');
}
function zubehoerHtml() {
  const s = S.s, g = grenzen(s), sp = sperren(s);
  return `<div class="gruppe"><div class="gruppe-kopf"><h3>Halter</h3><span class="gewaehlt">${HALTER_IDS.reduce((a, k) => a + s.halter[k], 0) || 'Keine'}</span></div><div class="menge-liste">${HALTER_IDS.map(k => mengeZeile(`halter.${k}`, HALTER[k].name, HALTER[k].zusatz || (HALTER[k].ort === 'beide' ? 'an Aufbau oder Gestell' : 'am Aufbau'), P.halter(k), g.halter[k], s.halter[k], sp[`halter.${k}:1`])).join('')}</div></div>`
    + `<div class="gruppe"><div class="menge-liste">${mengeZeile('spreiz', 'Spreizmutterset 16 Stück', 'für Lochwände, je bis 5 kg', P.halter('spreiz'), 9, s.spreiz)}</div></div>`
    + wahl('rollwagen', 'Rollwagen AST31', ['kein', 'links', 'rechts'].map(v => ({ v, t: v === 'kein' ? 'Ohne' : `${v[0].toUpperCase() + v.slice(1)} daneben`, z: v === 'kein' ? '' : '3 Etagen, bis 240 kg', bild: P.rollwagen(v) })), { bild: true });
}
const auswahlText = id => {
  const s = S.s;
  if (id === 'tisch') return `${ANTRIEBE[s.antrieb].name} · ${s.breite} mm · ${PLATTEN[s.platte].name} · ${FARBEN[s.gestell].name}`;
  if (id === 'unterbau') return [s.seitenblende !== 'keine' ? `Blenden ${s.seitenblende}` : '', s.block !== 'kein' ? `Block ${s.block}` : '', s.ablage !== 'kein' ? 'Ablageboden' : ''].filter(Boolean).join(' · ') || 'Ohne';
  if (id === 'aufbau') return s.aufbau === 'ohne' ? 'Ohne Aufbau' : `${PORTALE[s.aufbau].name} · ${s.lochwaende} LW · ${s.boeden} Böden`;
  if (id === 'zubehoer') { const n = HALTER_IDS.reduce((a, k) => a + s.halter[k], 0); return [n ? `${n} Halter` : '', s.rollwagen !== 'kein' ? 'Rollwagen' : ''].filter(Boolean).join(' · ') || 'Ohne'; }
  if (id === 'anordnung') return s.anordnung ? 'Frei angeordnet' : 'Automatisch';
  return '';
};
function abschnittHtml(sch, i, neu = false) {
  const liste = listeAn();
  const kopf = liste ? `<div class="karte-kopf"><span class="nr">${zwei(i + 1)}</span><h2 id="h-${sch.id}">${esc(sch.name)}</h2><span class="karte-wahl">${esc(auswahlText(sch.id))}</span></div>` : `<div class="abschnitt-kopf"><h2 id="h-${sch.id}">${esc(sch.name)}</h2></div>`;
  const body = { tisch: tischHtml, unterbau: unterbauHtml, aufbau: aufbauHtml, zubehoer: zubehoerHtml, anordnung: anordnungHtml, zusammenfassung: zusammenfassungHtml, anfrage: anfrageHtml }[sch.id]();
  const naechster = SCHRITTE[i + 1];
  const weiter = naechster ? `<div class="weiter"><button class="btn voll" type="button" data-ds="weiter">Weiter: ${esc(naechster.name)} ${ICON.pfeilR}</button></div>` : '';
  return `<section class="abschnitt${liste ? ' karte' : ''}${neu ? ' neu' : ''}" data-schritt="${sch.id}" aria-labelledby="h-${sch.id}">${kopf}${body}${weiter}</section>`;
}
function navHtml() {
  const s = SCHRITTE[S.schritt], n = SCHRITTE.length;
  const segs = SCHRITTE.map((x, i) => `<button type="button" class="ds-seg${i < S.schritt ? ' fertig' : i === S.schritt ? ' an' : ''}" data-geh="${i}" aria-label="${zwei(i + 1)} ${esc(x.name)}"><i></i></button>`).join('');
  return `<div class="ds-row"><button class="ds-arr" type="button" data-ds="zurueck" aria-label="Vorheriger Schritt"${S.schritt === 0 ? ' disabled' : ''}>${ICON.pfeilL}</button>
    <button class="ds-cur" type="button" aria-haspopup="true" aria-expanded="false" id="dsCur"><span class="n">${zwei(S.schritt + 1)} / ${zwei(n)}</span><span class="t">${esc(s.name)}</span>${ICON.runter}</button>
    <button class="ds-arr" type="button" data-ds="weiter" aria-label="Nächster Schritt"${S.schritt === n - 1 ? ' disabled' : ''}>${ICON.pfeilR}</button></div><div class="ds-segs">${segs}</div>`;
}
function zeichnen({ neu = false } = {}) {
  const scroll = window.scrollY, fokus = document.activeElement, fk = fokus?.dataset?.k ? `[data-k="${CSS.escape(fokus.dataset.k)}"][data-v="${CSS.escape(fokus.dataset.v)}"]` : fokus?.dataset?.menge ? `[data-menge="${CSS.escape(fokus.dataset.menge)}"][data-d="${fokus.dataset.d}"]` : null;
  if (listeAn()) { $('#schritte').innerHTML = ''; $('#inhalt').innerHTML = SCHRITTE.map((s, i) => abschnittHtml(s, i)).join(''); }
  else { $('#schritte').innerHTML = navHtml(); $('#inhalt').innerHTML = abschnittHtml(SCHRITTE[S.schritt], S.schritt, neu); }
  const jetzt = SCHRITTE[S.schritt].id;
  for (const [akt, id] of [['zusammenfassung', 'zusammenfassung'], ['anfragen', 'anfrage']]) { const b = $(`.kopf-r [data-akt="${akt}"]`); if (!listeAn() && jetzt === id) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }
  if (fk && !neu) { $(fk)?.focus({ preventScroll: true }); window.scrollTo(0, scroll); }
  anordnungBinden(); bildPlanen();
}
function schrittWechseln(i) {
  S.schritt = Math.max(0, Math.min(SCHRITTE.length - 1, i));
  if (listeAn()) { const el = $(`.abschnitt[data-schritt="${SCHRITTE[S.schritt].id}"]`); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - $('#kopf').offsetHeight - 14, behavior: reduziert() ? 'auto' : 'smooth' }); return; }
  zeichnen({ neu: true });
  const top = Math.max(0, $('#inhalt').getBoundingClientRect().top + window.scrollY - $('#kopf').offsetHeight - $('#schritte').offsetHeight - 8);
  if (window.scrollY > top) window.scrollTo({ top, behavior: reduziert() ? 'auto' : 'smooth' });
  // passende Kameraansicht zum Schritt
  if (Buehne && M) { const id = SCHRITTE[S.schritt].id; if (id === 'anordnung' && S.s.aufbau !== 'ohne') Buehne.ansicht('vorne'); else if (['tisch', 'zusammenfassung', 'anfrage', 'aufbau'].includes(id)) Buehne.ansicht('perspektive'); }
}

/* ---------- 6. Anordnung (frei) ---------- */
function anordnungHtml() {
  const s = S.s, liste = haltertListe(s);
  if (s.aufbau === 'ohne' && !liste.length) return '<p class="hinweis-box">Ohne Tischaufbau und Halter gibt es nichts anzuordnen. Unter „Aufbau“ lassen sich Lochwände, Verstellböden und Energieleiste hinzufügen – deren Höhe, Neigung und Vorschub stellen Sie hier frei ein.</p>';
  const a = anordnung(s), frei = !!s.anordnung, b = portalBereich(s);
  let html = '';
  if (s.aufbau !== 'ohne') {
    html += `<div class="modus-wahl" role="radiogroup" aria-label="Anordnung"><button type="button" class="opt" role="radio" data-anordnung="auto" aria-checked="${!frei}">Automatisch</button><button type="button" class="opt" role="radio" data-anordnung="frei" aria-checked="${frei}">Frei anordnen</button></div>`;
    const zeilen = [];
    a.lw.forEach((y, i) => zeilen.push(`<div class="an-zeile" data-el="lw-${i}"><b>Lochwand ${i + 1}</b>${regler(`lw.${i}`, 'Unterkante', y, b.unten, b.oben - LOCHWAND.hoehe, 38, 'mm', !frei)}</div>`));
    a.boden.forEach((d, i) => zeilen.push(`<div class="an-zeile" data-el="boden-${i}"><b>Verstellboden ${i + 1}</b>${regler(`boden.${i}.y`, 'Höhe', d.y, b.unten + 38, b.oben - 120, 38, 'mm', !frei)}${regler(`boden.${i}.vor`, 'Vorschub', d.vor, VERSTELLBODEN.vorschub[0], VERSTELLBODEN.vorschub[1], 5, 'mm', !frei)}${regler(`boden.${i}.neig`, 'Neigung', d.neig, VERSTELLBODEN.neigung[0], VERSTELLBODEN.neigung[1], 1, '°', !frei)}</div>`));
    if (a.energie != null) zeilen.push(`<div class="an-zeile" data-el="energie"><b>Energieleiste</b>${regler('energie', 'Unterkante', a.energie, b.unten, b.oben - 100, 38, 'mm', !frei)}</div>`);
    const hinweise = anordnungHinweise(s);
    html += `<div class="an-feld"><div class="an-zeichnung">${anordnungSvg()}<small>${frei ? 'Teile in der Zeichnung ziehen – Raster 38 mm' : 'Zum Ziehen „Frei anordnen“ wählen'}</small></div>
      <div class="an-liste">${zeilen.join('') || '<p class="hinweis-box">Am Aufbau hängen noch keine Lochwände, Böden oder Energieleiste.</p>'}${hinweise.map(h => `<p class="hinweis-box warn">${esc(h)}</p>`).join('')}</div></div>`;
  }
  if (liste.length) {
    html += `<div class="gruppe"><div class="gruppe-kopf"><h3>Ort der Halter</h3></div><div class="menge-liste">${liste.map(h => `<div class="menge-zeile an">${P.halter(h.typ)}<div><b>${esc(HALTER[h.typ].name)} ${h.i + 1}</b></div>
      <select class="ort-wahl" data-ort="${h.key}" aria-label="Ort ${esc(HALTER[h.typ].name)} ${h.i + 1}">${orteFuer(s, h.typ).map(o => `<option value="${o}"${o === h.ort ? ' selected' : ''}>${ORTE[o]}</option>`).join('')}</select></div>`).join('')}</div></div>`;
  }
  return html;
}
function regler(pfad, name, wert, min, max, schritt, einheit, gesperrt) {
  return `<label>${esc(name)}<input type="range" data-an="${pfad}" min="${min}" max="${max}" step="${schritt}" value="${wert}"${gesperrt ? ' disabled' : ''}><output>${wert} ${einheit}</output></label>`;
}
function anordnungSvg() {
  const s = S.s, P0 = PORTALE[s.aufbau], a = anordnung(s), B = s.breite, Hp = P0.hoehe, w = B + 240, h = Hp + 160;
  const y = v => Hp + 60 - v;   // mm über Platte → SVG
  const raster = [...Array(Math.floor(Hp / 152)).keys()].map(i => `<path d="M${-B / 2} ${y(i * 152)}H${B / 2}"/>`).join('');
  const zieh = (id, inhalt, frei) => `<g class="${frei ? 'zieh' : ''}" data-zieh="${id}">${inhalt}</g>`;
  const frei = !!s.anordnung, iw = B - 100;
  return `<svg class="an-svg" viewBox="${-w / 2} 0 ${w} ${h}" id="anSvg" aria-label="Vorderansicht des Aufbaus">
    <g class="raster">${raster}</g>
    <rect class="saeule" x="${-B / 2}" y="${y(Hp)}" width="50" height="${Hp + 40}"/><rect class="saeule" x="${B / 2 - 50}" y="${y(Hp)}" width="50" height="${Hp + 40}"/>
    <rect class="riegel" x="${-B / 2}" y="${y(Hp)}" width="${B}" height="50"/><rect class="platte" x="${-B / 2 - 20}" y="${y(0)}" width="${B + 40}" height="40"/>
    ${a.lw.map((yy, i) => zieh(`lw-${i}`, `<rect class="lw f${s.lochwandFarbe}" x="${-iw / 2}" y="${y(yy + 380)}" width="${iw}" height="380"/>`, frei)).join('')}
    ${a.boden.map((d, i) => zieh(`boden-${i}`, `<rect class="boden" x="${-iw / 2}" y="${y(d.y + 120)}" width="${iw}" height="120" rx="6"/>`, frei)).join('')}
    ${a.energie != null ? zieh('energie', `<rect class="energie" x="${-ENERGIELEISTE.breite[B] / 2}" y="${y(a.energie + 100)}" width="${ENERGIELEISTE.breite[B]}" height="100" rx="10"/>`, frei) : ''}
    <text x="${-B / 2 - 30}" y="${y(0) + 30}">0</text><text x="${-B / 2 - 30}" y="${y(Hp) + 40}">${Hp}</text>
  </svg>`;
}
function anordnungAendern(pfad, wert, { rendern = true } = {}) {
  const a = JSON.parse(JSON.stringify(anordnung(S.s)));
  const [teil, i, feld] = pfad.split('.');
  if (teil === 'lw') a.lw[Number(i)] = wert;
  else if (teil === 'boden') a.boden[Number(i)][feld] = wert;
  else if (teil === 'energie') a.energie = wert;
  setze({ anordnung: a }, { verlauf: false, rendern });
  if (!rendern) svgAuffrischen();
}
// nur den Inhalt der Zeichnung tauschen – das <svg> selbst behält den Zeiger beim Ziehen
function svgAuffrischen() {
  const svg = $('#anSvg'); if (!svg) return;
  const t = document.createElement('div'); t.innerHTML = anordnungSvg();
  svg.innerHTML = t.firstElementChild.innerHTML;
  if (zug) $(`[data-zieh="${zug.id}"]`, svg)?.classList.add('an');
  // Regler in der Liste mitführen
  const a = anordnung(S.s);
  const setz = (pfad, v, e) => { const r = $(`[data-an="${pfad}"]`); if (r && r !== document.activeElement) { r.value = v; r.nextElementSibling.textContent = `${v} ${e}`; } };
  a.lw.forEach((y, i) => setz(`lw.${i}`, y, 'mm'));
  a.boden.forEach((b, i) => { setz(`boden.${i}.y`, b.y, 'mm'); setz(`boden.${i}.vor`, b.vor, 'mm'); setz(`boden.${i}.neig`, b.neig, '°'); });
  if (a.energie != null) setz('energie', a.energie, 'mm');
}
let zug = null;
function anordnungBinden() {
  const svg = $('#anSvg'); if (!svg || !S.s.anordnung) return;
  svg.addEventListener('pointerdown', e => {
    const g = e.target.closest('[data-zieh]'); if (!g) return;
    const pt = svg.createSVGPoint(); const lies = ev => { pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()).y; };
    const a = anordnung(S.s), id = g.dataset.zieh, [teil, i] = id.split('-');
    const start = teil === 'lw' ? a.lw[i] : teil === 'boden' ? a.boden[i].y : a.energie;
    zug = { id, teil, i, y0: lies(e), start, lies };
    S.zurueck.push(S.s); S.vor = []; knoepfe();
    svg.setPointerCapture(e.pointerId); g.classList.add('an'); e.preventDefault();
  });
  svg.addEventListener('pointermove', e => {
    if (!zug) return;
    const neu = raster(zug.start - (zug.lies(e) - zug.y0));
    const pfad = zug.teil === 'lw' ? `lw.${zug.i}` : zug.teil === 'boden' ? `boden.${zug.i}.y` : 'energie';
    const a = anordnung(S.s), jetzt = zug.teil === 'lw' ? a.lw[zug.i] : zug.teil === 'boden' ? a.boden[zug.i].y : a.energie;
    if (neu !== jetzt) anordnungAendern(pfad, neu, { rendern: false });
  });
  const ende = () => { if (!zug) return; zug = null; zeichnen(); };
  svg.addEventListener('pointerup', ende); svg.addEventListener('pointercancel', ende);
}

/* ---------- 7. Zusammenfassung ---------- */
function beschreibung() {
  const s = S.s, m = aussenmasse(s), l = stueckliste(s);
  return ['SCHÄFER Betriebseinrichtungen – Arbeitstisch AST31', '', titel(s), `Konfigurationscode: ${code()}`, `Stückzahl: ${s.menge}`,
    `Arbeitshöhe eingestellt: ${s.hoehe} mm (Bereich ${hoehenBereich(s).join('–')} mm)`, `Außenmaße (B × T × H): ca. ${m.breite} × ${m.tiefe} × ${m.hoehe} mm`, '',
    'Stückliste je Tisch:', ...l.map(r => `${r.menge} × ${r.name}${r.sas ? ` – Nr. ${r.sas}` : r.web ? ` – Nr. ${r.web}` : ''}`), '',
    s.anordnung ? `Anordnung am Aufbau (mm über Platte): Lochwände ${anordnung(s).lw.join(', ') || '–'}; Böden ${anordnung(s).boden.map(b => `${b.y} (Vorschub ${b.vor}, Neigung ${b.neig}°)`).join(', ') || '–'}` : '',
    `Konfiguration öffnen: ${link()}`].filter(z => z !== null).join('\r\n');
}
function stuecklisteHtml() {
  const l = stueckliste(S.s), su = summe(S.s), vt = vertrieb();
  const zeilen = l.map(r => `<tr><td class="z">${r.menge}×</td><td>${esc(r.name)}<small>${esc(r.detail)}</small></td><td class="nr">${esc(r.sas || r.web || '–')}${r.sas && r.web && r.sas !== r.web ? `<small>Web ${esc(r.web)}</small>` : ''}</td>${vt ? `<td class="z">${r.preis != null ? euro(r.preis) : 'a. A.'}</td><td class="z">${r.preis != null ? euro(r.preis * r.menge) : '–'}</td>` : ''}</tr>`).join('');
  const fuss = vt ? `<tfoot><tr><td></td><td colspan="2">Summe je Tisch${su.offen ? ` (ohne ${su.offen} Position${su.offen > 1 ? 'en' : ''} auf Anfrage)` : ''}</td><td></td><td class="z">${euro(su.netto / S.s.menge)}</td></tr>${S.s.menge > 1 ? `<tr><td></td><td colspan="2">Summe für ${S.s.menge} Tische</td><td></td><td class="z">${euro(su.netto)}</td></tr>` : ''}</tfoot>` : '';
  return `<table class="stueck"><thead><tr><th class="z">Menge</th><th>Artikel</th><th>Nummer</th>${vt ? '<th class="z">Einzel</th><th class="z">Gesamt</th>' : ''}</tr></thead><tbody>${zeilen}</tbody>${fuss}</table>
    <p class="preis-hinweis">${vt ? esc(PREIS_HINWEIS) : 'Preise auf Anfrage – wir erstellen Ihnen gern ein Angebot.'}</p>`;
}
function zusammenfassungHtml() {
  const s = S.s, m = aussenmasse(s);
  const z = (t, w, schritt) => `<div><dt>${esc(t)}</dt><dd><span>${w}</span><button type="button" data-geh="${schritt}" aria-label="${esc(t)} ändern">Ändern</button></dd></div>`;
  const pkt = r => `<i class="punkt" style="--c:${FARBEN[r].hex}"></i>`;
  const bf = SCHUBLADENBLOCK.farben[s.blockFarbe];
  return `<div class="zus">
    <div class="zus-kopf"><figure><img id="zusBild" alt="Ihr Arbeitstisch" ${S.bild ? `src="${S.bild}"` : ''}></figure><div class="zus-titel"><b>${esc(titel(s))}</b><span>ca. ${m.breite} × ${m.tiefe} × ${m.hoehe} mm (B × T × H)</span></div></div>
    <dl class="zus-liste">
      ${z('Höhenverstellung', `${esc(ANTRIEBE[s.antrieb].lang)} <span class="zus-ral">(${hoehenBereich(s).join('–')} mm)</span>`, 0)}
      ${z('Arbeitsplatte', `${esc(PLATTEN[s.platte].name)} ${PLATTEN[s.platte].dicke} mm`, 0)}
      ${z('Gestell', `${pkt(s.gestell)}${esc(FARBEN[s.gestell].name)} <span class="zus-ral">(${FARBEN[s.gestell].ral})</span>`, 0)}
      ${z('Arbeitshöhe', mmT(s.hoehe), 0)}
      ${z('Seitenblenden', s.seitenblende === 'keine' ? 'Keine' : `${pkt(s.blendeFarbe)}${s.seitenblende === 'beide' ? 'Beidseitig' : esc(s.seitenblende)}`, 1)}
      ${z('Schubladenblock', s.block === 'kein' ? 'Ohne' : `${s.block === 'beide' ? '2 × ' : ''}${esc(FARBEN[bf.korpus].name)} / ${esc(FARBEN[bf.front].name)}${s.einsatz ? `, ${s.einsatz} × Sortimentskästen` : ''}`, 1)}
      ${s.antrieb === 'manuell' ? z('Ablageboden', s.ablage === 'kein' ? 'Ohne' : esc(PLATTEN[s.ablage].name), 1) : ''}
      ${z('Aufbau', s.aufbau === 'ohne' ? 'Ohne' : `${esc(PORTALE[s.aufbau].name)} (H ${PORTALE[s.aufbau].hoehe} mm)`, 2)}
      ${s.aufbau !== 'ohne' ? z('Am Aufbau', [s.lochwaende ? `${s.lochwaende} × Lochwand ${FARBEN[s.lochwandFarbe].name}` : '', s.boeden ? `${s.boeden} × Verstellboden ${FARBEN[s.bodenFarbe].name}` : '', s.laufschienen ? `${s.laufschienen} × Laufschiene` : '', s.energie ? 'Energieleiste' : '', s.lightbar ? 'LED-Leuchte' : ''].filter(Boolean).map(esc).join('<br>') || 'Nichts', 2) : ''}
      ${z('Halter und Zubehör', [...HALTER_IDS.filter(k => s.halter[k]).map(k => `${s.halter[k]} × ${HALTER[k].name}`), s.spreiz ? `${s.spreiz} × Spreizmutterset` : '', s.rollwagen !== 'kein' ? `Rollwagen ${s.rollwagen}` : ''].filter(Boolean).map(esc).join('<br>') || 'Keine', 3)}
      ${s.aufbau !== 'ohne' ? z('Anordnung', s.anordnung ? 'Frei angeordnet' : 'Automatisch', 4) : ''}
    </dl>
    <div class="zus-block"><h3>Stückliste je Tisch</h3>${stuecklisteHtml()}</div>
    <div class="code-feld"><small>Konfigurationscode</small><b id="zusCode">${esc(code())}</b><button class="mini" type="button" data-akt="code-kopieren" aria-label="Konfigurationscode kopieren">${ICON.kopie}</button>
      <p class="code-hinweis">Öffnet diese Ausführung jederzeit wieder – auch unser Vertrieb findet sie damit sofort.</p></div>
  </div>
  <p class="zus-bruecke">Bilder, 3D-Modell und Stückliste finden Sie im 3D-Fenster unter <button type="button" data-akt="downloads">Szene › Herunterladen</button></p>
  <ul class="argumente">${[
    ['Robust und stabil', `${ANTRIEBE[s.antrieb].gestell}, belastbar bis ${ANTRIEBE[s.antrieb].last} kg.`],
    ['Ergonomisch', s.antrieb === 'el' ? 'Arbeitshöhe 725–1150 mm per Knopfdruck – sitzend und stehend arbeiten.' : 'Arbeitshöhe 800–1030 mm passend zur Person einstellen.'],
    ['Ein Baukasten', 'Aufbau, Lochwände, Böden, Laufschienen, Licht, Energie und Halter jederzeit nachrüstbar.'],
  ].map(([t, x]) => `<li>${ICON.haken}<span><b>${esc(t)}</b>${esc(x)}</span></li>`).join('')}</ul>`;
}

/* ---------- 8. Anfrage ---------- */
function anfrageHtml() {
  const s = S.s;
  if (S.gesendet) return `<div class="af-danke"><span class="haken">${ICON.haken}</span><h3 tabindex="-1">Vielen Dank – Ihre Anfrage ist vorbereitet</h3>
    <p>Ihr E-Mail-Programm hat eine Nachricht an <b>${esc(ANFRAGE_AN)}</b> geöffnet. Bitte dort absenden. Falls sich nichts geöffnet hat, kopieren Sie den Text und senden Sie ihn an diese Adresse – oder rufen Sie uns an: +49 2741 283-770.</p>
    <dl class="af-beleg"><div><dt>Konfigurationscode</dt><dd>${esc(code())}</dd></div><div><dt>Ausführung</dt><dd>${esc(titel(s))}</dd></div><div><dt>Stückzahl</dt><dd>${s.menge}</dd></div></dl>
    <div class="knoepfe" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn rand" type="button" data-akt="text-kopieren">Text kopieren</button><button class="btn rand" type="button" data-laden="csv">Stückliste (CSV)</button><button class="btn leise" type="button" data-akt="neu-anfrage">Weitere Anfrage</button></div></div>`;
  const f = S.formular || {};
  const feld = (id, label, typ = 'text', pflicht = false, ganz = false, extra = '') => `<div class="feld${ganz ? ' ganz' : ''}"><label for="f-${id}">${esc(label)}${pflicht ? '' : ' <small>optional</small>'}</label><input id="f-${id}" name="${id}" type="${typ}" value="${esc(f[id] || '')}"${pflicht ? ' required' : ''}${extra}><span class="fehler" id="e-${id}"></span></div>`;
  return `<form class="af" id="anfrage" novalidate>
    <div class="af-konf"><figure><img id="anfrageBild" alt="" ${S.bild ? `src="${S.bild}"` : ''}></figure><div><b>${esc(titel(s))}</b><p>${esc(auswahlText('aufbau'))} · ${esc(auswahlText('unterbau'))}</p><p class="af-code">Konfigurationscode <b>${esc(code())}</b></p></div></div>
    <ol class="af-ablauf"><li><b>Anfrage senden</b>Unverbindlich, mit Ihrer Konfiguration und Stückliste.</li><li><b>Beratung</b>Wir prüfen Ausführung und Lieferzeit und melden uns.</li><li><b>Angebot</b>Sie erhalten ein Angebot zu Ihrer Stückzahl.</li></ol>
    <div class="af-teil">Stückzahl</div>
    <div class="stepper"><button type="button" data-st="-1" aria-label="weniger">−</button><input id="f-menge" name="menge" type="number" min="1" max="99" value="${s.menge}" inputmode="numeric" aria-label="Stückzahl"><button type="button" data-st="1" aria-label="mehr">+</button></div>
    <div class="af-teil">Ihre Angaben</div>
    <div class="felder">${feld('name', 'Name', 'text', true)}${feld('firma', 'Firma')}${feld('email', 'E-Mail', 'email', true)}${feld('telefon', 'Telefon', 'tel')}${feld('ort', 'PLZ und Ort', 'text', false, true)}
      <div class="feld ganz"><label for="f-nachricht">Nachricht <small>optional</small></label><textarea id="f-nachricht" name="nachricht" placeholder="z. B. Liefertermin, Anzahl Arbeitsplätze, Sonderwünsche">${esc(f.nachricht || '')}</textarea></div></div>
    <input class="honig" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label class="zustimmung"><input type="checkbox" name="zustimmung" id="f-zustimmung"${f.zustimmung ? ' checked' : ''}><span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung der Anfrage verwendet (<a href="https://www.schaefer-betriebseinrichtungen.com/de/datenschutz/" target="_blank" rel="noopener">Datenschutz</a>).</span><span class="fehler" id="e-zustimmung"></span></label>
    <div class="senden"><button class="btn voll gross breit" type="submit">Unverbindlich anfragen</button><small>Öffnet Ihr E-Mail-Programm mit der fertigen Anfrage an ${esc(ANFRAGE_AN)}.</small></div>
  </form>`;
}
function formularLesen() { const fd = new FormData($('#anfrage')); S.formular = Object.fromEntries(fd); S.formular.zustimmung = fd.has('zustimmung'); return S.formular; }
function senden(e) {
  e.preventDefault();
  const f = formularLesen(); let ok = true;
  const fehler = (id, t) => { $(`#e-${id}`).textContent = t; $(`#f-${id}`)?.setAttribute('aria-invalid', t ? 'true' : 'false'); if (t) ok = false; };
  fehler('name', f.name?.trim() ? '' : 'Bitte Ihren Namen angeben.');
  fehler('email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email || '') ? '' : 'Bitte eine gültige E-Mail-Adresse angeben.');
  fehler('zustimmung', f.zustimmung ? '' : 'Bitte zustimmen, damit wir antworten können.');
  if (f.website) return;
  if (!ok) { $('[aria-invalid="true"]')?.focus(); return; }
  setze({ menge: Number(f.menge) || 1 }, { verlauf: false, bauen: false });
  const text = [beschreibung(), '', 'Kontakt:', `${f.name}${f.firma ? `, ${f.firma}` : ''}`, f.email, f.telefon, f.ort, '', f.nachricht ? `Nachricht: ${f.nachricht}` : ''].filter(x => x !== undefined && x !== '').join('\r\n');
  S.anfrageText = text;
  location.href = `mailto:${ANFRAGE_AN}?subject=${encodeURIComponent(`Anfrage Arbeitstisch AST31 – ${code()}`)}&body=${encodeURIComponent(text.length > 1800 ? `${text.slice(0, 1700)}\r\n…\r\nVollständig: ${link()}` : text)}`;
  S.gesendet = true; zeichnen(); $('.af-danke h3')?.focus();
}

/* ---------- 9. Leiste, Dialoge, Downloads ---------- */
function dialog(html, onSubmit) {
  const d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = `<form method="dialog">${html}</form>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.querySelector('form').addEventListener('submit', e => { if (onSubmit && e.submitter?.value !== 'abbrechen') { if (onSubmit(d) === false) e.preventDefault(); } });
  return d;
}
async function kopieren(text, meldung) { try { await navigator.clipboard.writeText(text); toast(meldung); } catch { dialog(`<h2>Zum Kopieren</h2><textarea class="eingabe" rows="5" readonly>${esc(text)}</textarea><div class="knoepfe"><button class="btn voll" value="ok">Fertig</button></div>`); } }
async function teilen() { const url = link(); if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: titel(S.s), url }); return; } catch { /* abgebrochen */ } } kopieren(url, 'Link zur Konfiguration kopiert'); }
function codeDialog() {
  dialog(`<h2>Konfiguration öffnen</h2><p>Konfigurationscode eingeben, z. B. aus einer E-Mail oder Zusammenfassung.</p><input class="eingabe" name="code" placeholder="AST31-…" autocomplete="off" spellcheck="false"><p class="fehler" id="codeFehler"></p><div class="knoepfe"><button class="btn rand" value="abbrechen" formnovalidate>Abbrechen</button><button class="btn voll" value="ok">Öffnen</button></div>`, d => {
    const s = codeLesen(d.querySelector('[name="code"]').value);
    if (!s) { d.querySelector('#codeFehler').textContent = 'Dieser Code ist nicht gültig.'; return false; }
    setze(s); toast('Konfiguration geöffnet'); return true;
  });
}
const MERK = 'ast31-merkliste';
const merkliste = () => { try { return JSON.parse(LS.get(MERK) || '[]'); } catch { return []; } };
function merkZahl() { const n = merkliste().length, z = $('.merk-knopf .zahl'); z.hidden = !n; z.textContent = n; }
function merken() {
  const l = merkliste().filter(x => x.code !== code());
  let bild = ''; try { if (Buehne) bild = Buehne.bild(160, 120, { ansichtId: 'perspektive', typ: 'image/jpeg' }); } catch { /* ohne Bild */ }
  l.unshift({ code: code(), titel: titel(S.s), text: `${auswahlText('aufbau')} · ${auswahlText('zubehoer')}`, bild, zeit: Date.now() });
  LS.set(MERK, JSON.stringify(l.slice(0, 12))); merkZahl(); toast('Ausführung gemerkt');
}
function merklisteDialog() {
  const l = merkliste();
  const d = dialog(`<h2>Gemerkte Ausführungen</h2>${l.length ? `<div class="merk">${l.map((x, i) => `<div class="merk-zeile"><button type="button" data-oeffnen="${i}">${x.bild ? `<img src="${x.bild}" alt="">` : '<i></i>'}<span><b>${esc(x.titel)}</b><small>${esc(x.text)}</small></span></button><button type="button" class="merk-weg" data-weg="${i}" aria-label="Entfernen">${ICON.x}</button></div>`).join('')}</div>` : '<p>Noch nichts gemerkt. Mit „Merken“ legen Sie die aktuelle Ausführung hier ab.</p>'}<div class="knoepfe"><button class="btn voll" value="ok">Schließen</button></div>`);
  d.addEventListener('click', e => {
    const o = e.target.closest('[data-oeffnen]'), w = e.target.closest('[data-weg]');
    if (o) { const s = codeLesen(l[o.dataset.oeffnen].code); if (s) setze(s); d.close(); }
    if (w) { l.splice(Number(w.dataset.weg), 1); LS.set(MERK, JSON.stringify(l)); merkZahl(); d.close(); merklisteDialog(); }
  });
}
function csv() {
  const l = stueckliste(S.s), z = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const zeilen = [['Menge', 'Artikel', 'Beschreibung', 'Nummer (SAS)', 'Nummer (Web)', 'Einzelpreis EUR'].map(z).join(';'), ...l.map(r => [r.menge, r.name, r.detail, r.sas, r.web, r.preis != null ? r.preis.toFixed(2).replace('.', ',') : ''].map(z).join(';')), '', z(`Konfigurationscode ${code()}`), z(`Stückzahl ${S.s.menge}`)];
  speichern(new Blob(['﻿' + zeilen.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `AST31-Stueckliste-${code().slice(6, 15)}.csv`);
}
const dateiname = ext => `AST31-${S.s.antrieb === 'el' ? 'EL-' : ''}${S.s.breite}-${code().slice(6, 15)}${ext}`;
async function laden(art) {
  try {
    if (art === 'bild') speichern(await dataUrlBlob(Buehne.bild(1920, 1440)), dateiname('.png'));
    else if (art === 'bild4k') speichern(await dataUrlBlob(Buehne.bild(3840, 2880)), dateiname('-4K.png'));
    else if (art === 'ansichten') { for (const id of Object.keys(Buehne.ANSICHTEN)) speichern(await dataUrlBlob(Buehne.bild(1600, 1200, { ansichtId: id })), dateiname(`-${id}.png`)); }
    else if (art === 'glb') speichern(await Buehne.glb(), dateiname('.glb'));
    else if (art === 'csv') csv();
    else if (art === 'drucken') { schrittWechseln(SCHRITTE.findIndex(x => x.id === 'zusammenfassung')); setTimeout(() => print(), 400); }
    toast('Download gestartet');
  } catch (e) { console.error(e); toast('Download nicht möglich', 'fehler'); }
}
let szeneTab = 'darstellung';
function szeneZeichnen() {
  const seg = (k, werte, aktuell) => `<div class="seg" style="--n:${werte.length};--i:${Math.max(0, werte.findIndex(([v]) => v === aktuell))}"><i></i>${werte.map(([v, t]) => `<button type="button" data-${k}="${v}" aria-pressed="${v === aktuell}">${t}</button>`).join('')}</div>`;
  const schalter = (k, t, an) => `<button type="button" class="schalter" role="switch" data-${k} aria-checked="${an}"><span>${t}</span><i></i></button>`;
  const h = HINTERGRUENDE.find(x => x.k === Buehne.hintergrund);
  const inhalt = szeneTab === 'laden'
    ? `<div class="ll">${[['bild', ICON.bild, 'Bild', 'PNG, 1920 × 1440'], ['bild4k', ICON.bild, 'Bild in 4K', 'PNG, 3840 × 2880'], ['ansichten', ICON.bild, 'Alle Ansichten', 'Perspektive, vorne, Seite, oben'], ['glb', ICON.wuerfel, '3D-Modell', 'GLB für CAD-Viewer, Blender, AR'], ['csv', ICON.liste, 'Stückliste', 'CSV für Excel'], ['drucken', ICON.drucker, 'Drucken', 'Zusammenfassung mit Stückliste']].map(([k, ic, t, u]) => `<button type="button" data-laden="${k}">${ic}<span><b>${t}</b><small>${u}</small></span></button>`).join('')}</div>`
    : `<div class="sz-gruppe"><div class="sz-l"><span>Hintergrund</span><b>${esc(h.t)}</b></div><div class="sz-bgs">${HINTERGRUENDE.map(x => `<button type="button" class="sz-bg" data-bg="${x.k}" aria-pressed="${x.k === Buehne.hintergrund}" aria-label="${x.t}" title="${x.t}"><i style="background:${x.bg}"></i></button>`).join('')}</div></div>
      ${schalter('masse', 'Bemaßung', Buehne.bemassung)}${schalter('deko', 'Beispielbestückung', S.deko)}${S.s.lightbar ? schalter('licht', 'LED-Leuchte eingeschaltet', S.licht) : ''}
      <div class="sz-zeile"><span>Qualität</span>${seg('q', Object.entries(QUALITAET), Buehne.qualitaet)}</div>`;
  $('#szene').innerHTML = `<div class="sz-kopf">${seg('tab', [['darstellung', 'Darstellung'], ['laden', 'Herunterladen']], szeneTab)}<button type="button" class="sz-zu" data-szene-zu aria-label="Schließen">${ICON.x}</button></div><div class="sz-inhalt">${inhalt}</div>`;
}
function szeneOffen(an) { const el = $('#szene'), auf = an ?? el.hidden; el.hidden = !auf; $('#szeneKnopf').setAttribute('aria-expanded', String(auf)); if (auf) szeneZeichnen(); }
function ansichtSetzen(a) { document.documentElement.dataset.design = a; LS.set('ast31-ansicht', a); zeichnen(); }
function modusSetzen(m) { document.documentElement.dataset.modus = m; LS.set('ast31-modus', m); zeichnen(); }
function vorlageLaden(id) { const v = VORLAGEN.find(x => x.id === id); if (!v) return; setze({ ...grundzustand(), ...v.s, hoehe: S.s.hoehe }); toast(`Vorlage „${v.name}“ geladen`); Buehne?.ansicht('perspektive'); }
async function vorschauenErzeugen() {
  // Bilder der Beispielkonfigurationen einmal im Hintergrund rechnen
  S.vorschau = {};
  for (const v of VORLAGEN) {
    await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 400 }));
    const m = modellBauen(pruefen({ ...grundzustand(), ...v.s }), { deko: true });
    Buehne.setModell(m);
    S.vorschau[v.id] = Buehne.bild(400, 300, { ansichtId: 'perspektive', typ: 'image/jpeg' });
    Buehne.setModell(M);   // sofort zurück – der Nutzer sieht die Vorlage nie
  }
  const z = $('.vorlagen'); if (z) z.outerHTML = vorlagenHtml();
}

function bedienungBinden() {
  document.addEventListener('click', e => {
    const t = e.target.closest('button, [data-geh]'); if (!t) return;
    if (t.matches('[aria-disabled="true"]')) return;
    if (t.dataset.k) { const k = t.dataset.k, v = JSON.parse(t.dataset.v); if (k.startsWith('halter.')) setze({ halter: { ...S.s.halter, [k.slice(7)]: v } }); else setze({ [k]: v }); return; }
    if (t.dataset.menge) { const k = t.dataset.menge, d = Number(t.dataset.d); if (k.startsWith('halter.')) { const h = k.slice(7); setze({ halter: { ...S.s.halter, [h]: S.s.halter[h] + d } }); } else setze({ [k]: S.s[k] + d }); return; }
    if (t.dataset.vorlage) { vorlageLaden(t.dataset.vorlage); return; }
    if (t.dataset.geh !== undefined) { schrittWechseln(Number(t.dataset.geh)); $('.ds-liste')?.remove(); return; }
    if (t.dataset.ds) { schrittWechseln(S.schritt + (t.dataset.ds === 'weiter' ? 1 : -1)); return; }
    if (t.id === 'dsCur') { const offen = $('.ds-liste'); if (offen) { offen.remove(); t.setAttribute('aria-expanded', 'false'); return; } t.setAttribute('aria-expanded', 'true'); t.insertAdjacentHTML('afterend', `<div class="ds-liste">${SCHRITTE.map((x, i) => `<button type="button" data-geh="${i}"${i === S.schritt ? ' aria-current="step"' : ''}><span class="n">${zwei(i + 1)}</span><span>${esc(x.name)}</span><span class="w">${esc(auswahlText(x.id))}</span></button>`).join('')}</div>`); return; }
    if (t.dataset.anordnung) { setze({ anordnung: t.dataset.anordnung === 'frei' ? autoAnordnung(S.s) : null }); if (t.dataset.anordnung === 'frei') Buehne?.ansicht('vorne'); return; }
    if (t.dataset.st) { const i = $('#f-menge'); i.value = Math.max(1, Math.min(99, Number(i.value) + Number(t.dataset.st))); return; }
    if (t.dataset.laden) { laden(t.dataset.laden); return; }
    if (t.dataset.ansicht) { ansichtSetzen(t.dataset.ansicht); return; }
    if (t.dataset.modus) { modusSetzen(t.dataset.modus); return; }
    if (t.dataset.zeige) { Buehne.ansicht(t.dataset.zeige); return; }
    // Szene
    if (t.hasAttribute('data-szene-zu')) { szeneOffen(false); return; }
    if (t.dataset.tab) { szeneTab = t.dataset.tab; szeneZeichnen(); return; }
    if (t.dataset.bg) { Buehne.setHintergrund(t.dataset.bg); LS.set('ast31-bg', t.dataset.bg); szeneZeichnen(); return; }
    if (t.dataset.q) { Buehne.setQualitaet(t.dataset.q); LS.set('ast31-q', t.dataset.q); szeneZeichnen(); return; }
    if (t.hasAttribute('data-masse')) { Buehne.setBemassung(!Buehne.bemassung); szeneZeichnen(); return; }
    if (t.hasAttribute('data-deko')) { S.deko = !S.deko; LS.set('ast31-deko', S.deko ? '1' : '0'); bauen(); szeneZeichnen(); return; }
    if (t.hasAttribute('data-licht')) { S.licht = !S.licht; Buehne.lichtAn(S.licht); szeneZeichnen(); return; }
    const akt = t.dataset.akt;
    if (!akt) return;
    if (akt === 'zusammenfassung') schrittWechseln(SCHRITTE.findIndex(x => x.id === 'zusammenfassung'));
    else if (akt === 'anfragen') schrittWechseln(SCHRITTE.findIndex(x => x.id === 'anfrage'));
    else if (akt === 'rueck') rueck();
    else if (akt === 'vor') wieder();
    else if (akt === 'neu') { setze(grundzustand()); S.schritt = 0; zeichnen(); Buehne?.ansicht('perspektive'); toast('Grundausführung geladen'); }
    else if (akt === 'teilen') teilen();
    else if (akt === 'code') codeDialog();
    else if (akt === 'merken') merken();
    else if (akt === 'merkliste') merklisteDialog();
    else if (akt === 'code-kopieren') kopieren(code(), 'Konfigurationscode kopiert');
    else if (akt === 'downloads') { szeneTab = 'laden'; szeneOffen(true); }
    else if (akt === 'text-kopieren') kopieren(S.anfrageText || beschreibung(), 'Anfragetext kopiert');
    else if (akt === 'neu-anfrage') { S.gesendet = false; zeichnen(); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'hoeheSchieber') { const h = Number(t.value); M?.setHoehe(h); Buehne?.masseZeichnen(); Buehne?.zeichnen(); hoeheAnzeigen(h); }
    if (t.dataset.an) { t.nextElementSibling.textContent = `${t.value} ${t.dataset.an.endsWith('neig') ? '°' : 'mm'}`; anordnungAendern(t.dataset.an, Number(t.value), { rendern: false }); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'hoeheSchieber') hoeheUebernehmen();
    if (t.dataset.an) zeichnen();   // nach dem Loslassen: Hinweise und Werte neu (Lochwände schieben sich ggf. nach oben)
    if (t.dataset.ort) setze({ orte: { ...S.s.orte, [t.dataset.ort]: t.value } });
  });
  document.addEventListener('submit', e => { if (e.target.id === 'anfrage') senden(e); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { szeneOffen(false); $('.ds-liste')?.remove(); } });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#szene, #szeneKnopf')) szeneOffen(false); if (!e.target.closest('.ds-liste, #dsCur')) $('.ds-liste')?.remove(); });
  // 3D-Fenster
  $('#szeneKnopf').addEventListener('click', () => szeneOffen());
  $('#schubKnopf').addEventListener('click', () => { if (!Buehne) return; S.schub = !S.schub; Buehne.schubladen(S.schub); schubKnopf(); if (S.schub) Buehne.ansicht('perspektive'); });
  $('#vollbild').addEventListener('click', () => { const w = $('#stageWrap'); if (document.fullscreenElement) document.exitFullscreen(); else w.requestFullscreen?.().catch(() => w.classList.toggle('stage-full')); });
  for (const b of $$('#hoeheCtl [data-hoehe]')) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('an'); b.setPointerCapture(e.pointerId); fahren(b.dataset.hoehe, true); });
    const los = () => { if (!b.classList.contains('an')) return; b.classList.remove('an'); fahren(b.dataset.hoehe, false); };
    b.addEventListener('pointerup', los); b.addEventListener('pointercancel', los);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const h = S.s.hoehe + (b.dataset.hoehe === 'hoch' ? 10 : -10); M?.setHoehe(h); hoeheAnzeigen(M.hoehe); hoeheUebernehmen(); Buehne.zeichnen(); } });
  }
  $('#ansichten').innerHTML = Object.entries({ perspektive: 'Perspektive', vorne: 'Vorne', seite: 'Seite', oben: 'Oben' }).map(([k, t]) => `<button class="pt" type="button" data-zeige="${k}" title="${t}">${ICON[k]}<span>${t}</span></button>`).join('');
}

/* ---------- 10. Start ---------- */
function webglDa() { try { const c = document.createElement('canvas'); return !!c.getContext?.('webgl2'); } catch { return false; } }
function start() {
  const a = LS.get('ast31-ansicht'); if (a) document.documentElement.dataset.design = a;
  const m = LS.get('ast31-modus'); if (m) document.documentElement.dataset.modus = m;
  adresseLesen(); adresseSchreiben();
  bedienungBinden(); merkZahl(); knoepfe();
  zeichnen();
  if (!webglDa()) { $('#fehlerSeite').hidden = false; return; }
  try {
    Buehne = createBuehne($('#stage'), $('#stageLabels'));
    const q = LS.get('ast31-q'); if (q && QUALITAET[q]) Buehne.setQualitaet(q);
    const bg = LS.get('ast31-bg'); if (bg) Buehne.setHintergrund(bg);
    Buehne.aufTaste((richtung, an) => fahren(richtung, an));
    bauen();
    setTimeout(() => vorschauenErzeugen().catch(e => console.warn('Vorschau', e)), 900);
  } catch (e) { console.error(e); $('#fehlerText').textContent = `Die 3D-Ansicht konnte nicht starten (${e.message}).`; $('#fehlerSeite').hidden = false; }
}
start();
window.AST31 = { get zustand() { return S.s; }, setze, code, stueckliste: () => stueckliste(S.s) };
