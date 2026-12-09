import type { RowRailRun } from '../model/types';
import { Line, type Builder, type P2 } from '../vignette/geom';
import { drawRaisedTrackBed } from '../terrain/track-bed';
import type { TransportRun } from '../terrain/transport-data';
import norcross from '../city/fixtures/norcross-north-study.json';
import { NORTH_LINE } from '../city/midtown-marta-guideway';
import { cuttingYields, type BallastQuad } from '../terrain/cutting';
import type { VData } from '../vignette/world';

// The fitted Station model owns the two NS mains, the steel lead and siding.
// The existing Station ground also draws CSX to the seam at z = -5700.
const stationTracks = new Set([
  'osm:way:144485854', 'osm:way:874902949', 'osm:way:874902959', 'osm:way:874902960',
  'osm:way:874902961', 'osm:way:1043756764', 'osm:way:1043756765', 'osm:way:972819276',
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
    if (row === 'east-s9' || row === 'east-s10' || row === 'brookwood-south') continue;
    if ((row === 'north-band' || row === 'midtown-south' || row === 'south-band') && run.mode === 'freight') continue;
    if (row === 'brookwood-station' || row === 'r16') {
      if (run.name === NORTH_LINE) continue;
      if (row === 'brookwood-station' && stationTracks.has(run.id)) continue;
      if (row === 'r16' && northTracks.has(run.id)) continue;
    }
    visible.push(run);
  }
  return { legacy, visible };
}

type BridgeOptions = {
  zero: number;
  high: boolean;
  clearPier?: (x: number, z: number, dx: number, dz: number, halfAcross: number, halfAlong: number) => boolean;
};

/** Shared grades preserve a split deck's height at a row edge. An unprofiled
 * bridge needs both of its actual abutments on the board. */
export function drawRowRailBridges(builder: Builder, runs: RowRailRun[],
  groundAt: (x: number, z: number) => number | null, bounds: VData['bounds'], options: BridgeOptions) {
  const beds: BallastQuad[][] = [];
  const edge = ([x, z]: P2) => x === bounds.minX || x === bounds.maxX || z === bounds.minZ || z === bounds.maxZ;
  for (const run of runs) {
    if (run.kind !== 'bridge') continue;
    const line = new Line(run.pts);
    if (!line.length) {
      reportBridge(run, 'zero-length clip');
      continue;
    }
    const deck = run.deckNavd88M;
    const start = run.pts[0], end = run.pts.at(-1)!;
    let height: (s: number) => number;
    if (deck) {
      if (deck.length !== run.pts.length || !deck.every(Number.isFinite)) {
        reportBridge(run, 'invalid deck grades');
        continue;
      }
      height = s => {
        const i = line.vertexAt(s), leg = Math.min(Math.floor(i), deck.length - 2);
        return deck[leg] + (i - leg) * (deck[leg + 1] - deck[leg]) - options.zero;
      };
    } else {
      const first = groundAt(...start), last = groundAt(...end);
      if (first === null || last === null) {
        reportBridge(run, `missing ground sample at ${(first === null ? start : end).join(', ')}`);
        continue;
      }
      if (edge(start) || edge(end)) {
        reportBridge(run, 'clipped span needs a shared deck grade');
        continue;
      }
      height = s => first + (last - first) * s / line.length + .04;
    }
    beds.push(drawRaisedTrackBed(builder, line, (_x, _z, s) => height(s), options.high));
    // Estimated supports on the longer spans. Keep them in the same deck batch
    // and away from the mapped roads, Connector lanes and legacy freight beds.
    if (deck && options.clearPier) for (let s = 16; s < line.length - 8; s += 32) {
      const p = line.at(s), ground = groundAt(p.x, p.z), top = height(s) - 1;
      if (ground === null || top - ground < 1 || !options.clearPier(p.x, p.z, p.dx, p.dz, .65, .75)) continue;
      builder.box(1.3, top - ground + .15, 1.45, p.x, (top + ground - .15) / 2, p.z, '#93958f');
    }
  }
  return cuttingYields(beds, groundAt, bounds);
}

function reportBridge(run: RowRailRun, details: string) {
  const message = `Row rail bridge ${run.id}: ${details}`;
  if (import.meta.env.DEV) throw Error(message);
  console.error(message);
}
