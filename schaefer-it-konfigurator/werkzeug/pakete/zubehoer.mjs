/* 19-Zoll-Zubehör (Gesamtkatalog S. 23–57, 71), Zutrittskontrolle und Brandfrüherkennung (Security-Katalog), Monitoring (Gesamtkatalog S. 126–133) */
import { wahl, menge, position, einzel, kopf, FARBE } from './hilfen.mjs';
const g = 'Zubehör';
/** Kennung | Name | Zusatz | Nummer 7035 | Nummer 9005 (leer = farblos, eine Nummer) */
const GRUPPEN = [['blenden', 'Blindblenden', `blende1|Blindblende 1 HE|SnapIn, VE 10|507976000|507976050
blende2|Blindblende 2 HE|SnapIn, VE 5|507976500|507976550
blende3|Blindblende 3 HE|SnapIn, VE 5|507977000|507977050
blende5|Blindblende 5 HE|SnapIn, VE 2|507976800|507976850
buerste|Kabeleinführblende 1 HE|SnapIn, VE 2|507977600|507977650`], ['kabel', 'Kabelführung', `kunststoff|Rangierpanel 1 HE|Kunststoffbügel, 56 mm|7970000|7970050
stahl1|Rangierpanel 1 HE|gekantete Bügel, 70 mm|7979100|7979250
stahl2|Rangierpanel 2 HE|gekantete Bügel, 110 mm|7979120|7979130
chrom75|Rangierpanel 1 HE|Stahl verchromt, 75 mm|7979000|7979050
chrom110|Rangierpanel 1 HE|Stahl doppelt, 110 mm|7979600|7979650
durchfuehr|Rangier-Durchführpanel 1 HE|mit Bürstenleiste, 75 mm|7979200|7979350
ueberlang|Rangierpanel 1 HE|mit Überlängenablage|7979800|7979850
manager1|Kabelmanager 1 HE|mit L-Fingern und Deckel|506005000|506005050
manager2|Kabelmanager 2 HE|mit L-Fingern und Deckel|506006000|506006050
buegel330|Kabelführungsbügel Stahl|330 × 90 mm, VE 5|7968400|
buegel220|Kabelführungsbügel Stahl|220 × 82 mm, VE 10|7968100|
buegel170|Kabelführungsbügel Stahl|170 × 82 mm, VE 10|7968200|
buegel112|Kabelführungsbügel Stahl|112 × 82 mm, VE 10|7968300|
kunst120|Kabelführungsbügel Kunststoff|120 × 60 mm, VE 10|7969050|
kunst80|Kabelführungsbügel Kunststoff|80 × 60 mm, VE 10|7969550|`], ['boeden', 'Fachböden und Schubladen', `front1|Fachboden 1 HE, Frontbefestigung|445 × 250 mm, 150 N|7750250|7750260
front2|Fachboden 2 HE, Frontbefestigung|445 × 400 mm, 400 N|6750000|6750050
fest400|Fachboden fest 1 HE|Tiefe 400 mm|6550400|6550450
fest500|Fachboden fest 1 HE|Tiefe 500 mm|6550500|6550550
fest600|Fachboden fest 1 HE|Tiefe 600 mm|6550600|6550650
auszug400|Fachboden Vollauszug|Tiefe 400 mm|6757500|6757550
auszug500|Fachboden Vollauszug|Tiefe 500 mm|6758500|6758550
auszug600|Fachboden Vollauszug|Tiefe 600 mm|6760500|6760550
schwer|Schwerlastfachboden Vollauszug|Tiefe 500 mm, 1.000 N|6796000|6796050
schublade1|Dokumentenschublade 1 HE|abschließbar|7963500|7963550
schublade2|Dokumentenschublade 2 HE|abschließbar|7540500|7800015
gleit|Gleitschienen, Paar|547 bis 747 mm, 1.000 N|7777200|`], ['weiteres', 'Licht, Erdung, Anzeige', `leuchte|Innenleuchte LED 0,5 HE|7,2 W, 945 lm|7764200|
leuchte1|Innenleuchte LED 1 HE|15 W, mit Steckdose|7764300|
temperatur|Temperaturanzeige 1 HE|zwei Fühler|7976100|7976150
cu440|Potentialausgleichsschiene|440 mm|507760200|
cu597|Potentialausgleichsschiene|597 mm|507760100|
cu1880|Potentialausgleichsschiene|1.880 mm|507760300|
tasche|Schaltplantasche|DIN A4|7964500|`]].map(([id, name, t]) => ({ id, name, l: t.split('\n').map(z => z.split('|')) }));
export function zub() {
  const alle = GRUPPEN.flatMap(x => x.l), F = alle.filter(z => z[4]).map(z => z[0]), P19 = ['blenden', 'boeden'].flatMap(q => GRUPPEN.find(x => x.id === q).l.map(z => z[0])).concat(['kunststoff', 'stahl1', 'stahl2', 'chrom75', 'chrom110', 'durchfuehr', 'manager1', 'manager2', 'leuchte']);
  return kopf({ name: '19-Zoll-Zubehör', category: 'Zubehör', tagline: 'Blenden, Rangierpanels, Fachböden, Schubladen und Erdung als Einzelteile', groups: [{ id: 'teil', name: 'Bauteil' }, { id: 'ausf', name: 'Ausführung' }], numbering: { prefix: 'Z19' }, characteristics: [wahl('teil', 'Bauteil', 'teil', 'auszug500', alle.map(z => [z[0], z[1], z[2]])), { ...FARBE('7035'), group: 'ausf', showIf: [{ c: 'teil', in: F }], neutral: '7035' }, wahl('ansicht', 'Darstellung', 'ausf', 'profil', [['profil', 'an den Lochwinkeln'], ['einzeln', 'nur das Teil']], { showIf: [{ c: 'teil', in: P19 }], neutral: 'einzeln' }), menge('anzahl', 'Anzahl (Verpackungseinheiten)', 'ausf', 50, 1, { min: 1 })],
    positions: [{ id: 'grund', role: 'main', name: '{teil.name}', group: 'Grundartikel', qty: '{anzahl}', keys: ['teil', 'farbe'], rows: alle.flatMap(([id, n, x, a, c]) => [['7035', a], ...(c ? [['9005', c]] : [])].map(([farbe, sap]) => ({ v: { teil: id, farbe }, sap, text: `${n}, ${x}`, price: null }))) }] });
}
export const elock = () => kopf({ name: 'e-lock Zutrittskontrolle', category: 'Sicherheit', tagline: 'Elektronische Griffe und Steuergeräte mit RFID', groups: [{ id: 'teil', name: 'Bauteil' }, { id: 'zub', name: 'Zubehör', ansicht: 'open' }], numbering: { prefix: 'EL' }, characteristics: [wahl('teil', 'Bauteil', 'teil', 'funk', [['funk', 'e-lock Griff Wireless', 'Funk, Batterie im Griff'], ['kabel', 'e-lock Griff Wired', 'verkabelt'], ['allein', 'e-lock Griff Stand Alone', 'ohne Steuergerät'], ['1150', 'e-lock Griff 1150', 'für 25-mm-Ausschnitt'], ['hid', 'Access Unit HID', 'für verkabelte Griffe'], ['funk2', 'Access Wireless EU', 'für Funkgriffe'], ['control', 'Control Unit', 'Zentrale'], ['locking', 'Locking Unit 1150', 'für 8 Griffe'], ['tastatur', 'CAN Tastatur', 'mit PIN']]), menge('anzahl', 'Anzahl', 'teil', 50, 1, { min: 1 }), menge('karten', 'RFID-Karten', 'zub', 100), menge('kontakt', 'Türkontakte', 'zub', 50), menge('netzteil', 'Netzteil 12 V DC', 'zub', 10), menge('tkabel', 'Tastaturkabel 3 m', 'zub', 10), wahl('software', 'e-lock Software', 'zub', 'nein', [['nein', 'ohne'], ['ja', 'mit']])],
  positions: [{ id: 'grund', role: 'main', name: '{teil.name}', group: 'Grundartikel', qty: '{anzahl}', keys: ['teil'], rows: [['funk', '7809010'], ['kabel', '7809000'], ['allein', '7809020'], ['1150', '7809040'], ['hid', '7809100'], ['funk2', '7809120'], ['control', '7809130'], ['locking', '7809140'], ['tastatur', '7809340']].map(([teil, sap]) => ({ v: { teil }, sap, price: null })) }, ...[['karten', 'RFID-Karte', '7809300'], ['netzteil', 'Netzteil 12 V DC', '7809350'], ['tkabel', 'Tastaturkabel 3 m', '7809370']].map(([c, n, s]) => einzel(c, n, s, [{ c, min: 1 }], { group: g, qty: `{${c}}` })), einzel('kontakt', 'Türkontakt', '7809320', [{ c: 'kontakt', min: 1 }, { c: 'teil', notIn: ['1150', 'locking'] }], { group: g, qty: '{kontakt}' }), einzel('kontakt1150', 'Türkontakt 1150', '507809330', [{ c: 'kontakt', min: 1 }, { c: 'teil', in: ['1150', 'locking'] }], { group: g, qty: '{kontakt}' }), einzel('software', 'e-lock Software', '7809200', [{ c: 'software', in: ['ja'] }], { group: g })] });
