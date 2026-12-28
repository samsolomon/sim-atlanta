// Small electric hatchback in the shape of the Rivian R3 as revealed (2024), not yet on sale.
// No badges or lettering. Sources, measurements and estimates: docs/road-electric-hatch.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { archTrim, carShell, shut, type Shell } from './car-body';

export const ELECTRIC_HATCH = { length: 4.240, width: 1.900, height: 1.540, wheelbase: 2.799 };
const half = ELECTRIC_HATCH.length / 2;
const FRONT = half - .71, REAR = FRONT - ELECTRIC_HATCH.wheelbase;

/** No colour list is published. The first is the reveal car's, read off photographs; the rest are assumed. */
export const ELECTRIC_HATCH_PAINTS: Record<string, CarPaint> = {
  sage: { name: 'Reveal car silver-green (estimate)', hex: '#a3aeac' },
  white: { name: 'White (assumed)', hex: '#dcdedb' },
  black: { name: 'Black (assumed)', hex: '#26282b' },
  grey: { name: 'Gray (assumed)', hex: '#777d80' },
  green: { name: 'Dark green (assumed)', hex: '#46524a' },
  red: { name: 'Canyon Red (assumed: an R1 color)', hex: '#8f2a1c' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .380, arch: .428, rocker: .245, crown: 5, sill: TRIM, tub: .84,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.085, 1.075, .850, .680, .905, .47, .890],
    [-1.85, 1.125, 1.112, .880, .680, .935, .45, .915],
    [REAR, 1.130, 1.118, .895, .670, .948, .44, .930],
    [-.30, 1.100, 1.088, .895, .660, .938, .43, .915],
    [.40, 1.080, 1.066, .895, .650, .938, .42, .915],
    [.95, 1.066, 1.038, .893, .645, .941, .42, .920],
    [FRONT, 1.048, 1.005, .885, .640, .948, .43, .930],
    [1.80, 1.000, .955, .868, .640, .930, .45, .915],
    [half, .925, .895, .845, .630, .900, .46, .885],
  ],
  nose: { face: [[.245, 2.055], [.33, 2.10], [.46, 2.104], [.595, 2.104], [.615, 2.065], [.72, 2.055], [.90, 2.045], [.95, 2.02], [1.00, 1.94]], depth: .19, round: 4, trim: .60, rows: [.33, .595, .62] },
  tail: { face: [[.245, -2.02], [.36, -2.085], [.50, -2.102], [.665, -2.100], [.69, -2.045], [.85, -2.050], [1.05, -2.030], [1.11, -1.98]], depth: .19, round: 3.4, trim: .67, rows: [.36, .665, .695] },
  cabin: {
    screen: [[1.035, 1.00], [1.20, .75], [1.40, .44], [1.475, .32], [1.51, .19]],
    back: [[1.09, -2.00], [1.20, -1.865], [1.35, -1.675], [1.47, -1.525]],
    screenDepth: .20, backDepth: .10, round: 3.4,
    roof: [[-1.45, 1.495, 1.452, .630], [-1.00, 1.525, 1.482, .660], [-.45, 1.540, 1.498, .675], [-.02, 1.532, 1.492, .675], [.14, 1.512, 1.472, .668]],
    inset: .020, screenWidth: .93, backWidth: .86, backGlass: [.05, .97],
  },
  low: { body: [-.30, .95], roof: [-1.00, -.20], lean: { body: [], roof: [-.20] } },
};

