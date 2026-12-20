import { gulchSections, gulchJunctions } from '../terrain/gulch-sections';
import type { P2 } from '../vignette/geom';
import type { VRoad } from '../vignette/world';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { alongOn, joinedWith, matchRibbon, ribbons, sectionAt, type Ribbon } from '../terrain/connector-corridor';

function nearest(p: P2, pts: P2[]) {
  let best = Infinity, x = 0, z = 0, ux = 0, uz = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax,az] = pts[i-1], dx = pts[i][0]-ax, dz = pts[i][1]-az;
    const length = Math.hypot(dx,dz);
    if (!length) continue;
    const t = Math.max(0,Math.min(1,((p[0]-ax)*dx+(p[1]-az)*dz)/(length*length)));
    const px = ax+t*dx, pz = az+t*dz, distance = Math.hypot(p[0]-px,p[1]-pz);
    if (distance < best) { best = distance; x = px; z = pz; ux = dx/length; uz = dz/length; }
  }
  return { distance: best, x, z, ux, uz };
}

function sharesAxis(axis: P2[], road: P2[]) {
  if (axis === road) return true;
  // Clipping at a row edge or an internal ramp junction can shorten either
  // polyline. A shared directed segment distinguishes two arms of a fork.
  function overlaps(a: P2[], b: P2[]) {
    return a.some((p, i) => {
      if (!i) return false;
      const q = a[i-1], dx = p[0]-q[0], dz = p[1]-q[1];
      const near = nearest([(p[0]+q[0])/2, (p[1]+q[1])/2], b);
      return near.distance < .03 && near.ux * dx + near.uz * dz > .998 * Math.hypot(dx, dz);
    });
  }
  return overlaps(axis, road) || overlaps(road, axis);
}

// Only these directed ground intervals continue on a fitted deck.
// On a mixed bridge/tunnel way every other ground part must stay at grade.
const landings = [gulchSections.centennialSouth, gulchSections.mlkWest, gulchSections.mitchellEast, gulchSections.turnerNorth]
  .map(({cls, via, to}) => ({cls, start: via, end: typeof to === 'string' ? gulchJunctions[to].at : to}));
const approach = gulchSections.mitchellRail;
landings.push({cls: approach.cls, start: approach.from, end: approach.via});
for (const section of [gulchSections.mlkEast, gulchSections.turnerSouth]) {
  const start = typeof section.from === 'string' ? gulchJunctions[section.from].at : section.from;
  landings.push({cls: section.cls, start, end: section.via});
}
function onLanding(part: TransportRun) {
  const a = part.pts[0], b = part.pts.at(-1)!;
  return landings.some(({cls, start, end}) => part.cls === cls && a[0] === start[0] &&
    a[1] === start[1] && b[0] === end[0] && b[1] === end[1]);
}

/** Resolve only the visible intervals of the car's own road, including mixed
 * ground/tunnel ways. Bridge heights are supplied by the renderer that drew the
 * deck. An overhead cross street or adjacent ramp cannot elevate the car.
 */
