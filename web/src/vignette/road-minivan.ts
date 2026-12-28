// Minivan in the shape of the 2026 Honda Odyssey EX-L. No badges or lettering.
// Sources, measurements and estimates: docs/road-minivan.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, ribs, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { carShell, shut, type Shell } from './car-body';

export const MINIVAN = { length: 5.212, width: 1.994, height: 1.768, wheelbase: 3.0 };
const half = MINIVAN.length / 2;
const FRONT = half - .97, REAR = FRONT - MINIVAN.wheelbase;

/** Honda's 2026 Odyssey colours. Hex values are estimates. */
export const MINIVAN_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Platinum White Pearl', hex: '#dddfdb' },
  black: { name: 'Crystal Black Pearl', hex: '#26282b' },
  steel: { name: 'Modern Steel Metallic', hex: '#66696b' },
  silver: { name: 'Solar Silver Metallic', hex: '#b9bdbe' },
  sonic: { name: 'Sonic Gray Pearl', hex: '#7c868a' },
  blue: { name: 'Smoke Blue Pearl', hex: '#5c6c78' },
  red: { name: 'Radiant Red Metallic II', hex: '#8f1f26' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .370, arch: .410, rocker: .25, crown: 2.8, sill: TRIM, tub: .90,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x. The crease dips along the doors.
  body: [
    [-half, 1.170, 1.140, .860, .800, .925, .36, .915],
    [-2.10, 1.190, 1.160, .930, .840, .972, .34, .962],
    [REAR, 1.170, 1.140, .952, .860, .992, .31, .982],
    [-.65, 1.200, 1.172, .955, .680, .985, .29, .975],
    [.00, 1.160, 1.135, .952, .580, .985, .285, .975],
    [.75, 1.120, 1.075, .948, .660, .985, .285, .975],
    [1.30, 1.180, 1.040, .942, .780, .988, .29, .978],
    [FRONT, 1.145, 1.000, .930, .800, .992, .29, .982],
    [2.00, 1.050, .940, .892, .740, .965, .30, .955],
    [2.30, .955, .872, .830, .660, .925, .31, .920],
    [half, .865, .800, .760, .580, .870, .32, .875],
  ],
  nose: { face: [[.25, 2.47], [.33, 2.600], [.55, 2.606], [.645, 2.590], [.70, 2.540], [.80, 2.515], [.87, 2.465], [.94, 2.32]], depth: .41, round: 2.3, trim: .29, rows: [.29, .55, .70] },
  tail: { face: [[.25, -2.42], [.40, -2.585], [.52, -2.606], [.61, -2.590], [.68, -2.515], [.90, -2.508], [1.09, -2.525], [1.16, -2.49]], depth: .32, round: 2.8, trim: .36, rows: [.36, .52, .61, .68] },
  cabin: {
    screen: [[1.150, 1.53], [1.300, 1.25], [1.470, .93], [1.610, .60], [1.665, .42]],
    back: [[1.150, -2.475], [1.280, -2.39], [1.450, -2.26], [1.600, -2.17], [1.660, -2.13]],
    screenDepth: .27, backDepth: .12, round: 2.6,
    roof: [[-2.02, 1.665, 1.605, .640], [-1.36, 1.712, 1.650, .665], [-.65, 1.730, 1.664, .678], [-.15, 1.718, 1.650, .678], [.20, 1.690, 1.615, .668]],
    inset: .020, screenWidth: .91, backWidth: .88, backGlass: [.10, .96], backPillar: BLACK,
  },
  low: { rows: [.52], body: [-.65, .75], roof: [-1.36, -.15], lean: { body: [], roof: [-.65] } },
};

