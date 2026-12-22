/* =====================================================================
   SCHÄFER Konfigurator – Vorfilter gegen Anfragefluten (ohne Datenbank)
   ---------------------------------------------------------------------
   Erste Verteidigungslinie für /api/… VOR der Datenbank: zählt je Netzadresse im Speicher der laufenden
   Instanz, wie viele Schnittstellen-Aufrufe in der letzten Minute kamen. Wer flutet, bekommt sofort 429 –
   ohne dass die Datenbank etwas davon merkt. Die genauen Grenzen je Vorgang (Anfrage, Anmeldung, Warenkorb …)
   zählt danach die Datenbank-Drossel drossel() in konten.js, die über alle Instanzen hinweg gilt.
   IPv6: gezählt wird das ganze /64-Netz (ein Anschluss hat meist ein ganzes /64 und könnte sonst wechseln).
   Speicher ist begrenzt (höchstens MAX_EINTRAEGE Adressen, älteste fallen heraus).
   Grenzen großzügig für echte Nutzer (Firmennetz mit vielen Personen hinter einer Adresse):
   lesen 600/min, schreiben 120/min je Adresse.
   Gegen verteilte Angriffe (viele Adressen) hilft dieser Filter nicht; dafür sorgt die Umgebung davor
   (Firewall bzw. Proxy des eigenen Servers, auf Vercel die Vercel-Firewall).
   Inhalt
     1. Grenzen  2. netzSchluessel(ip)  3. vorfilter(ip, schreiben) → null | Sekunden bis wieder erlaubt
   ===================================================================== */

/* Aufgerufen von: server/api.js (vorfilter vor jeder /api/-Route außer Upload-Teilen, netzSchluessel für alle Drosseln). */
/* 1. Grenzen */
/* fenster 60 000 ms = 1 Minute; festes Fenster ab dem ersten Aufruf, kein gleitendes.
   lesen 600 Aufrufe (GET/HEAD) und schreiben 120 Aufrufe (POST/PUT/DELETE) je Netz und Fenster.
   Senken: Fluten werden früher gestoppt, aber viele Personen hinter einer Firmen-IP stoßen eher an. Der Konfigurator macht
   beim Laden nur wenige /api-Aufrufe; sinnvoll lesen 200–2000, schreiben 60–600. Gilt je Instanz (auf Vercel mehrere).
   Nicht über .env einstellbar. */
const GRENZEN = { fenster: 60_000, lesen: 600, schreiben: 120 };
// Höchstens 50 000 Netze im Speicher (etwa einige MB). Voll → älteste 10 % fallen heraus und beginnen neu bei null.
const MAX_EINTRAEGE = 50_000;
/** @type {Map<string, { start: number, lesen: number, schreiben: number }>} */
const zaehler = new Map();

/* 2. Netzadresse → Schlüssel (IPv4 ganz, IPv6 als /64) */
/** @param {string} ip */
// Rückgabe z. B. '203.0.113.7' oder '2001:db8:0:1::/64'; IPv4 in IPv6-Schreibweise (::ffff:…) wird als IPv4 gezählt, %zone entfernt.
export function netzSchluessel(ip) {
  let a = String(ip || '').trim().toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  if (!a.includes(':')) return a || 'unbekannt';
  a = a.split('%')[0];
  // :: ausschreiben, dann die ersten vier Gruppen
  const [links, rechts = ''] = a.split('::');
  const l = links ? links.split(':') : [], r = rechts ? rechts.split(':') : [];
  const gruppen = a.includes('::') ? [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r] : l;
  return gruppen.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

/* 3. Prüfen und zählen */
/**
 * @param {string} ip  Adresse wie ipVon(req) in api.js
 * @param {boolean} schreiben  POST/PUT/DELETE
 * @returns {number | null}  null = erlaubt, sonst Sekunden bis zum nächsten Fenster
 */
export function vorfilter(ip, schreiben) {
  const jetzt = Date.now(), k = netzSchluessel(ip);
  let z = zaehler.get(k);
  if (!z || jetzt - z.start >= GRENZEN.fenster) {
    if (z) zaehler.delete(k);
    z = { start: jetzt, lesen: 0, schreiben: 0 };
    // Speicher begrenzen: Map hält die Einfügereihenfolge – die ältesten Einträge zuerst entfernen
    if (zaehler.size >= MAX_EINTRAEGE) for (const alt of zaehler.keys()) { zaehler.delete(alt); if (zaehler.size < MAX_EINTRAEGE * 0.9) break; }
    zaehler.set(k, z);
  }
  if (schreiben) z.schreiben++; else z.lesen++;
  const zuViel = schreiben ? z.schreiben > GRENZEN.schreiben : z.lesen > GRENZEN.lesen;
  return zuViel ? Math.max(1, Math.ceil((z.start + GRENZEN.fenster - jetzt) / 1000)) : null;
}

