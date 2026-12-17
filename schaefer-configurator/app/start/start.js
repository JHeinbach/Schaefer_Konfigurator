/* =====================================================================
   Produktauswahl (/ und /produkte)
   ---------------------------------------------------------------------
   Jedes veröffentlichte Produkt ist eine Kachel. Darin wechseln sich seine Ausführungen ab („startseite“ in produkt.json: Foto,
   kurzer Text, Auswahl). Ein Klick öffnet den Konfigurator genau mit der Ausführung, die gerade zu sehen ist.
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
  const li = el('li'), a = el('a', 'kachel'), flaeche = el('span', 'kachel-bild'), text = el('span', 'kachel-text'), los = el('span', 'kachel-los');
  const name = el('span', 'kachel-name', p.name); name.setAttribute('role', 'heading'); name.setAttribute('aria-level', '2');
  los.innerHTML = PFEIL; text.append(name);
  const zeile = p.zeile || p.kategorie; if (zeile) text.append(el('span', 'kachel-zeile', zeile));
  const bilder = p.bilder.map((b, i) => { const img = el('img', /\.(webp|png)$/i.test(b.bild) ? 'frei' : ''); img.alt = ''; img.decoding = 'async'; if (i) img.loading = 'lazy'; img.src = b.bild; return img; });
  flaeche.append(...bilder);
  const jetzt = el('span', 'kachel-jetzt'), punkte = el('span', 'punkte'), wort = el('span', '', p.bilder[0]?.text || '');
  jetzt.setAttribute('aria-hidden', 'true'); punkte.append(...bilder.map(() => el('i')));
  if (bilder.length > 1) { jetzt.append(punkte, wort); text.append(jetzt); }
  text.append(los); a.append(flaeche, text); li.append(a);

  let i = -1;
  // Ausführung n zeigen; der Link öffnet den Konfigurator mit genau dieser Auswahl
  function zeigen(n) {
    bilder[i]?.classList.replace('da', 'weg'); const alt = bilder[i]; if (alt) setTimeout(() => alt.classList.remove('weg'), 900);
    i = n; bilder[i]?.classList.remove('weg'); bilder[i]?.classList.add('da');
    [...punkte.children].forEach((x, k) => x.classList.toggle('da', k === i));
    const b = p.bilder[i]; a.href = `/${encodeURIComponent(p.adresse)}${b && Object.keys(b.werte).length ? '?' + new URLSearchParams(b.werte) : ''}`;
    if (b && wort.textContent !== b.text) { wort.classList.add('wechselt'); setTimeout(() => { wort.textContent = b.text; wort.classList.remove('wechselt'); }, 300); }
  }
  zeigen(0);
  // Wechsel steht still, solange jemand die Kachel ansieht (Maus, Tastatur), der Tab verdeckt ist oder weniger Bewegung gewünscht ist
  if (bilder.length > 1) setTimeout(() => { const uhr = setInterval(() => {
    if (!a.isConnected) { clearInterval(uhr); return; }
    if (ruhig.matches || document.hidden || a.matches(':hover, :focus-visible')) return;
    const n = (i + 1) % bilder.length, b = bilder[n]; b.loading = 'eager'; if (b.complete && b.naturalWidth) zeigen(n);
  }, WECHSEL); }, nr * 700);   // mehrere Kacheln wechseln versetzt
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
  try {
    const r = await fetch('/api/katalog'); if (r.status === 401) { location.reload(); return; }   // Zugang abgelaufen → Zugangsseite
    if (!r.ok) throw new Error('Katalog ' + r.status);
    const { produkte, telefon } = await r.json(); beratung(telefon, produkte.length);
    if (!produkte.length) { melden('Zurzeit ist kein Produkt zum Konfigurieren freigegeben.'); return; }
    zeichnen(produkte); addEventListener('hashchange', () => zeichnen(produkte));
  } catch (e) { console.error(e); melden('Die Produkte konnten nicht geladen werden.', true); }
  finally { liste.removeAttribute('aria-busy'); }
}
laden();
