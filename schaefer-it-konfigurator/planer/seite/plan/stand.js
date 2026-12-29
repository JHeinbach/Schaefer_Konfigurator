/* =====================================================================
   Stand des Grundriss-Editors, der nicht ins Projekt gehört: Werkzeug, Ausschnitt, Vorschau beim Ziehen
   ---------------------------------------------------------------------
   s                     aktueller Stand (nur lesen)          aendern(patch)   ändern und neu zeichnen
   usePlan(fn)           Auswahl daraus in einer Komponente   beiPlan(fn)      bei jeder Änderung → Abmelder
   kamera(raum)          { s: Bildpunkte je mm, px, pz: Ort der hinteren linken Raumecke im Bild }
   zuBild(raum, x, z), zuRaum(raum, px, py)                   zoomen, schieben, einpassen
   Der Ausschnitt hängt an der Raumecke: Wird der Raum größer, bleibt der Plan stehen.
   ===================================================================== */
import { useEffect, useReducer, useRef } from '../ui.js';
import { ansichtVon, beiAenderung, flachGleich, raumJetzt, z } from '../zustand.js';
import { EBENEN_VORGABE } from './zeichnung.js';

export const VORGABEN = { blick: 'plan', faerben: 'farbe', ebenen: EBENEN_VORGABE, fang: true, raster: 100, versteckt: [], reiter: 'bibliothek', teilung: 0.5, lineale: true };
export const ansicht = () => {
  const a = ansichtVon('plan', VORGABEN);
  return { ...a, ebenen: { ...EBENEN_VORGABE, ...a.ebenen } };
};

export const s = {
  werkzeug: 'wahl',
  breite: 0, // Zeichenfläche in Bildpunkten
  hoehe: 0,
  vorschau: null, // Raum beim Ziehen, noch nicht übernommen
  zieht: false,
  schwebt: null, // { art, id } unter dem Zeiger oder { wand } | { mass } | { griff }
  zeiger: null, // { x, z } im Raum
  linien: [], // Hilfslinien
  abstaende: [], // Maße beim Ziehen
  geister: [], // Umrisse, die noch nicht stehen: { x, z, breite, tiefe, dreh, farbe, text, schlecht }
  fuge: null, // Einfügestelle: { reihe, laengs }
  rahmen: null, // Auswahlrahmen oder Rechteck eines Werkzeugs
  messung: null, // { a, b, fertig }
  hinweis: '', // kurzer Text am Zeiger
  eingabe: null, // Maß im Plan eintippen: { x, z, wert, titel, tun }
};
const hoerer = new Set();
export const beiPlan = fn => { hoerer.add(fn); return () => hoerer.delete(fn); };
let kameraNr = 0;
export function aendern(patch) {
  let anders = false;
  for (const [k, v] of Object.entries(patch)) if (!Object.is(s[k], v)) { s[k] = v; anders = true; }
  if (anders) for (const f of [...hoerer]) f(s);
}
const melde = () => { kameraNr++; for (const f of [...hoerer]) f(s); };
export const kameraStand = () => kameraNr;
export function usePlan(fn) {
  const [, neu] = useReducer(x => x + 1, 0);
  const f = useRef(fn);
  const alt = useRef();
  f.current = fn;
  const wert = fn(s);
  if (!flachGleich(alt.current, wert)) alt.current = wert;
  useEffect(() => {
    const pruefen = () => { if (!flachGleich(alt.current, f.current(s))) neu(); };
    pruefen();
    return beiPlan(pruefen);
  }, []);
  return alt.current;
}
export const ruhe = { vorschau: null, zieht: false, linien: [], abstaende: [], geister: [], fuge: null, rahmen: null, hinweis: '' };
export const werkzeugSetzen = werkzeug => aendern({ ...ruhe, werkzeug, messung: null, eingabe: null, schwebt: null });

