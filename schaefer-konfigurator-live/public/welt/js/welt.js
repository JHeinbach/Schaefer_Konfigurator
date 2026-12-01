/* =====================================================================
   SCHÄFER Produktwelt – Seite: Daten, Navigation, Hotspots, Tafel, Produktfinder
   ---------------------------------------------------------------------
   Inhalt
     1. Daten laden (welt.json, anker.json, medien.json) und prüfen (nur eigene Pfade/HTTPS-Links)
     2. Leinwand: 16:9-Fläche, auf der Bild UND Hotspots liegen (Desktop: zugeschnitten, Telefon: seitlich wischen)
     3. Hotspots je Ansicht (Übersicht: Bereiche als Fähnchen; Bereich: Produkte als Pillen), Überlappung ausgleichen
     4. Navigation: eine Warteschlange für Start und jeden Wunsch; Adresse #/bereich/produkt
     5. Tafel mit Produktdetails, Konfigurator- und Website-Link, Fokusführung
     6. Bereichskarte, Bereichsleiste
     7. Produktfinder (natives Dialogfenster)
     8. Abschnitte unter der Welt (Geschäftsbereiche, Schwesterunternehmen), Kopfnavigation
     9. Start
   ===================================================================== */
import { Spieler, FAHRT_S } from './spieler.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7.5v.01"/></svg>',
  pfeil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  extern: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  ort: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/></svg>',
  flug: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
  konfig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9"/></svg>',
};
const LOGO = '/welt/bilder/schaefer-logo.png';
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollArt = () => (ruhig() ? 'auto' : 'smooth');

