/* =====================================================================
   Daten des Moduls Zeigen am Raum (siehe ../moduldaten.js)
   ---------------------------------------------------------------------
   zeigen = {
     szenen   null = automatischer Vorschlag (../zeigen/szenen.js) oder eine eigene Folge:
              [{ id, art, aus, titel, text, zahlen, platz, kamera, notiz }]
                titel, text   null = automatisch aus der Planung, sonst eigener Wortlaut für den Kunden
                zahlen        null = automatisch, sonst Kennungen aus ../zeigen/zahlen.js
                platz         Platz des gezeigten Racks (Art „schrank“) oder ''
                kamera        null = automatisch oder { von: [x, y, z], nach: [x, y, z], fov } in Metern ab Raummitte, Bildwinkel in Grad
                notiz         Stichworte für den Vortrag, nur im Vortragsfenster. Geht nie in die Kundenansicht
     takt     Sekunden je Szene im Selbstlauf
   }
   ===================================================================== */
export const ARTEN = ['start', 'aufbau', 'ueberblick', 'gang', 'schrank', 'luft', 'strom', 'grundriss', 'rundgang', 'zahlen', 'frei'];
export const SZENEN_MAX = 30;
export const TAKT = { min: 5, max: 60, vorgabe: 12 };

const kennung = v => typeof v === 'string' && /^[a-z][a-z0-9-]{1,40}$/.test(v);
// eslint-disable-next-line no-control-regex
const text = (v, laenge) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, '').slice(0, laenge) : null);
const punkt = v => (Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'number' && Number.isFinite(x)) ? v.map(x => Math.round(Math.min(100, Math.max(-100, x)) * 1000) / 1000) : null);

export function kameraLaden(k) {
  const von = punkt(k?.von);
  const nach = punkt(k?.nach);
  return von && nach && von.some((x, i) => Math.abs(x - nach[i]) > 0.01) ? { von, nach, fov: Number.isFinite(k.fov) ? Math.round(Math.min(75, Math.max(20, k.fov))) : 38 } : null;
}

export function szeneLaden(s) {
  if (!s || typeof s !== 'object' || !kennung(s.id) || !ARTEN.includes(s.art)) return null;
  return {
    id: s.id,
    art: s.art,
    aus: s.aus === true,
    titel: text(s.titel, 90),
    text: text(s.text, 400),
    zahlen: Array.isArray(s.zahlen) ? [...new Set(s.zahlen.filter(kennung))].slice(0, 8) : null,
    platz: kennung(s.platz) ? s.platz : '',
    kamera: kameraLaden(s.kamera),
    notiz: text(s.notiz, 1500) || '',
  };
}

export const neuesZeigen = () => ({ szenen: null, takt: TAKT.vorgabe });

export const RAUM = {
  zeigen: {
    neu: neuesZeigen,
    laden: z => ({
      szenen: Array.isArray(z?.szenen) ? z.szenen.slice(0, SZENEN_MAX).map(szeneLaden).filter(Boolean) : null,
      takt: Number.isFinite(z?.takt) ? Math.round(Math.min(TAKT.max, Math.max(TAKT.min, z.takt))) : TAKT.vorgabe,
    }),
  },
};
export const PROJEKT = {};
