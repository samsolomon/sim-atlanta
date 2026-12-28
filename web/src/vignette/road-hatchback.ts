// Compact hatchback in the shape of the 2026 Honda Civic Hatchback Sport. No badges or lettering.
// Sources, measurements and estimates: docs/road-hatchback.md.
import { AMBER, BLACK, GLASS, HEAD, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, ribs, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { carShell, shut, type Shell } from './car-body';

export const HATCHBACK = { length: 4.547, width: 1.801, height: 1.415, wheelbase: 2.736 };
const half = HATCHBACK.length / 2;
const FRONT = half - 1.06, REAR = FRONT - HATCHBACK.wheelbase;

/** Honda's 2026 Civic Hatchback colours, less Boost Blue, which reads as City's rail blue. Hex values are estimates. */
export const HATCHBACK_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Platinum White Pearl', hex: '#dddfdb' },
  black: { name: 'Crystal Black Pearl', hex: '#26282b' },
  meteorite: { name: 'Meteorite Gray Metallic', hex: '#6a6b67' },
  urban: { name: 'Urban Gray Pearl', hex: '#8d9294' },
  silver: { name: 'Solar Silver Metallic', hex: '#b9bdbe' },
  sonic: { name: 'Sonic Gray Pearl', hex: '#7c868a' },
  sand: { name: 'Sand Dune Pearl', hex: '#a89f8d' },
  red: { name: 'Rallye Red', hex: '#9c2422' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .323, arch: .366, rocker: .195, crown: 3.2, sill: TRIM, tub: .80,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.000, .985, .740, .620, .850, .34, .840],
    [-1.95, 1.020, .995, .815, .640, .885, .32, .872],
    [REAR, 1.000, .988, .856, .660, .898, .28, .888],
    [-.90, .985, .974, .866, .660, .882, .26, .872],
    [-.20, .970, .960, .866, .650, .880, .25, .868],
    [.55, .960, .942, .866, .630, .883, .245, .870],
    [.95, .985, .915, .862, .615, .889, .245, .878],
    [FRONT, .945, .880, .853, .600, .898, .25, .888],
    [1.60, .885, .825, .825, .580, .886, .26, .878],
    [1.95, .800, .755, .765, .550, .860, .27, .862],
    [half, .680, .655, .690, .500, .820, .28, .830],
  ],
  nose: { face: [[.195, 2.13], [.23, 2.262], [.28, 2.2735], [.38, 2.268], [.50, 2.268], [.56, 2.245], [.66, 2.232], [.71, 2.185], [.77, 2.07]], depth: .42, round: 2.5, trim: .24, rows: [.24, .50, .56] },
  tail: { face: [[.195, -2.175], [.34, -2.258], [.42, -2.2735], [.55, -2.265], [.72, -2.205], [.84, -2.165], [.97, -2.150], [1.01, -2.11]], depth: .27, round: 2.9, trim: .34, rows: [.34, .55, .72] },
  cabin: {
    screen: [[.955, 1.06], [1.10, .795], [1.245, .54], [1.340, .355], [1.375, .23]],
    back: [[.985, -2.10], [1.08, -1.94], [1.17, -1.70], [1.28, -1.38], [1.335, -1.21]],
    screenDepth: .22, backDepth: .13, round: 2.8,
    roof: [[-1.12, 1.345, 1.288, .555], [-.75, 1.392, 1.334, .585], [-.28, 1.415, 1.354, .602], [.03, 1.405, 1.344, .602], [.20, 1.375, 1.314, .592]],
    inset: .022, screenWidth: .91, backWidth: .82, backGlass: [.16, .96],
  },
  low: { body: [-.60, .95], roof: [-.75, -.28], lean: { body: [], roof: [-.28] } },
};

