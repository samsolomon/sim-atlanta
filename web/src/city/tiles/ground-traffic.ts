import { Line, type P2 } from '../../vignette/geom';
import type { CourseSignal } from '../traffic-signals';
import { distToLine } from '../line-distance';
import { arterialTurns } from '../arterial-turns';
import { arterialTrafficRoutes, type ArterialCorridor } from '../arterial-traffic-routes';
import { streetBounds, streetPlan, type StreetPlan } from './street';
import type { Tier } from './selection';
import archive from './traffic-paths.json';
import limits from './traffic-limits.json';

export const corridors = ['Peachtree Road','Piedmont Road','Roswell Road','West Paces Ferry Road',
  'Lenox Road','Sidney Marcus Boulevard'] as const;

type Part = typeof archive.roads[number];
const cuts: Record<string, number[]> = limits;

// Distances along the original centreline, before Midtown offsets the two
// directions. Omit the whole crossing between the first and last tread.
function approaches(part: Part): P2[][] {
  const points = part.points as P2[];
  const cut = cuts[part.id];
  if (!cut) return [points];
  const line = new Line(points);
  const ends: P2[][] = [];
  const [start, end] = cut;
  if (start > 0) {
    const p = line.at(start);
    ends.push([...points.filter((_,i)=>line.cum[i] < start), [p.x,p.z]]);
  }
  if (end < line.length) {
    const p = line.at(end);
    ends.push([[p.x,p.z], ...points.filter((_,i)=>line.cum[i] > end)]);
  }
  return ends;
}

export function groundCorridors(): ArterialCorridor[] {
  return corridors.map(id => {
    const runs: ArterialCorridor['runs'][number][] = [];
    for (const part of archive.roads) {
      if (part.grade !== 'ground' || !(part.name === id || part.name === id+' Northeast' ||
          part.name === id+' Northwest')) continue;
      const allow = part.direction;
      if (allow !== 'forward' && allow !== 'reverse' && allow !== 'both') throw Error('Unknown traffic direction');
      // These six corridors all report facility-2 totals. A separated
      // carriageway receives its half once, as does each two-way approach.
      if (part.facility !== 2 || !(part.aadt > 0)) throw Error('Recheck HPMS share for '+part.id);
      const half = part.aadt / 2;
      const aadt = { forward: allow === 'reverse' ? 0 : half, reverse: allow === 'forward' ? 0 : half };
      for (const pts of approaches(part)) {
        runs.push({ road:{id:part.id,cls:part.kind,name:part.name,pts,bridge:false,tunnel:false},
          from:pts[0].join(','),to:pts.at(-1)!.join(','),allow,aadt,lanes:{},speedMph:null,truckShare:.03 });
      }
    }
    return {id,runs};
  });
}

export function groundPlan(tier: Tier, source: Pick<StreetPlan,'revision'|'target'|'height'>) {
  const roads = groundCorridors();
  const courses = arterialTrafficRoutes(roads,streetBounds);
  // Cumulative slot rounding should carry between nearby movements,
  // not between arbitrary archive IDs. Deal by 800 m row and direction.
  const ordered = courses.map(course => {
    const { line } = course;
    const z = line.at(line.length / 2).z;
    const row = Math.floor((streetBounds.maxZ - z) / 800);
    const direction = Math.sign(line.pts.at(-1)![1] - line.pts[0][1]);
    return { course, row, direction, z };
  }).sort((a,b) => a.row - b.row || a.direction - b.direction || b.z - a.z);
  // The Midtown join is a later pass. Until then dissolve at the board
  // edge too, since the host clipping planes do not own these cars.
  for (const c of courses) if (!c.closed) c.fadeStartM = c.fadeEndM = Math.min(12,c.line.length/4);
  // Turns resolve the same directed road objects as the straight approaches.
  const through = ordered.map(c => c.course);
  const movements = tier === 'high'
    ? arterialTurns(through, roads, archive.signals.map(([,x,z]) => [x,z]))
    : through;
  // On divided roads a fixed five-metre offset can put a post directly
  // in a crossing lane. Fit once, before any cell publishes its heights.
  const masts = new Map<CourseSignal,P2>();
  for (const course of movements) for (const signal of course.signals ?? []) {
    const p = course.line.at(signal.s);
    search: for (const back of [0,3,6,9,12]) for (const side of [6,8,10,12]) {
      const x = p.x - p.dz*side - p.dx*back, z = p.z + p.dx*side - p.dz*back;
      if (movements.some(c => distToLine(c.line,x,z,4) < 4)) continue;
      masts.set(signal,[x,z]);
      break search;
    }
  }
  return streetPlan('midtown',tier,{...source,courses:movements,compactFleet:tier === 'high',
    mastAt:sig=>masts.get(sig) ?? null});
}
