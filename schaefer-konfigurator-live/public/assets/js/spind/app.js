/* =====================================================================
   Kleiderspind BA26 – schlanker Einzelprodukt-Konfigurator (Startseite)
   ---------------------------------------------------------------------
   Produktdaten (Merkmale, Werte, Regeln, Nummernkreis) kommen aus dem veröffentlichten Produkt „kleiderspind-ba26“
   (/api/produkt) – Namen und Farben pflegt der Mitarbeiterbereich. Regeln prüft dieselbe Engine wie der Server
   (/shared/engine.js); die 3D-Ansicht setzt bausatz.js aus echten CAD-Teilen zusammen, angezeigt von der gemeinsamen
   Bühne (product-stage.js). Die Anfrage geht über /api/anfrage: Vorgang im Mitarbeiterbereich, E-Mail an den Vertrieb
   und Eingangsbestätigung an den Kunden.
   Zwei Ansichten derselben Inhalte: „Schritt für Schritt“ (Standard) und „Alles untereinander“ – Umschalter im Fuß.
   Inhalt
     1. Grundlagen (Hilfen, Texte, Piktogramme)  2. Zustand und Adresse  3. 3D-Bühne  4. Schritte und Auswahl
     5. Zusammenfassung und Anfrage  6. Leiste, Dialoge, Ansicht  7. Start
   ===================================================================== */
import * as THREE from 'three';
import { createProductStage } from '/assets/js/product-stage.js';
import { initKit, defineMaterials as kitMaterials } from '/assets/js/kit.js';
import { evaluate, charById, valueOf, nameOf } from '/shared/engine.js';
import { COLORS } from '/shared/surface-library.js';
import { bausatzLaden, aufbauen } from './bausatz.js';

