/* =====================================================================
   Geteilte Konfigurationen
   Inhalt
     1. Produkt und Auswahl gemeinsam kodieren (komprimiert oder JSON-Fallback)
     2. Eingänge begrenzen und vor dem Übernehmen vollständig prüfen
   ===================================================================== */
const MAX_BYTES = 1024 * 1024;
function validate(value) {
  if (!value || typeof value !== 'object' || typeof value.p !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(value.p) || !value.v || typeof value.v !== 'object' || Array.isArray(value.v)) throw new Error('Der Link enthält keine gültige Produkt-Auswahl. Bitte einen neuen Link über „Teilen“ erstellen lassen.');
  return value;
}
function encode(bytes) {
  let binary = ''; for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function packSelection(values, productId) {
  const bytes = new TextEncoder().encode(JSON.stringify(validate({ p: productId, v: values })));
  if (bytes.length > MAX_BYTES) throw new Error('Diese Auswahl ist zu groß für einen Teilen-Link. Bitte stattdessen die Konfiguration als Datei exportieren.');
  if (typeof CompressionStream !== 'undefined') {
    try { return 'z' + encode(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())); }
    catch { /* Manche Browser kennen CompressionStream, aber nicht deflate-raw. */ }
  }
  return 'j' + encode(bytes);
}
export async function unpackSelection(text) {
  if (typeof text !== 'string' || text.length > MAX_BYTES * 2 || !/^[jz][a-zA-Z0-9_-]+$/.test(text)) throw new Error('Der Teilen-Link ist unvollständig oder ungültig. Bitte den vollständigen Link kopieren.');
  let bytes = Uint8Array.from(atob(text.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  if (text[0] === 'z') {
    if (typeof DecompressionStream === 'undefined') throw new Error('Dieser Browser kann den Teilen-Link nicht entpacken. Bitte einen aktuellen Browser verwenden oder die Auswahl als JSON-Datei anfordern.');
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks = []; let length = 0;
    try {
      while (true) { const { value, done } = await reader.read(); if (done) break; length += value.length; if (length > MAX_BYTES) throw new Error('Der Link enthält zu viele Daten. Bitte einen neuen Teilen-Link erstellen lassen.'); chunks.push(value); }
    } catch (error) { await reader.cancel().catch(() => {}); throw error; }
    bytes = new Uint8Array(length); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  }
  if (bytes.length > MAX_BYTES) throw new Error('Der Link enthält zu viele Daten.');
  return validate(JSON.parse(new TextDecoder().decode(bytes)));
}
