import type { P2 } from '../vignette/geom';
import { roadWidth, type TerrainCity } from './transport-data';

type Road = TerrainCity['roads'][number];
const atGrade = (road: Road) => !road.bridge && !road.tunnel && road.cls !== 'motorway';

/** The south-band pack cuts its lines at the board edge. A square stroke cap on an oblique
 * road (such as MLK Drive) then leaves a wedge of bare ground. Supply the incoming tangent
 * of the matching downtown way for paint only. The sidewalk casing and centreline use it too. */
export function southSeamPaint(south: TerrainCity, north: Pick<TerrainCity, 'bounds' | 'roads' | 'ground'>) {
  const z = south.bounds.minZ;
  if (north.bounds.maxZ !== z) return { roads: south.roads, ground: south.ground };
  const crossings: { x: number; road: Road; dx: number; dz: number }[] = [];
  for (const road of north.roads) {
    if (!atGrade(road)) continue;
    for (let i = 1; i < road.pts.length; i++) {
      const p = road.pts[i - 1], q = road.pts[i];
      const [a, b] = p[1] < q[1] ? [p, q] : [q, p];
      if (a[1] >= z || b[1] < z) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const x = a[0] + dx * (z - a[1]) / dz;
      if (x >= north.bounds.minX && x <= north.bounds.maxX) crossings.push({ x, road, dx, dz });
    }
  }
  function continuation(road: Road, end: P2, next: P2): P2 | undefined {
    if (end[1] !== z || next[1] <= z) return;
    const dx = next[0] - end[0], dz = next[1] - z;
    const other = crossings.find(c =>
      Math.abs(c.x - end[0]) <= 0.03 && c.road.cls === road.cls &&
      (!c.road.name || !road.name || c.road.name === road.name) &&
      (c.dx * dx + c.dz * dz) >= 0.98 * Math.hypot(c.dx, c.dz) * Math.hypot(dx, dz));
    if (!other) return;
    // The cap must clear the edge in world z. A fixed distance along the line leaves
    // a notch on almost parallel crossings, even if it works for a perpendicular one.
    const t = (roadWidth(road) / 2 + 3) / other.dz;
    return [end[0] - other.dx * t, z - other.dz * t];
  }
  const roads = south.roads.map(road => {
    if (!atGrade(road) || road.pts.length < 2 || road.sub === 'crossing' || road.sub === 'crosswalk') return road;
    const pts = road.pts;
    const first = continuation(road, pts[0], pts[1]);
    const last = continuation(road, pts[pts.length - 1], pts[pts.length - 2]);
    return first || last ? { ...road, pts: [...(first ? [first] : []), ...pts, ...(last ? [last] : [])] } : road;
  });
  // The south packet has the Greenway's western lawn. The downtown extract also
  // has the separate meadow east of Martin Street, in full across the join.
  const isMeadow = (cover: NonNullable<TerrainCity['ground']>[number]) =>
    cover.name === 'Memorial Drive Greenway' && cover.kind === 'meadow';
  const meadow = north.ground?.find(isMeadow);
  const ground = meadow && !south.ground?.some(isMeadow) ? [...(south.ground ?? []), meadow] : south.ground;
  return { roads, ground };
}
