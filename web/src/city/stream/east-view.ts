/**
 * What the camera sees of the east strip (?east=1): each board's share of the screen, and the one
 * east row that share calls for. Residency follows the view, not only where the orbit target stands.
 */
import * as THREE from 'three';

export interface Seen {
  /** Share of the screen (0–1) each board's ground covers. */
  shares: ReadonlyMap<string, number>;
  /** Camera to orbit target, metres. */
  orbitM: number;
}

export const eastView = {
  /** Past this orbit the view calls for no new row (R16's look-north limit, and D5's 5 km). */
  lookM: 5000,
  /** A row loads from the view once it covers this much of the screen. */
  loadShare: .08,
  /** A mounted row is kept while it covers this much, */
  keepShare: .03,
  /** unless another row covers this many times more. */
  takeover: 1.5,
};

const COLS = 16, ROWS = 10;
const ray = new THREE.Vector3();

/** Each box's share of the screen, from a grid of rays dropped onto the ground plane at `groundY`. */
export function screenShares(camera: THREE.Camera, groundY: number,
  boards: readonly { id: string; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }[], maxM: number) {
  const hits = new Map<string, number>();
  camera.updateMatrixWorld();
  const eye = camera.position;
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    ray.set((i + .5) / COLS * 2 - 1, (j + .5) / ROWS * 2 - 1, .5).unproject(camera).sub(eye).normalize();
    const t = (groundY - eye.y) / ray.y;
    if (!(t > 0 && t <= maxM)) continue;
    const x = eye.x + ray.x * t, z = eye.z + ray.z * t;
    const b = boards.find(({ bounds: r }) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
    if (b) hits.set(b.id, (hits.get(b.id) ?? 0) + 1 / (COLS * ROWS));
  }
  return hits;
}

/**
 * The east row the view calls for, or null to leave it to the orbit target. The mounted row
 * (`resident`) has first claim, then the one under the target (`under`), then the one last chosen
 * (`loading`); another takes over only by covering clearly more. `rivals` are the boards an east row
 * would push out (R16, row 1): a row not yet mounted gets nothing from a view that holds more of one.
 */
export function eastRowSeen(seen: Seen, rows: readonly string[], rivals: readonly string[],
  resident: string | null, under: string | null, loading: string | null, c = eastView): string | null {
  const share = (id: string) => seen.shares.get(id) ?? 0;
  // Zoomed right out, the view starts nothing: a mounted row on screen just stays.
  if (seen.orbitM > c.lookM) return resident && share(resident) > 0 ? resident : null;
  let best: string | null = null;
  for (const id of rows) if (share(id) > (best ? share(best) : 0)) best = id;
  const loads = (id: string) => share(id) >= c.loadShare && rivals.every(r => share(r) <= share(id));
  const called = best && loads(best) ? best : null;
  const current = resident ?? (under && loads(under) ? under : loading);
  const holds = !!current && (current === resident ? share(current) >= c.keepShare : loads(current));
  if (holds && !(called && share(called) >= c.takeover * share(current!))) return current;
  return called;
}
