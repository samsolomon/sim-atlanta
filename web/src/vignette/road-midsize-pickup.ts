// Midsize pickup in the shape of the 2026 Toyota Tacoma SR5 Double Cab, 5 ft bed. No badges or lettering.
// Sources, measurements and estimates: docs/road-midsize-pickup.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, PAINT, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, ribs, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { archTrim, carShell, shut, type Shell } from './car-body';

export const MIDSIZE_PICKUP = { length: 5.410, width: 1.953, height: 1.877, wheelbase: 3.350 };
const half = MIDSIZE_PICKUP.length / 2;
const FRONT = half - .940, REAR = FRONT - MIDSIZE_PICKUP.wheelbase;

/** Toyota's 2026 Tacoma colours. Hex values are estimates for City's grade. */
export const MIDSIZE_PICKUP_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Ice Cap', hex: '#e0e1df' },
  silver: { name: 'Celestial Silver Metallic', hex: '#a9adaf' },
  grey: { name: 'Underground', hex: '#54585b' },
  black: { name: 'Black', hex: '#232427' },
  mud: { name: 'Mudbath', hex: '#8a7b66' },
  bronze: { name: 'Bronze Oxide', hex: '#6f5a45' },
  blue: { name: 'Heritage Blue', hex: '#6d8ea3' },
  red: { name: 'Supersonic Red', hex: '#a3242b' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .387, arch: .520, rocker: .440, tub: .850, crown: 4, sill: TRIM,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.365, 1.365, .905, .950, .930, .60, .900],
    [-2.30, 1.365, 1.365, .925, .930, .962, .56, .930],
    [REAR, 1.365, 1.365, .930, .920, .976, .55, .950],
    [-1.00, 1.362, 1.362, .925, .925, .950, .54, .920],
    [-.88, 1.345, 1.335, .920, .930, .945, .53, .915],
    [0, 1.335, 1.325, .920, .930, .945, .52, .915],
    [.80, 1.345, 1.325, .920, .930, .945, .52, .915],
    [1.20, 1.385, 1.325, .915, .920, .952, .53, .925],
    [FRONT, 1.350, 1.270, .900, .910, .976, .55, .950],
    [2.25, 1.305, 1.215, .880, .880, .965, .56, .935],
    [half, 1.225, 1.150, .820, .850, .900, .57, .870],
  ],
  nose: { face: [[.44, 2.615], [.56, 2.690], [.70, half - .008], [.83, 2.694], [.90, 2.665], [1.05, 2.650], [1.16, 2.610], [1.24, 2.520]], depth: .31, round: 3.0, trim: .57, rows: [.57, .70, .84, 1.05] },
  tail: { face: [[.44, -2.500], [.56, -2.690], [.70, .008 - half], [.84, -2.694], [.90, -2.645], [1.10, -2.640], [1.37, -2.620]], depth: .17, round: 4.5, trim: .57, rows: [.57, .84, .90] },
  cabin: {
    screen: [[1.30, 1.42], [1.42, 1.17], [1.60, .87], [1.74, .63], [1.82, .47]],
    back: [[1.32, -.950], [1.60, -.940], [1.80, -.930]],
    screenDepth: .20, backDepth: .05, round: 3.0,
    roof: [[-.88, 1.822, 1.775, .700], [-.50, 1.856, 1.800, .715], [0, 1.866, 1.805, .720], [.30, 1.848, 1.785, .715], [.53, 1.800, 1.735, .700]],
    inset: .020, screenWidth: .91, backWidth: .76, backGlass: [.16, .86],
  },
  bed: { rail: .085, floor: .975, wall: -1.015, gate: -2.560 },
  cut: true,
  low: { body: [-.88, 1.20], roof: [0], rows: [.84], lean: { body: [1.20], roof: [0] } },
};

