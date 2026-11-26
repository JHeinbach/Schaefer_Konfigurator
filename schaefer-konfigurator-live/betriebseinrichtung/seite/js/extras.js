/* =====================================================================
   Kleiderspind BA26 – Rückgängig, Merkliste, Vorlagen und Weg in den Raumplaner
   ---------------------------------------------------------------------
   Inhalt
     1. Rückgängig/Wiederholen  2. Merkliste (nur auf diesem Gerät, auf ausdrücklichen Klick)
     3. Vorlagen mit Vorschaubild  4. Im Raum aufstellen, Rückkehr in einen Raum (raum-uebergabe.js)
   ===================================================================== */
import { uebergabeLesen, uebergabeSpeichern } from '/assets/js/raum-uebergabe.js';
import { produktKonfiguration } from '/shared/raum-produkte.js';

const KEY = 'spind-merkliste', PFEIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const RAUM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3z"/><path d="M11 4v7M11 15v5M11 11h4M19 11h2"/></svg>';
export const VORLAGEN = [
  { name: 'Klassiker', text: '3 Abteile auf Sockel', werte: { abteilbreite: '300', 'anzahl-abteile': '3', unterbau: 'sockel', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '5010' } },
  { name: 'Umkleide', text: 'Mit Sitzbank', werte: { abteilbreite: '400', 'anzahl-abteile': '2', unterbau: 'sitzbank', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '7016' } },
  { name: 'Platzsparend', text: '8 Fächer auf Füßen', werte: { abteilbreite: '300', 'anzahl-abteile': '4', unterbau: 'fuesse', fachhoehe: 'halb', gehaeusefarbe: '7016', tuerfarbe: '9016' } },
];
/**
 * @param {{ esc: (s: any) => string, toast: (t: string, art?: string) => void, dialog: (html: string, f?: Function) => HTMLDialogElement, werte: () => Record<string, string>, setzen: (w: Record<string, string>) => void,
 *   titel: () => string, bild: (w: Record<string, string>) => Promise<string>, masse: () => any, def: () => any, fertig: () => Promise<void> }} o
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
  async function speichern() {
    const w = { ...o.werte() }, l = lesen(), s = JSON.stringify(w);
    if (l.some(x => JSON.stringify(x.werte) === s)) { liste(); return; }
    const eintrag = { id: crypto.randomUUID?.() || String(Date.now()), titel: o.titel(), werte: w, zeit: Date.now(), bild: '' };
    try { eintrag.bild = await o.bild(w); } catch { /* ohne Bild */ }
    if (!schreiben([eintrag, ...l])) { o.toast('Der Speicher dieses Browsers ist voll oder gesperrt.', 'fehler'); return; }
    anzahl(); o.toast('Ausführung gemerkt.');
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
      if (auf) { const x = lesen().find(q => q.id === auf.dataset.auf); if (x) { o.setzen(x.werte); o.toast('Ausführung geöffnet.'); } d.close(); }
      else if (weg) { schreiben(lesen().filter(q => q.id !== weg.dataset.weg)); zeichnen(); anzahl(); }
      else if (e.target.closest('[data-diese]')) { await speichern(); zeichnen(); }
    });
  }

  /* 3. Vorlagen */
  const bilder = new Map(); let laufend = false;
  const gueltig = v => { const d = o.def(); return Object.entries(v.werte).every(([c, x]) => d.characteristics.find(k => k.id === c)?.values.some(y => String(y.id) === x)); };
  function vorlagenHtml() {
    const l = VORLAGEN.map((v, i) => ({ v, i })).filter(x => gueltig(x.v)); if (!l.length) return '';
    const w = o.werte();
    return `<div class="vorlagen" role="group" aria-label="Vorlagen"><div class="gruppe-kopf"><h3>Schnell starten</h3></div><div class="vorlagen-zeile">${l.map(({ v, i }) => `<button type="button" class="vorlage" data-vorlage="${i}" aria-pressed="${Object.entries(v.werte).every(([c, x]) => String(w[c]) === x)}"><span class="vorlage-bild">${bilder.has(i) ? `<img src="${bilder.get(i)}" alt="">` : ''}</span><b>${o.esc(v.name)}</b><small>${o.esc(v.text)}</small></button>`).join('')}</div></div>`;
  }
  async function vorlagenBilder() {
    if (laufend) return; laufend = true;
    try {
      for (const [i, v] of VORLAGEN.entries()) {
        if (bilder.has(i) || !gueltig(v)) continue;
        await o.fertig(); await new Promise(r => setTimeout(r, 60));
        try { bilder.set(i, await o.bild(v.werte)); } catch { continue; }
        const ort = document.querySelector(`[data-vorlage="${i}"] .vorlage-bild`); if (ort) { const img = new Image(); img.alt = ''; img.src = bilder.get(i); ort.replaceChildren(img); }
      }
    } finally { laufend = false; }
  }

  /* 4. Raum */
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
  return { merken, zurueck: () => gehen(stapel, vor), vor: () => gehen(vor, stapel), speichern, liste, vorlagenHtml, vorlagenBilder, raumHtml, raum, ausRaum: paket,
    vorlage(i) { const v = VORLAGEN[i]; if (v) { const { _innen, ...w } = o.werte(); o.setzen({ ...w, ...v.werte }); o.toast(`Vorlage „${v.name}“ übernommen.`); } } };
}
