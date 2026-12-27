import { runSync, type Build } from '../core/slice';
import { CUTTING, type BallastQuad } from './cutting';
import { Line, type Builder, type P2 } from '../vignette/geom';
import { trackJoinPoint, type TrackJoins } from './track-join';

// The cross section is shared by the downtown treads and the modelled track.
export const TRACK_BED_WIDTH = 4.2;
export const TRACK_TREAD_WIDTH = 2.96;
export const TRACK_GAUGE = 1.435;
export const TRACK_RAIL_WIDTH = .15;
export const TRACK_TIE_HALF = 1.35;
export const TRACK_TIE_PERIOD = .8;
export const TRACK_TIE_SHARE = 5 / 16;
export const TRACK_RAIL_LIFT = .09;
export const TRACK_COLOURS = {
  rail: [166, 155, 140],
  sleeper: [82, 63, 51],
  ballast: [122, 116, 106],
  shoulder: '#898478',
} as const;

const css = (rgb: readonly number[]) => `rgb(${rgb.join(',')})`;
export const RAISED_TRACK_FINISH = {
  ballast: css(TRACK_COLOURS.ballast),
  rail: css(TRACK_COLOURS.rail),
  sleeper: css(TRACK_COLOURS.sleeper),
  soffit: '#747e85',
  sides: '#89939a',
};

export const TRACK_TIE_LIFT = .045;
export const TRACK_BALLAST_LIFT = .13;
const HALF = TRACK_BED_WIDTH / 2;
const TOP_HALF = TRACK_TREAD_WIDTH / 2;
type Level = (x: number, z: number, s: number) => number;
type Ground = (x: number, z: number) => number | null;
type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

function stationsFor(line: Line, step: number) {
  const steps = Math.ceil(line.length / step);
  return [...new Set([...line.cum, ...Array.from({ length: steps }, (_, i) => line.length * i / steps)])].sort((a, b) => a - b);
}

/** Keep mapped bends and simplify only nearly straight grades. Use the
 * simplified profile for both the rendered tread and the railhead sampler. */
function lowGroundProfile(line: Line, stations: number[], levels: number[]) {
  const knots = new Set(line.cum);
  const keep = [0];
  for (let from = 0; from < stations.length - 1;) {
    let to = from + 1;
    while (to + 1 < stations.length && !knots.has(stations[to])) {
      const end = to + 1, length = stations[end] - stations[from];
      if (length > 15.00001) break;
      const rise = levels[end] - levels[from];
      let error = 0;
      for (let i = from + 1; i < end; i++) {
        const y = levels[from] + (stations[i] - stations[from]) * rise / length;
        error = Math.max(error, Math.abs(levels[i] - y));
      }
      if (error > .02) break;
      to = end;
    }
    keep.push(to);
    from = to;
  }
  return { stations: keep.map(i => stations[i]), levels: keep.map(i => levels[i]) };
}

function meshTrack(...args: Parameters<typeof meshTrackSteps>) {
  return runSync(meshTrackSteps(...args));
}

