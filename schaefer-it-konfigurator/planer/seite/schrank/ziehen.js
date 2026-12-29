/* =====================================================================
   Ziehen: Geräte aus der Bibliothek, im Schrank und von Schrank zu Schrank
   ---------------------------------------------------------------------
   geraetZiehen(e, { teile, griff, bild, name, klick })
     teile  wie in ablage() · griff = Höheneinheiten zwischen der untersten des Blocks und der Stelle unter dem Zeiger
   Die Vorschau rechnet dieselbe Funktion wie der Befehl „einbau.ablegen“: Was man sieht, passiert beim Loslassen.
   Über der linken Spalte losgelassen, fliegt ein eingebautes Gerät hinaus.
   ===================================================================== */
import { schrankVon } from '../../kern/modell.js';
import { ablage, belegt, heDes } from '../../kern/schrankplan.js';
import { ziehen } from '../ui.js';
import { melden, setzen, tun, waehlen, z } from '../zustand.js';
import { flach, flachSetzen } from './stand.js';

/** Höheneinheit unter dem Zeiger: { schrank, he, feld: { start, n } } oder null */
export function stelleUnter(x, y) {
  const el = document.elementFromPoint(x, y)?.closest('.schrank-bild');
  if (!el) return null;
  const felder = [...el.querySelectorAll('.schrank-feld')];
  if (!felder.length) return null;
  const r = felder.map(f => ({ f, r: f.getBoundingClientRect() })).sort((a, b) => abstand(a.r, x, y) - abstand(b.r, x, y))[0];
  const [n, start] = [Number(r.f.dataset.n), Number(r.f.dataset.start)];
  return { schrank: el.dataset.schrank, he: start + Math.min(n - 1, Math.max(0, Math.floor((r.r.bottom - y) / (r.r.height / n)))), feld: { n, start } };
}
const abstand = (r, x, y) => Math.max(r.left - x, 0, x - r.right) + Math.max(r.top - y, 0, y - r.bottom);

export function geraetZiehen(e, { teile, griff = 0, bild, name, klick }) {
  let schild = null;
  let aus = false;
  const taste = ev => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    aus = true;
    schild?.remove();
    flachSetzen({ zug: null });
  };
  ziehen(e, {
    start() {
      schild = document.createElement('div');
      schild.className = 'schrank-schild';
      if (bild) schild.append(Object.assign(document.createElement('img'), { src: bild, alt: '' }));
      schild.append(Object.assign(document.createElement('span'), { textContent: name }));
      document.body.append(schild);
      document.body.classList.add('schrank-zieht');
      addEventListener('keydown', taste, true);
      flachSetzen({ zug: { teile, schrank: null, he: 0, erg: null, raus: false }, ziel: null });
    },
    bewegt(dx, dy, ev) {
      if (aus) return;
      schild.style.transform = `translate(${ev.clientX + 14}px,${ev.clientY + 12}px)`;
      const q = stelleUnter(ev.clientX, ev.clientY);
      const s = q && schrankVon(z.projekt, q.schrank);
      const raus = !q && teile.some(t => t.einbau) && Boolean(document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.schrank-links'));
      const text = schild.querySelector('span');
      if (!s) {
        schild.classList.toggle('nein', false);
        text.textContent = raus ? 'Entfernen' : name;
        if (flach.zug?.schrank || flach.zug?.raus !== raus) flachSetzen({ zug: { teile, schrank: null, he: 0, erg: null, raus } });
        return;
      }
      rollen(ev);
      const { v } = belegt(z.projekt, s, []);
      const hoch = Math.max(...teile.map(t => t.dhe + heDes(z.projekt, t.geraet, v)));
      const he = Math.max(q.feld.start, Math.min(q.he - griff, q.feld.start + q.feld.n - hoch));
      if (flach.zug?.schrank === s.id && flach.zug.he === he) return;
      const erg = ablage(z.projekt, s, teile, he);
      schild.classList.toggle('nein', erg.art === 'nein');
      text.textContent = erg.art === 'nein' ? erg.grund : erg.art === 'tausch' ? 'Plätze tauschen' : name;
      flachSetzen({ zug: { teile, schrank: s.id, he, erg, raus: false } });
    },
    ende(dx, dy, ev, gezogen) {
      removeEventListener('keydown', taste, true);
      document.body.classList.remove('schrank-zieht');
      schild?.remove();
      const { zug } = flach;
      flachSetzen({ zug: null });
      if (!gezogen) { if (!aus) klick?.(ev); return; }
      if (aus || !zug) return;
      if (zug.raus) { tun('einbau.entfernen', { einbauten: teile.map(t => t.einbau).filter(Boolean) }); return; }
      if (!zug.schrank) return;
      if (zug.erg.art === 'nein') { melden(zug.erg.grund, { art: 'fehler' }); return; }
      const ids = tun('einbau.ablegen', { schrank: zug.schrank, he: zug.he, teile });
      if (!ids) return;
      setzen({ schrankId: zug.schrank });
      waehlen(ids.map(id => ({ art: 'einbau', id })));
    },
  });
}
/** Am Rand der Fläche weiterrollen, wenn mehr Schränke da sind, als ins Bild passen */
function rollen(ev) {
  const f = document.querySelector('.schrank-buehne');
  if (!f || f.scrollWidth <= f.clientWidth) return;
  const r = f.getBoundingClientRect();
  if (ev.clientX > r.right - 48) f.scrollLeft += 14;
  else if (ev.clientX < r.left + 48) f.scrollLeft -= 14;
}
