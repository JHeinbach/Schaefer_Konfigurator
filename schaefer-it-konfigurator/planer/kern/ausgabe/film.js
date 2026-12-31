/* =====================================================================
   Drehbuch der Filme: wo die Kamera zu welcher Zeit steht. Reine Rechnung, die Aufnahme macht seite/ausgabe/film.js
   ---------------------------------------------------------------------
   rundflug(raum, { seiten, ruhig })   einmal um den Raum, der Raum bleibt immer ganz im Bild. seiten = Breite / Höhe des Bildes
   gehfilm(p, raum, { ruhig })         zu Fuß durch die Gänge (Weg aus kern/zeigen/weg.js) oder null, wenn kein Platz ist
   Beide → { dauer (s), stand(t) → { von: [x, y, z], nach: [x, y, z], fov, tueren: { 1: 0–1, -1: 0–1 } } }   Meter, Nullpunkt Raummitte auf dem Rohboden
   tueren: Gangtüren am Ende „bis“ (1) und „von“ (-1), 0 zu, 1 offen
   ===================================================================== */
import { hauptGang } from '../zeigen/szenen.js';
import { rundgang } from '../zeigen/weg.js';

const AUGE = 1.62;
const RAD = Math.PI / 180;
const klemmen = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const weich = t => t * t * (3 - 2 * t);
const winkelZu = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/* ---------- Rundflug ---------- */
/** Abstand, bei dem ein Kasten (halbe Maße hx, hy, hz um den Nullpunkt) aus dieser Richtung ganz im Bild liegt */
export function abstandFuer([hx, hy, hz], [dreh, hoch], fov, seiten) {
  const blick = [Math.sin(dreh) * Math.cos(hoch), Math.sin(hoch), Math.cos(dreh) * Math.cos(hoch)];
  const rechts = [Math.cos(dreh), 0, -Math.sin(dreh)];
  const oben = [-Math.sin(dreh) * Math.sin(hoch), Math.cos(hoch), -Math.cos(dreh) * Math.sin(hoch)];
  const th = Math.tan(fov * RAD / 2);
  const mal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let d = 0;
  for (const x of [-hx, hx]) for (const y of [-hy, hy]) for (const z of [-hz, hz]) {
    const e = [x, y, z];
    d = Math.max(d, mal(e, blick) + Math.max(Math.abs(mal(e, rechts)) / (th * seiten), Math.abs(mal(e, oben)) / th));
  }
  return d;
}
export function rundflug(raum, { seiten = 16 / 9, ruhig = true } = {}) {
  const fov = 34;
  const dauer = ruhig ? 30 : 18;
  const halb = [raum.breite / 2000, raum.hoehe / 2000, raum.tiefe / 2000];
  const lage = k => [35 * RAD + k * 2 * Math.PI, (30 + 9 * Math.sin(k * 2 * Math.PI)) * RAD];
  // Ein fester Abstand für den ganzen Flug, sonst pumpt das Bild
  let weit = 0;
  for (let i = 0; i < 72; i++) weit = Math.max(weit, abstandFuer(halb, lage(i / 72), fov, seiten));
  weit *= 1.04;
  return {
    dauer,
    stand(t) {
      const k = klemmen(t / dauer);
      // Je 12 % der Zeit weich anfahren und auslaufen, dazwischen gleichmäßig
      const r = 0.12;
      const v = 1 / (1 - r);
      const weg = k < r ? v * k * k / (2 * r) : k > 1 - r ? 1 - v * (1 - k) ** 2 / (2 * r) : v * (k - r / 2);
      const [dreh, hoch] = lage(weg);
      const nach = [0, halb[1] * 0.92, 0];
      return { von: [Math.sin(dreh) * Math.cos(hoch) * weit, nach[1] + Math.sin(hoch) * weit, Math.cos(dreh) * Math.cos(hoch) * weit], nach, fov, tueren: { 1: 0, [-1]: 0 } };
    },
  };
}

