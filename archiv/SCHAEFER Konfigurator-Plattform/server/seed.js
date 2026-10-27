/* Erstbefüllung bei leerer Datenbank: Produkte aus data/seed/products, Mitarbeiterkonten und Demo-Kunden.
   Zugangsdaten der Demo stehen in data/seed/demo-zugaenge.json (vor dem Produktivbetrieb ändern bzw. löschen!). */
import fs from 'node:fs';
import path from 'node:path';
import { q, now, tx, setSetting, getSetting } from './lib/db.js';
import { hashPassword } from './lib/auth.js';
import { saveConfiguration, changeStatus, addEvent, publishProduct } from './lib/services.js';

export async function seedIfEmpty({ root, dataDir }) {
  const seedDir = path.join(root, 'data', 'seed');
  const hasProducts = q.get('SELECT COUNT(*) n FROM products').n > 0;
  if (!hasProducts) seedProducts(seedDir);
  if (q.get('SELECT COUNT(*) n FROM users').n === 0) seedPeople(seedDir);
  if (!getSetting('company')) setSetting('company', { name: 'SCHÄFER Ausstattungssysteme GmbH', marke: 'SCHÄFER Betriebseinrichtungen', strasse: 'Industriestr. 41', ort: '57518 Betzdorf', telefon: '+49 2741 283-770', email: 'vertrieb@schaefer-betriebseinrichtungen.de', web: 'https://www.schaefer-betriebseinrichtungen.com' });
  if (!getSetting('families')) setSetting('families', [
    { id: 'betrieb', name: 'Betriebseinrichtung', text: 'Arbeitsplätze, Werkstatt-, Material- und Gefahrstoffschränke, Spinde' },
    { id: 'buero', name: 'Büroeinrichtung', text: 'Büroschränke, Regale, Container und Registratur' },
    { id: 'it', name: 'IT-Infrastruktur', text: 'Server- und Netzwerkschränke von SCHÄFER IT-Systems' },
    { id: 'blech', name: 'Lochbleche', text: 'Perforierte Bleche nach Maß (SCHÄFER Lochbleche)' },
  ]);
  if (!getSetting('sap')) setSetting('sap', { sender: 'SKPLATTFORM', receiver: 'SAPERP', docType: 'ORDERS05', mesType: 'ORDERS', hinweis: 'Partnervereinbarung (WE20) und Port mit der SAP-Basis abstimmen.' });
}

function seedProducts(seedDir) {
  const dir = path.join(seedDir, 'products');
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  for (const f of files) {
    const def = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const seedStatus = def._seedStatus || 'live'; delete def._seedStatus;
    const sort = def._sort || 100; delete def._sort;
    q.run("INSERT INTO products(id, name, family, sort, status, draft, draft_updated_at, draft_updated_by, created_at, created_by) VALUES(?,?,?,?,'entwurf',?,?,?,?,?)", def.id, def.name, def.family || 'betrieb', sort, JSON.stringify(def), now(), 'Erstbefüllung', now(), 'Erstbefüllung');
    if (seedStatus === 'live') {
      try { publishProduct(def.id, { username: 'system', name: 'Erstbefüllung' }, 'Erstversion aus Katalogdaten'); }
      catch (e) { console.warn(`Produkt ${def.id} bleibt Entwurf:`, e.message, (e.details && e.details.issues || []).filter(i => i.level === 'fehler').slice(0, 5).map(i => i.message)); }
    }
  }
}

/* Katalogabgleich: Produktdefinitionen aus data/seed/products (z. B. nach einem neuen Shop-Abruf oder verbesserten
   3D-Baukästen) werden beim Start als neue Produktversion freigegeben – aber nur, solange niemand im Mitarbeiterbereich
   das Produkt selbst bearbeitet hat. Neue Produkte werden angelegt. Kunden, Vorgänge und Preislisten bleiben unberührt. */
