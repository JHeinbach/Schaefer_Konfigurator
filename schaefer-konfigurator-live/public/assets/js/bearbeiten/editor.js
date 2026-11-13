/* =====================================================================
   Bearbeiten-Modus – den Konfigurator direkt in der Kundenansicht einrichten
   ---------------------------------------------------------------------
   Mitarbeiter mit dem Recht „produkte“ ordnen Abschnitte, Gruppen und Optionen dort an, wo Kunden sie sehen:
   anklicken = auswählen, ziehen = verschieben, Doppelklick = umbenennen, Auge = ausblenden. Jede Änderung
   landet sofort im Entwurf des Produkts (PUT /api/intern/produkte/:id, nur das Feld „anordnung“);
   Kunden sehen sie erst nach „Veröffentlichen“. Diese Datei wird nur für Mitarbeiter nachgeladen.

   Inhalt
     1. Zustand, eigene Symbole, kleine Helfer
     2. Start und Ende: Entwurf laden, Oberfläche aufbauen, Produktwechsel
     3. Änderungen: Verlauf (Rückgängig), automatisches Speichern, Konflikt mit anderen Bearbeitern
     4. Auswahl: Ziel unter dem Zeiger, Rahmen, Werkzeugleiste am Element
     5. Verschieben: Abschnitte, Gruppen, Optionen, Hinweise, Zubehör (ziehen.js) und per Tastatur
     6. Aktionen: Umbenennen, Ausblenden, Hinweise, Bild, Beschreibung, Zurücksetzen
     7. Zubehör: Gruppe wechseln und ausblenden (gilt sofort, für alle Racks)
     7b. Eigene Kategorien: Kategorie mit Möglichkeiten anlegen, Möglichkeit hinzufügen/löschen, Artikel aus dem
         Zubehörverzeichnis zuordnen (eigene Merkmale und Stücklistenpositionen im Entwurf; Regeln später in der Produktpflege)
     7a. Bilder: Galerie (galerie.js) – ablegen, auswählen, auf Option oder Zubehör ziehen; Bild ändern mit Auswahl aus der Galerie
     8. Leiste oben: Stand, Vorschau, Bereiche, Verwerfen, Veröffentlichen
     9. Ereignisse: Zeiger, Klick, Doppelklick, Tastatur

   Der Konfigurator selbst kommt über „host“ herein (rack/src/76-bearbeiten.js für IT-Racks, konfigurator/76-bearbeiten.js für
   Betriebseinrichtung): Produkt, Zeichnen, Schnittstelle. Nur IT-Racks: host.zubehoer (ANTEROS-Zubehör) und eigene Kategorien
   (host.kategorien === false schaltet sie ab) – ohne sie bleiben Abschnitte, Gruppen, Optionen, Hinweise, Bilder und Produktbild.
   ===================================================================== */
import { ziehe, gleite } from './ziehen.js';
import { abschnittVon, gruppeVon, optionVon, aufraeumen, BAUSTEIN } from '/shared/anordnung.js';
import { titelElement } from '/assets/js/anordnung.js';
import { createGalerie, ZIEH_TYP } from './galerie.js';

