export { default } from '../is1.mjs';
// Alle Einbauten im Plan, damit ihre CAD-Körper im Paket liegen
export const proben = ['chrom75', 'chrom110', 'stahl1', 'kunststoff'].map(rangierart => ({ rangierart, rangier: 1, buerstenblenden: 2, fachboeden: 1, auszugboeden: 1, schublade: '2', leuchte: 'ja', blenden: 10, brand: '1', monitoring: 'ja' }));