export function roadMidsizePickupGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  // Painted flares stand proud of the wings, edged with a shaded line.
  if (!lean) archTrim(kit, shell, shape, near ? .105 : .060, near ? PAINT : SHADE);
  if (near) for (const s of [-1, 1]) for (const z of [REAR, FRONT])
    line(kit, shape.side(s), Array.from({ length: 11 }, (_, i): P2 => { const a = i * 18 * Math.PI / 180; return [z - .628 * Math.cos(a), .387 + .628 * Math.sin(a) + .02]; }), .012, SHADE, 3, [0, .5, z]);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .833, z, { low: true, r: .387, w: .245, rim: .235, spokes: 6, hub: .034, tip: .052, far: '#8d9295' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.3, 0];
    const top: P2[] = [[-.73, 1.735], [0, 1.752], [.40, 1.715], [.60, 1.628], [.99, 1.385]];
    const low: P2[] = [[-.78, 1.362], [0, 1.352], [.40, 1.352], [.60, 1.352], [.99, 1.350]];
    const keep = (points: P2[]) => lean ? points.filter((_, i) => i !== 1 && i !== 3) : points;
    strip(kit, side, keep(top), keep(low), near ? BLACK : GLASS, 2, away);
    if (near) {
      strip(kit, side, [[-.700, 1.708], [-.045, 1.722]], [[-.745, 1.386], [-.020, 1.376]], GLASS, 3, away);
      strip(kit, side, [[.070, 1.722], [.385, 1.690], [.585, 1.602], [.910, 1.398]], [[.100, 1.376], [.385, 1.375], [.585, 1.375], [.910, 1.372]], GLASS, 3, away);
    } else line(kit, side, [[.040, 1.365], [.015, 1.735]], .10, BLACK, 3, away);
    mirror(kit, s * .915, 1.425, .84, { w: .200, h: .190, l: .15, cap: near ? PAINT : BLACK });
    if (near) {
      for (const z of [-.66, .20]) {
        line(kit, side, [[z - .125, 1.188], [z + .125, 1.188]], .050, SHADE, 1);
        line(kit, side, [[z - .115, 1.196], [z + .115, 1.196]], .022, METAL, 2);
      }
      // The doors' lower recess.
      line(kit, side, [[-.82, .70], [-.68, .805], [.70, .805], [.90, .66]], .016, SHADE, 1, [0, .5, 0]);
      strip(kit, side, [[FRONT + .605, .87], [FRONT + .640, .66]], [[FRONT + .635, .88], [FRONT + .668, .67]], BLACK, 3);
    }
    // The dark gap between cab and bed.
    line(kit, side, [[-.985, 1.350], [-.975, .93], [-.955, .545]], near ? .024 : .034, BLACK, 1, [0, .6, -.98]);
  }
  if (near) {
    shut(kit, shape, [[.035, 1.340], [.045, .93], [.045, .53]]);
    shut(kit, shape, [[1.055, 1.330], [1.070, .93], [1.020, .53]]);
    shut(kit, shape, [[-.800, 1.350], [-.790, 1.05], [-.740, .92], [-.735, .54]]);
    // Hood bulge.
    pair(kit, shape.hood, [[.50, 1.30], [.53, 1.80], [.54, 2.34]], [[.512, 1.30], [.542, 1.80], [.552, 2.34]], SHADE, 1);
    line(kit, shape.hood, [[-.815, 1.32], [-.80, 1.80], [-.74, 2.28]], .012);
    line(kit, shape.hood, [[.815, 1.32], [.80, 1.80], [.74, 2.28]], .012);
  }

  const inside = [0, .8, 1.6], back = [0, 1.0, -1.7];
  // Grille: wide at the top, set between the lamps.
  strip(kit, shape.nose, [[-.60, 1.115], [0, 1.120], [.60, 1.115]], [[-.50, .875], [0, .870], [.50, .875]], BLACK, 2, inside);
  if (near) {
    ribs(kit, shape.nose, [-.535, .885], [.535, 1.105], 3, 'x', .020, TRIM, 3, inside);
    strip(kit, shape.nose, [[-.63, 1.145], [0, 1.150], [.63, 1.145]], [[-.61, 1.120], [0, 1.126], [.61, 1.120]], SHADE, 1, inside);
  }
  const lens = near ? 3 : 4;
  pair(kit, shape.nose, [[.655, 1.120], [.78, 1.135], [.90, 1.140]], [[.665, .985], [.78, .990], [.90, 1.030]], BLACK, 2, inside);
  pair(kit, shape.nose, [[.670, 1.106], [.78, 1.120], [.84, 1.124]], [[.675, 1.040], [.78, 1.050], [.84, 1.056]], HEAD, lens, inside);
  if (near) {
    pair(kit, shape.nose, [[.855, 1.118], [.895, 1.120]], [[.855, 1.060], [.895, 1.064]], AMBER, 3, inside);
    pair(kit, shape.nose, [[.68, .965], [.765, .970]], [[.70, .850], [.750, .850]], BLACK, 2, inside);
  }
  // Lower opening, its corners spreading down into the bumper.
  if (!lean) strip(kit, shape.nose, [[-.47, .825], [0, .825], [.47, .825]], [[-.69, .585], [0, .585], [.69, .585]], BLACK, 2, inside);
  if (near) {
    strip(kit, shape.nose, [[-.50, .735], [0, .735], [.50, .735]], [[-.56, .665], [0, .665], [.56, .665]], TRIM, 3, inside);
    strip(kit, shape.nose, [[-.155, .775], [.155, .775]], [[-.155, .680], [.155, .680]], '#d5d6d2', 4, inside);
  }

  // Tail: upright lamps at the corners, the tailgate between them, a stepped bumper below.
  const outer = near ? .930 : .880;
  pair(kit, shape.tail, [[.795, 1.270], [outer, 1.270]], [[.795, .940], [outer, .940]], BLACK, 1, back);
  pair(kit, shape.tail, [[.805, 1.255], [outer - .01, 1.255]], [[.805, .985], [outer - .01, .985]], TAIL, near ? 2 : 4, back);
  if (near) {
    for (const s of [-1, 1]) strip(kit, shape.side(s), [[-2.58, 1.255], [-2.505, 1.250], [-2.47, 1.230]], [[-2.58, .985], [-2.560, .985], [-2.555, .985]], TAIL, 2, [0, 1, -1]);
    pair(kit, shape.tail, [[.815, 1.095], [.915, 1.095]], [[.815, 1.045], [.915, 1.045]], '#e2dfd8', 3, back);
    for (const s of [-1, 1]) line(kit, shape.tail, [[s * .775, 1.345], [s * .775, .905]], .012, SHADE, 1, back);
    strip(kit, shape.tail, [[-.13, 1.285], [.13, 1.285]], [[-.13, 1.205], [.13, 1.205]], BLACK, 2, back);
    strip(kit, shape.tail, [[-.155, .795], [.155, .795]], [[-.155, .700], [.155, .700]], '#d5d6d2', 3, back);
  }
  if (!lean) {
    strip(kit, shape.tail, [[-.70, .878], [0, .878], [.70, .878]], [[-.70, .845], [0, .845], [.70, .845]], BLACK, 1, back);
    strip(kit, shape.tail, [[-.30, .840], [.30, .840]], [[-.24, .640], [.24, .640]], BLACK, 2, back);
  }
  if (near) {
    // High brake lamp over the rear window, and the aerial fin.
    line(kit, shape.back, [[-.12, 1.765], [.12, 1.765]], .022, TAIL, 2, [0, 1.4, 0]);
    kit.skin([[-.72, .016, .030], [-.56, .005, .006]].map(([z, w, h]) => [[-w, 1.830, z], [w, 1.830, z], [w * .4, 1.845 + h, z], [-w * .4, 1.845 + h, z]]), PAINT);
  }
  return packCar(kit);
}
