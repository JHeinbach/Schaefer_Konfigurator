/* =====================================================================
   SCHÄFER Konfigurator Live – SAP-Anbindung über REST (OData)
   ---------------------------------------------------------------------
   Inhalt
     1. Einstellungen aus Umgebungsvariablen (SAP_*) und Prüfung der Einrichtung
     2. Nutzlast bauen: Exportpaket eines Vorgangs → SAP-Angebot bzw. -Kundenauftrag
        (S/4HANA-Standard-APIs API_SALES_QUOTATION_SRV / API_SALES_ORDER_SRV, OData V2, „Deep Insert“);
        bei Produkten mit festgelegter SAP-Klasse (bisher IS-1 Serverrack, shared/sap-stammdaten.js) zusätzlich die
        Merkmalsbewertung nach SAP-Namensvorschlag (Ergebnisfeld „variantenkonfiguration“, Positionstext mit SIT_-Merkmalen)
     3. Verbindung: Anmeldung (Basic oder OAuth), CSRF-Token holen, Beleg anlegen, Fehler verständlich übersetzen

   Ablauf und Hintergrund: docs/SAP-REST-ANBINDUNG.md.

   Grundsätze
   - Standardmäßig AUS (SAP_MODUS fehlt oder „aus“). „probe“ zeigt nur, was gesendet würde; erst „aktiv“ sendet.
   - Kein SQL hier: Daten kommen als Exportpaket (exporters.exportPacket aus den GESPEICHERTEN Positionen),
     der SAP-Status wird über quoteService geschrieben.
   - Zugangsdaten nur aus Umgebungsvariablen, nie im Code oder in Antworten an den Browser.
   - Geld als Text mit zwei Nachkommastellen (wie im IDoc-Export), Rechnen mit Geld findet hier nicht statt.
   ===================================================================== */
import { sapBewertungAusMerkmalen } from '../../shared/sap-stammdaten.js';

/* ---------------------------------------------------------------------
   1. Einstellungen
   --------------------------------------------------------------------- */
export const SAP_MODI = /** @type {const} */ (['aus', 'probe', 'aktiv']);

/** Je Belegart: Dienst, Entität, Feldnamen. Die Feldnamen stammen aus den S/4HANA-Standard-APIs (SAP Business Accelerator Hub). */
export const BELEGARTEN = {
  angebot: { name: 'Angebot', dienst: 'API_SALES_QUOTATION_SRV', menge: 'A_SalesQuotation', nummer: 'SalesQuotation', typ: 'SalesQuotationType', position: 'SalesQuotationItem', standardTyp: 'AG' },
  auftrag: { name: 'Kundenauftrag', dienst: 'API_SALES_ORDER_SRV', menge: 'A_SalesOrder', nummer: 'SalesOrder', typ: 'SalesOrderType', position: 'SalesOrderItem', standardTyp: 'TA' },
};

const txt = (/** @type {unknown} */ v) => String(v ?? '').trim();
const ja = (/** @type {unknown} */ v) => /^(1|ja|true|an)$/i.test(txt(v));

