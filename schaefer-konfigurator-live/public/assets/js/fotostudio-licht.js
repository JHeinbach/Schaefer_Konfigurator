/* =====================================================================
   SCHÄFER Konfigurator Live – Fotostudio-Licht für das 3D-Fenster
   ---------------------------------------------------------------------
   Lichtstimmung wie die Produktfotos des Herstellers: dunkles Fotostudio mit
   großen Softboxen vor weißer Hohlkehle. Die Front ist hell ausgeleuchtet, die
   Seite liegt deutlich dunkler, Glas und schwarzer Lack spiegeln die Softboxen
   statt einer rundum hellen Umgebung (sonst wirkt alles blass und flach).
   Inhalt
     1. Tonwertkurve wie Blender „AgX – Medium High Contrast“ (aus OpenColorIO
        gemessen, als Tschebyschow-Polynom im Log2-Raum) – ersetzt die AgX-
        Funktion in den Shadern, damit Material- und Nachbearbeitungs-Shader
        dieselbe Kurve verwenden
     2. Studio-Umgebung: dunkler Raum, breite Softbox vor dem Produkt, Deckenfeld,
        schwache Aufheller links und rechts, Kantenleuchten schräg hinten,
        heller Boden und Rückwand (Hohlkehle)
     3. Ausrichtung an der Produktfront, links/rechts symmetrisch – jede Schrägansicht
        von vorn sieht aus wie die Herstellerfotos (Front hell, Seite dunkler).
        Beim Umrunden schwenkt das Studio weich zur Rückseite. Eine nahe Leuchte
        gibt den Verlauf auf der Front (oben heller) und den Glanz auf dunklem Lack.
     4. Werte (abgeglichen an Messpunkten der Herstellerfotos)
   Genutzt vom Rack-Konfigurator über die gemeinsame Bühne (product-stage.js, Option „studio“).
   ===================================================================== */

/* 1. Tonwertkurve: Tschebyschow-Näherung (Grad 12, Clenshaw) der Blender-Kurve für Grauwerte, Eingang log2 −9,75 … +4,
   Ausgang sRGB-kodiert; Abweichung zur OpenColorIO-Messung unter 1/255. Ohne Tabellen, damit es auch in GLSL ES 1.0
   (Nachbearbeitungs-Shader) läuft. */
const C = [0.4690679, 0.58903359, 0.047029866, -0.10725694, -0.018697591, 0.022865264, 0.003990034, -0.0096182974, -0.0037522036, 0.0040149242, 0.0028986517, -0.0019310614, -0.00068250278];
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const CLENSHAW = C.slice(1).reverse().map(k => `  b0 = 2.0 * u * b1 - b2 + ${f(k)}; b2 = b1; b1 = b0;`).join('\n');
const GLSL = `
float skpKurve( float x ) {
  float e = log2( max( x, 1e-10 ) );
  if ( e <= -9.75 ) return 0.0;
  if ( e >= 4.0 ) return 1.0;
  float u = 2.0 * ( e + 9.75 ) / 13.75 - 1.0, b0 = 0.0, b1 = 0.0, b2 = 0.0;
${CLENSHAW}
  float y = clamp( u * b1 - b2 + ${f(C[0])}, 0.0, 1.0 );
  return y <= 0.04045 ? y / 12.92 : pow( ( y + 0.055 ) / 1.055, 2.4 );   // die Bühne kodiert danach wieder sRGB
}
vec3 AgXToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  return vec3( skpKurve( color.r ), skpKurve( color.g ), skpKurve( color.b ) );
}
`;

let gepatcht = false;
/** AgX-Funktion aller Shader durch die Blender-Kurve ersetzen (einmal je Seite, vor dem ersten Kompilieren) */
export function tonwerteWieBlender(THREE) {
  if (gepatcht) return; gepatcht = true;
  const c = THREE.ShaderChunk.tonemapping_pars_fragment, a = c.indexOf('vec3 AgXToneMapping'), b = c.indexOf('vec3 NeutralToneMapping');
  if (a < 0 || b < a) { console.warn('Fotostudio-Licht: AgX-Funktion nicht gefunden, Standardkurve bleibt'); return; }
  THREE.ShaderChunk.tonemapping_pars_fragment = c.slice(0, a) + GLSL + c.slice(b);
}

