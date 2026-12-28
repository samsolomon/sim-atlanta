// 2026 Ford Transit 250 cargo, medium roof, 148 in wheelbase class. No badges or lettering.
// Sources and estimates in docs/road-work-van.md.
import type { V } from './face-kit';
import { BODY, DARK, GLASS, HEAD, METAL, TAIL, TRIM, mirror, suvGeometry, type SuvSpec } from './road-suv';
import type { CarPaint } from './car-parts';

export const WORK_VAN = { length: 5.982, width: 2.07, height: 2.57, wheelbase: 3.759 };
const half = WORK_VAN.length / 2;
const frontAxle = half - 1.02;

/** 2026 Ford order-guide names; hex estimated. */
export const WORK_VAN_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Oxford White', hex: '#eef0ee' },
  silver: { name: 'Ingot Silver Metallic', hex: '#b4bbc0' },
  grey: { name: 'Carbonized Gray Metallic', hex: '#5a5f64' },
  black: { name: 'Agate Black Metallic', hex: '#1f2126' },
  blue: { name: 'Blue Metallic', hex: '#1f4a86' },
  red: { name: 'Race Red', hex: '#b4232a' },
};

export const WORK_VAN_SPEC: SuvSpec = {
  length: WORK_VAN.length,
  axles: [frontAxle - WORK_VAN.wheelbase, frontAxle],
  tyreRadius: .356,
  tyreWidth: .235,
  rimRadius: .225,
  wheelX: .885,
  spokes: 8,
  rocker: .42,
  body: [
    [-half, 1.01, 1.25, 1.27], [-2.90, 1.035, 1.25, 1.27], [1.35, 1.035, 1.25, 1.27], [1.95, 1.035, 1.24, 1.30],
    [2.40, 1.015, 1.17, 1.24], [2.78, .975, 1.04, 1.09], [half, .86, .91, .96],
  ],
  cabin: [
    [-half, 1.0, .91, 2.50], [-2.88, 1.03, .945, 2.565], [-.9, 1.03, .945, WORK_VAN.height],
    [.75, 1.03, .945, WORK_VAN.height], [1.20, 1.02, .93, 2.49], [1.55, 1.01, .90, 2.30], [2.27, .975, .885, 1.33],
  ],
  // A cargo body: the whole flank is paint, and the door glass is a detail below.
  pillars: [[-half, 2.27, BODY]],
  screens: [[1.55, 2.27]],
  low: { body: [-half, -2.90, 1.35, 1.95, 2.78, half], cabin: [-half, -2.88, .75, 1.20, 1.55, 2.27] },
  details(kit, near, { side, body }) {
    const front = half + .004, rear = -half - .004;
    // Side point at road height y.
    const at = (z: number, y: number, s: number, out = .006): V => {
      const [, belt] = body(z);
      const roof = side(z, 1, s)[1];
      const p = side(z, (y - belt) / (roof - belt), s, out);
      return [p[0], y, z];
    };
    for (const s of [-1, 1]) {
      // Front door glass, raked along the windscreen pillar.
      // Split at the wall's own stations, so the pane follows its curve.
      const top = (z: number) => z <= 1.62 ? 1.98 : 1.98 - (z - 1.62) * 1.28;
      const run = [.98, 1.20, 1.55, 1.62, 2.12];
      for (let i = 1; i < run.length; i++)
        kit.panel([at(run[i - 1], 1.34, s, .012), at(run[i], 1.34, s, .012), at(run[i], top(run[i]), s, .012),
          at(run[i - 1], top(run[i - 1]), s, .012)], GLASS, [0, 1.6, run[i]]);
      // Grey side moulding between the arches and along the tail.
      const [w] = body(0);
      kit.lamp(s * (w + .005), .75, .09, 2.90, .17, 'x', TRIM);
      kit.lamp(s * (w + .005), .75, -2.62, .66, .17, 'x', TRIM);
      // Tall tail lamps on the rear corners.
      kit.panel([[s * .83, .95, rear], [s * .99, .95, rear], [s * .985, 1.60, rear], [s * .86, 1.60, rear]], TAIL,
        [s * .9, 1.2, 0]);
      // Swept headlamps, on the flat of the nose below where the hood starts.
      kit.panel([[s * .53, .81], [s * .82, .79], [s * .82, .905], [s * .53, .92]].map(([x, y]): V => [x, y, front]),
        HEAD, [s * .6, 1, 0]);
      // Big black door mirrors.
      mirror(kit, s * 1.02, 1.48, 1.92, { w: .20, h: .34, l: .14, colour: TRIM });
      if (!near) continue;
      // Sliding-door track, the door seams and handles.
      kit.lamp(s * (w + .005), 1.20, -1.70, 1.55, .03, 'x', METAL);
      for (const z of [-.95, .25, .90]) kit.lamp(s * (w + .006), 1.02, z, .016, .46, 'x', DARK);
      for (const z of [.12, .98]) kit.lamp(s * (w + .008), 1.14, z, .17, .035, 'x', TRIM);
    }
    // Black grille and bumper. The grille stays on the flat of the nose.
    kit.panel([[-.46, .93, front], [.46, .93, front], [.50, .80, front], [.34, .66, front], [-.34, .66, front],
      [-.50, .80, front]], DARK, [0, .8, 0]);
    kit.panel([[-.84, .66, front + .002], [.84, .66, front + .002], [.80, .42, front + .002], [-.80, .42, front + .002]],
      TRIM, [0, .5, 0]);
    // Rear bumper, door seam and high brake lamp.
    kit.box(0, .50, -half + .035, 1.90, .16, .12, TRIM);
    kit.lamp(0, 1.52, rear, .018, 1.80, '-z', DARK);
    kit.lamp(0, 2.44, rear - .002, .30, .06, '-z', TAIL);
    if (!near) return;
    kit.lamp(0, .86, front + .004, .72, .02, 'z', TRIM);
    for (const x of [-.11, .11]) kit.lamp(x, 1.30, rear - .002, .13, .035, '-z', TRIM);
  },
};

/** `near` is the close (High) form; the other is the Low form City traffic would draw. */
export function roadWorkVanGeometry({ near = true } = {}) {
  return suvGeometry(WORK_VAN_SPEC, { near });
}