export const brand = () => kopf({ name: 'TITANUS RACK·SENS', category: 'Sicherheit', tagline: 'Brandfrüherkennung als 19-Zoll-Einschub, auf Wunsch mit Löscheinheit', groups: [{ id: 'typ', name: 'Ausführung' }], numbering: { prefix: 'TRS' }, characteristics: [wahl('he', 'Bauhöhe', 'typ', '1', [['1', '1 HE', 'Früherkennung'], ['2', '2 HE', 'Früherkennung und Löschung']]), menge('anzahl', 'Anzahl', 'typ', 20, 1, { min: 1 })], positions: [{ id: 'grund', role: 'main', name: 'TITANUS RACK·SENS {he.name}', group: 'Grundartikel', qty: '{anzahl}', keys: ['he'], rows: [['1', '7809400'], ['2', '7809410']].map(([he, sap]) => ({ v: { he }, sap, price: null })) }] });
const SENS = [['temp', 'Temperatur', '7808200', 6, 2], ['feuchte', 'Luftfeuchte', '7808210', 6, 1], ['tuer', 'Türkontakt', '7808220', 6, 2], ['leck', 'Leckage, Punktsensor', '7808230', 4, 0], ['leckkabel', 'Leckage, Kabelsensor', '7808240', 2, 0], ['vibration', 'Erschütterung', '7808260', 2, 0], ['relais', 'Potentialfreier Ausgang', '7808120', 2, 0], ['rauch', 'Rauchmelder', '7808250', 3, 1], ['ir', 'Bewegungsmelder', '7808270', 2, 0]];
/** Sensoranschlüsse je Gerät (Gesamtkatalog S. 126 und 127), dazu 8 je Erweiterungseinheit */
export const RMS_ANSCHLUESSE = { 222: 2, 442: 4, 842: 8 };
const JE_ERWEITERUNG = 8;
/** Belegte Anschlüsse als Rechenausdruck. Erschütterungs- und Rauchmelder hängen bis zu zehnt an einem Anschluss (S. 132): n (3 − n) / 2 ist für 0, 1, 2 Stück 0, 1, 1
    und n (n² − 6 n + 11) / 6 für 0 bis 3 Stück 0, 1, 1, 1. Der potentialfreie Ausgang sitzt am Alarmausgang, nicht am Sensoranschluss (S. 128) */
