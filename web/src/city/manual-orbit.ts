import type { Vector3 } from 'three';
import { DAMPING_MAX_DT_MS } from './camera-damping';

/** Translate the whole orbit. Only a horizontal correction hits an edge. */
export function alignOrbit(target: Vector3, eye: Vector3, point: { x: number; z: number }, y: number, pan?: Vector3) {
  const dx = point.x - target.x, dy = y - target.y, dz = point.z - target.z;
  if (dx || dz) pan?.set(0, 0, 0);
  target.set(point.x, y, point.z);
  eye.x += dx;
  eye.y += dy;
  eye.z += dz;
}

/** Keep the current height until there is a surface. Ease just the difference
 * on a change of support, so ordinary slopes still track the moving target. */
export class ManualHeight {
  private source: 'missing' | 'paper' | 'plinth' | 'mounted' = 'mounted';
  private start = 0;
  private elapsed = 0;
  private offset = 0;

  reset() {
    this.source = 'mounted';
    this.start = this.elapsed = this.offset = 0;
  }

  sample(current: number, ground: number | null, support: 'paper' | 'plinth' | 'mounted') {
    const source = ground === null ? 'missing' : support;
    if (source !== this.source) {
      this.source = source;
      this.start = this.offset = ground === null ? 0 : current - ground;
      this.elapsed = 0;
    }
    return ground === null ? current : ground + this.offset;
  }

  /** Applied once per frame, including when the pointer has stopped. */
  advance(ms: number) {
    if (!this.offset) return 0;
    const previous = this.offset;
    const distance = Math.abs(this.start);
    const duration = Math.min(900, Math.max(250, 32 * distance));
    // Smoothstep peaks at slope 1.5. Limit progress after a stalled frame
    // so the vertical correction stays below one metre even on a slow phone.
    const stepMs = duration * 0.95 / (1.5 * distance);
    this.elapsed += Math.min(DAMPING_MAX_DT_MS, stepMs, Math.max(0, ms));
    const t = Math.min(1, this.elapsed / duration);
    this.offset = this.start * (1 - t * t * (3 - 2 * t));
    return this.offset - previous;
  }
}
