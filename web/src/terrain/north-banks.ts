import northBand from '../../../pipeline/prototypes/connector-footprint/north-band-floors.json';
import type { SurfaceSpec } from './surface-build';

// Spring/Techwood, 9235901. Outer stripe x at each bend and exposed
// pavement height (NAVD88 m) inferred from the adjacent downhill lane.
const springRows: { z: number; edge: number; grade: number }[] = [];
const rows = [[-1595, 228, 291.3], [-1565, 247, 291.3], [-1535, 270, 291.6],
  [-1505, 290, 292.4], [-1485, 311, 292.9]];
for (let j = 1; j < rows.length; j++) {
  const [z0, x0, h0] = rows[j - 1], [z1, x1, h1] = rows[j];
  for (let z = z0; z < z1; z += 5) {
    const t = (z - z0) / (z1 - z0), edge = x0 + t * (x1 - x0);
    springRows.push({ z, edge, grade: h0 + t * (h1 - h0) });
  }
}

/** The usual SW–NE diagonal crosses nearly the entire bank in a single
 * edge. Follow the slope contours NW–SE instead, so a triangle spanning
 * the toe cannot also reach the crest. Keys are the cells' NW nodes. */
export function springBankCells(spec: SurfaceSpec) {
  if (spec.sha256 !== northBand.groundSha256) return;
  const { bounds, stepM, cols } = spec;
  const cells = new Set<number>();
  for (const { z, edge } of springRows) {
    const row = (z - bounds.minZ) / stepM;
    for (let x = Math.floor(edge / stepM) * stepM; x < edge + 12; x += stepM) {
      cells.add(row * cols + (x - bounds.minX) / stepM);
    }
  }
  return cells;
}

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

  // The bank rises from a flat shoulder to the measured upper street.
  // At the steepest section it climbs 12 m in about 7 m eastward.
  for (const { z, edge, grade } of springRows) {
    for (let x = Math.ceil((edge - 10) / stepM) * stepM; x < edge + 11; x += stepM) {
      const d = x - edge;
      const slope = Math.max(0, d - 5) * 1.65;
      cap(x, z, grade + slope,
        Math.min((z + 1595) / 15, (-1485 - z) / 15, (10 + d) / 6, (11 - d) / 2));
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
