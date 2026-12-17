/* =====================================================================
   Geschäftsbereiche der SCHÄFER Werke
   ---------------------------------------------------------------------
   Der Konfigurator ist die gemeinsame Plattform der SCHÄFER Werke. Jedes Produkt gehört zu einem Geschäftsbereich („bereich“ in produkt.json,
   ohne Angabe der erste). Von dort kommen Ansprechpartner und Beratungsnummer, dorthin gehen die Anfragen. Pflege im Admin-Bereich unter
   „Team & Einstellungen“; neue Bereiche brauchen keine Programmänderung. Empfänger sieht nur, wer im Admin-Bereich angemeldet ist.
   Inhalt: PLATTFORM · bereiche() · bereichVon(kennung) · kontaktVon(kennung) · bereicheSetzen(liste, wer)
   ===================================================================== */
// Aufgerufen von: server/api.js (Kontakt, Admin), server/anfragen.js (Empfänger), server/produkte.js, server/konten.js (emailOk).
import { q, protokoll } from './db.js';
import { fail } from './http.js';
import { merken, leeren } from './kurzspeicher.js';

// Name und Logo der Plattform im Kopf des PDF-Angebots (anfragen.js → vorlagen/pdf-angebot.js). Pfad relativ zum Konfigurator-Ordner.
export const PLATTFORM = { name: 'SCHÄFER Werke', logo: 'app/bilder/schaefer-werke-logo.png' };
// Bereiche, solange im Admin noch nichts gespeichert ist. Telefon erscheint im Konfigurator und in den Mails an Kunden.
const STANDARD = [{ id: 'betrieb', name: 'SCHÄFER Betriebseinrichtungen', telefon: '+49 2741 283-770', email: '' }, { id: 'it', name: 'SCHÄFER IT-Systems', telefon: '+49 2741 283-770', email: '' }];
// Text kürzen: Leerraum zusammenfassen, auf n Zeichen begrenzen
const kurz = (v, n) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
// Vereinfachte Prüfung einer E-Mail-Adresse (lokaler Teil höchstens 64, ganze Adresse höchstens 160 Zeichen). Auch für Konten genutzt.
export const emailOk = e => /^[A-Za-z0-9.!#$%&*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/.test(e) && e.length <= 160;

/** @returns {Promise<{ id: string, name: string, telefon: string, email: string }[]>} Noch nichts gespeichert: Standard; der erste Bereich übernimmt einen älteren gemeinsamen Empfänger (Wert „vertrieb_mail“), falls vorhanden */
export const bereiche = () => merken('bereiche', async () => {
  const w = Object.fromEntries((await q.alle("SELECT name, wert FROM werte WHERE name IN ('bereiche', 'vertrieb_mail')")).map(x => [x.name, x.wert]));
  return w.bereiche?.length ? w.bereiche : STANDARD.map((b, i) => (i ? b : { ...b, email: w.vertrieb_mail || '' }));
});
// Bereich zur Kennung; unbekannte Kennung oder keine Angabe → erster Bereich
export const bereichVon = async id => { const l = await bereiche(); return l.find(b => b.id === id) || l[0]; };
/** Öffentlicher Teil für Konfigurator und Startseite */
export const kontaktVon = async id => { const { name, telefon } = await bereichVon(id); return { name, telefon }; };
/** Speichert die ganze Liste (1–20 Bereiche). Kennung 2–30 Zeichen a–z, 0–9, Bindestrich; Telefon mindestens 6 Zeichen.
    Ein Bereich, dem noch Produkte gehören, lässt sich nicht entfernen (409). Nebenwirkung: werte.bereiche, Protokoll, Kurzspeicher geleert. */
export async function bereicheSetzen(liste, wer) {
  if (!Array.isArray(liste) || !liste.length || liste.length > 20) fail(400, 'Es braucht mindestens einen Geschäftsbereich.', { code: 'bereiche' });
  const alt = await bereiche(), neu = liste.map(b => ({ id: kurz(b?.id, 30).toLowerCase(), name: kurz(b?.name, 80), telefon: kurz(b?.telefon, 40), email: kurz(b?.email, 160) }));
  for (const b of neu) {
    if (!b.name) fail(400, 'Der Name des Geschäftsbereichs fehlt.', { code: 'bereich_name' });
    if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(b.id) || neu.filter(x => x.id === b.id).length > 1) fail(400, `${b.name}: Die Kennung fehlt, ist ungültig oder doppelt.`, { code: 'bereich_kennung', hinweis: 'Erlaubt sind a–z, 0–9 und Bindestrich, z. B. it.' });
    if (!/^\+?[0-9][0-9 /()-]{5,}$/.test(b.telefon)) fail(400, `${b.name}: Bitte eine gültige Telefonnummer angeben.`, { code: 'bereich_telefon' });
    if (b.email && !emailOk(b.email)) fail(400, `${b.name}: Bitte eine gültige E-Mail-Adresse angeben.`, { code: 'email_ungueltig' });
  }
  for (const b of alt) if (!neu.some(x => x.id === b.id) && (await q.eine("SELECT 1 FROM versionen WHERE COALESCE(produktdaten->>'bereich', $2) = $1 LIMIT 1", b.id, alt[0].id))) fail(409, `${b.name} hat noch Produkte und kann nicht entfernt werden.`, { code: 'bereich_benutzt' });
  await q.tun("INSERT INTO werte(name, wert) VALUES('bereiche', $1::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert", JSON.stringify(neu));
  leeren(); await protokoll(wer, 'Geschäftsbereiche geändert', neu.map(b => `${b.name}: ${b.email || 'ohne Empfänger'}`).join(' · '));
}
