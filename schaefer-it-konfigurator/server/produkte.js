/* =====================================================================
   Produkte und Produktpakete
   ---------------------------------------------------------------------
   Ein Produkt ist ein Ordner (docs/PRODUKTPAKET.md). Der Browser legt zuerst die Dateien ab, die noch fehlen (ablage.js), und schickt
   dann die Liste { pfad, sha }. Daraus wird nach der Prüfung eine unveränderliche Version. „stand“ ist die Prüfsumme der Liste und
   steht in der Adresse (/pakete/<produkt>/<stand>/…) – gleiche Adresse, gleicher Inhalt, deshalb dürfen Browser dauerhaft speichern.
   Kunden sehen nur die veröffentlichte Version.
   Inhalt
     1. Lesen: katalog(), produktFuer(), paketDatei()
     2. Hochladen: pruefen(), uebernehmen()
     3. Verwalten: liste(), veroeffentlichen(), sichtbarkeit(), loeschen(), dateienVon(), dateiAendern()
     4. erstbefuellen(): mitgelieferte Produkte (Ordner produkte/) anlegen und nach jedem neuen Stand abgleichen; altesFormat()
     5. SCHÄFER-Codes: nummerFuer(), nummerSuchen()
   ===================================================================== */
// Aufgerufen von: server/api.js (alle Produkt-Routen), server/start.js (produktFuer, paketDatei, erstbefuellen), anfragen.js, teile.js.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { parse, tokenizer } from 'acorn';
import { einstellungen as E } from './einstellungen.js';
import { q, tx, protokoll } from './db.js';
import { fail } from './http.js';
import { merken, leeren } from './kurzspeicher.js';
import { ablegen, eintraege, inhalt, baumVon } from './ablage.js';
import { bereiche, kontaktVon } from './bereiche.js';
import { paketPruefen, pfadOk, endung, ARTEN, MAX } from '../gemeinsam/paket.js';
import { extendedNumber } from '../gemeinsam/engine.js';
import { regelZiele } from '../gemeinsam/regeln.js';

// ID: Produktkennung bzw. Adresse (2–41 Zeichen a–z, 0–9, Bindestrich). STAND: 32 Hex-Zeichen (gekürzte SHA-256 der Dateiliste).
const ID = /^[a-z0-9][a-z0-9-]{1,40}$/, STAND = /^[a-f0-9]{32}$/;
// Adresse, unter der die Dateien einer Version liegen
const basis = v => `/pakete/${v.produkt}/${v.stand}/`;
// 404 „Produkt gibt es nicht“ (wirft)
const fehlt = () => fail(404, 'Dieses Produkt gibt es nicht.', { code: 'produkt_fehlt', hinweis: 'Bitte zur Produktauswahl zurückkehren.' });

/* ---------- 1. Lesen ---------- */
/** Preise bleiben auf dem Server: im Konfigurator heißt es immer „Auf Anfrage“ */
const ohnePreise = d => ({ ...d, positions: d.positions.map(p => ({ ...p, price: null, rows: (p.rows || []).map(r => ({ ...r, price: null })) })) });
/** Produktauswahl: alles, was Kunden sehen */
export const katalog = () => merken('katalog', async () => (await q.alle(`SELECT p.adresse, v.produkt, v.stand, v.version, v.produktdaten FROM produkte p JOIN versionen v ON v.produkt = p.id AND v.version = p.live_version WHERE p.sichtbar ORDER BY p.reihenfolge, p.name`))
  .map(v => { const d = v.produktdaten; return { id: v.produkt, adresse: v.adresse, name: d.name, bereich: d.bereich || '', kategorie: d.category || '', zeile: d.tagline || '', bilder: (d.startseite || []).map(s => ({ bild: basis(v) + s.bild, text: s.text || '', werte: s.werte || {} })) }; }));