/* ---------- 1. Grundlagen ---------- */
const PRODUKT = 'kleiderspind-ba26';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduziert = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICON = {
  pfeilL: '<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M29 6H1M6 1 1 6l5 5"/></svg>',
  pfeilR: '<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M1 6h28M24 1l5 5-5 5"/></svg>',
  runter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
  haken: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  kopie: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
};
// Einleitung je Schritt: was hier entschieden wird – ohne Kennwerte
const LEAD = {
  masse: 'Legen Sie fest, wie viele Abteile Ihr Spind hat, wie breit sie sind und ob jedes Abteil eine durchgehende Tür oder zwei Fächer übereinander bekommt.',
  ausstattung: 'Wählen Sie, worauf der Spind steht – direkt auf dem Boden, auf Füßen, auf einem Sockel oder mit angebauter Sitzbank.',
  farbe: 'Gehäuse und Türen werden pulverbeschichtet. Kombinieren Sie die Farben nach Ihrem Firmen- oder Raumkonzept.',
  zusammenfassung: 'Prüfen Sie Ihre Auswahl. Mit der Anfrage erhalten Sie ein unverbindliches Angebot von unserem Vertrieb.',
};
// Zusatz unter dem Wert (verständlich, ohne Zahlenkolonnen)
const ZUSATZ = { durchgehend: 'eine Tür je Abteil', halb: 'zwei Fächer übereinander', bodenstehend: 'direkt auf dem Boden', fuesse: 'auf Stellfüßen', sockel: 'geschlossener Sockel', sitzbank: 'Sitzbank mit Buchenlatten' };
// Piktogramme der Auswahl: schlichte Strichzeichnungen des Spinds
function piktogramm(cid, vid, def, werte) {
  const n = cid === 'anzahl-abteile' ? Number(vid) : Number(werte['anzahl-abteile']) || 3;
  const breit = cid === 'abteilbreite' ? vid === '400' : werte.abteilbreite === '400';
  const halb = cid === 'fachhoehe' ? vid === 'halb' : werte.fachhoehe === 'halb';
  const unter = cid === 'unterbau' ? vid : 'bodenstehend';
  const w = (breit ? 13 : 10) * n, x0 = 32 - w / 2, hoch = 36;
  const sockel = { bodenstehend: 0, fuesse: 5, sockel: 5, sitzbank: 9 }[unter] || 0;
  const y0 = 46 - sockel - hoch;
  let p = `<rect x="${x0}" y="${y0}" width="${w}" height="${hoch}" rx="1"/>`;
  for (let i = 1; i < n; i++) p += `<path d="M${x0 + i * w / n} ${y0}v${hoch}"/>`;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * w / n;
    if (halb) p += `<path d="M${x0 + i * w / n} ${y0 + hoch / 2}h${w / n}"/><path d="M${cx - 1.5} ${y0 + hoch * 0.25}h3M${cx - 1.5} ${y0 + hoch * 0.75}h3" stroke-width="1.6"/>`;
    else p += `<path d="M${cx - 1.5} ${y0 + hoch / 2}h3" stroke-width="1.6"/>`;
  }
  if (unter === 'fuesse') for (const x of [x0 + 1.5, x0 + w - 1.5]) p += `<path d="M${x} ${46 - sockel}v${sockel}"/>`;
  if (unter === 'sockel') p += `<rect x="${x0 + 1}" y="${46 - sockel}" width="${w - 2}" height="${sockel}"/>`;
  if (unter === 'sitzbank') p += `<path d="M${x0 - 3} ${46 - sockel + 2}h${w + 6}M${x0} ${46 - sockel + 2}v${sockel - 2}M${x0 + w} ${46 - sockel + 2}v${sockel - 2}"/>`;
  p += `<path d="M6 46.5h52" stroke="currentColor" stroke-opacity=".35"/>`;
  return `<svg viewBox="0 0 64 52" aria-hidden="true">${p}</svg>`;
}
const istFarbe = ch => (ch.values || []).length > 0 && (ch.values || []).every(v => COLORS[String(v.id)]);
const mitPiktogramm = ch => ['anzahl-abteile', 'abteilbreite', 'fachhoehe', 'unterbau'].includes(ch.id);
function toast(text, art = '') {
  const t = document.createElement('div'); t.className = 'toast ' + art; t.innerHTML = (art === 'fehler' ? ICON.info : ICON.haken) + `<span>${esc(text)}</span>`;
  $('#toasts').append(t); setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, art === 'fehler' ? 6000 : 3200);
}
async function api(url, opt = {}) {
  const r = await fetch(url, { method: opt.method || 'GET', credentials: 'same-origin', headers: { 'Accept': 'application/json', ...(opt.body ? { 'Content-Type': 'application/json', 'X-SKP': '1' } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined });
  let d = {}; try { d = await r.json(); } catch { /* keine Daten */ }
  if (!r.ok) { const e = new Error(d.fehler || 'Die Anfrage ist fehlgeschlagen.'); e.hinweis = d.hinweis || ''; e.code = d.code || ''; e.status = r.status; throw e; }
  return d;
}

/* ---------- 2. Zustand und Adresse ---------- */
const S = { def: null, werte: {}, ev: null, schritt: 0, schritte: [], tueren: false, bausatz: null, gesendet: null, bild: '' };
function auswerten(eingabe, pinned) {
  const ev = evaluate(S.def, eingabe, pinned ? { pinned } : {});
  S.ev = ev; S.werte = { ...ev.values };
  return ev;
}
function adresseSchreiben() {
  const q = new URLSearchParams(location.search);
  for (const ch of S.def.characteristics) q.set(ch.id, S.werte[ch.id]);
  q.delete('code');
  history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
}
function adresseLesen() {
  const q = new URLSearchParams(location.search), out = {};
  for (const ch of S.def.characteristics) if (q.has(ch.id)) out[ch.id] = q.get(ch.id);
  return out;
}
const titelText = () => {
  const n = S.werte['anzahl-abteile'], b = S.werte.abteilbreite;
  return `Kleiderspind BA26 · ${n} Abteile à ${b} mm`;
};
// Werte für den 3D-Aufbau (Merkmal-IDs des Produkts → Bausatz)
const aufbauWerte = () => ({
  breite: S.werte.abteilbreite === '400' ? 400 : 300,
  anzahl: Math.min(4, Math.max(2, Number(S.werte['anzahl-abteile']) || 3)),
  unterbau: ['bodenstehend', 'fuesse', 'sockel', 'sitzbank'].includes(S.werte.unterbau) ? S.werte.unterbau : 'bodenstehend',
  fach: S.werte.fachhoehe === 'halb' ? 'halb' : 'durchgehend',
  gehaeuse: S.werte.gehaeusefarbe || '7035', tuer: S.werte.tuerfarbe || '7035',
});

/* ---------- 3. 3D-Bühne ---------- */
const GFX = (() => {
  const M = {}; let aniso = 8;
  return {
    quality: { level: 'high' }, M,
    init(r) { aniso = r.capabilities.getMaxAnisotropy(); initKit(r); kitMaterials(); },
    defineMaterials() {
      M.dimLine = new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
      M.dimMesh = new THREE.MeshBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
      M.swing = new THREE.MeshBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide });
      M.swingLine = new THREE.LineDashedMaterial({ color: '#009FE3', dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0.8 });
    },
    maxAniso: () => aniso, canvasTex: () => null, clearCache() {},
  };
})();
const APP = { motionUntil: 0, lastInput: 0 };
let Stage = null, bauNr = 0, ersterAufbau = true;
const ANSICHTEN = [['hero', 'Perspektive'], ['front', 'Front'], ['open', 'Innenraum'], ['side', 'Seite']];
let ansicht = 'hero';
async function neuAufbauen() {
  if (!Stage || !S.bausatz) return;
  const nr = ++bauNr;
  let gruppe;
  try { gruppe = aufbauen(S.bausatz, aufbauWerte()); }
  catch (e) { console.error(e); toast('Diese Ausführung kann nicht dargestellt werden.', 'fehler'); return; }
  await Stage.prepare(gruppe);
  if (nr !== bauNr) { Stage.disposeGroup(gruppe); return; }
  Stage.setContent(gruppe);
  S.masse = gruppe.userData.masse;
  if (ersterAufbau) {
    ersterAufbau = false;
    Stage.applyShot('hero', { dur: 0 }); Stage.setMode('3d'); Stage.ready();
  } else Stage.reframe(reduziert() ? 0 : 700);
  if (S.tueren) Stage.doors('all', true);
  zusammenfassungAktualisieren();
}
let bauTimer = 0;
const bauPlanen = () => { clearTimeout(bauTimer); bauTimer = setTimeout(neuAufbauen, 40); };
function ansichtenZeichnen() {
  $('#ansichten').innerHTML = ANSICHTEN.map(([id, name]) => `<button class="pt" type="button" data-shot="${id}" aria-pressed="${id === ansicht}"><span>${name}</span></button>`).join('');
}
function zeigeAnsicht(id) {
  ansicht = id; Stage.applyShot(id, { dur: reduziert() ? 0 : 'auto' });
  S.tueren = id === 'open'; tuerKnopf();
  $$('#ansichten .pt').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.shot === id)));
}
function tuerKnopf() { const b = $('#tuerKnopf'); b.setAttribute('aria-pressed', String(S.tueren)); $('span', b).textContent = S.tueren ? 'Türen schließen' : 'Türen öffnen'; }
function buehneStarten() {
  Stage = createProductStage({ host: $('#stage'), labelHost: $('#stageLabels'), GFX, getApp: () => APP });
  Stage.setEnvironment('studio');
  ansichtenZeichnen();
  $('#ansichten').addEventListener('click', e => { const b = e.target.closest('[data-shot]'); if (b) zeigeAnsicht(b.dataset.shot); });
  $('#tuerKnopf').addEventListener('click', () => { S.tueren = !S.tueren; Stage.doors('all', S.tueren); tuerKnopf(); });
  $('#vollbild').addEventListener('click', () => { const w = $('#stageWrap'); if (document.fullscreenElement) document.exitFullscreen(); else w.requestFullscreen?.().catch(() => {}); });
  document.addEventListener('fullscreenchange', () => setTimeout(() => Stage.resize(), 60));
}

