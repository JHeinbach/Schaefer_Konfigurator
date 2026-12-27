/* =====================================================================
   Grundriss des Kunden unterlegen: Bild (PNG, JPG, WebP, SVG) oder DXF laden, Maßstab setzen, Raumgröße daraus übernehmen
   ---------------------------------------------------------------------
   vorlageWaehlen() · vorlageAusDatei(datei) · <VorlageFelder raum /> für die Eigenschaften des Raums · <SkalaDialog /> nach zwei Punkten
   Bilder werden verkleinert, bis sie in ein Projekt passen (VORLAGE_MAX). Nichts verlässt den Browser.
   ===================================================================== */
import { VORLAGE_MAX, vorlageGroesse } from '../../kern/moduldaten/plan.js';
import { dateiWaehlen, Dialog, html, Knopf, Regler, Schalter, useState, ZahlFeld } from '../ui.js';
import { zahl } from '../format.js';
import { melden, raumJetzt, tun } from '../zustand.js';
import { dxfLesen } from './dxf.js';
import { aendern, einpassen, usePlan, werkzeugSetzen } from './stand.js';

export const ARTEN = '.png,.jpg,.jpeg,.webp,.svg,.dxf';

/* ---------- Datei lesen ---------- */
async function bildLesen(datei) {
  const url = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = url;
    await bild.decode();
    const [b0, h0] = [bild.naturalWidth || 2000, bild.naturalHeight || 1400];
    const svg = /svg/.test(datei.type) || /\.svg$/i.test(datei.name);
    for (let kante = svg ? 3200 : Math.min(3600, Math.max(b0, h0)); kante >= 500; kante *= 0.8) {
      const f = kante / Math.max(b0, h0);
      const c = document.createElement('canvas');
      [c.width, c.height] = [Math.round(b0 * f), Math.round(h0 * f)];
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bild, 0, 0, c.width, c.height);
      // Strichzeichnungen sind als PNG kleiner und schärfer, Fotos als JPEG
      const l = [c.toDataURL('image/png'), c.toDataURL('image/webp', 0.85), c.toDataURL('image/jpeg', 0.82)].filter(x => x.length < VORLAGE_MAX * 0.95);
      if (l.length) return { art: 'bild', bild: l.sort((x, y) => x.length - y.length)[0], breite: c.width, hoehe: c.height };
    }
    throw new Error('Das Bild ist zu groß.');
  } catch (e) {
    throw new Error(e.message === 'Das Bild ist zu groß.' ? e.message : 'Dieses Bild lässt sich nicht lesen.');
  } finally { URL.revokeObjectURL(url); }
}
export async function vorlageAusDatei(datei) {
  const raum = raumJetzt();
  if (!raum || !datei) return;
  try {
    const dxf = /\.dxf$/i.test(datei.name);
    if (/\.dwg$/i.test(datei.name)) throw new Error('DWG-Dateien lassen sich nicht lesen. Bitte im CAD-Programm als DXF ausgeben.');
    if (/\.pdf$/i.test(datei.name)) throw new Error('PDF lässt sich nicht unterlegen. Bitte als Bild (PNG) oder DXF ausgeben.');
    if (datei.size > 60e6) throw new Error('Die Datei ist zu groß.');
    const v = dxf ? { art: 'dxf', ...dxfLesen(new TextDecoder().decode(await datei.arrayBuffer())) } : await bildLesen(datei);
    if (dxf && vorlageGroesse(v) > VORLAGE_MAX) {
      // Die größten Ebenen weglassen (Möblierung, Schraffur), bis es passt
      const l = [...v.ebenen].sort((a, b) => a.d.length - b.d.length);
      while (l.length > 1 && vorlageGroesse({ ebenen: l }) > VORLAGE_MAX) l.pop();
      const weg = v.ebenen.filter(e => !l.includes(e)).map(e => e.name);
      v.ebenen = v.ebenen.filter(e => l.includes(e));
      melden(`Zu groß, ohne diese Ebenen geladen: ${weg.join(', ')}.`, { dauer: 9000 });
    }
    const sicher = dxf && v.sicher;
    // Ein Bild passt zuerst einmal in den Raum, bis der Maßstab gesetzt ist
    const mm = dxf ? 1 : Math.min(raum.breite / v.breite, raum.tiefe / v.hoehe);
    const vorher = raum.planvorlage;
    tun('plan.vorlage', { raum: raum.id, neu: { ...v, name: datei.name, mm, x: 0, z: 0, dreh: 0, deckkraft: dxf ? 0.9 : 0.6, sichtbar: true } });
    if (raumJetzt().planvorlage === vorher || !raumJetzt().planvorlage) return;
    if (sicher) {
      melden(`Grundriss geladen, ${zahl(v.breite / 1000, 1)} × ${zahl(v.hoehe / 1000, 1)} m.`, { knopf: { text: 'Raum anpassen', tun: raumAnVorlage } });
      einpassen(vorlageKasten(raumJetzt().planvorlage));
    } else {
      werkzeugSetzen('skala');
      melden('Jetzt den Maßstab setzen: zwei Punkte anklicken, deren Abstand Sie kennen, zum Beispiel eine Tür oder eine Wand.', { dauer: 9000 });
    }
  } catch (e) { melden(e.message, { art: 'fehler' }); }
}
export const vorlageWaehlen = async () => vorlageAusDatei(await dateiWaehlen(ARTEN));

