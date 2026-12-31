/* IS-1 Rack: Definition aus ../is1.mjs, dazu Steuergeräte zum e-lock, Sensoren zum RMS und Bodenmodule passend zum Schottset */
import is1 from '../is1.mjs';
import { einzel, schubladeRegel, MANAGER_ZUSATZ } from '../hilfen.mjs';
import { steuerWahl, steuergeraete } from '../zutritt.mjs';

/* ---------- Steuergeräte: je Abteil zwei Griffe an einer Access Unit ---------- */
/** Ohne Tür kein Griff, mit einer oder zwei Türen je Abteil bleibt es bei einer Unit: n × (3 − n) / 2 ergibt für n = 0, 1, 2 Türen genau 0, 1, 1 */
const TUEREN = '({vorn.griffe} + {hinten.griffe})';
const HAT_GRIFFE = `${TUEREN} * (3 - ${TUEREN}) / 2`;
const arten = is1.characteristics.find(c => c.id === 'art').values;
const steuer = [...new Set(arten.map(a => a.abteile))].flatMap(n => steuergeraete(Array(Number(n)).fill(2), {
  group: 'Zubehör',
  id: `-${n}`,
  when: [{ c: 'art', in: arten.filter(a => a.abteile === n).map(a => a.id) }],
  faktor: HAT_GRIFFE,
}));

/* ---------- Bodenmodul neben dem Schottset: der Schottboden deckt vorn 400 mm ab, das Bodenmodul ist um so viel kürzer (Rack-Katalog S. 30) ---------- */
const SCHOTTBODEN = 400;
const mitSchott = { c: 'schottung', in: ['ja'] };
const boden = is1.positions.find(p => p.id === 'boden');
const nummer = v => boden.rows.find(r => ['breite', 'tiefe', 'boden'].every(k => String(r.v[k]) === String(v[k])))?.sap;
const kurzeBoeden = boden.rows.map(({ v }) => ({ v, sap: nummer({ ...v, tiefe: Number(v.tiefe) - SCHOTTBODEN }), price: null })).filter(r => r.sap);
const gibtKurz = (breite, tiefe) => kurzeBoeden.some(r => r.v.breite === breite && r.v.tiefe === tiefe);
const werte = id => is1.characteristics.find(c => c.id === id).values.map(v => v.id);
const bodenRegeln = werte('breite').map(breite => ({ breite, tiefen: werte('tiefe').filter(t => !gibtKurz(breite, t)) })).filter(x => x.tiefen.length).map(({ breite, tiefen }) => ({
  when: [mitSchott, { c: 'breite', in: [breite] }, { c: 'tiefe', in: tiefen }],
  then: { c: 'boden', only: ['ohne'] },
  message: 'Neben dem Schottset braucht es ein Bodenmodul, das 400 mm kürzer ist als der Schrank. Das gibt es in dieser Größe nicht.',
}));

const positions = is1.positions.flatMap(p => {
  if (p.id === 'griffe') return [p, ...steuer];
  if (p.id === 'boden') return [
    { ...p, name: '{boden.name}', when: [...p.when, { c: 'schottung', notIn: ['ja'] }] },
    { ...p, id: 'boden-schott', name: '{boden.name}, 400 mm kürzer als der Schrank', when: [...p.when, mitSchott], rows: kurzeBoeden },
  ];
  if (p.id === 'kabelmanager') return [{ ...p, name: p.name + MANAGER_ZUSATZ }];
  if (p.id === 'monitoring') return [p, einzel('sensoren', 'Sensoren zum RMS nach Planung: Temperatur, Feuchte, Türen', '', p.when, { group: p.group, missing: 'ignore' })];
  return [p];
});
const characteristics = is1.characteristics.flatMap(c => {
  if (c.id === 'schloss') return [c, steuerWahl(c.group)];
  if (c.id === 'monitoring') return [{ ...c, values: c.values.map(v => (v.id === 'ja' ? { ...v, zusatz: '1 HE, 8 Anschlüsse, Sensoren extra' } : v)) }];
  return [c];
});
export default { ...is1, characteristics, rules: [...is1.rules, ...bodenRegeln, schubladeRegel(['900', '1000', '1200'])], positions };

// Alle Einbauten im Plan, damit ihre CAD-Körper im Paket liegen
export const proben = ['chrom75', 'chrom110', 'stahl1', 'kunststoff'].map(rangierart => ({ ...(rangierart === 'chrom110' ? { breite: '800', kabel: 'manager' } : {}), rangierart, rangier: 1, buerstenblenden: 2, fachboeden: 1, auszugboeden: 1, schublade: '2', leuchte: 'ja', blenden: 10, brand: '1', monitoring: 'ja' }));
