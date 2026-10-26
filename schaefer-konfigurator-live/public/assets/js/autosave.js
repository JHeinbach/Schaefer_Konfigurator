/* =====================================================================
   Automatisches Speichern ohne überholende Anfragen
   Inhalt
     1. Änderungen bündeln; stets nur einen Schreibaufruf gleichzeitig senden
     2. flush wartet auch auf währenddessen neu eingegangene Änderungen
     3. Fehler erhalten ungespeicherte Daten; Abbau stoppt ausstehende Timer
   ===================================================================== */
export function createAutosave({ read, write, onState = () => {}, delay = 800 }) {
  let version = 0, confirmed = 0, flight = null, timer = null, disposed = false;
  const clear = () => { clearTimeout(timer); timer = null; };
  function mark() {
    if (disposed) return;
    version++; clear(); onState('busy');
    timer = setTimeout(() => flush().catch(() => {}), delay);
  }
  function flush() {
    clear();
    if (flight) return flight;
    if (disposed || version === confirmed) return Promise.resolve();
    flight = Promise.resolve().then(async () => {
      while (!disposed && version !== confirmed) {
        const sending = version;
        try { await write(read()); }
        catch (error) { if (!disposed) onState('err', error); throw error; }
        confirmed = sending;
        if (!disposed) onState(version === confirmed ? 'ok' : 'busy');
      }
    }).finally(() => { flight = null; });
    return flight;
  }
  return { mark, flush, get pending() { return version !== confirmed || !!flight; }, dispose() { disposed = true; clear(); } };
}
