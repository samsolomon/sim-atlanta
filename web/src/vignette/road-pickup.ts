import { faceKit, packFaces, type FaceKit } from './face-kit';
import { legacyRoadPickupGeometry } from './road-pickup-legacy';

/** 2027 F-150 proportions, in metres, with +z forward. See docs/road-pickup.md. */
export type PickupTrim = 'xl' | 'xlt';
const inches = (value: number) => value * 0.0254;
export const PICKUP_LENGTH = 5.893; // existing SuperCrew traffic footprint
const XL_LENGTH = inches(228.1);

/** Length of the standalone body for each Lab variant. */
export function roadPickupLength(trim: PickupTrim) {
  return trim === 'xl' ? XL_LENGTH : PICKUP_LENGTH;
}

function pickupBody(trim: PickupTrim) {
  const crew = trim === 'xlt';
  const length = roadPickupLength(trim);
  const front = length / 2;
  const frontAxle = front - inches(37.4);
  const cabBack = front - inches(crew ? 155.6 : 121.2);
  const bedFront = cabBack - 0.03;
  return {
    crew, front, frontAxle, cabBack, bedFront,
    rearAxle: frontAxle - inches(crew ? 145.4 : 141.5),
    roof: inches(crew ? 77.1 : 76.7),
    sill: crew ? 0.58 : 0.62,
    floor: inches(crew ? 34.1 : 35.5),
    tailgate: bedFront - inches(crew ? 67.1 : 97.6) - 0.05,
  };
}

type PickupBody = ReturnType<typeof pickupBody>;
const HALF = inches(79.9) / 2;
const TRACK = 1.725;
const BELT = 1.29;
const SCREEN_BASE = 1.39;
const HOOD = 1.45;
const BED_TOP = 1.40;
const TYRE_RADIUS = 0.411;
const FLARE = 0.055;
const INNER = HALF - 0.1;

const body = '#ffffff',
  glass = '#344855',
  wind = '#465d69',
  lens = '#e4e2d4',
  red = '#9e2c2a',
  amber = '#c98a3c',
  tyre = '#262728',
  dark = '#1f2224',
  plastic = '#2c2f31',
  liner = '#2a2c2d',
  chrome = '#c9cdcd',
  alloy = '#a3a9ac',
  steelWheel = '#b9bcbd',
  grilleDark = '#26292b',
  grilleXl = '#45494c',
  grilleChrome = '#858e95',
  shadow = '#3c4246';

/** Body opening, liner and flare share the same sampled edge at the rocker. */
function wheelOpening(center: number, radius: number, sill: number, segments: number) {
  const start = Math.asin((sill - TYRE_RADIUS) / radius);
  const angle = (j: number) => start + ((Math.PI - 2 * start) * j) / segments;
  const point = (j: number, x: number, r = radius) =>
    [x, TYRE_RADIUS + r * Math.sin(angle(j)), center - r * Math.cos(angle(j))];
  const stations = Array.from({ length: segments + 1 }, (_, j) => point(j, 0)[2]);
  const height = (z: number) => {
    const d = z - center;
    return Math.abs(d) < radius ? Math.max(sill, TYRE_RADIUS + Math.sqrt(radius * radius - d * d)) : sill;
  };
  return { center, radius, segments, point, stations, height };
}

type WheelOpening = ReturnType<typeof wheelOpening>;

function archLiner(k: FaceKit, opening: WheelOpening, inner: number) {
  const { point, segments, center } = opening;
  for (const s of [-1, 1])
    for (let j = 0; j < segments; j++) {
      const a = point(j, s * inner), b = point(j + 1, s * inner);
      k.panel([point(j, s * HALF), point(j + 1, s * HALF), b, a],
        liner, [s * 0.7, TYRE_RADIUS, center]);
      // Line the inner wall as well, so the taller opening reads as a dark wheel well.
      k.panel([a, b, [b[0], 0.54, b[2]], [a[0], 0.54, a[2]]], liner, [0, 0.54, center]);
    }
}

