/* =====================================================================
   SCHÄFER Konfigurator Live – Produktprüfung für den Produkt-Assistenten
   ---------------------------------------------------------------------
   Inhalt
     1. Schritte des Assistenten (Reihenfolge, Titel)
     2. checkProduct(def) – alle Befunde mit Schritt, Erklärung und Lösungsweg
     3. Zusatzregeln der Live-Umgebung (strenger als die Plattform):
        • Jede Regel braucht eine Begründung für Kunden (sonst kein Veröffentlichen)
        • Unvollständige Regeln (kein Wert gewählt) werden als Fehler gemeldet
        • Leere Artikeltabelle wird mit klarer Handlungsanweisung gemeldet
        • Ohne Baukasten/GLB: Hinweis, dass das Produkt nicht im Raumplaner aufstellbar ist
     4. Lösungshinweise (hint) je Befund

   Läuft im Browser (sofortige Anzeige beim Bearbeiten) und auf dem Server
   (verbindliche Prüfung vor der Veröffentlichung) – gleiche Ergebnisse.
   Stufen: 'fehler' blockiert die Veröffentlichung, 'warnung' sollte geklärt
   werden, 'hinweis' ist eine Empfehlung.
   ===================================================================== */
import { validateDefinition, charById } from './engine.js';

/* 1. Schritte */
export const STEPS = [
  { id: 'grunddaten', title: 'Grunddaten', sub: 'Name, Beschreibung, Bild' },
  { id: 'darstellung', title: '3D-Darstellung', sub: 'Baukasten, eigenes GLB-Modell oder Bilder' },
  { id: 'auswahl', title: 'Auswahlmöglichkeiten', sub: 'Was Kunden wählen können' },
  { id: 'regeln', title: 'Regeln & Begründungen', sub: 'Was nicht zusammenpasst – und warum' },
  { id: 'artikel', title: 'Artikel & Preise', sub: 'Artikelnummern und Preise je Ausführung' },
  { id: 'pruefen', title: 'Prüfen & Veröffentlichen', sub: 'Testen, Vorlagen, Freigabe' },
];
const AREA_STEP = { 'Grunddaten': 'grunddaten', 'Darstellung': 'darstellung', 'Auswahlmöglichkeiten': 'auswahl', 'Regeln': 'regeln', 'Artikelnummern & Preise': 'artikel', 'Prüfung': 'artikel', 'Vorlagen': 'pruefen' };

