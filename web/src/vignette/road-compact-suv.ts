// Compact SUV in the shape of the 2026 Honda CR-V EX-L AWD. No badges or lettering.
// Sources, measurements and estimates: docs/road-compact-suv.md.
import { AMBER, BLACK, GLASS, HEAD, METAL, SHADE, TAIL, TRIM, carKit, line, mirror, packCar, ribs, strip, wheel, type CarPaint, type P2 } from './car-parts';
import { archTrim, carShell, shut, type Shell } from './car-body';

export const COMPACT_SUV = { length: 4.694, width: 1.866, height: 1.689, wheelbase: 2.700 };
const half = COMPACT_SUV.length / 2;
const FRONT = half - .945, REAR = FRONT - COMPACT_SUV.wheelbase;

/** Honda's 2026 CR-V colours. Hex values are estimated from photographs. */
export const COMPACT_SUV_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Platinum White Pearl', hex: '#dddfdb' },
  black: { name: 'Crystal Black Pearl', hex: '#26282b' },
  meteorite: { name: 'Meteorite Gray Metallic', hex: '#6a6b67' },
  urban: { name: 'Urban Gray Pearl', hex: '#8d9294' },
  silver: { name: 'Solar Silver Metallic', hex: '#b9bdbe' },
  blue: { name: 'Canyon River Blue Metallic', hex: '#61737a' },
  red: { name: 'Radiant Red Metallic', hex: '#8f1f26' },
  green: { name: 'Ash Green Metallic', hex: '#66705f' },
};

const shell: Shell = {
  axles: [REAR, FRONT], tyre: .370, arch: .425, rocker: .275, crown: 5, sill: TRIM,
  // z, hood, shoulder y and x, crease y and x, door bottom y and x
  body: [
    [-half, 1.10, 1.085, .800, .860, .845, .50, .815],
    [-2.05, 1.175, 1.165, .862, .900, .912, .49, .880],
    [-1.60, 1.200, 1.190, .880, .930, .931, .47, .905],
    [-1.00, 1.190, 1.180, .884, .930, .929, .43, .888],
    [-.30, 1.165, 1.155, .884, .925, .925, .42, .882],
    [.40, 1.140, 1.128, .884, .920, .925, .42, .884],
    [.95, 1.150, 1.105, .882, .910, .929, .43, .895],
    [1.35, 1.128, 1.075, .876, .890, .932, .46, .908],
    [1.75, 1.080, 1.030, .850, .860, .922, .48, .900],
    [2.05, 1.012, .975, .812, .830, .890, .49, .872],
    [half, .925, .905, .770, .780, .850, .50, .840],
  ],
  nose: { face: [[.27, 2.245], [.36, 2.315], [.50, 2.345], [.62, 2.347], [.80, 2.335], [.90, 2.31], [.96, 2.25]], depth: .41, round: 2.7, trim: .50, rows: [.36, .50, .62] },
  tail: { face: [[.27, -2.22], [.40, -2.31], [.56, -2.347], [.66, -2.315], [.85, -2.31], [1.05, -2.285], [1.17, -2.20]], depth: .30, round: 3.2, trim: .62, rows: [.40, .62, .67] },
  cabin: {
    screen: [[1.06, 1.33], [1.16, 1.14], [1.35, .82], [1.555, .43], [1.62, .22]],
    back: [[1.14, -2.20], [1.20, -2.165], [1.40, -1.99], [1.55, -1.865]],
    screenDepth: .20, backDepth: .13, round: 2.6,
    roof: [[-1.80, 1.605, 1.555, .600], [-1.36, 1.655, 1.600, .632], [-.55, 1.689, 1.628, .655], [-.10, 1.680, 1.620, .655], [.05, 1.662, 1.600, .650], [.24, 1.625, 1.562, .640]],
    inset: .020, screenWidth: .90, backWidth: .80, backGlass: [.12, .97], backPillar: SHADE,
  },
  low: { body: [-.30, .95], roof: [-1.36, -.35], lean: { body: [], roof: [-.35] } },
};

