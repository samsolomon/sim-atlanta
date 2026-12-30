import type { Line } from '../../vignette/geom';
import type { Berth } from '../trains';
import { berth, drawStation, frames, lenoxGhost, sites, stationYields, type SiteId } from './buckhead-stations';
import { railSection } from './buckhead-track';
import type { Face } from './lindbergh';

export function drawBranchStation(face: Face, id: SiteId, form: 'near' | 'far', high: boolean) {
  drawStation(face, id, railSection, form, high);
}

export function branchYields(id: SiteId) {
  return stationYields(id, railSection);
}

export function branchGhost(referenceY: number) {
  return lenoxGhost(railSection, referenceY);
}

interface StationRun {
  route: string;
  line: Line;
  dir: number;
  points: readonly { s: number; along: number }[];
}

function pathMetresAt(run: StationRun, chainage: number) {
  for (let i = 1; i < run.points.length; i++) {
    const a = run.points[i - 1], b = run.points[i];
    if (run.dir * (chainage - a.along) < 0 || run.dir * (b.along - chainage) < 0) continue;
    return a.s + (b.s - a.s) * (chainage - a.along) / (b.along - a.along);
  }
}

function stationSection(run: StationRun, id: SiteId, u: number) {
  const frame = frames[id];
  for (let i = 1; i < run.line.pts.length; i++) {
    const a = frame.local(...run.line.pts[i - 1])[0], b = frame.local(...run.line.pts[i])[0];
    if (u < Math.min(a, b) || u > Math.max(a, b) || a === b) continue;
    // The branch can cross a station normal elsewhere. Select its local track.
    const t = (u - a) / (b - a);
    const along = run.line.cum[i - 1] + (run.line.cum[i] - run.line.cum[i - 1]) * t;
    const { x, z } = run.line.at(along);
    if (Math.abs(frame.local(x, z)[1]) < 16) return pathMetresAt(run, along);
  }
}

export function branchBerths(pathId: string, run: StationRun, distances: (path: string, stop: string) => number[]): Berth[] {
  const id = run.route === 'marta:route:RED' ? 'buckhead' : run.route === 'marta:route:GOLD' ? 'lenox' : undefined;
  if (!id) return [];
  const { half } = sites[id];
  // Leave 3 m at each platform end for chainage conversion and car overhang.
  const a = stationSection(run, id, 3 - half), b = stationSection(run, id, half - 3);
  if (a === undefined || b === undefined) return [];
  const p0 = Math.min(a, b), p1 = Math.max(a, b);
  return berth(id).stops.flatMap(stop => distances(pathId, stop))
    .filter(stopS => Number.isFinite(stopS))
    .map(stopS => ({ stopS, p0, p1 }));
}