/** Beratungsnummer der Startseite: nur, wenn alle sichtbaren Produkte dieselbe haben */
// Mehrere Bereiche mit verschiedenen Nummern → leer (die Startseite zeigt dann keine)
export async function telefonAller() { const t = new Set(await Promise.all((await katalog()).map(async p => (await kontaktVon(p.bereich)).telefon))); return t.size === 1 ? [...t][0] : ''; }
/** Produktdaten für den Konfigurator @param {string} adresse Adresse oder Kennung @param {boolean} [entwurf] neueste statt veröffentlichte Version */
export async function produktFuer(adresse, entwurf = false) {
  const laden = async () => {
    const v = await q.eine(`SELECT p.adresse, v.produkt, v.stand, v.version, v.produktdaten FROM produkte p JOIN versionen v ON v.produkt = p.id AND v.version = ${entwurf ? '(SELECT max(version) FROM versionen WHERE produkt = p.id)' : 'p.live_version AND p.sichtbar'} WHERE p.adresse = $1 OR p.id = $1 ORDER BY p.adresse = $1 DESC LIMIT 1`, String(adresse).toLowerCase());
    return v ? { ...ohnePreise(v.produktdaten), id: v.produkt, adresse: v.adresse, basis: basis(v), version: v.version, kontakt: await kontaktVon(v.produktdaten.bereich) } : fehlt();
  };
  return entwurf ? laden() : merken('produkt:' + adresse, laden);
}
/** Datei eines Pakets für die Auslieferung: Eintrag der Ablage (mit oeffentlich) oder null. Versionen ändern sich nie – einmal gelesen genügt.
    oeffentlich: Das Produkt ist sichtbar und die Version ist die veröffentlichte oder eine ältere. Neuere Versionen sind Entwürfe; die
    liefert start.js nur an Angemeldete aus. Ob öffentlich, ändert sich mit dem Veröffentlichen und gilt deshalb nur kurz (Kurzspeicher). */
// Dateiliste je Version (Schlüssel produkt/stand → Map pfad → Ablage-Eintrag). Höchstens 200 Versionen, dann leeren. Gilt für die Laufzeit der Instanz.
const verzeichnis = new Map();
// Aufrufer: server/start.js (/pakete/<produkt>/<stand>/<pfad>). Ungültige Kennung, Stand oder Pfad → null (404)
export async function paketDatei(id, stand, pfad) {
  if (!ID.test(id) || !STAND.test(stand) || !pfadOk(pfad)) return null;
  const k = `${id}/${stand}`;
  if (!verzeichnis.has(k)) {
    const v = await q.eine('SELECT dateien FROM versionen WHERE produkt = $1 AND stand = $2 LIMIT 1', id, stand); if (!v) return null;
    const e = await eintraege(v.dateien.map(f => f.sha)); if (verzeichnis.size > 200) verzeichnis.clear();
    verzeichnis.set(k, new Map(v.dateien.map(f => [f.pfad, e.get(f.sha + endung(f.pfad))])));
  }
  const e = verzeichnis.get(k).get(pfad); if (!e) return null;
  const oeffentlich = await merken('stand:' + k, async () => !!(await q.eine('SELECT 1 FROM versionen v JOIN produkte p ON p.id = v.produkt WHERE v.produkt = $1 AND v.stand = $2 AND p.sichtbar AND v.version <= p.live_version LIMIT 1', id, stand)));
  return { ...e, oeffentlich };
}

/* ---------- 2. Hochladen ---------- */
// Neueste Version eines Produkts (auch Entwurf) oder null
const neueste = id => q.eine('SELECT v.* FROM versionen v WHERE v.produkt = $1 ORDER BY version DESC LIMIT 1', id);
/* Produktcode läuft unter derselben Adresse wie Konfigurator und Admin-Bereich. Er baut nur das 3D-Modell (Vertrag: app/konfigurator/produkt.js)
   und braucht weder Netz noch Speicher des Browsers noch Navigation. Wer solche Namen benutzt, bekommt einen Fehler statt einer Version.
   Das ist eine Hürde gegen fremden oder versehentlich übernommenen Code, keine vollständige Prüfung (siehe docs/SICHERHEIT.md). */
