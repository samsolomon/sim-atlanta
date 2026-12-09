import { CUTTING, type BallastQuad } from './cutting';
import { Line, type Builder, type P2 } from '../vignette/geom';

// The cross section is shared by the downtown treads and the modelled track.
export const TRACK_BED_WIDTH = 4.2;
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

const TIE_LIFT = .045;
const BALLAST_LIFT = .13;
const HALF = TRACK_BED_WIDTH / 2;
const TOP_HALF = 1.48;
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

function meshTrack(builder: Builder, line: Line, height: Level, stations: number[],
  detail: boolean, ground?: Ground) {
  const point = (s: number, offset: number, rise: number) => {
    const p = line.at(s);
    return [p.x - p.nx * offset, height(p.x, p.z, s) + rise, p.z - p.nz * offset];
  };
  const top = (a: number, b: number, left: number, right: number, y: number, colour: string): BallastQuad => {
    const quad = [point(a, left, y), point(a, right, y), point(b, right, y), point(b, left, y)] as const;
    builder.quad(...quad, colour);
    return quad;
  };
  const beds: BallastQuad[] = [];
  const deckHalf = ground ? TOP_HALF : HALF;
  const lowGround = ground !== undefined && !detail;
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    beds.push(top(a, b, -deckHalf, deckHalf, 0, css(TRACK_COLOURS.ballast)));
    if (!ground) builder.quad(point(a, -HALF, -1.15), point(b, -HALF, -1.15),
      point(b, HALF, -1.15), point(a, HALF, -1.15), '#747e85');
    for (const side of [-1, 1]) {
      const v = side * deckHalf;
      const toe = (s: number) => {
        const p = point(s, side * HALF, ground ? -.18 : -1.15);
        if (ground) {
          const y = ground(p[0], p[2]);
          if (y !== null) p[1] = Math.min(point(s, v, 0)[1] - .025, y - .01);
        }
        return p;
      };
      // On Low the raised ballast tread carries the two rails. Drop the
      // separate shoulder faces on ground runs, including at close turnouts.
      if (!lowGround) {
        const face = [point(a, v, 0), point(b, v, 0), toe(b), toe(a)];
        if (side > 0) face.reverse();
        builder.quad(face[0], face[1], face[2], face[3], ground ? TRACK_COLOURS.shoulder : '#89939a');
      }
      const rail = side * TRACK_GAUGE / 2;
      top(a, b, rail - TRACK_RAIL_WIDTH / 2, rail + TRACK_RAIL_WIDTH / 2, TRACK_RAIL_LIFT, css(TRACK_COLOURS.rail));
    }
  }
  if (detail || ground) {
    const tieSpacing = lowGround ? 3 * TRACK_TIE_PERIOD : TRACK_TIE_PERIOD;
    for (let s = TRACK_TIE_PERIOD / 2; s < line.length; s += tieSpacing) {
      top(s - .1, Math.min(s + .1, line.length), -TRACK_TIE_HALF, TRACK_TIE_HALF, TIE_LIFT, css(TRACK_COLOURS.sleeper));
    }
  }
  return beds;
}

/** Add one raised track to an existing vertex-coloured structure batch. */
export function drawRaisedTrackBed(builder: Builder, line: Line, height: Level, detailed: boolean) {
  return meshTrack(builder, line, height, stationsFor(line, 6), detailed);
}

/** The placed track and its running surface. The same samples drive the mesh
 * and props that sit on its railheads. Distances follow the OSM way direction. */
export function groundTrack(pts: P2[], ground: Ground, high: boolean, bounds?: Bounds) {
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
  const centre = samples.map(level => (last = level ?? last) + BALLAST_LIFT);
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
  return {
    line,
    railheadAt: (s: number) => bedAt(Math.max(0, Math.min(s, line.length))) + TRACK_RAIL_LIFT,
    draw: (builder: Builder) => meshTrack(builder, line, (_x, _z, s) => bedAt(s), tread.stations, high, ground),
  };
}
