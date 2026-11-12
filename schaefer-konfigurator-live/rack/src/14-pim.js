/* =====================================================================
   PIM-ZUBEHÖR (ANTEROS) – lädt das Zubehör des gewählten Schranks aus der eigenen Schnittstelle
   Inhalt: PIM.ensure(state) holt GET /api/konfigurator/schraenke/:code/zubehoer einmal je Artikelnummer und
   trägt unbekannte Artikel über registerExternalProducts() in den Zubehörkatalog ein (ohne 3D-Modell), jeweils in der
   Konfigurationsgruppe, die der Server liefert (gruppe.cat/sub – von Hand, per KI oder nach Stichwortregeln eingeordnet).
   Bekannte Artikel bleiben unverändert. Schlägt der Abruf fehl oder kennt das PIM den Schrank nicht, ändert sich nichts.
   Die 3D-Ansicht bleibt unberührt: Zubehör ohne Modell erscheint nur in Liste und Stückliste.
   Bilder aus ANTEROS (foto, eigene Adresse /media/<id>/bild) ersetzen in Liste und Details das berechnete Vorschaubild.
   PIM.neu(state) holt den Stand nach einer Änderung im Bearbeiten-Modus erneut (Gruppe gewechselt, ausgeblendet).
   ===================================================================== */
const PIM = (() => {
  const done = new Map();      // Artikelnummer → Liste der PIM-Zubehörartikel (oder null)
  const running = new Set();
  const list = code => done.get(code) || [];
  async function ensure(s) {
    if (typeof fetch !== 'function' || window.__rkNoPim) return;
    let code = '';
    try { code = articleNumber(s); } catch { return; }
    if (!code || done.has(code) || running.has(code)) return;
    running.add(code);
    try {
      const r = await fetch(`/api/konfigurator/schraenke/${encodeURIComponent(code)}/zubehoer`, { headers: { Accept: 'application/json' } });
      const items = r.ok ? ((await r.json()).items || []) : null;
      done.set(code, items);
      const p = typeof productOf === 'function' ? productOf(s) : null, echt = !!(p && p.articles && p.articles.length);
      const neu = items && registerExternalProducts(items.map(a => ({ id: a.artikelId, name: a.name, code: a.code, text: a.beschreibung, fuer: [code], echt, cat: a.gruppe && a.gruppe.cat, sub: a.gruppe && a.gruppe.sub, fest: !!(a.gruppe && a.gruppe.fest), foto: a.foto || '' })));
      // Echte Daten: Erst jetzt steht fest, welche Auswahlen (Sockel, Rollen, Lüfter …) ANTEROS für diesen Schrank führt –
      // den Stand einmal nachprüfen (z. B. gespeicherte PDU oder Monitoring ohne ANTEROS-Artikel entfällt), ohne Verlaufseintrag
      const st = typeof App !== 'undefined' ? App.state : null;
      if (echt && st && articleNumber(st) === code && typeof applyState === 'function') {
        const n = normalize(st);
        if (JSON.stringify(n) !== JSON.stringify(st)) { applyState(n); return; }
      }
      if (neu && typeof renderAll === 'function' && st) renderAll();
    } catch { done.set(code, null); }
    finally { running.delete(code); }
  }
  /** Nach einer Änderung an Gruppen oder Sichtbarkeit (Bearbeiten-Modus): Zubehör dieses Schranks neu holen.
      Ausgeblendete Artikel liefert der Server nicht mehr – sie verschwinden aus der Liste dieses Schranks. */
  async function neu(s) {
    let code = ''; try { code = articleNumber(s); } catch { return; }
    const vorher = new Set(list(code).map(a => a.artikelId));
    done.delete(code);
    await ensure(s);
    const jetzt = new Set(list(code).map(a => a.artikelId));
    for (const id of vorher) if (!jetzt.has(id)) { const p = productById(id); if (p && p.pimFor) p.pimFor = p.pimFor.filter(c => c !== code); }
  }
  /** Ist das Zubehör dieses Schranks geladen (oder der Abruf beendet)? Vorher prüft normalize() keine Zubehör-Auswahlen. */
  const geladen = code => done.has(code);
  return { ensure, list, neu, geladen };
})();
