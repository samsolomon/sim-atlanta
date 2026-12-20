import { faceKit, packFaces, type V } from './face-kit';

export const CROSSOVER_LENGTH = 4.79;
export const CROSSOVER_WIDTH = 1.92;
export const CROSSOVER_HEIGHT = 1.624;
export const CROSSOVER_WHEELBASE = 2.89;
export const CROSSOVER_CLEARANCE = .167;

export const CROSSOVER_PAINTS = {
  grey: '#484c52', white: '#eceef0', silver: '#a7aeb6', blue: '#283e70', red: '#9e1727', black: '#22252a',
};

const paintFace = '#ffffff';
const glass = '#203344';
const roofGlass = '#1b2531';
const rubber = '#222327';
const trim = '#31343b';
const intake = '#12171b';
const alloy = '#676c73';
const frontLamp = '#f9f6e4';
const rearLamp = '#cc3337';

// Half-width, shoulder height and centre crown for eight loft sections, rear to front.
type Section = readonly [z: number, width: number, belt: number, crown: number];
const body: readonly Section[] = [
  [-2.395, .70, 1.02, 1.164], [-2.22, .89, 1.136, 1.282],
  [-1.60, CROSSOVER_WIDTH / 2, 1.093, 1.148], [-.36, .925, 1.032, 1.056],
  [.93, .938, 1.029, 1.103], [1.56, .955, 1.011, 1.082],
  [2.14, .874, .898, .968], [2.395, .69, .836, .875],
];
const rearAxle = 1.011 - CROSSOVER_LENGTH / 2;
const axles = [rearAxle, rearAxle + CROSSOVER_WHEELBASE];
const tireRadius = .361;
const archRadius = .403;
const sillY = .217;

function bumperZ(z: number, y: number) {
  const end = Math.min(1, Math.max(0, (Math.abs(z) - 2.10) / .295));
  return z - Math.sign(z) * end * Math.max(0, .79 - y) * (z > 0 ? .24 : .19);
}

