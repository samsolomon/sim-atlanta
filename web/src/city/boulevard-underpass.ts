import { GroundGrid } from '../terrain/grid';
import type { GroundYield } from '../terrain/surface';
import { smoothGrade } from '../terrain/underpass';
import type { Builder, P2 } from '../vignette/geom';
import type { VRoad } from '../vignette/world';

const name = 'Boulevard Southeast';
const north: P2 = [1893.41, 257.54];
const south: P2 = [1919.26, 328.13];
const slope = (south[0] - north[0]) / (south[1] - north[1]);
const centre = (z: number) => north[0] + slope * (z - north[1]);
const across = (x: number, z: number) => x - centre(z);
const skew = (x: number, z: number) => z + .38 * (x - 1907);
const pavement = (z: number) => 307.69 - .005 * (z - 275);
// Inferred from the 3DEP freight deck returns. The soffit, abutments,
// separated pedestrian bay and fixtures use estimated dimensions.
const formation = 313.56;
export const boulevardSoffitNavd = 312.15;
const soffit = boulevardSoffitNavd;
const front = 281, back = 310, half = 10.5, deckHalf = 15.5;
const rails = new Set(['osm:way:144595771', 'osm:way:539939093', 'osm:way:539939098',
  'osm:way:539939099', 'osm:way:905879528', 'osm:way:973262184']);

export class BoulevardGround extends GroundGrid {
  override node(row: number, col: number) {
    const y = super.node(row, col);
    const { bounds, stepM } = this.manifest;
    return y === null ? null : boulevardGround(bounds.minX + col * stepM, bounds.minZ + row * stepM, y);
  }
}

export function boulevardGround(x: number, z: number, y: number) {
  if (z < 240 || z > 352) return y;
  const t = Math.abs(across(x, z));
  if (t >= 36) return y;
  const along = skew(x, z);
  const road = smoothGrade(16 - t, 5) * smoothGrade(z - 240, 14) * smoothGrade(352 - z, 22);
  const lower = y + road * (pavement(z) - y);
  const bank = smoothGrade(t - half, 5) * smoothGrade(36 - t, 14) *
    smoothGrade(along - front + 6, 5) * smoothGrade(back + 6 - along, 5);
  return lower + bank * Math.max(0, formation - lower);
}

// The far form's 40 m spacing misses the bore. These are the shared pinned
// 3DEP nodes (dm NAVD88) along z=280, at x=1840..1960 in 5 m steps.
const rim = [3141, 3141, 3139, 3138, 3138, 3138, 3138, 3138, 3134, 3130, 3114, 3087, 3079,
  3077, 3083, 3094, 3108, 3120, 3132, 3134, 3134, 3134, 3133, 3133, 3133];
export const boulevardRim = { z: 280, start: 1840, end: 1960, step: 5 };
export const boulevardRimNavd = (x: number) => boulevardGround(x, boulevardRim.z, rim[(x - boulevardRim.start) / boulevardRim.step] / 10);

/** Seat the bore floor against the abutments on the drawn triangles. The
 * grid profile carries it through the protected cells at the row rim. */
export function boulevardFloor(zero: number): GroundYield {
  const start = 285, end = 339, edge = half + .08;
  return {
    grade: true, crisp: true,
    ring: [[centre(start) - edge, start], [centre(start) + edge, start],
      [centre(end) + edge, end], [centre(end) - edge, end]],
    floor: (_x, z, original = pavement(z) - zero) => {
      const flat = pavement(z) - zero;
      // Let the trench floor meet the existing approach without a cross-road step.
      return original + smoothGrade(end - z, 10) * (flat - original);
    },
  };
}

/** Replace the terrain sample for the freight bed over the bore, and blend
 * out into the yards. Both boards use the same plan coordinates and datum. */
export function boulevardFormation(id: string, x: number, z: number, sceneGround: number, zero: number) {
  if (!rails.has(id)) return sceneGround;
  const s = skew(x, z);
  if (s < front - 6 || s > back + 6) return sceneGround;
  const blend = smoothGrade(36 - Math.abs(across(x, z)), 18);
  return sceneGround + blend * (formation - zero - sceneGround);
}

export function boulevardRoad(road: VRoad) {
  return road.name === name && road.tunnel && road.pts.length >= 2 && road.pts.every(([x, z]) =>
    z >= north[1] - .01 && z <= south[1] + .01 && Math.abs(across(x, z)) < .03);
}

/** Paint a single stroke through the bore and its local portal joint. The
 * full bore axis is used in both maps so the texture clip at z=280 is square. */
