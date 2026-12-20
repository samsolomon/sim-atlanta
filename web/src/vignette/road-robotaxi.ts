import { faceKit, packFaces, type FaceKit, type V } from './face-kit';

// X590 MY2021 EV400 AWD. Dimensions are metres, +z forward.
export const TAXI_LENGTH = 4.682;
export const TAXI_WIDTH = 1.895;
export const TAXI_HEIGHT = 1.565;
export const TAXI_POD_HEIGHT = 2.020;
export const TAXI_WHEELBASE = 2.990;
export const TAXI_CLEARANCE = .165;
export const TAXI_TYRE_DIAMETER = .750;

export const TAXI_PAINTS = { white: '#f1f2f0', silver: '#bfc8ce', sand: '#ddd7c8' };

const paintFace = '#ffffff';
const glass = '#364953';
const trim = '#232a31';
const rubber = '#222325';
const black = '#161b20';
const lens = '#35515e';
const alloy = '#535b63';
const headlamp = '#fcf5e5';
const tailLamp = '#d62a38';
const half = TAXI_LENGTH / 2;
const halfWidth = TAXI_WIDTH / 2;
const tyre = TAXI_TYRE_DIAMETER / 2;
const axles = [-1.473, -1.473 + TAXI_WHEELBASE];
const rocker = .255;
const archRadius = tyre + .028;

// z, half-width, shoulder and crown. The grille is nearly vertical under the short hood,
// while the liftgate cuts off the fastback just behind the rear haunch.
const body = [
  [-half, .694, .914, 1.057], [-2.25, .821, .992, 1.117], [-2.07, .903, 1.065, 1.173],
  [-1.72, .940, 1.111, 1.213], [-1.37, halfWidth, 1.123, 1.224],
  [-.93, .937, 1.107, 1.187], [-.45, .921, 1.080, 1.151], [.30, .910, 1.052, 1.123],
  [1.00, .923, 1.035, 1.116], [1.49, .940, 1.021, 1.100], [1.79, .922, .971, 1.055],
  [2.08, .868, .902, .980], [2.23, .759, .851, .923], [half, .579, .802, .858],
];

// z, glass sill half-width and height, roof half-width and crown height.
const cabin = [
  [-2.16, .706, 1.120, .625, 1.120],
  [-1.87, .758, 1.162, .649, 1.245],
  [-1.55, .789, 1.189, .697, 1.387],
  [-1.28, .806, 1.177, .714, 1.486],
  [-.82, .826, 1.132, .720, 1.546],
  [-.31, .838, 1.104, .721, TAXI_HEIGHT],
  [.28, .837, 1.079, .698, 1.533],
  [.66, .836, 1.062, .653, 1.437],
  [1.21, .828, 1.052, .601, 1.193],
  [1.43, .797, 1.063, .584, 1.101],
];

function section(z: number) {
  const i = body.findIndex(p => p[0] >= z);
  if (i <= 0) return body[0].slice(1);
  const a = body[i - 1], b = body[i], t = (z - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * t);
}

function noseAndTailLights(kit: FaceKit) {
  const strip = (points: V[], h: number, color: string, end: number) => {
    for (let i = 1; i < points.length; i++) {
      const [x1, y1, z1] = points[i - 1], [x2, y2, z2] = points[i];
      kit.panel([[x1, y1 - h, z1], [x2, y2 - h, z2],
        [x2, y2 + h, z2], [x1, y1 + h, z1]], color, [0, .66, end * 1.8]);
    }
  };
  for (const side of [-1, 1]) {
    const path = (points: V[]) => points.map(([x, y, z]) => [side * x, y, z]);
    strip(path([[.48, .790, 2.347], [.586, .801, 2.347], [.734, .827, 2.257],
      [.823, .876, 2.151], [.886, .907, 2.026]]), .035, black, 1);
    strip(path([[.503, .787, 2.350], [.591, .787, 2.350], [.729, .816, 2.265],
      [.822, .867, 2.160], [.879, .902, 2.050]]), .012, headlamp, 1);
    strip(path([[.420, .992, -2.346], [.613, .989, -2.346],
      [.700, .983, -2.342], [.827, 1.014, -2.263], [.890, 1.020, -2.122]]), .029, trim, -1);
    strip(path([[.427, .986, -2.350], [.590, .986, -2.350],
      [.642, .971, -2.350], [.700, .980, -2.348], [.824, 1.010, -2.271],
      [.884, 1.018, -2.147]]), .010, tailLamp, -1);
  }
}

