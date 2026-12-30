/* Belegungsplan eines Schranks für die Druckseite: echtes Bild des leeren Schranks, darauf die Geräte maßstäblich.
   belegungHtml(p, s, { hoehe (mm auf dem Papier), rahmen: { url, rand } | null }) → { html, breite } */
import { schrankDaten } from '../../kern/bruecke.js';
import { schrankmasse } from '../../kern/schrankplan.js';
import { geraetBild, WEITE } from '../schrank/bild.js';

const mm = n => `${n.toFixed(2)}mm`;
export const schrankhoehe = (p, s) => { const d = schrankDaten(p, s); return schrankmasse(d.eintrag, d.v).hoehe; };

export function belegungHtml(p, s, { massstab, rahmen = null }) {
  const d = schrankDaten(p, s);
  const m = schrankmasse(d.eintrag, d.v);
  const k = 1 / massstab;
  const [b, h] = [m.breite * k, m.hoehe * k];
  const felder = m.felder.map(f => {
    const links = (m.breite / 2 + f.x - WEITE[f.weite] / 2) * k;
    const breite = WEITE[f.weite] * k;
    const he = f.einheit * k;
    const teile = d.b.plaetze.filter(q => q.he >= f.start && q.he < f.start + f.n).map(q => {
      const bild = geraetBild(q.id, { werte: d.v });
      return `<div style="left:${mm(links)};bottom:${mm(f.y * k + (q.he - f.start) * he)};width:${mm(breite)};height:${mm(q.hoehe * he)}">${bild ? `<img src="${bild}" alt="">` : ''}</div>`;
    });
    const zahlen = Array.from({ length: f.n }, (_, i) => i + 1).filter(i => i === 1 || i % 5 === 0).map(i => `<i style="left:${mm(Math.max(0, links - 4.4))};bottom:${mm(f.y * k + (i - 0.5) * he)}">${i}</i>`);
    return teile.join('') + zahlen.join('');
  }).join('');
  const r = rahmen ? rahmen.rand * k : 0;
  const bild = rahmen ? `<img class="rahmen" src="${rahmen.url}" alt="" style="left:${mm(-r)};top:${mm(-r)};width:${mm(b + 2 * r)};height:${mm(h + r)}">` : '';
  return { breite: b, html: `<div class="angebot-belegung${rahmen ? '' : ' schlicht'}" style="width:${mm(b)};height:${mm(h)}">${bild}${felder}</div>` };
}
