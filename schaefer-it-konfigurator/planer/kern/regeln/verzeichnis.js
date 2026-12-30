/* =====================================================================
   Verzeichnis aller Prüfregeln: Name, Bereich, Erklärung in einfachen Worten und Quelle
   ---------------------------------------------------------------------
   REGELN_VERZEICHNIS[regel] = { name, bereich, erklaerung, quelle }     regel steht an jedem Hinweis (pruefung.js)
   regelZu(id)      Regel zu einer Hinweiskennung („strom-ohne-s12“ → „pdu“)
   Der Prüfbericht geht dieses Verzeichnis durch: Regeln ohne Hinweis sind „nicht betroffen“.
   Nummern in eckigen Klammern: docs/recherche/NORMEN-UND-RECHENWERTE.md
   ===================================================================== */
export const BEREICHE = {
  platz: 'Platz und Wege', einbringung: 'Einbringung', last: 'Gewicht und Boden', strom: 'Strom', kuehlung: 'Kühlung', luft: 'Luftführung',
  kabel: 'Kabel und Höhe', sicherheit: 'Sicherheit', reserve: 'Reserve', angebot: 'Vollständigkeit',
};
const KATALOG_RACK = 'Katalog IT Rack';

export const REGELN_VERZEICHNIS = {
  /* ---------- Platz und Wege ---------- */
  aufstellung: {
    name: 'Aufstellung', bereich: 'platz', quelle: 'Vorn 1.000 mm: kleinste Gangbreite der Einhausung. Hinten 900 mm: ASR A2.3 [19]',
    erklaerung: 'Reihen dürfen sich nicht überschneiden und brauchen vorn Platz, um einen Server herauszuziehen, und hinten Platz zum Verkabeln. Eine Einhausung passt nur auf gleich lange Reihen, die sich genau gegenüberstehen.',
  },
  ueberschneidung: {
    name: 'Überschneidungen', bereich: 'platz', quelle: 'Grundflächen aus den Produktmaßen',
    erklaerung: 'Zwei Dinge können nicht am selben Platz stehen. Geprüft werden alle Schränke, Geräte und Säulen, die frei im Raum stehen, und der Platz vor den Raumtüren.',
  },
  freiraum: {
    name: 'Platz vor freien Schränken', bereich: 'platz', quelle: 'Vorn 1.000 mm wie bei den Reihen, hinten 900 mm: ASR A2.3 [19]',
    erklaerung: 'Auch ein einzelner Schrank braucht vorn Platz, damit die Tür aufgeht und sich ein Gerät herausziehen lässt.',
  },
  raumtuer: { name: 'Raumtür', bereich: 'platz', quelle: 'ASR A2.3 [19]', erklaerung: 'Ohne Raumtür lassen sich Fluchtweg und Einbringung nicht prüfen.' },
  fluchtweg: {
    name: 'Fluchtweg', bereich: 'platz', quelle: 'ASR A2.3 [19]',
    erklaerung: 'Von jeder Stelle, an der jemand arbeitet, muss ein durchgehend breiter Weg zur Raumtür führen. Die nötige Breite hängt von der Zahl der Personen ab.',
  },
  fluchtlaenge: { name: 'Länge des Fluchtwegs', bereich: 'platz', quelle: 'ASR A2.3 [19]', erklaerung: 'Wer am weitesten von der Tür entfernt ist, muss den Raum schnell verlassen können. Gemessen wird der Weg um die Schränke herum.' },
  tuerbreite: { name: 'Breite der Raumtür', bereich: 'platz', quelle: 'ASR A2.3 [19]: bis 5 Personen 800 mm, bis 50 Personen 900 mm', erklaerung: 'Die Tür darf den Fluchtweg nicht zu stark verengen.' },
  wartung: {
    name: 'Wartungsflächen', bereich: 'platz', quelle: 'Bedienungsanleitung Kaltwassersatz S. 32, sonst ASR A1.8 [20]',
    erklaerung: 'Kühlgeräte brauchen Platz, damit Luft frei ein- und austritt und ein Techniker an alle Teile kommt.',
  },

  /* ---------- Einbringung ---------- */
  einbringung: {
    name: 'Weg durch die Raumtür', bereich: 'einbringung', quelle: 'Checkliste für Anlieferbedingungen (09.2021): Palette 160 mm. Maße der Schränke aus den Katalogen',
    erklaerung: 'Schränke kommen aufrecht auf einer Palette. Ist die Tür zu niedrig, wird der leere Schrank gekippt und im Raum wieder aufgerichtet. Dafür muss der Raum hoch genug sein.',
  },

  /* ---------- Gewicht und Boden ---------- */
  traglast: { name: 'Traglast der Schränke', bereich: 'last', quelle: `${KATALOG_RACK} S. 16 und 28, Kataloge der übrigen Schränke`, erklaerung: 'Jeder Schrank trägt nur ein bestimmtes Gewicht. Auf Lenkrollen ist es deutlich weniger als auf Füßen.' },
  punktlast: {
    name: 'Last auf dem Doppelboden', bereich: 'last', quelle: 'DIN EN 12825 [22] [23]',
    erklaerung: 'Ein Schrank steht auf vier kleinen Füßen. Jeder Fuß drückt auf eine einzelne Bodenplatte, deshalb zählt die Last je Fuß und nicht das Gewicht auf der ganzen Fläche.',
  },
  flaechenlast: {
    name: 'Last auf der Rohdecke', bereich: 'last', quelle: 'Rechnung mit halber Gangbreite als Verteilfläche (Annahme). Zulässige Last: Statiker des Gebäudes',
    erklaerung: 'Der Doppelboden gibt das Gewicht nur an die Decke darunter weiter. Ob sie es trägt, weiß der Statiker.',
  },

  /* ---------- Strom ---------- */
  strom: { name: 'Strom je Schrank', bereich: 'strom', quelle: 'Katalog IT Power, Leistung der Geräte: Richtwerte', erklaerung: 'Jeder Schrank hat zwei PDUs. Fällt eine aus, muss die andere alle Geräte allein versorgen, auch je Phase und Dosengruppe.' },
  pdu: { name: 'Steckdosenleisten', bereich: 'strom', quelle: 'Katalog IT Power', erklaerung: 'Geräte im Schrank brauchen Steckdosen. Ohne PDU ist die Stromversorgung noch nicht geplant.' },
  usv: { name: 'USV', bereich: 'strom', quelle: 'Leistungsmodule der geplanten USV-Schränke', erklaerung: 'Die USV hält die Technik bei Stromausfall am Laufen. Sie muss mindestens die ganze Last tragen.' },

  /* ---------- Kühlung ---------- */
  kuehlung: { name: 'Kühlleistung', bereich: 'kuehlung', quelle: 'Kataloge und Datenblätter der Kühler, Betriebspunkt 38 °C Rückluft', erklaerung: 'Fast der ganze Strom wird zu Wärme. Die Kühler müssen sie abführen, am besten auch dann, wenn einer ausfällt.' },
  wasser: { name: 'Kaltwasser und Kältemittel', bereich: 'kuehlung', quelle: 'Datenblätter der Kühler, R32: DIN EN 378 [25] [27]', erklaerung: 'Rohre für Kaltwasser oder Kältemittel laufen im Doppelboden. Er muss dafür hoch genug sein.' },
  ausfall: { name: 'Ausfall eines Kühlers', bereich: 'kuehlung', quelle: 'Schnellrechnung, Grenze 32 °C nach ASHRAE TC 9.9', erklaerung: 'Fällt ein Kühler aus, wird es wärmer. Die Zeit bis 32 °C zeigt, wie schnell jemand reagieren muss.' },
  ausfallstrom: { name: 'Stromausfall der Kühlung', bereich: 'kuehlung', quelle: 'Schnellrechnung, Grenze 32 °C nach ASHRAE TC 9.9', erklaerung: 'Laufen die Server über die USV weiter, die Kühler aber nicht, wird es in kurzer Zeit zu warm.' },

  /* ---------- Luftführung ---------- */
  eintritt: { name: 'Lufteintritt', bereich: 'luft', quelle: 'ASHRAE TC 9.9, Schnellrechnung', erklaerung: 'Entscheidend ist, wie warm die Luft ist, die ein Gerät vorn ansaugt. Empfohlen sind 18 bis 27 °C.' },
  zuluft: { name: 'Zuluft', bereich: 'luft', quelle: 'ASHRAE TC 9.9', erklaerung: 'Kältere Luft als nötig bringt den Geräten nichts und kostet Strom.' },
  blenden: { name: 'Blindblenden und Schottung', bereich: 'luft', quelle: `${KATALOG_RACK} S. 30, Wirkung der Blindblenden [44]`, erklaerung: 'Durch offene Höheneinheiten strömt warme Abluft wieder nach vorn. Blindblenden und Schottsets schließen diese Lücken.' },
  luftrichtung: { name: 'Luftrichtung der Geräte', bereich: 'luft', quelle: 'Luftrichtung der Geräte: Richtwerte (docs/GERAETE.md)', erklaerung: 'Die meisten Geräte saugen vorn an und blasen hinten aus. Bläst ein Gerät umgekehrt, landet seine Wärme im kalten Bereich.' },
  reihenrichtung: { name: 'Richtung der Reihen', bereich: 'luft', quelle: 'Aufstellung mit Kalt- und Warmgängen, wie in den Raumvorlagen', erklaerung: 'Steht eine Reihe mit dem Rücken zur Front der nächsten, saugt diese die warme Abluft an. Besser stehen Fronten zu Fronten.' },

  /* ---------- Kabel und Höhe ---------- */
  hoehe: { name: 'Kabel und Höhe', bereich: 'kabel', quelle: 'Maße der Schränke, Trassen und Rohre', erklaerung: 'Über den Schränken liegen Trassen, Rohre und das Dach der Einhausung. Alles zusammen muss unter die Decke passen.' },

  /* ---------- Sicherheit ---------- */
  kippen: { name: 'Kippgefahr', bereich: 'sicherheit', quelle: 'Eigene Rechnung, Sicherheit ist eine Annahme', erklaerung: 'Zieht jemand ein schweres Gerät ganz heraus, kann ein einzelner, leichter Schrank nach vorn kippen. In einer Reihe halten sich die Schränke gegenseitig.' },
  schwerpunkt: { name: 'Schwerpunkt', bereich: 'sicherheit', quelle: 'Annahme: höchstens 55 % der Schrankhöhe', erklaerung: 'Sitzt das Schwere oben, kippt ein Schrank leichter, auch beim Schieben. Schwere Geräte gehören nach unten.' },
  potentialausgleich: { name: 'Potentialausgleich', bereich: 'sicherheit', quelle: `Erdung im Rechenzentrum, DIN EN 50310 [47]. ${KATALOG_RACK} S. 29`, erklaerung: 'Jeder Schrank wird mit einer Erdleitung verbunden. Das schützt Menschen vor Stromschlag und die Technik vor Störungen.' },
  brand: { name: 'Brandfrüherkennung', bereich: 'sicherheit', quelle: 'Katalog IT Security S. 21, TITANUS RACK·SENS für bis zu 5 Schränke', erklaerung: 'Ein Ansaugrauchmelder erkennt einen Brand schon, wenn ein Kabel zu heiß wird. So bleibt Zeit, das Gerät abzuschalten.' },
  loeschung: { name: 'Löschung', bereich: 'sicherheit', quelle: 'Katalog IT Security S. 21', erklaerung: 'Das Schutzkonzept hat drei Stufen: früh erkennen, die Technik abschalten und mit Gas löschen. Ob eine Löschanlage nötig ist, klärt das Brandschutzkonzept des Gebäudes.' },

  /* ---------- Reserve ---------- */
  reservehe: { name: 'Freie Höheneinheiten', bereich: 'reserve', quelle: 'Bestückung der Schränke, Reserve ist eine Annahme', erklaerung: 'Technik wächst. Etwas freier Platz erspart es, schon bald neue Schränke aufzustellen.' },
  reservestrom: { name: 'Reserve beim Strom', bereich: 'reserve', quelle: 'Katalog IT Power, Reserve ist eine Annahme', erklaerung: 'Ist eine PDU schon fast voll, passt kein weiteres Gerät in den Schrank, auch wenn noch Platz ist.' },
  reservekuehlung: { name: 'Reserve bei der Kühlung', bereich: 'reserve', quelle: 'Kataloge der Kühler, Reserve ist eine Annahme', erklaerung: 'Kommen Geräte dazu, steigt die Wärme. Die Kühlung sollte das ohne Umbau schaffen.' },

  /* ---------- Vollständigkeit ---------- */
  leer: { name: 'Raum eingerichtet', bereich: 'angebot', quelle: 'Planung', erklaerung: 'Ein leerer Raum lässt sich noch nicht prüfen.' },
  bestueckung: { name: 'Geräte im Schrank', bereich: 'angebot', quelle: 'Maße der Schränke und Geräte', erklaerung: 'Nach einem Umbau kann ein Gerät zu tief sein oder keinen Platz mehr haben. Es wird dann nicht gezeichnet und nicht mitgerechnet.' },
  pdumontage: { name: 'Montage der PDUs', bereich: 'angebot', quelle: 'Katalog IT Power S. 39, Stückliste der Produkte', erklaerung: 'Zu jeder senkrechten PDU gehört ein Montageset, sonst lässt sie sich nicht befestigen.' },
  leckage: { name: 'Leckagemeldung', bereich: 'angebot', quelle: 'Bedienungsanleitung SideCooler CW S. 25 und 36', erklaerung: 'Wo Wasser neben Servern fließt, soll ein Sensor eine undichte Stelle sofort melden. Der SideCooler hat einen eingebaut, das Monitoring gibt die Meldung weiter.' },
  aufgestellt: { name: 'Nicht aufgestellte Schränke', bereich: 'angebot', quelle: 'Planung', erklaerung: 'Diese Schränke sind geplant, stehen aber in keinem Raum. Sie fehlen deshalb im Angebot.' },
  varianten: { name: 'Varianten', bereich: 'angebot', quelle: 'Planung', erklaerung: 'Varianten desselben Raums sind Alternativen. Nur eine davon gehört ins Angebot.' },
};

/** Kennungen, die nicht selbst eine Regel sind: aus raumpruefung.js, schrankwerte.js und dem Klima. Längere zuerst */
const ZUORDNUNG = [
  ['klima-eintritt', 'eintritt'], ['klima-kalt', 'zuluft'], ['klima-ausfall', 'ausfall'], ['klima-strom', 'ausfallstrom'],
  ['strom-ohne', 'pdu'], ['strom', 'strom'], ['dosen', 'strom'], ['einbau', 'bestueckung'], ['draussen', 'bestueckung'], ['last', 'traglast'], ['gewicht', 'traglast'],
  ['luft', 'luftrichtung'], ['wege', 'aufstellung'],
];
export function regelZu(id) {
  if (REGELN_VERZEICHNIS[id]) return id;
  const z = ZUORDNUNG.find(([anfang]) => id === anfang || id.startsWith(`${anfang}-`));
  if (z) return z[1];
  return id.split('-')[0] in REGELN_VERZEICHNIS ? id.split('-')[0] : 'aufstellung';
}