// Ergänzen, wenn eine neue Browser-Schnittstelle Netz, Speicher oder Navigation öffnet. Prüft Namen, nicht Bedeutung: ein Feld „write“ zählt auch.
const VERBOTEN = new Set(['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'localStorage', 'sessionStorage', 'indexedDB', 'cookie', 'serviceWorker',
  'Worker', 'SharedWorker', 'importScripts', 'BroadcastChannel', 'postMessage', 'opener', 'location', 'eval', 'Function', 'createContextualFragment', 'innerHTML', 'outerHTML', 'insertAdjacentHTML', 'write', 'writeln']);
// Namen aus VERBOTEN im Text, dazu dynamisches import(). Liest nur die Token, führt nichts aus.
function verbotenIn(text) {
  const namen = new Set(); let vorher = null;
  for (const t of tokenizer(text, { ecmaVersion: 'latest', sourceType: 'module' })) {
    if (t.type.label === 'name' && VERBOTEN.has(t.value)) namen.add(t.value);
    if (vorher?.type.keyword === 'import' && t.type.label === '(') namen.add('import()');
    vorher = t;
  }
  return [...namen];
}
/** Schreibfehler im Code finden, bevor Kunden sie sehen (nur lesen, nichts ausführen) */
// Befunde [{ art: 'fehler', datei, text }] für jede .js-Datei des Pakets
function syntax(dateien) {
  const aus = [];
  for (const [p, b] of dateien) if (endung(p) === '.js') {
    const text = Buffer.from(b).toString('utf8');
    try { parse(text, { ecmaVersion: 'latest', sourceType: 'module' }); } catch (e) { aus.push({ art: 'fehler', datei: p, text: `Schreibfehler${e.loc ? ` in Zeile ${e.loc.line}` : ''}: ${e.message.replace(/ \(\d+:\d+\)$/, '')}` }); continue; }
    const namen = verbotenIn(text);
    if (namen.length) aus.push({ art: 'fehler', datei: p, text: `Produktcode darf nicht ins Netz, in den Browserspeicher oder auf andere Seiten zugreifen. Gefunden: ${namen.join(', ')}.` });
  }
  return aus;
}
/** @typedef {{ pfad: string, sha: string }} Datei
    @param {Datei[]} roh hochgeladene Dateien @param {boolean} ergaenzen nicht mitgeschickte Dateien aus der letzten Version übernehmen */
/* Rückgabe: { ok, anzahl, befunde (höchstens 80, Fehler zuerst), modelle (je höchstens 200 Teile), uebernommen, vorhanden, produkt,
   intern: { daten, liste } } – intern nur für uebernehmen(), api.js schickt es nicht an den Browser. Nebenwirkung: keine (nur lesen). */