/* ---------- 4. Schritte und Auswahl ---------- */
function schritteBilden() {
  const gruppen = (S.def.groups || []).filter(g => S.def.characteristics.some(c => c.group === g.id));
  const ohne = S.def.characteristics.filter(c => !gruppen.some(g => g.id === c.group));
  S.schritte = [...gruppen.map(g => ({ id: g.id, name: g.name, merkmale: S.def.characteristics.filter(c => c.group === g.id) })),
    ...(ohne.length ? [{ id: 'weitere', name: 'Weitere Angaben', merkmale: ohne }] : []),
    { id: 'zusammenfassung', name: 'Zusammenfassung & Anfrage', merkmale: [] }];
}
const listeAn = () => document.documentElement.dataset.design === 'liste';
const zwei = n => String(n).padStart(2, '0');
function sichtbar(ch) { const st = S.ev.state[ch.id]; return !(st && st.hidden); }
function auswahlText(schritt) {
  return schritt.merkmale.filter(sichtbar).map(ch => anzeigeWert(ch, S.werte[ch.id])).join(' · ');
}
function anzeigeWert(ch, v) {
  if (ch.id === 'anzahl-abteile') return `${v} Abteile`;
  return nameOf(ch, v);
}
// Erklärung für nicht wählbare Werte: Regeltext, sonst aus der Regel abgeleitet (kein „Geht nicht“)
function grund(ch, vid) {
  for (const r of S.def.rules || []) {
    const then = Array.isArray(r.then) ? r.then : [r.then];
    if (!then.some(t => t && t.c === ch.id)) continue;
    const aktiv = (r.when || []).every(c => (c.in || []).map(String).includes(String(S.werte[c.c])));
    if (!aktiv) continue;
    if (r.message && r.message.trim().length > 14) return r.message.trim();
    const w = (r.when || [])[0], wc = w && charById(S.def, w.c);
    if (wc) return `${anzeigeWert(ch, vid)} ist mit ${wc.name} ${(w.in || []).map(x => nameOf(wc, x)).join(' oder ')} nicht möglich.`;
  }
  return (S.ev.state[ch.id]?.reasons || {})[vid] || 'Diese Kombination ist nicht möglich.';
}
function merkmalHtml(ch) {
  const st = S.ev.state[ch.id] || {}, erlaubt = st.allowed ? new Set(st.allowed) : null, aktuell = S.werte[ch.id];
  const kopf = `<div class="gruppe-kopf"><h3 id="m-${esc(ch.id)}">${esc(ch.name)}</h3><span class="gewaehlt">${esc(anzeigeWert(ch, aktuell))}</span></div>`;
  const frei = v => !erlaubt || erlaubt.has(String(v.id));
  if (istFarbe(ch)) {
    const knoepfe = ch.values.map(v => {
      const c = COLORS[String(v.id)], hell = /^#?([0-9a-f]{6})$/i.test(c.hex) && (() => { const h = c.hex.replace('#', ''); const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); return (r * 299 + g * 587 + b * 114) / 1000 > 150; })();
      return `<button type="button" role="radio" class="farbe${c.metallic ? ' metall' : ''}" style="--c:${esc(c.hex)};--haken:${hell ? '#1A1A1A' : '#FFFFFF'}" data-m="${esc(ch.id)}" data-v="${esc(v.id)}" aria-checked="${String(v.id) === String(aktuell)}"${frei(v) ? '' : ' aria-disabled="true"'} aria-label="${esc(v.name)}" title="${esc(v.name)}"></button>`;
    }).join('');
    return `<div class="gruppe" data-merkmal="${esc(ch.id)}">${kopf}<div class="farben" role="radiogroup" aria-labelledby="m-${esc(ch.id)}">${knoepfe}</div></div>`;
  }
  const bild = mitPiktogramm(ch);
  const knoepfe = (ch.values || []).map(v => {
    const name = ch.id === 'anzahl-abteile' ? `${v.name} Abteile` : v.name, zusatz = ZUSATZ[v.id];
    return `<button type="button" role="radio" class="opt${bild ? ' bild' : ''}" data-m="${esc(ch.id)}" data-v="${esc(v.id)}" aria-checked="${String(v.id) === String(aktuell)}"${frei(v) ? '' : ` aria-disabled="true" title="${esc(grund(ch, v.id))}"`}>${bild ? piktogramm(ch.id, String(v.id), S.def, S.werte) : ''}<span>${esc(name)}${zusatz ? `<span class="zusatz">${esc(zusatz)}</span>` : ''}</span></button>`;
  }).join('');
  const gesperrt = (ch.values || []).filter(v => !frei(v));
  const hinweis = gesperrt.length ? `<p class="hinweis">${ICON.info}<span>${esc(grund(ch, gesperrt[0].id))}</span></p>` : '';
  return `<div class="gruppe" data-merkmal="${esc(ch.id)}">${kopf}<div class="optionen" role="radiogroup" aria-labelledby="m-${esc(ch.id)}">${knoepfe}</div>${hinweis}</div>`;
}
function abschnittHtml(s, i, neu = false) {
  const kopf = `<div class="abschnitt-kopf"><h2>${esc(s.name)}</h2>${listeAn() ? `<span class="nr">${zwei(i + 1)} / ${zwei(S.schritte.length)}</span>` : ''}</div>`;
  const lead = LEAD[s.id] ? `<p class="lead">${esc(LEAD[s.id])}</p>` : '';
  const body = s.id === 'zusammenfassung' ? zusammenfassungHtml() : s.merkmale.filter(sichtbar).map(merkmalHtml).join('');
  const naechster = S.schritte[i + 1];
  const weiter = naechster ? `<div class="weiter"><button class="btn voll" type="button" data-ds="weiter">Weiter: ${esc(naechster.name)} ${ICON.pfeilR}</button></div>` : '';
  return `<section class="abschnitt${neu ? ' neu' : ''}" data-schritt="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">${kopf.replace('<h2>', `<h2 id="h-${esc(s.id)}">`)}${lead}${body}${weiter}</section>`;
}
function navHtml() {
  const s = S.schritte[S.schritt], n = S.schritte.length;
  const segs = S.schritte.map((x, i) => `<button type="button" class="ds-seg${i < S.schritt ? ' fertig' : i === S.schritt ? ' an' : ''}" data-geh="${i}" aria-label="${zwei(i + 1)} ${esc(x.name)}"><i></i></button>`).join('');
  return `<div class="ds-row"><button class="ds-arr" type="button" data-ds="zurueck" aria-label="Vorheriger Schritt"${S.schritt === 0 ? ' disabled' : ''}>${ICON.pfeilL}</button>
    <button class="ds-cur" type="button" aria-haspopup="true" aria-expanded="false" id="dsCur"><span class="n">${zwei(S.schritt + 1)} / ${zwei(n)}</span><span class="t">${esc(s.name)}</span>${ICON.runter}</button>
    <button class="ds-arr" type="button" data-ds="weiter" aria-label="Nächster Schritt"${S.schritt === n - 1 ? ' disabled' : ''}>${ICON.pfeilR}</button></div><div class="ds-segs">${segs}</div>`;
}
function zeichnen({ neu = false, fokus = null } = {}) {
  if (!S.def) return;
  const scroll = window.scrollY;
  if (listeAn()) {
    $('#schritte').innerHTML = '';
    $('#inhalt').innerHTML = S.schritte.map((s, i) => abschnittHtml(s, i)).join('');
  } else {
    $('#schritte').innerHTML = navHtml();
    $('#inhalt').innerHTML = abschnittHtml(S.schritte[S.schritt], S.schritt, neu);
  }
  formularBinden();
  if (fokus) { const el = $(`[data-m="${CSS.escape(fokus.m)}"][data-v="${CSS.escape(fokus.v)}"]`); el?.focus({ preventScroll: true }); window.scrollTo(0, scroll); }
}
function schrittWechseln(i) {
  i = Math.max(0, Math.min(S.schritte.length - 1, i));
  if (i === S.schritt && !listeAn()) return;
  S.schritt = i;
  if (listeAn()) { $(`[data-schritt="${S.schritte[i].id}"]`)?.scrollIntoView({ behavior: reduziert() ? 'auto' : 'smooth', block: 'start' }); return; }
  zeichnen({ neu: true });
  // Kopf der Auswahl in Sicht bringen (unter Leiste und ggf. mobiler Bühne)
  const nav = $('#schritte'), top = nav.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(nav).top || 0) - 8;
  if (window.scrollY > top) window.scrollTo({ top, behavior: reduziert() ? 'auto' : 'smooth' });
  if (S.schritte[i].id === 'zusammenfassung') codeRegistrieren();
  // passende Ansicht: Farben → Perspektive, Zusammenfassung → Perspektive mit geschlossenen Türen
  if (Stage && S.schritte[i].id === 'zusammenfassung' && S.tueren) { S.tueren = false; Stage.doors('all', false); tuerKnopf(); }
}
function waehlen(cid, vid) {
  const ch = charById(S.def, cid); if (!ch) return;
  if (String(S.werte[cid]) === String(vid)) return;
  const vorher = { ...S.werte };
  auswerten({ ...S.werte, [cid]: vid }, [cid]);
  // Musste ein Zahlenwert weichen, den nächstgelegenen erlaubten nehmen (4 Abteile → 3, nicht 2)
  const pins = [cid];
  for (const c of S.def.characteristics) {
    const alt = Number(vorher[c.id]), erlaubt = S.ev.state[c.id]?.allowed;
    if (c.id === cid || String(vorher[c.id]) === String(S.werte[c.id]) || !erlaubt || !Number.isFinite(alt) || !erlaubt.every(a => Number.isFinite(Number(a)))) continue;
    const best = [...erlaubt].sort((a, b) => Math.abs(a - alt) - Math.abs(b - alt) || b - a)[0];
    if (best !== undefined && String(best) !== String(S.werte[c.id])) { pins.push(c.id); auswerten({ ...S.werte, [c.id]: best }, pins); }
  }
  // automatische Anpassungen erklären (z. B. 400 mm → höchstens 3 Abteile)
  const geaendert = S.def.characteristics.filter(c => c.id !== cid && String(vorher[c.id]) !== String(S.werte[c.id]));
  if (geaendert.length) toast(geaendert.map(c => `${c.name}: ${anzeigeWert(c, S.werte[c.id])}`).join(' · ') + ' – passend zu Ihrer Wahl angepasst.');
  adresseSchreiben(); zeichnen({ fokus: { m: cid, v: vid } }); bauPlanen();
}

