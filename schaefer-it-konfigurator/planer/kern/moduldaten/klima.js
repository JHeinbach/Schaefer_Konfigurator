/* =====================================================================
   Daten des Moduls Klima am Raum (siehe ../moduldaten.js)
   ---------------------------------------------------------------------
   klima = {
     klasse    'A1' … 'A4'   Klasse der IT-Geräte nach ASHRAE, bestimmt den erlaubten Bereich der Eintrittstemperatur
     luefter   geplante Drehzahl der Kühler in %, 0 = automatisch (etwas mehr Luft, als die Geräte ansaugen)
     geraete   [{ id, name, x, z (mm, Raummitte), dreh (0/90/180/270), kw, m3h }]   Umluftgeräte, die durch den Doppelboden und Lochplatten blasen
     faelle    [{ id, name, fall, werte }]   benannte Lastfälle; fall siehe luft/aufgabe.js, werte = Ergebnis beim Speichern { max, auslastung, … } oder null
   }
   ===================================================================== */
import { fallLaden } from '../luft/fall.js';

export const FAELLE_MAX = 24;
export const GERAETE_MAX = 40;
const zahl = (v, min, max, sonst) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : sonst);
const text = (v, laenge) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').slice(0, laenge) : '');
const kennung = v => typeof v === 'string' && /^[a-z][a-z0-9-]{1,40}$/.test(v);
const liste = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []).filter(x => x && typeof x === 'object' && kennung(x.id));

export const neuesKlima = () => ({ klasse: 'A1', luefter: 0, geraete: [], faelle: [] });
export const geraetLaden = g => ({
  id: g.id, name: text(g.name, 60), x: zahl(g.x, -30000, 30000, 0), z: zahl(g.z, -30000, 30000, 0), dreh: ((Math.round(zahl(g.dreh, -3600, 3600, 0) / 90) % 4) + 4) % 4 * 90,
  kw: zahl(g.kw, 1, 500, 30), m3h: zahl(g.m3h, 500, 100000, 8000),
});
const WERTE = ['max', 'mittel', 'auslastung', 'zuluft', 'waerme'];
export const werteLaden = w => (w && typeof w === 'object' && Number.isFinite(w.max) ? Object.fromEntries(WERTE.filter(k => Number.isFinite(w[k])).map(k => [k, Math.round(w[k] * 100) / 100])) : null);

export const RAUM = {
  klima: {
    neu: neuesKlima,
    laden: k => ({
      klasse: ['A1', 'A2', 'A3', 'A4'].includes(k?.klasse) ? k.klasse : 'A1',
      luefter: zahl(k?.luefter, 0, 100, 0),
      geraete: liste(k?.geraete, GERAETE_MAX).map(geraetLaden),
      faelle: liste(k?.faelle, FAELLE_MAX).map((f, i) => ({ id: f.id, name: text(f.name, 60) || `Lastfall ${i + 1}`, fall: fallLaden(f.fall), werte: werteLaden(f.werte) })),
    }),
  },
};
export const PROJEKT = {};
