/* =====================================================================
   Konfigurator – Warenkorb: mehrere Ausführungen sammeln und gemeinsam anfragen
   ---------------------------------------------------------------------
   Inhalt
     1. Speicher: nur in diesem Browser (localStorage „warenkorb“), höchstens MAX Positionen. Wie die Merkliste
        notwendig für eine ausdrücklich gewählte Funktion – deshalb ohne Vorsilbe „ks-“ (die steht für Komfort-Werte,
        die nur mit Zustimmung gespeichert werden, siehe app/einwilligung.js)
     2. Positionen: hinzufügen, ersetzen (nach „Bearbeiten“), Stückzahl, entfernen, leeren; Zähler im Kopf
     3. Ansicht in der Seitenleiste und im Schritt „Anfrage“: Liste mit Bild, Kurzbeschreibung, Konfigurationscode, Stückzahl,
        Bearbeiten, Entfernen; die gerade hinzugefügte Position leuchtet kurz auf
   Eine Position ist eine Ausführung (Merkmale samt Innenausstattung/Sonderausführung „_innen“ und Zubehör „_zub“) mit Bild
   und Stückzahl. Einmal hineingelegt, ändert sie sich nur über „Ersetzen“ nach dem Bearbeiten. Die Anfrage
   (app.js) sendet alle Positionen an /api/anfrage – der Server legt je Position einen Vorgang an.
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (createWarenkorb). Nebenwirkung: localStorage, DOM (Zähler).
const KEY = 'warenkorb';
const STIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
const EIMER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>';
/** So viele Ausführungen gehen in eine Anfrage (wie MAX_POSITIONEN in server/anfragen.js; bei Änderung beide anpassen) */
const MAX = 12;

/**
 * @typedef {{ id: string, zustand: Record<string, string>, titel: string, kurz: string, code: string, typ?: string, hinweis: string, bild: string, menge: number, zeit: number }} Position
 *   zustand: Merkmale samt „_innen“ (Kurzform der Sonderausführung); hinweis: Innenleben als Text für den Vertrieb
 * @param {{ esc: (s: any) => string, onHinweis?: (t: string) => void }} o
 */
