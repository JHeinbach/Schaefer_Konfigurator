/* =====================================================================
   Frontbilder der Geräte als Adresse für <img>: einmal gezeichnet, beliebig oft gezeigt
   ---------------------------------------------------------------------
   geraetBild(id, { seite: 'vorn' | 'hinten', werte })   neutrale Geräte, eigene Geräte und SCHÄFER-Einbauten (werkzeug/bau/technik.js), 21 Zoll einfach gezeichnet
   vorschauBild(angaben)                                 eigenes Gerät, das es noch nicht gibt (Dialog)
   WEITE[19 | 21]                                        Breite der Front in mm
   ===================================================================== */
import { frontSvg } from '../../../werkzeug/bau/technik.js';
import { ansichtFuer } from '../../../werkzeug/bau/technik/allgemein.js';
import { Blatt2D } from '../../../werkzeug/bau/technik/blatt.js';
import { grund, ohren } from '../../../werkzeug/bau/technik/teile.js';
import { mass } from '../../../werkzeug/bau/masse.js';
import { OCP_TECHNIK } from '../../kern/technik.js';

export const WEITE = { 19: 482.6, 21: mass('ocp', 'geraet').b };
const OU = 48;
const adressen = new Map();
function adresse(svg) {
  if (!svg) return '';
  if (!adressen.has(svg)) {
    if (adressen.size > 900) {
      for (const a of adressen.values()) URL.revokeObjectURL(a);
      adressen.clear();
    }
    adressen.set(svg, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
  }
  return adressen.get(svg);
}

const STREIFEN = { server: '#5C6167', ki: '#7A5C1E', netz: '#0F6E8C', strom: '#8A5A1C', sonst: '#3A3E44' };
/** 21-Zoll-Technik: Blech, Lüftungsfeld, grüne Laschen. Vorn zusätzlich ein Feld in der Farbe der Art */
function front21(t, hinten) {
  const [b, h] = [WEITE[21], t.he * OU];
  const feld = t.gruppe === 'sonst' ? '' : `<path d="M${hinten ? 20 : 70} 8H${b - 20}V${h - 8}H${hinten ? 20 : 70}z" fill="#0F1012"/><path d="M${hinten ? 24 : 74} ${h / 2}H${b - 24}" stroke="#4A4F55" stroke-width="${h - 24}" stroke-dasharray="2.500 4"/>`;
  const lasche = x => `<rect x="${x}" y="${h / 2 - 9}" width="7" height="18" rx="2" fill="#5FA93B"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b} ${h}"><rect x=".5" y="1" width="${b - 1}" height="${h - 2}" rx="2" fill="#2B2E32" stroke="#000" stroke-opacity=".4"/>${feld}${hinten ? '' : `<rect x="20" y="8" width="40" height="${h - 16}" rx="2" fill="${STREIFEN[t.gruppe] || '#3A3E44'}"/><circle cx="40" cy="${h - 16}" r="2.500" fill="#5BE04B"/>`}${lasche(5)}${lasche(b - 12)}</svg>`;
}
export function geraetBild(id, { seite = 'vorn', werte = {} } = {}) {
  const t = OCP_TECHNIK[id];
  return adresse(t ? front21(t, seite === 'hinten') : frontSvg(id, { seite, werte }));
}
export function vorschauBild(t, seite = 'vorn') {
  const he = Math.min(20, Math.max(1, Math.round(t.he) || 1));
  const a = ansichtFuer({ ...t, he, kurz: t.name || 'Gerät' });
  const bl = new Blatt2D(he);
  if (seite === 'vorn') {
    if (a.rahmen !== false && a.rumpf !== false) grund(bl, he);
    if (a.ohr) ohren(bl, he, a.ohr);
    a.vorn?.(bl);
  } else a.hinten?.(bl);
  return adresse(bl.svg({ breite: 0, titel: t.name || 'Gerät' }));
}
