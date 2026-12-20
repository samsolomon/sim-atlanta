import { faceKit, packFaces, type V } from './face-kit';

export const R2_LENGTH = 4.722;
export const R2_FOLDED_WIDTH = 1.985;
export const R2_HEIGHT = 1.700;
export const R2_WHEELBASE = 2.935;
export const R2_CLEARANCE = .245;

export const R2_PAINTS = {
  silver: '#b9c3c7', green: '#677260', white: '#edf0ed', blue: '#536675', grey: '#54585c', black: '#28292b',
};

const paintFace = '#ffffff';
const glass = '#233443';
const roof = '#292e35';
const rubber = '#23252a';
const cladding = '#393d43';
const black = '#15191e';
const alloy = '#a8afb2';
const front = '#f9f7e9';
const rear = '#c92c34';
const amber = '#da8d36';
const half = R2_LENGTH / 2;
const tireRadius = .4065;
const rocker = .291;
const rearAxle = -1.45;
const axles = [rearAxle, rearAxle + R2_WHEELBASE];
const archWidth = tireRadius + .029;

// z, widest part of the panel, window sill, and hood or liftgate centre.
const body = [
  [-half, .762, 1.183, 1.231], [-2.30, .864, 1.192, 1.233], [-2.16, .923, 1.196, 1.233],
  [-1.92, .948, 1.197, 1.229], [-1.48, .953, 1.193, 1.224], [-.87, .946, 1.189, 1.216],
  [0, .935, 1.188, 1.212], [.86, .939, 1.185, 1.208], [1.38, .953, 1.179, 1.204],
  [1.87, .946, 1.154, 1.188], [2.16, .929, 1.105, 1.154],
  [2.30, .867, 1.078, 1.119], [half, .760, 1.060, 1.094],
];

