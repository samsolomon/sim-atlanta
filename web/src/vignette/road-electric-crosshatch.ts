// Electric crossover hatch in the shape of the 2026 Hyundai IONIQ 5 SEL. No badges or lettering.
// Sources, measurements and estimates: docs/road-electric-crosshatch.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { archTrim, carShell, shut, type Shell } from './car-body';

export const ELECTRIC_CROSSHATCH = { length: 4.656, width: 1.890, height: 1.600, wheelbase: 3.000 };
const half = ELECTRIC_CROSSHATCH.length / 2;
const FRONT = half - .85, REAR = FRONT - ELECTRIC_CROSSHATCH.wheelbase;

/** Hyundai's names for 2026 IONIQ 5 colours. Hex values are estimates. */
export const ELECTRIC_CROSSHATCH_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Atlas White', hex: '#dddfdc' },
  black: { name: 'Abyss Black', hex: '#25272a' },
  grey: { name: 'Cyber Gray', hex: '#75797b' },
  sage: { name: 'Sage Silver Matte', hex: '#a5aaa1' },
  blue: { name: 'Lucid Blue Pearl', hex: '#4d5f63' },
  red: { name: 'Ultimate Red', hex: '#94201f' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .370, arch: .412, rocker: .215, crown: 3, sill: TRIM, tub: .84,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.030, 1.020, .800, .850, .880, .40, .880],
    [-2.00, 1.085, 1.075, .870, .930, .930, .39, .925],
    [REAR, 1.125, 1.110, .885, .960, .943, .385, .935],
    [-.80, 1.110, 1.095, .885, .925, .938, .380, .915],
    [.10, 1.070, 1.055, .885, .880, .936, .375, .910],
    [.90, 1.045, 1.015, .882, .840, .938, .375, .918],
    [FRONT, 1.000, .945, .868, .810, .943, .38, .932],
    [1.95, .915, .850, .815, .740, .915, .38, .915],
    [half, .800, .765, .740, .650, .860, .36, .880],
  ],
  nose: { face: [[.215, 2.255], [.29, 2.305], [.42, 2.320], [.60, 2.315], [.655, 2.300], [.68, 2.262], [.78, 2.248], [.84, 2.17]], depth: .34, round: 2.6, trim: .30, rows: [.30, .45, .60, .67] },
  tail: { face: [[.215, -2.24], [.30, -2.305], [.45, -2.320], [.60, -2.312], [.86, -2.295], [.885, -2.262], [1.01, -2.250], [1.06, -2.20]], depth: .30, round: 3.0, trim: .42, rows: [.30, .42, .45, .60, .87] },
  cabin: {
    screen: [[1.020, 1.290], [1.120, 1.120], [1.300, .820], [1.450, .550], [1.535, .370]],
    back: [[1.010, -2.235], [1.110, -2.070], [1.300, -1.790], [1.500, -1.545]],
    screenDepth: .24, backDepth: .13, round: 2.8,
    roof: [[-1.42, 1.520, 1.465, .605], [-1.00, 1.568, 1.505, .635], [-.35, 1.600, 1.532, .655], [.08, 1.586, 1.520, .655], [.24, 1.565, 1.498, .648]],
    inset: .020, screenWidth: .92, backWidth: .86, backGlass: [.34, .95],
  },
  low: { rows: [.45], body: [-.80, .90], roof: [-1.00, -.20], lean: { body: [.90], roof: [-.35] } },
};

