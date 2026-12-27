/* Ansichten aller Geräte der Liste: { ohr, stoff, rumpf, rumpfTiefe, rahmen, vorn(bl), hinten(bl), extra(b, g) }, gezeichnet mit blatt.js */
import { SERVER } from './server.js';
import { SPEICHER } from './speicher.js';
import { NETZ } from './netz.js';
import { PATCH } from './patch.js';
import { STROM } from './strom.js';
import { SONSTIGES } from './sonstiges.js';

export const ANSICHTEN = { ...SERVER, ...SPEICHER, ...NETZ, ...PATCH, ...STROM, ...SONSTIGES };