/** meshTrack as a build that yields along the line (core/slice.ts). */
function* meshTrackSteps(builder: Pick<Builder, 'quad'>, line: Line, height: Level, stations: number[],
  detail: boolean, ground?: Ground, joins?: TrackJoins, far = false): Build<BallastQuad[]> {
  const joined = (s: number) => s === 0 ? joins?.[0] : s === line.length ? joins?.[1] : undefined;
  const approaches = joins?.flatMap((edge, i) => {
    if (!edge) return [];
    const s = i === 0 ? 0 : line.length;
    const p = line.at(s);
    const [x, z] = trackJoinPoint(edge, 1, edge.axis === 0 ? p.dx : p.dz);
    return [{
      s, dx: x - edge.at[0], dz: z - edge.at[1],
      fade: Math.min(line.length / 2, Math.max(8, 4 * Math.abs(edge.across))),
    }];
  });
  const slabTapers = joins?.flatMap((join, i) => join?.slab?.taperM
    ? [{ s: i === 0 ? 0 : line.length, slab: join.slab, reach: join.slab.taperM }] : []);
  const point = (s: number, offset: number, rise: number) => {
    const p = line.at(s);
    const join = joined(s);
    if (join) {
      const [x, z] = trackJoinPoint(join, offset, join.axis === 0 ? p.dx : p.dz);
      return [x, join.bed + (join.flatRails ? 0 : rise), z];
    }
    let x = p.x - p.nx * offset;
    let z = p.z - p.nz * offset;
    if (approaches) for (const { s: tip, dx, dz, fade } of approaches) {
      const distance = Math.abs(s - tip);
      if (distance >= fade) continue;
      const f = 1 - distance / fade;
      x += (p.x + dx * offset - x) * f;
      z += (p.z + dz * offset - z) * f;
    }
    return [x, height(p.x, p.z, s) + rise, z];
  };
  const edgeWidth = (s: number, offset: number) => {
    const join = joined(s);
    if (join?.slab) return offset < 0 ? -join.slab.left : join.slab.right;
    if (slabTapers) for (const { s: tip, slab, reach } of slabTapers) {
      const t = Math.abs(s - tip) / reach;
      if (t >= 1) continue;
      const width = offset < 0 ? -slab.left : slab.right;
      const blend = t * t * (3 - 2 * t);
      return width + blend * (offset - width);
    }
    return join?.flatRails ? Math.sign(offset) * HALF : offset;
  };
  const topPoint = (s: number, offset: number, y: number) => point(s, y === 0 ? edgeWidth(s, offset) : offset, y);
  const depth = (s: number) => joined(s)?.slab?.depth ?? 1.15;
  const top = (a: number, b: number, left: number, right: number, y: number, colour: string): BallastQuad => {
    const quad = [topPoint(a, left, y), topPoint(a, right, y), topPoint(b, right, y), topPoint(b, left, y)] as const;
    builder.quad(...quad, colour);
    return quad;
  };
  const beds: BallastQuad[] = [];
  const deckHalf = ground ? TOP_HALF : HALF;
  const lowGround = ground !== undefined && !detail;
  for (let i = 1; i < stations.length; i++) {
    if (i % 48 === 0) yield 'track mesh';
    const a = stations[i - 1], b = stations[i];
    beds.push(top(a, b, -deckHalf, deckHalf, 0, RAISED_TRACK_FINISH.ballast));
    if (!ground && !far) builder.quad(point(a, edgeWidth(a, -HALF), -depth(a)), point(b, edgeWidth(b, -HALF), -depth(b)),
      point(b, edgeWidth(b, HALF), -depth(b)), point(a, edgeWidth(a, HALF), -depth(a)), RAISED_TRACK_FINISH.soffit);
    for (const side of [-1, 1]) {
      const v = side * deckHalf;
      const toe = (s: number) => {
        const p = point(s, ground ? side * HALF : edgeWidth(s, side * HALF), ground ? -.18 : -depth(s));
        if (ground) {
          const y = ground(p[0], p[2]);
          if (y !== null) p[1] = Math.min(point(s, v, 0)[1] - .025, y - .01);
        }
        return p;
      };
      // On Low the raised ballast tread carries the two rails. Drop the
      // separate shoulder faces on ground runs, including at close turnouts.
      if (!lowGround) {
        const face = [topPoint(a, v, 0), topPoint(b, v, 0), toe(b), toe(a)];
        if (side > 0) face.reverse();
        builder.quad(face[0], face[1], face[2], face[3], ground ? TRACK_COLOURS.shoulder : RAISED_TRACK_FINISH.sides);
      }
      if (far) continue;
      const rail = side * TRACK_GAUGE / 2;
      top(a, b, rail - TRACK_RAIL_WIDTH / 2, rail + TRACK_RAIL_WIDTH / 2, TRACK_RAIL_LIFT, RAISED_TRACK_FINISH.rail);
    }
  }
  if (detail || ground) {
    const tieSpacing = lowGround ? 3 * TRACK_TIE_PERIOD : TRACK_TIE_PERIOD;
    let ties = 0;
    for (let s = TRACK_TIE_PERIOD / 2; s < line.length; s += tieSpacing) {
      if (++ties % 192 === 0) yield 'track mesh';
      top(s - .1, Math.min(s + .1, line.length), -TRACK_TIE_HALF, TRACK_TIE_HALF, TRACK_TIE_LIFT, RAISED_TRACK_FINISH.sleeper);
    }
  }
  return beds;
}

/** Add one raised track to an existing vertex-coloured structure batch. */
export function drawRaisedTrackBed(builder: Builder, line: Line, height: Level, detailed: boolean, joins?: TrackJoins) {
  return meshTrack(builder, line, height, stationsFor(line, 6), detailed, undefined, joins);
}

/** The distant deck shares the full track's end sections and profile. */
export function drawFarTrackDeck(builder: Pick<Builder, 'quad'>, line: Line, height: Level, joins?: TrackJoins) {
  return meshTrack(builder, line, height, [...new Set(line.cum)], false, undefined, joins, true);
}

