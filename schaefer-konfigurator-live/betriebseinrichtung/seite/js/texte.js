/* =====================================================================
   Kleiderspind KL26 – Texte der Oberfläche (Verkauf, Entscheidungshilfen, Anfrage)
   ---------------------------------------------------------------------
   Namen von Merkmalen und Werten kommen aus dem Produkt (Mitarbeiterbereich); hier stehen nur die ergänzenden Sätze,
   zugeordnet über Merkmal- und Wert-IDs. Unbekannte IDs bleiben einfach ohne Zusatz. Nur belegte Eigenschaften nennen.
   Inhalt: untertitel, schritte, merkmale, werte, farbwirkung, anfrage
   ===================================================================== */
export const TEXT = {
  untertitel: 'Ihr Garderobenschrank, in 3D abgestimmt auf Raum und Nutzung.',
  schritte: {
    typ: 'Wählen Sie die Bauart: durchgehende Abteile, zwei Fächer übereinander, Schwarz-Weiß-Trennung oder Abteile mit Fachböden.',
    masse: 'Planen Sie Stellfläche und Stauraum je Person: Anzahl der Abteile und Breite je Abteil.',
    ausstattung: 'Türlüftung, Schloss und wie der Spind im Umkleideraum steht – passend zu Boden, Reinigung und täglichem Umziehen.',
    farbe: 'Kombinieren Sie Gehäuse und Türen passend zu Ihrer Architektur – einheitlich ruhig oder mit gezieltem Kontrast.',
    innenleben: 'Teilen Sie jedes Abteil selbst ein: Fachböden und Kleiderstangen auf Ihrer Wunschhöhe, eine oder zwei Türen. Oder beschreiben Sie Ihren Wunsch – die KI stellt den Spind zusammen.',
    zusammenfassung: 'Prüfen Sie Ihre Ausführung, bevor Sie anfragen. Jede Angabe lässt sich hier noch ändern.',
    anfrage: 'Nennen Sie uns Ihre Kontaktdaten und die gewünschte Stückzahl. Sie erhalten ein unverbindliches Angebot für genau diese Ausführung.',
  },
  merkmale: {
    produktgruppe: 'Die Bauart des Spinds – sie bestimmt Türen und Einteilung jedes Abteils.',
    schloss: 'Drehverschluss mit Knauf oder Zylinderschloss mit Schlüssel.',
    abteilbreite: '300 mm nutzt die Wandfläche kompakt, 400 mm bietet spürbar mehr Platz für Jacken und Ausrüstung.',
    'anzahl-abteile': 'Richtet sich nach Teamgröße und Wandlänge.',
    fachhoehe: 'Durchgehend mit Hutboden für lange Kleidung, halb für doppelt so viele Fächer auf derselben Stellfläche.',
    unterbau: 'Boden oder Sockel für einen geschlossenen Abschluss, Füße für Bodenfreiheit, Sitzbank zum Umziehen.',
    tuermuster: 'Wie die Kleidung im Spind belüftet wird: Lochfeld, gepresste Kiemen oder durchgehend gelocht.',
    gehaeusefarbe: 'Fünf ruhige Töne als neutrale Basis für helle und dunkle Raumkonzepte.',
    tuerfarbe: 'Ton in Ton mit dem Gehäuse oder als Akzent – hilfreich, um Bereiche klar zuzuordnen.',
  },
  werte: {
    kl26: 'Hutboden und Kleiderstange', 'kl26-g': 'zwei Fächer je Abteil', 'kl26-sw': 'Straße und Arbeit getrennt',
    'kl26-w4fb': 'links Kleidung, rechts Fächer', 'kl26-w8fb': 'Fächer links und rechts',
    dv: 'mit Knauf', zs: 'mit Schlüssel',
    durchgehend: 'ganze Höhe, mit Hutboden', halb: 'zwei Fächer übereinander',
    bodenstehend: 'direkt auf dem Boden', fuesse: 'auf Stellfüßen', sockel: 'geschlossen zum Boden', sitzbank: 'mit Buchenlatten',
    's-lochung': 'Lochfeld oben und unten', kiemen: 'je drei oben und unten', lochung: 'senkrechter Lochstreifen',
  },
  werthilfe: {
    kl26: 'Je Abteil eine durchgehende Tür, innen Hutboden, Kleiderstange und drei Haken.', 'kl26-g': 'Zwei Türen übereinander: doppelt so viele Fächer auf derselben Stellfläche.',
    'kl26-sw': 'Doppel-Abteil für eine Person: links Straßen-, rechts Arbeitskleidung, durch die Mittelwand getrennt.',
    'kl26-w4fb': 'Doppel-Abteil: links Hutboden und Kleiderstange, rechts vier Fachböden.', 'kl26-w8fb': 'Doppel-Abteil mit je vier Fachböden links und rechts.',
    dv: 'Drehverschluss mit Knauf.', zs: 'Zylinderschloss mit Schlüssel.',
    300: 'Nutzt die Wandfläche kompakt, bis zu vier Abteile nebeneinander.', 400: 'Spürbar mehr Platz für Jacken und Ausrüstung.',
    durchgehend: 'Ganze Höhe für lange Kleidung, oben ein Hutboden.', halb: 'Zwei getrennte Fächer übereinander: doppelt so viele Plätze auf derselben Stellfläche.',
    bodenstehend: 'Steht direkt auf dem Boden.', fuesse: 'Bodenfreiheit zum Wischen unter dem Spind.', sockel: 'Geschlossener Abschluss zum Boden.', sitzbank: 'Angebaute Bank mit Buchenlatten zum Umziehen.',
    's-lochung': 'Lochfeld oben und unten in jeder Tür.', kiemen: 'Je drei gepresste Lüftungskiemen oben und unten.',
    lochung: 'Senkrechter Lochstreifen über fast die ganze Türhöhe – viel Luft für feuchte Arbeitskleidung.',
  },
  farbwirkung: {
    7035: 'Hell, sachlich und vielseitig kombinierbar', 7016: 'Zurückhaltend dunkel mit klarem Kontrast', 9006: 'Kühler Silberton mit metallischem Schimmer',
    9016: 'Klar und offen für helle Umkleideräume', 7021: 'Tiefes Grau mit ruhiger, markanter Wirkung', 5010: 'Kräftiges Blau für klare Akzente',
    3020: 'Deutlicher Akzent für schnelle Orientierung', 1023: 'Klares Gelb mit hoher Sichtbarkeit im Raum', 6027: 'Heller, frischer Grünton für freundliche Räume',
  },
  anfrage: {
    knopf: 'Unverbindlich anfragen',
    hinweis: 'Kostenlos und unverbindlich. Die Bestätigung mit Ihren Angebotsunterlagen kommt sofort per E‑Mail.',
    danke_titel: 'Vielen Dank für Ihre Anfrage',
    danke_text: 'Eine Bestätigung mit Ihren Angebotsunterlagen ist per E-Mail unterwegs.',
    danke_ohne_mail: 'Ihre Anfrage liegt uns vor. Die Bestätigung per E-Mail konnte gerade nicht versendet werden – bitte notieren Sie die Vorgangsnummer.',
    ablauf: [['Prüfung', 'Wir prüfen Ihre Konfiguration und klären offene Punkte.'], ['Persönlicher Kontakt', 'Unser Vertrieb meldet sich innerhalb von zwei Werktagen.'], ['Verbindliches Angebot', 'Mit Lieferzeit, auf Wunsch mit Montage.']],
  },
};
