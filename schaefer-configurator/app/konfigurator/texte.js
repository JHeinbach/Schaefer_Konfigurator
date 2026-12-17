/* =====================================================================
   Konfigurator – feste Texte rund um die Anfrage
   ---------------------------------------------------------------------
   Gelten für alle Produkte; Produkttexte stehen im Paket (produkt.json).
   Inhalt: TEXT.anfrage (Knopf, Hinweis, Dank, Ablauf nach dem Senden)
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (Anfrageformular). „zwei Werktage“ steht auch in den Mails und im PDF (server/vorlagen/).
export const TEXT = {
  anfrage: {
    knopf: 'Unverbindlich anfragen',
    hinweis: 'Kostenlos und unverbindlich. Die Bestätigung mit Ihren Angebotsunterlagen kommt sofort per E‑Mail.',
    danke_titel: 'Vielen Dank für Ihre Anfrage',
    danke_text: 'Eine Bestätigung mit Ihren Angebotsunterlagen ist per E-Mail unterwegs.',
    danke_ohne_mail: 'Ihre Anfrage liegt uns vor. Die Bestätigung per E-Mail konnte gerade nicht versendet werden – bitte notieren Sie die Vorgangsnummer.',
    ablauf: [['Prüfung', 'Wir prüfen Ihre Konfiguration und klären offene Punkte.'], ['Persönlicher Kontakt', 'Unser Vertrieb meldet sich innerhalb von zwei Werktagen.'], ['Verbindliches Angebot', 'Mit Preisen und Lieferzeit.']],
  },
};
