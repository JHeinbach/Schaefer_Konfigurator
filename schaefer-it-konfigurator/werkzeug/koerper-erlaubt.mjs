/* =====================================================================
   Listen für koerper-pruefen.mjs
   ---------------------------------------------------------------------
   ERLAUBT: Teile, die auch in Wirklichkeit ineinandergreifen (gepresste Dichtung, Gewinde, Stift in der Bohrung, Schweißpunkt).
   BEKANNT: echte Fehler, die noch offen sind. Sie werden gemeldet, halten die Prüfung aber nicht an. Nach dem Beheben Eintrag löschen.
   Eintrag: { a, b, grund, bis, id }. a und b sind Suchmuster für die Teilenamen (Reihenfolge egal), bis = größte Tiefe in mm,
   id = Suchmuster für Produkt, geraet oder raum, achse: nur wenn beide Teile auf einer Achse sitzen oder ihre Achsen sich schneiden, offen: nur in der Bewegung, nie geschlossen,
   technik: nur wenn beide Teile zu IT-Geräten gehören. Alles andere wird im Modell behoben, nicht hier eingetragen.
   ===================================================================== */
const LEITUNG = /Vorlauf|Rücklauf|Abgang|schlauch|Sammler|Verteilerrohr|Rohrbogen|Kernrohr|Kondensat|Entleerung|Sauggas|[Ll]eitung$/;
const ARMATUR = /fitting|erschraubung|Kugelhahn$|[Vv]entil$|Überwurfmutter|sensor|fühler|zähler|Stutzen|stutzen|[Aa]nschluss|Klemmstelle|Pumpe|filter|Rohrkappe|Flansch|flansch|Muffe|Tülle/;
export const ERLAUBT = [
  { a: LEITUNG, b: ARMATUR, achse: true, grund: 'Rohr sitzt in der Armatur' },
  { a: /^Anschlussleitung$/, b: /^(Zugentlastung|Knickschutz(tülle)?|Hutmutter|Kabelverschraubung.*)$/, achse: true, grund: 'Anschlussleitung steckt in der Verschraubung oder im Knickschutz' },
  { a: /erschraubung$|zähler$|Kugelhahn$|[Vv]entil$|Anschluss$/, b: /erschraubung$|zähler$|Kugelhahn$|[Vv]entil$|Anschluss$|abscheider$/, achse: true, grund: 'Armaturen einer Leitung sind miteinander verschraubt' },
  { a: /^(Hebelachse|Antriebswelle|Ventilspindel)$/, b: /erschraubung$|Kugelhahn$|[Vv]entil$/, achse: true, grund: 'Welle steckt in der Armatur' },
  { a: LEITUNG, b: LEITUNG, achse: true, grund: 'Rohrverbindung oder Abzweig' },
  { a: /^Ansaug(rohr|stutzen)$/, b: /^(T-Stück|Rohrkappe|Dachdurchführung|Ansaugrohr)$/, achse: true, grund: 'Ansaugrohr sitzt im Formstück oder zweigt ab' },
  { a: /^Fensterrahmen$/, b: /^Sichtfenster/, bis: 3.1, grund: 'Scheibe sitzt in der Nut des Rahmens' },
  { a: /^Türdrücker$/, b: /^Türdrücker Rosette$/, bis: 4.1, grund: 'Drückerhals steckt in der Rosette' },
  { a: /^Brandschott$/, b: /^(Trassen.*|Rippe|Seitenwand|Verbinder)$/, grund: 'Weichschott ist um die Trasse gefüllt' },
  { a: /^Vorreiberwelle$/, b: /^Vorreiber/, achse: true, grund: 'Welle des Vorreibers' },
  { a: /^Kernrohr$/, b: /^Lamellenpaket$/, bis: 6, grund: 'Rohre gehen durch die Lamellen' },
  { a: /^Drehstift$/, b: /^Lagerblech$/, bis: 1.5, grund: 'Stift dreht im Lagerblech' },
  { a: /Spindel/, b: /^(Boden|Sockelblende.*)$/, bis: 1.6, grund: 'Spindel im Gewinde' },
  { a: /^Schutzgitter$/, b: /^Schutzgitter$/, achse: true, grund: 'verschweißte Gitterstäbe' },
  { a: /^(Türdichtung|Dichtung$)/, b: /^(Pfosten|Holm|Bodenrahmen$|Dach$)/, bis: 1.5, grund: 'Dichtung liegt gepresst am Rahmen an' },
  { a: /^Zahnscheibe$/, b: /^Schließstange/, bis: 3.2, grund: 'Zahnscheibe greift in die Zahnung der Stange' },
  { a: /^Erdungsbolzen Schweißstelle$/, b: /^(Fronttür|Rücktür).* Blech$/, bis: 1.6, grund: 'Schweißpunkt' },
  { a: /^(Gerätegehäuse|Einsatz)$/, b: /(Buchse|Modul|Kupplung|Stecker)$/, technik: true, grund: 'IT-Technik ist nur Ansicht: Die Buchse sitzt im Gehäuse, das als voller Körper gezeichnet ist' },
  { a: /^Kennring$/, b: /^Kühlmittelkupplung$/, technik: true, grund: 'Ring auf der Kupplung' },
  { a: /./, b: /./, bis: 2.5, technik: true, grund: 'IT-Technik ist nur Ansicht: aufgesetzte Frontteile liegen flach aufeinander' },
  { a: /^Anschlagleiste$/, b: /^(Fronttür|Rücktür) (links|rechts) Blech$/, bis: 1.6, offen: true, grund: 'Der Flügel mit dem Schloss öffnet zuerst, in der Ansicht bewegen sich beide zugleich' },
];

export const BEKANNT = [
  { a: /^Halter( Lasche)?$/, b: /^Kabelverschraubung M20$/, bis: 3.2, id: /^ocp-rack$/, grund: 'InRack DLC Standard und Manifold 1800 im OCP Rack: Lage der Verschraubung aus der Bedienungsanleitung S. 16, Lage des Manifolds aus der Norm; der Halter ist für den IS-1 gemacht. Klärung mit SCHÄFER' },
  { a: /^(Scharnier (Türlappen|Rahmenteil)|Anlaufscheiben|Hutmutter)$/, b: /^(Scharnier (Türlappen|Rahmenteil)|Anlaufscheiben|Hutmutter)$/, bis: 5.5, id: /^(micro-dc|mini-dc|einhausung|raum)$/, grund: 'Geteilte Türen angereihter Schränke, Band an Band: Die Rolle ragt nach den eingemessenen Fotos 2,2 mm über das Rastermaß. Klärung mit SCHÄFER (docs/IS1-VERMESSUNG.md)' },
];
