// Three-row SUV in the shape of the 2027 Kia Telluride S AWD. No badges or lettering.
// Sources, measurements and estimates: docs/road-three-row-suv.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, pair, ribs, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { archTrim, carShell, shut, type Shell } from './car-body';

export const THREE_ROW_SUV = { length: 5.060, width: 1.989, height: 1.775, wheelbase: 2.970 };
const half = THREE_ROW_SUV.length / 2;
const FRONT = half - .90, REAR = FRONT - THREE_ROW_SUV.wheelbase;

/** Colours Kia shows for the 2027 Telluride. Hex values are estimated from photographs. */
export const THREE_ROW_SUV_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Glacial White Pearl', hex: '#dcdedb' },
  black: { name: 'Ebony Black', hex: '#25262a' },
  silver: { name: 'Ivory Silver', hex: '#b9bab2' },
  grey: { name: 'Wolf Gray', hex: '#7d8386' },
  panthera: { name: 'Panthera Metal', hex: '#6b6862' },
  blue: { name: 'Midnight Lake Blue', hex: '#5e6972' },
  green: { name: 'Black Jade Green', hex: '#4c594c' },
  brown: { name: 'Terrain Brown', hex: '#5d5349' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .381, arch: .445, rocker: .29, crown: 6, sill: TRIM, tub: .86,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.235, 1.225, .905, .900, .945, .52, .930],
    [-2.10, 1.255, 1.245, .950, .920, .984, .51, .965],
    [REAR, 1.260, 1.250, .962, .930, .994, .50, .978],
    [-.30, 1.245, 1.235, .962, .930, .986, .49, .958],
    [.60, 1.240, 1.220, .962, .930, .986, .49, .958],
    [1.05, 1.250, 1.205, .960, .930, .989, .49, .966],
    [FRONT, 1.222, 1.172, .950, .920, .994, .50, .978],
    [2.10, 1.170, 1.125, .925, .900, .972, .51, .958],
    [half, 1.100, 1.065, .900, .860, .945, .51, .935],
  ],
  nose: { face: [[.29, 2.44], [.40, 2.515], [.60, 2.53], [.71, 2.522], [1.00, 2.495], [1.07, 2.47], [1.12, 2.40]], depth: .27, round: 4.2, trim: .41, rows: [.41, .60] },
  tail: { face: [[.29, -2.44], [.42, -2.51], [.58, -2.53], [.63, -2.50], [.90, -2.49], [1.15, -2.485], [1.25, -2.45]], depth: .17, round: 4, trim: .60, rows: [.42, .60, .64] },
  cabin: {
    screen: [[1.18, 1.30], [1.27, 1.19], [1.45, .955], [1.655, .66], [1.70, .54]],
    back: [[1.22, -2.455], [1.30, -2.41], [1.50, -2.255], [1.65, -2.15]],
    screenDepth: .22, backDepth: .10, round: 3.4,
    roof: [[-2.04, 1.675, 1.632, .705], [-1.45, 1.712, 1.668, .728], [-.45, 1.735, 1.690, .742], [.15, 1.728, 1.682, .740], [.44, 1.702, 1.655, .728]],
    inset: .022, screenWidth: .91, backWidth: .90, backGlass: [.06, .93], pillar: BLACK, backPillar: BLACK,
  },
  low: { body: [-.30, 1.05], roof: [-1.45, -.20], lean: { body: [], roof: [-.20] } },
};

