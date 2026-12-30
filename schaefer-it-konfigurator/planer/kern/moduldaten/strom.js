/* =====================================================================
   Daten des Moduls Strom am Raum (siehe ../moduldaten.js)
   ---------------------------------------------------------------------
   null heißt überall „automatischer Vorschlag“ (../strom/aufbau.js, ../verkabelung.js).
   strom = {
     aufbau   { art 'netz1' | 'usv1' | 'usvnetz' | 'usv2', module, reserve (redundante Module), batterien, batterieArt 'ub' | 'ul', batterieKwh, minuten (Ziel),
                kuehlungUsv, last 'typisch' | 'hoechst', gleichzeitig (%), zuschlag (Reserve in %), temperatur (°C am Kabel), hauptleitung (m),
                nenn { hv, uvA, uvB, uvK: Nennstrom in A, fehlt = Vorschlag } }
     phasen   { Kennung des Platzes oder Objekts: 1 | 2 }   Drehung der Phasenfolge am Anschluss, fehlt = 0
     energie  { ort, vorlauf (°C), hausEer, preisanstieg (% je Jahr), waermeanteil (%), waermepreis (€/kWh), recht 'geltend' | 'novelle', betrieb (Jahr), oekostrom (%), mehrkosten { Variante: € } }
     kabel    { art 'tor' | 'zentral', redundant, zugabe (m), glas 'om4' | 'os2' }
   }
   ===================================================================== */
const zahl = (v, min, max, sonst) => (v !== null && v !== '' && v !== undefined && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : sonst);
const ganz = (v, min, max, sonst) => { const x = zahl(v, min, max, sonst); return x === null ? null : Math.round(x); };
const eins = (v, werte, sonst) => (werte.includes(v) ? v : sonst);
const kennung = v => typeof v === 'string' && /^[a-z][a-z0-9-]{1,40}$/.test(v);

export const ARTEN = ['netz1', 'usv1', 'usvnetz', 'usv2'];
export const ORT_MUSTER = /^[a-z]{3,24}$/;
/** Grenzen der Zahlenfelder: [kleinster, größter, Vorgabe]. Vorgabe null = automatisch */
export const GRENZEN = {
  aufbau: {
    module: [1, 40, null], reserve: [0, 4, null], batterien: [0, 200, null], batterieKwh: [0.2, 50, null], minuten: [1, 240, 5],
    gleichzeitig: [10, 100, 100], zuschlag: [0, 100, 20], temperatur: [20, 50, 30], hauptleitung: [1, 300, 20],
  },
  energie: { vorlauf: [8, 28, 18], hausEer: [1, 30, 4], preisanstieg: [-10, 25, 0], waermeanteil: [0, 100, 0], waermepreis: [0, 1, 0], betrieb: [2000, 2045, 2027], oekostrom: [0, 100, 0] },
  kabel: { zugabe: [0, 5, 0.5] },
};
const GANZZAHLEN = new Set(['module', 'reserve', 'batterien', 'betrieb']);
/** Verteilungen mit wählbarem Nennstrom */
export const VERTEILUNGEN = ['hv', 'uvA', 'uvB', 'uvK'];
const felder = (teil, json) => Object.fromEntries(Object.entries(GRENZEN[teil]).map(([k, [min, max, sonst]]) => [k, (GANZZAHLEN.has(k) ? ganz : zahl)(json?.[k], min, max, sonst)]));

export const aufbauLaden = a => ({
  art: eins(a?.art, ARTEN, null), batterieArt: eins(a?.batterieArt, ['ub', 'ul'], null), kuehlungUsv: typeof a?.kuehlungUsv === 'boolean' ? a.kuehlungUsv : true,
  last: eins(a?.last, ['typisch', 'hoechst'], 'typisch'), ...felder('aufbau', a),
  nenn: Object.fromEntries(VERTEILUNGEN.map(k => [k, ganz(a?.nenn?.[k], 6, 4000, null)]).filter(([, v]) => v !== null)),
});
export const energieLaden = e => ({
  ort: typeof e?.ort === 'string' && ORT_MUSTER.test(e.ort) ? e.ort : 'deutschland', recht: eins(e?.recht, ['geltend', 'novelle'], 'geltend'), ...felder('energie', e),
  mehrkosten: Object.fromEntries(Object.entries(e?.mehrkosten || {}).filter(([k, v]) => kennung(k) && Number.isFinite(Number(v)) && Number(v) >= 0).slice(0, 40).map(([k, v]) => [k, Math.min(1e8, Number(v))])),
});
export const kabelLaden = k => ({ art: eins(k?.art, ['tor', 'zentral'], null), redundant: k?.redundant !== false, glas: eins(k?.glas, ['om4', 'os2'], 'om4'), ...felder('kabel', k) });
export const phasenLaden = l => Object.fromEntries(Object.entries(l || {}).filter(([k, v]) => kennung(k) && [1, 2].includes(v)).slice(0, 2000));

export const stromLaden = s => ({ aufbau: aufbauLaden(s?.aufbau), phasen: phasenLaden(s?.phasen), energie: energieLaden(s?.energie), kabel: kabelLaden(s?.kabel) });
export const neuerStrom = () => stromLaden(null);

export const RAUM = { strom: { neu: neuerStrom, laden: stromLaden } };
export const PROJEKT = {};
