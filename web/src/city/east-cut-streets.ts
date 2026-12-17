import type { GroundGrid } from '../terrain/grid';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { segDist, type P2 } from '../vignette/geom';
import { cutPoint, cutSection } from './east-cut';

// Stations along the freight chord, offsets positive towards Wall Street. The
// recesses hide the staggered track ends. The street datum is estimated from
// the two road approaches and the upper edge of the lot (NAVD88 metres).
export const excavation = { west: -.6, east: 110.5, south: -18.4, north: 2.8, pryor: 5.5, central: 101, grade: 319.6 };

const streets = new Set(['Pryor Street Southwest', 'Wall Street Southeast', 'Shirley Clarke Franklin Boulevard Southwest']);
const onBlock = (p: P2) => {
  const [s, u] = cutSection(p);
  return s >= -15 && s <= 130 && u >= -26 && u <= 78;
};

/** Keep the directed source roads for routing. Their structural intervals and
 * the walks they carry share the restored street surface, including the tails
 * beyond the two short railway spans. An incomplete match keeps its own deck. */
export function seatCutStreets(city: TerrainCity) {
  const roads = city.terrainTransport?.roads;
  if (!roads) return;
  const owners = city.roads.filter(r => r.name && streets.has(r.name) && !r.tunnel && r.pts.some(onBlock));
  const axes = owners.flatMap(r => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, name: r.name })));
  function pavement(run: TransportRun) {
    const inner: P2[] = [];
    // Match short intervals including both sides of a corner. Reject the
    // entire run if a crossing or parallel upper/lower street is ambiguous.
    for (let i = 1; i < run.pts.length; i++) {
      const [x, z] = run.pts[i - 1], [ex, ez] = run.pts[i];
      const length = Math.hypot(ex - x, ez - z);
      if (!length) continue;
      const dx = (ex - x) / length, dz = (ez - z) / length;
      const count = Math.ceil(length / 2);
      let side = 0;
      for (let j = 0; j < count; j++) {
        const s = (j + .5) * length / count, px = x + s * dx, pz = z + s * dz;
        let owner: string | undefined, nearest = Infinity;
        for (const { a, b, name } of axes) {
          const ux = b[0] - a[0], uz = b[1] - a[1];
          if (!name || (!ux && !uz) || Math.abs(ux * dx + uz * dz) < .86 * Math.hypot(ux, uz)) continue;
          const distance = segDist(px, pz, a, b);
          if (distance > (run.cls === 'secondary' ? .1 : 11)) continue;
          if (owner && owner !== name) return;
          owner = name;
          if (distance < nearest) {
            nearest = distance;
            side = Math.sign((a[0] - px) * dz - (a[1] - pz) * dx);
          }
        }
        if (!owner) return;
      }
      // Fill to the standard kerb casing. Street paint goes over the band.
      inner.push([x + side * dz * 5, z - side * dx * 5], [ex + side * dz * 5, ez - side * dx * 5]);
    }
    if (inner.length) return inner;
  }
  for (const run of roads) {
    if (run.kind !== 'bridge' || run.deckNavd88M || run.pts.length < 2 || !run.pts.every(onBlock)) continue;
    if (run.cls !== 'secondary' && !(run.cls === 'footway' && run.sub === 'sidewalk')) continue;
    const inner = pavement(run);
    if (!inner) continue;
    run.kind = 'ground';
    if (run.cls === 'footway') {
      city.ground?.push({ kind: 'pedestrian', sub: null, name: null, rings: [[...run.pts, ...inner.reverse()]] });
    }
  }

  // Keep the actual parking polygon. Set its rail-side edge back from the
  // coping before ground-map paints the stalls, leaving a narrow planted strip.
  for (const lot of city.ground ?? []) {
    if (lot.kind !== 'parking' || lot.sub !== 'transit' || !lot.rings[0]?.some(p => Math.hypot(p[0]-227.17, p[1]-166.28) < .1)) continue;
    lot.rings[0] = lot.rings[0].map(p => {
      const [s, u] = cutSection(p);
      return cutPoint(Math.max(excavation.pryor + .5, Math.min(excavation.central - .5, s)), Math.max(5, u));
    });
  }
}

/** Restore the continuous street level before either the worker or the
 * synchronous surface builder sees the grid. The one OpenSlot then cuts it
 * back to the exact wall line. No ground lift under the tracks survives. */
export function cutStreetGrade(grid: GroundGrid, bytes: ArrayBuffer) {
  const { bounds, cols, rows, stepM, offsetM, scaleM } = grid.manifest;
  const view = new DataView(bytes);
  const { west, east, south, north, grade } = excavation;
  // Include one diagonal cell outside the opening so its clipped vertices
  // interpolate the same datum as the coping.
  const margin = Math.SQRT2 * stepM;
  // Tie the two end streets to Wall Street's measured fall from ~319.4
  // to ~318.5. Keep the lot and its coping level for the first 10 metres.
  const corners = [west-margin, east+margin].flatMap(s => [south-margin, 76].map(u => cutPoint(s,u)));
  const xs = corners.map(p => p[0]), zs = corners.map(p => p[1]);
  const row0 = Math.max(0, Math.floor((Math.min(...zs) - bounds.minZ) / stepM));
  const col0 = Math.max(0, Math.floor((Math.min(...xs) - bounds.minX) / stepM));
  for (let row = row0; row < rows; row++) {
    const z = bounds.minZ + row * stepM;
    if (z > Math.max(...zs)) break;
    for (let col = col0; col < cols; col++) {
      const x = bounds.minX + col * stepM;
      if (x > Math.max(...xs)) break;
      const [s, u] = cutSection([x, z]);
      if (s < west - margin || s > east + margin || u < south - margin || u > 76) continue;
      const wall = 319.4 - .009 * s;
      const h = grade + (wall - grade) * Math.max(0, Math.min(1, (u - north - margin) / 38));
      if (grid.node(row, col) !== null) view.setInt16(2 * (row * cols + col), Math.round((h - offsetM) / scaleM), true);
    }
  }
}
