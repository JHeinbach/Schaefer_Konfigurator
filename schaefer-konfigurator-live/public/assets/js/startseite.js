/* =====================================================================
   Startseite der Konfigurator-Plattform – Produktauswahl (/ und /produkte)
   ---------------------------------------------------------------------
   Zeigt jedes veröffentlichte Produkt der Betriebseinrichtung als Kachel und führt in seinen Konfigurator.
   Die Liste kommt aus dem Katalog: neues Produkt veröffentlichen genügt, hier ist nichts zu ändern.
   Inhalt
     1. Bilder: gepflegtes Produktbild, sonst echte SCHÄFER-Fotos, zuletzt das 3D-Titelbild
     2. Kachel (ein einzelnes Produkt breit mit mehreren Ausführungen, sonst Raster mit geöffneter Ansicht beim Überfahren)
     3. Laden und Meldungen
   ===================================================================== */
import { productPhotos } from '/shared/produktfotos.js';

const liste = document.getElementById('produkte'), meldung = document.getElementById('meldung');
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };

/* ---------- 1. Bilder ---------- */
const gesehen = {};
function bilder(p) {
  if (p.image && p.imageArt !== 'automatisch') return [p.image];
  const fotos = productPhotos(p, gesehen);
  return fotos.length ? fotos : p.image ? [p.image] : [];
}
function bild(src) {
  const i = el('img'); i.alt = ''; i.decoding = 'async'; i.src = src;
  i.addEventListener('error', () => i.remove());
  return i;
}

/* ---------- 2. Kachel ---------- */
const PFEIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
function kachel(p, einzeln) {
  const li = el('li'), a = el('a', 'kachel'), flaeche = el('span', 'kachel-bild'), text = el('span', 'kachel-text'), los = el('span', 'kachel-los');
  a.href = p.seite;
  const fotos = bilder(p);
  // Fotoreihenfolge: geschlossen, geöffnet, weitere Ausführungen (shared/produktfotos.js)
  if (einzeln && fotos.length >= 4) { flaeche.classList.add('reihe'); flaeche.append(...[fotos[2], fotos[1], fotos[3]].map(bild)); }
  else { flaeche.append(...fotos.slice(0, 2).map(bild)); if (fotos.length > 1) flaeche.classList.add('wechsel'); }
  const name = el('span', 'kachel-name', p.name); name.setAttribute('role', 'heading'); name.setAttribute('aria-level', '2');
  los.innerHTML = `<i>${PFEIL}</i>Konfigurieren`;
  text.append(name);
  const zeile = p.tagline || p.category; if (zeile) text.append(el('span', 'kachel-zeile', zeile));
  text.append(los); a.append(flaeche, text); li.append(a);
  return li;
}

/* ---------- 3. Laden und Meldungen ---------- */
function melden(text, knopf) {
  liste.hidden = true; meldung.hidden = false;
  const p = el('p', '', text + ' Wir beraten Sie gern persönlich: '), tel = el('a', '', '+49 2741 283-770'); tel.href = 'tel:+492741283770';
  p.append(tel); meldung.replaceChildren(p);
  if (knopf) { const b = el('button', 'knopf', 'Erneut versuchen'); b.type = 'button'; b.addEventListener('click', () => { meldung.hidden = true; liste.hidden = false; laden(); }); meldung.append(b); }
}
async function laden() {
  try {
    const r = await fetch('/api/katalog?bereich=betrieb', { headers: { Accept: 'application/json' } });
    if (r.status === 401) { location.reload(); return; }   // Vorschauzugang abgelaufen: die Zugangsseite erklärt es
    if (!r.ok) throw new Error('Katalog ' + r.status);
    const produkte = (await r.json()).items.filter(p => p.live && p.seite);
    if (!produkte.length) { melden('Zurzeit ist kein Produkt zum Konfigurieren freigegeben.'); return; }
    liste.dataset.anzahl = String(Math.min(produkte.length, 3));
    liste.replaceChildren(...produkte.map(p => kachel(p, produkte.length === 1)));
  } catch (e) {
    console.error(e);
    melden('Die Produkte konnten nicht geladen werden.', true);
  } finally { liste.removeAttribute('aria-busy'); }
}
laden();
