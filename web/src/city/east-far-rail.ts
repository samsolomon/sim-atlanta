import type { RowRailRun } from '../model/types';
import { drawFarTrackDeck, RAISED_TRACK_FINISH, TRACK_GAUGE, TRACK_RAIL_WIDTH, TRACK_TREAD_WIDTH } from '../terrain/track-bed';
import { trackJoinPoint } from '../terrain/track-join';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { Line, type Builder, type P2 } from '../vignette/geom';
import { boulevardDeckFootprint, boulevardDeckNavd, boulevardSoffitNavd } from './boulevard-underpass';
import { hulseyGroundSection } from './hulsey-track-joins';
import { hulseyGuidewaySections, hulseyRow } from './hulsey-yard';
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
