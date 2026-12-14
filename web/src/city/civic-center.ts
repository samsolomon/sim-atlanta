import type { TerrainCity } from '../terrain/transport-data';
import type { Builder } from '../vignette/geom';

// USGS 3DEP GA_Statewide_B2_2018 pavement medians along West Peachtree.
// The two boards clip the same OSM way at z = -1300.
export const CIVIC_SEAM = 308.4;

export function civicApproach(city: TerrainCity) {
  for (const run of city.terrainTransport?.roads ?? []) {
    if (run.cls !== 'tertiary' || run.pts[0].join() !== '377.53,-1212.47' ||
        run.pts.at(-1)?.join() !== '378.74,-1300' || run.pts.length !== 5) continue;
    run.kind = 'bridge';
    run.deckNavd88M = [308.7, 308.7, 308.6, 308.6, CIVIC_SEAM];
    run.deckWeight = [0, 0, 1, 1, 1];
  }
}

// Centre of OSM ways 702089816/7. Keep City's model track spacing on both
// sides so the same car pose works on the span and in the tunnel.
export function civicAxis(z: number) {
  return z < -1402 ? 380.17 - (z + 1402) * .0167 : 380.17 - (z + 1402) * .0126;
}

// Estimated cut-and-cover boxes inside the mouths. Cars remain drawn until
// their last end clears, so the cheeks must hide at least one complete car.
export function civicPortals(mesh: Builder, zero: number) {
  // The generic 1.2 m street piers would foul a 1 m gap between cars.
  // Carry the street on estimated narrow posts on the shared rail deck.
  for (let z = -1348; z > -1463; z -= 24) {
    const top = 307.4 + (z + 1334) / 129;
    mesh.box(.55, top - 301.46, .95, civicAxis(z), (top + 301.46) / 2 - zero, z, '#96958e');
  }
  // Seat the lintels just into the street soffit (0.95 m slab, 0.12 m lift).
  for (const [z, sign, top] of [[-1334, 1, 307.4], [-1463, -1, 306.4]]) {
    const x = civicAxis(z), base = 300.3, h = top - base;
    const mid = (base + top) / 2 - zero;
    for (const side of [-1, 1]) {
      mesh.box(.8, h, 27, civicAxis(z + sign * 13.5) + side * 4.75, mid, z + sign * 13.5, '#898984');
      mesh.box(1.2, h, 1, x + side * 4.85, mid, z, '#b2b0a6');
    }
    mesh.box(10.9, .7, 1, x, top - .35 - zero, z, '#b2b0a6');
    mesh.box(9, .65, 27, x, top - .4 - zero, z + sign * 13.5, '#797974');
    mesh.box(9, h - .6, .2, x, mid - .3, z + sign * .1, '#252529');
  }
}

// East can replace the alignments while north-band is mounted. Keep the
// drawing bounds and GPU clip on the same footprint through both changes.
export function civicTrainEdge(bounds: { minZ: number }, plane: { constant: number }, downtown: number, north?: number) {
  bounds.minZ = north ?? downtown;
  plane.constant = -bounds.minZ;
}
