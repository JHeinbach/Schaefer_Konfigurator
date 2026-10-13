/* Hilfe & Anleitung – Schritt für Schritt, in einfacher Sprache.
   Gleicher Inhalt wie docs/HANDBUCH-MITARBEITER.md (Kurzfassung). */
import { pageHead, $, $$, esc, icon } from './app.js';
import { debounce } from '../ui.js';

const L = (href, text) => `<a href="${href}">${text}</a>`;
const GUIDES = [
  { sec: 'Tagesgeschäft', items: [
    { t: 'Eine neue Anfrage bearbeiten', k: 'anfrage vorgang status bearbeiten angebot', steps: [
      `Links auf ${L('/intern/vorgaenge?status=uebermittelt', '„Anfragen &amp; Vorgänge“')} klicken. Neue Anfragen haben den blauen Status <b>übermittelt</b>.`,
      'Die Anfrage anklicken. Rechts sehen Sie Kunde, Endproduktnummer, Stückliste und Preis.',
      'Oben „<b>Mir zuweisen</b>“ wählen – so wissen die Kollegen, dass Sie sich kümmern.',
      'Status auf <b>in Bearbeitung</b> setzen.',
      'Für SAP: „<b>Exportieren</b>“ → „SAP (CSV)“ oder „SAP-IDoc“ wählen. Die Stückliste enthält alle SAP-Materialnummern.',
      'Wenn das Angebot raus ist: Status <b>Angebot erstellt</b> wählen und optional die Angebotsnummer als Nachricht eintragen.',
    ], tip: 'Der Kunde sieht jeden Statuswechsel in seinem Kundenportal. Interne Notizen sieht er nicht.' },
    { t: 'Dem Kunden eine Rückfrage stellen', k: 'rückfrage nachricht kunde frage', steps: [
      'Vorgang öffnen.', 'Unten bei „Nachrichten“ die Frage eintippen.', '„<b>Als Rückfrage senden</b>“ wählen. Der Status wechselt auf <b>Rückfrage</b>.',
      'Der Kunde sieht die Frage im Portal und kann antworten oder die Konfiguration ändern. Seine Antwort erscheint im Vorgang.',
    ] },
    { t: 'Für einen Kunden am Telefon konfigurieren', k: 'telefon konfigurieren für kunden vorgang anlegen', steps: [
      `Die ${L('/', 'Produktwelt')} öffnen (Sie bleiben angemeldet).`, 'Produkt wählen und gemeinsam mit dem Kunden zusammenstellen.',
      'Unten „<b>Als Vorgang anlegen</b>“ klicken und den Kunden auswählen.', 'Der Vorgang erscheint beim Kunden im Portal – er kann ihn prüfen und übermitteln.',
    ] },
    { t: 'Einen neuen Kunden anlegen', k: 'kunde anlegen kundennummer zugangscode portal', steps: [
      `${L('/intern/kunden/neu', '„Kunden“ → „Neuen Kunden anlegen“')} öffnen.`, '<b>Kundennummer aus SAP</b> und Firma eintragen (Pflicht). Rabatt in Prozent ist optional – er wird im Konfigurator automatisch abgezogen.',
      '„Kunden anlegen“ klicken. Es erscheint ein <b>Zugangscode</b>.', 'Den Code dem Kunden mitteilen: „Text kopieren“ oder „E-Mail vorbereiten“. Der Code wird nur einmal angezeigt.',
      'Der Kunde meldet sich unter /portal mit Kundennummer und Zugangscode an und legt ein eigenes Passwort fest.',
    ], tip: 'Kunde hat das Passwort vergessen? Kunde öffnen → „Neuen Zugangscode erzeugen“.' },
    { t: 'Aus einer Gast-Anfrage einen Kunden machen', k: 'gast anfrage kunde übernehmen', steps: [
      'Gast-Anfragen haben keinen Kunden. Vorgang öffnen → „<b>Kunden daraus anlegen</b>“ (oder „Bestehendem Kunden zuordnen“).', 'Die Kontaktdaten sind schon eingetragen. Kundennummer aus SAP ergänzen und speichern.', 'Die Anfrage wird automatisch dem neuen Kunden zugeordnet.',
    ] },
  ] },
  { sec: 'Produkte pflegen (ohne Programmieren)', items: [
    {t:'Eigenes 3D-Modell mit Türen, Auszügen oder Hub pflegen',k:'glb modell upload tür schublade bewegung animation modular',steps:[
      '„Produkte pflegen“ → „Produkt anlegen“ → „Eigenes 3D-Modell hochladen“. Bestehendes Produkt: „Bearbeiten“ → Schritt 2 „Bilder &amp; 3D“.',
      'GLB-Datei hochladen oder aus der Medienbibliothek wählen. Alle Texturen müssen eingebettet sein. Die Prüfung erkennt Bauteile, Materialien und Animationen.',
      'Unter „Bauteile ein-/ausblenden“ die Auswahlbedingungen festlegen. Unter „Farben“ das Material mit dem gewünschten Farbmerkmal verbinden.',
      '„Funktion hinzufügen“: benanntes Bauteil wählen, verständliche Bezeichnung, Drehen oder Verschieben, Achse und Grenzen eingeben. Wege/Drehpunkte in mm, Winkel in Grad.',
      'Unter der 3D-Vorschau die Funktion testen. Bei einer Tür muss der Ursprung oder eingetragene Drehpunkt am Scharnier liegen; bei einem Auszug die Verschieberichtung prüfen.',
      'Schritte 3 bis 7 für Auswahl, zulässige Kombinationen, Artikel und Prüfung bearbeiten. Erst danach Schritt 8 freigeben.'
    ],tip:'Speichern veröffentlicht noch nichts. Rote Fehler müssen vor der Freigabe behoben werden. Geprüfte technische Unterlagen bleiben für Maße und Mechanik erforderlich.'},
    {t:'Gleichzeitige Bearbeitung und Arbeitsstände',k:'konflikt speichern historie version wiederherstellen',steps:[
      'Bei „Gleichzeitig geändert“ bleiben Ihre Eingaben auf dem Bildschirm erhalten. „Stand vergleichen“ zeigt den neueren Stand.',
      '„Eingaben sichern“ speichert Ihre Eingaben als Datei. Sie können Ihren Stand auch als separates Produkt kopieren.',
      'Schritt 8 enthält freigegebene Versionen und gespeicherte Arbeitsstände. „Zurückholen“ erstellt einen Entwurf; Kunden sehen weiter die veröffentlichte Version.'
    ]},
    {t:'Eine Veröffentlichung terminieren',k:'planen veröffentlichen termin kalender freigabe',steps:[
      'Schritt 8 → „Veröffentlichen ab“ und optional „Sichtbar bis“ einstellen. Ohne Startzeit erfolgt die Freigabe sofort.',
      'Die bestehende Kundenversion bleibt bis zum Termin sichtbar. „Veröffentlichungen“ zeigt den Plan.',
      '„Planung aufheben“ stoppt den geplanten Wechsel. Die Version bleibt in der Historie erhalten.'
    ]},
    { t: 'Das Prinzip: Entwurf → Vorschau → Freigeben', k: 'entwurf freigabe live version prinzip', steps: [
      'Jede Änderung an einem Produkt landet zuerst im <b>Entwurf</b>. Kunden sehen weiter den bisherigen Stand.',
      'Gespeichert wird automatisch (Anzeige links unten im Editor: „Entwurf gespeichert“).',
      'Mit „<b>Vorschau öffnen</b>“ sehen Sie den Entwurf genau so, wie ihn Kunden sehen würden – inklusive 3D-Modell und Preisen.',
      'Erst mit „<b>Freigeben</b>“ geht der Entwurf live. Jede Freigabe ist eine Version, die man jederzeit zurückholen kann.',
    ], tip: 'Sie können nichts kaputt machen: Solange Sie nicht freigeben, ändert sich für Kunden nichts. Und auch nach der Freigabe kann die Vorversion mit einem Klick zurückgeholt werden.' },
    { t: 'Einen Preis ändern', k: 'preis ändern artikelnummer', steps: [
      `${L('/intern/produkte', 'Produkte pflegen')} → Produkt öffnen → Schritt <b>5 „Artikelnummern &amp; Preise“</b>.`, 'Über die Filter oben die richtige Zeile finden (z. B. Breite 1.055 mm, Farbe Lichtgrau).',
      'Preis in der Spalte „Preis netto €“ ändern. Komma ist erlaubt (z. B. 349,90).', 'Schritt <b>8 „Freigeben“</b> → kurze Notiz („Preis angepasst“) → „Jetzt freigeben“.',
    ], tip: 'Viele Preise auf einmal ändern: Knopf „Preise ändern (%)“ – oder die Preisliste aus SAP importieren (siehe unten).' },
    { t: 'Die jährliche Preisrunde aus SAP übernehmen', k: 'preisrunde preisliste sap import alle preise', steps: [
      'In SAP die Preisliste (Material und Preis) als Excel oder CSV speichern.', `${L('/intern/import?modus=preisliste', '„SAP-Liste importieren“')} → „Preise aktualisieren (alle Produkte)“ → Weiter.`,
      'Datei hineinziehen. Prüfen, dass die Spalten „Artikelnummer“ und „Preis“ richtig zugeordnet sind.', '„Jetzt übernehmen“. Die Preise gelten sofort für alle Produkte, in denen die Nummer vorkommt.',
    ], tip: 'Zum Üben gibt es eine Beispieldatei auf der Import-Seite.' },
    { t: 'Eine neue Farbe (oder Breite) hinzufügen', k: 'neue farbe wert breite hinzufügen merkmal', steps: [
      'Produkt öffnen → Schritt <b>3 „Auswahlmöglichkeiten“</b> → z. B. „Farbe“ aufklappen.', '„<b>Wert hinzufügen</b>“ → Anzeigename (z. B. „Enzianblau RAL 5010“), Code und SAP-Wert eintragen. Bei Farben die RAL-Farbe wählen – das 3D-Modell färbt sich dann automatisch.',
      'Schritt <b>5 „Artikelnummern &amp; Preise“</b> → „Fehlende Kombinationen“ → „leere Zeilen anlegen“. Dort die SAP-Nummern und Preise eintragen (oder per SAP-Import „Bestehendes Produkt ergänzen“).',
      'Schritt <b>7 „Prüfen &amp; Testen“</b> → Vorschau ansehen → Schritt 8 Freigeben.',
    ], tip: 'Kombinationen ohne Artikelnummer sind für Kunden automatisch gesperrt – es kann also nichts bestellt werden, was es nicht gibt.' },
    { t: 'Ein neues Produkt aus einer SAP-Materialliste anlegen', k: 'neues produkt sap materialliste import', steps: [
      'In SAP die Materialliste mit den Merkmalsspalten (Breite, Höhe, Tiefe, Farbe …), Materialnummer, Kurztext und Preis als Excel speichern.',
      `${L('/intern/import?modus=neu', '„SAP-Liste importieren“')} → „Neues Produkt aus Materialliste“ → Datei hochladen.`,
      'Spalten prüfen: Jede Merkmalsspalte wird zu einer Auswahlmöglichkeit. Produktname und Bereich eintragen; bei „3D-Darstellung“ z. B. „Schrank“ wählen.',
      '„Jetzt übernehmen“ → „Produkt im Editor öffnen“. Texte, Bilder und Regeln ergänzen, Vorschau ansehen, freigeben.',
    ] },
    { t: 'Ein neues Produkt ohne SAP-Liste anlegen', k: 'neues produkt anlegen kopie vorlage', steps: [
      `${L('/intern/produkte/neu', '„Produkte pflegen“ → „Neues Produkt“')}.`, 'Am einfachsten: „<b>Kopie eines Produkts</b>“ einer ähnlichen Baureihe. Oder „Schrank (3D-Baukasten)“.',
      'Name eingeben → „Entwurf anlegen“. Der Editor führt Sie durch 8 Schritte – oben links sehen Sie, wo noch etwas fehlt (rote Zahl = Fehler).',
    ] },
    { t: 'Bilder hochladen und das Titelbild festlegen', k: 'bild foto hochladen titelbild', steps: [
      'Produkt öffnen → Schritt <b>2 „Bilder &amp; 3D“</b>.', 'Bilder in das Feld „Bilder hochladen“ ziehen. Das erste Bild ist das Titelbild in der Produktwelt; mit dem Pfeil verschieben Sie Bilder nach vorne.',
      'Alternativ: Mit „<b>Als Produktbild übernehmen</b>“ wird ein Bild direkt aus der 3D-Ansicht erzeugt.',
    ] },
    { t: 'Ein eigenes 3D-Modell (aus CAD) verwenden', k: '3d modell glb cad blender', steps: [
      'Im CAD (z. B. SolidWorks, Inventor) oder in Blender das Modell als <b>.glb</b> exportieren. Maßeinheit Meter, Boden auf Höhe 0.',
      'Bauteile, die je nach Auswahl sichtbar sein sollen, sprechend benennen (z. B. „Tuer_links“, „Schublade_1“).', 'Produkt → Schritt 2 → „Eigenes 3D-Modell (GLB)“ → Datei hochladen.',
      '„Bauteile ein-/ausblenden“: Bauteilname wählen und festlegen, wann es sichtbar ist. „Farben aus der Auswahl“: Materialname im Modell einer Auswahlmöglichkeit zuordnen.',
    ], tip: 'Für Schränke, Spinde, Tische, Container und Lochbleche ist der 3D-Baukasten meist besser: Er passt sich jeder Breite und Höhe automatisch an.' },
    { t: 'Eine Regel anlegen („passt nicht zusammen“)', k: 'regel kombination sperren erlauben', steps: [
      'Produkt → Schritt <b>4 „Regeln“</b> → „Neue Regel“.', '<b>Wenn</b>: Auswahlmöglichkeit und Wert(e) wählen, z. B. „Gestell ist elektrisch“.',
      '<b>dann</b>: z. B. „Gestellfarbe nur erlauben Weißaluminium“. Mögliche Wirkungen: nur erlauben, nicht erlauben, festlegen auf, ausblenden, höchstens/mindestens.',
      'Eine kurze <b>Begründung</b> schreiben – Kunden sehen sie, wenn sie etwas Unmögliches wählen.', 'Oben steht die Regel noch einmal als Satz. Mit der Vorschau ausprobieren.',
    ] },
    { t: 'Ein Produkt vorübergehend offline nehmen', k: 'offline archivieren ausblenden', steps: [
      'Produkt → Schritt <b>8</b> → „Offline nehmen“. Kunden sehen das Produkt nicht mehr, gespeicherte Konfigurationen bleiben erhalten.', 'Mit „Wieder live schalten“ ist es zurück. „Archivieren“ entfernt es dauerhaft aus allen Listen.',
    ] },
    { t: 'Etwas rückgängig machen', k: 'rückgängig version zurückholen fehler', steps: [
      'Noch nicht freigegeben? Schritt 8 → „<b>Entwurf verwerfen</b>“. Alles ist wieder wie in der Live-Version.', 'Schon freigegeben? Schritt 8 → bei der gewünschten Version „<b>Als Entwurf zurückholen</b>“ → dann freigeben.',
    ] },
    { t: 'Ein Produkt zu einem Termin live schalten', k: 'termin live ab datum messe', steps: [
      'Schritt 8 → bei „Live ab“ Datum und Uhrzeit wählen → „Jetzt freigeben“.', 'Bis zu diesem Zeitpunkt sehen Kunden die bisherige Version bzw. nichts.',
    ] },
  ] },
  { sec: 'Verwaltung', items: [
    { t: 'Einen neuen Kollegen anlegen', k: 'benutzer kollege anlegen rolle passwort', steps: [
      `${L('/intern/benutzer', '„Benutzer &amp; Rechte“')} → „Neuer Benutzer“.`, 'Name eingeben (Benutzername wird vorgeschlagen) und Rolle wählen: <b>Vertrieb</b> (Anfragen, Kunden), <b>Produktmanagement</b> (Produkte, Import, Freigabe), <b>Verwaltung</b> (alles) oder <b>Nur ansehen</b>.',
      'Das Startpasswort persönlich weitergeben. Bei der ersten Anmeldung wird ein eigenes Passwort festgelegt.',
    ] },
    { t: 'Wer hat was geändert?', k: 'protokoll änderung wer', steps: [`Unter ${L('/intern/protokoll', '„Protokoll“')} steht jede Freigabe, jeder Import, jede neue Kundin und jeder neue Kunde mit Datum und Person.`, 'Im Produkt-Editor zeigt Schritt 8 zusätzlich alle Versionen mit Notiz.'] },
    { t: 'Die Schrift ist zu klein', k: 'schrift groß lesen', steps: ['Links unten „<b>Große Schrift</b>“ anhaken. Die Einstellung bleibt für Ihr Konto gespeichert.', 'Zusätzlich hilft im Browser <b>Strg und +</b> (Mac: <b>⌘ und +</b>).'] },
  ] },
];
const TERMS = [
  ['Auswahlmöglichkeit', 'Eine Frage an den Kunden, z. B. „Breite“. In SAP heißt das <b>Merkmal</b>.'], ['Wert', 'Eine Antwort, z. B. „1.055 mm“. In SAP: <b>Merkmalswert</b>.'],
  ['Grundartikel', 'Das Hauptprodukt mit SAP-Materialnummer, z. B. der Schrank selbst. Welche Nummer gilt, ergibt sich aus der Artikeltabelle.'], ['Zusatzposition', 'Zubehör, das bei bestimmter Auswahl in die Stückliste kommt (z. B. zusätzliche Fachböden).'],
  ['Endproduktnummer', 'Eindeutige Nummer für genau diese Zusammenstellung. Ist die Zusammenstellung ein Katalogartikel, ist es dessen SAP-Nummer; sonst z. B. <span class="mono">FS-7KQ2M9XA-T</span>. Gleiche Auswahl ergibt immer dieselbe Nummer.'],
  ['Typenschlüssel', 'Lesbare Kurzform der Auswahl aus den Codes, z. B. <span class="mono">FS-W-520-1950-1055-T-111</span>.'], ['Entwurf', 'Ihre Arbeitskopie eines Produkts. Für Kunden unsichtbar, bis Sie freigeben.'],
  ['Freigabe / Version', 'Macht den Entwurf zur Live-Version. Jede Freigabe wird mit Nummer, Datum, Person und Notiz gespeichert.'], ['Vorgang', 'Eine gespeicherte oder übermittelte Konfiguration mit Nummer (z. B. K26-00012), Status und Nachrichten.'],
  ['3D-Baukasten', 'Erzeugt das 3D-Modell automatisch aus Maßen und Auswahl. Keine 3D-Kenntnisse nötig.'], ['IDoc', 'Standard-Dateiformat für den Datenaustausch mit SAP (hier: ORDERS05 mit Variantenkonfiguration).'],
];

