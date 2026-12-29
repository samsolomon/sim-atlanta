/**
 * Curved car shell: a lower body and a cabin, each a box with rounded plan corners, shaped by the
 * side-view curves of one real car. Every table is read off that car's side photo, so its profile,
 * roofline and glass angles are its own. High and Low sample the same curves at different density.
 * Metres, +z forward, y up, centred on the length. Details are laid on with car-parts' strips.
 */
import type { V } from './face-kit';
import { BLACK, GLASS, PAINT, TRIM, line, strip, type CarKit, type P2, type Surface } from './car-parts';

/** The nose or tail, seen from the side: [y, z] from bottom to top, on the centre line. */
export interface End {
  face: readonly P2[];
  /** How far back the corner turns before it meets the side, and how square it is (2 round, 6 boxy). */
  depth: number;
  round: number;
  /** Unpainted below this height. */
  trim?: number;
  /** Extra heights to cut the face at, where its profile bends. */
  rows?: readonly number[];
}
export interface Shell {
  /** Axle stations, rear first; tyre radius; wheel-opening radius; lower edge of the body. */
  axles: readonly [number, number];
  tyre: number;
  arch: number;
  rocker: number;
  /** Squared wheel openings: `arch` is then half the width at the rocker, under a flat top at `top` reaching `flat` each side of the axle. */
  squareArch?: { top: number; flat: number };
  /** Half width of the dark tub inside the wheels. */
  tub?: number;
  /**
   * Cross-sections, rear first: z, hood (or tail deck) height at the centre, shoulder height and half
   * width, crease height and half width, door-bottom height and half width.
   */
  body: readonly (readonly number[])[];
  /** Squareness of the hood across the car. */
  crown: number;
  /** Paint or plastic between the door bottom and the rocker. */
  sill: string;
  nose: End;
  tail: End;
  cabin: {
    /** Windscreen and rear glass on the centre line, [y, z] bottom to top. */
    screen: readonly P2[];
    back: readonly P2[];
    screenDepth: number;
    backDepth: number;
    round: number;
    /** Roof, rear first: z, centre height, edge height, edge half width. */
    roof: readonly (readonly number[])[];
    /** How far the glass stands in from the shoulder. */
    inset: number;
    /** Share of the half width that is glass, front and rear. The rest is pillar. */
    screenWidth: number;
    backWidth: number;
    /** Part of the rear face's height that is glass, 0 at the shoulder. */
    backGlass: readonly [number, number];
    pillar?: string;
    backPillar?: string;
    roofColour?: string;
    side?: string;
  };
  /** A pickup's open bed in place of the tail deck: rail width, floor height, and the inner faces of its front wall and tailgate. */
  /** `housing` is half the width between the wheel housings. With it the dark tub stops under the floor behind the front wall, so the bed can be its real depth. */
  bed?: { rail: number; floor: number; wall: number; gate: number; housing?: number };
  /** City's end corners are one straight cut. Details laid across them follow the cut, not the curve it replaces. */
  cut?: boolean;
  /** Body and roof stations the Low form keeps. High keeps them all, and `lean` may keep fewer. `rows` are end heights Low keeps besides the trim line. */
  low: { body: readonly number[]; roof: readonly number[]; rows?: readonly number[]; lean?: { body: readonly number[]; roof: readonly number[] } };
}