const SYSTEM_NAMES = new Set(['Erstbefüllung', 'Katalogabgleich', 'System', 'system']);
export function syncSeedProducts({ root }) {
  const dir = path.join(root, 'data', 'seed', 'products');
  if (!fs.existsSync(dir)) return { neu: 0, aktualisiert: 0, uebersprungen: [] };
  const norm = d => { const c = { ...d }; delete c._sort; delete c._seedStatus; delete c._draft; delete c._version; delete c._publishedAt; return JSON.stringify(c); };
  const res = { neu: 0, aktualisiert: 0, uebersprungen: [] };
  const actor = { username: 'system', name: 'Katalogabgleich' };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    const def = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const seedStatus = def._seedStatus || 'live', sort = def._sort || 100;
    const p = q.get('SELECT * FROM products WHERE id = ?', def.id);
    if (!p) {
      const d = { ...def }; delete d._seedStatus; delete d._sort;
      q.run("INSERT INTO products(id, name, family, sort, status, draft, draft_updated_at, draft_updated_by, created_at, created_by) VALUES(?,?,?,?,'entwurf',?,?,?,?,?)", d.id, d.name, d.family || 'betrieb', sort, JSON.stringify(d), now(), 'Katalogabgleich', now(), 'Katalogabgleich');
      if (seedStatus === 'live') { try { publishProduct(d.id, actor, 'Neu aus Katalogdaten'); } catch (e) { console.warn(`Produkt ${d.id} bleibt Entwurf:`, e.message); } }
      res.neu++; continue;
    }
    if (p.draft && !SYSTEM_NAMES.has(p.draft_updated_by || '')) { res.uebersprungen.push(`${def.id} (Entwurf von ${p.draft_updated_by})`); continue; }
    const last = q.get('SELECT * FROM product_versions WHERE product_id = ? ORDER BY version DESC LIMIT 1', def.id);
    if (last && !SYSTEM_NAMES.has(last.published_by || '')) { res.uebersprungen.push(`${def.id} (freigegeben von ${last.published_by})`); continue; }
    if (last && norm(JSON.parse(last.definition)) === norm(def)) continue;
    const d = { ...def }; delete d._seedStatus; delete d._sort;
    q.run('UPDATE products SET draft = ?, draft_updated_at = ?, draft_updated_by = ?, sort = ? WHERE id = ?', JSON.stringify(d), now(), 'Katalogabgleich', sort, def.id);
    if (seedStatus === 'live' || p.status === 'live') { try { publishProduct(def.id, actor, 'Aktualisiert aus Katalogdaten'); res.aktualisiert++; } catch (e) { console.warn(`Katalogabgleich ${def.id}:`, e.message); } }
  }
  if (res.neu || res.aktualisiert) console.log(`Katalogabgleich: ${res.neu} neu, ${res.aktualisiert} aktualisiert${res.uebersprungen.length ? `, unverändert gelassen (im Mitarbeiterbereich bearbeitet): ${res.uebersprungen.join(', ')}` : ''}`);
  return res;
}

function seedPeople(seedDir) {
  const file = path.join(seedDir, 'demo-zugaenge.json');
  const z = JSON.parse(fs.readFileSync(file, 'utf8'));
  tx(() => {
    for (const u of z.mitarbeiter) q.run('INSERT INTO users(username, name, email, role, pw, must_change, active, created_at) VALUES(?,?,?,?,?,0,1,?)', u.benutzer, u.name, u.email || '', u.rolle, hashPassword(u.passwort), now());
    for (const c of z.kunden) q.run('INSERT INTO customers(kundennummer, firma, ansprechpartner, email, telefon, strasse, plz, ort, land, rabatt, preisgruppe, notiz, betreuer_id, pw, must_change, active, created_at, created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,1,?,?)',
      c.kundennummer, c.firma, c.ansprechpartner, c.email, c.telefon, c.strasse, c.plz, c.ort, 'DE', c.rabatt || 0, c.preisgruppe || '', c.notiz || '', 2, hashPassword(c.passwort), now(), 'Erstbefüllung');
  });
  // Beispielvorgänge, damit der Mitarbeiterbereich nicht leer ist
  const vertrieb = q.get("SELECT * FROM users WHERE role = 'vertrieb' LIMIT 1");
  const staff = vertrieb ? { kind: 'mitarbeiter', id: vertrieb.id, name: vertrieb.name, username: vertrieb.username } : null;
  for (const ex of z.beispielvorgaenge || []) {
    const cust = ex.kunde ? q.get('SELECT * FROM customers WHERE kundennummer = ?', ex.kunde) : null;
    if (!q.get("SELECT id FROM products WHERE id = ? AND status = 'live'", ex.produkt)) continue;
    const actor = cust ? { kind: 'kunde', id: cust.id, firma: cust.firma, name: cust.ansprechpartner } : { kind: 'gast', id: null, name: (ex.kontakt || {}).name };
    try {
      let c = saveConfiguration({ customer: cust ? { id: cust.id, rabatt: cust.rabatt } : null, productId: ex.produkt, values: ex.werte, title: ex.titel, quantity: ex.menge, kommentar: ex.kommentar, status: ex.kunde ? 'entwurf' : 'uebermittelt', source: ex.kunde ? 'konfigurator' : 'gast', kontakt: ex.kontakt, actor });
      for (const st of ex.verlauf || []) {
        if (st.status) c = changeStatus(c, st.status, st.von === 'kunde' ? actor : staff, st.text || '');
        if (st.nachricht) addEvent(c.id, st.von === 'kunde' ? actor : staff, 'nachricht', { text: st.nachricht });
        if (st.notiz) addEvent(c.id, staff, 'notiz', { text: st.notiz, public: false });
      }
      if (ex.bearbeiter && staff) q.run('UPDATE configurations SET bearbeiter_id = ? WHERE id = ?', staff.id, c.id);
    } catch (e) { console.warn('Beispielvorgang übersprungen:', ex.titel, e.message); }
  }
}