const BELEGT = '{temp} + {feuchte} + {tuer} + {leck} + {leckkabel} + {ir} + {vibration} * (3 - {vibration}) / 2 + {rauch} * ({rauch} * {rauch} - 6 * {rauch} + 11) / 6';
/** Sensoren, die mit einem Gerät vorgeschlagen werden, damit die Anschlüsse reichen */
const VORSCHLAG = {
  222: { temp: 1, feuchte: 0, tuer: 1, rauch: 0 },
  442: { temp: 1, feuchte: 1, tuer: 1, rauch: 1 },
  842: { temp: 2, feuchte: 1, tuer: 2, rauch: 1 },
};
const geraeteWerte = [['222', 'RMS 222', 'kompakt, 2 Sensoranschlüsse'], ['442', 'RMS 442', '4 Sensoranschlüsse'], ['842', 'RMS 842+', '19 Zoll, 8 Sensoranschlüsse']]
  .map(([id, name, zusatz]) => [id, name, zusatz, { anschluesse: String(RMS_ANSCHLUESSE[id]), vorgaben: { ...Object.fromEntries(SENS.map(([k]) => [k, 0])), ext: 0, ...VORSCHLAG[id] } }]);
const erweiterbar = [{ c: 'geraet', notIn: ['222'] }];
export const monitoring = () => kopf({
  name: 'Monitoring RMS',
  category: 'Sicherheit',
  tagline: 'Überwachung von Temperatur, Feuchte, Türen, Rauch und Leckage',
  groups: [{ id: 'typ', name: 'Gerät' }, { id: 'sens', name: 'Sensoren', ansicht: 'open' }],
  numbering: { prefix: 'RMS' },
  characteristics: [
    wahl('geraet', 'Gerät', 'typ', '842', geraeteWerte),
    wahl('lte', 'Mobilfunk', 'typ', 'nein', [['nein', 'ohne'], ['ja', 'LTE']], { showIf: erweiterbar, neutral: 'nein' }),
    wahl('winkel', '19-Zoll-Montagewinkel', 'typ', 'nein', [['nein', 'ohne'], ['ja', 'mit']], { showIf: [{ c: 'geraet', in: ['442'] }], neutral: 'nein' }),
    menge('ext', 'Erweiterungseinheit, je 8 Anschlüsse', 'typ', 3, 0, { showIf: erweiterbar, neutral: 0 }),
    wahl('di', '64DI Einheit', 'typ', '0', [['0', 'ohne'], ['1', 'mit', '64 Eingänge']], { showIf: erweiterbar, neutral: '0' }),
    ...SENS.map(([id, n, , max, st]) => menge(id, n, 'sens', max, st)),
    wahl('leckl', 'Leckagekabel', 'sens', '10', [['10', '10 m'], ['25', '25 m'], ['50', '50 m']], { showIf: [{ c: 'leckkabel', min: 1 }], neutral: '10' }),
  ],
  // Einzeln verdrahtete Sensoren: mehr als Anschlüsse da sind, geht beim kleinsten Gerät nie. Bei den anderen meldet die Zeile „fehlt“ die Summe
  rules: ['temp', 'feuchte', 'tuer', 'leck'].map(c => ({ when: [{ c: 'geraet', in: ['222'] }], then: { c, max: RMS_ANSCHLUESSE[222] }, message: 'Das RMS 222 hat zwei Sensoranschlüsse und lässt sich nicht erweitern.' })),
  positions: [
    { id: 'grund', role: 'main', name: 'iQdata {geraet.name}', group: 'Grundartikel', qty: 1, keys: ['geraet', 'lte'], rows: [['222', 'nein', '7808000'], ['442', 'nein', '7808010'], ['442', 'ja', '7808011'], ['842', 'nein', '7808020'], ['842', 'ja', '7808021']].map(([geraet, lte, sap]) => ({ v: { geraet, lte }, sap, price: null })) },
    einzel('winkel', 'RMS mounting bracket', '7808600', [{ c: 'winkel', in: ['ja'] }], { group: g }),
    einzel('ext', 'RMS extension unit', '7808100', [{ c: 'ext', min: 1 }], { group: g, qty: '{ext}' }),
    einzel('di', 'RMS 64DI unit', '7808110', [{ c: 'di', in: ['1'] }], { group: g }),
    ...SENS.map(([c, n, s]) => einzel(c, `Sensor ${n}`, s, [{ c, min: 1 }], { group: 'Sensoren', qty: `{${c}}` })),
    position('leckl', 'Leckagekabel {leckl.name}', ['leckl'], [['50', '7808246'], ['25', '7808247'], ['10', '7808248']].map(([l, sap]) => ({ v: { leckl: l }, sap })), { group: 'Sensoren', qty: '{leckkabel}', when: [{ c: 'leckkabel', min: 1 }] }),
    // Erscheint nur, wenn mehr Sensoren gewählt sind, als Anschlüsse da sind (Menge größer null)
    einzel('fehlt', 'Sensoranschlüsse fehlen: Erweiterungseinheit oder größeres Gerät wählen', '', [], { group: 'Sensoren', missing: 'ignore', qty: `${BELEGT} - {geraet.anschluesse} - ${JE_ERWEITERUNG} * {ext}` }),
  ],
});
