// Compact crossover in the shape of the 2026 Toyota RAV4 XLE Premium. No badges or lettering.
// Sources, measurements and estimates: docs/road-compact-crossover.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { archTrim, carShell, shut, type Shell } from './car-body';

export const COMPACT_CROSSOVER = { length: 4.597, width: 1.854, height: 1.699, wheelbase: 2.690 };
const half = COMPACT_CROSSOVER.length / 2;
const FRONT = half - .930, REAR = FRONT - COMPACT_CROSSOVER.wheelbase;

/** This trim's wheels are gloss black in the photos. A little lighter than the tyre, so the spokes still show. */
const WHEEL = '#62676d';

/** Toyota's 2026 RAV4 colours. Hex values are estimates for City's grade. */
export const COMPACT_CROSSOVER_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Ice Cap', hex: '#e0e1df' },
  pearl: { name: 'Wind Chill Pearl', hex: '#dcdad2' },
  black: { name: 'Midnight Black Metallic', hex: '#25272a' },
  meteor: { name: 'Meteor Shower', hex: '#85888a' },
  storm: { name: 'Storm Cloud', hex: '#5d666d' },
  green: { name: 'Everest', hex: '#56645a' },
  brown: { name: 'Brown Sugar Metallic', hex: '#7d6a58' },
  red: { name: 'Ruby Flare Pearl', hex: '#8c1f28' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .369, arch: .425, rocker: .270, crown: 5, sill: TRIM,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.060, 1.045, .790, .860, .835, .56, .800],
    [-2.02, 1.205, 1.190, .855, .920, .905, .53, .875],
    [-1.60, 1.225, 1.205, .872, .950, .925, .49, .900],
    [-1.00, 1.212, 1.192, .878, .930, .920, .46, .885],
    [-.30, 1.198, 1.178, .878, .920, .917, .44, .878],
    [.40, 1.188, 1.168, .878, .920, .917, .43, .878],
    [.90, 1.215, 1.156, .876, .910, .922, .43, .888],
    [1.36, 1.180, 1.112, .870, .900, .926, .46, .902],
    [1.75, 1.110, 1.058, .850, .870, .918, .48, .898],
    [2.05, 1.048, 1.015, .825, .840, .892, .49, .872],
    [half, .975, .955, .785, .790, .855, .50, .840],
  ],
  nose: { face: [[.25, 2.19], [.34, 2.265], [.46, 2.295], [.60, half], [.80, 2.290], [.92, 2.275], [1.01, 2.205]], depth: .38, round: 3.0, trim: .42, rows: [.34, .42, .60, .80] },
  tail: { face: [[.27, -2.15], [.40, -2.255], [.56, -half], [.66, -2.268], [.85, -2.262], [1.00, -2.250], [1.13, -2.165]], depth: .30, round: 3.4, trim: .62, rows: [.40, .62, .67] },
  cabin: {
    screen: [[1.10, 1.28], [1.22, .97], [1.40, .64], [1.56, .31], [1.630, .12]],
    back: [[1.12, -2.165], [1.20, -2.135], [1.40, -2.025], [1.56, -1.920]],
    screenDepth: .20, backDepth: .13, round: 2.8,
    roof: [[-1.86, 1.630, 1.585, .610], [-1.40, 1.682, 1.630, .640], [-.80, 1.699, 1.643, .655], [-.20, 1.690, 1.632, .655], [-.03, 1.672, 1.612, .650], [.13, 1.634, 1.572, .640]],
    inset: .020, screenWidth: .90, backWidth: .84, backGlass: [.06, .96], backPillar: BLACK,
  },
  low: { body: [-.30, .90], roof: [-1.40, -.35], lean: { body: [.90], roof: [-.35] } },
};

