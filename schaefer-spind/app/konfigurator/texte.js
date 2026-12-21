/* =====================================================================
   Konfigurator – feste Texte rund um die Anfrage
   ---------------------------------------------------------------------
   Gelten für alle Produkte; Produkttexte stehen im Paket (produkt.json).
   Inhalt: TEXT.anfrage (Knopf, Hinweis, Dank, Ablauf nach dem Senden)
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (Anfrageformular). „zwei Werktage“ bei Änderung auch der Agentur für ihre E-Mails mitteilen.
export const TEXT = {
  anfrage: {
    knopf: 'Unverbindlich anfragen',
    hinweis: 'Kostenlos und unverbindlich. Wir melden uns mit Ihrem Angebot.',
    danke_titel: 'Vielen Dank für Ihre Anfrage',
    danke_text: 'Eine Bestätigung ist per E-Mail unterwegs.',
    danke_ohne_mail: 'Ihre Anfrage liegt uns vor. Bitte notieren Sie die Vorgangsnummer – wir melden uns bei Ihnen.',
    ablauf: [['Prüfung', 'Wir prüfen Ihre Konfiguration und klären offene Punkte.'], ['Persönlicher Kontakt', 'Unser Vertrieb meldet sich innerhalb von zwei Werktagen.'], ['Verbindliches Angebot', 'Mit Preisen und Lieferzeit.']],
  },
};
