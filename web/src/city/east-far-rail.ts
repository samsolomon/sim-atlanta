import type { RowRailRun } from '../model/types';
import { drawFarTrackDeck, drawRaisedTrackBed, groundTrack, RAISED_TRACK_FINISH, TRACK_BALLAST_LIFT, TRACK_BED_WIDTH, TRACK_GAUGE, TRACK_RAIL_WIDTH, TRACK_TREAD_WIDTH } from '../terrain/track-bed';
import { trackJoinPoint } from '../terrain/track-join';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { Line, type Builder, type P2 } from '../vignette/geom';
import { boulevardDeckFootprint, boulevardDeckNavd, boulevardSoffitNavd } from './boulevard-underpass';
import { hulseyGroundSection, hulseyTrackJoins } from './hulsey-track-joins';
import { drawHulseyPiers, hulseyGuidewaySections, hulseyRow } from './hulsey-yard';
import { deckCorners, placeholderGroundAt } from './placeholder';
import type { PlaceholderAreaData } from './placeholder-data';

const farTrackLayers = [
  { offset: 0, half: TRACK_TREAD_WIDTH / 2, colour: RAISED_TRACK_FINISH.ballast, rise: .1 },
  ...[-TRACK_GAUGE / 2, TRACK_GAUGE / 2].map(offset =>
    ({ offset, half: TRACK_RAIL_WIDTH / 2, colour: RAISED_TRACK_FINISH.sleeper, rise: .2 })),
];

export function farRailRuns(city: { terrainTransport?: { rail: readonly (RowRailRun | TransportRun)[] } }): RowRailRun[] {
  return (city.terrainTransport?.rail ?? []).filter((run): run is RowRailRun =>
    'mode' in run && run.pts.length > 1 && run.kind !== 'tunnel');
}

function railRibbon(row: string, run: RowRailRun, offset: number, halfWidth: number): P2[] {
  const { pts } = run;
  const corners = deckCorners(pts.length, j => [pts[j][0] * 10, 0, pts[j][1] * 10], 10, 0, []);
  const edges = corners.map(({ lt, rt }, i): [P2, P2] => {
    const [x, z] = pts[i];
    const dx = (lt[0] - rt[0]) / 20, dz = (lt[2] - rt[2]) / 20;
    const at = (distance: number): P2 => [x + dx * distance, z + dz * distance];
    return [at(offset + halfWidth), at(offset - halfWidth)];
  });
  for (const end of [0, pts.length - 1]) {
    const join = hulseyGroundSection(row, run.id, pts[end]);
    if (!join) continue;
    const direction = end === 0 ? pts[1][join.axis] - pts[0][join.axis] : pts[end][join.axis] - pts[end - 1][join.axis];
    const section = { ...join, bed: 0 };
    edges[end] = [trackJoinPoint(section, offset + halfWidth, direction),
      trackJoinPoint(section, offset - halfWidth, direction)];
  }
  return [...edges.map(([left]) => left), ...edges.reverse().map(([, right]) => right)];
}

function trace(ctx: CanvasRenderingContext2D, points: readonly P2[]) {
  points.forEach(([x, z], i) => i ? ctx.lineTo(x, z) : ctx.moveTo(x, z));
  ctx.closePath();
}

/** Paint into the row atlas, leaving the Boulevard road under the freight deck clear. */
export function paintFarRail(ctx: CanvasRenderingContext2D, row: string, runs: readonly RowRailRun[], bounds: TerrainCity['bounds']) {
  const atBoulevard = row === 'east-s9' || row === 'east-s10';
  if (atBoulevard) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
    trace(ctx, boulevardDeckFootprint);
    ctx.clip('evenodd');
  }
  for (const { offset, half, colour } of farTrackLayers) {
    for (const run of runs) {
      if (run.kind !== 'ground') continue;
      ctx.beginPath();
      trace(ctx, railRibbon(row, run, offset, half));
      ctx.fillStyle = colour;
      ctx.fill();
    }
  }
  if (atBoulevard) ctx.restore();
}

/** Clip a tread ribbon to the four edges of the roof. */
function onBoulevardRoof(ribbon: P2[]) {
  let clipped = ribbon;
  for (const [i, a] of boulevardDeckFootprint.entries()) {
    if (!clipped.length) break;
    const b = boulevardDeckFootprint[(i + 1) % boulevardDeckFootprint.length];
    const side = ([x, z]: P2) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const next: P2[] = [];
    let from = clipped.at(-1)!, s0 = side(from);
    for (const to of clipped) {
      const s1 = side(to);
      if ((s0 < 0) !== (s1 < 0)) {
        const t = s0 / (s0 - s1);
        next.push([from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])]);
      }
      if (s1 >= 0) next.push(to);
      from = to;
      s0 = s1;
    }
    clipped = next;
  }
  return clipped;
}

function drawFarBoulevard(batch: Pick<Builder, 'quad'>, runs: readonly RowRailRun[], zero: number) {
  const level = boulevardDeckNavd - zero;
  const at = ([x, z]: P2, y = level) => [x, y, z];
  const [a, b, c, d] = boulevardDeckFootprint;
  batch.quad(at(d), at(c), at(b), at(a), '#878781');
  for (const [i, start] of boulevardDeckFootprint.entries()) {
    const end = boulevardDeckFootprint[(i + 1) % boulevardDeckFootprint.length];
    batch.quad(at(start, boulevardSoffitNavd - zero), at(end, boulevardSoffitNavd - zero), at(end), at(start), '#a2a29a');
  }
  for (const { offset, half, colour, rise } of farTrackLayers) {
    for (const run of runs) {
      if (run.kind !== 'ground' || run.mode !== 'freight') continue;
      const points = onBoulevardRoof(railRibbon('east-s10', run, offset, half)).reverse();
      if (points.length < 3) continue;
      const y = level + rise, first = at(points[0], y);
      for (let i = 1; i + 1 < points.length; i++) {
        const last = at(points[i + 1], y);
        batch.quad(first, at(points[i], y), last, last, colour);
      }
    }
  }
}

