// A 16 ft box truck (2025 Ford E-450 cutaway class) and a parcel step van (Freightliner MT45/MT55 with a
// P1000-class walk-in body). No badges or lettering. Sources and estimates in docs/road-trucks.md.
import { AMBER, BLACK as DARK, GLASS, HEAD, METAL, PAINT as BODY, TAIL, TRIM, carKit, packCar, wheel, type CarKit, type CarPaint } from './car-parts';
import type { V } from './face-kit';

export const BOX_TRUCK = { length: 7.48, width: 2.44, height: 3.20, wheelbase: 4.47 };
export const STEP_VAN = { length: 8.28, width: 2.43, height: 3.15, wheelbase: 4.52 };
/** Cab paint; the cargo box stays white. Ford's 2025 E-Series order-guide names; hex estimated. */
export const BOX_TRUCK_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Oxford White', hex: '#eef0ee' },
  silver: { name: 'Iconic Silver', hex: '#b4bbc0' },
  black: { name: 'Agate Black Metallic', hex: '#1f2126' },
  red: { name: 'Race Red', hex: '#b4232a' },
};
export const STEP_VAN_PAINTS: Record<string, CarPaint> = { white: { name: 'Fleet white', hex: '#eef0ee' } };

const BOX = '#e9ebe9';

/** One profile point: z, y, half width. */
type P = [number, number, number];

/** A convex side profile carried across the width: two sides and the strips between their points. */
function extrude(kit: CarKit, profile: P[], colour: (i: number) => string) {
  const inside: V = [0, profile.reduce((s, p) => s + p[1], 0) / profile.length,
    profile.reduce((s, p) => s + p[0], 0) / profile.length];
  for (const s of [-1, 1]) kit.panel(profile.map(([z, y, w]) => [s * w, y, z]), BODY, inside);
  profile.forEach(([z, y, w], i) => {
    const [z2, y2, w2] = profile[(i + 1) % profile.length];
    kit.panel([[-w, y, z], [w, y, z], [w2, y2, z2], [-w2, y2, z2]], colour(i), inside);
  });
}

/**
 * The shared wheel, steel-wheeled and closed on both faces, because an open truck frame shows the
 * inner one. A rear pair sits under the body, so it takes the Low form in both tiers.
 */
function truckWheel(kit: CarKit, x: number, z: number, r: number, w: number, dual = false) {
  wheel(dual ? { ...kit, near: false } : kit, x, z, { r, w, rim: r * .56, spokes: 5, hub: .06, tip: .05, open: true });
}

/** A flat half-octagon of shadow on a body side, round a wheel. */
function arch(kit: CarKit, x: number, z: number, y: number, r: number) {
  kit.panel(Array.from({ length: 5 }, (_, i): V => [x, y + r * Math.sin(i * Math.PI / 4), z + r * Math.cos(i * Math.PI / 4)]),
    DARK, [0, y, z]);
}