function section(z: number): Section {
  const i = body.findIndex(p => p[0] >= z);
  if (i <= 0) return body[i < 0 ? body.length - 1 : 0];
  const a = body[i - 1], b = body[i], t = (z - a[0]) / (b[0] - a[0]);
  return [z, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

/** One opaque mesh uses the shared vehicle shader. The cabin and lamps are part of the same draw. */
export function roadElectricCrossoverGeometry(paint = CROSSOVER_PAINTS.silver) {
  return crossoverGeometry(paint, false);
}

/** Compact silhouette for an instanced traffic mesh, without Lab trim or modelled wheel apertures. */
export function roadElectricCrossoverTrafficGeometry(paint = '#ffffff') {
  return crossoverGeometry(paint, true);
}

function crossoverGeometry(paint: string, traffic: boolean) {
  const kit = faceKit();
  const archSteps = 14;
  const bodyZ = [...new Set([
    ...body.map(p => p[0]),
    ...(!traffic ? axles : []).flatMap(axle => Array.from({ length: archSteps + 1 },
      (_, i) => axle + archRadius * Math.cos(Math.PI * i / archSteps))),
  ])].sort((a, b) => a - b);
  const edge = (z: number) => Math.max(sillY, ...axles.map(axle => {
    const dz = z - axle;
    return Math.abs(dz) >= archRadius - 1e-8 ? sillY : sillY + .533 * Math.sqrt(1 - (dz / archRadius) ** 2);
  }));
  const contour = (z: number, sign: number): V[] => {
    const [, w, belt, crown] = section(z);
    const low = traffic ? sillY : edge(z);
    const archLip = low + .027;
    // All arch rows sample the same convex cross-section up to the opening.
    // The width peaks midway down the shoulder and rolls in toward the rocker.
    const sideX = (y: number) => {
      const u = (y - (belt - .14)) / (belt - sillY);
      return w * (1 - .24 * u ** 2);
    };
    const ring = [
      [0, crown, z],
      [w * .48, crown - .005, z],
      [w * .79, crown - .023, z],
      [w * .92, crown * .57 + belt * .43, z],
      [sideX(belt), belt, z],
      [w, belt - .14, z],
      [sideX((belt - .14 + archLip) / 2), (belt - .14 + archLip) / 2, z],
      [sideX(archLip), archLip, z],
      [sideX(low) - .012, low, z],
      [.59, low, z],
    ];
    const rows = traffic ? [0, 2, 5, 7, 9].map(i => ring[i]) : ring;
    return rows.map(([x, y, at]) => [sign * x, y, bumperZ(at, y)]);
  };
  const archRow = traffic ? 4 : 8;
  for (const sign of [-1, 1]) {
    const rings = bodyZ.map(z => contour(z, sign));
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1], b = rings[i];
      for (let j = 1; j < a.length; j++) {
        const away = j === a.length - 1 ? [0, 1, bodyZ[i]] : [0, .42, bodyZ[i]];
        kit.panel([a[j - 1], b[j - 1], b[j], a[j]], j >= archRow ? trim : paintFace, away,
          j < archRow ? 'body' : undefined);
      }
    }
    for (const ring of [rings[0], rings[rings.length - 1]]) {
      for (let j = 1; j < ring.length; j++) {
        const panel = [ring[j - 1], ring[j], [0, ring[j][1], ring[j][2]]];
        if (j > 1) panel.push([0, ring[j - 1][1], ring[j - 1][2]]);
        kit.panel(panel, j >= archRow ? trim : paintFace, [0, .55, 0], j < archRow ? 'body' : undefined);
      }
    }
  }
  const undertrayThickness = .055;
  kit.box(0, CROSSOVER_CLEARANCE + undertrayThickness / 2, 0, 1.182, undertrayThickness, 4.52, intake);

  // Rear hatch to cowl. Store the lower window edge independently of the roof
  // height so moving the roof arc does not raise the belt of the side glass.
  const cabin = [
    [-2.22, .736, 1.191, .670, 1.282, 1.207],
    [-1.89, .773, 1.170, .678, 1.385, 1.193],
    [-1.56, .805, 1.137, .686, 1.480, 1.168],
    [-1.23, .815, 1.097, .695, 1.549, 1.136],
    [-.80, .82, 1.066, .697, 1.604, 1.110],
    [-.34, .821, 1.047, .695, CROSSOVER_HEIGHT, 1.095],
    [-.14, .82, 1.048, .688, 1.602, 1.097],
    [.30, .815, 1.060, .673, 1.502, 1.106],
    [.62, .806, 1.072, .654, 1.365, 1.111],
    [.93, .787, 1.087, .686, 1.172, 1.115],
    [1.29, .744, 1.087, .725, 1.112, 1.103],
  ];
  const cabinRow = ([z, waist, sill, upper, top, glassBottom]: number[], sign: number): V[] => [
    [sign * waist, sill - .055, z],
    [sign * (waist * .94 + upper * .06), glassBottom, z],
    [sign * (waist * .07 + upper * .93), sill + (top - sill) * .93 - .015, z],
    [sign * upper, top - .018, z],
    [sign * (upper - .047), top - .006, z],
    [sign * (upper - .047) * .53, top - .002, z],
    [0, top, z],
  ];
  for (const sign of [-1, 1]) {
    const stations = traffic ? [0, 2, 4, 5, 8, 9, 10] : cabin.map((_, i) => i);
    const rows = traffic ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6];
    for (let i = 1; i < stations.length; i++) {
      const from = stations[i - 1], to = stations[i];
      const a = cabinRow(cabin[from], sign), b = cabinRow(cabin[to], sign);
      for (let j = 1; j < rows.length; j++) {
        const low = rows[j - 1], high = rows[j];
        const color = high >= 5 ? (to <= 4 || to >= 8 ? glass : roofGlass)
          : high === 2 && from > 0 && to < cabin.length - 1 ? glass
          : high === 4 ? trim : paintFace;
        kit.panel([a[low], a[high], b[high], b[low]], color, [0, .78, cabin[to][0]],
          high >= 5 ? 'roof glass' : undefined);
      }
    }
    if (traffic) continue;
    // Pillars cross the side glass at the two door divisions.
    for (const [i, width] of [[4, .065], [5, .069]]) {
      const [, waist, sill, upper, top] = cabin[i];
      const z = cabin[i][0];
      kit.panel([
        [sign * (waist + .005), sill + .044, z - width],
        [sign * (waist + .005), sill + .044, z + width],
        [sign * (upper + .014), top - .04, z + width],
        [sign * (upper + .014), top - .04, z - width],
      ], trim, [0, sill, z]);
    }
    // Flush pulls and compact mirror housings.
    for (const z of [-.28, -.99]) {
      const [, half, belt] = section(z);
      kit.box(sign * (half - .001), belt - .061, z, .016, .021, .142, trim);
    }
    kit.box(sign * .881, 1.095, .91, .185, .039, .084, intake);
    kit.skin([
      [[.92, 1.09], [1.081, 1.104], [1.081, 1.176], [.923, 1.205]],
      [[.91, 1.095], [1.032, 1.114], [1.043, 1.166], [.925, 1.212]],
    ].map((ring, i) => ring.map(([x, y]) => [sign * x, y, i ? 1.065 : .849])), paintFace);
    kit.lamp(sign * 1.001, 1.15, .846, .13, .057, '-z', glass);
  }

  // The wraparound forward position light sits above the separate low beams.
  const bumperPanel = (points: V[], color: string, away: V) =>
    kit.panel(points.map(([x, y, z]) => [x, y, bumperZ(z, y)]), color, away);
  for (const sign of [-1, 1]) {
    const nose = [[0, .855, 2.398], [sign * .69, .855, 2.398],
      [sign * .84, .890, 2.264], [sign * .907, .939, 2.074]];
    for (let i = 1; i < nose.length; i++) {
      const a = nose[i - 1], b = nose[i];
      kit.panel([a, b, [b[0], b[1] + .026, b[2]], [a[0], a[1] + .026, a[2]]], frontLamp, [0, .65, 1.7]);
    }
    if (traffic) continue;
    bumperPanel([
      [sign * .58, .728, 2.398], [sign * .69, .728, 2.398], [sign * .808, .757, 2.288],
      [sign * .808, .806, 2.288], [sign * .69, .793, 2.398], [sign * .58, .786, 2.398],
    ], intake, [0, .55, 1.7]);
    bumperPanel([
      [sign * .633, .751, 2.401], [sign * .694, .755, 2.398],
      [sign * .776, .779, 2.324], [sign * .776, .797, 2.324],
      [sign * .694, .783, 2.398], [sign * .633, .778, 2.401],
    ], frontLamp, [0, .6, 1.7]);
  }
  // The front mask is solid above the narrow cooling slot at the chin.
  if (!traffic) bumperPanel([[-.50, .31, 2.398], [.50, .31, 2.398], [.475, .375, 2.398], [-.475, .375, 2.398]],
    intake, [0, .29, 1.8]);

  // A smoked recess frames the indirect red wash. The shared tail-lamp kind approximates the
  // reflector's illuminated surface without a separate light, material, or post-processing pass.
  for (const sign of [-1, 1]) {
    const tail = [[0, 1.138, -2.398], [sign * .69, 1.108, -2.398],
      [sign * .816, 1.135, -2.353], [sign * .888, 1.161, -2.225]];
    for (let i = 1; i < tail.length; i++) {
      const a = tail[i - 1], b = tail[i];
      kit.panel([a, b, [b[0], b[1] - .077, b[2] - .002], [a[0], a[1] - .077, a[2] - .002]],
        intake, [0, .73, -1.8]);
      kit.panel([[a[0], a[1] - .026, a[2] - .004], [b[0], b[1] - .026, b[2] - .004],
        [b[0], b[1] - .062, b[2] - .004], [a[0], a[1] - .062, a[2] - .004]],
        rearLamp, [0, .73, -1.8]);
    }
  }
  if (!traffic) bumperPanel([[-.575, .297, -2.399], [.575, .297, -2.399], [.554, .46, -2.399], [-.554, .46, -2.399]],
    trim, [0, .5, -1.8]);

  for (const sign of [-1, 1]) for (const axle of axles) {
    const x = sign * .817;
    if (traffic) {
      kit.round(x, tireRadius, axle, 'x', [[sign * -.106, tireRadius], [sign * .128, tireRadius]], rubber, 8);
      continue;
    }
    kit.round(x, tireRadius, axle, 'x', [
      [sign * -.123, .306], [sign * -.112, .346], [sign * -.086, tireRadius],
      [sign * .084, tireRadius], [sign * .116, .340], [sign * .127, .303],
    ], rubber, 20);
    kit.round(x, tireRadius, axle, 'x', [[sign * .128, .252], [sign * .132, .254], [sign * .14, .235]], trim, 20);
    const at = (radius: number, theta: number, depth: number): V =>
      [x + sign * depth, tireRadius + radius * Math.cos(theta), axle + radius * Math.sin(theta)];
    for (let i = 0; i < 7; i++) {
      const a = i * 2 * Math.PI / 7;
      kit.panel([at(.062, a - .29, .153), at(.232, a - .24, .147),
        at(.249, a + .14, .147), at(.076, a + .17, .154)], alloy, [x, tireRadius, axle]);
    }
    kit.round(x, tireRadius, axle, 'x', [[sign * .15, .072], [sign * .157, .067]], alloy);
  }

  return packFaces(kit.faces, color => {
    if (color === paintFace) return 0;
    if (color === frontLamp) return 1;
    if (color === rearLamp) return 2;
    return color === glass || color === roofGlass ? 3 : 4;
  }, paint);
}