/* ---------- 5. Zusammenfassung und Anfrage ---------- */
function masseText() {
  const m = S.masse; if (!m) return '';
  return `ca. ${m.breite} × ${m.hoehe} × ${m.tiefe} mm`;
}
// Konfigurationscode: die beim Server vergebene Nummer (gleich wie in E-Mail und Vorgang), bis dahin die berechnete
const schluessel = () => JSON.stringify(S.werte);
const code = () => (S.nummer && S.nummer.key === schluessel() ? S.nummer.nr : (S.ev && S.ev.numbers && S.ev.numbers.configuredNumber)) || '';
function zusammenfassungHtml() {
  if (S.gesendet) {
    return `<div class="danke"><div class="haken">${ICON.haken}</div><h3>Vielen Dank – Ihre Anfrage ist eingegangen</h3>
      <p>Vorgang <b>${esc(S.gesendet.vorgang)}</b>. Eine Bestätigung mit Ihrer Konfiguration ist per E-Mail an <b>${esc(S.gesendet.email)}</b> unterwegs.</p>
      <p>Unser Vertrieb meldet sich mit einem unverbindlichen Angebot.</p>
      <button class="btn rand" type="button" data-akt="neue-anfrage">Weitere Konfiguration anfragen</button></div>`;
  }
  const zeilen = S.schritte.flatMap((s, si) => s.merkmale.filter(sichtbar).map(ch => `<div><dt>${esc(ch.name)}</dt><dd>${esc(anzeigeWert(ch, S.werte[ch.id]))}<button type="button" data-geh="${si}" aria-label="${esc(ch.name)} ändern">Ändern</button></dd></div>`)).join('');
  const f = S.formular || {};
  return `<div class="zus">
      <div class="zus-kopf"><img id="zusBild" alt="Ihr Kleiderspind" ${S.bild ? `src="${S.bild}"` : ''}><div><b>${esc(titelText())}</b><span id="zusMasse">${esc(masseText())}</span></div></div>
      <dl>${zeilen}</dl>
      <div class="code"><div><small>Konfigurationscode</small><b id="zusCode">${esc(code())}</b></div><button class="btn leise" type="button" data-akt="code-kopieren">${ICON.kopie}<span>Kopieren</span></button></div>
    </div>
    <form class="formular" id="anfrage" novalidate>
      <h3>Unverbindlich anfragen</h3>
      <p>Wir senden Ihnen ein Angebot für genau diese Ausführung. Die Anfrage ist kostenlos und verpflichtet zu nichts.</p>
      <div class="felder">
        <div class="feld"><label for="fName">Name</label><input id="fName" name="name" autocomplete="name" required maxlength="120" value="${esc(f.name || '')}"></div>
        <div class="feld"><label for="fMail">E-Mail</label><input id="fMail" name="email" type="email" autocomplete="email" required maxlength="160" inputmode="email" value="${esc(f.email || '')}"></div>
        <div class="feld"><label for="fFirma">Firma <small>(optional)</small></label><input id="fFirma" name="unternehmen" autocomplete="organization" maxlength="160" value="${esc(f.unternehmen || '')}"></div>
        <div class="feld"><label for="fTel">Telefon <small>(optional)</small></label><input id="fTel" name="telefon" type="tel" autocomplete="tel" maxlength="60" value="${esc(f.telefon || '')}"></div>
        <div class="feld"><label for="fPlz">PLZ und Ort <small>(optional)</small></label><input id="fPlz" name="ort" autocomplete="address-level2" maxlength="90" value="${esc(f.ort || '')}"></div>
        <div class="feld"><label for="fMenge">Stückzahl</label><div class="menge"><button type="button" data-menge="-1" aria-label="Weniger">−</button><input id="fMenge" name="menge" type="number" min="1" max="999" inputmode="numeric" value="${esc(f.menge || 1)}"><button type="button" data-menge="1" aria-label="Mehr">+</button></div></div>
        <div class="feld ganz"><label for="fNotiz">Nachricht <small>(optional)</small></label><textarea id="fNotiz" name="kommentar" maxlength="2000" placeholder="z. B. Liefertermin, Aufstellort, Fragen zur Ausführung">${esc(f.kommentar || '')}</textarea></div>
      </div>
      <div class="honig" aria-hidden="true"><label for="fWeb">Webseite</label><input id="fWeb" name="website" tabindex="-1" autocomplete="off"></div>
      <label class="zustimmung"><input type="checkbox" name="einwilligung" required${f.einwilligung ? ' checked' : ''}><span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung dieser Anfrage speichert und mich dazu kontaktiert.</span></label>
      <div class="senden"><button class="btn voll breit" type="submit">Anfrage senden</button><small>Sie erhalten sofort eine Bestätigung per E-Mail.</small></div>
    </form>`;
}
function formularLesen() {
  const f = $('#anfrage'); if (!f) return;
  const d = new FormData(f);
  S.formular = { name: d.get('name'), email: d.get('email'), unternehmen: d.get('unternehmen'), telefon: d.get('telefon'), ort: d.get('ort'), menge: d.get('menge'), kommentar: d.get('kommentar'), einwilligung: !!d.get('einwilligung') };
}
function formularBinden() {
  const f = $('#anfrage'); if (!f) return;
  f.addEventListener('input', formularLesen);
  f.addEventListener('submit', e => { e.preventDefault(); senden(); });
  bildAktualisieren();
}
/* Bild der Konfiguration: Perspektive rendern und auf das Produkt zuschneiden (4:3, gleichmäßiger Rand),
   damit der Spind in Zusammenfassung, E-Mail und PDF groß und mittig erscheint */
