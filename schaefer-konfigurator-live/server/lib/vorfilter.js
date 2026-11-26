/* =====================================================================
   SCHÄFER Konfigurator Live – Vorfilter gegen Anfragefluten (ohne Datenbank)
   ---------------------------------------------------------------------
   Erste Verteidigungslinie VOR Zugangsschutz und Datenbank: zählt je Netzadresse im Speicher der laufenden
   Instanz, wie viele Schnittstellen-Aufrufe in der letzten Minute kamen. Wer flutet, bekommt sofort 429 –
   ohne dass die Datenbank etwas davon merkt. Die genauen Grenzen je Vorgang (Anfrage, KI, Anmeldung …)
   zählt danach die Datenbank-Drossel (securityService.takeAttempt) über alle Instanzen hinweg.
   IPv6: gezählt wird das ganze /64-Netz (ein Anschluss hat meist ein ganzes /64 und könnte sonst wechseln).
   Speicher ist begrenzt (höchstens MAX_EINTRAEGE Adressen, älteste fallen heraus).
   Grenzen großzügig für echte Nutzer (Firmennetz mit vielen Personen hinter einer Adresse):
   lesen 600/min, schreiben 120/min je Adresse.
   Gegen verteilte Angriffe (viele Adressen) schützt die Plattform davor: Vercel-Firewall, siehe docs/SICHERHEIT-BETRIEBSEINRICHTUNG.md.
   Inhalt
     1. Grenzen  2. netzSchluessel(ip)  3. vorfilter(ip, schreiben) → null | Sekunden bis wieder erlaubt  4. zuruecksetzen() (Tests)
   ===================================================================== */

/* 1. Grenzen */
export const GRENZEN = { fenster: 60_000, lesen: 600, schreiben: 120 };
const MAX_EINTRAEGE = 50_000;
/** @type {Map<string, { start: number, lesen: number, schreiben: number }>} */
const zaehler = new Map();

/* 2. Netzadresse → Schlüssel (IPv4 ganz, IPv6 als /64) */
/** @param {string} ip */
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
 * @param {string} ip  Adresse wie clientIp(req)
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

/* 4. Für Tests */
export function zuruecksetzen() { zaehler.clear(); }
