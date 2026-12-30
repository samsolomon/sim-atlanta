type Point = { x:number; z:number };
type Follow = { recenter():void };

/** Let the trip and its seek continue over a missing row. A camera projected
 * onto the nearest resident edge can jump between two unrelated rectangles.
 * Keep the last good target until the row arrives, then follow the moving
 * aim at up to 48 m per simulated second (including catch-up). */
export class FollowHold {
  private wall?: number;
  private sim?: number;

  reset() { this.wall = this.sim = undefined; }

  frame(current: Point, aim: Point, now: number, sim: number, waiting: boolean, preset: boolean, follow: Follow) {
    if (waiting) {
      this.wall = now;
      this.sim = sim;
      // frame() consumed this explicit request. Preserve the preset even
      // under reduced motion, which suppresses automatic camera updates.
      if (preset) follow.recenter();
      return undefined;
    }
    if (preset || this.wall === undefined || this.sim === undefined) {
      this.reset();
      return aim;
    }
    // Allow a paused clock to settle. Limit the effect of a long frame
    // or scrub while preserving the documented 30× clock.
    const elapsed = Math.max(0, now - this.wall);
    const delta = Math.abs(sim - this.sim);
    // A time seek or faster-than-30× playback changes the requested scene.
    // Hand it back to ordinary Follow rather than chasing a stale view.
    if (delta > Math.max(1000, 31 * elapsed)) {
      this.reset();
      return aim;
    }
    const scale = Math.min(30, Math.max(1, delta / Math.max(1, elapsed)));
    const step = .048 * Math.min(100, elapsed) * scale;
    this.wall = now;
    this.sim = sim;
    const dx = aim.x - current.x, dz = aim.z - current.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= step) {
      this.reset();
      return aim;
    }
    return { x: current.x + dx * step / distance, z: current.z + dz * step / distance };
  }
}
