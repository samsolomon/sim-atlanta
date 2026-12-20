import type { GroundManifest } from './grid';
import type { TransportRun } from './transport-data';

// East S11, 5 m 3DEP nodes. At x=3085 the road surface at z=1140 is
// 303.1 m NAVD88, even though the adjacent freeway is at ~294.5 m.
// The ridge follows Bill Kennedy Way, not the carriageways. Bridge the
// contaminated interval with the clean samples on either side of the cut.
export function kennedyBed(m: GroundManifest, bytes: ArrayBuffer) {
  const cells = new DataView(bytes.slice(0));
  const offset = (x: number, z: number) => 2 * ((z-m.bounds.minZ)*m.cols + x-m.bounds.minX) / m.stepM;
  const read = (x: number,z: number) => cells.getInt16(offset(x,z),true);
  for (let z = 1125; z <= 1185; z += m.stepM) {
    const west = 3075, east = 3100;
    const a = read(west,z), b = read(east,z);
    for (let x = west+m.stepM; x < east; x += m.stepM)
      cells.setInt16(offset(x,z), Math.round(a+(b-a)*(x-west)/(east-west)), true);
  }
  return cells.buffer;
}

/** Inferred bank-to-bank grades (NAVD88) from the uncut DEM, before the
 * ambiguous interior samples are removed. Keep the trail independent.
 * Both road ways share the exact same ordinate at the interior joint. */
export function kennedyProfiles(runs: TransportRun[]) {
  const road = runs.filter(r => r.kind === 'bridge' && r.name === 'Bill Kennedy Way');
  const north = road.find(r => r.pts[0][1] === 1111.64);
  const south = road.find(r => r.pts.at(-1)![1] === 1198.45);
  if (!north || !south || north === south || north.pts.at(-1)!.join() !== south.pts[0].join()) return;
  for (const run of [north,south]) {
    run.deckNavd88M = run.pts.map(([,z]) => 303.2 - .6 * (z-1111.64)/(1198.45-1111.64));
    run.rampToe = run === north ? 'start' : 'end';
    run.retains = (_,z) => z < 1122 || z > 1189;
  }
  const trail = runs.find(r => r.kind === 'bridge' && r.cls === 'cycleway' && r.name === 'Atlanta Beltline Southeast Trail'
    && r.pts[0][1] === 1197.6 && r.pts.at(-1)![1] === 1110.54);
  if (trail) {
    trail.deckNavd88M = trail.pts.map(([,z]) => 303.2 - .35 * (z-1110.54)/(1197.6-1110.54));
    trail.rampToe = 'both';
    trail.retains = (_,z) => z < 1122 || z > 1189;
  }
}
