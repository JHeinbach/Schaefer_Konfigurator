/* =====================================================================
   SCHÄFER Konfigurator Live – Fotostudio-Licht für das 3D-Fenster
   ---------------------------------------------------------------------
   Gleiche Lichtstimmung wie die Optionsbilder aus dem Blender-Fotostudio
   (tools/rack/fotostudio/studio.py): dunkle Lacke (RAL 9005) bleiben
   lesbares Dunkelgrau statt Schwarz, helle Lacke wirken nicht überstrahlt.
   Inhalt
     1. Tonwertkurve wie Blender „AgX – Medium High Contrast“ (aus OpenColorIO
        gemessen, als Tschebyschow-Polynom im Log2-Raum) – ersetzt die AgX-
        Funktion in den Shadern, damit Material- und Nachbearbeitungs-Shader
        dieselbe Kurve verwenden
     2. Studio-Umgebung: gleichmäßige Wand, heller Boden, gedämpfte Decke
     3. Drei Leuchten relativ zur Kamera (Haupt-, Aufheller-, Kantenlicht) –
        wie im Fotostudio, jede Ansicht ist gleich ausgeleuchtet
     4. Werte (abgeglichen an Messpunkten der Studio-Renderings)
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

/* 4. Werte */
export const STUDIO_WERTE = {
  belichtung: 2.3, umgebung: 0.78, hintergrund: '#f6fafa', schattenDeckkraft: 0.4, schattenWeich: 14,
  schattenlicht: 0,   // Anteil Hauptlicht über die feste, schattenwerfende Leuchte der Bühne
  haupt: 1.1, aufheller: 0.28, kante: 0.38,
  wand: 0.55, boden: 0.6, decke: 0.5,
};

/* 2. + 3. Umgebung und Leuchten */
export function createStudioLicht(THREE, { scene, renderer, werte = STUDIO_WERTE }) {
  let envRT = null, envKey = '';
  function umgebung() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(werte.wand, werte.wand, werte.wand * 1.01), side: THREE.BackSide })));
    s.add(new THREE.Mesh(new THREE.SphereGeometry(19, 32, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(werte.decke, werte.decke, werte.decke), side: THREE.BackSide })));
    const boden = new THREE.Mesh(new THREE.CircleGeometry(19.5, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(werte.boden, werte.boden, werte.boden) }));
    boden.rotation.x = -Math.PI / 2; boden.position.y = -0.01; s.add(boden);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.04); pm.dispose();
    s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return rt;
  }
  const leuchten = [['Hauptlicht', 0.8, 0.65, 4.2, '#ffffff'], ['Aufheller', 0.7, -0.9, 1.6, '#f7f9ff'], ['Kantenlicht', -0.9, -0.3, 3.5, '#ffffff']].map(([name, f, l, h, farbe]) => {
    const d = new THREE.DirectionalLight(farbe, 0); d.name = 'Fotostudio ' + name; d.userData.lage = [f, l, h]; scene.add(d, d.target); return d;
  });
  const v = new THREE.Vector3(), links = new THREE.Vector3(), oben = new THREE.Vector3(0, 1, 0);
  let an = false;
  return {
    get an() { return an; },
    // Neu aufbauen, wenn sich Wand, Boden oder Decke geändert haben (Abgleich) oder nach Kontextverlust
    get umgebung() {
      const k = [werte.wand, werte.boden, werte.decke].join('|');
      if (!envRT || envKey !== k) { if (envRT) envRT.dispose(); envRT = umgebung(); envKey = k; }
      return envRT.texture;
    },
    neuAufbauen() { envRT = null; },   // nach Kontextverlust gehört das alte Ziel nicht mehr zum Kontext
    schalten(ja) {
      an = !!ja;
      const st = [werte.haupt, werte.aufheller, werte.kante];
      leuchten.forEach((d, i) => { d.intensity = an ? st[i] : 0; d.visible = an; });
    },
    /** Leuchten der Kamera nachführen (vor jedem Bild): Hauptlicht oben vorn links, Aufheller rechts, Kante hinten */
    nachfuehren(camera, ziel) {
      if (!an) return;
      v.subVectors(camera.position, ziel); v.y = 0;
      if (v.lengthSq() < 1e-8) v.set(0, 0, 1); v.normalize(); links.crossVectors(v, oben).normalize();
      for (const d of leuchten) {
        const [f, l, h] = d.userData.lage;
        d.position.copy(ziel).addScaledVector(v, f * 4.5).addScaledVector(links, l * 4.5); d.position.y += h;
        d.target.position.copy(ziel); d.target.updateMatrixWorld();
      }
    },
  };
}
