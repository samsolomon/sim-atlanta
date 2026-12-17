import { describe, expect, it, vi } from 'vitest';
import { createSeasonFade, moved, type FadeFrame, type View } from './season-fade';

const view: View = { x: 0, y: 400, z: 400, qx: 0, qy: 0, qz: 0, qw: 1, sx: 3, sy: 5, dist: 560 };
const frame = (o: Partial<FadeFrame> = {}): FadeFrame => ({ dt: 1 / 60, drawn: true, flash: false, following: false, view, glass: [], clockMs: 0, live: false, ...o });

function rig() {
  const log: string[] = [];
  const layers: { width: number; height: number; style: Record<string, string>; on: boolean }[] = [];
  const make = () => {
    const ctx = { globalAlpha: 1, drawImage: () => log.push(`draw ${ctx.globalAlpha.toFixed(2)}`), clearRect: (...r: number[]) => log.push(`clear ${r.join(' ')}`) };
    const layer = { width: 0, height: 0, on: false, style: {} as Record<string, string>, dataset: {}, setAttribute: () => {}, getContext: () => ctx, remove: () => { layer.on = false; } };
    layers.push(layer);
    return layer as unknown as HTMLCanvasElement;
  };
  const source = { width: 800, height: 600, after: (o: { on: boolean }) => { o.on = true; } } as unknown as HTMLCanvasElement;
  return { fade: createSeasonFade(source, make), log, layers };
}

describe('season fade', () => {
  it('copies the old frame before the pass runs, holds for the first new frame, then eases out and frees the copy', () => {
    const { fade, log, layers } = rig();
    fade.request(() => log.push('season'));
    expect(log).toEqual([]);
    fade.frame(frame());
    expect(log).toEqual(['draw 1.00', 'season']);
    fade.frame(frame({ dt: 1 })); // the stall's frame: still whole
    expect(layers[0].style.opacity).toBe('1');
    fade.frame(frame({ dt: 0.5 }));
    expect(Number(layers[0].style.opacity)).toBeCloseTo(Math.exp(-1), 2);
    fade.frame(frame({ dt: 1 }));
    expect(fade.active).toBe(false);
    expect(layers[0]).toMatchObject({ on: false, width: 0, height: 0 });
  });

  it('bakes a fading copy into the next one on the same canvas', () => {
    const { fade, log, layers } = rig();
    fade.request(() => {});
    fade.frame(frame());
    fade.frame(frame());
    fade.frame(frame({ dt: 0.5 }));
    fade.request(() => log.push('second'));
    fade.frame(frame());
    expect(layers).toHaveLength(1);
    expect(log.slice(-2)).toEqual([`draw ${(1 - Math.exp(-1)).toFixed(2)}`, 'second']);
    expect(layers[0].style.opacity).toBe('1');
  });

  it('keeps only the latest of two requests before a frame', () => {
    const { fade } = rig();
    const first = vi.fn(), second = vi.fn();
    fade.request(first);
    fade.request(second);
    fade.frame(frame());
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it('waits out a lightning flash', () => {
    const { fade, log } = rig();
    fade.request(() => log.push('season'));
    fade.frame(frame({ flash: true }));
    expect(log).toEqual([]);
    fade.frame(frame());
    expect(log).toEqual(['draw 1.00', 'season']);
  });

  it.each([['a followed vehicle', { following: true }], ['a frame that drew nothing', { drawn: false }]])('snaps for %s', (_, o) => {
    const { fade, layers } = rig();
    const run = vi.fn();
    fade.request(run);
    fade.frame(frame(o));
    expect(run).toHaveBeenCalledOnce();
    expect(layers).toHaveLength(0);
  });

  it('drops the copy when the camera moves, on a resize and on flush, which also runs a waiting pass', () => {
    const { fade } = rig();
    const start = () => { fade.request(() => {}); fade.frame(frame()); expect(fade.active).toBe(true); };
    start();
    fade.frame(frame({ view: { ...view, x: 3 } }));
    expect(fade.active).toBe(false);
    start();
    fade.drop();
    expect(fade.active).toBe(false);
    const run = vi.fn();
    start();
    fade.request(run);
    fade.flush();
    expect(run).toHaveBeenCalledOnce();
    expect(fade.active).toBe(false);
  });

  it('cuts out a glass panel that closed or opened since the copy, once', () => {
    const { fade, log } = rig();
    const panel = [10, 20, 300, 200, 1] as const, dock = [0, 500, 400, 60, 1] as const, sheet = [50, 60, 70, 80, .4] as const;
    fade.request(() => {});
    fade.frame(frame({ glass: [panel, dock] }));
    fade.frame(frame({ glass: [panel, dock] }));
    expect(log).toEqual(['draw 1.00']);
    fade.frame(frame({ glass: [dock, sheet] }));
    fade.frame(frame({ glass: [dock, sheet] }));
    expect(log).toEqual(['draw 1.00', 'clear 9 19 302 202', 'clear 49 59 72 82']);
  });

  it('does not bake a copy from another view into the next one', () => {
    const { fade, log, layers } = rig();
    fade.request(() => {});
    fade.frame(frame());
    fade.request(() => {});
    fade.frame(frame({ view: { ...view, x: 30 } }));
    expect(layers).toHaveLength(2);
    expect(layers[0].on).toBe(false);
    expect(log).toEqual(['draw 1.00', 'draw 1.00']);
  });

  it('drops the copy when the clock is set, not when it plays', () => {
    const { fade } = rig();
    fade.request(() => {});
    fade.frame(frame());
    fade.frame(frame({ clockMs: 500 }));
    fade.frame(frame({ clockMs: 1000 })); // 30x
    expect(fade.active).toBe(true);
    fade.frame(frame({ clockMs: 1000 + 3_600_000 }));
    expect(fade.active).toBe(false);
  });

  it('drops a live frame as soon as the clock leaves the present', () => {
    const { fade } = rig();
    fade.request(() => {});
    fade.frame(frame({ live: true }));
    fade.frame(frame({ live: true }));
    expect(fade.active).toBe(true);
    fade.frame(frame({ live: false }));
    expect(fade.active).toBe(false);
  });

  it('cuts a panel closed on the frame of a second pick', () => {
    const { fade, log } = rig();
    fade.request(() => {});
    fade.frame(frame({ glass: [[10, 20, 30, 40, 1]] }));
    fade.request(() => {});
    fade.frame(frame());
    expect(log).toEqual(['draw 1.00', 'clear 9 19 32 42', 'draw 0.00']);
  });

  it('counts a move of more than about two pixels, a turn or a zoom', () => {
    expect(moved(view, { ...view, x: 0.2 })).toBe(false);
    expect(moved(view, { ...view, x: 2 })).toBe(true);
    expect(moved(view, { ...view, qy: Math.sin(0.002), qw: Math.cos(0.002) })).toBe(true);
    expect(moved(view, { ...view, sx: 3.1 })).toBe(true);
  });
});