/* ---------- 1. Daten ---------- */
const holen = (url, ersatz) => fetch(url, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : ersatz)).catch(() => ersatz);
const [DATEN, ANKER, MANIFEST] = await Promise.all([
  holen('/welt/daten/welt.json', null),
  holen('/welt/daten/anker.json', { ansichten: {} }),
  holen('/welt/medien/medien.json', { dateien: {} }),
]);
if (!DATEN) { $('#lader span').textContent = 'Die Produktwelt konnte nicht geladen werden. Bitte die Seite neu laden.'; throw new Error('welt.json fehlt'); }
// Links nur zu eigenen Seiten (Pfad mit /) bzw. per HTTPS nach außen – schützt, falls Inhalte später importiert werden
const innen = u => (typeof u === 'string' && /^\/(?!\/)[\w\-./?=&#%]*$/.test(u) ? u : null);
const aussen = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch (_) { return null; } };

const BEZIRKE = Object.fromEntries(DATEN.bezirke.map(b => [b.id, b]));
const PUNKTE = Object.fromEntries(DATEN.punkte.map(p => [p.id, p]));
const name = ansicht => (ansicht === 'uebersicht' ? 'Übersicht' : BEZIRKE[ansicht]?.name || ansicht);
const punkteIn = ansicht => DATEN.punkte.filter(p => p.orte.some(([b]) => b === ansicht));
const ankerVon = (ansicht, id) => ANKER.ansichten?.[ansicht]?.[id];
const einheitName = p => (p.art === 'geschwister' ? 'Eigenständiges Unternehmen' : p.einheit ? DATEN.einheiten[p.einheit]?.name : DATEN.gruppe.name);
const istOrt = z => z === 'uebersicht' || !!BEZIRKE[z];

const S = { ansicht: 'uebersicht', offen: null, fliegt: true, wartet: null, gestartet: false, ausloeser: null };
const welt = $('#welt'), rahmen = $('#rahmen'), leinwand = $('#leinwand'), punkteEl = $('#punkte');
const spieler = new Spieler({ filme: [$('#filmA'), $('#filmB')], bilder: [$('#bildA'), $('#bildB')], manifest: MANIFEST });
for (const b of [$('#bildA'), $('#bildB')]) b.addEventListener('error', () => b.classList.remove('an'));

/* ---------- 2. Leinwand ---------- */
const TELEFON = matchMedia('(max-width: 860px)');
function anordnen() {
  const W = rahmen.clientWidth, H = rahmen.clientHeight;
  // Immer exakt 16:9 – sonst würden Bild (object-fit: cover) und Hotspots verschieden zugeschnitten
  let lw, lh;
  if (TELEFON.matches) { lw = Math.max(W, H * 16 / 9); lh = lw * 9 / 16; }
  else { const s = Math.max(W / 16, H / 9); lw = 16 * s; lh = 9 * s; }
  const x = TELEFON.matches ? 0 : (W - lw) / 2, y = (H - lh) / 2;
  Object.assign(leinwand.style, { width: `${lw}px`, height: `${lh}px`, left: `${x}px`, top: `${y}px` });
  S.lein = { W, H, lw, lh, x, y };
  sichtbarkeit();
}
function sichtbarkeit() {
  if (!S.lein) return;
  const { W, H, lw, lh, x, y } = S.lein, rand = 20;
  for (const el of punkteEl.children) {
    const px = parseFloat(el.dataset.x) * lw + (TELEFON.matches ? 0 : x), py = parseFloat(el.dataset.y) * lh + y;
    el.hidden = py < 56 || py > H - 60 || (!TELEFON.matches && (px < rand || px > W - rand));
  }
  entzerren();
}
/* Beschriftungen, die sich überdecken, rücken nach unten (mit kleinem Versatz) */
function entzerren() {
  const liste = [...punkteEl.querySelectorAll('.punkt:not([hidden])')];
  for (const el of liste) el.style.setProperty('--dy', '0px');
  // Lage ohne Transformationen (Einblend-Animation läuft evtl. noch): Pille sitzt 18 px links vom Anker, vertikal mittig
  const r = liste.map(el => {
    const l = el.classList.contains('links') ? el.offsetLeft - el.offsetWidth + 18 : el.offsetLeft - 18, t = el.offsetTop - el.offsetHeight / 2;
    return { el, b: { left: l, right: l + el.offsetWidth, top: t, bottom: t + el.offsetHeight } };
  }).sort((a, b) => a.b.top - b.b.top);
  for (let i = 0; i < r.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = r[j].b, b = r[i].b;
      if (b.left < a.right + 4 && b.right > a.left - 4 && b.top < a.bottom + 4 && b.bottom > a.top - 4) {
        const schub = a.bottom + 6 - b.top;
        r[i].el.style.setProperty('--dy', `${schub}px`);
        r[i].b = { left: b.left, right: b.right, top: b.top + schub, bottom: b.bottom + schub };
      }
    }
  }
}
new ResizeObserver(anordnen).observe(rahmen);

