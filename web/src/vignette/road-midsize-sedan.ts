// Midsize sedan in the shape of the 2026 Toyota Camry LE. No badges or lettering.
// Sources, measurements and estimates: docs/road-midsize-sedan.md.
import { AMBER, BLACK, GLASS, HEAD, PAINT, SHADE, TAIL, carKit, line, mirror, packCar, pair, ribs, strip, wheel, type CarPaint } from './car-parts';
import { carShell, shut, type Shell } from './car-body';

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
  blue: { name: 'Ocean Gem', hex: '#456379' },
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

/** High's own curves: haunches over the wheels, doors drawn in below the handles, and rear corners that sweep in. */
const nearShell: Shell = {
  ...shell, tub: .80,
  body: [
    [-half, 1.090, 1.025, .730, .700, .845, .42, .835],
    [-2.05, 1.108, 1.040, .800, .800, .884, .42, .868],
    [-1.72, 1.095, 1.036, .806, .845, .912, .38, .892],
    [REAR, 1.080, 1.028, .800, .865, .9195, .36, .905],
    [-1.00, 1.045, 1.014, .800, .872, .905, .47, .862],
    [-.60, 1.028, 1.003, .804, .872, .897, .44, .846],
    [.20, .995, .970, .806, .866, .896, .39, .846],
    [.80, .995, .944, .804, .862, .906, .37, .864],
    [1.10, .985, .925, .800, .850, .914, .36, .896],
    [FRONT, .945, .885, .800, .800, .9195, .34, .905],
    [2.00, .855, .790, .770, .640, .885, .32, .880],
    [half, .740, .690, .690, .540, .832, .30, .840],
  ],
  nose: { face: [[.20, 2.35], [.25, 2.45], [.30, 2.4575], [.45, 2.440], [.58, 2.432], [.66, 2.415], [.70, 2.395], [.80, 2.24]], depth: .46, round: 2.3, rows: [.25, .58, .66] },
  tail: { face: [[.20, -2.24], [.30, -2.385], [.42, -2.445], [.60, -2.4575], [.68, -2.425], [.84, -2.400], [.98, -2.385], [1.06, -2.385], [1.09, -2.33]], depth: .42, round: 2.3, trim: .42, rows: [.42, .60, .68, .98] },
};

/** High is the default. `near: false` is the Low form, and `lean` cuts that to about 350 triangles for City traffic. */
export function roadMidsizeSedanGeometry({ near = true, lean = false }: { near?: boolean; lean?: boolean } = {}) {
  return near ? nearSedan() : lowSedan(lean);
}

