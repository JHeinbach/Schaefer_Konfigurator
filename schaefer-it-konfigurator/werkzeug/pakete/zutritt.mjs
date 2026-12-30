/* Steuergeräte zu den e-lock Griffen (Security-Katalog S. 12 bis 17), für alle Schränke gleich.
   Die Mengen rechnet zutritt() in ../bau/auslegung.js. Ein Griff mit eigenem Kartenleser (Stand Alone) braucht keine. */
import { wahl, einzel } from './hilfen.mjs';
import { zutritt } from '../bau/auslegung.js';

/** Griffe, die ein Steuergerät brauchen */
export const VERNETZT = ['funk', 'kabel', 'basic'];
/** Gerät → [Name, Artikelnummer] */
export const STEUERGERAETE = {
  access: ['Access Unit HID', '7809100'],
  funk: ['Access Wireless EU', '7809120'],
  locking: ['Locking Unit 1150', '7809140'],
  control: ['Control Unit', '7809130'],
  netzteil: ['Netzteil 12 V DC', '7809350'],
};
/** Merkmal: Wer schon eine Zutrittskontrolle hat, braucht die Geräte nicht noch einmal. arten = vernetzte Griffe, die das Produkt anbietet */
export const steuerWahl = (group, arten = VERNETZT) => wahl('steuer', 'Steuergeräte zum e-lock', group, 'mit', [['mit', 'mit', 'RFID-Karten extra'], ['da', 'schon vorhanden']], { showIf: [{ c: 'schloss', in: arten }], neutral: 'mit' });
/** Artikel für eine feste Zahl von Griffen. griffe = Griffe je Schrank oder Abteil, when = weitere Bedingungen,
    faktor = Ausdruck, mit dem jede Menge malgenommen wird (0 oder 1, z. B. wenn der Schrank keine Tür hat) */
export const steuergeraete = (griffe, { group, when = [], id = '', faktor = '', arten = VERNETZT }) => arten.flatMap(art => Object.entries(zutritt(art, griffe)).filter(([, n]) => n).map(([k, n]) => einzel(`steuer-${art}-${k}${id}`, STEUERGERAETE[k][0], STEUERGERAETE[k][1], [{ c: 'schloss', in: [art] }, { c: 'steuer', in: ['mit'] }, ...when], { group, qty: faktor ? `${n} * ${faktor}` : n })));
