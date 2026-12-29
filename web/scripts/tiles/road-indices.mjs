// Offline. Never decimate the road surface or collapse cut vertices.
// Adjoining packets can be at different levels. Markings stay close only.
import {MeshoptSimplifier as simplify} from 'meshoptimizer';
import {readFileSync} from 'node:fs';
await simplify.ready;
const parts = JSON.parse(readFileSync(0,'utf8'));
const reduced = [];
// The pale street decks share their colour with nothing else, but keep only what faces up.
// Asphalt on its way to ground paint, in the last 20 m of a street (arms.py).
const soft = v => v[6]>23 && v[6]<=28 && [1,2].includes(v[7]-v[6]) && [4,5].includes(v[8]-v[7]);
const top = ([a,b,c]) => (b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0;
for (const {vertices,indices} of parts) {
  const p = Float32Array.from(vertices.flatMap(v=>v.slice(0,3)));
  const lock = Uint8Array.from(vertices,([x,,z])=>Number([x,z].some(v=>v===12000 || v===44000)));
  const surface = [], solid = [];
  for (let k=0;k<indices.length;k+=3) {
    const red = vertices[indices[k]][6];
    // Lane paint, and the open beams at Lenox Road (148), which nobody can count from 350 m.
    if (red===202 || red===218 || red===148) continue;
    // Kit piers have vertical sides and narrow footprints. Keep the
    // entire face, as well as asphalt, bank tops and planted beds.
    const corners = indices.slice(k,k+3).map(i=>vertices[i]);
    const span = axis=>{
      const values = corners.map(c=>c[axis]);
      return Math.max(...values)-Math.min(...values);
    };
    const pier = red===149 && span(1)>68 && Math.max(span(0),span(2))<=280;
    const list = red===23 || soft(vertices[indices[k]]) || (red===108 && top(corners)) || red===92 || red===45 || pier ? surface : solid;
    list.push(indices[k],indices[k+1],indices[k+2]);
  }
  const [ix] = simplify.simplifyWithAttributes(Uint32Array.from(solid),p,3,
    new Float32Array(vertices.length),1,[0],lock,3*Math.floor(solid.length/3*.20),
    40,['Permissive','ErrorAbsolute','Prune']);
  reduced.push(surface.concat(Array.from(ix)));
}
process.stdout.write(JSON.stringify(reduced));