/* ---------- Rundgang ---------- */
const TAKT = 1 / 60;
export function gehfilm(p, raum, { ruhig = true } = {}) {
  const weg = rundgang(p, raum);
  if (!weg) return null;
  const boden = raum.doppelboden / 1000;
  const gang = hauptGang(p, raum);
  const tempo = ruhig ? klemmen(weg.laenge / 50, 0.8, 1.2) : klemmen(weg.laenge / 32, 1.25, 1.7);
  const hole = s => {
    const x = klemmen(s / weg.laenge) * (weg.punkte.length - 1);
    const i = Math.min(weg.punkte.length - 2, Math.floor(x));
    const [a, b] = [weg.punkte[i], weg.punkte[i + 1]];
    return [a[0] + (b[0] - a[0]) * (x - i), a[1] + (b[1] - a[1]) * (x - i)];
  };
  const enden = !gang ? [] : [[1, gang.bis], [-1, gang.von]].map(([ende, l]) => [ende, gang.laengs === 'x' ? [l / 1000, gang.mitte / 1000] : [gang.mitte / 1000, l / 1000]]);
  // Einmal durchrechnen und merken: So zeigt die Aufnahme zu jeder Zeit denselben Stand, egal wie schnell der Rechner zeichnet
  const bilder = [];
  const start = hole(1.5);
  const anfang = hole(0);
  let [s, v, dreh, schwung, ruhe] = [0, 0, Math.atan2(start[0] - anfang[0], start[1] - anfang[1]), 0, 0];
  const tueren = { 1: 0, [-1]: 0 };
  const offen = { 1: false, [-1]: false };
  for (let n = 0; ruhe < 3.2 && n < 60 * 240; n++) {
    const ort = hole(s);
    if (n % 2 === 0) bilder.push([ort[0], ort[1], dreh, tueren[1], tueren[-1]]);
    const rest = weg.laenge - s;
    v += (Math.min(tempo, 0.12 + s * 0.9, 0.08 + rest * 0.7) - v) * Math.min(1, TAKT * 2.5);
    s = Math.min(weg.laenge, s + v * TAKT);
    if (rest < 0.02) ruhe += TAKT;
    const voraus = hole(s + 1.5);
    const da = hole(s);
    // Blick 1,5 m voraus und etwas zur Raummitte, sonst zeigt der Film an den Ecken nur Wand. Am Ende zurück auf den Raum. Der Kopf dreht weich an und nie schneller als 70 Grad je Sekunde
    const geht = Math.hypot(voraus[0] - da[0], voraus[1] - da[1]) > 0.35;
    const mitte = Math.hypot(...da);
    const zug = geht ? 0.5 * klemmen(mitte / 2.5) : 1;
    const zeigt = [0, 1].map(i => (geht ? (voraus[i] - da[i]) / 1.5 : 0) - zug * da[i] / Math.max(mitte, 0.01));
    const soll = Math.atan2(...zeigt);
    schwung += (klemmen(winkelZu(dreh, soll) * 2, -1.2, 1.2) - schwung) * Math.min(1, TAKT * 5);
    dreh += schwung * TAKT;
    for (const [ende, [x, z]] of enden) {
      const d = Math.hypot(da[0] - x, da[1] - z);
      if (d < 2) offen[ende] = true;
      else if (d > 2.4) offen[ende] = false;
      tueren[ende] = klemmen(tueren[ende] + (offen[ende] ? 1 : -1) * TAKT / 1.1);
    }
  }
  return {
    dauer: (bilder.length - 1) / 30,
    stand(t) {
      const x = klemmen(t * 30, 0, bilder.length - 1);
      const i = Math.min(bilder.length - 2, Math.floor(x));
      const [a, b, k] = [bilder[i], bilder[i + 1], x - i];
      const m = j => a[j] + (b[j] - a[j]) * k;
      const w = a[2] + winkelZu(a[2], b[2]) * k;
      const von = [m(0), boden + AUGE, m(1)];
      return { von, nach: [von[0] + Math.sin(w), von[1] - 0.05, von[2] + Math.cos(w)], fov: 62, tueren: { 1: weich(m(3)), [-1]: weich(m(4)) } };
    },
  };
}