/* ---------- Lage im Raum ---------- */
const dreher = v => { const w = (v.dreh || 0) * Math.PI / 180; return [Math.cos(w), Math.sin(w)]; };
/** Punkt der Vorlage → Raum */
export function ausVorlage(v, x, y) {
  const [c, s] = dreher(v);
  const [a, b] = [(x - v.breite / 2) * v.mm, (y - v.hoehe / 2) * v.mm];
  return { x: v.x + a * c + b * s, z: v.z - a * s + b * c };
}
/** Umrechteck der sichtbaren Linien im Raum (Bild: das ganze Bild) */
export function vorlageKasten(v) {
  const punkte = v.art === 'bild' ? [[0, 0], [v.breite, 0], [v.breite, v.hoehe], [0, v.hoehe]] : v.ebenen.filter(e => e.an).flatMap(e => [...e.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]));
  const k = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const [x, y] of punkte.length ? punkte : [[0, 0], [v.breite, v.hoehe]]) {
    const q = ausVorlage(v, x, y);
    k.x0 = Math.min(k.x0, q.x); k.x1 = Math.max(k.x1, q.x); k.z0 = Math.min(k.z0, q.z); k.z1 = Math.max(k.z1, q.z);
  }
  return k;
}
const ecken = new WeakMap();
/** Ecken der DXF-Linien zum Einrasten (Maßstab, Messen, Wände): nächster Punkt im Umkreis oder null */
export function vorlageFang(raum, x, z, tol) {
  const v = raum.planvorlage;
  if (v?.art !== 'dxf' || !v.sichtbar) return null;
  if (!ecken.has(v)) ecken.set(v, v.ebenen.filter(e => e.an).flatMap(e => [...e.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].slice(0, 40000).map(m => ausVorlage(v, Number(m[1]), Number(m[2])))));
  let best = null;
  let ab = tol;
  for (const q of ecken.get(v)) {
    const d = Math.abs(q.x - x) + Math.abs(q.z - z);
    if (d < ab) { ab = d; best = q; }
  }
  return best;
}
export function raumAnVorlage() {
  const raum = raumJetzt();
  if (!raum?.planvorlage) return;
  tun('plan.zuschneiden', { raum: raum.id, ...vorlageKasten(raum.planvorlage) });
  einpassen();
}

