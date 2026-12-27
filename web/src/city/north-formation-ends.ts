// Private study adapter. Adjacent cells share the same station rows.
import type { GroundYield } from '../terrain/surface';
import { area, clip } from '../terrain/cutting';
import type { GroundManifest } from '../terrain/grid';

type Frame = { x: number; z: number; nx: number; nz: number };
type Profile = { line: { at(s: number): Frame; length: number }; at(s: number): number };
type Window = readonly [number, number];
const FADE = .75;
type Vertex = readonly [number, number, number];

function followsTread(profile: Profile, a: number, b: number) {
  const first = profile.line.at(a), last = profile.line.at(b);
  const y0 = profile.at(a), y1 = profile.at(b);
  for (let s = a + 1.5; s < b; s += 1.5) {
    const t = (s - a) / (b - a), point = profile.line.at(s);
    if (Math.hypot(point.x - first.x - (last.x - first.x) * t,
      point.z - first.z - (last.z - first.z) * t) > .035) return false;
    if (Math.hypot(point.nx - first.nx - (last.nx - first.nx) * t,
      point.nz - first.nz - (last.nz - first.nz) * t) > .02) return false;
    if (Math.abs(profile.at(s) - y0 - (y1 - y0) * t) > .015) return false;
  }
  return true;
}

/** Clear only the reaches where the drawn ground comes up into the tread.
 * Give each sampled contact room for the ballast edge and the short end fades. */
export function* formationWindows(profile: Profile, bare: (x: number, z: number) => number | null) {
  const end = profile.line.length;
  const windows: [number, number][] = [];
  for (let s = 0; s <= end; s += .75) {
    if (s % 24 === 0) yield 'formation windows';
    const p = profile.line.at(s), floor = profile.at(s) - .035;
    const needsCut = [-1.6, -.8, 0, .8, 1.6].some(offset => {
      const y = bare(p.x + p.nx * offset, p.z + p.nz * offset);
      return y !== null && y > floor;
    });
    if (!needsCut) continue;
    const first = Math.max(0, s - 2.5), last = Math.min(end, s + 2.5);
    const previous = windows.at(-1);
    if (previous && first <= previous[1] + 1.5) previous[1] = last;
    else windows.push([first, last]);
  }
  return windows;
}

export function* formationEnvelope(profile: Profile, windows: readonly Window[],
  bare: (x: number, z: number) => number | null,
  { bounds: board, stepM }: Pick<GroundManifest, 'bounds' | 'stepM'>, shoulders: boolean) {
  const distance = (s: number) => Math.min(...windows.map(([a,b]) => Math.max(a-s,0,s-b)));
  const stations = new Set<number>();
  for (const [a,b] of windows) for (const [end,sign] of [[a,-1],[b,1]]) {
    for (const f of [0,.25,.5,.75,1]) stations.add(Math.max(0,Math.min(profile.line.length,end+sign*f*FADE)));
  }
  // A long straight reach only needs one cut. Keep shorter plates through
  // horizontal curves and changes of grade, where a chord would miss the bed.
  for (const [start, end] of windows) {
    for (let s = start; s < end;) {
      yield 'formation stations';
      stations.add(s);
      let next = Math.min(s + 3, end);
      for (let step = 6; step <= 18 && next < end; step += 3) {
        const candidate = Math.min(s + step, end);
        if (!followsTread(profile, s, candidate)) break;
        next = candidate;
      }
      s = next;
    }
  }
  // Low only needs the formation under its full tread. A little extra width
  // keeps the edge clean at the longer chords without tessellating side slopes.
  const offsets = shoulders ? [-2.5,-1.6,1.6,2.5] : [-1.7,1.7];
  const row = (s: number) => {
    const p=profile.line.at(s), f=Math.min(1,distance(s)/FADE);
    const blend=f*f*(3-2*f);
    return offsets.map(offset => {
      const x=p.x+p.nx*offset,z=p.z+p.nz*offset;
      const sideRise = shoulders ? Math.max(0,Math.abs(offset)-1.6)/1.5 : 0;
      const floor=profile.at(s)-.09+sideRise;
      if (blend === 0) return [x,floor,z] as Vertex;
      const ground=bare(x,z);
      if (ground===null) {
        if (z < board.minZ || z > board.maxZ) return [x,floor,z] as Vertex;
        throw new Error('Missing original North Line terrain at '+s);
      }
      // A small positive allowance at the outer end lets the unmodified board
      // intersect the cap naturally despite cross-track curvature in the DEM.
      return [x,floor+blend*(Math.max(floor,ground+.04)-floor),z] as Vertex;
    });
  };
  const ordered=[...stations].sort((a,b)=>a-b);
  const rows: Vertex[][]=[], result: GroundYield[]=[];
  for (const s of ordered) {
    if (rows.length % 8 === 7) yield 'formation rows';
    rows.push(row(s));
  }
  function triangle(a: Vertex,b: Vertex,c: Vertex) {
    const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2];
    const det=ux*vz-uz*vx;
    if (Math.abs(det)<1e-10) return;
    const dx=((b[1]-a[1])*vz-(c[1]-a[1])*uz)/det;
    const dz=(ux*(c[1]-a[1])-vx*(b[1]-a[1]))/det;
    const floor = (x: number, z: number) => a[1]+dx*(x-a[0])+dz*(z-a[2]);
    const south = board.maxZ;
    if (Math.min(a[2], b[2], c[2]) <= board.minZ + stepM ||
      Math.max(a[2], b[2], c[2]) >= south - stepM) {
      // The free north edge can take clipped footprints. At the south end,
      // leave the first Brookwood cell to the grid-aligned cut at the join.
      const bounds = { ...board, maxZ: south - stepM - .02 };
      const polygon = clip([a,b,c], bounds).map(([x,y,z]) => [x,y,Math.max(bounds.minZ, Math.min(bounds.maxZ,z))]);
      if (polygon.length >= 3 && area(polygon) > 1e-4) result.push({
        grade: true, conformEdges: true, ring: polygon.map(p => [p[0], p[2]] as const),
        floor: (x, z, original = Infinity) => Math.min(original, floor(x, z)),
      });
    } else {
      result.push({conformEdges:true,ring:[a,b,c].map(p=>[p[0],p[2]] as const),floor});
    }
  }
  for (let i=1;i<ordered.length;i++) {
    if (i % 16 === 0) yield 'formation cuts';
    const gap=distance((ordered[i]+ordered[i-1])/2);
    if (gap>=FADE) continue;
    for (let j=1;j<offsets.length;j++) {
      const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j],d=rows[i][j-1];
      triangle(a,b,c); triangle(a,c,d);
    }
  }
  return result;
}

/** Lower the first cell's inland vertices where the eastern main joins
 * Brookwood. A footprint along existing grid edges leaves the stitched rim
 * alone, where an oblique footprint would introduce new seam vertices. */
export function formationJoin(profile: Profile, { bounds, stepM }: Pick<GroundManifest, 'bounds' | 'stepM'>): GroundYield[] {
  const start = profile.line.at(0);
  const west = Math.floor(start.x / stepM) * stepM - stepM;
  const east = west + 4 * stepM;
  const south = bounds.maxZ;
  const stations = [[0, 0], [.1, .075], [stepM, .17], [2 * stepM, 0]];
  return stations.slice(1).map(([b, depthB], i) => {
    const [a, depthA] = stations[i];
    return {
      grade: true,
      ring: [[west, south - a], [west, south - b], [east, south - b], [east, south - a]],
      floor: (_x, z, original = Infinity) => original - depthA - (depthB - depthA) * (south - z - a) / (b - a),
    };
  });
}
