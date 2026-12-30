type Point = { x:number; z:number };
type Follow = { recenter():void };

const limit = 48;

// Integral of smoothstep over a one-second ramp, then constant speed.
// Integrating across the frame also covers a 30× frame spanning the ramp.
function travel(seconds: number) {
  return limit * (seconds >= 1 ? seconds - .5 : seconds ** 3 * (1 - seconds / 2));
}

/** Let the trip and its seek continue over a missing row. A camera projected
 * onto the nearest resident edge can jump between two unrelated rectangles.
 * Keep the last good target until the row arrives, then follow the moving
 * aim at up to 48 m per simulated second (including catch-up). */
export class FollowHold {
  private wall?: number;
  private sim?: number;

  private elapsed = 0;
  private previous?: Point;

  reset() {
    this.wall = this.sim = this.previous = undefined;
    this.elapsed = 0;
  }

  hold(now: number, sim: number) {
    this.reset();
    this.wall = now;
    this.sim = sim;
  }

  frame(current: Point, aim: Point, now: number, sim: number, waiting: boolean, preset: boolean, follow: Follow, playback = 1) {
    if (waiting) {
      this.hold(now, sim);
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
    // Custom links can exceed the 30× control. Distinguish their steady
    // travel from a time seek, which belongs to ordinary Follow.
    const maxScale = Math.max(30, Math.abs(playback));
    if (delta > maxScale * elapsed + 1000) {
      this.reset();
      return aim;
    }
    const scale = Math.min(maxScale, Math.max(1, delta / Math.max(1, elapsed)));
    const dt = Math.min(100, elapsed) * scale / 1000;
    if (!dt) return current;
    let step = travel(this.elapsed + dt) - travel(this.elapsed);
    this.elapsed += dt;
    this.wall = now;
    this.sim = sim;
    const dx = aim.x - current.x, dz = aim.z - current.z;
    const distance = Math.hypot(dx, dz);
    // Brake only the closing speed. In the last second the camera
    // should match a moving aim's speed, and stop at a stationary one.
    // For relative deceleration a, stopping distance is v²/(2a).
    const gap = this.previous ? Math.hypot(this.previous.x - current.x, this.previous.z - current.z) : distance;
    const advance = Math.max(0, distance - gap);
    const a = Math.max(0, limit - advance / dt);
    if (gap > .5 * a * dt * dt) {
      step = Math.min(step, advance + Math.sqrt(2 * a * gap) * dt - .5 * a * dt * dt);
    }
    this.previous = aim;
    if (distance <= step) {
      this.reset();
      return aim;
    }
    return { x: current.x + dx * step / distance, z: current.z + dz * step / distance };
  }
}
