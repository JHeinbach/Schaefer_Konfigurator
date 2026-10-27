/* =====================================================================
   Bewusstes Entwurf-Speichern
   Inhalt
     1. Änderungen merken, ohne Timer oder automatische Schreibzugriffe
     2. Nur den ausdrücklich angeforderten Stand speichern, parallele Aufrufe bündeln
     3. Spätere Eingaben und Fehler bleiben ungespeichert; Abbau stoppt Rückmeldungen
   ===================================================================== */
export function createDraftSession({ read, write, onState = () => {} }) {
  let version = 0, confirmed = 0, flight = null, disposed = false;
  const dirty = () => version !== confirmed;
  return {
    mark() { if (!disposed) { version++; onState(flight ? 'busy' : 'dirty'); } },
    save() {
      if (flight) return flight;
      if (disposed || !dirty()) return Promise.resolve();
      const sending = version;
      let snapshot;
      try { snapshot = read(); } catch (error) { onState('err', error); return Promise.reject(error); }
      flight = Promise.resolve().then(async () => {
        if (disposed) return;
        onState('busy');
        try { await write(snapshot); confirmed = sending; if (!disposed) onState(dirty() ? 'dirty' : 'ok'); }
        catch (error) { if (!disposed) onState('err', error); throw error; }
      }).finally(() => { flight = null; });
      return flight;
    },
    wait() { return flight || Promise.resolve(); },
    get dirty() { return dirty(); },
    get saving() { return !!flight; },
    dispose() { disposed = true; },
  };
}
