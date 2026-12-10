import type { RowRailRun } from '../model/types';
import { drawFarTrackDeck, RAISED_TRACK_FINISH, TRACK_BED_WIDTH } from '../terrain/track-bed';
import { trackJoinPoint } from '../terrain/track-join';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { Line, type Builder } from '../vignette/geom';
import { hulseyGroundSection } from './hulsey-track-joins';
import { hulseyGuidewaySections, hulseyRow } from './hulsey-yard';
import { deckCorners, placeholderGroundAt } from './placeholder';
import type { PlaceholderAreaData } from './placeholder-data';

export const FAR_FREIGHT_RAIL = '#865842';

export function farRailRuns(city: { terrainTransport?: { rail: readonly (RowRailRun | TransportRun)[] } }): RowRailRun[] {
  return (city.terrainTransport?.rail ?? []).filter((run): run is RowRailRun =>
    'mode' in run && run.pts.length > 1 && run.kind !== 'tunnel');
}

/** Paint into the clipped row canvas. Shared ground sections follow the full track's seam cuts. */
export function paintFarRail(ctx: CanvasRenderingContext2D, row: string, runs: readonly RowRailRun[]) {
  for (const [halfWidth, ballast] of [[TRACK_BED_WIDTH / 2, true], [1.15, false]] as const) {
    for (const run of runs) {
      if (run.kind !== 'ground') continue;
      const { pts } = run;
      const corners = deckCorners(pts.length, j => [pts[j][0] * 10, 0, pts[j][1] * 10], halfWidth * 10, 0, []);
      for (const end of [0, pts.length - 1]) {
        const join = hulseyGroundSection(row, run.id, pts[end]);
        if (!join) continue;
        const direction = end === 0 ? pts[1][join.axis] - pts[0][join.axis] : pts[end][join.axis] - pts[end - 1][join.axis];
        const { lt, rt } = corners[end];
        const section = { ...join, bed: 0 };
        const [lx, lz] = trackJoinPoint(section, halfWidth, direction);
        const [rx, rz] = trackJoinPoint(section, -halfWidth, direction);
        lt[0] = lx * 10; lt[2] = lz * 10;
        rt[0] = rx * 10; rt[2] = rz * 10;
      }
      ctx.beginPath();
      corners.forEach(({ lt }, i) => i ? ctx.lineTo(lt[0] / 10, lt[2] / 10) : ctx.moveTo(lt[0] / 10, lt[2] / 10));
      for (let i = corners.length - 1; i >= 0; i--) {
        const { rt } = corners[i];
        ctx.lineTo(rt[0] / 10, rt[2] / 10);
      }
      ctx.closePath();
      ctx.fillStyle = ballast ? RAISED_TRACK_FINISH.ballast : run.mode === 'freight' ? FAR_FREIGHT_RAIL : RAISED_TRACK_FINISH.sleeper;
      ctx.fill();
    }
  }
}

export function drawEastFarDecks(batch: Pick<Builder, 'quad'>, city: TerrainCity, data: PlaceholderAreaData,
  runs: readonly RowRailRun[], zero: number) {
  const row = hulseyRow(city);
  if (row) {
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
