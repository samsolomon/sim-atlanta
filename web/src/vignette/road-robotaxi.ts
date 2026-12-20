import { faceKit, packFaces, type V } from './face-kit';

export const TAXI_LENGTH = 4.688;
export const TAXI_WIDTH = 1.995;
export const TAXI_HEIGHT = 1.755;
export const TAXI_POD_HEIGHT = 1.902;
export const TAXI_WHEELBASE = 3.008;
export const TAXI_CLEARANCE = .165;
export const TAXI_TYRE_DIAMETER = .738;

export const TAXI_PAINTS = { white: '#edf0ed', silver: '#bfc8ce', sand: '#ddd7c8' };

const panelPaint = '#ffffff';
const glass = '#263e4b';
const cap = '#272e36';
const rubber = '#232528';
const black = '#151b21';
const lens = '#45616f';
const wheel = '#8e969c';
const front = '#fcf5de';
const rear = '#c82f36';
const half = TAXI_LENGTH / 2;
const tyre = TAXI_TYRE_DIAMETER / 2;
const axles = [-1.48, TAXI_WHEELBASE - 1.48];
const archRadius = tyre + .027;
const rocker = .228;

// z, half-width, shoulder height and centre height. The short nose and rounded ends
// leave most of the wheelbase under the passenger compartment.
const body = [
  [-half, .674, .937, 1.041], [-2.29, .820, .990, 1.066], [-2.16, .924, 1.014, 1.084],
  [-1.91, .970, 1.013, 1.087], [-1.44, .976, 1.016, 1.093], [-.83, .970, 1.019, 1.095],
  [0, .964, 1.019, 1.095], [.77, .968, 1.014, 1.092], [1.35, .976, 1.005, 1.083],
  [1.80, .966, .982, 1.058], [2.09, .917, .938, 1.015], [2.25, .813, .902, .966],
  [half, .659, .876, .920],
];

function section(z: number) {
  const i = body.findIndex(p => p[0] >= z);
  if (i <= 0) return body[i < 0 ? body.length - 1 : 0].slice(1);
  const a = body[i - 1], b = body[i], t = (z - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * t);
}

