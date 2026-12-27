/* iFlex-Typen aus dem Power-Katalog S. 24–27 (Zahlen: C13, C19, Schutzkontakt, Länge in mm). Artikelnummer = Schlüssel */
const S1 = 'c20', A = 'cee1', B = 'cee1gross', C = 'cee3', D = 'cee3gross';
const T = {
  7860100: ['basic', A, 24, 3, 0, 805], 7860102: ['basic', A, 12, 0, 4, 600], 7860106: ['basic', C, 18, 3, 0, 700], 7860108: ['basic', C, 18, 0, 3, 745], 7860110: ['basic', C, 0, 0, 15, 900], 7860112: ['basic', C, 36, 6, 0, 1250], 7860114: ['basic', C, 36, 6, 6, 1550],
  7860116: ['basic', B, 24, 4, 0, 910], 7860118: ['basic', D, 0, 6, 0, 535], 7860120: ['basic', D, 18, 0, 6, 1100], 7860122: ['basic', D, 0, 0, 24, 1530], 7860124: ['basic', D, 36, 6, 0, 1425], 7860126: ['basic', D, 18, 6, 6, 1305] };
const smart = [['eingang', 0, [[S1, 12, 0, 440, 440], [S1, 18, 4, 850, 900], [B, 24, 4, 1045, 1095], [C, 36, 6, 1380, 1430], [D, 36, 12, 1765, 1815]], [0]], ['schalten', 10, [[S1, 12, 0, 440, 440], [S1, 16, 2, 1035, 1085], [B, 20, 4, 1335, 1385], [C, 24, 6, 1565, 1615], [D, 24, 6, 1745, 1795]], [0]], ['alles', 20, [[S1, 12, 0, 440, 440], [S1, 16, 2, 1020, 1070], [B, 20, 4, 1335, 1385], [C, 24, 6, 1565, 1615], [D, 24, 6, 1745, 1795]], [0]], ['ausgang', 30, [[S1, 12, 0, 440, 440], [S1, 16, 2, 870, 920], [B, 20, 4, 1135, 1185], [C, 24, 6, 1315, 1365], [D, 24, 6, 1495, 1545]], [0]]];
for (const [art, o, l] of smart) l.forEach(([e, c13, c19, L, LR], i) => { T[7860200 + o + 2 * i] = [art, e, c13, c19, 0, L]; T[7860300 + o + 2 * i] = [art, e, c13, c19, 0, LR, true]; });
const GRUPPEN = { c20: 1, cee1: 1, cee1gross: 2, cee3: 3, cee3gross: 6 };
/** Artikelnummer → Angaben für pdu() */
export const PDU_ARTEN = Object.fromEntries(Object.entries(T).map(([nr, [art, eingang, c13, c19, schuko, L, rcm]]) => [nr, { nr, art, eingang, c13, c19, schuko, L, rcm: !!rcm, gruppen: L < 460 ? 1 : GRUPPEN[eingang], sicherung: eingang.endsWith('gross'), phasen3: eingang.startsWith('cee3'), doppelt: L < 460 && !(nr === '7860200'), winkel19: L < 460 }]));