/* 4. Werte – Produktraum: +z = Front, Azimut in Grad von der Front aus (gespiegelt links/rechts), Höhe in Grad */
export const STUDIO_WERTE = {
  belichtung: 0.85, umgebung: 1, hintergrund: '#f3f5f6', hintergrundK: 3.87, schattenDeckkraft: 0.4, schattenWeich: 14,
  schattenlicht: 0,   // Anteil Hauptlicht über die feste, schattenwerfende Leuchte der Bühne
  dunkel: 0.04,                                                       // Studio jenseits der Leuchten
  haupt: 14.6, hauptBreite: 11.25, hauptHoehe: 1.8, hauptWinkel: 0,  // breite Softbox vor dem Produkt in Augenhöhe (9 m entfernt, Maße in m)
  decke: 15.1, deckeGr: [5, 5],                                       // Deckenfeld über dem Produkt
  aufheller: 0.82, aufhellerAz: 75, aufhellerWinkel: 17, aufhellerGr: [3, 5],   // je einer links und rechts
  kante: 2, kanteAz: 121, kanteWinkel: 10, kanteGr: [4.6, 3.1],      // Kantenleuchten schräg hinten links und rechts: Glanz auf den Seitenwänden
  boden: 0.24, bodenR: 3.1, bodenVersatz: -2.5, wand: 0.76, wandB: 9, // Hohlkehle: heller Boden unter und hinter dem Produkt, Rückwand dahinter
  // nahe Leuchten [Azimut (≠ 0: Paar links/rechts), Höhe, Abstand in m bei einem Schrank, Stärke in cd]; Abstand und Stärke wachsen mit der Aufstellung
  nah: [[0, 23, 2, 8.5]],
};
const GROESSE_EIN_SCHRANK = 1.2;   // Radius der Hüllkugel eines 2-m-Schranks – Bezug für die nahen Leuchten