/** Monotone cubic through table rows: curved between stations, with no overshoot at them. */
export function curve(rows: readonly (readonly number[])[]) {
  const n = rows.length, m = rows[0].length - 1;
  const slope = rows.map((_, i) => Array.from({ length: m }, (_, k) => {
    const d = (j: number) => (rows[j + 1][k + 1] - rows[j][k + 1]) / (rows[j + 1][0] - rows[j][0]);
    if (i === 0) return d(0);
    if (i === n - 1) return d(n - 2);
    const a = d(i - 1), b = d(i);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  }));
  return (x: number): number[] => {
    if (x <= rows[0][0]) return rows[0].slice(1);
    if (x >= rows[n - 1][0]) return rows[n - 1].slice(1);
    const i = rows.findIndex(row => row[0] > x) - 1, h = rows[i + 1][0] - rows[i][0], t = (x - rows[i][0]) / h;
    return Array.from({ length: m }, (_, k) => {
      const a = rows[i][k + 1], b = rows[i + 1][k + 1];
      return (2 * t ** 3 - 3 * t ** 2 + 1) * a + (t ** 3 - 2 * t ** 2 + t) * h * slope[i][k]
        + (3 * t ** 2 - 2 * t ** 3) * b + (t ** 3 - t ** 2) * h * slope[i + 1][k];
    });
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const uniq = (values: number[]) => [...values].sort((a, b) => a - b).filter((v, i, all) => i === 0 || v - all[i - 1] > .012);

export interface CarShape {
  /** (z, y) on the side, body and cabin. */
  side(s: number): Surface;
  /** (metres across, y) on the nose. Past the corner the first number runs back along the side. */
  nose: Surface;
  tail: Surface;
  /** (metres across, y) on the windscreen and rear glass. */
  screen: Surface;
  back: Surface;
  /** (across, z) on the hood. */
  hood: Surface;
  /** (across, z) on the roof. */
  roof: Surface;
  /** Shoulder height at z, and the cabin's roof-edge height. */
  belt(z: number): number;
  crease(z: number): number;
  eave(z: number): number;
  /** Half width at (z, y). */
  width(z: number, y: number): number;
  /** Lay an end's details on flat facets between these heights: the lean form's rows are far apart. Above them it keeps the curve, which the hood falls to. */
  facet(which: 'nose' | 'tail', heights: readonly number[]): void;
  /** Lay details on the cabin side's drawn facets: columns of [sill, roof edge], rear first. */
  facetCabin(columns: readonly (readonly V[])[]): void;
}

export function carShape(shell: Shell, near: boolean, flat = false): CarShape {
  const body = curve(shell.body), roof = curve(shell.cabin.roof);
  const { cabin, nose, tail } = shell;
  const faces: Record<'nose' | 'tail' | 'screen' | 'back', (y: number) => number[]> = { nose: curve(nose.face), tail: curve(tail.face), screen: curve(cabin.screen), back: curve(cabin.back) };
  const bodyX = (z: number, y: number) => {
    const [, beltY, beltX, creaseY, creaseX, lowY, lowX] = body(z);
    if (y >= beltY) return beltX;
    if (y >= creaseY) return mix(creaseX, beltX, (y - creaseY) / Math.max(1e-6, beltY - creaseY));
    if (y >= lowY) return mix(lowX, creaseX, (y - lowY) / Math.max(1e-6, creaseY - lowY));
    return lowX - .06 * (lowY - y);
  };
  const cabinX = (z: number, y: number) => {
    const [, beltY, beltX] = body(z), [, edgeY, edgeX] = roof(z);
    const t = (y - beltY) / (edgeY - beltY);
    return mix(beltX - cabin.inset, edgeX, t);
  };
  let panes: V[][] = [];
  /** Half width that clears both the cabin curve and its drawn facets, whichever way a quad splits. */
  const paneX = (z: number, y: number) => {
    let x = cabinX(z, y);
    for (const [a, b, c] of panes) {
      const d = (b[1] - c[1]) * (a[2] - c[2]) + (c[2] - b[2]) * (a[1] - c[1]);
      const u = ((b[1] - c[1]) * (z - c[2]) + (c[2] - b[2]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (z - c[2]) + (a[2] - c[2]) * (y - c[1])) / d;
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) x = Math.max(x, Math.abs(u * a[0] + v * b[0] + (1 - u - v) * c[0]));
    }
    return x;
  };
  const width = (z: number, y: number) => y > body(z)[1] + 1e-6 ? cabinX(z, y) : bodyX(z, y);
  /** Plan curve of a corner: 0 on the centre line, 1 where it meets the side. */
  const turn = (s: number, n: number) => 1 - Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, s), n)), 1 / n);
  /** The plan curve as drawn: City's lean form has one sample between the centre and the side. */
  const bend = (s: number, n: number) => !(flat && shell.cut) ? turn(s, n) : s < .8 ? turn(.8, n) * s / .8 : mix(turn(.8, n), 1, (s - .8) / .2);
  const end = (profile: (y: number) => number, depth: number, round: number, dir: number, x: (z: number, y: number) => number): Surface => Object.assign((across: number, y: number, over: number): V => {
    // Clear the shell's flat facets, which are coarser in the Low form.
    const lift = over + (near ? .004 : flat ? .030 : .018);
    const sign = Math.sign(across) || 1, u = Math.abs(across), seam = profile(y) - dir * depth, w = x(seam, y);
    if (u > w) {
      const z = seam - dir * (u - w);
      return [sign * (x(z, y) + lift), y, z];
    }
    const s = u / w, lean = s ** round;
    return [sign * (u + lift * lean), y, profile(y) - dir * depth * bend(s, round) + dir * lift * (1 - .6 * lean)];
  }, near ? { curved: true } : {});
  return {
    facet(which, heights) {
      const rows = heights.map(y => [y, faces[which](y)[0]]).sort((a, b) => a[0] - b[0]), smooth = faces[which];
      faces[which] = y => {
        const i = rows.findIndex(row => row[0] > y);
        return i <= 0 ? smooth(y) : [mix(rows[i - 1][1], rows[i][1], (y - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]))];
      };
    },
    facetCabin(columns) {
      panes = columns.slice(1).flatMap((c, i) => { const [a, b] = [columns[i], c]; return [[a[0], b[0], b[1]], [a[0], b[1], a[1]], [a[0], b[0], a[1]], [b[0], b[1], a[1]]]; });
    },
    side: s => (z, y, over) => {
      // Past the seam the side runs on round the corner, so nothing hangs in the air beyond it.
      for (const [face, spec, dir] of [[faces.nose, nose, 1], [faces.tail, tail, -1]] as const) {
        const tip = face(y)[0], seam = tip - dir * spec.depth;
        if (y > body(seam)[1] || dir * (z - seam) <= 0) continue;
        const left = Math.min(1, Math.max(0, dir * (tip - z) / spec.depth));
        const share = (1 - (1 - left) ** spec.round) ** (1 / spec.round), lean = share ** spec.round;
        return [s * (bodyX(seam, y) * share + over * lean), y, tip - dir * spec.depth * left + dir * over * (1 - .6 * lean)];
      }
      // The cabin twists between belt and roof, so its flat facets stand further from a chord.
      const lift = over + (y > body(z)[1] + .02 ? near ? .010 : .016 : 0);
      return [s * ((y > body(z)[1] + 1e-6 ? paneX(z, y) : bodyX(z, y)) + lift), y, z];
    },
    nose: end(y => faces.nose(y)[0], nose.depth, nose.round, 1, bodyX),
    tail: end(y => faces.tail(y)[0], tail.depth, tail.round, -1, bodyX),
    screen: end(y => faces.screen(y)[0], cabin.screenDepth, cabin.round, 1, cabinX),
    back: end(y => faces.back(y)[0], cabin.backDepth, cabin.round, -1, cabinX),
    hood(x, z, lift) {
      const [hood, beltY, beltX] = body(z);
      return [x, beltY + (hood - beltY) * (1 - Math.min(1, Math.abs(x) / beltX) ** shell.crown) + lift, z];
    },
    roof(x, z, lift) {
      const [centre, edgeY, edgeX] = roof(z);
      return [x, edgeY + (centre - edgeY) * (1 - Math.min(1, Math.abs(x) / edgeX) ** 2.5) + lift, z];
    },
    belt: z => body(z)[1],
    crease: z => body(z)[3],
    eave: z => roof(z)[1],
    width,
  };
}

