import { civicAxis, civicPortals } from '../city/civic-center';
import { MARTA_TRACK_OFFSET } from '../vignette/world';
import type { RowRailRun } from '../model/types';
import { Line, type Builder, type P2 } from '../vignette/geom';
import { drawRaisedTrackBed, groundTrack, TRACK_RAIL_LIFT } from '../terrain/track-bed';
import { hulseyGroundTracks } from '../city/hulsey-yard';
import type { TransportRun } from '../terrain/transport-data';
import norcross from '../city/fixtures/norcross-north-study.json';
import { NORTH_LINE } from '../city/midtown-marta-guideway';
import { ARMOUR_LEAD_ID } from '../city/north-profile-study';
import { CUTTING, cuttingYields, type BallastQuad } from '../terrain/cutting';
import type { VData } from '../vignette/world';
import type { GroundYield } from '../terrain/surface';
import type { TrackJoins } from '../terrain/track-join';

// The fitted Station model owns the two NS mains, the steel lead and siding.
const stationTracks = new Set([
  'osm:way:144485854', 'osm:way:874902949', 'osm:way:874902959', 'osm:way:874902960',
  'osm:way:874902961', 'osm:way:1043756764', 'osm:way:1043756765',
]);
const northTracks = new Set(norcross.rail.map(run => run.id));

/** A pack can carry its archive geometry while the fitted track and train decks
 * retain ownership of their ways. Legacy contexts continue to mount as before. */
export function splitRowRail(row: string, rail: (TransportRun | RowRailRun)[]) {
  const legacy: TransportRun[] = [], visible: RowRailRun[] = [];
  for (const run of rail) {
    if (!('mode' in run)) {
      legacy.push(run);
      continue;
    }
    if (run.kind === 'tunnel') continue;
    if (row === 'brookwood-south') continue;
    if ((row === 'east-s9' || row === 'east-s10') && run.kind === 'bridge') continue;
    if (row === 'brookwood-station' || row === 'r16') {
      if (run.name === NORTH_LINE) continue;
      if (row === 'brookwood-station' && stationTracks.has(run.id)) continue;
      if (row === 'r16' && (northTracks.has(run.id) || run.id === ARMOUR_LEAD_ID)) continue;
    }
    visible.push(run);
  }
  return { legacy, visible };
}

type TrackSource = Pick<RowRailRun, 'id' | 'pts'>;
export type MountedRowTrack = Pick<NonNullable<ReturnType<typeof groundTrack>>, 'line' | 'railheadAt'>;
export type RowTrackIndex = Map<RowRailRun['id'], MountedRowTrack[]>;

export function groundRowTracks(row: string, runs: RowRailRun[] | undefined): TrackSource[] {
  const tracks = runs?.filter(run => run.kind === 'ground') ?? [];
  if (tracks.length || (row !== 'east-s9' && row !== 'east-s10')) return tracks;
  return hulseyGroundTracks(row);
}

/** Keep the legacy treads available to road crossings. The physical model
 * replaces their drawing only when the archive has the same axis. */
export function modelledLegacyRail(legacy: TransportRun[], tracks: readonly TrackSource[]) {
  return legacy.map(run => run.kind === 'ground' && run.freightS === undefined &&
    tracks.some(track => track.pts.length === run.pts.length &&
    track.pts.every(([x, z], i) => x === run.pts[i][0] && z === run.pts[i][1]))
    ? { ...run, replaced: true } : run);
}

// These four R16 legs have no strip-side model. Blend into the verge
// within the last eight metres, north of the turnout at z -6491.26.
const yardEnds = new Set(['osm:way:874902967', 'osm:way:874902978', 'osm:way:874902979', 'osm:way:886365920']);
function fadeYardEnd(builder: Builder, start: number) {
  const verge = [.56, .54, .32]; // linear RGB
  for (let i = start; i < builder.pos.length; i += 3) {
    const fade = Math.min(1, (-6492 - builder.pos[i + 2]) / 8);
    if (fade <= 0) continue;
    for (let c = 0; c < 3; c++) builder.col[i+c] += fade * (verge[c] - builder.col[i+c]);
  }
}

