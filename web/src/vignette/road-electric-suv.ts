// Boxy two-row electric SUV in the shape of the 2026 Rivian R2, 20-inch all-terrain wheels.
// No badges or lettering. Sources, measurements and estimates: docs/road-electric-suv.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, PAINT, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, strip, wheel, type CarPaint, type P2 } from './car-parts';
import type { V } from './face-kit';
import { archTrim, carShell, shut, type Shell } from './car-body';

export const ELECTRIC_SUV = { length: 4.722, width: 1.905, height: 1.700, wheelbase: 2.935 };
const half = ELECTRIC_SUV.length / 2;
const FRONT = half - .787, REAR = FRONT - ELECTRIC_SUV.wheelbase;

/** Rivian's 2026 names. Hex values are read off its paint chips and photos. The red is sold on the R1, not on this car. */
export const ELECTRIC_SUV_PAINTS: Record<string, CarPaint> = {
  silver: { name: 'Esker Silver', hex: '#b7bcba' },
  white: { name: 'Glacier White', hex: '#e2e3e1' },
  green: { name: 'Launch Green', hex: '#848c7a' },
  blue: { name: 'Catalina Cove', hex: '#2f5664' },
  forest: { name: 'Forest Green', hex: '#414c3f' },
  grey: { name: 'Half Moon Grey', hex: '#7d7e7c' },
  borealis: { name: 'Borealis', hex: '#40384d' },
  black: { name: 'Midnight', hex: '#232226' },
  red: { name: 'Canyon Red (assumed: an R1 color)', hex: '#8f2a1c' },
};

const mid = (a: number, b: number, t: number) => a + (b - a) * t;
const SKID = '#a0a5a9';
/** The black roof, a little lifted so its crown and edges still read from above. */
const ROOF = '#3c4147';

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .4065, arch: .455, rocker: .285, crown: 5, sill: TRIM, tub: .85,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.190, 1.180, .855, 1.040, .905, .500, .895],
    [-2.05, 1.200, 1.190, .874, 1.040, .938, .490, .928],
    [REAR, 1.200, 1.190, .880, 1.035, .950, .480, .945],
    [-.30, 1.195, 1.185, .876, 1.025, .946, .475, .934],
    [.50, 1.190, 1.178, .873, 1.015, .946, .475, .934],
    [1.05, 1.180, 1.160, .870, 1.000, .947, .475, .936],
    [FRONT, 1.148, 1.118, .864, .980, .948, .480, .943],
    [2.05, 1.098, 1.066, .850, .950, .932, .490, .925],
    [half, 1.050, 1.022, .835, .930, .905, .500, .895],
  ],
  nose: { face: [[.285, 2.290], [.36, 2.335], [.47, 2.361], [.650, 2.361], [.665, 2.318], [.80, 2.330], [.95, 2.330], [1.00, 2.316], [1.05, 2.250]], depth: .235, round: 3.3, trim: .65, rows: [.36, .65, .665] },
  tail: { face: [[.285, -2.230], [.40, -2.325], [.55, -2.361], [.735, -2.361], [.750, -2.318], [.90, -2.335], [1.10, -2.335], [1.19, -2.310]], depth: .22, round: 3.4, trim: .735, rows: [.40, .735, .75] },
  cabin: {
    screen: [[1.16, 1.10], [1.35, .81], [1.50, .58], [1.60, .42], [1.67, .28]],
    back: [[1.18, -2.275], [1.32, -2.235], [1.50, -2.170], [1.64, -2.095]],
    screenDepth: .20, backDepth: .13, round: 3.4,
    roof: [[-2.02, 1.640, 1.600, .700], [-1.60, 1.680, 1.638, .716], [-.90, 1.697, 1.656, .724], [-.20, 1.700, 1.658, .724], [.24, 1.684, 1.640, .712]],
    inset: .018, screenWidth: .93, backWidth: .88, backGlass: [.04, 1],
    side: BLACK, pillar: BLACK, backPillar: BLACK, roofColour: ROOF,
  },
  low: { body: [-.30, 1.05], roof: [-.90, -.20], rows: [.665], lean: { body: [], roof: [-.20] } },
};

/** City's lamps follow its straight-cut corners. */
const city: Shell = { ...shell, cut: true };

