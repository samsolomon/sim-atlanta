import type { RowRailRun } from '../model/types';
import { Line, type Builder } from '../vignette/geom';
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
    if (row === 'brookwood-station' || row === 'r16') {
      if (run.name === NORTH_LINE) continue;
      if (row === 'brookwood-station' && stationTracks.has(run.id)) continue;
      if (row === 'r16' && northTracks.has(run.id)) continue;
    }
    visible.push(run);
  }
  return { legacy, visible };
}

/** The pilot's unsurveyed span joins the open bed at its two mapped abutments. */
export function drawRowRailBridges(builder: Builder, runs: RowRailRun[],
  groundAt: (x: number, z: number) => number | null, bounds: VData['bounds'], high: boolean) {
  const beds: BallastQuad[][] = [];
  for (const run of runs) {
    if (run.kind !== 'bridge') continue;
    const line = new Line(run.pts);
    if (!line.length) {
      reportBridge(run, 'zero-length clip');
      continue;
    }
    const first = groundAt(...run.pts[0]), last = groundAt(...run.pts.at(-1)!);
    if (first === null || last === null) {
      reportBridge(run, `missing ground sample at ${(first === null ? run.pts[0] : run.pts.at(-1)!).join(', ')}`);
      continue;
    }
    beds.push(drawRaisedTrackBed(builder, line, (_x, _z, s) => first + (last - first) * s / line.length + .04, high, run.mode));
  }
  return cuttingYields(beds, groundAt, bounds);
}

function reportBridge(run: RowRailRun, details: string) {
  const message = `Row rail bridge ${run.id}: ${details}`;
  if (import.meta.env.DEV) throw Error(message);
  console.error(message);
}