export async function pruefen(roh, ergaenzen = true) {
  // sha: volle SHA-256 als 64 Hex-Zeichen, vom Browser berechnet (app/admin/paket.js)
  if (!Array.isArray(roh) || roh.length > MAX.dateien || roh.some(f => !pfadOk(f?.pfad) || !/^[a-f0-9]{64}$/.test(f.sha))) fail(400, 'Die Dateiliste ist ungültig.', { code: 'liste_ungueltig', hinweis: `Höchstens ${MAX.dateien} Dateien; Namen ohne Leerzeichen und Umlaute.` });
  const dateien = new Map(roh.map(f => [f.pfad, f.sha])), uebernommen = [];
  let verz = await eintraege([...dateien.values()]);
  const lesen = async p => { const e = verz.get(dateien.get(p) + endung(p)); return e || fail(409, `Die Datei „${p}“ ist nicht angekommen.`, { code: 'datei_fehlt', hinweis: 'Bitte noch einmal hochladen.' }); };
  if (ergaenzen) {
    let id = ''; try { if (dateien.has('produkt.json')) id = JSON.parse((await inhalt(await lesen('produkt.json'))).toString('utf8')).id || ''; } catch (e) { if (e.status) throw e; /* kein JSON: meldet die Prüfung */ }
    const alt = ID.test(id) ? await neueste(id) : null;
    if (alt) { for (const f of alt.dateien) if (!dateien.has(f.pfad)) { dateien.set(f.pfad, f.sha); uebernommen.push(f.pfad); } verz = await eintraege([...dateien.values()]); }
  }
  // Nur Texte laden. Für Teileregeln bei älteren GLBs den Knotenbaum einmal nachtragen.
  const inhalte = new Map(await Promise.all([...dateien.keys()].map(async p => {
    const e = await lesen(p);
    return [p, ARTEN[endung(p)] === 'text' ? await inhalt(e) : { length: Number(e.groesse), modell: e.modell }];
  })));
  let regeln;
  try { regeln = JSON.parse(inhalte.get('produkt.json'))?.teilregeln; } catch { /* meldet die Paketprüfung */ }
  if (Array.isArray(regeln)) for (const pfad of new Set(regeln.flatMap(regelZiele).map(z => z?.pfad))) {
    const m = inhalte.get(pfad)?.modell;
    if (m && !m.fehler) m.baum = await baumVon(await lesen(pfad));
  }
  const r = paketPruefen(inhalte), d = r.produkt;
  r.befunde.push(...syntax(inhalte));
  if (r.produkt?.bereich && !(await bereiche()).some(b => b.id === r.produkt.bereich)) r.befunde.push({ art: 'fehler', datei: 'produkt.json', text: `Den Geschäftsbereich „${r.produkt.bereich}“ gibt es noch nicht. Bitte zuerst unter „Team & Einstellungen“ anlegen.` });
  let vorhanden = null;
  if (d && ID.test(d.id || '')) {
    vorhanden = await q.eine('SELECT id, name, live_version, (SELECT max(version) FROM versionen WHERE produkt = p.id) AS version FROM produkte p WHERE id = $1', d.id);
    const belegt = await q.eine('SELECT name FROM produkte WHERE (adresse = $1 OR id = $1) AND id <> $2', String(d.adresse || ''), d.id);
    if (belegt) r.befunde.push({ art: 'fehler', datei: 'produkt.json', text: `Die Adresse „${d.adresse}“ gehört schon zu „${belegt.name}“.` });
  }
  r.befunde.sort((a, b) => Number(a.art !== 'fehler') - Number(b.art !== 'fehler'));
  return { ok: !r.befunde.some(b => b.art === 'fehler'), anzahl: dateien.size, befunde: r.befunde.slice(0, 80), modelle: r.modelle.map(({ baum, ...m }) => ({ ...m, teile: m.teile.slice(0, 200) })), uebernommen, vorhanden,
    produkt: d ? { id: d.id, adresse: d.adresse, name: d.name, merkmale: (d.characteristics || []).map(c => ({ name: c.name, werte: (c.values || []).length })) } : null,
    intern: { daten: d, liste: [...dateien].sort(([a], [b]) => (a < b ? -1 : 1)).map(([pfad, sha]) => ({ pfad, sha, groesse: inhalte.get(pfad).length })) } };
}
/** Geprüftes Paket als neue Version ablegen @param {Datei[]} roh @param {{ wer: string, notiz?: string, live?: boolean, ergaenzen?: boolean, basisVersion?: number, basisStand?: string, varianten?: any[] }} o */
/* basisVersion/basisStand: Änderung im Browser bezieht sich auf diese Version; gibt es inzwischen eine neuere → 409 (niemand überschreibt
   fremde Änderungen). varianten: Alternativen der Teileverwaltung (server/teile.js). Rückgabe { id, adresse, name, version, live }.
   Nebenwirkung: Datenbank (produkte, versionen), Protokoll; bei live auch veroeffentlichen(). */
