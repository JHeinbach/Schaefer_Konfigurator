/* =====================================================================
   SCHÄFER Atelier – Umgebungslicht aus echten Studio-HDRIs
   ---------------------------------------------------------------------
   Die HDRIs (Poly Haven, CC0) liegen als RGBE-PNG vor: RGB = Mantisse,
   Alpha = Exponent. Ein kleiner Shader entpackt sie auf der Grafikkarte
   in eine Gleitkomma-Textur; daraus erzeugt PMREM das Reflexionslicht.
   So bleibt der volle Dynamikumfang (Softboxen bis Faktor 500) erhalten.
   Inhalt
     1. loadEnvironment(renderer, url): PMREM-Textur je Renderer
     2. Zwischenspeicher der entpackten Bilder (ein Download für alle Renderer)
   ===================================================================== */
import * as THREE from 'three';

const images = new Map();   // url → Promise<HTMLImageElement>
function loadImage(url) {
  if (!images.has(url)) {
    images.set(url, new Promise((resolve, reject) => {
      const img = new Image(); img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => { images.delete(url); reject(new Error('Das Umgebungslicht konnte nicht geladen werden.')); };
      img.src = url;
    }));
  }
  return images.get(url);
}

const DECODE = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tRGBE; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tRGBE, vUv) * 255.0;
      float s = c.a > 0.0 ? exp2(c.a - 136.0) : 0.0;   // (Byte + 0,5) / 256 · 2^(E − 128)
      gl_FragColor = vec4((c.rgb + 0.5) * s, 1.0);
    }`,
};

/** Liefert { texture (PMREM), equirect (Gleitkomma, für Hintergrund/Diagnose), dispose } */
export async function loadEnvironment(renderer, url) {
  const img = await loadImage(url);
  const src = new THREE.Texture(img);
  src.colorSpace = THREE.NoColorSpace; src.generateMipmaps = false;
  src.minFilter = src.magFilter = THREE.NearestFilter; src.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(img.width, img.height, { type: THREE.HalfFloatType, depthBuffer: false });
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const mat = new THREE.ShaderMaterial({ ...DECODE, uniforms: { tRGBE: { value: src } }, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prevRT = renderer.getRenderTarget(), prevTM = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(rt); renderer.render(quad, cam); renderer.setRenderTarget(prevRT);
  renderer.toneMapping = prevTM;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(rt.texture);
  pm.dispose(); mat.dispose(); quad.geometry.dispose(); src.dispose();
  return { texture: env.texture, equirect: rt.texture, dispose() { env.dispose(); rt.dispose(); } };
}