function boxTruckFaces(near: boolean) {
  const kit = carKit(near), half = BOX_TRUCK.length / 2;
  const boxFront = -half + 4.95, frontAxle = half - .95, rearAxle = frontAxle - BOX_TRUCK.wheelbase;
  const cabBack = boxFront + .08;

  // Cargo box, its aluminium frame and roll-up door.
  kit.box(0, 2.075, -half + 2.475, BOX_TRUCK.width, 2.25, 4.95, BOX);
  for (const s of [-1, 1]) {
    const x = s * 1.223;
    kit.lamp(x, 1.01, -half + 2.475, 4.95, .12, 'x', METAL);
    if (near) {
      kit.lamp(x, 3.16, -half + 2.475, 4.95, .08, 'x', METAL);
      for (const z of [-half + .06, boxFront - .08]) kit.lamp(x + s * .001, 2.075, z, .12, 2.25, 'x', METAL);
      kit.lamp(s * 1.14, 3.13, boxFront + .004, .10, .05, 'z', AMBER);
      kit.lamp(s * 1.14, 3.13, -half - .004, .10, .05, '-z', TAIL);
    }
    kit.lamp(s * 1.02, .82, -half + .01, .26, .14, '-z', TAIL);
    truckWheel(kit, s * .93, rearAxle, .39, .50, true);
  }
  kit.box(0, .86, -half + .06, 2.30, .18, .08, DARK); // lamp bar under the box floor
  if (near) {
    for (const s of [-1, 1]) kit.box(s * .60, .66, -half + .10, .08, .30, .08, TRIM); // bumper legs
    for (let y = 1.45; y < 3.0; y += .42) kit.lamp(0, y, -half - .003, 2.20, .015, '-z', METAL);
    for (const s of [-1, 1]) kit.lamp(s * 1.13, 2.02, -half - .004, .06, 2.0, '-z', METAL);
    kit.box(0, .50, -half + .10, 2.10, .12, .10, TRIM);
    for (const s of [-1, 1]) kit.box(s * .95, .62, rearAxle - .52, .52, .52, .03, DARK); // mud flaps
  }
  // Frame rails under the box.
  kit.box(0, .72, (cabBack - half + .3) / 2, .90, .30, cabBack + half - .3, DARK);

  // Cab: lower body to the belt, then the glasshouse.
  const screenBase = half - 1.02;
  extrude(kit, [[cabBack, .55, 1.01], [half - .16, .55, .98], [half - .06, 1.02, .90], [half - .18, 1.36, .88],
    [screenBase, 1.55, .99], [cabBack, 1.55, 1.01]], () => BODY);
  extrude(kit, [[cabBack, 1.55, 1.01], [screenBase, 1.55, .99], [half - 1.52, 2.24, .93], [half - 1.75, 2.34, .93],
    [cabBack, 2.34, .95]], i => i === 1 ? GLASS : BODY);
  for (const s of [-1, 1]) {
    const x = (z: number, y: number) => s * (1.014 - Math.max(0, y - 1.55) * .08 - Math.max(0, z - screenBase + .5) * .01);
    const door: [number, number][] = [[cabBack + .55, 1.60], [screenBase - .18, 1.60], [half - 1.58, 2.16], [cabBack + .55, 2.16]];
    kit.panel(door.map(([z, y]) => [x(z, y), y, z]), GLASS, [0, 1.9, cabBack + 1]);
    arch(kit, s * 1.012, frontAxle, .55, .47);
    truckWheel(kit, s * .93, frontAxle, .39, .26);
    // Tow mirrors on two arms into the door, behind the foot of the windscreen: the glass leans back.
    const mirrorZ = screenBase - .38;
    kit.box(s * 1.28, 1.80, mirrorZ, .14, .44, .12, TRIM);
    kit.box(s * 1.06, 1.98, mirrorZ, .32, .04, .04, TRIM);
    if (!near) continue;
    kit.box(s * 1.06, 1.62, mirrorZ, .32, .04, .04, TRIM);
    for (const z of [cabBack + .42, screenBase - .02]) kit.lamp(s * 1.016, 1.11, z, .016, .95, 'x', DARK);
    kit.lamp(s * 1.02, 1.42, cabBack + .58, .17, .05, 'x', DARK);
    kit.lamp(s * .32, 2.345, half - 1.9, .08, .05, 'z', AMBER); // cab roof marker
  }
  // Grille, lamps and bumper. The nose has a ridge at 1.02 m, so both fold over it: one flat
  // panel would be cut through there.
  const nose = (y: number) => half - .06 - (y < 1.02 ? (1.02 - y) / .47 * .10 : (y - 1.02) / .34 * .12);
  for (const [lo, hi] of [[.86, 1.02], [1.02, 1.24]] as const)
    kit.panel([[-.52, lo, nose(lo) + .010], [.52, lo, nose(lo) + .010], [.50, hi, nose(hi) + .010], [-.50, hi, nose(hi) + .010]], TRIM, [0, 1, 0]);
  if (near) for (const y of [.97, 1.08]) kit.lamp(0, y, nose(y) + .022, .96, .035, 'z', METAL);
  for (const s of [-1, 1]) for (const [lo, hi] of [[.92, 1.02], [1.02, 1.24]] as const)
    kit.panel([[s * .58, lo, nose(lo) + .014], [s * .86, lo, nose(lo) + .014], [s * .84, hi, nose(hi) + .014], [s * .58, hi, nose(hi) + .014]],
      HEAD, [s * .7, 1, 0]);
  kit.box(0, .68, half - .09, 2.02, .28, .18, METAL);
  return kit;
}