/* 2. Gesamtprüfung */
export function checkProduct(def, opts = {}) {
  const issues = validateDefinition(def, opts).map(i => ({ ...i }));
  // 3. Zusatzregeln
  (def.rules || []).forEach((r, i) => {
    if (r && r.enabled !== false && !String(r.message || '').trim()) {
      const at = issues.findIndex(x => x.area === 'Regeln' && x.level === 'hinweis' && x.message.startsWith(`Regel ${i + 1}`) && x.message.includes('Begründung'));
      const issue = { level: 'fehler', area: 'Regeln', ref: `regel:${i}`, message: `Regel ${i + 1} hat keine Begründung.`, hint: 'Kunden sehen diesen Text, wenn eine Auswahl nicht möglich ist. Schreiben Sie in einem Satz, warum die Kombination nicht geht, z. B. „Vier Abteile gibt es nur mit 300 mm Abteilbreite, weil der Korpus sonst zu breit wird.“' };
      if (at >= 0) issues[at] = issue; else issues.push(issue);
    }
  });
  // Unvollständige Regeln: leere Wertelisten machen eine Regel wirkungslos – das soll niemand übersehen
  (def.rules || []).forEach((r, i) => {
    if (!r || r.enabled === false) return;
    const eff = r.then || {};
    const emptyWhen = (r.when || []).some(c => !c.c || (Array.isArray(c.in) && !c.in.length) || (Array.isArray(c.notIn) && !c.notIn.length));
    const emptyThen = !eff.c || ['only', 'not'].some(k => Array.isArray(eff[k]) && !eff[k].length) || ('set' in eff && (eff.set === undefined || eff.set === ''));
    if (emptyWhen || emptyThen) issues.push({ level: 'fehler', area: 'Regeln', ref: `regel:${i}`, message: `Regel ${i + 1} ist unvollständig.`, hint: emptyWhen ? 'Bei „Wenn …“ fehlt ein Merkmal oder es ist noch kein Wert angeklickt. Ohne Wert greift die Regel nie.' : 'Bei „dann …“ fehlt das Merkmal oder es ist noch kein Wert angeklickt.' });
  });
  const main = (def.positions || []).find(p => p.role === 'main');
  if (main && !(main.rows || []).length && !main.sap) {
    for (let i = issues.length - 1; i >= 0; i--) if (issues[i].area === 'Prüfung' && /Grundartikel/.test(issues[i].message)) issues.splice(i, 1);
    issues.push({ level: 'fehler', area: 'Artikelnummern & Preise', ref: 'artikel', message: 'Es ist noch keine Artikelnummer hinterlegt.', hint: (main.keys || []).length ? 'Im Schritt „Artikel & Preise“ auf „Zeilen für alle Kombinationen erzeugen“ klicken und Artikelnummer und Preis eintragen. Nicht lieferbare Kombinationen einfach löschen.' : 'Im Schritt „Artikel & Preise“ entweder eine einzige Artikelnummer für alle Ausführungen eintragen oder festlegen, welche Auswahl die Artikelnummer bestimmt (z. B. Breite und Farbe).' });
  }
  if (!(def.images || []).length && (!def.model || def.model.type === 'none')) issues.push({ level: 'hinweis', area: 'Grunddaten', message: 'Das Produkt hat weder ein Bild noch eine 3D-Darstellung.', hint: 'Laden Sie im Schritt „Grunddaten“ ein Produktfoto hoch oder wählen Sie im Schritt „3D-Darstellung“ einen Baukasten oder ein GLB-Modell.' });
  // Raumplaner: Aufstellen braucht Maße aus einem 3D-Modell (Baukasten oder GLB); Rack-Produkte bringen ihr Modell mit
  else if ((def.images || []).length && def.engine !== 'rack' && !['builder', 'glb', 'rack'].includes(def.model?.type || 'none')) issues.push({ level: 'hinweis', area: 'Darstellung', ref: 'darstellung', message: 'Ohne 3D-Darstellung lässt sich das Produkt nicht im Raumplaner aufstellen.', hint: 'Im Schritt „3D-Darstellung“ einen Baukasten wählen oder ein GLB-Modell hochladen. Bis dahin bieten Konfigurator und Raumplaner „Im Raum aufstellen“ für dieses Produkt nicht an.' });
  for (const ch of def.characteristics || []) {
    if ((ch.type || 'choice') === 'choice' && (ch.values || []).length === 1) issues.push({ level: 'hinweis', area: 'Auswahlmöglichkeiten', ref: `merkmal:${ch.id}`, message: `„${ch.name || ch.id}“ hat nur einen Wert.`, hint: 'Mit nur einer Möglichkeit gibt es nichts zu wählen. Weitere Werte ergänzen oder das Merkmal als feste Eigenschaft in die Beschreibung schreiben.' });
  }
  return issues.map(i => ({ ...i, step: AREA_STEP[i.area] || 'pruefen', hint: i.hint || hintFor(def, i) }));
}
export const blocking = issues => issues.filter(i => i.level === 'fehler');