export function drawEastFarDecks(batch: Pick<Builder, 'quad'>, city: TerrainCity, data: PlaceholderAreaData,
  runs: readonly RowRailRun[], zero: number) {
  const row = hulseyRow(city);
  if (row) {
    if (row === 'east-s10') drawFarBoulevard(batch, runs, zero);
    for (const { line, height, joins } of hulseyGuidewaySections(row, zero, (x, z) => placeholderGroundAt(data, x, z))) {
      drawFarTrackDeck(batch, line, height, joins);
    }
    drawHulseyPiers(batch, row, zero, (x, z) => placeholderGroundAt(data, x, z));
    return;
  }
  for (const run of runs) {
    const deck = run.deckNavd88M;
    if (run.kind !== 'bridge' || deck?.length !== run.pts.length || !deck.every(Number.isFinite)) continue;
    const line = new Line(run.pts);
    drawFarTrackDeck(batch, line, (_x, _z, s) => {
      // Far decks use only the line's mapped stations, including both ends.
      return deck[Math.round(line.vertexAt(s))] - zero;
    });
  }
}

const handoffRows = { 'east-s9': 'east-s10', 'east-s10': 'east-s9' } as const;
// The shared section lies along z = 280, 20° off the tracks. A piece must be at least twice the
// 11.6 m over which track-bed.ts turns that section square, or its first panels fold over.
const HANDOFF_CLEAR = 24;

/** Cut tracks leaving the seam (their first point) on one line square across them. */
function squareEnded<T extends { pts: readonly P2[] }>(tracks: readonly T[]): (T & { pts: P2[] })[] {
  let dx = 0, dz = 0;
  for (const { pts: [a, b] } of tracks) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    dx += (b[0] - a[0]) / length;
    dz += (b[1] - a[1]) / length;
  }
  const length = Math.hypot(dx, dz);
  const station = ([x, z]: P2) => (x * dx + z * dz) / length;
  const end = Math.max(...tracks.map(({ pts }) => station(pts[0]))) + HANDOFF_CLEAR;
  return tracks.map(track => {
    const { pts } = track, piece: P2[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], s0 = station(a), s1 = station(b);
      if (s1 < end) { piece.push(b); continue; }
      const t = (end - s0) / (s1 - s0);
      piece.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      break;
    }
    return { ...track, pts: piece };
  });
}

/**
 * The tracks cross the z = 280 row line at about 20°, and both rows cut them along it so that two built
 * rows meet exactly. Beside an unbuilt row that cut reads as long points. These are that row's first
 * pieces of each ground track, from the shared section to one line square across the corridor.
 */
export function handoffPieces(row: string, runs: readonly RowRailRun[]) {
  const next = row === 'east-s9' || row === 'east-s10' ? handoffRows[row] : undefined;
  if (!next) return;
  const crossing = runs.flatMap(run => {
    if (run.kind !== 'ground') return [];
    const reversed = run.pts[0][1] !== 280, pts = reversed ? [...run.pts].reverse() : run.pts;
    return hulseyGroundSection(row, run.id, pts[0])?.axis === 1 ? [{ id: run.id, pts, reversed }] : [];
  });
  if (!crossing.length) return;
  // Back in each run's own direction, as the shared section expects.
  return { next, pieces: squareEnded(crossing).map(({ id, pts, reversed }) => ({ id, pts: reversed ? pts.reverse() : pts })) };
}

/**
 * Raised track like the built neighbour's, held level from the shared section: the built formation is
 * flat here, while the far ground drops into Boulevard's bore between its 40 m samples.
 */
export function drawHandoffTracks(batch: Pick<Builder, 'quad'>, row: string,
  pieces: NonNullable<ReturnType<typeof handoffPieces>>['pieces'], data: PlaceholderAreaData, high: boolean) {
  for (const piece of pieces) {
    const joins = hulseyTrackJoins(row, piece, (x, z) => placeholderGroundAt(data, x, z));
    const join = joins?.find(Boolean);
    // groundTrack draws with quads alone.
    if (join) groundTrack(piece.pts, () => join.bed - TRACK_BALLAST_LIFT, high, undefined, joins)?.draw(batch as Builder);
  }
}

/** The far MARTA decks run on already: add the built neighbour's rails and sleepers, to a square line. */
export function drawHandoffGuideway(batch: Pick<Builder, 'quad'>, row: 'east-s9' | 'east-s10', zero: number,
  data: PlaceholderAreaData, high: boolean) {
  const crossing = [...hulseyGuidewaySections(row, zero, (x, z) => placeholderGroundAt(data, x, z))]
    .flatMap(({ line, height, joins }) => {
      const reversed = line.pts[0][1] !== 280, join = joins?.[reversed ? 1 : 0];
      const pts: readonly P2[] = reversed ? [...line.pts].reverse() : line.pts;
      return pts[0][1] === 280 && join ? [{ pts, reversed, height, join }] : [];
    });
  const rails = { quad(a, b, c, d, colour) {
    if (colour === RAISED_TRACK_FINISH.rail || colour === RAISED_TRACK_FINISH.sleeper) batch.quad(a, b, c, d, colour);
  } } as Pick<Builder, 'quad'> as Builder;
  for (const { pts, reversed, height, join } of squareEnded(crossing)) {
    const line = new Line(reversed ? pts.reverse() : pts);
    drawRaisedTrackBed(rails, line, height, high, reversed ? [undefined, join] : [join, undefined]);
  }
}