/* 2. + 3. Umgebung an der Produktfront, beim Umrunden weich zur Rückseite geschwenkt */
export function createStudioLicht(THREE, { scene, renderer, werte = STUDIO_WERTE }) {
  let envRT = null, envKey = '';
  const grau = k => new THREE.Color(k, k, k), rad = Math.PI / 180;
  const richtung = (az, el, out = new THREE.Vector3()) => out.set(Math.sin(az * rad) * Math.cos(el * rad), Math.sin(el * rad), Math.cos(az * rad) * Math.cos(el * rad));
  function umgebung() {
    const W = werte, s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: grau(W.dunkel), side: THREE.BackSide })));
    // Softbox: leuchtende Fläche in Richtung dir, zum Produkt ausgerichtet. Der Rand läuft weich aus (wie der Diffusorstoff
    // echter Softboxen) – sonst erschiene er in Glas und Lack als harte Lichtkante. Innere Lagen liegen etwas näher und decken die äußeren ab.
    const box = (dir, [w, h], k, abst) => {
      for (let i = 0; i < 6; i++) {
        const f = 1.15 - i * 0.07, t = (i + 1) / 6, m = new THREE.Mesh(new THREE.PlaneGeometry(w * f, h * f), new THREE.MeshBasicMaterial({ color: grau(k * t * t * (3 - 2 * t)), side: THREE.DoubleSide }));
        m.position.copy(dir).normalize().multiplyScalar(abst - i * 0.02); m.lookAt(0, 0, 0); s.add(m);
      }
    };
    box(richtung(0, W.hauptWinkel), [W.hauptBreite, W.hauptHoehe], W.haupt, 9);
    box(new THREE.Vector3(0, 1, 0.05), W.deckeGr, W.decke, 7);
    for (const sg of [-1, 1]) {
      box(richtung(sg * W.aufhellerAz, W.aufhellerWinkel), W.aufhellerGr, W.aufheller, 9);
      if (W.kante > 0) box(richtung(sg * W.kanteAz, W.kanteWinkel), W.kanteGr, W.kante, 9);
    }
    // Boden mit weichem Rand (Ringe nach außen dunkler) – eine harte Kante erschiene in Glas und Lack als scharfe Linie
    for (let i = 0; i < 12; i++) {
      const r0 = W.bodenR * (0.5 + i * 0.1), r1 = r0 + W.bodenR * 0.1, t = (i + 0.5) / 12, k = W.boden * (1 - t * t * (3 - 2 * t));
      const ring = new THREE.Mesh(i ? new THREE.RingGeometry(r0, r1, 64) : new THREE.CircleGeometry(r1, 64), new THREE.MeshBasicMaterial({ color: grau(i ? k : W.boden) }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(0, -0.02, W.bodenVersatz); s.add(ring);
    }
    const wand = new THREE.Mesh(new THREE.PlaneGeometry(W.wandB, 10), new THREE.MeshBasicMaterial({ color: grau(W.wand) }));
    wand.position.set(0, 4, -8); s.add(wand);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0); pm.dispose();
    s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return rt;
  }
  // je Eintrag eine Leuchte (Azimut 0) oder ein gespiegeltes Paar mit halber Stärke
  const nahe = werte.nah.flatMap(([az], i) => (az ? [-1, 1] : [0]).map(sg => {
    const l = new THREE.PointLight('#ffffff', 0, 0, 2); l.name = 'Fotostudio Leuchte ' + (i + 1); l.visible = false; l.userData.nah = [i, sg]; scene.add(l); return l;
  }));
  const v = new THREE.Vector3(), dir = new THREE.Vector3(), achse = new THREE.Vector3(0, 1, 0);
  const schluessel = () => JSON.stringify([werte.dunkel, werte.haupt, werte.hauptBreite, werte.hauptHoehe, werte.hauptWinkel, werte.decke, werte.deckeGr, werte.aufheller, werte.aufhellerAz, werte.aufhellerWinkel, werte.aufhellerGr, werte.kante, werte.kanteAz, werte.kanteWinkel, werte.kanteGr, werte.boden, werte.bodenR, werte.bodenVersatz, werte.wand, werte.wandB]);
  let an = false;
  return {
    get an() { return an; },
    // Neu aufbauen, wenn sich ein Wert geändert hat (Abgleich) oder nach Kontextverlust
    get umgebung() {
      const k = schluessel();
      if (!envRT || envKey !== k) { if (envRT) envRT.dispose(); envRT = umgebung(); envKey = k; }
      return envRT.texture;
    },
    neuAufbauen() { envRT = null; },   // nach Kontextverlust gehört das alte Ziel nicht mehr zum Kontext
    schalten(ja) { an = !!ja; nahe.forEach(l => { l.visible = an; }); if (!an) scene.environmentRotation.set(0, 0, 0); },
    /** Studio vor jedem Bild ausrichten: bis 60° seitlich steht es an der Front, ab 120° an der Rückseite, dazwischen schwenkt es weich.
        groesse = Radius der Hüllkugel des Inhalts; bei Reihen rücken die nahen Leuchten mit, damit nichts überstrahlt. */
    nachfuehren(camera, ziel, groesse = GROESSE_EIN_SCHRANK) {
      if (!an) return;
      v.subVectors(camera.position, ziel);
      const a = Math.abs(Math.atan2(v.x, v.z)), t = Math.min(1, Math.max(0, (a - Math.PI / 3) / (Math.PI / 3)));
      const dreh = Math.sign(v.x || 1) * Math.PI * t * t * (3 - 2 * t);
      scene.environmentRotation.set(0, dreh, 0);
      const s = Math.max(1, groesse / GROESSE_EIN_SCHRANK);
      for (const l of nahe) {
        const [i, sg] = l.userData.nah, [az, el, d, k] = werte.nah[i];
        richtung(sg * az, el, dir).applyAxisAngle(achse, dreh);
        l.position.copy(ziel).addScaledVector(dir, d * s); l.intensity = (sg ? k / 2 : k) * s * s;
      }
    },
  };
}
