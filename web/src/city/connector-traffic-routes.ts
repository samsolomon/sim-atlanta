import { runSync, type Build } from '../core/slice';
import { Line, type P2 } from '../vignette/geom';
import type { VRoad } from '../vignette/world';
import {
  laneKey,
  mix,
  ribbons,
  stripePoint,
  successors,
  type LaneEnd,
} from '../terrain/connector-corridor';
import { midtownThroughLane, trafficLaneFraction } from '../terrain/midtown-connector-lanes';
import type { ConnectorDirection } from '../terrain/connector-lanes';
import type { TerrainCity } from '../terrain/transport-data';

type Box = TerrainCity['bounds'];
export interface TrafficLane {
  line: Line;
  roads: VRoad[];
  direction: ConnectorDirection;
  crossing: boolean;
  lane: number;
  share: number;
  fadeStartM: number;
  fadeEndM: number;
}

interface Piece extends LaneEnd {
  pts: P2[];
  owner: VRoad;
  next: Piece[];
  incoming: number;
  startsWay: boolean;
  endsWay: boolean;
  exitLane: number;
}
const distance = (a: P2, b: P2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function inside(p: P2, b: Box) {
  return p[0] >= b.minX && p[0] <= b.maxX && p[1] >= b.minZ && p[1] <= b.maxZ;
}

/** Cut each lane, including its outside offsets, at the union of mounted boards.
 * Splitting at *all* boundaries also handles a lane leaving and re-entering an L. */
function clipped(points: P2[], boxes: Box[]) {
  // Neighbouring boards share edges: each coordinate cuts once.
  const edges = ([0, 1] as const).map(axis => [...new Set(boxes.flatMap(b => axis ? [b.minZ, b.maxZ] : [b.minX, b.maxX]))]);
  const pieces: P2[][] = [];
  let part: P2[] | undefined;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      cuts = [0, 1];
    for (let axis = 0; axis < 2; axis++)
      for (const edge of edges[axis]) {
        const t = (edge - a[axis]) / (b[axis] - a[axis]);
        if (t > 0 && t < 1) cuts.push(t);
      }
    cuts.sort((x, y) => x - y);
    for (let j = 1; j < cuts.length; j++) {
      const t = cuts[j - 1],
        u = cuts[j];
      if (u - t < 1e-9) continue;
      if (!boxes.some((box) => inside(mix(a, b, (t + u) / 2), box))) {
        part = undefined;
        continue;
      }
      if (!part) {
        part = [mix(a, b, t)];
        pieces.push(part);
      }
      const end = mix(a, b, u);
      if (distance(part.at(-1)!, end) > 0.00001) part.push(end);
    }
  }
  return pieces.filter((p) => p.length > 1);
}

export function connectorTrafficRoutes(city: TerrainCity, neighbors: TerrainCity[] = []): TrafficLane[] {
  return runSync(connectorTrafficRouteSteps(city, neighbors));
}

