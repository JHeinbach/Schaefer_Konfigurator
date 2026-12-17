/* =====================================================================
   Konfigurator – Rückgängig und Merkliste
   ---------------------------------------------------------------------
   Inhalt
     1. Rückgängig/Wiederholen  2. Merkliste je Produkt (nur auf diesem Gerät, auf ausdrücklichen Klick)
   ===================================================================== */
/**
 * @param {{ esc: (s: any) => string, toast: (t: string, art?: string) => void, dialog: (html: string, f?: Function) => HTMLDialogElement, werte: () => Record<string, string>, setzen: (w: Record<string, string>) => void,
 *   titel: () => string, bild: (w: Record<string, string>) => Promise<string>, produkt: () => string }} o
 */
// Aufgerufen von: app/konfigurator/app.js. Nebenwirkung: localStorage (Merkliste), DOM (Knöpfe, Dialog).
export function createExtras(o) {
  /* 1. Verlauf */
  let stapel = [], vor = [], aktuell = null, still = false;
  const knoepfe = () => { for (const [a, an] of [['rueck', stapel.length], ['vor', vor.length]]) { const b = document.querySelector(`[data-akt="${a}"]`); if (b) b.disabled = !an; } };
  // Verlauf: höchstens 60 Schritte zurück; älteste fallen heraus
  function merken(w) { const s = JSON.stringify(w); if (s === aktuell) return; if (aktuell !== null && !still) { stapel.push(aktuell); if (stapel.length > 60) stapel.shift(); vor = []; } aktuell = s; knoepfe(); }
  // Einen Schritt zurück bzw. vor: Zustand von einem Stapel auf den anderen
  function gehen(von, nach) { const s = von.pop(); if (!s) return; nach.push(aktuell); aktuell = s; still = true; try { o.setzen(JSON.parse(s)); } finally { still = false; } knoepfe(); }

  /* 2. Merkliste */
  const key = () => 'merkliste-' + o.produkt();
  const lesen = () => { try { const l = JSON.parse(localStorage.getItem(key()) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
  // Merkliste: höchstens 24 Einträge je Produkt (mit Vorschaubild als data:-Adresse; mehr füllt den Browserspeicher, meist 5 MB je Seite)
  const schreiben = l => { try { localStorage.setItem(key(), JSON.stringify(l.slice(0, 24))); return true; } catch { return false; } };
  const anzahl = () => { const b = document.querySelector('[data-akt="merkliste"] .zahl'), n = lesen().length; if (b) { b.textContent = n ? String(n) : ''; b.hidden = !n; } };
  // still: aus dem Dialog „Speichern“ – schon Gemerktes nicht noch einmal anlegen und keine Liste öffnen
  const gemerkt = () => { const s = JSON.stringify({ ...o.werte() }); return lesen().some(x => JSON.stringify(x.werte) === s); };
  // Aktuelle Ausführung merken (mit Vorschaubild); still: aus dem Speichern-Dialog, ohne Liste zu öffnen. Rückgabe: ob gespeichert
  async function speichern({ still = false } = {}) {
    const w = { ...o.werte() }, l = lesen(), s = JSON.stringify(w);
    if (l.some(x => JSON.stringify(x.werte) === s)) { if (!still) liste(); return true; }
    const eintrag = { id: crypto.randomUUID?.() || String(Date.now()), titel: o.titel(), werte: w, zeit: Date.now(), bild: '' };
    try { eintrag.bild = await o.bild(w); } catch { /* ohne Bild */ }
    if (!schreiben([eintrag, ...l])) { if (!still) o.toast('Der Speicher dieses Browsers ist voll oder gesperrt.', 'fehler'); return false; }
    anzahl(); return true;
  }
  // Dialog „Gemerkte Ausführungen“: öffnen, löschen, aktuelle merken
  function liste() {
    const d = o.dialog('<h2>Gemerkte Ausführungen</h2><div class="merk"></div><div class="knoepfe"><button class="btn rand" type="button" data-diese>Aktuelle merken</button><button class="btn voll" value="ok">Schließen</button></div>');
    const ort = d.querySelector('.merk');
    const zeichnen = () => {
      const l = lesen();
      ort.innerHTML = l.length ? l.map(x => `<div class="merk-zeile"><button type="button" data-auf="${o.esc(x.id)}">${/^data:image\//.test(x.bild) ? `<img src="${o.esc(x.bild)}" alt="">` : '<i></i>'}<span><b>${o.esc(x.titel)}</b><small>${new Date(x.zeit).toLocaleDateString('de-DE')}</small></span></button><button type="button" class="merk-weg" data-weg="${o.esc(x.id)}" aria-label="Entfernen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`).join('') : '<p>Noch nichts gemerkt. Merken Sie sich Ausführungen, um sie zu vergleichen oder später weiterzumachen.</p>';
    };
    zeichnen();
    d.addEventListener('click', async e => {
      const auf = e.target.closest('[data-auf]'), weg = e.target.closest('[data-weg]');
      if (auf) { const x = lesen().find(q => q.id === auf.dataset.auf); if (x) { o.setzen(x.werte); } d.close(); }
      else if (weg) { schreiben(lesen().filter(q => q.id !== weg.dataset.weg)); zeichnen(); anzahl(); }
      else if (e.target.closest('[data-diese]')) { await speichern(); zeichnen(); }
    });
  }

  return { merken, zurueck: () => gehen(stapel, vor), vor: () => gehen(vor, stapel), speichern, gemerkt, liste, zeigen: anzahl };
}