export function roadElectricSuvGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, kit.lean ? city : shell);
  const { near, lean } = kit;
  archTrim(kit, shell, shape, .070);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1]) {
    const w = { r: .4065, w: .255, rim: .275 }, x = s * .822;
    wheel(kit, x, z, { ...w, spokes: 5, hub: .055, tip: .036, colour: '#3a3e42', far: '#8d9296', low: lean });
    // Machined pads between the spokes, the all-terrain wheel's face.
    if (near) for (let k = 0; k < 5; k++) {
      const a = (k + .5) * 2 * Math.PI / 5, d = w.w / 2 - .004;
      const at = (r: number, side: number): V => [x + s * d, w.r + r * Math.cos(a) - side * Math.sin(a), z + r * Math.sin(a) + side * Math.cos(a)];
      kit.panel([at(.150, -.052), at(.150, .052), at(.264, .078), at(.264, -.078)], '#c3c8cb', [x - s, w.r, z]);
    }
  }

  for (const s of [-1, 1]) {
    const side = shape.side(s), away: V = [0, 1.2, -.3];
    // The cabin is black all round. Glass and the one painted pillar are laid on it.
    strip(kit, side, [[-.055, 1.578], [.12, 1.578], [.215, 1.566], [.670, 1.232]], [[-.030, 1.212], [.12, 1.210], [.215, 1.209], [.670, 1.206]], GLASS, 1, away);
    strip(kit, side, [[-.955, 1.584], [-.335, 1.582]], [[-.985, 1.216], [-.310, 1.213]], GLASS, 1, away);
    strip(kit, side, [[-1.86, 1.572], [-1.325, 1.582]], [[-2.000, 1.222], [-1.405, 1.218]], GLASS, 1, away);
    strip(kit, side, [[-1.290, 1.600], [-.985, 1.600]], [[-1.375, 1.188], [-1.010, 1.186]], PAINT, 1, away);
    mirror(kit, s * .880, 1.255, .70, { w: .20, h: .15, l: .17 });
    // City's sides run down to the rocker in paint, so the dark sill is laid on.
    if (lean) strip(kit, side, [[REAR + .50, .475], [FRONT - .50, .475]], [[REAR + .50, .292], [FRONT - .50, .292]], TRIM, 1);
    if (near) {
      for (const [z0, z1, y] of [[-.065, .145, 1.012], [-1.005, -.795, 1.026]]) {
        strip(kit, side, [[z0, y + .022], [z1, y + .022]], [[z0, y - .022], [z1, y - .022]], SHADE, 1);
        strip(kit, side, [[z0 + .008, y + .014], [z1 - .008, y + .014]], [[z0 + .008, y - .014], [z1 - .008, y - .014]], PAINT, 2);
      }
      // Marker on the arch lip behind the front wheel.
      line(kit, side, [[FRONT - .500, .655], [FRONT - .415, .655]], .024, AMBER, 3);
    }
  }
  if (near) {
    shut(kit, shape, [[.965, 1.150], [.985, .98], [.975, .70], [.955, .48]]);
    shut(kit, shape, [[-.145, 1.178], [-.140, 1.00], [-.138, .70], [-.140, .48]]);
    shut(kit, shape, [[-1.120, 1.182], [-1.140, 1.02], [-1.142, .905]]);
    // The hood's cut line runs along the shoulder to the lamp.
    for (const s of [-1, 1]) line(kit, shape.side(s), [[.985, 1.092], [FRONT, 1.060], [2.02, 1.020]], .012, undefined, 1, [0, .6, 1]);
  }

  const inside: V = [0, .7, 1.3], back: V = [0, .9, -1.3];
  const nose = (a: P2[], b: P2[], colour: string, layer: number) => strip(kit, shape.nose, a, b, colour, layer, inside);
  const noses = (a: P2[], b: P2[], colour: string, layer: number) => pair(kit, shape.nose, a, b, colour, layer, inside);
  /** Carry a band from the flat of an end round its corner and `along` metres down the side. It breaks exactly where the corner meets the side. */
  const wrap = (end: 'nose' | 'tail', from: number, along: number, y0: number, y1: number, colour: string, layer: number) => {
    const edge = (y: number): P2[] => {
      const x = shape.width(end === 'nose' ? 2.095 - .28 * Math.max(0, y - .95) : -2.115 + .278 * Math.max(0, y - 1.10), y);
      return [from, ...(near ? [mid(from, x, .5), mid(from, x, .8)] : [x * (lean ? .8 : .93)]), x, x + along].map(u => [u, y] as const);
    };
    pair(kit, shape[end], edge(y1), edge(y0), colour, layer, end === 'nose' ? inside : back);
  };
  // One light bar let into a dark slot, carried round both corners, behind two upright stadium lamps.
  if (!lean) nose([[-.62, 1.010], [0, 1.014], [.62, 1.010]], [[-.62, .926], [0, .927], [.62, .926]], BLACK, 1);
  nose([[-.62, .996], [0, 1.000], [.62, .996]], [[-.62, .940], [0, .941], [.62, .940]], HEAD, 2);
  wrap('nose', .62, .115, .930, 1.000, HEAD, 2);
  const stadium = (x: number, w: number, y0: number, y1: number, colour: string, layer: number) => {
    const xs = near && layer !== 3 ? [-1, -.8, -.4, .4, .8, 1] : lean ? [-1, 1] : [-1, -.5, .5, 1], bulge = (k: number) => lean ? w * .8 : w * Math.sqrt(Math.max(0, 1 - k * k));
    noses(xs.map(k => [x + k * w, y1 - w + bulge(k)] as const), xs.map(k => [x + k * w, y0 + w - bulge(k)] as const), colour, layer);
  };
  if (near) stadium(.600, .093, .717, 1.045, BLACK, 3);
  stadium(.600, .082, .728, 1.034, HEAD, near ? 4 : 3);
  stadium(.600, .056, .754, 1.008, BLACK, near ? 5 : 4);
  if (near) for (const y of [.805, .881, .957]) noses([[.568, y + .022], [.632, y + .022]], [[.568, y - .022], [.632, y - .022]], '#69727a', 6);
  // Gloss black bumper, then a metal skid plate with a slotted intake.
  if (near) nose([[-.80, .636], [0, .638], [.80, .636]], [[-.80, .480], [0, .478], [.80, .480]], BLACK, 1);
  if (near) noses([[.80, .636], [.895, .636]], [[.80, .480], [.895, .482]], BLACK, 1);
  if (!lean) {
    nose([[-.62, .466], [0, .468], [.62, .466]], [[-.50, .335], [0, .332], [.50, .335]], SKID, 1);
    nose([[-.44, .438], [0, .440], [.44, .438]], [[-.40, .362], [0, .360], [.40, .362]], BLACK, 2);
  }
  if (near) {
    noses([[.44, .530], [.58, .530]], [[.44, .492], [.58, .492]], METAL, 2);
  }

  const tail = (a: P2[], b: P2[], colour: string, layer: number) => strip(kit, shape.tail, a, b, colour, layer, back);
  const tails = (a: P2[], b: P2[], colour: string, layer: number) => pair(kit, shape.tail, a, b, colour, layer, back);
  // One red bar the full width of the tail, in a black frame, deeper where it turns the corners.
  if (!lean) tail([[-.70, 1.150], [0, 1.152], [.70, 1.150]], [[-.70, 1.058], [0, 1.056], [.70, 1.058]], BLACK, 1);
  tail([[-.70, 1.128], [0, 1.130], [.70, 1.128]], [[-.70, 1.078], [0, 1.077], [.70, 1.078]], TAIL, 2);
  wrap('tail', .70, .170, 1.064, 1.144, TAIL, 2);
  if (near) tail([[-.80, .718], [0, .720], [.80, .718]], [[-.80, .560], [0, .558], [.80, .560]], BLACK, 1);
  if (near) {
    tails([[.80, .718], [.885, .718]], [[.80, .560], [.885, .562]], BLACK, 1);
    tail([[-.155, .690], [.155, .690]], [[-.155, .592], [.155, .592]], '#d5d6d2', 2);
    tails([[.70, .542], [.87, .540]], [[.70, .518], [.87, .518]], TAIL, 1);
    tails([[.772, 1.040], [.784, 1.040]], [[.752, .760], [.764, .760]], SHADE, 1);
  }
  if (!lean) tail([[-.62, .468], [0, .470], [.62, .468]], [[-.54, .372], [0, .372], [.54, .372]], SKID, 1);
  // Black spoiler over the drop-down rear glass.
  const lip = (z: number, y: number, w: number): V[] => [[-w, y - .040, z], [w, y - .040, z], [w * .97, y, z], [-w * .97, y, z]];
  if (!lean) kit.skin([lip(-2.190, 1.612, .625), lip(-1.96, 1.598, .645)], BLACK);
  return packCar(kit);
}
