import { faceKit, packFaces, type V } from './face-kit';

export type PickupTrim = 'xl' | 'xlt';
export const roadPickupLength = (trim: PickupTrim) => (trim === 'xl' ? 5.794 : 5.893);
export const PICKUP_PAINTS: Record<string, string> = {
  white: '#e5e6e3',
  black: '#202227',
  silver: '#afb7bc',
  grey: '#50575c',
  stone: '#989188',
  blue: '#29598d',
  red: '#ad292c',
};
const body = '#ffffff',
  glass = '#203544',
  tyre = '#1c1e22',
  black = '#242830',
  chrome = '#abb4bd',
  red = '#d52632',
  white = '#fff6de',
  amber = '#ff9728';

// Plan-view setback at the grille and the more sharply swept lamp returns.
const setback = (x: number) => 0.15 * x * x + 0.52 * Math.max(0, Math.abs(x) - 0.68);

// Stations run aft from the leading bumper. Work on one half at a time.
export function roadF150Geometry({
  trim = 'xlt',
  near = true,
  paint = PICKUP_PAINTS.white,
}: { trim?: PickupTrim; near?: boolean; paint?: string } = {}) {
  const crew = trim === 'xlt',
    L = roadPickupLength(trim),
    cab = crew ? 3.952 : 3.078,
    H = crew ? 1.958 : 1.948;
  const front = 0.963,
    rear = front + (crew ? 3.693 : 3.594);
  const k = faceKit(),
    z = (d: number) => L / 2 - d,
    finish = crew ? chrome : black,
    bumper = crew ? chrome : '#686e76',
    valance = crew ? tyre : '#484e56',
    bumperHeight = 0.24;
  const box = (x: number, y: number, d: number, w: number, h: number, l: number, c: string) =>
    k.box(x, y, z(d), w, h, l, c);
  box(0, 0.59, L / 2, 1.37, 0.34, L - 0.36, tyre);
  box(0, 0.814, cab / 2 + 0.08, 1.34, 0.62, cab - 0.16, body);
  box(0, 0.847, (cab + L) / 2, 1.78, 0.11, L - cab - 0.12, '#828990');
  if (near) for (let i = -6; i <= 6; i++) box(i * 0.12, 0.908, (cab + L) / 2, 0.065, 0.016, L - cab - 0.24, '#969da3');
  for (const s of [-1, 1]) {
    const p = (x: number, y: number, d: number) => [s * x, y, z(d)];
    const strip = (rows: V[][], c: string, inside: V, group?: string) => {
      for (let i = 1; i < rows.length; i++)
        for (let j = 1; j < rows[i].length; j++)
          k.panel([rows[i - 1][j - 1], rows[i][j - 1], rows[i][j], rows[i - 1][j]], c, inside, group);
    };
    // Wheel openings and the rolled shoulder use the same longitudinal samples.
    for (const axle of [front, rear]) {
      const bed = axle === rear,
        start = bed ? cab + 0.035 : 0.164,
        end = bed ? L - 0.09 : cab;
      const arch = near
        ? [-0.59, -0.55, -0.52, -0.49, -0.43, -0.34, -0.21, 0, 0.21, 0.34, 0.43, 0.49, 0.52, 0.55, 0.7]
        : [-0.55, -0.48, -0.32, 0, 0.32, 0.48, 0.55];
      const stations = [start, ...(bed ? [] : [0.296]), ...arch.map((v) => axle + v), ...(bed ? [] : [1.84, 2.8]), end];
      const rows = stations.map((d) => {
        const r = Math.abs(d - axle),
          y = Math.max(0.493, 0.414 + Math.sqrt(Math.max(0, 0.525 ** 2 - r * r)));
        const bulge = Math.max(0, Math.min(1, (0.71 - r) / 0.24));
        const w =
          0.967 + 0.0475 * bulge - (bed ? (d === end ? 0.05 : 0) : d === start ? 0.256 : d === 0.296 ? 0.112 : 0);
        // Fade the flare into the door before the shoulder. Otherwise the
        // arch's short, steep facets pull the upper panel normals inward.
        const shoulder = w - 0.041 * bulge;
        const h = bed ? 1.337 : 1.196 + 0.151 * Math.min(1, (d - start) / 1.55);
        // Fan the lip out along the arch, including its near-vertical ends.
        const flare = !bed && d < front ? 0 : (d - axle) * Math.min(1, Math.max(0, (0.7 - r) / 0.15));
        const a = p(w - 0.009, y, d),
          b = p(w, y + 0.059, d + flare * 0.074),
          c = p(shoulder - 0.013, Math.min(1.18, h - 0.094), d),
          e = p(shoulder - 0.061, h, d);
        return near
          ? [
              p(0.68, y, d),
              a,
              b,
              p(w - 0.035, y + 0.138, d + flare * 0.152),
              p(shoulder - 0.023, 1.102, d),
              c,
              p(shoulder - 0.014, h - 0.068, d),
              e,
            ]
          : [a, b, c, e];
      });
      if (near) {
        strip(
          rows.map((row) => [row[0], row[1]]),
          tyre,
          p(0, 1.3, axle),
        );
        for (const row of rows) row.shift();
        box(s * 0.687, 0.721, axle, 0.018, 0.5, 1.1, tyre);
      }
      strip(rows, body, p(0, 0.81, axle), 'flank' + s);
      for (const row of [rows[0], rows.at(-1)!])
        k.panel([...row, p(0, row.at(-1)![1], L / 2 - row[0][2]), [0, row[0][1], row[0][2]]], body, p(0, 0.8, axle));
      const rail = rows.map((row) => row.at(-1)!);
      if (bed) {
        strip(
          rail.map((a) => [a, [s * 0.806, 1.337, a[2]], [s * 0.806, 0.89, a[2]]]),
          body,
          p(0.9, 1, rear),
        );
        box(s * 0.876, 1.354, (start + end) / 2, 0.154, 0.035, end - start, black);
        box(s * 0.752, 0.993, rear, 0.22, 0.2, 1.04, '#697179');
      } else {
        strip(
          rail.map((a) => [a, [s * 0.68, a[2] > z(1.74) ? 1.205 : 1.315, a[2]]]),
          body,
          p(0, 0.7, front),
          'flank' + s,
        );
      }
    }
    // Interpolate on the same two planes as the underlying fascia so
    // narrow grille bars cannot sink into the corner as they meet the lens.
    const faceDepth = (x: number) =>
      x <= 0.68
        ? (x * setback(0.68)) / 0.68
        : setback(0.68) + ((x - 0.68) * (setback(0.954) - setback(0.68))) / (0.954 - 0.68);
    // Raised hood spine and outer chamfers. The end stations sweep around the lamps.
    const hood = (near ? [0.065, 0.095, 0.18, 0.34, 0.68, 1.1, 1.46, 1.74] : [0.065, 0.21, 1.05, 1.74]).map((d) => {
      const h = 1.361 + 0.087 * Math.min(1, d / 1.58) - 0.077 * Math.max(0, 1 - d / 0.42);
      const t = Math.max(0, 1 - d / 0.44),
        w = 0.917 - 0.049 * t;
      const a = p(0, h, d),
        b = p(0.48, h - 0.024, d + 0.025 * t),
        c = p(w, h - 0.068, d + 0.245 * t);
      return near
        ? [
            a,
            p(0.39, h - 0.011, d + 0.01 * t),
            b,
            p(0.55, h - 0.067, d + 0.067 * t),
            p(w - 0.088, h - 0.063, d + 0.16 * t),
            c,
            p(w - 0.05, 1.13, d + 0.245 * t),
          ]
        : [a, b, c, p(w - 0.05, 1.13, d + 0.245 * t)];
    });
    const lip = hood[0].slice(0, -1);
    strip([lip, lip.map(([x]) => [x, 1.228, z(0.017 + faceDepth(Math.abs(x)))])], body, p(0, 1, 1), 'hood');
    strip(hood, body, p(0, 0.86, 1), 'hood');
    // Continuous glasshouse loft, with a separate roof roll and header.
    const roof = (
      near
        ? [
            [2.222, 0.051],
            [2.275, 0.026],
            [2.35, 0.013],
            [2.48, 0.004],
            [(2.48 + cab - 0.29) / 2, 0],
            [cab - 0.29, 0.007],
            [cab - 0.17, 0.025],
            [cab - 0.102, 0.077],
          ]
        : [
            [2.222, 0.051],
            [2.34, 0],
            [cab - 0.22, 0.01],
            [cab - 0.102, 0.077],
          ]
    ).map(([d, drop]) => {
      const y = H - drop;
      return near
        ? [p(0, y, d), p(0.51, y - 0.012, d), p(0.694, y - 0.03, d), p(0.748, y - 0.045, d), p(0.777, y - 0.072, d)]
        : [p(0, y, d), p(0.729, y - 0.037, d), p(0.777, y - 0.072, d)];
    });
    strip(roof, body, p(0, 1.4, 2.6), 'roof');
    const base = [
      p(0, 1.452, 1.487),
      p(0.51, 1.414, 1.526),
      p(0.79, 1.363, 1.637),
      p(0.852, 1.334, 1.693),
      p(0.916, 1.278, 1.745),
    ];
    // Close the cowl under the straight lower edge of the windshield.
    strip(
      (near ? base : [base[0], base[2], base[4]]).map((v) => [v, [v[0], 1.24, v[2]]]),
      body,
      p(0, 1.3, 2.4),
      'cowl',
    );
    const back = [
      p(0, 1.306, cab),
      p(0.51, 1.306, cab),
      p(0.69, 1.306, cab),
      p(0.82, 1.306, cab),
      p(0.916, 1.278, cab),
    ];
    for (const [line, row, isFront] of [
      [base, roof[0], true],
      [back, roof.at(-1)!, false],
    ] as const) {
      const lower = near ? line : [line[0], line[2], line[4]];
      const mix = (t: number) => row.map((a, i) => a.map((v, j) => v + (lower[i][j] - v) * t));
      const bands = near ? [row, mix(isFront ? 0.025 : 0.08), mix(0.91), lower] : [row, lower];
      for (let i = 1; i < bands.length; i++)
        for (let j = 1; j < row.length; j++)
          strip(
            [bands[i - 1].slice(j - 1, j + 1), bands[i].slice(j - 1, j + 1)],
            j === row.length - 1 || (near && i !== 2) ? body : glass,
            p(0, 1.52, isFront ? 2.53 : cab - 0.53),
            near && isFront && i === 3 ? 'cowl' : undefined,
          );
    }
    // The shoulder, pillars and roof terminate at one aperture. The panes
    // share a plane 5 mm inside the rubber seal, with no paint behind them.
    const rim = roof.map((r) => r.at(-1)!);
    const inside = p(0, 1.54, 2.5);
    const side = (d: number, y: number, inset = 0) => p(0.93 - (y - 1.32) * 0.28 - inset, y, d);
    const end = cab - 0.15;
    const opening = [
      side(1.817, 1.345),
      side(1.817, 1.44),
      side(2.34, H - 0.137),
      side(2.43, H - 0.096),
      side(end - 0.06, H - 0.096),
      side(end, H - 0.151),
      side(end, 1.391),
      side(2.49, 1.391),
      side(2.22, 1.345),
    ];
    const [frontSill, post, rake, brow, lintel, corner, rearSill, step, drop] = opening;
    const panel = (points: V[], color = body) => k.panel(points, color, inside, color === body ? 'roof' : undefined);
    panel([base[4], frontSill, post]);
    panel([base[4], post, rake, rim[0]]);
    panel([rim[0], rake, brow, rim[1]]);
    // Follow the roof roll without interpolating its curve into the glass.
    const last = rim.length - 1;
    for (let r = 1; r < last - 1; r++) panel([brow, rim[r], rim[r + 1]]);
    panel([brow, rim[last - 1], lintel]);
    panel([rim[last - 1], rim[last], corner, lintel]);
    panel([rim[last], back[4], rearSill, corner]);
    const sill = (v: V) => [s * 0.916, 1.278, v[2]];
    strip(
      [frontSill, drop, step, rearSill].map((v) => [v, sill(v)]),
      body,
      inside,
    );
    panel([base[4], sill(frontSill), frontSill]);
    panel([back[4], rearSill, sill(rearSill)]);

    const pane = near
      ? [
          side(1.837, 1.365, 0.005),
          side(1.837, 1.43, 0.005),
          side(2.35, H - 0.155, 0.005),
          side(2.434, H - 0.116, 0.005),
          side(end - 0.068, H - 0.116, 0.005),
          side(end - 0.02, H - 0.16, 0.005),
          side(end - 0.02, 1.411, 0.005),
          side(2.487, 1.411, 0.005),
          side(2.217, 1.365, 0.005),
        ]
      : opening;
    const seal = '#161d24';
    if (near)
      strip(
        [...opening, frontSill].map((v, j) => [v, pane[j % pane.length]]),
        seal,
        inside,
      );
    const [lower, leading, slope, upper, trailing, bevel, bottom, high, low] = pane;
    // Split at the stepped sill so the fan never spans a concave corner.
    panel([lower, leading, slope, upper, high, low], glass);
    if (crew) {
      const pillar = [2.934, 3.022].map((x) => [
        side(x, upper[1], near ? 0.005 : 0),
        side(x, high[1], near ? 0.005 : 0),
      ]);
      strip([[upper, high], pillar[0]], glass, inside);
      strip(pillar, seal, inside);
      panel([...pillar[1], bottom, bevel, trailing], glass);
    } else panel([upper, trailing, bevel, bottom, high], glass);
    if (near) {
      for (const handle of crew ? [2.94, end] : [end]) box(s * 0.956, 1.237, handle - 0.164, 0.043, 0.04, 0.198, black);
      box(s * 0.916, 0.414, (cab + 1.56) / 2, 0.131, 0.067, cab - 1.56, black);
    }
    // Bowed grille and bumper, stacked lenses and amber intermediate bar.
    const fascia = (a: number, b: number, y: number, h: number, d: number, c: string) => {
      const pt = (x: number, v: number) => p(x, v, d + faceDepth(x));
      k.panel([pt(a, y), pt(b, y), pt(b, y + h), pt(a, y + h)], c, p(0, 0.8, 1));
    };
    // One backing closes the three fascia bands towards the front wheels.
    k.panel([p(0, 0.33, 0.37), p(0.97, 0.33, 0.37), p(0.97, 1.231, 0.37), p(0, 1.231, 0.37)], tyre, p(0, 0.6, 0.24));
    // Return the bumper and chin into the front wheel openings.
    for (const [y, h, d, c] of [
      [0.427, bumperHeight, 0.012, bumper],
      [0.33, 0.099, 0.037, valance],
      [0.691, 0.54, 0.028, body],
    ] as const) {
      // The raised rear edge catches light above the recessed intake.
      const bevel = c === bumper;
      const top = bevel ? 0.691 : y + h;
      const end = d + setback(0.954);
      const edge = [p(0.954, y, end), p(0.954, y + h, end)];
      strip([edge, [p(0.97, y, 0.37), p(0.97, top, 0.37)]], c, p(0, 0.8, 0.4));
      if (bevel)
        k.panel([edge[1], p(0.954, top, 0.028 + setback(0.954)), p(0.97, top, 0.37)], c, p(0, 0.6, 0.3));
      for (const v of [y, y + h]) {
        // A 16 mm step meets the painted lower grille edge at all three stations.
        const highlight = bevel && v !== y;
        const backY = v === y ? y : top;
        strip(
          [
            [p(0, v, d), p(0.68, v, d + setback(0.68)), p(0.954, v, end)],
            highlight
              ? [p(0, top, 0.028), p(0.68, top, 0.028 + setback(0.68)), p(0.954, top, 0.028 + setback(0.954))]
              : [p(0, backY, 0.37), p(0.68, backY, 0.37), p(0.97, backY, 0.37)],
          ],
          highlight ? (crew ? '#d5dce0' : '#9aa1a8') : c,
          p(0, y + h * 0.5, 0.2),
        );
      }
    }
    for (const [a, b] of [
      [0, 0.68],
      [0.68, 0.954],
    ]) {
      fascia(a, b, 0.691, 0.54, 0.028, body);
      fascia(a, b, 0.427, bumperHeight, 0.012, bumper);
      fascia(a, b, 0.33, 0.099, 0.037, valance);
    }
    fascia(0, 0.61, 0.454, 0.166, 0, tyre);
    fascia(0, 0.68, 0.768, 0.45, 0.021, '#10161d');
    const bar = crew ? '#59616a' : '#404850';
    if (near) for (const y of [0.828, 1.149]) fascia(0, 0.68, y, 0.013, 0.016, bar);
    // The two heavy rails continue into the pods either side of the amber strip.
    for (const y of [0.924, 1.034]) {
      fascia(0, 0.68, y, 0.025, 0.014, bar);
      fascia(0.68, 0.752, y, 0.025, 0.014, bar);
    }
    if (near) {
      const pod = [
        [0.68, 0.768],
        [0.89, 0.768],
        [0.93, 0.806],
        [0.93, 1.185],
        [0.905, 1.218],
        [0.68, 1.218],
      ];
      k.panel(
        pod.map(([x, y]) => p(x, y, 0.021 + faceDepth(x))),
        '#20262d',
        p(0, 0.8, 1),
      );
    } else fascia(0.68, 0.93, 0.768, 0.45, 0.021, '#20262d');
    fascia(0.888, 0.914, 0.829, 0.329, 0.007, white);
    for (const y of [0.829, 1.133]) fascia(0.704, 0.889, y, 0.025, 0.007, white);
    fascia(0.692, 0.888, 0.975, 0.028, 0.005, amber);
    if (near) {
      for (const y of [0.869, 1.042]) fascia(0.752, 0.87, y, 0.074, 0.012, '#89939d');
      fascia(0.689, 0.89, 0.478, 0.122, 0.005, black);
      if (crew) fascia(0.735, 0.853, 0.51, 0.055, 0.001, white);
    }
    // Tail light wraps from the gate jamb onto the quarters.
    box(s * 0.857, 1.072, L - 0.081, 0.139, 0.419, 0.113, red);
    k.panel(
      [p(0.974, 1.281, L - 0.317), p(0.938, 1.281, L - 0.057), p(0.938, 0.862, L - 0.057), p(0.973, 0.883, L - 0.185)],
      red,
      p(0, 1, L - 0.3),
    );
    if (near) box(s * 0.847, 1.026, L - 0.022, 0.107, 0.074, 0.014, chrome);
    for (const axle of [front, rear]) {
      const n = near ? 20 : 10;
      k.round(
        s * 0.836,
        0.41,
        z(axle),
        'x',
        (near
          ? [
              [-0.137, 0.353],
              [-0.103, 0.41],
              [0.099, 0.41],
              [0.138, 0.352],
            ]
          : [
              [-0.128, 0.41],
              [0.138, 0.41],
            ]
        ).map(([x, r]) => [s * x, r]),
        tyre,
        n,
      );
      if (near) {
        k.round(
          s * 0.836,
          0.41,
          z(axle),
          'x',
          [
            [s * 0.139, 0.245],
            [s * 0.147, 0.235],
          ],
          crew ? '#46505c' : chrome,
          16,
        );
        for (let i = 0; i < 8; i++) {
          const f = (r: number, t: number) =>
            p(0.988, 0.41 + r * Math.cos(t + (i * Math.PI) / 4), axle + r * Math.sin(t + (i * Math.PI) / 4));
          if (crew)
            strip(
              [
                [f(0.214, -0.393), f(0.233, -0.393)],
                [f(0.214, 0), f(0.233, 0)],
                [f(0.214, 0.393), f(0.233, 0.393)],
              ],
              chrome,
              p(0, 0.41, axle),
            );
          k.panel(
            crew
              ? [f(0.048, -0.32), f(0.219, -0.186), f(0.215, 0.232), f(0.048, 0.32)]
              : [f(0.131, -0.158), f(0.195, -0.127), f(0.195, 0.127), f(0.131, 0.158)],
            crew ? chrome : black,
            p(0, 0.41, axle),
          );
        }
        k.round(
          s * 0.836,
          0.41,
          z(axle),
          'x',
          [
            [s * 0.155, 0.081],
            [s * 0.164, 0.073],
          ],
          chrome,
          8,
        );
      } else
        k.panel(
          Array.from({ length: 8 }, (_, i) =>
            p(0.984, 0.41 + 0.224 * Math.cos((i * Math.PI) / 4), axle + 0.224 * Math.sin((i * Math.PI) / 4)),
          ),
          chrome,
          p(0, 0.41, axle),
        );
    }
  }
  box(0, 1.038, L - 0.117, 1.634, 0.579, 0.111, body);
  box(0, 1.351, L - 0.097, 1.892, 0.055, 0.158, black);
  box(0, 0.579, L - 0.102, 1.889, 0.234, 0.204, finish);
  box(0, 1.223, L - 0.053, 0.327, 0.088, 0.021, black);
  box(0, 1.029, cab + 0.076, 1.665, 0.592, 0.076, body);
  if (near) {
    box(0, H - 0.077, cab - 0.087, 0.332, 0.05, 0.047, red);
    box(0, 0.699, L - 0.096, 1.852, 0.039, 0.192, black);
    box(0, 0.59, L - 0.01, 0.49, 0.149, 0.019, tyre);
  }
  // The Lab sun projects an oversize mirror shadow down the door. Pack the
  // mirrors last so the shadow pass can stop before them in the same draw.
  const shadowCount = k.faces.reduce((count, face) => count + 3 * (face.points.length - 2), 0);
  if (near)
    for (const s of [-1, 1]) {
      box(s * 0.976, 1.316, 1.845, 0.222, 0.057, 0.09, black);
      box(s * 1.099, 1.395, 1.852, 0.219, 0.154, 0.122, black);
      box(s * 1.099, 1.399, 1.915, 0.181, 0.114, 0.01, chrome);
    }
  const geometry = packFaces(
    k.faces,
    (c) => (c === body ? 0 : c === amber ? 5 : c === white ? 1 : c === red ? 2 : c === glass ? 3 : 4),
    paint,
  );
  geometry.userData.shadowCount = shadowCount;
  return geometry;
}
