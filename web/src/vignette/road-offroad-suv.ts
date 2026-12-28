// Four-door off-roader in the shape of the 2026 Jeep Wrangler Sport S. No badges or lettering.
// Sources, measurements and estimates: docs/road-offroad-suv.md.
// The flat wings, open wheels and outside spare don't fit the shared shell, so this body is its own.
import { AMBER, BLACK, GLASS, HEAD, METAL, PAINT, SHADE, TAIL, TRIM, TYRE, carKit, line, mirror, packCar, pair, strip, wheel, type CarPaint, type P2, type Surface } from './car-parts';
import type { V } from './face-kit';

export const OFFROAD_SUV = { length: 4.785, width: 1.877, height: 1.868, wheelbase: 3.008 };
const half = OFFROAD_SUV.length / 2;
const FRONT = half - .742, REAR = FRONT - OFFROAD_SUV.wheelbase;

/** Jeep's 2026 Wrangler colours. Hex values are estimates. */
export const OFFROAD_SUV_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Bright White', hex: '#dfe1df' },
  black: { name: 'Black', hex: '#26282b' },
  granite: { name: 'Granite Crystal', hex: '#5b5d5e' },
  anvil: { name: 'Anvil', hex: '#6f7c84' },
  olive: { name: '’41', hex: '#5c6049' },
  blue: { name: 'Fathom Blue', hex: '#48545f' },
  red: { name: 'Firecracker Red', hex: '#9c2422' },
};

/** The black hardtop. */
const TOP = '#383c40';
const BELT = 1.26, FLARE = OFFROAD_SUV.width / 2;
/** Half width of the body: upright to the belt, leaning in above it, and narrowing along the hood. */
const width = (z: number, y: number) => y > BELT && z < .86 ? .775 - (y - BELT) * .20 : z < .80 ? .775 : .775 - .165 * Math.min(1, (z - .80) / 1.12);
const side = (s: number): Surface => (z, y, o) => [s * (width(z, y) + o), y, z];
const front: Surface = (x, y, o) => [x, y, 1.965 - .04 * Math.max(0, (y - .76) / .38) + o];
const gate: Surface = (x, y, o) => [x, y, -1.930 - o];
/** Windscreen and rear window: across -1 to 1, then 0 to 1 up the glass. */
const screen: Surface = (a, b, o) => [a * (.766 - .097 * b), 1.300 + .490 * b, .860 - .385 * b + o];
const rear: Surface = (a, b, o) => [a * (.775 - .108 * b), BELT + .54 * b, -1.930 + .130 * b - o];

/** Outer top edge of each wing, front to back along the car. The body panel is cut to the same line. */
const WINGS: Record<'rear' | 'front', P2[]> = {
  rear: [[-1.865, .760], [-1.690, 1.035], [-1.510, 1.090], [-1.130, 1.075], [-.720, .585]],
  front: [[.925, .585], [1.300, 1.065], [1.880, 1.085], [2.060, 1.035], [2.075, .945]],
};

