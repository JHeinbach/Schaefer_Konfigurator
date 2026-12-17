/* =====================================================================
   Produktauswahl (/ und /produkte)
   ---------------------------------------------------------------------
   Jedes veröffentlichte Produkt ist eine Kachel. Darin wechseln sich seine Ausführungen ab („startseite“ in produkt.json: Foto
   und Auswahl), auch während die Maus darauf liegt. Ein Klick öffnet den Konfigurator genau mit der Ausführung, die gerade zu sehen ist.
   Inhalt: 1. Kachel mit wechselnden Ausführungen  2. Kategorien  3. Laden und Meldungen
   ===================================================================== */
// Geladen von app/start.html. Daten: GET /api/katalog (server/produkte.js katalog, telefonAller). Nebenwirkung: nur DOM.
const liste = document.getElementById('produkte'), meldung = document.getElementById('meldung');
// Element mit Klasse und Text anlegen
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 1. Kachel ---------- */
// WECHSEL 3600 ms: so lange steht jede Ausführung in der Kachel; länger = ruhiger. Kacheln starten je 700 ms versetzt, Ausblenden 900 ms.
const WECHSEL = 3600, PFEIL = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></i>Konfigurieren';
// Kachel eines Produkts mit wechselnden Ausführungen; nr versetzt den Wechsel
function kachel(p, nr) {
  const li = el('li', 'kachel'), flaeche = el('span', 'kachel-bild'), text = el('div', 'kachel-text'), a = el('a', 'kachel-los');
  const name = el('h2', 'kachel-name', p.name);
  a.innerHTML = PFEIL;
  text.append(name);
  const zeile = p.zeile || p.kategorie; if (zeile) text.append(el('span', 'kachel-zeile', zeile));
  const bilder = p.bilder.map((b, i) => {
    const img = el('img', /\.(webp|png)$/i.test(b.bild) ? 'frei' : '');
    img.alt = ''; img.decoding = 'async';
    if (i || nr > 2) img.loading = 'lazy'; else if (!nr) img.fetchPriority = 'high';
    return img;
  });
  const wahl = el('div', 'kachel-jetzt'), pause = el('button', 'pause');
  wahl.setAttribute('role', 'group'); wahl.setAttribute('aria-label', 'Ausführungen von ' + p.name);
  let i = -1, angehalten = false, wunsch = 0;
  const beschriftung = n => p.bilder[n]?.text || 'Ausführung ' + (n + 1);
  function anhalten(an) {
    angehalten = an;
    pause.setAttribute('aria-label', an ? 'Bildwechsel starten' : 'Bildwechsel anhalten');
    pause.title = pause.getAttribute('aria-label'); pause.classList.toggle('start', an);
  }
  function zeigen(n) {
    if (i === n) return;
    const alt = bilder[i];
    if (alt) { alt.classList.replace('da', 'weg'); setTimeout(() => alt.classList.remove('weg'), 900); }
    i = n;
    bilder[i]?.classList.remove('weg'); bilder[i]?.classList.add('da');
    punkte.forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
    const b = p.bilder[i];
    a.href = `/${encodeURIComponent(p.adresse)}${b && Object.keys(b.werte).length ? '?' + new URLSearchParams(b.werte) : ''}`;
    a.setAttribute('aria-label', [p.name, b?.text, 'konfigurieren'].filter(Boolean).join(' '));
  }
  const punkte = bilder.map((img, n) => {
    const knopf = el('button', 'punkt'); knopf.type = 'button';
    knopf.title = beschriftung(n); knopf.setAttribute('aria-label', knopf.title);
    knopf.addEventListener('click', () => {
      anhalten(true); wunsch = n; img.loading = 'eager';
      if (img.complete && img.naturalWidth) zeigen(n);
    });
    img.addEventListener('load', () => { if (wunsch === n || punkte[i]?.hidden) zeigen(n); });
    img.addEventListener('error', () => {
      knopf.hidden = true; img.hidden = true;
      const ersatz = punkte.findIndex(x => !x.hidden);
      if (punkte.filter(x => !x.hidden).length < 2) wahl.hidden = true;
      if (ersatz < 0) { flaeche.hidden = true; li.classList.add('ohne-bild'); }
      else if (i === n || wunsch === n) { wunsch = ersatz; bilder[ersatz].loading = 'eager'; zeigen(ersatz); }
    });
    return knopf;
  });
  if (bilder.length > 1) {
    pause.type = 'button'; anhalten(false);
    pause.addEventListener('click', () => anhalten(!angehalten));
    wahl.append(...punkte, pause); text.append(wahl);
  }
  text.append(a); li.append(flaeche, text); flaeche.append(...bilder);
  if (!bilder.length) { flaeche.hidden = true; li.classList.add('ohne-bild'); }
  zeigen(0);
  bilder.forEach((img, n) => { img.src = p.bilder[n].bild; });
  // Bei direkter Auswahl bleibt genau diese Ausführung verlinkt, auch auf Touchgeräten.
  if (bilder.length > 1) setTimeout(() => {
    const uhr = setInterval(() => {
      if (!li.isConnected) { clearInterval(uhr); return; }
      if (angehalten || ruhig.matches || document.hidden || li.querySelector(':focus-visible') || li.matches(':active')) return;
      for (let k = 1; k < bilder.length; k++) {
        const n = (i + k) % bilder.length;
        if (punkte[n].hidden) continue;
        wunsch = n; bilder[n].loading = 'eager';
        if (bilder[n].complete && bilder[n].naturalWidth) zeigen(n);
        break;
      }
    }, WECHSEL);
  }, nr * 700);
  return li;
}

