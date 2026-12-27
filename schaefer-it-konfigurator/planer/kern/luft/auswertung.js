/* =====================================================================
   Auswertung: aus Messwerten werden Kennzahlen je Schrank, Kühler und Raum
   ---------------------------------------------------------------------
   auswerten(a, mess) → { racks, kuehler, raum }
     racks    { id, name, ein, unten, mitte, oben, max, maxY, aus, rueckluft 0–1, v (m³/h), watt, stufe: 'ok' | 'warnung' | 'fehler', profil }
     kuehler  { id, name, bauart, kw, kwMax, auslastung, zu, rein, v (m³/h), drehzahl, tot }
     raum     { max, mittel, min, zuluftguete, zuluftgueteUnten, luftbilanz, vermischung, nutzung, waerme, kuehlung, kuehlungMax }
   Zuluftgüte: Anteil der Eintritte im empfohlenen Bereich, gewichtet nach Überschreitung (Rack Cooling Index nach Herrlin 2005).
   Luftbilanz: Temperaturhub der Kühler geteilt durch den der Geräte (Return Temperature Index nach Herrlin 2008): unter 100 % geht Kaltluft
   ungenutzt zurück, darüber saugen Geräte warme Abluft an. Vermischung: Supply Heat Index nach Sharma 2002, 0 ist ideal.
   ===================================================================== */
import { EMPFOHLEN, KLASSEN } from './annahmen.js';

const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const schnitt = (l, w) => {
  const s = l.reduce((a, q) => a + w(q), 0);
  return s > 1e-9 ? l.reduce((a, q) => a + w(q) * q.T, 0) / s : l.reduce((a, q) => a + q.T, 0) / (l.length || 1);
};

export function auswerten(a, mess) {
  const erlaubt = KLASSEN[a.klasse] || KLASSEN.A1;
  const zu = (() => {
    const l = mess.kuehler.filter(k => k.v > 1e-4 && !k.tot);
    const v = l.reduce((s, k) => s + k.v, 0);
    return v > 0 ? l.reduce((s, k) => s + k.v * k.zu, 0) / v : a.zuluft;
  })();
  const racks = mess.racks.map((m, i) => {
    const q = a.racks[i];
    const aktiv = m.profil.filter(s => s.v > 1e-6);
    const l = aktiv.length ? aktiv : m.profil;
    const drittel = [[0, q.h / 3], [q.h / 3, 2 * q.h / 3], [2 * q.h / 3, q.h + 1]].map(([u, o]) => {
      const teil = l.filter(s => s.y >= u && s.y < o);
      const sonst = m.profil.filter(s => s.y >= u && s.y < o);
      return schnitt(teil.length ? teil : sonst, s => s.v);
    });
    const spitze = l.reduce((b, s) => (s.T > b.T ? s : b), l[0]);
    const max = spitze?.T ?? m.ein;
    return {
      id: q.id, typ: q.typ, name: q.name, x: q.x, z: q.z, r: q.r, b: q.b, t: q.t, h: q.h, ein: m.ein, unten: drittel[0], mitte: drittel[1], oben: drittel[2], max, maxY: spitze?.y ?? 0, min: Math.min(...l.map(s => s.T)),
      aus: m.aus, rueckluft: klemme((m.ein - zu) / Math.max(1, m.aus - zu), 0, 1), v: m.v * 3600, watt: q.waerme, unruhe: m.unruhe || 0, offen: q.offen,
      stufe: max > erlaubt[1] + 0.05 ? 'fehler' : max > EMPFOHLEN[1] + 0.05 ? 'warnung' : 'ok', profil: m.profil.map(s => ({ y: s.y, T: s.T })),
    };
  });
  const kuehler = mess.kuehler.map(k => ({ id: k.id, name: k.name, bauart: k.bauart, tot: k.tot, kw: k.kw, kwMax: k.kwMax, auslastung: k.kwMax > 0 ? klemme(k.kw / k.kwMax, 0, 1) : k.tot ? 0 : 1, zu: k.zu, rein: k.rein, v: k.v * 3600, vMax: k.vMax * 3600, drehzahl: k.vMax > 0 ? k.v / k.vMax : 0 }));
  const punkte = racks.flatMap(r => [r.unten, r.mitte, r.oben]);
  const n = punkte.length || 1;
  const hoch = punkte.reduce((s, T) => s + Math.max(0, T - EMPFOHLEN[1]), 0) / ((erlaubt[1] - EMPFOHLEN[1]) * n);
  const tief = punkte.reduce((s, T) => s + Math.max(0, EMPFOHLEN[0] - T), 0) / (Math.max(1, EMPFOHLEN[0] - erlaubt[0]) * n);
  const mV = racks.reduce((s, r) => s + r.v, 0);
  const oben = racks.reduce((s, r) => s + r.v * (r.ein - zu), 0);
  const unten = racks.reduce((s, r) => s + r.v * (r.aus - zu), 0);
  const kV = kuehler.reduce((s, k) => s + k.v, 0);
  const warm = [...racks].sort((x, y) => y.max - x.max)[0] || null;
  return {
    racks, kuehler,
    raum: {
      zuluft: zu, max: warm?.max ?? null, maxRack: warm?.id ?? null, mittel: mV > 0 ? racks.reduce((s, r) => s + r.v * r.ein, 0) / mV : null, min: racks.length ? Math.min(...racks.map(r => r.min)) : null,
      zuluftguete: klemme(1 - hoch, -1, 1), zuluftgueteUnten: klemme(1 - tief, -1, 1), luftbilanz: kV > 0 ? mV / kV : null, vermischung: unten > 0 ? klemme(oben / unten, 0, 1) : 0, nutzung: unten > 0 ? 1 - klemme(oben / unten, 0, 1) : 1,
      waerme: mess.waerme, kuehlung: mess.kuehlung, kuehlungMax: kuehler.reduce((s, k) => s + k.kwMax, 0), luftRacks: mV, luftKuehler: kV,
    },
  };
}
