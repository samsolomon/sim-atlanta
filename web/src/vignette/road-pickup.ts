import { faceKit, packFaces, type FaceKit } from './face-kit';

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
    tyreRadius: crew ? 0.407 : 0.401,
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
const SILL = 0.58;
const ARCH = 0.47;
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
  shadow = '#3c4246';

/** Height of a wheel opening's edge above the ground at length z, or 0 outside it. */
function archTop(z: number, axle: number, tyreRadius: number) {
  const d = z - axle;
  return Math.abs(d) <= ARCH ? tyreRadius + Math.sqrt(ARCH * ARCH - d * d) : 0;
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

/** Station z values plus extra stations around an axle, so an arch reads round. */
function withArch(zs: number[], axle: number, segments: number) {
  const out = [...zs];
  for (let j = 0; j <= segments; j++) out.push(axle - ARCH * Math.cos((j * Math.PI) / segments));
  return out.sort((a, b) => a - b).filter((z, i, all) => i === 0 || z - all[i - 1] > 1e-4);
}

function frontBody(k: FaceKit, near: boolean, { cabBack, front, frontAxle, tyreRadius }: PickupBody) {
  // z, half width at the shoulder, top (hood, then belt), sill
  const rows = [
    [cabBack, HALF, BELT, SILL],
    [SCREEN_BASE - 0.06, HALF, BELT + 0.02, SILL],
    [SCREEN_BASE + 0.06, HALF, HOOD, SILL],
    [2.25, HALF, HOOD + 0.01, SILL + 0.02],
    [front - 0.11, HALF - 0.012, HOOD - 0.015, SILL + 0.04],
    [front - 0.021, HALF - 0.055, HOOD - 0.04, SILL + 0.06],
  ];
  const zs = withArch(rows.map((r) => r[0]), frontAxle, near ? 10 : 5);
  const rings = zs.map((z) => {
    const [, w, top, sill] = sample(rows, z);
    const low = Math.max(sill, archTop(z, frontAxle, tyreRadius));
    const dome = z > 1.3 ? 0.018 : 0.012;
    const half = [[0, low], [w * 0.97, low], [w, Math.min(top - 0.2, low + 0.1)], [w, top - 0.08], [w * 0.96, top - 0.02], [w * 0.4, top], [w * 0.25, top + dome], [0, top + dome]];
    return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
  });
  k.skin(rings, body);
  // Arch liners: dark bands just inside the front openings.
  const segs = near ? 10 : 5;
  for (const s of [-1, 1])
    for (let i = 0; i < segs; i++) {
      const at = (j: number, x: number) => [s * x, tyreRadius + ARCH * Math.sin((j * Math.PI) / segs), frontAxle - ARCH * Math.cos((j * Math.PI) / segs)];
      k.panel([at(i, HALF - 0.01), at(i + 1, HALF - 0.01), at(i + 1, HALF - 0.3), at(i, HALF - 0.3)], liner, [s * 0.7, tyreRadius, frontAxle]);
    }
}

/** Glass-to-roof greenhouse; side and rear glass sit just proud of it. */
function cab(k: FaceKit, { cabBack, roof, crew }: PickupBody) {
  // z, half width at the belt, half width at the roof edge, roof height
  const rows = [
    [cabBack, 0.965, 0.87, roof - 0.04],
    [cabBack + 0.05, 0.97, 0.87, roof],
    [0.78, 0.97, 0.87, roof],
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
  k.panel([top(SCREEN_BASE - 0.03, -0.94), top(SCREEN_BASE - 0.03, 0.94), top(0.82, 0.94), top(0.82, -0.94)], wind, [0, BELT, 0.7]);
  for (const s of [-1, 1]) {
    const lo = BELT + 0.035, hi = roof - 0.05;
    const doorBack = crew ? 0.30 : cabBack + 0.20;
    k.panel([side(1.31, lo, s), side(doorBack, lo, s), side(doorBack + 0.035, hi, s), side(0.83, hi, s)], glass, [0, 1.6, 0.8]);
    if (crew) {
      k.panel([side(0.23, lo, s), side(-0.65, lo, s), side(-0.78, lo + 0.13, s), side(-0.78, hi, s), side(0.23, hi, s)], glass, [0, 1.6, -0.3]);
    }
  }
  k.lamp(0, 1.66, cabBack - 0.004, 1.4, 0.4, '-z', glass);
}

function bed(k: FaceKit, near: boolean, { tailgate, bedFront, rearAxle, tyreRadius, floor }: PickupBody) {
  const inner = INNER;
  const zs = withArch([tailgate, bedFront], rearAxle, near ? 10 : 5);
  for (const s of [-1, 1]) {
    // Each wall is its own convex ring, so the open box needs no non-convex caps.
    k.skin(zs.map((z) => {
      const low = Math.max(SILL + 0.04, archTop(z, rearAxle, tyreRadius));
      return [[s * inner, low, z], [s * HALF, low, z], [s * HALF, BED_TOP, z], [s * inner, BED_TOP, z]];
    }), body);
    const segs = near ? 10 : 5;
    for (let i = 0; i < segs; i++) {
      const at = (j: number, x: number) => [s * x, tyreRadius + ARCH * Math.sin((j * Math.PI) / segs), rearAxle - ARCH * Math.cos((j * Math.PI) / segs)];
      k.panel([at(i, HALF - 0.01), at(i + 1, HALF - 0.01), at(i + 1, inner - 0.2), at(i, inner - 0.2)], liner, [s * 0.6, tyreRadius, rearAxle]);
    }
  }
  // Floor, front wall and tailgate, with a dark liner on the floor.
  k.box(0, floor - 0.03, (bedFront + tailgate) / 2, 2 * inner, 0.06, bedFront - tailgate - 0.10, liner);
  k.box(0, (floor + BED_TOP) / 2, bedFront - 0.025, 2 * inner, BED_TOP - floor, 0.05, body);
  k.box(0, (SILL + 0.06 + BED_TOP) / 2, tailgate + 0.025, 2 * inner, BED_TOP - SILL - 0.06, 0.05, body); // tailgate, between the walls
  // Wheelhouses inside the box.
  for (const s of [-1, 1]) k.box(s * (inner - 0.12), floor + 0.13, rearAxle, 0.24, 0.26, 2 * ARCH, liner);
}

/** Flare lips standing proud of each wheel opening, from sill to sill over the tyre: body colour, or
 * black plastic on the work trim. */
function flares(k: FaceKit, near: boolean, trim: PickupTrim, { frontAxle, rearAxle, tyreRadius }: PickupBody) {
  const lip = trim === 'xl' ? plastic : body;
  const a0 = Math.asin((SILL - tyreRadius) / ARCH), segs = near ? 10 : 5, out = 0.009;
  for (const axle of [frontAxle, rearAxle])
    for (const s of [-1, 1])
      for (let i = 0; i < segs; i++) {
        const ang = (j: number) => a0 + ((Math.PI - 2 * a0) * j) / segs;
        const p = (j: number, x: number, r: number) => [s * x, tyreRadius + r * Math.sin(ang(j)), axle - r * Math.cos(ang(j))];
        const hub = [s * (HALF - 0.3), tyreRadius, axle];
        k.panel([p(i, HALF + out, ARCH), p(i + 1, HALF + out, ARCH), p(i + 1, HALF + out, ARCH + FLARE), p(i, HALF + out, ARCH + FLARE)], lip, [0, tyreRadius, axle]);
        k.panel([p(i, HALF - 0.01, ARCH + FLARE), p(i + 1, HALF - 0.01, ARCH + FLARE), p(i + 1, HALF + out, ARCH + FLARE), p(i, HALF + out, ARCH + FLARE)], lip, hub);
        k.panel([p(i, HALF - 0.01, ARCH), p(i + 1, HALF - 0.01, ARCH), p(i + 1, HALF + out, ARCH), p(i, HALF + out, ARCH)], liner, [s * (HALF + 1), tyreRadius + 3, axle]);
        // Close the lip at the sill on both ends.
        for (const [j, next] of [[0, 1], [segs, segs - 1]] as const)
          if (i === 0) k.panel([p(j, HALF - 0.01, ARCH), p(j, HALF + out, ARCH), p(j, HALF + out, ARCH + FLARE), p(j, HALF - 0.01, ARCH + FLARE)], lip, p(next, HALF + out / 2, ARCH + FLARE / 2));
      }
}

function wheel(k: FaceKit, x: number, z: number, s: number, near: boolean, trim: PickupTrim, tyreRadius: number) {
  const r = tyreRadius,
    w = tyreRadius < 0.405 ? 0.265 : 0.275,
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
  k.round(x, r, z, 'x', [[-w / 2, r * 0.9], [-w * 0.38, r], [w * 0.38, r], [w / 2, r * 0.9]], tyre, 16);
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

function details(k: FaceKit, near: boolean, trim: PickupTrim, { crew, front, frontAxle, rearAxle, cabBack, tailgate, bedFront }: PickupBody) {
  const bright = trim === 'xl' ? plastic : chrome;
  const grilleBar = trim === 'xl' ? grilleXl : chrome;
  // The grille and lamps share a nearly vertical fascia, with the corners turning into the fenders.
  k.box(0, 0.78, front - 0.07, 2 * HALF - 0.04, 0.18, 0.14, bright);
  k.box(0, 0.59, front - 0.09, 2 * HALF - 0.12, 0.20, 0.10, plastic);
  k.box(0, 1.15, front - 0.037, 1.91, 0.55, 0.054, grilleDark);
  const fascia = front - 0.004;
  for (const y of [0.895, 1.405]) k.lamp(0, y, fascia, 1.89, 0.035, 'z', grilleBar);
  for (const y of [0.98, 1.18, 1.30]) {
    // Flat slats keep the traffic form within the existing budget. The XLT grille has brighter bars.
    k.lamp(0, y, fascia, 1.30, 0.037, 'z', grilleBar);
    if (near) for (let slot = -4; slot <= 4; slot++) {
      k.lamp(slot * 0.14, y - 0.041, fascia, 0.035, 0.043, 'z', trim === 'xl' ? grilleXl : shadow);
    }
  }
  for (const s of [-1, 1]) {
    const at = (x: number, y: number) => [s * x, y, fascia - Math.max(0, x - 0.92) * 0.10];
    const lampPanel = (outline: [number, number][]) =>
      k.panel(outline.map(([x, y]) => at(x, y)), lens, [0, 1.15, front - 0.5]);
    // Three joined surfaces and a short side return make the C read at oblique angles.
    lampPanel([[0.66, 1.385], [0.92, 1.385], [0.92, 1.351], [0.66, 1.351]]);
    lampPanel([[0.92, 1.385], [0.965, 1.35], [0.965, 1.04], [0.92, 1.071]]);
    lampPanel([[0.965, 1.04], [0.64, 1.01], [0.64, 1.048], [0.92, 1.071]]);
    k.panel([at(0.965, 1.35), [s * (HALF + 0.004), 1.32, front - 0.059], [s * (HALF + 0.004), 1.075, front - 0.059], at(0.965, 1.04)], lens, [s * 0.7, 1.2, front - 0.3]);
    k.lamp(s * 0.79, 1.28, fascia, 0.15, 0.078, 'z', lens);
    k.lamp(s * 0.79, 1.194, fascia + 0.001, 0.17, 0.029, 'z', amber);
    k.lamp(s * 0.79, 1.13, fascia, 0.13, 0.056, 'z', lens);
    k.lamp(s * 0.76, 0.78, front + 0.001, 0.18, 0.065, 'z', dark);
    k.lamp(s * 0.76, 0.785, front + 0.002, 0.115, 0.028, 'z', trim === 'xl' ? shadow : lens);
    // Mirror arm and head, door handles and running board.
    // Door-mounted mirror: a short arm and a dark housing, so it reads as a mirror and not a block.
    k.box(s * 1.06, BELT + 0.1, 1.26, 0.1, 0.04, 0.08, plastic);
    k.box(s * 1.13, BELT + 0.19, 1.24, 0.17, 0.19, 0.19, plastic);
    if (crew) k.box(s * 1.0, SILL - 0.12, (cabBack + 1.42) / 2, 0.16, 0.05, 1.42 - cabBack - 0.1, plastic);
    // Red lenses wrap onto the box sides and taper towards the step bumper.
    k.lamp(s * (HALF + INNER) / 2, 1.135, tailgate - 0.003, HALF - INNER - 0.01, 0.38, '-z', red);
    const sideX = s * (HALF + 0.003);
    k.panel([[sideX, 0.95, tailgate + 0.01], [sideX, 0.95, tailgate + 0.105],
      [sideX, 1.15, tailgate + 0.275], [sideX, 1.325, tailgate + 0.275],
      [sideX, 1.325, tailgate + 0.01]], red, [0, 1.1, tailgate]);
    if (near) k.lamp(sideX + s * 0.001, 1.17, tailgate + 0.123, 0.15, 0.042, 'x', shadow);
    if (!near) continue;
    // Door cuts: a front door to the B-pillar and a long rear door to the C-pillar.
    for (const z of crew ? [1.42, 0.25, cabBack + 0.11] : [1.42, cabBack + 0.12]) k.box(s * (HALF + 0.004), (SILL + 0.04 + BELT) / 2, z, 0.008, BELT - SILL - 0.08, 0.012, shadow);
    for (const z of crew ? [0.55, -0.55] : [cabBack + 0.31]) k.box(s * (HALF + 0.012), BELT - 0.12, z, 0.02, 0.04, 0.2, trim === 'xl' ? plastic : body);
    k.box(s * (HALF + 0.004), (SILL + 0.04 + BED_TOP) / 2, bedFront - 0.006, 0.008, BED_TOP - SILL - 0.08, 0.012, shadow);
  }
  // Rear step bumper, plate recess, and the frame and fuel tank that fill the underside.
  k.box(0, 0.62, -front + 0.07, 2 * HALF - 0.06, 0.22, 0.14, bright);
  k.lamp(0, 0.92, tailgate - 0.003, 0.34, 0.17, '-z', dark);
  if (near) {
    k.lamp(0, 1.30, tailgate - 0.003, 0.24, 0.052, '-z', dark);
    k.lamp(0, 1.82, cabBack - 0.006, 0.22, 0.043, '-z', red);
  }
  k.box(0, 0.56, (frontAxle + rearAxle) / 2, 1.18, 0.20, frontAxle - rearAxle + 0.28, dark);
}

function kindOf(color: string) {
  return color === body ? 0 : color === lens ? 1 : color === red ? 2 : color === glass || color === wind ? 3 : color === amber ? 5 : 4;
}

function pickupFaces(near: boolean, trim: PickupTrim, shell: PickupBody) {
  const k = faceKit();
  frontBody(k, near, shell);
  cab(k, shell);
  bed(k, near, shell);
  for (const s of [-1, 1])
    for (const z of [shell.frontAxle, shell.rearAxle]) wheel(k, (s * TRACK) / 2, z, s, near, trim, shell.tyreRadius);
  flares(k, near, trim, shell);
  details(k, near, trim, shell);
  return k.faces;
}

/**
 * Standalone calls build the specified body. With `alt`, both colourways use the SuperCrew shell
 * so existing instanced callers keep one footprint and one draw. Alternate attributes encode colour
 * and material only. A mixed fleet of both body lengths requires separate instance batches.
 */
export function roadPickupGeometry({ near = false, paint = body, trim = 'xlt' as PickupTrim, alt = undefined as PickupTrim | undefined } = {}) {
  const shell = pickupBody(alt ? 'xlt' : trim);
  return packFaces(pickupFaces(near, trim, shell), kindOf, paint, 0, alt ? pickupFaces(near, alt, shell) : undefined);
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
