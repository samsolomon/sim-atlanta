import { Builder } from '../../src/vignette/geom';
import { gauge } from './turnout';

// Local metres (x, south). Mapped NX and all four legs, rounded to cm.
// The two through roads straighten in the platform study. The shared
// array endpoints are the switch nodes. No Armour lead in this graph.
type Point = readonly [number, number];
type Line = readonly Point[];
const a: Point = [-6.31,119.61], b: Point = [4.95,120.24];
const c: Point = [-96.04,552.92], d: Point = [-93.85,570.03];
const n: Point = [-1.64,202.44], s: Point = [-64.52,485.93];
export const mains: Line[] = [
  [[-6,-140],[-6,94.5],a,[-6.39,126.81],[-6.43,131.64],[-6.52,132.94],[-6.61,143.4],
    [-6.73,165.84],[-7.03,209.25],[-7.94,241.45],[-11.85,286.26],[-18.33,328.19],
    [-32.06,378.92],[-50.54,438.27],c,[-100.22,564.68],[-110.14,589.5]],
  [[6.3,-140],[6.3,94.5],b,[5.06,125.93],[4.93,159.86],[5.2,194.99],[5.23,198.55],
    [3.38,245.44],[.65,284.82],[-2.81,308.54],[-6.41,329.01],[-12.2,355.56],
    [-16.96,376.29],[-38.19,435.75],d,[-101.83,588.72]],
];
export const pocket: Record<number, Line> = {
  429222946: [n,[-1.69,243.53],[-3,270.92],[-5.57,288.21],[-9.91,314.92],[-11.83,325.53],
    [-16.46,346.53],[-22.77,371.36],[-30.9,396.61],[-43.76,431.91],s],
  429222947: [s,[-78.8,524.67],d],
  429222948: [s,c],
  429222949: [a,[-5.84,127.2],[-5.34,132.29],[-5.25,136.62],[-3.5,164.48],n],
  429222950: [b,[4.52,126.08],[1.89,161.62],n],
};

// Select a physical path by ports only. No direction, service or face
// is assigned. Both throats may be crossed in either direction.
export function pocketPath(north: 0 | 1, south: 0 | 1) {
  const enter = pocket[429222949 + north], leave = pocket[429222948 - south];
  return [...mains[north].slice(0, mains[north].indexOf(enter[0])), ...enter,
    ...pocket[429222946].slice(1), ...leave.slice(1), ...mains[south].slice(mains[south].indexOf(leave.at(-1)!) + 1)];
}

// Fit the turnout kit's strip union to the measured bends. Interpolate
// offset rings at common z cuts so crossing rails share one top face.
export function pocketRails(low: boolean, bare: boolean) {
  const body = new Builder();
  const lines = bare ? mains : [...mains, ...Object.values(pocket)];
  // Shared endpoints use one ring even where the first branch segment
  // diverges from the through road. Use the main (or NX) tangent there.
  const rings = new Map<Point, number>();
  for (const line of lines) line.forEach((point,k) => {
    if (rings.has(point)) return;
    const l = line[Math.max(0,k-1)], r = line[Math.min(line.length-1,k+1)];
    rings.set(point, Math.hypot(1, (r[0]-l[0])/(r[1]-l[1])));
  });
  const cuts = [...new Set(lines.flatMap(line => line.map(p => p[1])))].sort((x,y) => x-y);
  for (let i = 1; i < cuts.length; i++) {
    const z0 = cuts[i-1], z1 = cuts[i];
    const active = lines.flatMap(line => {
      const j = line.findIndex(p => p[1] >= z1);
      if (j < 1) return [];
      const [x,z] = line[j-1], [u,v] = line[j];
      const slope = (u-x)/(v-z);
      const start = rings.get(line[j-1])!, end = rings.get(line[j])!;
      return [(t: number, offset: number) =>
        x + slope*(t-z) + offset*(start + (end-start)*(t-z)/(v-z))];
    });
    function sweep(offsets: number[], width: number, y: number, colour: string, from = z0, to = z1) {
      const bands = active.flatMap(at => offsets.map(o => ({
        left: (z: number) => at(z, o-width), right: (z: number) => at(z, o+width),
      })));
      const edges = bands.flatMap(q => [q.left, q.right]);
      const rows = new Set([from,to]);
      for (const [k,f] of edges.entries()) for (const g of edges.slice(k+1)) {
        const l = f(from)-g(from), r = f(to)-g(to);
        if (l*r < 0) rows.add(from + (to-from)*l/(l-r));
      }
      const sorted = [...rows].sort((u,v) => u-v);
      for (let j = 1; j < sorted.length; j++) {
        const lo = sorted[j-1], hi = sorted[j], mid = (lo+hi)/2;
        if (hi-lo < 1e-6) continue;
        bands.sort((u,v) => u.left(mid)-v.left(mid));
        for (let k = 0; k < bands.length; k++) {
          const l = bands[k].left;
          let r = bands[k].right;
          while (k+1 < bands.length && bands[k+1].left(mid) <= r(mid)) {
            const next = bands[++k].right;
            if (next(mid) > r(mid)) r = next;
          }
          body.quad([l(lo),y,lo],[l(hi),y,hi],[r(hi),y,hi],[r(lo),y,lo],colour);
        }
      }
    }
    sweep([0],1.6,-.07,low ? '#786d5e' : '#898375');
    if (!low) for (let z = Math.floor(z0); z < z1; z++) {
      const lo = Math.max(z0,z+.39), hi = Math.min(z1,z+.61);
      if (hi > lo) sweep([0],1.28,-.03,'#65594f',lo,hi);
    }
    // The inner rail crossing moves with each measured divergence.
    // Fit the kit's 4.8 m check rails inside the two outer stock rails.
    const sorted = active.sort((l,r) => l((z0+z1)/2,0)-r((z0+z1)/2,0));
    for (let k = 1; k < sorted.length; k++) {
      const l = sorted[k-1], r = sorted[k];
      const delta = (z: number) => r(z,-gauge/2) - l(z,gauge/2);
      const u = delta(z0), v = delta(z1);
      if (u*v > 0 || u === v || v === 0) continue;
      const frog = z0+(z1-z0)*u/(u-v);
      for (const [at,side] of [[l,-1],[r,1]] as const) {
        const p = (z: number, dx: number) => [at(z,side*(gauge/2-.19)+dx),-.01,z];
        // A straight guard follows the local tangent through the frog.
        // Keep all 4.8 m even when another line adds a cut beside it.
        const half = 2.4 / Math.hypot(1, p(frog+1,0)[0] - p(frog,0)[0]);
        const lo = frog-half, hi = frog+half;
        body.quad(p(lo,-.035),p(hi,-.035),p(hi,.035),p(lo,.035),'#665e56');
      }
    }
    sweep([-gauge/2,gauge/2],.045,0,low ? '#c0b7a9' : '#d4cebf');
  }
  return body;
}