/** The same, yielding after each ribbon and each route's start, for City to spread over frames. */
export function* connectorTrafficRouteSteps(city: TerrainCity, neighbors: TerrainCity[] = []): Build<TrafficLane[]> {
  const boxes = [city, ...neighbors].map((c) => c.bounds);
  const pieces: Piece[] = [],
    starts = new Map<string, Piece>();
  for (const ribbon of ribbons) {
    // The static OSM way supplies one unambiguous surface classification per
    // owner. A mixed Overture centreline can cover both a tunnel and an open cut.
    const owner: VRoad = {
      cls: 'motorway',
      name: ribbon.link ? null : 'Downtown Connector',
      sub: ribbon.link ? 'link' : null,
      bridge: ribbon.kind === 'bridge',
      tunnel: ribbon.kind === 'tunnel',
      pts: ribbon.pts,
    };
    for (let lane = 0; lane < ribbon.lanes; lane++) {
      if (lane) yield 'connector lane';
      const exitLane = midtownThroughLane(ribbon, lane);
      // Through a lane taper traffic keeps its own lane: the section before widening.
      const points = ribbon.rows.map(row =>
        stripePoint(row.lanes ? { ...row, ...row.lanes } : row, trafficLaneFraction(lane, exitLane, ribbon.lanes, row.s)));
      for (const pts of clipped(points, boxes)) {
        const p: Piece = {
          ribbon,
          lane,
          pts,
          owner,
          exitLane,
          next: [],
          incoming: 0,
          startsWay: distance(pts[0], points[0]) < 0.001,
          endsWay: distance(pts.at(-1)!, points.at(-1)!) < 0.001,
        };
        pieces.push(p);
        if (p.startsWay) starts.set(laneKey(p), p);
      }
      yield 'connector ribbon';
    }
  }
  // A branch taper (connector-corridor taperBranch) widens the single carriageway beside the
  // ramp: the ramp's lane ends in the added space, outside the lane it joins. Its traffic drives
  // that space and eases into the lane over the taper, on a variant of the lane fed only by it.
  const variants = new Map<Piece, Piece | undefined>();
  function widened(q: Piece) {
    if (variants.has(q)) return variants.get(q);
    const r = q.ribbon;
    const pts = r.rows.map(row => {
      const p = stripePoint(row.lanes ? { ...row, ...row.lanes } : row, trafficLaneFraction(q.lane, q.exitLane, r.lanes, row.s));
      const side = !row.lanes ? undefined : row.added?.outer !== undefined ? 'outer' : row.added?.inner !== undefined ? 'inner' : undefined;
      return side ? [p[0] + row[side][0] - row.lanes![side][0], p[1] + row[side][1] - row.lanes![side][1]] as P2 : p;
    });
    const piece = clipped(pts, boxes)[0];
    const v: Piece | undefined = piece && distance(piece[0], pts[0]) < 0.001
      ? { ...q, pts: piece, next: [], incoming: 0, endsWay: distance(piece.at(-1)!, pts.at(-1)!) < 0.001 }
      : undefined;
    variants.set(q, v);
    return v;
  }
  let joined = 0;
  for (const p of pieces) {
    if (++joined % 32 === 0) yield 'connector joins';
    if (!p.endsWay) continue;
    for (const next of successors.get(laneKey({ ribbon: p.ribbon, lane: p.exitLane })) ?? []) {
      let q = starts.get(laneKey(next));
      if (q && distance(q.pts[0], p.pts.at(-1)!) > 0.05) {
        const v = widened(q);
        // Within half a metre (a link's lanes are its section shared out, not 3.55 m each) the
        // variant starts on the ramp's own end.
        if (v && distance(v.pts[0], p.pts.at(-1)!) <= 0.5) v.pts[0] = p.pts.at(-1)!;
        q = v && distance(v.pts[0], p.pts.at(-1)!) <= 0.05 ? v : undefined;
      }
      if (!q) continue;
      p.next.push(q);
      q.incoming++;
    }
  }
  // A variant rejoins its lane's own successors where it ends.
  for (const [base, v] of variants) if (v && v.endsWay) for (const n of base.next) { v.next.push(n); n.incoming++; }

  const result: TrafficLane[] = [];
  function finish(chain: Piece[], share: number) {
    const points = [chain[0].pts[0]],
      roads: VRoad[] = [];
    for (const p of chain)
      for (const pt of p.pts.slice(1)) {
        if (distance(points.at(-1)!, pt) < 0.00001) continue;
        roads.push(p.owner);
        points.push(pt);
      }
    const line = new Line(points);
    if (line.length < 12) return;
    const crossing = chain.find((p) => p.ribbon.id === 119686423 || p.ribbon.id === 316454382);
    const main = crossing ?? chain.find((p) => !p.ribbon.link) ?? chain[0];
    // Wheelbase samples stop before an exposed board edge, including at the
    // concave corner. Dissolve over the final car lengths before that cutoff.
    result.push({
      line,
      roads,
      crossing: !!crossing,
      direction: main.ribbon.direction,
      lane: main.lane,
      share,
      fadeStartM: 18,
      fadeEndM: 18,
    });
  }
  function* travel(chain: Piece[], share: number): Build<void> {
    const next = chain.at(-1)!.next.filter((p) => !chain.includes(p));
    if (!next.length) {
      finish(chain, share);
      yield 'connector route';
      return;
    }
    for (const p of next) yield* travel([...chain, p], share / next.length);
  }
  yield 'connector joins';
  for (const p of pieces) if (!p.incoming) {
    yield* travel([p], 1 / Math.max(6, p.ribbon.lanes));
  }
  for (const dir of ['northbound', 'southbound'] as const) {
    const crossing = result.filter((r) => r.crossing && r.direction === dir);
    const total = crossing.reduce((sum, r) => sum + r.share, 0);
    for (const r of crossing) r.share /= total;
  }
  return result;
}