export function createWarenkorb(o) {
  /* 1. Speicher */
  /** @returns {Position[]} */
  const lesen = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l.filter(x => x && x.id && x.zustand) : []; } catch { return []; } };
  /** @param {Position[]} l */
  const schreiben = l => {
    try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { return false; }
    zaehler();
    return true;
  };
  const schluessel = (/** @type {Record<string, string>} */ z) => JSON.stringify(Object.keys(z).sort().map(k => [k, z[k]]));
  // Zähler und Beschriftung der Warenkorb-Knöpfe auffrischen
  function zaehler() {
    const n = lesen().length;
    for (const b of document.querySelectorAll('[data-akt="warenkorb"]')) {
      const z = b.querySelector('.zahl'); if (z) { z.textContent = n ? String(n) : ''; z.hidden = !n; }
      b.setAttribute('aria-label', n ? `Warenkorb, ${n} ${n === 1 ? 'Ausführung' : 'Ausführungen'}` : 'Warenkorb, leer');
    }
  }

  /* 2. Positionen */
  // Stückzahl 1–999 (wie server/anfragen.js)
  const menge = (/** @type {unknown} */ n) => Math.max(1, Math.min(999, Math.round(Number(n)) || 1));
  const api = {
    MAX, zaehler, lesen,
    anzahl: () => lesen().length,
    stueck: () => lesen().reduce((a, x) => a + menge(x.menge), 0),
    /** Position mit genau dieser Ausführung @param {Record<string, string>} zustand */
    finden: zustand => lesen().find(x => schluessel(x.zustand) === schluessel(zustand)) || null,
    holen: (/** @type {string} */ id) => lesen().find(x => x.id === id) || null,
    /** @param {Omit<Position, 'id' | 'zeit'>} p @returns {Position | null} null: voll oder Speicher gesperrt */
    hinzufuegen(p) {
      const l = lesen(), da = l.find(x => schluessel(x.zustand) === schluessel(p.zustand));
      if (da) return da;
      if (l.length >= MAX) return null;
      const neu = { ...p, menge: menge(p.menge), id: crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(36).slice(2), zeit: Date.now() };
      return schreiben([...l, neu]) ? neu : null;
    },
    /** Bearbeitete Position übernehmen (Stückzahl und Platz in der Liste bleiben) @param {string} id @param {Omit<Position, 'id' | 'zeit' | 'menge'>} p */
    ersetzen(id, p) { const l = lesen(), i = l.findIndex(x => x.id === id); if (i < 0) return null; l[i] = { ...l[i], ...p, zeit: Date.now() }; return schreiben(l) ? l[i] : null; },
    setzeMenge(/** @type {string} */ id, /** @type {unknown} */ n) {
      const l = lesen(), x = l.find(q => q.id === id); if (!x) return 0;
      const alt = x.menge; x.menge = menge(n);
      if (schreiben(l)) return x.menge;
      o.onHinweis?.('Die Stückzahl konnte nicht gespeichert werden. Bitte den Browserspeicher prüfen.');
      return alt;
    },
    entfernen: (/** @type {string} */ id) => schreiben(lesen().filter(x => x.id !== id)),
    leeren: () => schreiben([]),

    /* 3. Ansicht */
    /** Liste für Seitenleiste und Schritt „Anfrage“ (code: Konfigurationscode zeigen)
        @param {{ bearbeitet?: string | null, gesperrt?: boolean, neu?: string | null, code?: boolean }} [a] */
    listeHtml({ bearbeitet = null, gesperrt = false, neu = null, code = true } = {}) {
      const l = lesen(), e = o.esc, aus = gesperrt ? ' disabled' : '';
      // Bild groß, Text knapp: Merkmale ohne RAL-Nummern, höchstens zwei Zeilen
      const titel = (/** @type {string} */ t) => String(t || ''), kurz = (/** @type {string} */ t) => String(t || '').replace(/\s*\(RAL [^)]*\)/g, '');
      return `<ul class="korb-liste">${l.map((x, i) => `<li class="korb-pos${x.id === bearbeitet ? ' bearbeitet' : ''}${x.id === neu ? ' neu' : ''}" data-korb="${e(x.id)}">
        <figure>${/^data:image\//.test(x.bild) ? `<img src="${e(x.bild)}" alt="">` : ''}<span class="korb-nr" aria-label="Position ${i + 1}">${i + 1}</span></figure>
        <div class="korb-text">${x.id === bearbeitet ? '<small>In Bearbeitung</small>' : ''}<b>${e(titel(x.titel))}</b><p>${e(kurz(x.kurz))}</p>${x.typ ? `<p class="korb-code">${e(x.typ)}</p>` : ''}${code && x.code ? `<p class="korb-code">${e(x.code)}</p>` : ''}</div>
        <div class="korb-tun">
          <div class="stepper klein" role="group" aria-label="Stückzahl Position ${i + 1}"><button type="button" data-korb-menge="-1" aria-label="Eins weniger"${aus}>−</button><input type="number" min="1" max="999" inputmode="numeric" value="${menge(x.menge)}" aria-label="Stückzahl Position ${i + 1}" data-korb-eingabe${aus}><button type="button" data-korb-menge="1" aria-label="Eins mehr"${aus}>+</button></div>
          <div class="korb-knoepfe"><button type="button" class="korb-ic" data-korb-bearbeiten aria-label="Position ${i + 1} bearbeiten" title="Bearbeiten"${aus}>${STIFT}</button><button type="button" class="korb-ic weg" data-korb-weg aria-label="Position ${i + 1} entfernen" title="Entfernen"${aus}>${EIMER}</button></div>
        </div></li>`).join('')}</ul>`;
    },
  };
  return api;
}
