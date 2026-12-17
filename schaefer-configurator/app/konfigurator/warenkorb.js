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
     4. Schlüssel (ohne Konto): Warenkorb unter einem Schlüssel speichern (erzeugt oder selbst ausgedacht) und auf jedem Gerät
        öffnen (/api/warenkorb/*, server/warenkorb.js). Verbunden: jede Änderung wird kurz danach gespeichert,
        beim Zurückkehren zur Seite der neueste Stand geholt. Beim Öffnen wird der Warenkorb dieses Geräts dazugelegt.
        Verbindung in localStorage „warenkorb-schluessel“ (notwendig für die gewählte Funktion, wie der Warenkorb)
   Eine Position ist eine Ausführung (Merkmale samt Innenausstattung/Sonderausführung „_innen“ und Zubehör „_zub“) mit Bild
   und Stückzahl. Einmal hineingelegt, ändert sie sich nur über „Ersetzen“ nach dem Bearbeiten. Die Anfrage
   (app.js) sendet alle Positionen an /api/anfrage – der Server legt je Position einen Vorgang an.
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (createWarenkorb). Nebenwirkung: localStorage, Netz (/api/warenkorb/*), DOM (Zähler).
const KEY = 'warenkorb', VERB = 'warenkorb-schluessel';
const STIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
const EIMER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>';
// MAX 12 steht dreimal: hier, MAX_POSITIONEN in server/warenkorb.js und in server/anfragen.js; bei Änderung alle anpassen.
/** So viele Ausführungen gehen in eine Anfrage (wie MAX_POSITIONEN in server/warenkorb.js) */
const MAX = 12;

/**
 * @typedef {{ id: string, zustand: Record<string, string>, titel: string, kurz: string, code: string, typ?: string, hinweis: string, bild: string, menge: number, zeit: number }} Position
 *   zustand: Merkmale samt „_innen“ (Kurzform der Sonderausführung); hinweis: Innenleben als Text für den Vertrieb
 * @param {{ esc: (s: any) => string, api?: (url: string, opt?: any) => Promise<any>, onExtern?: () => void, onHinweis?: (t: string) => void }} o
 *   api: Aufruf des Servers (app.js); onExtern: Warenkorb wurde von außen geändert (anderes Gerät) – neu zeichnen
 */
export function createWarenkorb(o) {
  /* 1. Speicher */
  /** @returns {Position[]} */
  const lesen = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l.filter(x => x && x.id && x.zustand) : []; } catch { return []; } };
  /** @param {Position[]} l */
  const schreiben = (l, abgleichen = true) => {
    try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { return false; }
    stand++; zaehler();
    const v = verbindung();
    if (abgleichen && v) {
      // Auch nach einem Seitenwechsel hat eine noch nicht übertragene Änderung Vorrang.
      verbSetzen({ ...v, offen: crypto.randomUUID?.() || String(Date.now()) });
      planen();
    }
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

  /* 4. Schlüssel (Teil 1: Abgleich) */
  /** @returns {{ schluessel: string, nummer: number, eigen?: boolean } | null} */
  const verbindung = () => { try { const v = JSON.parse(localStorage.getItem(VERB) || 'null'); return v && v.schluessel ? v : null; } catch { return null; } };
  const verbSetzen = (/** @type {any} */ v) => {
    try { if (v) localStorage.setItem(VERB, JSON.stringify(v)); else localStorage.removeItem(VERB); }
    catch { throw new Error('Der Browser kann den Warenkorbschlüssel nicht speichern. Bitte den Browserspeicher prüfen.'); }
  };
  let uhr = 0, laedt = false, sendet = false, stand = 0;
  // Änderungen 600 ms nach der letzten Änderung hochladen (mehrere Klicks = ein Aufruf); kürzer = schneller auf anderen Geräten, mehr Aufrufe
  const planen = () => { clearTimeout(uhr); uhr = setTimeout(hochladen, 600); };
  // Verbindung lösen; die Auswahl auf diesem Gerät bleibt
  function trennen() { clearTimeout(uhr); uhr = 0; stand++; verbSetzen(null); zaehler(); }
  function fehlt() {
    trennen(); o.onHinweis?.('Der gespeicherte Warenkorb wurde nicht gefunden. Die lokale Auswahl bleibt erhalten.'); o.onExtern?.();
  }
  // Verbundenen Warenkorb auf dem Server speichern; fehlt er dort, Verbindung lösen
  async function hochladen() {
    clearTimeout(uhr); uhr = 0;
    const v = verbindung();
    if (!v?.offen || !o.api || sendet) return;
    sendet = true;
    try {
      const r = await o.api('/api/warenkorb/speichern', { method: 'POST', body: { schluessel: v.schluessel, positionen: lesen() } });
      if (verbindung()?.offen === v.offen) verbSetzen({ ...v, nummer: r.nummer, offen: undefined });
    } catch (e) {
      if (verbindung()?.offen !== v.offen) return;
      if (/** @type {any} */ (e).code === 'warenkorb_fehlt') fehlt();
      else o.onHinweis?.('Die Änderung ist auf diesem Gerät gespeichert. Der Abgleich wird bei der nächsten Verbindung wiederholt.');
    } finally {
      sendet = false;
      const neu = verbindung()?.offen;
      if (neu && neu !== v.offen) planen();
    }
  }
  /** Server-Stand und Warenkorb dieses Geräts zusammenführen: Server zuerst, dazu was hier neu ist (gleiche Ausführung nur einmal) */
  const zusammen = (/** @type {Position[]} */ server, /** @type {Position[]} */ hier) => {
    const l = [...server], da = new Set(server.map(x => schluessel(x.zustand))); let dazu = 0;
    for (const x of hier) if (!da.has(schluessel(x.zustand))) {
      if (l.length >= MAX) throw new Error(`Zusammen wären es mehr als ${MAX} Ausführungen. Bitte zuerst einige Positionen anfragen oder entfernen. Beide Warenkörbe bleiben erhalten.`);
      l.push(x); da.add(schluessel(x.zustand)); dazu++;
    }
    return { l, dazu };
  };
  /** Neuesten Stand holen (beim Start und beim Zurückkehren zur Seite) – nicht, solange eine eigene Änderung unterwegs ist */
  async function aktualisieren() {
    const v = verbindung(); if (!v || !o.api || uhr || laedt || sendet) return;
    if (v.offen) return hochladen();
    const vorher = stand, alt = JSON.stringify(lesen());
    const gleich = () => vorher === stand && verbindung()?.schluessel === v.schluessel && !verbindung()?.offen && alt === JSON.stringify(lesen());
    laedt = true;
    try {
      const r = await o.api('/api/warenkorb/oeffnen', { method: 'POST', body: { schluessel: v.schluessel } });
      if (!gleich()) return;
      if (JSON.stringify(r.positionen) !== alt) {
        if (schreiben(r.positionen, false)) o.onExtern?.();
        else o.onHinweis?.('Der Browser hat zu wenig Speicher für den aktualisierten Warenkorb.');
      }
    } catch (e) { if (gleich() && /** @type {any} */ (e).code === 'warenkorb_fehlt') fehlt(); }
    finally { laedt = false; }
  }
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') aktualisieren(); });
  addEventListener('online', aktualisieren);
  addEventListener('pageshow', e => { if (/** @type {PageTransitionEvent} */ (e).persisted) aktualisieren(); });

  /* 2. Positionen */
  // Stückzahl 1–999 (wie server/anfragen.js und server/warenkorb.js)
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

    /* 4. Schlüssel (Teil 2: Bedienung) */
    verbindung, aktualisieren,
    /** Warenkorb unter einem Schlüssel speichern; eigen leer = Schlüssel erzeugen lassen @param {string} [eigen] */
    async anlegen(eigen = '') {
      const vorher = stand;
      const r = await /** @type {any} */ (o.api)('/api/warenkorb/anlegen', { method: 'POST', body: { schluessel: eigen, positionen: lesen() } });
      const offen = vorher !== stand ? crypto.randomUUID?.() || String(Date.now()) : undefined;
      verbSetzen({ schluessel: r.schluessel, nummer: r.nummer, eigen: !!eigen, offen });
      stand++; zaehler(); if (offen) planen();
      return r;
    },
    /** Warenkorb mit Schlüssel öffnen – der Warenkorb dieses Geräts wird dazugelegt @param {string} s @returns {Promise<{ nummer: number, dazu: number, anzahl: number }>} */
    async verbinden(s) {
      const r = await /** @type {any} */ (o.api)('/api/warenkorb/oeffnen', { method: 'POST', body: { schluessel: s } });
      const { l, dazu } = zusammen(r.positionen, lesen());
      // Muster eines erzeugten Schlüssels wie ERZEUGT in server/warenkorb.js
      if (!schreiben(l, false)) throw new Error('Dieser Warenkorb passt nicht in den Browserspeicher. Ihre Auswahl bleibt erhalten.');
      verbSetzen({ schluessel: r.schluessel, nummer: r.nummer, offen: dazu ? crypto.randomUUID?.() || String(Date.now()) : undefined, eigen: !/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(r.schluessel) });
      if (dazu) await hochladen();
      return { nummer: r.nummer, dazu, anzahl: l.length };
    },
    /** Verbindung lösen – der Warenkorb bleibt auf diesem Gerät und gespeichert */
    trennen,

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
