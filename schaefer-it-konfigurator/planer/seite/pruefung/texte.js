/* Namen und Zeichen der Prüfung, überall gleich: Fußzeile, Bereich Prüfung und Bericht */
import { BEREICHE } from '../../kern/pruefung.js';
import { mehrzahl } from '../format.js';

export const BEREICH_NAMEN = BEREICHE;
export const ZEICHEN = { ok: 'haken', info: 'info', warnung: 'warnung', fehler: 'fehler', kenntnis: 'auge' };
export const STUFEN = { fehler: 'Fehler', warnung: 'Hinweis', info: 'Zu beachten', kenntnis: 'Zur Kenntnis genommen', ok: 'In Ordnung' };
/** Zahl und Einheit bleiben in einer Zeile */
export const satz = t => String(t ?? '').replace(/(\d) (?=(?:mm²?|m²?|m³\/h|kg|kN|kW|W|A|°C|%|HE|OU|DN)(?![a-zäöü]))/g, '$1\u00a0');
export const stufeVon = x => (x.kenntnis ? 'kenntnis' : x.art);
/** „2 Fehler und 1 Hinweis“, ohne offene Punkte „Alles in Ordnung“ */
export const standText = a => [a.fehler && mehrzahl(a.fehler, 'Fehler', 'Fehler'), a.warnungen && mehrzahl(a.warnungen, 'Hinweis', 'Hinweise')].filter(Boolean).join(' und ') || 'Alles in Ordnung';
/** Kurz für die Fußzeile: nur die schlimmste Stufe */
export const standKurz = a => (a.fehler ? mehrzahl(a.fehler, 'Fehler', 'Fehler') : a.warnungen ? mehrzahl(a.warnungen, 'Hinweis', 'Hinweise') : 'Alles in Ordnung');
