import northBand from '../../../pipeline/prototypes/connector-footprint/north-band-floors.json';
import type { SurfaceSpec } from './surface-build';

/**
 * Two inferred cut toes on the 5 m north band. Cap only the high side of
 * the pavement after the underpass floors, before either tier tessellates.
 * This keeps both the drape and the rendered mesh on the same triangles.
 */
export function gradeNorthBanks(spec: SurfaceSpec, heights: Float32Array) {
  if (spec.sha256 !== northBand.groundSha256) return;
  const { bounds, stepM, cols, sceneZeroNavd88M } = spec;
  function cap(x: number, z: number, navd: number, weight: number) {
    const i = (z - bounds.minZ) / stepM * cols + (x - bounds.minX) / stepM;
    const excess = heights[i] + sceneZeroNavd88M - navd;
    if (excess > 0) heights[i] -= excess * Math.min(1, weight);
  }

  // Spring/Techwood, 9235901. Outer stripe x at each bend and exposed
  // pavement height (NAVD88 m) inferred from the adjacent downhill lane.
  // Clear the stripe and shoulder by a cell diagonal, then blend back
  // within 11 m east of the stripe to preserve the sidewalk above.
  const rows = [[-1595, 228, 291.3], [-1565, 247, 291.3], [-1535, 270, 291.6],
    [-1505, 290, 292.4], [-1485, 311, 292.9]];
  for (let j = 1; j < rows.length; j++) {
    const [z0, x0, h0] = rows[j - 1], [z1, x1, h1] = rows[j];
    for (let z = z0; z < z1; z += stepM) {
      const t = (z - z0) / (z1 - z0), edge = x0 + t * (x1 - x0);
      for (let x = Math.ceil((edge - 10) / stepM) * stepM; x < edge + 11; x += stepM) {
        const d = x - edge;
        cap(x, z, h0 + t * (h1 - h0),
          Math.min((z + 1595) / 15, (-1485 - z) / 15, (10 + d) / 6, (11 - d) / 2));
      }
    }
  }

  // Civic Center. A ridge in the DEM immediately outside
  // the feeder floor stands above the back of the bank. Rejoin the
  // plateau at ~299 m from the exposed pavement at ~295 m.
  for (let x = 350; x <= 405; x += stepM) {
    const edge = -1375 + (x - 380) * .68;
    for (let z = Math.ceil(edge / stepM) * stepM; z < edge + 26; z += stepM) {
      const d = z - edge;
      cap(x, z, 295 + .045 * (x - 380) + Math.min(4.2, Math.max(0, d - 5) * .38),
        Math.min((x - 350) / 12, (405 - x) / 12, (26 - d) / 6));
    }
  }
}
