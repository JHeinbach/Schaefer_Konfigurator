/* =====================================================================
   Eindeutige GLB-Knoten unabhängig von CAD-Namen und glTF-Arrayreihenfolge
   Inhalt
     1. Position im aktiven Szenenbaum als stabile Referenz verwenden
     2. Beschriftung mit Hierarchie und Positionsnummer; Gruppen und Teile unterscheiden
     3. Neue Referenzen und bisherige Namenszuordnungen gemeinsam auflösen
   ===================================================================== */
export function glbNodeCatalog(json) {
  const source = json.nodes || [], result = source.map((n,index) => ({ index, name:n.name || '', children:n.children || [], mesh:n.mesh ?? null, skin:n.skin ?? null }));
  const roots = json.scenes?.[json.scene ?? 0]?.nodes || [], seen = new Set();
  const stack = roots.map((index,i)=>({index,positions:[i],labels:[],parentRef:null})).reverse();
  while (stack.length) {
    const {index,positions,labels,parentRef} = stack.pop(); if (seen.has(index) || !result[index]) continue; seen.add(index);
    const n = result[index], ref = 'node:' + positions.join('/'), names = [...labels,n.name || (n.children.length ? 'Baugruppe ohne Namen' : 'Bauteil ohne Namen')];
    Object.assign(n,{ ref, parentRef, kind:n.children.length ? 'group' : n.mesh !== null ? 'part' : 'point', label:names.slice(-4).join(' › ') + ' [' + positions.map(i=>i+1).join('.') + ']' });
    for (let i=n.children.length-1;i>=0;i--) stack.push({index:n.children[i],positions:[...positions,i],labels:names,parentRef:ref});
  }
  return result;
}
export const validNodeRef = ref => typeof ref === 'string' && /^node:\d+(?:\/\d+)*$/.test(ref);
export const ruleNodeRefs = (rule, catalog) => Array.isArray(rule.refs) ? [...new Set(rule.refs)] : catalog.filter(n=>n.ref && (Array.isArray(rule.names) ? rule.names : rule.name ? [rule.name] : []).includes(n.name)).map(n=>n.ref);
export const withRuleNodeRefs = (rule, refs) => { const copy = {...rule, refs:[...new Set(refs)]}; delete copy.name; delete copy.names; return copy; };
export const refContains = (ref, candidate) => ref === candidate || typeof candidate === 'string' && candidate.startsWith(ref + '/');

/* Der Loader teilt bei Mesh-Instanzen seine association-Objekte. Deshalb die eigentlichen
   Knoten direkt aus dem Parser-Cache binden und keine darin überschriebenen Indexwerte lesen. */
export async function bindGlbNodeRefs(parser, catalog) {
  await Promise.all(catalog.filter(n=>n.ref).map(async n=>{
    const object = await parser.getDependency('node',n.index);
    Object.assign(object.userData,{sourceNodeRef:n.ref,sourceNodeName:n.name || object.name,sourceNodeLabel:n.label,sourceNodeKind:n.kind});
  }));
}

/* Einzelzuordnungen aus KI-Regeln: Ref ist verbindlich, Name bleibt für ältere Produkte möglich. */
export const modelNodeMatches = (rule, node) => rule.ref !== undefined
  ? (node.ref ?? node.userData?.sourceNodeRef) === rule.ref
  : (node.userData?.sourceNodeName || node.name) === rule.name;
export const modelNodeTarget = rule => rule.ref ?? rule.name;
export const validModelNodeTarget = rule => rule.ref !== undefined ? validNodeRef(rule.ref) : typeof rule.name === 'string' && !!rule.name.trim();
