// Midsize pickup in the shape of the 2026 Toyota Tacoma TRD Off-Road (black flares), Double Cab, 5 ft bed, 4x4.
// Its own skin, not the shared shell: the flares, lamps and grille are cut into the body, not laid over it.
// No badges or lettering. Sources, measurements and estimates: docs/road-tacoma.md.
import type { V } from './face-kit';
import { AMBER, BLACK, GLASS, HEAD, METAL, PAINT, SHADE, TAIL, TYRE, carKit, line, mirror, packCar, strip, type CarKit, type CarPaint, type P2, type Surface } from './car-parts';
import { curve } from './car-body';

export const TACOMA = { length: 5.411, width: 1.980, height: 1.895, wheelbase: 3.350 };
const half = TACOMA.length / 2;
export const TACOMA_AXLES = [half - .945 - TACOMA.wheelbase, half - .945] as const;
const [REAR, FRONT] = TACOMA_AXLES;

/**
 * Three of the 2026 colours in Toyota's release of 13 November 2025 (pressroom.toyota.com,
 * "The 2026 Toyota Tacoma: Adventure Awaits"). The names are Toyota's; the hex values are estimates.
 */
export const TACOMA_PAINTS: Record<string, CarPaint> = {
  white: { name: 'Ice Cap', hex: '#e0e1df' },
  grey: { name: 'Underground', hex: '#54585b' },
  red: { name: 'Supersonic Red', hex: '#a3242b' },
};

/** Unpainted flares and bumper plastic, a little warmer than the kit's trim so shade doesn't turn it navy. */
const FLARE = '#6f6f6e';
const SKID = '#7d8184';
/** The tail lamp's dark red housing. The lit part inside it is the kit's tail lamp. */
const LENS = '#7a1418';
const RIM = '#b9bec1';
const SPOKE = '#55585b';

/** Where the body's corners meet its sides, and the flat faces between them. */
const TAIL_SEAM = -2.440, NOSE_SEAM = 2.465, GATE = -2.5905;
const WALL = -.985, RAIL = .800;

/**
 * The side, rear first: z, then height and half width of the top edge, the shoulder below it, the
 * crease, the waist and the lower edge. The fenders swell round the wheels; the doors are drawn in and tuck under.
 */
const SIDE: readonly (readonly number[])[] = [
  [TAIL_SEAM, 1.375, .880, 1.325, .905, .930, .926, .765, .915, .555, .905],
  [-2.330, 1.375, .893, 1.325, .922, .940, .944, .760, .934, .530, .922],
  [REAR - .615, 1.375, .900, 1.322, .930, 1.060, .955, .720, .950, .460, .938],
  [REAR, 1.375, .906, 1.318, .938, 1.065, .965, .720, .960, .460, .948],
  [REAR + .615, 1.375, .900, 1.312, .928, 1.055, .950, .720, .942, .460, .930],
  [-.840, 1.326, .862, 1.268, .890, 1.020, .911, .660, .868, .470, .840],
  [0, 1.262, .862, 1.200, .890, .995, .913, .640, .868, .470, .840],
  [.980, 1.268, .862, 1.204, .892, .990, .914, .640, .872, .470, .844],
  [FRONT - .615, 1.276, .876, 1.210, .912, 1.055, .944, .700, .938, .460, .926],
  [FRONT, 1.238, .892, 1.184, .934, 1.060, .964, .700, .960, .460, .948],
  [FRONT + .615, 1.206, .880, 1.166, .914, 1.056, .946, .820, .944, .460, .930],
  [NOSE_SEAM, 1.200, .868, 1.160, .898, 1.040, .930, .830, .938, .520, .905],
];
const sideAt = curve(SIDE);

/** Half of a wheel opening and of the flare's outer line, from the top out and down: [distance from the axle, height]. */
const OPEN: readonly P2[] = [[.240, .945], [.370, .915], [.455, .820], [.505, .660], [.525, .460]];
const FLARED: readonly P2[] = [[.280, 1.026], [.435, .992], [.532, .880], [.582, .700], [.600, .460]];
const OPEN_FAR: readonly P2[] = [[.300, .945], [.470, .800], [.525, .460]];
const FLARED_FAR: readonly P2[] = [[.340, 1.026], [.545, .860], [.600, .460]];
/** City keeps the squared shoulder and one straight leg. */
const OPEN_CITY: readonly P2[] = [[.330, .945], [.525, .460]];
const FLARED_CITY: readonly P2[] = [[.400, 1.030], [.600, .460]];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixV = (a: V, b: V, t: number): V => a.map((v, i) => mix(v, b[i], t));
/** Plan curve of a corner: 0 on the centre line, 1 where it meets the side. */
const turn = (t: number, n: number) => 1 - Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, t), n)), 1 / n);
/** Triangles between two edges with different numbers of points, both given rear first. Listed one by one, so both sides of the truck split the same way. */
function stitch(a: readonly V[], b: readonly V[]): V[][] {
  const out: V[][] = [], share = (e: readonly V[], i: number) => (e[i][2] - e[0][2]) / (e[e.length - 1][2] - e[0][2]);
  for (let i = 0, j = 0; i < a.length - 1 || j < b.length - 1;) {
    const up = j === b.length - 1 || i < a.length - 1 && share(a, i + 1) < share(b, j + 1);
    out.push(up ? [a[i], a[++i], b[j]] : [a[i], b[j], b[++j]]);
  }
  return out;
}
const mirrored = (points: readonly P2[]): P2[] => [...points.slice().reverse().map(([d, y]): P2 => [-d, y]), ...points];

/** Point at `x` on a row of points running outwards. */
function across(row: readonly V[], x: number): V {
  const i = Math.max(1, Math.min(row.length - 1, row.findIndex(p => p[0] >= x) < 0 ? row.length - 1 : row.findIndex(p => p[0] >= x)));
  const a = row[i - 1], b = row[i];
  return mixV(a, b, (x - a[0]) / Math.max(1e-6, b[0] - a[0]));
}
/** An end's drawn facets as a surface: (across, y). `rows` run downwards, each from the centre line out. */
const endSurface = (rows: readonly (readonly V[])[], dir: number): Surface => (x, y, lift) => {
  const s = Math.sign(x) || 1, at = rows.map(row => across(row, Math.abs(x)));
  const i = Math.max(1, at.findIndex(p => p[1] <= y) < 0 ? at.length - 1 : at.findIndex(p => p[1] <= y));
  const p = mixV(at[i - 1], at[i], (at[i - 1][1] - y) / Math.max(1e-6, at[i - 1][1] - at[i][1]));
  return [s * p[0], y, p[2] + dir * lift];
};

