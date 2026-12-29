// Midsize pickup in the shape of the 2026 Toyota Tacoma TRD Off-Road (black flares), Double Cab, 5 ft bed, 4x4.
// Shape stage: one paint, with lamps and grille as plain blocks. No badges or lettering.
// Sources, measurements and estimates: docs/road-tacoma.md.
import type { V } from './face-kit';
import { BLACK, GLASS, HEAD, PAINT, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { carShell, squareOpening, type Shell } from './car-body';

export const TACOMA = { length: 5.411, width: 1.980, height: 1.895, wheelbase: 3.350 };
const half = TACOMA.length / 2;
export const TACOMA_AXLES = [half - .945 - TACOMA.wheelbase, half - .945] as const;
const [REAR, FRONT] = TACOMA_AXLES;

/**
 * Three of the 2026 colours in Toyota's release of 13 November 2025 (pressroom.toyota.com,
 * "The 2026 Toyota Tacoma: Adventure Awaits"). The names are Toyota's; the hex values are estimates.
 */
export const TACOMA_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Ice Cap', hex: '#e0e1df' },
  grey: { name: 'Underground', hex: '#54585b' },
  red: { name: 'Supersonic Red', hex: '#a3242b' },
};
/** The rear bumper stands this far behind the tailgate. */
const STEP = .115;

const shell: Shell = {
  axles: TACOMA_AXLES, tyre: .401, arch: .540, squareArch: { top: .945, flat: .330 }, rocker: .460, tub: .850, crown: 4, sill: TRIM,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x. The fenders stand out; the doors are drawn in.
  body: [
    [-half, 1.375, 1.375, .880, 1.000, .905, .66, .878],
    [REAR - .540, 1.375, 1.375, .920, 1.000, .950, .60, .937],
    [REAR, 1.375, 1.375, .925, 1.000, .955, .58, .943],
    // The fender ends sit on the arches' corners, so the side and the hood cut the edge at one place.
    [REAR + .540, 1.375, 1.375, .920, 1.000, .947, .55, .935],
    [-.82, 1.322, 1.310, .856, .975, .892, .53, .849],
    [0, 1.275, 1.258, .856, .975, .892, .52, .849],
    [.96, 1.295, 1.262, .856, .975, .892, .52, .849],
    [FRONT - .540, 1.330, 1.260, .920, .990, .947, .53, .933],
    [FRONT, 1.325, 1.230, .928, .990, .955, .56, .943],
    [2.30, 1.295, 1.205, .910, .980, .938, .57, .922],
    [half, 1.255, 1.180, .855, .950, .890, .58, .875],
  ],
  // An upright grille face, turning sharply into the hood and the fender corners.
  nose: { face: [[.46, 2.555], [.58, 2.665], [.66, half - .012], [1.00, half], [1.16, half - .018], [1.22, half - .060]], depth: .22, round: 4.5, trim: .60, rows: [.60, .68, 1.00, 1.14] },
  // An upright tailgate; the bumper is a part of its own.
  tail: { face: [[.46, -2.520], [.60, -2.575], [.76, STEP - half], [1.38, STEP - half]], depth: .15, round: 5, trim: .60, rows: [.60, .76] },
  cabin: {
    screen: [[1.29, 1.36], [1.44, 1.17], [1.62, .95], [1.75, .78], [1.84, .62]],
    back: [[1.30, -.975], [1.60, -.958], [1.84, -.940]],
    screenDepth: .17, backDepth: .03, round: 4,
    roof: [[-.90, 1.846, 1.816, .722], [-.40, 1.862, 1.826, .730], [.30, 1.858, 1.818, .718], [.58, 1.826, 1.770, .668]],
    inset: .012, screenWidth: .91, backWidth: .80, backGlass: [.20, .86],
  },
  bed: { rail: .085, floor: .800, wall: -.985, gate: STEP - half + .065, housing: .568 },
  cut: true,
  low: { body: [REAR + .540, -.82, .96, FRONT - .540], roof: [-.40], rows: [1.00], lean: { body: [REAR + .540, -.82, .96, FRONT - .540], roof: [-.40] } },
};
/** Low and City give up the deep bed and its housings for the fenders: their floor sits over the wheels. */
const shallow: Shell = { ...shell, bed: { rail: .085, floor: .985, wall: -.985, gate: STEP - half + .065 } };