/** Interpolate rows [z, ...values] at z; rows sorted by z ascending. */
function sample(rows: number[][], z: number) {
  const i = rows.findIndex((r) => r[0] >= z);
  if (i <= 0) return rows[i === 0 ? 0 : rows.length - 1];
  const a = rows[i - 1],
    b = rows[i],
    t = (z - a[0]) / (b[0] - a[0]);
  return a.map((v, j) => v + t * (b[j] - v));
}

function skinStations(rows: number[], opening: WheelOpening) {
  return [...rows, ...opening.stations].sort((a, b) => a - b)
    .filter((z, i, all) => i === 0 || z - all[i - 1] > 1e-4);
}

function frontBody(k: FaceKit, { cabBack, front, sill }: PickupBody, opening: WheelOpening) {
  // z, half width at the shoulder, top (hood, then belt), sill
  const rows = [
    [cabBack, HALF, BELT, sill],
    [SCREEN_BASE - 0.06, HALF, BELT + 0.02, sill],
    [SCREEN_BASE + 0.06, HALF, HOOD, sill],
    [2.25, HALF, HOOD + 0.01, sill + 0.02],
    [front - 0.11, HALF - 0.012, HOOD - 0.015, sill + 0.04],
    [front - 0.021, HALF - 0.055, HOOD - 0.04, sill + 0.06],
  ];
  const zs = skinStations(rows.map((r) => r[0]), opening);
  const rings = zs.map((z) => {
    const [, w, top, rocker] = sample(rows, z);
    const low = Math.max(rocker, opening.height(z));
    const dome = z > 1.3 ? 0.018 : 0.012;
    const half = [[0, low], [w * 0.97, low], [w, Math.min(top - 0.2, low + 0.1)], [w, top - 0.08], [w * 0.96, top - 0.02], [w * 0.4, top], [w * 0.25, top + dome], [0, top + dome]];
    return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
  });
  k.skin(rings, body);
  archLiner(k, opening, HALF - 0.3);
}

/** Glass-to-roof greenhouse; side and rear glass sit just proud of it. */
function cab(k: FaceKit, { cabBack, roof, crew }: PickupBody) {
  // z, half width at the belt, half width at the roof edge, roof height
  const header = crew ? 0.78 : 0.62;
  const rows = [
    [cabBack, 0.965, 0.87, roof - 0.04],
    [cabBack + 0.05, 0.97, 0.87, roof],
    [header, 0.97, 0.87, roof],
    [SCREEN_BASE, 0.985, 0.95, HOOD + 0.02],
  ];
  k.skin(rows.map(([z, wb, wt, top]) => [[-wb, BELT, z], [wb, BELT, z], [wt, top, z], [-wt, top, z]]), body);
  const side = (z: number, y: number, s: number, lift = 0.008) => {
    const [, wb, wt, top] = sample(rows, z);
    const f = (y - BELT) / Math.max(0.05, top - BELT);
    return [s * (wb + (wt - wb) * f + lift), y, z];
  };
  const top = (z: number, x: number) => {
    const [, , wt, h] = sample(rows, z);
    return [x * wt, h + 0.006, z];
  };
  // Windshield across the raked front of the greenhouse.
  k.panel([top(SCREEN_BASE - 0.03, -0.94), top(SCREEN_BASE - 0.03, 0.94), top(header + 0.04, 0.94), top(header + 0.04, -0.94)], wind, [0, BELT, 0.7]);
  for (const s of [-1, 1]) {
    const lo = BELT + 0.035, hi = roof - 0.05;
    const doorBack = crew ? 0.30 : cabBack + 0.20;
    k.panel([side(1.31, lo, s), side(doorBack, lo, s), side(doorBack + 0.035, hi, s), side(header + 0.05, hi, s)], glass, [0, 1.6, 0.8]);
    if (crew) {
      k.panel([side(0.23, lo, s), side(-0.65, lo, s), side(-0.78, lo + 0.13, s), side(-0.78, hi, s), side(0.23, hi, s)], glass, [0, 1.6, -0.3]);
    }
  }
  k.lamp(0, 1.66, cabBack - 0.004, 1.4, 0.4, '-z', glass);
}

