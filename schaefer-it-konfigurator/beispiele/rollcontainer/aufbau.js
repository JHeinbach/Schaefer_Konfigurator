/* =====================================================================
   Rollcontainer (Beispiel) – Vorlage für Schubladenschränke
   Zeigt: Schubladen ohne Türen (b.auszug), Rollen (b.zylinder), Textmerkmal (schild) als Beschriftung im 3D-Modell
   Inhalt: aufbauen(_, werte) · titel · schild(…)
   ===================================================================== */
export default function (k) {
  return {
    laden: async () => ({}),
    aufbauen(_, w) {
      // Maße in mm: B Breite, T Tiefe, UNTEN Höhe von Rollen (90) bzw. Sockel (60), H Gesamthöhe
      const b = k.bau(), B = 420, T = 580, UNTEN = w.stand === 'rollen' ? 90 : 60, H = UNTEN + 520, lack = k.lack(w.korpus), front = k.lack(w.front), v = T / 2;
      for (const s of [-1, 1]) b.kasten(lack, s < 0 ? -B / 2 : B / 2 - 14, s < 0 ? -B / 2 + 14 : B / 2, UNTEN, H, -v, v - 2, { name: 'Seite' });
      b.kasten(lack, -B / 2, B / 2, H - 16, H, -v, v, { radius: 3, name: 'Deckel' }); b.kasten(lack, -B / 2 + 14, B / 2 - 14, UNTEN, UNTEN + 14, -v, v - 2, { name: 'Boden' }); b.kasten(lack, -B / 2 + 14, B / 2 - 14, UNTEN, H - 16, -v, -v + 2, { name: 'Rückwand' });
      if (w.stand === 'rollen') for (const x of [-1, 1]) for (const z of [-1, 1]) { b.kasten(k.verzinkt, x * 150 - 22, x * 150 + 22, 62, 90, z * 220 - 22, z * 220 + 22, { name: 'Rollengabel' }); b.zylinder(k.gummi, 38, 26, x * 150, 38, z * 220, { achse: 'x', name: 'Rolle' }); }
      else b.kasten(k.schwarz, -B / 2 + 20, B / 2 - 20, 0, UNTEN, -v + 20, v - 40, { name: 'Sockel' });
      // Schubladen von oben nach unten; bei 5 ist die oberste flach (60 mm), die übrigen teilen sich den Rest
      const n = Number(w.schuebe), frei = H - 16 - UNTEN - 4, flach = n === 5 ? 60 : 0, hoch = (frei - flach) / (flach ? 4 : n); let oben = H - 18;
      for (let i = 0; i < n; i++) {
        const h = flach && !i ? flach : hoch, y1 = oben, y0 = oben - h + 3, g = b.gruppe(`Schublade ${i + 1}`); oben -= h;
        b.kasten(front, -B / 2 + 2, B / 2 - 2, y0, y1, v - 2, v + 16, { radius: 2, in: g, name: 'Front' }); b.kasten(k.alu, -60, 60, y1 - 22, y1 - 12, v + 16, v + 30, { radius: 3, in: g, name: 'Griff' });
        b.kasten(k.verzinkt, -B / 2 + 24, B / 2 - 24, y0 + 8, y0 + 10, -v + 20, v - 2, { radius: 0, in: g }); for (const s of [-1, 1]) b.kasten(k.verzinkt, s * (B / 2 - 25) - 1, s * (B / 2 - 25) + 1, y0 + 8, y1 - 14, -v + 20, v - 2, { radius: 0, in: g }); b.kasten(k.verzinkt, -B / 2 + 24, B / 2 - 24, y0 + 8, y1 - 14, -v + 20, -v + 22, { radius: 0, in: g });
        if (!i && w.schild) schild(g, String(w.schild), (y0 + y1) / 2 - 8, v + 16.4);
        // Auszug 420 mm nach vorn
        b.auszug(g, { id: `schub${i + 1}`, name: `Schublade ${i + 1}`, weg: 420 });
      }
      return b.fertig({ masse: { breite: B, hoehe: H, tiefe: T } });
    },
    // imTitel darf statt einer Liste auch ein Objekt mit includes(id) sein: hier entfällt „schild“ im Kurztext nur, solange es leer ist
    titel: w => `Rollcontainer · ${w.schuebe} Schubladen`, imTitel: { includes: id => id === 'schuebe' || (id === 'schild' && !k.werte().schild) },
    texte: { oeffnen: 'Schubladen öffnen', schliessen: 'Schubladen schließen' },
  };
  /** Beschriftungsschild auf der obersten Schublade: Text auf eine Canvas-Textur gezeichnet; y, z in mm.
      ownMaterial: eigener Werkstoff je Schild, den die Bühne beim Neuaufbau wieder freigibt */
  function schild(ziel, text, y, z) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#1b1d1f'; x.font = '600 52px "Open Sans", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 50, 480);
    const t = new k.THREE.CanvasTexture(c); t.colorSpace = k.THREE.SRGBColorSpace; const m = new k.THREE.Mesh(new k.THREE.PlaneGeometry(0.15, 0.028), new k.THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.position.set(-0.11, y / 1000, z / 1000); m.name = 'Schild'; m.userData.ownMaterial = true; ziel.add(m);
  }
}
