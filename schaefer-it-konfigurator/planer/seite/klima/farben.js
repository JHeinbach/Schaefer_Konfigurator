/* =====================================================================
   Farben der Klimaansicht: Temperatur (blau bis rot), Geschwindigkeit und Unterschied
   ---------------------------------------------------------------------
   skala(art, aufgabe, auswertung) → { art, von, bis, einheit, farbe(wert) → [r, g, b] 0–255, marken: [{ wert, text }], text(wert) }
   Bei der Temperatur sitzen die Farben auf festen Bedeutungen: Zuluft hellblau, 27 °C gelb (empfohlen bis hier), 32 °C orange (Grenze Klasse A1).
   palette(skala, n) Farben als Uint8Array RGBA · css(farbe)
   ===================================================================== */
import { KLASSEN } from '../../kern/luft/annahmen.js';
import { zahl } from '../format.js';

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const css = ([r, g, b], a = 1) => (a === 1 ? `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})` : `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${a})`);

function verlauf(stufen) {
  const l = stufen.map(([w, f]) => [w, hex(f)]);
  return v => {
    if (!(v > l[0][0])) return l[0][1];
    for (let i = 1; i < l.length; i++) {
      if (v <= l[i][0]) {
        const f = (v - l[i - 1][0]) / (l[i][0] - l[i - 1][0]);
        return l[i][1].map((q, a) => l[i - 1][1][a] + (q - l[i - 1][1][a]) * f);
      }
    }
    return l.at(-1)[1];
  };
}

export function skala(art, a, auswertung) {
  if (art === 'v') {
    return { art, von: 0, bis: 2, einheit: 'm/s', farbe: verlauf([[0, '#141B3C'], [0.25, '#2B3F9E'], [0.6, '#1C8FC7'], [1, '#2CC9B0'], [1.5, '#B8F06A'], [2, '#FFF9D0']]), marken: [0, 0.5, 1, 1.5, 2].map(wert => ({ wert, text: zahl(wert, 1) })), text: v => `${zahl(v, 2)} m/s` };
  }
  if (art === 'd') {
    const m = Math.max(2, Math.ceil(auswertung || 4));
    return { art, von: -m, bis: m, einheit: '°C', farbe: verlauf([[-m, '#0B3FA8'], [-m / 2, '#3E9BEB'], [-0.25, '#DCE6EC'], [0.25, '#ECE6DE'], [m / 2, '#F0803C'], [m, '#A3131F']]), marken: [-m, -m / 2, 0, m / 2, m].map(wert => ({ wert, text: `${wert > 0 ? '+' : ''}${zahl(wert, wert % 1 ? 1 : 0)}` })), text: v => `${v > 0 ? '+' : ''}${zahl(v, 1)} °C` };
  }
  const zu = a?.zuluft ?? 24;
  const heiss = Math.max(38, ...(auswertung?.racks || []).map(r => Math.min(60, r.aus)), Math.min(60, auswertung?.raum?.max || 0));
  const von = Math.min(18, Math.floor(zu - 2));
  const bis = Math.ceil(heiss + 1);
  const erlaubt = (KLASSEN[a?.klasse] || KLASSEN.A1)[1];
  const hell = Math.min(zu, 25.5);
  const stufen = [[von, '#12297A'], [von + (hell - von) * 0.6, '#1D6FD6'], [hell, '#35B4EE'], [hell + (27 - hell) * 0.55, '#7FDCCB'], [27, '#F4E36B'], [32, '#F78B2C'], [32 + (bis - 32) * 0.5, '#E0301E'], [bis, '#7E0B1C']];
  const marken = [{ wert: von, text: zahl(von) }, { wert: 27, text: '27', grenze: 'empfohlen' }, { wert: erlaubt, text: zahl(erlaubt), grenze: `erlaubt ${a?.klasse || 'A1'}` }, { wert: bis, text: zahl(bis) }].filter((m, i, l) => i === 0 || (m.wert <= bis && m.wert !== l[i - 1].wert));
  return { art: 'T', von, bis, einheit: '°C', farbe: verlauf(stufen), marken, text: v => `${zahl(v, 1)} °C` };
}
export function palette(s, n = 256) {
  const l = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) l.set([...s.farbe(s.von + (s.bis - s.von) * i / (n - 1)).map(Math.round), 255], i * 4);
  return l;
}
/** CSS-Verlauf für die Legende, unten kalt */
export const cssVerlauf = (s, richtung = 'to top') => `linear-gradient(${richtung}, ${Array.from({ length: 13 }, (_, i) => `${css(s.farbe(s.von + (s.bis - s.von) * i / 12))} ${(i / 12 * 100).toFixed(1)}%`).join(', ')})`;
