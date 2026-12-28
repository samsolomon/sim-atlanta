// Full-size SUV in the shape of the 2026 Chevrolet Tahoe LT. No badges or lettering.
// Sources, measurements and estimates: docs/road-full-size-suv.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, ribs, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { carShell, shut, type Shell } from './car-body';

export const FULL_SIZE_SUV = { length: 5.367, width: 2.057, height: 1.948, wheelbase: 3.071 };
const half = FULL_SIZE_SUV.length / 2;
const FRONT = half - 1.02, REAR = FRONT - FULL_SIZE_SUV.wheelbase;

/** Chevrolet's 2026 Tahoe colours. Hex values are estimates. */
export const FULL_SIZE_SUV_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Summit White', hex: '#dfe1df' },
  black: { name: 'Black', hex: '#25272a' },
  pearl: { name: 'Polar White Tricoat', hex: '#dedbd1' },
  silver: { name: 'Sterling Gray Metallic', hex: '#8c9194' },
  ash: { name: 'Dark Ash Metallic', hex: '#55585a' },
  cypress: { name: 'Cypress Gray', hex: '#626b63' },
  blue: { name: 'Lakeshore Blue Metallic', hex: '#51606d' },
  red: { name: 'Radiant Red Tintcoat', hex: '#8a1f22' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .401, arch: .500, rocker: .335, crown: 5, sill: TRIM, tub: .86,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.405, 1.395, .940, 1.060, .985, .52, .965],
    [-2.25, 1.425, 1.415, .980, 1.060, 1.022, .45, 1.000],
    [REAR, 1.420, 1.408, .996, 1.050, 1.028, .44, 1.012],
    [-.60, 1.392, 1.380, .996, 1.050, 1.020, .435, 1.000],
    [.20, 1.365, 1.350, .996, 1.050, 1.018, .435, 1.000],
    [1.00, 1.365, 1.328, .992, 1.040, 1.020, .435, 1.004],
    [FRONT, 1.330, 1.268, .978, 1.020, 1.028, .44, 1.012],
    [2.20, 1.275, 1.200, .945, .980, 1.004, .46, .990],
    [half, 1.205, 1.140, .900, .930, .965, .46, .955],
  ],
  nose: { face: [[.335, 2.585], [.42, 2.665], [.52, 2.6835], [.70, 2.675], [.76, 2.650], [1.05, 2.640], [1.16, 2.615], [1.22, 2.53]], depth: .37, round: 3.0, trim: .42, rows: [.42, .70, .76] },
  tail: { face: [[.335, -2.55], [.45, -2.655], [.60, -2.6835], [.76, -2.675], [.81, -2.615], [1.20, -2.605], [1.33, -2.590], [1.43, -2.545]], depth: .22, round: 3.4, trim: .53, rows: [.45, .53, .76, .81] },
  cabin: {
    screen: [[1.33, 1.440], [1.42, 1.270], [1.60, .960], [1.775, .650], [1.835, .510]],
    back: [[1.395, -2.545], [1.52, -2.470], [1.68, -2.370], [1.80, -2.305]],
    screenDepth: .24, backDepth: .13, round: 3.2,
    roof: [[-2.20, 1.835, 1.780, .730], [-1.60, 1.880, 1.815, .755], [-.60, 1.900, 1.832, .768], [.05, 1.890, 1.818, .766], [.36, 1.860, 1.785, .752]],
    inset: .022, screenWidth: .91, backWidth: .90, backGlass: [.05, .94], backPillar: BLACK,
  },
  low: { body: [-.60, 1.00], roof: [-1.60, -.25], lean: { body: [], roof: [-.40] } },
};