export function roadHatchbackGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * (z > 0 ? .768 : .776), z, { r: .323, w: .230, rim: .240, spokes: 10, hub: .016, tip: .024, colour: '#565b60', far: '#3e4246' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.1, -.3];
    // Long low glass running to a point over the rear wheel.
    const keep = (points: P2[]) => near ? points : points.filter((_, i) => i !== 3 && !(lean && i === 1));
    strip(kit, side, keep([[-1.690, 1.082], [-1.18, 1.236], ...(near ? [[-1.00, 1.271] as const] : []), [-.80, 1.303], [-.45, 1.322], [-.02, 1.312], [.24, 1.238], [.665, .953]]),
      keep([[-1.690, 1.066], [-1.36, .984], ...(near ? [[-1.09, .980] as const] : []), [-.80, .976], [-.45, .970], [-.02, .962], [.24, .958], [.665, .942]]), near ? BLACK : GLASS, 1, away);
    if (near) {
      strip(kit, side, [[-1.555, 1.088], [-1.390, 1.142], [-1.225, 1.193]], [[-1.530, 1.054], [-1.440, 1.031], [-1.355, 1.008]], GLASS, 3, away);
      strip(kit, side, [[-1.090, 1.236], [-.80, 1.281], [-.505, 1.298]], [[-1.165, .999], [-.80, .994], [-.495, .989]], GLASS, 3, away);
      strip(kit, side, [[-.375, 1.300], [-.05, 1.288], [.20, 1.218], [.525, .995]], [[-.315, .985], [-.05, .981], [.20, .976], [.525, .966]], GLASS, 2, away);
    } else for (const [z, z1] of lean ? [[-.40, -.44]] : [[-1.26, -1.14], [-.40, -.44]]) line(kit, side, [[z, .990], [z1, z < -1 ? 1.225 : 1.298]], .085, BLACK, 3, away);
    mirror(kit, s * .850, 1.015, .43, { w: .185, h: .125, l: .20, cap: BLACK });
    if (near) for (const z of [-1.15, -.22]) {
      const y = z < -1 ? .848 : .830;
      line(kit, side, [[z - .125, y], [z + .125, y - .004]], .040, SHADE, 1);
      line(kit, side, [[z - .115, y + .014], [z + .115, y + .010]], .014, BLACK, 2);
    }
  }
  if (near) {
    shut(kit, shape, [[-.408, .966], [-.385, .80], [-.385, .55], [-.400, .27]]);
    shut(kit, shape, [[.610, .938], [.710, .870], [.745, .64], [.700, .26]]);
    shut(kit, shape, [[-1.365, .980], [-1.415, .905], [-1.150, .485], [-.970, .335], [-.800, .285], [-.400, .27]]);
    for (const s of [-1, 1]) line(kit, shape.hood, [[s * .745, 1.02], [s * .775, 1.25], [s * .735, 1.62]], .012, undefined, s < 0 ? 1 : 2);
  }

  const inside = [0, .6, 1.2], back = [0, .8, -1.2];
  // Narrow honeycomb slot between swept lamps, over one wide lower intake.
  strip(kit, shape.nose, [[-.42, .640], [0, .652], [.42, .640]], [[-.36, .565], [0, .558], [.36, .565]], BLACK, 1, inside);
  pair(kit, shape.nose, [[.37, .652], [.55, .690], [.74, .722], [.80, .730], [.95, .742], [1.09, .736]], [[.35, .606], [.55, .602], [.74, .610], [.80, .616], [.95, .640], [1.09, .712]], BLACK, 2, inside);
  pair(kit, shape.nose, [[.42, .660], [.55, .686], [.74, .717], [.80, .725], [.95, .736]], [[.42, .640], [.55, .662], [.74, .692], [.80, .699], [.95, .711]], HEAD, 3, inside);
  if (near) {
    pair(kit, shape.nose, [[.56, .650], [.74, .676], [.88, .690]], [[.56, .620], [.74, .628], [.88, .646]], '#777e83', 3, inside);
    pair(kit, shape.nose, [[.925, .700], [1.045, .722]], [[.925, .650], [1.045, .696]], AMBER, 3, inside);
  }
  strip(kit, shape.nose, [[-.585, .488], [0, .492], [.585, .488]], [[-.62, .275], [0, .268], [.62, .275]], BLACK, 1, inside);
  if (near) {
    ribs(kit, shape.nose, [-.57, .29], [.57, .475], 4, 'x', .011, '#3f4449', 3, inside);
    ribs(kit, shape.nose, [-.34, .572], [.34, .640], 2, 'x', .010, '#3f4449', 2, inside);
    pair(kit, shape.nose, [[.775, .450], [.800, .455]], [[.765, .270], [.880, .270]], BLACK, 1, inside);
  }

  // Wide wrapped tail lamps joined by a dark band under the lip.
  strip(kit, shape.tail, [[-.44, .972], [0, .976], [.44, .972]], [[-.44, .938], [0, .940], [.44, .938]], BLACK, 1, back);
  pair(kit, shape.tail, [[.42, .972], [.62, .974], [.76, .968], [.94, .915]], [[.405, .882], [.62, .836], [.76, .832], [.94, .905]], TAIL, 2, back);
  if (near) {
    pair(kit, shape.tail, [[.445, .950], [.60, .952]], [[.440, .895], [.60, .868]], '#a8a6a2', 3, back);
    pair(kit, shape.tail, [[.50, .632], [.71, .634]], [[.51, .607], [.70, .607]], TAIL, 1, back);
    strip(kit, shape.tail, [[-.155, .810], [.155, .810]], [[-.155, .690], [.155, .690]], '#d5d6d2', 2, back);
    line(kit, shape.tail, [[-.640, .830], [-.56, .690], [-.46, .655], [0, .648], [.46, .655], [.56, .690], [.640, .830]], .012, SHADE, 1, back);
    line(kit, shape.back, [[-.04, 1.055], [-.42, 1.045]], .020, BLACK, 2, back);
  }
  strip(kit, shape.tail, [[-.70, .350], [-.42, .400], [.42, .400], [.70, .350]], [[-.70, .270], [-.42, .260], [.42, .260], [.70, .270]], BLACK, 1, back);
  // Tail lip in body colour, and the aerial fin.
  const lip = (z: number, y: number, w: number) => [[-w, y - .030, z], [w, y - .030, z], [w * .97, y, z], [-w * .97, y, z]];
  kit.skin([lip(-2.185, 1.045, .66), lip(-1.96, 1.070, .69)], '#ffffff');
  if (near) kit.skin([[[-.022, 1.335, -1.17], [.022, 1.335, -1.17], [0, 1.410, -1.17]], [[-.022, 1.355, -.98], [.022, 1.355, -.98], [0, 1.368, -.98]]], '#ffffff');
  return packCar(kit);
}
