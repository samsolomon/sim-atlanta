// Midsize sedan in the shape of the 2026 Toyota Camry LE, for Low and City traffic only. High keeps
// roadSedanGeometry. No badges or lettering. Sources and estimates: docs/road-midsize-sedan.md.
import { AMBER, BLACK, GLASS, HEAD, SHADE, TAIL, carKit, line, mirror, packCar, pair, strip, wheel, type CarPaint } from './car-parts';
import { carShell, type Shell } from './car-body';

export const MIDSIZE_SEDAN = { length: 4.915, width: 1.839, height: 1.445, wheelbase: 2.825 };
const half = MIDSIZE_SEDAN.length / 2;
const FRONT = half - .985, REAR = FRONT - MIDSIZE_SEDAN.wheelbase;

/** Colours Toyota lists for the 2026 Camry. Hex values are estimates. */
export const MIDSIZE_SEDAN_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Ice Cap', hex: '#e0e1df' },
  pearl: { name: 'Wind Chill Pearl', hex: '#dcdad2' },
  black: { name: 'Midnight Black Metallic', hex: '#25272a' },
  silver: { name: 'Celestial Silver Metallic', hex: '#b7bbbd' },
  metal: { name: 'Heavy Metal', hex: '#85888a' },
  underground: { name: 'Underground', hex: '#55585a' },
  red: { name: 'Supersonic Red', hex: '#a02428' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .336, arch: .374, rocker: .20, crown: 3, sill: '#ffffff', tub: .82,
  // z, hood or deck, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.075, 1.020, .770, .700, .850, .34, .840],
    [-2.05, 1.105, 1.035, .835, .690, .895, .32, .885],
    [REAR, 1.080, 1.025, .872, .680, .915, .28, .905],
    [-.70, 1.030, 1.005, .880, .680, .898, .26, .890],
    [.20, .995, .970, .880, .670, .895, .25, .888],
    [1.00, .995, .935, .878, .650, .905, .25, .895],
    [FRONT, .945, .885, .862, .620, .915, .25, .905],
    [2.00, .855, .790, .800, .580, .880, .26, .880],
    [half, .740, .690, .710, .520, .830, .27, .840],
  ],
  nose: { face: [[.20, 2.33], [.27, 2.45], [.45, 2.4575], [.60, 2.440], [.70, 2.395], [.80, 2.24]], depth: .46, round: 2.4 },
  tail: { face: [[.20, -2.27], [.34, -2.40], [.48, -2.4575], [.70, -2.425], [.90, -2.375], [1.04, -2.355], [1.09, -2.31]], depth: .33, round: 2.7, trim: .46, rows: [.46] },
  cabin: {
    screen: [[.98, 1.13], [1.15, .82], [1.30, .53], [1.385, .32]],
    back: [[1.075, -1.86], [1.20, -1.53], [1.32, -1.18], [1.385, -.94]],
    screenDepth: .22, backDepth: .16, round: 2.8,
    roof: [[-.85, 1.395, 1.335, .575], [-.30, 1.442, 1.372, .605], [.05, 1.438, 1.366, .608], [.20, 1.412, 1.340, .600]],
    inset: .022, screenWidth: .90, backWidth: .84, backGlass: [.04, .97],
  },
  low: { body: [-.70], roof: [-.30] },
};

/** `city` drops the Low form from about 440 triangles to about 350 for traffic. */
export function roadMidsizeSedanGeometry({ city = false }: { city?: boolean } = {}) {
  const kit = carKit(false, true), shape = carShell(kit, shell);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .800, z, { r: .336, w: .215, rim: .218, spokes: 10, far: '#8b9093' });
  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.1, -.3];
    strip(kit, side, [[-1.60, 1.085], [-1.00, 1.290], [-.35, 1.345], [.18, 1.318], [.86, .975]], [[-1.60, 1.070], [-1.00, 1.018], [-.35, 1.000], [.18, .982], [.86, .958]], GLASS, 1, away);
    line(kit, side, [[-.36, .995], [-.40, 1.335]], .085, BLACK, 2, away);
    mirror(kit, s * .865, 1.035, .62, { w: .185, h: .14, l: .18 });
    if (!city) {
      line(kit, side, [[-1.27, 1.03], [-1.12, 1.255]], .045, BLACK, 2, away);
      for (const z of [-1.02, -.12]) line(kit, side, [[z - .12, .885], [z + .12, .880]], .035, SHADE, 1);
      for (const [z, y] of [[-.40, .985], [.80, .930]]) line(kit, side, [[z, y], [z, .68], [z - .02, .27]], .014);
      line(kit, side, [[-.98, .235], [1.02, .235]], .05, BLACK, 1);
    }
  }
  const inside = [0, .6, 1.2], back = [0, .8, -1.2];
  // Slim swept lamps joined by a slot, over a wide trapezoid grille.
  strip(kit, shape.nose, [[-.50, .700], [0, .688], [.50, .700]], [[-.50, .655], [0, .648], [.50, .655]], BLACK, 1, inside);
  pair(kit, shape.nose, [[.44, .706], [.65, .738], [.80, .760], [1.12, .795]], [[.44, .640], [.65, .640], [.80, .668], [1.12, .765]], BLACK, 2, inside);
  pair(kit, shape.nose, [[.50, .700], [.65, .728], [.80, .750], [1.00, .775]], [[.50, .672], [.65, .690], [.80, .715], [1.00, .750]], HEAD, 3, inside);
  strip(kit, shape.nose, [[-.56, .555], [0, .565], [.56, .555]], [[-.70, .285], [0, .270], [.70, .285]], BLACK, 1, inside);
  if (!city) {
    pair(kit, shape.nose, [[.86, .50], [.89, .50]], [[.93, .30], [.96, .30]], BLACK, 1, inside);
    pair(kit, shape.nose, [[.99, .745], [1.09, .772]], [[.99, .728], [1.09, .757]], AMBER, 3, inside);
  }
  // Tail lamps wrap well round the corner, with a dark cut between their two blades.
  pair(kit, shape.tail, [[.36, .925], [.67, .940], [.845, .952], [1.14, .968]], [[.36, .855], [.67, .815], [.845, .808], [1.14, .930]], TAIL, 1, back);
  if (!city) {
    pair(kit, shape.tail, [[.34, .905], [.67, .895], [.80, .890]], [[.34, .885], [.67, .868], [.80, .868]], BLACK, 2, back);
    strip(kit, shape.tail, [[-.155, .83], [.155, .83]], [[-.155, .68], [.155, .68]], '#b9bab6', 1, back);
    pair(kit, shape.tail, [[.50, .425], [.68, .43]], [[.50, .395], [.68, .40]], TAIL, 2, back);
  }
  return packCar(kit);
}