export function boulevardPaint(roads: VRoad[]) {
  const bore = roads.find(boulevardRoad);
  if (!bore) return roads;
  const pts = [north, south];
  const joined = new Set([bore]);
  const same = ([ax, az]: P2, [bx, bz]: P2) => ax === bx && az === bz;
  for (const road of roads) {
    if (road === bore || road.name !== name || road.tunnel || road.bridge) continue;
    const first = road.pts[0], last = road.pts.at(-1)!;
    if (same(last, north) || same(first, north)) {
      pts.unshift(...(same(last, north) ? road.pts : road.pts.slice().reverse()).slice(0, -1));
      joined.add(road);
    } else if (same(first, south) || same(last, south)) {
      pts.push(...(same(first, south) ? road.pts : road.pts.slice().reverse()).slice(1));
      joined.add(road);
    }
  }
  return [...roads.filter(road => !joined.has(road)), { ...bore, tunnel: false, pts }];
}

function plan(t: number, s: number): P2 {
  const offset = north[0] - slope * north[1] + t;
  const z = (s - .38 * (offset - 1907)) / (1 + .38 * slope);
  return [offset + slope * z, z];
}

export const boulevardDeckFootprint: P2[] = [plan(-deckHalf, front), plan(deckHalf, front), plan(deckHalf, back), plan(-deckHalf, back)];
export const boulevardDeckNavd = formation;

// Street photos show fixtures under the deck. Their dimensions, spacing and
// warm output are illustrative. Keep them above the shoulders and footway.
const lamps = [front + 3, front + 15, back - .6];
const lampOffset = -7.2;
const lampDrop = .61;

/** Append the lenses and the light they cast on the west abutment to the
 * existing additive night mesh. The wash follows the abutment's own plane. */
export function drawBoulevardLenses(builder: Builder, zero: number) {
  const onWall = (s: number, y: number) => {
    const [x, z] = plan(-half + .015, s);
    return [x, y - zero, z];
  };
  for (const s of lamps) {
    const [x, z] = plan(lampOffset, s);
    builder.box(.66, .19, .79, x, soffit - lampDrop - zero, z, '#ffd298');
    const centre = onWall(s, soffit - 1.75);
    const rim = [
      onWall(s - 4, soffit), onWall(s + 4, soffit),
      onWall(s + 4, soffit - 4.4), onWall(s - 4, soffit - 4.4),
    ];
    for (let i = 0; i < rim.length; i++) {
      builder.pos.push(...centre, ...rim[i], ...rim[(i + 1) % rim.length]);
      builder.col.push(.15, .065, .022, 0, 0, 0, 0, 0, 0);
    }
  }
}

/** East S10 owns the whole roof, including the corner above the seam. */
export function drawBoulevard(builder: Builder, zero: number) {
  const point = ([x, z]: P2, y: number) => [x, y - zero, z];
  const plate = ([a, b, c, d]: P2[], y: number, colour: string) =>
    builder.quad(point(a, y), point(b, y), point(c, y), point(d, y), colour);
  const wall = (a: P2, b: P2, low: (z: number) => number, high: number, colour: string) => {
    builder.quad(point(a, low(a[1])), point(b, low(b[1])), point(b, high), point(a, high), colour);
  };
  const bore = [plan(-half, front), plan(half, front), plan(half, back), plan(-half, back)];
  plate(boulevardDeckFootprint.slice().reverse(), formation, '#878781');
  plate(bore, soffit, '#555c59');
  for (const end of [front, back]) {
    wall(plan(-deckHalf, end), plan(deckHalf, end), () => soffit, formation, '#a2a29a');
    wall(plan(-half, end + .16), plan(half, end + .16), () => 312.19, 312.79, '#505751');
  }
  for (const side of [-1, 1]) {
    wall(plan(side * half, front - 7), plan(side * half, back + 7), z => pavement(z) - .22, soffit, '#928976');
    wall(plan(side * deckHalf, front), plan(side * deckHalf, back), () => soffit, formation, '#84827a');
  }
  // Support the west pedestrian bay without putting a pier in a travel lane.
  for (const s of [front + 2, front + 13, back - 2]) {
    const [x, z] = plan(-6.3, s);
    const foot = pavement(z) - .15;
    builder.box(.5, soffit - foot, .55, x, (foot + soffit) / 2 - zero, z, '#8c8d82');
  }
  for (const s of lamps) {
    const [x, z] = plan(lampOffset, s);
    const housing = lampDrop - .09;
    builder.box(.72, housing, .86, x, soffit - housing / 2 - zero, z, '#5c584f');
  }
}