export function roadCompactSuvGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), shape = carShell(kit, shell);
  const { near, lean } = kit;
  if (!lean) archTrim(kit, shell, shape, .088);
  for (const z of [REAR, FRONT]) for (const s of [-1, 1])
    wheel(kit, s * .806, z, { r: .370, w: .235, rim: .250, spokes: 10, hub: .018, tip: .027, far: '#8b9094' });

  for (const s of [-1, 1]) {
    const side = shape.side(s), away = [0, 1.2, -.2];
    // Bright surround, kinked up at the rear, with black pillars and three panes inside it.
    const keep = (points: P2[]) => near ? points : points.filter((_, i) => i !== 1 && i !== 4);
    const top = keep([[-1.50, 1.505], [-1.28, 1.545], [-.62, 1.578], [-.10, 1.572], [.12, 1.535], [.40, 1.400], [.90, 1.140]]);
    const low = keep([[-1.66, 1.335], [-1.40, 1.238], [-.62, 1.190], [-.10, 1.170], [.12, 1.162], [.40, 1.150], [.90, 1.128]]);
    if (!lean) strip(kit, side, top, low, METAL, 1, away);
    const inset = (points: P2[], dy: number): P2[] => points.map(([z, y], i) =>
      [z + (i === 0 ? .024 : i === points.length - 1 ? -.05 : 0), y + dy]);
    strip(kit, side, inset(top, -.020), inset(low, .018), near ? BLACK : GLASS, near ? 2 : 3, away);
    if (near) {
      strip(kit, side, [[-1.455, 1.475], [-1.27, 1.515], [-1.075, 1.530]], [[-1.61, 1.350], [-1.40, 1.270], [-1.20, 1.248]], GLASS, 3, away);
      strip(kit, side, [[-1.005, 1.535], [-.62, 1.548], [-.285, 1.545]], [[-1.115, 1.243], [-.62, 1.216], [-.235, 1.200]], GLASS, 3, away);
      strip(kit, side, [[-.185, 1.542], [-.10, 1.542], [.11, 1.503], [.40, 1.368], [.80, 1.172]], [[-.150, 1.196], [-.10, 1.195], [.11, 1.188], [.40, 1.176], [.80, 1.158]], GLASS, 3, away);
    } else for (const z of [-1.08, -.22]) line(kit, side, [[z - .02, z < -1 ? 1.262 : 1.205], [z + .03, z < -1 ? 1.520 : 1.545]], .085, BLACK, 3, away);
    mirror(kit, s * .880, 1.185, .62, { w: .185, h: .145, l: .17 });
    if (near) {
      line(kit, side, [[REAR + .52, .435], [.15, .435], [FRONT - .52, .435]], .026, METAL, 1, [0, .5, 0]);
      for (const z of [-1.0, -.02]) {
        line(kit, side, [[z - .125, 1.045], [z + .125, 1.040]], .040, SHADE, 1);
        line(kit, side, [[z - .115, 1.058], [z + .115, 1.053]], .016, BLACK, 2);
      }
      strip(kit, side, [[FRONT + .405, .72], [FRONT + .470, .56]], [[FRONT + .435, .735], [FRONT + .500, .575]], AMBER, 3);
    }
  }
  if (near) {
    shut(kit, shape, [[-.205, 1.150], [-.185, .925], [-.185, .43]]);
    shut(kit, shape, [[.98, 1.100], [.955, .91], [.955, .43]]);
    shut(kit, shape, [[-1.135, 1.178], [-1.10, .93], [-.99, .75]]);
    line(kit, shape.hood, [[-.76, 1.05], [-.77, 1.5], [-.70, 1.95]], .012);
    line(kit, shape.hood, [[.76, 1.05], [.77, 1.5], [.70, 1.95]], .012, undefined, 2);
  }

  const inside = [0, .7, 1.2], back = [0, .9, -1.2];
  // Hexagonal grille under a bright bar that runs into the slim lamps.
  strip(kit, shape.nose, [[-.57, .73], [-.50, .865], [0, .872], [.50, .865], [.57, .73]], [[-.57, .73], [-.44, .565], [0, .560], [.44, .565], [.57, .73]], BLACK, 2, inside);
  if (near) {
    ribs(kit, shape.nose, [-.50, .575], [.50, .865], 3, 'x', .014, '#454a4f', 3, inside);
    line(kit, shape.nose, [[-.57, .72], [-.44, .562], [0, .557], [.44, .562], [.57, .72]], .014, METAL, 3, inside);
  }
  if (!lean) line(kit, shape.nose, [[-.52, .882], [-.25, .889], [.25, .889], [.52, .882]], .026, METAL, 3, inside);
  for (const s of [-1, 1]) {
    const lamp = (a: P2[], b: P2[], colour: string, layer: number) =>
      strip(kit, shape.nose, a.map(([x, y]) => [s * x, y] as const), b.map(([x, y]) => [s * x, y] as const), colour, layer, inside);
    lamp([[.52, .892], [.70, .918], [.86, .940], [1.02, .955]], [[.555, .775], [.70, .812], [.86, .855], [1.02, .925]], BLACK, 2);
    lamp([[.525, .886], [.70, .911], [.86, .933], [1.01, .950]], [[.525, .858], [.70, .882], [.86, .905], [1.01, .936]], HEAD, 3);
    if (near) lamp([[.585, .848], [.70, .868], [.82, .888]], [[.595, .803], [.70, .828], [.82, .858]], '#8f979b', 3);
    // Corner vents.
    if (near) lamp([[.72, .520], [.86, .545]], [[.70, .450], [.89, .455]], BLACK, 2);
    if (near) lamp([[.86, .545], [.875, .70]], [[.89, .455], [.905, .70]], BLACK, 2);
  }
  strip(kit, shape.nose, [[-.66, .505], [0, .515], [.66, .505]], [[-.60, .385], [0, .380], [.60, .385]], BLACK, 2, inside);
  if (near) line(kit, shape.nose, [[-.86, .345], [-.62, .335], [0, .33], [.62, .335], [.86, .345]], .022, '#7e858a', 2, inside);

  // L-shaped tail lamps: a blade up each rear pillar and a foot across the tailgate.
  for (const s of [-1, 1]) {
    const on = (surface: typeof shape.tail, a: P2[], b: P2[], colour: string, layer: number) =>
      strip(kit, surface, a.map(([x, y]) => [s * x, y] as const), b.map(([x, y]) => [s * x, y] as const), colour, layer, back);
    on(shape.back, [[.67, 1.19], [.635, 1.34], [.59, 1.475]], near ? [[.90, 1.19], [.80, 1.34], [.70, 1.475]] : [[.838, 1.19], [.745, 1.34], [.655, 1.475]], TAIL, 2);
    on(shape.tail, [[.40, 1.075], [.62, 1.090], [.68, 1.162], [.84, 1.162], [1.02, 1.09]], [[.44, .995], [.62, .985], [.70, .985], [.84, .990], [1.02, 1.065]], TAIL, 2);
    if (near) {
      on(shape.tail, [[.60, 1.085], [.70, 1.10]], [[.60, 1.005], [.70, 1.005]], '#d9d6cf', 3);
      on(shape.tail, [[.50, .585], [.72, .590]], [[.50, .555], [.72, .558]], TAIL, 2);
    }
  }
  // Tailgate: licence recess, bumper line, roof spoiler.
  strip(kit, shape.tail, [[-.27, .985], [.27, .985]], [[-.24, .835], [.24, .835]], SHADE, 1, back);
  if (near) {
    strip(kit, shape.tail, [[-.155, .955], [.155, .955]], [[-.155, .865], [.155, .865]], '#d5d6d2', 2, back);
    line(kit, shape.tail, [[-.66, .99], [-.68, .80], [-.70, .67]], .012, SHADE, 1, back);
    line(kit, shape.tail, [[.66, .99], [.68, .80], [.70, .67]], .012, SHADE, 1, back);
    line(kit, shape.back, [[.02, 1.265], [-.30, 1.285]], .022, BLACK, 2, back);
  }
  const lip = (z: number, y: number, w: number) => [[-w, y - .035, z], [w, y - .035, z], [w * .96, y, z], [-w * .96, y, z]];
  kit.skin([lip(-1.985, 1.600, .58), lip(-1.72, 1.648, .57)], BLACK);
  if (near) kit.skin([[[-.022, 1.655, -1.62], [.022, 1.655, -1.62], [0, 1.66, -1.62]], [[-.022, 1.665, -1.42], [.022, 1.665, -1.42], [0, 1.67, -1.42]]].map((r, i) =>
    r.map((p, k) => k === 2 ? [0, i ? 1.672 : 1.735, p[2]] : p)), BLACK);
  return packCar(kit);
}