function cityShell(kit: FaceKit) {
  kit.skin(body.filter((_, i) => [0, 2, 4, 9, 12, 13].includes(i))
    .map(([z, w, belt, top]) => [[-w * .85, rocker, z], [w * .85, rocker, z],
      [w, belt, z], [w * .65, top, z], [-w * .65, top, z], [-w, belt, z]]), paintFace);
  const windows = cabin.filter((_, i) => [0, 3, 5, 7, 9].includes(i));
  kit.skin(windows.map(([z, sill, y, roof, top]) =>
    [[-sill, y - .06, z], [sill, y - .06, z], [roof, top, z], [-roof, top, z]]), glass);
  kit.skin(windows.map(([z, , , roof, top]) =>
    [[-roof, top - .015, z], [roof, top - .015, z], [roof * .94, top + .002, z], [-roof * .94, top + .002, z]]), trim);
  for (const side of [-1, 1]) {
    for (const axle of axles) kit.round(side * .81, tyre, axle, 'x', [[-.13, tyre], [.13, tyre]], rubber, 8);
    kit.lamp(side * .53, .786, half + .006, .12, .025, 'z', headlamp);
    kit.lamp(side * .54, .984, -half - .006, .22, .025, '-z', tailLamp);
    kit.box(side * .88, 1.031, 1.57, .23, .15, .36, trim);
    kit.box(side * .83, .876, -2.16, .22, .16, .22, trim);
  }
  kit.box(0, .590, half + .028, .18, .12, .075, trim);
  kit.box(0, 1.614, -.22, 1.10, .10, .80, trim);
  kit.round(0, 0, -.19, 'y', [[1.66, .360], [1.815, .253], [1.839, .126], [TAXI_POD_HEIGHT, .118]], trim, 6);
}

