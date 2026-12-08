import landings from '../city/fixtures/midtown-connector/landings.json';
import crossings from '../city/fixtures/midtown-connector/crossings.json';
import approaches from '../city/fixtures/midtown-connector/approaches.json';
import profiles from '../city/fixtures/midtown-connector/decks.json';
import landbridges from '../city/fixtures/midtown-connector/landbridges.json';
import { FIFTH_LENGTH, deckAt, FIFTH_PARK, FIFTH_STRIPS, fifthOffset, fifthOutline, fifthPoint, fifthStation, parkEastEnd } from './fifth-street-ends';
import type { TerrainCity, TransportRun } from './transport-data';
import type { P2 } from '../vignette/geom';

const walkways = new Set(['footway', 'pedestrian', 'steps', 'path', 'cycleway']);
const endKey = (start: number[], end: number[]) => start.join(',') + '/' + end.join(',');
const landingByEnds = new Map(landings.map(p => [endKey(p.start,p.end),p]));
const surveyed = new Map(profiles.map(p => [endKey(p.start, p.end), p]));

const landbridgeByRoad = new Map(landbridges.map(p => [endKey(p.start, p.end), p]));
/** Fifth Street's park deck (Georgia Tech, 2007) as strips of one tread: the roadway, a brick curb
 * band and a walk each side, and a lawn deck each side. fifth-street-park.ts walls and plants it. */
function landBridgeRuns(land: (typeof landbridges)[number], road: Pick<TransportRun, 'cls' | 'name' | 'pts'> & { sub?: string | null }): TransportRun[] {
  return FIFTH_STRIPS.map(({ from, to, tread }) => {
    const mid = (from + to) / 2, first = parkEastEnd(to);
    // Both ends lap onto the land: a tread that only meets the ground leaves a seam that inks as dashes.
    const stations = [first - .3, ...land.pts.map(([x, z]) => fifthStation(x, z)).filter(s => s > first + .5 && s < FIFTH_LENGTH - .5), FIFTH_LENGTH + .3];
    const pts = stations.map(s => fifthPoint(s, mid));
    const street = mid === 0;
    return { cls: street ? road.cls : 'footway', name: street ? road.name : null, sub: street ? road.sub ?? undefined : undefined,
      kind: 'bridge', sourceAxis: street ? road.pts : pts, pts, deckNavd88M: stations.map(deckAt), tread,
      // The weights mark a deck cars ride; `held` keeps it at its measured height to both ends,
      // never riding up on the ground filled to meet it (fifth-street-ends.ts).
      deckWeight: stations.map(() => 1), held: true,
      // Parapets on the whole deck's outer edges only, none between its strips.
      parapetAt: (x, z) => { const t = fifthOffset(x, z); return t > FIFTH_PARK.north - .5 || t < FIFTH_PARK.south + .5; },
      // A few centimetres over its neighbours: abutting treads leave pinholes that ink as dots.
      crossSection: { width: to - from + .06, lanes: street ? 3 : 1, opposing: street ? 1 : 0 } };
  });
}

/** A polyline offset sideways (+ is left of travel). */
function offset(pts: P2[], by: number): P2[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1;
    return [p[0] - dz / n * by, p[1] + dx / n * by];
  });
}

const approachesByRoad = new Map<string, typeof approaches>();
for (const part of approaches) {
  const key = endKey(part.start, part.end);
  const parts = approachesByRoad.get(key) ?? [];
  parts.push(part);
  approachesByRoad.set(key, parts);
}

/** Use the measured carrying surface for pavement and the vehicles sampling it. */
export function midtownConnectorDecks(city: TerrainCity): TerrainCity {
  const transport = city.terrainTransport!;
  const roads: TransportRun[] = transport.roads.map(run => {
    if (run.kind !== 'bridge') return run;
    const key = endKey(run.pts[0], run.pts.at(-1)!);
    const landing = landingByEnds.get(key);
    if (landing) {
      // The mapped sidewalk on the east 17th approach follows the finished
      // bank. The two Peachtree walks sit on the depot model's 273 m deck.
      return { ...run, sourceAxis: run.pts, deckNavd88M: run.pts.map(() => 273),
        deckWeight: landing.bank ? run.pts.map(() => 0) : undefined };
    }
    const p = surveyed.get(key);
    return p ? { ...run, sourceAxis: run.pts, pts: p.pts as P2[], deckNavd88M: p.heights } : run;
  });
  for (const road of city.roads) {
    if (road.tunnel || road.pts.length < 2) continue;
    const land = landbridgeByRoad.get(endKey(road.pts[0], road.pts.at(-1)!));
    if (land) roads.unshift(...landBridgeRuns(land, road));
    for (const part of approachesByRoad.get(endKey(road.pts[0], road.pts.at(-1)!)) ?? []) {
      roads.unshift({ cls: road.cls, name: road.name, sub: road.sub ?? undefined, kind: 'bridge',
        sourceAxis: road.pts, pts: part.pts as P2[], deckNavd88M: part.heights, deckWeight: part.weights });
    }
  }
  for (const run of roads) {
    const name = run.name;
    // The inventory describes the carriageway, never a sidewalk sharing its name.
    if (run.sourceAxis && name && Object.hasOwn(crossings, name) && !walkways.has(run.cls)) {
      run.crossSection = crossings[name as keyof typeof crossings];
    }
  }
  return { ...city, terrainTransport: { ...transport, roads } };
}

/** The park deck's outline, to keep the canopy map's crowns off the freeway below. */
const landBridgeOutlines = [fifthOutline()];
function inside(x: number, z: number, ring: P2[]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}

/** A Midtown row's canopy without crowns under a land bridge: the canopy map measures height
 * from the bare earth, the freeway below, so deck plantings would stand on the freeway and grow
 * through the deck. */
export function withoutLandBridgeTrees<C extends { trees: number[][]; treeLowCount?: number }>(context: C): C {
  const keep = context.trees.map(([x, z]) => !landBridgeOutlines.some(ring => inside(x, z, ring)));
  if (keep.every(Boolean)) return context;
  const low = context.treeLowCount === undefined ? undefined : keep.slice(0, context.treeLowCount).filter(Boolean).length;
  return { ...context, trees: context.trees.filter((_, i) => keep[i]), treeLowCount: low };
}