/** A squared opening from its middle outwards, as [distance from the axle, height]. Only High cuts the corner. */
export function squareOpening({ arch, rocker, squareArch }: Shell, near: boolean): P2[] {
  const { top, flat } = squareArch!;
  return [[0, top], [flat, top], ...(near ? [[arch - .06, top - .14] as P2] : []), [arch, rocker]];
}

/** Draw the shell. Returns the surfaces its details are laid on. */
export function carShell(kit: CarKit, shell: Shell): CarShape {
  const { near, lean = false } = kit, kept = lean && shell.low.lean || shell.low;
  const shape = carShape(shell, near, lean);
  const body = curve(shell.body), { cabin, axles, tyre, arch, rocker } = shell;
  const turn = (s: number, n: number) => 1 - Math.pow(Math.max(0, 1 - Math.pow(s, n)), 1 / n);
  const faces = { nose: curve(shell.nose.face), tail: curve(shell.tail.face), screen: curve(cabin.screen), back: curve(cabin.back) };
  /** The station where a height on an end meets the side. */
  const seam = (which: 'nose' | 'tail', y: number) => faces[which](y)[0] - (which === 'nose' ? 1 : -1) * shell[which].depth;
  if (seam('nose', rocker) < axles[1] + arch || seam('tail', rocker) > axles[0] - arch)
    throw new Error('A bumper corner starts inside its wheel arch');
  const solve = (guess: number, height: (z: number) => number, station: (y: number) => number) => {
    let z = guess;
    for (let i = 0; i < 24; i++) z = mix(z, station(height(z)), .7);
    return z;
  };
  const quads = (grid: V[][], colour: (i: number, j: number) => string, smooth: (j: number) => string | undefined, away: (i: number) => V) => {
    for (let i = 1; i < grid.length; i++) for (let j = 1; j < grid[i].length; j++) {
      const points = [grid[i - 1][j - 1], grid[i][j - 1], grid[i][j], grid[i - 1][j]]
        .filter((p, k, all) => { const q = all[(k + 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-5; });
      if (points.length >= 3) kit.panel(points, colour(i, j), away(i), smooth(j));
    }
  };

  const square = shell.squareArch && squareOpening(shell, near);
  const opening = (z: number) => Math.max(rocker, ...axles.map(axle => {
    const d = Math.abs(z - axle);
    if (square) {
      const i = square.findIndex(([at]) => at >= d);
      return i < 0 ? rocker : i === 0 ? square[0][1] : mix(square[i - 1][1], square[i][1], (d - square[i - 1][0]) / (square[i][0] - square[i - 1][0]));
    }
    return d >= arch - 1e-6 ? rocker : tyre + Math.sqrt(arch * arch - d * d);
  }));
  const rows: ((z: number) => number)[] = [
    z => body(z)[1],
    z => Math.max(body(z)[3], opening(z) + .05),
    ...(lean ? [] : [(z: number) => Math.max(body(z)[5], opening(z) + .02)]),
    opening,
  ];
  const ends = rows.map(row => {
    const from = solve(shell.body[0][0], row, y => seam('tail', y));
    const to = solve(shell.body[shell.body.length - 1][0], row, y => seam('nose', y));
    return [from, to];
  });
  const lo = Math.max(...ends.map(e => e[0])) + .02, hi = Math.min(...ends.map(e => e[1])) - .02;
  const steps = near ? 8 : lean ? 3 : 4;
  const arches = square ? axles.flatMap(axle => square.flatMap(([d]) => d ? [axle - d, axle + d] : [])).sort((a, b) => a - b)
    : axles.flatMap(axle => Array.from({ length: steps + 1 }, (_, i) => axle - arch * Math.cos(i * Math.PI / steps)));
  const tableZ = near ? shell.body.map(r => r[0]) : kept.body;
  const stations = [...arches, ...tableZ.filter(z => arches.every(a => Math.abs(a - z) > .06))]
    .filter(z => z > lo && z < hi).sort((a, b) => a - b);
  // The hood, the shelf and the deck are cut at the table stations only. The side's top edge keeps to
  // their straight edges in between, so no gap opens along the shoulder.
  // A station too close to an end is left out of all of them.
  const nodes = [ends[0][0], ...tableZ.filter(z => z > ends[0][0] + .06 && z < ends[0][1] - .06).sort((a, b) => a - b), ends[0][1]];
  const shoulder = (z: number) => {
    const i = Math.max(1, nodes.findIndex(n => n >= z - 1e-9)), [a, b] = [nodes[i - 1], nodes[i]], f = (z - a) / (b - a);
    const [p, q] = [body(a), body(b)];
    return [mix(p[1], q[1], f), mix(p[2], q[2], f)];
  };
  for (const s of [-1, 1]) {
    const point = (z: number, j: number): V => {
      if (j === 0) { const [y, x] = shoulder(z); return [s * x, y, z]; }
      const y = rows[j](z); return [s * shape.width(z, Math.min(y, rows[0](z))), y, z]; };
    const column = (z: number) => rows.map((_, j) => point(z, j));
    const grid = [ends.map((e, j) => point(e[0], j)), ...stations.map(column), ends.map((e, j) => point(e[1], j))];
    if (near) for (const col of grid) col.push([col[3][0] - s * .13, col[3][1], col[3][2]]);
    quads(grid, (_, j) => j < 3 ? PAINT : j === 3 ? shell.sill : BLACK,
      j => j === 1 ? `upper${s}` : j === 2 ? `lower${s}` : undefined,
      i => [0, j4(grid[i]), (grid[i][0][2] + grid[i - 1][0][2]) / 2]);
  }
  function j4(col: V[]) { return near && col.length > 4 ? col[3][1] + .3 : col[0][1] - .2; }

  /** The front edge of the hood (or rear edge of the deck), falling with the hood as it rounds the nose. */
  const brow = (which: 'nose' | 'tail', s: number, t: number, z0: number): V => {
    const spec = shell[which], dir = which === 'nose' ? 1 : -1, back = dir * spec.depth * turn(t, spec.round);
    const z = solve(z0, v => body(v)[1], y => faces[which](y)[0] - back), [hood, beltY] = body(z);
    return [s * body(z0)[2] * t, beltY + (hood - beltY) * (1 - t ** shell.crown), z];
  };

  // Nose and tail: rows of constant height, wrapped round the plan corner to meet the side.
  const across = near ? [0, .35, .62, .80, .91, .975, 1] : lean ? [0, .80, 1] : [0, .62, .93, 1];
  for (const which of ['nose', 'tail'] as const) {
    const spec = shell[which], dir = which === 'nose' ? 1 : -1, e = dir === 1 ? 1 : 0;
    const top = rows[0](ends[0][e]);
    const heights = uniq([...ends.map((z, j) => rows[j](z[e])), ...(spec.rows ?? []).filter(y => (near || y === spec.trim && (!lean || y > rocker + .12) || !lean && shell.low.rows?.includes(y)) && y < top - .02 && y > rocker)]).reverse();
    if (lean) shape.facet(which, heights.slice(1));
    for (const s of [-1, 1]) {
      const grid = heights.map((y, i) => across.map((t): V => {
        if (i === 0) return brow(which, s, t, ends[0][e]);
        // On the seam, keep to the side's own straight edge between its corners.
        if (t === 1) {
          const j = Math.min(rows.length - 1, Math.max(1, ends.findIndex((z, k) => rows[k](z[e]) <= y + 1e-6)));
          const [a, b] = [j - 1, j].map(k => { const z = ends[k][e], v = rows[k](z); return [s * shape.width(z, Math.min(v, rows[0](z))), v, z]; });
          const f = (a[1] - y) / Math.max(1e-6, a[1] - b[1]);
          return [mix(a[0], b[0], f), y, mix(a[2], b[2], f)];
        }
        const z0 = seam(which, y);
        return [s * shape.width(z0, y) * t, y, z0 + dir * spec.depth * (1 - turn(t, spec.round))];
      }));
      const crease = rows[1](ends[1][e]);
      quads(grid, i => (heights[i - 1] + heights[i]) / 2 < (spec.trim ?? 0) ? TRIM : PAINT,
        () => undefined, () => [0, .6, dir * .5]);
      // Shade each face with the side panel it runs into, so the corner reads as one curve.
      const added = kit.faces.slice(-(grid.length - 1) * (across.length - 1));
      for (const face of added) {
        const y = face.points.reduce((sum, p) => sum + p[1], 0) / face.points.length;
        if (face.color === PAINT) face.smooth = y > crease ? `upper${s}` : `lower${s}`;
      }
    }
  }
  // The dark tub closes sightlines through the arches and under the sills.
  if (lean) {
    const [z0, z1] = [seam('tail', rocker), seam('nose', rocker)], x = shell.tub ?? .82;
    for (const s of [-1, 1]) kit.panel([[s * x, rocker, z0], [s * x, rocker, z1], [s * x, tyre + arch + .04, z1], [s * x, tyre + arch + .04, z0]], BLACK, [0, .5, 0]);
  } else if (shell.bed?.housing === undefined) kit.box(0, (rocker + .01 + tyre + arch + .04) / 2, (seam('nose', rocker) + seam('tail', rocker)) / 2, 2 * (shell.tub ?? .82), tyre + arch + .03 - rocker,
    seam('nose', rocker) - seam('tail', rocker), BLACK);
  else {
    // The tub stops under the bed floor behind the front wall.
    const x = shell.tub ?? .82, { wall, floor } = shell.bed;
    const tub = (from: number, to: number, high: number) => kit.box(0, (rocker + .01 + high) / 2, (from + to) / 2, 2 * x, high - .01 - rocker, to - from, BLACK);
    tub(wall, seam('nose', rocker), tyre + arch + .04);
    tub(seam('tail', rocker), wall, floor - .005);
  }

  // Cabin sides are ruled between the slanted windscreen and rear-glass seams.
  const roof = curve(cabin.roof), tier = [0, 1];
  const cabY = (z: number, t: number) => mix(body(z)[1] - .015, roof(z)[1], t);
  const front = (t: number) => solve(cabin.roof[cabin.roof.length - 1][0], z => cabY(z, t), y => faces.screen(y)[0] - cabin.screenDepth);
  const rear = (t: number) => solve(cabin.roof[0][0], z => cabY(z, t), y => faces.back(y)[0] + cabin.backDepth);
  const tops = [rear(1), front(1)];
  const roofZ = (near ? cabin.roof.map(r => r[0]) : [...kept.roof])
    .filter(z => z > tops[0] + .05 && z < tops[1] - .05);
  const shares = [0, ...roofZ.map(z => (z - tops[0]) / (tops[1] - tops[0])), 1];
  const cabinPoint = (z: number, t: number, s: number): V => {
    const y = cabY(z, t);
    return [s * shape.width(z, Math.max(y, body(z)[1] + 2e-6)), y, z];
  };
  for (const s of [-1, 1]) {
    const grid = shares.map(u => tier.map(t => cabinPoint(mix(rear(t), front(t), u), t, s)));
    if (s === 1) shape.facetCabin(grid);
    quads(grid, () => cabin.side ?? PAINT, () => `cabin${s}`, i => [0, 1.1, (grid[i][0][2] + grid[i - 1][0][2]) / 2]);
  }
  // Roof.
  // Its columns run from the rear glass's to the windscreen's, so all three share their edges.
  const columns = (glass: number) => near ? [0, .35, .65, glass, 1] : [0, glass, 1];
  const [rearCols, frontCols] = [columns(cabin.backWidth), columns(cabin.screenWidth)];
  for (const s of [-1, 1]) {
    const grid = shares.map(u => rearCols.map((c, k): V => {
      const t = mix(c, frontCols[k], u);
      const z = mix(tops[0], tops[1], u), [centre, edgeY, edgeX] = roof(z), bulge = 1 - turn(t, cabin.round);
      return [s * edgeX * t, edgeY + (centre - edgeY) * (1 - t ** 2.5), z + bulge * mix(-cabin.backDepth, cabin.screenDepth, u)];
    }));
    quads(grid, () => cabin.roofColour ?? PAINT, () => 'roof', i => [0, 1, grid[i][0][2]]);
  }
  // Windscreen and rear glass, pillars at their edges.
  for (const [which, depth, dir, glassTo, pillar, glass] of [
    ['screen', cabin.screenDepth, 1, cabin.screenWidth, cabin.pillar ?? PAINT, [0, 1]],
    ['back', cabin.backDepth, -1, cabin.backWidth, cabin.backPillar ?? PAINT, cabin.backGlass],
  ] as const) {
    const at = which === 'screen' ? front : rear;
    const levels = uniq([0, ...(near ? [.35, .7] : []), ...glass, 1]);
    const cols = which === 'screen' ? frontCols : rearCols;
    for (const s of [-1, 1]) {
      // The outer edge is the cabin side's own straight edge.
      const [foot, head] = [0, 1].map(t => cabinPoint(at(t), t, s));
      const grid = levels.map(t => cols.map((c): V => {
        if (c === 1) return [mix(foot[0], head[0], t), mix(foot[1], head[1], t), mix(foot[2], head[2], t)];
        const z = at(t), y = cabY(z, t), w = shape.width(z, Math.max(y, body(z)[1] + 2e-6)), [centre, edgeY] = roof(at(1));
        return [s * w * c, y + t * (centre - edgeY) * (1 - c ** 2.5), z + dir * depth * (1 - turn(c, cabin.round))];
      }));
      quads(grid, (i, j) => {
        const t = (levels[i] + levels[i - 1]) / 2, c = (cols[j] + cols[j - 1]) / 2;
        return c < glassTo && t > glass[0] && t < glass[1] ? GLASS : c >= glassTo ? pillar : PAINT;
        // The pillar turns the corner, so it shades with the cabin side.
      }, j => j === cols.length - 1 ? `cabin${s}` : which, () => [0, 1.2, 0]);
    }
  }
  // Hood ahead of the glass, tail deck behind it, and a narrow shelf along the shoulder between them.
  const hoodAcross = across;
  const cowl = front(0) - .06, deck = rear(0) + .06;
  function openBed({ rail, floor, wall, gate: asked }: NonNullable<Shell['bed']>) {
    // The body's rear edge rounds the corner. The rails run on to it, and the tailgate's cap stops at
    // the rails' inner line, so the two never cover the same spot.
    const edge = across.map(t => brow('tail', 1, t, ends[0][0]));
    const edgeAt = (t: number): V => {
      const i = Math.max(1, across.findIndex(a => a >= t)), f = (t - across[i - 1]) / (across[i] - across[i - 1]);
      return [0, 1, 2].map(k => mix(edge[i - 1][k], edge[i][k], f)) as V;
    };
    let split = .9;
    for (let i = 0; i < 12; i++) split = (shoulder(edgeAt(split)[2])[1] - rail) / edge[edge.length - 1][0];
    // Every body sample stays, however close to the split: a dropped one leaves a hairline between rail and tail.
    const cap = [...across.filter(t => t < split - 1e-3), split], corner = [split, ...across.filter(t => t > split + 1e-3)];
    // City's corner is one straight cut, so there the tailgate moves forward to stay inside it.
    const gate = Math.max(asked, edgeAt(split)[2] + .004);
    const zs = [wall, ...nodes.filter(z => z < wall - .06 && z > gate + .06).reverse(), gate];
    const top = (z: number, t: number, s: number): V => { const [y, x] = shoulder(z); return [s * x * t, y, z]; };
    for (const s of [-1, 1]) {
      const lip = (z: number): V => { const [y, x] = shoulder(z); return [s * (x - rail), y, z]; };
      // One straight foot line, so the floor meets the walls where the sides curve.
      const inner = Math.min(...zs.map(z => shoulder(z)[1])) - rail;
      const foot = (z: number): V => [s * inner, floor, z];
      const under = (i: number): V => [0, .2, zs[i]];
      const rear = (t: number): V => { const [x, y, z] = edgeAt(t); return [s * x, y, z]; };
      const railAt = (z: number) => corner.map((t): V => { const [y, x] = shoulder(z); return [s * (x - rail * (1 - t) / (1 - split)), y, z]; });
      // The gap behind the cab, the rails' caps, the tailgate's top edge.
      quads([deck, wall].map(z => [0, 1].map(t => top(z, t, s))), () => BLACK, () => undefined, () => [0, .2, wall]);
      quads([...zs.slice(0, -1).map(railAt), corner.map(rear)], () => BLACK, () => undefined, under);
      quads([cap.map(t => t === split ? lip(gate) : top(gate, t, s)), cap.map(rear)], () => PAINT, () => undefined, () => [0, .2, gate]);
      quads(zs.map(z => [lip(z), foot(z)]), () => BLACK, () => undefined, i => [s * 4, 1, zs[i]]);
      for (const [z, out] of [[wall, 2], [gate, -2]]) kit.panel([[0, shoulder(z)[0], z], lip(z), foot(z), [0, floor, z]], BLACK, [0, 1, z + out]);
      quads([wall, gate].map(z => [[0, floor, z] as V, foot(z)]), () => TRIM, () => undefined, () => [0, 0, wall]);
      // The wheel housing stands in the bed, and closes the top of the arch from outside.
      const { housing } = shell.bed!, x = shell.tub ?? .82, high = tyre + arch + .04;
      if (housing !== undefined && high > floor) kit.box(s * (housing + x) / 2, (floor + high) / 2, axles[0], x - housing, high - floor, 2 * (arch + .02), BLACK);
    }
  }
  for (const [e, dir, inner] of [[1, 1, cowl], [0, -1, deck]] as const) {
    if (e === 0 && shell.bed) { openBed(shell.bed); continue; }
    const edge = ends[0][e], list = tableZ.filter(z => dir * z > dir * inner + (near ? .012 : .05) && dir * z < dir * edge - .06);
    const zs = [inner, ...list].sort((a, b) => dir * (a - b));
    for (const s of [-1, 1]) {
      const row = (z: number) => hoodAcross.map((t): V => {
        const [hood] = body(z), [beltY, beltX] = shoulder(z);
        return [s * beltX * t, beltY + (hood - beltY) * (1 - t ** shell.crown), z];
      });
      const grid = [...zs.map(row), hoodAcross.map(t => brow(e === 1 ? 'nose' : 'tail', s, t, edge))];
      quads(grid, () => PAINT, () => 'deck' + e, i => [0, .4, grid[i][0][2]]);
    }
  }
  const shelf = uniq([deck, ...tableZ.filter(z => z > deck && z < cowl), cowl]);
  for (const s of [-1, 1]) strip(kit, (x, z) => [s * x, shoulder(z)[0] + (shoulder(z)[1] - x) * .1, z],
    shelf.map(z => [shoulder(z)[1] + .003, z] as const), shelf.map(z => [shoulder(z)[1] - cabin.inset - .05, z] as const), PAINT, 0, [0, 0, 0]);
  return shape;
}

/** Plastic lip round both wheel openings, down to the rocker. */
export function archTrim(kit: CarKit, shell: Shell, shape: CarShape, width: number, colour = TRIM, layer = 2) {
  const steps = kit.near ? 8 : kit.lean ? 3 : 4, { arch, tyre, rocker } = shell;
  for (const s of [-1, 1]) for (const axle of shell.axles) {
    // Lean leaves out the two short legs below the axle.
    const legs = (points: P2[]) => kit.lean ? points.slice(1, -1) : points;
    const ring = (r: number): P2[] => legs([[axle - r, rocker], ...Array.from({ length: steps + 1 }, (_, i): P2 =>
      [axle - r * Math.cos(i * Math.PI / steps), tyre + r * Math.sin(i * Math.PI / steps)]), [axle + r, rocker]]);
    strip(kit, shape.side(s), ring(arch - .004), ring(arch + width), colour, layer, [0, .5, axle]);
  }
}

/** A shut line down the side, following the body through its crease. */
export function shut(kit: CarKit, shape: CarShape, points: readonly P2[], width = .014) {
  for (const s of [-1, 1]) line(kit, shape.side(s), points, width, undefined, 1, [0, .6, points[0][0]]);
}
