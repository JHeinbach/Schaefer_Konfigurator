/* =====================================================================
   BEARBEITEN – den Konfigurator Betriebseinrichtung direkt in der Kundenansicht einrichten
   ---------------------------------------------------------------------
   Mitarbeiter mit dem Recht „produkte“ ordnen Abschnitte, Gruppen und Optionen dort an, wo Kunden sie sehen:
   Reihenfolge, Namen, Ausblenden, Hinweise, Bilder von Optionen, Beschreibung im Info-Blatt, Produktbild.
   Der Bearbeiten-Modus selbst (public/assets/js/bearbeiten/editor.js, gemeinsam mit dem Rack-Konfigurator)
   wird erst beim Start nachgeladen – Kunden laden davon nichts. Hier steht nur die Verbindung zu diesem Konfigurator.

   Inhalt
     1. Bearbeiten: darf(), start(), stop(), zeigtAlles(), zieht, nachRender() – von renderAcc() und Anordnung genutzt
     2. Verbindung (host): Produkt, Entwurf anwenden, zeichnen, eigene Bereiche (Produkt-Assistent)
     3. Einstieg: Knopf unten rechts für berechtigte Mitarbeiter, Konto-Menü, Adresse /konfigurator?p=<Produkt>&bearbeiten=1
   Bewusst nicht hier (nur IT-Racks): Zubehör aus ANTEROS (host.zubehoer) und eigene Kategorien (host.kategorien) –
   Auswahlmöglichkeiten, Regeln und Artikel pflegt der Produkt-Assistent.
   Was gespeichert wird: definition.anordnung im Entwurf des Produkts (shared/anordnung.js); sichtbar für Kunden
   nach „Veröffentlichen“.
   ===================================================================== */
const Bearbeiten = (() => {
  let ed = null, laedt = false;
  const darf = () => isStaff() && (P.user.perms || []).includes('produkte') && (P.user.bereiche || ['betrieb']).includes('betrieb');

  /* ---------- 2. Verbindung ---------- */
  const host = {
    bereich: 'betrieb',
    kategorien: false,   // eigene Kategorien (Merkmale + ANTEROS-Artikel) gibt es nur im Rack-Konfigurator
    produktId: () => (DEF ? P.id : ''),
    wurzel: () => $('#pbody'),
    api: (path, opts) => API.call(path, opts),
    toast: (text, o) => toast(text, o),
    zeichnen: () => renderAll(),
    /** Entwurf (oder veröffentlichten Stand) des Produkts in die laufende Ansicht übernehmen */
    setzeDefinition(def) {
      if (!def || (def.id && def.id !== P.id)) return;
      P.def = DEF = def; P.preview = !!def._draft;
      evMemo.clear(); Feas.reset();
      buildSections(); Shell.views.invalidateKey();
      applyState(normalize(clone(App.state)), { rebuild: true });
    },
    setzeAnordnung(id, a) {
      if (!DEF || id !== P.id) return;
      if (a) DEF.anordnung = a; else delete DEF.anordnung;
      renderAll();
    },
    bereiche: id => {
      const zu = schritt => `/intern/produkte/${encodeURIComponent(id)}?schritt=${schritt}`;
      return [
        { titel: '3D-Darstellung', text: 'Baukasten, eigenes Modell, Ansichten und Animationen', href: zu('darstellung'), symbol: 'wuerfel' },
        { titel: 'Auswahlmöglichkeiten', text: 'Merkmale und Werte, die Kunden wählen können', href: zu('auswahl'), symbol: 'liste' },
        { titel: 'Regeln und Begründungen', text: 'Was nicht zusammenpasst – und warum', href: zu('regeln'), symbol: 'wechsel' },
        { titel: 'Artikel und Preise', text: 'Artikelnummern und Preise je Ausführung', href: zu('artikel'), symbol: 'text' },
      ];
    },
    beendet() {
      ed = null;
      knopf();
      const u = new URL(location.href); if (u.searchParams.has('bearbeiten')) { u.searchParams.delete('bearbeiten'); history.replaceState(history.state, '', u); }
    },
  };

  /* ---------- 1. Start und Ende ---------- */
  async function start() {
    if (ed || laedt) return;
    if (!darf()) { toast('Zum Bearbeiten bitte als Mitarbeiter mit Produktrechten anmelden.', { kind: 'err' }); return; }
    if (!DEF) { toast('Bitte zuerst ein Produkt öffnen.', { kind: 'err' }); return; }
    laedt = true; closeOverlays(); Shell.summary.close(); if (App.view !== 'config') showView('config');
    try {
      const { createEditor } = await import('/assets/js/bearbeiten/editor.js');
      const e = createEditor(host);
      ed = e; knopf();
      await e.start();
    } catch (x) {
      ed = null; knopf();
      console.error('Bearbeiten', x); toast(errText(x), { kind: 'err', ms: 8000 });
    } finally { laedt = false; }
  }
  const stop = () => (ed ? ed.ende() : Promise.resolve());

  /* ---------- 3. Einstieg ---------- */
  function knopf() {
    let b = $('#ebStart');
    if (!darf() || !DEF || CONFIG.editorPreview || CONFIG.embed) { if (b) b.remove(); return; }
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
    if (darf() && DEF && new URLSearchParams(location.search).get('bearbeiten') === '1') setTimeout(start, 300);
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
ACTIONS_EXTRA.bearbeiten = () => { closeOverlays(); Bearbeiten.umschalten(); };
