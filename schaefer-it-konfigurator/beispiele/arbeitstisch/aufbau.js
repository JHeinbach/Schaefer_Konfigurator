/* =====================================================================
   Arbeitstisch (Beispiel) – Vorlage für Tische ohne 3D-Modell, nur aus Kästen
   Zeigt: Höhenverstellung (b.hub), Zahlenmerkmal (steckdosen), Holz, gelochte Wand, eigene Detailansicht, Startraum Werkhalle
   Inhalt: aufbauen(_, werte) · titel
   ===================================================================== */
// k: Werkzeuge des Konfigurators (k.bau, k.lack, k.holz, k.alu …; siehe app/konfigurator/baukasten.js). Alle Maße in mm.
export default function (k) {
  return {
    // Ohne 3D-Modell: nichts zu laden
    laden: async () => ({}),
    aufbauen(_, w) {
      // Maße in mm: B Breite, T Tiefe, H Plattenoberkante (höhenverstellbar: unterste Stellung), x Abstand der Säulen von der Mitte
      const b = k.bau(), B = Number(w.breite), T = 750, motor = w.gestell === 'motor', H = motor ? 700 : 850, lack = k.lack(w.farbe), x = B / 2 - 110;
      for (const s of [-1, 1]) { b.kasten(lack, s * x - 40, s * x + 40, 0, 30, -T / 2 + 20, T / 2 - 20, { radius: 6, name: 'Fuß' }); b.kasten(lack, s * x - 38, s * x + 38, 30, motor ? 640 : H - 60, -62, 38, { radius: 4, name: 'Säule' }); }
      // Alles in dieser Gruppe fährt mit der Höhenverstellung (b.hub unten) nach oben
      const g = b.gruppe('Tischplatte', 0, 0, 0);
      if (motor) for (const s of [-1, 1]) b.kasten(k.alu, s * x - 31, s * x + 31, 240, H - 50, -54, 30, { radius: 3, in: g, name: 'Säule innen' });
      for (const s of [-1, 1]) b.kasten(lack, s * x - 34, s * x + 34, H - 70, H - 40, -T / 2 + 60, T / 2 - 60, { in: g, name: 'Träger' });
      b.kasten(lack, -x, x, H - 80, H - 42, -40, 10, { in: g, name: 'Quertraverse' });
      b.kasten(k.holz(w.platte), -B / 2, B / 2, H - 40, H, -T / 2, T / 2, { radius: 3, in: g, name: 'Platte' });
      const n = Number(w.steckdosen), l = n * 62 + 40;
      if (n) { b.kasten(k.alu, -l / 2, l / 2, H, H + 58, -T / 2 + 14, -T / 2 + 64, { radius: 3, in: g, name: 'Steckdosenleiste' }); for (let i = 0; i < n; i++) b.zylinder(k.schwarz, 21, 3, (i - (n - 1) / 2) * 62, H + 29, -T / 2 + 65, { achse: 'z', in: g, name: 'Steckdose' }); }
      if (w.aufbau === 'lochwand') { for (const s of [-1, 1]) b.kasten(lack, s * x - 20, s * x + 20, H, H + 900, -T / 2, -T / 2 + 12, { in: g, name: 'Pfosten' }); b.lochfeld(w.farbe, 2 * x - 40, 560, 0, H + 600, -T / 2 + 13, { loch: 10, teilung: 38, form: 'square', in: g }); }
      // Hub 400 mm: Platte fährt von 700 auf 1100 mm
      if (motor) b.hub(g, { name: 'Tischhöhe', weg: 400 });
      return b.fertig({ masse: { breite: B, hoehe: w.aufbau === 'lochwand' ? H + 900 : H, tiefe: T }, ansichten: n ? [{ id: 'strom', name: 'Steckdosen', richtung: [0.3, 0.5, 1], ziel: [0, H + 20, -T / 2 + 60], groesse: 700 }] : [] });
    },
    titel: w => `Arbeitstisch · ${Number(w.breite).toLocaleString('de-DE')} mm`, imTitel: ['breite'],
  };
}
