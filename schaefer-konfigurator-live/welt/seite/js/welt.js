/* =====================================================================
   SCHÄFER Produktwelt – Seite: Daten, Navigation, Hotspots, Tafel, Produktfinder
   ---------------------------------------------------------------------
   Inhalt
     1. Daten laden (welt.json, anker.json, medien.json)
     2. Leinwand: 16:9-Bild füllt die Bühne (Desktop: zugeschnitten, Telefon: seitlich wischen)
     3. Hotspots je Ansicht (Übersicht: Bereiche als Fähnchen; Bereich: Produkte als Pillen)
     4. Navigation: fliegen(ziel, punkt) – Fahrt, Schleife, Adresse (#/bereich/produkt)
     5. Tafel mit Produktdetails, Konfigurator- und Website-Link
     6. Bereichskarte, Bereichsleiste
     7. Produktfinder („Wo kommt welches Produkt zum Einsatz?“)
     8. Abschnitte unter der Welt (Geschäftsbereiche, Schwesterunternehmen)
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

/* ---------- 1. Daten ---------- */
const holen = (url, ersatz) => fetch(url, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : ersatz)).catch(() => ersatz);
const [DATEN, ANKER, MANIFEST] = await Promise.all([
  holen('/welt/daten/welt.json', null),
  holen('/welt/daten/anker.json', { ansichten: {} }),
  holen('/welt/medien/medien.json', { dateien: {} }),
]);
if (!DATEN) { $('#lader span').textContent = 'Die Produktwelt konnte nicht geladen werden. Bitte die Seite neu laden.'; throw new Error('welt.json fehlt'); }

const BEZIRKE = Object.fromEntries(DATEN.bezirke.map(b => [b.id, b]));
const PUNKTE = Object.fromEntries(DATEN.punkte.map(p => [p.id, p]));
const name = ansicht => (ansicht === 'uebersicht' ? 'Übersicht' : BEZIRKE[ansicht]?.name || ansicht);
const punkteIn = ansicht => DATEN.punkte.filter(p => p.orte.some(([b]) => b === ansicht));
const ankerVon = (ansicht, id) => ANKER.ansichten?.[ansicht]?.[id];
const einheitName = p => (p.art === 'geschwister' ? 'Eigenständiges Unternehmen' : p.einheit ? DATEN.einheiten[p.einheit]?.name : DATEN.gruppe.name);

const S = { ansicht: 'uebersicht', offen: null, fliegt: false, wartet: null, gestartet: false };
const welt = $('#welt'), buehne = $('#buehne'), rahmen = $('#rahmen'), leinwand = $('#leinwand'), punkteEl = $('#punkte');
const spieler = new Spieler({ filme: [$('#filmA'), $('#filmB')], bilder: [$('#bildA'), $('#bildB')], manifest: MANIFEST });

/* ---------- 2. Leinwand ---------- */
const TELEFON = matchMedia('(max-width: 860px)');
function anordnen() {
  const W = rahmen.clientWidth, H = rahmen.clientHeight;
  let lw, lh, x = 0, y = 0;
  if (TELEFON.matches) { lh = H; lw = Math.max(W, H * 16 / 9); }
  else { const s = Math.max(W / 16, H / 9); lw = 16 * s; lh = 9 * s; x = (W - lw) / 2; y = (H - lh) / 2; }
  Object.assign(leinwand.style, { width: `${lw}px`, height: `${lh}px`, left: `${x}px`, top: `${y}px` });
  S.lein = { W, H, lw, lh, x, y };
  sichtbarkeit();
}
function sichtbarkeit() {
  if (!S.lein) return;
  const { W, lw, x } = S.lein, links = TELEFON.matches ? 0 : -x, rand = 24;
  for (const el of punkteEl.children) {
    const px = parseFloat(el.dataset.x) * lw;
    el.hidden = !TELEFON.matches && (px < links + rand || px > links + W - rand);
  }
}
new ResizeObserver(anordnen).observe(rahmen);

