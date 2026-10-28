/* Gesamttest gegen einen laufenden Server (nach jedem Update ausführen):
     node tools/smoke-test.mjs                 → http://localhost:5180
     BASE=https://konfigurator.example node tools/smoke-test.mjs
   Verwendet die Demo-Zugänge aus data/seed/demo-zugaenge.json (nur Testsysteme!).
   Ablauf: Katalog → Kunde meldet sich an → konfiguriert → übermittelt → Mitarbeiter sieht den Vorgang,
   weist zu, stellt Rückfrage, setzt Status → Kunde sieht Status → alle Exporte → Rechte & Schutz. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkEndNumber } from '../shared/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.BASE || 'http://localhost:5180').replace(/\/$/, '');
const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/seed/demo-zugaenge.json'), 'utf8'));
let ok = 0, bad = 0;
const check = (cond, msg) => { if (cond) { ok++; console.log('  ✓ ' + msg); } else { bad++; console.log('  ✗ ' + msg); } };

function client() {
  let cookie = '';
  return async function call(p, { method = 'GET', body, raw, headers = {}, skp = true } = {}) {
    const h = { ...headers }; if (skp) h['X-SKP'] = '1'; if (cookie) h.Cookie = cookie;
    let b; if (raw !== undefined) b = raw; else if (body !== undefined) { b = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
    const r = await fetch(BASE + p, { method, headers: h, body: b, redirect: 'manual' });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const ct = r.headers.get('content-type') || '';
    const data = ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer());
    return { status: r.status, data, headers: r.headers };
  };
}

console.log(`Gesamttest gegen ${BASE}\n`);
const gast = client(), kunde = client(), ma = client();

console.log('Öffentlich');
const kat = await gast('/api/katalog');
check(kat.status === 200 && kat.data.items.length >= 8, `Katalog: ${kat.data.items ? kat.data.items.length : 0} Produkte`);
const fs1 = await gast('/api/produkt/fs-serie');
check(fs1.status === 200 && fs1.data.definition.characteristics.length > 5, 'Produktdefinition FS lädt');
check((await gast('/api/produkt/lochblech')).status === 404, 'Entwurfsprodukt ist für Gäste unsichtbar');
check((await gast('/api/intern/uebersicht')).status === 401, 'Mitarbeiterbereich ohne Anmeldung gesperrt');
const page = await gast('/konfigurator?p=fs-serie');
const html = page.data.toString('utf8');
check(page.status === 200 && html.includes('id="stageWrap"') && html.includes('const Shell') && html.includes('(async function boot()'), 'Konfigurator-Seite (aus konfigurator/ gebaut) wird ausgeliefert');
check(kat.data.items.some(p => (p.presets || []).length && p.priceFrom > 0), 'Produktwelt: Vorlagen und „ab“-Preise im Katalog');
const nr = await gast('/api/nummer', { method: 'POST', body: { productId: 'fs-serie', values: { modell: 'werkstatt', front: 'vollblech', breite: '1055', schubladen: 'fs100', schubladenanzahl: 2 } } });
const back = nr.status === 200 ? await gast(`/api/nummer/${encodeURIComponent(nr.data.nummer)}`) : { status: 0, data: {} };
check(back.status === 200 && back.data.productId === 'fs-serie' && back.data.values.schubladen === 'fs100', `Konfigurationscode ${nr.data.nummer || '–'} registriert und wieder geöffnet`);
check((await gast('/api/auth/kunde', { method: 'POST', body: { kundennummer: '100234', passwort: 'falsch' }, skp: false })).status === 403, 'Schreibzugriff ohne Schutz-Header abgelehnt (CSRF)');

console.log('\nKunde');
const k = demo.kunden[0];
check((await kunde('/api/auth/kunde', { method: 'POST', body: { kundennummer: k.kundennummer, passwort: 'falsch-falsch' } })).status === 401, 'Falsches Passwort abgelehnt');
const login = await kunde('/api/auth/kunde', { method: 'POST', body: { kundennummer: k.kundennummer, passwort: k.passwort } });
check(login.status === 200, `Anmeldung mit Kundennummer ${k.kundennummer}`);
const pk = await kunde('/api/produkt/fs-serie');
check(Math.abs(pk.data.discount - (k.rabatt || 0) / 100) < 1e-9, `Kundenrabatt ${k.rabatt} % wird geliefert`);
const values = { modell: 'werkstatt', tiefe: '520', hoehe: '1950', breite: '1055', front: 'vollblech', farbe: '111', zusatzboeden: 2 };
const sv = await kunde('/api/meine/konfigurationen', { method: 'POST', body: { productId: 'fs-serie', values, title: 'Gesamttest Werkstattschrank', quantity: 2 } });
check(sv.status === 200 && sv.data.item.status === 'entwurf', `Konfiguration gespeichert: ${sv.data.item && sv.data.item.id}`);
const id = sv.data.item.id;
check(!!sv.data.item.nummer && (checkEndNumber(sv.data.item.nummer) || /^\d+$/.test(sv.data.item.nummer)), `Endproduktnummer ${sv.data.item.nummer} gültig`);
const sub = await kunde(`/api/meine/konfigurationen/${id}/uebermitteln`, { method: 'POST', body: { kommentar: 'Bitte Lieferung KW 12' } });
check(sub.status === 200 && sub.data.item.status === 'uebermittelt', 'Übermittelt');
check((await kunde(`/api/meine/konfigurationen/${id}`, { method: 'DELETE' })).status === 409, 'Übermittelte Konfiguration nicht löschbar');
check([401, 403].includes((await kunde('/api/intern/uebersicht')).status), 'Kunde hat keinen Zugriff auf den Mitarbeiterbereich');

console.log('\nMitarbeiter');
const m = demo.mitarbeiter.find(x => x.rolle === 'admin');
check((await ma('/api/auth/mitarbeiter', { method: 'POST', body: { benutzer: m.benutzer, passwort: m.passwort } })).status === 200, 'Anmeldung Verwaltung');
const list = await ma('/api/intern/konfigurationen?status=uebermittelt');
check(list.data.items.some(x => x.id === id), 'Neuer Vorgang erscheint unter „übermittelt“');
const me = (await ma('/api/auth/ich')).data.user;
const put = await ma(`/api/intern/konfigurationen/${id}`, { method: 'PUT', body: { bearbeiterId: me.id, status: 'in_bearbeitung' } });
check(put.data.item.status === 'in_bearbeitung', 'Zugewiesen und „in Bearbeitung“');
const rf = await ma(`/api/intern/konfigurationen/${id}/nachricht`, { method: 'POST', body: { text: 'Benötigen Sie Sockelblenden?', rueckfrage: true } });
check(rf.data.item.status === 'rueckfrage', 'Rückfrage gestellt');
await ma(`/api/intern/konfigurationen/${id}/nachricht`, { method: 'POST', body: { text: 'Interne Notiz – Kunde sieht das nicht', intern: true } });
const kv = await kunde(`/api/meine/konfigurationen/${id}`);
check(kv.data.item.status === 'rueckfrage', 'Kunde sieht Status „Rückfrage“');
check(!JSON.stringify(kv.data).includes('Interne Notiz'), 'Interne Notiz bleibt intern');
await kunde(`/api/meine/konfigurationen/${id}/nachricht`, { method: 'POST', body: { text: 'Nein, danke.' } });
await kunde(`/api/meine/konfigurationen/${id}/uebermitteln`, { method: 'POST', body: {} });
const st = await ma(`/api/intern/konfigurationen/${id}`, { method: 'PUT', body: { status: 'angebot', statusText: 'Angebot 4711 versendet' } });
check(st.data.item.status === 'angebot', 'Status „Angebot erstellt“');

console.log('\nExporte');
for (const [fmt, test] of [['json', r => r.data.vorgang && r.data.stueckliste.length > 0], ['csv', r => r.data.toString('utf8').includes('Material')], ['xlsx', r => r.data[0] === 0x50 && r.data[1] === 0x4B], ['idoc', r => r.data.toString('utf8').includes('<E1CUCFG')]]) {
  const r = await ma(`/api/konfigurationen/${id}/export?format=${fmt}`);
  check(r.status === 200 && test(r), `Export ${fmt.toUpperCase()}`);
}
const kx = await kunde(`/api/konfigurationen/${id}/export?format=json`);
check(kx.status === 200, 'Kunde kann eigene Konfiguration exportieren');
check((await gast(`/api/konfigurationen/${id}/export?format=json`)).status !== 200, 'Fremde können nicht exportieren');

console.log('\nProduktpflege');
const pr = await ma('/api/intern/produkte/ms-betrieb');
check(pr.status === 200 && Array.isArray(pr.data.issues), `Produkt-Editor lädt (${pr.data.issues.length} Hinweise)`);
const pf = await ma('/api/intern/produkte/lochblech/freigeben', { method: 'POST', body: { notiz: 'Test' } });
check(pf.status >= 400, 'Freigabe mit Fehlern wird verhindert');
const vorlagen = await gast('/vorlagen/Beispiel_Preisliste_2027.csv');
check(vorlagen.status === 200, 'Beispieldateien für den Import abrufbar');
const an = await ma('/api/intern/import/analyse?name=preise.csv', { method: 'POST', raw: vorlagen.data, headers: { 'Content-Type': 'application/octet-stream' } });
check(an.status === 200 && an.data.analysis.columns.some(c => c.role === 'material') && an.data.analysis.columns.some(c => c.role === 'price'), 'SAP-Preisliste: Spalten erkannt');

console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`);
process.exit(bad ? 1 : 0);