export function roadOffroadSuvGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), inside: V = [0, .9, 0];
  const { near, lean } = kit;
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .799, z, { r: .400, w: .245, rim: .236, spokes: 5, hub: .034, tip: .050, colour: '#74797d', dish: '#1f2225', far: '#5d6266', open: true });
  const wings = lean ? { rear: WINGS.rear.filter((_, i) => i !== 2), front: WINGS.front.slice(0, 4) } : WINGS;

  for (const s of [-1, 1]) {
    const on = side(s), away: V = [0, 1.2, -.4];
    // Tub and doors below the belt, cut along the wings. Ahead of the doors the panel is the hood's side.
    const low: P2[] = [[-1.930, .700], ...wings.rear, [-.700, .560], [.905, .560], ...wings.front.slice(0, 3), [1.925, 1.085]];
    const top: P2[] = low.map(([z]) => [z, z <= .80 ? BELT : 1.300 - .155 * (z - .80) / 1.125]);
    strip(kit, on, low, top, PAINT, 0, away, `tub${s}`);
    // Door uppers in body colour, the hardtop's quarter in black.
    strip(kit, on, [[-1.930, BELT], [-.985, BELT]], [[-1.800, 1.800], [-.985, 1.800]], TOP, 0, away);
    strip(kit, on, [[-.985, BELT], [.80, BELT], [.862, 1.300]], [[-.985, 1.800], [.470, 1.790], [.475, 1.790]], PAINT, 0, away);
    for (const [a, b, c, d, t] of [[-1.800, -1.055, -1.755, -1.055, 1.745], [-.880, -.275, -.860, -.275, 1.730], [-.085, .570, -.085, .395, 1.715]]) {
      if (near) strip(kit, on, [[a - .022, 1.305], [b + .022, 1.300]], [[c - .022, t + .022], [d + .022, t + .020]], BLACK, 1, away);
      strip(kit, on, [[a, 1.330], [b, 1.322]], [[c, t], [d, t]], GLASS, near ? 2 : 1, away);
    }
    mirror(kit, s * .770, 1.370, .640, { w: .205, h: .215, l: .135, colour: TRIM });
    // Wings: a flat shelf from the body out over the tyre, with a deep outer lip.
    for (const [path, axle] of [[wings.rear, REAR], [wings.front, FRONT]] as const) {
      const lip = path.map(([z, y]): V[] => {
        const l = Math.hypot(axle - z, .40 - y), dz = (axle - z) / l, dy = (.40 - y) / l, w = width(z, y) - .02;
        return [[s * w, y + .012, z], [s * (FLARE - .018), y + .006, z], [s * FLARE, y + dy * .085, z + dz * .085], [s * w, y + dy * .075, z + dz * .075]];
      });
      if (lean) for (let i = 1; i < lip.length; i++) for (const k of [0, 1])
        kit.panel([lip[i - 1][k], lip[i][k], lip[i][k + 1], lip[i - 1][k + 1]], TRIM, [s * .7, .45, axle]);
      else kit.skin(lip, TRIM);
    }
    // Marker and running lamp on the front of the wing.
    const nose: Surface = (x, y, o) => [s * x, y, 2.074 + o];
    kit.panel([[s * .60, 1.045, 2.060], [s * .92, 1.040, 2.060], [s * .92, .945, 2.074], [s * .60, .945, 2.074]], TRIM, [s * .7, .9, 1.7]);
    strip(kit, nose, [[.655, 1.022], [.915, 1.018]], [[.655, .958], [.915, .955]], near ? HEAD : AMBER, 1, inside);
    if (near) {
      strip(kit, nose, [[.790, 1.018], [.915, 1.016]], [[.790, .962], [.915, .960]], AMBER, 2, inside);
      line(kit, (z, y, o) => [s * (FLARE + o), y, z], [[1.955, .985], [2.055, .965]], .055, AMBER, 1, [0, .9, 1.6]);
      for (const [z, y] of [[-.655, 1.150], [.095, 1.135]]) {
        line(kit, on, [[z - .115, y], [z + .115, y]], .050, SHADE, 1);
        line(kit, on, [[z - .115, y + .006], [z + .115, y + .006]], .024, BLACK, 2);
      }
      // Outside hinges, and the shut lines they hang on.
      for (const z of [-.215, .765]) for (const y of [1.120, .730]) {
        strip(kit, on, [[z - .070, y + .040], [z + .055, y + .034]], [[z - .070, y - .040], [z + .055, y - .034]], SHADE, 1);
        strip(kit, on, [[z - .062, y + .032], [z + .048, y + .026]], [[z - .062, y - .026], [z + .048, y - .022]], PAINT, 2);
      }
      line(kit, on, [[-.170, 1.780], [-.170, 1.27], [-.170, .700], [-.200, .600]], .013);
      line(kit, on, [[.835, 1.290], [.835, .700], [.800, .600]], .013);
      line(kit, on, [[-.985, 1.255], [-.985, 1.060]], .013);
      line(kit, on, [[-1.925, BELT], [-.985, BELT]], .013, BLACK);
      strip(kit, on, [[1.150, 1.095], [1.230, 1.115]], [[1.085, 1.005], [1.150, .990]], BLACK, 1);
      line(kit, on, [[1.840, 1.155], [1.905, 1.140]], .060, BLACK, 2);
      line(kit, on, [[-.690, .575], [.900, .575]], .040, BLACK, 1);
    }
  }

  // Hood: a raised centre between rolled edges, dropping to the grille.
  const ribs = lean ? [.850, 1.925] : [.850, 1.400, 1.830, 1.925];
  const hood = (z: number): V[] => {
    const t = (z - .80) / 1.125, w = width(z, 1), edge = 1.300 - .155 * t, drop = z > 1.9 ? .030 : 0;
    const all: V[] = [[-w, edge, z], [-w * .86, edge + .045 - drop, z], [-w * .46, edge + .062 - drop, z], [0, edge + .072 - drop, z], [w * .46, edge + .062 - drop, z], [w * .86, edge + .045 - drop, z], [w, edge, z]];
    return near ? all : all.filter((_, i) => i !== 2 && i !== 4);
  };
  const hoods = ribs.map(hood);
  for (let i = 1; i < hoods.length; i++) for (let k = 1; k < hoods[i].length; k++)
    kit.panel([hoods[i - 1][k - 1], hoods[i][k - 1], hoods[i][k], hoods[i - 1][k]], PAINT, [0, .7, 1.4], 'hood');
  // Grille: seven upright slots between round lamps.
  const crown = hood(1.925), face: V = [0, .9, 1.4];
  kit.panel([front(-.610, .740, 0), front(.610, .740, 0), ...[...crown].reverse()], PAINT, face);
  const slots = lean ? [] : [-3, -2, -1, 0, 1, 2, 3];
  for (const k of slots) strip(kit, front, [[k * .096 - .033, 1.075], [k * .096 + .033, 1.075]], [[k * .096 - .033, .800], [k * .096 + .033, .800]], BLACK, 1, face);
  if (lean) for (const k of [-2, -.67, .67, 2]) strip(kit, front, [[k * .125 - .055, 1.075], [k * .125 + .055, 1.075]], [[k * .125 - .055, .800], [k * .125 + .055, .800]], BLACK, 1, face);
  const disc = (x: number, y: number, r: number, n: number, colour: string, layer: number) =>
    kit.panel(Array.from({ length: n }, (_, i) => front(x + r * Math.cos((i + .5) * 2 * Math.PI / n), y + r * Math.sin((i + .5) * 2 * Math.PI / n), layer * kit.layer)), colour, face);
  for (const s of [-1, 1]) {
    if (near) disc(s * .468, .985, .108, 14, BLACK, 1);
    disc(s * .468, .985, near ? .092 : .100, near ? 14 : lean ? 6 : 8, HEAD, 2);
    if (near) disc(s * .468, .985, .040, 8, '#aab0b3', 3);
  }

  // Windscreen, upright in its painted frame.
  strip(kit, screen, [[-1, 0], [1, 0]], [[-1, 1], [1, 1]], PAINT, 0, [0, 1.3, -.5]);
  strip(kit, screen, [[-.90, .10], [.90, .10]], [[-.90, .93], [.90, .93]], GLASS, 1, [0, 1.3, -.5]);
  if (near) {
    strip(kit, screen, [[-.92, .02], [.92, .02]], [[-.92, .10], [.92, .10]], BLACK, 1, [0, 1.3, -.5]);
    for (const x of [-.52, .10]) line(kit, screen, [[x, .075], [x + .48, .125]], .030, BLACK, 2, [0, 1.3, -.5]);
  }
  // Black hardtop.
  const roof = (z: number, y: number, w: number): V[] => near ? [[-w, y - .075, z], [-w * .97, y - .022, z], [-w * .84, y, z], [w * .84, y, z], [w * .97, y - .022, z], [w, y - .075, z]] : [[-w, y - .072, z], [-w * .90, y, z], [w * .90, y, z], [w, y - .072, z]];
  kit.skin([roof(-1.825, 1.852, .680), ...(lean ? [] : [roof(-.80, 1.868, .684)]), roof(.485, 1.838, .668)], TOP);
  if (near) for (const z of [-.985, -.170]) kit.panel([[-.57, 1.872, z - .008], [.57, 1.872, z - .008], [.57, 1.872, z + .008], [-.57, 1.872, z + .008]], BLACK, [0, 1, z]);

  // Tailgate, rear window and the spare on its carrier.
  const back: V = [0, 1.0, -1.2];
  strip(kit, gate, [[-.775, .700], [.775, .700]], [[-.775, BELT], [.775, BELT]], PAINT, 0, back);
  strip(kit, rear, [[-1, 0], [1, 0]], [[-1, 1], [1, 1]], TOP, 0, back);
  strip(kit, rear, [[-.86, .06], [.86, .06]], [[-.86, .90], [.86, .90]], GLASS, 1, back);
  const n = near ? 16 : lean ? 8 : 10, hub: V = [-.045, 1.140, 0];
  const ring = (r: number, z: number, m = n): V[] => Array.from({ length: m }, (_, i) => [hub[0] + r * Math.sin((i + .5) * 2 * Math.PI / m), hub[1] + r * Math.cos((i + .5) * 2 * Math.PI / m), z]);
  const [z0, z1] = [lean ? -1.935 : -2.120, -half + .012], [a, b] = [ring(.392, z0), ring(.392, z1)], mid: V = [hub[0], hub[1], (z0 + z1) / 2];
  for (let i = 0; i < n; i++) kit.panel([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], TYRE, mid, 'spare');
  kit.panel(b, TYRE, mid);
  if (!lean) kit.panel(a, TYRE, mid);
  kit.panel(ring(.236, z1 - .010, near ? 16 : lean ? 6 : 8), near ? '#1f2225' : '#5d6266', mid);
  if (near) {
    for (let k = 0; k < 5; k++) {
      const t = k * 2 * Math.PI / 5, at = (r: number, w: number): V => [hub[0] + r * Math.sin(t) + w * Math.cos(t), hub[1] + r * Math.cos(t) - w * Math.sin(t), z1 - .016];
      kit.panel([at(.04, -.034), at(.228, -.050), at(.228, .050), at(.04, .034)], '#74797d', mid);
    }
    kit.panel(ring(.060, z1 - .020, 8), BLACK, mid);
    for (const y of [1.120, .860]) line(kit, gate, [[.44, y], [.74, y]], .070, SHADE, 1, back);
    for (const y of [1.122, .862]) line(kit, gate, [[.45, y], [.73, y]], .048, PAINT, 2, back);
    line(kit, gate, [[-.60, 1.250], [-.60, .800]], .013, SHADE, 1, back);
    strip(kit, rear, [[-.16, .16], [.05, .16]], [[-.16, .22], [.05, .22]], TAIL, 2, back);
  }
  if (!lean) kit.box(hub[0], 1.110, -2.025, .26, .28, .200, BLACK);
  for (const s of [-1, 1]) {
    // Square lamps stand off the corners.
    if (lean) strip(kit, gate, [[s * .640, 1.095], [s * .775, 1.095]], [[s * .640, .875], [s * .775, .875]], TAIL, 1, back);
    else kit.box(s * .735, .985, -1.945, .165, .215, .110, near ? BLACK : TAIL);
    if (near) {
      const lamp: Surface = (x, y, o) => [s * x, y, -2.000 - o];
      strip(kit, lamp, [[.660, 1.083], [.812, 1.083]], [[.660, .887], [.812, .887]], TAIL, 1, back);
      strip(kit, lamp, [[.700, 1.020], [.775, 1.020]], [[.700, .950], [.775, .950]], '#d9d6cf', 2, back);
    }
  }
  // Plastic bumpers, swept back at the ends. The City form keeps the top and the outer face.
  const bumper = (bars: V[][], outer: number) => {
    if (!lean) return kit.skin(bars, TRIM);
    for (let i = 1; i < bars.length; i++) for (const k of [outer, 2]) kit.panel([bars[i - 1][k], bars[i][k], bars[i][(k + 1) % 4], bars[i - 1][(k + 1) % 4]], TRIM, [0, .5, 0]);
    for (const end of [bars[0], bars[3]]) kit.panel(end, TRIM, [0, .6, end[0][2]]);
  };
  const bar = (x: number, back: number, front: number, y0: number, y1: number): V[] => [[x, y0, back], [x, y0, front], [x, y1, front], [x, y1, back]];
  bumper([bar(-.830, 2.020, 2.200, .570, .765), bar(-.500, 2.000, half, .520, .745), bar(.500, 2.000, half, .520, .745), bar(.830, 2.020, 2.200, .570, .765)], 1);
  bumper([bar(-.850, -2.050, -1.860, .560, .775), bar(-.480, -2.150, -1.930, .540, .740), bar(.480, -2.150, -1.930, .540, .740), bar(.850, -2.050, -1.860, .560, .775)], 3);
  if (near) {
    const lip: Surface = (x, y, o) => [x, y, half + o];
    strip(kit, lip, [[-.42, .700], [.42, .700]], [[-.36, .590], [.36, .590]], BLACK, 1, face);
    for (const s of [-1, 1]) {
      const wing: Surface = (x, y, o) => [s * x, y, half - (x - .5) * .582 + o];
      strip(kit, wing, [[.585, .715], [.690, .715]], [[.585, .610], [.690, .610]], BLACK, 1, face);
      strip(kit, wing, [[.605, .695], [.670, .695]], [[.605, .630], [.670, .630]], '#c9ccca', 2, face);
      kit.box(s * .30, .765, 2.300, .050, .050, .120, BLACK);
      strip(kit, (x, y, o) => [s * x, y, -2.150 + (x - .48) * .27 - o], [[.55, .70], [.63, .70]], [[.55, .63], [.63, .63]], TAIL, 1, back);
    }
    strip(kit, (x, y, o) => [x, y, -2.150 - o], [[-.42, .705], [-.12, .705]], [[-.42, .575], [-.12, .575]], '#d5d6d2', 1, back);
  }
  // Dark chassis behind the wheels and under the doors.
  kit.box(0, .745, 0, 1.18, .61, 3.80, BLACK);
  return packCar(kit);
}