export function roadRobotaxiGeometry(paint = TAXI_PAINTS.white) {
  const kit = faceKit();
  const zSteps = [...new Set([
    ...body.map(p => p[0]),
    ...axles.flatMap(axle => Array.from({ length: 15 }, (_, i) => axle + archRadius * Math.cos(i * Math.PI / 14))),
  ])].sort((a, b) => a - b);
  const opening = (z: number) => Math.max(rocker, ...axles.map(axle => {
    const dz = Math.abs(z - axle);
    return dz >= archRadius - 1e-8 ? rocker : tyre + Math.sqrt(archRadius ** 2 - dz ** 2);
  }));
  const flank = (z: number, side: number): V[] => {
    const [wide, belt, crown] = section(z);
    const cut = opening(z);
    const lip = Math.max(cut + .031, rocker + .077);
    const crease = .829;
    const middle = Math.max(crease, lip);
    const door = (y: number) => side * (wide - .045 + .058 * (y - rocker));
    return [
      [0, crown, z], [side * wide * .79, crown - .015, z], [side * wide, belt, z],
      [door(middle), middle, z], [door(lip), lip, z],
      [door(lip) - side * .013, cut, z], [side * .63, cut, z],
    ];
  };
  for (const side of [-1, 1]) {
    for (let i = 1; i < zSteps.length; i++) {
      const a = flank(zSteps[i - 1], side), b = flank(zSteps[i], side);
      for (let j = 1; j < a.length; j++) {
        const points = [a[j - 1], b[j - 1], b[j], a[j]];
        if (j === 4 && b[3][1] === b[4][1]) points.splice(2, 1);
        if (j === 4 && a[3][1] === a[4][1]) points.pop();
        if (points.length >= 3) kit.panel(points, j >= 5 ? cap : panelPaint,
          j === 6 ? [0, 1.1, zSteps[i]] : [0, .56, zSteps[i]]);
      }
    }
    for (const z of [-half, half]) {
      const row = flank(z, side);
      for (let j = 1; j < row.length; j++) {
        kit.panel([row[j - 1], row[j], [0, row[j][1], z], [0, row[j - 1][1], z]],
          j >= 5 ? cap : panelPaint, [0, .6, 0]);
      }
    }
  }
  kit.box(0, TAXI_CLEARANCE + .045, 0, 1.27, .09, 4.55, black);
  for (const axle of axles) kit.box(0, .51, axle, 1.27, .565, .87, black);

  // Continuous glazing band beneath a gently domed, one-box roof.
  const cabin = [
    [-2.22, .711, 1.030, .664, 1.089], [-2.10, .802, 1.061, .674, 1.376],
    [-1.95, .856, 1.071, .711, 1.605], [-1.67, .891, 1.078, .731, 1.701],
    [-1.26, .912, 1.082, .754, 1.739], [-.69, .918, 1.084, .773, TAXI_HEIGHT],
    [0, .916, 1.083, .773, TAXI_HEIGHT], [.46, .906, 1.077, .752, 1.724],
    [.80, .892, 1.069, .717, 1.663], [1.12, .869, 1.055, .702, 1.538],
    [1.44, .823, 1.042, .713, 1.350], [1.83, .758, 1.023, .731, 1.058],
  ];
  const canopy = ([z, sill, y, upper, top]: number[], side: number): V[] => [
    [side * sill, y - .030, z], [side * (sill - .010), y + .018, z],
    [side * (upper + .016), Math.max(y + .020, top - .086), z],
    [side * upper, top - .037, z], [side * (upper - .046), top - .011, z], [0, top, z],
  ];
  for (const side of [-1, 1]) {
    for (let i = 1; i < cabin.length; i++) {
      const a = canopy(cabin[i - 1], side), b = canopy(cabin[i], side);
      for (let j = 1; j < a.length; j++) {
        const screen = i <= 2 || i >= 9;
        kit.panel([a[j - 1], a[j], b[j], b[j - 1]], j === 2 || (screen && j === 5) ? glass : cap,
          [0, .87, cabin[i][0]]);
      }
    }
    // Dark ribs within the window band, with a plain door below.
    for (const i of [3, 7]) {
      const [, a, b] = canopy(cabin[i], side);
      kit.panel([[a[0] + side * .006, a[1], a[2] - .035], [a[0] + side * .006, a[1], a[2] + .033],
        [b[0] + side * .008, b[1], b[2] + .074], [b[0] + side * .008, b[1], b[2] - .009]], cap, [0, 1, a[2]]);
    }
    for (const z of [-.40, .10]) {
      const [w, y] = section(z);
      kit.box(side * (w - .009), y - .057, z, .018, .020, .146, cap);
    }
    // Small side housings echo the taxi's sensor fit-out without an operator-specific shell.
    for (const z of [-1.71, 1.19]) {
      kit.skin([z - .11, z + .11].map((at, i) => [
        [side * .871, 1.095, at], [side * (i ? TAXI_WIDTH / 2 : .981), 1.10, at],
        [side * .969, 1.196, at], [side * .867, 1.221, at],
      ]), cap);
      kit.lamp(side * .941, 1.155, z + .112, .069, .029, 'z', lens);
    }
  }

  // Roof sensor pod with an octagonal base, bevel and dark, unlit front and rear apertures.
  const pod = [
    [1.734, .471, .43], [1.779, .504, .444], [1.858, .438, .360], [TAXI_POD_HEIGHT, .351, .298],
  ].map(([y, w, d]) => [
    [-w, -.62 * d], [-.73 * w, -d], [.73 * w, -d], [w, -.62 * d],
    [w, .62 * d], [.73 * w, d], [-.73 * w, d], [-w, .62 * d],
  ].map(([x, z]) => [x, y, z + .40]));
  kit.skin(pod.slice(0, 3), cap, false);
  kit.skin(pod.slice(2), panelPaint, false);
  kit.panel(pod[3], panelPaint, [0, 1.7, .40]);
  kit.lamp(0, 1.822, .801, .482, .030, 'z', lens);
  kit.lamp(0, 1.822, -.002, .362, .027, '-z', lens);

  // Split the wrap at the body stations so the outer lamps follow the curved fascia.
  const lightStrip = (points: V[], halfHeight: number, color: string, end: number) => {
    for (let i = 1; i < points.length; i++) {
      const [x1, y1, z1] = points[i - 1], [x2, y2, z2] = points[i];
      kit.panel([[x1, y1 - halfHeight, z1], [x2, y2 - halfHeight, z2],
        [x2, y2 + halfHeight, z2], [x1, y1 + halfHeight, z1]], color, [0, .86, 1.9 * end]);
    }
  };
  for (const side of [-1, 1]) {
    lightStrip([[0, .904, half + .004], [side * .659, .904, half + .004],
      [side * .813, .935, 2.259]], .026, black, 1);
    lightStrip([[side * .306, .904, half + .007], [side * .659, .904, half + .007],
      [side * .788, .930, 2.278]], .011, front, 1);
    lightStrip([[0, .990, -half - .006], [side * .674, .990, -half - .006],
      [side * .819, 1.020, -2.299]], .014, rear, -1);
  }
  for (const end of [-1, 1]) {
    kit.panel([[-.57,.292,end*(half+.004)], [.57,.292,end*(half+.004)],
      [.66,.470,end*(half+.004)], [-.66,.470,end*(half+.004)]], black, [0,.5,0]);
  }

  for (const side of [-1, 1]) for (const axle of axles) {
    const x = side * .823;
    kit.round(x, tyre, axle, 'x', [
      [side * -.118, .314], [side * -.075, tyre], [side * .076, tyre],
      [side * .112, .350], [side * .127, .309],
    ], rubber, 18);
    kit.round(x, tyre, axle, 'x', [[side*.127,.267], [side*.137,.267], [side*.147,.245]], cap, 18);
    const p = (r: number, a: number, d: number): V =>
      [x + side * d, tyre + r * Math.cos(a), axle + r * Math.sin(a)];
    for (let i = 0; i < 7; i++) {
      const a = i * 2 * Math.PI / 7;
      kit.panel([p(.058,a-.30,.153), p(.236,a-.34,.150), p(.254,a+.08,.150), p(.071,a+.30,.154)],
        wheel, [x, tyre, axle]);
    }
    kit.round(x, tyre, axle, 'x', [[side*.15,.067], [side*.158,.060]], wheel, 12);
  }
  return packFaces(kit.faces, color => {
    if (color === panelPaint) return 0;
    if (color === front) return 1;
    if (color === rear) return 2;
    return color === glass || color === lens ? 3 : 4;
  }, paint);
}