export async function uebernehmen(roh, { wer, notiz = '', live = false, ergaenzen = true, basisVersion, basisStand, varianten }) {
  const r = await pruefen(roh, ergaenzen), { daten: d, liste: l } = r.intern;
  if (!r.ok) fail(422, 'Das Paket hat noch Fehler und wurde nicht übernommen.', { code: 'paket_fehler', hinweis: 'Bitte die Befunde beheben und erneut hochladen.', details: r.befunde });
  // Prüfsumme über alle Pfade und Inhalts-Prüfsummen, gekürzt auf 32 Hex-Zeichen (128 Bit) – kurz genug für die Adresse
  const stand = crypto.createHash('sha256').update(l.map(f => `${f.pfad}\0${f.sha}`).join('\n')).digest('hex').slice(0, 32);
  const version = await tx(async () => {
    await q.tun('INSERT INTO produkte(id, adresse, name) VALUES($1, $2, $3) ON CONFLICT (id) DO NOTHING', d.id, d.adresse, d.name);
    // Zeile sperren: zwei gleichzeitige Uploads bekommen nacheinander die nächste Versionsnummer
    await q.eine('SELECT 1 FROM produkte WHERE id = $1 FOR UPDATE', d.id);
    const alt = await neueste(d.id);
    if (basisVersion !== undefined && (alt?.version !== basisVersion || alt?.stand !== basisStand))
      fail(409, 'Es gibt inzwischen eine andere Version.', { code: 'stand_veraltet', hinweis: 'Bitte die Teileverwaltung neu öffnen und die Änderung prüfen.' });
    // Bei einem neuen Gesamtpaket nur Varianten zu bytegleichen Dateien weiterführen.
    const auswahl = varianten ?? (alt?.varianten || []).filter(v => {
      const vorher = alt.dateien.find(f => f.pfad === v.pfad);
      return vorher && l.some(f => f.pfad === v.pfad && f.sha === vorher.sha);
    });
    if (alt && alt.stand === stand && isDeepStrictEqual(auswahl, alt.varianten)) return alt.version;   // derselbe Inhalt noch einmal: keine neue Version
    const n = (alt ? alt.version : 0) + 1;
    await q.tun('INSERT INTO versionen(produkt, version, stand, produktdaten, dateien, notiz, von, varianten) VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8::jsonb)', d.id, n, stand, JSON.stringify(d), JSON.stringify(l), String(notiz).slice(0, 300), wer, JSON.stringify(auswahl));
    await protokoll(wer, 'Version hochgeladen', `${d.id} · ${n}`);
    return n;
  });
  if (live) await veroeffentlichen(d.id, version, wer);
  return { id: d.id, adresse: d.adresse, name: d.name, version, live };
}

