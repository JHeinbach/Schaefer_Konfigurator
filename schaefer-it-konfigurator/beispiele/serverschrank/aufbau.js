/* =====================================================================
   Serverschrank (Beispiel) – Vorlage für IT-Technik
   Zeigt: eigener Raum im Paket (raeume), Rückansicht, Lochblech, Höheneinheiten, Schritt mit offener Tür (groups: ansicht), Auszug hinter der Tür
   Inhalt: aufbauen(_, werte) · titel
   ===================================================================== */
const HE = 44.45;   // eine Höheneinheit in mm
export default function (k) {
  return {
    laden: async () => ({}),
    aufbauen(_, w) {
      // Maße in mm: H Gesamthöhe (42 HE → 2000, sonst 2200), y0 Unterkante der ersten Höheneinheit, x19 halber Abstand der 19-Zoll-Profile
      const b = k.bau(), n = Number(w.hoehe), H = n === 42 ? 2000 : 2200, B = Number(w.breite), T = Number(w.tiefe), v = T / 2, lack = k.lack(w.farbe), y0 = 70, x19 = 241;
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.kasten(lack, x * (B / 2 - 25) - 25, x * (B / 2 - 25) + 25, 20, H, z * (v - 45) - 25, z * (v - 45) + 25, { radius: 3, name: 'Rahmen' });
      b.kasten(lack, -B / 2, B / 2, H - 30, H, -v + 20, v - 20, { radius: 3, name: 'Dach' }); b.kasten(lack, -B / 2, B / 2, 20, 50, -v + 20, v - 20, { radius: 3, name: 'Boden' });
      for (const s of [-1, 1]) b.kasten(lack, s < 0 ? -B / 2 : B / 2 - 2, s < 0 ? -B / 2 + 2 : B / 2, 50, H - 30, -v + 72, v - 72, { name: 'Seitenwand' });
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.zylinder(k.schwarz, 22, 20, x * (B / 2 - 45), 10, z * (v - 60), { name: 'Stellfuß' });
      for (const z of [v - 130, -v + 190]) for (const s of [-1, 1]) b.kasten(k.verzinkt, s * (x19 + 8) - 8, s * (x19 + 8) + 8, y0, y0 + n * HE, z - 20, z, { radius: 0, name: '19-Zoll-Profil' });
      // Tür aus Rahmen und Füllung (Glas oder Lochblech); Gruppe am Scharnier links, a = +1 vorn, −1 hinten
      const tuer = (id, name, z, glas) => {
        const g = b.gruppe(name, -B / 2 + 4, 0, z), a = z > 0 ? 1 : -1, br = B - 8;
        const r = (p, q, c, d) => b.kasten(lack, p, q, c, d, a > 0 ? 0 : -20, a > 0 ? 20 : 0, { radius: 2, in: g });
        r(0, 50, 30, H - 6); r(br - 50, br, 30, H - 6); r(50, br - 50, 30, 90); r(50, br - 50, H - 66, H - 6);
        if (glas) b.kasten(k.glas, 50, br - 50, 90, H - 66, 8, 13, { radius: 0, in: g, name: 'Scheibe' }); else b.lochfeld(w.farbe, br - 100, H - 156, br / 2, (H + 24) / 2, a * 12, { loch: 5, teilung: 7, versetzt: true, in: g });
        b.kasten(k.schwarz, br - 34, br - 14, H / 2 - 90, H / 2 + 90, a > 0 ? 20 : -38, a > 0 ? 38 : -20, { radius: 5, in: g, name: 'Griff' }); b.tuer(g, { id, name, winkel: a * 120 });
      };
      tuer('tuer1', 'Fronttür', v - 20, w.vorn === 'glas'); tuer('tuer2', 'Rücktür', -v + 20, false);
      // Einbauten von unten nach oben: platz(h) belegt h Höheneinheiten und liefert die Unterkante in mm
      let he = 1; const platz = h => { const y = y0 + (he - 1) * HE; he += h; return y; };
      for (let i = 0; i < Number(w.boeden); i++) { const y = platz(4), g = b.gruppe(`Geräteboden ${i + 1}`); b.kasten(k.lack('9005'), -x19, x19, y, y + 40, v - 130, v - 126, { in: g, name: 'Blende' }); b.kasten(k.lack('9005'), -x19 + 12, x19 - 12, y + 2, y + 5, -v + 200, v - 128, { radius: 0, in: g, name: 'Boden' }); b.auszug(g, { id: `boden${i + 1}`, name: `Geräteboden ${i + 1}`, weg: 480, hinter: ['tuer1'] }); }
      for (let i = 0; i < Number(w.blenden) && he <= n; i++) { const y = platz(1); b.kasten(k.lack('9005'), -x19, x19, y + 0.5, y + HE - 0.5, v - 130, v - 127, { radius: 0.8, name: 'Blindblende' }); }
      return b.fertig({ masse: { breite: B, hoehe: H, tiefe: T }, ansichten: [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.2, -1.4] }] });
    },
    titel: w => `Serverschrank · ${w.hoehe} HE · ${w.breite} × ${Number(w.tiefe).toLocaleString('de-DE')} mm`, imTitel: ['hoehe', 'breite', 'tiefe'],
  };
}