function bed(k: FaceKit, { tailgate, bedFront, rearAxle, sill, floor }: PickupBody, opening: WheelOpening) {
  const inner = INNER;
  const zs = skinStations([tailgate, bedFront], opening);
  for (const s of [-1, 1]) {
    // Each wall is its own convex ring, so the open box needs no non-convex caps.
    k.skin(zs.map((z) => {
      const low = opening.height(z);
      return [[s * inner, low, z], [s * HALF, low, z], [s * HALF, BED_TOP, z], [s * inner, BED_TOP, z]];
    }), body);
  }
  archLiner(k, opening, inner - 0.2);
  // Floor, front wall and tailgate, with a dark liner on the floor.
  k.box(0, floor - 0.03, (bedFront + tailgate) / 2, 2 * inner, 0.06, bedFront - tailgate - 0.10, liner);
  k.box(0, (floor + BED_TOP) / 2, bedFront - 0.025, 2 * inner, BED_TOP - floor, 0.05, body);
  k.box(0, (sill + 0.06 + BED_TOP) / 2, tailgate + 0.025, 2 * inner, BED_TOP - sill - 0.06, 0.05, body); // tailgate, between the walls
  // Wheelhouses inside the box.
  for (const s of [-1, 1]) k.box(s * (inner - 0.12), floor + 0.13, rearAxle, 0.24, 0.26, 2 * opening.radius, liner);
}

/** Exterior trim follows the same arch sample stations as the opening and liner. */
function flare(k: FaceKit, trim: PickupTrim, opening: WheelOpening) {
  const lip = trim === 'xl' ? plastic : body;
  const { point, radius, segments, center } = opening;
  for (const s of [-1, 1]) {
    const outer = (j: number, r: number) => point(j, s * (HALF + 0.009), r);
    for (let j = 0; j < segments; j++) {
      k.panel([outer(j, radius), outer(j + 1, radius),
        outer(j + 1, radius + FLARE), outer(j, radius + FLARE)], lip, [0, TYRE_RADIUS, center]);
    }
  }
}

function wheel(k: FaceKit, x: number, z: number, s: number, near: boolean, trim: PickupTrim) {
  const r = TYRE_RADIUS,
    w = trim === 'xl' ? 0.265 : 0.275,
    rim = trim === 'xl' ? steelWheel : alloy,
    centre = [x, r, z];
  if (!near) {
    const disc = (d: number, radius: number) =>
      Array.from({ length: 8 }, (_, i) => [x + s * d, r + radius * Math.cos((i * Math.PI) / 4), z + radius * Math.sin((i * Math.PI) / 4)]);
    const back = disc(-w / 2, r),
      outer = disc(w / 2, r);
    for (let i = 0; i < 8; i++) k.panel([outer[i], outer[(i + 1) % 8], back[(i + 1) % 8], back[i]], tyre, centre);
    k.panel(outer, tyre, centre);
    k.panel(disc(w / 2 + 0.01, r * 0.62), rim, centre);
    return;
  }
  k.round(x, r, z, 'x', [[-w / 2, r * 0.96], [-w * 0.38, r], [w * 0.38, r], [w / 2, r * 0.96]], tyre, 24);
  const face = x + (s * w) / 2;
  k.round(face, r, z, 'x', [[0, r * 0.66], [s * 0.01, r * 0.63]], rim);
  k.round(face + s * 0.012, r, z, 'x', [[0, r * 0.55], [s * 0.006, r * 0.52]], trim === 'xl' ? rim : shadow);
  // The alloy face shows six spokes. The painted steel face shows its circular vent holes.
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3,
      p = (ang: number, rad: number) => [face + s * 0.02, r + Math.cos(ang) * rad, z + Math.sin(ang) * rad];
    k.panel([p(a - 0.13, r * 0.18), p(a - 0.09, r * 0.54), p(a + 0.09, r * 0.54), p(a + 0.13, r * 0.18)], rim, [x, r, z]);
    k.round(face + s * 0.023, r + Math.cos(a + Math.PI / 6) * r * 0.43, z + Math.sin(a + Math.PI / 6) * r * 0.43, 'x', [[0, 0.029], [s * 0.002, 0.026]], shadow, 6);
    k.round(face + s * 0.022, r + Math.cos(a + Math.PI / 6) * r * 0.14, z + Math.sin(a + Math.PI / 6) * r * 0.14, 'x', [[0, 0.018], [s * 0.01, 0.014]], chrome, 6);
  }
  k.round(face + s * 0.02, r, z, 'x', [[0, r * 0.23], [s * 0.025, r * 0.19]], trim === 'xl' ? steelWheel : chrome, 10);
}

