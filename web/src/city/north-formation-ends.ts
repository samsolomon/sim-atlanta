// Private study adapter. Adjacent cells share the same station rows.
import type { GroundYield } from '../terrain/surface';
import { area, clip } from '../terrain/cutting';
import type { GroundManifest } from '../terrain/grid';

type Frame = { x: number; z: number; nx: number; nz: number };
type Profile = { line: { at(s: number): Frame; length: number }; at(s: number): number };
type Window = readonly number[];
type Vertex = readonly [number, number, number];

export function formationEnvelope(profile: Profile, windows: readonly Window[],
  bare: (x: number, z: number) => number | null, fadeM = .75,
  outer?: Pick<GroundManifest, 'bounds' | 'stepM'>): GroundYield[] {
  if (!(fadeM > 0 && Number.isFinite(fadeM))) throw new Error('Invalid longitudinal fade');
  const distance = (s: number) => Math.min(...windows.map(([a,b]) => Math.max(a-s,0,s-b)));
  const stations = new Set<number>();
  for (const [a,b] of windows) for (const [end,sign] of [[a,-1],[b,1]]) {
    for (const f of [0,.25,.5,.75,1]) stations.add(Math.max(0,Math.min(profile.line.length,end+sign*f*fadeM)));
  }
  // The open Armour approach can use longer cuts and a single plane across the
  // tread. Leave the shorter, tightly fitted windows farther south as they are.
  const stride = outer ? 3 : 1.5;
  for (const [start,end] of windows) for (let s=start;s<end;s+=stride) stations.add(s);
  // At the centre of an overlapping pair the nearer endpoint switches.
  for (let i=1;i<windows.length;i++) {
    const a=windows[i-1][1], b=windows[i][0];
    if (b-a<2*fadeM) stations.add((a+b)/2);
  }
  const offsets = outer ? [-2.5,-1.6,1.6,2.5] : [-2.5,-1.6,0,1.6,2.5];
  const row = (s: number) => {
    const p=profile.line.at(s), f=Math.min(1,distance(s)/fadeM);
    const blend=f*f*(3-2*f);
    return offsets.map(offset => {
      const x=p.x+p.nx*offset,z=p.z+p.nz*offset;
      const floor=profile.at(s)-.05+Math.max(0,Math.abs(offset)-1.6)/1.5;
      if (blend === 0) return [x,floor,z] as Vertex;
      const ground=bare(x,z);
      if (ground===null) {
        if (outer && z < outer.bounds.minZ) return [x,floor,z] as Vertex;
        throw new Error('Missing original North Line terrain at '+s);
      }
      // A small positive allowance at the outer end lets the unmodified board
      // intersect the cap naturally despite cross-track curvature in the DEM.
      return [x,floor+blend*(Math.max(floor,ground+.04)-floor),z] as Vertex;
    });
  };
  const ordered=[...stations].sort((a,b)=>a-b);
  const rows=ordered.map(row), result: GroundYield[]=[];
  function triangle(a: Vertex,b: Vertex,c: Vertex) {
    const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2];
    const det=ux*vz-uz*vx;
    if (Math.abs(det)<1e-10) return;
    const dx=((b[1]-a[1])*vz-(c[1]-a[1])*uz)/det;
    const dz=(ux*(c[1]-a[1])-vx*(b[1]-a[1]))/det;
    const floor = (x: number, z: number) => a[1]+dx*(x-a[0])+dz*(z-a[2]);
    if (outer && Math.min(a[2], b[2], c[2]) <= outer.bounds.minZ + outer.stepM) {
      // The Armour turnout reaches the outside edge of City, with no adjoining board to match.
      // Admit the clipped footprint as a design grade, but still only lower its original ground.
      const polygon = clip([a,b,c], outer.bounds);
      if (polygon.length >= 3 && area(polygon) > 1e-4) result.push({
        grade: true, conformEdges: true, ring: polygon.map(p => [p[0], p[2]] as const),
        floor: (x, z, original = Infinity) => Math.min(original, floor(x, z)),
      });
    } else {
      result.push({conformEdges:true,ring:[a,b,c].map(p=>[p[0],p[2]] as const),floor});
    }
  }
  for (let i=1;i<ordered.length;i++) {
    const gap=distance((ordered[i]+ordered[i-1])/2);
    if (gap>=fadeM) continue;
    for (let j=1;j<offsets.length;j++) {
      const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j],d=rows[i][j-1];
      triangle(a,b,c); triangle(a,c,d);
    }
  }
  return result;
}
