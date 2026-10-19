/* =====================================================================
   Zusammenarbeit in Echtzeit – gemeinsame Bausteine (Konfigurator, Mitarbeiterbereich, Kundenportal)
   ---------------------------------------------------------------------
   Inhalt
     1. diffValues(): nur die geänderten Merkmale gegenüber dem letzten Serverstand (set/unset)
     2. newSessionKey(): Zufallskennung je Browser-Tab (für „Wer ist gerade dabei“)
     3. createPoller(): regelmäßig nachfragen – pausiert in Hintergrund-Tabs, fragt beim Zurückkehren
        und bei wiederhergestellter Verbindung sofort, wartet nach Fehlern länger (bis 30 s)
     4. watchChanges(): Listen/Seiten neu laden, sobald sich der Änderungsstand (/api/live/stand) ändert
     5. presenceText(): „Vera Vertrieb (im Konfigurator)“ – einheitliche Anzeige der Anwesenden

   Server: server/api/live.js. Ohne WebSocket: kurze Abfragen funktionieren in jedem Netz und
   überstehen Verbindungsabbrüche ohne Sonderfälle.
   ===================================================================== */

/* 1. Änderungen gegenüber dem Serverstand */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function diffValues(base, current) {
  const set = {}, unset = [];
  const b = base || {}, c = current || {};
  for (const k of Object.keys(c)) if (!same(b[k], c[k])) set[k] = c[k];
  for (const k of Object.keys(b)) if (!(k in c)) unset.push(k);
  return { set, unset };
}
export const isEmptyPatch = p => !p || (!Object.keys(p.set || {}).length && !(p.unset || []).length);
/** Namen der geänderten Merkmale zwischen zwei Ständen */
export function changedKeys(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  return [...keys].filter(k => !same((a || {})[k], (b || {})[k]));
}

/* 2. Kennung je Browser-Tab (bleibt beim Neuladen desselben Tabs erhalten) */
export function newSessionKey(storage = globalThis.sessionStorage) {
  try { const k = storage && storage.getItem('skl_live_tab'); if (k && /^[a-z0-9]{8,40}$/.test(k)) return k; } catch { /* ohne Speicher */ }
  const bytes = new Uint8Array(10);
  (globalThis.crypto || { getRandomValues: a => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(bytes);
  const key = [...bytes].map(x => x.toString(16).padStart(2, '0')).join('');
  try { storage && storage.setItem('skl_live_tab', key); } catch { /* ohne Speicher */ }
  return key;
}

/* 3. Regelmäßig nachfragen */
/**
 * @param {{ run: () => Promise<unknown>, interval: () => number, doc?: Document, win?: Window }} opts
 * run: eine Abfrage (Fehler werden aufgefangen und verlängern die Wartezeit); interval: Wartezeit in ms
 */
export function createPoller({ run, interval, doc = globalThis.document, win = globalThis.window }) {
  let timer = null, active = false, busy = false, failures = 0;
  const hidden = () => !!(doc && doc.hidden);
  const schedule = ms => { clearTimeout(timer); if (active) timer = setTimeout(tick, ms); };
  async function tick() {
    if (!active) return;
    if (hidden()) { schedule(15000); return; }          // Hintergrund-Tab: kaum Last, beim Zurückkehren sofort
    if (busy) { schedule(300); return; }
    busy = true;
    try { await run(); failures = 0; }
    catch { failures++; }
    finally { busy = false; }
    schedule(failures ? Math.min(30000, 1500 * 2 ** Math.min(failures, 5)) : interval());
  }
  const wake = () => { if (active && !hidden()) { failures = 0; schedule(0); } };
  return {
    start() { if (active) return; active = true; doc && doc.addEventListener('visibilitychange', wake); win && win.addEventListener('online', wake); win && win.addEventListener('focus', wake); schedule(0); },
    stop() { active = false; clearTimeout(timer); doc && doc.removeEventListener('visibilitychange', wake); win && win.removeEventListener('online', wake); win && win.removeEventListener('focus', wake); },
    now() { wake(); },
    get failures() { return failures; },
    get active() { return active; },
  };
}

/* 4. Änderungsstand beobachten */
/**
 * @param {{ fetchMarker: () => Promise<string>, onChange: () => unknown, every?: number }} opts
 * onChange wird nur aufgerufen, wenn sich die Marke gegenüber der ersten Abfrage ändert.
 */
export function watchChanges({ fetchMarker, onChange, every = 4000, doc, win }) {
  let last = null;
  const poller = createPoller({ doc, win, interval: () => every, run: async () => {
    const m = await fetchMarker();
    if (last !== null && m && m !== last) { last = m; await onChange(); }
    else if (m) last = m;
  } });
  poller.start();
  return { stop: () => poller.stop(), now: () => poller.now(), reset: m => { last = m ?? null; } };
}

/* 5. Anzeige der Anwesenden */
const PLACE = { konfigurator: 'im Konfigurator', intern: 'im Mitarbeiterbereich', portal: 'im Kundenportal' };
export function presenceText(p) { return `${p.ich ? 'Sie (anderer Tab)' : p.name}${p.art === 'kunde' && !p.ich ? ' · Kunde' : ''} – ${PLACE[p.ort] || 'geöffnet'}`; }
export const initials = name => String(name || '?').replace(/\(.*\)/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