function section(z: number) {
  const end = body.findIndex(row => row[0] >= z);
  if (end === 0) return body[0].slice(1);
  const a = body[end - 1], b = body[end], t = (z - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((value, j) => value + (b[j + 1] - value) * t);
}

export function roadR2LikeGeometry(paint = R2_PAINTS.silver) {
  const kit = faceKit();
  // Even angles concentrate segments where the squared-off arch turns down to the rocker.
  const samples = [...new Set([
    ...body.map(([z]) => z),
    ...axles.flatMap(axle => Array.from({ length: 15 }, (_, i) => axle + archWidth * Math.cos(i * Math.PI / 14))),
  ])].sort((a, b) => a - b);
  const opening = (z: number) => Math.max(rocker, ...axles.map(axle => {
    const u = Math.abs(z - axle) / archWidth;
    return u >= 1 - 1e-8 ? rocker : rocker + (2 * tireRadius + .028 - rocker) * Math.pow(1 - u ** 3, .52);
  }));
  const bodyRing = (z: number, side: number): V[] => {
    const [width, belt, top] = section(z);
    const arch = opening(z);
    const edge = Math.max(arch + .052, rocker + .143);
    const crease = .937;
    const lowerX = (y: number) => side * (width - .040 * (crease - y));
    const upperLayer = Math.max(crease, edge);
    return [
      [0, top, z], [side * width * .80, top - .012, z], [side * width * .98, belt, z],
      [lowerX(upperLayer), upperLayer, z], [lowerX(edge), edge, z],
      [lowerX(edge) - side * .016, arch, z], [side * .62, arch, z],
    ];
  };
  for (const side of [-1, 1]) {
    for (let i = 1; i < samples.length; i++) {
      const a = bodyRing(samples[i - 1], side), b = bodyRing(samples[i], side);
      for (let j = 1; j < a.length; j++) {
        const points = [a[j - 1], b[j - 1], b[j], a[j]];
        // An arch can end a door strip at either station. Omit that duplicate corner.
        if (j === 4 && b[3][1] === b[4][1]) points.splice(2, 1);
        if (j === 4 && a[3][1] === a[4][1]) points.pop();
        if (points.length < 3) continue;
        kit.panel(points, j >= 5 ? cladding : paintFace, j === 6 ? [0, 1.1, samples[i]] : [0, .59, samples[i]]);
      }
    }
    for (const z of [-half, half]) {
      const ring = bodyRing(z, side);
      for (let j = 1; j < ring.length; j++) {
        kit.panel([ring[j - 1], ring[j], [0, ring[j][1], z], [0, ring[j - 1][1], z]],
          j >= 5 ? cladding : paintFace, [0, .7, 0]);
      }
    }
  }
  kit.box(0, R2_CLEARANCE + .035, 0, 1.26, .07, 4.47, black);
  for (const axle of axles) {
    // The inner housings close the sightline through the clearance above each tyre.
    kit.box(0, .594, axle, 1.24, .644, 1.00, black);
  }

  // Roof contour remains high almost to the tail, with the windscreen doing the work at the front.
  // The rear quarter glass is separated by a broad painted pillar.
  const cabin = [
    [-2.29, .775, 1.210, .742, 1.247],
    [-2.17, .802, 1.216, .750, 1.606], [-2.07, .822, 1.217, .744, 1.673],
    [-1.85, .829, 1.217, .752, 1.689], [-1.24, .832, 1.213, .759, 1.699],
    [-1.03, .836, 1.211, .762, R2_HEIGHT], [-.82, .836, 1.208, .762, R2_HEIGHT],
    [-.11, .824, 1.203, .757, R2_HEIGHT], [.14, .821, 1.202, .748, 1.695],
    [.38, .814, 1.196, .731, 1.676], [.57, .809, 1.196, .708, 1.638],
    [.90, .795, 1.190, .755, 1.405], [1.19, .789, 1.185, .778, 1.208],
  ];
  const cabinRing = (row: number[], side: number): V[] => {
    const [z, base, bottom, upper, top] = row;
    return [
      [side * base, bottom - .020, z], [side * (base * .92 + upper * .08), bottom + .03, z],
      [side * (base * .08 + upper * .92), Math.max(bottom + .031, top - .066), z],
      [side * upper, top - .032, z], [side * (upper - .042), top - .006, z], [0, top, z],
    ];
  };
  for (const side of [-1, 1]) {
    for (let i = 1; i < cabin.length; i++) {
      const a = cabinRing(cabin[i - 1], side), b = cabinRing(cabin[i], side);
      for (let j = 1; j < a.length; j++) {
        const color = j === 2 ? (i === 5 || i === 6 ? paintFace : glass)
          : j === 5 && (i <= 2 || i >= 11) ? glass : j >= 3 ? roof : paintFace;
        kit.panel([a[j - 1], b[j - 1], b[j], a[j]], color, [0, 1.01, cabin[i][0]]);
      }
    }
    // B-pillar and flush door handles, with the pillar following the glass pitch.
    const b = cabinRing(cabin[8], side);
    kit.panel([
      [b[1][0] + side * .006, b[1][1], b[1][2] - .035], [b[1][0] + side * .006, b[1][1], b[1][2] + .034],
      [b[2][0] + side * .008, b[2][1], b[2][2] + .063], [b[2][0] + side * .008, b[2][1], b[2][2] - .006],
    ], roof, [0, 1.3, b[1][2]]);
    for (const z of [.09, -.75]) {
      const [width, belt] = section(z);
      kit.box(side * (width - .011), belt - .063, z, .021, .019, .139, cladding);
    }
    kit.box(side * .861, 1.227, .79, .133, .046, .112, black);
    kit.skin([.725, .865].map((z, i) => [
      [side * .861, 1.223, z], [side * (i ? .973 : R2_FOLDED_WIDTH / 2), 1.229, z],
      [side * .975, 1.291, z], [side * .869, 1.304, z],
    ]), paintFace);
    kit.lamp(side * .921, 1.265, .723, .091, .045, '-z', glass);
  }

  // Wraparound light bars have a smoked bezel. The rear ends widen into the corner lamp segments.
  for (const end of [-1, 1]) {
    const isFront = end === 1;
    const y = isFront ? 1.019 : 1.156;
    for (const side of [-1, 1]) {
      const points = [[0, y, half + .003], [side * .758, y, half + .003],
        [side * .858, y + .003, 2.312], [side * .912, y + .013, 2.223]];
      for (let i = 1; i < points.length; i++) {
        const [x1, y1, z1] = points[i - 1], [x2, y2, z2] = points[i];
        const w = !isFront && i > 1 ? .026 : .020;
        for (const [thickness, d, color] of [[w + .009, 0, black], [w, .003, isFront ? front : rear]] as const) {
          kit.panel([[x1, y1 - thickness, end * (z1 + d)], [x2, y2 - thickness, end * (z2 + d)],
            [x2, y2 + thickness, end * (z2 + d)], [x1, y1 + thickness, end * (z1 + d)]], color, [0, y, 0]);
        }
      }
    }
  }
  for (const x of [-.535, .535]) {
    const capsule = (radius: number, depth: number) => [1, -1].flatMap(sign =>
      Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI * i / 8;
        return [x + sign * radius * Math.cos(a), .981 + sign * (.066 + radius * Math.sin(a)), half + depth];
      }));
    const bezel = capsule(.075, .008), bright = capsule(.061, .011), well = capsule(.049, .013);
    kit.panel(bezel, black, [x, 1, 0]);
    for (let i = 0; i < bright.length; i++) {
      const next = (i + 1) % bright.length;
      kit.panel([bright[i], bright[next], well[next], well[i]], front, [x, 1, 0]);
    }
    kit.panel(well, black, [x, 1, 0]);
    for (const y of [.925, .977, 1.029]) kit.lamp(x, y, half + .014, .047, .017, 'z', alloy);
  }

  for (const end of [-1, 1]) {
    kit.panel([[-.66,.374,end*(half+.007)], [.66,.374,end*(half+.007)],
      [.74,.570,end*(half+.007)], [-.74,.570,end*(half+.007)]], black, [0,.51,0]);
    kit.panel([[-.475,.346,end*(half+.009)], [.475,.346,end*(half+.009)],
      [.549,.391,end*(half+.009)], [-.549,.391,end*(half+.009)]], alloy, [0,.4,0]);
  }

  for (const side of [-1, 1]) for (const axle of axles) {
    const x = side * .815;
    kit.round(x, tireRadius, axle, 'x', [
      [side * -.125, .34], [side * -.079, tireRadius],
      [side * .083, tireRadius], [side * .117, .384], [side * .129, .341],
    ], rubber, 18);
    kit.round(x, tireRadius, axle, 'x', [
      [side * .128, .297], [side * .135, .297], [side * .142, .281],
    ], cladding, 20);
    const at = (r: number, a: number, d: number): V =>
      [x + side * d, tireRadius + Math.cos(a) * r, axle + Math.sin(a) * r];
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      kit.panel([at(.068, a - .27, .145), at(.265, a - .29, .148),
        at(.285, a + .28, .148), at(.081, a + .31, .149)], alloy, [x, tireRadius, axle]);
    }
    kit.round(x, tireRadius, axle, 'x', [[side * .146, .074], [side * .156, .071]], cladding, 12);
  }
  for (const side of [-1, 1]) kit.lamp(side * .939, .737, .976, .058, .025, 'x', amber);

  return packFaces(kit.faces, color => {
    if (color === paintFace) return 0;
    if (color === front) return 1;
    if (color === rear) return 2;
    if (color === glass) return 3;
    return color === amber ? 5 : 4;
  }, paint);
}
