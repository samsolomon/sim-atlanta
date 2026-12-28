import tracks from './buckhead-track.json';

// OSM 24 December 2026, Five Points x,z and NAVD88 bed in metres.
// Regenerate with pipeline/prototypes/ga400/track.py. The elevations
// under cover and normal right-hand running are inferred.
export const branches = tracks;
export type Branch = keyof typeof branches;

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