/** Einstellungen aus Umgebungsvariablen lesen (alle in .env.example beschrieben) @param {Record<string, string | undefined>} [env] */
export function sapSettings(env = process.env) {
  const modus = txt(env.SAP_MODUS).toLowerCase();
  const belegart = txt(env.SAP_BELEGART).toLowerCase() === 'angebot' ? 'angebot' : 'auftrag';
  return {
    modus: /** @type {typeof SAP_MODI[number]} */ (SAP_MODI.includes(/** @type {any} */ (modus)) ? modus : 'aus'),
    url: txt(env.SAP_URL).replace(/\/+$/, ''),                // z. B. https://s4.schaefer.example:44300
    mandant: txt(env.SAP_MANDANT),                              // sap-client, z. B. 100
    belegart: /** @type {keyof typeof BELEGARTEN} */ (belegart),
    belegtyp: txt(env.SAP_BELEGTYP) || BELEGARTEN[belegart].standardTyp,
    org: { vkorg: txt(env.SAP_VKORG), vtweg: txt(env.SAP_VTWEG), spart: txt(env.SAP_SPARTE) },
    einheit: txt(env.SAP_EINHEIT) || 'ST',
    sprache: txt(env.SAP_SPRACHE) || 'DE',
    textId: txt(env.SAP_TEXT_ID) || '0001',
    partnerrolleVertrieb: txt(env.SAP_PARTNERROLLE_VERTRIEB) || 'VE',
    /** Ohne Preiskondition rechnet SAP selbst (empfohlen). Mit Kondition (z. B. ZPR0) wird der Nettopreis aus dem Konfigurator mitgegeben. */
    preiskondition: txt(env.SAP_PREISKONDITION),
    gueltigTage: Math.min(365, Math.max(1, Number(env.SAP_GUELTIG_TAGE) || 30)),
    timeoutMs: Math.min(120_000, Math.max(2_000, Number(env.SAP_TIMEOUT_MS) || 20_000)),
    auth: {
      benutzer: txt(env.SAP_BENUTZER), passwort: String(env.SAP_PASSWORT || ''),
      tokenUrl: txt(env.SAP_OAUTH_TOKEN_URL), clientId: txt(env.SAP_OAUTH_CLIENT_ID), clientSecret: String(env.SAP_OAUTH_CLIENT_SECRET || ''),
    },
    /** Nur für Tests gegen einen lokalen Nachbau: http://localhost erlauben */
    lokalErlaubt: ja(env.SAP_LOKAL_ERLAUBT),
  };
}
/** @typedef {ReturnType<typeof sapSettings>} SapSettings */

/** Fehlende oder falsche Einrichtung verständlich auflisten (leer = in Ordnung) @param {SapSettings} s */
export function sapProblems(s) {
  if (s.modus === 'aus') return [];
  const out = [];
  if (!s.url) out.push('SAP_URL fehlt (Adresse des SAP-Gateways, z. B. https://s4.firma.de:44300).');
  else {
    let u = null;
    try { u = new URL(s.url); } catch { out.push('SAP_URL ist keine gültige Adresse.'); }
    if (u && u.protocol !== 'https:' && !(s.lokalErlaubt && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))) out.push('SAP_URL muss mit https:// beginnen – Zugangsdaten werden nie unverschlüsselt gesendet.');
  }
  if (!s.org.vkorg || !s.org.vtweg || !s.org.spart) out.push('Verkaufsbereich unvollständig: SAP_VKORG, SAP_VTWEG und SAP_SPARTE setzen (bei der SAP-Vertriebsabteilung erfragen).');
  const oauth = s.auth.tokenUrl || s.auth.clientId;
  if (oauth && (!s.auth.tokenUrl || !s.auth.clientId || !s.auth.clientSecret)) out.push('OAuth unvollständig: SAP_OAUTH_TOKEN_URL, SAP_OAUTH_CLIENT_ID und SAP_OAUTH_CLIENT_SECRET gehören zusammen.');
  if (!oauth && (!s.auth.benutzer || !s.auth.passwort)) out.push('Anmeldung fehlt: SAP_BENUTZER und SAP_PASSWORT (technischer Benutzer) oder die drei SAP_OAUTH_*-Werte setzen.');
  return out;
}

/** Ziel ohne Zugangsdaten für Anzeige im Mitarbeiterbereich @param {SapSettings} s */
export function sapOverview(s) {
  let ziel = '';
  try { ziel = s.url ? new URL(s.url).host : ''; } catch { ziel = ''; }
  const b = BELEGARTEN[s.belegart];
  return { modus: s.modus, belegart: s.belegart, belegartName: b.name, dienst: b.dienst, ziel, mandant: s.mandant, anmeldung: s.auth.tokenUrl ? 'oauth' : (s.auth.benutzer ? 'benutzer' : ''), probleme: sapProblems(s) };
}

/* ---------------------------------------------------------------------
   2. Nutzlast bauen
   --------------------------------------------------------------------- */
/** OData-V2-Datum (Mitternacht UTC) @param {Date} d */
const odataDate = d => `/Date(${Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())})/`;
const preis = (/** @type {number | null} */ v) => (v === null || v === undefined ? '' : Number(v).toFixed(2));

