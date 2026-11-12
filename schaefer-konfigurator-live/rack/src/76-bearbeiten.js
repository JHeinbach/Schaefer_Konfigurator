/* =====================================================================
   BEARBEITEN – den Rack-Konfigurator direkt in der Kundenansicht einrichten
   ---------------------------------------------------------------------
   Mitarbeiter mit dem Recht „produkte“ ordnen Abschnitte, Gruppen und Optionen dort an, wo Kunden sie sehen.
   Der Bearbeiten-Modus selbst (public/assets/js/bearbeiten/editor.js) wird erst beim Start nachgeladen –
   Kunden laden davon nichts. Hier steht nur die Verbindung zum Rack-Konfigurator.

   Inhalt
     1. Bearbeiten: darf(), start(), stop(), zeigtAlles(), zieht, nachRender() – von renderAcc() und Anordnung genutzt
     2. Verbindung (host): Produkt, Entwurf anwenden, zeichnen, eigene Bereiche (3D, Ausführungen, Artikel …)
     3. Zubehör: Gruppe, Sichtbarkeit und Bild je Artikel (ANTEROS-Zubehör; gilt sofort und für alle Racks)
     4. Einstieg: Knopf unten rechts für berechtigte Mitarbeiter, Konto-Menü, Adresse /rack?p=<Produkt>&bearbeiten=1
   Was gespeichert wird: definition.anordnung im Entwurf des Produkts (shared/anordnung.js); sichtbar für Kunden
   nach „Veröffentlichen“.
   ===================================================================== */
const Bearbeiten = (() => {
  let ed = null, laedt = false, designVorher = '';
  const darf = () => isStaff() && (K.user.perms || []).includes('produkte');

  /* ---------- 3. Zubehör ---------- */
  const zubehoer = {
    get darf() { return isStaff() && (K.user.perms || []).includes('freigabe'); },
    /** ANTEROS-Code eines Zubehörartikels (leer = Katalogartikel ohne PIM-Daten, Gruppe fest) */
    code(id) { const a = PIM.list(articleNumber(App.state)).find(x => x.artikelId === id); return a ? a.code : (productById(id) || {}).pimCode || ''; },
    zielVon(key) { return ACC_GRUPPEN[key] || null; },
    gruppen: () => API.call('/api/intern/pim/zubehoer-gruppen'),
    async setze(items) {
      await API.call('/api/intern/pim/zubehoer-gruppen', { method: 'PUT', body: { items } });
      await PIM.neu(App.state);
      renderAll();
    },
    /** Foto eines Artikels (aus ANTEROS oder in der Galerie zugeordnet) */
    foto(id) { return (productById(id) || {}).foto || ''; },
    /** Bild aus der Galerie zuordnen; leer = wieder das Bild aus ANTEROS */
    async bild(id, url) {
      const code = this.code(id); if (!code) throw new Error('Dieser Artikel hat keine ANTEROS-Daten.');
      await API.call(`/api/intern/pim/artikel/${encodeURIComponent(code)}/bild`, { method: 'PUT', body: { url } });
      await PIM.neu(App.state);
      if (typeof Previews !== 'undefined' && Previews.vergiss) Previews.vergiss(id);
      renderAll();
    },
  };

  /* ---------- 2. Verbindung ---------- */
  const host = {
    bereich: 'rack',
    produktId: () => { const p = App.state && productOf(App.state); return p ? p.id : ''; },
    wurzel: () => $('#pbody'),
    api: (path, opts) => API.call(path, opts),
    toast: (text, o) => toast(text, o),
    zeichnen: () => renderAll(),
    /** Entwurf (oder veröffentlichten Stand) eines Produkts in die laufende Ansicht übernehmen */
    setzeDefinition(def) {
      const defs = productList().map(p => (p.id === def.id ? { ...def, _cover: p.definition._cover } : p.definition));
      if (!defs.some(d => d.id === def.id)) defs.push(def);
      installProducts(defs);
      Shell.views.invalidateKey();
      applyState(normalize(clone(App.state)), { rebuild: true });
    },
    setzeAnordnung(id, a) {
      const p = rackProductById(id); if (!p) return;
      if (a) p.definition.anordnung = a; else delete p.definition.anordnung;
      renderAll();
    },
    bereiche: id => {
      const zu = schritt => `/rack/intern/produkte/${encodeURIComponent(id)}?schritt=${schritt}`;
      return [
        { titel: '3D-Darstellung', text: 'Modell, Ansichten, Türpunkte und Animationen', href: zu('darstellung'), symbol: 'wuerfel' },
        { titel: 'Ausführungen und eigene Merkmale', text: 'Welche Breiten, Höhen, Tiefen und Farben es gibt', href: zu('auswahl'), symbol: 'liste' },
        { titel: 'Artikel, Preise und Vorlagen', text: 'Bestellnummern, Listenpreise, Startausführungen', href: zu('artikel'), symbol: 'text' },
        { titel: 'ANTEROS-Daten', text: 'Exporte einspielen, Produktgruppen abgleichen', href: '/rack/intern/pim', symbol: 'wechsel' },
      ];
    },
    zubehoer,
    beendet() {
      ed = null;
      if (designVorher) { Design.set(designVorher); designVorher = ''; }
      knopf();
      const u = new URL(location.href); if (u.searchParams.has('bearbeiten')) { u.searchParams.delete('bearbeiten'); history.replaceState(null, '', u); }
    },
  };

  /* ---------- 1. Start und Ende ---------- */
  async function start() {
    if (ed || laedt) return;
    if (!darf()) { toast('Zum Bearbeiten bitte als Mitarbeiter mit Produktrechten anmelden.', { kind: 'err' }); return; }
    laedt = true; closeOverlays(); Shell.summary.close(); if (App.view !== 'config') showView('config');
    // Schrittführung „SCHÄFER Linie“ zeigt immer nur einen Abschnitt – zum Anordnen braucht es alle untereinander
    if (Design.steps) { designVorher = 'schaefer'; Design.set('klassisch'); }
    try {
      const { createEditor } = await import('/assets/js/bearbeiten/editor.js');
      const e = createEditor(host);
      ed = e; knopf();
      await e.start();
    } catch (x) {
      ed = null; knopf();
      if (designVorher) { Design.set(designVorher); designVorher = ''; }
      console.error('Bearbeiten', x); toast(errText(x), { kind: 'err', ms: 8000 });
    } finally { laedt = false; }
  }
  const stop = () => (ed ? ed.ende() : Promise.resolve());

  /* ---------- 4. Einstieg ---------- */
  function knopf() {
    let b = $('#ebStart');
    if (!darf() || CONFIG.editorPreview || CONFIG.embed) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('button'); b.id = 'ebStart'; b.type = 'button'; b.dataset.act = 'bearbeiten';
      b.innerHTML = `${icon('edit', 's')}<span>Konfigurator bearbeiten</span>`; b.title = 'Abschnitte, Gruppen und Optionen direkt hier anordnen';
      document.body.append(b);
    }
    b.hidden = !!ed;
  }
  /** Nach dem Start: Knopf zeigen; mit ?bearbeiten=1 (aus der Produktpflege) gleich loslegen */
  function init() {
    knopf();
    if (darf() && new URLSearchParams(location.search).get('bearbeiten') === '1') setTimeout(start, 300);
  }
  return {
    darf, start, stop, init,
    umschalten: () => (ed ? stop() : start()),
    zeigtAlles: () => !!ed && ed.zeigtAlles(),
    get an() { return !!ed && ed.aktiv; },
    get zieht() { return !!ed && ed.zieht; },
    nachRender() { if (ed) ed.nachRender(); },
  };
})();
