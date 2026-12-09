/* =====================================================================
   Kleiderspind KL26 – Rückgängig, Merkliste und Weg in den Raumplaner
   ---------------------------------------------------------------------
   Keine vorkonfigurierten Vorlagen mehr (Jakob, 03.12.2026): Jeder Spind entsteht Schritt für Schritt.
   Inhalt
     1. Rückgängig/Wiederholen  2. Merkliste (nur auf diesem Gerät, auf ausdrücklichen Klick)
     3. Im Raum aufstellen, Rückkehr in einen Raum (raum-uebergabe.js)
   ===================================================================== */
import { uebergabeLesen, uebergabeSpeichern } from '/assets/js/raum-uebergabe.js';
import { produktKonfiguration } from '/shared/raum-produkte.js';

const KEY = 'spind-merkliste', PFEIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const RAUM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3z"/><path d="M11 4v7M11 15v5M11 11h4M19 11h2"/></svg>';
/**
 * @param {{ esc: (s: any) => string, toast: (t: string, art?: string) => void, dialog: (html: string, f?: Function) => HTMLDialogElement, werte: () => Record<string, string>, setzen: (w: Record<string, string>) => void,
 *   titel: () => string, bild: (w: Record<string, string>) => Promise<string>, masse: () => any, def: () => any }} o
 */
export function createExtras(o) {
  /* 1. Verlauf */
  let stapel = [], vor = [], aktuell = null, still = false;
  const knoepfe = () => { for (const [a, an] of [['rueck', stapel.length], ['vor', vor.length]]) { const b = document.querySelector(`[data-akt="${a}"]`); if (b) b.disabled = !an; } };
  function merken(w) { const s = JSON.stringify(w); if (s === aktuell) return; if (aktuell !== null && !still) { stapel.push(aktuell); if (stapel.length > 60) stapel.shift(); vor = []; } aktuell = s; knoepfe(); }
  function gehen(von, nach) { const s = von.pop(); if (!s) return; nach.push(aktuell); aktuell = s; still = true; try { o.setzen(JSON.parse(s)); } finally { still = false; } knoepfe(); }

  /* 2. Merkliste */
  const lesen = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
  const schreiben = l => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 24))); return true; } catch { return false; } };
  const anzahl = () => { const b = document.querySelector('[data-akt="merkliste"] .zahl'), n = lesen().length; if (b) { b.textContent = n ? String(n) : ''; b.hidden = !n; } };
  // still: aus dem Dialog „Speichern“ – schon Gemerktes nicht noch einmal anlegen und keine Liste öffnen
  const gemerkt = () => { const s = JSON.stringify({ ...o.werte() }); return lesen().some(x => JSON.stringify(x.werte) === s); };
  async function speichern({ still = false } = {}) {
    const w = { ...o.werte() }, l = lesen(), s = JSON.stringify(w);
    if (l.some(x => JSON.stringify(x.werte) === s)) { if (!still) liste(); return true; }
    const eintrag = { id: crypto.randomUUID?.() || String(Date.now()), titel: o.titel(), werte: w, zeit: Date.now(), bild: '' };
    try { eintrag.bild = await o.bild(w); } catch { /* ohne Bild */ }
    if (!schreiben([eintrag, ...l])) { if (!still) o.toast('Der Speicher dieses Browsers ist voll oder gesperrt.', 'fehler'); return false; }
    anzahl(); return true;
  }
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

  /* 3. Raum */
  const raumId = new URLSearchParams(location.search).get('raum'), paket = uebergabeLesen(raumId);
  const raumHtml = () => `<a class="raum-karte" href="/raum" data-akt="raum"><span class="rk-ic">${RAUM}</span><span><b>${paket ? 'In den Raum übernehmen' : 'Im Raum aufstellen'}</b><small>${paket ? 'Zurück zur Planung mit dieser Ausführung' : 'Grundriss hochladen, Spinde platzieren, ganze Reihen planen'}</small></span>${PFEIL}</a>`;
  function raum() {
    try {
      const m = o.masse(); if (!m) throw new Error('Das 3D-Modell wird noch aufgebaut. Bitte kurz warten.');
      const { _innen, ...w } = o.werte(), bank = w.unterbau === 'sitzbank', def = o.def();   // Innenleben bleibt im Konfigurator (der Raumplaner zeigt Spinde ohne Innenleben)
      const konfiguration = produktKonfiguration({ produktId: def.id, bereich: 'betrieb', name: o.titel(), produktVersion: def._version, werte: w,
        masse: { breite: m.breite, hoehe: m.hoehe, tiefe: m.tiefe, korpusTiefe: bank ? 500 : m.tiefe, abteile: Number(w['anzahl-abteile']) || 0, abteilbreite: Number(w.abteilbreite) || 0, sitzbank: bank, bankTiefe: bank ? Math.max(0, m.tiefe - 500) : 0 } });
      const id = uebergabeSpeichern({ ...paket, konfiguration, fertig: true }, paket ? raumId : undefined);
      location.href = '/raum?bereich=betrieb&uebernahme=' + id;
    } catch (e) { o.toast(e.message, 'fehler'); }
  }
  anzahl();
  return { merken, zurueck: () => gehen(stapel, vor), vor: () => gehen(vor, stapel), speichern, gemerkt, liste, raumHtml, raum, ausRaum: paket };
}
