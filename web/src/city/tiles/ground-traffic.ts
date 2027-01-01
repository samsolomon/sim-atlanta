import { Line, type P2 } from '../../vignette/geom';
import type { TrafficCourse } from '../road-traffic';
import { SIGNAL_MAX_WAIT_S, withSignals, type CourseSignal } from '../traffic-signals';
import { distToLine } from '../line-distance';
import { arterialTrafficRoutes, type ArterialCorridor } from '../arterial-traffic-routes';
import { streetBounds, streetFade, streetPlan, type StreetPlan } from './street';
import type { Tier } from './selection';
import archive from './traffic-paths.json';
import limits from './traffic-limits.json';
import { lindberghBusRoads, lindberghRoadHeight } from './lindbergh-bus-roads';
import { lenoxBusRoad, lenoxInboundBusRoad } from './lenox-bus-roads';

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

// Contiguous ground runs in square-board/{r16,east-s1}/context.json.
// Follow the source points to the bridge abutment or the divided road's
// fork. Direction and inferred volume continue from the matching strip part.
const approachesSouth: Record<string,P2[]> = {
  '-64.18,-6500': [
    [-61.34,-6429.91],[-60.68,-6440.29],[-60.32,-6445.77],[-59.8,-6454.14],[-59.9,-6478.93],
    [-59.9,-6479.55],[-61.77,-6490.63],[-64.18,-6500],
  ],
  '2303.01,-6500': [
    [2381.91,-6167.1],[2384.39,-6182.11],[2373.86,-6213.47],[2368.51,-6229.4],[2366.26,-6233.34],
    [2356.75,-6249.98],[2356.22,-6250.89],[2346.71,-6267.31],[2333.36,-6287.86],[2324.3,-6304.53],
    [2317.44,-6321.4],[2315.14,-6326.82],[2310.81,-6340.07],[2307.46,-6351.82],[2305.87,-6358.68],
    [2302.61,-6375.05],[2301.62,-6382.71],[2300.89,-6386.01],[2300.57,-6387.45],[2298.87,-6396.94],
    [2299.46,-6426.05],[2299.4,-6430.79],[2299.83,-6438.64],[2300.6,-6460.21],[2300.5,-6468.25],
    [2301.03,-6475.01],[2302.43,-6492.64],[2303.01,-6500],
  ],
  '2292.83,-6500': [
    [2292.83,-6500],[2291.96,-6474.38],[2292.06,-6467.08],[2290.54,-6438.58],[2290.38,-6433.75],
    [2290.25,-6426.24],[2290.24,-6419.74],[2290.15,-6395.36],[2292.16,-6385.06],[2294.69,-6371.12],
    [2297.4,-6357.23],[2298.96,-6349.65],[2302.27,-6338.73],[2306.67,-6325.12],[2308.84,-6319.82],
    [2319.49,-6294.51],[2323.96,-6286.29],[2332.96,-6271.07],[2354.36,-6236.22],[2359.32,-6226.56],
    [2364.27,-6213.01],[2369.33,-6196.28],[2374.04,-6180.23],[2381.91,-6167.1],
  ],
};

export function groundCorridors(join = false): ArterialCorridor[] {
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
      const add = (id:string, pts:P2[]) => runs.push({
        road:{id,cls:part.kind,name:part.name,pts,bridge:false,tunnel:false},
        from:pts[0].join(','),to:pts.at(-1)!.join(','),allow,aadt,lanes:{},speedMph:null,truckShare:.03,
      });
      for (const pts of approaches(part)) {
        if (join) {
          const south = approachesSouth[pts[0].join(',')] ?? approachesSouth[pts.at(-1)!.join(',')];
          if (south) add('edge/'+part.id,south);
        }
        add(part.id,pts);
      }
    }
    return {id,runs};
  });
}

type Floor = { groundAt(x:number,z:number):number | null };

// Each axle and light samples its own side, even on an offset lane whose
// road ownership changes a few centimetres away from the drawn seam.
export function edgeHeights(strip: Pick<import('./street-height').StreetHeight,'revision'|'at'>,
    surface: (row:'r16'|'east-s1') => Floor | undefined) {
  let west: Floor | undefined, east: Floor | undefined, generation = 0;
  return {
    revision() {
      // A host or far replacement can leave the strip cells unchanged.
      const a = surface('r16'), b = surface('east-s1');
      if (west !== a || east !== b) { west = a; east = b; generation++; }
      return generation + strip.revision;
    },
    height(x:number,z:number) {
      if (z <= streetBounds.maxZ) return strip.at(x,z,'ground');
      return surface(x < 1800 ? 'r16' : 'east-s1')?.groundAt(x,z) ?? null;
    },
  };
}

