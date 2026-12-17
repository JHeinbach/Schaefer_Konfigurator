/* =====================================================================
   Kleiderspind KL26 – Aufbau-Modul des Produktpakets
   ---------------------------------------------------------------------
   Verbindet die allgemeine Oberfläche mit dem Spind. Vertrag: app/konfigurator/produkt.js.
   Inhalt
     1. Innenausstattung und Zubehör (eigene Angaben neben den Merkmalen: _innen, _zub)
     2. Schritte „Sonderwunsch“ (innenausstattung.js) und „Zubehör“ (zukauf.js)
     3. 3D: CAD-Bausatz (bausatz.js), Türmuster nachladen, Bemaßung
     4. Anzeige: Titel, Werte, Piktogramme (piktogramme.js)
   ===================================================================== */
import { bausatzLaden, aufbauen, auswahlAus, musterLaden, musterBereit } from './bausatz.js';
import { innenBereinigen, innenKurz, innenAusKurz, innenText, istStandard, sonderAktiv, einteilungEigen, SCHLOESSER, istDoppel, tuerfarbenFestlegen } from './spind-innen.js';
import { zubehoerBereinigen, zubehoerKurz, zubehoerAusKurz, zubehoerListe, zubehoerText, zubehoerAnzahl, zubehoerBild, ZUBEHOER_ID } from './spind-zubehoer.js';
import { createInnenausstattung } from './innenausstattung.js';
import { createZukauf } from './zukauf.js';
import { piktogramm } from './piktogramme.js';