export async function render(el) {
  el.innerHTML = `${pageHead({ title: 'Hilfe & Anleitung', lead: 'Schritt-für-Schritt-Anleitungen für alle Aufgaben. Tippen Sie ein Stichwort ein, z. B. „Preis“, „Farbe“ oder „Kunde“.' })}
    <div class="toolbar"><div class="search" style="max-width:560px;flex:1">${icon('search')}<input class="input" id="hs" placeholder="Wobei brauchen Sie Hilfe?" autofocus></div></div>
    <div id="guides"></div>
    <div class="card box" style="margin-top:24px"><h2>Begriffe kurz erklärt</h2><dl class="kv">${TERMS.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b}</dd>`).join('')}</dl></div>
    <div class="helpbox" style="margin-top:20px">${icon('phone')}<div><b>Nicht weitergekommen?</b>Ausführliches Handbuch: <span class="mono">docs/HANDBUCH-MITARBEITER.md</span>. Bei technischen Problemen wenden Sie sich an die IT bzw. die Verwaltung (Rolle „Verwaltung“).</div></div>`;
  const paint = (s = '') => {
    const q = s.trim().toLowerCase();
    const html = GUIDES.map(g => {
      const items = g.items.filter(x => !q || (x.t + ' ' + x.k + ' ' + x.steps.join(' ')).toLowerCase().includes(q));
      if (!items.length) return '';
      return `<h2 style="margin:22px 0 10px;font-size:1.15rem">${esc(g.sec)}</h2>${items.map(x => `<details class="charbox" ${q ? 'open' : ''}><summary><span>${icon('help')}</span><span class="t" style="font-size:1.05rem">${esc(x.t)}</span><span></span></summary><div class="inner"><ol style="padding-left:22px;display:grid;gap:8px;margin:12px 0;line-height:1.55">${x.steps.map(st => `<li>${st}</li>`).join('')}</ol>${x.tip ? `<div class="note ok">${icon('info')}<span><b>Tipp:</b> ${x.tip}</span></div>` : ''}</div></details>`).join('')}`;
    }).join('');
    $('#guides').innerHTML = html || `<p class="muted" style="margin-top:20px">Keine Anleitung zu „${esc(s)}“ gefunden. Versuchen Sie ein anderes Wort.</p>`;
  };
  $('#hs').oninput = debounce(e => paint(e.target.value), 150);
  paint();
}
