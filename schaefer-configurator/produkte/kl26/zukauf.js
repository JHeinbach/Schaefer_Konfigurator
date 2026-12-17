/* =====================================================================
   Kleiderspind KL26 – Schritt „Zubehör“: Teile zum Dazukaufen, mit Foto und Stückzahl
   ---------------------------------------------------------------------
   Zubehör verändert den Spind nicht und erscheint deshalb nicht im 3D-Fenster. Katalog, Kurzform und
   Text für den Vertrieb: spind-zubehoer.js. Hinzufügen schlägt bei Teilen „je Abteil“ so viele
   vor, wie der Spind Abteile hat; danach ±1, bei 0 fällt das Teil wieder heraus.
   Inhalt
     1. Karten  2. Ereignisse
   ===================================================================== */
import { ZUBEHOER, ZUBEHOER_ID, ZUBEHOER_MAX, zubehoerBild } from './spind-zubehoer.js';

/* Platzhalter, solange es kein Foto gibt (Handy-Ladeanschluss) */
const OHNE_BILD = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="15" y="6" width="18" height="34" rx="3"/><path d="M21 35h6"/><path d="M24 40v4M20 44h8"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

// Aufgerufen von aufbau.js (Schritt „Zubehör“). Rückgabe: { html, klick } für app/konfigurator/app.js. Stückzahl je Teil 1–ZUBEHOER_MAX (99).
/** @param {{ esc: (s: any) => string, zub: () => Record<string, number> | null, anzahl: () => number, setzen: (z: Record<string, number> | null) => void }} o */
export function createZukauf(o) {
  /* 1. Karten */
  function html() {
    const esc = o.esc, z = o.zub() || {};
    return `<ul class="zk-liste">${ZUBEHOER.map(t => {
      const n = z[t.id] || 0, bild = zubehoerBild(t);
      const wahl = n
        ? `<span class="zk-menge" role="group" aria-label="Stückzahl ${esc(t.name)}"><button type="button" data-zk-schritt="-1" aria-label="Eins weniger">−</button><output>${n}</output><button type="button" data-zk-schritt="1" aria-label="Eins mehr"${n >= ZUBEHOER_MAX ? ' disabled' : ''}>+</button></span>`
        : `<button type="button" class="zk-dazu" data-zk-dazu aria-label="${esc(t.name)} hinzufügen">${PLUS}</button>`;
      return `<li class="zk${n ? ' an' : ''}" data-zk="${t.id}">
        <span class="zk-bild">${bild ? `<img src="${bild}" alt="" loading="lazy" width="400" height="400">` : OHNE_BILD}</span>
        <span class="zk-text"><b>${esc(t.name)}</b>${t.text ? `<small>${esc(t.text)}</small>` : ''}</span>${wahl}</li>`;
    }).join('')}</ul>`;
  }

  /* 2. Ereignisse */
  function klick(e) {
    const t = e.target.closest('[data-zk-dazu], [data-zk-schritt]'), karte = t?.closest('[data-zk]'); if (!t || !karte) return false;
    if (t.disabled) return true;
    const id = karte.dataset.zk, z = { ...(o.zub() || {}) };
    if (t.dataset.zkDazu !== undefined) z[id] = ZUBEHOER_ID[id].jeAbteil ? o.anzahl() : 1;
    else z[id] = (z[id] || 0) + Number(t.dataset.zkSchritt);
    if (z[id] <= 0) delete z[id];
    o.setzen(z);
    return true;
  }
  return { html, klick };
}
