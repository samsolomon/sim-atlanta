/** Compact source and hot packs share a single expansion and vertex layout. */
import {expand} from './geometry.mjs';

export function decode(payload) {
  if(payload.schema!==1 || !['compact','hot'].includes(payload.mode)) throw Error('Unknown pack');
  const {p,n,c,idx,walls,wallIndices,treeStart}=payload.mode==='hot'?payload.mesh:expand(payload.source);
  if(p.length!==n.length || n.length!==c.length || p.length%3 || idx.length%3 ||
      idx.some(i=>i<0 || i>=p.length/3 || !Number.isInteger(i))) throw Error('Bad detail mesh');
  return {ranges:Uint32Array.of(walls,wallIndices,treeStart),p:new Float32Array(p),n:new Int8Array(n),c:new Uint8Array(c),idx:new Uint32Array(idx)};
}

/** All three projected vertices participate, independent of the starting corner.
 * Keep complete footprints. Never replace a tower with the occupied grid cells. */
export function footprint(vertices, triangles) {
  const occupied=new Set();
  for(const i of triangles) {
    const [x,,z]=vertices[i];
    occupied.add(x+','+z);
  }
  return [...occupied].sort();
}