/** The placed track and its running surface. The same samples drive the mesh
 * and props that sit on its railheads. Distances follow the OSM way direction. */
export function groundTrack(pts: P2[], ground: Ground, high: boolean, bounds?: Bounds, joins?: TrackJoins) {
  const line = new Line(pts);
  if (!line.length) return null;
  const stations = stationsFor(line, high ? 2.5 : 5);
  const samples = stations.map(s => {
    const p = line.at(s);
    return ground(p.x, p.z);
  });
  const first = samples.find(y => y !== null);
  if (first === undefined || first === null) return null;
  let last = first;
  const centre = samples.map(level => (last = level ?? last) + TRACK_BALLAST_LIFT);
  const levels = centre.slice();
  // Use the fitted Norcross crest rule where the terrain cannot be cut:
  // the outer lattice cells, steep spans and the bank beside a DEM pit.
  const leavesBoard = bounds && pts.some(([x]) => (bounds.minX === -1000 && x === bounds.minX)
    || (bounds.maxX === 3500 && x === bounds.maxX));
  const northStart = bounds?.minZ === -6500 && pts[0][1] === bounds.minZ;
  const northEnd = bounds?.minZ === -6500 && pts.at(-1)![1] === bounds.minZ;
  const support = new Uint8Array(stations.length);
  const fitted = new Set<number>();
  if (bounds) for (let pass = 0; pass < (leavesBoard ? 1 : 2); pass++) {
    for (let i = 1; i < stations.length; i++) {
      const grade = Math.abs(levels[i] - levels[i - 1]) / (stations[i] - stations[i - 1]);
      if (grade <= CUTTING.maxGrade) continue;
      // Keep the approach supported across the DEM discontinuity. Measure the
      // runout in metres so Low and High fit the same length of formation.
      for (let j = i; j >= 1 && stations[i - 1] - stations[j] <= 15; j--) support[j] = 1;
      for (let j = i + 1; j < stations.length && stations[j - 1] - stations[i] <= 15; j++) support[j] = 1;
    }
    for (let i = 1; i < stations.length; i++) {
      if (fitted.has(i)) continue;
      const a = stations[i - 1], b = stations[i];
      const northEdge = (northStart && a < 15) || (northEnd && line.length - b < 15);
      if (!leavesBoard && !northEdge && !support[i]) continue;
      fitted.add(i);
      let raise = 0;
      const steps = Math.ceil((b - a) / .5);
      for (let j = 0; j <= steps; j++) {
        const t = j / steps, at = line.at(a + (b - a) * t);
        const y = centre[i - 1] + (centre[i] - centre[i - 1]) * t;
        for (const off of [-TOP_HALF, -.75, 0, .75, TOP_HALF]) {
          const x = Math.max(bounds.minX, Math.min(bounds.maxX, at.x + off * at.nx));
          const z = Math.max(bounds.minZ, Math.min(bounds.maxZ, at.z + off * at.nz));
          const crest = ground(x, z);
          if (crest !== null) raise = Math.max(raise, crest + .04 - y);
        }
      }
      levels[i - 1] = Math.max(levels[i - 1], centre[i - 1] + raise);
      levels[i] = Math.max(levels[i], centre[i] + raise);
    }
  }
  if (joins?.[0]) levels[0] = joins[0].bed;
  if (joins?.[1]) levels[levels.length - 1] = joins[1].bed;
  const tread = high ? { stations, levels } : lowGroundProfile(line, stations, levels);
  const bedAt = (s: number) => {
    const { stations, levels } = tread;
    let lo = 0, hi = stations.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (s < stations[mid]) hi = mid;
      else lo = mid;
    }
    return levels[lo] + (levels[hi] - levels[lo]) * (s - stations[lo]) / (stations[hi] - stations[lo] || 1);
  };
  const railheadAt = (s: number) => {
    const at = Math.max(0, Math.min(s, line.length));
    const last = tread.stations.length - 1;
    const start = joins?.[0]?.flatRails ? at / tread.stations[1] : 1;
    const end = joins?.[1]?.flatRails ? (line.length - at) / (line.length - tread.stations[last - 1]) : 1;
    return bedAt(at) + Math.min(1, start, end) * TRACK_RAIL_LIFT;
  };
  return {
    line,
    railheadAt,
    draw: (builder: Builder) => meshTrack(builder, line, (_x, _z, s) => bedAt(s), tread.stations, high, ground, joins),
    /** draw() as a build that yields along the track. */
    drawSteps: (builder: Builder) => meshTrackSteps(builder, line, (_x, _z, s) => bedAt(s), tread.stations, high, ground, joins),
  };
}
