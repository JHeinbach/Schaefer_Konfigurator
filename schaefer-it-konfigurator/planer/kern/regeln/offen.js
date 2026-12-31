/* =====================================================================
   Offene Punkte, auf denen Prüfregeln beruhen (docs/OFFENE-PUNKTE.md)
   ---------------------------------------------------------------------
   offeneAnnahmen(lage) → Map: Regel → [{ nr, text }]
   Die Prüfung hängt sie an jeden betroffenen Hinweis. So steht überall dabei, was SCHÄFER noch bestätigen muss.
   Ist ein Punkt geklärt, fällt seine Zeile hier weg.
   ===================================================================== */
const hat = (l, ...ids) => l.dinge.some(d => ids.includes(d.schrank?.produkt || d.objekt?.produkt)) || l.typen.some(t => ids.includes(t.schrank.produkt));
const werte = (l, id) => [...l.typen.filter(t => t.schrank.produkt === id).map(t => t.daten.v), ...l.dinge.filter(d => d.objekt?.produkt === id).map(d => d.werte || {})];
const sideTiefen = l => [...(l.kuehler && l.w.kuehlerart === 'enterprise' ? [String(l.w.tiefe)] : []), ...werte(l, 'sidecooler-enterprise').map(v => String(v.tiefe))];

const OFFEN = [
  { nr: 1, regeln: ['traglast', 'punktlast', 'einbringung', 'kippen'], gilt: l => hat(l, 'ocp-rack'), text: 'Traglast und Maße des OCP Racks sind nach Open Rack V3 angenommen.' },
  { nr: 2, regeln: ['punktlast'], gilt: (l, raum) => raum.doppelboden > 0 && raum.reihen.length > 0, text: 'Das Sockelgestell trägt 2.000 kg. Angenommen ist: samt Schrank.' },
  { nr: 3, regeln: ['strom'], gilt: l => hat(l, 'ocp-rack'), text: 'Der zulässige Strom der Stromschiene im OCP Rack ist nicht bekannt und wird nicht geprüft.' },
  { nr: 5, regeln: ['punktlast', 'flaechenlast', 'kippen'], gilt: l => hat(l, 'micro-dc', 'mini-dc') && l.typen.some(t => ['micro-dc', 'mini-dc'].includes(t.schrank.produkt) && t.daten.leergewicht == null), text: 'Das Gewicht dieser Micro DC und Mini DC nennt keine Unterlage. Gerechnet ist mit dem angenommenen Leergewicht.' },
  { nr: 6, regeln: ['kuehlung', 'reservekuehlung'], gilt: l => sideTiefen(l).some(t => t !== '1200'), text: 'Für den SideCooler Enterprise mit 1.000 und 1.400 mm Tiefe ist die Leistung noch nicht bestätigt.' },
  { nr: 7, regeln: ['kuehlung', 'reservekuehlung'], gilt: l => hat(l, 'backcooler', 'ocp-rack'), text: 'Die Leistung des BackCoolers gilt angenommen bei Wasser mit 18 und 24 °C.' },
  { nr: 8, regeln: ['kuehlung'], gilt: l => werte(l, 'ocp-rack').some(v => v.dlc && v.dlc !== 'ohne'), text: 'Leistung und Wassermenge des InRack DLC Standard passen im Katalog nicht zusammen. Gerechnet ist mit 50 kW.' },
  { nr: 9, regeln: ['strom', 'pdu'], gilt: l => werte(l, 'micro-dc').some(v => String(v.kw) === '50'), text: 'Für den Micro DC 50 sind die PDUs noch nicht festgelegt.' },
  { nr: 10, regeln: ['kuehlung'], gilt: l => werte(l, 'filialschrank').some(v => v.vorn === 'glas'), text: 'Die Kühlleistung des Filialschranks mit Glastür ist nicht bekannt.' },
  { nr: 12, regeln: ['strom', 'kuehlung', 'strom-ein-weg'], gilt: l => hat(l, 'ocp-rack'), text: 'Der Wirkungsgrad der Powershelves ist mit 96,5 % angenommen.' },
  { nr: 26, regeln: ['wartung'], gilt: l => hat(l, 'kaltwassersatz'), text: 'Der Freiraum um Kaltwassersätze stammt aus der Anleitung der Vorgänger.' },
  { nr: 28, regeln: ['einbringung', 'ueberschneidung', 'freiraum'], gilt: l => hat(l, 'filialschrank'), text: 'Die Außenmaße des Filialschranks sind vom IS-1 übernommen.' },
  { nr: 29, regeln: ['einbringung', 'ueberschneidung', 'freiraum'], gilt: l => hat(l, 'protectacool'), text: 'Die Maße des ProtectaCool Racks sind angenommen.' },
];

export function offeneAnnahmen(l, raum) {
  const aus = new Map();
  for (const o of OFFEN) {
    if (!o.gilt(l, raum)) continue;
    for (const regel of o.regeln) aus.set(regel, [...(aus.get(regel) || []), { nr: o.nr, text: o.text }]);
  }
  return aus;
}
