/* Anzeigen, Skalen und Schilder als gezeichnete Bilder (nur Ansicht). bildZeichnen('art|angabe|…') → { canvas, leucht?, rau? } */
const flaeche = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return [c, c.getContext('2d')]; };
const schrift = (g, px, fett) => { g.font = `${fett ? 'bold ' : ''}${px}px "Open Sans", Arial, sans-serif`; };
const ARTEN = {
  /** Messanzeige einer PDU */
  pdu(w = '16,0') { const [c, g] = flaeche(256, 200); g.fillStyle = '#0A2C46'; g.fillRect(0, 0, 256, 200); g.fillStyle = '#9FD8FF'; schrift(g, 26, true); g.fillText('L1', 16, 48); g.fillText('L2', 16, 98); g.fillText('L3', 16, 148); schrift(g, 34, true); g.textAlign = 'right'; g.fillText(w + ' A', 238, 50); g.fillText('230 V', 238, 100); g.fillText('0,00 kWh', 238, 150); g.textAlign = 'left'; schrift(g, 18); g.fillText('Messung je Phase', 16, 186); return { canvas: c, leucht: 0.55, rau: 0.15 }; },
  /** Touch-Anzeige eines Kühlgeräts */
  kuehlung(t = '22,0') { const [c, g] = flaeche(512, 300); g.fillStyle = '#F3F7FA'; g.fillRect(0, 0, 512, 300); g.fillStyle = '#009EE3'; g.fillRect(0, 0, 512, 44); g.fillStyle = '#fff'; schrift(g, 24, true); g.fillText('Zuluft', 18, 31); g.fillStyle = '#12324A'; schrift(g, 92, true); g.fillText(t + ' °C', 90, 160); schrift(g, 24); g.fillText('Lüfter 45 %   Ventil 38 %', 96, 206); g.fillStyle = '#009EE3'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(100 + i * 104, 254, 24, 0, 7); g.fill(); } return { canvas: c, leucht: 0.5, rau: 0.15 }; },
  /** Höheneinheiten-Skala eines 19-Zoll-Profils: Zahl je HE */
  he(n = '43', richtung = 'auf') { const N = +n, [c, g] = flaeche(32, Math.min(4096, N * 88)), p = c.height / N; g.fillStyle = 'rgba(30,34,38,.85)'; schrift(g, 22, true); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < N; i++) g.fillText(String(richtung === 'auf' ? i + 1 : N - i), 16, c.height - (i + 0.5) * p); return { canvas: c, rau: 0.4, metall: 0.3 }; },
  /** Beschriftung, dunkle oder helle Schrift */
  text(t, farbe = '#E8EAEC', grund = '') { const [c, g] = flaeche(512, 96); if (grund) { g.fillStyle = grund; g.fillRect(0, 0, 512, 96); } g.fillStyle = farbe; schrift(g, 58, true); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 50, 500); return { canvas: c, rau: 0.5 }; },
  bildschirm() { const [c, g] = flaeche(640, 480); g.fillStyle = '#101820'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#1D2B38'; for (let i = 0; i < 6; i++) g.fillRect(24 + (i % 3) * 200, 60 + (i / 3 | 0) * 200, 184, 180); g.strokeStyle = '#33B5E8'; g.lineWidth = 12; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(116 + (i % 3) * 200, 160 + (i / 3 | 0) * 200, 58, 2.4, 2.4 + 2 + i * 0.35); g.stroke(); } g.fillStyle = '#DDE8EE'; schrift(g, 24, true); g.fillText('Rack-Überwachung', 24, 40); return { canvas: c, leucht: 0.6, rau: 0.15 }; },
};
export function bildZeichnen(s) { const [art, ...a] = s.split('|'); return ARTEN[art](...a); }
