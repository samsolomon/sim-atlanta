import { faceKit, packFaces, type V } from './face-kit';

export const CROSSOVER_LENGTH = 4.79;
export const CROSSOVER_WIDTH = 1.92;
export const CROSSOVER_HEIGHT = 1.624;
export const CROSSOVER_WHEELBASE = 2.89;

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

// Body stations from the short rear deck to the rounded nose. Width excludes mirrors.
// Quarter sections include the shoulder, door skin, and inset rocker.
type Section = readonly [z: number, width: number, belt: number, crown: number];
const body: readonly Section[] = [
  [-2.395, .70, .62, .93], [-2.34, .82, .83, 1.005], [-2.22, .89, .98, 1.066],
  [-1.98, .94, 1.008, 1.108], [-1.60, .96, 1.014, 1.113], [-1.05, .946, 1.016, 1.082],
  [-.42, .93, 1.019, 1.054], [.45, .927, 1.015, 1.063], [.92, .935, .993, 1.075],
  [1.30, .955, .961, 1.045], [1.72, .949, .909, 1.005], [2.06, .913, .846, .930],
  [2.26, .84, .788, .854], [2.395, .69, .744, .787],
];
const axles = [-1.44, CROSSOVER_WHEELBASE - 1.44];
const tireRadius = .361;
const archRadius = .403;
const sillY = .225;

