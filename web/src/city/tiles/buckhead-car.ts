import { Matrix4, Plane, Vector3 } from 'three';
import { Line, type P2 } from '../../vignette/geom';
import { NORTH_PORTAL_BACKS, RAIL_LIFT, SOUTH_HOOD_BACK } from './buckhead-bores';
import { frames, sites } from './buckhead-stations';
import { branchBerths, branchGhost } from './buckhead-station-adapter';
import { branchLine, branches, railSection, type Branch } from './buckhead-track';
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

/** A car is short enough to meet only one hood. The nearest back plane
 * clips its body, both trucks and its pick segment. The board is separate
 * so the selected outline and the camera can travel through the bore. */
export function branchCuts() {
  const south = new Plane(new Vector3(0, 0, 1), -SOUTH_HOOD_BACK);
  const north = NORTH_PORTAL_BACKS.map(z => new Plane(new Vector3(0, 0, -1), z));
  const { portals, mouth, centre, bearing, lower } = sites.lenox;
  const angle = bearing * Math.PI / 180;
  const axis = new Vector3(Math.sin(angle), 0, -Math.cos(angle));
  const origin = axis.x * centre[0] + axis.z * centre[1];
  const sw = new Plane(axis.clone().negate(), origin + portals[0] + mouth);
  const ne = new Plane(axis, -origin - portals[1] + mouth);
  const edges = [new Plane(new Vector3(0, 0, 1), -branches.RED[0].at(-1)![1]),
    new Plane(new Vector3(-1, 0, 0), branches.GOLD[0].at(-1)![0])];

  function hood(route: Branch, side: Side, x: number, z: number) {
    if (z > (SOUTH_HOOD_BACK + NORTH_PORTAL_BACKS[side]) / 2) return south;
    if (route === 'RED') return north[side];
    const u = frames.lenox.local(x, z)[0];
    const lenox = u < (portals[0] + portals[1]) / 2 ? sw : ne;
    // Between the two bores use whichever cut leaves less daylight.
    const distance = lenox.normal.x * x + lenox.normal.z * z + lenox.constant;
    return distance < NORTH_PORTAL_BACKS[side] - z ? lenox : north[side];
  }

  // One box for the straight island. Use the same spacing and height
  // convention as CityTrains. The plaza's bus deck is the local reference.
  const station = branchGhost(lower);
  const island = new Matrix4().makeRotationY(Math.atan2(axis.x, axis.z))
    .scale(new Vector3(station.trackSpacingM! - 3.4, 1, station.lengthM))
    .setPosition(centre[0], lower - station.depthM! + .6, centre[1]);
  return { edges, hood, island, depth: station.depthM!,
    atLenox: (plane: Plane) => plane === sw || plane === ne };
}

/** Project on the surveyed line only. Give articulated wheelsets another
 * car length beyond the board so a trailing bogie never piles up at its end. */
export function branchTracks(trunk: Line[], route: Branch) {
  return trunk.map((prefix, i) => {
    const side = i as Side;
    const line = branchLine(prefix, route, side);
    const end = branchPose(route, side, line, line.length + 30);
    const gear = new Line([...line.pts, [end.x, end.z]]);
    return { route, side, line, gear,
      bed: (s: number) => branchPose(route, side, line, s).bed,
      open: (a: { x: number; z: number }, b: { x: number; z: number }) => {
        const parts = branchVisibility(route, side, [a.x, a.z], [b.x, b.z]);
        return parts.length === 1 && parts[0].kind === 'solid' && parts[0].from === 0 && parts[0].to === 1;
      },
    };
  });
}

export const gradedCars = { branchTracks, branchCuts, branchBerths };