// Mapped arms of one crossing on opposite carriageways. Keep the original
// stop geometry and share only the clock. Nearby staggered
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

export function groundPlan(tier: Tier, source: Pick<StreetPlan,'revision'|'target'|'height'>, crossBoard = false) {
  const join = tier === 'high' && crossBoard;
  const bounds = join ? {...streetBounds,maxZ:-5700} : undefined;
  const roads = groundCorridors(join);
  const courses = arterialTrafficRoutes(roads,bounds ?? streetBounds);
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
  // Keep the opening deal identical to the tested through fleet. These
  // directed approaches previously assigned 15% of demand to turns. Keep
  // that share offstage without building turn paths or independent queues.
  const through = ordered.map(c => c.course);
  const movements = tier === 'high'
    ? withSignals(through, archive.signals.map(([,x,z]) => [x,z]))
    : through;
  if (tier === 'high') {
    // Rounded lane starts distinguish opposite directions on the same road.
    const splitStarts = new Set([
      '2880,-7953', // Sidney Marcus
      '237,-7107','1865,-9996','1611,-9784','2324,-10516', // Peachtree
      '2285,-7074','825,-11164', // Piedmont
      '3060,-10185','1887,-10859','2603,-10852', // Lenox
      '-1000,-10179','823,-11184', // West Paces and Roswell
    ]);
    for (const c of movements) {
      const [x,z]=c.line.pts[0];
      if (splitStarts.has(Math.round(x)+','+Math.round(z))) c.dailyFlow *= .85;
    }
    dividedJunctions(movements);
  }
  // Queue Roswell farther up its own approach, clear of Peachtree.
  for (const course of movements) {
    if (course.roads[0].name !== 'Roswell Road') continue;
    for (const signal of course.signals ?? []) if (signal.key === '1082,-9509') {
      signal.s -= 14;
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
  const kerbs = paintedKerbs();
  const masts = new Map<CourseSignal,P2>();
  for (const course of movements) for (const signal of course.signals ?? []) {
    const p = course.line.at(signal.s);
    const kerb = kerbs[p.x.toFixed(2)+','+p.z.toFixed(2)];
    if (kerb) {
      masts.set(signal,kerb);
      continue;
    }
    search: for (const back of [0,3,6,9,12]) for (const side of [6,8,10,12]) {
      const x = p.x - p.dz*side - p.dx*back, z = p.z + p.dx*side - p.dz*back;
      if (movements.some(c => distToLine(c.line,x,z,4) < 4)) continue;
      masts.set(signal,[x,z]);
      break search;
    }
  }
  return streetPlan('midtown',tier,{...source,bounds,courses:movements,compactFleet:tier === 'high',
    // With 24 slots rounding skips Sidney Marcus. Borrow a second car
    // from a multi-car street without changing the reported flow.
    reserveMovement: tier === 'low' ? c => !!c.roads[0].name?.startsWith('Sidney Marcus Boulevard') : undefined,
    mastAt:sig=>masts.get(sig) ?? null,
    // Keep the original host trips and their timing. Hand over at the
    // bridge, before collision checks, even on a trip with a turn.
    hostFade: join ? (road,x,z,half) => {
      if (road.name !== 'Peachtree Road Northeast') return 1;
      const host = Math.max(0, Math.min(1,(z + 6429.91 - half)/12));
      if (host === 1) return 1;
      // R16 can remain visible after strip passengers have faded out.
      // Transfer only the fraction the replacement fleet can still draw.
      const focus = source.target();
      const replacement = streetFade('high',Math.hypot(x-focus.x,z-focus.z),false);
      return 1 - replacement * (1-host);
    } : undefined,
  });
}

// The scenery generator clusters a few wide junctions at different centres.
// These six aliases are the only non-identical matches on the pinned map.
export function controlledSpots(courses: readonly TrafficCourse[]) {
  const heads = new Map<string,{ heading: number; key: string; axis: 0 | 1; protected: boolean }[]>();
  for (const c of courses) for (const { key, axis, s, clock } of c.signals ?? []) {
    const p = c.line.at(s);
    // The lantern faces back towards the driver. Use the same +z reference
    // as strip_street_spots.py and the traffic mast's rotation.
    const heading = (Math.atan2(-p.dx,-p.dz) * 180 / Math.PI + 360) % 360;
    const group = heads.get(key) ?? [];
    group.push({heading,key,axis,protected:!!clock});
    heads.set(key,group);
  }
  for (const [key,spot] of [
    ['2737,-10723','2735,-10741'], ['2077,-9456','2085,-9451'],
    ['2143,-9315','2159,-9304'], ['2180,-8635','2179,-8618'],
    ['1720,-10659','1732,-10674'], ['2424,-10978','2428,-10981'],
  ]) {
    const group = heads.get(key);
    if (group) heads.set(spot,group);
  }
  return heads;
}

// Stop coordinate to mast position in metres. Only exceptions to the path
// search above, checked against the pinned road paint including side streets.
// Keep this inside the camera-only module, out of the normal street lighting.
function paintedKerbs(): Record<string,P2> {
  return {
    '1073.51,-9509.39': [1067.91, -9504.85],
    '1086.09,-9515.93': [1079.81, -9522.38],
    '1090.19,-9519.91': [1081.81, -9528.51],
    '1129.99,-10820.05': [1124.12, -10817.7],
    '1143.54,-10810.65': [1149.37, -10813.11],
    '1604.72,-10531.26': [1598.58, -10534.63],
    '1607.60,-10536.52': [1601.46, -10539.88],
    '1616.59,-10517.91': [1626.49, -10519.33],
    '1710.60,-10677.54': [1706.46, -10686.48],
    '1714.57,-10652.83': [1719.86, -10648.25],
    '1733.68,-10703.93': [1728.38, -10708.5],
    '1738.03,-10679.00': [1743.33, -10674.43],
    '1757.96,-9898.81': [1763.23, -9892.79],
    '1764.16,-9917.27': [1759.39, -9923.7],
    '1860.75,-9971.25': [1863.75, -9963.57],
    '1863.91,-9994.46': [1850.56, -9995.78],
    '1867.35,-9975.94': [1863.84, -9963.63],
    '1873.89,-9981.23': [1887.28, -9980.39],
    '1881.90,-9969.38': [1888.41, -9971.95],
    '2056.50,-9521.02': [2050.05, -9518.32],
    '2072.16,-9510.22': [2078.62, -9512.92],
    '2079.64,-9465.74': [2073.19, -9463.02],
    '2103.69,-9434.75': [2110.14, -9437.46],
    '2139.46,-9322.61': [2132.99, -9319.94],
    '2154.73,-10262.87': [2162.5, -10260.98],
    '2164.97,-9288.12': [2171.59, -9290.4],
    '2167.61,-9246.14': [2160.79, -9244.54],
    '2172.70,-8608.11': [2165.71, -8608.34],
    '2173.55,-8643.60': [2166.55, -8643.55],
    '2180.72,-9232.81': [2188.0, -9233.02],
    '2185.02,-8592.19': [2192.02, -8592.25],
    '2185.83,-8627.49': [2192.83, -8627.26],
    '2220.64,-7430.47': [2213.66, -7430.94],
    '2227.10,-7518.13': [2211.86, -7527.48],
    '2227.22,-7414.19': [2234.22, -7414.11],
    '2234.53,-7501.38': [2241.49, -7500.7],
    '2241.79,-8241.12': [2235.0, -8239.39],
    '2243.60,-7757.92': [2229.85, -7762.71],
    '2252.30,-7741.55': [2259.3, -7741.34],
    '2254.65,-8005.16': [2247.7, -8005.96],
    '2256.19,-8227.86': [2263.09, -8229.07],
    '2263.88,-7988.11': [2270.85, -7987.46],
    '2272.31,-7999.02': [2272.12, -8006.3],
    '2272.37,-7101.08': [2265.44, -7100.09],
    '2278.04,-8000.82': [2275.94, -8007.5],
    '2282.88,-7086.46': [2289.8, -7087.51],
    '2303.47,-6896.86': [2296.53, -6895.93],
    '2314.43,-6881.91': [2321.41, -6882.46],
    '2332.12,-10523.59': [2337.3, -10517.49],
    '2335.95,-10544.80': [2331.1, -10551.16],
    '2398.48,-8006.27': [2398.42, -8013.27],
    '2414.79,-10972.46': [2409.39, -10966.46],
    '2447.66,-10988.76': [2449.55, -10995.5],
    '2449.43,-10562.46': [2448.21, -10554.55],
    '2466.82,-10575.55': [2467.23, -10583.54],
    '2610.03,-10607.48': [2611.99, -10599.47],
    '2619.98,-10624.46': [2616.09, -10631.45],
    '2688.43,-8000.96': [2688.78, -8007.96],
    '2710.36,-10754.53': [2705.48, -10749.51],
    '2728.03,-10720.49': [2734.51, -10715.81],
    '2763.28,-10789.39': [2756.99, -10794.33],
    '2851.92,-10549.25': [2844.76, -10550.12],
    '3244.01,-7830.89': [3247.03, -7838.3],
    '3286.35,-7806.84': [3292.48, -7818.3],
    '823.61,-11173.30': [811.62, -11172.77],
    '919.95,-11059.49': [914.12, -11057.04],
    '940.40,-9257.68': [932.46, -9258.68],
    '991.96,-9366.22': [999.82, -9364.77],
  };
}

export function busStreetHeight(ground: (x: number, z: number) => number | null,
    x: number, z: number, stationDrawn: boolean) {
  const terrain = ground(x, z);
  if (terrain === null || !stationDrawn) return terrain;
  return Math.max(terrain, lindberghRoadHeight(x, z) ?? terrain);
}

export const busStreetBounds = {
  ...streetBounds,
  seamZ: streetBounds.maxZ,
  maxZ: Math.max(...Object.values(approachesSouth).flatMap(points => points.map(([, z]) => z))),
};

/** Reuse the audited at-grade street centre lines and their Midtown joins.
 * Elevated and covered intervals need their own drawn tread before buses use them. */
export function stripBusRoads(): import('../buses').BusRun[] {
  const runs: import('../buses').BusRun[] = [
    ...lindberghBusRoads,
    lenoxBusRoad, lenoxInboundBusRoad,
    // The strip paints these at-grade Overture ways, but the HPMS traffic archive omits them.
    // East Paces Ferry Road NE, b8144f1b-5b10-43a9-8a12-ff99a8e8ac9d.
    { kind: 'ground', cls: 'tertiary', name: 'East Paces Ferry Road Northeast', timetableFromSegment: 20, pts: [
      [2760.45, -10031.75], [2760.97, -10022.59], [2762.02, -10004.08], [2763.41, -9979.76],
      [2765.77, -9960.52], [2770.82, -9949.05], [2774.61, -9945.81], [2783.96, -9942.3],
      [2797.31, -9941.4], [2806.55, -9944.73], [2816.82, -9953.63], [2859.93, -10012.37],
      [2909.78, -10079.37], [2932.62, -10110.55], [2947.68, -10125.54], [2951.81, -10129.65],
      [2972.7, -10147.81], [2990.94, -10160.54], [3011.32, -10172.25], [3037.86, -10185.55],
      [3053.01, -10193.14],
      // eb07e132-2cb9-4272-a233-7181112e4836, toward the station access exit.
      [3063.4, -10198.95], [3099.51, -10219.01], [3134.37, -10238.4], [3160.07, -10254.74],
      [3177.12, -10267.02], [3185.59, -10273.09],
      // 107af614-cfa7-4ea8-9689-c4684652d7b7, east of the station access.
      [3190.69, -10276.45], [3206.03, -10286.75], [3238.46, -10307.86],
      [3248.82, -10314.52], [3256.47, -10319.45], [3296.16, -10344.98],
      [3334.64, -10369.74], [3341.62, -10374.23], [3373.76, -10394.92],
      // 736ea233-d326-470c-8c38-dad93ff9a336, to the strip edge.
      [3448.33, -10443.44], [3459.68, -10450.83], [3482.19, -10464.3],
      [3488.15, -10468.26], [3496.31, -10474.32],
    ] },
    // Peachtree Road NE, southwestbound one-way link 50625efd-d987-4394-878a-9f2f35737bfb.
    { kind: 'ground', cls: 'trunk', name: 'Peachtree Road Northeast', direction: 1,
      pts: [[1953.4, -10053.88], [1878.57, -10004.79], [1865.4, -9996.15]] },
  ];
  for (const part of archive.roads) {
    if (part.grade !== 'ground') continue;
    for (const pts of approaches(part)) {
      if (pts.length < 2) continue;
      const direction = part.direction === 'both' ? undefined : part.direction === 'forward' ? 1 : -1;
      runs.push({ kind: 'ground', cls: part.kind, name: part.name, pts, direction });
      const south = approachesSouth[pts[0].join(',')] ?? approachesSouth[pts.at(-1)!.join(',')];
      if (south) {
        const sameOrder = pts.at(-1)!.join(',') === south[0].join(',');
        const points = sameOrder || pts[0].join(',') === south.at(-1)!.join(',') ? south : [...south].reverse();
        runs.push({ kind: 'ground', cls: part.kind, name: part.name, pts: points, direction });
      }
    }
  }
  return runs;
}