export function roadCompactCrossoverGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  if (!lean) archTrim(kit, shell, shape, .100);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .800, z, { r: .369, w: .235, rim: .245, spokes: 10, hub: .020, tip: .030, colour: WHEEL, far: WHEEL });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.2, -.2];
    // Doors' glass in one band, then a paint-coloured pillar and a separate wedge behind it.
    const top: P2[] = [[-1.06, 1.600], [-.32, 1.590], [.08, 1.520], [.33, 1.395], [.76, 1.196]];
    const low: P2[] = [[-1.15, 1.226], [-.30, 1.202], [.08, 1.196], [.33, 1.190], [.76, 1.180]];
    const keep = (points: P2[]) => lean ? points.filter((_, i) => i !== 1 && i !== 3) : points;
    const glass = near ? BLACK : GLASS;
    strip(kit, side, keep(top), keep(low), glass, 2, away);
    strip(kit, side, [[-1.63, 1.285], [-1.40, 1.545], [-1.15, 1.592]], [[-1.60, 1.262], [-1.42, 1.248], [-1.24, 1.240]], glass, 2, away);
    if (near) {
      strip(kit, side, [[-.865, 1.580], [-.300, 1.570]], [[-.890, 1.240], [-.250, 1.222]], GLASS, 3, away);
      strip(kit, side, [[-1.050, 1.578], [-.900, 1.580]], [[-1.118, 1.246], [-.925, 1.241]], GLASS, 3, away);
      strip(kit, side, [[-.165, 1.550], [.08, 1.498], [.33, 1.373], [.68, 1.212]], [[-.115, 1.219], [.08, 1.214], [.33, 1.208], [.68, 1.198]], GLASS, 3, away);
      strip(kit, side, [[-1.590, 1.295], [-1.385, 1.522], [-1.165, 1.568]], [[-1.570, 1.280], [-1.410, 1.268], [-1.250, 1.260]], GLASS, 3, away);
    } else line(kit, side, [[-.25, 1.215], [-.21, 1.560]], .085, BLACK, 3, away);
    mirror(kit, s * .872, 1.215, .60, { w: .185, h: .150, l: .17, cap: BLACK });
    // Cladding climbs toward the rear wheel, as the door's lower edge does.
    if (!lean) strip(kit, side, [[REAR + .46, .560], [-.20, .490], [FRONT - .46, .465]], [[REAR + .46, .440], [-.20, .425], [FRONT - .46, .425]], TRIM, 1, [0, .5, 0]);
    if (near) {
      for (const z of [-.98, .07]) {
        line(kit, side, [[z - .135, 1.012], [z + .135, 1.004]], .044, SHADE, 1);
        line(kit, side, [[z - .125, 1.024], [z + .125, 1.016]], .018, METAL, 2);
      }
      strip(kit, side, [[FRONT + .455, .75], [FRONT + .505, .62]], [[FRONT + .480, .76], [FRONT + .530, .63]], AMBER, 3);
    }
  }
  if (near) {
    shut(kit, shape, [[-.215, 1.170], [-.195, .925], [-.195, .44]]);
    shut(kit, shape, [[.905, 1.145], [.895, .91], [.895, .43]]);
    shut(kit, shape, [[-1.215, 1.195], [-1.185, .95], [-1.02, .78]]);
    // Two ridges run down the hood.
    pair(kit, shape.hood, [[.42, 1.00], [.50, 1.50], [.50, 2.02]], [[.445, 1.00], [.525, 1.50], [.525, 2.02]], SHADE, 1);
    line(kit, shape.hood, [[-.78, 1.02], [-.785, 1.50], [-.72, 1.95]], .012);
    line(kit, shape.hood, [[.78, 1.02], [.785, 1.50], [.72, 1.95]], .012);
  }

  const inside = [0, .7, 1.2], back = [0, .9, -1.2];
  // A black slot joins the lamps under the flat hood edge.
  strip(kit, shape.nose, [[-.60, .885], [0, .880], [.60, .885]], [[-.60, .815], [0, .820], [.60, .815]], BLACK, 2, inside);
  // C-shaped lamps: a blade along the top, a dark lens, and a brighter blade below that runs inward.
  const lamp = (a: P2[], b: P2[], colour: string, layer: number) => pair(kit, shape.nose, a, b, colour, layer, inside);
  const lens = near ? 3 : 4;
  lamp([[.53, .985], [.66, .994], [.79, .999], [.92, 1.000]], [[.55, .835], [.66, .850], [.79, .872], [.92, .895]], BLACK, 2);
  lamp([[.54, .980], [.66, .990], [.79, .996], [.91, .998]], [[.56, .955], [.66, .961], [.79, .967], [.91, .970]], HEAD, lens);
  lamp([[.56, .868], [.66, .884], [.79, .906], [.91, .930]], [[.565, .838], [.66, .853], [.79, .875], [.91, .900]], HEAD, lens);
  // Body-coloured mesh: rows of dark slots cut in the paint.
  if (near) {
    for (const [i, y] of [.752, .700, .648, .596].entries()) for (let k = 0; k < 6 - i % 2; k++) {
      const x = (k - (5 - i % 2) / 2) * .178, w = .062;
      strip(kit, shape.nose, [[x - w, y], [x, y + .017], [x + w, y]], [[x - w, y - .002], [x, y - .017], [x + w, y - .002]], BLACK, 2, inside);
    }
  } else if (!lean) for (const y of [.735, .620]) strip(kit, shape.nose, [[-.50, y + .024], [0, y + .024], [.50, y + .024]], [[-.50, y - .024], [0, y - .024], [.50, y - .024]], BLACK, 2, inside);
  // Corner pockets with the fog lamps, and the wide lower intake.
  pair(kit, shape.nose, near ? [[.70, .765], [.84, .790]] : [[.70, .765], [.81, .775]], near ? [[.76, .530], [.87, .520]] : [[.735, .540], [.825, .530]], BLACK, 2, inside);
  if (near) pair(kit, shape.nose, [[.775, .675], [.835, .680]], [[.785, .620], [.840, .620]], '#d8d8d0', 3, inside);
  // City's front is already dark below the bumper line.
  if (!lean) strip(kit, shape.nose, [[-.48, .485], [0, .490], [.48, .485]], [[-.60, .345], [0, .345], [.60, .345]], BLACK, 2, inside);
  if (near) strip(kit, shape.nose, [[-.62, .325], [0, .325], [.62, .325]], [[-.60, .275], [0, .275], [.60, .275]], '#7e858a', 2, inside);

  // Tail: a black band the width of the car with a red blade at each end, wrapping on to the side.
  const end = near ? .90 : .865;
  const upper: P2[] = [[-end, 1.082], [-.50, 1.122], [0, 1.126], [.50, 1.122], [end, 1.082]], lower: P2[] = [[-end, .985], [-.50, .975], [0, .975], [.50, .975], [end, .985]];
  const ends = (points: P2[]) => lean ? points.filter((_, i) => i % 2 === 0) : points;
  strip(kit, shape.tail, ends(upper), ends(lower), BLACK, 1, back);
  pair(kit, shape.tail, [[.38, 1.052], [.70, 1.066], [end, 1.070]], [[.38, 1.012], [.70, 1.006], [end, 1.000]], TAIL, near ? 2 : 4, back);
  if (near) for (const s of [-1, 1]) strip(kit, shape.side(s), [[-2.165, 1.060], [-2.02, 1.085], [-1.90, 1.075]], [[-2.165, .990], [-2.02, .985], [-1.865, 1.055]], TAIL, 2, [0, .9, -1]);
  if (!lean) strip(kit, shape.tail, [[-.24, .955], [.24, .955]], [[-.22, .790], [.22, .790]], SHADE, 1, back);
  if (near) {
    strip(kit, shape.tail, [[-.155, .940], [.155, .940]], [[-.155, .845], [.155, .845]], '#d5d6d2', 2, back);
    pair(kit, shape.tail, [[.40, .590], [.66, .605]], [[.40, .565], [.66, .580]], TAIL, 2, back);
    strip(kit, shape.tail, [[-.62, .430], [0, .430], [.62, .430]], [[-.60, .345], [0, .345], [.60, .345]], '#7e858a', 2, back);
    for (const s of [-1, 1]) line(kit, shape.tail, [[s * .70, .97], [s * .69, .80], [s * .64, .66]], .012, SHADE, 1, back);
    line(kit, shape.back, [[.02, 1.235], [.34, 1.250]], .022, METAL, 2, back);
  }
  const lip = (z: number, y: number, w: number) => [[-w, y - .035, z], [w, y - .035, z], [w * .96, y, z], [-w * .96, y, z]];
  kit.skin([lip(-2.060, 1.600, .59), lip(-1.78, 1.655, .58)], BLACK);
  // Black rails along the roof's edges.
  if (near) for (const s of [-1, 1]) {
    const bar = (z: number, y: number) => [[s * .585, y - .030, z], [s * .620, y - .030, z], [s * .615, y + .012, z], [s * .590, y + .012, z]];
    kit.skin([bar(-1.45, 1.665), bar(-.95, 1.706), bar(-.30, 1.704), bar(-.02, 1.668)], BLACK);
  }
  return packCar(kit);
}