/**
 * Exportpaket (exporters.exportPacket) → SAP-Beleg. Ändert nichts, sendet nichts.
 * @param {any} p Exportpaket
 * @param {SapSettings} s
 * @param {Date} [heute]
 * @returns {{ pfad: string, nutzlast: Record<string, unknown>, probleme: string[], hinweise: string[], variantenkonfiguration: Record<string, unknown> | null }}
 */
export function buildSapPayload(p, s, heute = new Date()) {
  const b = BELEGARTEN[s.belegart];
  const probleme = [], hinweise = [];
  const kunde = p.kunde && p.kunde.kundennummer ? String(p.kunde.kundennummer) : '';
  if (!kunde) probleme.push('Der Vorgang hat keinen Kunden mit SAP-Kundennummer (Debitor). Im Kunden die Kundennummer eintragen.');
  if (!p.stueckliste.length) probleme.push('Der Vorgang hat keine Positionen.');
  const ohneMaterial = p.stueckliste.filter((/** @type {any} */ l) => !l.sapMaterial);
  if (ohneMaterial.length) probleme.push(`Position ${ohneMaterial.map((/** @type {any} */ l) => l.position).join(', ')} ohne SAP-Materialnummer – im Produkt (Artikeltabelle, Spalte „sap“) nachtragen und neu speichern.`);
  if (p.stueckliste.some((/** @type {any} */ l) => !(Number(l.menge) > 0))) probleme.push('Mindestens eine Position hat keine gültige Menge.');
  if (s.preiskondition && p.stueckliste.some((/** @type {any} */ l) => l.einzelpreis === null)) probleme.push(`Mit Preiskondition ${s.preiskondition} braucht jede Position einen Preis; mindestens eine ist „auf Anfrage“.`);
  if (!s.preiskondition) hinweise.push('Preise werden nicht mitgesendet – SAP ermittelt sie selbst (Konditionen, Kundenrabatt).');
  const vertrieb = p.vertrieb && p.vertrieb.sapVertriebsbeauftragter ? String(p.vertrieb.sapVertriebsbeauftragter) : '';
  if (!vertrieb) hinweise.push('Kein SAP-Vertriebscode beim Bearbeiter – der Beleg wird ohne Vertriebsbeauftragten angelegt.');
  if (p.merkmale.length) hinweise.push('Die Merkmalsbewertung geht vorerst als Positionstext mit (Variantenkonfiguration per API mit der SAP-Basis klären).');
  // Variantenkonfiguration nach SAP-Namensvorschlag (docs/SAP-KONFIGURATOR-GRUNDLAGE.md); geht NICHT in die OData-Nutzlast,
  // solange die Klasse in SAP nicht angelegt ist – SAP würde unbekannte Felder ablehnen
  const vc = sapBewertungAusMerkmalen(p.merkmale);
  if (vc.unterstuetzt) hinweise.push(`Merkmalsbewertung für Klasse ${vc.klasse} vorbereitet (konfigurierbares Material ${vc.kmat}, Namensvorschlag – in SAP noch anzulegen).`);

  const main = p.stueckliste.find((/** @type {any} */ l) => l.rolle === 'main') || p.stueckliste[0];
  const konfigText = [
    `Konfigurator-Vorgang ${p.vorgang.nummer} (Version ${p.vorgang.version})`,
    p.nummern.endproduktnummer ? `Endproduktnummer ${p.nummern.endproduktnummer}${p.nummern.typenschluessel ? ' / ' + p.nummern.typenschluessel : ''}` : '',
    ...(vc.unterstuetzt
      ? vc.werte.map(w => `${w.merkmal} = ${w.wert} (${w.text})`)
      : p.merkmale.map((/** @type {any} */ m) => `${m.sapMerkmal || m.merkmal} = ${m.code !== '' && m.code !== undefined && m.code !== null ? m.code : m.wert} (${m.wertBezeichnung})`)),
  ].filter(Boolean).join('\n');

  const positionen = p.stueckliste.map((/** @type {any} */ l) => {
    /** @type {Record<string, unknown>} */
    const pos = { [b.position]: String(l.position), Material: String(l.sapMaterial || ''), RequestedQuantity: String(l.menge), RequestedQuantityUnit: s.einheit };
    if (s.preiskondition && l.einzelpreis !== null) pos.to_PricingElement = [{ ConditionType: s.preiskondition, ConditionRateValue: preis(l.einzelpreis), ConditionCurrency: p.preise.waehrung }];
    if (l === main) pos.to_Text = [{ Language: s.sprache, LongTextID: s.textId, LongText: konfigText }];
    return pos;
  });

  /** @type {Record<string, unknown>} */
  const nutzlast = {
    [b.typ]: s.belegtyp,
    SalesOrganization: s.org.vkorg, DistributionChannel: s.org.vtweg, OrganizationDivision: s.org.spart,
    SoldToParty: kunde,
    // Bestellnummer des Kunden = Vorgangsnummer: so findet man den Beleg in SAP wieder, und SAP kann Doppelte erkennen
    PurchaseOrderByCustomer: String(p.vorgang.nummer).slice(0, 35),
    TransactionCurrency: p.preise.waehrung,
    to_Item: positionen,
  };
  if (s.belegart === 'angebot') {
    const bis = new Date(heute.getTime() + s.gueltigTage * 86_400_000);
    nutzlast.BindingPeriodValidityStartDate = odataDate(heute);
    nutzlast.BindingPeriodValidityEndDate = odataDate(bis);
  }
  if (vertrieb) nutzlast.to_Partner = [{ PartnerFunction: s.partnerrolleVertrieb, Personnel: vertrieb }];
  const variantenkonfiguration = vc.unterstuetzt
    ? { klasse: vc.klasse, klassenart: vc.klassenart, kmat: vc.kmat, materialvariante: vc.materialvariante, bewertung: vc.werte.map(w => ({ merkmal: w.merkmal, wert: w.wert, text: w.text })), probleme: vc.probleme }
    : null;
  return { pfad: `/sap/opu/odata/sap/${b.dienst}/${b.menge}`, nutzlast, probleme, hinweise, variantenkonfiguration };
}

