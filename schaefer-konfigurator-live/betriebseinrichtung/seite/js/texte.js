/* =====================================================================
   Kleiderspind BA26 – Texte der Oberfläche (Verkauf, Entscheidungshilfen, Anfrage)
   ---------------------------------------------------------------------
   Namen von Merkmalen und Werten kommen aus dem Produkt (Mitarbeiterbereich); hier stehen nur die ergänzenden Sätze,
   zugeordnet über Merkmal- und Wert-IDs. Unbekannte IDs bleiben einfach ohne Zusatz. Nur belegte Eigenschaften nennen.
   Inhalt: untertitel, schritte, merkmale, werte, farbwirkung, argumente, anfrage
   ===================================================================== */
export const TEXT = {
  untertitel: 'Ihr Garderobenschrank, in 3D abgestimmt auf Raum und Nutzung.',
  schritte: {
    masse: 'Planen Sie Stellfläche und Stauraum je Person: Breite, Anzahl der Abteile und ob jedes Abteil durchgehend oder in zwei Fächer geteilt ist.',
    ausstattung: 'Entscheiden Sie, wie der Spind in Ihrem Umkleideraum steht – passend zu Boden, Reinigung und täglichem Umziehen.',
    farbe: 'Kombinieren Sie Gehäuse und Türen passend zu Ihrer Architektur – einheitlich ruhig oder mit gezieltem Kontrast.',
    innenleben: 'Teilen Sie jedes Abteil selbst ein: Fachböden und Kleiderstangen auf Ihrer Wunschhöhe, eine oder zwei Türen. Oder beschreiben Sie Ihren Wunsch – die KI stellt den Spind zusammen.',
    zusammenfassung: 'Prüfen Sie Ihre Ausführung, bevor Sie anfragen. Jede Angabe lässt sich hier noch ändern.',
    anfrage: 'Nennen Sie uns Ihre Kontaktdaten und die gewünschte Stückzahl. Sie erhalten ein unverbindliches Angebot für genau diese Ausführung.',
  },
  merkmale: {
    abteilbreite: '300 mm nutzt die Wandfläche kompakt, 400 mm bietet spürbar mehr Platz für Jacken und Ausrüstung.',
    'anzahl-abteile': 'Richtet sich nach Teamgröße und Wandlänge.',
    fachhoehe: 'Durchgehend mit Hutboden für lange Kleidung, halb für doppelt so viele Fächer auf derselben Stellfläche.',
    unterbau: 'Boden oder Sockel für einen geschlossenen Abschluss, Füße für Bodenfreiheit, Sitzbank zum Umziehen.',
    tuermuster: 'Wie die Kleidung im Spind belüftet wird – von der feinen S-Lochung bis zur glatten Tür ohne Öffnungen.',
    gehaeusefarbe: 'Fünf ruhige Töne als neutrale Basis für helle und dunkle Raumkonzepte.',
    tuerfarbe: 'Ton in Ton mit dem Gehäuse oder als Akzent – hilfreich, um Bereiche klar zuzuordnen.',
  },
  werte: {
    durchgehend: 'ganze Höhe, mit Hutboden', halb: 'zwei Fächer übereinander',
    bodenstehend: 'direkt auf dem Boden', fuesse: 'auf Stellfüßen', sockel: 'geschlossen zum Boden', sitzbank: 'mit Buchenlatten',
    's-lochung': 'oben und unten', kiemen: 'je drei oben und unten', kiemenfeld: 'feine Felder', lochung: 'senkrechter Streifen', glatt: 'ohne Öffnungen',
  },
  werthilfe: {
    300: 'Nutzt die Wandfläche kompakt, bis zu vier Abteile nebeneinander.', 400: 'Spürbar mehr Platz für Jacken und Ausrüstung.',
    durchgehend: 'Ganze Höhe für lange Kleidung, oben ein Hutboden.', halb: 'Zwei getrennte Fächer übereinander: doppelt so viele Plätze auf derselben Stellfläche.',
    bodenstehend: 'Steht direkt auf dem Boden.', fuesse: 'Bodenfreiheit zum Wischen unter dem Spind.', sockel: 'Geschlossener Abschluss zum Boden.', sitzbank: 'Angebaute Bank mit Buchenlatten zum Umziehen.',
    's-lochung': 'Feine S-förmige Lochung oben und unten in jeder Tür.', kiemen: 'Je drei breite, gepresste Lüftungskiemen oben und unten.', kiemenfeld: 'Felder aus feinen Kiemen oben und unten.',
    lochung: 'Senkrechter Lochstreifen über fast die ganze Türhöhe – viel Luft für feuchte Arbeitskleidung.', glatt: 'Geschlossene Tür ohne Lüftungsöffnungen.',
  },
  farbwirkung: {
    7035: 'Hell, sachlich und vielseitig kombinierbar', 7016: 'Zurückhaltend dunkel mit klarem Kontrast', 9006: 'Kühler Silberton mit metallischem Schimmer',
    9016: 'Klar und offen für helle Umkleideräume', 7021: 'Tiefes Grau mit ruhiger, markanter Wirkung', 5010: 'Kräftiges Blau für klare Akzente',
    3020: 'Deutlicher Akzent für schnelle Orientierung', 1023: 'Klares Gelb mit hoher Sichtbarkeit im Raum', 6027: 'Heller, frischer Grünton für freundliche Räume',
  },
  argumente: [
    { titel: 'Gut belüftet im Alltag', text: 'Lüftung in den Türen nach Wahl – S-Lochung, Kiemen oder Lochstreifen. Kleiderstange mit drei Haken und Drehverschluss gehören dazu.' },
    { titel: 'Im Raum prüfen', text: 'In 3D drehen, in verschiedenen Räumen ansehen oder mit dem iPhone maßstäblich aufstellen.' },
    { titel: 'Persönlich beraten', text: 'Unser Vertrieb meldet sich innerhalb von zwei Werktagen und erstellt Ihr Angebot – auf Wunsch mit Montage.' },
  ],
  anfrage: {
    knopf: 'Unverbindlich anfragen',
    hinweis: 'Kostenlos und unverbindlich. Die Bestätigung mit Ihren Angebotsunterlagen kommt sofort per E-Mail.',
    danke_titel: 'Vielen Dank für Ihre Anfrage',
    danke_text: 'Eine Bestätigung mit Ihren Angebotsunterlagen ist per E-Mail unterwegs.',
    danke_ohne_mail: 'Ihre Anfrage liegt uns vor. Die Bestätigung per E-Mail konnte gerade nicht versendet werden – bitte notieren Sie die Vorgangsnummer.',
    ablauf: [['Prüfung', 'Wir prüfen Ihre Konfiguration und klären offene Punkte.'], ['Persönlicher Kontakt', 'Unser Vertrieb meldet sich innerhalb von zwei Werktagen.'], ['Verbindliches Angebot', 'Mit Lieferzeit, auf Wunsch mit Montage.']],
  },
};