export function roadTacomaGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const near = detail.near ?? true, kit = carKit(near, detail.lean), lines = near ? shell : shallow;
  const shape = carShell(kit, lines), { lean } = kit;

  // Black flares: a squared band standing proud of the fender, with a ledge back to the body.
  if (!lean) {
    const open = squareOpening(lines, near);
    const grow = ([d, y]: P2): P2 => y > .8 && d < .4 ? [d + .060, y + .120] : y > .6 ? [d + .115, y + .075] : [d + .110, y];
    const mirrored = (points: P2[]): P2[] => [...points.slice(1).reverse().map(([d, y]): P2 => [-d, y]), ...points.slice(1)];
    const inner = mirrored(open), outer = mirrored(open.map(grow));
    for (const s of [-1, 1]) for (const axle of TACOMA_AXLES) {
      const side = shape.side(s), at = ([d, y]: P2, lift: number): V => side(axle + d, y, lift);
      for (let i = 1; i < inner.length; i++) {
        kit.panel([at(inner[i - 1], .040), at(inner[i], .040), at(outer[i], .040), at(outer[i - 1], .040)], TRIM, [0, .6, axle]);
        kit.panel([at(outer[i - 1], .040), at(outer[i], .040), at(outer[i], 0), at(outer[i - 1], 0)], TRIM, [0, .3, axle]);
      }
    }
  }
  // Low takes the City wheel, to pay for the fenders.
  const rims = near ? kit : { ...kit, lean: true };
  for (const z of TACOMA_AXLES) for (const s of [-1, 1])
    wheel(rims, s * .839, z, { low: true, open: near, r: .401, w: .265, rim: .222, spokes: 6, hub: .040, tip: .046, far: '#6d7176' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.3, 0];
    // The belt kicks up behind the rear door and runs on into the bed rail.
    const top: P2[] = [[-.77, 1.748], [-.45, 1.764], [0, 1.766], [.45, 1.750], [.66, 1.662], [1.02, 1.370]];
    const low: P2[] = [[-.80, 1.445], [-.45, 1.300], [0, 1.292], [.45, 1.292], [.66, 1.296], [1.02, 1.305]];
    const keep = (points: P2[]) => lean ? points.filter((_, i) => i === 0 || i === 1 || i === 3 || i === 5) : points;
    strip(kit, side, keep(top), keep(low), near ? BLACK : GLASS, 2, away);
    if (near) {
      strip(kit, side, [[-.745, 1.728], [-.45, 1.740], [-.065, 1.742]], [[-.762, 1.455], [-.45, 1.324], [-.040, 1.316]], GLASS, 3, away);
      strip(kit, side, [[.055, 1.742], [.430, 1.726], [.640, 1.640], [.950, 1.386]], [[.080, 1.314], [.430, 1.314], [.640, 1.318], [.950, 1.326]], GLASS, 3, away);
    } else line(kit, side, [[.010, 1.300], [-.005, 1.755]], .11, BLACK, 3, away);
    // Each lamp turns its corner onto the side, square above and below. It laps back round the corner,
    // where the end's half stops a hair short and would leave paint showing between them.
    const turned = (seam: number, out: number, high: number, low: number, colour: string, layer: number) => {
      const at = (y: number): P2[] => [.07, .03, 0, -.05].map(d => [seam + out * d, y]);
      strip(kit, side, at(high), at(low), colour, layer, [0, .9, seam - out * .7]);
    };
    if (near) {
      turned(half - shell.nose.depth, 1, 1.176, 1.120, BLACK, 3);
      turned(half - shell.nose.depth, 1, 1.170, 1.154, HEAD, 4);
    }
    if (!lean) turned(STEP - half + shell.tail.depth, -1, 1.335, .975, TAIL, near ? 2 : 4);
    mirror(kit, s * .900, 1.390, .90, { w: .185, h: .200, l: .16, cap: BLACK });
    if (!lean) {
      // One crease along the doors.
      line(kit, side, [[-.90, .985], [0, .975], [1.04, .985]], .016, SHADE, 1, [0, .6, 0]);
      line(kit, side, [[-.990, 1.335], [-.985, .97], [-.975, .560]], near ? .024 : .034, BLACK, 3, [0, .6, -.98]);
    }
  }

  const front = [0, .9, 1.6], back = [0, 1.0, -1.7];
  // Grille, wide at the top, over a low intake. High hints at its hex mesh with three rows of openings.
  if (near) for (const [y, half] of [[1.075, .50], [.990, .48], [.905, .45]])
    for (let x = -half + .05; x < half; x += .115) strip(kit, shape.nose, [[x - .034, y + .026], [x + .034, y + .026]], [[x - .034, y - .026], [x + .034, y - .026]], TRIM, 4, front);
  const mouth = (points: P2[]) => lean ? [points[0], points[2]] : points;
  strip(kit, shape.nose, mouth([[-.545, 1.135], [0, 1.140], [.545, 1.135]]), mouth([[-.420, .849], [0, .845], [.420, .849]]), BLACK, 2, front);
  if (!lean) strip(kit, shape.nose, [[-.46, .765], [0, .765], [.46, .765]], [[-.66, .610], [0, .610], [.66, .610]], BLACK, 2, front);
  // Lamps and tail lamps reach the corners, with a point where the coarse forms break the curve.
  // The body narrows as it rises, so each edge takes its own corner width.
  const corner = (z: number) => {
    const edge = (from: number, y: number): P2[] => {
      const wide = shape.width(z, y), bend = wide * (lean ? .80 : .93);
      return [[from, y], ...(near || lean && z < 0 ? [] : [[bend, y] as P2]), [wide, y]];
    };
    return (from: number, high: number, low: number) => [edge(from, high), edge(from, low)] as const;
  };
  const headSeam = half - shell.nose.depth, tailSeam = STEP - half + shell.tail.depth;
  // Slim dark units high in the fender corners, a thin light line along the top, over slotted vents. City has room for the line alone.
  if (near) pair(kit, shape.nose, ...corner(headSeam)(.600, 1.176, 1.120), BLACK, 3, front);
  else if (!lean) pair(kit, shape.nose, [[.600, 1.156], [.855, 1.156]], [[.600, 1.120], [.855, 1.120]], BLACK, 3, front);
  pair(kit, shape.nose, ...corner(headSeam)(.600, near ? 1.170 : 1.172, 1.154), HEAD, 4, front);
  if (!lean) pair(kit, shape.nose, [[.660, 1.030], [.830, 1.030]], [[.700, .830], [.815, .830]], BLACK, 2, front);
  // Upright lamps at the tail's corners.
  pair(kit, shape.tail, ...corner(tailSeam)(.775, 1.335, .975), TAIL, near ? 2 : 4, back);

  // The step bumper stands out behind the tailgate, with a dark centre. It runs forward to where the corners meet the sides,
  // so its front, which is left out, is inside the body.
  const [rear, lip, under, over] = [-half, STEP - half + shell.tail.depth, .5425, .7475];
  const box = (w: number, y: number, z: number): V => [w, y, z];
  const inside: V = [0, .645, rear + .06];
  kit.panel([box(-.905, under, rear), box(.905, under, rear), box(.905, over, rear), box(-.905, over, rear)], PAINT, inside);
  kit.panel([box(-.905, over, rear), box(.905, over, rear), box(.905, over, lip), box(-.905, over, lip)], PAINT, inside);
  for (const s of [-1, 1]) kit.panel([box(s * .905, under, rear), box(s * .905, under, lip), box(s * .905, over, lip), box(s * .905, over, rear)], PAINT, inside);
  if (!lean) kit.panel([box(-.905, under, rear), box(.905, under, rear), box(.905, under, lip), box(-.905, under, lip)], PAINT, inside);
  kit.panel([box(-.55, under + .02, rear - .004), box(.55, under + .02, rear - .004), box(.55, over - .02, rear - .004), box(-.55, over - .02, rear - .004)], BLACK, inside);
  if (!lean) {
    // The dark cap along the tailgate's top: its top and rear faces.
    const [a, b] = [STEP - half - .030, STEP - half + .030];
    kit.panel([box(-.81, 1.399, a), box(.81, 1.399, a), box(.81, 1.399, b), box(-.81, 1.399, b)], BLACK, [0, 1.36, STEP - half]);
    kit.panel([box(-.81, 1.369, a), box(.81, 1.369, a), box(.81, 1.399, a), box(-.81, 1.399, a)], BLACK, [0, 1.36, STEP - half]);
  }
  if (near) kit.panel([box(-.55, over + .004, rear), box(.55, over + .004, rear), box(.55, over + .004, rear + STEP), box(-.55, over + .004, rear + STEP)], BLACK, inside);
  if (!lean) {
    // The air dam. Its corners draw back with the bumper's.
    kit.skin([[2.20, .860], [2.58, .640]].map(([z, w]) => [[-w, .335, z], [w, .335, z], [w, .490, z], [-w, .490, z]]), BLACK);
    // The hood's raised centre.
    kit.skin([[1.36, .430, .020], [1.95, .420, .052], [2.58, .360, .040]].map(([z, w, up]) => {
      const foot = shape.hood(w, z, -.012)[1], crest = shape.hood(0, z, up)[1];
      return [[-w, foot, z], [w, foot, z], [w * .72, crest, z], [-w * .72, crest, z]];
    }), PAINT);
  }
  // The roof's aerial fin, which takes the truck to its published height.
  if (near) kit.skin([[-.74, .018, .020], [-.56, .005, .004]].map(([z, w, h]) => [[-w, 1.846, z], [w, 1.846, z], [w * .4, 1.874 + h, z], [-w * .4, 1.874 + h, z]]), BLACK);
  return packCar(kit);
}
