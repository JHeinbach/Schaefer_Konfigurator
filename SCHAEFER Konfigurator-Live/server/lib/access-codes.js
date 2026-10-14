/* =====================================================================
   SCHÄFER Konfigurator Live – Einmal-Zugangscodes (Entwicklungsphase)
   ---------------------------------------------------------------------
   Inhalt
     1. Code-Format: 12 Zeichen „ABCD-EFGH-JK23“ ohne verwechselbare Zeichen
     2. Codes anlegen (Verwaltung) – nur der Hash wird gespeichert
     3. Code einlösen: genau einmal, atomar; danach gilt der Zugang N Minuten
     4. Status eines Codes in Worten, Prüfung „noch nicht widerrufen“
     5. Ausgabe für den Mitarbeiterbereich (inkl. damit angelegter Konten)

   Ablauf: Verwaltung legt im Mitarbeiterbereich einen Code an (z. B. 1 Stunde)
   → gibt Code oder Link weiter → die Person löst ihn auf /zugang ein → sie
   erhält ein signiertes Zugangs-Cookie (v2, siehe shared/gate-token.js), das
   nach Ablauf der Minuten nicht mehr gilt. Ein Code lässt sich nur einmal
   einlösen; Widerrufen beendet auch einen laufenden Zugang (Schnittstellen
   sofort, bereits geladene Seiten spätestens mit Ablauf).
   ===================================================================== */
import crypto from 'node:crypto';
import { q } from './db.js';

/* ---------------------------------------------------------------------
   1. Code-Format
   Ohne I, L, O, 0, 1 – am Telefon und auf Papier eindeutig. 31^12 ≈ 2^59 Möglichkeiten;
   Fehlversuche sind zusätzlich gedrosselt (6 je 15 Minuten und Adresse).
   --------------------------------------------------------------------- */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LEN = 12;
export function generateCode() {
  let s = '';
  for (let i = 0; i < LEN; i++) s += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}
/** Eingabe vereinheitlichen (Groß-/Kleinschreibung, Leerzeichen, Bindestriche egal); null, wenn es kein Code sein kann */
export function normalizeCode(input) {
  const s = String(input || '').toUpperCase().replace(/[\s-]+/g, '');
  if (s.length !== LEN) return null;
  for (const ch of s) if (!ALPHABET.includes(ch)) return null;
  return s;
}
const hashCode = norm => crypto.createHash('sha256').update('skl-zugangscode|' + norm).digest('hex');

export const MINUTEN = [15, 30, 60, 120, 240, 480];
export const TAGE = [1, 3, 7, 14, 30];

/* ---------------------------------------------------------------------
   2. Anlegen
   --------------------------------------------------------------------- */
/** Legt `count` Codes an und liefert sie EINMALIG im Klartext zurück */
export async function createCodes({ count = 1, label = '', notiz = '', minutes = 60, days = 7, staffId = null }) {
  const out = [];
  const until = new Date(Date.now() + days * 86400e3).toISOString();
  for (let i = 0; i < count; i++) {
    const code = generateCode();
    const norm = normalizeCode(code);
    const row = await q.one(`INSERT INTO access_codes(hash, hint, label, notiz, minutes, redeem_until, created_by)
      VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`, hashCode(norm), norm.slice(-4), label, notiz, minutes, until, staffId);
    out.push({ ...row, code });
  }
  return out;
}

/* ---------------------------------------------------------------------
   3. Einlösen
   --------------------------------------------------------------------- */
/** Einlösen in einem einzigen UPDATE: Bei zwei gleichzeitigen Versuchen gewinnt genau einer.
    Liefert { row } bei Erfolg, sonst { grund: 'unbekannt' | 'benutzt' | 'widerrufen' | 'verfallen' } */