/* ---------- 3. Hotspots ---------- */
function hotspots(ansicht) {
  punkteEl.replaceChildren();
  let i = 0;
  const setze = (el, a) => { el.dataset.x = a.x; el.dataset.y = a.y; el.style.left = `${a.x * 100}%`; el.style.top = `${a.y * 100}%`; el.style.setProperty('--i', i++); };
  if (ansicht === 'uebersicht') {
    for (const b of DATEN.bezirke) {
      const a = ankerVon('uebersicht', b.id);
      if (!a || !a.sichtbar) continue;
      const anzahl = punkteIn(b.id).filter(p => p.art === 'produkt').length;
      const el = document.createElement('div');
      el.className = 'ort';
      el.dataset.id = b.id;
      setze(el, a);
      el.innerHTML = `<button type="button" aria-label="${esc(b.name)} ansehen – ${anzahl} Produkte"><span><b>${esc(b.name)}</b><small>${anzahl} ${anzahl === 1 ? 'Produkt' : 'Produkte'} entdecken</small></span>${ICON.pfeil}</button><span class="stiel"></span><span class="fuss-punkt"></span>`;
      const knopf = el.querySelector('button');
      knopf.addEventListener('click', () => fliegen(b.id));
      knopf.addEventListener('pointerenter', () => spieler.vorladen(`${b.id}-hin`));
      knopf.addEventListener('focus', () => spieler.vorladen(`${b.id}-hin`));
      punkteEl.append(el);
    }
  }
  for (const p of punkteIn(ansicht)) {
    for (const [b, ankerId, beschriftung] of p.orte) {
      if (b !== ansicht) continue;
      const a = ankerVon(ansicht, ankerId);
      if (!a || !a.sichtbar) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `punkt ${p.art}${a.x > 0.78 ? ' links' : ''}`;
      el.dataset.id = p.id;
      setze(el, a);
      el.setAttribute('aria-expanded', String(S.offen === p.id));
      el.setAttribute('aria-controls', 'tafel');
      el.innerHTML = `<i>${p.art === 'produkt' ? ICON.plus : ICON.info}</i>${esc(beschriftung || p.name)}`;
      el.addEventListener('click', () => { S.ausloeser = el; if (S.offen === p.id) tafelZu(); else tafelAuf(p.id, { fokus: true }); });
      punkteEl.append(el);
    }
  }
  sichtbarkeit();
}
function hervorheben(id) {
  for (const el of punkteEl.children) el.classList.toggle('hervor', !!id && el.dataset.id === id);
}

/* ---------- 4. Navigation ---------- */
function adresse(ersetzen) {
  if (location.hash && !location.hash.startsWith('#/') && ersetzen) return;
  const h = S.ansicht === 'uebersicht' && !S.offen ? '#/' : `#/${S.ansicht}${S.offen ? '/' + S.offen : ''}`;
  if (location.hash !== h) history[ersetzen ? 'replaceState' : 'pushState'](null, '', h);
  document.title = S.ansicht === 'uebersicht' ? 'SCHÄFER Produktwelt – wo unsere Produkte zum Einsatz kommen' : `${name(S.ansicht)} – SCHÄFER Produktwelt`;
}

/** Adresse lesen – fehlertolerant; Bereich und Produkt müssen zusammenpassen */
function ausAdresse() {
  if (!location.hash.startsWith('#/')) return [S.ansicht, S.offen];
  const teil = location.hash.slice(2).split('/').map(t => { try { return decodeURIComponent(t); } catch (_) { return ''; } });
  let [ziel = 'uebersicht', punkt = null] = teil;
  if (!istOrt(ziel)) { punkt = PUNKTE[ziel] ? ziel : null; ziel = punkt ? PUNKTE[punkt].orte[0][0] : 'uebersicht'; }
  if (punkt && (!PUNKTE[punkt] || !PUNKTE[punkt].orte.some(([b]) => b === ziel))) punkt = null;
  return [ziel, punkt];
}

async function fliegen(ziel, punkt = null, { ohneAdresse = false } = {}) {
  if (!istOrt(ziel)) return;
  if (S.fliegt) { S.wartet = [ziel, punkt]; return; }       // der neueste Wunsch gewinnt
  welt.classList.remove('start');
  if (ziel === S.ansicht) {
    if (punkt) tafelAuf(punkt, { fokus: true }); else tafelZu();
    if (!ohneAdresse) adresse();
    return;
  }
  const fahrten = [];
  if (S.ansicht !== 'uebersicht') fahrten.push(`${S.ansicht}-zurueck`);
  if (ziel !== 'uebersicht') fahrten.push(`${ziel}-hin`);
  S.fliegt = true;
  welt.classList.add('fliegt');
  punkteEl.inert = true;
  tafelZu(true);
  $('#bezirkKarte').hidden = true;
  S.ansicht = ziel;
  S.offen = punkt;
  leiste();
  pfad();
  if (!ohneAdresse) adresse();
  await spieler.abspielen({ fahrten, schleife: ziel, start: ziel === 'uebersicht' && fahrten.length ? FAHRT_S : 0 });
  ankommen();
}

