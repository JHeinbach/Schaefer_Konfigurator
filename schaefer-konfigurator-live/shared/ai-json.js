/* =====================================================================
   KI-Antworten als Daten lesen
   Inhalt
     1. JSON, Codeblöcke und übliche JSON-Schreibvarianten ohne Codeausführung
     2. Kommentare, einfache Anführungszeichen und letzte Kommas berichtigen
     3. Mehrdeutige Antworten, doppelte Schlüssel und unvollständige Daten ablehnen
   ===================================================================== */
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);

export function readAiJson(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('Bitte die KI-Antwort einfügen.');
  if (input.length > 5 * 1024 * 1024) throw new Error('Die Antwort ist zu groß. Bitte nur den benötigten Abschnitt liefern.');
  const repairs = new Set(), source = input.replace(/^\uFEFF/, '').trim();
  const blocks = [...source.matchAll(/```(?:jsonc?|javascript|js)?\s*\n([\s\S]*?)```/gi)].map(m => m[1].trim()).filter(Boolean);
  if (blocks.length > 1) throw new Error('Mehrere Datenblöcke gefunden. Bitte genau eine gewünschte Fassung einfügen.');
  const text = blocks[0] || source;
  let i = text.search(/[\[{]/), depth = 0;
  if (i < 0) throw new Error('Kein JSON-Objekt gefunden.');
  const start = i;
  const fail = message => { throw new Error(`${message} (Zeichen ${i + 1}).`); };
  function space() {
    while (i < text.length) {
      if (/\s/.test(text[i])) { i++; continue; }
      if (text.slice(i, i + 2) === '//') { i = text.indexOf('\n', i + 2); if (i < 0) i = text.length; repairs.add('JSON-Kommentare entfernt.'); continue; }
      if (text.slice(i, i + 2) === '/*') { const end = text.indexOf('*/', i + 2); if (end < 0) fail('Kommentar nicht abgeschlossen'); i = end + 2; repairs.add('JSON-Kommentare entfernt.'); continue; }
      break;
    }
  }
  function string() {
    const quote = text[i++], end = quote === '“' || quote === '„' ? '”' : quote === '‘' ? '’' : quote;
    if (quote !== '"') repairs.add('Anführungszeichen vereinheitlicht.');
    let out = '';
    while (i < text.length) {
      const c = text[i++];
      if (c === end || quote === '„' && c === '“') return out;
      if (c === '\\') {
        const escape = text[i++], escapes = { '"': '"', "'": "'", '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
        if (escape === 'u') { const hex = text.slice(i, i + 4); if (!/^[\da-f]{4}$/i.test(hex)) fail('Ungültige Unicode-Zeichenfolge'); out += String.fromCharCode(parseInt(hex, 16)); i += 4; }
        else if (Object.hasOwn(escapes, escape)) out += escapes[escape];
        else fail('Ungültige Zeichenfolge');
      } else { if (c.charCodeAt(0) < 32) fail('Zeilenumbruch innerhalb eines Textwerts'); out += c; }
    }
    fail('Textwert nicht abgeschlossen');
  }
  function value() {
    space(); if (++depth > 80) fail('Zu tief verschachtelte Daten');
    let result, c = text[i];
    if (c === '{' || c === '[') {
      const object = c === '{', end = object ? '}' : ']'; i++; result = object ? {} : []; space();
      while (text[i] !== end) {
        if (i >= text.length) fail('JSON nicht abgeschlossen');
        if (object) {
          let key;
          if (/["'“„‘]/.test(text[i])) key = string();
          else { const match = /^[$_\p{L}][$_\p{L}\p{N}-]*/u.exec(text.slice(i)); if (!match) fail('Ungültiger Feldname'); key = match[0]; i += key.length; repairs.add('Feldnamen in Anführungszeichen gesetzt.'); }
          if (forbidden.has(key) || Object.hasOwn(result, key)) fail('Unzulässiger oder doppelter Feldname');
          space(); if (text[i++] !== ':') fail('Doppelpunkt fehlt'); result[key] = value();
        } else result.push(value());
        space(); if (text[i] === end) break;
        if (text[i++] !== ',') fail('Komma fehlt'); space();
        if (text[i] === end) repairs.add('Letztes Komma vor einer schließenden Klammer entfernt.');
      }
      i++;
    } else if (c && /["'“„‘]/.test(c)) result = string();
    else {
      const token = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(i));
      if (!token) fail('Erwartet wird ein Datenwert, kein Programmcode');
      i += token[0].length; result = JSON.parse(token[0]);
      if (typeof result === 'number' && !Number.isFinite(result)) fail('Zahl ist zu groß');
    }
    depth--; return result;
  }
  const data = value();
  // Weitere Klammerblöcke könnten eine zweite, widersprechende Fassung sein.
  if (/[\[{]/.test(text.slice(i))) throw new Error('Weitere Daten nach dem JSON gefunden. Bitte nur eine Fassung einfügen.');
  if (blocks.length && text.slice(i).trim()) throw new Error('Zusätzlichen Text bitte außerhalb des JSON-Codeblocks platzieren.');
  if (blocks.length || start || text.slice(i).trim()) repairs.add('JSON aus dem Begleittext übernommen.');
  return { data, repairs: [...repairs] };
}