export async function redeemCode(norm, { ip = '', ua = '' } = {}) {
  const h = hashCode(norm);
  const row = await q.one(`UPDATE access_codes SET used_at = now(), used_ip = $2, used_ua = $3, access_until = now() + (minutes * interval '1 minute')
    WHERE hash = $1 AND used_at IS NULL AND revoked_at IS NULL AND redeem_until > now() RETURNING *`, h, String(ip).slice(0, 64), String(ua).slice(0, 200));
  if (row) return { row };
  const ex = await q.one('SELECT used_at, revoked_at, redeem_until FROM access_codes WHERE hash = $1', h);
  if (!ex) return { grund: 'unbekannt' };
  if (ex.revoked_at) return { grund: 'widerrufen' };
  if (ex.used_at) return { grund: 'benutzt' };
  return { grund: 'verfallen' };
}

/* ---------------------------------------------------------------------
   4. Status
   --------------------------------------------------------------------- */
/** 'offen' (noch nicht eingelöst) · 'aktiv' (Zugang läuft) · 'beendet' (Zeit abgelaufen) · 'widerrufen' · 'verfallen' (nie eingelöst) */
export function codeStatus(r, at = Date.now()) {
  if (r.revoked_at) return 'widerrufen';
  if (r.used_at) return new Date(r.access_until).getTime() > at ? 'aktiv' : 'beendet';
  return new Date(r.redeem_until).getTime() > at ? 'offen' : 'verfallen';
}
/** Für die Zugangsprüfung bei jeder Schnittstelle: Code existiert noch und ist nicht widerrufen */
export async function codeStillValid(id) {
  const r = await q.one('SELECT revoked_at FROM access_codes WHERE id = $1', Number(id) || 0);
  return !!(r && !r.revoked_at);
}

/* ---------------------------------------------------------------------
   5. Ausgabe
   --------------------------------------------------------------------- */
export function codeOut(r, konten = []) {
  return { id: r.id, hint: r.hint, label: r.label, notiz: r.notiz, minuten: r.minutes, einloesbarBis: r.redeem_until, status: codeStatus(r),
    erstelltAm: r.created_at, erstelltVon: r.creator_name || '', eingeloestAm: r.used_at, zugangBis: r.access_until, ip: r.used_ip, geraet: r.used_ua,
    widerrufenAm: r.revoked_at, konten };
}
/** Alle Codes (neueste zuerst) mit den Konten, die während des Zugangs angelegt wurden */
export async function listCodes(limit = 300) {
  const rows = await q.all('SELECT a.*, s.name AS creator_name FROM access_codes a LEFT JOIN staff s ON s.id = a.created_by ORDER BY a.id DESC LIMIT $1', limit);
  const konten = await listCodeAccounts();
  return rows.map(r => codeOut(r, konten.filter(k => k.codeId === r.id)));
}
/** Konten mit Herkunft „Zugangscode“ – Kunden und Mitarbeiterkonten */
export async function listCodeAccounts() {
  const kunden = await q.all(`SELECT id, firma, ansprechpartner, email, login_status, owner_id, created_at, last_login, access_code_id,
      (SELECT COUNT(*)::int FROM configurations c WHERE c.customer_id = customers.id) AS anzahl
    FROM customers WHERE access_code_id IS NOT NULL ORDER BY created_at DESC`);
  const team = await q.all('SELECT id, name, email, role, status, created_at, last_login, access_code_id FROM staff WHERE access_code_id IS NOT NULL ORDER BY created_at DESC');
  return [
    ...kunden.map(k => ({ art: 'kunde', id: k.id, codeId: k.access_code_id, name: k.ansprechpartner || k.firma, firma: k.firma, email: k.email || '', status: k.login_status, betreut: !!k.owner_id, konfigurationen: k.anzahl, angelegt: k.created_at, zuletzt: k.last_login })),
    ...team.map(u => ({ art: 'mitarbeiter', id: u.id, codeId: u.access_code_id, name: u.name, firma: '', email: u.email, status: u.status, rolle: u.role, angelegt: u.created_at, zuletzt: u.last_login })),
  ];
}