function details(k: FaceKit, near: boolean, trim: PickupTrim, { crew, front, frontAxle, rearAxle, cabBack, tailgate, bedFront, sill }: PickupBody) {
  const bright = trim === 'xl' ? plastic : chrome;
  const grilleBar = trim === 'xl' ? grilleXl : grilleChrome;
  // The grille and lamps share a nearly vertical fascia, with the corners turning into the fenders.
  k.box(0, 0.78, front - 0.07, 2 * HALF - 0.04, 0.18, 0.14, bright);
  k.box(0, 0.59, front - 0.09, 2 * HALF - 0.12, 0.20, 0.10, plastic);
  k.box(0, 1.15, front - 0.037, 1.91, 0.55, 0.054, grilleDark);
  const fascia = front - 0.004;
  const topBar = 1.355, bottomBar = 1.035, join = 0.52, arm = 0.045;
  // The grille slats meet the inner ends of both lamps in the same plane.
  for (const y of [topBar, bottomBar]) k.lamp(0, y, fascia, 2 * join, arm, 'z', grilleBar);
  k.lamp(0, 1.194, fascia, 1.41, 0.031, 'z', grilleBar);
  if (near) {
    for (const y of [1.11, 1.27])
      for (let slot = -4; slot <= 4; slot++) k.lamp(slot * 0.11, y, fascia, 0.035, 0.043, 'z', shadow);
  }
  for (const s of [-1, 1]) {
    const at = (x: number, y: number) => [s * x, y, fascia - Math.max(0, x - 0.92) * 0.10];
    const lampPanel = (outline: [number, number][]) =>
      k.panel(outline.map(([x, y]) => at(x, y)), lens, [0, 1.15, front - 0.5]);
    const top = topBar + arm / 2, bottom = bottomBar - arm / 2;
    lampPanel([[join, top], [0.924, top], [0.912, top - arm], [join, top - arm]]);
    lampPanel([[0.924, top], [0.968, top - 0.034], [0.968, bottom + 0.030], [0.925, bottom],
      [0.912, bottom + arm], [0.912, top - arm]]);
    lampPanel([[join, bottom + arm], [0.912, bottom + arm], [0.925, bottom], [join, bottom]]);
    k.panel([at(0.968, top - 0.034), [s * (HALF + 0.004), 1.31, front - 0.059],
      [s * (HALF + 0.004), 1.07, front - 0.059], at(0.968, bottom + 0.030)], lens, [s * 0.7, 1.2, front - 0.3]);
    k.lamp(s * 0.79, 1.273, fascia, 0.13, 0.061, 'z', lens);
    k.lamp(s * 0.79, 1.194, fascia + 0.001, 0.17, 0.029, 'z', amber);
    k.lamp(s * 0.79, 1.12, fascia, 0.12, 0.048, 'z', lens);
    k.lamp(s * 0.76, 0.78, front + 0.001, 0.18, 0.065, 'z', dark);
    k.lamp(s * 0.76, 0.785, front + 0.002, 0.115, 0.028, 'z', trim === 'xl' ? shadow : lens);
    // Mirror arm and head, door handles and running board.
    // Door-mounted mirror: a short arm and a dark housing, so it reads as a mirror and not a block.
    k.box(s * 1.06, BELT + 0.1, 1.26, 0.1, 0.04, 0.08, plastic);
    k.box(s * 1.13, BELT + 0.19, 1.24, 0.17, 0.19, 0.19, plastic);
    if (crew) k.box(s * 1.0, sill - 0.12, (cabBack + 1.42) / 2, 0.16, 0.05, 1.42 - cabBack - 0.1, plastic);
    // Red lenses wrap onto the box sides and taper towards the step bumper.
    k.lamp(s * (HALF + INNER) / 2, 1.135, tailgate - 0.003, HALF - INNER - 0.01, 0.38, '-z', red);
    const sideX = s * (HALF + 0.003);
    k.panel([[sideX, 0.95, tailgate + 0.01], [sideX, 0.95, tailgate + 0.105],
      [sideX, 1.15, tailgate + 0.275], [sideX, 1.325, tailgate + 0.275],
      [sideX, 1.325, tailgate + 0.01]], red, [0, 1.1, tailgate]);
    if (near) k.lamp(sideX + s * 0.001, 1.17, tailgate + 0.123, 0.15, 0.042, 'x', shadow);
    if (!near) continue;
    // Door cuts: a front door to the B-pillar and a long rear door to the C-pillar.
    for (const z of crew ? [1.42, 0.25, cabBack + 0.11] : [1.42, cabBack + 0.12]) k.box(s * (HALF + 0.004), (sill + 0.04 + BELT) / 2, z, 0.008, BELT - sill - 0.08, 0.012, shadow);
    for (const z of crew ? [0.55, -0.55] : [cabBack + 0.31]) k.box(s * (HALF + 0.012), BELT - 0.12, z, 0.02, 0.04, 0.2, trim === 'xl' ? plastic : body);
    k.box(s * (HALF + 0.004), (sill + 0.04 + BED_TOP) / 2, bedFront - 0.006, 0.008, BED_TOP - sill - 0.08, 0.012, shadow);
  }
  // Rear step bumper, plate recess, and the frame and fuel tank that fill the underside.
  k.box(0, 0.62, -front + 0.07, 2 * HALF - 0.06, 0.22, 0.14, bright);
  k.lamp(0, 0.92, tailgate - 0.003, 0.34, 0.17, '-z', dark);
  if (near) {
    k.lamp(0, 1.30, tailgate - 0.003, 0.24, 0.052, '-z', dark);
    k.lamp(0, 1.82, cabBack - 0.006, 0.22, 0.043, '-z', red);
  }
  k.box(0, sill - 0.02, (frontAxle + rearAxle) / 2, 1.18, 0.20, frontAxle - rearAxle + 0.28, dark);
}