/* ---------- 3. Verwalten ---------- */
// Admin-Liste aller Produkte mit ihren Versionen (neueste zuerst); mb: Paketgröße in MB, eine Nachkommastelle
export async function liste() {
  const [ps, vs] = await Promise.all([q.alle('SELECT * FROM produkte ORDER BY reihenfolge, name'), q.alle('SELECT produkt, version, stand, notiz, von, angelegt, dateien, produktdaten->\'startseite\' AS startseite, produktdaten->>\'category\' AS kategorie FROM versionen ORDER BY version DESC')]);
  return ps.map(p => { const v = vs.filter(x => x.produkt === p.id), n = v[0]; return { id: p.id, adresse: p.adresse, name: p.name, sichtbar: p.sichtbar, live: p.live_version, neueste: n?.version, reihenfolge: p.reihenfolge, kategorie: n?.kategorie || '',
    bild: n?.startseite?.[0]?.bild ? basis(n) + n.startseite[0].bild : '', versionen: v.map(x => ({ version: x.version, notiz: x.notiz, von: x.von, am: x.angelegt, dateien: x.dateien.length, mb: Math.round(x.dateien.reduce((a, f) => a + f.groesse, 0) / 104857.6) / 10 })) }; });
}
// Macht eine Version live und das Produkt sichtbar; Name und Adresse kommen aus dieser Version. Nebenwirkung: Datenbank, Protokoll, Kurzspeicher geleert.
export async function veroeffentlichen(id, version, wer) {
  const v = await q.eine('SELECT produktdaten FROM versionen WHERE produkt = $1 AND version = $2', id, Number(version) || 0); if (!v) fehlt();
  const belegt = await q.eine('SELECT name FROM produkte WHERE (adresse = $1 OR id = $1) AND id <> $2', v.produktdaten.adresse, id);
  if (belegt) fail(409, `Die Adresse „${v.produktdaten.adresse}“ gehört schon zu „${belegt.name}“.`, { code: 'adresse_belegt' });
  await q.tun('UPDATE produkte SET live_version = $2, sichtbar = true, name = $3, adresse = $4 WHERE id = $1', id, Number(version), v.produktdaten.name, v.produktdaten.adresse);
  await protokoll(wer, 'Version veröffentlicht', `${id} · ${version}`); leeren();
}
// Produkt auf der Startseite und unter seiner Adresse ein- oder ausblenden (braucht eine veröffentlichte Version)
export async function sichtbarkeit(id, an, wer) {
  const p = await q.eine('SELECT live_version FROM produkte WHERE id = $1', id); if (!p) fehlt();
  if (an && !p.live_version) fail(409, 'Es ist noch keine Version veröffentlicht.', { code: 'nicht_veroeffentlicht', hinweis: 'Bitte zuerst eine Version veröffentlichen.' });
  await q.tun('UPDATE produkte SET sichtbar = $2 WHERE id = $1', id, !!an); await protokoll(wer, an ? 'Produkt eingeblendet' : 'Produkt ausgeblendet', id); leeren();
}
// Reihenfolge auf der Startseite: ids in gewünschter Folge, gespeichert in Zehnerschritten (10, 20 …)
export async function reihenfolge(ids, wer) { await tx(async () => { for (const [i, id] of ids.entries()) await q.tun('UPDATE produkte SET reihenfolge = $2 WHERE id = $1', String(id), (i + 1) * 10); }); await protokoll(wer, 'Reihenfolge geändert'); leeren(); }
/** Produkt samt Versionen und Codes entfernen; eine Kopie liegt in der Tabelle „papierkorb“. Anfragen behalten ihre eigene Kopie */
export async function loeschen(id, wer) {
  await tx(async () => {
    const p = await q.eine('SELECT * FROM produkte WHERE id = $1', id); if (!p) fehlt();
    await q.tun('INSERT INTO papierkorb(wer, inhalt) VALUES($1, $2::jsonb)', wer, JSON.stringify({ produkt: p, versionen: await q.alle('SELECT * FROM versionen WHERE produkt = $1', id), nummern: await q.alle('SELECT * FROM nummern WHERE produkt = $1', id) }));
    for (const t of ['nummern', 'versionen']) await q.tun(`DELETE FROM ${t} WHERE produkt = $1`, id); await q.tun('DELETE FROM produkte WHERE id = $1', id);
  });
  await protokoll(wer, 'Produkt gelöscht', id); leeren();
}
// Dateiliste einer Version (ohne version: die neueste) für Admin-Vorschau und Teileverwaltung
export async function dateienVon(id, version) {
  const v = version ? await q.eine('SELECT * FROM versionen WHERE produkt = $1 AND version = $2', id, Number(version) || 0) : await neueste(id); if (!v) fehlt();
  return { version: v.version, stand: v.stand, basis: basis(v), dateien: v.dateien, varianten: v.varianten };
}
/** Eine Textdatei im Browser geändert → neue Version */
// o: { wer, basisVersion, basisStand, notiz, live } aus api.js. Die Produktkennung („id“ in produkt.json) bleibt fest.
export async function dateiAendern(id, pfad, text, o) {
  if (ARTEN[endung(pfad)] !== 'text' || !pfadOk(pfad)) fail(400, 'Nur Textdateien lassen sich hier bearbeiten.', { code: 'datei_ungueltig' });
  let neu = id; if (pfad === 'produkt.json') try { neu = JSON.parse(text).id; } catch { /* meldet die Prüfung */ }
  if (neu !== id) fail(400, 'Die Kennung („id“) eines Produkts lässt sich nicht ändern.', { code: 'id_fest', hinweis: 'Für ein neues Produkt bitte einen eigenen Ordner hochladen.' });
  const sha = await ablegen(Buffer.from(text, 'utf8'), endung(pfad));
  const v = await dateienVon(id);
  return uebernehmen([...v.dateien.filter(f => f.pfad !== pfad), { pfad, sha }], { basisVersion: v.version, basisStand: v.stand, ...o, ergaenzen: false });
}

