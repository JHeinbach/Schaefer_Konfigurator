/* =====================================================================
   Diagramme für alle Module (SVG, hell und dunkel, mit Ablesen beim Zeigen und Zahlentabelle)
   ---------------------------------------------------------------------
   Linien   { titel, x: [Werte], reihen: [{ name, werte, farbe?, flaeche? }], einheit, xName, grenzen: [{ wert, name }], xText, wertText, hoehe }
   Saeulen  { titel, daten: [{ name, teile: [Zahl je Reihe] }], reihen: [{ name, farbe? }], einheit, wertText, hoehe }   gestapelt oder einfach
   Balkenliste { titel, daten: [{ name, wert, text?, art?, onKlick? }], einheit, max, wertText }                         waagerechte Balken, sortiert der Aufrufer
   Farben: var(--d1) bis var(--d7) in fester Reihenfolge, nie im Kreis. Eine Farbe gehört zur Sache, nicht zum Rang.
   Mehr als sieben Reihen: zusammenfassen („Übrige“). Ein Diagramm hat genau eine Werteachse.
   ===================================================================== */
import { html, klassen, Symbol, useGroesse, useState } from './ui.js';
import { zahl } from './format.js';

export const reihenFarbe = i => `var(--d${Math.min(7, i + 1)})`;
/** Runde Achsenschritte: [0, 20, 40 …] */
export function schritte(min, max, n = 4) {
  if (min === max) max = min + 1;
  const roh = (max - min) / n, p = 10 ** Math.floor(Math.log10(roh)), s = [1, 2, 2.5, 5, 10].find(f => f * p >= roh) * p, l = [];
  for (let v = Math.floor(min / s) * s; v < max + s * 0.999; v += s) l.push(Number(v.toFixed(10)));
  return l;
}
const Rahmen = ({ titel, reihen, tabelle, children, rechts }) => {
  const [alsTabelle, setze] = useState(false);
  return html`<figure class="dg"><figcaption class="dg-kopf"><b>${titel}</b>${reihen?.length > 1 && !alsTabelle && html`<span class="dg-legende">${reihen.map((r, i) => html`<span><i style=${`background:${r.farbe || reihenFarbe(i)}`} />${r.name}</span>`)}</span>`}<span class="dg-rest" />${rechts}
    <button type="button" class="knopf still klein nur" aria-pressed=${String(alsTabelle)} aria-label="Zahlen als Tabelle" data-tipp="Als Tabelle" data-tipp-lage="links" onClick=${() => setze(!alsTabelle)}><${Symbol} name="tabelle" /></button></figcaption>${alsTabelle ? html`<div class="dg-tabelle rollen"><table class="tabelle">${tabelle()}</table></div>` : children}</figure>`;
};
const Tipp = ({ x, y, b, titel, zeilen }) => html`<div class="dg-tipp" style=${`left:${x}px;top:${y}px;${x > b / 2 ? 'transform:translate(calc(-100% - 12px),0)' : 'transform:translate(12px,0)'}`}><b>${titel}</b>${zeilen.map(z => html`<span>${z.farbe && html`<i style=${`background:${z.farbe}`} />`}<span>${z.name}</span><b class="zahl">${z.wert}</b></span>`)}</div>`;

