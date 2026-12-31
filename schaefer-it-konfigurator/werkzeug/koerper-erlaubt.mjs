/* =====================================================================
   Listen für koerper-pruefen.mjs
   ---------------------------------------------------------------------
   ERLAUBT: Teile, die auch in Wirklichkeit ineinandergreifen (gepresste Dichtung, Gewinde, Stift in der Bohrung, Schweißpunkt).
   BEKANNT: echte Fehler, die noch offen sind. Sie werden gemeldet, halten die Prüfung aber nicht an. Nach dem Beheben Eintrag löschen.
   Eintrag: { a, b, grund, bis, id }. a und b sind Suchmuster für die Teilenamen (Reihenfolge egal), bis = größte Tiefe in mm,
   id = Suchmuster für Produkt, geraet oder raum, achse: nur wenn beide Teile auf einer Achse sitzen oder ihre Achsen sich schneiden. Alles andere wird im Modell behoben, nicht hier eingetragen.
   ===================================================================== */
const LEITUNG = /Vorlauf|Rücklauf|Abgang|schlauch|Sammler|Verteilerrohr|Rohrbogen|Kernrohr|Kondensat|Entleerung|Sauggas|[Ll]eitung$/;
const ARMATUR = /fitting|erschraubung|Kugelhahn$|ventil$|Überwurfmutter|sensor|zähler|Stutzen|stutzen|anschluss|Klemmstelle|Pumpe|filter|Rohrkappe|Flansch|flansch|Muffe|Tülle/;
export const ERLAUBT = [
  { a: LEITUNG, b: ARMATUR, achse: true, grund: 'Rohr sitzt in der Armatur' },
  { a: LEITUNG, b: LEITUNG, achse: true, grund: 'Rohrverbindung oder Abzweig' },
  { a: /^Kernrohr$/, b: /^Lamellenpaket$/, bis: 6, grund: 'Rohre gehen durch die Lamellen' },
  { a: /^Drehstift$/, b: /^Lagerblech$/, bis: 1.5, grund: 'Stift dreht im Lagerblech' },
  { a: /Spindel/, b: /^(Boden|Sockelblende.*)$/, bis: 1.6, grund: 'Spindel im Gewinde' },
  { a: /^Schutzgitter$/, b: /^Schutzgitter$/, achse: true, grund: 'verschweißte Gitterstäbe' },
  { a: /^Türdichtung/, b: /^(Pfosten|Holm)/, bis: 1.5, grund: 'Dichtung liegt gepresst am Rahmen an' },
  { a: /^Zahnscheibe$/, b: /^Schließstange/, bis: 3.2, grund: 'Zahnscheibe greift in die Zahnung der Stange' },
  { a: /^Erdungsbolzen Schweißstelle$/, b: /^(Fronttür|Rücktür).* Blech$/, bis: 1.6, grund: 'Schweißpunkt' },
  { a: /^Deckelklammer$/, b: /^Deckel$/, bis: 2.6, grund: 'Klammer umgreift den Deckel' },
];

export const BEKANNT = [
];