/* ---------- 4. Erstbefüllung ---------- */
/** Ordner in die Ablage legen @returns {Promise<Datei[]>} */
async function ordnerAblegen(o, rel = '') {
  const l = [];
  for (const e of fs.readdirSync(path.join(o, rel), { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) l.push(...await ordnerAblegen(o, p)); else l.push({ pfad: p, sha: await ablegen(fs.readFileSync(path.join(o, p)), endung(p)) }); }
  return l;
}
/** Prüfsumme eines Ordners ohne ihn abzulegen (Pfade und Inhalte) – zum Vergleich mit dem zuletzt übernommenen Stand */
function ordnerStand(o, rel = '', h = crypto.createHash('sha256')) {
  for (const e of fs.readdirSync(path.join(o, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.name.startsWith('.')) continue; const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) ordnerStand(o, p, h); else h.update(`${p}\0`).update(crypto.createHash('sha256').update(fs.readFileSync(path.join(o, p))).digest('hex')).update('\n');
  }
  return rel ? h : h.digest('hex');
}
/** Wer eine Version ablegt, die aus dem Ordner produkte/ kommt */
const MITGELIEFERT = ['Erstbefüllung', 'Mitgeliefert'];
/** Mitgelieferte Produkte (Ordner produkte/): beim ersten Start anlegen. Kommt mit einem Deploy ein neuer Stand eines Ordners, wird er
    als neue Version übernommen (genau die Dateien des Ordners). Live geht sie nur, wenn die bisherige Live-Version selbst mitgeliefert
    war – eine im Admin-Bereich hochgeladene oder geänderte Version bleibt live, die neue liegt dann als Entwurf zum Veröffentlichen
    bereit. Ein im Admin-Bereich gelöschtes Produkt kommt nicht wieder. Mehrere Vercel-Instanzen gleichzeitig: uebernehmen() legt
    denselben Inhalt nur einmal ab. Schlägt ein Ordner fehl, startet der Konfigurator trotzdem; der nächste Start versucht es erneut. */
export async function erstbefuellen(ordner = E.produkte) {
  // werte.erstbefuellt: Ordner, die schon einmal übernommen wurden (auch wenn im Admin gelöscht). werte.mitgeliefert: Prüfsumme je Ordner.
  await altesFormat();
  const schon = new Set((await q.eine("SELECT wert FROM werte WHERE name = 'erstbefuellt'"))?.wert || []);
  const staende = (await q.eine("SELECT wert FROM werte WHERE name = 'mitgeliefert'"))?.wert || {};
  const merke = async (name, wert) => q.tun('INSERT INTO werte(name, wert) VALUES($1, $2::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert', name, JSON.stringify(wert));
  // reihenfolge.json: Reihenfolge der Kacheln beim ersten Anlegen; später gilt, was im Admin-Bereich sortiert wurde
  const liste = path.join(ordner, 'reihenfolge.json'), folge = fs.existsSync(liste) ? JSON.parse(fs.readFileSync(liste, 'utf8')) : [];
  for (const n of fs.existsSync(ordner) ? fs.readdirSync(ordner).sort() : []) {
    if (!fs.existsSync(path.join(ordner, n, 'produkt.json'))) continue;
    const stand = ordnerStand(path.join(ordner, n));
    if (schon.has(n) && staende[n] === stand) continue;
    try {
      const p = await q.eine('SELECT p.live_version, p.sichtbar, v.von FROM produkte p LEFT JOIN versionen v ON v.produkt = p.id AND v.version = p.live_version WHERE p.id = $1', n);
      if (!p && !schon.has(n)) { const r = await uebernehmen(await ordnerAblegen(path.join(ordner, n)), { wer: 'Erstbefüllung', notiz: 'Mitgeliefert', live: true }); if (folge.includes(n)) { await q.tun('UPDATE produkte SET reihenfolge = $2 WHERE id = $1', n, (folge.indexOf(n) + 1) * 10); leeren(); } console.log(`Produkt angelegt: ${r.name} → /${r.adresse}`); }
      else if (p) {
        const live = !!p.live_version && MITGELIEFERT.includes(p.von);
        const r = await uebernehmen(await ordnerAblegen(path.join(ordner, n)), { wer: 'Mitgeliefert', notiz: 'Neuer Stand aus dem Deploy', live, ergaenzen: false });
        if (live && !p.sichtbar) { await q.tun('UPDATE produkte SET sichtbar = false WHERE id = $1', n); leeren(); }   // ausgeblendet bleibt ausgeblendet
        console.log(`Produkt abgeglichen: ${r.name} → Version ${r.version}${live ? ' (live)' : ' (Entwurf – live bleibt die Version aus dem Admin-Bereich)'}`);
      }
      schon.add(n); staende[n] = stand;
      await merke('erstbefuellt', [...schon]); await merke('mitgeliefert', staende);
    } catch (e) { console.error(`Mitgeliefertes Produkt „${n}“ nicht übernommen`, e); }
  }
}
/** Ältere Datenbestände: Dort liegt jede Version als eigener Ordner unter DATEN/pakete und ihre Dateiliste hat noch keine Prüfsummen.
    Solche Versionen einmalig in die Ablage übernehmen (die Ordner bleiben liegen). Bei neuen Installationen passiert hier nichts. */
async function altesFormat() {
  for (const v of await q.alle("SELECT produkt, version, stand, dateien FROM versionen WHERE jsonb_array_length(dateien) > 0 AND NOT (dateien->0 ? 'sha')")) {
    const l = []; for (const f of v.dateien) l.push({ ...f, sha: await ablegen(fs.readFileSync(path.join(E.daten, 'pakete', v.produkt, v.stand, f.pfad)), endung(f.pfad)) });
    await q.tun('UPDATE versionen SET dateien = $3::jsonb WHERE produkt = $1 AND version = $2', v.produkt, v.version, JSON.stringify(l));
  }
}

/* ---------- 5. SCHÄFER-Codes ---------- */
/** @param {any} def @param {any} ev Ergebnis von evaluate() @returns {Promise<string>} */
/* Gleiche Auswahl (canonical) → gleicher Code, auch über Besuche hinweg. Kollidiert der kurze Code mit einer anderen Auswahl
   (ON CONFLICT bei nummer), wird ein längerer Code aus der Prüfsumme gebildet (extendedNumber in gemeinsam/engine.js).
   Versucht nacheinander: kurzer Code, dann 10, 15, 20, 25 Byte. Nebenwirkung: schreibt in nummern. */
export async function nummerFuer(def, ev) {
  const n = ev.numbers, da = await q.eine('SELECT nummer FROM nummern WHERE produkt = $1 AND kanonisch = $2', def.id, n.canonical); if (da) return da.nummer;
  let nummer = n.endNumber; const vorn = n.configuredNumber.split('-')[0];
  for (let bytes = 10; bytes <= 30; bytes += 5) {
    await q.tun('INSERT INTO nummern(nummer, produkt, kanonisch, typ, werte) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING', nummer, def.id, n.canonical, n.typeKey || '', JSON.stringify(ev.values));
    const r = await q.eine('SELECT nummer FROM nummern WHERE produkt = $1 AND kanonisch = $2', def.id, n.canonical); if (r) return r.nummer;
    nummer = extendedNumber(vorn, n.canonical, bytes);
  }
  return fail(409, 'Für diese Auswahl konnte kein Code vergeben werden.', { code: 'nummer_kollision' });
}
/** Vollständige Produktdaten (mit Preisen) der veröffentlichten Version – nur für den Server */
export const datenFuerAnfrage = async id => (await q.eine('SELECT v.produktdaten FROM produkte p JOIN versionen v ON v.produkt = p.id AND v.version = p.live_version WHERE p.id = $1 AND p.sichtbar', String(id || '')))?.produktdaten || null;
// Code-Suche: Großschreibung, 4–80 Zeichen. Verwechselbare Zeichen werden als zweiter Versuch ersetzt (O→0, I/L→1).
export async function nummerSuchen(nr) {
  const s = String(nr).toUpperCase().trim(); if (!/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(s)) return null;
  const r = await q.eine('SELECT n.*, p.adresse FROM nummern n JOIN produkte p ON p.id = n.produkt WHERE n.nummer = $1 OR n.nummer = $2', s, s.replace(/O/g, '0').replace(/[IL]/g, '1'));
  return r && { nummer: r.nummer, produkt: r.produkt, adresse: r.adresse, werte: r.werte, typ: r.typ };
}