function ankommen() {
  S.fliegt = false;
  welt.classList.remove('fliegt');
  punkteEl.inert = false;
  if (S.wartet) {
    const [z, p] = S.wartet;
    S.wartet = null;
    if (z !== S.ansicht || p !== S.offen) { fliegen(z, p); return; }
  }
  hotspots(S.ansicht);
  karte(S.ansicht);
  if (S.offen) tafelAuf(S.offen, { still: true });
  if (S.ansicht !== 'uebersicht') spieler.vorladen(`${S.ansicht}-zurueck`);
  if (TELEFON.matches) mittig(S.offen);
}

function mittig(punkt) {
  if (!S.lein || !TELEFON.matches) return;
  const ort = punkt && PUNKTE[punkt] ? (PUNKTE[punkt].orte.find(([b]) => b === S.ansicht) || [])[1] : null;
  const a = ort ? ankerVon(S.ansicht, ort) : null;
  const ziel = Math.max(0, (a ? a.x : 0.5) * S.lein.lw - S.lein.W / 2);
  if (a && Math.abs(rahmen.scrollLeft + S.lein.W / 2 - a.x * S.lein.lw) < S.lein.W * 0.3) return;   // schon im Blick
  // erst im nächsten Bild – sonst bricht das gleichzeitige Einblenden der Tafel das sanfte Scrollen ab
  setTimeout(() => rahmen.scrollTo({ left: ziel, behavior: S.gestartet ? scrollArt() : 'auto' }), 60);
}

addEventListener('popstate', () => {
  if (location.hash && !location.hash.startsWith('#/')) { S.wartet = null; return; }   // Sprungmarke der Seite
  const [z, p] = ausAdresse();
  fliegen(z, p, { ohneAdresse: true });
});

function pfad() {
  const el = $('#pfad');
  $('#zurUebersicht').hidden = S.ansicht === 'uebersicht';
  el.innerHTML = S.ansicht === 'uebersicht'
    ? '<b>SCHÄFER Produktwelt</b>'
    : `<button type="button" data-ziel="uebersicht">Produktwelt</button><span class="trenn" aria-hidden="true">›</span><b>${esc(name(S.ansicht))}</b>`;
}
$('#pfad').addEventListener('click', e => { const z = e.target.closest('[data-ziel]'); if (z) fliegen(z.dataset.ziel); });
$('#zurUebersicht').addEventListener('click', () => fliegen('uebersicht'));

/* ---------- 5. Tafel ---------- */
const tafel = $('#tafel');
function domain(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (_) { return 'Website'; } }