async function produktbild(w, h, { samples = 12, qualitaet = 0.88 } = {}) {
  const roh = Stage.render(w * 2, h * 2, { pose: Stage.shotPose('hero', w / h), samples });
  const img = new Image(); img.src = roh; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, hg = [d[0], d[1], d[2]];
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
    const i = (y * c.width + x) * 4;
    if (Math.abs(d[i] - hg[0]) + Math.abs(d[i + 1] - hg[1]) + Math.abs(d[i + 2] - hg[2]) > 42) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 <= x0 || y1 <= y0) return roh;
  // Rahmen um das Produkt, auf 4:3 erweitert und im Bild gehalten
  let bw = (x1 - x0) * 1.16, bh = (y1 - y0) * 1.12;
  if (bw / bh < w / h) bw = bh * w / h; else bh = bw * h / w;
  bw = Math.min(bw, c.width); bh = Math.min(bh, c.height);
  const cx = Math.min(Math.max((x0 + x1) / 2, bw / 2), c.width - bw / 2), cy = Math.min(Math.max((y0 + y1) / 2, bh / 2), c.height - bh / 2);
  const o = document.createElement('canvas'); o.width = w; o.height = h;
  const og = o.getContext('2d'); og.imageSmoothingQuality = 'high';
  og.drawImage(c, cx - bw / 2, cy - bh / 2, bw, bh, 0, 0, w, h);
  return o.toDataURL('image/jpeg', qualitaet);
}
let bildTimer = 0, bildNr = 0;
function bildAktualisieren() {
  if (!$('#zusBild') || !Stage) return;
  clearTimeout(bildTimer);
  bildTimer = setTimeout(async () => {
    const nr = ++bildNr;
    try { const b = await produktbild(480, 360, { samples: 8 }); if (nr !== bildNr) return; S.bild = b; const img = $('#zusBild'); if (img) img.src = b; } catch (e) { console.warn('Vorschaubild', e); }
  }, 120);
}
function zusammenfassungAktualisieren() {
  if ($('#zusCode')) codeRegistrieren();
  if ($('#zusMasse')) $('#zusMasse').textContent = masseText();
  if ($('#zusCode')) $('#zusCode').textContent = code();
  bildAktualisieren();
}
let registriert = '';
function codeRegistrieren() {
  const key = schluessel(); if (registriert === key) return;
  registriert = key;
  // Nummer beim Server vergeben lassen, damit „Code eingeben“ sie später wiederfindet
  api('/api/nummer', { method: 'POST', body: { productId: PRODUKT, values: S.werte } })
    .then(r => { if (r && r.nummer) { S.nummer = { key, nr: r.nummer }; zusammenfassungAktualisieren(); } })
    .catch(() => { registriert = ''; });
}
function feldFehler(input, text) {
  input.setAttribute('aria-invalid', 'true');
  let m = input.closest('.feld').querySelector('.fehler');
  if (!m) { m = document.createElement('span'); m.className = 'fehler'; input.closest('.feld').append(m); }
  m.textContent = text;
  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); m.remove(); }, { once: true });
}
let sendet = false;
async function senden() {
  const f = $('#anfrage'); if (!f || sendet) return;
  formularLesen();
  const d = S.formular;
  let fehler = null;
  if (!String(d.name || '').trim()) { feldFehler($('#fName'), 'Bitte Ihren Namen angeben.'); fehler ||= $('#fName'); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim())) { feldFehler($('#fMail'), 'Bitte eine gültige E-Mail-Adresse angeben.'); fehler ||= $('#fMail'); }
  if (!d.einwilligung) { toast('Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', 'fehler'); fehler ||= $('[name="einwilligung"]'); }
  if (fehler) { fehler.focus(); return; }
  const knopf = $('button[type="submit"]', f); sendet = true; knopf.disabled = true; knopf.textContent = 'Wird gesendet …';
  try {
    let bild = '';
    try { bild = await produktbild(960, 720, { samples: 16 }); if (bild.length > 390000) bild = await produktbild(720, 540, { samples: 8, qualitaet: 0.82 }); } catch { /* ohne Bild */ }
    const [plz, ...ortTeile] = String(d.ort || '').trim().split(/\s+/);
    const istPlz = /^\d{4,5}$/.test(plz || '');
    const r = await api('/api/anfrage', { method: 'POST', body: {
      productId: PRODUKT, values: S.werte, title: titelText(), quantity: Math.max(1, Math.min(999, Number(d.menge) || 1)), kommentar: String(d.kommentar || '').trim(), thumb: bild,
      kontakt: { name: d.name.trim(), email: d.email.trim(), unternehmen: String(d.unternehmen || '').trim(), telefon: String(d.telefon || '').trim(), plz: istPlz ? plz : '', ort: istPlz ? ortTeile.join(' ') : String(d.ort || '').trim() },
      einwilligung: true, website: $('#fWeb').value } });
    S.gesendet = { vorgang: r.vorgang, email: d.email.trim() };
    zeichnen(); $('.danke')?.scrollIntoView({ behavior: reduziert() ? 'auto' : 'smooth', block: 'center' });
  } catch (e) {
    toast(e.message + (e.hinweis ? ' ' + e.hinweis : ''), 'fehler');
    knopf.disabled = false; knopf.textContent = 'Anfrage senden';
  } finally { sendet = false; }
}

