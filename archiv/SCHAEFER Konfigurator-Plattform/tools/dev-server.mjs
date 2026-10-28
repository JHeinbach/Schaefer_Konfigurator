/* Entwicklungsstart: wie npm start, zusätzlich Entwicklungsfunktionen (SKP_DEV=1, z. B. Bildabgleich der 3D-Modelle) */
process.env.SKP_DEV = '1';
await import('../server/index.js');