export function roadElectricHatchGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  archTrim(kit, shell, shape, .078);
  // Dark spokes over five pale pockets.
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .822, z, { r: .380, w: .245, rim: .272, spokes: 5, hub: .040, tip: .038, colour: '#2f3337', dish: '#a0a5a8', far: '#6d7276' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.2, -.3];
    const top: P2[] = near ? [[-1.13, 1.468], [-.70, 1.474], [-.05, 1.472], [.24, 1.452], [.76, 1.066]] : [[-1.13, 1.468], [-.20, 1.476], [.24, 1.452], [.76, 1.066]];
    const low: P2[] = near ? [[-1.415, 1.134], [-.70, 1.106], [-.05, 1.084], [.24, 1.076], [.76, 1.056]] : [[-1.415, 1.134], [-.20, 1.090], [.24, 1.076], [.76, 1.056]];
    strip(kit, side, top, low, near ? BLACK : GLASS, 1, away);
    if (near) {
      strip(kit, side, [[-1.115, 1.440], [-1.055, 1.442]], [[-1.365, 1.158], [-1.130, 1.150]], GLASS, 2, away);
      strip(kit, side, [[-.985, 1.444], [-.70, 1.448], [-.415, 1.450]], [[-1.045, 1.146], [-.70, 1.134], [-.385, 1.124]], GLASS, 2, away);
      strip(kit, side, [[-.295, 1.450], [-.05, 1.448], [.16, 1.432], [.65, 1.090]], [[-.245, 1.118], [-.05, 1.112], [.16, 1.104], [.65, 1.082]], GLASS, 2, away);
    } else for (const [z, z1, w] of [[-1.08, -1.00, .06], [-.31, -.355, .11]]) line(kit, side, [[z, 1.125], [z1, 1.445]], w, BLACK, 2, away);
    mirror(kit, s * .885, 1.130, .52, { w: .19, h: .13, l: .19 });
    if (near) {
      for (const z of [-.105, -1.035]) {
        const y = z < -.5 ? .940 : .915;
        strip(kit, side, [[z - .105, y + .019], [z + .105, y + .017]], [[z - .105, y - .019], [z + .105, y - .021]], BLACK, 1);
        strip(kit, side, [[z - .097, y + .012], [z + .097, y + .010]], [[z - .097, y - .012], [z + .097, y - .014]], '#ffffff', 2);
      }
      line(kit, side, [[FRONT - .47, .612], [FRONT - .385, .612]], .022, AMBER, 3);
    }
  }
  if (near) {
    shut(kit, shape, [[.745, 1.048], [.815, .945], [.835, .66], [.820, .43]]);
    shut(kit, shape, [[-.325, 1.085], [-.285, .93], [-.280, .66], [-.290, .43]]);
    shut(kit, shape, [[-1.180, 1.112], [-1.225, 1.00], [-1.228, .83]]);
    for (const s of [-1, 1]) line(kit, shape.side(s), [[.80, .940], [1.30, .932], [1.76, .918]], .012, undefined, 1, [0, .6, 1]);
  }

  const inside = [0, .7, 1.2], back = [0, .9, -1.2];
  // A light bar across the face, wrapped round the corner, behind two stadium-shaped lamps.
  strip(kit, shape.nose, [[-.60, .912], [0, .915], [.60, .912]], [[-.60, .845], [0, .845], [.60, .845]], HEAD, 1, inside);
  pair(kit, shape.nose, [[.60, .912], [.80, .910], [.87, .908], [.95, .905]], [[.60, .845], [.80, .845], [.87, .845], [.95, .848]], HEAD, 1, inside);
  const stadium = (x: number, w: number, y0: number, y1: number, colour: string, layer: number) => {
    const r = w * .9, xs = near ? [-1, -.7, 0, .7, 1] : [-1, -.5, .5, 1];
    const bulge = (k: number) => r * Math.sqrt(Math.max(0, 1 - k * k));
    pair(kit, shape.nose, xs.map(k => [x + k * w, y1 - r + bulge(k)] as const), xs.map(k => [x + k * w, y0 + r - bulge(k)] as const), colour, layer, inside);
  };
  stadium(.615, .072, .655, .940, HEAD, 2);
  stadium(.615, .050, .680, .915, BLACK, 3);
  if (near) for (const y of [.735, .798, .861]) pair(kit, shape.nose, [[.588, y + .018], [.642, y + .018]], [[.588, y - .018], [.642, y - .018]], '#5b6267', 4, inside);
  // Gloss black bumper over a plastic lower half with a wide slot.
  strip(kit, shape.nose, [[-.80, .590], [0, .592], [.80, .590]], [[-.80, .475], [0, .472], [.80, .475]], BLACK, 2, inside);
  if (near) pair(kit, shape.nose, [[.80, .590], [.90, .590], [1.00, .585]], [[.80, .475], [.90, .478], [1.00, .482]], BLACK, 2, inside);
  if (near) strip(kit, shape.nose, [[-.60, .415], [0, .418], [.60, .415]], [[-.66, .325], [0, .325], [.66, .325]], BLACK, 1, inside);
  if (near) {
    line(kit, shape.nose, [[-.62, .372], [0, .373], [.62, .372]], .014, '#6a6f74', 2, inside);
    strip(kit, shape.nose, [[-.016, .420], [.016, .420]], [[-.016, .335], [.016, .335]], '#b9772f', 3, inside);
  }

  // One red bar across the tailgate in a black frame, then a black bumper.
  strip(kit, shape.tail, [[-.70, 1.018], [0, 1.022], [.70, 1.018]], [[-.70, .878], [0, .876], [.70, .878]], BLACK, 1, back);
  strip(kit, shape.tail, [[-.675, 1.002], [0, 1.006], [.675, 1.002]], [[-.675, .896], [0, .894], [.675, .896]], TAIL, 2, back);
  strip(kit, shape.tail, [[-.78, .655], [0, .656], [.78, .655]], [[-.78, .525], [0, .522], [.78, .525]], BLACK, 2, back);
  if (near) {
    pair(kit, shape.tail, [[.78, .655], [.88, .655], [.99, .650]], [[.78, .525], [.88, .528], [.99, .535]], BLACK, 2, back);
    strip(kit, shape.tail, [[-.155, .640], [.155, .640]], [[-.155, .545], [.155, .545]], '#d5d6d2', 3, back);
    strip(kit, shape.tail, [[-.66, .455], [0, .458], [.66, .455]], [[-.56, .365], [0, .365], [.56, .365]], METAL, 1, back);
    strip(kit, shape.tail, [[-.62, .440], [0, .443], [.62, .440]], [[-.53, .378], [0, .378], [.53, .378]], BLACK, 2, back);
    pair(kit, shape.tail, [[.740, 1.050], [.752, 1.050]], [[.715, .700], [.727, .700]], SHADE, 1, back);
    line(kit, shape.back, [[-.06, 1.145], [.30, 1.165]], .022, BLACK, 2, back);
  }
  // Black roof spoiler, standing off the rear glass.
  const lip = (z: number, y: number, w: number) => [[-w, y - .036, z], [w, y - .036, z], [w * .97, y, z], [-w * .97, y, z]];
  kit.skin([lip(-1.610, 1.502, .585), lip(-1.36, 1.532, .600)], BLACK);
  return packCar(kit);
}