/** A wheel whose flat tread stands on the ground, its size averaged over the corners so coarse ones don't look bigger. */
function tyre(kit: CarKit, x: number, z: number) {
  const r = .401, w = .265, face = w / 2, s = Math.sign(x), { near, lean } = kit;
  const n = near ? 18 : lean ? 8 : 10, flat = Math.PI / n, size = near ? r / Math.cos(flat) : r * .5 * (1 + 1 / Math.cos(flat)) * .985;
  const ring = (d: number, radius: number, m = n) => Array.from({ length: m }, (_, i): V => {
    const a = Math.PI / m + i * 2 * Math.PI / m;
    return [x + s * d, r + radius * Math.cos(a), z + radius * Math.sin(a)];
  });
  const hub: V = [x - s, r, z];
  const band = (d0: number, r0: number, d1: number, r1: number, colour: string, away: V, smooth?: string) => {
    const a = ring(d0, r0), b = ring(d1, r1);
    for (let i = 0; i < n; i++) kit.panel([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], colour, away, smooth);
  };
  if (!near) {
    const a = ring(-face, size), b = ring(face, size);
    // The arch hides the top of the tread.
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (a[i][1] + a[j][1] < 2.6 * r) kit.panel([a[i], a[j], b[j], b[i]], TYRE, [x, r, z], `tread${x}${z}`); }
    kit.panel(b, TYRE, hub);
    // The far wheels' inner faces, seen under the body.
    kit.panel(a.filter(p => p[1] < r * (lean ? 1.5 : 1.2)), TYRE, [x, r, z]);
    kit.panel(ring(face + .010, .240), '#a5aaad', hub);
    return;
  }
  kit.panel(ring(-face, size), TYRE, [x, r, z]);
  band(-face, size, face * .74, size, TYRE, [x, r, z], `tread${x}${z}`);
  band(face * .74, size, face, size - .038, '#2f3033', [x, r, z], `wall${x}${z}`);
  band(face, size - .038, face + .002, .238, '#2f3033', hub);
  // A bright machined lip round a dark dish, six dark spokes with machined ends.
  band(face + .008, .240, face + .004, .212, RIM, hub);
  kit.panel(ring(face - .030, .216), BLACK, hub);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3, at = (d: number, radius: number, side: number): V =>
      [x + s * d, r + radius * Math.cos(a) - side * Math.sin(a), z + radius * Math.sin(a) + side * Math.cos(a)];
    kit.panel([at(face - .004, .040, -.034), at(face - .004, .160, -.038), at(face - .004, .160, .038), at(face - .004, .040, .034)], SPOKE, hub);
    // Its end is a broad machined pad against the lip.
    kit.panel([at(face, .142, -.034), at(face, .142, .034), at(face + .003, .220, .052), at(face + .003, .220, -.052)], RIM, hub);
  }
  kit.panel(ring(face + .004, .052, 6), SPOKE, hub);
}

