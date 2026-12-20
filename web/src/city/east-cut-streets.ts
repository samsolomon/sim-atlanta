import type { GroundGrid } from '../terrain/grid';
import type { TerrainCity } from '../terrain/transport-data';
import { cutPoint, cutSection, excavation } from '../terrain/five-points-frame';

export function setBackParking(city: TerrainCity) {
  // Keep the actual parking polygon. Set its rail-side edge back from the
  // coping before ground-map paints the stalls, leaving a narrow planted strip.
  for (const lot of city.ground ?? []) {
    if (
      lot.kind !== 'parking' ||
      lot.sub !== 'transit' ||
      !lot.rings[0]?.some((p) => Math.hypot(p[0] - 227.17, p[1] - 166.28) < 0.1)
    )
      continue;
    lot.rings[0] = lot.rings[0].map((p) => {
      const [s, u] = cutSection(p);
      return cutPoint(Math.max(excavation.pryor + 0.5, Math.min(excavation.central - 0.5, s)), Math.max(5, u));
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
  // Tie the two end streets to Wall Street's measured fall from ~319.1
  // to ~318.3. Keep the lot and its coping level for the first 10 metres.
  const corners = [west - margin, east + margin].flatMap((s) => [south - margin, 73].map((u) => cutPoint(s, u)));
  const xs = corners.map((p) => p[0]),
    zs = corners.map((p) => p[1]);
  const row0 = Math.max(0, Math.floor((Math.min(...zs) - bounds.minZ) / stepM));
  const col0 = Math.max(0, Math.floor((Math.min(...xs) - bounds.minX) / stepM));
  for (let row = row0; row < rows; row++) {
    const z = bounds.minZ + row * stepM;
    if (z > Math.max(...zs)) break;
    for (let col = col0; col < cols; col++) {
      const x = bounds.minX + col * stepM;
      if (x > Math.max(...xs)) break;
      const [s, u] = cutSection([x, z]);
      if (s < west - margin || s > east + margin || u < south - margin || u > 73) continue;
      // Beyond the lot preserve the lower driveways north of Wall.
      if (u > 65 + 0.075 * s + 2) continue;
      const wall = 319.1 - 0.008 * s;
      const h = grade + (wall - grade) * Math.max(0, Math.min(1, (u - north - margin) / 38));
      if (grid.node(row, col) !== null) view.setInt16(2 * (row * cols + col), Math.round((h - offsetM) / scaleM), true);
    }
  }
}