/* ---------- 2. Kategorien ----------
   Ab fünf Produkten aus mindestens zwei Kategorien: Auswahl über den Kacheln. Die Kategorie steht in der Adresse (/#werkstattschraenke), so lässt sie sich verlinken. */
// Kategorie-Leiste erst ab 5 Produkten aus mindestens 2 Kategorien; kennung(): Kategorie → Adressteil (#werkstattschraenke)
const AB = 5, kennung = t => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Kategorien und Kacheln zeichnen (Kategorie aus der Adresse #…)
function zeichnen(produkte) {
  const kategorien = [...new Set(produkte.map(p => p.kategorie).filter(Boolean))], filtern = produkte.length >= AB && kategorien.length > 1, gewaehlt = filtern && kategorien.find(k => kennung(k) === location.hash.slice(1)) || '';
  const leiste = document.getElementById('kategorien'); leiste.hidden = !filtern;
  if (filtern) leiste.replaceChildren(...['', ...kategorien].map(k => { const a = el('a', '', k || 'Alle'); a.href = '#' + kennung(k); if (k === gewaehlt) a.setAttribute('aria-current', 'true'); return a; }));
  const l = produkte.filter(p => !gewaehlt || p.kategorie === gewaehlt);
  liste.dataset.anzahl = String(Math.min(l.length, 3)); liste.replaceChildren(...l.map(kachel));
}

/* ---------- 3. Laden und Meldungen ---------- */
function melden(text, knopf) {
  liste.hidden = true; meldung.hidden = false;
  // Beratungsnummer bei Fehlern fest im Code (wie STANDARD in server/bereiche.js); ändert sich die Nummer, auch hier anpassen
  const p = el('p', '', text + ' Wir beraten Sie gern persönlich: '), tel = el('a', '', '+49 2741 283-770'); tel.href = 'tel:+492741283770';
  p.append(tel); meldung.replaceChildren(p);
  if (knopf) { const b = el('button', 'knopf', 'Erneut versuchen'); b.type = 'button'; b.addEventListener('click', () => { meldung.hidden = true; liste.hidden = false; laden(); }); meldung.append(b); }
}
/** Beratungsnummer oben: Haben die Geschäftsbereiche verschiedene, steht sie erst beim Produkt */
function beratung(nummer, anzahl) {
  const a = document.querySelector('.tel'), s = a.querySelector('span');
  if (!nummer) { a.hidden = anzahl > 0; return; }
  a.href = 'tel:' + nummer.replace(/[^+0-9]/g, ''); a.title = `Beratung ${nummer}`; s.replaceChildren(s.querySelector('small'), nummer);
}
// Katalog laden; bei 401 (Zugang abgelaufen) neu laden, bei Fehler Meldung mit „Erneut versuchen“
async function laden() {
  liste.setAttribute('aria-busy', 'true');
  try {
    const r = await fetch('/api/katalog', { signal: AbortSignal.timeout?.(15000) }); if (r.status === 401) { location.reload(); return; }   // Zugang abgelaufen → Zugangsseite
    if (!r.ok) throw new Error('Katalog ' + r.status);
    const { produkte, telefon } = await r.json(); beratung(telefon, produkte.length);
    if (!produkte.length) { melden('Zurzeit ist kein Produkt zum Konfigurieren freigegeben.'); return; }
    zeichnen(produkte); addEventListener('hashchange', () => zeichnen(produkte));
  } catch (e) { console.error(e); melden('Die Produkte konnten nicht geladen werden.', true); }
  finally { liste.removeAttribute('aria-busy'); }
}
laden();
