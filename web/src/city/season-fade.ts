/**
 * A picked season dissolves in: City's last old frame is copied into a 2D canvas over the WebGL one,
 * the season pass runs underneath, and the copy fades out on the weather ease. No shader, no extra
 * draws. It hides the snap, not the pass's stall, which becomes a short hold before the fade.
 *
 * City's renderer keeps no drawing buffer, so the copy is taken inside City's frame, right after the
 * render, and the pass waits for it. The copy lives for the fade only.
 */

/** What one City frame tells the fade, after it has rendered. */
export interface FadeFrame {
  /** Wall seconds since the last frame (the weather's own dt, capped at 1 s). */
  dt: number;
  /** The frame drew the City, so it can be copied. */
  drawn: boolean;
  /** A lightning flash is in this frame: a copy would keep it on screen. */
  flash: boolean;
  /** A vehicle is being followed: the camera moves, so the season snaps. */
  following: boolean;
  /** The camera's position, rotation and lens. */
  view: View;
  /** The glass backings drawn into this frame, in canvas pixels. */
  glass: Backing[];
}
/** One panel's backing: left, top, width, height, opacity. */
export type Backing = readonly [number, number, number, number, number];
export interface View {
  x: number; y: number; z: number;
  qx: number; qy: number; qz: number; qw: number;
  /** The projection matrix's x and y scales: zoom and aspect. */
  sx: number; sy: number;
  /** Camera to orbit target, metres. */
  dist: number;
}

/** The weather's ease (city.ts): the layer is gone below this opacity, about 1.5 s. */
const RATE = 2, GONE = 0.05;
/** About two pixels of City's lens, in radians: more camera movement than this shows as a double image. */
const MOVED = 8e-4;

export function moved(a: View, b: View) {
  if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > MOVED * a.dist) return true;
  const dot = Math.min(1, Math.abs(a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw));
  if (2 * Math.acos(dot) > MOVED) return true;
  return Math.abs(a.sx - b.sx) > 1e-5 || Math.abs(a.sy - b.sy) > 1e-5;
}

const same = (a: Backing, b: Backing) => a.every((v, i) => Math.abs(v - b[i]) <= (i < 4 ? .5 : .01));

export function createSeasonFade(source: HTMLCanvasElement, makeCanvas: () => HTMLCanvasElement = () => document.createElement('canvas')) {
  /** The season pass waiting for its copy. */
  let pending: (() => void) | null = null;
  let layer: HTMLCanvasElement | null = null;
  let opacity = 1;
  /** The new season has not drawn yet: the copy holds, however long the pass and its uploads take. */
  let held = false;
  let at: View;
  let backings: Backing[] = [];

  /** Remove the copy and free its pixels now (removal alone can keep them on iOS). */
  function drop() {
    if (!layer) return;
    layer.remove();
    layer.width = layer.height = 0;
    layer = null;
  }
  function apply() {
    const run = pending;
    pending = null;
    run?.();
  }
  /** Copy the frame just rendered. A fade already under way is baked in at its opacity, on the same canvas. */
  function copy() {
    const fresh = !layer;
    const o = layer ?? makeCanvas();
    if (fresh) {
      o.width = source.width;
      o.height = source.height;
      o.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      o.setAttribute('aria-hidden', 'true');
      o.dataset.seasonFade = '';
    }
    const ctx = o.getContext('2d');
    if (!ctx) return false;
    // source-over at 1 - opacity gives new = frame·(1 - a) + old·a: what was on screen.
    ctx.globalAlpha = fresh ? 1 : 1 - opacity;
    ctx.drawImage(source, 0, 0);
    ctx.globalAlpha = 1;
    o.style.opacity = '1';
    if (fresh) source.after(o);
    layer = o;
    opacity = 1;
    return true;
  }
  /** City draws the glass panels' blur into the frame. A panel that closed, moved or opened since
   * the copy would leave its blur behind (or show none), so cut its old and new places out. */
  function cut(now: Backing[]) {
    const stale = [...backings.filter(a => !now.some(b => same(a, b))), ...now.filter(b => !backings.some(a => same(a, b)))];
    if (stale.length) {
      const ctx = layer!.getContext('2d')!;
      for (const [x, y, w, h] of stale) ctx.clearRect(x - 1, y - 1, w + 2, h + 2);
    }
    backings = now;
  }

  return {
    get pending() { return !!pending; },
    get active() { return !!layer; },
    /** Run `run` (the season pass) after the next frame is copied. A later request replaces it. */
    request(run: () => void) { pending = run; },
    /** City calls this in its frame, right after the render. */
    frame(f: FadeFrame) {
      if (pending) {
        if (f.following || !f.drawn) { drop(); apply(); return; }
        if (f.flash) return; // the flash is over within a few frames
        // A copy from another view must not be baked into this one.
        if (layer && moved(at, f.view)) drop();
        if (copy()) { held = true; at = f.view; backings = f.glass; } else drop();
        apply();
        return;
      }
      if (!layer) return;
      if (f.following || !f.drawn || moved(at, f.view)) { drop(); return; }
      cut(f.glass);
      // The first frame of the new season has just drawn under the full copy: fade from the next.
      if (held) { held = false; return; }
      opacity *= Math.exp(-RATE * f.dt);
      if (opacity < GONE) drop(); else layer.style.opacity = opacity.toFixed(3);
    },
    /** A resize: the copy no longer lines up. A waiting pass still runs on its frame. */
    drop,
    /** City is stopping to draw: run a waiting pass now and remove the copy. */
    flush() { drop(); apply(); },
  };
}