export function* drawRowRailGround(builder: Builder, tracks: readonly TrackSource[],
  groundAt: (x: number, z: number) => number | null, high: boolean,
  positioned: RowTrackIndex, bounds?: VData['bounds'], joinsFor?: (run: TrackSource) => TrackJoins | undefined,
  formation?: (id: string, x: number, z: number, ground: number) => number) {
  const beds: BallastQuad[][] = [];
  for (const run of tracks) {
    const formationAt = formation ? (x: number, z: number) => {
      const y = groundAt(x, z);
      return y === null ? null : formation(run.id, x, z, y);
    } : groundAt;
    const model = groundTrack(run.pts, formationAt, high, bounds, joinsFor?.(run));
    if (!model) {
      reportTrack(run, 'missing formation or zero-length run');
      continue;
    }
    const { line, railheadAt } = model;
    const pieces = positioned.get(run.id);
    if (pieces) pieces.push({ line, railheadAt });
    else positioned.set(run.id, [{ line, railheadAt }]);
    const start = builder.pos.length;
    const bed = model.draw(builder);
    if (yardEnds.has(run.id)) fadeYardEnd(builder, start);
    if (bounds) beds.push(bed);
    yield 'track ' + run.id;
  }
  // The terrain cutter must see adjacent beds together so it can omit a
  // side slope that would intrude into another track's formation.
  return bounds ? cuttingYields(beds, groundAt, bounds, CUTTING.width, !high) : [];
}

type BridgeOptions = {
  zero: number;
  high: boolean;
  approaches?: RowTrackIndex;
  clearPier?: (x: number, z: number, dx: number, dz: number, halfAcross: number, halfAlong: number) => boolean;
};

function approachBed([x, z]: P2, approaches: RowTrackIndex | undefined) {
  if (!approaches) return null;
  for (const pieces of approaches.values()) for (const { line, railheadAt } of pieces) {
    const [x0, z0] = line.pts[0], [x1, z1] = line.pts.at(-1)!;
    if (x === x0 && z === z0) return railheadAt(0) - TRACK_RAIL_LIFT;
    if (x === x1 && z === z1) return railheadAt(line.length) - TRACK_RAIL_LIFT;
  }
  return null;
}

/** Shared grades preserve a split deck's height at a row edge. An unprofiled
 * bridge needs both of its actual abutments on the board. */
export function drawRowRailBridges(builder: Builder, runs: RowRailRun[],
  groundAt: (x: number, z: number) => number | null, bounds: VData['bounds'], options: BridgeOptions) {
  const beds: BallastQuad[][] = [];
  const edge = ([x, z]: P2) => x === bounds.minX || x === bounds.maxX || z === bounds.minZ || z === bounds.maxZ;
  for (const run of runs) {
    if (run.kind !== 'bridge') continue;
    const side = run.id === 'osm:way:702089816' ? 1 : run.id === 'osm:way:702089817' ? -1 : 0;
    if (side === 1) civicPortals(builder, options.zero);
    const line = new Line(side ? run.pts.map(([, z]) => [civicAxis(z) + side * MARTA_TRACK_OFFSET, z]) : run.pts);
    if (!line.length) {
      reportTrack(run, 'zero-length clip');
      continue;
    }
    const deck = run.deckNavd88M;
    const start = run.pts[0], end = run.pts.at(-1)!;
    let height: (s: number) => number;
    if (deck) {
      if (deck.length !== run.pts.length || !deck.every(Number.isFinite)) {
        reportTrack(run, 'invalid deck grades');
        continue;
      }
      height = s => {
        const i = line.vertexAt(s), leg = Math.min(Math.floor(i), deck.length - 2);
        return deck[leg] + (i - leg) * (deck[leg + 1] - deck[leg]) - options.zero;
      };
    } else {
      const first = groundAt(...start), last = groundAt(...end);
      if (first === null || last === null) {
        reportTrack(run, `missing ground sample at ${(first === null ? start : end).join(', ')}`);
        continue;
      }
      if (edge(start) || edge(end)) {
        reportTrack(run, 'clipped span needs a shared deck grade');
        continue;
      }
      const a = approachBed(start, options.approaches) ?? first + .04;
      const b = approachBed(end, options.approaches) ?? last + .04;
      height = s => a + (b - a) * s / line.length;
    }
    beds.push(drawRaisedTrackBed(builder, line, (_x, _z, s) => height(s), options.high));
    // Estimated supports on the longer spans. Keep them in the same deck batch
    // and away from the mapped roads, Connector lanes and legacy freight beds.
    if (!side && deck && options.clearPier) for (let s = 16; s < line.length - 8; s += 32) {
      const p = line.at(s), ground = groundAt(p.x, p.z), top = height(s) - 1;
      if (ground === null || top - ground < 1 || !options.clearPier(p.x, p.z, p.dx, p.dz, .65, .75)) continue;
      builder.box(1.3, top - ground + .15, 1.45, p.x, (top + ground - .15) / 2, p.z, '#93958f');
    }
  }
  return cuttingYields(beds, groundAt, bounds);
}

function reportTrack(run: TrackSource & Partial<Pick<RowRailRun, 'kind'>>, details: string) {
  const message = `Row rail ${run.kind === 'bridge' ? 'bridge' : 'track'} ${run.id}: ${details}`;
  if (import.meta.env.DEV) throw Error(message);
  console.error(message);
}