export function roadTacomaGeometry(detail: { near?: boolean; lean?: boolean } = {}) {
  const kit = carKit(detail.near ?? true, detail.lean), { near, lean } = kit;
  const open = near ? OPEN : lean ? OPEN_CITY : OPEN_FAR, flared = near ? FLARED : lean ? FLARED_CITY : FLARED_FAR;

  // ---- The side: columns of [top edge, shoulder, crease, waist, lower edge], cut round the flares.
  const outer = mirrored(flared);
  const flareY = new Map<number, number>();
  for (const axle of TACOMA_AXLES) for (const [d, y] of outer) flareY.set(axle + d, y);
  const table = near ? [TAIL_SEAM, -2.330, -.915, -.840, -.420, 0, .490, .980, 1.060, NOSE_SEAM] : lean ? [TAIL_SEAM, -.840, .980, NOSE_SEAM] : [TAIL_SEAM, -2.330, -.840, .980, NOSE_SEAM];
  if (near) for (const axle of TACOMA_AXLES) flareY.set(axle, 1.026);
  // Above the crease the lighter forms need only the stations where the fenders start, peak and end.
  const leg = flared[flared.length - 1][0], lampAt = FRONT + flared[lean ? 0 : 1][0];
  const zs = [...new Set([...table, ...flareY.keys()])].sort((a, b) => a - b);
  const columns = zs.map(z => {
    const v = sideAt(z), cut = flareY.get(z), rows: P2[] = [0, 1, 2, 3, 4].map(k => [v[2 * k], v[2 * k + 1]]);
    const xAt = (y: number) => { const i = Math.max(1, rows.findIndex(r => r[0] <= y)); return mix(rows[i - 1][1], rows[i][1], (rows[i - 1][0] - y) / (rows[i - 1][0] - rows[i][0])); };
    if (cut !== undefined) for (const k of [3, 4]) { const y = Math.max(rows[k][0], cut); rows[k] = [y, xAt(y)]; }
    // The lighter forms have no waist: the door runs straight from the crease to the tucked lower edge.
    return (near ? rows : [rows[0], rows[1], rows[2], rows[4]]).map(([y, x]): V => [x, y, z]);
  });
  const bands = columns[0].length - 1;
  const flip = (p: V, s: number): V => [s * p[0], p[1], p[2]];
  const upper = near ? zs : [...table, REAR + leg, FRONT - leg, lampAt].sort((a, b) => a - b);
  const column = (z: number): V[] => {
    const i = Math.max(1, Math.min(zs.length - 1, zs.findIndex(v => v >= z) < 0 ? zs.length - 1 : zs.findIndex(v => v >= z)));
    return columns[i - 1].map((p, k) => mixV(p, columns[i][k], (z - zs[i - 1]) / (zs[i] - zs[i - 1])));
  };
  const edge = (z: number): V => {
    const i = Math.max(1, Math.min(upper.length - 1, upper.findIndex(v => v >= z) < 0 ? upper.length - 1 : upper.findIndex(v => v >= z)));
    return mixV(columns[zs.indexOf(upper[i - 1])][0], columns[zs.indexOf(upper[i])][0], (z - upper[i - 1]) / (upper[i] - upper[i - 1]));
  };
  const BASE_Z = FRONT - leg;
  const LAMP_BACK = near ? FRONT + .435 : lampAt;
  const quad = (points: V[], colour: string, away: V, smooth?: string) => {
    const kept = points.filter((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-5; });
    if (kept.length > 2) kit.panel(kept, colour, away, smooth);
  };
  for (const s of [-1, 1]) for (let i = 1; i < zs.length; i++) for (let k = near ? 0 : 2; k < bands; k++) {
    const [a, b] = [columns[i - 1], columns[i]], mid = (zs[i - 1] + zs[i]) / 2;
    // The lamps are part of the skin and run on round the corners.
    const colour = k === 1 && mid > LAMP_BACK ? BLACK : k === 1 && mid < -2.330 ? LENS : PAINT;
    // Nothing is painted inside a flare.
    if (TACOMA_AXLES.some(axle => Math.abs(mid - axle) < .615) && k >= bands - 1 && a[k][1] - a[k + 1][1] < 1e-5 && b[k][1] - b[k + 1][1] < 1e-5) continue;
    quad([a[k], b[k], b[k + 1], a[k + 1]].map(p => flip(p, s)), colour, [0, k === 0 ? .9 : .7, mid], k < 2 ? `upper${s}` : `lower${s}`);
  }

  if (!near) for (const s of [-1, 1]) for (let i = 1; i < upper.length; i++) {
    const [from, to] = [upper[i - 1], upper[i]], [a, b] = [from, to].map(z => columns[zs.indexOf(z)]), mid = (from + to) / 2;
    const colour = mid > LAMP_BACK ? BLACK : mid < -2.330 || lean && mid < REAR - leg ? LENS : PAINT;
    kit.panel([a[0], b[0], b[1], a[1]].map(p => flip(p, s)), PAINT, [0, .9, mid], `upper${s}`);
    const creases = zs.filter(z => z >= from && z <= to).map(z => columns[zs.indexOf(z)][2]);
    for (const t of stitch([a[1], b[1]], creases)) kit.panel(t.map(p => flip(p, s)), colour, [0, .7, mid], `upper${s}`);
  }
  // ---- Flares: a band set flush in the fender, swelling to a lip at the wheel, then turning in to the dark liner.
  for (const s of [-1, 1]) for (const axle of TACOMA_AXLES) {
    const inner = mirrored(open), at = (i: number): V => { const z = axle + outer[i][0], c = columns[zs.indexOf(z)]; return flip(c[c.length - 1], s); };
    const lip = (i: number, x: number): V => [s * x, inner[i][1], axle + inner[i][0]];
    const key = `flare${s}${axle}`;
    for (let i = 1; i < inner.length; i++) {
      const top = near && inner[i - 1][0] < 0 && inner[i][0] > 0;
      const foot = (j: number) => outer[j][1] < .5 ? .976 : .989;
      if (top) {
        // The flat top breaks where the fender does.
        const c = columns[zs.indexOf(axle)], mid = flip(c[c.length - 1], s);
        kit.panel([at(i - 1), mid, at(i), lip(i, .989), lip(i - 1, .989)], FLARE, [0, .7, axle], key);
      } else kit.panel([at(i - 1), at(i), lip(i, foot(i)), lip(i - 1, foot(i - 1))], FLARE, [0, .7, axle], key);
      // City keeps only the leg seen from behind, ahead of the front wheel.
      if (!lean || axle === FRONT && i === inner.length - 1) kit.panel([lip(i - 1, foot(i - 1)), lip(i, foot(i)), lip(i, .830), lip(i - 1, .830)], BLACK, [s * .9, 1.6, axle + 3 * inner[i][0]]);
    }
    tyre(kit, s * .839, axle);
  }

  // ---- The dark tub closes the arches and the sills. Behind the cab it stops under the bed.
  const floor = near ? .800 : .985, tub = .830;
  // Its rear end leans forward: as long as the bumper needs below, but clear of the coarse corners beside the lamps.
  const tubEnd = (y: number) => -2.580 + (y - .41) * .5;
  if (lean) for (const s of [-1, 1]) kit.panel([[s * tub, .42, tubEnd(.42)], [s * tub, .42, 2.42], [s * tub, 1.03, 2.42], [s * tub, 1.03, tubEnd(1.03)]], BLACK, [0, .7, 0]);
  else if (!near) {
    for (const s of [-1, 1]) {
      kit.panel([[s * tub, .41, tubEnd(.41)], [s * tub, .41, 2.42], [s * tub, .975, 2.42], [s * tub, .975, tubEnd(.975)]], BLACK, [0, .7, 0]);
    }
  } else {
    kit.box(0, .71, (WALL + 2.42) / 2, 2 * tub, .60, 2.42 - WALL, BLACK);
    const high = floor - .005;
    kit.box(0, (.41 + high) / 2, (WALL + TAIL_SEAM) / 2, 2 * tub, high - .41, WALL - TAIL_SEAM, BLACK);
    // Above the bed floor the housings close the top of the arch.
    for (const s of [-1, 1]) kit.box(s * (.568 + tub) / 2, .885, REAR, tub - .568, .19, 1.10, BLACK);
  }
  // Dark sill under the doors.
  if (!lean) {
    for (const s of [-1, 1]) {
      const [a, b] = [column(REAR + .615), column(FRONT - .615)].map(c => c[c.length - 1]);
      kit.panel([[s * .840, .470, -.840], [s * .844, .470, .980], [s * (b[0] - .09), .400, b[2]], [s * (a[0] - .09), .400, a[2]]], BLACK, [0, .6, 0]);
    }
  }

  // It faces down only, and runs on under the rear bumper so that the bumper's shadow has no gap.
  if (!near) kit.panel([[-tub, .42, -half + .030], [tub, .42, -half + .030], [tub, .42, 2.42], [-tub, .42, 2.42]], BLACK, [0, 1, 0]);
  // ---- The side as a surface for its details: (z, y), body and cabin.
  const EAVE = near ? [[-.910, 1.812, .722], [-.400, 1.826, .730], [.300, 1.816, .717], [.450, 1.794, .690]] : lean ? [[-.910, 1.812, .722], [.440, 1.806, .700]] : [[-.910, 1.812, .722], [.300, 1.820, .722], [.450, 1.794, .690]];
  const eaveAt = (z: number): V => {
    const i = Math.max(1, Math.min(EAVE.length - 1, EAVE.findIndex(e => e[0] >= z) < 0 ? EAVE.length - 1 : EAVE.findIndex(e => e[0] >= z)));
    const v = mixV(EAVE[i - 1], EAVE[i], (z - EAVE[i - 1][0]) / (EAVE[i][0] - EAVE[i - 1][0]));
    return [v[2], v[1], z];
  };
  /** The cab's side as drawn: a fan of triangles between the eave's points and the body's top edge. */
  const REAR_Z = -.945, eaves = EAVE.map((e): V => [e[2], e[1], e[0]]);
  const feet = [REAR_Z, ...upper.filter(z => z > REAR_Z + .001 && z < BASE_Z - .001), BASE_Z].map(edge);
  const cab = stitch(eaves, feet);
  const cabX = (z: number, y: number) => {
    for (const [a, b, c] of cab) {
      const d = (b[1] - c[1]) * (a[2] - c[2]) + (c[2] - b[2]) * (a[1] - c[1]);
      const u = ((b[1] - c[1]) * (z - c[2]) + (c[2] - b[2]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (z - c[2]) + (a[2] - c[2]) * (y - c[1])) / d;
      if (u > -1e-4 && v > -1e-4 && u + v < 1.0001) return u * a[0] + v * b[0] + (1 - u - v) * c[0];
    }
    const e = eaveAt(z), b = edge(z);
    return mix(b[0], e[0], (y - b[1]) / (e[1] - b[1]));
  };
  const side = (s: number): Surface => (z, y, lift) => {
    const c = column(z);
    // A band's straight edges may cut across the cab's shallow creases, so it stands a little clear.
    if (y > c[0][1]) return [s * (cabX(z, y) + lift + (near ? .016 : .018)), y, z];
    const i = Math.max(1, c.findIndex(p => p[1] <= y) < 0 ? c.length - 1 : c.findIndex(p => p[1] <= y));
    return [s * (mix(c[i - 1][0], c[i][0], (c[i - 1][1] - y) / Math.max(1e-6, c[i - 1][1] - c[i][1])) + lift), y, z];
  };
  const both = (draw: (s: number, on: Surface) => void) => { for (const s of [-1, 1]) draw(s, side(s)); };

  // ---- Hood: a raised centre between two valleys, up to the fender tops.
  const NOSE_T = near ? [.620, .780, .880, .950, .985, 1] : lean ? [.640, .900, 1] : [.640, .920, 1];
  const flat = NOSE_T[0], BASE = edge(BASE_Z);
  /** The foot of the windscreen: straight in the middle, drawn back at the corners. */
  const cowl = (t: number): V => [BASE[0] * t, mix(BASE[1], 1.300, 1 - t ** 4), BASE_Z + .200 * (1 - turn(t, 4))];
  /** Where the cab's glass is cut across, as shares of its half width: the last is the pillar. */
  const COLS = near ? [.50, .93, 1] : [.93, 1];
  /** The screen's foot as drawn, so the hood meets it without a gap. */
  const foot0 = (t: number): V => { const row = COLS.map(cowl); return t <= COLS[0] ? [BASE[0] * t, row[0][1], row[0][2]] : across(row, BASE[0] * t); };
  const seamN = columns[columns.length - 1];
  const brow = (t: number): V => [seamN[0][0] * t, mix(1.216, seamN[0][1], t ** 5), 2.612 - (2.612 - NOSE_SEAM) * turn(t, 4.5)];
  const ridge = flat - .11;
  const hoodRow = (z: number): V[] => {
    const e = edge(z), centre = curve([[1.19, 1.300], [1.760, 1.290], [2.300, 1.258], [2.612, 1.216]])(z)[0];
    return [[e[0] * ridge, centre + .030, z], [e[0] * flat, centre - .006, z], e];
  };
  const rows: V[][] = [[foot0(ridge), foot0(flat), BASE], ...(near ? [1.560, FRONT, 2.060, FRONT + leg] : lean ? [] : [lampAt]).map(hoodRow)];
  const front: V[] = [...NOSE_T.map(brow)], crest = brow(ridge); crest[1] += .014;
  for (let i = 1; i <= rows.length; i++) {
    const a = rows[i - 1], b = rows[i] ?? [crest, front[0]], away: V = [0, .4, a[0][2]];
    kit.panel([flip(a[0], -1), a[0], b[0], flip(b[0], -1)], PAINT, away, 'hood');
    for (const s of [-1, 1]) {
      quad([a[0], a[1], b[1], b[0]].map(p => flip(p, s)), PAINT, away);
      // The last row turns the corner with the nose.
      const tops = upper.filter(z => z > a[2][2] + 1e-6 && z < (rows[i] ? b[2][2] : NOSE_SEAM) - 1e-6).map(edge);
      if (rows[i]) for (const t of stitch([a[1], b[1]], [a[2], ...tops, b[2]])) kit.panel(t.map(p => flip(p, s)), PAINT, away, `wing${s}`);
      else kit.panel([a[1], a[2], ...tops, ...front.slice().reverse()].map(p => flip(p, s)), PAINT, away, `wing${s}`);
    }
  }

  // ---- Nose: rows from the hood's edge down to the bumper, wrapped round the corner to meet the side.
  const FACE = [[1.216, 2.612], [1.160, 2.660], [1.040, 2.676], [.830, half - .004], [.520, half - .016]];
  const nose = [front, ...(near ? [1, 2, 3, 4] : [1, 2, 4]).map(k => NOSE_T.map((t): V => {
    const seam = near || k < 3 ? seamN[k] : k === 4 ? seamN[3] : mixV(seamN[2], seamN[3], .40), [y, z] = FACE[k];
    return t === 1 ? seam : [seam[0] * t, mix(y, seam[1], t ** 6), z - (z - NOSE_SEAM) * turn(t, 4.5)];
  }))];
  const onNose = endSurface(nose.map(row => [[0, row[0][1], row[0][2]], ...row]), 1), ahead: V = [0, .8, 1.4];
  for (let k = 1; k < nose.length; k++) for (const s of [-1, 1]) for (let j = 1; j < NOSE_T.length; j++)
    quad([nose[k - 1][j - 1], nose[k - 1][j], nose[k][j], nose[k][j - 1]].map(p => flip(p, s)), k === 2 ? BLACK : PAINT, ahead, k <= 2 ? `upper${s}` : k === 3 ? `lower${s}` : `bump${s}`);
  // Between the lamps: the hood's lip, the grille's opening and the bumper bar.
  const [n0, n1, n2] = nose.map(row => row[0]), low = nose[nose.length - 1][0];
  kit.panel([flip(n0, -1), flip(crest, -1), crest, n0, n1, flip(n1, -1)], PAINT, ahead);
  /** Grille opening, clockwise from the top: half widths at three heights. */
  const mouth = (grow: number, lift: number): V[] => {
    const right = ([[.522, 1.160], [.532, 1.085], [.458, .858]] as P2[]).map(([x, y], i) => onNose(x + grow, y + (i === 0 ? grow : i === 2 ? -grow : 0), lift)).filter((_, i) => !lean || i !== 1);
    return [...right, ...right.slice().reverse().map(p => flip(p, -1))];
  };
  const frame = mouth(0, 0), corners = frame.length / 2, foot = frame[corners - 1], bar = nose[near ? 3 : 2][0];
  for (const s of [-1, 1]) {
    kit.panel([frame[0], n1, n2, ...(near ? [bar] : []), ...frame.slice(1, corners).reverse()].map(p => flip(p, s)), PAINT, ahead);
  }
  if (!near) {
    kit.panel([flip(foot, -1), foot, low, flip(low, -1)], PAINT, ahead);
    for (const s of [-1, 1]) kit.panel([n2, low, foot].map(p => flip(p, s)), PAINT, ahead);
  }
  else kit.panel([flip(bar, -1), flip(foot, -1), foot, bar], PAINT, ahead), kit.panel([flip(bar, -1), bar, low, flip(low, -1)], PAINT, ahead);
  const laid = (a: P2[], b: P2[], colour: string, layer: number, on = onNose, away = ahead) => strip(kit, on, a, b, colour, layer, away);
  const pairs = (a: P2[], b: P2[], colour: string, layer: number, on = onNose, away = ahead) => { for (const s of [-1, 1]) laid(a.map(([x, y]): P2 => [s * x, y]), b.map(([x, y]): P2 => [s * x, y]), colour, layer, on, away); };
  if (near) {
    // A dark frame, the opening set back inside it, a dark slot along the top, and the hex mesh behind.
    const lip = mouth(-.030, .012), rim = mouth(-.036, -.045), n = frame.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      kit.panel([frame[i], frame[j], lip[j], lip[i]], FLARE, [0, 1, 2.3]);
      kit.panel([lip[i], lip[j], rim[j], rim[i]], BLACK, mixV(mixV(lip[i], lip[j], .5), [0, 1, 2.66], -1));
    }
    kit.panel(rim, FLARE, ahead);
    const cell = (x: number, y: number) => {
      const w = .040, h = .031;
      kit.panel(([[-w, 0], [-w * .55, h], [w * .55, h], [w, 0], [w * .55, -h], [-w * .55, -h]] as P2[]).map(([dx, dy]) => onNose(x + dx, y + dy, -.040)), '#0b0d10', ahead);
    };
    for (let c = -6; c <= 6; c++) for (let r = 0; r < 3; r++) {
      const x = c * .071, y = .914 + r * .073 + (c % 2 ? .0365 : 0), limit = mix(.425, .497, (y - .858) / .227) - .048;
      if (Math.abs(x) <= limit && y < 1.075) cell(x, y);
    }
    laid([[-.494, 1.124], [.494, 1.124]], [[-.490, 1.098], [.490, 1.098]], BLACK, 1, (x, y, l) => onNose(x, y, l - .040));
  } else {
    kit.panel(frame, FLARE, ahead);
    const inner = mouth(-.034, .010);
    kit.panel(inner, BLACK, ahead);
    if (!lean) laid([[-.496, 1.086], [.496, 1.086]], [[-.488, 1.058], [.488, 1.058]], FLARE, 2);
  }
  // Lamp: a thin light line along the top of the dark unit, round the corner and back along the fender.
  {
    const lineAt = (a: V, b: V, t: number, out: V): V => { const p = mixV(a, b, t); return p.map((v, i) => v + out[i]); };
    const lift = near ? .005 : .011, tops = [...nose[1]], lows = [...nose[2]];
    const rear = zs.filter(z => z >= LAMP_BACK - 1e-6 && z < NOSE_SEAM).reverse();
    for (const z of rear) { const c = columns[zs.indexOf(z)]; tops.push(c[1]); lows.push(c[2]); }
    for (const s of [-1, 1]) for (let i = 1; i < (lean ? NOSE_T.length : tops.length); i++) {
      const out = (j: number): V => j === 0 ? [0, 0, lift] : j < NOSE_T.length - 1 ? [lift * .6, 0, lift] : [lift, 0, j === NOSE_T.length - 1 ? lift : 0];
      const at = (j: number, t: number) => flip(lineAt(tops[j], lows[j], t, out(j)), s);
      const last = i === tops.length - 1 ? .5 : 1, thick = near ? .24 : .32;
      kit.panel([at(i - 1, .06), at(i, .06), at(i, .06 + (thick - .06) * last), at(i - 1, thick)], HEAD, [0, .8, 1.6]);
      // A projector and an amber corner behind the dark lens.
      if (near && i === 1) kit.panel([at(0, .42), mixV(at(0, .42), at(1, .42), .62), mixV(at(0, .84), at(1, .84), .55), at(0, .84)], '#59626a', [0, .8, 1.6]);
      if (near && i === tops.length - 1) kit.panel([at(i - 1, .45), at(i, .45), at(i, .72), at(i - 1, .80)], AMBER, [0, .8, 1.6]);
    }
  }
  // The slotted vent under each lamp.
  if (!lean) pairs([[.625, 1.030], [.735, 1.030]], [[.590, .872], [.705, .872]], near ? FLARE : BLACK, 1);
  if (near) for (const y of [1.004, .966, .928, .890]) pairs([[.624, y + .012], [.722, y + .012]], [[.617, y - .012], [.714, y - .012]], BLACK, 2);
  // Bumper insert and skid plate as one shape, wider as it falls, under a painted bar.
  const sill = low[1], chin: V[] = [[.700, sill, half + .004], [.560, .430, 2.600]];
  const insert = onNose(.500, .782, .012);
  kit.panel([flip(insert, -1), insert, chin[0], flip(chin[0], -1)], FLARE, ahead);
  kit.panel([flip(chin[0], -1), chin[0], chin[1], flip(chin[1], -1)], near ? SKID : FLARE, [0, .8, 1.4]);
  if (!lean) laid([[-.455, .765], [.455, .765]], [[-.490, .690], [.490, .690]], BLACK, near ? 3 : 2);
  if (!lean) {
    // Underside of the bumper corners, back to the wheels.
    for (const s of [-1, 1]) kit.panel([chin[0], [.880, sill, 2.480], [tub, .410, 2.420], chin[1]].map(p => flip(p, s)), BLACK, [0, .9, 1.8]);
  }
  if (near) {
    pairs([[.512, .758], [.600, .758]], [[.528, .705], [.620, .705]], BLACK, 3);
    pairs([[.526, .748], [.586, .748]], [[.540, .716], [.602, .716]], '#aeb6ba', 4);
    laid([[-.430, .652], [.430, .652]], [[-.450, .622], [.450, .622]], BLACK, 3);
    for (const x of [-.26, 0, .26]) kit.panel([[x - .05, .570, 2.691], [x + .05, .570, 2.691], [x + .045, .470, 2.632], [x - .045, .470, 2.632]], BLACK, ahead);
  }

  // ---- Tail: a flat gate between two lamps that turn the corners.
  const TAIL_T = near ? [.835, .890, .950, .985, 1] : lean ? [.835, 1] : [.835, .945, 1];
  const LAMP_X = .752, seamT = columns[0], TOP = seamT[0][1];
  const tail = [0, 1, 2, ...(near ? [3] : [])].map(k => TAIL_T.map((t, j): V => t === 1 ? seamT[k] : [j ? seamT[k][0] * t : LAMP_X, seamT[k][1], j ? GATE + (TAIL_SEAM - GATE) * turn(t, 5) : GATE]));
  // The lighter forms have no waist row; the bumper covers from here down.
  if (!near) tail.push(TAIL_T.map((t, j): V => { const p = mixV(seamT[2], seamT[3], .44); return t === 1 ? p : [j ? p[0] * t : LAMP_X, p[1], j ? GATE + (TAIL_SEAM - GATE) * turn(t, 5) : GATE]; }));
  const onTail = endSurface(tail.map(row => [[0, row[0][1], row[0][2]], ...row]), -1), behind: V = [0, 1, -1.6];
  for (let k = 1; k < tail.length; k++) for (const s of [-1, 1]) for (let j = 1; j < TAIL_T.length; j++)
    quad([tail[k - 1][j - 1], tail[k - 1][j], tail[k][j], tail[k][j - 1]].map(p => flip(p, s)), k === 2 ? LENS : PAINT, behind, k <= 2 ? `upper${s}` : `lower${s}`);
  const [g0, , , g3] = tail.map(row => row[0]);
  const G = [g0[0], TOP, g3[1]];
  const gate = (grow: number, deep: number): V[] => [[-G[0] - grow, G[1] + grow, GATE + deep], [G[0] + grow, G[1] + grow, GATE + deep], [g3[0] + grow, G[2] - grow, GATE + deep], [-g3[0] - grow, G[2] - grow, GATE + deep]];
  if (near) {
    // Outer frame, a bevel, and the pressed panel inside it.
    const [a, b, c] = [gate(0, 0), gate(-.075, 0), gate(-.098, .020)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      kit.panel([a[i], a[j], b[j], b[i]], PAINT, behind);
      kit.panel([b[i], b[j], c[j], c[i]], PAINT, mixV(b[i], b[j], .5).map((v, k) => v + (k === 2 ? 1 : 0)));
    }
    kit.panel(c, PAINT, behind);
    const panel: Surface = (x, y, lift) => [x, y, GATE + .020 - lift];
    laid([[-.112, 1.250], [.112, 1.250]], [[-.100, 1.130], [.100, 1.130]], BLACK, 1, panel, behind);
    laid([[-.086, 1.232], [.086, 1.232]], [[-.086, 1.192], [.086, 1.192]], FLARE, 3, panel, behind);
    // Shut lines beside the lamps.
    for (const s of [-1, 1]) line(kit, onTail, [[s * (G[0] - .006), 1.340], [s * (G[0] - .002), .780]], .012, BLACK, 1, behind);
  } else {
    kit.panel(gate(0, 0), PAINT, behind);
    // The lower press line and the handle's recess.
    if (!lean) laid([[-.660, .872], [.660, .872]], [[-.660, .850], [.660, .850]], SHADE, 1, onTail, behind);
    laid([[-.095, 1.236], [.095, 1.236]], [[-.090, 1.140], [.090, 1.140]], BLACK, 1, onTail, behind);
  }
  // Lit bars inside the dark lens: one upright by the gate, with High's second round the corner.
  if (near) {
    pairs([[.768, 1.300], [.812, 1.300]], [[.782, .956], [.824, .956]], TAIL, 1, onTail, behind);
    for (const y of [1.300, .990]) pairs([[.812, y], [.868, y]], [[.812, y - .034], [.868, y - .034]], TAIL, 1, onTail, behind);
    both((_, on) => {
      strip(kit, on, [[-2.436, 1.290], [-2.356, 1.290]], [[-2.436, .980], [-2.356, .980]], BLACK, 1, [0, 1, -2.4]);
      strip(kit, on, [[-2.424, 1.262], [-2.390, 1.262]], [[-2.424, 1.010], [-2.390, 1.010]], '#8a1d20', 2, [0, 1, -2.4]);
    });
  } else pairs([[.772, 1.290], [lean ? .820 : .826, 1.290]], [[.788, .965], [lean ? .836 : .840, .965]], TAIL, 1, onTail, behind);
  // The gate's lip stands out over it, black on top.
  if (!lean) {
    const w = G[0] - .004, y = TOP + .012, z = GATE - .030;
    kit.panel([[-w, y, z], [w, y, z], [w, y, GATE + .066], [-w, y, GATE + .066]], BLACK, behind);
    // Its front edge is closed too, or it shows as dashes over the far rail.
    kit.panel([[-w, y, GATE + .066], [w, y, GATE + .066], [w, TOP, GATE + .066], [-w, TOP, GATE + .066]], BLACK, [0, 1.38, GATE - 1]);
    kit.panel([[-w, y, z], [w, y, z], [w, TOP - .030, z + .006], [-w, TOP - .030, z + .006]], PAINT, behind);
    kit.panel([[-w, TOP - .030, z + .006], [w, TOP - .030, z + .006], [w, TOP - .044, GATE], [-w, TOP - .044, GATE]], PAINT, [0, 1.6, GATE + .3]);
  }

  // ---- Rear bumper: painted corners that run on from the sides, round a dark step.
  {
    const hi = tail[tail.length - 1][0][1] - .002, lo = seamT[bands][1];
    const plan: P2[] = near ? [[.905, TAIL_SEAM], [.906, -2.560], [.880, -2.660], [.820, -half], [.440, -half]] : lean ? [[.905, TAIL_SEAM], [.860, -half], [.440, -half]] : [[.905, TAIL_SEAM], [.900, -2.610], [.830, -half], [.440, -half]];
    const top = (p: P2): V => [p[0], hi, p[1]], foot = (p: P2): V => [p[0] - (p[1] === TAIL_SEAM ? 0 : .012), lo, p[1] + (p[1] < -2.6 ? .018 : 0)];
    for (const s of [-1, 1]) {
      for (let i = 1; i < plan.length; i++) kit.panel([top(plan[i - 1]), top(plan[i]), foot(plan[i]), foot(plan[i - 1])].map(p => flip(p, s)), PAINT, [0, .65, -2.1], `bumper${s}`);
      kit.panel([[.440, hi, GATE], ...plan.slice().reverse().map(top)].map(p => flip(p, s)), PAINT, [0, .3, -2.6]);
    }
    // The step: a tread set down between the corners, and its dark face.
    const y = lean ? hi : hi - .050, z = near ? -half + .018 : -half;
    kit.panel([[-.440, y, z], [.440, y, z], [.440, y, GATE], [-.440, y, GATE]], FLARE, [0, .3, -2.6]);
    kit.panel([[-.440, y, z], [.440, y, z], [.440, lo - (near ? .040 : 0), z + .018], [-.440, lo - (near ? .040 : 0), z + .018]], FLARE, behind);
    if (!lean) kit.panel([[-.440, hi, GATE], [.440, hi, GATE], [.440, y, GATE], [-.440, y, GATE]], BLACK, behind);
    if (!lean) for (const s of [-1, 1]) kit.panel([[s * .440, hi, -half], [s * .440, y, z], [s * .440, y, GATE], [s * .440, hi, GATE]], PAINT, [s * .8, .7, -2.65]);
    if (near) for (const s of [-1, 1]) kit.panel([[s * .440, hi, -half], [s * .440, lo, -half + .018], [s * .440, lo, z + .018], [s * .440, y, z]], PAINT, [s * .8, .7, -2.65]);
    // Dark valance under the corners.
    if (near) kit.panel([[-.860, lo, -half + .030], [.860, lo, -half + .030], [.740, .430, -2.560], [-.740, .430, -2.560]], BLACK, behind);
    else kit.panel([[-tub, lo + .010, tubEnd(lo + .010)], [tub, lo + .010, tubEnd(lo + .010)], [tub, .410, tubEnd(.410)], [-tub, .410, tubEnd(.410)]], BLACK, behind);
    if (near) {
      kit.panel([[-.155, y - .012, z - .004], [.155, y - .012, z - .004], [.155, lo + .020, z + .006], [-.155, lo + .020, z + .006]], '#d5d6d2', behind);
      kit.box(0, .470, -2.650, .090, .085, .100, BLACK);
      // One tailpipe, on the left.
      kit.round(.560, .455, -2.560, 'z', [[-.110, .042], [.140, .042]], METAL, 8);
    }
  }

  // ---- Bed: black rail caps, inner walls and floor.
  {
    const end = GATE + .066, inner = RAIL, rail = upper.filter(z => z < WALL - .001 && z >= TAIL_SEAM).map(z => columns[zs.indexOf(z)][0]);
    const wallTop = edge(WALL), under: V = [0, .2, -1.7];
    for (const s of [-1, 1]) {
      kit.panel([[inner, TOP, end], [inner, TOP, WALL], wallTop, ...rail.slice().reverse()].map(p => flip(p, s)), BLACK, under);
      kit.panel([[inner, TOP, end], ...tail[0].slice().reverse(), [G[0], TOP, end]].map(p => flip(p, s)), BLACK, under);
      kit.panel([[inner, TOP, end], [inner, TOP, WALL], [inner, floor, WALL], [inner, floor, end]].map(p => flip(p, s)), BLACK, [s * 3, 1.2, -1.7]);
    }
    if (lean) kit.panel([[-G[0], TOP, GATE], [G[0], TOP, GATE], [G[0], TOP, end], [-G[0], TOP, end]], BLACK, under);
    kit.panel([[-inner, TOP, WALL], [inner, TOP, WALL], [inner, floor, WALL], [-inner, floor, WALL]], BLACK, [0, 1.2, 0]);
    kit.panel([[-inner, TOP, end], [inner, TOP, end], [inner, floor, end], [-inner, floor, end]], BLACK, [0, 1.2, -4]);
    kit.panel([[-inner, floor, WALL], [inner, floor, WALL], [inner, floor, end], [-inner, floor, end]], FLARE, under);
    if (near) for (const x of [-.45, -.27, -.09, .09, .27, .45]) kit.panel([[x - .02, floor + .006, WALL - .02], [x + .02, floor + .006, WALL - .02], [x + .02, floor + .006, end + .02], [x - .02, floor + .006, end + .02]], BLACK, under);
  }

  // ---- Cab: sides ruled from the body's top edge to the eave, a rolled roof edge, screen and rear glass.
  {
    const foot = edge(REAR_Z);
    for (const s of [-1, 1]) for (const t of cab) kit.panel(t.map(p => flip(p, s)), PAINT, [0, 1.2, (t[0][2] + t[1][2] + t[2][2]) / 3], `cabin${s}`);
    const CROWN = near ? [[-.910, 1.846], [-.400, 1.864], [.300, 1.858], [.450, 1.838]] : lean ? [[-.910, 1.852], [.440, 1.850]] : [[-.910, 1.846], [.300, 1.864], [.450, 1.838]];
    const roof = eaves.map((e, i) => COLS.map((t): V => t === 1 ? e : [e[0] * t, near ? mix(CROWN[i][1], e[1], t ** 4) : CROWN[i][1], e[2] + (i === 0 ? -.030 : i === eaves.length - 1 ? .170 : 0) * (1 - turn(t, 4))]));
    for (let i = 1; i < roof.length; i++) {
      const [a, b] = [roof[i - 1], roof[i]];
      kit.panel([flip(a[0], -1), a[0], b[0], flip(b[0], -1)], PAINT, [0, 1, 0], 'roof');
      for (const s of [-1, 1]) for (let j = 1; j < COLS.length; j++) quad([a[j - 1], a[j], b[j], b[j - 1]].map(p => flip(p, s)), PAINT, [0, 1, 0], 'roof');
    }
    /** One end's glass between its foot and the roof, with a pillar at each side. */
    const glaze = (bottom: V[], top: V[], levels: number[], bow: number, away: V, key: string, colour: (level: number) => string, pillar: string) => {
      const at = (j: number, t: number): V => { const p = mixV(bottom[j], top[j], t); return [p[0], p[1], p[2] + (j < COLS.length - 1 ? bow * 4 * t * (1 - t) : 0)]; };
      for (let k = 1; k < levels.length; k++) {
        const [t0, t1] = [levels[k - 1], levels[k]], c = colour(k);
        kit.panel([flip(at(0, t0), -1), at(0, t0), at(0, t1), flip(at(0, t1), -1)], c, away, c + key);
        for (const s of [-1, 1]) for (let j = 1; j < COLS.length; j++) {
          const p = j === COLS.length - 1;
          quad([at(j - 1, t0), at(j, t0), at(j, t1), at(j - 1, t1)].map(q => flip(q, s)), p ? pillar : c, away, p ? `cabin${s}` : c + key);
        }
      }
    };
    // Black at the foot and head of the screen, as on the real glass.
    glaze(COLS.map(cowl), roof[roof.length - 1], near ? [0, .07, .5, .945, 1] : [0, 1], near ? .012 : 0, [0, 1.2, 0], 'screen', k => near ? k === 1 || k === 4 ? BLACK : GLASS : GLASS, PAINT);
    const rearFoot = COLS.map((t): V => [foot[0] * t, foot[1], REAR_Z - .030 * (1 - turn(t, 4))]);
    glaze(rearFoot, roof[0], near ? [0, .10, .16, .86, .92, 1] : lean ? [0, 1] : [0, .14, .90, 1], 0, [0, 1.4, 0], 'back', k => near ? k === 3 ? GLASS : k === 2 || k === 4 ? BLACK : PAINT : lean || k === 2 ? GLASS : PAINT, PAINT);
    // The gap between cab and bed.
    kit.panel([flip(foot, -1), foot, edge(WALL), flip(edge(WALL), -1)], BLACK, [0, .3, WALL]);
    if (near) {
      const glass: Surface = (x, y, lift) => [x, y, mix(REAR_Z - .030, -.940, (y - foot[1]) / (1.846 - foot[1])) - lift];
      laid([[-.170, 1.700], [-.150, 1.700]], [[-.170, 1.490], [-.150, 1.490]], BLACK, 1, glass, [0, 1.5, 0]);
      laid([[.150, 1.700], [.170, 1.700]], [[.150, 1.490], [.170, 1.490]], BLACK, 1, glass, [0, 1.5, 0]);
      laid([[-.130, 1.830], [.130, 1.830]], [[-.130, 1.812], [.130, 1.812]], '#8a1d20', 2, glass, [0, 1.5, 0]);
      // The aerial fin, which takes the truck to its published height.
      kit.skin([[-.740, .018, .020], [-.560, .005, .004]].map(([z, w, h]) => [[-w, 1.846, z], [w, 1.846, z], [w * .4, 1.874 + h, z], [-w * .4, 1.874 + h, z]]), BLACK);
    }
  }

  // ---- Side glass, in a black surround, and the doors.
  both((s, on) => {
    const away: V = [0, 1.3, 0], keep = (points: P2[]) => lean ? points.filter((_, i) => [0, 2, 4].includes(i)) : near ? points : points.filter((_, i) => i !== 1);
    const top: P2[] = [[-.775, 1.752], [-.300, 1.768], [.395, 1.758], [.620, 1.668], [1.020, 1.372]];
    const base: P2[] = [[-.810, 1.440], [-.300, 1.312], [.395, 1.300], [.620, 1.300], [1.020, 1.306]];
    strip(kit, on, keep(top), keep(base), near ? BLACK : GLASS, 1, away);
    if (near) {
      strip(kit, on, [[-.750, 1.730], [-.300, 1.744], [-.065, 1.744]], [[-.772, 1.456], [-.300, 1.334], [-.045, 1.330]], GLASS, 2, away);
      strip(kit, on, [[.055, 1.742], [.390, 1.734], [.605, 1.650], [.940, 1.398]], [[.080, 1.328], [.390, 1.325], [.605, 1.325], [.940, 1.330]], GLASS, 2, away);
      // Drip line along the eave.
      line(kit, on, [[-.880, 1.796], [-.400, 1.808], [.300, 1.798], [.440, 1.776]], .010, SHADE, 1, away);
    } else line(kit, on, [[.010, 1.300], [-.005, 1.760]], .100, BLACK, 3, away);
    mirror(kit, s * .905, 1.375, .880, { w: .185, h: .175, l: .150 });
    if (lean) return;
    const inside: V = [0, .75, 0];
    // Handles at the back edge of each door.
    for (const z of [.075, -.725]) {
      if (near) strip(kit, on, [[z - .105, 1.142], [z + .105, 1.138]], [[z - .105, 1.086], [z + .105, 1.082]], SHADE, .5, inside);
      strip(kit, on, [[z - .090, 1.132], [z + .090, 1.128]], [[z - .090, 1.098], [z + .090, 1.094]], BLACK, near ? 1 : .8, inside);
    }
    line(kit, on, [[WALL, 1.368], [WALL, 1.313], [WALL, 1.050], [WALL, .560]], near ? .022 : .030, BLACK, 1, [0, .7, WALL]);
    line(kit, on, [[-.045, 1.255], [-.045, 1.206], [-.045, .998], [-.045, .640], [-.045, .476]], near ? .012 : .018, near ? BLACK : SHADE, 1, inside);
    if (near) {
      line(kit, on, [[1.030, 1.255], [1.036, 1.205], [1.045, 1.012], [1.030, .660], [.985, .476]], .012, BLACK, 1, inside);
      line(kit, on, [[-.868, 1.330], [-.872, 1.279], [-.880, 1.029], [-.872, .700], [-.815, .476]], .012, BLACK, 1, inside);
    }
  });
  return packCar(kit);
}