function detailedShell(kit: FaceKit) {
  const archFoot = archRadius + .022;
  const zSteps = [...new Set([
    ...body.map(p => p[0]),
    ...axles.flatMap(axle => [axle - archFoot, axle + archFoot,
      ...Array.from({ length: 11 }, (_, i) => axle + archRadius * Math.cos(i * Math.PI / 10))]),
  ])].sort((a, b) => a - b);
  const opening = (z: number) => Math.max(rocker, ...axles.map(axle => {
    const dz = Math.abs(z - axle);
    if (dz >= archFoot - 1e-8) return rocker;
    return tyre + Math.sqrt(Math.max(0, archRadius ** 2 - dz ** 2));
  }));
  const flank = (z: number, side: number): V[] => {
    const [wide, belt, crown] = section(z);
    const cut = opening(z);
    const edge = side * (wide - .066 * (belt - cut) / (belt - rocker));
    return [
      [0, crown, z], [side * wide * .74, crown - .020, z], [side * wide, belt, z],
      [edge, cut, z], [side * .50, cut, z],
    ];
  };
  const canopy = ([z, sill, y, roof, top]: number[], side: number): V[] => [
    [side * sill, y - .083, z], [side * (sill - .006), y - .002, z],
    [side * roof, Math.max(y, top - .037), z],
    [side * roof * .91, Math.max(y, top - .015), z], [0, top, z],
  ];
  const mix = (a: V, b: V, t: number): V => a.map((v, i) => v + (b[i] - v) * t);
  for (const side of [-1, 1]) {
    for (let i = 1; i < zSteps.length; i++) {
      const a = flank(zSteps[i - 1], side), b = flank(zSteps[i], side);
      for (let j = 1; j < a.length; j++) {
        kit.panel([a[j - 1], b[j - 1], b[j], a[j]], j === 4 ? trim : paintFace,
          j === 4 ? [0, 1.1, zSteps[i]] : [0, .54, zSteps[i]],
          j === 4 ? undefined : j === 3 ? 'body sides' : 'hood and deck');
      }
    }
    for (const z of [-half, half]) {
      const row = flank(z, side);
      for (let j = 1; j < row.length - 1; j++) {
        kit.panel([row[j - 1], row[j], [0, row[j][1], z], [0, row[j - 1][1], z]],
          paintFace, [0, .60, 0]);
      }
    }
    // An inset pane and its surround use the same bay edges. The B-pillar is a
    // narrow solid bay, so there is no overlapping ink or coplanar trim.
    const sideGlass = (a: V[], b: V[], start: number, end: number, pillar: boolean) => {
      const row = (t: number): V[] => {
        const base = mix(a[1], b[1], t), top = mix(a[2], b[2], t);
        const band = Math.min(.19, .014 / Math.hypot(top[0] - base[0], top[1] - base[1]));
        const pane = [mix(base, top, band), mix(top, base, band)];
        for (const p of pane) p[0] -= side * .009;
        return [base, ...pane, top];
      };
      const left = row(start), right = row(end);
      for (let j = 1; j < left.length; j++) {
        kit.panel([left[j - 1], left[j], right[j], right[j - 1]],
          j === 2 && !pillar ? glass : trim, [0, .94, left[0][2]],
          j === 2 ? 'side glazing' : undefined);
      }
    };
    for (let i = 1; i < cabin.length; i++) {
      const a = canopy(cabin[i - 1], side), b = canopy(cabin[i], side);
      for (const j of [1, 3, 4]) {
        const screen = i <= 3 || i >= 8;
        const color = j === 1 ? paintFace : j === 4 && screen ? glass : trim;
        kit.panel([a[j - 1], a[j], b[j], b[j - 1]], color, [0, .94, cabin[i][0]]);
      }
      if (i === 5) {
        sideGlass(a, b, 0, .75, false);
        sideGlass(a, b, .75, .92, true);
        sideGlass(a, b, .92, 1, false);
      } else {
        sideGlass(a, b, 0, 1, i === 1 || i === cabin.length - 1);
      }
    }
    // Flush handles above the clean side panel reserved for a future livery layer.
    for (const z of [-1.02, -.08]) {
      const [w, belt] = section(z);
      const y = belt - .154;
      const x = w - .066 * (belt - y) / (belt - rocker);
      kit.box(side * x, y, z, .019, .016, .135, alloy);
    }
    for (const [z, inner, outer, y, w, h, l] of [
      [1.60, .815, .928, 1.034, .128, .214, .405],
      [-2.19, .761, .877, .878, .114, .166, .269],
    ]) {
      kit.skin([
        [z - l / 2, .83], [z - l * .39, 1], [z + l * .39, 1], [z + l / 2, .79],
      ].map(([at, bevel]) => [[side * inner, y - h * .44 * bevel, at],
        [side * (outer + w * .30 * bevel), y - h * .41 * bevel, at],
        [side * (outer + w * .30 * bevel), y + h * .37 * bevel, at],
        [side * (outer - .025), y + h * .54 * bevel, at],
        [side * inner, y + h * .56 * bevel, at]]), paintFace);
      kit.lamp(side * (outer + w * .30 + .002), y + .002, z, l * .65, h * .56, 'x', black);
      kit.lamp(side * (outer + w * .30 + .004), y + .001, z + .043, l * .18, h * .33, 'x', lens);
    }
    // Mirror stalk and unmarked shell sit below the A pillar.
    kit.box(side * .865, 1.093, .935, .159, .037, .066, trim);
    kit.skin([[.855, .075, .048], [.962, .106, .059], [1.017, .073, .043]]
      .map(([x, l, h]) => [[side * x, 1.123 - h, .94 - l * .64],
        [side * x, 1.123 - h * .87, .94 + l], [side * x, 1.123 + h * .41, .94 + l * .79],
        [side * x, 1.123 + h, .94 - l * .64]]), paintFace);
    kit.lamp(side * .959, 1.131, .865, .096, .053, '-z', glass);
    // Rail bridge follows the roof, with two feet bonded into the roof shoulder.
    kit.skin([[-1.23, 1.507], [-.92, 1.615], [.24, 1.642], [.62, 1.504]]
      .map(([z, y]) => [[side * .49, y - .034, z], [side * .61, y - .034, z],
        [side * .59, y + .026, z], [side * .50, y + .028, z]]), trim);
    for (const [z, y] of [[-.88, 1.563], [.28, 1.556]]) kit.box(side * .53, y, z, .151, .116, .165, trim);
  }
  kit.box(0, TAXI_CLEARANCE + .046, 0, 1.23, .092, 4.22, black);
  for (const axle of axles) kit.box(0, .511, axle, 1.24, .476, .747, black);

  // Liftgate spoiler, dark front grille and cut-off lower diffuser.
  kit.skin([[-1.72, 1.366, .649], [-1.59, 1.401, .686], [-1.28, 1.478, .699]]
    .map(([z, y, w]) => [[-w, y - .019, z], [w, y - .019, z],
      [w * .98, y + .020, z], [-w * .98, y + .020, z]]), trim);
  kit.panel([[-.37, .525, 2.347], [.37, .525, 2.347], [.44, .753, 2.347], [.37, .789, 2.347],
    [-.37, .789, 2.347], [-.44, .753, 2.347]], black, [0, .60, 0]);
  for (let i = 0; i < 5; i++) kit.lamp(0, .550 + i * .049, 2.349, .718, .012, 'z', trim);
  kit.panel([[-.535, .332, 2.344], [.535, .332, 2.344], [.466, .474, 2.344], [-.466, .474, 2.344]], trim, [0, .60, 0]);
  kit.panel([[-.60, .298, -2.344], [.60, .298, -2.344], [.681, .482, -2.344],
    [-.681, .482, -2.344]], trim, [0, .60, 0]);
  // Dark outer intakes follow the chamfer, and the tail keeps a plain recessed panel.
  for (const side of [-1, 1]) {
    kit.panel([[side * .607, .424, 2.329], [side * .705, .451, 2.269],
      [side * .712, .691, 2.265], [side * .648, .715, 2.306]], black, [0, .53, 1.9]);
    kit.lamp(side * .514, .376, -2.348, .149, .018, '-z', '#732a2c');
  }
  kit.panel([[-.307, .532, -2.346], [.307, .532, -2.346], [.359, .609, -2.346],
    [-.359, .609, -2.346]], '#aeb4b6', [0, .60, 0]);
  kit.box(0, .634, half + .038, .213, .143, .097, black);
  kit.lamp(0, .637, half + .088, .138, .062, 'z', lens);
  noseAndTailLights(kit);

  // Low-swept fairing, windowed dome and the capped cylinder of the spinning lidar.
  // The rotor is baked into the body batch with its own silhouette and optical band.
  const fairing = [[1.593, .510, .539], [1.654, .654, .584], [1.699, .631, .548], [1.730, .413, .380]]
    .map(([y, w, l]) => Array.from({ length: 12 }, (_, i) => {
      const angle = i * Math.PI / 6;
      return [w * Math.cos(angle), y, l * Math.sin(angle) - .19];
    }));
  kit.skin(fairing.slice(0, 2), trim, false);
  kit.skin(fairing.slice(1), paintFace);
  kit.round(0, 0, -.19, 'y', [[1.720, .309], [1.749, .314], [1.851, .246], [1.870, .200]], trim, 12);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const p = (angle: number, r: number, y: number): V => [r * Math.cos(angle), y, -.19 + r * Math.sin(angle)];
    kit.panel([p(a - .21, .297, 1.773), p(a + .21, .297, 1.773),
      p(a + .18, .257, 1.836), p(a - .18, .257, 1.836)], lens, [0, 1.80, -.19]);
  }
  kit.round(0, 0, -.19, 'y', [[1.861, .131], [1.883, .143], [2.006, .127], [TAXI_POD_HEIGHT, .106]], black, 12);
  kit.round(0, 0, -.19, 'y', [[1.940, .139], [1.969, .135]], lens, 12);

  for (const side of [-1, 1]) for (const [i, axle] of axles.entries()) {
    const x = side * (i === 0 ? .822 : .811);
    kit.round(x, tyre, axle, 'x', [
      [side * -.118, .326], [side * -.078, tyre], [side * .079, tyre],
      [side * .118, .304],
    ], rubber, 16);
    const p = (r: number, a: number, d: number): V =>
      [x + side * d, tyre + r * Math.cos(a), axle + r * Math.sin(a)];
    for (let s = 0; s < 10; s++) {
      const a = s * Math.PI / 5;
      kit.panel([p(.052, a - .17, .138), p(.240, a - .10, .137),
        p(.247, a + .035, .137), p(.050, a + .15, .138)], alloy, [x, tyre, axle]);
    }
    kit.panel(Array.from({ length: 10 }, (_, i) => p(.059, i * Math.PI / 5, .143)), alloy, [x, tyre, axle]);
  }
}

/** The paint-first call is the close Lab mesh. Use { near: false } for the City kit. */
export function roadRobotaxiGeometry(paint = TAXI_PAINTS.white, { near = true } = {}) {
  const kit = faceKit();
  if (near) detailedShell(kit);
  else cityShell(kit);
  return packFaces(kit.faces, color => {
    if (color === paintFace) return 0;
    if (color === headlamp) return 1;
    if (color === tailLamp) return 2;
    return color === glass || color === lens ? 3 : 4;
  }, paint);
}
