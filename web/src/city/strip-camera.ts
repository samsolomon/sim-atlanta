import type { PerspectiveCamera, Vector3 } from 'three';

type Point = {x: number; z: number};
export type StripHost = {
  readonly scene?: object;
  ready?: boolean | number;
  point(x: number, z: number): Point | undefined;
  height(x: number, z: number): number | undefined;
  selection(x: number, z: number, overview: boolean): string;
  move(x: number, z: number, overview: boolean): void;
  refresh(): void;
};

/** One observer per City. Never write back to controls or restart Follow. */
export class StripCamera {
  private x = NaN;
  private z = NaN;
  private y = NaN;
  private dx = NaN;
  private dy = NaN;
  private dz = NaN;
  private sx = NaN;
  private sy = NaN;
  private overview?: boolean;
  private north = false;
  private keys?: string;
  private lastRefresh = 0;
  private lastMotion?: number;

  constructor(private host: StripHost) {}

  private link?: Point;

  // Only an explicit destination can survive delayed coverage. Pointer
  // deltas stop at the existing edge and never accumulate behind it.
  remember(x: number, z: number) {
    this.link = !this.host.ready && z < -6500 ? { x, z } : undefined;
  }

  cancel() { this.link = undefined; }

  takeLink() {
    if (!this.link || !this.host.ready) return;
    const p = this.point(this.link.x, this.link.z);
    this.cancel();
    return p;
  }

  // Discard excess drag at the old edge. Readiness alone never moves a camera.
  point(x: number, z: number) {
    if (this.host.ready) return this.host.point(x, z);
  }

  contains(p: Point) {
    const q = this.point(p.x, p.z);
    return q?.x === p.x && q.z === p.z;
  }

  height(x: number, z: number) {
    if (this.host.ready) return this.host.height(x, z);
  }

  frame(now: number, target: Vector3, camera: PerspectiveCamera) {
    if (!this.host.ready) return;
    // Orbit updates can turn an exact 400 m cutoff into 399.999999999999 m.
    // Quantise only the selection sample, never the displayed camera.
    const x = Math.round(target.x * 1000) / 1000, z = Math.round(target.z * 1000) / 1000;
    const y = target.y, eye = camera.position, projection = camera.projectionMatrix.elements;
    const dx = eye.x - x, dy = eye.y - y, dz = eye.z - z;
    const translated = x !== this.x || z !== this.z;
    const moving = translated || y !== this.y || dx !== this.dx || dy !== this.dy || dz !== this.dz ||
      this.sx !== projection[0] || this.sy !== projection[5];
    if (!moving) {
      if (this.lastMotion !== undefined && now - this.lastMotion >= 150) {
        this.lastMotion = undefined;
        this.host.refresh();
        this.lastRefresh = now;
      }
      return;
    }
    this.lastMotion = now;
    this.x = x; this.y = y; this.z = z;
    this.dx = dx; this.dy = dy; this.dz = dz;
    this.sx = projection[0]; this.sy = projection[5];
    const distance = Math.round(camera.position.distanceTo(target) * 1000) / 1000;
    const overview = this.overview === undefined ? distance > 2200 : this.overview ? distance > 2150 : distance >= 2250;
    if (translated || overview !== this.overview) {
      const north = z <= -6520 || (this.north && z < -6500);
      const keys = this.host.selection(x, z, overview);
      if (keys !== this.keys || overview !== this.overview || north !== this.north) {
        this.keys = keys;
        this.north = north;
        this.overview = overview;
        this.lastRefresh = now;
        this.host.move(x, z, overview);
        return;
      }
    }
    if (now - this.lastRefresh >= 100) {
      this.host.refresh();
      this.lastRefresh = now;
    }
  }
}
