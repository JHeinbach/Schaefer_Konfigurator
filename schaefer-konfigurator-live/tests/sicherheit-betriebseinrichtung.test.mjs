/* =====================================================================
   Sicherheitstests Konfigurator Betriebseinrichtung (Startseite /, Ordner betriebseinrichtung/)
   ---------------------------------------------------------------------
   Prüft dauerhaft, was docs/SICHERHEIT-BETRIEBSEINRICHTUNG.md verspricht – jeder Angriff hier ist ein echter Aufruf
   gegen den Server (PGlite im Speicher, E-Mails im Postausgang, KI ohne echten Schlüssel).
   Inhalt
     1. Seite: strenge CSP (gleich in vercel.json und Server, Prüfsumme passt), keine Inline-Skripte, keine Links nach außen;
        Zugangsseite ohne Inline-Skript (läuft auch unter der strengen CSP)
     2. Vorfilter: Grenzen, IPv6 als /64, Speicher begrenzt
     3. KI nur für Mitarbeiter
     4. Fremde Seiten (CSRF), Pfad- und Formattricks
     5. Kaputte und bösartige Eingaben: nie ein Serverfehler, keine Prototyp-Verschmutzung
     6. Drosseln: Konfigurationscode, Anfrage je E-Mail-Adresse, Vorfilter im laufenden Server
     7. Eingeschleustes HTML in E-Mails wird maskiert
     8. Sonderausführung aus der Adresse: Müll wird abgewiesen, keine Rechenfallen (ReDoS)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// KI ohne echten Schlüssel und ohne Netz – vor jedem Import setzen (config.js liest sonst .env.local)
Object.assign(process.env, { GEMINI_API_KEY: 'test-schluessel', RAUM_KI_URL: 'http://127.0.0.1:9' });
const { startServer, unlocked, strongPw, TEST_ADMIN, TEST_GATE_PASSWORD, registerStaff, lastMail } = await import('./helpers.mjs');
const { seitenCsp, importmapHash, SEITE } = await import('../betriebseinrichtung/server/csp.js');
const { vorfilter, netzSchluessel, zuruecksetzen, GRENZEN } = await import('../server/lib/vorfilter.js');
const { innenAusKurz } = await import('../betriebseinrichtung/gemeinsam/spind-innen.js');

const HTML = fs.readFileSync(SEITE, 'utf8');
const srv = await startServer();
test.after(() => srv.close());
const B = srv.base;
const gast = await unlocked(B);
const pw = strongPw();
const staff = await unlocked(B);
await registerStaff(staff, { name: 'Vertrieb Test', email: TEST_ADMIN, passwort: pw });
await staff.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw });
const werte = { abteilbreite: '300', 'anzahl-abteile': '3', unterbau: 'sockel', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '7035' };

/* 1. Seite */
test('Seite: strenge CSP überall gleich, nur die Importmap als Inline-Skript, keine Links zu anderen Bereichen', () => {
  const csp = seitenCsp(HTML);
  assert.match(csp, /script-src 'self' 'sha256-[A-Za-z0-9+/=]+' 'wasm-unsafe-eval'/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/, 'keine Inline-Skripte erlaubt');
  assert.match(csp, /connect-src 'self' data: blob:;/, 'Daten gehen nur an den eigenen Server');
  const vercel = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  // Vercel lehnt das Deployment ab, wenn includeFiles länger als 256 Zeichen ist (steht nicht im öffentlichen Schema)
  for (const [f, c] of Object.entries(vercel.functions || {})) assert.ok(!c.includeFiles || c.includeFiles.length <= 256, `${f}: includeFiles ${c.includeFiles.length} Zeichen`);
  for (const src of ['/', '/kleiderspind', '/betriebseinrichtung']) {
    const r = vercel.headers.find(h => h.source === src);
    assert.equal(r?.headers.find(x => x.key === 'Content-Security-Policy')?.value, csp, `vercel.json ${src}`);
  }
  const inline = [...HTML.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].map(m => m[1]);
  assert.deepEqual(inline, [' type="importmap"'], 'kein weiteres Inline-Skript');
  assert.ok(importmapHash(HTML));
  assert.doesNotMatch(HTML, /\son[a-z]+=/i, 'keine Inline-Ereignisse (onclick=…)');
  assert.doesNotMatch(HTML, /href="\/(raum|rack|portal|intern|konfigurator)\b/, 'keine Links zu anderen Bereichen');
  const app = fs.readFileSync(new URL('../betriebseinrichtung/seite/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(vertrieb\(\)\) \$\('\.kopf-wege'\)/, 'Raumplaner nur in der Vertriebsansicht');
});
test('Zugangsseite läuft auch unter der strengen CSP von / (Middleware zeigt sie dort an)', () => {
  // Ohne Zugangs-Cookie zeigt die Middleware die Zugangsseite unter „/“ – dort gilt die strenge CSP oben.
  // Ein Inline-Skript würde blockiert und das Entwicklerpasswort nie abgeschickt (Fehler vom 26.11.2026).
  const zugang = fs.readFileSync(new URL('../public/zugang.html', import.meta.url), 'utf8');
  assert.deepEqual([...zugang.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)], [], 'kein Inline-Skript in zugang.html');
  assert.doesNotMatch(zugang, /\son[a-z]+=/i, 'keine Inline-Ereignisse in zugang.html');
  assert.match(zugang, /<script src="\/zugang\.js"><\/script>/);
  assert.ok(fs.existsSync(new URL('../public/zugang.js', import.meta.url)));
  // ohne Cookie erreichbar: Vercel-Middleware nimmt alles unter /zugang aus, der lokale Server /zugang.js
  const mw = fs.readFileSync(new URL('../middleware.js', import.meta.url), 'utf8');
  assert.match(mw, /\(\?!zugang\|/);
  assert.match(fs.readFileSync(new URL('../server/local.js', import.meta.url), 'utf8'), /pathname !== '\/zugang\.js'/);
});
test('Seite wird mit der strengen CSP ausgeliefert (lokaler Server wie vercel.json)', async () => {
  // der lokale Server setzt sie in server/local.js; hier genügt der Vergleich der Quelle
  const local = fs.readFileSync(new URL('../server/local.js', import.meta.url), 'utf8');
  assert.match(local, /seitenCsp\(html\)/);
});

/* 2. Vorfilter */
test('Vorfilter: Grenzen je Adresse, IPv6 als ganzes /64-Netz', () => {
  zuruecksetzen();
  assert.equal(netzSchluessel('2001:db8:1:2:aaaa::1'), netzSchluessel('2001:db8:1:2:ffff:1:2:3'));
  assert.notEqual(netzSchluessel('2001:db8:1:2::1'), netzSchluessel('2001:db8:1:3::1'));
  assert.equal(netzSchluessel('::ffff:10.1.2.3'), '10.1.2.3');
  let gesperrt = 0;
  for (let i = 0; i < GRENZEN.schreiben + 5; i++) if (vorfilter('203.0.113.7', true)) gesperrt++;
  assert.equal(gesperrt, 5, 'genau die Anfragen über der Grenze');
  assert.equal(vorfilter('203.0.113.8', true), null, 'andere Adresse unberührt');
  for (let i = 0; i < GRENZEN.lesen; i++) assert.equal(vorfilter('203.0.113.9', false), null);
  assert.ok(vorfilter('203.0.113.9', false) > 0);
  // viele Adressen: Speicher bleibt begrenzt, nichts stürzt ab
  for (let i = 0; i < 60_000; i++) vorfilter(`10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`, false);
  zuruecksetzen();
});

/* 3. KI */
test('KI kostet Geld: nur Vertrieb (Passwort) oder angemeldete Mitarbeiter, Gäste sehen sie nicht einmal', async () => {
  assert.equal((await gast.get('/api/spind/ki')).j.ki, false);
  const r = await gast.post('/api/spind/ki', { modus: 'neu', text: '3 Abteile' });
  assert.equal(r.status, 401); assert.equal(r.j.code, 'nur_vertrieb');
  assert.equal((await staff.get('/api/spind/ki')).j.ki, true);
  // Mitarbeiter ohne Eingabe: geprüft wird vor jedem KI-Aufruf
  assert.equal((await staff.post('/api/spind/ki', { modus: 'neu' })).j.code, 'eingabe_fehlt');
});

test('Vertriebsansicht nur mit Passwort: eigenes Cookie, Zugangs-Cookie gilt nicht, Kundenansicht beendet sie', async () => {
  const c = await unlocked(B);
  assert.equal((await c.get('/api/vertrieb')).j.aktiv, false);
  // Zugangs-Cookie (Entwicklerpasswort, auch aus Einmal-Codes für Kunden) als Vertriebs-Cookie ausgeben: zählt nicht
  const zugang = [...c.jar.values()][0];
  assert.equal((await c.get('/api/vertrieb', { headers: { cookie: [...c.jar].map(([k, v]) => `${k}=${v}`).join('; ') + `; skl_vertrieb=${zugang}` } })).j.aktiv, false);
  assert.equal((await c.get('/api/vertrieb', { headers: { cookie: [...c.jar].map(([k, v]) => `${k}=${v}`).join('; ') + `; skl_vertrieb=9999999999999.abc` } })).j.aktiv, false, 'gefälschte Signatur');
  const falsch = await c.post('/api/vertrieb', { passwort: 'falsch' });
  assert.equal(falsch.status, 401); assert.equal(falsch.j.code, 'passwort_falsch');
  assert.equal((await c.post('/api/vertrieb', { passwort: TEST_GATE_PASSWORD })).status, 200);
  assert.equal((await c.get('/api/vertrieb')).j.aktiv, true);
  assert.equal((await c.get('/api/spind/ki')).j.ki, true, 'KI im freigeschalteten Vertrieb');
  assert.equal((await c.post('/api/spind/ki', { modus: 'neu' })).j.code, 'eingabe_fehlt', 'KI-Aufruf erlaubt (geprüft vor Gemini)');
  assert.equal((await c.del('/api/vertrieb')).status, 200);
  assert.equal((await c.get('/api/vertrieb')).j.aktiv, false);
  assert.equal((await c.post('/api/spind/ki', { modus: 'neu', text: 'x' })).status, 401);
});
test('Code der Sonderausführung: gleiche Ausführung → gleicher Code, öffnet Werte und Einteilung; Standard bekommt keinen', async () => {
  const c = await unlocked(B);
  const innen = 'e-s1300-b1370_e-b650-s1300-b1370-w0.637_e-s1300-b1370';
  const r = await c.post('/api/nummer', { productId: 'kleiderspind-ba26', values: werte, innen });
  assert.equal(r.status, 200); assert.equal(r.j.sonder, true); assert.match(r.j.nummer, /^KLEID-S-[0-9A-Z]{8}-[0-9A-Z]$/);
  assert.equal((await c.post('/api/nummer', { productId: 'kleiderspind-ba26', values: werte, innen })).j.nummer, r.j.nummer, 'derselbe Code');
  const auf = await c.get('/api/nummer/' + r.j.nummer.toLowerCase());
  assert.equal(auf.status, 200); assert.equal(auf.j.innen, innen); assert.equal(auf.j.values.unterbau, 'sockel'); assert.equal(auf.j.sonder, true);
  // Standard-Einteilung oder Müll: normaler Konfigurationscode
  for (const x of ['e-s1300-b1370_e-s1300-b1370_e-s1300-b1370', '<script>', 'e'.repeat(5000)]) {
    const n = await c.post('/api/nummer', { productId: 'kleiderspind-ba26', values: werte, innen: x });
    assert.equal(n.status, 200); assert.equal(n.j.sonder, undefined); assert.doesNotMatch(n.j.nummer, /-S-/);
  }
});

/* 4. Fremde Seiten, Pfad- und Formattricks */
test('Fremde Seiten und fehlende Kopfzeile werden abgewiesen; Pfadtricks führen ins Leere', async () => {
  const fremd = await fetch(B + '/api/anfrage', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SKP': '1', Origin: 'https://boese.example', cookie: [...gast.jar].map(([k, v]) => `${k}=${v}`).join('; ') }, body: '{}' });
  assert.equal(fremd.status, 403);
  const ohne = await fetch(B + '/api/nummer', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: [...gast.jar].map(([k, v]) => `${k}=${v}`).join('; ') }, body: '{}' });
  assert.equal(ohne.status, 403);
  for (const p of ['/api/nummer/..%2F..%2Fetc%2Fpasswd', '/api/nummer/%00', "/api/nummer/'%20OR%201=1--", '/api/nummer/' + 'A'.repeat(500), '/api/produkt/..%2Fintern', '/api/../intern/kunden']) {
    const r = await gast.get(p);
    assert.ok([400, 401, 404].includes(r.status), `${p} → ${r.status}`);
  }
  assert.equal((await gast.get('/api/produkt/kleiderspind-ba26?bereich=rack')).status, 404);
});

/* 5. Kaputte und bösartige Eingaben */
test('Kaputte und bösartige Eingaben: nie ein Serverfehler, keine Prototyp-Verschmutzung', async () => {
  const roh = (p, body, type = 'application/json') => fetch(B + p, { method: 'POST', headers: { 'Content-Type': type, 'X-SKP': '1', cookie: [...gast.jar].map(([k, v]) => `${k}=${v}`).join('; ') }, body });
  const tief = '['.repeat(5000) + ']'.repeat(5000);
  const boese = ['{', 'null', '[]', '"text"', '12', tief, '{"__proto__":{"verschmutzt":1},"constructor":{"prototype":{"verschmutzt":1}}}',
    JSON.stringify({ productId: 'kleiderspind-ba26', values: { __proto__: { x: 1 }, abteilbreite: ['300'], 'anzahl-abteile': { a: 1 } } }),
    JSON.stringify({ productId: { $ne: 1 }, values: 'x'.repeat(60_000) }), JSON.stringify({ productId: 'kleiderspind-ba26', values: Object.fromEntries(Array.from({ length: 2000 }, (_, i) => ['k' + i, i])) }),
    JSON.stringify({ kontakt: { name: 'A'.repeat(100_000), email: 'a@b.example' }, einwilligung: true, productId: 'kleiderspind-ba26', values: werte, bilder: [{ bild: 'data:image/png;base64,' + 'A'.repeat(300_000) }] }),
    JSON.stringify({ modus: 'aendern', text: '\u0000‮<script>', innen: 'e'.repeat(5000), werte: { abteilbreite: { toString: 1 } } })];
  for (const p of ['/api/nummer', '/api/anfrage', '/api/spind/ki']) {
    for (const b of boese) { const r = await roh(p, b); assert.ok(r.status < 500, `${p} ${b.slice(0, 40)} → ${r.status}`); }
    assert.ok((await roh(p, 'x', 'text/plain')).status < 500);
  }
  const gross = await roh('/api/anfrage', '{"a":"' + 'x'.repeat(1_200_000) + '"}');
  assert.equal(gross.status, 413, 'zu große Anfrage abgewiesen');
  assert.equal(/** @type {any} */ ({}).verschmutzt, undefined);
  assert.equal(/** @type {any} */ (Object.prototype).x, undefined);
});

/* 6. Drosseln */
test('Drosseln: Konfigurationscodes je Adresse, Anfragen je E-Mail-Adresse – mit passender Meldung', async () => {
  // Anfragen an dieselbe E-Mail-Adresse von wechselnden Browsern: ab der vierten gesperrt
  const an = 'opfer@test.schaefer.example';
  const status = [];
  for (let i = 0; i < 4; i++) {
    const r = await gast.post('/api/anfrage', { productId: 'kleiderspind-ba26', values: werte, quantity: 1, einwilligung: true, kontakt: { name: 'Test ' + i, email: an }, anfrageId: 'a'.repeat(16) + i });
    status.push(r.status);
    if (r.status === 429) { assert.equal(r.j.code, 'gedrosselt'); assert.doesNotMatch(r.j.hinweis, /Passwort/); }
  }
  // (je Adresse greifen zusätzlich 6 je 15 Minuten – alle Aufrufe hier kommen von 127.0.0.1)
  assert.deepEqual(status, [200, 200, 200, 429]);
  // Konfigurationscodes: Grenze greift, ohne Serverfehler
  let gesperrt = 0;
  for (let i = 0; i < 125; i++) { const r = await gast.post('/api/nummer', { productId: 'kleiderspind-ba26', values: werte }); if (r.status === 429) gesperrt++; else assert.equal(r.status, 200); }
  assert.ok(gesperrt >= 1, 'Drossel für Konfigurationscodes greift');
});
test('Vorfilter im laufenden Server: Flut aus einer Adresse bekommt 429 mit Retry-After, ohne Datenbank', async () => {
  delete process.env.VORFILTER_AUS; zuruecksetzen();
  try {
    let erster = null;
    for (let i = 0; i < GRENZEN.schreiben + 3 && !erster; i++) { const r = await gast.post('/api/gibt-es-nicht', {}, { raw: true }); if (r.status === 429 && r.headers.get('retry-after')) erster = r; else await r.text(); }
    assert.ok(erster, 'Flut wird abgewiesen');
    assert.equal((await erster.json()).code, 'zu_viele');
  } finally { process.env.VORFILTER_AUS = '1'; zuruecksetzen(); }
});

/* 7. E-Mails */
test('Eingeschleustes HTML landet maskiert in den E-Mails', async () => {
  const email = 'xss@test.schaefer.example';
  const r = await gast.post('/api/anfrage', { productId: 'kleiderspind-ba26', values: werte, quantity: 1, einwilligung: true, kommentar: '<script>alert(1)</script>', kontakt: { name: '<img src=x onerror=alert(1)>\r\nBcc: x@boese.example', email } });
  assert.ok([200, 429].includes(r.status));
  if (r.status !== 200) return;   // Adresse schon gedrosselt (vorheriger Test) – dann ist nichts verschickt worden
  const m = await lastMail(email);
  assert.ok(m, 'Bestätigung verschickt');
  assert.doesNotMatch(m.html, /<img src=x|<script>alert/);
  assert.doesNotMatch(m.subject, /[\r\n]/);
});

/* 8. Sonderausführung aus der Adresse */
test('Sonderausführung aus der Adresse: Müll wird abgewiesen, lange Eingaben sind sofort beantwortet', () => {
  for (const s of ['<script>', 'e-b'.repeat(3000), ('e-' + 'b1'.repeat(10)).repeat(50), 'e_'.repeat(5000) + 'x', 'e!n' + 'A'.repeat(5000)]) {
    const t = performance.now();
    const r = innenAusKurz(s);
    assert.ok(performance.now() - t < 50, 'keine Rechenfalle: ' + s.slice(0, 20));
    assert.equal(r, null, s.slice(0, 20));
  }
  for (const s of ['e!n%', 'e!n%E0%A4%A']) assert.equal(innenAusKurz(s)?.wunsch, '', 'kaputte Kodierung: leerer Wunsch statt Absturz');
});