/* ---------- 6. Leiste, Dialoge, Ansicht ---------- */
function dialog(html, onSubmit) {
  const d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = `<form method="dialog">${html}</form>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  $('form', d).addEventListener('submit', async e => { if (!onSubmit) return; e.preventDefault(); if (await onSubmit(d) !== false) d.close(); });
  $('[data-schliessen]', d)?.addEventListener('click', () => d.close());
  return d;
}
async function teilen() {
  adresseSchreiben();
  const url = location.href;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: titelText(), url }); return; } catch { /* abgebrochen */ } }
  try { await navigator.clipboard.writeText(url); toast('Link zu Ihrer Konfiguration kopiert.'); }
  catch { dialog(`<h2>Link zu Ihrer Konfiguration</h2><p>Bitte kopieren:</p><input readonly value="${esc(url)}" style="width:100%;min-height:44px;padding:8px 12px;border:0;border-radius:9px;box-shadow:inset 0 0 0 1px #808080"><div class="knoepfe"><button class="btn voll" value="ok">Fertig</button></div>`); }
}
function codeDialog() {
  dialog(`<h2>Konfigurationscode eingeben</h2><p>Mit dem Code aus Ihrer Zusammenfassung oder E-Mail öffnen Sie eine gespeicherte Ausführung.</p>
    <div class="feld"><label for="dCode">Code</label><input id="dCode" required autocomplete="off" autocapitalize="characters" placeholder="z. B. KLEID-1A2B3C4D-X" style="text-transform:uppercase"></div>
    <div class="knoepfe"><button class="btn rand" type="button" data-schliessen>Abbrechen</button><button class="btn voll" type="submit">Öffnen</button></div>`, async d => {
    const input = $('#dCode', d), nr = input.value.trim().toUpperCase();
    if (!nr) { input.focus(); return false; }
    try {
      const r = await api('/api/nummer/' + encodeURIComponent(nr));
      if (r.productId !== PRODUKT) { feldFehler(input, 'Dieser Code gehört zu einem anderen Produkt.'); return false; }
      auswerten(r.values); adresseSchreiben(); S.gesendet = null; zeichnen(); bauPlanen(); toast('Konfiguration geöffnet.');
    } catch (e) { feldFehler(input, e.message); return false; }
  });
}
function ansichtSetzen(a) {
  document.documentElement.dataset.design = a === 'liste' ? 'liste' : 'schaefer';
  try { localStorage.setItem('ks-ansicht', a === 'liste' ? 'liste' : 'schaefer'); } catch { /* privat */ }
  zeichnen();
}
function listeOffen(an) {
  const cur = $('#dsCur'); if (!cur) return;
  $('.ds-liste')?.remove();
  cur.setAttribute('aria-expanded', String(an));
  if (!an) return;
  const box = document.createElement('div'); box.className = 'ds-liste'; box.setAttribute('role', 'menu');
  box.innerHTML = S.schritte.map((s, i) => `<button type="button" role="menuitem" data-geh="${i}"${i === S.schritt ? ' aria-current="step"' : ''}><span class="n">${zwei(i + 1)}</span><span>${esc(s.name)}</span><span class="w">${esc(auswahlText(s))}</span></button>`).join('');
  $('#schritte').append(box);
  setTimeout(() => document.addEventListener('click', e => { if (!e.target.closest('.ds-liste, #dsCur')) listeOffen(false); }, { once: true }), 0);
}
function bedienungBinden() {
  document.addEventListener('click', e => {
    const opt = e.target.closest('[data-m][data-v]');
    if (opt) {
      if (opt.getAttribute('aria-disabled') === 'true') {
        // gesperrten Wert trotzdem wählen: die Engine passt die übrigen Merkmale an und sagt, was sich ändert
        waehlen(opt.dataset.m, opt.dataset.v); return;
      }
      waehlen(opt.dataset.m, opt.dataset.v); return;
    }
    const ds = e.target.closest('[data-ds]');
    if (ds) { schrittWechseln(S.schritt + (ds.dataset.ds === 'weiter' ? 1 : -1)); return; }
    const geh = e.target.closest('[data-geh]');
    if (geh) { listeOffen(false); schrittWechseln(Number(geh.dataset.geh)); return; }
    if (e.target.closest('#dsCur')) { listeOffen($('#dsCur').getAttribute('aria-expanded') !== 'true'); return; }
    const akt = e.target.closest('[data-akt]')?.dataset.akt;
    if (akt === 'teilen') teilen();
    else if (akt === 'code') codeDialog();
    else if (akt === 'neu') { auswerten({}); S.gesendet = null; S.schritt = 0; adresseSchreiben(); zeichnen(); bauPlanen(); toast('Neue Konfiguration begonnen.'); }
    else if (akt === 'zusammenfassung' || akt === 'anfragen') {
      schrittWechseln(S.schritte.length - 1);
      if (listeAn()) codeRegistrieren();
      if (akt === 'anfragen') setTimeout(() => { const f = $('#anfrage') || $('.danke'); f?.scrollIntoView({ behavior: reduziert() ? 'auto' : 'smooth', block: 'start' }); $('#fName')?.focus({ preventScroll: true }); }, 60);
    }
    else if (akt === 'code-kopieren') navigator.clipboard?.writeText(code()).then(() => toast('Konfigurationscode kopiert.'), () => {});
    else if (akt === 'neue-anfrage') { S.gesendet = null; zeichnen(); }
    const an = e.target.closest('[data-ansicht]');
    if (an) ansichtSetzen(an.dataset.ansicht);
    const m = e.target.closest('[data-menge]');
    if (m) { const i = $('#fMenge'); i.value = Math.max(1, Math.min(999, (Number(i.value) || 1) + Number(m.dataset.menge))); formularLesen(); }
  });
  // Pfeiltasten in Auswahlgruppen (Radiogruppe)
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') listeOffen(false);
    const opt = e.target.closest?.('[role="radio"]'); if (!opt || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const alle = $$('[role="radio"]', opt.parentElement).filter(b => b.getAttribute('aria-disabled') !== 'true');
    const i = alle.indexOf(opt), j = (i + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) + alle.length) % alle.length;
    e.preventDefault(); waehlen(alle[j].dataset.m, alle[j].dataset.v);
  });
  // Ansicht „Alles untereinander“: Schrittzähler folgt dem Scrollen
  window.addEventListener('scroll', () => {
    if (!listeAn()) return;
    const secs = $$('.abschnitt'); let cur = 0;
    secs.forEach((s, i) => { if (s.getBoundingClientRect().top < window.innerHeight * 0.4) cur = i; });
    S.schritt = cur;
  }, { passive: true });
}

/* ---------- 7. Start ---------- */
// Prüfhilfe nur lokal (Entwicklung): Zustand, Bühne und Auswahl von außen erreichbar
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__ks = { S, get Stage() { return Stage; }, waehlen, zeigeAnsicht };
function fehlerSeite(text) { if (text) $('#fehlerText').textContent = text; $('#fehlerSeite').hidden = false; }
async function start() {
  if (!window.__ksWebGL) { fehlerSeite(); return; }
  bedienungBinden();
  let def;
  try { def = (await api(`/api/produkt/${PRODUKT}?bereich=betrieb`)).definition; }
  catch (e) { fehlerSeite(e.status === 404 ? 'Der Kleiderspind BA26 ist gerade nicht verfügbar. Bitte versuchen Sie es später erneut.' : 'Die Produktdaten konnten nicht geladen werden. Bitte prüfen Sie Ihre Internetverbindung und laden Sie die Seite neu.'); return; }
  S.def = def;
  schritteBilden();
  // Start: Code aus der Adresse, sonst Werte aus der Adresse, sonst Vorgaben des Produkts
  const q = new URLSearchParams(location.search);
  let start = adresseLesen();
  if (q.get('code')) { try { const r = await api('/api/nummer/' + encodeURIComponent(q.get('code').toUpperCase())); if (r.productId === PRODUKT) start = r.values; } catch { /* unbekannt */ } }
  // ohne Vorgabe in der Adresse: 3 Abteile wie im CAD-Modell (das Produkt selbst beginnt beim ersten Wert)
  const vorgabe = Object.keys(start).length ? start : { 'anzahl-abteile': '3' };
  auswerten(vorgabe);
  if (Object.keys(start).length) adresseSchreiben();
  zeichnen();
  try { buehneStarten(); }
  catch (e) { console.error(e); fehlerSeite('Die 3D-Darstellung konnte nicht gestartet werden. Bitte laden Sie die Seite neu.'); return; }
  try {
    S.bausatz = await bausatzLaden(p => { const b = $('#ladeBalken'); if (b) b.style.width = Math.round(p * 100) + '%'; });
    await neuAufbauen();
  } catch (e) {
    console.error(e);
    $('#ladeText').textContent = 'Das 3D-Modell konnte nicht geladen werden. Ihre Auswahl funktioniert trotzdem – bitte die Seite später neu laden.';
    $('.kreis')?.remove();
  }
}
start();
