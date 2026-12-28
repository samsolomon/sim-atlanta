import tracks from './buckhead-track.json';
import { Line } from '../../vignette/geom';

// OSM 24 December 2026, Five Points x,z and NAVD88 bed in metres.
// Regenerate with pipeline/prototypes/ga400/track.py. The elevations
// under cover and normal right-hand running are inferred.
export const branches = tracks;
export type Branch = keyof typeof branches;

// The clock needs only the plan bends. A survey height cut 35 cm past
// a bend near Peachtree projects to the same GTFS metre as the bend
// on southbound Red, invalidating an otherwise monotone through path.
export function branchLine(trunk: Line, route: Branch, side: number) {
  const path = branches[route][side];
  const points = trunk.pts.filter(p=>p[1]>path[0][1]);
  for (const [i,[x,z]] of path.entries()) {
    if (i && i+1<path.length) {
      const [a,b] = points.at(-1)!, [u,v] = path[i+1];
      if (Math.abs((x-a)*(v-b)-(z-b)*(u-a)) < .0001*Math.hypot(u-a,v-b)) continue;
    }
    points.push([x,z]);
  }
  return new Line(points);
}

function section(path: number[][], z: number) {
  let lo = 0, hi = path.length - 1;
  if (!(z <= path[lo][1] && z >= path[hi][1])) throw RangeError('Outside Buckhead track');
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (path[mid][1] >= z) lo = mid;
    else hi = mid;
  }
  const [x0,z0,h0] = path[lo], [x1,z1,h1] = path[hi];
  const t = (z-z0)/(z1-z0), length = Math.hypot(x1-x0,z1-z0);
  const bed = h0 + (h1-h0)*t - 323.8;
  return { x: x0 + (x1-x0)*t, z, bed, head: bed + .07, dx: (x1-x0)/length, dz: (z1-z0)/length };
}

// East-west slice, not a normal. The island builder intersects each
// curve independently with its platform normal. Both y values are local.
export function railSection(route: Branch, z: number) {
  const [west,east] = branches[route];
  return { left: section(west,z), right: section(east,z) };
}