export function roadFullSizeSuvGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .869, z, { r: .401, w: .265, rim: .262, spokes: 6, hub: .038, tip: .058, cap: .075, far: '#8f9498' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.35, -.3];
    // Two door panes in one frame, then a painted pillar leaning forward, then the quarter glass.
    const doorTop: P2[] = near ? [[-1.03, 1.772], [-.40, 1.796], [.12, 1.782], [.42, 1.728], [.72, 1.590], [1.05, 1.395]] : [[-1.03, 1.772], [.12, 1.782], [.42, 1.728], [1.05, 1.395]];
    const doorLow: P2[] = near ? [[-1.235, 1.425], [-.40, 1.395], [.12, 1.378], [.42, 1.370], [.72, 1.362], [1.05, 1.358]] : [[-1.235, 1.425], [.12, 1.378], [.42, 1.370], [1.05, 1.358]];
    strip(kit, side, doorTop, doorLow, near ? BLACK : GLASS, 1, away);
    const quarterTop: P2[] = [[-2.140, 1.752], [-1.355, 1.778]], quarterLow: P2[] = [[-2.330, 1.458], [-1.605, 1.450]];
    strip(kit, side, quarterTop, quarterLow, near ? BLACK : GLASS, 1, away);
    if (near) {
      strip(kit, side, [[-2.125, 1.728], [-1.395, 1.752]], [[-2.265, 1.482], [-1.625, 1.474]], GLASS, 2, away);
      strip(kit, side, [[-1.000, 1.748], [-.870, 1.754]], [[-1.165, 1.448], [-.900, 1.438]], GLASS, 2, away);
      strip(kit, side, [[-.835, 1.756], [-.40, 1.768], [-.175, 1.764]], [[-.865, 1.436], [-.40, 1.420], [-.130, 1.410]], GLASS, 2, away);
      strip(kit, side, [[-.015, 1.758], [.12, 1.754], [.40, 1.704], [.70, 1.568], [.93, 1.430]], [[.030, 1.404], [.12, 1.402], [.40, 1.394], [.70, 1.386], [.93, 1.382]], GLASS, 2, away);
      // Bright line under the door glass, turning up the pillar.
      line(kit, side, [[-1.04, 1.782], [-1.255, 1.420], [-.40, 1.386], [.42, 1.360], [1.05, 1.348]], .022, METAL, 3, away);
      for (const z of [-.985, .055]) {
        line(kit, side, [[z - .135, 1.195], [z + .135, 1.180]], .055, SHADE, 1);
        line(kit, side, [[z - .125, 1.198], [z + .125, 1.183]], .036, '#ffffff', 2);
      }
      line(kit, side, [[FRONT + .455, .80], [FRONT + .535, .60]], .045, AMBER, 2, [0, .6, 1.6]);
      line(kit, side, [[-.85, .640], [.92, .610]], .014, undefined, 1);
    } else line(kit, side, [[-.095, 1.390], [-.105, 1.775]], .110, BLACK, 2, away);
    mirror(kit, s * .985, 1.405, .80, { w: .23, h: .20, l: .20 });
    // Running board.
    const step = (z: number) => [[s * .93, .385, z], [s * 1.035, .375, z], [s * 1.035, .325, z], [s * .93, .315, z]];
    if (!lean) kit.skin([step(REAR + .56), step(FRONT - .56)], near ? '#35383c' : BLACK);
    if (near) line(kit, (a, y, o) => [s * (1.037 + o), y, a], [[REAR + .66, .352], [FRONT - .66, .352]], .018, METAL, 1, [0, .35, 0]);
    // Raised rail along the roof edge.
    const bar = (z: number, y: number) => [[-.022, 0], [.022, 0], [.018, .040], [-.018, .040]].map(([dx, dy]) => [s * .700 + dx, y + dy, z]);
    if (!lean) kit.skin(near ? [bar(-1.98, 1.815), bar(-1.78, 1.892), bar(-.60, 1.908), bar(.06, 1.890), bar(.26, 1.825)] : [bar(-1.90, 1.880), bar(.16, 1.880)], near ? METAL : '#8f9498');
  }
  if (near) {
    shut(kit, shape, [[1.045, 1.335], [1.020, .95], [.985, .440]]);
    shut(kit, shape, [[-.120, 1.375], [-.120, .95], [-.095, .440]]);
    shut(kit, shape, [[-1.275, 1.412], [-1.255, 1.15], [-1.130, .97], [-.955, .72], [-.880, .440]]);
    for (const s of [-1, 1]) line(kit, shape.hood, [[s * .72, 1.42], [s * .74, 1.95], [s * .68, 2.38]], .014, undefined, s < 0 ? 1 : 2);
  }

  const inside = [0, .8, 1.4], back = [0, 1.0, -1.4];
  // A slim upper slot runs lamp to lamp over the bright bar and the wide grille.
  strip(kit, shape.nose, [[-.62, 1.112], [0, 1.120], [.62, 1.112]], [[-.62, .755], [0, .758], [.62, .755]], BLACK, 1, inside);
  pair(kit, shape.nose, [[.62, 1.112], [.74, 1.110], [.93, 1.106], [1.18, 1.098]], [[.62, .985], [.74, .985], [.93, .985], [1.18, 1.040]], BLACK, 1, inside);
  pair(kit, shape.nose, [[.66, 1.100], [.74, 1.099], [.93, 1.095], [1.13, 1.088]], [[.66, 1.055], [.74, 1.055], [.93, 1.055], [1.13, 1.060]], HEAD, 2, inside);
  line(kit, shape.nose, [[-.93, 1.022], [-.62, 1.018], [0, 1.022], [.62, 1.018], [.93, 1.022]], near ? .050 : .055, METAL, near ? 2 : 4, inside);
  // Lamp brackets: a dark C at each corner round a painted tongue.
  pair(kit, shape.nose, [[.62, .985], [.74, .985]], [[.62, .735], [.74, .715]], BLACK, 1, inside);
  pair(kit, shape.nose, [[.74, .925], [.93, .915], [.965, .910]], [[.74, .715], [.93, .690], [.965, .665]], BLACK, 1, inside);
  pair(kit, shape.nose, [[.765, .895], [.90, .890]], [[.765, .800], [.90, .800]], HEAD, 2, inside);
  if (near) {
    strip(kit, shape.nose, [[-.62, 1.074], [0, 1.081], [.62, 1.074]], [[-.62, 1.062], [0, 1.069], [.62, 1.062]], METAL, 2, inside);
    for (const y of [.940, .870, .800]) {
      line(kit, shape.nose, [[-.60, y], [0, y + .003], [.60, y]], .012, METAL, 2, inside);
      for (const s of [-1, 1]) line(kit, shape.nose, [[s * .20, y + .003], [s * .40, y + .002]], .026, METAL, 3, inside);
    }
    pair(kit, shape.nose, [[.790, .872], [.885, .868]], [[.790, .822], [.885, .822]], '#5a6166', 3, inside);
    ribs(kit, shape.nose, [-.56, .455], [.56, .535], 2, 'x', .010, '#3b4045', 2, inside);
  }
  // Lower opening over a bright lip.
  strip(kit, shape.nose, [[-.56, .560], [0, .565], [.56, .560]], [[-.72, .435], [0, .435], [.72, .435]], BLACK, 1, inside);
  if (!lean) line(kit, shape.nose, [[-.86, .425], [-.62, .422], [0, .420], [.62, .422], [.86, .425]], .024, METAL, 2, inside);

  // Tall tail lamps fill the corners from the glass to the bumper.
  // The lighter forms bend where their coarse corner does.
  const lampTop: P2[] = [[.79, 1.370], [.91, 1.368], [.985, 1.355], [1.14, 1.310]], lampLow: P2[] = [[.79, .965], [.91, .985], [.985, 1.000], [1.14, 1.050]];
  const bends = (points: P2[]) => lean ? points.filter((_, i) => i !== 1) : points;
  pair(kit, shape.tail, bends(lampTop), bends(lampLow), near ? BLACK : TAIL, near ? 1 : 3, back);
  if (near) {
    pair(kit, shape.tail, [[.802, 1.352], [.92, 1.350], [1.10, 1.296]], [[.802, .985], [.92, 1.002], [1.10, 1.066]], TAIL, 3, back);
    pair(kit, shape.tail, [[.855, 1.185], [.95, 1.182]], [[.855, 1.025], [.95, 1.040]], '#b9b7b2', 5, back);
  }
  strip(kit, shape.tail, [[-.60, 1.325], [0, 1.330], [.60, 1.325]], [[-.62, 1.268], [0, 1.270], [.62, 1.268]], near ? BLACK : METAL, 1, back);
  if (!lean) strip(kit, shape.tail, [[-.26, 1.130], [.26, 1.130]], [[-.23, .930], [.23, .930]], SHADE, 1, back);
  if (near) {
    strip(kit, shape.tail, [[-.50, 1.306], [0, 1.310], [.50, 1.306]], [[-.50, 1.288], [0, 1.291], [.50, 1.288]], METAL, 2, back);
    strip(kit, shape.tail, [[-.155, 1.095], [.155, 1.095]], [[-.155, .965], [.155, .965]], '#d5d6d2', 2, back);
    strip(kit, shape.tail, [[-.70, .800], [0, .802], [.70, .800]], [[-.70, .772], [0, .774], [.70, .772]], BLACK, 1, back);
    line(kit, shape.tail, [[-.775, 1.350], [-.775, 1.00], [-.72, .800]], .012, SHADE, 1, back);
    line(kit, shape.tail, [[.775, 1.350], [.775, 1.00], [.72, .800]], .012, SHADE, 1, back);
    pair(kit, shape.tail, [[.50, .510], [.72, .508]], [[.50, .478], [.72, .478]], TAIL, 2, back);
    line(kit, shape.back, [[-.04, 1.445], [-.40, 1.462]], .022, BLACK, 2, back);
  }
  // A body-colour lip stands out over the rear glass.
  const lip = (z: number, y: number, t: number, w: number) => lean ? [[-w, y - t - .03, z], [w, y - t - .03, z], [w, y - .03, z], [-w, y - .03, z]] : [[-w, y - t - .035, z], [0, y - t, z], [w, y - t - .035, z], [w, y - .035, z], [0, y, z], [-w, y - .035, z]];
  kit.skin([lip(-2.475, 1.812, .034, .700), lip(-2.16, 1.848, .060, .715)], '#ffffff');
  if (near) kit.skin([[[-.022, 1.86, .16], [.022, 1.86, .16], [0, 1.942, .06]], [[-.022, 1.87, -.06], [.022, 1.87, -.06], [0, 1.935, -.06]]], BLACK);
  return packCar(kit);
}