/* ---------- Ausschnitt ---------- */
export const LINEAL = 22;
const MIN = 0.004;
const MAX = 1.2;
const kameras = new Map();
export const raumGezeigt = () => s.vorschau || raumJetzt();
export function kamera(raum) {
  let k = kameras.get(raum.id);
  if (!k) {
    if (!s.breite) return { s: 0.05, px: 100, pz: 100 };
    k = { ...passend(raum, null), ganz: true };
    kameras.set(raum.id, k);
  }
  return k;
}
const rand = () => (ansicht().lineale ? LINEAL : 0);
/** Ausschnitt, der einen Kasten (ohne: den Raum mit seinen Außenmaßen) zeigt */
function passend(raum, kasten) {
  const k = kasten || { x0: -raum.breite / 2, x1: raum.breite / 2, z0: -raum.tiefe / 2, z1: raum.tiefe / 2 };
  const [l, o, r, u] = [rand() + 64, rand() + 84, 44, 74];
  const [b, h] = [Math.max(80, s.breite - l - r), Math.max(80, s.hoehe - o - u)];
  const m = Math.min(kasten ? 0.25 : MAX, MAX, Math.max(MIN, Math.min(b / (k.x1 - k.x0), h / (k.z1 - k.z0))));
  const [mx, mz] = [(k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2];
  return { s: m, px: l + b / 2 - (mx + raum.breite / 2) * m, pz: o + h / 2 - (mz + raum.tiefe / 2) * m };
}
export function einpassen(kasten = null) {
  const raum = raumGezeigt();
  if (!raum || !s.breite) return;
  kameras.set(raum.id, { ...passend(raum, kasten), ganz: !kasten });
  melde();
}
/** Fläche ist anders groß: Wer alles sah, sieht wieder alles */
export function neueGroesse(breite, hoehe) {
  if (s.breite === breite && s.hoehe === hoehe) return;
  s.breite = breite;
  s.hoehe = hoehe;
  const raum = raumGezeigt();
  if (raum && kameras.get(raum.id)?.ganz !== false) kameras.set(raum.id, { ...passend(raum, null), ganz: true });
  melde();
}
export function kameraSetzen(raum, patch) {
  kameras.set(raum.id, { ...kamera(raum), ganz: false, ...patch });
  melde();
}
export function schieben(dx, dy) {
  const raum = raumGezeigt();
  if (!raum) return;
  const k = kamera(raum);
  // Der Raum bleibt immer ein Stück sichtbar
  const px = Math.min(s.breite - 60, Math.max(60 - raum.breite * k.s, k.px + dx));
  const pz = Math.min(s.hoehe - 60, Math.max(60 - raum.tiefe * k.s, k.pz + dy));
  kameraSetzen(raum, { px, pz });
}
export function zoomen(faktor, x = s.breite / 2, y = s.hoehe / 2) {
  const raum = raumGezeigt();
  if (!raum) return;
  const k = kamera(raum);
  const neu = Math.min(MAX, Math.max(MIN, k.s * faktor));
  kameraSetzen(raum, { s: neu, px: x - (x - k.px) * neu / k.s, pz: y - (y - k.pz) * neu / k.s });
}
/** Ort des Raumnullpunkts im Bild */
export const nullpunkt = raum => {
  const k = kamera(raum);
  return { s: k.s, ox: k.px + raum.breite / 2 * k.s, oz: k.pz + raum.tiefe / 2 * k.s };
};
export const zuBild = (raum, x, zz) => { const n = nullpunkt(raum); return [n.ox + x * n.s, n.oz + zz * n.s]; };
export const zuRaum = (raum, px, py) => { const n = nullpunkt(raum); return { x: (px - n.ox) / n.s, z: (py - n.oz) / n.s }; };

/** Links oder hinten ist eine Wand gerückt: Inhalt bleibt im Bild stehen. Erkannt an einem Teil, das es vorher und nachher gibt */
export function raumWechsel(alt, neu) {
  if (!alt || !neu || alt.id !== neu.id || (alt.breite === neu.breite && alt.tiefe === neu.tiefe) || !kameras.has(neu.id)) return;
  const teile = r => new Map([...r.reihen, ...r.objekte.filter(o => o.art !== 'tuer')].map(x => [x.id, x]));
  const vorher = teile(alt);
  for (const [id, n] of teile(neu)) {
    const a = vorher.get(id);
    if (!a) continue;
    const dx = n.x + neu.breite / 2 - a.x - alt.breite / 2;
    const dz = n.z + neu.tiefe / 2 - a.z - alt.tiefe / 2;
    const k = kameras.get(neu.id);
    if (Math.abs(dx - (neu.breite - alt.breite)) < 2 && Math.abs(dz - (neu.tiefe - alt.tiefe)) < 2) kameras.set(neu.id, { ...k, px: k.px - dx * k.s, pz: k.pz - dz * k.s });
    else if (Math.abs(dx - (neu.breite - alt.breite)) < 2 && Math.abs(dz) < 2) kameras.set(neu.id, { ...k, px: k.px - dx * k.s });
    else if (Math.abs(dz - (neu.tiefe - alt.tiefe)) < 2 && Math.abs(dx) < 2) kameras.set(neu.id, { ...k, pz: k.pz - dz * k.s });
    return;
  }
}
let letzter = null;
beiAenderung(() => {
  const neu = raumJetzt();
  if (neu === letzter) return;
  if (!s.zieht) raumWechsel(letzter, neu);
  if (letzter?.id !== neu?.id && s.eingabe) s.eingabe = null;
  letzter = neu;
});
export const versteckt = () => new Set(ansicht().versteckt);
export const fangSchritt = () => (ansicht().fang ? Number(ansicht().raster) : 0);
/** Kennungen der Auswahl im Plan */
export const teileGewaehlt = () => z.auswahl.filter(e => ['reihe', 'platz', 'objekt'].includes(e.art)).map(e => e.id);