/* ---------- Oberfläche ---------- */
/** Nach zwei Punkten: wie weit sind sie wirklich auseinander? */
export function SkalaDialog({ a, b, zu }) {
  const raum = raumJetzt();
  const ist = Math.hypot(b.x - a.x, b.z - a.z);
  const [mm, setze] = useState(null);
  const geben = () => {
    const v = raumJetzt()?.planvorlage;
    if (!v || !mm) return;
    const f = mm / ist;
    tun('plan.vorlage', { raum: raum.id, werte: { mm: v.mm * f, x: a.x + (v.x - a.x) * f, z: a.z + (v.z - a.z) * f } });
    zu(true);
    einpassen(vorlageKasten(raumJetzt().planvorlage));
    melden('Maßstab gesetzt. Jetzt die Wände aufziehen, dann stimmt die Raumgröße.', { knopf: { text: 'Wände aufziehen', tun: () => werkzeugSetzen('zuschnitt') }, dauer: 9000 });
  };
  return html`<${Dialog} titel="Maßstab setzen" zu=${() => zu(null)} groesse="klein" onSenden=${geben} fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!mm}>Übernehmen</${Knopf}>`}>
    <${ZahlFeld} name="Abstand der zwei Punkte" quer=${false} wert=${mm} leer platzhalter="z. B. 1010 oder 5,4 m" einheit="mm" min=${10} max=${200000} onWert=${setze} hinweis="Je länger die Strecke, desto genauer der Maßstab." />
  </${Dialog}>`;
}
export function VorlageFelder({ raum }) {
  const v = raum.planvorlage;
  const werkzeug = usePlan(s => s.werkzeug);
  const [zieht, setzeZieht] = useState(null);
  const setze = (werte, o) => tun('plan.vorlage', { raum: raum.id, werte }, o);
  if (!v) return html`<div class="plan-vorlage-leer"><span class="leise">Bild oder DXF des Kunden unterlegen und darauf planen.</span><${Knopf} symbol="hochladen" onKlick=${vorlageWaehlen}>Grundriss laden</${Knopf}></div>`;
  const wahl = id => ({ an: werkzeug === id, onKlick: () => werkzeugSetzen(werkzeug === id ? 'wahl' : id) });
  return html`
    <${Schalter} name=${v.name} an=${v.sichtbar} onWert=${sichtbar => setze({ sichtbar })} />
    <${Regler} name="Deckkraft" wert=${zieht ?? Math.round(v.deckkraft * 100)} min=${10} max=${100} schritt=${5} anzeige=${x => `${x} %`} onWert=${x => { setzeZieht(null); setze({ deckkraft: x / 100 }, { zusammen: 'deckkraft' }); }} />
    <div class="spalten-2"><${Knopf} klein symbol="messen" ...${wahl('skala')}>Maßstab</${Knopf}><${Knopf} klein symbol="hand" ...${wahl('vorlage')}>Verschieben</${Knopf}>
      <${Knopf} klein symbol="drehen" onKlick=${() => setze({ dreh: (v.dreh + 90) % 360 })}>Drehen</${Knopf}><${Knopf} klein symbol="ausrichten" ...${wahl('zuschnitt')}>Wände</${Knopf}></div>
    <span class="feld-hinweis">Wände: Rechteck über den Raum im Plan ziehen, das wird die Raumgröße.</span>
    ${v.art === 'dxf' && html`<div class="plan-ebenen"><span class="feld-name">Ebenen</span>${v.ebenen.map(e => html`<label key=${e.name}><input type="checkbox" checked=${e.an} onChange=${x => tun('plan.vorlage', { raum: raum.id, ebene: e.name, an: x.currentTarget.checked })} /><span class="kuerzen">${e.name}</span></label>`)}</div>`}
    <div class="reihe"><${Knopf} klein art="still" symbol="hochladen" onKlick=${vorlageWaehlen}>Ersetzen</${Knopf}><${Knopf} klein art="still" gefahr symbol="papierkorb" onKlick=${() => { tun('plan.vorlage', { raum: raum.id, entfernen: true }); aendern({ werkzeug: 'wahl' }); }}>Entfernen</${Knopf}></div>`;
}
