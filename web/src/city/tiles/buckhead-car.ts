import type { Line, P2 } from '../../vignette/geom';
import { NORTH_PORTAL_BACKS, RAIL_LIFT, SOUTH_HOOD_BACK } from './buckhead-bores';
import { frames, sites } from './buckhead-stations';
import { branches, railSection, type Branch } from './buckhead-track';
import { datum } from './station-kit';

type Side = 0 | 1;

/** Sample the north-oriented clock line, with signed rail elevation at its z.
 * Cars straddling an edge still need a pose for the bogie outside the mesh. */
export function branchPose(route: Branch, side: Side, line: Line, along: number) {
  const clamped = Math.max(0, Math.min(line.length, along));
  const point = line.at(clamped);
  const x = point.x + point.dx * (along - clamped);
  const z = point.z + point.dz * (along - clamped);
  const paths = branches[route];
  const path = paths[side];
  const northOfPair = z < Math.max(paths[0].at(-1)![1], paths[1].at(-1)![1]);
  let bed: number;
  if (z > path[0][1] || northOfPair) {
    // Gold's west main continues north after the paired sampler ends at
    // the east main, so use that side's own chords for the remaining grade.
    let i = northOfPair ? path.length - 2 : 0;
    while (i > 0 && z > path[i][1]) i--;
    const a = path[i], b = path[i + 1];
    bed = a[2] + (b[2] - a[2]) * (z - a[1]) / (b[1] - a[1]) - datum;
  } else {
    const section = railSection(route, z);
    bed = (side === 0 ? section.left : section.right).bed;
  }
  return { x, z, dx: point.dx, dz: point.dz, bed, head: bed + RAIL_LIFT };
}

interface VisiblePart { from: number; to: number; kind: 'solid' | 'outline' }

/** Visible parts of the car chord in rear-to-front order, regardless of train
 * direction. Cut Lenox in the same oblique planes as the station's dark faces. */
export function branchVisibility(route: Branch, side: Side, rear: P2, front: P2): VisiblePart[] {
  const edge = branches[route][side].at(-1)!;
  const boardDistance = ([x, z]: P2) => route === 'RED' ? z - edge[1] : edge[0] - x;
  const rearEdge = boardDistance(rear), frontEdge = boardDistance(front);
  if (rearEdge < 0 && frontEdge < 0) return [];

  const cuts = [0, 1];
  function cut(a: number, b: number) {
    if (a * b < 0) cuts.push(a / (a - b));
  }
  const z0 = rear[1], z1 = front[1];
  for (const z of [SOUTH_HOOD_BACK, NORTH_PORTAL_BACKS[side]]) cut(z0 - z, z1 - z);
  cut(rearEdge, frontEdge);

  let u0 = 0, u1 = 0;
  const { portals: [south, north], mouth } = sites.lenox;
  if (route === 'GOLD') {
    [u0] = frames.lenox.local(...rear);
    [u1] = frames.lenox.local(...front);
    for (const u of [south + mouth, north - mouth]) cut(u0 - u, u1 - u);
  }

  cuts.sort((a, b) => a - b);
  const parts: VisiblePart[] = [];
  for (let i = 1; i < cuts.length; i++) {
    const from = cuts[i - 1], to = cuts[i];
    if (from === to) continue;
    const t = (from + to) / 2;
    if (rearEdge + (frontEdge - rearEdge) * t < 0) continue;
    const z = z0 + (z1 - z0) * t;
    const u = u0 + (u1 - u0) * t;
    const covered = (z < SOUTH_HOOD_BACK && z > NORTH_PORTAL_BACKS[side]) ||
      (route === 'GOLD' && u > south + mouth && u < north - mouth && z < NORTH_PORTAL_BACKS[side]);
    const kind = covered ? 'outline' : 'solid';
    const previous = parts.at(-1);
    if (previous?.kind === kind) previous.to = to;
    else parts.push({ from, to, kind });
  }
  return parts;
}
