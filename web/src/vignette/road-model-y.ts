// 2026 Premium AWD. Three-view measurements and estimates in docs/road-electric-crossover.md.
import { faceKit, packFaces, type V } from './face-kit';

// z, outer half breadth, upper deck, height at the widest crease, rocker.
// The end sections wrap around the corners in plan.
const body = [
  [-2.395, 0.71, 1.205, 0.71, 0.31],
  [-2.27, 0.862, 1.212, 0.77, 0.275],
  [-1.96, 0.941, 1.185, 0.83, 0.22],
  [-1.384, 0.96, 1.122, 0.86, 0.201],
  [-0.56, 0.914, 1.057, 0.805, 0.2],
  [0.5, 0.911, 1.018, 0.794, 0.2],
  [1.506, 0.949, 0.998, 0.83, 0.203],
  [1.97, 0.919, 0.919, 0.757, 0.218],
  [2.26, 0.812, 0.81, 0.63, 0.244],
  [2.395, 0.618, 0.739, 0.55, 0.253],
];
// z, crown, edge of panorama, foot of side glass
const roof = [
  [-2.2, 1.22, 0.481, 0.593],
  [-1.91, 1.317, 0.507, 0.663],
  [-1.5, 1.457, 0.538, 0.72],
  [-1.01, 1.566, 0.575, 0.774],
  [-0.49, 1.616, 0.599, 0.8],
  [-0.15, 1.624, 0.607, 0.805],
  [0.22, 1.59, 0.614, 0.808],
  [0.56, 1.478, 0.625, 0.803],
  [0.9, 1.277, 0.654, 0.794],
  [1.29, 1.002, 0.691, 0.757],
];
const trim = '#20232a',
  tyre = '#17191f',
  pane = '#304151',
  sky = '#253442',
  white = '#fffaf0',
  red = '#f52a30',
  metal = '#949ca6';
// Lab photo fit. Each row gives z, shoulder width and height, inboard
// crown width and height, and hood height on the centreline.
const shoulders = [
  [-1.242, 0.96, 0.86, 0.916, 1.064, 1.122],
  [-0.56, 0.914, 0.916, 0.874, 0.999, 1.057],
  [0.5, 0.911, 0.922, 0.871, 0.96, 1.018],
  [1.195, 0.935, 0.935, 0.856, 1.011, 1.014],
  [1.4, 0.944, 0.951, 0.826, 1.013, 1.003],
  [1.648, 0.949, 0.945, 0.8, 0.994, 0.942],
  [1.9, 0.937, 0.917, 0.79, 0.952, 0.895],
  [2.101, 0.923, 0.853, 0.778, 0.886, 0.845],
];

function section(rows: number[][], z: number) {
  const i = rows.findIndex((r, i) => i > 0 && r[0] >= z);
  const a = rows[i - 1],
    b = rows[i];
  return a.map((v, j) => v + ((b[j] - v) * (z - a[0])) / (b[0] - a[0]));
}

// 255/45R19, nominal unloaded radius. Keep the opening ends aligned
// with the lamp tips and tighten the curve over the tread.
const rimRadius = (19 * 0.0254) / 2;
const tyreWidth = 0.255;
const tyreRadius = rimRadius + tyreWidth * 0.45;
const archRise = tyreRadius + 0.02;

