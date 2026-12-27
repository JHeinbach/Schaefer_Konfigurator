/* =====================================================================
   Daten des Moduls Raum (Grundriss) am Raum (siehe ../moduldaten.js)
   ---------------------------------------------------------------------
   planvorlage   untergelegter Grundriss des Kunden oder null:
     { art: 'bild' | 'dxf', name, bild (data:-Adresse) | ebenen [{ name, d (SVG-Pfad), an }], breite, hoehe (Einheiten der Vorlage),
       mm (Millimeter je Einheit), x, z (Mitte im Raum), dreh (Grad), deckkraft 0,1–1, sichtbar }
   Alles zusammen höchstens VORLAGE_MAX Zeichen, damit Projekte klein bleiben.
   ===================================================================== */
export const VORLAGE_MAX = 1.5 * 1024 * 1024;
const BILD = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const PFAD = /^[MLZ0-9 .,-]*$/;

const zahl = (v, min, max, sonst) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : sonst;
};
const text = (v, laenge) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').slice(0, laenge) : '');

/** Größe einer Vorlage in Zeichen */
export const vorlageGroesse = v => (v ? (v.bild?.length || 0) + (v.ebenen || []).reduce((a, e) => a + e.d.length + e.name.length, 0) : 0);

/** Geprüfte Vorlage oder null */
export function vorlageLaden(v) {
  if (!v || typeof v !== 'object' || !['bild', 'dxf'].includes(v.art)) return null;
  const grund = {
    art: v.art,
    name: text(v.name, 80) || 'Vorlage',
    breite: zahl(v.breite, 1e-6, 1e9, 1000),
    hoehe: zahl(v.hoehe, 1e-6, 1e9, 1000),
    mm: zahl(v.mm, 1e-6, 1e6, 10),
    x: zahl(v.x, -200000, 200000, 0),
    z: zahl(v.z, -200000, 200000, 0),
    dreh: zahl(v.dreh, -360, 360, 0),
    deckkraft: zahl(v.deckkraft, 0.1, 1, 0.5),
    sichtbar: v.sichtbar !== false,
  };
  if (v.art === 'bild') {
    if (typeof v.bild !== 'string' || v.bild.length > VORLAGE_MAX || !BILD.test(v.bild)) return null;
    return { ...grund, bild: v.bild };
  }
  const ebenen = (Array.isArray(v.ebenen) ? v.ebenen : []).slice(0, 80)
    .filter(e => e && typeof e.d === 'string' && PFAD.test(e.d))
    .map(e => ({ name: text(e.name, 60) || '0', d: e.d, an: e.an !== false }));
  const fertig = { ...grund, ebenen };
  return ebenen.length && vorlageGroesse(fertig) <= VORLAGE_MAX ? fertig : null;
}

export const RAUM = { planvorlage: { neu: () => null, laden: vorlageLaden } };
export const PROJEKT = {};