/* ---------------------------------------------------------------------
   3. Verbindung
   --------------------------------------------------------------------- */
export class SapError extends Error {
  /** @param {string} message @param {{ status?: number, sapCode?: string, hinweis?: string }} [extra] */
  constructor(message, { status = 0, sapCode = '', hinweis = '' } = {}) { super(message); this.status = status; this.sapCode = sapCode; this.hinweis = hinweis; }
}

/** Fehlermeldung aus einer SAP-Gateway-Antwort (JSON oder XML) herauslesen @param {string} body */
export function sapMessage(body) {
  try {
    const j = JSON.parse(body);
    const e = j.error || {};
    const details = (e.innererror && e.innererror.errordetails || []).map((/** @type {any} */ d) => d.message).filter(Boolean);
    const main = typeof e.message === 'string' ? e.message : (e.message && e.message.value) || '';
    return { text: [main, ...details.filter((/** @type {string} */ d) => d !== main)].filter(Boolean).join(' · ').slice(0, 1000), code: String(e.code || '') };
  } catch {
    const m = /<message[^>]*>([^<]*)<\/message>/i.exec(body);
    return { text: m ? m[1].slice(0, 1000) : '', code: '' };
  }
}

const HINWEIS_STATUS = /** @type {Record<number, string>} */ ({
  401: 'Benutzer oder Passwort (bzw. OAuth-Daten) prüfen.',
  403: 'Dem technischen Benutzer fehlen Rechte für diesen Dienst (Berechtigung in SAP, Rolle prüfen lassen).',
  404: 'Dienst nicht gefunden: in SAP (Transaktion /IWFND/MAINT_SERVICE) aktivieren lassen oder SAP_URL prüfen.',
});

/**
 * Schlanker OData-Client (nur fetch, keine Abhängigkeit)
 * @param {SapSettings} s
 * @param {typeof fetch} [fetchImpl]
 */