function stepVanFaces(near: boolean) {
  const kit = carKit(near), half = STEP_VAN.length / 2;
  const frontAxle = half - 1.12, rearAxle = frontAxle - STEP_VAN.wheelbase;
  const nose = half - 1.30; // where the walk-in body meets the nose

  // Walk-in body, its roof edge rounded by one chamfer.
  const ring = (z: number, top: number): V[] => [[-1.215, .72, z], [1.215, .72, z], [1.215, top - .14, z], [1.05, top, z],
    [-1.05, top, z], [-1.215, top - .14, z]];
  kit.skin([ring(-half + .10, 3.15), ring(nose - .22, 3.15), ring(nose, 3.02)], BODY);
  // Windscreen: two flat panes either side of a centre post.
  for (const s of [-1, 1]) {
    kit.panel([[s * .04, 1.86, nose + .006], [s * 1.08, 1.86, nose + .006], [s * 1.06, 2.74, nose + .006], [s * .04, 2.74, nose + .006]],
      GLASS, [0, 2.3, 0]);
  }
  // Short hood.
  extrude(kit, [[nose, .72, 1.10], [half - .14, .72, .96], [half - .10, 1.38, .92], [half - .30, 1.62, .90], [nose, 1.84, 1.10]],
    () => BODY);
  kit.panel([[-.52, .95, half - .112], [.52, .95, half - .112], [.52, 1.34, half - .084], [-.52, 1.34, half - .084]], METAL, [0, 1.1, 0]);
  for (const s of [-1, 1]) {
    kit.lamp(s * .76, 1.08, half - .095, .22, .16, 'z', HEAD);
    if (near) kit.lamp(s * .78, 1.34, half - .08, .14, .08, 'z', AMBER);
  }
  kit.box(0, .66, half - .10, 2.30, .26, .20, TRIM);
  kit.box(0, .66, -half + .08, 2.36, .20, .16, TRIM);

  for (const s of [-1, 1]) {
    const x = s * 1.221;
    // Sliding cab door with its window, just behind the front wheel.
    kit.lamp(x, 2.18, nose - .50, .62, .80, 'x', GLASS);
    kit.lamp(x, .97, rearAxle, 1.02, .50, 'x', DARK);
    // The hood is narrower than the walk-in body, so a fender carries the arch out to the body side.
    kit.box(s * 1.10, 1.01, (nose + frontAxle + .52) / 2, .23, .58, frontAxle + .52 - nose, BODY);
    arch(kit, s * 1.222, frontAxle, .72, .50);
    truckWheel(kit, s * 1.06, frontAxle, .42, .28);
    truckWheel(kit, s * .96, rearAxle, .42, .48, true);
    // Mirrors on the front corners.
    kit.box(s * 1.36, 2.20, nose + .16, .10, .48, .14, TRIM);
    // Each arm starts inside the body's front corner and ends inside the mirror.
    kit.box(s * 1.25, 2.42, nose + .045, .16, .04, .17, TRIM);
    if (!near) continue;
    kit.box(s * 1.25, 2.00, nose + .045, .16, .04, .17, TRIM);
    for (const z of [nose - .12, nose - .90]) kit.lamp(x + s * .001, 1.72, z, .018, 1.95, 'x', DARK);
    kit.lamp(x + s * .001, 1.55, (nose - 1.0 - half + .2) / 2, nose - 1.0 + half - .2, .06, 'x', METAL); // rub rail
    for (const z of [-half + .5, -1.0, nose - 1.1]) kit.lamp(x + s * .002, 3.04, z, .10, .05, 'x', AMBER);
  }
  // Rear roll-up door and tail lamps.
  const rear = -half + .096;
  for (const s of [-1, 1]) {
    kit.lamp(s * 1.04, 1.12, rear, .14, .34, '-z', TAIL);
    if (near) kit.lamp(s * .88, 1.95, rear, .03, 2.0, '-z', DARK);
  }
  if (near) {
    for (let y = 1.30; y < 2.9; y += .36) kit.lamp(0, y, rear - .002, 1.73, .014, '-z', DARK);
    kit.box(0, .45, 0, 1.1, .25, STEP_VAN.length - 1.6, DARK);
  }
  return kit;
}

/** `near` is the close (High) form; the other is the Low form City traffic would draw. */
export function roadBoxTruckGeometry({ near = true } = {}) {
  return packCar(boxTruckFaces(near));
}

export function roadStepVanGeometry({ near = true } = {}) {
  return packCar(stepVanFaces(near));
}