function tafelAuf(id, { still = false, fokus = false } = {}) {
  const p = PUNKTE[id];
  if (!p) return;
  S.offen = id;
  const andere = [...new Set(p.orte.map(([b]) => b))].filter(b => b !== S.ansicht).map(b => [b]);
  const beratung = ['betriebseinrichtungen', 'it'].includes(p.einheit);
  const konfig = p.konfigurator && innen(p.konfigurator.url);
  const web = aussen(p.website);
  const bild = innen(p.bild);
  $('#tafelInnen').innerHTML = `
    <div class="tafel-bild${bild ? (p.bild_frei ? ' frei' : '') : ' leer'}"><img src="${esc(bild || LOGO)}" alt="${bild ? esc(p.name) : ''}" decoding="async"></div>
    <div class="tafel-text">
      <p class="vorzeile">${esc(einheitName(p))}</p>
      <h2 id="tafelTitel" tabindex="-1">${esc(p.name)}</h2>
      <p>${esc(p.satz)}</p>
      ${p.einsatz.length ? `<h3>Typische Einsatzorte</h3><ul class="chips">${p.einsatz.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      ${andere.length ? `<h3>Auch zu sehen</h3><div class="chips">${andere.map(([b]) => `<button type="button" data-flug="${esc(b)}">${ICON.ort}${esc(name(b))}</button>`).join('')}</div>` : ''}
      <div class="tafel-aktionen">
        ${konfig ? `<a class="btn voll" href="${esc(konfig)}">${ICON.konfig}${esc(p.konfigurator.text)}</a>` : ''}
        ${web ? `<a class="btn ${konfig ? 'rand' : 'voll'}" href="${esc(web)}" target="_blank" rel="noopener">Mehr auf ${esc(domain(web))}${ICON.extern}</a>` : ''}
      </div>
      ${beratung ? '<p class="tafel-fuss">Persönliche Beratung: <a href="tel:+492741283770">+49 2741 283-770</a></p>' : ''}
    </div>`;
  const img = $('#tafelInnen img');
  img.addEventListener('error', () => { if (img.src.endsWith(LOGO)) return; img.parentElement.className = 'tafel-bild leer'; img.alt = ''; img.src = LOGO; }, { once: true });
  if (tafel.hidden || tafel.classList.contains('zu-geht')) { tafel.classList.remove('zu-geht'); tafel.hidden = false; }
  for (const el of punkteEl.querySelectorAll('.punkt')) el.setAttribute('aria-expanded', String(el.dataset.id === id));
  hervorheben(id);
  if (!still) adresse();
  $('#bezirkKarte').classList.add('klein');
  kartenKnopf();
  if (fokus) $('#tafelTitel').focus({ preventScroll: true });
  if (TELEFON.matches && S.gestartet) mittig(id);
}
function tafelZu(sofort) {
  if (!S.offen && tafel.hidden) return;
  const hatteFokus = tafel.contains(document.activeElement);
  S.offen = null;
  if (S.wartet) S.wartet[1] = null;          // Escape hebt auch eine vorgemerkte Tafel auf
  for (const el of punkteEl.querySelectorAll('.punkt')) el.setAttribute('aria-expanded', 'false');
  hervorheben(null);
  $('#bezirkKarte').classList.remove('klein');
  kartenKnopf();
  if (sofort) { tafel.hidden = true; return; }
  tafel.classList.add('zu-geht');
  setTimeout(() => { if (tafel.classList.contains('zu-geht')) { tafel.hidden = true; tafel.classList.remove('zu-geht'); } }, 260);
  adresse();
  if (hatteFokus) {
    const zurueck = S.ausloeser && S.ausloeser.isConnected && !S.ausloeser.closest('[hidden]') ? S.ausloeser : $('#finderKnopf');
    zurueck.focus({ preventScroll: true });
  }
}
$('#tafelZu').addEventListener('click', () => tafelZu());
tafel.addEventListener('click', e => { const f = e.target.closest('[data-flug]'); if (f) fliegen(f.dataset.flug, S.offen); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#finder').open) { if (S.wartet) S.wartet[1] = null; tafelZu(); } });

/* ---------- 6. Bereichskarte und Bereichsleiste ---------- */
function kartenKnopf() {
  const k = $('#bezirkKarte [data-klein]');
  if (!k) return;
  const klein = $('#bezirkKarte').classList.contains('klein');
  k.setAttribute('aria-expanded', String(!klein));
  k.setAttribute('aria-label', klein ? 'Beschreibung aufklappen' : 'Beschreibung zuklappen');
  k.innerHTML = klein ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>';
}
function karte(ansicht) {
  const el = $('#bezirkKarte');
  const b = BEZIRKE[ansicht];
  if (!b) { el.hidden = true; return; }
  const liste = punkteIn(ansicht).filter(p => p.art !== 'geschwister');
  el.innerHTML = `<button class="zu rund" type="button" data-klein aria-controls="bezirkKarte"></button>
    <p class="vorzeile">${esc(b.name)}</p><h2>${esc(b.titel)}</h2><p>${esc(b.satz)}</p>
    <div class="liste">${liste.map(p => `<button type="button" data-punkt="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`;
  el.hidden = false;
  el.classList.toggle('klein', !!S.offen);
  kartenKnopf();
}
$('#bezirkKarte').addEventListener('click', e => {
  const p = e.target.closest('[data-punkt]');
  if (p) { S.ausloeser = null; tafelAuf(p.dataset.punkt, { fokus: true }); return; }
  if (e.target.closest('[data-klein]')) { $('#bezirkKarte').classList.toggle('klein'); kartenKnopf(); }
});
$('#bezirkKarte').addEventListener('pointerover', e => { const p = e.target.closest('[data-punkt]'); hervorheben(p ? p.dataset.punkt : S.offen); });
$('#bezirkKarte').addEventListener('pointerleave', () => hervorheben(S.offen));

function leiste() {
  const nav = $('#bezirkeNav');
  if (!nav.children.length) {
    nav.innerHTML = [['uebersicht', 'Übersicht'], ...DATEN.bezirke.map(b => [b.id, b.name])]
      .map(([id, n]) => `<button type="button" data-ziel="${esc(id)}">${esc(n)}</button>`).join('');
    nav.addEventListener('click', e => { const b = e.target.closest('[data-ziel]'); if (b) fliegen(b.dataset.ziel); });
    nav.addEventListener('pointerover', e => { const b = e.target.closest('[data-ziel]'); if (b && b.dataset.ziel !== 'uebersicht') spieler.vorladen(`${b.dataset.ziel}-hin`); });
  }
  for (const b of nav.children) b.setAttribute('aria-current', String(b.dataset.ziel === S.ansicht));
}

/* ---------- 7. Produktfinder ---------- */
const finder = $('#finder');
function finderListe(suche = '') {
  const q = suche.trim().toLowerCase();
  const passt = p => !q || [p.name, p.satz, ...(p.einsatz || []), einheitName(p), ...p.orte.map(([b]) => name(b))].join(' ').toLowerCase().includes(q);
  const gruppen = [...Object.entries(DATEN.einheiten).map(([id, e]) => [e.name, DATEN.punkte.filter(p => p.einheit === id)]),
    ['Weitere', DATEN.punkte.filter(p => !p.einheit)]];
  const html = gruppen.map(([titel, liste]) => {
    const treffer = liste.filter(passt);
    if (!treffer.length) return '';
    return `<div class="finder-gruppe"><h3>${esc(titel)}</h3>${treffer.map(p => {
      const bild = innen(p.bild);
      return `<div class="finder-eintrag"><span class="mini${p.bild_frei ? ' frei' : ''}">${bild ? `<img src="${esc(bild)}" alt="" loading="lazy">` : ''}</span>
        <span><b>${esc(p.name)}</b><span class="chips">${[...new Set(p.orte.map(([b]) => b))].map(b => [b]).map(([b]) => `<button type="button" data-geh="${esc(b)}" data-punkt="${esc(p.id)}" aria-label="${esc(p.name)} in ${esc(name(b))} zeigen">${ICON.ort}${esc(name(b))}</button>`).join('')}</span></span></div>`;
    }).join('')}</div>`;
  }).join('');
  $('#finderListe').innerHTML = html || '<p class="finder-leer">Nichts gefunden. Versuchen Sie z. B. „Spind“, „Rack“ oder „Brauerei“.</p>';
  for (const img of $('#finderListe').querySelectorAll('img')) img.addEventListener('error', () => img.remove(), { once: true });
}
function finderAuf() { finderListe($('#finderSuche').value); finder.showModal(); $('#finderSuche').focus(); }
function finderZu() { if (finder.open) finder.close(); }
finder.addEventListener('close', () => { if (!S.fliegt && !S.offen) $('#finderKnopf').focus({ preventScroll: true }); });
$('#finderKnopf').addEventListener('click', finderAuf);
$('#finderZu').addEventListener('click', finderZu);
finder.addEventListener('click', e => {
  if (e.target === finder) { finderZu(); return; }
  const g = e.target.closest('[data-geh]');
  if (g) {
    finderZu();
    welt.scrollIntoView({ behavior: scrollArt() });
    S.ausloeser = null;
    fliegen(g.dataset.geh, g.dataset.punkt);
  }
});
$('#finderSuche').addEventListener('input', e => finderListe(e.target.value));

/* ---------- 8. Abschnitte ---------- */
function abschnitte() {
  $('#gruppeSatz').textContent = DATEN.gruppe.satz;
  $('#bereicheKarten').innerHTML = Object.entries(DATEN.einheiten).map(([id, e]) => {
    const liste = DATEN.punkte.filter(p => p.einheit === id);
    const ort = liste.flatMap(p => p.orte).find(([b]) => b !== 'uebersicht');
    const web = aussen(e.url);
    return `<article class="karte"><p class="vorzeile">${esc(e.kurz)}</p><h3>${esc(e.name)}</h3><p>${esc(e.satz)}</p>
      <div class="chips">${liste.map(p => `<button type="button" data-geh="${esc(p.orte[0][0])}" data-punkt="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>
      <div class="karte-wege">${ort ? `<button class="btn voll" type="button" data-geh="${esc(ort[0])}">${ICON.flug}In der Welt zeigen</button>` : ''}${web ? `<a class="btn rand" href="${esc(web)}" target="_blank" rel="noopener">Website${ICON.extern}</a>` : ''}</div></article>`;
  }).join('');
  $('#bereicheKarten').addEventListener('click', e => {
    const g = e.target.closest('[data-geh]');
    if (g) { welt.scrollIntoView({ behavior: scrollArt() }); S.ausloeser = null; fliegen(g.dataset.geh, g.dataset.punkt || null); }
  });
  $('#familieListe').innerHTML = DATEN.geschwister.map(g => aussen(g.url) ? `<a href="${esc(aussen(g.url))}" target="_blank" rel="noopener"><b>${esc(g.name)}</b><span>${esc(g.satz)}</span></a>` : '').join('');
  const menueKnopf = $('.menue-knopf'), menue = $('#menue');
  menueKnopf.addEventListener('click', () => { const auf = menue.hidden; menue.hidden = !auf; menueKnopf.setAttribute('aria-expanded', String(auf)); });
  menue.addEventListener('click', e => { if (e.target.closest('a')) { menue.hidden = true; menueKnopf.setAttribute('aria-expanded', 'false'); } });
  // Kopfnavigation: aktiven Abschnitt kennzeichnen
  const nav = [...document.querySelectorAll('.kopf-nav a')];
  const markiere = id => { for (const a of nav) { if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); } };
  const beob = new IntersectionObserver(eintraege => { for (const en of eintraege) if (en.isIntersecting) markiere(en.target.id); }, { rootMargin: '-45% 0px -50% 0px' });
  for (const id of ['welt', 'bereiche', 'konfigurieren']) beob.observe(document.getElementById(id));
  markiere('welt');
  for (const a of [...nav, ...menue.querySelectorAll('a[href^="#"]')]) a.addEventListener('click', () => { S.wartet = null; });
}

/* ---------- 9. Start ---------- */
abschnitte();
anordnen();
const [startZiel, startPunkt] = ausAdresse();
S.ansicht = startZiel;
S.offen = startPunkt;
welt.classList.toggle('start', startZiel === 'uebersicht' && !startPunkt);
leiste();
pfad();
punkteEl.inert = true;
$('#laderBalken').style.width = '40%';
await spieler.abspielen({ fahrten: [], schleife: startZiel, start: 0 });
$('#laderBalken').style.width = '100%';
$('#lader').classList.add('weg');
adresse(true);
ankommen();
S.gestartet = true;
if (TELEFON.matches) {
  const h = $('#ziehenHinweis');
  try { if (!localStorage.getItem('welt-wischen')) { h.hidden = false; localStorage.setItem('welt-wischen', '1'); setTimeout(() => { h.hidden = true; }, 3400); } } catch (_) { /* privat */ }
}
