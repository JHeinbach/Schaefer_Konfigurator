/* =====================================================================
   Grundriss-Austausch für externe KI und Dateiimport
   Inhalt: versionierter Millimeter-Vertrag, strenge Prüfung, kopierbarer Prompt.
   Es wird ausschließlich JSON gelesen; Code wird niemals ausgeführt.
   ===================================================================== */
import { raumGeometrie, imPolygon, oeffnungenGeometrie } from './raumplan.js';

export const GRUNDRISS_BEISPIEL = {
  format: 'schaefer-grundriss', version: 1, einheit: 'mm',
  plan: { papier: 'A3', ausrichtung: 'quer', massstab: 100 },
  raum: { name: 'Raum 1', hoehe: 3000, wandstaerke: 240,
    punkte: [{ x: 0, y: 0 }, { x: 8000, y: 0 }, { x: 8000, y: 6000 }, { x: 0, y: 6000 }],
    oeffnungen: [
      { id: 't1', art: 'tuer', wand: 2, pos: 2000, breite: 1000, hoehe: 2100, anschlag: 'links', richtung: 'innen', bruestung: 0 },
      { id: 'f1', art: 'fenster', wand: 0, pos: 4000, breite: 1600, hoehe: 1200, bruestung: 900 },
    ],
    pfeiler: [{ id: 'p1', form: 'rechteck', x: 4000, y: 3000, b: 400, t: 600, rot: 0 }],
  },
  hinweise: ['Beispielwerte durch abgelesene Maße ersetzen.'],
};
const text = (v, n = 300) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
const fail = m => { throw new Error(m); };
const num = (v, name, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fail(`${name}: Zahl zwischen ${min} und ${max} erforderlich.`);
const array = (v, name, min, max) => Array.isArray(v) && v.length >= min && v.length <= max ? v : fail(`${name}: ${min} bis ${max} Einträge erforderlich.`);
const choice = (v, name, list, fallback) => v == null && fallback != null ? fallback : list.includes(v) ? v : fail(`${name}: erlaubt sind ${list.join(', ')}.`);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
function schneiden(a, b, c, d) {
  const on = (a, b, p) => Math.abs(cross(a, b, p)) < 0.01 && p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0 || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
}
export function grundrissLesen(input) {
  let d = input;
  if (typeof input === 'string') {
    if (input.length > 1_000_000) fail('Die Grundrissdatei ist zu groß (höchstens 1 MB).');
    const s = input.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, '$1');
    try { d = JSON.parse(s); } catch { fail('Kein gültiges JSON. Bitte nur den JSON-Block der KI einfügen.'); }
  }
  if (d?.format !== 'schaefer-grundriss' || d.version !== 1 || d.einheit !== 'mm') fail('Erwartet: schaefer-grundriss, Version 1, Einheit mm. Bitte den angebotenen KI-Prompt verwenden.');
  const r = d.raum || {}, ids = new Set();
  const id = (v, prefix, i) => { const k = text(v || prefix + (i + 1), 40); if (!/^[\w-]+$/.test(k) || ids.has(k)) fail('Öffnungen und Pfeiler brauchen eindeutige IDs aus Buchstaben, Ziffern und Bindestrichen.'); ids.add(k); return k; };
  const raum = { name: text(r.name, 80) || 'Raum', hoehe: num(r.hoehe, 'Raumhöhe', 2000, 10000), wandstaerke: num(r.wandstaerke, 'Wandstärke', 50, 1000),
    punkte: array(r.punkte, 'Ecken', 3, 300).map((p, i) => ({ x: num(p.x, `Ecke ${i + 1}, x`, -1e6, 1e6), y: num(p.y, `Ecke ${i + 1}, y`, -1e6, 1e6), ...(p.b == null ? {} : { b: num(p.b, 'Bogenstich', -100000, 100000) }) })), pfeiler: [], oeffnungen: [] };
  for (let i = 0; i < raum.punkte.length; i++) { const a = raum.punkte[i], b = raum.punkte[(i + 1) % raum.punkte.length]; if (Math.hypot(a.x - b.x, a.y - b.y) < 1) fail('Doppelte Ecken oder eine Wand ohne Länge. Die erste Ecke am Ende nicht wiederholen.'); }
  const geo = raumGeometrie(raum), poly = geo.umriss;
  if(poly.length>4000)fail('Der Umriss ist zu komplex. Bitte die Kontur mit weniger Bogenabschnitten beschreiben.');
  if (!(geo.flaeche >= 10000)) fail('Der Raum hat keine ausreichende Fläche.');
  for (let i = 0; i < poly.length; i++) for (let j = i + 2; j < poly.length; j++) {
    if (i === 0 && j === poly.length - 1) continue;
    if (schneiden(poly[i], poly[(i + 1) % poly.length], poly[j], poly[(j + 1) % poly.length])) fail('Der Raumumriss überschneidet oder berührt sich selbst. Bitte die Reihenfolge der Ecken prüfen.');
  }
  raum.oeffnungen = array(r.oeffnungen || [], 'Öffnungen', 0, 100).map((o, i) => {
    const art = choice(o.art, 'Öffnungsart', ['tuer', 'fenster', 'durchgang']), wand = num(o.wand, 'Wandnummer (ab 0)', 0, raum.punkte.length - 1);
    if (!Number.isInteger(wand)) fail('Die Wandnummer muss eine ganze Zahl sein.');
    const breite = num(o.breite, 'Öffnungsbreite', 100, 20000), pos = num(o.pos, 'Öffnungsmitte', 0, 1e6);
    if (pos < breite / 2 || pos + breite / 2 > geo.wande[wand].laenge + 1) fail(`Öffnung ${i + 1} passt nicht in Wand ${wand + 1}. Position bezeichnet die Mitte ab Wandanfang.`);
    const hoehe = num(o.hoehe, 'Öffnungshöhe', 100, raum.hoehe), bruestung = num(o.bruestung ?? 0, 'Brüstungshöhe', 0, raum.hoehe);
    if (hoehe + bruestung > raum.hoehe) fail(`Öffnung ${i + 1} liegt oberhalb der Raumhöhe.`);
    return { id: id(o.id, 'o', i), art, wand, pos, breite, hoehe, bruestung, anschlag: choice(o.anschlag, 'Anschlag', ['links', 'rechts'], 'links'), richtung: choice(o.richtung, 'Öffnungsrichtung', ['innen', 'aussen'], 'innen') };
  });
  for (const [i, a] of raum.oeffnungen.entries()) for (const b of raum.oeffnungen.slice(i + 1)) if (a.wand === b.wand && Math.abs(a.pos - b.pos) < (a.breite + b.breite) / 2 && a.bruestung < b.bruestung + b.hoehe && b.bruestung < a.bruestung + a.hoehe) fail('Zwei Öffnungen überschneiden sich.');
  raum.pfeiler = array(r.pfeiler || [], 'Pfeiler', 0, 100).map((p, i) => ({ id: id(p.id, 'p', i), form: choice(p.form, 'Pfeilerform', ['rechteck', 'rund']), x: num(p.x, 'Pfeilermitte x', -1e6, 1e6), y: num(p.y, 'Pfeilermitte y', -1e6, 1e6), b: num(p.b, 'Pfeilerbreite', 50, 5000), t: num(p.t ?? p.b, 'Pfeilertiefe', 50, 5000), rot: num(p.rot ?? 0, 'Pfeilerdrehung', -360, 360) }));
  const plan = d.plan || {};
  for(const p of raum.pfeiler){if(!imPolygon(p,poly))fail('Ein Pfeiler liegt außerhalb der Raumkontur. Bitte Koordinaten prüfen.');if(p.form==='rund'&&p.b!==p.t)fail('Runde Pfeiler brauchen denselben Durchmesser für b und t.');}
  raum.plan = { papier: choice(plan.papier, 'Papierformat', ['A4', 'A3', 'A2', 'A1', 'A0'], 'A4'), ausrichtung: choice(plan.ausrichtung, 'Seitenausrichtung', ['hoch', 'quer'], 'quer'), massstab: num(plan.massstab ?? 100, 'Maßstabsnenner', 1, 10000) };
  raum.hinweise = array(d.hinweise || [], 'Hinweise', 0, 50).map(h => text(h));
  oeffnungenGeometrie(raum, geo); // derselbe Vertrag wie die Zeichenansichten
  return raum;
}
export function grundrissPrompt() {
  return `Übertrage den beigefügten Grundriss in das JSON-Format des SCHÄFER Raumplaners. Antworte ausschließlich mit einem JSON-Objekt, ohne Programmcode oder Erläuterungen außerhalb von hinweise.
Lies gedruckte Maße vor der Bildskalierung. Alle Koordinaten und Maße sind reale Millimeter, keine Pixel. Nutze Innenmaße. x zeigt nach rechts, y nach unten. Beginne oben links und gehe entlang des Raumumrisses; die letzte Ecke schließt zur ersten, ohne Wiederholung. Wand 0 verbindet Ecke 0 und 1. Schräge Wände, Nischen und L/U-Formen über ihre tatsächlichen Eckpunkte abbilden. Optionales b an einer Ecke ist der Bogenstich der folgenden Wand in mm (positiv nach außen).
Öffnungen: art=tuer|fenster|durchgang, wand=Index ab 0, pos=Mitte entlang der Wand ab ihrem Anfang, breite=lichte Breite, hoehe=lichte Höhe, bruestung=Höhe über Fertigfußboden. Bei Türen zusätzlich anschlag=links|rechts bezogen auf den Verlauf vom Wandanfang zum Wandende und richtung=innen|aussen. Fenster nicht als Türen interpretieren. Öffnungen müssen in ihre Wand passen und dürfen sich nicht überschneiden.
Pfeiler: Mittelpunkt x/y, b/t in mm, form=rechteck|rund, rot=Grad im Uhrzeigersinn; bei rund b=t=Durchmesser. Raumhöhe und Wandstärke angeben. plan beschreibt das Papierformat und den Nenner des Druckmaßstabs, nicht die Raumabmessungen.
Keine Produkte aufstellen und keine Maße erfinden. Bei fehlendem Maßstab oder nicht eindeutig erkennbarer Raumgeometrie zuerst konkrete Rückfragen stellen. Bei sonstigen unbekannten Maßen vor der Ausgabe nachfragen; nur ausdrücklich bestätigte Annahmen verwenden und unter hinweise auflisten. Grenzen: 3–300 Ecken, je höchstens 100 Öffnungen/Pfeiler, Raumhöhe 2000–10000 mm. Prüfe Einheiten, Wandlängen, geschlossenes überschneidungsfreies Polygon, Tür-/Fensterpositionen und Seitenverhältnis gegen den Plan.
Dies ist nur ein Formatbeispiel; ersetze sämtliche Beispielwerte durch den beigefügten Plan:
${JSON.stringify(GRUNDRISS_BEISPIEL, null, 2)}`;
}
