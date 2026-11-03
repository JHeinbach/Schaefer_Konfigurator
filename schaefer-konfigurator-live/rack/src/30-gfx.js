/* =====================================================================
   GFX – Materialien, Texturen, Geometrie-Bibliothek
   Einheiten: Meter. Alle Maße im Code in mm über mm() umgerechnet.
   ===================================================================== */
const mm = v => v / 1000;

const GFX = (() => {
  let renderer = null, maxAniso = 8;
  const cache = new Map();
  // Zwischengespeicherte Geometrien sind „geteilt“ – sie werden beim Modellwechsel nie freigegeben (siehe Stage.disposeGroup)
  const memo = (k, fn) => { let v = cache.get(k); if (v === undefined) { v = fn(); cache.set(k, v); if (v && v.isBufferGeometry) v.userData.shared = true; } return v; };
  const quality = { level: 'high' };   // 'standard' | 'high' | 'ultra'

  function init(r) { renderer = r; maxAniso = r.capabilities.getMaxAnisotropy(); }
  // Durchsicht der Lochbleche in der Fernansicht: 0,3 = gedämpftes Schrankinnere (Raum, Rechenzentrum);
  // im Fotostudio-Licht physikalisch offen (1,0) mit scharfem Lochraster wie auf den Herstellerfotos (product-stage.js ruft studioModus)
  const STUDIO = { perfOffen: 1, innenFaktor: 0.24, innenFaktorLoch: 0.07, innenDurchsicht: 0, perfUnschaerfe: 0 }, PERF_NORMAL = 0.3, perfOffen = { value: PERF_NORMAL }, perfMip = { value: 0 };
  /* Schrankinneres im Fotostudio-Licht: Das Gehäuse schattet das Licht ab. Hier wird alles im Schrankvolumen und jede Innenseite
     des Gehäuses (Normale zeigt nach innen) mit einem Faktor abgedunkelt – gemeinsame Uniforms für alle Materialien, Außenflächen
     (Lack, Dach, Seiten, Türen außen) bleiben unverändert. Mit Lochtür vorn fällt deutlich mehr Licht hinein als hinter Glas
     (Herstellerfotos: Colocation-Schrank innen hell, Netzwerkschrank mit Glastür innen dunkel). */
  const INNEN = { skpInnenMin: { value: new THREE.Vector3() }, skpInnenMax: { value: new THREE.Vector3() }, skpInnenAn: { value: 0 }, skpInnenFaktor: { value: STUDIO.innenFaktor }, skpInnenDurchsicht: { value: STUDIO.innenDurchsicht } };
  let studioAn = false, hatBox = false, lochtuer = false;
  function innenAnwenden() { INNEN.skpInnenAn.value = studioAn && hatBox ? 1 : 0; INNEN.skpInnenFaktor.value = lochtuer ? STUDIO.innenFaktorLoch : STUDIO.innenFaktor; INNEN.skpInnenDurchsicht.value = STUDIO.innenDurchsicht; }
  // perfMip: Lochung in der Fernansicht etwas gröber gemittelt – sonst Streifen (Moiré), sobald die Tür stark durchsichtig ist
  function studioModus(ein) { studioAn = !!ein; perfOffen.value = studioAn ? STUDIO.perfOffen : PERF_NORMAL; perfMip.value = studioAn ? STUDIO.perfUnschaerfe : 0; innenAnwenden(); }
  const INNEN_VERTEX = `
    #ifdef USE_INSTANCING
      skpWPos = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
    #else
      skpWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
    #endif`;
  // Blickseite aus der Geometrie im Bild (nicht aus den Modellnormalen): Fläche zur Kamera gedreht, zeigt sie zur Schrankmitte, sieht man die Innenseite
  const INNEN_SEITE = `
    bool skpInnenseite() {
      vec3 n = normalize( cross( dFdx( skpWPos ), dFdy( skpWPos ) ) );
      if ( dot( n, cameraPosition - skpWPos ) < 0.0 ) n = -n;
      return all( greaterThan( skpWPos, skpInnenMin - 0.005 ) ) && all( lessThan( skpWPos, skpInnenMax + 0.005 ) ) && dot( n, ( skpInnenMin + skpInnenMax ) * 0.5 - skpWPos ) > 0.0;
    }`;
  const INNEN_FRAGMENT = `
    if ( skpInnenAn > 0.5 ) {
      bool tief = all( greaterThan( skpWPos, skpInnenMin + 0.03 ) ) && all( lessThan( skpWPos, skpInnenMax - 0.03 ) );
      bool innenseite = skpInnenseite();
      if ( tief || innenseite ) { reflectedLight.directDiffuse *= skpInnenFaktor; reflectedLight.directSpecular *= skpInnenFaktor; reflectedLight.indirectDiffuse *= skpInnenFaktor; reflectedLight.indirectSpecular *= skpInnenFaktor; }
    }`;
  function innenPatch(m) {
    if (m.userData.innenPatch || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return;
    m.userData.innenPatch = true;
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, INNEN);
      sh.vertexShader = 'varying vec3 skpWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + INNEN_VERTEX);
      sh.fragmentShader = '#define SKP_INNEN\nvarying vec3 skpWPos;\nuniform vec3 skpInnenMin;\nuniform vec3 skpInnenMax;\nuniform float skpInnenAn;\nuniform float skpInnenFaktor;\nuniform float skpInnenDurchsicht;\n'
        + sh.fragmentShader.replace('void main() {', INNEN_SEITE + '\nvoid main() {').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + INNEN_FRAGMENT);
    };
    m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : this.onBeforeCompile.toString()) + '|innen2'; };
    m.needsUpdate = true;
  }
  function innenraumMarkieren(group, { lochtuerVorn = false } = {}) {
    const racks = (group.userData && group.userData.racks) || [];
    hatBox = racks.length > 0; lochtuer = !!lochtuerVorn;
    if (hatBox) {
      group.updateMatrixWorld(true);
      const box = new THREE.Box3(); for (const r of racks) box.union(new THREE.Box3().setFromObject(r));
      INNEN.skpInnenMin.value.copy(box.min); INNEN.skpInnenMax.value.copy(box.max);
      group.traverse(o => { if (o.isMesh && o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) innenPatch(m); });
    }
    innenAnwenden();
  }

  /* ---------------- Shader-Erweiterungen ---------------- */
  const NOISE_GLSL = `
    varying vec3 vWPos;
    float rk_h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float rk_noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(rk_h13(i), rk_h13(i + vec3(1,0,0)), f.x), mix(rk_h13(i + vec3(0,1,0)), rk_h13(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(rk_h13(i + vec3(0,0,1)), rk_h13(i + vec3(1,0,1)), f.x), mix(rk_h13(i + vec3(0,1,1)), rk_h13(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
  const WPOS_VERTEX = `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vWPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
    #else
      vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
    #endif`;

  // Pulverbeschichtung: feine Orangenhaut-Struktur (Normalen + Rauheit)
  function powderPatch(m, { scale = 700, rough = 0.07, bump = 0.035 } = {}) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <begin_vertex>', WPOS_VERTEX);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL)
        // Struktur ausblenden, sobald sie kleiner als ein Bildpunkt wird – sonst flimmert der Lack körnig (Herstellerfotos: glatt, seidenmatt)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float rkFein = clamp(1.6 - length(fwidth(vWPos * ${scale.toFixed(1)})), 0.0, 1.0);
          roughnessFactor = clamp(roughnessFactor + (rk_noise(vWPos * ${scale.toFixed(1)}) - 0.5) * ${rough.toFixed(3)} * rkFein, 0.04, 1.0);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 q = vWPos * ${scale.toFixed(1)}; float n0 = rk_noise(q), nx = rk_noise(q + vec3(0.37,0.0,0.0)), ny = rk_noise(q + vec3(0.0,0.37,0.0));
            normal = normalize(normal + vec3(nx - n0, ny - n0, 0.0) * ${bump.toFixed(3)} * 12.0 * rkFein); }`);
    };
    m.customProgramCacheKey = () => 'powder2' + scale + rough + bump;
    return m;
  }
  // Sendzimir-Verzinkung: Zinkblumen (Helligkeit/Rauheit großflächig variiert)
  function zincPatch(m) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <begin_vertex>', WPOS_VERTEX);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL)
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float s = rk_noise(vWPos * 38.0) * 0.6 + rk_noise(vWPos * 110.0) * 0.4; diffuseColor.rgb *= 0.9 + 0.2 * s; }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + (rk_noise(vWPos * 38.0 + 7.0) - 0.5) * 0.22, 0.05, 1.0);`);
    };
    m.customProgramCacheKey = () => 'zinc';
    return m;
  }
  // Gebürstetes Aluminium (Einhausung): anisotrope Streifen über Rauheit
  function brushedPatch(m) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <begin_vertex>', WPOS_VERTEX);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + (rk_noise(vec3(vWPos.x * 3.0, vWPos.y * 900.0, vWPos.z * 3.0)) - 0.5) * 0.18, 0.05, 1.0);`);
    };
    m.customProgramCacheKey = () => 'brushed';
    return m;
  }

  /* ---------------- Materialien ---------------- */
  const RAL = {
    '7035': { name: 'Lichtgrau', hex: '#C5C7C4' },
    '9005': { name: 'Tiefschwarz', hex: '#16171A' },   // Feinstruktur-Pulver: im Katalogfoto dunkelgrau aufgehellt, nie rein schwarz
    '7016': { name: 'Anthrazitgrau', hex: '#383E42' },
    '9016': { name: 'Verkehrsweiß', hex: '#EEEFEA' },
  };
  function powder(ral) {
    return memo('powder' + ral, () => powderPatch(new THREE.MeshPhysicalMaterial({
      name: `Pulverbeschichtung RAL ${ral}`, color: RAL[ral].hex,
      // abgeglichen an den Herstellerfotos: seidenmatter Lack mit Klarlackschicht, spiegelt die Softboxen weich
      roughness: 0.49, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.33 })));
  }
  const M = {}, GLAS_DECKKRAFT = 0.39;   // Abdunklung durch die Scheibe (Herstellerfotos: Innenraum hinter Glas deutlich dunkler)
  function defineMaterials() {
    M.zinc = zincPatch(new THREE.MeshStandardMaterial({ name: 'Stahl verzinkt', color: '#C9CED3', metalness: 0.92, roughness: 0.3 }));
    M.zincIn = zincPatch(new THREE.MeshStandardMaterial({ name: 'Stahl verzinkt (Innenausbau)', color: '#C4C9CE', metalness: 0.9, roughness: 0.34, envMapIntensity: 0.38 }));
    M.zincDark = zincPatch(new THREE.MeshStandardMaterial({ name: 'Stahl verzinkt (Schatten)', color: '#9DA3A9', metalness: 0.9, roughness: 0.36 }));
    M.steelBlack = new THREE.MeshStandardMaterial({ name: 'Stahl schwarz verzinkt', color: '#23252A', metalness: 0.6, roughness: 0.45 });
    M.chrome = new THREE.MeshStandardMaterial({ name: 'Chrom', color: '#F0F2F4', metalness: 1, roughness: 0.1 });
    M.stainless = brushedPatch(new THREE.MeshStandardMaterial({ name: 'Edelstahl', color: '#D5D9DD', metalness: 1, roughness: 0.28 }));
    M.alu = brushedPatch(new THREE.MeshStandardMaterial({ name: 'Aluminium eloxiert', color: '#C9CDD1', metalness: 0.95, roughness: 0.32 }));
    M.brass = new THREE.MeshStandardMaterial({ name: 'Messing', color: '#C9A65A', metalness: 1, roughness: 0.25 });
    M.plasticBlack = new THREE.MeshPhysicalMaterial({ name: 'Kunststoff schwarz', color: '#151517', roughness: 0.42, metalness: 0, clearcoat: 0.2, clearcoatRoughness: 0.5 });
    M.plasticMatte = new THREE.MeshStandardMaterial({ name: 'Kunststoff matt', color: '#1B1C1F', roughness: 0.78 });
    M.plasticGrey = new THREE.MeshStandardMaterial({ name: 'Kunststoff grau', color: '#8E9297', roughness: 0.6 });
    M.rubber = new THREE.MeshStandardMaterial({ name: 'Gummi', color: '#0F1011', roughness: 0.92 });
    M.seal = new THREE.MeshStandardMaterial({ name: 'Dichtung', color: '#101112', roughness: 0.85 });
    M.brush = new THREE.MeshStandardMaterial({ name: 'Bürstenleiste', color: '#0C0D0E', roughness: 0.98 });
    M.devBody = powderPatch(new THREE.MeshStandardMaterial({ name: 'Gerätegehäuse', color: '#2A2C31', metalness: 0.45, roughness: 0.48 }), { scale: 900, rough: 0.05, bump: 0.02 });
    M.devBodyLight = new THREE.MeshStandardMaterial({ name: 'Gerätegehäuse hell', color: '#B9BDC2', metalness: 0.7, roughness: 0.35 });
    M.devBezel = new THREE.MeshPhysicalMaterial({ name: 'Frontblende', color: '#1C1D21', roughness: 0.38, metalness: 0.25, clearcoat: 0.3 });
    M.devBezelDark = new THREE.MeshStandardMaterial({ name: 'Frontblende dunkel', color: '#111215', roughness: 0.5, metalness: 0.2 });
    M.portInner = new THREE.MeshStandardMaterial({ name: 'Buchse innen', color: '#050506', roughness: 0.9 });
    M.gold = new THREE.MeshStandardMaterial({ name: 'Kontakte', color: '#D4AF37', metalness: 1, roughness: 0.25 });
    M.copper = new THREE.MeshStandardMaterial({ name: 'Kupfer', color: '#B87333', metalness: 1, roughness: 0.3 });
    M.pcbGreen = new THREE.MeshStandardMaterial({ name: 'Leiterplatte', color: '#1F5E3A', roughness: 0.55 });
    // Glas streut kein Licht (Grundfarbe schwarz – sonst wirkt es milchig): sichtbar ist nur die Spiegelung plus das, was dahinter liegt.
    // Die Mischung skaliert die Spiegelung mit der Deckkraft, daher Spiegelstärke 1/Deckkraft → Spiegelung + (1 − Deckkraft) × Hintergrund.
    M.glass = new THREE.MeshPhysicalMaterial({ name: 'ESG-Sicherheitsglas 3 mm', color: '#000000', metalness: 0, roughness: 0.03, transparent: true, opacity: GLAS_DECKKRAFT,
      envMapIntensity: 1, side: THREE.DoubleSide, depthWrite: false, ior: 1.52, specularIntensity: 1 / GLAS_DECKKRAFT });
    // Punktförmige Leuchten würden im glatten Glas als harter weißer Punkt erscheinen – Glas spiegelt nur die Umgebung (Softboxen, Raum)
    M.glass.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= 0.0;'); };
    M.glass.customProgramCacheKey = () => 'glasOhnePunktlicht';
    M.glassTint = c => memo('glassTint' + c, () => new THREE.MeshPhysicalMaterial({ name: 'Glas getönt', color: c, roughness: 0.05, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3 }));
    M.clearPlastic = new THREE.MeshPhysicalMaterial({ name: 'Kunststoff transparent', color: '#DDE6EA', roughness: 0.15, transparent: true, opacity: 0.45, depthWrite: false });
    M.filterMat = new THREE.MeshStandardMaterial({ name: 'Filtermatte', color: '#E4E6E2', roughness: 1 });
    M.yellowGreen = new THREE.MeshStandardMaterial({ name: 'Schutzleiter gn/ge', color: '#3A9A3A', roughness: 0.55 });
    M.yellow = new THREE.MeshStandardMaterial({ name: 'gelb', color: '#E7C11A', roughness: 0.55 });
    M.labelWhite = new THREE.MeshStandardMaterial({ name: 'Beschriftung', color: '#F2F3F4', roughness: 0.6 });
    M.pipeSupply = new THREE.MeshPhysicalMaterial({ name: 'Vorlauf', color: '#1E63D6', roughness: 0.3, clearcoat: 0.6 });
    M.pipeReturn = new THREE.MeshPhysicalMaterial({ name: 'Rücklauf', color: '#D8342E', roughness: 0.3, clearcoat: 0.6 });
    M.hoseBlack = new THREE.MeshStandardMaterial({ name: 'Schlauch EPDM', color: '#141517', roughness: 0.7 });
    M.insulation = new THREE.MeshStandardMaterial({ name: 'Isolierung', color: '#1B1C1E', roughness: 0.95 });
    M.wall = new THREE.MeshStandardMaterial({ name: 'Wand', color: '#E4E2DD', roughness: 0.95 });
    M.floorTile = null; // wird in Stage erzeugt
    M.vc = new THREE.MeshStandardMaterial({ name: 'Vertex-Farben', vertexColors: true, roughness: 0.45, metalness: 0.5 });
    // Spekulare Verdeckung: sehr dunkle Vertex-Farben (Antriebe, Buchsen, Hohlräume) spiegeln die Umgebung nicht
    M.vc.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n float occF = smoothstep(0.012, 0.13, dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722)));\n metalnessFactor *= occF;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.9, roughnessFactor, smoothstep(0.012, 0.13, dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722))));')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= mix(0.12, 1.0, occF);');
    };
    M.vc.customProgramCacheKey = () => 'vcOcc';
    M.vcMatte = new THREE.MeshStandardMaterial({ name: 'Vertex-Farben matt', vertexColors: true, roughness: 0.7, metalness: 0.1 });
    M.dimLine = new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
    M.dimMesh = new THREE.MeshBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
    M.swing = new THREE.MeshBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide });
    M.swingLine = new THREE.LineDashedMaterial({ color: '#009FE3', dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0.8 });
    M.select = new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
  }
  // LEDs (animiert, leuchtend – Bloom-fähig)
  const LED = { g: '#39FF7A', a: '#FFB21E', b: '#2FA8FF', r: '#FF3B3B', w: '#E8F6FF', c: '#3FF0FF' };
  const ledPool = [];
  function ledMat(c, steady = false) {
    const idx = Math.floor(Math.random() * 6);
    return memo(`led${c}${steady}${steady ? 0 : idx}`, () => {
      const m = new THREE.MeshStandardMaterial({ name: 'LED', color: '#000000', emissive: LED[c], emissiveIntensity: steady ? 2.4 : [2.4, 2.4, 0.6, 2.4, 1.6, 2.4][idx], roughness: 0.3 });
      ledPool.push({ m, steady, base: 2.4, speed: 3 + Math.random() * 12, phase: Math.random() * 20, duty: 0.3 + Math.random() * 0.5 });
      return m;
    });
  }
  function animateLeds(t) {
    return;   // LEDs leuchten konstant – Standbild bleibt stabil und darf zwischengespeichert werden
    for (const l of ledPool) {
      if (l.steady) continue;
      const v = (Math.sin(t * l.speed + l.phase) + Math.sin(t * l.speed * 2.3 + l.phase * 1.7)) * 0.25 + 0.5;
      l.m.emissiveIntensity = v < l.duty ? l.base : 0.15;
    }
  }

  /* ---------------- Texturen ---------------- */
  function canvasTex(key, w, h, draw, { srgb = true, repeat = false, flipY = true } = {}) {
    return memo('tex' + key, () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); draw(x, w, h);
      const t = new THREE.CanvasTexture(c);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso; t.flipY = flipY;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    });
  }
  // Sechskant-Lochung für Fernansicht (LOD): exakte Teilung, Mipmap-gemittelt
  function perfAlphaTex(pitch, flat) {
    return memo(`perfA${pitch}${flat}`, () => {
      const W = 128, H = Math.round(W * Math.sqrt(3));   // 2 Spalten × 4 Reihen
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000';
      const P = W / 2, R = (flat / pitch) * P / Math.sqrt(3), rowH = H / 4;
      for (let r = -1; r <= 4; r++) for (let cI = -1; cI <= 2; cI++) {
        const cx = cI * P + (r % 2 ? P / 2 : 0), cy = r * rowH;
        x.beginPath();
        for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + k * Math.PI / 3; const px = cx + R * Math.cos(a), py = cy + R * Math.sin(a); k ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.closePath(); x.fill();
      }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      t.userData.tile = [mm(pitch * 2), mm(pitch * Math.sqrt(3) * 2)];
      return t;
    });
  }
  // Rundlochung versetzt 60° (PX: Rv 3,8–4,5 → 64,7 % frei)
  // Quadratlochung in Reihe (NT Mini Rack, perforierte Tür): Kantenlänge a, Teilung t
  function squareAlphaTex(pitch, side) {
    return memo(`sqA${pitch}${side}`, () => {
      const W = 128; const c = document.createElement('canvas'); c.width = W; c.height = W;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, W); x.fillStyle = '#000';
      const P = W / 2, a = side / pitch * P;
      for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) x.fillRect(q * P + (P - a) / 2, r * P + (P - a) / 2, a, a);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      t.userData.tile = [mm(pitch * 2), mm(pitch * 2)];
      return t;
    });
  }
  function roundAlphaTex(pitch, dia) {
    return memo(`roundA${pitch}${dia}`, () => {
      const W = 128, H = Math.round(W * Math.sqrt(3));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000';
      const P = W / 2, r = (dia / pitch) * P / 2, rowH = H / 4;
      for (let rr = -1; rr <= 4; rr++) for (let cI = -1; cI <= 2; cI++) { x.beginPath(); x.arc(cI * P + (rr % 2 ? P / 2 : 0), rr * rowH, r, 0, Math.PI * 2); x.fill(); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      t.userData.tile = [mm(pitch * 2), mm(pitch * Math.sqrt(3) * 2)];
      return t;
    });
  }
  // Text-/Logo-Decals
  function textTex(text, { w = 512, h = 128, font = '700 72px "Inter", Arial', color = '#1D1D1B', bg = null, align = 'center', rotate = 0 } = {}) {
    return canvasTex(`txt${text}${w}${h}${font}${color}${bg}${rotate}`, w, h, (x) => {
      if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } else x.clearRect(0, 0, w, h);
      x.save(); x.translate(w / 2, h / 2); x.rotate(rotate);
      x.fillStyle = color; x.font = font; x.textAlign = align; x.textBaseline = 'middle';
      x.fillText(text, 0, 2); x.restore();
    });
  }
  function railNumberTex(he, side) {
    return canvasTex(`railnum${he}${side}`, 32, he * 64, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.fillStyle = '#2A2E33'; x.font = '600 26px "Inter", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let u = 1; u <= he; u++) { const y = h - (u - 0.5) * 64; x.fillText(String(u), w / 2, y); x.fillRect(4, h - u * 64, w - 8, 1.5); }
    });
  }

  /* ---------------- Geometrie-Helfer ---------------- */
  const k4 = v => v.toFixed(5);
  const box = (w, h, d) => memo(`box${k4(w)}|${k4(h)}|${k4(d)}`, () => new THREE.BoxGeometry(w, h, d));
  const rbox = (w, h, d, r, seg = 3) => memo(`rbox${k4(w)}|${k4(h)}|${k4(d)}|${k4(r)}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5)));
  const cyl = (rt, rb, h, seg = 24, open = false) => memo(`cyl${k4(rt)}|${k4(rb)}|${k4(h)}|${seg}|${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  const sphere = (r, seg = 16) => memo(`sph${k4(r)}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2)));
  const torus = (R, r, rs = 8, ts = 24, arc = Math.PI * 2) => memo(`tor${k4(R)}|${k4(r)}|${rs}|${ts}|${k4(arc)}`, () => new THREE.TorusGeometry(R, r, rs, ts, arc));
  const plane = (w, h, su = 1, sv = 1) => memo(`pl${k4(w)}|${k4(h)}|${su}|${sv}`, () => {
    const g = new THREE.PlaneGeometry(w, h);
    if (su !== 1 || sv !== 1) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); }
    return g;
  });
  function mesh(geo, mat, { cast = false, receive = false, name } = {}) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; if (name) m.name = name; return m;
  }
  // Mehrere Teilgeometrien (je mit Farbe) zu einer Geometrie mit Vertex-Farben verschmelzen
  function mergeColored(parts) {
    const geos = parts.map(([g, color, matrix]) => {
      let q = g.index ? g.toNonIndexed() : g.clone();
      if (matrix) q.applyMatrix4(matrix);
      for (const k of Object.keys(q.attributes)) if (!['position', 'normal'].includes(k)) q.deleteAttribute(k);
      const c = new THREE.Color(color); const n = q.attributes.position.count; const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      q.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return q;
    });
    return mergeGeometries(geos, false);
  }
  const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

  // Geschlossene, flache Platte mit Löchern (Shape mit Löchern → Extrusion)
  function holedPlate(key, w, h, t, holes) {
    return memo('holed' + key, () => {
      const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, -h / 2);
      for (const hole of holes) s.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 });
      g.translate(0, 0, -t / 2);
      g.computeVertexNormals();
      return g;
    });
  }
  const rectPath = (cx, cy, w, h) => { const p = new THREE.Path(); p.moveTo(cx - w / 2, cy - h / 2); p.lineTo(cx - w / 2, cy + h / 2); p.lineTo(cx + w / 2, cy + h / 2); p.lineTo(cx + w / 2, cy - h / 2); p.lineTo(cx - w / 2, cy - h / 2); return p; };
  const circlePath = (cx, cy, r) => { const p = new THREE.Path(); p.absarc(cx, cy, r, 0, Math.PI * 2, true); return p; };
  const slotPath = (cx, cy, w, h) => { const p = new THREE.Path(); const r = Math.min(w, h) / 2;
    if (h >= w) { p.moveTo(cx - r, cy - h / 2 + r); p.absarc(cx, cy - h / 2 + r, r, Math.PI, 0, false); p.lineTo(cx + r, cy + h / 2 - r); p.absarc(cx, cy + h / 2 - r, r, 0, Math.PI, false); p.lineTo(cx - r, cy - h / 2 + r); }
    else { p.moveTo(cx - w / 2 + r, cy + r); p.absarc(cx - w / 2 + r, cy, r, Math.PI / 2, Math.PI * 1.5, false); p.lineTo(cx + w / 2 - r, cy - r); p.absarc(cx + w / 2 - r, cy, r, -Math.PI / 2, Math.PI / 2, false); p.lineTo(cx - w / 2 + r, cy + r); }
    return p; };

  /* ---------------- Echte Sechskant-Lochung (Geometrie) ----------------
     Dreiecksgitter, Nachbarn in x-Richtung (Teilung p), Reihenabstand p·√3/2.
     Jede Voronoi-Zelle ist ein Sechseck (Schlüsselweite p); das Loch (SW s) liegt
     konzentrisch. Pro Loch: Vorder-/Rückring + Lochwände = 36 Dreiecke.        */
  function perfSheet(w, h, pitch = 7.05, flat = 6.35, thick = 1.0) {
    return memo(`perf${k4(w)}|${k4(h)}|${pitch}|${flat}|${thick}`, () => {
      const p = mm(pitch), t = mm(thick);
      const Rc = p / Math.sqrt(3), Rh = mm(flat) / Math.sqrt(3), rowH = p * Math.sqrt(3) / 2;
      const cols = Math.ceil(w / p) + 2, rows = Math.ceil(h / rowH) + 2;
      const cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cx = -w / 2 - p + c * p + (r % 2 ? p / 2 : 0), cy = -h / 2 - rowH + r * rowH;
        if (cx - Rc < -w / 2 - p * 0.6 || cx + Rc > w / 2 + p * 0.6 || cy - Rc < -h / 2 - p * 0.6 || cy + Rc > h / 2 + p * 0.6) continue;
        cells.push(cx, cy);
      }
      const n = cells.length / 2;
      const pos = new Float32Array(n * 48 * 3), nor = new Int8Array(n * 48 * 3), idx = new Uint32Array(n * 36 * 3);
      const ca = [], sa = []; for (let k = 0; k < 7; k++) { const a = Math.PI / 2 + k * Math.PI / 3; ca.push(Math.cos(a)); sa.push(Math.sin(a)); }
      let v = 0, ii = 0;
      const put = (x, y, z, nx, ny, nz) => { const o = v * 3; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; return v++; };
      for (let c = 0; c < n; c++) {
        const cx = cells[c * 2], cy = cells[c * 2 + 1];
        for (const side of [1, -1]) {
          const z = side * t / 2, base = v;
          for (let k = 0; k < 6; k++) put(cx + Rc * ca[k], cy + Rc * sa[k], z, 0, 0, side * 127);
          for (let k = 0; k < 6; k++) put(cx + Rh * ca[k], cy + Rh * sa[k], z, 0, 0, side * 127);
          for (let k = 0; k < 6; k++) {
            const o0 = base + k, o1 = base + (k + 1) % 6, i0 = base + 6 + k, i1 = base + 6 + (k + 1) % 6;
            if (side > 0) { idx[ii++] = o0; idx[ii++] = o1; idx[ii++] = i1; idx[ii++] = o0; idx[ii++] = i1; idx[ii++] = i0; }
            else { idx[ii++] = o0; idx[ii++] = i1; idx[ii++] = o1; idx[ii++] = o0; idx[ii++] = i0; idx[ii++] = i1; }
          }
        }
        for (let k = 0; k < 6; k++) {
          const mA = Math.PI / 2 + (k + 0.5) * Math.PI / 3, nx = Math.round(-Math.cos(mA) * 127), ny = Math.round(-Math.sin(mA) * 127);
          const x0 = cx + Rh * ca[k], y0 = cy + Rh * sa[k], x1 = cx + Rh * ca[k + 1], y1 = cy + Rh * sa[k + 1];
          const a = put(x0, y0, t / 2, nx, ny, 0), b = put(x1, y1, t / 2, nx, ny, 0), c2 = put(x1, y1, -t / 2, nx, ny, 0), d = put(x0, y0, -t / 2, nx, ny, 0);
          idx[ii++] = a; idx[ii++] = b; idx[ii++] = c2; idx[ii++] = a; idx[ii++] = c2; idx[ii++] = d;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.userData.holes = n;
      g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    });
  }
  // Platzhalter für noch nicht gebaute Nahansichten (keine Eckpunkte → nichts zu zeichnen)
  const EMPTY_GEO = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); g.boundingSphere = new THREE.Sphere(); return g; })();
  // Lochblech mit LOD: nah = echte Löcher, fern = mipmap-gemittelte Alphatextur (vermeidet Moiré)
  function perfPanel(w, h, material, { kind = 'hex', pitch = 6.7, flat = 6.0, dia = 3.8, thick = 1.5, lodDist = 1.6 } = {}) {
    const lod = new THREE.LOD(); lod.name = kind === 'hex' ? `Wabenlochung SW ${flat}/${pitch}` : kind === 'square' ? `Quadratlochung Qg ${dia}–${pitch}` : `Rundlochung Rv ${dia}–${pitch}`;
    // Fernansicht: Blechstärke und Schrägsicht verdecken einen Teil der Öffnungen
    const tex = kind === 'hex' ? perfAlphaTex(pitch, flat * 0.93) : kind === 'square' ? squareAlphaTex(pitch, dia * 0.96) : roundAlphaTex(pitch, dia * 0.94);
    const far = new THREE.Mesh(plane(w, h, w / tex.userData.tile[0], h / tex.userData.tile[1]),
      memo('perfFarMat' + material.uuid + kind, () => {
        const m = material.clone(); m.alphaMap = tex; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.name = material.name + ' (Lochung)';
        // Sichtbare Öffnung abhängig vom Blickwinkel: Lochwand (Blechstärke t / Lochweite d) verdeckt bei Schrägsicht,
        // dazu das gedämpfte Licht im Schrankinneren (Licht passiert die Tür zweimal, Faktor 0,3 – abgeglichen mit den Katalogfotos S. 18/20) → wirkt wie ein echtes Lochblech statt Glas.
        const td = (thick / (kind === 'hex' ? flat : dia)).toFixed(3);
        const prev = material.onBeforeCompile;
        m.onBeforeCompile = (sh, r) => {
          if (prev) prev.call(material, sh, r);
          sh.uniforms.perfOffen = perfOffen; sh.uniforms.perfMip = perfMip;
          sh.fragmentShader = 'uniform float perfOffen;\nuniform float perfMip;\n' + sh.fragmentShader
            .replace('#include <alphamap_fragment>', '#ifdef USE_ALPHAMAP\n diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv, perfMip ).g;\n#endif')
            .replace('#include <opaque_fragment>', `{
            float cosT = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.05, 1.0);
            float tanT = sqrt(1.0 - cosT * cosT) / cosT;
            float openEff = (1.0 - diffuseColor.a) * clamp(1.0 - tanT * ${td}, 0.0, 1.0) * perfOffen;
            #ifdef SKP_INNEN
              // Lochblech auf der abgewandten Schrankseite (z. B. Rücktür, durch die Fronttür gesehen): im Studio dahinter kaum Licht – wie auf den Herstellerfotos
              if ( skpInnenAn > 0.5 && skpInnenseite() ) openEff *= skpInnenDurchsicht;
            #endif
            diffuseColor.a = clamp(1.0 - openEff, 0.0, 1.0);
          }
          #include <opaque_fragment>`);
        };
        m.customProgramCacheKey = () => 'perfFar' + td + (material.customProgramCacheKey ? material.customProgramCacheKey() : '');
        return m;
      }));
    far.renderOrder = 2;
    if (quality.level === 'standard' || kind !== 'hex') { lod.addLevel(far, 0); return lod; }
    // Nahansicht (echte Löcher, bis ~1 Mio. Dreiecke je Tür) erst bauen, wenn die Kamera tatsächlich so nah kommt:
    // spart beim Aufbau Rechenzeit, Arbeits- und Grafikspeicher (vorher für jede Tür und Größe vorab erzeugt)
    const near = new THREE.Mesh(EMPTY_GEO, material);
    near.castShadow = true;
    lod.addLevel(near, 0); lod.addLevel(far, lodDist);
    // Maße als Daten am LOD: gilt auch für geklonte Türen (Vorlagen werden je Schrank geklont)
    lod.userData.nearLazy = true; lod.userData.perfNear = { w, h, pitch, flat, thick };
    attachLazyNear(lod);
    return lod;
  }
  // Nahansicht bauen (echte Löcher) – beim Heranzoomen oder sofort für große Renderings (4K/8K, Titelbild)
  function buildPerfNear(lod) {
    const n = lod.levels[0]?.object, p = lod.userData.perfNear;
    if (n && p && n.geometry === EMPTY_GEO) n.geometry = perfSheet(p.w, p.h, p.pitch, p.flat, p.thick);
  }
  // Klone verlieren eigene Methoden: nach dem Klonen erneut anhängen (RackModel.build ruft das für die ganze Szene)
  function attachLazyNear(lod) {
    if (lod.userData.lazyAttached === lod.uuid) return;
    const update = THREE.LOD.prototype.update.bind(lod);
    lod.update = camera => { update(camera); if (lod.autoUpdate && lod.getCurrentLevel() === 0) buildPerfNear(lod); };
    lod.userData.lazyAttached = lod.uuid; lod.userData.buildNear = () => buildPerfNear(lod);
  }

  /* ---------------- 19"-Profil mit Vierkantlochung ---------------- */
  // EIA-310: Lochmitten je HE bei 6,35 / 22,225 / 38,1 mm; Loch 9,5 × 9,5 mm
  function rail19(he, faceW = 26, thick = 2) {
    return memo(`rail${he}|${faceW}`, () => {
      const H = mm(he * HE_MM), holes = [];
      const hx = mm(faceW / 2 - 7.8);   // Lochmitte nahe Innenkante (465,1 mm Lochabstand)
      for (let u = 0; u < he; u++) for (const off of [6.35, 22.225, 38.1]) holes.push(rectPath(-hx, -H / 2 + mm(u * HE_MM + off), mm(9.5), mm(9.5)));
      return holedPlate(`rail${he}|${faceW}`, mm(faceW), H, mm(thick), holes);
    });
  }
  // Lochstreifen der Rahmenprofile (25-mm-Raster, Ø 7 mm)
  function holeStrip(len, w = 20, pitch = 25, dia = 7, thick = 1.5) {
    return memo(`hstrip${k4(len)}|${w}|${pitch}`, () => {
      const holes = []; const n = Math.floor(mm(len * 1000) / mm(pitch));
      for (let i = 1; i < n; i++) holes.push(circlePath(0, -len / 2 + i * mm(pitch), mm(dia / 2)));
      return holedPlate(`hstrip${k4(len)}|${w}|${pitch}`, mm(w), len, mm(thick), holes);
    });
  }
  // Lüftungsschlitze (Sockel, Blenden)
  function slotPanel(key, w, h, t, sw, sh, gap, rowsN = 1) {
    return memo('slot' + key, () => {
      const holes = []; const n = Math.floor((w - mm(30)) / (sw + gap));
      const x0 = -((n - 1) * (sw + gap)) / 2;
      for (let r = 0; r < rowsN; r++) for (let i = 0; i < n; i++) holes.push(slotPath(x0 + i * (sw + gap), (r - (rowsN - 1) / 2) * (sh + gap * 1.5), sw, sh));
      return holedPlate(key, w, h, t, holes);
    });
  }

  /* ---------------- Kleinteile ---------------- */
  // Linsenkopfschraube M6 mit Innensechsrund (TX30), verzinkt – für InstancedMesh
  /* ---------------- Befestigungselemente mit echtem Antrieb ----------------
     Kopf und Antrieb als Geometrie: die Kopfoberfläche wird polar um die
     Antriebskontur aufgebaut (Torx/Kreuz/Innensechskant als echte Vertiefung).
     Vertex-Farben tragen den Werkstoff und eine gebackene Verschattung im Antrieb.
     Achse +z, Kopfunterseite bei z = 0.                                        */
  const FSEG = 96;
  const torxProfile = (A, B) => th => { const f = Math.pow((1 + Math.cos(6 * th)) / 2, 1.35); return B / 2 + (A / 2 - B / 2) * f; };
  const hexProfile = s => th => { const a = ((th % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6; return (s / 2) / Math.cos(a); };
  // Kreuzschlitz = Vereinigung zweier Stege (Länge L, Breite w): Austrittsabstand eines Strahls = Maximum beider Stege
  const crossProfile = (L, w) => th => { const c = Math.abs(Math.cos(th)) + 1e-6, sn = Math.abs(Math.sin(th)) + 1e-6; return Math.max(Math.min(L / 2 / c, w / 2 / sn), Math.min(w / 2 / c, L / 2 / sn)); };
  function driveHead({ R, k, profile, depth, walls = 'vertical', shape = 'lens', edge = mm(0.35), head = '#C6CBD0', recess = '#5B6066', bottom = '#2E3134', segs = FSEG, rings = 12 }) {
    const parts = { dome: [[], []], rim: [[], []], wall: [[], []] };
    let pos, col; const use = k => { [pos, col] = parts[k]; };
    const cH = new THREE.Color(head), cR = new THREE.Color(recess), cB = new THREE.Color(bottom);
    // Kopfoberfläche z(r): Linsenkopf = Kugelkappe, Zylinderkopf/Flachrund = eben mit Fase
    const Rs = (R * R + k * k) / (2 * k);
    const zTop = r => shape === 'lens' ? Math.max(edge, Math.sqrt(Math.max(0, Rs * Rs - r * r)) - (Rs - k) + edge) : shape === 'pan' ? k - (k * 0.35) * Math.pow(r / R, 3) : (r > R - k * 0.12 ? k - (r - (R - k * 0.12)) : k);
    const V = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); };
    const tri = (a, b, c, ca, cb, cc) => { V(...a, ca); V(...b, cb); V(...c, cc); };
    const P = (r, th, z) => [r * Math.cos(th), r * Math.sin(th), z];
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs * Math.PI * 2, t1 = (i + 1) / segs * Math.PI * 2;
      const p0 = profile(t0), p1 = profile(t1);
      // Oberfläche zwischen Antriebskontur und Außenrand
      use('dome');
      for (let j = 0; j < rings; j++) {
        const a = j / rings, b = (j + 1) / rings;
        const ra0 = p0 + (R - p0) * a, ra1 = p1 + (R - p1) * a, rb0 = p0 + (R - p0) * b, rb1 = p1 + (R - p1) * b;
        const A0 = P(ra0, t0, zTop(ra0)), A1 = P(ra1, t1, zTop(ra1)), B0 = P(rb0, t0, zTop(rb0)), B1 = P(rb1, t1, zTop(rb1));
        tri(A0, B0, B1, cH, cH, cH); tri(A0, B1, A1, cH, cH, cH);
      }
      // Rand (zylindrisch) und Unterseite
      use('rim');
      const e0 = P(R, t0, zTop(R)), e1 = P(R, t1, zTop(R)), f0 = P(R, t0, 0), f1 = P(R, t1, 0);
      tri(e0, f0, f1, cH, cH, cH); tri(e0, f1, e1, cH, cH, cH);
      // Antrieb: Wände und Boden
      use('wall');
      const top0 = P(p0, t0, zTop(p0)), top1 = P(p1, t1, zTop(p1));
      const zb0 = zTop(p0) - depth, zb1 = zTop(p1) - depth, apex = [0, 0, zTop(0) - depth - mm(0.6)];
      if (walls === 'cone') {
        const c = [0, 0, zTop(0) - depth];
        tri(top0, top1, c, cR, cR, cB);
      } else {
        const b0 = P(p0 * 0.97, t0, zb0), b1 = P(p1 * 0.97, t1, zb1);
        // Innenflächen zeigen zur Achse (sichtbar beim Blick in den Antrieb); Boden als flacher Bohrkegel
        tri(top0, b1, b0, cR, cB, cB); tri(top0, top1, b1, cR, cR, cB);
        tri(b0, b1, apex, cB, cB, cB);
      }
    }
    const geos = Object.values(parts).filter(([p]) => p.length).map(([p, c]) => {
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g = mergeVertices(g, 1e-7); g.computeVertexNormals();
      return g.toNonIndexed();
    });
    return mergeGeometries(geos, false);
  }
  function latheColored(pts, color, segs = 48) { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), segs); g.rotateX(Math.PI / 2); return mergeColored([[g, color]]); }
  function hexPrism(s, h, color, chamfer = true) {
    // Sechskant mit 30°-Fase (Mutter/Kopf): Prisma, Fase als Kegelstumpf-Schnitt angenähert
    const r = s / Math.sqrt(3), parts = [];
    const pr = new THREE.CylinderGeometry(r, r, h * (chamfer ? 0.8 : 1), 6); pr.rotateX(Math.PI / 2); parts.push([pr, color]);
    if (chamfer) for (const sg of [-1, 1]) { const ch = new THREE.CylinderGeometry(sg > 0 ? s * 0.47 : r, sg > 0 ? r : s * 0.47, h * 0.1, 6); ch.rotateX(Math.PI / 2); ch.translate(0, 0, sg * h * 0.45); parts.push([ch, color]); }
    return mergeColored(parts);
  }
  const FAST = {
    // ISO 7380 M6, TX30 (Befestigungsset 7963000): dk 10,5 mm, k 3,3 mm; Torx A 5,575 / B 4,0
    lensTX30: () => memo('fLensTX30', () => driveHead({ R: mm(5.25), k: mm(2.95), profile: torxProfile(mm(5.575), mm(4.0)), depth: mm(2.4) })),
    // ISO 7380 M5, TX25
    lensTX25: () => memo('fLensTX25', () => driveHead({ R: mm(4.75), k: mm(2.4), profile: torxProfile(mm(4.43), mm(3.2)), depth: mm(2.0) })),
    // Linsenkopf schwarz verzinkt (Anbauteile, Scharniere)
    lensTX20Black: () => memo('fLensTX20B', () => driveHead({ R: mm(3.9), k: mm(1.9), profile: torxProfile(mm(3.86), mm(2.75)), depth: mm(1.6), head: '#1E1F22', recess: '#101112', bottom: '#050506' })),
    // Flachkopf-Blechschraube mit Kreuzschlitz PH2 (Lüfter, Anbauten)
    panPH2: () => memo('fPanPH2', () => driveHead({ R: mm(4.6), k: mm(2.4), shape: 'pan', profile: crossProfile(mm(5.2), mm(1.25)), depth: mm(2.3), walls: 'cone', segs: 128 })),
    panPH1Black: () => memo('fPanPH1B', () => driveHead({ R: mm(2.8), k: mm(1.4), shape: 'pan', profile: crossProfile(mm(3.4), mm(0.9)), depth: mm(1.5), walls: 'cone', segs: 96, head: '#1C1D20', recess: '#0E0F10', bottom: '#050506' })),
    // DIN 912 M8 Zylinderkopf Innensechskant (Anreihverbinder)
    socketM8: () => memo('fSocketM8', () => { const top = driveHead({ R: mm(6.5), k: mm(8), shape: 'cheese', profile: hexProfile(mm(6)), depth: mm(4), head: '#2A2C30', recess: '#16171A', bottom: '#08090A', rings: 3 }); return top; }),
    // Kunststoffrosette (Befestigungsset 19"): schwarz, Ø 13 mm
    rosette: () => memo('fRosette', () => latheColored([[mm(3.3), 0], [mm(6.5), 0], [mm(6.5), mm(0.6)], [mm(5.6), mm(1.9)], [mm(3.3), mm(1.9)], [mm(3.3), 0]], '#18191B', 40)),
    // Käfigmutter M6 (IEC 60297 / EIA-310-D) für 9,5-mm-Quadratloch: Mutter im Federstahlkäfig
    cageNut: () => memo('fCage', () => {
      const parts = [], zc = '#B9BEC3';
      const nut = new THREE.BoxGeometry(mm(9.2), mm(9.2), mm(3)); nut.translate(0, 0, -mm(1.5)); parts.push([nut, zc]);
      const hole = new THREE.CylinderGeometry(mm(2.6), mm(2.6), mm(3.2), 20); hole.rotateX(Math.PI / 2); hole.translate(0, 0, -mm(1.5)); parts.push([hole, '#3A3D40']);
      for (const s of [-1, 1]) { const wing = new THREE.BoxGeometry(mm(9.6), mm(0.5), mm(5)); wing.rotateX(s * 0.35); wing.translate(0, s * mm(5.4), -mm(3.4)); parts.push([wing, '#A8ADB2']); const clip = new THREE.BoxGeometry(mm(8), mm(0.5), mm(2.6)); clip.translate(0, s * mm(6.2), mm(0.2)); parts.push([clip, '#A8ADB2']); }
      return mergeColored(parts);
    }),
    washerM8: () => memo('fWasherM8', () => latheColored([[mm(4.3), 0], [mm(8), 0], [mm(8), mm(1.6)], [mm(4.3), mm(1.6)], [mm(4.3), 0]], '#C2C7CC', 40)),
    nutM8: () => memo('fNutM8', () => { const g = hexPrism(mm(13), mm(6.5), '#C4C9CE'); g.translate(0, 0, mm(3.25)); return g; }),
    // vereinfachte Fernstufe
    farDome: () => memo('fFarDome', () => latheColored([[0, mm(2.8)], [mm(3.5), mm(2.2)], [mm(5.2), mm(0.4)], [mm(5.25), 0]], '#BCC1C6', 10)),
    farDomeSmall: () => memo('fFarDomeS', () => latheColored([[0, mm(1.9)], [mm(3.8), mm(0.4)], [mm(3.9), 0]], '#1E1F22', 8)),
  };
  // Montagesatz 19": Schraube + Rosette (vorne) und Käfigmutter (hinter dem Lochwinkel) als ein Bauteil
  const rackMountSet = (v = 0) => memo('fRackSet' + v, () => {
    const scr = FAST.lensTX30().clone(); scr.rotateZ([0.12, 0.61, 0.95][v % 3]); scr.translate(0, 0, mm(1.9));
    return mergeGeometries([scr, FAST.rosette(), (() => { const c = FAST.cageNut().clone(); c.translate(0, 0, -mm(3.6)); return c; })()].map(g => g.index ? g.toNonIndexed() : g), false);
  });
  const rackMountSetFar = () => memo('fRackSetFar', () => { const a = FAST.farDome().clone(); a.translate(0, 0, mm(1.9)); return mergeGeometries([a.index ? a.toNonIndexed() : a, FAST.rosette().index ? FAST.rosette().toNonIndexed() : FAST.rosette()], false); });
  const screwM6 = () => FAST.lensTX30();

  const screwBlack = () => memo('screwBlack', () => {
    const head = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(mm(4), 0), new THREE.Vector2(mm(3.6), mm(1.8)), new THREE.Vector2(0, mm(2.2))], 16);
    head.rotateX(Math.PI / 2);
    const rec = new THREE.BoxGeometry(mm(2.6), mm(0.8), mm(0.8));
    return mergeColored([[head, '#1E1F22'], [rec, '#050506', mat4(0, 0, mm(2.1))], [rec.clone(), '#050506', mat4(0, 0, mm(2.1), 0, 0, Math.PI / 2)]]);
  });
  // Rändelschraube (Geräteohren)
  const thumbScrew = () => memo('thumbScrew', () => {
    const knob = new THREE.CylinderGeometry(mm(5), mm(5), mm(6), 18); knob.rotateX(Math.PI / 2); knob.translate(0, 0, mm(3));
    const cap = new THREE.CylinderGeometry(mm(4.2), mm(5), mm(1.2), 18); cap.rotateX(Math.PI / 2); cap.translate(0, 0, mm(6.6));
    return mergeColored([[knob, '#9EA3A8'], [cap, '#B7BBC0']]);
  });
  // Scharnier IS-1 (schwarz, Zinkdruckguss)
  function hinge(h = 64) {
    return memo('hinge' + h, () => {
      const leafA = new RoundedBoxGeometry(mm(22), mm(h), mm(6), 2, mm(1.5));
      const leafB = new RoundedBoxGeometry(mm(8), mm(h), mm(20), 2, mm(1.5));
      const knuckle = new THREE.CylinderGeometry(mm(6), mm(6), mm(h + 4), 16);
      const pin = new THREE.CylinderGeometry(mm(2), mm(2), mm(h + 10), 8);
      return mergeColored([[leafA, '#17181A', mat4(-mm(10), 0, mm(3))], [leafB, '#17181A', mat4(mm(4), 0, -mm(8))], [knuckle, '#1E1F22', mat4(mm(4), 0, mm(4))], [pin, '#A8ADB2', mat4(mm(4), 0, mm(4))]]);
    });
  }
  // SCHÄFER Schwenkhebelgriff (Schließung 333): Griffschale, Hebel mit Logo, Schließzylinder
  function swingHandle({ lock = 'std', elock = false, tall = false } = {}) {
    const g = new THREE.Group(); g.name = elock ? 'e-lock Griff' : 'Schwenkhebelgriff';
    const H = mm(elock ? 232 : 186), W = mm(elock ? 44 : 38);
    const shell = mesh(rbox(W, H, mm(11), mm(9), 4), M.plasticBlack, { cast: true }); shell.position.z = mm(5.5); g.add(shell);
    const well = mesh(rbox(W - mm(8), H - mm(24), mm(2), mm(6), 3), M.plasticMatte); well.position.set(0, -mm(elock ? 20 : 6), mm(10.4)); g.add(well);
    const lever = mesh(rbox(W - mm(12), H - mm(elock ? 90 : 52), mm(9), mm(7), 4), M.plasticBlack, { cast: true });
    lever.position.set(0, -mm(elock ? 34 : 14), mm(14)); lever.name = 'Hebel'; g.add(lever);
    const logo = mesh(plane(mm(elock ? 118 : 104), mm(12)), memo('logoHandleMat', () => new THREE.MeshStandardMaterial({ map: textTex('SCHÄFER', { w: 512, h: 64, font: '800 50px "Inter", Arial', color: '#8C9096' }), transparent: true, roughness: 0.5 })));
    logo.rotation.z = Math.PI / 2; logo.position.set(0, lever.position.y, mm(18.6)); g.add(logo);
    if (elock) {
      const reader = mesh(rbox(W - mm(10), mm(52), mm(3), mm(4), 3), memo('readerMat', () => new THREE.MeshPhysicalMaterial({ color: '#0B0C0E', roughness: 0.15, clearcoat: 1 })));
      reader.position.set(0, H / 2 - mm(38), mm(11.5)); g.add(reader);
      const ring = mesh(torus(mm(9), mm(1.2), 8, 32), ledMat('b', true)); ring.position.set(0, H / 2 - mm(38), mm(13.2)); g.add(ring);
      const card = mesh(plane(mm(10), mm(7)), memo('rfidIcon', () => new THREE.MeshBasicMaterial({ map: textTex('))))', { w: 128, h: 64, font: '700 40px Arial', color: '#9BD7FF' }), transparent: true })));
      card.position.set(0, H / 2 - mm(38), mm(13.1)); g.add(card);
      const led = mesh(sphere(mm(1.6), 10), ledMat('g', true)); led.position.set(0, H / 2 - mm(10), mm(11.8)); g.add(led);
    } else {
      const cylR = mesh(cyl(mm(8.5), mm(8.5), mm(4), 28), lock === 'cyl' ? M.brass : M.chrome); cylR.rotation.x = Math.PI / 2; cylR.position.set(0, H / 2 - mm(20), mm(12)); g.add(cylR);
      const keyway = mesh(box(mm(1.6), mm(9), mm(1)), M.portInner); keyway.position.set(0, H / 2 - mm(20), mm(14.2)); g.add(keyway);
      if (lock === 'std') { const tri = mesh(box(mm(4.5), mm(4.5), mm(1)), M.portInner); tri.rotation.z = Math.PI / 4; tri.position.set(0, H / 2 - mm(20), mm(14.25)); g.add(tri); }
    }
    return g;
  }
  // Stellfuß nach Katalog S. 28 (504000150): Teller Ø 60 mm verzinkt mit PA-Schutzkappe, Gewinde M12 × 25 mm, Sechskant SW 19
  const levelFoot = () => memo('levelFoot', () => {
    const cap = new THREE.CylinderGeometry(mm(30), mm(30), mm(3), 32); cap.translate(0, mm(1.5), 0);
    const pad = new THREE.CylinderGeometry(mm(28), mm(30), mm(5), 32); pad.translate(0, mm(5.5), 0);
    const dome = new THREE.CylinderGeometry(mm(12), mm(20), mm(4), 24); dome.translate(0, mm(10), 0);
    const nut = new THREE.CylinderGeometry(mm(11), mm(11), mm(8), 6); nut.translate(0, mm(16), 0);
    const rod = new THREE.CylinderGeometry(mm(6), mm(6), mm(25), 16); rod.translate(0, mm(27), 0);
    const nut2 = new THREE.CylinderGeometry(mm(11), mm(11), mm(6), 6); nut2.translate(0, mm(37), 0);
    return mergeColored([[cap, '#1A1B1D'], [pad, '#C3C8CD'], [dome, '#BCC1C6'], [nut, '#C9CED3'], [rod, '#B3B8BD'], [nut2, '#C9CED3']]);
  });
  // Lenkrolle nach Katalog S. 28 (506790300): Doppelrolle Ø 100 mm (PP, Lauffläche thermoplastischer Gummi),
  // Gehäuse und Feststellhebel Stahl verzinkt, Anschraubplatte am Bodenrahmen
  function castor(brake = false) {
    return memo('castor2' + brake, () => {
      const zn = '#BFC4C9', znD = '#A3A8AD';
      const plateG = new THREE.BoxGeometry(mm(75), mm(5), mm(75)); plateG.translate(0, mm(125), 0);
      const swivel = new THREE.CylinderGeometry(mm(24), mm(28), mm(10), 28); swivel.translate(0, mm(117), 0);
      const head = new THREE.BoxGeometry(mm(30), mm(46), mm(26)); head.translate(0, mm(88), -mm(10));
      const axle = new THREE.CylinderGeometry(mm(5), mm(5), mm(66), 12); axle.rotateZ(Math.PI / 2); axle.translate(0, mm(50), -mm(22));
      const parts = [[plateG, zn], [swivel, znD], [head, zn], [axle, '#D6DADE']];
      for (const sx of [-1, 1]) {
        const tyre = new THREE.CylinderGeometry(mm(50), mm(50), mm(22), 40); tyre.rotateZ(Math.PI / 2); tyre.translate(sx * mm(22), mm(50), -mm(22));
        const hub = new THREE.CylinderGeometry(mm(30), mm(30), mm(23), 28); hub.rotateZ(Math.PI / 2); hub.translate(sx * mm(22), mm(50), -mm(22));
        const cap = new THREE.CylinderGeometry(mm(13), mm(13), mm(24), 20); cap.rotateZ(Math.PI / 2); cap.translate(sx * mm(22), mm(50), -mm(22));
        parts.push([tyre, '#151618'], [hub, '#5D6268'], [cap, '#8A8F95']);
      }
      if (brake) {
        const lever = new THREE.BoxGeometry(mm(34), mm(4), mm(42)); lever.rotateX(-0.3); lever.translate(0, mm(96), mm(24));
        const tab = new THREE.BoxGeometry(mm(30), mm(14), mm(4)); tab.translate(0, mm(90), mm(44));
        parts.push([lever, zn], [tab, zn]);
      }
      return mergeColored(parts);
    });
  }
  // Axiallüfter mit Schutzgitter (echte Flügel- und Gittergeometrie)
  function fanUnit(d = 120, { grille = true } = {}) {
    const g = new THREE.Group(); g.name = `Lüfter Ø${d}`;
    const R = mm(d / 2);
    const frame = mesh(holedPlate('fanframe' + d, R * 2.1, R * 2.1, mm(25), [circlePath(0, 0, R * 0.98)]), M.plasticBlack); g.add(frame);
    const hub = mesh(cyl(R * 0.3, R * 0.3, mm(22), 28), M.plasticBlack); hub.rotation.x = Math.PI / 2; g.add(hub);
    const rotor = new THREE.Group(); rotor.name = 'Rotor';
    // Flügel von der Nabe (0,28 R) bis knapp an die Rahmenöffnung (0,93 R); Anstellwinkel um die eigene Längsachse
    // (Reihenfolge ZYX), damit die Spitzen in der Lüfterebene bleiben und nicht durch Gitter oder Dach ragen
    const bladeShape = new THREE.Shape(); bladeShape.moveTo(0, 0); bladeShape.bezierCurveTo(R * 0.18, R * 0.13, R * 0.4, R * 0.15, R * 0.65, R * 0.02);
    bladeShape.bezierCurveTo(R * 0.44, -R * 0.15, R * 0.22, -R * 0.15, 0, -R * 0.05); bladeShape.lineTo(0, 0);
    const bladeGeo = memo('blade2-' + d, () => { const bg = new THREE.ExtrudeGeometry(bladeShape, { depth: mm(1.4), bevelEnabled: false }); bg.translate(R * 0.28, 0, -mm(0.7)); return bg; });
    for (let i = 0; i < 7; i++) { const b = mesh(bladeGeo, M.plasticBlack); b.rotation.set(0.32, 0, i * Math.PI * 2 / 7, 'ZYX'); rotor.add(b); }
    g.add(rotor);   // Rotor statisch (keine Dauer-Animation)
    // Befestigung des Lüfters: 4 Blechschrauben mit Kreuzschlitz PH2 in den Rahmenecken
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const sc = mesh(FAST.panPH2(), M.vc); sc.name = 'Blechschraube PH2'; sc.position.set(sx * R * 0.88, sy * R * 0.88, mm(12.5)); sc.rotation.z = sx * 0.5 + sy; g.add(sc); }
    if (grille) {
      const gr = new THREE.Group(); gr.name = 'Schutzgitter';
      for (let r = R * 0.28; r < R * 1.0; r += mm(9)) { const t = mesh(torus(r, mm(0.9), 5, 48), M.chrome); t.position.z = mm(14); gr.add(t); }
      for (let i = 0; i < 4; i++) { const s = mesh(box(R * 2, mm(1.6), mm(1.6)), M.chrome); s.rotation.z = i * Math.PI / 4; s.position.z = mm(14); gr.add(s); }
      g.add(gr);
    }
    return g;
  }
  // EC-Ventilatormodul SideCooler Enterprise (Herstellerbild IT-Cooling-Enterprise): hellgraue Trägerplatte mit
  // vier nierenförmigen Durchbrüchen um den Radiallüfter, silberne Motornabe mit Anschlusskabel, Laufrad dahinter,
  // Ober- und Unterkante als gekantete Auflage. Blasrichtung +z, Plattenvorderseite z = 0.
  function ecModule(size = 260) {
    return memo('ecModule2' + size, () => {
      const S = mm(size), parts = [];
      const r1 = S * 0.26, r2 = S * 0.45, span = 1.2;   // Niere: Ringsegment ±34°
      const kidney = c => { const p = new THREE.Path(); const a0 = c - span / 2, a1 = c + span / 2, rm = (r1 + r2) / 2, rr = (r2 - r1) / 2;
        p.absarc(0, 0, r2, a0, a1, false); p.absarc(Math.cos(a1) * rm, Math.sin(a1) * rm, rr, a1, a1 + Math.PI, false);
        p.absarc(0, 0, r1, a1, a0, true); p.absarc(Math.cos(a0) * rm, Math.sin(a0) * rm, rr, a0 + Math.PI, a0 + Math.PI * 2, false); return p; };
      const sh = new THREE.Shape(); const R = mm(10), h = S / 2;
      sh.moveTo(-h + R, -h); sh.lineTo(h - R, -h); sh.quadraticCurveTo(h, -h, h, -h + R); sh.lineTo(h, h - R); sh.quadraticCurveTo(h, h, h - R, h); sh.lineTo(-h + R, h); sh.quadraticCurveTo(-h, h, -h, h - R); sh.lineTo(-h, -h + R); sh.quadraticCurveTo(-h, -h, -h + R, -h);
      for (const c of [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4]) sh.holes.push(kidney(c));
      const plate = new THREE.ExtrudeGeometry(sh, { depth: mm(2), bevelEnabled: false, curveSegments: 20 }); plate.translate(0, 0, -mm(2));
      parts.push([plate, '#C3C7CB']);
      for (const sy of [-1, 1]) parts.push([new THREE.BoxGeometry(S, mm(2), mm(70)), '#B5BABF', mat4(0, sy * (h - mm(1)), -mm(36))]);
      parts.push([new THREE.CylinderGeometry(r2 * 1.02, r2 * 1.02, mm(3), 48).rotateX(Math.PI / 2), '#1E2023', mat4(0, 0, -mm(40))]);
      const nB = 11, bl = new THREE.BoxGeometry(r2 * 0.55, mm(1.6), mm(30));
      for (let i = 0; i < nB; i++) { const a = i * Math.PI * 2 / nB, r = r2 * 0.7; parts.push([bl, '#2A2D31', mat4(Math.cos(a) * r, Math.sin(a) * r, -mm(24), 0, 0, a + 0.8)]); }
      parts.push([new THREE.CylinderGeometry(r1 * 0.95, r1 * 0.95, mm(30), 40).rotateX(Math.PI / 2), '#A9AEB3', mat4(0, 0, -mm(14))]);
      parts.push([new THREE.CylinderGeometry(r1 * 0.98, r1 * 0.98, mm(2), 40).rotateX(Math.PI / 2), '#D2D6DA', mat4(0, 0, mm(1.5))]);
      for (const a of [0, Math.PI / 2]) parts.push([new THREE.BoxGeometry(r1 * 1.4, mm(3), mm(2)), '#8E9398', mat4(0, 0, mm(3), 0, 0, a)]);
      for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; parts.push([new THREE.CylinderGeometry(mm(2.5), mm(2.5), mm(2), 10).rotateX(Math.PI / 2), '#6E7379', mat4(Math.cos(a) * r1 * 0.72, Math.sin(a) * r1 * 0.72, mm(3))]); }
      const cable = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-r1 * 0.6, r1 * 0.5, mm(3)), new THREE.Vector3(-r1 * 1.1, r1 * 1.0, mm(6)), new THREE.Vector3(-r2 * 0.95, r2 * 0.92, mm(2))]), 12, mm(2.5), 6, false);
      parts.push([cable, '#121315']);
      return mergeColored(parts);
    });
  }
  // Lamellen-Wärmeübertrager: feine senkrechte Lamellen (≈ 2 mm Teilung) als Textur, Farbe je Beschichtung
  function finTex(color = '#8EC5E6') {
    return canvasTex('fins' + color, 256, 64, (x, w, h) => {
      x.fillStyle = color; x.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 4) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i, 0, 1, h); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(i + 2, 0, 1, h); }
    }, { repeat: true });
  }
  // Filtermatte G3 (BackCooler-Gleichrichter, Herstellerbild Back-Cooler): sandfarben, fein fleckig gesprenkelt
  function filterMatTex() {
    return canvasTex('filterMatG3b', 512, 512, (x, w, h) => {
      x.fillStyle = '#D6CBA6'; x.fillRect(0, 0, w, h);
      let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      for (let i = 0; i < 9000; i++) { const px = rnd() * w, py = rnd() * h, r = 0.6 + rnd() * 2.6; x.fillStyle = rnd() < 0.55 ? `rgba(150,128,82,${0.12 + rnd() * 0.25})` : `rgba(250,244,220,${0.15 + rnd() * 0.3})`; x.beginPath(); x.ellipse(px, py, r, r * (0.5 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2); x.fill(); }
    }, { repeat: true });
  }
  // Wärmeübertrager-Gitter SideCooler (Herstellerbild): hellblaue Lamellen mit feinem Raster
  function gridCoilTex() {
    return canvasTex('gridCoil', 256, 256, (x, w, h) => {
      x.fillStyle = '#A9CDEA'; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(40,80,120,.35)'; for (let i = 0; i < h; i += 8) x.fillRect(0, i, w, 1.5);
      x.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 2, h);
      x.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 4; i < h; i += 8) x.fillRect(0, i, w, 1);
    }, { repeat: true });
  }
  // Bürstenleiste (Kabeldurchführung): Rahmen + Borstenkämme
  function brushStrip(len, width = 60) {
    const g = new THREE.Group(); g.name = 'Bürstenleiste';
    const fr = mesh(holedPlate(`brushfr${k4(len)}${width}`, len, mm(width), mm(2), [rectPath(0, 0, len - mm(12), mm(width - 12))]), M.plasticBlack); g.add(fr);
    const bristle = memo(`bristle${k4(len)}${width}`, () => {
      const parts = []; const n = Math.floor((len - mm(14)) / mm(1.6));
      const b = new THREE.BoxGeometry(mm(0.7), mm((width - 12) / 2 + 1), mm(0.7));
      for (let i = 0; i < n; i++) for (const s of [1, -1]) parts.push([b, i % 3 ? '#0B0B0C' : '#1A1A1C', mat4(-len / 2 + mm(7) + i * mm(1.6), s * mm((width - 12) / 4), 0, (Math.random() - 0.5) * 0.12, 0, 0)]);
      return mergeColored(parts);
    });
    g.add(mesh(bristle, M.vcMatte));
    return g;
  }
  // Erdungsband grün-gelb zwischen Tür und Rahmen
  function earthStrap(a, b) {
    const curve = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -mm(40), 0)), b]);
    const g = new THREE.Group(); g.name = 'Erdungsleitung';
    g.add(mesh(new THREE.TubeGeometry(curve, 16, mm(2.6), 6, false), M.yellowGreen));
    for (const p of [a, b]) { const lug = mesh(cyl(mm(4), mm(4), mm(2), 12), M.copper); lug.position.copy(p); lug.rotation.x = Math.PI / 2; g.add(lug); }
    return g;
  }

  // Instanzierte Kleinteile je Baugruppe sammeln (Schrauben etc.)
  class InstanceBin {
    constructor() { this.bins = new Map(); }
    add(kind, geo, mat, matrix, far = null) { let b = this.bins.get(kind); if (!b) { b = { geo, mat, ms: [], far }; this.bins.set(kind, b); } b.ms.push(matrix); }
    build(parent) {
      const lodDist = { standard: 1.2, high: 2.6, ultra: 6 }[quality.level] || 2.6;
      for (const [kind, b] of this.bins) {
        const mk = geo => { const im = new THREE.InstancedMesh(geo, b.mat, b.ms.length); im.name = kind; b.ms.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.castShadow = false; im.computeBoundingSphere(); return im; };
        if (b.far) { const lod = new THREE.LOD(); lod.name = kind; lod.addLevel(mk(b.geo), 0); lod.addLevel(mk(b.far), lodDist); lod.userData.fastener = true; parent.add(lod); }
        else parent.add(mk(b.geo));
      }
      this.bins.clear();
    }
  }

  return {
    // maxAniso: gemeinsame Produktbühne (public/assets/js/product-stage.js) fragt die Texturfilterung ab
    maxAniso: () => maxAniso,
    init, quality, memo, M, RAL, powder, ledMat, animateLeds, defineMaterials, studioModus, innenraumMarkieren, STUDIO,
    canvasTex, textTex, railNumberTex, perfAlphaTex, roundAlphaTex,
    box, rbox, cyl, sphere, torus, plane, mesh, mat4, mergeColored, holedPlate, rectPath, circlePath, slotPath,
    perfSheet, perfPanel, attachLazyNear, buildPerfNear, rail19, holeStrip, slotPanel,
    screwM6, screwBlack, thumbScrew, hinge, FAST, rackMountSet, rackMountSetFar, driveHead, swingHandle, levelFoot, castor, fanUnit, ecModule, finTex, filterMatTex, gridCoilTex, brushStrip, earthStrap, InstanceBin,
    clearCache: prefix => { for (const k of [...cache.keys()]) if (!prefix || k.startsWith(prefix)) { const v = cache.get(k); if (v && v.dispose) v.dispose(); cache.delete(k); } },
  };
})();
