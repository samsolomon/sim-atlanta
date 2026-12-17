import { describe, expect, it, vi } from 'vitest';
import { createSeasonFade, moved, type FadeFrame, type View } from './season-fade';

const view: View = { x: 0, y: 400, z: 400, qx: 0, qy: 0, qz: 0, qw: 1, sx: 3, sy: 5, dist: 560 };
const frame = (o: Partial<FadeFrame> = {}): FadeFrame => ({ dt: 1 / 60, drawn: true, flash: false, following: false, view, ...o });

function rig() {
  const log: string[] = [];
  const layers: { width: number; height: number; style: Record<string, string>; on: boolean }[] = [];
  const make = () => {
    const ctx = { globalAlpha: 1, drawImage: () => log.push(`draw ${ctx.globalAlpha.toFixed(2)}`) };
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

  it('counts a move of more than about two pixels, a turn or a zoom', () => {
    expect(moved(view, { ...view, x: 0.2 })).toBe(false);
    expect(moved(view, { ...view, x: 2 })).toBe(true);
    expect(moved(view, { ...view, qy: Math.sin(0.002), qw: Math.cos(0.002) })).toBe(true);
    expect(moved(view, { ...view, sx: 3.1 })).toBe(true);
  });
});