/* ---------- 3. Hotspots ---------- */
function hotspots(ansicht) {
  punkteEl.replaceChildren();
  let i = 0;
  if (ansicht === 'uebersicht') {
    for (const b of DATEN.bezirke) {
      const a = ankerVon('uebersicht', b.id);
      if (!a || !a.sichtbar) continue;
      const anzahl = punkteIn(b.id).filter(p => p.art === 'produkt').length;
      const el = document.createElement('div');
      el.className = 'ort';
      el.dataset.x = a.x; el.dataset.id = b.id;
      el.style.left = `${a.x * 100}%`; el.style.top = `${a.y * 100}%`; el.style.setProperty('--i', i++);
      el.innerHTML = `<button type="button" aria-label="${esc(b.name)} ansehen"><span><b>${esc(b.name)}</b><small>${anzahl} ${anzahl === 1 ? 'Produkt' : 'Produkte'} entdecken</small></span>${ICON.pfeil}</button><span class="stiel"></span><span class="fuss-punkt"></span>`;
      const knopf = el.querySelector('button');
      knopf.addEventListener('click', () => fliegen(b.id));
      knopf.addEventListener('pointerenter', () => spieler.vorladen(`${b.id}-hin`));
      knopf.addEventListener('focus', () => spieler.vorladen(`${b.id}-hin`));
      punkteEl.append(el);
    }
  }
  for (const p of punkteIn(ansicht)) {
    for (const [b, ankerId] of p.orte) {
      if (b !== ansicht) continue;
      const a = ankerVon(ansicht, ankerId);
      if (!a || !a.sichtbar) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `punkt ${p.art}`;
      el.dataset.x = a.x; el.dataset.id = p.id;
      el.style.left = `${a.x * 100}%`; el.style.top = `${a.y * 100}%`; el.style.setProperty('--i', i++);
      el.setAttribute('aria-expanded', String(S.offen === p.id));
      el.setAttribute('aria-controls', 'tafel');
      el.innerHTML = `<i>${p.art === 'produkt' ? ICON.plus : ICON.info}</i>${esc(p.name)}`;
      el.addEventListener('click', () => (S.offen === p.id ? tafelZu() : tafelAuf(p.id)));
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

async function fliegen(ziel, punkt = null, { ohneAdresse = false } = {}) {
  if (!BEZIRKE[ziel] && ziel !== 'uebersicht') return;
  if (S.fliegt) { S.wartet = [ziel, punkt]; return; }
  welt.classList.remove('start');
  if (ziel === S.ansicht) {
    if (punkt) tafelAuf(punkt); else tafelZu();
    if (!ohneAdresse) adresse();
    return;
  }
  const fahrten = [];
  if (S.ansicht !== 'uebersicht') fahrten.push(`${S.ansicht}-zurueck`);
  if (ziel !== 'uebersicht') fahrten.push(`${ziel}-hin`);
  S.fliegt = true;
  welt.classList.add('fliegt');
  tafelZu(true);
  $('#bezirkKarte').hidden = true;
  S.ansicht = ziel;
  S.offen = punkt;
  leiste();
  pfad();
  if (!ohneAdresse) adresse();
  await spieler.abspielen({ fahrten, schleife: ziel, start: ziel === 'uebersicht' && fahrten.length ? FAHRT_S : 0 });
  S.fliegt = false;
  welt.classList.remove('fliegt');
  hotspots(ziel);
  karte(ziel);
  if (punkt) tafelAuf(punkt, true);
  if (ziel !== 'uebersicht') spieler.vorladen(`${ziel}-zurueck`);
  if (TELEFON.matches) mittig(punkt);
  if (S.wartet) { const [z, p] = S.wartet; S.wartet = null; fliegen(z, p); }
}

function mittig(punkt) {
  const a = punkt && PUNKTE[punkt] ? ankerVon(S.ansicht, (PUNKTE[punkt].orte.find(([b]) => b === S.ansicht) || [])[1]) : null;
  const x = a ? a.x : 0.5;
  rahmen.scrollTo({ left: Math.max(0, x * S.lein.lw - S.lein.W / 2), behavior: S.gestartet ? 'smooth' : 'auto' });
}

function ausAdresse() {
  if (!location.hash.startsWith('#/')) return [S.ansicht, S.offen];   // Sprungmarken wie #bereiche gehören der Seite
  const [ziel = 'uebersicht', punkt = null] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const z = BEZIRKE[ziel] ? ziel : (PUNKTE[ziel] ? (PUNKTE[ziel].orte[0] || ['uebersicht'])[0] : 'uebersicht');
  const p = PUNKTE[punkt] ? punkt : (PUNKTE[ziel] ? ziel : null);
  return [z, p];
}
addEventListener('popstate', () => {
  if (!location.hash.startsWith('#/') && location.hash) return;
  const [z, p] = ausAdresse();
  fliegen(z, p, { ohneAdresse: true });
});

function pfad() {
  const el = $('#pfad');
  $('#zurUebersicht').hidden = S.ansicht === 'uebersicht';
  el.innerHTML = S.ansicht === 'uebersicht'
    ? '<b>SCHÄFER Produktwelt</b>'
    : `<button type="button" data-ziel="uebersicht">Produktwelt</button><span class="trenn">›</span><b>${esc(name(S.ansicht))}</b>`;
}
$('#pfad').addEventListener('click', e => { const z = e.target.closest('[data-ziel]'); if (z) fliegen(z.dataset.ziel); });
$('#zurUebersicht').addEventListener('click', () => fliegen('uebersicht'));

/* ---------- 5. Tafel ---------- */
const tafel = $('#tafel');
function domain(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (_) { return 'Website'; } }

function tafelAuf(id, still) {
  const p = PUNKTE[id];
  if (!p) return;
  S.offen = id;
  const andere = p.orte.filter(([b]) => b !== S.ansicht);
  const beratung = ['betriebseinrichtungen', 'it'].includes(p.einheit);
  const bild = p.bild
    ? `<div class="tafel-bild${p.bild_frei ? ' frei' : ''}"><img src="${esc(p.bild)}" alt="${esc(p.name)}" decoding="async" onerror="this.parentElement.className='tafel-bild leer';this.src='/welt/bilder/schaefer-logo.png'"></div>`
    : '<div class="tafel-bild leer"><img src="/welt/bilder/schaefer-logo.png" alt=""></div>';
  $('#tafelInnen').innerHTML = `${bild}
    <div class="tafel-text">
      <p class="vorzeile">${esc(einheitName(p))}</p>
      <h2 id="tafelTitel">${esc(p.name)}</h2>
      <p>${esc(p.satz)}</p>
      ${p.einsatz.length ? `<h3>Typische Einsatzorte</h3><ul class="chips">${p.einsatz.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      ${andere.length ? `<h3>Auch zu sehen</h3><div class="chips">${andere.map(([b]) => `<button type="button" data-flug="${esc(b)}">${ICON.ort}${esc(name(b))}</button>`).join('')}</div>` : ''}
      <div class="tafel-aktionen">
        ${p.konfigurator ? `<a class="btn voll" href="${esc(p.konfigurator.url)}">${ICON.konfig}${esc(p.konfigurator.text)}</a>` : ''}
        ${p.website ? `<a class="btn ${p.konfigurator ? 'rand' : 'voll'}" href="${esc(p.website)}" target="_blank" rel="noopener">Mehr auf ${esc(domain(p.website))}${ICON.extern}</a>` : ''}
      </div>
      ${beratung ? '<p class="tafel-fuss">Persönliche Beratung: <a href="tel:+492741283770">+49 2741 283-770</a></p>' : ''}
    </div>`;
  if (tafel.hidden || tafel.classList.contains('zu-geht')) { tafel.classList.remove('zu-geht'); tafel.hidden = false; }
  for (const el of punkteEl.querySelectorAll('.punkt')) el.setAttribute('aria-expanded', String(el.dataset.id === id));
  hervorheben(id);
  if (!still) adresse();
  $('#bezirkKarte').classList.add('klein');
}
function tafelZu(sofort) {
  if (!S.offen && tafel.hidden) return;
  S.offen = null;
  for (const el of punkteEl.querySelectorAll('.punkt')) el.setAttribute('aria-expanded', 'false');
  hervorheben(null);
  $('#bezirkKarte').classList.remove('klein');
  if (sofort) { tafel.hidden = true; return; }
  tafel.classList.add('zu-geht');
  setTimeout(() => { if (tafel.classList.contains('zu-geht')) { tafel.hidden = true; tafel.classList.remove('zu-geht'); } }, 260);
  adresse();
}
$('#tafelZu').addEventListener('click', () => tafelZu());
tafel.addEventListener('click', e => { const f = e.target.closest('[data-flug]'); if (f) fliegen(f.dataset.flug, S.offen); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#finder').hidden) finderZu(); else tafelZu(); } });

/* ---------- 6. Bereichskarte und Bereichsleiste ---------- */
function karte(ansicht) {
  const el = $('#bezirkKarte');
  const b = BEZIRKE[ansicht];
  if (!b) { el.hidden = true; return; }
  const liste = punkteIn(ansicht).filter(p => p.art !== 'geschwister');
  el.innerHTML = `<button class="zu rund" type="button" aria-label="Karte verkleinern" data-klein>${'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>'}</button>
    <p class="vorzeile">${esc(b.name)}</p><h2>${esc(b.titel)}</h2><p>${esc(b.satz)}</p>
    <div class="liste">${liste.map(p => `<button type="button" data-punkt="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`;
  el.hidden = false;
  el.classList.toggle('klein', !!S.offen);
}
$('#bezirkKarte').addEventListener('click', e => {
  const p = e.target.closest('[data-punkt]');
  if (p) { tafelAuf(p.dataset.punkt); return; }
  if (e.target.closest('[data-klein]')) $('#bezirkKarte').classList.toggle('klein');
});
$('#bezirkKarte').addEventListener('pointerenter', e => { const p = e.target.closest('[data-punkt]'); if (p) hervorheben(p.dataset.punkt); }, true);
$('#bezirkKarte').addEventListener('pointerleave', () => hervorheben(S.offen), true);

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
  const passt = p => !q || [p.name, p.satz, ...(p.einsatz || []), einheitName(p)].join(' ').toLowerCase().includes(q);
  const gruppen = [...Object.entries(DATEN.einheiten).map(([id, e]) => [e.name, DATEN.punkte.filter(p => p.einheit === id)]),
    ['Weitere', DATEN.punkte.filter(p => !p.einheit)]];
  const html = gruppen.map(([titel, liste]) => {
    const treffer = liste.filter(passt);
    if (!treffer.length) return '';
    return `<div class="finder-gruppe"><h3>${esc(titel)}</h3>${treffer.map(p => `
      <div class="finder-eintrag"><span class="mini${p.bild_frei ? ' frei' : ''}">${p.bild ? `<img src="${esc(p.bild)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>
        <span><b>${esc(p.name)}</b><span class="chips">${p.orte.map(([b]) => `<button type="button" data-geh="${esc(b)}" data-punkt="${esc(p.id)}">${ICON.ort}${esc(name(b))}</button>`).join('')}</span></span></div>`).join('')}</div>`;
  }).join('');
  $('#finderListe').innerHTML = html || '<p class="finder-leer">Nichts gefunden. Versuchen Sie z. B. „Spind“, „Rack“ oder „Brauerei“.</p>';
}
function finderAuf() { finderListe($('#finderSuche').value); finder.hidden = false; setTimeout(() => $('#finderSuche').focus(), 60); }
function finderZu() { finder.hidden = true; $('#finderKnopf').focus(); }
$('#finderKnopf').addEventListener('click', finderAuf);
$('#finderZu').addEventListener('click', finderZu);
finder.addEventListener('click', e => {
  if (e.target === finder) { finderZu(); return; }
  const g = e.target.closest('[data-geh]');
  if (g) { finder.hidden = true; welt.scrollIntoView({ behavior: 'smooth' }); fliegen(g.dataset.geh, g.dataset.punkt); }
});
$('#finderSuche').addEventListener('input', e => finderListe(e.target.value));

/* ---------- 8. Abschnitte ---------- */
function abschnitte() {
  $('#gruppeSatz').textContent = DATEN.gruppe.satz;
  $('#bereicheKarten').innerHTML = Object.entries(DATEN.einheiten).map(([id, e]) => {
    const liste = DATEN.punkte.filter(p => p.einheit === id);
    const ort = liste.flatMap(p => p.orte).find(([b]) => b !== 'uebersicht');
    return `<article class="karte"><p class="vorzeile">${esc(e.kurz)}</p><h3>${esc(e.name)}</h3><p>${esc(e.satz)}</p>
      <div class="chips">${liste.map(p => `<button type="button" data-geh="${esc(p.orte[0][0])}" data-punkt="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>
      <div class="karte-wege">${ort ? `<button class="btn voll" type="button" data-geh="${esc(ort[0])}">${ICON.flug}In der Welt zeigen</button>` : ''}<a class="btn rand" href="${esc(e.url)}" target="_blank" rel="noopener">Website${ICON.extern}</a></div></article>`;
  }).join('');
  $('#bereicheKarten').addEventListener('click', e => {
    const g = e.target.closest('[data-geh]');
    if (g) { welt.scrollIntoView({ behavior: 'smooth' }); fliegen(g.dataset.geh, g.dataset.punkt || null); }
  });
  $('#familieListe').innerHTML = DATEN.geschwister.map(g => `<a href="${esc(g.url)}" target="_blank" rel="noopener"><b>${esc(g.name)}</b><span>${esc(g.satz)}</span></a>`).join('');
  const menueKnopf = $('.menue-knopf'), menue = $('#menue');
  menueKnopf.addEventListener('click', () => { const auf = menue.hidden; menue.hidden = !auf; menueKnopf.setAttribute('aria-expanded', String(auf)); });
  menue.addEventListener('click', e => { if (e.target.closest('a')) { menue.hidden = true; menueKnopf.setAttribute('aria-expanded', 'false'); } });
  const nav = [...document.querySelectorAll('.kopf-nav a')];
  const beob = new IntersectionObserver(eintraege => {
    for (const en of eintraege) if (en.isIntersecting) for (const a of nav) a.toggleAttribute('aria-current', a.getAttribute('href') === `#${en.target.id}`);
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const id of ['welt', 'bereiche', 'konfigurieren']) beob.observe(document.getElementById(id));
  for (const a of nav) a.removeAttribute('aria-current');
  nav[0].setAttribute('aria-current', 'page');
}

/* ---------- 9. Start ---------- */
abschnitte();
leiste();
pfad();
anordnen();
const [startZiel, startPunkt] = ausAdresse();
welt.classList.add('start');
$('#laderBalken').style.width = '40%';
S.ansicht = startZiel;
leiste(); pfad();
await spieler.abspielen({ fahrten: [], schleife: startZiel, start: 0 });
$('#laderBalken').style.width = '100%';
$('#lader').classList.add('weg');
hotspots(startZiel);
karte(startZiel);
if (startZiel !== 'uebersicht') welt.classList.remove('start');
if (startPunkt) tafelAuf(startPunkt, true);
adresse(true);
if (TELEFON.matches) {
  mittig(startPunkt);
  const h = $('#ziehenHinweis');
  try { if (!localStorage.getItem('welt-wischen')) { h.hidden = false; localStorage.setItem('welt-wischen', '1'); setTimeout(() => { h.hidden = true; }, 3400); } } catch (_) { /* privat */ }
}
S.gestartet = true;
for (const b of DATEN.bezirke) setTimeout(() => spieler.vorladen(`${b.id}-hin`), 2500);