/* ---------- 1. Helfer ---------- */
const IC = {
  griff: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
  stift: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  auge: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  augeZu: '<path d="M4 4l16 16"/><path d="M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.3 7.6A16.5 16.5 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 3.6-.7"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  bild: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5.5-5 4 3.5 2.5-2 4 3.5"/>',
  text: '<path d="M5 6.5h14M5 11h14M5 15.5h9"/>',
  notiz: '<path d="M5 4.5h14v11H10l-5 4z"/><path d="M8.5 8.5h7M8.5 11.5h4.5"/>',
  haken: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  runter: '<path d="M12 4.5v13M6.5 12.5 12 18l5.5-5.5"/>',
  hoch: '<path d="M12 19.5v-13M6.5 11.5 12 6l5.5 5.5"/>',
  zurueck: '<path d="M4.5 9.5h9a5.5 5.5 0 0 1 0 11h-4"/><path d="m8.5 5.5-4 4 4 4"/>',
  wieder: '<path d="M19.5 9.5h-9a5.5 5.5 0 0 0 0 11h4"/><path d="m15.5 5.5 4 4-4 4"/>',
  muell: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13.5h9l1-13.5M10.5 10.5v6M13.5 10.5v6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  wechsel: '<path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5"/><path d="M20 16H7M10.5 12.5 7 16l3.5 3.5"/>',
  liste: '<path d="M8.5 7h11M8.5 12h11M8.5 17h11"/><circle cx="4.8" cy="7" r="1"/><circle cx="4.8" cy="12" r="1"/><circle cx="4.8" cy="17" r="1"/>',
  wuerfel: '<path d="M12 2.8 20.5 7.4v9.2L12 21.2l-8.5-4.6V7.4z"/><path d="M3.5 7.4 12 12l8.5-4.6M12 12v9.2"/>',
  mehr: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
  pfeil: '<path d="m9.5 5 7 7-7 7"/>',
};
const ic = n => `<svg class="eb-i" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAME = { abschnitt: 'Abschnitt', gruppe: 'Gruppe', option: 'Option', baustein: 'Hinweis', zubehoer: 'Zubehör', produktbild: 'Produktbild' };
const fehlerText = e => `${e?.message || 'Das hat nicht geklappt.'}${e?.hint ? ' ' + e.hint : ''}`;
const css = () => new Promise(fertig => {
  if (document.getElementById('ebStil')) { fertig(); return; }
  const l = document.createElement('link'); l.id = 'ebStil'; l.rel = 'stylesheet'; l.href = '/assets/css/bearbeiten.css';
  l.onload = l.onerror = () => fertig(); document.head.append(l);
});

/** @param {Record<string, any>} host */
export function createEditor(host) {
  const S = { aktiv: false, vorschau: false, zieht: false, id: '', produkt: null, def: null, revision: 0, entwurf: false, a: { v: 1 }, basis: 'null',
    hist: [], fut: [], sel: null, hover: null, zug: null, offen: false, laeuft: false, fehler: null, timer: 0, wechselt: false, durchlass: false, schlucke: false, bild: 0, bearbeitet: null };
  let root, leisteEl, hoverBox, wahlBox, tools, pop, meldung, popZu = null, gal = null;
  /** Eigene Kategorien (Merkmale mit Artikeln aus dem Zubehör) – nur, wo der Konfigurator sie darstellen kann (IT-Racks) */
  const kategorien = host.kategorien !== false;
  const bildZiele = host.zubehoer ? 'eine Option oder einen Zubehörartikel' : 'eine Option mit Bild oder die Produktbild-Karte';
  const galerie = () => gal || (gal = createGalerie({ api: (p, o) => host.api(p, o), produkt: () => S.id, beiKlick: bildFuerAuswahl, melde: (t, o) => melde(t, o), zu: () => leiste(), ziele: bildZiele }));
  const zeigtAlles = () => S.aktiv && !S.vorschau;
  const w = () => host.wurzel();
  const koerper = secEl => secEl.querySelector('.cat-bi') || secEl.querySelector('.cat-b');
  const mehrBox = secEl => secEl.querySelector('details.grp-more');
  const secEl = sec => [...w().querySelectorAll('.cat[data-sec]')].find(e => e.dataset.sec === sec) || null;
  const anordnung = () => aufraeumen(S.a);

  /* ---------- 2. Start und Ende ---------- */
  async function start() {
    if (S.aktiv) return;
    const id = host.produktId();
    if (!id) throw new Error('Bitte zuerst ein Produkt öffnen.');
    await css();
    aufbauen();
    S.aktiv = true; S.vorschau = false;
    document.documentElement.classList.add('eb-an');
    binde(true);
    try { await lade(id); }
    catch (e) { stoppe(); throw e; }
    S.bild = requestAnimationFrame(takt);
    let neu = true; try { neu = !localStorage.getItem('eb-gesehen'); localStorage.setItem('eb-gesehen', '1'); } catch { /* privates Fenster */ }
    if (neu) melde('Anklicken wählt aus · Ziehen verschiebt · Doppelklick benennt um. Kunden sehen Änderungen erst nach „Veröffentlichen“.', { ms: 11000 });
  }
  async function lade(id) {
    const r = await host.api(`/api/intern/produkte/${encodeURIComponent(id)}`);
    if (!r.darfBearbeiten) throw new Error('Für das Bearbeiten von Produkten fehlt die Berechtigung.');
    S.id = id; S.produkt = r.product; S.def = r.definition; S.revision = r.revision; S.entwurf = !!r.definition._draft;
    S.darfFreigeben = !!r.darfFreigeben;
    S.a = aufraeumen(r.definition.anordnung) || { v: 1 }; S.basis = JSON.stringify(aufraeumen(r.definition.anordnung));
    S.hist = []; S.fut = []; S.sel = null; S.hover = null; S.fehler = null;
    host.setzeDefinition(S.def);
    leiste();
  }
  /** Im Konfigurator wurde ein anderes Produkt geöffnet: dessen Entwurf übernehmen */
  async function wechsle() {
    if (S.wechselt) return;
    S.wechselt = true;
    try { schliessePop(); await speichere(); await lade(host.produktId()); melde(`Sie bearbeiten jetzt „${S.def.name}“.`); }
    catch (e) { melde(fehlerText(e), { art: 'err' }); await ende(true); }
    finally { S.wechselt = false; }
  }
  /** Beenden: offene Änderung sichern; ohne Veröffentlichung sehen Mitarbeiter danach wieder den Kundenstand */
  async function ende(sofort = false) {
    if (!S.aktiv) return;
    if (!sofort) { beendeText(true); await speichere(); }
    const entwurf = S.entwurf, id = S.id, version = S.produkt?.publishedVersion;
    stoppe();
    if (entwurf && version) {
      try { const r = await host.api(`/api/intern/produkte/${encodeURIComponent(id)}/version/${version}`); host.setzeDefinition(r.definition); } catch { host.zeichnen(); }
      host.toast('Der Entwurf ist gespeichert, aber noch nicht veröffentlicht – Kunden sehen weiter den bisherigen Stand.', { ms: 8000 });
    } else host.zeichnen();
  }
  function stoppe() {
    S.aktiv = false; S.zieht = false; S.zug = null; cancelAnimationFrame(S.bild); clearTimeout(S.timer);
    binde(false);
    document.documentElement.classList.remove('eb-an', 'eb-vorschau', 'eb-zieht', 'eb-gal-an', 'eb-bild-zieht');
    if (root) root.remove();
    if (host.beendet) host.beendet();
  }
  function aufbauen() {
    root = document.createElement('div'); root.id = 'ebRoot';
    root.innerHTML = `<div class="eb-leiste" role="toolbar" aria-label="Konfigurator bearbeiten"></div>
      <div class="eb-rahmen eb-hover" hidden><span class="eb-marke"></span></div><div class="eb-rahmen eb-wahl" hidden></div>
      <div class="eb-werkzeug" role="toolbar" aria-label="Ausgewähltes Element" hidden></div>
      <div class="eb-pop" role="dialog" hidden></div><div class="eb-meldung" role="status" hidden></div>`;
    document.body.append(root);
    [leisteEl, hoverBox, wahlBox, tools, pop, meldung] = root.children;
  }

  /* ---------- 3. Änderungen ---------- */
  /** Anordnung ändern: Verlauf merken, zeichnen (auf Wunsch mit weichem Übergang), speichern */
  /** Eigene Teile der Definition, die der Bearbeiten-Modus ändert (Kategorien, Möglichkeiten, Artikel) */
  const eigenes = () => ({ groups: S.def?.groups || [], characteristics: S.def?.characteristics || [], positions: S.def?.positions || [] });
  /** Stand für Rückgängig: Anordnung und eigene Teile */
  const schnapp = () => JSON.stringify({ a: S.a, e: eigenes() });
  const mitAnordnung = () => ({ ...S.def, ...(anordnung() ? { anordnung: anordnung() } : {}) });
  function aendere(fn, { weich = false } = {}) {
    S.hist.push(schnapp()); if (S.hist.length > 100) S.hist.shift(); S.fut = [];
    fn(S.a);
    S.a = aufraeumen(S.a) || { v: 1 };
    zeige(weich); speichereBald();
  }
  function zeige(weich = false) {
    const mache = () => host.setzeAnordnung(S.id, anordnung());
    if (weich) gleite(sichtbare, mache); else mache();
    leiste(); werkzeug();
  }
  /** Schlüssel → Element für weiche Übergänge (nur was im Bild ist) */
  function sichtbare() {
    const out = new Map(), h = innerHeight;
    for (const s of w().querySelectorAll('.cat[data-sec]')) {
      const r = s.getBoundingClientRect(); if (r.bottom < -200 || r.top > h + 200) continue;
      out.set('s:' + s.dataset.sec, s);
      for (const g of s.querySelectorAll('details.grp[data-grp]')) { out.set(`g:${s.dataset.sec}/${g.dataset.grp}`, g); for (const o of g.querySelectorAll('[data-eb-opt]')) out.set(`o:${s.dataset.sec}/${g.dataset.grp}/${o.dataset.ebOpt}`, o); }
      for (const b of s.querySelectorAll('[data-eb-baustein]')) out.set('b:' + b.dataset.ebBaustein, b);
    }
    return out;
  }
  function rueck(vor = false) {
    const von = vor ? S.fut : S.hist, nach = vor ? S.hist : S.fut;
    if (!von.length) return;
    nach.push(schnapp());
    const z = JSON.parse(von.pop()), vorher = JSON.stringify(eigenes());
    S.a = z.a;
    if (JSON.stringify(z.e) !== vorher) { Object.assign(S.def, z.e); host.setzeDefinition(mitAnordnung()); leiste(); werkzeug(); speichereBald(); return; }
    zeige(true); speichereBald();
  }
  function speichereBald() { S.offen = true; clearTimeout(S.timer); S.timer = setTimeout(speichere, 600); leiste(); }
  /** Speichert nacheinander; das Ergebnis lässt sich abwarten (Beenden, Veröffentlichen) */
  let kette = Promise.resolve();
  function speichere() { clearTimeout(S.timer); kette = kette.then(() => einmal()); return kette; }
  async function einmal(versuch = 0) {
    if (!S.offen) return;
    S.laeuft = true; S.offen = false; leiste();
    const stand = JSON.stringify(anordnung());
    try {
      const def = { ...S.def }; if (anordnung()) def.anordnung = anordnung(); else delete def.anordnung;
      const r = await host.api(`/api/intern/produkte/${encodeURIComponent(S.id)}`, { method: 'PUT', body: { definition: def, expectedRevision: S.revision } });
      S.def = def; S.revision = r.revision; S.entwurf = true; S.basis = stand; S.fehler = null;
    } catch (e) {
      S.offen = true; S.fehler = e;
      if (e.code === 'veraltet' && versuch < 2 && await konflikt()) { S.laeuft = false; await einmal(versuch + 1); }
    } finally { S.laeuft = false; leiste(); }
  }
  /** Jemand hat das Produkt inzwischen gespeichert. Wurde die Anordnung dabei nicht angefasst, gilt die eigene weiter
      (Rückgabe true = erneut speichern); sonst wird der fremde Stand übernommen. */
  async function konflikt() {
    try {
      const r = await host.api(`/api/intern/produkte/${encodeURIComponent(S.id)}`), fremd = JSON.stringify(aufraeumen(r.definition.anordnung));
      S.def = r.definition; S.revision = r.revision; S.entwurf = !!r.definition._draft; S.fehler = null;
      if (fremd === S.basis) { const eigene = { ...S.def }; if (anordnung()) eigene.anordnung = anordnung(); else delete eigene.anordnung; host.setzeDefinition(eigene); return true; }
      S.a = aufraeumen(r.definition.anordnung) || { v: 1 }; S.basis = fremd; S.hist = []; S.fut = []; S.offen = false;
      host.setzeDefinition(S.def);
      melde(`${r.product?.draftUpdatedBy || 'Jemand'} hat die Anordnung inzwischen geändert. Der neue Stand ist geladen – Ihre letzte Änderung bitte noch einmal vornehmen.`, { art: 'err', ms: 12000 });
    } catch (e) { S.fehler = e; }
    return false;
  }

  /* ---------- 4. Auswahl ---------- */
  function zielVon(n) {
    if (!n || !n.closest || !w().contains(n)) return null;
    const s = n.closest('.cat[data-sec]'); if (!s) return null;
    const sec = s.dataset.sec, g = n.closest('details.grp[data-grp]:not(.grp-more)'), o = n.closest('[data-eb-opt]');
    // Bild in der Modellkarte: Produktbild (Anordnung, Feld produktbild)
    const pb = n.closest('.cur-model .cm-img'); if (pb) return { art: 'produktbild', sec, el: pb };
    if (o && g) return { art: 'option', sec, grp: g.dataset.grp, opt: o.dataset.ebOpt, el: o };
    const b = n.closest('[data-eb-baustein]'); if (b) return { art: 'baustein', sec, id: b.dataset.ebBaustein, el: b };
    const z = n.closest('.acc[data-acc]'); if (z && host.zubehoer) return { art: 'zubehoer', sec, id: z.dataset.acc, grp: g ? g.dataset.grp : '', el: z };
    if (g) return { art: 'gruppe', sec, grp: g.dataset.grp, el: g };
    return { art: 'abschnitt', sec, el: s };
  }
  function finde(z) {
    const s = secEl(z.sec); if (!s) return null;
    if (z.art === 'abschnitt') return s;
    if (z.art === 'produktbild') return s.querySelector('.cur-model .cm-img');
    if (z.art === 'baustein') return [...s.querySelectorAll('[data-eb-baustein]')].find(e => e.dataset.ebBaustein === z.id) || null;
    if (z.art === 'zubehoer') return [...s.querySelectorAll('.acc[data-acc]')].find(e => e.dataset.acc === z.id) || null;
    const g = [...s.querySelectorAll('details.grp[data-grp]')].find(e => e.dataset.grp === z.grp);
    if (!g || z.art === 'gruppe') return g || null;
    return [...g.querySelectorAll('[data-eb-opt]')].find(e => e.dataset.ebOpt === z.opt) || null;
  }
  const gleich = (a, b) => !!a && !!b && a.art === b.art && a.sec === b.sec && a.grp === b.grp && a.opt === b.opt && a.id === b.id;
  function waehle(z) {
    if (gleich(z, S.sel)) { S.sel.el = z.el; return; }
    beendeText(true); schliessePop();
    S.sel = z; werkzeug();
  }
  /** Nach jedem Zeichnen des Konfigurators: Elemente neu zuordnen (Knoten werden wiederverwendet), Produktwechsel bemerken */
  function nachRender() {
    if (!S.aktiv || S.zieht) return;
    if (!S.wechselt && S.id && host.produktId() && host.produktId() !== S.id) { wechsle(); return; }
    S.hover = null;
    if (S.sel) { S.sel.el = finde(S.sel); if (!S.sel.el) S.sel = null; werkzeug(); }
    // Eigene Kategorien: „+ Möglichkeit hinzufügen“ am Ende jeder Auswahl
    if (kategorien && zeigtAlles()) for (const g of w().querySelectorAll('.cat[data-sec^="custom-"] details.grp[data-grp]:not(.grp-more)')) {
      const gb = g.querySelector(':scope > .gb'); if (!gb || gb.querySelector(':scope > [data-eb-neu-wert]') || !merkmal(g.dataset.grp)) continue;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'eb-neu'; b.dataset.ebNeuWert = g.dataset.grp; b.textContent = 'Möglichkeit hinzufügen';
      gb.append(b);
    }
  }
  /** Rahmen und Werkzeugleiste an ihre Elemente legen – im Bildtakt und sofort nach jeder Änderung */
  function takt() { S.bild = requestAnimationFrame(takt); lege(); }
  function lege() {
    if (!S.aktiv || !root) return;
    const an = zeigtAlles() && !S.zieht;
    rahmen(hoverBox, an && S.hover && !gleich(S.hover, S.sel) && !S.bearbeitet ? S.hover : null);
    rahmen(wahlBox, an ? S.sel : null);
    const r = an && S.sel && S.sel.el && S.sel.el.isConnected ? S.sel.el.getBoundingClientRect() : null;
    const oben = leisteEl.offsetHeight + 6;
    if (!r || r.bottom < oben || r.top > innerHeight || tools.dataset.leer) tools.hidden = true;
    else {
      tools.hidden = false;
      const tw = tools.offsetWidth, th = tools.offsetHeight;
      const top = Math.min(Math.max(r.top - th - 8, oben), Math.max(oben, r.bottom - th - 4)), left = Math.min(Math.max(r.right - tw, 8), innerWidth - tw - 8);
      setze(tools, `left:${Math.round(left)}px;top:${Math.round(top)}px`);
    }
    if (S.bearbeitet) textLage();
  }
  const setze = (el, stil) => { if (el.dataset.stil !== stil) { el.dataset.stil = stil; el.style.cssText = stil; } };
  function rahmen(box, z) {
    const el = z && z.el && z.el.isConnected ? z.el : null;
    if (!el) { box.hidden = true; return; }
    const r = el.getBoundingClientRect(), oben = leisteEl.offsetHeight;
    if (r.bottom < oben || r.top > innerHeight || !r.width) { box.hidden = true; return; }
    box.hidden = false; box.dataset.art = z.art;
    setze(box, `left:${Math.round(r.left)}px;top:${Math.round(r.top)}px;width:${Math.round(r.width)}px;height:${Math.round(r.height)}px`);
    const marke = box.querySelector('.eb-marke'); if (marke && marke.textContent !== NAME[z.art]) marke.textContent = NAME[z.art];
  }
  function werkzeug() {
    const z = S.sel;
    if (!z || !z.el) { tools.dataset.leer = '1'; tools.hidden = true; lege(); return; }
    delete tools.dataset.leer;
    const A = S.a.abschnitte?.[z.sec], G = A?.gruppen?.[z.grp], O = G?.optionen?.[z.opt];
    const k = (act, symbol, titel, an = false) => `<button type="button" data-eb-act="${act}" title="${esc(titel)}" aria-label="${esc(titel)}"${an ? ' aria-pressed="true"' : ''}>${ic(symbol)}</button>`;
    const griff = `<button type="button" class="eb-griff" data-eb-griff title="Ziehen, um zu verschieben" aria-label="Verschieben">${ic('griff')}</button><b>${NAME[z.art]}</b>`;
    const auge = aus => k('aus', aus ? 'augeZu' : 'auge', aus ? 'Für Kunden wieder einblenden' : 'Für Kunden ausblenden', aus);
    let h = '';
    const eigen = kategorien && z.sec?.startsWith('custom-'), ch = eigen && z.grp ? merkmal(z.grp) : null;
    if (z.art === 'abschnitt') h = griff + k('umbenennen', 'stift', 'Umbenennen') + auge(!!A?.aus) + (eigen ? k('kategorieWeg', 'muell', 'Kategorie löschen') : '') + (z.sec === 'acc' && host.zubehoer?.darf ? k('zubehoerAus', 'liste', 'Ausgeblendetes Zubehör') : '') + (A ? k('zurueck', 'zurueck', 'Abschnitt samt Gruppen und Optionen auf Standard zurücksetzen') : '');
    else if (z.art === 'gruppe') {
      const unten = !!z.el.closest('details.grp-more');
      h = griff + k('umbenennen', 'stift', 'Umbenennen') + (ch ? k('wertNeu', 'plus', 'Möglichkeit hinzufügen') : '') + k('hinweis', 'notiz', 'Hinweis unter der Gruppe', !!G?.hinweis)
        + k('mehr', unten ? 'hoch' : 'runter', unten ? 'In den Hauptbereich holen' : 'Unter „Weitere Optionen“ einordnen') + auge(!!G?.aus) + (G ? k('zurueck', 'zurueck', 'Gruppe samt Optionen auf Standard zurücksetzen') : '');
    } else if (z.art === 'option') {
      h = griff + k('umbenennen', 'stift', 'Umbenennen') + (z.el.querySelector('.tl-img, .rw-img') ? k('bild', 'bild', 'Bild ändern', !!O?.bild) : '')
        + (ch ? k('artikel', 'liste', 'Artikel aus dem Zubehör zuordnen', !!artikelVon(ch.id, wertVon(z))) : '')
        + (z.el.querySelector('.ib[data-info]') ? k('text', 'text', 'Beschreibung im Info-Blatt', !!O?.text) : '') + k('waehlen', 'haken', 'Zum Ausprobieren auswählen') + auge(!!O?.aus) + (O ? k('zurueck', 'zurueck', 'Diese Option auf Standard zurücksetzen') : '')
        + (ch ? k('wertWeg', 'muell', 'Möglichkeit löschen') : '');
    } else if (z.art === 'baustein') h = griff + k('baustein', 'stift', 'Text ändern') + k('loeschen', 'muell', 'Hinweis löschen');
    else if (z.art === 'produktbild') h = `<b>${NAME.produktbild}</b>` + k('produktBild', 'bild', 'Bild ändern', !!S.a.produktbild) + (S.a.produktbild ? k('produktBildWeg', 'zurueck', 'Wieder das Standardbild') : '');
    else if (z.art === 'zubehoer') {
      const fest = !host.zubehoer.darf ? 'Zubehör ordnen dürfen Produktmanagement und Verwaltung.' : !host.zubehoer.code(z.id) ? 'Katalogartikel ohne ANTEROS-Daten: Gruppe ist fest.' : '';
      h = fest ? `<b>${NAME.zubehoer}</b><span class="eb-fest">${esc(fest)}</span>` : griff + k('verschieben', 'wechsel', 'In eine andere Gruppe verschieben') + k('zubehoerBild', 'bild', 'Bild ändern – gilt sofort für alle Racks') + k('zubehoerWeg', 'auge', 'Ausblenden – gilt sofort für alle Racks');
    }
    if (tools.innerHTML !== h) tools.innerHTML = h;
    lege();
  }

  /* ---------- 5. Verschieben ---------- */
  /** Alles einklappen, damit kurze Wege entstehen; der gegriffene Kopf bleibt unter dem Zeiger */
  function kompakt(box, klasse, anker, an) {
    const t0 = anker.getBoundingClientRect().top;
    if (an) document.body.style.minHeight = document.documentElement.scrollHeight + 'px';
    box.classList.toggle(klasse, an);
    scrollBy({ top: anker.getBoundingClientRect().top - t0, behavior: 'instant' });
    if (!an) document.body.style.minHeight = '';
  }
  const gruppenGeteilt = s => {
    const haupt = [], unten = [];
    for (const el of s.querySelectorAll('details.grp[data-grp]:not(.grp-more), [data-eb-baustein]')) (el.closest('details.grp-more, .eb-zone') ? unten : haupt).push(el.dataset.ebBaustein ? BAUSTEIN + el.dataset.ebBaustein : el.dataset.grp);
    return { haupt, unten };
  };
  const gruppenKeys = s => { const g = gruppenGeteilt(s); return [...g.haupt, ...g.unten]; };
  const optionKeys = g => [...g.querySelectorAll('[data-eb-opt]')].filter(o => o.closest('details.grp') === g).map(o => o.dataset.ebOpt);
  function merkeGruppe(a, z, el) {
    abschnittVon(a, z.sec).reihenfolge = gruppenKeys(secEl(z.sec));
    if (z.art !== 'gruppe') return;
    const unten = !!el.closest('details.grp-more, .eb-zone'), G = gruppeVon(a, z.sec, z.grp);
    if (unten === (el.dataset.ebGrund === 'mehr')) delete G.mehr; else G.mehr = unten;
  }
  function starteZiehen(e, z, sofort = false) {
    if (S.zug || z.art === 'produktbild') return;   // ein Zug zur Zeit; das Produktbild steht fest
    const s = z.el.closest('.cat[data-sec]');
    const basis = { ereignis: e, el: z.el, schicht: root, sofort, oben: () => leisteEl.offsetHeight, beiLos: () => beiLos() };
    const beiLos = () => { S.schlucke = true; setTimeout(() => { S.schlucke = false; }, 500); };
    const fertig = (r, merke) => { S.zug = null; S.zieht = false; if (!r.begonnen) return; if (r.bewegt && !r.abgebrochen) aendere(merke); else host.zeichnen(); };
    if (z.art === 'abschnitt') {
      if (!sofort && !e.target.closest('.cat-h')) return;
      S.zug = ziehe({ ...basis, kandidaten: () => [...w().querySelectorAll('.cat[data-sec]')],
        geist: el => { const g = el.cloneNode(true); g.querySelectorAll('.cat-b, .cat-sum, .cat-summary').forEach(x => x.remove()); return g; },
        beiStart: () => { S.zieht = true; kompakt(w(), 'eb-kompakt', z.el, true); }, beiEnde: () => kompakt(w(), 'eb-kompakt', z.el, false),
        ablegen: r => fertig(r, a => { a.reihenfolge = [...w().querySelectorAll('.cat[data-sec]')].map(x => x.dataset.sec); }) });
    } else if (z.art === 'gruppe' || z.art === 'baustein') {
      if (z.art === 'gruppe' && !sofort && !e.target.closest('summary')) return;
      let zone = null, box = null, offen = false;
      S.zug = ziehe({ ...basis, kandidaten: () => [...s.querySelectorAll('details.grp[data-grp]:not(.grp-more), [data-eb-baustein]')],
        behaelter: () => [box ? (box.querySelector(':scope > .gb') || box) : zone].filter(Boolean),
        geist: el => { const g = el.cloneNode(true); g.querySelectorAll('.gb').forEach(x => x.remove()); return g; },
        beiStart: () => {
          S.zieht = true; box = mehrBox(s);
          if (box) { offen = box.open; box.open = true; }
          else if (z.art === 'gruppe') { zone = document.createElement('div'); zone.className = 'eb-zone'; zone.innerHTML = '<span>Weitere Optionen</span>'; koerper(s).append(zone); }
          kompakt(s, 'eb-kompakt-g', z.el, true);
        },
        beiEnde: () => { kompakt(s, 'eb-kompakt-g', z.el, false); if (box && !box.contains(z.el)) box.open = offen; if (zone && !zone.contains(z.el)) zone.remove(); },
        ablegen: r => fertig(r, a => merkeGruppe(a, z, z.el)) });
    } else if (z.art === 'option') {
      const kasten = z.el.parentNode, liste = () => [...kasten.children].filter(x => x.matches('[data-eb-opt]')), g = z.el.closest('details.grp');
      const raster = liste().some((x, i, l) => i && x.offsetTop === l[i - 1].offsetTop);
      S.zug = ziehe({ ...basis, raster, kandidaten: liste, beiStart: () => { S.zieht = true; },
        ablegen: r => fertig(r, a => { gruppeVon(a, z.sec, z.grp).reihenfolge = optionKeys(g); }) });
    } else if (z.art === 'zubehoer') {
      const eigene = z.el.closest('details.grp');
      if (!host.zubehoer.darf || !host.zubehoer.code(z.id) || !eigene) return;
      S.zug = ziehe({ ...basis, ziele: () => [...s.querySelectorAll('details.grp[data-grp]')].filter(g => g !== eigene && host.zubehoer.zielVon(g.dataset.grp)),
        beiStart: () => { S.zieht = true; kompakt(s, 'eb-kompakt-g', eigene, true); }, beiEnde: () => kompakt(s, 'eb-kompakt-g', eigene, false),
        ablegen: r => { S.zug = null; S.zieht = false; if (!r.begonnen) return; host.zeichnen(); if (r.ziel) zubehoerNach(z.id, host.zubehoer.zielVon(r.ziel.dataset.grp), host.zubehoer.zielVon(eigene.dataset.grp)); } });
    }
  }
  /** Tastatur: Alt + Pfeil rückt die Auswahl um einen Platz */
  function ruecke(dir) {
    const z = S.sel; if (!z || !z.el) return;
    const tausche = (liste, key) => { const i = liste.indexOf(key), j = i + dir; if (i < 0 || j < 0 || j >= liste.length) return null; [liste[i], liste[j]] = [liste[j], liste[i]]; return liste; };
    if (z.art === 'abschnitt') { const l = tausche([...w().querySelectorAll('.cat[data-sec]')].map(x => x.dataset.sec), z.sec); if (l) aendere(a => { a.reihenfolge = l; }, { weich: true }); }
    else if (z.art === 'gruppe' || z.art === 'baustein') { const l = tausche(gruppenKeys(secEl(z.sec)), z.art === 'baustein' ? BAUSTEIN + z.id : z.grp); if (l) aendere(a => { abschnittVon(a, z.sec).reihenfolge = l; }, { weich: true }); }
    else if (z.art === 'option') { const l = tausche(optionKeys(z.el.closest('details.grp')), z.opt); if (l) aendere(a => { gruppeVon(a, z.sec, z.grp).reihenfolge = l; }, { weich: true }); }
    if (S.sel && S.sel.el) S.sel.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /* ---------- 6. Aktionen ---------- */
  const textKnoten = el => [...el.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim()) || null;
  function textStelle(z) { return z.art === 'abschnitt' ? z.el.querySelector('.cat-h h2') : z.art === 'gruppe' ? z.el.querySelector(':scope > summary .gt') : z.art === 'option' ? titelElement(z.el) : null; }
  /** Bezeichnung direkt an Ort und Stelle ändern: ein Eingabefeld liegt genau über dem Text */
  function umbenennen(z = S.sel) {
    const ziel = z && z.el && textStelle(z); if (!ziel) return;
    beendeText(true); schliessePop(); waehle(z);
    const feld = document.createElement('div'); feld.className = 'eb-text';
    try { feld.contentEditable = 'plaintext-only'; } catch { feld.contentEditable = 'true'; }
    if (feld.contentEditable !== 'plaintext-only') feld.contentEditable = 'true';
    feld.setAttribute('role', 'textbox'); feld.setAttribute('aria-label', `${NAME[z.art]} umbenennen`); feld.spellcheck = true;
    const alt = (textKnoten(ziel)?.nodeValue || ziel.textContent || '').trim();
    feld.textContent = alt;
    const cs = getComputedStyle(ziel);
    Object.assign(feld.style, { font: cs.font, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight });
    root.append(feld);
    S.bearbeitet = { z, ziel, feld, alt };
    lege(); feld.focus();
    const sel = getSelection(), r = document.createRange(); r.selectNodeContents(feld); sel.removeAllRanges(); sel.addRange(r);
    feld.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); beendeText(true); } else if (e.key === 'Escape') { e.preventDefault(); beendeText(false); } });
    feld.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
    feld.addEventListener('blur', () => beendeText(true));
  }
  function textLage() {
    const b = S.bearbeitet; if (!b) return;
    if (!b.ziel.isConnected) { beendeText(false); return; }
    const t = textKnoten(b.ziel); let r = b.ziel.getBoundingClientRect();
    if (t) { const bereich = document.createRange(); bereich.selectNodeContents(t); const q = bereich.getBoundingClientRect(); if (q.width) r = q; }
    const rechts = (b.z.el.closest('.cat') || b.z.el).getBoundingClientRect().right - 12;
    Object.assign(b.feld.style, { left: Math.round(r.left - 7) + 'px', top: Math.round(r.top - 5) + 'px', minWidth: Math.round(Math.max(r.width + 16, 140)) + 'px', maxWidth: Math.round(Math.max(160, rechts - r.left)) + 'px' });
  }
  function beendeText(uebernehmen) {
    const b = S.bearbeitet; if (!b) return;
    S.bearbeitet = null;
    const neu = b.feld.textContent.replace(/\s+/g, ' ').trim(); b.feld.remove();
    if (!uebernehmen || neu === b.alt) return;
    const z = b.z;
    aendere(a => {
      const ziel = z.art === 'abschnitt' ? abschnittVon(a, z.sec) : z.art === 'gruppe' ? gruppeVon(a, z.sec, z.grp) : optionVon(a, z.sec, z.grp, z.opt);
      if (neu) ziel.titel = neu; else delete ziel.titel;   // leer = wieder die Standardbezeichnung
    });
  }
  /** Ausblenden mit Schutz: ein Abschnitt und eine Option je Gruppe bleiben immer sichtbar */
  function schalteAus(z = S.sel) {
    if (!z || !z.el) return;
    if (z.art === 'baustein') { AKT.loeschen(); return; }
    if (z.art === 'zubehoer') { AKT.zubehoerWeg(); return; }
    if (z.art === 'produktbild') { if (S.a.produktbild) AKT.produktBildWeg(); return; }
    const istAus = z.el.classList.contains('eb-aus');
    if (!istAus && z.art === 'abschnitt' && [...w().querySelectorAll('.cat[data-sec]:not(.eb-aus)')].length < 2) { melde('Mindestens ein Abschnitt muss sichtbar bleiben.', { art: 'err' }); return; }
    if (!istAus && z.art === 'option' && [...z.el.parentNode.children].filter(o => o.matches('[data-eb-opt]:not(.eb-aus)')).length < 2) { melde('Mindestens eine Option der Gruppe muss sichtbar bleiben.', { art: 'err' }); return; }
    aendere(a => {
      const ziel = z.art === 'abschnitt' ? abschnittVon(a, z.sec) : z.art === 'gruppe' ? gruppeVon(a, z.sec, z.grp) : optionVon(a, z.sec, z.grp, z.opt);
      if (istAus) delete ziel.aus; else ziel.aus = true;
    }, { weich: true });
    if (!istAus && z.art === 'option' && z.el.getAttribute('aria-checked') === 'true') melde('Ausgeblendet. Diese Option ist gerade gewählt – wer sie bereits gewählt hat, sieht sie weiter.');
  }
  function formular(titel, felder, { ok = 'Übernehmen', weg = '', beiOk, beiWeg }) {
    zeigePop(tools, `<form class="eb-form"><h3>${esc(titel)}</h3>${felder}<div class="eb-knoepfe">${weg ? `<button type="button" class="eb-k eb-k-weg" data-weg>${esc(weg)}</button>` : ''}<span></span><button type="button" class="eb-k" data-zu>Abbrechen</button><button class="eb-k eb-k-pri">${esc(ok)}</button></div></form>`, {
      bind(el) {
        const f = el.querySelector('form'), erstes = f.querySelector('input, textarea'); if (erstes) { erstes.focus(); if (erstes.select) erstes.select(); }
        f.addEventListener('submit', e => { e.preventDefault(); const werte = Object.fromEntries(new FormData(f)); schliessePop(); beiOk(werte); });
        f.querySelector('[data-zu]').onclick = () => schliessePop();
        const wegK = f.querySelector('[data-weg]'); if (wegK) wegK.onclick = () => { schliessePop(); beiWeg(); };
        f.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) f.requestSubmit(); });
      },
    });
  }
  const neueKennung = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, 'x') || 'h1';
  const AKT = {
    umbenennen: () => umbenennen(),
    aus: () => schalteAus(),
    mehr() { const z = S.sel, unten = !z.el.closest('details.grp-more'); aendere(a => { const G = gruppeVon(a, z.sec, z.grp); if (unten === (z.el.dataset.ebGrund === 'mehr')) delete G.mehr; else G.mehr = unten; }, { weich: true }); },
    hinweis() {
      const z = S.sel, alt = S.a.abschnitte?.[z.sec]?.gruppen?.[z.grp]?.hinweis || '';
      formular('Hinweis unter der Gruppe', `<textarea name="t" rows="3" maxlength="600" placeholder="Kurzer Hinweis für Kunden, z. B. wofür sich welche Ausführung eignet">${esc(alt)}</textarea>`, { weg: alt ? 'Entfernen' : '',
        beiOk: v => aendere(a => { const G = gruppeVon(a, z.sec, z.grp); if (v.t.trim()) G.hinweis = v.t; else delete G.hinweis; }), beiWeg: () => aendere(a => { delete gruppeVon(a, z.sec, z.grp).hinweis; }) });
    },
    text() {
      const z = S.sel, alt = S.a.abschnitte?.[z.sec]?.gruppen?.[z.grp]?.optionen?.[z.opt]?.text || '';
      formular('Beschreibung im Info-Blatt', `<p class="eb-klein">Erscheint, wenn Kunden bei dieser Option auf das (i) tippen. Leer = Standardtext.</p><textarea name="t" rows="5" maxlength="2000">${esc(alt)}</textarea>`, { weg: alt ? 'Standardtext' : '',
        beiOk: v => aendere(a => { const O = optionVon(a, z.sec, z.grp, z.opt); if (v.t.trim()) O.text = v.t; else delete O.text; }), beiWeg: () => aendere(a => { delete optionVon(a, z.sec, z.grp, z.opt).text; }) });
    },
    bild() {
      const z = S.sel, eigen = S.a.abschnitte?.[z.sec]?.gruppen?.[z.grp]?.optionen?.[z.opt]?.bild || '';
      bildWahl('Bild der Option', z, eigen, eigen ? { text: 'Standardbild', tun: () => aendere(a => { delete optionVon(a, z.sec, z.grp, z.opt).bild; }) } : null);
    },
    zubehoerBild() {
      const z = S.sel, jetzt = host.zubehoer.foto(z.id);
      bildWahl('Bild des Zubehörs', z, jetzt, jetzt ? { text: 'Bild aus ANTEROS', tun: () => zubehoerBild(z.id, '', jetzt) } : null);
    },
    galerie() { galerie().panel(root); leiste(); },
    kategorie: () => { if (kategorien) neueKategorie(); },
    wertNeu: id => { const chId = typeof id === 'string' && id ? id : S.sel?.grp; const ch = merkmal(chId); if (!ch) return;
      formular(`Neue Möglichkeit bei „${ch.name}“`, '<input name="name" maxlength="80" placeholder="z. B. Dach geschlossen" required>', { ok: 'Hinzufügen',
        beiOk: v => { const name = v.name.trim(); if (!name) return; aendereDef(d => { const c = d.characteristics.find(x => x.id === ch.id); c.values = [...c.values, { id: wertKennung(c, name), name }]; }, `„${name}“ hinzugefügt.`); } }); },
    wertWeg() {
      const z = S.sel, ch = merkmal(z.grp), id = wertVon(z); if (!ch || id === null) return;
      if (ch.values.length < 2) { melde('Eine Kategorie braucht mindestens eine Möglichkeit – sonst die Kategorie löschen.', { art: 'err' }); return; }
      S.sel = null;
      aendereDef(d => { const c = d.characteristics.find(x => x.id === ch.id); c.values = c.values.filter(v => String(v.id) !== String(id)); if (String(c.default) === String(id)) c.default = c.values[0].id;
        d.positions = d.positions.filter(p => !(p.when || []).some(w => w.c === ch.id && (w.in || []).map(String).includes(String(id)))); }, 'Möglichkeit gelöscht.');
    },
    kategorieWeg() {
      const sec = S.sel.sec, gid = sec.slice('custom-'.length), g = (S.def.groups || []).find(x => x.id === gid);
      frage(tools, `Kategorie „${g?.name || gid}“ löschen?`, 'Die Kategorie mit allen Möglichkeiten und zugeordneten Artikeln verschwindet aus dem Entwurf. Rückgängig ist möglich.', 'Löschen', () => {
        S.sel = null;
        aendereDef(d => { const ids = d.characteristics.filter(c => c.group === gid).map(c => c.id);
          d.groups = d.groups.filter(x => x.id !== gid); d.characteristics = d.characteristics.filter(c => c.group !== gid);
          d.positions = d.positions.filter(p => !(p.when || []).some(w => ids.includes(w.c))); }, 'Kategorie gelöscht.');
      });
    },
    artikel: () => artikelWahl(),
    produktBild() {
      const z = S.sel, eigen = S.a.produktbild || '';
      bildWahl('Produktbild', z, eigen, eigen ? { text: 'Standardbild', tun: () => AKT.produktBildWeg() } : null);
    },
    produktBildWeg() { aendere(a => { delete a.produktbild; }); melde('Wieder das Standardbild.', { aktion: 'Rückgängig', tun: () => rueck(false) }); },
    waehlen() { const el = S.sel?.el; if (!el) return; S.durchlass = true; try { el.click(); } finally { S.durchlass = false; } },
    zurueck() {
      const z = S.sel;
      aendere(a => {
        if (z.art === 'abschnitt') { delete a.abschnitte[z.sec]; }
        else if (z.art === 'gruppe') { delete a.abschnitte[z.sec].gruppen[z.grp]; }
        else delete a.abschnitte[z.sec].gruppen[z.grp].optionen[z.opt];
      }, { weich: true });
      melde(`${NAME[z.art]} zurückgesetzt.`);
    },
    baustein() {
      const z = S.sel, b = S.a.abschnitte?.[z.sec]?.bausteine?.[z.id] || {};
      formular('Hinweis', `<input name="titel" maxlength="90" placeholder="Überschrift (optional)" value="${esc(b.titel || '')}"><textarea name="text" rows="4" maxlength="2000" placeholder="Text">${esc(b.text || '')}</textarea>`, { weg: 'Löschen',
        beiOk: v => { if (!v.text.trim() && !v.titel.trim()) { AKT.loeschen(); return; } aendere(a => { abschnittVon(a, z.sec).bausteine[z.id] = { titel: v.titel, text: v.text }; }); }, beiWeg: () => AKT.loeschen() });
    },
    loeschen() { const z = S.sel; if (z?.art !== 'baustein') return; S.sel = null; aendere(a => { const A = abschnittVon(a, z.sec); delete A.bausteine[z.id]; if (A.reihenfolge) A.reihenfolge = A.reihenfolge.filter(k => k !== BAUSTEIN + z.id); }, { weich: true }); },
    verschieben: () => zubehoerWahl(),
    zubehoerWeg: () => zubehoerAus(S.sel.id, true),
    zubehoerAus: () => zubehoerListe(),
    /* Leiste */
    beenden: () => ende(),
    rueck: () => rueck(false),
    vor: () => rueck(true),
    modus(arg) { beendeText(true); schliessePop(); S.vorschau = arg === 'vorschau'; document.documentElement.classList.toggle('eb-vorschau', S.vorschau); S.sel = null; S.hover = null; host.zeichnen(); leiste(); werkzeug(); },
    bereiche: (_, knopf) => bereiche(knopf),
    veroeffentlichen: (_, knopf) => veroeffentlichen(knopf),
    erneut: () => speichere(),
  };
  function neuerHinweis(sec) {
    const id = neueKennung(), g = gruppenGeteilt(secEl(sec));
    aendere(a => { const A = abschnittVon(a, sec); (A.bausteine ||= {})[id] = { text: 'Neuer Hinweis' }; A.reihenfolge = [...g.haupt, BAUSTEIN + id, ...g.unten]; });
    const el = finde({ art: 'baustein', sec, id });
    if (!el) return;
    waehle({ art: 'baustein', sec, id, el }); el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => { if (S.sel?.id === id) AKT.baustein(); }, 80);
  }

  /* ---------- 7. Zubehör ---------- */
  async function zubehoerSetze(items, text, zurueck) {
    try {
      await host.zubehoer.setze(items);
      melde(text, zurueck ? { aktion: 'Rückgängig', tun: () => zubehoerSetze(zurueck, 'Rückgängig gemacht.') } : {});
    } catch (e) { melde(fehlerText(e), { art: 'err', ms: 9000 }); }
  }
  function zubehoerNach(id, ziel, vorher) {
    const code = host.zubehoer.code(id); if (!code || !ziel) return;
    zubehoerSetze([{ code, cat: ziel.cat, sub: ziel.sub }], `Nach „${ziel.name}“ verschoben – gilt sofort für alle Racks.`, vorher ? [{ code, cat: vorher.cat, sub: vorher.sub }] : null);
  }
  function zubehoerAus(id, aus) {
    const code = host.zubehoer.code(id); if (!code) return;
    S.sel = null; werkzeug();
    zubehoerSetze([{ code, ausblenden: aus }], aus ? 'Zubehör ausgeblendet – gilt sofort für alle Racks.' : 'Zubehör wieder eingeblendet.', [{ code, ausblenden: !aus }]);
  }
  async function zubehoerWahl() {
    const z = S.sel, code = host.zubehoer.code(z.id), eigene = z.el.closest('details.grp'), vorher = eigene ? host.zubehoer.zielVon(eigene.dataset.grp) : null;
    zeigePop(tools, '<div class="eb-form"><h3>Verschieben nach</h3><p class="eb-klein">Lädt …</p></div>');
    let d; try { d = await host.zubehoer.gruppen(); } catch (e) { schliessePop(); melde(fehlerText(e), { art: 'err' }); return; }
    const kat = Object.entries(d.kategorien || {});
    zeigePop(tools, `<div class="eb-form"><h3>Verschieben nach</h3><div class="eb-wahl-liste">${kat.map(([c, name]) => `<div class="eb-wahl-kat">${esc(name)}</div>${(d.untergruppen?.[c] || []).map(sub => `<button type="button" data-cat="${esc(c)}" data-sub="${esc(sub)}"${vorher && vorher.cat === c && vorher.sub === sub ? ' aria-current="true"' : ''}>${esc(sub)}</button>`).join('')}`).join('')}</div>
      <form class="eb-neu-gruppe"><select name="cat" aria-label="Bereich">${kat.map(([c, name]) => `<option value="${esc(c)}"${vorher && vorher.cat === c ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select><input name="sub" maxlength="80" placeholder="Neue Untergruppe" required><button class="eb-k eb-k-pri">Anlegen</button></form></div>`, {
      bind(el) {
        const nach = (cat, sub) => { schliessePop(); zubehoerSetze([{ code, cat, sub }], `Nach „${(d.kategorien[cat] || cat)} · ${sub}“ verschoben – gilt sofort für alle Racks.`, vorher ? [{ code, cat: vorher.cat, sub: vorher.sub }] : null); };
        el.querySelector('.eb-wahl-liste').onclick = e => { const b = e.target.closest('button[data-cat]'); if (b) nach(b.dataset.cat, b.dataset.sub); };
        el.querySelector('form').onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); if (v.sub.trim()) nach(v.cat, v.sub.trim()); };
      },
    });
  }
  async function zubehoerListe() {
    zeigePop(tools, '<div class="eb-form"><h3>Ausgeblendetes Zubehör</h3><p class="eb-klein">Lädt …</p></div>');
    let d; try { d = await host.zubehoer.gruppen(); } catch (e) { schliessePop(); melde(fehlerText(e), { art: 'err' }); return; }
    const weg = (d.items || []).filter(i => i.ausgeblendet);
    zeigePop(tools, `<div class="eb-form"><h3>Ausgeblendetes Zubehör</h3>${weg.length ? `<div class="eb-wahl-liste">${weg.map(i => `<div class="eb-zeile"><span><b>${esc(i.name)}</b><small>${esc(i.code)}</small></span><button type="button" class="eb-k" data-code="${esc(i.code)}">Einblenden</button></div>`).join('')}</div>` : '<p class="eb-klein">Es ist kein Zubehör ausgeblendet. Zum Ausblenden einen Artikel anklicken und das Auge wählen.</p>'}</div>`, {
      bind(el) { el.onclick = e => { const b = e.target.closest('button[data-code]'); if (!b) return; b.closest('.eb-zeile').remove(); zubehoerSetze([{ code: b.dataset.code, ausblenden: false }], 'Zubehör wieder eingeblendet.', [{ code: b.dataset.code, ausblenden: true }]); }; },
    });
  }

  /* ---------- 7b. Eigene Kategorien ---------- */
  const merkmal = id => (S.def?.characteristics || []).find(c => c.id === id) || null;
  /** Wert einer gewählten Option (aus ihrer Auswahl data-set) */
  function wertVon(z) { try { const p = JSON.parse(z.el.dataset.set || '{}'); return z.grp in p ? p[z.grp] : null; } catch { return null; } }
  const artikelVon = (chId, wert) => (S.def?.positions || []).find(p => (p.when || []).some(w => w.c === chId && (w.in || []).map(String).includes(String(wert)))) || null;
  const kurz = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
  function wertKennung(ch, name) { const basis = kurz(name) || 'wert'; let id = basis, i = 2; while ((ch.values || []).some(v => String(v.id) === id)) id = `${basis}_${i++}`; return id; }
  /** Eigene Teile der Definition ändern: Verlauf, anzeigen, speichern */
  function aendereDef(fn, text) {
    S.hist.push(schnapp()); if (S.hist.length > 100) S.hist.shift(); S.fut = [];
    const d = JSON.parse(JSON.stringify(eigenes())); fn(d);
    Object.assign(S.def, d);
    host.setzeDefinition(mitAnordnung());
    speichereBald(); leiste(); werkzeug();
    if (text) melde(text, { aktion: 'Rückgängig', tun: () => rueck(false) });
  }
  function neueKategorie() {
    formular('Neue Kategorie', `<input name="name" maxlength="60" placeholder="Name, z. B. Dach" required>
      <textarea name="werte" rows="6" placeholder="Möglichkeiten, eine je Zeile – z. B.&#10;Dach geschlossen&#10;Dach mit Lüftern"></textarea>
      <label class="eb-haken"><input type="checkbox" name="ohne" checked> „Ohne“ als erste Möglichkeit</label>
      <p class="eb-klein">Danach je Möglichkeit ein Bild aus der Galerie und einen Artikel aus dem Zubehör zuordnen. Regeln folgen später in der Produktpflege.</p>`, { ok: 'Anlegen',
      beiOk: v => {
        const name = v.name.trim(); if (!name) return;
        const d0 = eigenes(); let id = 'k_' + (kurz(name) || 'kategorie'), i = 2;
        while (d0.characteristics.some(c => c.id === id) || d0.groups.some(g => g.id === id)) id = `k_${kurz(name) || 'kategorie'}_${i++}`;
        const ch = { id, name, group: id, type: 'choice', display: 'cards', sapName: 'RK_' + id.toUpperCase().replace(/-/g, '_'), values: [] };
        if (v.ohne) ch.values.push({ id: 'ohne', name: 'Ohne' });
        for (const w of String(v.werte || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 40)) ch.values.push({ id: wertKennung(ch, w), name: w });
        if (!ch.values.length) ch.values.push({ id: 'ohne', name: 'Ohne' });
        ch.default = ch.values[0].id;
        aendereDef(d => { d.groups = [...d.groups, { id, name }]; d.characteristics = [...d.characteristics, ch]; }, `Kategorie „${name}“ angelegt.`);
        setTimeout(() => secEl('custom-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
      } });
  }
  /** Artikel aus dem Zubehörverzeichnis (ANTEROS) einer Möglichkeit zuordnen – erscheint dann in der Stückliste */
  async function artikelWahl() {
    const z = S.sel, ch = merkmal(z.grp), wert = wertVon(z); if (!ch || wert === null) return;
    const jetzt = artikelVon(ch.id, wert);
    zeigePop(tools, '<div class="eb-form"><h3>Artikel zuordnen</h3><p class="eb-klein">Lädt …</p></div>');
    let d; try { d = await host.zubehoer.gruppen(); } catch (e) { schliessePop(); melde(fehlerText(e), { art: 'err' }); return; }
    const items = (d.items || []).filter(i => !i.ausgeblendet);
    const zeile = i => `<button type="button" data-code="${esc(i.code)}" data-name="${esc(i.name)}"${jetzt && jetzt.sap === i.code ? ' aria-current="true"' : ''}><b>${esc(i.name)}</b><small>${esc(i.code)}${i.sub ? ' · ' + esc(i.sub) : ''}</small></button>`;
    zeigePop(tools, `<div class="eb-form"><h3>Artikel für „${esc(z.el.querySelector('.tl-t, .rw-t, .chp')?.textContent?.trim() || wert)}“</h3><input class="eb-gal-suche" type="search" placeholder="Name oder Artikelnummer" aria-label="Artikel suchen">
      <div class="eb-wahl-liste eb-artikel"></div><div class="eb-knoepfe">${jetzt ? '<button type="button" class="eb-k eb-k-weg" data-weg>Zuordnung entfernen</button>' : ''}<span></span></div></div>`, {
      bind(el) {
        const box = el.querySelector('.eb-artikel'), feld = el.querySelector('input');
        const zeichne = () => { const w = feld.value.trim().toLowerCase().split(/\s+/).filter(Boolean); const f = items.filter(i => w.every(x => `${i.name} ${i.code} ${i.sub || ''}`.toLowerCase().includes(x))).slice(0, 80); box.innerHTML = f.map(zeile).join('') || '<p class="eb-klein">Keine Treffer.</p>'; };
        zeichne(); feld.oninput = zeichne; feld.focus();
        box.onclick = e => { const b = e.target.closest('button[data-code]'); if (!b) return; schliessePop(); setzeArtikel(ch, wert, b.dataset.code, b.dataset.name); };
        const weg = el.querySelector('[data-weg]'); if (weg) weg.onclick = () => { schliessePop(); setzeArtikel(ch, wert, '', ''); };
      },
    });
  }
  function setzeArtikel(ch, wert, code, name) {
    aendereDef(d => {
      d.positions = d.positions.filter(p => !(p.when || []).some(w => w.c === ch.id && (w.in || []).map(String).includes(String(wert))));
      const c = d.characteristics.find(x => x.id === ch.id), v = c && c.values.find(x => String(x.id) === String(wert));
      if (code) {
        d.positions.push({ id: `p_${ch.id}_${kurz(wert) || 'w'}`.slice(0, 60), role: 'option', group: ch.name, sap: code, text: name, qty: 1, when: [{ c: ch.id, in: [wert] }] });
        if (v) v.description = `Art.-Nr. ${code.replace(/^B(?=\d)/, '')}`;
      } else if (v && /^Art\.-Nr\. /.test(v.description || '')) delete v.description;
    }, code ? `„${name}“ zugeordnet – steht bei dieser Möglichkeit in der Stückliste.` : 'Zuordnung entfernt.');
  }

  /* ---------- 7a. Bilder ---------- */
  /** Kann diesem Element ein Bild zugeordnet werden? Optionen mit Bildfeld und Zubehör mit ANTEROS-Daten */
  const bildZiel = z => !!z && (z.art === 'produktbild' || (z.art === 'option' && !!z.el.querySelector('.tl-img, .rw-img')) || (z.art === 'zubehoer' && !!host.zubehoer?.darf && !!host.zubehoer.code(z.id)));
  async function zubehoerBild(id, url, vorher = '') {
    try {
      await host.zubehoer.bild(id, url);
      melde(url ? 'Bild zugeordnet – gilt sofort für alle Racks.' : 'Wieder das Bild aus ANTEROS.', { aktion: 'Rückgängig', tun: () => zubehoerBild(id, vorher && vorher.startsWith('/media/') ? vorher : '') });
    } catch (e) { melde(fehlerText(e), { art: 'err', ms: 9000 }); }
  }
  function bildZuordnen(z, url) {
    if (!bildZiel(z)) { melde(host.zubehoer ? 'Bilder lassen sich Optionen mit Bild und Zubehörartikeln zuordnen.' : 'Bilder lassen sich Optionen mit Bild und dem Produktbild zuordnen.'); return; }
    if (z.art === 'produktbild') { aendere(a => { a.produktbild = url; }); melde('Produktbild gesetzt – sichtbar für Kunden nach „Veröffentlichen“.', { aktion: 'Rückgängig', tun: () => rueck(false) }); }
    else if (z.art === 'option') { aendere(a => { optionVon(a, z.sec, z.grp, z.opt).bild = url; }); melde('Bild zugeordnet – sichtbar für Kunden nach „Veröffentlichen“.', { aktion: 'Rückgängig', tun: () => rueck(false) }); }
    else zubehoerBild(z.id, url, host.zubehoer.foto(z.id));
  }
  function bildFuerAuswahl(url) {
    if (S.sel && bildZiel(S.sel)) bildZuordnen(S.sel, url);
    else melde(`Erst ${bildZiele} anklicken – oder das Bild direkt darauf ziehen.`);
  }
  /** Bild ändern: Auswahl aus der Galerie (mit Suche) oder neues Bild hochladen */
  function bildWahl(titel, z, aktuell, zurueck) {
    zeigePop(tools, `<div class="eb-form eb-bildwahl"><h3>${esc(titel)}</h3><input class="eb-gal-suche" type="search" placeholder="Bilder suchen" aria-label="Bilder suchen"><div class="eb-gal-pop"><p class="eb-klein">Lädt …</p></div><p class="eb-fehler" hidden></p>
      <div class="eb-knoepfe">${zurueck ? `<button type="button" class="eb-k eb-k-weg" data-weg>${esc(zurueck.text)}</button>` : ''}<span></span><label class="eb-k eb-k-pri">Hochladen<input type="file" multiple accept="image/jpeg,image/png,image/webp,.zip" hidden></label></div></div>`, {
      bind(el) {
        const box = el.querySelector('.eb-gal-pop'), fehler = el.querySelector('.eb-fehler');
        let items = [], suche = '';
        const zeichne = () => { const f = items.filter(i => !suche || suche.split(/\s+/).every(w => i.name.toLowerCase().includes(w))); box.innerHTML = galerie().raster(f, { aktuell, ziehbar: false }); };
        galerie().laden().then(l => { items = l; zeichne(); }).catch(x => { box.innerHTML = `<p class="eb-fehler">${esc(fehlerText(x))}</p>`; });
        el.querySelector('.eb-gal-suche').oninput = e => { suche = e.target.value.trim().toLowerCase(); zeichne(); };
        box.onclick = e => { const b = e.target.closest('[data-url]'); if (!b) return; schliessePop(); bildZuordnen(z, b.dataset.url); };
        const wegK = el.querySelector('[data-weg]'); if (wegK) wegK.onclick = () => { schliessePop(); zurueck.tun(); };
        el.querySelector('input[type=file]').onchange = async e => {
          const knopf = el.querySelector('label'); knopf.classList.add('eb-laedt'); fehler.hidden = true;
          try {
            const dateien = await galerie().sammle(e.target.files);
            const r = await galerie().hochladen(dateien);
            if (r.fehler) { fehler.hidden = false; fehler.textContent = r.gruende.join(' · '); }
            items = await galerie().laden();
            // Ein einzelnes Bild gleich zuordnen, mehrere stehen danach zur Auswahl
            if (dateien.length === 1 && !r.fehler) { schliessePop(); bildZuordnen(z, items[0].url); return; }
            zeichne();
          } catch (x) { fehler.hidden = false; fehler.textContent = fehlerText(x); }
          finally { knopf.classList.remove('eb-laedt'); }
        };
      },
    });
  }
  /** Bild aus der Galerie auf ein Element ziehen */
  function bildUeber(e) {
    if (!zeigtAlles() || !e.dataTransfer?.types?.includes(ZIEH_TYP)) return;
    const z = zielVon(e.target);
    if (!bildZiel(z)) { if (S.hover) { S.hover = null; lege(); } return; }
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
    if (!gleich(z, S.hover)) { S.hover = z; lege(); }
  }
  function bildAb(e) {
    if (!zeigtAlles() || !e.dataTransfer?.types?.includes(ZIEH_TYP)) return;
    const z = zielVon(e.target); e.preventDefault();
    document.documentElement.classList.remove('eb-bild-zieht');
    if (!bildZiel(z)) return;
    waehle(z); bildZuordnen(z, e.dataTransfer.getData(ZIEH_TYP));
  }

  /* ---------- 8. Leiste oben ---------- */
  function leiste() {
    if (!leisteEl) return;
    const stand = S.fehler ? `<button type="button" class="eb-stand eb-rot" data-eb-act="erneut" title="${esc(fehlerText(S.fehler))}">Nicht gespeichert – erneut versuchen</button>`
      : `<span class="eb-stand${S.entwurf || S.offen || S.laeuft ? ' eb-entwurf' : ''}">${S.laeuft || S.offen ? 'Speichert …' : S.entwurf ? 'Entwurf gespeichert · noch nicht veröffentlicht' : 'Veröffentlichter Stand'}</span>`;
    const h = `<button type="button" class="eb-l-zu" data-eb-act="beenden" title="Bearbeiten beenden">${ic('x')}<span>Fertig</span></button>
      <div class="eb-l-wer"><b>${esc(S.def?.name || '')}</b>${stand}</div>
      <div class="eb-l-modus" role="group" aria-label="Ansicht"><button type="button" data-eb-act="modus" data-arg="bearbeiten" aria-pressed="${!S.vorschau}">${ic('stift')}<span>Bearbeiten</span></button><button type="button" data-eb-act="modus" data-arg="vorschau" aria-pressed="${S.vorschau}">${ic('auge')}<span>Vorschau</span></button></div>
      <div class="eb-l-rechts"><button type="button" class="eb-l-k" data-eb-act="rueck" title="Rückgängig" aria-label="Rückgängig"${S.hist.length ? '' : ' disabled'}>${ic('zurueck')}</button><button type="button" class="eb-l-k" data-eb-act="vor" title="Wiederholen (Umschalt + Strg/⌘ + Z)" aria-label="Wiederholen"${S.fut.length ? '' : ' disabled'}>${ic('wieder')}</button>
        ${kategorien ? `<button type="button" class="eb-l-k eb-l-breit" data-eb-act="kategorie" title="Neue Kategorie mit Möglichkeiten anlegen, z. B. Dach">${ic('plus')}<span>Kategorie</span></button>` : ''}
        <button type="button" class="eb-l-k eb-l-breit" data-eb-act="galerie" aria-pressed="${!!gal?.offen}" title="Bildergalerie: Bilder ablegen und zuordnen">${ic('bild')}<span>Bilder</span></button>
        <button type="button" class="eb-l-k eb-l-breit" data-eb-act="bereiche" aria-haspopup="menu">${ic('mehr')}<span>Mehr</span></button>
        <button type="button" class="eb-l-pri" data-eb-act="veroeffentlichen"${S.entwurf || S.offen ? '' : ' disabled'} title="${S.darfFreigeben ? 'Entwurf für Kunden freigeben' : 'Veröffentlichen dürfen Produktmanagement und Verwaltung'}">Veröffentlichen</button></div>`;
    if (leisteEl.dataset.h !== h) { leisteEl.dataset.h = h; leisteEl.innerHTML = h; }
  }
  /** Was sich nicht in der Kundenansicht einrichten lässt, hat einen eigenen Bereich */
  function bereiche(knopf) {
    const links = (host.bereiche ? host.bereiche(S.id) : []).map(b => `<a href="${esc(b.href)}" target="_blank" rel="noopener">${ic(b.symbol || 'wuerfel')}<span><b>${esc(b.titel)}</b><small>${esc(b.text)}</small></span>${ic('pfeil')}</a>`).join('');
    const hat = !!anordnung();
    zeigePop(knopf, `<div class="eb-menu"><div class="eb-menu-t">Eigene Bereiche</div>${links}<div class="eb-menu-t">Anordnung</div>
      <button type="button" data-m="alles"${hat ? '' : ' disabled'}>${ic('zurueck')}<span><b>Alles auf Standard zurücksetzen</b><small>Reihenfolge, Namen, Ausgeblendetes und Hinweise dieses Produkts</small></span></button>
      <button type="button" data-m="verwerfen"${S.entwurf && S.produkt?.publishedVersion ? '' : ' disabled'}>${ic('muell')}<span><b>Entwurf verwerfen</b><small>Zurück zum veröffentlichten Stand</small></span></button></div>`, {
      bind(el) {
        el.onclick = async e => {
          const m = e.target.closest('button[data-m]'); if (!m) return;
          schliessePop();
          if (m.dataset.m === 'alles') { S.sel = null; aendere(a => { for (const k of Object.keys(a)) delete a[k]; }, { weich: true }); melde('Anordnung zurückgesetzt.', { aktion: 'Rückgängig', tun: () => rueck(false) }); }
          else frage(knopf, 'Entwurf verwerfen?', 'Alle unveröffentlichten Änderungen an diesem Produkt gehen verloren – auch solche aus der Produktpflege.', 'Verwerfen', verwerfen);
        };
      },
    });
  }
  function frage(anker, titel, text, ok, tun) {
    zeigePop(anker, `<div class="eb-form"><h3>${esc(titel)}</h3><p class="eb-klein">${esc(text)}</p><div class="eb-knoepfe"><span></span><button type="button" class="eb-k" data-zu>Abbrechen</button><button type="button" class="eb-k eb-k-weg" data-ok>${esc(ok)}</button></div></div>`, {
      bind(el) { el.querySelector('[data-zu]').onclick = () => schliessePop(); el.querySelector('[data-ok]').onclick = () => { schliessePop(); tun(); }; },
    });
  }
  async function verwerfen() {
    try {
      await speichere();
      await host.api(`/api/intern/produkte/${encodeURIComponent(S.id)}/verwerfen`, { method: 'POST', body: { expectedRevision: S.revision } });
      await lade(S.id); melde('Entwurf verworfen – Sie sehen den veröffentlichten Stand.');
    } catch (e) { melde(fehlerText(e), { art: 'err', ms: 9000 }); }
  }
  async function veroeffentlichen(knopf) {
    beendeText(true); await speichere();
    if (S.fehler) { melde(fehlerText(S.fehler), { art: 'err' }); return; }
    if (!S.darfFreigeben) { zeigePop(knopf, '<div class="eb-form"><h3>Entwurf ist gespeichert</h3><p class="eb-klein">Veröffentlichen dürfen Produktmanagement und Verwaltung. Ihre Änderungen warten im Entwurf des Produkts und sind für Kunden noch nicht sichtbar.</p></div>'); return; }
    const naechste = (S.produkt?.publishedVersion || 0) + 1;
    zeigePop(knopf, `<form class="eb-form"><h3>Version ${naechste} veröffentlichen?</h3><p class="eb-klein">Kunden sehen den Entwurf dann sofort – die Anordnung und alle weiteren offenen Änderungen an diesem Produkt.</p>
      <input name="notiz" maxlength="300" placeholder="Was wurde geändert? (optional)"><div class="eb-befunde" hidden></div>
      <div class="eb-knoepfe"><span></span><button type="button" class="eb-k" data-zu>Abbrechen</button><button class="eb-k eb-k-pri">Veröffentlichen</button></div></form>`, {
      bind(el) {
        const f = el.querySelector('form'); f.querySelector('[data-zu]').onclick = () => schliessePop(); f.querySelector('input').focus();
        f.onsubmit = async e => {
          e.preventDefault(); const k = f.querySelector('.eb-k-pri'), box = f.querySelector('.eb-befunde'); k.disabled = true; k.classList.add('eb-laedt'); box.hidden = true;
          try {
            const r = await host.api(`/api/intern/produkte/${encodeURIComponent(S.id)}/veroeffentlichen`, { method: 'POST', body: { notiz: f.notiz.value.trim() || 'Anordnung im Konfigurator bearbeitet', expectedRevision: S.revision } });
            schliessePop(); await lade(S.id);
            melde(`Veröffentlicht – Version ${r.version} ist jetzt für Kunden sichtbar.`, { art: 'ok', ms: 7000 });
          } catch (x) {
            k.disabled = false; k.classList.remove('eb-laedt'); box.hidden = false;
            const punkte = x.details?.issues || [];
            box.innerHTML = `<b>${esc(x.message || 'Das Veröffentlichen hat nicht geklappt.')}</b>${punkte.length ? `<ul>${punkte.slice(0, 6).map(p => `<li>${esc(p.message)}</li>`).join('')}</ul>` : `<span>${esc(x.hint || '')}</span>`}`;
          }
        };
      },
    });
  }

  /* Einblendung am Element oder an der Leiste */
  function zeigePop(anker, html, { bind } = {}) {
    schliessePop();
    pop.innerHTML = html; pop.hidden = false;
    const a = (anker && !anker.hidden ? anker : leisteEl).getBoundingClientRect(), b = pop.getBoundingClientRect();
    const unten = a.bottom + 8 + b.height <= innerHeight - 8 || a.top - 8 - b.height < leisteEl.offsetHeight;
    pop.style.left = Math.round(Math.min(Math.max(a.right - b.width, 8), innerWidth - b.width - 8)) + 'px';
    pop.style.top = Math.round(unten ? Math.min(a.bottom + 8, innerHeight - b.height - 8) : a.top - 8 - b.height) + 'px';
    if (bind) bind(pop);
    const drausen = e => { if (!pop.contains(e.target) && !(anker && anker.contains(e.target))) schliessePop(); };
    setTimeout(() => document.addEventListener('pointerdown', drausen, true), 0);
    popZu = () => document.removeEventListener('pointerdown', drausen, true);
  }
  function schliessePop() { if (popZu) { popZu(); popZu = null; } if (pop) { pop.hidden = true; pop.innerHTML = ''; } }
  let meldeT = 0;
  function melde(text, { art = '', ms = 0, aktion = '', tun = null } = {}) {
    clearTimeout(meldeT); ms ||= aktion ? 10000 : 5000;   // mit „Rückgängig“ bleibt die Meldung länger stehen
    meldung.className = 'eb-meldung' + (art ? ' eb-' + art : '');
    meldung.innerHTML = `<span>${esc(text)}</span>${aktion ? `<button type="button">${esc(aktion)}</button>` : ''}`;
    meldung.hidden = false;
    const k = meldung.querySelector('button'); if (k) k.onclick = () => { meldung.hidden = true; tun(); };
    meldeT = setTimeout(() => { meldung.hidden = true; }, ms);
  }

  /* ---------- 9. Ereignisse ---------- */
  const halt = e => { e.preventDefault(); e.stopPropagation(); };
  const inEingabe = t => !!(t && t.closest && t.closest('input, textarea, select, [contenteditable]'));
  function zeiger(e) {
    if (!zeigtAlles() || S.zieht || e.pointerType === 'touch') return;
    const z = root.contains(e.target) ? S.hover : zielVon(e.target);
    if (!gleich(z, S.hover) || (z && z.el !== S.hover?.el)) { S.hover = z; lege(); }
  }
  function runter(e) {
    if (!zeigtAlles() || e.button > 0) return;
    if (root.contains(e.target)) {
      const griff = e.target.closest('[data-eb-griff]');
      if (griff && S.sel && S.sel.el) { e.preventDefault(); beendeText(true); schliessePop(); starteZiehen(e, S.sel, true); }
      return;
    }
    if (!w().contains(e.target)) { if (!S.bearbeitet) { S.sel = null; werkzeug(); } return; }
    if (e.target.closest('.cat-h .chev, .gchev, details.grp-more > summary, [data-eb-neu], [data-eb-neu-wert]')) return;
    const z = zielVon(e.target); if (!z) return;
    e.stopPropagation();
    if (e.pointerType !== 'touch') { e.preventDefault(); waehle(z); }   // Finger: erst das Tippen wählt aus (Wischen scrollt)
    starteZiehen(e, z);
  }
  function klick(e) {
    if (!S.aktiv) return;
    if (root.contains(e.target)) {
      const k = e.target.closest('[data-eb-act]');
      if (k && !k.disabled && AKT[k.dataset.ebAct]) { e.preventDefault(); try { AKT[k.dataset.ebAct](k.dataset.arg, k); } catch (x) { console.error(x); melde(fehlerText(x), { art: 'err' }); } }
      return;
    }
    if (S.vorschau || S.durchlass) return;
    if (S.schlucke) { S.schlucke = false; halt(e); return; }
    if (!w().contains(e.target)) return;
    const neu = e.target.closest('[data-eb-neu]'); if (neu) { halt(e); neuerHinweis(neu.dataset.ebNeu); return; }
    const nw = e.target.closest('[data-eb-neu-wert]'); if (nw) { halt(e); AKT.wertNeu(nw.dataset.ebNeuWert); return; }
    if (e.target.closest('.cat-h .chev, .gchev, details.grp-more > summary')) return;   // Auf- und Zuklappen bleibt möglich
    const z = zielVon(e.target); if (z) waehle(z);
    halt(e);
  }
  function doppel(e) {
    if (!zeigtAlles() || root.contains(e.target) || !w().contains(e.target)) return;
    const z = zielVon(e.target); if (!z) return;
    halt(e);
    if (z.art === 'baustein') { waehle(z); AKT.baustein(); } else if (z.art === 'produktbild') { waehle(z); AKT.produktBild(); } else if (z.art !== 'zubehoer') umbenennen(z);
  }
  function taste(e) {
    if (!S.aktiv || S.zieht) return;
    const mod = e.metaKey || e.ctrlKey;
    if (inEingabe(e.target)) { if (e.key === 'Escape' && !pop.hidden && !S.bearbeitet) { schliessePop(); e.stopPropagation(); } return; }
    if (mod && e.key.toLowerCase() === 'z') { halt(e); rueck(e.shiftKey); return; }
    if (mod && e.key.toLowerCase() === 'y') { halt(e); rueck(true); return; }
    if (S.vorschau) return;
    if (e.key === 'Escape') { halt(e); if (!pop.hidden) schliessePop(); else if (S.sel) { S.sel = null; werkzeug(); } return; }
    if (!S.sel || mod) { if (!mod && e.key.length === 1) e.stopPropagation(); return; }   // Kürzel des Konfigurators (T, M …) ruhen beim Bearbeiten
    if (e.key === 'Enter' || e.key === 'F2') { halt(e); if (S.sel.art === 'baustein') AKT.baustein(); else if (S.sel.art === 'zubehoer') AKT.verschieben(); else if (S.sel.art === 'produktbild') AKT.produktBild(); else umbenennen(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { halt(e); schalteAus(); }
    else if (e.altKey && ['ArrowUp', 'ArrowLeft'].includes(e.key)) { halt(e); ruecke(-1); }
    else if (e.altKey && ['ArrowDown', 'ArrowRight'].includes(e.key)) { halt(e); ruecke(1); }
    else if (e.key.length === 1) e.stopPropagation();
  }
  const keinZug = e => { if (zeigtAlles() && w().contains(e.target)) e.preventDefault(); };
  const keinWischen = e => { if (S.zieht) e.preventDefault(); };
  const keinMenue = e => { if (S.zieht) e.preventDefault(); };
  function binde(an) {
    const f = an ? 'addEventListener' : 'removeEventListener';
    document[f]('pointermove', zeiger, true); document[f]('pointerdown', runter, true); document[f]('click', klick, true); document[f]('dblclick', doppel, true);
    document[f]('keydown', taste, true); document[f]('dragstart', keinZug, true); document[f]('contextmenu', keinMenue, true);
    document[f]('dragover', bildUeber, true); document[f]('drop', bildAb, true);
    document[f]('touchmove', keinWischen, { capture: true, passive: false });
    window[f]('scroll', lege, { capture: true, passive: true }); window[f]('resize', lege);
  }

  return { start, ende, nachRender, zeigtAlles, get aktiv() { return S.aktiv; }, get zieht() { return S.zieht; }, get produktId() { return S.id; } };
}
