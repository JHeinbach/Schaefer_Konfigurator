/* =====================================================================
   Startseite der Konfigurator-Plattform – Produktauswahl (/ und /produkte)
   ---------------------------------------------------------------------
   Jedes veröffentlichte Produkt der Betriebseinrichtung ist eine Kachel; darin wechseln sich echte Fotos seiner Ausführungen ab.
   Die Liste kommt aus dem Katalog, die Fotos aus shared/produktfotos.js (ein gepflegtes Produktbild geht vor).
   Inhalt: 1. Kachel mit wechselnden Ausführungen  2. Laden und Meldungen
   ===================================================================== */
import { productPhotos } from '/shared/produktfotos.js';

/** Kurzer Text und Auswahl zu den Fotos des KL26 – ein Klick öffnet genau die Ausführung, die zu sehen ist */
const g = { produktgruppe: 'kl26', abteilbreite: '300', gehaeusefarbe: '7035', tuerfarbe: '7035' };
const AUSFUEHRUNGEN = {
  'spind-sitzbank-offen': ['3 Abteile mit Sitzbank', { ...g, 'anzahl-abteile': '3', unterbau: 'sitzbank', tuermuster: 's-lochung' }],
  'spind-sockel-4': ['4 Abteile auf Sockel', { ...g, 'anzahl-abteile': '4', unterbau: 'sockel', tuermuster: 's-lochung' }],
  'spind-2-abteile': ['2 Abteile mit Kiemen', { ...g, 'anzahl-abteile': '2', unterbau: 'bodenstehend', tuermuster: 'kiemen' }],
  'spind-fuesse': ['3 Abteile auf Füßen', { ...g, 'anzahl-abteile': '3', unterbau: 'fuesse', tuermuster: 's-lochung' }],
  'spind-sockel': ['3 Abteile auf Sockel', { ...g, 'anzahl-abteile': '3', unterbau: 'sockel', tuermuster: 's-lochung' }],
};
const gesehen = {};
function bilder(p) {
  const fotos = p.image && p.imageArt !== 'automatisch' ? [p.image] : productPhotos(p, gesehen), l = fotos.length ? fotos : p.image ? [p.image] : [];
  return l.map(bild => { const [text, werte] = (p.id === 'kleiderspind-ba26' && AUSFUEHRUNGEN[bild.split('/').pop().replace('.webp', '')]) || ['', {}]; return { bild, text, werte }; });
}

const liste = document.getElementById('produkte'), meldung = document.getElementById('meldung');
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 1. Kachel ---------- */
const WECHSEL = 3600, PFEIL = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></i>Konfigurieren';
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
  function zeigen(n) {
    bilder[i]?.classList.replace('da', 'weg'); const alt = bilder[i]; if (alt) setTimeout(() => alt.classList.remove('weg'), 900);
    i = n; bilder[i]?.classList.remove('weg'); bilder[i]?.classList.add('da');
    [...punkte.children].forEach((x, k) => x.classList.toggle('da', k === i));
    const b = p.bilder[i]; a.href = `${p.seite}${b && Object.keys(b.werte).length ? (p.seite.includes('?') ? '&' : '?') + new URLSearchParams(b.werte) : ''}`;
    if (b && wort.textContent !== b.text) { wort.classList.add('wechselt'); setTimeout(() => { wort.textContent = b.text; wort.classList.remove('wechselt'); }, 300); }
  }
  zeigen(0);
  // Wechsel steht still, solange jemand die Kachel ansieht (Maus, Tastatur), der Tab verdeckt ist oder weniger Bewegung gewünscht ist
  if (bilder.length > 1) setTimeout(() => setInterval(() => {
    if (ruhig.matches || document.hidden || a.matches(':hover, :focus-visible')) return;
    const n = (i + 1) % bilder.length, b = bilder[n]; b.loading = 'eager'; if (b.complete && b.naturalWidth) zeigen(n);
  }, WECHSEL), nr * 700);   // mehrere Kacheln wechseln versetzt
  return li;
}

/* ---------- 2. Laden und Meldungen ---------- */
function melden(text, knopf) {
  liste.hidden = true; meldung.hidden = false;
  const p = el('p', '', text + ' Wir beraten Sie gern persönlich: '), tel = el('a', '', '+49 2741 283-770'); tel.href = 'tel:+492741283770';
  p.append(tel); meldung.replaceChildren(p);
  if (knopf) { const b = el('button', 'knopf', 'Erneut versuchen'); b.type = 'button'; b.addEventListener('click', () => { meldung.hidden = true; liste.hidden = false; laden(); }); meldung.append(b); }
}
async function laden() {
  try {
    const r = await fetch('/api/katalog?bereich=betrieb');
    if (r.status === 401) { location.reload(); return; }   // Vorschauzugang abgelaufen: die Zugangsseite erklärt es
    if (!r.ok) throw new Error('Katalog ' + r.status);
    const produkte = (await r.json()).items.filter(p => p.live && p.seite).map(p => ({ name: p.name, seite: p.seite, zeile: p.tagline, kategorie: p.category, bilder: bilder(p) }));
    if (!produkte.length) { melden('Zurzeit ist kein Produkt zum Konfigurieren freigegeben.'); return; }
    liste.dataset.anzahl = String(Math.min(produkte.length, 3)); liste.replaceChildren(...produkte.map(kachel));
  } catch (e) { console.error(e); melden('Die Produkte konnten nicht geladen werden.', true); }
  finally { liste.removeAttribute('aria-busy'); }
}
laden();