function kindOf(color: string) {
  return color === body ? 0 : color === lens ? 1 : color === red ? 2 : color === glass || color === wind ? 3 : color === amber ? 5 : 4;
}

function pickupFaces(near: boolean, trim: PickupTrim, shell: PickupBody) {
  const k = faceKit();
  const segments = near ? 12 : 6;
  const front = wheelOpening(shell.frontAxle, 0.48, shell.sill, segments);
  const rear = wheelOpening(shell.rearAxle + (shell.crew ? 0 : 0.035),
    shell.crew ? 0.49 : 0.53, shell.sill + 0.04, segments);
  frontBody(k, shell, front);
  cab(k, shell);
  bed(k, shell, rear);
  for (const s of [-1, 1])
    for (const z of [shell.frontAxle, shell.rearAxle]) wheel(k, (s * TRACK) / 2, z, s, near, trim);
  flare(k, trim, front);
  flare(k, trim, rear);
  details(k, near, trim, shell);
  return k.faces;
}

/**
 * Standalone calls build the 2027 body. Passing `alt` keeps the existing City mesh and its two
 * colourways until the traffic integration switches to separate XLT and XL instance batches.
 */
export function roadPickupGeometry({ near = false, paint = body, trim = 'xlt' as PickupTrim, alt = undefined as PickupTrim | undefined } = {}) {
  if (alt) return legacyRoadPickupGeometry({ near, paint, trim, alt });
  return packFaces(pickupFaces(near, trim, pickupBody(trim)), kindOf, paint);
}

/** Generic look-alike paints from the current range, for the Lab and the traffic palette. */
export const PICKUP_PAINTS: Record<string, { label: string; hex: string }> = {
  white: { label: 'Oxford-like white', hex: '#eceeed' },
  black: { label: 'Agate-like black', hex: '#1d1f22' },
  silver: { label: 'Iconic-like silver', hex: '#a9aeb2' },
  grey: { label: 'Carbonized-like grey', hex: '#4b4f54' },
  stone: { label: 'Stone grey', hex: '#7b766c' },
  blue: { label: 'Antimatter-like blue', hex: '#22304d' },
  red: { label: 'Rapid-like red', hex: '#8d1d22' },
};
