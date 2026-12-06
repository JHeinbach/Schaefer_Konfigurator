// Node: „three“ und „three/addons/…“ wie die Importmap der Seite auf vendor/ abbilden
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
const basis = ${JSON.stringify(new URL('../vendor/three/', import.meta.url).href)};
export async function resolve(spez, ctx, next) {
  if (spez === 'three') return { url: basis + 'build/three.module.js', shortCircuit: true };
  if (spez.startsWith('three/addons/')) return { url: basis + 'examples/jsm/' + spez.slice(13), shortCircuit: true };
  return next(spez, ctx);
}`));