export function roadElectricCrosshatchGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  if (!lean) archTrim(kit, shell, shape, .075);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .823, z, { r: .370, w: .235, rim: .262, spokes: 5, hub: .020, tip: .082, cap: .085, far: '#7c8286' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.15, -.3];
    const thin = (points: P2[]) => near ? points : points.filter((_, i) => i !== 1 && i !== 3);
    const top = thin([[-.960, 1.452], [-.55, 1.478], [-.150, 1.476], [.120, 1.416], [.500, 1.262], [.930, 1.040]]);
    const low = thin([[-1.360, 1.120], [-.55, 1.092], [-.150, 1.074], [.120, 1.062], [.500, 1.046], [.930, 1.028]]);
    strip(kit, side, top, low, near ? BLACK : GLASS, 1, away);
    if (near) {
      strip(kit, side, [[-.945, 1.424], [-.55, 1.450], [-.345, 1.451]], [[-1.265, 1.144], [-.55, 1.120], [-.275, 1.111]], GLASS, 2, away);
      strip(kit, side, [[-.215, 1.450], [.115, 1.390], [.485, 1.240], [.800, 1.078]], [[-.145, 1.105], [.115, 1.094], [.485, 1.078], [.800, 1.064]], GLASS, 2, away);
      line(kit, side, [[-.700, 1.440], [-.780, 1.130]], .022, BLACK, 3, away);
      // The crease falling forward from the tail lamp.
      line(kit, side, [[-1.900, .990], [-1.10, .945], [-.10, .890], [.880, .835]], .012, undefined, 1);
      for (const [z, y] of [[-1.140, .915], [-.135, .855]]) {
        line(kit, side, [[z - .105, y + .003], [z + .105, y - .003]], .044, SHADE, 1);
        line(kit, side, [[z - .097, y + .003], [z + .097, y - .003]], .028, '#ffffff', 2);
      }
    } else if (!lean) line(kit, side, [[-.245, 1.085], [-.275, 1.470]], .080, BLACK, 2, away);
    else line(kit, side, [[-.215, 1.082], [-.265, 1.462]], .080, BLACK, 2, away);
    mirror(kit, s * .888, 1.090, .640, { w: .205, h: .130, l: .200 });
  }
  if (near) {
    shut(kit, shape, [[.955, 1.020], [.930, .80], [.900, .55], [.880, .385]]);
    shut(kit, shape, [[-.190, 1.078], [-.180, .72], [-.170, .385]]);
    shut(kit, shape, [[-1.390, 1.118], [-1.310, 1.00], [-1.260, .84]]);
    // The clamshell hood's edge drops to the wing.
    for (const s of [-1, 1]) line(kit, shape.side(s), [[1.080, 1.000], [1.200, .900], [1.235, .800]], .012, undefined, 1, [0, .6, 1]);
  }

  const inside = [0, .6, 1.2], back = [0, .8, -1.2];
  // Low's nose turns the corner in two steps, so its lamps need a vertex at each.
  const corner = (points: P2[]) => lean ? points.filter(([x]) => x !== .865) : points;
  // One dark band across the nose with square lamps at its ends, over a bright line.
  strip(kit, shape.nose, [[-.62, .770], [0, .776], [.62, .770]], [[-.62, .682], [0, .682], [.62, .682]], BLACK, 1, inside);
  pair(kit, shape.nose, near ? [[.62, .770], [.86, .768], [1.12, .765]] : corner([[.62, .770], [.80, .768], [.865, .768], [1.12, .765]]), near ? [[.62, .682], [.86, .690], [1.12, .728]] : corner([[.62, .682], [.80, .688], [.865, .692], [1.12, .728]]), BLACK, 1, inside);
  if (near) {
    pair(kit, shape.nose, [[.440, .760], [.560, .760]], [[.440, .694], [.560, .694]], HEAD, 2, inside);
    pair(kit, shape.nose, [[.575, .757], [.720, .757]], [[.575, .697], [.720, .699]], '#9aa1a4', 2, inside);
    pair(kit, shape.nose, [[.735, .757], [.900, .756]], [[.735, .699], [.900, .706]], HEAD, 2, inside);
    pair(kit, shape.nose, [[.915, .755], [1.030, .752]], [[.915, .709], [1.030, .728]], AMBER, 2, inside);
  } else pair(kit, shape.nose, corner([[.440, .762], [.62, .761], [.80, .760], [.865, .759], [0.98, .757]]), corner([[.440, .692], [.62, .692], [.80, .698], [.865, .702], [0.98, .715]]), HEAD, 3, inside);
  line(kit, shape.nose, ([[near ? -1.02 : -.97, .706], [-.80, .664], [-.50, .650], [0, .645], [.50, .650], [.80, .664], [near ? 1.02 : .97, .706]] as P2[]).filter((_, i) => near || i !== 2 && i !== 4), near ? .032 : .036, METAL, near ? 2 : 3, inside);
  // Black lower band, then a bright skid plate round the intake.
  // The lighter forms need a vertex where their coarse corner bends, and a little more clearance.
  const bend = lean ? .735 : .57, lift = lean ? 1 : 0;
  strip(kit, shape.nose, near ? [[-.80, .470], [0, .474], [.80, .470]] : [[-.86, .440], [-bend, .470], [0, .474], [bend, .470], [.86, .440]],
    near ? [[-.92, .305], [0, .305], [.92, .305]] : [[-.86, .305], [-bend, .305], [0, .305], [bend, .305], [.86, .305]], BLACK, 1 + lift, inside);
  if (!lean) pair(kit, shape.nose, [[.44, .405], [.57, .400], [.86, .285]], [[.44, .285], [.57, .255], [.86, .245]], METAL, near ? 2 : 3, inside);
  if (near) line(kit, shape.nose, [[-.45, .390], [0, .393], [.45, .390]], .030, METAL, near ? 2 : 3, inside);
  if (near) {
    line(kit, shape.nose, [[-.48, .262], [0, .260], [.48, .262]], .022, METAL, 2, inside);
    pair(kit, shape.nose, [[.80, .425], [.90, .420]], [[.80, .380], [.90, .380]], '#b9bcba', 2, inside);
    strip(kit, shape.nose, [[-.012, .672], [.012, .672]], [[-.012, .622], [.012, .622]], BLACK, 3, inside);
  }

  // A full-width lamp under the hatch's edge, in a dark band, over a bright line.
  strip(kit, shape.tail, [[-.66, 1.004], [0, 1.008], [.66, 1.004]], [[-.66, .895], [0, .895], [.66, .895]], BLACK, 1, back);
  pair(kit, shape.tail, near ? [[.66, 1.004], [.84, 1.000], [1.00, .985]] : [[.66, 1.004], [lean ? .72 : .84, 1.000], [.93, .995]], near ? [[.66, .895], [.84, .900], [1.00, .925]] : [[.66, .895], [lean ? .72 : .84, .900], [.93, .915]], BLACK, 1, back);
  strip(kit, shape.tail, [[-.66, .986], [0, .990], [.66, .986]], [[-.66, .914], [0, .914], [.66, .914]], TAIL, 2, back);
  pair(kit, shape.tail, near ? [[.66, .986], [.84, .982], [.95, .975]] : [[.66, .986], [lean ? .72 : .84, .982], [.90, .980]], near ? [[.66, .914], [.84, .918], [.95, .932]] : [[.66, .914], [lean ? .72 : .84, .918], [.90, .928]], TAIL, 2, back);
  if (near) {
    for (const x of [-.55, -.33, -.11, .11, .33, .55]) line(kit, shape.tail, [[x, .992], [x, .910]], .010, BLACK, 3, back);
    line(kit, shape.tail, [[-.62, .950], [0, .952], [.62, .950]], .008, BLACK, 3, back);
    line(kit, shape.tail, [[-.90, .888], [-.55, .872], [0, .868], [.55, .872], [.90, .888]], .026, METAL, 2, back);
  }
  strip(kit, shape.tail, near ? [[-.70, .600], [0, .602], [.70, .600]] : [[-.86, .470], [-bend, .600], [0, .602], [bend, .600], [.86, .470]],
    near ? [[-.86, .420], [0, .420], [.86, .420]] : [[-.86, .420], [-bend, .420], [0, .420], [bend, .420], [.86, .420]], BLACK, 1 + lift, back);
  strip(kit, shape.tail, [[-.46, .432], [0, .435], [.46, .432]], [[-.56, .285], [0, .285], [.56, .285]], METAL, 2 + lift, back);
  if (near) {
    for (const y of [.560, .535, .510]) pair(kit, shape.tail, [[.50, y + .006], [.76, y + .006]], [[.50, y - .006], [.76, y - .006]], TAIL, 2, back);
    strip(kit, shape.tail, [[-.155, .590], [.155, .590]], [[-.155, .470], [.155, .470]], '#d5d6d2', 3, back);
    pair(kit, shape.tail, [[.06, .375], [.44, .372]], [[.06, .345], [.44, .342]], BLACK, 3, back);
    line(kit, shape.tail, [[-.56, .870], [-.56, .640], [0, .632], [.56, .640], [.56, .870]], .012, SHADE, 1, back);
  }
  // Roof spoiler over the raked glass.
  const lip = (z: number, y: number, t: number, w: number) => lean ? [[-w, y - t - .03, z], [w, y - t - .03, z], [w, y - .03, z], [-w, y - .03, z]] : [[-w, y - t - .035, z], [0, y - t, z], [w, y - t - .035, z], [w, y - .035, z], [0, y, z], [-w, y - .035, z]];
  kit.skin([lip(-1.790, 1.488, .030, .570), lip(-1.44, 1.530, .060, .590)], '#ffffff');
  if (near) kit.skin([[[-.022, 1.53, -1.22], [.022, 1.53, -1.22], [0, 1.608, -1.24]], [[-.022, 1.55, -1.02], [.022, 1.55, -1.02], [0, 1.570, -1.02]]], '#ffffff');
  return packCar(kit);
}
