import { Line, type P2 } from '../../vignette/geom';
import type { TrafficCourse } from '../road-traffic';
import { SIGNAL_MAX_WAIT_S, type CourseSignal } from '../traffic-signals';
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

// Mapped arms of one crossing on opposite carriageways. Keep the original
// stop geometry, including turns, and share only the clock. Nearby staggered
// side streets (e.g. Darlington and East Wesley) remain independent.
function dividedJunctions(courses: TrafficCourse[]) {
  const clocks = new Map([
    ['2101,-9442','2077,-9456'],     // Piedmont at East Paces Ferry
    ['2168,-9298','2143,-9315'],     // Piedmont at Peachtree Drive
    ['2440,-10991','2424,-10978'],   // Lenox at Phipps Boulevard
    ['2716,-10749','2737,-10723'],   // Lenox across divided Peachtree
    ['2748,-10767','2737,-10723'],   // Peachtree across divided Lenox
  ]);
  for (const course of courses) {
    const turn = course.turnSignal;
    if (turn) turn.key = clocks.get(turn.key) ?? turn.key;
    // A through movement may meet both signal clusters. Stop only on
    // entry, never twice in the same intersection.
    const seen = new Set<string>();
    course.signals = course.signals?.filter(signal => {
      if (signal.key === '2748,-10767') signal.axis = 1;
      signal.key = clocks.get(signal.key) ?? signal.key;
      if (seen.has(signal.key)) {
        // Keep the original repeat period and seeded deal. A duplicate
        // stop's queue allowance now passes entirely offstage.
        course.offstageM = (course.offstageM ?? 0) + course.speedMps * (SIGNAL_MAX_WAIT_S + 30);
        return false;
      }
      seen.add(signal.key);
      return true;
    });
  }
}

// At a fork the generic join averages a two-way offset (2 m) and a
// one-way offset (0 m). Keep the full two-way spacing at that shared
// vertex, then taper along the separate carriageways instead.
function separateApproaches(courses: TrafficCourse[], roads: ArterialCorridor[]) {
  // Opposing 2.70 m box trucks swing their rear corners inward at
  // these three bends. Allow an extra 40 cm on each side of the fork.
  const wide = new Set(['991.09,-9374.71','1872.16,-9979.36','823.46,-11251.59']);
  const split = new Set<string>();
  for (const { id,runs } of roads) {
    const both = new Set(runs.filter(r=>r.allow==='both').flatMap(r=>[r.from,r.to]));
    for (const r of runs) if (r.allow!=='both') {
      for (const p of [r.road.pts[0], r.road.pts.at(-1)!]) {
        if (both.has(p.join(','))) split.add(id+'/'+p);
      }
    }
  }
  for (const c of courses) {
    const pts = c.line.pts.map(([x,z],i):P2=>{
      const road = c.roads[Math.min(i,c.roads.length-1)];
      const id = road.name?.replace(/ (Northeast|Northwest)$/,'');
      for (const p of [road.pts[0],road.pts.at(-1)!]) {
        if (!split.has(id+'/'+p)) continue;
        const dx=x-p[0], dz=z-p[1], r=Math.hypot(dx,dz);
        if (Math.abs(r-1)<.001) {
          const shift = wide.has(p.join(',')) ? 1.4 : 1;
          return [x+shift*dx,z+shift*dz];
        }
        if (r<.001 && (i===0 || i===c.line.pts.length-1)) {
          const v=c.line.at(c.line.cum[i]);
          return [x-2*v.dz,z+2*v.dx];
        }
      }
      return [x,z];
    });
    const lane = new Line(pts);
    // Preserve the repeat period used for demand and slot phase.
    c.offstageM = (c.offstageM ?? 0) + (c.line.length - lane.length);
    c.line = lane;
  }
}

export function groundPlan(tier: Tier, source: Pick<StreetPlan,'revision'|'target'|'height'>) {
  const roads = groundCorridors();
  const courses = arterialTrafficRoutes(roads,streetBounds);
  if (tier === 'high') separateApproaches(courses,roads);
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
  if (tier === 'high') dividedJunctions(movements);
  // The southbound Roswell and Peachtree arms share a green and converge
  // near West Paces. Queue Roswell farther up its own approach so the
  // Peachtree queue clears the fork before Roswell reaches it.
  for (const course of movements) {
    if (course.roads[0].name !== 'Roswell Road') continue;
    for (const signal of course.signals ?? []) if (signal.key === '1082,-9509') {
      signal.s -= 14;
      if (course.turnSignal?.key === signal.key) course.turnSignal.s = signal.s;
    }
  }
  for (const course of movements) for (const signal of course.signals ?? []) {
    if (signal.key !== '1082,-9509') continue;
    // A common 84 s clock, four seconds of amber and five of all-red.
    // Each incoming arm gets a protected release. The two southbound
    // streams converge even when neither car turns.
    const p=course.line.at(signal.s);
    // Anchor the original Roswell queue departure, then rotate through
    // West Paces, northbound Peachtree and southbound Peachtree.
    const arm = signal.axis===1 ? 1 : course.roads[0].name==='Roswell Road' ? 0 : p.dz<0 ? 2 : 3;
    const start = 52 + 21*arm;
    const local=(t:number)=>((t-start)%84+84)%84;
    signal.clock={
      phase(t) { const u=local(t); return u<12?'green':u<16?'amber':'red'; },
      next(t) { const u=local(t); return u<12?t:t+84-u; },
    };
  }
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