function build(paint: string, light: boolean) {
  const { faces, panel, round, box, skin } = faceKit();
  function strip(a: V[], b: V[], colors: string[], inside: V, group?: string) {
    for (let i = 0; i < colors.length; i++) {
      const c = colors[i];
      panel([a[i], a[i + 1], b[i + 1], b[i]], c, inside, group && group + c);
    }
  }
  // The Lab uses the side photo's estimated 747 mm front overhang. Leave
  // the independent traffic candidate at the manual's 889 mm.
  const axles = light ? [-1.384, 1.506] : [-1.242, 1.648];
  const samples = light ? body.map((r) => r[0]) : [-2.395, -2.27, -1.96, axles[0], -0.56, 0.5, axles[1]];
  if (!light)
    for (const z of axles) {
      for (let i = 0; i <= 16; i++) samples.push(z + 0.419 * Math.cos((Math.PI * i) / 16));
      samples.push(z - 0.453, z + 0.453);
    }
  const zs = [...new Set(samples)].sort((a, b) => a - b);
  for (const s of [-1, 1]) {
    function hull(z: number) {
      const [, w, h, b, y] = section(body, z);
      const d = Math.min(...axles.map((a) => Math.abs(z - a)));
      const arch = !light && d <= 0.41901;
      const low = arch ? tyreRadius + archRise * Math.sqrt(Math.max(0, 1 - (d / 0.419) ** 2)) : y;
      const inset = light ? 0.061 : Math.min(0.061, Math.max(0, (d - 0.419) * 0.33));
      const bend = z > 1.97 ? (-0.105 * (z - 1.97)) / 0.425 : z < -1.96 ? (0.092 * (-1.96 - z)) / 0.435 : 0;
      const p = (x: number, y: number, dz = 0) => [s * x, y, z + bend * (x / w) ** 3 + dz];
      const end = Math.max(0, (Math.abs(z) - 1.97) / 0.425);
      const pull = -Math.sign(z) * end;
      const bottom = p(w - inset, low, pull * 0.082);
      if (!light && z >= axles[0]) {
        const [, width, belt, cx, cy, hood] = section(shoulders, z);
        const rise = Math.max(0, cy - hood);
        // Follow the chin upwards so the undertray stays behind the lip.
        const floor = 0.167 + 0.063 * Math.max(0, (z - axles[1]) / 0.453);
        const side = (x: number, y: number) => [s * x, y, z];
        return [
          side(0, hood),
          side(cx * 0.72, hood - 0.009 + rise * 0.7 + 0.012 * Math.max(0, 1 - Math.abs(z - 1.31) / 0.25)),
          side(cx, cy),
          side(width - 0.008, belt),
          side(width, belt - 0.033),
          side(width, (low + belt) * 0.5),
          side(width - inset, low + 0.016),
          side(width - inset, low),
          side(0.63, floor),
          side(0, floor),
        ];
      }
      const side = p(w, b),
        shoulder = p(w * 0.956, h - 0.058);
      const middle = p(w * 0.72, h - 0.014, pull * 0.032);
      // Keep the door roll continuous where the sill turns into the wheel opening.
      const roll = p(w, (low + 0.016 + b) * 0.5);
      const floor = p(Math.min(w - 0.105, 0.63), light ? y : 0.167, pull * 0.154);
      const lip = p(w - inset, low + 0.016, pull * 0.052);
      return light
        ? [p(0, h, pull * 0.05), shoulder, side, bottom, p(0, y, pull * 0.12)]
        : [p(0, h, pull * 0.04), middle, shoulder, side, roll, lip, bottom, floor, p(0, 0.167, pull * 0.18)];
    }
    for (let i = 1; i < zs.length; i++) {
      const z = zs[i],
        prev = zs[i - 1];
      if (!light && prev >= axles[0]) {
        strip(
          hull(prev),
          hull(z),
          ['body', 'body', 'body', 'body', 'body', 'body', trim, tyre, tyre],
          [0, 0.55, (prev + z) / 2],
          'shell',
        );
        continue;
      }
      if (!light && z === axles[0]) {
        const next = hull(z);
        const old = hull(prev);
        const inside = [0, 0.55, (prev + z) / 2];
        strip(old, next, ['body', 'body', 'body'], inside, 'shell');
        panel([old[3], next[3], next[4]], 'body', inside, 'shellbody');
        strip(old.slice(3), next.slice(4), ['body', 'body', trim, tyre, tyre], inside, 'shell');
        continue;
      }
      strip(
        hull(prev),
        hull(z),
        light ? ['body', 'body', 'body', trim] : ['body', 'body', 'body', 'body', 'body', trim, tyre, tyre],
        [0, 0.55, (prev + z) / 2],
        'shell',
      );
    }
    for (const z of light ? [-2.395, 2.395] : [-2.395]) {
      const edge = hull(z);
      const dir = Math.sign(z);
      const center = edge.map(([, y], i) => [
        0,
        y,
        z -
          dir *
            (light ? [0.05, 0.052, 0.038, 0.09, 0.12] : [0.04, 0.035, 0.02, 0, 0.009, 0.061, 0.093, 0.16, 0.18])[i],
      ]);
      center[0] = edge[0];
      const mid = edge.map(([x, y, d], i) => [x * 0.72, y, center[i][2] * 0.58 + d * 0.42]);
      for (const [a, b] of light
        ? [[center, edge]]
        : [
            [center, mid],
            [mid, edge],
          ]) {
        for (let i = 0; i < edge.length - 1; i++) {
          const pts = [a[i], b[i], b[i + 1], a[i + 1]];
          panel(
            i === 0 ? [a[0], b[1], a[1]] : i === edge.length - 2 ? pts.slice(0, 3) : pts,
            i >= edge.length - (light ? 2 : 3) ? trim : 'body',
            [0, 0.6, 0],
            'shell',
          );
        }
      }
    }
    function canopy(z: number) {
      const [, linear, w, f] = section(roof, z);
      // Interpolate the crown with continuous tangents between the measured stations.
      const j = roof.findIndex((r, i) => i > 0 && r[0] >= z);
      const slope = (i: number) => {
        const a = roof[Math.max(i - 1, 0)],
          b = roof[Math.min(i + 1, roof.length - 1)];
        return i === 5 ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
      };
      const dz = roof[j][0] - roof[j - 1][0],
        t = (z - roof[j - 1][0]) / dz;
      const h =
        linear +
        t * (1 - t) * ((2 * t - 1) * (roof[j][1] - roof[j - 1][1]) + dz * ((1 - t) * slope(j - 1) - t * slope(j)));
      const deck = section(body, z)[2] - 0.028 + Math.max(0, -z - 1.2) * 0.023;
      // A straight belt between the pillars, clear of the curved shoulder.
      const base = light || z < -1.56 || z > 1.11 ? deck : 1.024 - 0.038 * z + Math.max(0, -z - 0.535) * 0.047;

      const p = (x: number, y: number) => [
        s * x,
        y,
        z + Math.max(0, z - 0.9) * 0.24 * (1 - (x / f) ** 2) - Math.max(0, -z - 1.91) * 0.23 * (1 - (x / f) ** 2),
      ];
      const drop = Math.min(0.052, (h - base) * 0.35);
      const top = p(w, h - drop),
        sill = p(f, base);
      // At the minimum City orbit, a 15 cm rail projects to about two pixels.
      if (light) return [p(0, h), p(w - 0.115, h - drop * 0.55), p(w + 0.04, h - drop), sill];
      return [
        p(0, h),
        top,
        p(w + 0.05, h - drop * 1.61),
        p(w + 0.056, h - drop * 2.02),
        p(f - 0.012, base + Math.min(0.021, drop * 0.42)),
        sill,
        p(f - 0.06, base - 0.034),
      ];
    }
    // Spend the coarse roof samples on the two headers and the crown.
    const stations = light ? [-2.2, -1.5, -1.12, -0.94, -0.15, 0.34, 0.52, 0.9, 1.29] : roof.map((r) => r[0]);
    if (!light)
      stations.push(
        -1.73,
        -1.23,
        -0.75,
        -0.325,
        0.03,
        0.32,
        0.72,
        1.02,
        -0.535,
        -0.435,
        0.385,
        0.437,
        -1.56,
        -1.535,
        -1.34,
        1.11,
      );
    stations.sort((a, b) => a - b);
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1],
        b = stations[i],
        m = (a + b) * 0.5;
      const pillar = m < -1.56 || m > 1.11 ? 'body' : m > -0.535 && m < -0.435 ? trim : pane;
      const glass = m < -1.01 || m > 0.437 ? pane : sky;
      const band = m > 0.385 && m < 0.437 ? trim : glass;
      strip(
        canopy(a),
        canopy(b),
        light
          ? [(m > -1.12 && m < -0.94) || (m > 0.34 && m < 0.52) ? 'body' : glass, 'body', pillar]
          : m < -1.56
            ? [band, 'body', 'body', 'body', 'body', 'body']
            : [band, 'body', trim, m > 1.11 || m < -1.535 ? trim : pillar, trim, 'body'],
        [0, 0.72, m],
        'roof',
      );
    }
    for (const z of axles) {
      const x = s * (light ? 0.8325 : 0.807);
      round(
        x,
        tyreRadius,
        z,
        'x',
        [
          [-tyreWidth / 2, tyreRadius],
          [tyreWidth / 2, tyreRadius],
        ],
        tyre,
        light ? 8 : 24,
      );
      if (light) continue;
      round(
        s * 0.935,
        tyreRadius,
        z,
        'x',
        [
          [0, 0.266],
          [s * 0.009, 0.252],
        ],
        metal,
        24,
      );
      round(
        s * 0.946,
        tyreRadius,
        z,
        'x',
        [
          [0, rimRadius],
          [s * 0.002, rimRadius],
        ],
        trim,
        24,
      );
      for (let i = 0; i < 10; i++) {
        const point = (r: number, t: number) => [
          s * 0.951,
          tyreRadius + r * Math.sin((i * Math.PI) / 5 + t),
          z + r * Math.cos((i * Math.PI) / 5 + t),
        ];
        panel([point(0.05, 0), point(0.232, 0.12), point(0.24, 0.34), point(0.085, 0.38)], metal, [0, tyreRadius, z]);
      }
      // Only the exposed hub face is visible against the wheel disc.
      panel(
        Array.from({ length: 12 }, (_, i) => [
          s * 0.955,
          tyreRadius + 0.072 * Math.cos((i * Math.PI) / 6),
          z + 0.072 * Math.sin((i * Math.PI) / 6),
        ]),
        trim,
        [0, tyreRadius, z],
      );
    }
    if (!light) {
      // Narrow flush pulls below the belt.
      for (const z of [-1.1, 0.03]) {
        const h = section(body, z)[2];
        const y = h - 0.145;
        const [, width, belt, cx, cy] = section(shoulders, z);
        const x = width + (cx - width) * Math.max(0, (y - belt) / (cy - belt));
        box(s * x, y, z, 0.024, 0.021, 0.173, '#45474e');
      }
      box(s * 0.874, 1.041, 0.856, 0.155, 0.038, 0.065, trim);
      skin(
        [
          [0.745, 0.963, 0.112, 0.037],
          [0.82, 0.977, 0.128, 0.054],
          [0.947, 0.967, 0.059, 0.025],
        ].map(([z, x, w, h]) =>
          [
            [-1, 0],
            [-0.7, 1],
            [0.68, 0.86],
            [1, 0],
            [0.6, -0.87],
            [-0.8, -1],
          ].map(([a, b]) => [s * (x + a * w), 1.085 + b * h, z]),
        ),
        'body',
      );
    }
    // Light strips bend around the fender corners. The rear lip projects
    // beyond the inset lighting panel, just above the return of the hatch.
    for (const front of light ? [true, false] : [false]) {
      const dir = front ? 1 : -1;
      const path = front
        ? [
            [0, 0.699, 2.395],
            [0.32, 0.699, 2.375],
            [0.49, 0.701, 2.341],
            [0.6, 0.706, 2.304],
            [0.705, 0.74, 2.255],
            [0.776, 0.741, 2.211],
          ]
        : [
            [0, 1.027, 2.395],
            [0.32, 1.027, 2.384],
            [0.49, 1.027, 2.358],
            [0.68, 1.027, 2.332],
            [0.771, 1.019, 2.288],
            [0.849, 1.054, 2.214],
          ];
      function bar([x, h, z]: V) {
        const p = (dy: number) => [s * x, h + dy * (x > 0.8 ? 0.42 : 1), dir * z];
        return [
          p(front ? 0.022 : 0.062),
          p(front ? 0.009 : 0.012),
          p(front ? -0.012 : -0.042),
          p(front ? -0.032 : -0.085),
        ];
      }
      // The fascia is edge-on overhead. Turn the outer lenses onto the
      // corners so the existing lamp shader still catches a few pixels.
      if (light) {
        const lens = front
          ? [
              [0.413, 0.765, 2.373],
              [0.782, 0.795, 2.26],
              [0.782, 0.843, 2.089],
              [0.413, 0.841, 2.199],
            ]
          : [
              [0.425, 1.212, 2.37],
              [0.769, 1.208, 2.3],
              [0.769, 1.243, 2.14],
              [0.425, 1.25, 2.209],
            ];
        panel(
          lens.map(([x, y, z]) => [s * x, y, dir * z]),
          front ? white : red,
          [0, 0.5, dir * 2.2],
        );
      }
      const nodes = light ? [path[0], path[2], path[5]] : path;
      for (let i = 1; i < nodes.length; i++) {
        const a = bar(nodes[i - 1]),
          b = bar(nodes[i]);
        if (light) strip(a.slice(1), b.slice(1), [front ? white : red], [0, 0.7, 0]);
        else strip(a, b, [trim, front ? white : red, trim], [0, 0.7, 0]);
      }
    }
    if (!light) {
      const point = (x: number, y: number, z: number) => [s * x, y, z];
      const patch = (pts: V[], c: string) =>
        panel(
          pts.map(([x, y, z]) => point(x, y, z)),
          c,
          [0, 0.55, 0],
        );
      // The hood terminates at the top edge of the lens. Each column runs
      // down the face, with the outer ones turning back towards the wheel.
      // x, z, crease height, lens depth, low beam top and bottom, intake foot.
      const nose = [
        [0, 2.395, 0.759, 0.034, 0.586, 0.53, 0],
        [0.473, 2.379, 0.759, 0.034, 0.586, 0.53, 0.609],
        [0.557, 2.365, 0.764, 0.037, 0.585, 0.585, 0.66],
        [0.627, 2.336, 0.776, 0.045, 0.592, 0.537, 0.699],
        [0.786, 2.269, 0.803, 0.062, 0.62, 0.554, 0.78],
        [0.867, 2.179, 0.822, 0.056, 0.633, 0.562, 0.805],
        [0.912, 2.112, 0.845, 0, 0.64, 0.574, 0.858],
      ];
      const columns = nose.map(([x, z, h, depth, high, low, foot]) => {
        // Bring the bumper returns around in plan below the lamps.
        const turn = Math.max(0, (x - 0.557) / 0.355);
        const at = (y: number, inset = 0) => {
          const blend = Math.min(1, Math.max(0, (0.574 - y) / 0.202));
          // Keep the lower corner forward while the lens tapers into the arch.
          const cheek = Math.min(1, Math.max(0, (0.812 - y) / 0.172));
          return point(x + turn * 0.001 * blend, y, z - inset + turn ** 3 * (0.012 * blend + 0.018 * cheek));
        };
        return [
          at(h),
          at(h - depth * 0.21),
          at(h - depth * 0.79),
          at(h - depth),
          at(high, 0.002),
          at(high * 0.62 + low * 0.38, 0.002),
          at(high * 0.39 + low * 0.61, 0.002),
          at(low, 0.002),
          at(0.453, 0.038 * (1 - turn ** 2)),
          at(0.396, 0.071 * (1 - turn ** 2)),
          point(foot + 0.036 * turn, 0.295 - 0.034 * turn, z - 0.128 + 0.137 * turn ** 2),
          point(foot + 0.019 * turn, 0.254 - 0.026 * turn, z - 0.162 + 0.164 * turn ** 2),
          point(foot * 0.75, 0.234 - 0.01 * turn, Math.max(2.102, z - 0.245)),
        ];
      });
      // Continue the shoulder bevel under the lamp tip so the hood normal
      // fades out before the flat face of the bumper.
      const returnPoint = point(0.915, 0.812, 2.119);
      // The last sample is the front wheel opening plus its 34 mm lip.
      const join = hull(zs[zs.length - 1]);
      const inside = [0, 0.55, 1.7];
      const crown = columns.map((c, i) => {
        const [x, y, z] = c[0];
        if (i === columns.length - 1) return point(0.807, 0.879, 2.11);
        const fraction = i / (columns.length - 1);
        return [
          x * (1 - 0.05 * fraction ** 2),
          (y + join[0][1]) * 0.5 + 0.014 + 0.024 * fraction ** 3,
          (z + join[0][2]) * 0.5,
        ];
      });
      for (let i = 1; i < columns.length; i++) {
        const a = columns[i - 1],
          b = columns[i];
        const slot = i >= 3 && i <= 5;
        const beam = i === 4 ? white : trim;
        const colors = [
          trim,
          white,
          trim,
          'body',
          slot ? trim : 'body',
          slot ? beam : 'body',
          slot ? trim : 'body',
          'body',
          'body',
          i === 1 ? '#252931' : 'body',
          '#727680',
          tyre,
        ];
        // Taper the strip and slot to single points without collapsed quads.
        colors.forEach((color, j) => {
          const pts = [a[j], a[j + 1], b[j + 1], b[j]];
          if ((i === columns.length - 1 && j < 3) || (i === 2 && j >= 4 && j < 7)) pts.pop();
          if (i === 3 && j >= 4 && j < 7) pts.shift();
          if (i === columns.length - 1 && j === 3) pts.splice(3, 0, returnPoint);
          panel(pts, color, inside, j < 3 ? 'lens' + color : 'shell' + color);
        });
        // Two slim louvres separate the intake from the continuous lower lip.
        if (i === 1) {
          for (const [y, width, z] of [
            [0.319, 0.56, 2.285],
            [0.356, 0.515, 2.306],
          ]) {
            const blade = (x: number, dy: number) => point(x, y + dy, z + dy * 0.56 - x * 0.028);
            panel([blade(0, 0), blade(width, 0), blade(width - 0.013, 0.011), blade(0, 0.011)], '#858d94', inside);
          }
        }
        // Separate lens normals break the hood slope at the crease.
        panel([crown[i - 1], crown[i], b[0], a[0]], 'body', inside, 'shellbody');
        const anchor = i === 1 ? join[0] : join[1];
        panel([anchor, crown[i - 1], crown[i]], 'body', inside, 'shellbody');
      }
      panel([join[0], join[1], crown[1]], 'body', inside, 'shellbody');
      const outer = [...columns[columns.length - 1]];
      panel([join[1], join[2], crown[crown.length - 1]], 'body', inside, 'shellbody');
      // Close the rolled fender and the undertray against the last body section.
      panel([join[2], join[3], outer[0]], 'body', inside, 'shellbody');
      const side = join.slice(3, 9);
      outer.splice(4, 0, returnPoint);
      const rows = [3, 4, 9, 11, 12, 13];
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1],
          b = rows[i];
        const color = i === 4 ? '#727680' : i === 5 ? tyre : 'body';
        if (i === 1) panel([join[2], crown[crown.length - 1], outer[0]], color, inside, 'shellbody');
        panel([side[i - 1], side[i], outer[b]], color, inside, 'shell' + color);
        for (let j = a; j < b; j++) panel([side[i - 1], outer[j], outer[j + 1]], color, inside, 'shell' + color);
      }
      panel([join[8], join[9], columns[0][12]], tyre, inside);
      for (let i = 1; i < columns.length; i++) panel([join[8], columns[i - 1][12], columns[i][12]], tyre, inside);
      const valance = [
        [
          [0, 0.29, -2.321],
          [0, 0.41, -2.395],
          [0, 0.51, -2.395],
        ],
        [
          [0.46, 0.29, -2.291],
          [0.46, 0.41, -2.378],
          [0.46, 0.51, -2.372],
        ],
        [
          [0.687, 0.323, -2.246],
          [0.631, 0.41, -2.345],
          [0.578, 0.51, -2.355],
        ],
      ];
      for (let i = 1; i < valance.length; i++)
        strip(
          valance[i - 1].map(([x, y, z]) => point(x, y, z)),
          valance[i].map(([x, y, z]) => point(x, y, z)),
          [trim, trim],
          [0, 0.55, 0],
        );
      patch(
        [
          [0.58, 0.566, -2.36],
          [0.763, 0.576, -2.289],
          [0.746, 0.551, -2.3],
          [0.58, 0.548, -2.36],
        ],
        '#a32f31',
      );
      const lip = [
        [0, 2.395],
        [0.36, 2.376],
        [0.62, 2.347],
        [0.79, 2.245],
      ].map(([x, z]) => [
        point(x, 1.156, -z + 0.012),
        point(x, 1.202, -z),
        point(x, 1.227, -z + 0.012),
        point(x, 1.188, -z + 0.159),
      ]);
      for (let i = 1; i < lip.length; i++)
        strip(lip[i - 1], lip[i], ['body', 'body', 'body'], [0, 1.18, -2.29], 'lip');
    }
  }
  return packFaces(
    faces,
    (c) => (c === 'body' ? 0 : c === white ? 1 : c === red ? 2 : c === pane || c === sky ? 3 : 4),
    paint,
  );
}
/** The five paints City uses. Hex values are estimates. */
export const MODEL_Y_PAINTS = {
  white: { name: 'White', hex: '#f2f3f3' }, black: { name: 'Black', hex: '#24262b' }, grey: { name: 'Grey', hex: '#70777e' },
  blue: { name: 'Blue', hex: '#254662' }, red: { name: 'Red', hex: '#831a29' },
};
export function roadModelYGeometry(paint = '#b6bcc4') {
  return build(paint, false);
}
export function roadModelYTrafficGeometry(paint = '#ffffff') {
  return build(paint, true);
}
