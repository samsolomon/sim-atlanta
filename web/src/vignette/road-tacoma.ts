// Midsize pickup in the shape of the 2026 Toyota Tacoma TRD Sport, Double Cab, 5 ft bed, 4x4.
// Silhouette stage: one paint, glass, wheels, flares and the bed. No lamps, grille, badges or lettering yet.
// Sources, measurements and estimates: docs/road-tacoma.md.
import { BLACK, GLASS, PAINT, TRIM, carKit, line, mirror, packCar, strip, wheel, type P2 } from './car-parts';
import { archTrim, carShell, type Shell } from './car-body';

export const TACOMA = { length: 5.411, width: 1.980, height: 1.895, wheelbase: 3.350 };
const half = TACOMA.length / 2;
export const TACOMA_AXLES = [half - .945 - TACOMA.wheelbase, half - .945] as const;
const [REAR, FRONT] = TACOMA_AXLES;

const shell: Shell = {
  axles: TACOMA_AXLES, tyre: .401, arch: .500, rocker: .460, tub: .850, crown: 4, sill: TRIM,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.355, 1.355, .890, .950, .915, .62, .885],
    [-2.40, 1.355, 1.355, .912, .950, .955, .60, .930],
    [REAR, 1.345, 1.345, .920, .950, .968, .58, .945],
    [-1.00, 1.330, 1.330, .910, .935, .945, .55, .920],
    [-.88, 1.328, 1.320, .912, .940, .942, .53, .915],
    [0, 1.322, 1.315, .912, .940, .942, .52, .915],
    [.90, 1.335, 1.312, .912, .940, .942, .52, .915],
    [1.15, 1.385, 1.318, .908, .935, .945, .53, .920],
    [FRONT, 1.355, 1.270, .892, .930, .968, .56, .945],
    [2.30, 1.300, 1.212, .850, .900, .935, .57, .910],
    [half, 1.230, 1.155, .750, .870, .825, .58, .800],
  ],
  // An upright, blunt nose.
  nose: { face: [[.46, 2.580], [.56, 2.670], [.70, half], [.86, half - .012], [1.01, 2.665], [1.13, 2.630], [1.24, 2.540]], depth: .31, round: 2.4, trim: .60, rows: [.60, .72, .88, 1.06] },
  tail: { face: [[.46, -2.550], [.60, -2.695], [.72, -half], [.86, -2.695], [.90, -2.645], [1.10, -2.640], [1.36, -2.630]], depth: .17, round: 4.5, trim: .60, rows: [.60, .86, .90] },
  cabin: {
    screen: [[1.30, 1.37], [1.44, 1.16], [1.60, .93], [1.72, .75], [1.80, .60]],
    back: [[1.32, -.975], [1.60, -.950], [1.82, -.925]],
    screenDepth: .20, backDepth: .05, round: 3.2,
    roof: [[-.88, 1.815, 1.768, .672], [-.50, 1.842, 1.786, .680], [0, 1.848, 1.782, .678], [.32, 1.828, 1.752, .650], [.57, 1.778, 1.690, .590]],
    inset: .025, screenWidth: .91, backWidth: .77, backGlass: [.16, .86],
  },
  bed: { rail: .085, floor: .800, wall: -1.015, gate: -2.555, housing: .568 },
  cut: true,
  low: { body: [-.88, 1.15], roof: [0], rows: [.86], lean: { body: [1.15], roof: [0] } },
};

export function roadTacomaGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  // TRD Sport wears its flares in body colour.
  if (!lean) archTrim(kit, shell, shape, near ? .135 : .110, PAINT);
  for (const z of TACOMA_AXLES) for (const s of [-1, 1])
    wheel(kit, s * .839, z, { low: true, r: .401, w: .265, rim: .245, spokes: 6, hub: .040, tip: .046, far: '#6d7176' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.3, 0];
    const top: P2[] = [[-.76, 1.708], [0, 1.728], [.42, 1.692], [.62, 1.610], [1.02, 1.385]];
    const low: P2[] = [[-.76, 1.385], [0, 1.352], [.42, 1.350], [.62, 1.350], [1.02, 1.348]];
    const keep = (points: P2[]) => lean ? points.filter((_, i) => i !== 1 && i !== 3) : points;
    strip(kit, side, keep(top), keep(low), near ? BLACK : GLASS, 2, away);
    if (near) {
      strip(kit, side, [[-.735, 1.688], [-.065, 1.706]], [[-.735, 1.405], [-.040, 1.374]], GLASS, 3, away);
      strip(kit, side, [[.055, 1.706], [.405, 1.672], [.600, 1.588], [.945, 1.395]], [[.080, 1.374], [.405, 1.372], [.600, 1.372], [.945, 1.370]], GLASS, 3, away);
    } else line(kit, side, [[.010, 1.362], [-.005, 1.715]], .11, BLACK, 3, away);
    mirror(kit, s * .910, 1.405, .88, { w: .170, h: .190, l: .16, cap: BLACK });
    // The gap between cab and bed.
    line(kit, side, [[-.990, 1.335], [-.985, .93], [-.975, .560]], near ? .024 : .034, BLACK, 3, [0, .6, -.98]);
  }
  // The air dam hangs below the bumper.
  // Its corners draw back with the bumper's.
  if (!lean) kit.skin([[2.20, .850], [2.56, .560]].map(([z, w]) => [[-w, .335, z], [w, .335, z], [w, .490, z], [-w, .490, z]]), BLACK);
  // The roof's aerial fin, which takes the truck to its published height.
  if (near) kit.skin([[-.74, .018, .032], [-.56, .005, .006]].map(([z, w, h]) => [[-w, 1.818, z], [w, 1.818, z], [w * .4, 1.852 + h, z], [-w * .4, 1.852 + h, z]]), BLACK);
  return packCar(kit);
}