export function roadMinivanGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .854, z, { r: .370, w: .235, rim: .245, spokes: 10, hub: .018, tip: .034, far: '#878c90' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.2, -.3];
    // The glass drops behind the third row and runs on to the tailgate under a body-colour blade.
    const skip = near ? [] : lean ? [1, 2, 4, 6] : [1, 4];
    const keep = (points: P2[]) => points.filter((_, i) => !skip.includes(i));
    strip(kit, side, keep([[-2.265, 1.290], [-1.99, 1.325], [-1.83, 1.420], [-1.62, 1.545], [-1.249, 1.606], [-.35, 1.622], [.10, 1.592], [.55, 1.492], [.95, 1.330], [1.34, 1.085]]),
      keep([[-2.265, 1.178], [-1.99, 1.175], [-1.83, 1.172], [-1.62, 1.166], [-1.249, 1.162], [-.35, 1.176], [.10, 1.148], [.55, 1.110], [.95, 1.075], [1.34, 1.056]]), near ? BLACK : GLASS, 1, away);
    if (near) {
      strip(kit, side, [[-1.72, 1.420], [-1.55, 1.520], [-1.090, 1.572]], [[-1.95, 1.232], [-1.55, 1.222], [-1.170, 1.216]], GLASS, 2, away);
      strip(kit, side, [[-.885, 1.582], [-.095, 1.588]], [[-.855, 1.222], [-.115, 1.205]], GLASS, 2, away);
      strip(kit, side, [[.105, 1.556], [.45, 1.488], [.885, 1.322]], [[.165, 1.178], [.45, 1.152], [.960, 1.108]], GLASS, 2, away);
      strip(kit, side, [[.945, 1.285], [1.200, 1.140]], [[1.005, 1.104], [1.200, 1.092]], GLASS, 2, away);
      // The bright line under the glass kicks up over the sliding door. The door's track runs behind it.
      line(kit, side, [[-2.270, 1.170], [-1.249, 1.152], [-1.00, 1.158], [-.65, 1.182], [-.35, 1.172], [.10, 1.140], [.75, 1.084], [1.35, 1.046]], .022, METAL, 3, away);
      line(kit, side, [[-2.22, 1.108], [-1.60, 1.098], [-1.17, 1.092]], .020, BLACK, 1);
      for (const z of [-.42, .02]) {
        line(kit, side, [[z - .14, .985], [z + .14, .975]], .050, SHADE, 1);
        line(kit, side, [[z - .13, 1.002], [z + .13, .992]], .014, BLACK, 2);
      }
      line(kit, side, [[-.92, .272], [1.20, .272]], .022, METAL, 1);
    } else {
      for (const [z, z1, w] of [[-1.17, -1.07, .15], [.00, -.03, .13]]) line(kit, side, [[z, 1.165], [z1, 1.610]], w, BLACK, 2, away);
      if (!lean) line(kit, side, [[-2.27, 1.165], [-1.00, 1.155], [-.50, 1.178], [.75, 1.080], [1.35, 1.043]], .026, METAL, 3, away);
    }
    mirror(kit, s * .930, 1.165, .95, { w: .215, h: .175, l: .20, cap: near ? BLACK : undefined });
  }
  if (near) {
    shut(kit, shape, [[1.190, 1.050], [1.185, .76], [1.165, .55], [1.110, .30]]);
    shut(kit, shape, [[.060, 1.120], [.075, .585], [.075, .30]]);
    shut(kit, shape, [[-1.165, 1.130], [-1.130, .95], [-1.070, .78], [-1.020, .68], [-.905, .50], [-.870, .30]]);
    for (const s of [-1, 1]) line(kit, shape.hood, [[s * .60, 2.20], [s * .72, 1.90], [s * .76, 1.58]], .012, undefined, s < 0 ? 1 : 2);
  }

  const inside = [0, .7, 1.4], back = [0, .8, -1.4];
  // One dark brow runs lamp to lamp over the six-sided grille.
  if (!lean) strip(kit, shape.nose, [[-.86, .872], [-.45, .846], [0, .840], [.45, .846], [.86, .872]], [[-.86, .846], [-.45, .812], [0, .806], [.45, .812], [.86, .846]], BLACK, 3, inside);
  strip(kit, shape.nose, [[-.43, .815], [0, .818], [.43, .815]], [[-.50, .715], [0, .715], [.50, .715]], BLACK, 1, inside);
  strip(kit, shape.nose, [[-.50, .715], [0, .715], [.50, .715]], [[-.405, .600], [0, .596], [.405, .600]], BLACK, 1, inside);
  // Wide lamps: tall at the grille's shoulder, running back along the wing. Low's corner bends once more.
  const low = (points: P2[]) => near || lean ? points.filter(([x]) => x !== .90) : points;
  pair(kit, shape.nose, low([[.40, .820], [.62, .848], [.80, .872], [.90, .884], [1.18, .918]]), low([[.52, .685], [.62, .688], [.80, .752], [.90, .786], [1.18, .880]]), BLACK, near || lean ? 2 : 3, inside);
  pair(kit, shape.nose, low([[.45, .796], [.62, .820], [.80, .848], [.90, .864], [1.10, .895]]), low([[.535, .712], [.62, .720], [.80, .782], [.90, .812], [1.10, .872]]), HEAD, near || lean ? 3 : 4, inside);
  if (near) {
    pair(kit, shape.nose, [[.50, .772], [.62, .784], [.80, .814]], [[.55, .728], [.62, .734], [.80, .796]], '#8b9197', 4, inside);
    strip(kit, shape.nose, [[-.415, .775], [0, .778], [.415, .775]], [[-.44, .748], [0, .750], [.44, .748]], '#3b4045', 2, inside);
    ribs(kit, shape.nose, [-.41, .61], [.41, .735], 2, 'x', .014, '#3b4045', 3, inside);
    strip(kit, shape.nose, [[-.46, .570], [0, .572], [.46, .570]], [[-.44, .545], [0, .545], [.44, .545]], BLACK, 1, inside);
    pair(kit, shape.nose, [[.80, .450], [.87, .455]], [[.80, .405], [.87, .410]], '#8b9197', 3, inside);
    pair(kit, shape.nose, [[1.36, .695], [1.48, .690]], [[1.36, .655], [1.48, .655]], AMBER, 1, inside);
  }
  strip(kit, shape.nose, [[-.69, .420], [0, .424], [.69, .420]], [[-.60, .292], [0, .288], [.60, .292]], BLACK, 1, inside);
  if (!lean) pair(kit, shape.nose, [[.76, .545], [.85, .553], [.92, .560]], [[.79, .310], [.85, .310], [.95, .310]], BLACK, 1, inside);

  // Low lamps bend where the coarse corner does.
  const knot = near || lean ? .74 : .87;
  // Tail lamps: broad at the corner, one blade in along the tailgate and a point along the side.
  pair(kit, shape.tail, [[.42, 1.062], [knot, 1.088], [.945, 1.098], [1.38, 1.080]], [[.42, 1.005], [knot, .895], [.945, .895], [1.38, 1.050]], TAIL, 2, back);
  strip(kit, shape.tail, [[-.44, 1.068], [0, 1.074], [.44, 1.068]], [[-.44, 1.010], [0, 1.012], [.44, 1.010]], BLACK, 1, back);
  if (near) {
    strip(kit, shape.tail, [[-.52, 1.052], [0, 1.056], [.52, 1.052]], [[-.52, 1.034], [0, 1.038], [.52, 1.034]], METAL, 3, back);
    pair(kit, shape.tail, [[.44, 1.000], [.66, 1.000]], [[.52, .950], [.68, .925]], '#b9b7b2', 3, back);
    strip(kit, shape.tail, [[-.155, .970], [.155, .970]], [[-.155, .845], [.155, .845]], '#d5d6d2', 2, back);
    line(kit, shape.tail, [[-.70, .885], [-.62, .665], [0, .655], [.62, .665], [.70, .885]], .012, SHADE, 1, back);
    pair(kit, shape.tail, [[.835, .640], [.885, .640]], [[.835, .430], [.885, .430]], TAIL, 2, back);
    strip(kit, shape.tail, [[-.70, .492], [0, .500], [.70, .492]], [[-.70, .462], [0, .470], [.70, .462]], METAL, 1, back);
    line(kit, shape.back, [[-.06, 1.225], [-.46, 1.212]], .020, BLACK, 2, back);
  }
  // The spoiler carries the roof's own surface on past the glass.
  const lip = (z: number, y: number, t: number, w: number) => lean ? [[-w, y - t - .03, z], [w, y - t - .03, z], [w, y - .03, z], [-w, y - .03, z]] : [[-w, y - t - .045, z], [0, y - t, z], [w, y - t - .045, z], [w, y - .045, z], [0, y, z], [-w, y - .045, z]];
  kit.skin([lip(-2.265, 1.655, .028, .610), lip(-1.98, 1.682, .060, .625)], '#ffffff');
  if (near) kit.skin([[[-.022, 1.68, -1.86], [.022, 1.68, -1.86], [0, 1.768, -1.86]], [[-.022, 1.69, -1.66], [.022, 1.69, -1.66], [0, 1.712, -1.66]]], '#ffffff');
  return packCar(kit);
}