export function createSapClient(s, fetchImpl = fetch) {
  /** @type {{ wert: string, bis: number } | null} */
  let oauth = null;

  const mitMandant = (/** @type {string} */ pfad) => s.url + pfad + (s.mandant ? (pfad.includes('?') ? '&' : '?') + 'sap-client=' + encodeURIComponent(s.mandant) : '');

  async function anmeldung() {
    if (!s.auth.tokenUrl) return 'Basic ' + Buffer.from(`${s.auth.benutzer}:${s.auth.passwort}`).toString('base64');
    if (oauth && oauth.bis > Date.now() + 30_000) return 'Bearer ' + oauth.wert;
    const r = await fetchImpl(s.auth.tokenUrl, {
      method: 'POST', signal: AbortSignal.timeout(s.timeoutMs),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${s.auth.clientId}:${s.auth.clientSecret}`).toString('base64') },
      body: 'grant_type=client_credentials',
    });
    const j = /** @type {any} */ (await r.json().catch(() => ({})));
    if (!r.ok || !j.access_token) throw new SapError('Anmeldung bei SAP (OAuth) fehlgeschlagen.', { status: r.status, hinweis: 'SAP_OAUTH_CLIENT_ID und SAP_OAUTH_CLIENT_SECRET prüfen.' });
    oauth = { wert: j.access_token, bis: Date.now() + (Number(j.expires_in) || 600) * 1000 };
    return 'Bearer ' + oauth.wert;
  }

  /** Antwort prüfen; bei Fehler SapError mit SAP-Meldung @param {Response} r @param {string} was */
  async function pruefen(r, was) {
    if (r.ok) return;
    const { text, code } = sapMessage(await r.text().catch(() => ''));
    throw new SapError(`${was}: SAP meldet ${r.status}${text ? ' – ' + text : ''}`, { status: r.status, sapCode: code, hinweis: HINWEIS_STATUS[r.status] || '' });
  }

  /** CSRF-Token und Sitzungs-Cookies holen (SAP verlangt beides vor jedem schreibenden Aufruf) @param {string} dienstPfad */
  async function csrf(dienstPfad) {
    const r = await fetchImpl(mitMandant(dienstPfad + '/'), { method: 'GET', signal: AbortSignal.timeout(s.timeoutMs), headers: { Authorization: await anmeldung(), 'x-csrf-token': 'Fetch', Accept: 'application/json' } });
    await pruefen(r, 'Verbindung');
    const token = r.headers.get('x-csrf-token') || '';
    const cookies = (typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : []).map(c => c.split(';')[0]).join('; ');
    return { token, cookies };
  }

  return {
    /** Erreichbarkeit, Anmeldung und Dienst prüfen – legt nichts an */
    async verbindungTesten() {
      const b = BELEGARTEN[s.belegart];
      const { token } = await csrf(`/sap/opu/odata/sap/${b.dienst}`);
      return { ok: true, dienst: b.dienst, csrf: !!token };
    },
    /** Beleg anlegen (Deep Insert: Kopf mit Positionen in einem Aufruf) @param {string} pfad @param {Record<string, unknown>} nutzlast */
    async anlegen(pfad, nutzlast) {
      const b = BELEGARTEN[s.belegart];
      const { token, cookies } = await csrf(pfad.slice(0, pfad.lastIndexOf('/')));
      /** @type {Record<string, string>} */
      const headers = { Authorization: await anmeldung(), 'Content-Type': 'application/json', Accept: 'application/json', 'x-csrf-token': token };
      if (cookies) headers.Cookie = cookies;
      const r = await fetchImpl(mitMandant(pfad), { method: 'POST', signal: AbortSignal.timeout(s.timeoutMs), headers, body: JSON.stringify(nutzlast) });
      await pruefen(r, `${b.name} anlegen`);
      const j = /** @type {any} */ (await r.json().catch(() => ({})));
      const nummer = String((j.d || j)[b.nummer] || '').trim();
      if (!nummer) throw new SapError(`SAP hat den ${b.name} angenommen, aber keine Belegnummer zurückgegeben.`, { status: r.status, hinweis: 'In SAP nach der Bestellnummer (Vorgangsnummer) suchen und die Belegnummer von Hand eintragen.' });
      return { belegnummer: nummer };
    },
  };
}