export function cityRoadHeight(city: TerrainCity, groundAt: (x: number, z: number, road?: VRoad) => number | null,
  deckAt?: (x: number, z: number, part: TransportRun) => number | null, eastCut = false) {
  const parts = city.terrainTransport?.roads ?? [];
  // Mitchell and Elliott meet on the new approach before the bridge tag.
  // The two ground ways alone share its tread up to the fitted toes.
  const [mx,mz] = gulchSections.mitchellRail.from;
  const mitchell = parts.find(p => p.cls === 'secondary' && p.pts[0][0] === mx && p.pts[0][1] === mz && onLanding(p));
  // These three source ways extend beyond the fitted rows. Limit the
  // override to each way's own treads. Wall has only sidewalk run keys.
  const cutOwners = eastCut ? new Map<VRoad, TransportRun>() : undefined;
  if (cutOwners) {
    for (const [x0,z0,x1,z1,x2,z2] of [
      [196.17,68.38,63.76,266.46,169.33,108.06],
      [161.23,344.75,298.3,149.74,243.78,213.55],
      [196.17,68.38,298.3,149.74,197.22,79.52],
    ]) {
      const source = city.roads.find(r => r.pts[0][0] === x0 && r.pts[0][1] === z0 &&
        r.pts.at(-1)![0] === x1 && r.pts.at(-1)![1] === z1 && !r.tunnel);
      const part = parts.find(r => r.kind === 'bridge' && r.pts[0][0] === x2 && r.pts[0][1] === z2);
      if (source && part) cutOwners.set(source, part);
    }
  }
  const approachClasses = new Set(parts.filter(part => part.deckWeight).map(part => part.cls));
  const cache = new WeakMap<VRoad, TransportRun[]>();
  // A ramp leaving a gore starts at no width on its ribbon (the MLK SB fork at
  // (561.1, 584.44)), so its first metres are pavement drawn by the deck it splits
  // from. Near a shared end vertex, ride that deck. A deck overhead never shares
  // an end vertex with the car's own piece.
  const noseTread = (x: number, z: number, part: TransportRun) => {
    for (const nose of [part.pts[0], part.pts.at(-1)!]) {
      if (Math.hypot(x - nose[0], z - nose[1]) > 10) continue;
      for (const other of parts) {
        if (other === part || other.kind !== 'bridge') continue;
        if (![other.pts[0], other.pts.at(-1)!].some(q => q[0] === nose[0] && q[1] === nose[1])) continue;
        const tread = deckAt?.(x, z, other);
        if (tread != null) return tread;
      }
    }
    return null;
  };
  // One surface owner (road kit, part 1): a deck's option lane under its sibling until the gore
  // opens is the sibling's tread, so the deck's own tread stops at the sibling's edge. A car in
  // that covered part rides the sibling's deck.
  const ribbonOf = new WeakMap<TransportRun, Ribbon | null>();
  const ribbon = (part: TransportRun) => {
    if (!ribbonOf.has(part)) ribbonOf.set(part, part.cls === 'motorway' && part.pts.length > 1 ? matchRibbon(part.pts[0], part.pts[1], part.sub === 'link') ?? null : null);
    return ribbonOf.get(part)!;
  };
  // Only ribbons with a covered row can have one (a cheap test before the lookup, per car).
  const covering = new Set(ribbons.filter(r => r.rows.some(row => row.covered)));
  // The owner and the pieces that continue it through plain chain nodes: the shared lane can run
  // past the owner's end onto its continuation.
  const chainOf = new Map<Ribbon, Ribbon[]>();
  const chain = (first: Ribbon) => {
    let out = chainOf.get(first);
    if (out) return out;
    out = [first];
    const key = (p: P2) => p.join(',');
    for (const forward of [true, false]) {
      let at = first;
      for (let hop = 0; hop < 3; hop++) {
        const node = key(forward ? at.pts.at(-1)! : at.pts[0]);
        const next = ribbons.filter(r => key(forward ? r.pts[0] : r.pts.at(-1)!) === node);
        const back = ribbons.filter(r => key(forward ? r.pts.at(-1)! : r.pts[0]) === node);
        if (next.length !== 1 || back.length !== 1 || out.includes(next[0])) break;
        out.push(at = next[0]);
      }
    }
    chainOf.set(first, out);
    return out;
  };
  const ownerTread = (x: number, z: number, part: TransportRun) => {
    const own = ribbon(part);
    if (!own || !covering.has(own)) return null;
    const s = alongOn(own, [x, z]).s, row = sectionAt(own, s);
    for (const side of ['inner', 'outer'] as const) {
      const sibling = row.covered?.[side] ? joinedWith(own, s, side) : undefined;
      if (!sibling) continue;
      const owners = chain(sibling);
      for (const other of parts) {
        if (other === part || other.kind !== 'bridge' || !owners.includes(ribbon(other)!)) continue;
        const tread = deckAt?.(x, z, other);
        if (tread != null) return tread;
      }
    }
    return null;
  };
  // A ramp deck covered from its start by the street deck beside it (TransportRun.coveredBeyond)
  // draws no tread where covered: a car there rides that deck, which starts at the same node.
  const coverTread = (x: number, z: number, part: TransportRun) => {
    if (!part.coveredBeyond) return null;
    for (const other of parts) {
      if (other === part || other.kind !== 'bridge' || other.pts[0][0] !== part.pts[0][0] || other.pts[0][1] !== part.pts[0][1]) continue;
      const tread = deckAt?.(x, z, other);
      if (tread != null) return tread;
    }
    return null;
  };
  return (x: number, z: number, road: VRoad) => {
    if (cutOwners && x > 120 && x < 325 && z > 40 && z < 235) {
      const owner = cutOwners.get(road);
      if (owner) {
        const y = deckAt?.(x,z,owner);
        if (y != null) return y;
      }
    }
    const ground = !road.bridge && !road.tunnel;
    if (ground && mitchell && x >= -632 && x <= -580 && z >= 5 && z <= 55) {
      const [ax,az] = road.pts[0], [bx,bz] = road.pts.at(-1)!;
      if ((ax === -629.79 && az === 14.82 && bx === mx && bz === mz) ||
          (ax === mx && az === mz && bx === -594.89 && bz === 173.32)) {
        return deckAt?.(x,z,mitchell) ?? groundAt(x,z,road);
      }
    }
    // The directed OSM lane owner can be tagged ground even where the Sweet
    // Auburn lidar measured a deck. Test its scoped intervals there too.
    if (ground && road.cls !== 'motorway' && !approachClasses.has(road.cls)) return groundAt(x,z,road);
    let candidates = cache.get(road);
    if (!candidates) {
      candidates = parts.filter(part => part.cls === road.cls && (part.sub ?? null) === (road.sub ?? null) &&
        (part.sourceAxis ? sharesAxis(part.sourceAxis,road.pts) : part.pts.some(p => nearest(p,road.pts).distance < .08)));
      // A mapped sidewalk can share both its endpoint and heading with a
      // neighboring deck. Its original geometry owns the shared point.
      candidates.sort((a,b) => Number(!!b.rampApproach) - Number(!!a.rampApproach) ||
        Number(b.pts === road.pts || b.sourceAxis === road.pts) - Number(a.pts === road.pts || a.sourceAxis === road.pts));
      cache.set(road,candidates);
    }
    if (!candidates.length) return ground ? groundAt(x,z,road) : null;
    const onRoad = nearest([x,z],road.pts);
    for (const part of candidates) {
      if (part.sourceAxis) {
        const tread = deckAt?.(x,z,part) ?? (part.kind === 'bridge' ? ownerTread(x,z,part) ?? coverTread(x,z,part) : null);
        if (tread != null) return tread;
        continue;
      }
      const near = nearest([onRoad.x,onRoad.z],part.pts);
      if (near.distance > .08 || near.ux*onRoad.ux + near.uz*onRoad.uz < .98) continue;
      // On the street's approach or deck: an unconnected motorway samples bare ground, so ask
      // without the road, and take the deck's tread past the approach's end.
      if (part.atStreetGrade) return noseTread(x,z,part) ?? groundAt(x,z);
      // A bridge can carry its own approach past the split transport tag
      // (Castleberry). Only this directed part may supply that extension.
      if (part.kind === 'ground') return (road.bridge && onLanding(part) ? deckAt?.(x,z,part) : null) ?? groundAt(x,z,road);
      return deckAt?.(x,z,part) ?? noseTread(x,z,part) ?? ownerTread(x,z,part) ?? coverTread(x,z,part);
    }
    return ground ? groundAt(x,z,road) : null;
  };
}
