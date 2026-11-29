import type { GroundManifest } from './grid';
import type { GroundYield } from './surface-build';

/**
 * Pipeline grading (road kit 4): the cut banks, ramp benches and landing pads (bank-breaklines.ts
 * boardCutYields) applied to an area's ground grid at its nodes, so the browser draws them with no
 * carve of its own. A node inside a yield takes the same height the runtime carve gives a vertex
 * there (surface-build's `lower`): the last graded yield's design, then the lowest cutting floor.
 * Heights inside cut bands are graded, tier inferred (docs/data-model.md).
 */
export function gradeHeights(m: Pick<GroundManifest, 'rows' | 'cols' | 'stepM' | 'bounds' | 'scaleM' | 'offsetM' | 'noData' | 'vertical'>,
  heights: Int16Array, yields: readonly GroundYield[]) {
  const out = heights.slice(), zero = m.vertical.sceneZeroNavd88M;
  const boxes = yields.map(y => { const xs = y.ring.map(p => p[0]), zs = y.ring.map(p => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; });
  // Yields by the grid columns their boxes span, so a node tests only the few that reach it.
  const byCol = new Map<number, number[]>();
  boxes.forEach(([x0, x1], k) => {
    for (let c = Math.ceil((x0 - m.bounds.minX) / m.stepM); c <= Math.floor((x1 - m.bounds.minX) / m.stepM); c++) {
      const l = byCol.get(c); if (l) l.push(k); else byCol.set(c, [k]);
    }
  });
  let changed = 0;
  for (const [c, ks] of byCol) for (let r = 0; r < m.rows; r++) {
    const i = r * m.cols + c, raw = heights[i];
    if (raw === m.noData || c < 0 || c >= m.cols) continue;
    const x = m.bounds.minX + c * m.stepM, z = m.bounds.minZ + r * m.stepM, y = raw * m.scaleM + m.offsetM - zero;
    let designed = y, floor = Infinity, hit = false;
    for (const k of ks) {
      const [, , z0, z1] = boxes[k];
      if (z < z0 - 1e-6 || z > z1 + 1e-6 || !inRing(x, z, yields[k].ring)) continue;
      hit = true;
      const h = yields[k].floor(x, z, y);
      if (yields[k].grade) designed = h; else floor = Math.min(floor, h);
    }
    if (!hit) continue;
    const v = Math.round((Math.min(designed, floor) + zero - m.offsetM) / m.scaleM);
    if (v !== raw) { out[i] = Math.max(-32767, Math.min(32767, v)); changed++; }
  }
  return { heights: out, changed };
}

function inRing(x: number, z: number, ring: readonly (readonly [number, number])[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  // On an edge counts as inside (a band's edge nodes take its design, as the carve's do).
  return inside || ring.some((a, i) => onSeg(x, z, a, ring[(i + 1) % ring.length]));
}
function onSeg(x: number, z: number, a: readonly [number, number], b: readonly [number, number]) {
  const ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l2));
  return Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z) < 1e-6;
}