export function Linien({ titel, x, reihen, einheit = '', xName = '', grenzen = [], xText = String, wertText = v => `${zahl(v, null)} ${einheit}`, hoehe = 200, ab0 = true, rechts }) {
  const [ref, { b }] = useGroesse(), [i, setze] = useState(null);
  const alle = [...reihen.flatMap(r => r.werte), ...grenzen.map(g => g.wert)].filter(Number.isFinite), min = ab0 ? Math.min(0, ...alle) : Math.min(...alle), st = schritte(min, Math.max(...alle, min + 1e-9)), y0 = st[0], y1 = st.at(-1);
  const L = 44, R = 12, O = 12, U = 26, W = Math.max(60, b - L - R), H = hoehe - O - U, n = x.length, X = k => L + (n > 1 ? (x[k] - x[0]) / (x[n - 1] - x[0]) : 0.5) * W, Y = v => O + H - (v - y0) / (y1 - y0) * H;
  const jede = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 64)))), zeigen = e => { const r = e.currentTarget.getBoundingClientRect(), q = (e.clientX - r.left - L) / W, ziel = x[0] + q * (x[n - 1] - x[0]); let best = 0; for (let k = 1; k < n; k++) if (Math.abs(x[k] - ziel) < Math.abs(x[best] - ziel)) best = k; setze(best); };
  const pfad = w => w.map((v, k) => (Number.isFinite(v) ? `${k && Number.isFinite(w[k - 1]) ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(v).toFixed(1)}` : '')).join('');
  return html`<${Rahmen} titel=${titel} reihen=${reihen} rechts=${rechts} tabelle=${() => html`<thead><tr><th>${xName}</th>${reihen.map(r => html`<th class="r">${r.name}</th>`)}</tr></thead><tbody>${x.map((v, k) => html`<tr><td>${xText(v)}</td>${reihen.map(r => html`<td class="r">${wertText(r.werte[k])}</td>`)}</tr>`)}</tbody>`}>
    <div class="dg-bild" ref=${ref} style=${`height:${hoehe}px`}>${b > 0 && n > 0 && html`<svg width=${b} height=${hoehe} role="img" aria-label=${titel} onPointerMove=${zeigen} onPointerLeave=${() => setze(null)}>
      ${st.map(v => html`<line x1=${L} x2=${L + W} y1=${Y(v)} y2=${Y(v)} class="dg-gitter" /><text x=${L - 8} y=${Y(v) + 3.5} text-anchor="end">${zahl(v, null)}</text>`)}
      ${x.map((v, k) => k % jede === 0 && html`<text x=${X(k)} y=${hoehe - 8} text-anchor=${k ? 'middle' : 'start'}>${xText(v)}</text>`)}
      ${reihen.map((r, k) => html`${r.flaeche && html`<path d=${`${pfad(r.werte)}L${X(n - 1)} ${Y(y0)}L${X(0)} ${Y(y0)}Z`} fill=${r.farbe || reihenFarbe(k)} opacity=".1" />`}`)}
      ${grenzen.map(g => html`<line x1=${L} x2=${L + W} y1=${Y(g.wert)} y2=${Y(g.wert)} class="dg-grenze" /><text x=${L + W} y=${Y(g.wert) - 5} text-anchor="end" class="dg-grenztext">${g.name} ${wertText(g.wert)}</text>`)}
      ${i != null && html`<line x1=${X(i)} x2=${X(i)} y1=${O} y2=${O + H} class="dg-faden" />`}
      ${reihen.map((r, k) => html`<path d=${pfad(r.werte)} fill="none" stroke=${r.farbe || reihenFarbe(k)} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />`)}
      ${i != null && reihen.map((r, k) => Number.isFinite(r.werte[i]) && html`<circle cx=${X(i)} cy=${Y(r.werte[i])} r="4.5" fill=${r.farbe || reihenFarbe(k)} class="dg-punkt" />`)}</svg>
      ${i != null && html`<${Tipp} x=${X(i)} y=${O} b=${b} titel=${`${xName ? `${xName} ` : ''}${xText(x[i])}`} zeilen=${reihen.map((r, k) => ({ name: r.name, farbe: r.farbe || reihenFarbe(k), wert: wertText(r.werte[i]) }))} />`}`}</div></${Rahmen}>`;
}
export function Saeulen({ titel, daten, reihen = [{ name: titel }], einheit = '', wertText = v => `${zahl(v, null)} ${einheit}`, hoehe = 200, grenzen = [], rechts }) {
  const [ref, { b }] = useGroesse(), [i, setze] = useState(null), summe = d => d.teile.reduce((a, v) => a + (v || 0), 0);
  const st = schritte(0, Math.max(1e-9, ...daten.map(summe), ...grenzen.map(g => g.wert))), y1 = st.at(-1), L = 44, R = 12, O = 14, U = 26, W = Math.max(60, b - L - R), H = hoehe - O - U, feld = W / Math.max(1, daten.length), B = Math.min(24, feld * 0.7), Y = v => O + H - v / y1 * H, jede = Math.ceil(46 / Math.max(1, feld));
  const form = (x, y, h, rund) => { const r = rund ? Math.min(4, h, B / 2) : 0; return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + B - r}Q${x + B} ${y} ${x + B} ${y + r}V${y + h}Z`; };
  return html`<${Rahmen} titel=${titel} reihen=${reihen} rechts=${rechts} tabelle=${() => html`<thead><tr><th /> ${reihen.map(r => html`<th class="r">${r.name}</th>`)}${reihen.length > 1 && html`<th class="r">Summe</th>`}</tr></thead><tbody>${daten.map(d => html`<tr><td>${d.name}</td>${d.teile.map(v => html`<td class="r">${wertText(v)}</td>`)}${reihen.length > 1 && html`<td class="r">${wertText(summe(d))}</td>`}</tr>`)}</tbody>`}>
    <div class="dg-bild" ref=${ref} style=${`height:${hoehe}px`}>${b > 0 && html`<svg width=${b} height=${hoehe} role="img" aria-label=${titel} onPointerLeave=${() => setze(null)}>
      ${st.map(v => html`<line x1=${L} x2=${L + W} y1=${Y(v)} y2=${Y(v)} class="dg-gitter" /><text x=${L - 8} y=${Y(v) + 3.5} text-anchor="end">${zahl(v, null)}</text>`)}
      ${daten.map((d, k) => { let auf = 0; const x = L + feld * (k + 0.5) - B / 2, letzte = d.teile.findLastIndex(v => v > 0); return html`<g opacity=${i == null || i === k ? 1 : 0.45}>${d.teile.map((v, q) => { if (!(v > 0)) return null; const h = v / y1 * H, y = Y(auf + v); auf += v; const spalt = q < letzte && h > 4 ? 2 : 0; return html`<path d=${form(x, y + spalt, Math.max(0.5, h - spalt), q === letzte)} fill=${reihen[q].farbe || reihenFarbe(q)} />`; })}</g>
        ${k % jede === 0 && html`<text x=${x + B / 2} y=${hoehe - 8} text-anchor="middle">${d.name}</text>`}<rect x=${L + feld * k} y=${O} width=${feld} height=${H} fill="transparent" onPointerEnter=${() => setze(k)} />`; })}
      ${grenzen.map(g => html`<line x1=${L} x2=${L + W} y1=${Y(g.wert)} y2=${Y(g.wert)} class="dg-grenze" /><text x=${L + W} y=${Y(g.wert) - 5} text-anchor="end" class="dg-grenztext">${g.name} ${wertText(g.wert)}</text>`)}</svg>
      ${i != null && daten[i] && html`<${Tipp} x=${L + feld * (i + 0.5)} y=${O} b=${b} titel=${daten[i].name} zeilen=${[...reihen.map((r, q) => ({ name: r.name, farbe: r.farbe || reihenFarbe(q), wert: wertText(daten[i].teile[q]) })), ...(reihen.length > 1 ? [{ name: 'Summe', wert: wertText(summe(daten[i])) }] : [])]} />`}`}</div></${Rahmen}>`;
}
export function Balkenliste({ titel, daten, einheit = '', max, wertText = v => `${zahl(v, null)} ${einheit}`, rechts }) {
  const m = max || Math.max(1e-9, ...daten.map(d => d.wert || 0));
  const zeile = d => html`<span class="dg-name kuerzen">${d.name}</span><span class="dg-spur"><i class=${klassen(d.art)} style=${`width:${Math.max(0, Math.min(1, d.wert / m)) * 100}%`} /></span><b class="zahl">${d.text || wertText(d.wert)}</b>`;
  return html`<${Rahmen} titel=${titel} rechts=${rechts} tabelle=${() => html`<tbody>${daten.map(d => html`<tr><td>${d.name}</td><td class="r">${wertText(d.wert)}</td></tr>`)}</tbody>`}><div class="dg-liste">${daten.map(d => (d.onKlick ? html`<button type="button" class="dg-zeile" onClick=${d.onKlick}>${zeile(d)}</button>` : html`<div class="dg-zeile">${zeile(d)}</div>`))}</div></${Rahmen}>`;
}
