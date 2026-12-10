/* =====================================================================
   Konfigurator Betriebseinrichtung – strenge Content-Security-Policy der Seite
   ---------------------------------------------------------------------
   Strenger als die allgemeine Richtlinie (server/lib/http.js CSP): keine Inline-Skripte außer der Importmap
   (per Prüfsumme erlaubt), Verbindungen nur zum eigenen Server. Eingeschleustes HTML kann so kein Skript ausführen
   und keine Daten an fremde Server schicken.
   Dieselbe Zeichenkette steht in vercel.json (Kopfzeilen für /, /produkte, /kl26, /kleiderspind, /betriebseinrichtung);
   tests/sicherheit-betriebseinrichtung.test.mjs prüft, dass beide übereinstimmen und die Prüfsumme zur Seite passt.
   Inhalt: importmapHash(html) · seitenCsp(html) · SEITE (Pfad der Seite)
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const SEITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'seite', 'index.html');

/** Prüfsumme der Importmap (einziges erlaubtes Inline-Skript) @param {string} html */
export function importmapHash(html) {
  const m = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html);
  return m ? `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'` : '';
}
/** @param {string} [html] Inhalt der Seite (ohne Angabe: seite/index.html) */
export function seitenCsp(html = fs.readFileSync(SEITE, 'utf8')) {
  return ["default-src 'self'", `script-src 'self' ${importmapHash(html)} 'wasm-unsafe-eval'`, "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self' data: blob:", "worker-src 'self' blob:", "media-src 'self' blob:",
    "object-src 'none'", "frame-ancestors 'self'", "base-uri 'self'", "form-action 'self'"].join('; ');
}