function section(z: number): Section {
  const i = body.findIndex(p => p[0] >= z);
  if (i <= 0) return body[i < 0 ? body.length - 1 : 0];
  const a = body[i - 1], b = body[i], t = (z - a[0]) / (b[0] - a[0]);
  return [z, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

/** One opaque mesh uses the shared vehicle shader. The cabin and lamps are part of the same draw. */
export function roadElectricCrossoverGeometry(paint = CROSSOVER_PAINTS.silver) {
  const kit = faceKit();
  const archSteps = 14;
  const bodyZ = [...new Set([
    ...body.map(p => p[0]),
    ...axles.flatMap(axle => Array.from({ length: archSteps + 1 },
      (_, i) => axle + archRadius * Math.cos(Math.PI * i / archSteps))),
  ])].sort((a, b) => a - b);
  const edge = (z: number) => Math.max(sillY, ...axles.map(axle => {
    const dz = z - axle;
    return Math.abs(dz) >= archRadius - 1e-8 ? sillY : sillY + .533 * Math.sqrt(1 - (dz / archRadius) ** 2);
  }));
  const contour = (z: number, sign: number): V[] => {
    const [, w, belt, crown] = section(z);
    const low = edge(z);
    // The lower bumpers tuck in further than the shoulders at both ends.
    const tuck = .075 * Math.max(0, (Math.abs(z) - 1.87) / .525);
    return [
      [0, crown, z], [sign * w * .77, crown - .019, z], [sign * w * .97, belt, z],
      [sign * (w - tuck * .33), Math.max(low + .019, belt - .16), z],
      [sign * (w - .025 - tuck), low + .014, z],
      [sign * (w - .056 - tuck), low, z], [sign * .59, low, z],
    ];
  };
  for (const sign of [-1, 1]) {
    for (let i = 1; i < bodyZ.length; i++) {
      const a = contour(bodyZ[i - 1], sign), b = contour(bodyZ[i], sign);
      for (let j = 1; j < a.length; j++) {
        const away = j === a.length - 1 ? [0, 1, bodyZ[i]] : [0, .42, bodyZ[i]];
        kit.panel([a[j - 1], b[j - 1], b[j], a[j]], j >= 5 ? trim : paintFace, away);
      }
    }
    for (const z of [body[0][0], body[body.length - 1][0]]) {
      const ring = contour(z, sign);
      for (let j = 1; j < ring.length; j++) {
        kit.panel([ring[j - 1], ring[j], [0, ring[j][1], z], [0, ring[j - 1][1], z]],
          j >= 5 ? trim : paintFace, [0, .55, 0]);
      }
    }
  }
  kit.box(0, .247, 0, 1.182, .055, 4.76, intake);

  // The cowl, long glass roof and tapering liftgate share the same cross sections.
  // Rows carry the window sill and roof shoulder, with a narrow painted roof rail.
  const cabin = [
    [-2.12, .67, 1.094, .60, 1.117],
    [-1.85, .75, 1.103, .62, 1.248],
    [-1.54, .794, 1.109, .64, 1.374],
    [-1.20, .798, 1.105, .65, 1.493],
    [-.78, .804, 1.085, .66, 1.575],
    [-.35, .806, 1.075, .67, 1.609],
    [.12, .806, 1.07, .661, CROSSOVER_HEIGHT],
    [.48, .802, 1.072, .646, 1.587],
    [.74, .792, 1.077, .634, 1.481],
    [1.06, .772, 1.071, .674, 1.277],
    [1.28, .737, 1.054, .721, 1.062],
  ];
  const cabinRow = ([z, waist, sill, upper, top]: number[], sign: number): V[] => [
    [sign * waist, sill, z],
    [sign * (waist * .94 + upper * .06), sill + (top - sill) * .06, z],
    [sign * (waist * .07 + upper * .93), sill + (top - sill) * .93 - .015, z],
    [sign * upper, top - .018, z],
    [sign * (upper - .047), top - .006, z],
    [0, top, z],
  ];
  for (const sign of [-1, 1]) {
    for (let i = 1; i < cabin.length; i++) {
      const a = cabinRow(cabin[i - 1], sign), b = cabinRow(cabin[i], sign);
      for (let j = 1; j < a.length; j++) {
        const color = j === 5 ? (i <= 3 || i >= 8 ? glass : roofGlass)
          : j === 2 && i > 1 && i < cabin.length - 1 ? glass
          : j === 4 ? trim : paintFace;
        kit.panel([a[j - 1], a[j], b[j], b[j - 1]], color, [0, .78, cabin[i][0]]);
      }
    }
    // Pillars cross the side glass at the two door divisions.
    for (const [i, width] of [[4, .065], [6, .069]]) {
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
  for (const sign of [-1, 1]) {
    const nose = [[0, .773, 2.398], [sign * .69, .773, 2.398],
      [sign * .84, .808, 2.264], [sign * .907, .857, 2.074]];
    for (let i = 1; i < nose.length; i++) {
      const a = nose[i - 1], b = nose[i];
      kit.panel([a, b, [b[0], b[1] + .026, b[2]], [a[0], a[1] + .026, a[2]]], frontLamp, [0, .65, 1.7]);
    }
    kit.panel([
      [sign * .58, .646, 2.398], [sign * .69, .646, 2.398], [sign * .808, .675, 2.288],
      [sign * .808, .724, 2.288], [sign * .69, .711, 2.398], [sign * .58, .704, 2.398],
    ], intake, [0, .55, 1.7]);
    kit.panel([
      [sign * .633, .669, 2.401], [sign * .694, .673, 2.398],
      [sign * .776, .697, 2.324], [sign * .776, .715, 2.324],
      [sign * .694, .701, 2.398], [sign * .633, .696, 2.401],
    ], frontLamp, [0, .6, 1.7]);
  }
  kit.panel([[-.56, .31, 2.398], [.56, .31, 2.398], [.49, .46, 2.398], [-.49, .46, 2.398]],
    intake, [0, .29, 1.8]);

  // A smoked recess frames the indirect red wash. The shared tail-lamp kind approximates the
  // reflector's illuminated surface without a separate light, material, or post-processing pass.
  for (const sign of [-1, 1]) {
    const tail = [[0, .937, -2.398], [sign * .69, .937, -2.398],
      [sign * .816, .963, -2.353], [sign * .888, .988, -2.225]];
    for (let i = 1; i < tail.length; i++) {
      const a = tail[i - 1], b = tail[i];
      kit.panel([a, b, [b[0], b[1] - .077, b[2] - .002], [a[0], a[1] - .077, a[2] - .002]],
        intake, [0, .73, -1.8]);
      kit.panel([[a[0], a[1] - .026, a[2] - .004], [b[0], b[1] - .026, b[2] - .004],
        [b[0], b[1] - .062, b[2] - .004], [a[0], a[1] - .062, a[2] - .004]],
        rearLamp, [0, .73, -1.8]);
    }
  }
  kit.panel([[-.575, .297, -2.399], [.575, .297, -2.399], [.554, .46, -2.399], [-.554, .46, -2.399]],
    trim, [0, .5, -1.8]);

  for (const sign of [-1, 1]) for (const axle of axles) {
    const x = sign * .817;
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