// Geladen von app/konfigurator/produkt.js (import der Datei aus dem Paketordner). k: Werkzeuge der Oberfläche (baukasten.js + rahmen aus app.js).
export default function (k) {
  const { THREE, esc } = k, W = () => k.werte();
  // Je Tür wählbar sind genau die Türfarben aus produkt.json, keine Sonderfarben
  const tuerfarben = (k.def.characteristics.find(c => c.id === 'tuerfarbe')?.values || []).map(v => String(v.id)); tuerfarbenFestlegen(tuerfarben);

  /* ---------- 1. Eigene Angaben ---------- */
  /** @type {any} null = Standard laut Produktgruppe bzw. ohne Zubehör */
  let innen = null, zub = null;
  // Anzahl Abteile 2–4 (Standard 3), wie im Merkmal „anzahl-abteile“ in produkt.json
  const anzahl = () => Math.min(4, Math.max(2, Number(W()['anzahl-abteile']) || 3));
  const fach = () => (W().fachhoehe === 'halb' ? 'halb' : 'durchgehend'), gruppe = () => String(W().produktgruppe || 'kl26');
  const standard = x => istStandard(x, W().fachhoehe, W()['anzahl-abteile'], gruppe());
  const sonder = () => !!innen && !standard(innen), eigen = () => einteilungEigen(innen, fach(), gruppe());
  // Sonderausführung übernehmen; entspricht sie dem Standard der Produktgruppe, gilt wieder null (= Standard)
  function innenSetzen(neu) { const x = neu ? innenBereinigen(neu, anzahl()) : null; innen = x && !standard(x) ? x : null; }
  const stichworte = () => (innen ? [eigen() && 'Eigene Einteilung', innen.abteile.some(a => a.wand) && 'Trennwand', innen.abteile.some(a => a.farben.some(Boolean)) && 'Türfarben',
    innen.dach && 'Schrägdach', innen.schloss && SCHLOESSER[innen.schloss], innen.wunsch && 'Weitere Wünsche'].filter(Boolean) : []);

  /* ---------- 2. Eigene Schritte ---------- */
  const Innen = createInnenausstattung({
    // Abteilbreite in mm: 400 oder 300 (Merkmal „abteilbreite“)
    esc, innen: () => innen, anzahl, breite: () => (W().abteilbreite === '400' ? 400 : 300), fach, gruppe, tuerfarbe: () => W().tuerfarbe, tuerfarben,
    setzen(neu, { still = false, text = false } = {}) {
      if (k.gesperrt()) return;
      if (still) { innen = neu; k.geaendert({ nur3d: true }); return; }
      innenSetzen(neu); k.geaendert({ text });
    },
    zuruecksetzen() { if (k.gesperrt()) return; innen = null; k.geaendert(); },
  });
  const Zukauf = createZukauf({ esc, zub: () => zub, anzahl: () => (innen ? innen.abteile.length : anzahl()), setzen(z) { if (k.gesperrt()) return; zub = zubehoerBereinigen(z); k.geaendert({ ohne3d: true }); } });

  /* ---------- 3. 3D ---------- */
  const doppel = w => istDoppel(w.produktgruppe);
  return {
    laden: bausatzLaden,
    vorbereiten: (kit, w) => musterLaden(kit, w.tuermuster, doppel(w)),
    bereit: (kit, w) => musterBereit(kit, w.tuermuster, doppel(w)),
    vorabLaden: (kit, w) => musterLaden(kit, w.tuermuster, true),
    inhaltLaden: kit => kit.inhaltLaden().then(() => !!kit.inhalt),
    aufbauen: (kit, w, { inhalt }) => aufbauen(kit, auswahlAus(w, inhalt)),
    /** Außenmaße, Abteil, Unterbau und Korpus; bei offenen Türen lichte Fachhöhen und Breite im ersten Abteil (Werte aus dem CAD).
        Grundlage: userData.dims (mm) und userData.mass (bausatz.js; Lagen in m, Maße in mm); eng = schmale Bühne, ansicht = Blickrichtung */
    bemassen({ gruppe, dim, offen, eng, ansicht }) {
    const d = gruppe.userData.dims, m = gruppe.userData.mass, V = (x, y, z) => new THREE.Vector3(x, y, z);
    /* Bemaßung: Maße aus userData.dims in mm, Lagen aus userData.mass in m (bausatz.js). Abstände der Maßketten in m: 0,16 vor dem Spind,
       0,14 (mit Unterbau 0,22) links, 0,18 bzw. 0,34 (offen) rechts. „licht“ = Abteilbreite − 38 mm (2 × 19 mm Wand, aus dem CAD). */
    const x0 = -d.w / 2000, x1 = d.w / 2000, hoch = d.h / 1000, zb = m.hinten, zf = m.vorn, zk = m.korpusVorn;
    const mm = v => `${Math.round(v).toLocaleString('de-DE')} mm`;
    const vor = offen ? Math.max(zf, zk + 0.3) : zf;   // vor den offenen Türen
    const frontal = ansicht === 'front' || ansicht === 'open', seitlich = ansicht === 'side';   // Maße, die in dieser Blickrichtung auf der Kante stehen, weglassen
    if (!seitlich) dim(V(x0, 0.002, vor), V(x1, 0.002, vor), V(0, 0, 0.16), mm(d.w));
    dim(V(x0, 0, seitlich ? zf : zk), V(x0, hoch, seitlich ? zf : zk), seitlich ? V(0, 0, 0.18) : V(m.unterbau && !eng ? -0.22 : -0.14, 0, 0), mm(d.h), '', 0.42);
    if (!frontal) dim(V(x1, 0.002, zf), V(x1, 0.002, zb), V(offen ? 0.34 : m.unterbau ? 0.3 : 0.18, 0, 0), mm(d.d));
    if (!seitlich) dim(V(x0, hoch, zk), V(x0 + m.abteil / 1000, hoch, zk), V(0, 0.08, 0), `Abteil ${mm(m.abteil)}`);
    if (m.unterbau && !seitlich) {
      if (!eng) dim(V(x0, m.unterbau / 1000, zk), V(x0, hoch, zk), V(-0.07, 0, 0), `Korpus ${mm(m.korpus)}`, 'innen', 0.76);
      if (m.bank) {
        dim(V(x1, 0, zf), V(x1, m.bank.hoehe / 1000, zf), V(0.09, 0, 0), `${eng ? 'Sitz' : 'Sitzhöhe'} ${mm(m.bank.hoehe)}`, 'innen');
        if (!eng && !frontal) dim(V(x1, m.bank.hoehe / 1000, m.bank.von), V(x1, m.bank.hoehe / 1000, zf), V(0.05, 0.05, 0), `Sitztiefe ${mm(m.bank.tiefe)}`, 'innen', 0.4);
      } else dim(V(x1, 0, zk), V(x1, m.unterbau / 1000, zk), V(0.09, 0, 0), `${m.name} ${mm(m.unterbau)}`, 'innen');
    }
    if (offen) {
      const xl = x0 + 0.019, xr = x0 + m.abteil / 1000 - 0.019, zi = zk - 0.04, xv = xr - 0.035;
      for (const f of m.faecher) dim(V(xv, f.von, zi), V(xv, f.bis, zi), V(0, 0, 0.012), `${f.name} ${mm((f.bis - f.von) * 1000)}`, 'innen', f.bis - f.von < 0.4 ? 0.72 : 0.36);
      if (!eng) dim(V(xl, m.faecher[0].von + 0.03, zi), V(xr, m.faecher[0].von + 0.03, zi), V(0, 0, 0.012), `licht ${mm(m.abteil - 38)}`, 'innen');
    } else if (!eng && !seitlich) {
      const t = m.tueren[0], xt = x1 - (m.abteilRechts || m.abteil) / 1000 + 0.022; dim(V(xt, t.von, zk + 0.022), V(xt, t.bis, zk + 0.022), V(0, 0, 0.012), `Tür ${mm((t.bis - t.von) * 1000)}`, 'innen', 0.24);
    }
    },

    /* ---------- 4. Anzeige ---------- */
    texte: { oeffnen: 'Türen öffnen', schliessen: 'Türen schließen' },
    titel(w) { const g = k.def.characteristics.find(c => c.id === 'produktgruppe')?.values.find(v => v.id === w.produktgruppe); return `Kleiderspind ${g?.code || 'KL26'} · ${w['anzahl-abteile']} Abteile à ${w.abteilbreite} mm`; },
    imTitel: ['produktgruppe', 'anzahl-abteile', 'abteilbreite'],
    anzeige: (ch, v) => (ch.id === 'anzahl-abteile' ? `${v} Abteile` : undefined),
    // Doppel-Abteile (SW, W4FB, W8FB): Anzahl auch als Doppel-Abteile nennen
    zusatz(ch, v, w) { if (ch.id === 'anzahl-abteile') return istDoppel(w.produktgruppe) && Number(v.id) % 2 === 0 ? `${Number(v.id) / 2} Doppel-Abteil${Number(v.id) > 2 ? 'e' : ''}` : ''; return v?.zusatz || ''; },
    piktogramm,
    // Vorschaublase je Merkmal (app/konfigurator/vorschau.js): unten, innen, teiloffen, tuer, schloss
    ausschnitt: { unterbau: 'unten', fachhoehe: 'innen', produktgruppe: 'teiloffen', tuermuster: 'tuer', schloss: 'schloss' },
    schritte: [
      { id: 'innen', name: 'Sonderwunsch', ansicht: 'open', html: Innen.html, klick: Innen.klick, eingabe: Innen.eingabe, text: () => stichworte().join(' · ') || 'Keiner',
        zeiger(e) { if (e.type === 'pointerdown') { if (e.target.closest?.('[data-ia-svg]')) Innen.runter(e); } else if (e.type === 'pointermove') Innen.ziehen(e); else Innen.hoch(e); },
        zeilen: ICON => [{ bild: `<span class="zs-sym">${ICON.wunsch}</span>`, name: 'Sonderwunsch', wert: stichworte().join(' · ') || 'Keiner' }] },
      { id: 'zubehoer', name: 'Zubehör', html: Zukauf.html, klick: Zukauf.klick, text: () => (zub ? `${zubehoerAnzahl(zub)} ${zubehoerAnzahl(zub) === 1 ? 'Teil' : 'Teile'}` : 'Ohne'),
        zeilen(ICON) {
          const l = zubehoerListe(zub), sym = `<span class="zs-sym">${ICON.wuerfel}</span>`;
          return l.length ? l.map(x => { const b = zubehoerBild(ZUBEHOER_ID[x.id] || {}); return { bild: b ? `<img src="${esc(b)}" alt="" loading="lazy">` : sym, name: x.name, wert: `${x.menge} Stück` }; }) : [{ bild: sym, name: 'Zubehör', wert: 'Ohne' }];
        } },
    ],
    extras: {
      schluessel: ['_innen', '_zub'],
      lesen: () => ({ ...(innen ? { _innen: innenKurz(innen) } : {}), ...(zub ? { _zub: zubehoerKurz(zub) } : {}) }),
      setzen(w) { innen = null; zub = null; if (w._innen) innenSetzen(innenAusKurz(w._innen, anzahl())); if (w._zub) zub = zubehoerBereinigen(zubehoerAusKurz(w._zub)); Innen.zuruecksetzen(); },
      // Innenausstattung folgt der Anzahl der Abteile; eine andere Produktgruppe beginnt mit ihrer Standardeinteilung
      gewaehlt(cid) { if (!innen) return; if (cid === 'fachhoehe' || cid === 'produktgruppe') innen = null; else { if (cid === 'abteilbreite') innen.abteile.forEach(a => { a.breite = 0; }); innenSetzen(innen); } },
      // Text für Mail und PDF. Achtung: Die Mail-Vorlage erkennt „Sonderausführung“ an einer anderen Kopfzeile, als innenText() schreibt
      // (server/vorlagen/mail-vorlagen.js, angepasst()); Zubehör erkennt sie an „Zubehör (“ (spind-zubehoer.js).
      hinweis: () => [sonder() ? innenText(innen, W().abteilbreite) : '', zubehoerText(zub)].filter(Boolean).join('\n\n'),
      kurz: () => [...(eigen() ? ['Eigene Einteilung'] : []), ...(sonderAktiv(innen) ? ['Sonderausführung'] : []), ...(zub ? [`Zubehör (${zubehoerAnzahl(zub)})`] : [])],
      fuerVorschau(cid) { return { ...(innen && !['produktgruppe', 'fachhoehe'].includes(cid) ? { _innen: innenKurz(innen) } : {}), ...(zub ? { _zub: zubehoerKurz(zub) } : {}) }; },
    },
  };
}