/* 4. Lösungshinweise */
function hintFor(def, i) {
  const m = i.message;
  if (/Kurzbezeichnung \(ID\)/.test(m)) return 'Die ID wird beim Anlegen automatisch aus dem Namen gebildet. Bitte das Produkt neu anlegen, wenn sie ungültig ist.';
  if (/Produktname fehlt/.test(m)) return 'Im Schritt „Grunddaten“ einen Namen eintragen, z. B. „Kleiderspind Serie 3“.';
  if (/Beschreibung/.test(m)) return 'Zwei bis drei Sätze zu Material, Einsatzzweck und Besonderheiten genügen.';
  if (/keine Auswahlmöglichkeit/.test(m)) return 'Im Schritt „Auswahlmöglichkeiten“ mindestens ein Merkmal anlegen, z. B. „Breite“ mit den Werten 800 mm und 1.000 mm.';
  if (/keine Werte zur Auswahl/.test(m)) return 'Bei diesem Merkmal mindestens zwei Werte eintragen.';
  if (/doppelt/.test(m)) return 'Jede Kurzbezeichnung darf nur einmal vorkommen. Bitte eine davon umbenennen.';
  if (/Voreinstellung/.test(m)) return 'Beim Merkmal einen vorhandenen Wert als Voreinstellung wählen.';
  if (/unbekanntes Merkmal|hat keinen Wert/.test(m)) return 'Ein Merkmal oder Wert wurde umbenannt oder gelöscht, wird aber noch verwendet. Die betroffene Stelle öffnen und neu auswählen.';
  if (/Es fehlt, was passieren soll/.test(m)) return 'Bei der Regel unter „dann …“ eine Wirkung wählen, z. B. „nur erlauben: 300 mm“.';
  if (/dasselbe Merkmal/.test(m)) return 'Eine Regel sollte ein ANDERES Merkmal beeinflussen als das, auf das sie reagiert.';
  if (/kein Grundartikel/.test(m) || /Grundartikel \(Hauptposition\)/.test(m)) return 'Im Schritt „Artikel & Preise“ die Tabelle der Grundartikel anlegen.';
  if (/zufälligen Konfigurationen führen zu keinem Grundartikel/.test(m)) return 'Für manche Kombinationen fehlt eine Tabellenzeile. Entweder die Zeilen ergänzen („Fehlende Zeilen ergänzen“) – oder eine Regel anlegen, die diese Kombination verbietet und den Grund nennt.';
  if (/Voreinstellungen entsteht keine lieferbare/.test(m)) return 'Die Voreinstellungen der Merkmale ergeben zusammen keine Zeile der Artikeltabelle. Voreinstellungen ändern oder die passende Zeile ergänzen.';
  if (/Voreinstellungen widersprechen/.test(m)) return 'Die Voreinstellungen verletzen eine Regel und werden beim Öffnen sofort geändert. Bitte die Voreinstellungen passend zur Regel wählen.';
  if (/ohne Artikelnummer/.test(m)) return 'Artikelnummern (SAP-Materialnummern) in der Tabelle ergänzen. Ohne Nummer kann der Vertrieb nicht bestellen.';
  if (/ohne Preis/.test(m)) return 'Ohne Preis erscheint „Preis auf Anfrage“. Das ist erlaubt, aber für Kunden weniger hilfreich.';
  if (/Vorlage/.test(m)) return 'Im Schritt „Prüfen & Veröffentlichen“ die Vorlage an die aktuellen Merkmale anpassen oder löschen.';
  if (/3D-Modell hochladen/.test(m)) return 'Im Schritt „3D-Darstellung“ eine GLB-Datei hochladen. Sie wird automatisch geprüft und optimiert.';
  if (/Bauteil|Material|Animation/.test(m) && i.area === 'Darstellung') return 'Das Modell wurde ersetzt oder umbenannt. Im Schritt „3D-Darstellung“ die Zuordnung neu wählen.';
  if (/Kategorie/.test(m)) return 'Das Merkmal einer vorhandenen Kategorie zuordnen.';
  const ch = i.ref && charById(def, i.ref); if (ch) return `Das Merkmal „${ch.name}“ im Schritt „Auswahlmöglichkeiten“ öffnen und korrigieren.`;
  return '';
}