function nearSedan() {
  const kit = carKit(true), shape = carShell(kit, nearShell);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .802, z, { r: .336, w: .215, rim: .232, spokes: 10, hub: .018, tip: .026 });
  for (const s of [-1, 1]) {
    const side = shape.side(s), away: [number, number, number] = [0, 1.1, -.3];
    // The side glass ends in a point over the rear axle, half way up. Its frame is black.
    strip(kit, side, [[-1.425, 1.150], [-1.18, 1.250], [-.95, 1.300], [-.64, 1.333], [-.20, 1.345], [.20, 1.312], [.51, 1.190], [.90, .972]],
      [[-1.425, 1.130], [-1.18, 1.085], [-.95, 1.034], [-.64, 1.008], [-.20, .998], [.20, .986], [.51, .975], [.90, .955]], BLACK, 1, away);
    strip(kit, side, [[-1.365, 1.152], [-1.27, 1.193], [-1.165, 1.232]], [[-1.365, 1.138], [-1.255, 1.120], [-1.135, 1.092]], GLASS, 3, away);
    strip(kit, side, [[-1.110, 1.250], [-1.03, 1.270], [-.945, 1.287]], [[-1.075, 1.076], [-.965, 1.052], [-.860, 1.036]], GLASS, 3, away);
    strip(kit, side, [[-.910, 1.290], [-.64, 1.318], [-.350, 1.328]], [[-.825, 1.036], [-.62, 1.022], [-.305, 1.013]], GLASS, 2, away);
    strip(kit, side, [[-.235, 1.329], [.02, 1.316], [.20, 1.293], [.50, 1.176], [.765, 1.028]], [[-.190, 1.010], [.02, 1.004], [.20, 1.000], [.50, .989], [.765, .980]], GLASS, 2, away);
    mirror(kit, s * .860, 1.030, .60, { w: .190, h: .135, l: .19 });
    for (const z of [-1.02, .02]) {
      line(kit, side, [[z - .125, .838], [z + .125, .832]], .040, SHADE, 1);
      line(kit, side, [[z - .115, .853], [z + .115, .847]], .014, BLACK, 2);
    }
    // The sill's dark edge.
    line(kit, side, [[-.96, .222], [1.08, .222]], .030, BLACK, 1);
    // The slit behind the bumper corner.
    strip(kit, side, [[2.115, .520], [2.085, .525]], [[2.010, .300], [1.950, .300]], BLACK, 1, away);
    // Hood creases from the lamps to the screen's corners.
    line(kit, shape.hood, [[s * .70, 1.16], [s * .66, 1.55], [s * .60, 1.95]], .012, undefined, s < 0 ? 1 : 2);
  }
  shut(kit, shape, [[1.030, .925], [1.032, .854], [1.030, .74], [1.000, .50], [.960, .27]]);
  shut(kit, shape, [[-.225, .990], [-.238, .8695], [-.245, .74], [-.245, .45], [-.235, .27]]);
  shut(kit, shape, [[-1.270, 1.030], [-1.262, .868], [-1.170, .775], [-1.000, .610], [-.915, .42], [-.880, .29], [-.780, .27]]);

  const inside: [number, number, number] = [0, .6, 1.2], back: [number, number, number] = [0, .8, -1.2];
  // Slim swept lamps joined by a slot that dips to the middle, over a wide grille.
  strip(kit, shape.nose, [[-.52, .672], [0, .650], [.52, .672]], [[-.52, .632], [0, .612], [.52, .632]], BLACK, 1, inside);
  // The corner bends where the seam meets the side, so the bands have a point there.
  pair(kit, shape.nose, [[.46, .674], [.66, .712], [.80, .752], [.94, .790]], [[.46, .628], [.66, .640], [.80, .672], [.94, .764]], BLACK, 2, inside);
  pair(kit, shape.nose, [[.56, .686], [.76, .731], [.89, .768]], [[.56, .664], [.76, .703], [.89, .750]], HEAD, 4, inside);
  pair(kit, shape.nose, [[.60, .664], [.76, .694]], [[.60, .646], [.76, .672]], '#777e83', 3, inside);
  pair(kit, shape.nose, [[.79, .700], [.88, .742]], [[.79, .684], [.88, .732]], AMBER, 3, inside);
  strip(kit, shape.nose, [[-.66, .540], [0, .552], [.66, .540]], [[-.76, .420], [0, .420], [.76, .420]], BLACK, 2, inside);
  strip(kit, shape.nose, [[-.76, .420], [0, .420], [.76, .420]], [[-.66, .275], [0, .262], [.66, .275]], BLACK, 2, inside);
  ribs(kit, shape.nose, [-.62, .275], [.62, .540], 5, 'x', .011, '#3f4449', 3, inside);

  // Tail lamps: two blades with a dark cut between them, running to a point along the side.
  pair(kit, shape.tail, [[.37, .872], [.60, .892], [.74, .950], [.90, .955], [1.12, .915]], [[.40, .838], [.60, .812], [.74, .806], [.90, .838], [1.12, .900]], TAIL, 2, back);
  pair(kit, shape.tail, [[.56, .958], [.76, .960]], [[.56, .936], [.76, .928]], TAIL, 3, back);
  pair(kit, shape.tail, [[.42, .880], [.60, .926], [.73, .922]], [[.42, .868], [.60, .866], [.73, .878]], '#4a2528', 4, back);
  // Boot lid: its lip, the handle band and the cut round the plate.
  strip(kit, shape.tail, [[-.56, .948], [0, .952], [.56, .948]], [[-.56, .934], [0, .938], [.56, .934]], SHADE, 1, back);
  line(kit, shape.tail, [[-.640, .806], [-.50, .670], [-.40, .640], [0, .632], [.40, .640], [.50, .670], [.640, .806]], .012, SHADE, 1, back);
  strip(kit, shape.tail, [[-.200, .845], [.200, .845]], [[-.200, .685], [.200, .685]], SHADE, 1, back);
  strip(kit, shape.tail, [[-.155, .835], [.155, .835]], [[-.155, .695], [.155, .695]], '#d5d6d2', 2, back);
  pair(kit, shape.tail, [[.62, .400], [.80, .408]], [[.62, .368], [.80, .374]], TAIL, 1, back);
  line(kit, shape.tail, [[-.78, .345], [0, .335], [.78, .345]], .016, BLACK, 1, back);
  // The deck kicks up to a crisp edge over the lamps.
  const kick = (x: number, z: number, lift: number): [number, number, number] => { const [, y] = shape.hood(x, z, 0); return [x, y + lift + .030 * Math.min(1, (-2.12 - z) / .22), z]; };
  const wide = [-.62, -.32, 0, .32, .62], edge = (x: number) => -2.375 + .16 * (Math.abs(x) / .62) ** 2.2;
  strip(kit, kick, wide.map(x => [x, -2.12] as const), wide.map(x => [x, edge(x)] as const), PAINT, 1, back);
  for (let k = 1; k < wide.length; k++) {
    const [a, b] = [wide[k - 1], wide[k]], [p, q] = [kick(a, edge(a), .007), kick(b, edge(b), .007)];
    kit.panel([p, q, [b, q[1] - .055, q[2] + .012], [a, p[1] - .055, p[2] + .012]], PAINT, back);
  }
  kit.skin([[[-.022, 1.375, -1.02], [.022, 1.375, -1.02], [0, 1.448, -1.02]], [[-.022, 1.395, -.83], [.022, 1.395, -.83], [0, 1.408, -.83]]], '#ffffff');
  return packCar(kit);
}

function lowSedan(city: boolean) {
  const kit = carKit(false, true), shape = carShell(kit, shell);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .800, z, { r: .336, w: .215, rim: .218, spokes: 10, far: '#8b9093' });
  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.1, -.3];
    strip(kit, side, [[-1.425, 1.150], [-1.00, 1.290], [-.35, 1.345], [.18, 1.318], [.86, .975]], [[-1.425, 1.130], [-1.00, 1.046], [-.35, 1.000], [.18, .982], [.86, .958]], GLASS, 1, away);
    line(kit, side, [[-.36, .995], [-.40, 1.335]], .085, BLACK, 2, away);
    mirror(kit, s * .865, 1.035, .62, { w: .185, h: .14, l: .18 });
    if (!city) {
      line(kit, side, [[-1.135, 1.085], [-1.04, 1.265]], .045, BLACK, 2, away);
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