export function roadThreeRowSuvGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  if (!lean) archTrim(kit, shell, shape, .105);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .862, z, { r: .381, w: .255, rim: .285, spokes: 6, hub: .030, tip: .062, cap: .125, far: '#6f7377' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.25, -.3];
    // One long black band of glass, square at the back, with a painted panel behind it.
    const top: P2[] = near ? [[-1.655, 1.622], [-.60, 1.652], [.15, 1.648], [.47, 1.630], [1.05, 1.262]] : [[-1.655, 1.622], [-.20, 1.652], [.47, 1.630], [1.05, 1.262]];
    const low: P2[] = near ? [[-1.80, 1.262], [-.60, 1.252], [.15, 1.240], [.47, 1.236], [1.05, 1.222]] : [[-1.80, 1.262], [-.20, 1.250], [.47, 1.236], [1.05, 1.222]];
    strip(kit, side, top, low, near ? BLACK : GLASS, 1, away);
    // The black band carries on over the painted panel to the rear glass.
    strip(kit, side, [[-2.10, 1.622], [-1.655, 1.622]], [[-2.155, 1.545], [-1.685, 1.548]], BLACK, 1, away);
    if (near) {
      strip(kit, side, [[-1.655, 1.598], [-1.125, 1.612]], [[-1.765, 1.288], [-1.145, 1.284]], GLASS, 2, away);
      strip(kit, side, [[-1.035, 1.614], [-.175, 1.622]], [[-1.055, 1.283], [-.115, 1.274]], GLASS, 2, away);
      strip(kit, side, [[-.055, 1.622], [.20, 1.616], [.42, 1.592], [.90, 1.285]], [[.005, 1.272], [.20, 1.268], [.42, 1.264], [.90, 1.254]], GLASS, 2, away);
    } else for (const [z, z1] of [[-1.10, -1.08], [-.05, -.12]]) line(kit, side, [[z, 1.272], [z1, 1.618]], .095, BLACK, 2, away);
    mirror(kit, s * .955, 1.285, .76, { w: .20, h: .155, l: .19 });
    // Bright step along the sill, and the notches over each arch.
    if (!lean) line(kit, side, [[REAR + .575, .425], [FRONT - .575, .425]], .055, METAL, 2, [0, .5, 0]);
    if (near) {
      for (const z of [REAR, FRONT]) strip(kit, side, [[z - .035, 1.035], [z + .035, 1.035]], [[z - .035, .90], [z + .035, .90]], BLACK, 3, [0, .6, z]);
      for (const z of [-.86, .20]) {
        line(kit, side, [[z - .12, 1.092], [z + .12, 1.088]], .050, SHADE, 1);
        line(kit, side, [[z - .108, 1.092], [z + .108, 1.088]], .030, '#ffffff', 2);
      }
      for (const z of [REAR + .82, FRONT - .82]) line(kit, side, [[z - .13, .395], [z + .13, .395]], .05, BLACK, 3, [0, .5, 0]);
      line(kit, side, [[half - .30, .47], [half - .43, .47]], .045, AMBER, 2, [0, .5, 2]);
      line(kit, side, [[-half + .22, .585], [-half + .42, .575]], .035, TAIL, 2, [0, .5, -2]);
    }
    // Raised roof rail.
    const bar = (z: number, y: number) => [[-.020, 0], [.020, 0], [.016, .030], [-.016, .030]].map(([dx, dy]) => [s * .672 + dx, y + dy, z]);
    if (!lean) kit.skin(near ? [bar(-1.95, 1.640), bar(-1.62, 1.728), bar(-.55, 1.745), bar(.02, 1.735), bar(.32, 1.672)] : [bar(-1.80, 1.710), bar(.12, 1.725)], BLACK);
  }
  if (near) {
    shut(kit, shape, [[-.055, 1.232], [-.075, .93], [-.075, .50]]);
    shut(kit, shape, [[1.09, 1.195], [1.045, .93], [1.045, .50]]);
    shut(kit, shape, [[-1.14, 1.242], [-1.12, .93], [-.95, .74]]);
    for (const s of [-1, 1]) line(kit, shape.hood, [[s * .84, 1.15], [s * .83, 1.65], [s * .79, 2.10]], .012, undefined, 2);
  }

  const inside = [0, .7, 1.3], back = [0, .9, -1.3];
  // Upper face: one gloss black band across the car, dropping at each end into the tall lamps.
  strip(kit, shape.nose, [[-.80, 1.045], [-.55, 1.048], [.55, 1.048], [.80, 1.045]], [[-.80, .735], [-.55, .740], [.55, .740], [.80, .735]], BLACK, 1, inside);
  pair(kit, shape.nose, [[.80, 1.045], [.885, 1.040], [.945, 1.036], [1.10, 1.030]], [[.80, .625], [.885, .625], [.945, .630], [1.10, .640]], BLACK, 1, inside);
  // Black drop beside the painted bumper panel.
  pair(kit, shape.nose, [[.765, .74], [.855, .74]], [[.765, .41], [.835, .41]], BLACK, 2, inside);
  if (near) {
    for (const s of [-1, 1]) for (const x of [.36, .48, .60, .72]) line(kit, shape.nose, [[s * x, 1.020], [s * x, .755]], .034, '#4a4f54', 2, inside);
    ribs(kit, shape.nose, [-.30, .775], [.30, 1.00], 3, 'x', .012, '#3d4247', 2, inside);
  }
  // C-shaped running lamps: an inner blade, an outer blade and a foot joining them.
  pair(kit, shape.nose, [[.815, 1.020], [.842, 1.020]], [[.815, .70], [.842, .70]], HEAD, 2, inside);
  pair(kit, shape.nose, [[.975, 1.015], [1.012, 1.013]], [[.975, .665], [1.012, .665]], HEAD, 2, inside);
  if (near) {
    pair(kit, shape.nose, [[.862, .705], [.975, .705]], [[.862, .668], [.975, .668]], HEAD, 2, inside);
    pair(kit, shape.nose, [[.868, .985], [.950, .985]], [[.868, .760], [.950, .760]], '#767d83', 2, inside);
  }
  // Lower grille in a bright frame.
  if (!lean) strip(kit, shape.nose, [[-.755, .490], [0, .500], [.755, .490]], [[-.72, .335], [0, .330], [.72, .335]], METAL, near ? 1 : 2, inside);
  strip(kit, shape.nose, [[-.630, .475], [0, .482], [.630, .475]], [[-.600, .365], [0, .362], [.600, .365]], BLACK, 2, inside);

  // Tail: slim vertical lamps at the corners, a plain tailgate, a deep black bumper.
  pair(kit, shape.tail, [[.795, 1.125], [.90, 1.115], [.94, 1.10], [.985, 1.075]], [[.795, .650], [.90, .650], [.94, .660], [.985, .670]], BLACK, 1, back);
  pair(kit, shape.tail, [[.812, 1.045], [.840, 1.045]], [[.812, .672], [.840, .672]], TAIL, 2, back);
  pair(kit, shape.tail, [[.875, 1.095], [.930, 1.085]], [[.875, .672], [.930, .680]], TAIL, 2, back);
  if (near) strip(kit, shape.tail, [[-.66, .525], [0, .530], [.66, .525]], [[-.64, .465], [0, .462], [.64, .465]], '#83888c', 1, back);
  if (near) pair(kit, shape.tail, [[.50, .520], [.67, .518]], [[.50, .472], [.67, .472]], TAIL, 2, back);
  strip(kit, shape.tail, [[-.30, .985], [.30, .985]], [[-.27, .780], [.27, .780]], SHADE, 1, back);
  if (near) {
    strip(kit, shape.tail, [[-.155, .945], [.155, .945]], [[-.155, .855], [.155, .855]], '#d5d6d2', 2, back);
    line(kit, shape.tail, [[-.795, .650], [0, .645], [.795, .650]], .014, SHADE, 1, back);
    line(kit, shape.tail, [[-.80, 1.075], [0, 1.085], [.80, 1.075]], .010, SHADE, 1, back);
    line(kit, shape.back, [[-.03, 1.325], [.34, 1.345]], .022, BLACK, 2, back);
  }
  // Roof lip over the rear glass, in body colour.
  const lip = (z: number, y: number, w: number) => [[-w, y - .038, z], [w, y - .038, z], [w * .97, y, z], [-w * .97, y, z]];
  kit.skin([lip(-2.265, 1.638, .665), lip(-1.96, 1.692, .670)], '#ffffff');
  return packCar(kit);
}
