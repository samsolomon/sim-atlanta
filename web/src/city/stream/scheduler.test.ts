import { describe, expect, it } from 'vitest';
import { ahead, BuildTurns, zoomAhead, type Rank } from './scheduler';

const settle = () => new Promise(r => setTimeout(r, 0));

describe('build turns', () => {
  it('runs one build at a time: needed first, then nearest, prefetch last', async () => {
    const turns = new BuildTurns(), order: string[] = [], releases: (() => void)[] = [];
    const ask = (id: string, priority: Rank['priority'], distance: number) =>
      void turns.take(() => ({ priority, distance })).then(release => { order.push(id); releases.push(release); });
    ask('far', 1, 900); ask('prefetch', 2, 10); ask('near', 1, 100); ask('needed', 0, 5000);
    await settle();
    expect(order).toEqual(['needed']);
    for (let i = 0; i < 3; i++) { releases[i](); releases[i](); await settle(); expect(order).toHaveLength(i + 2); }
    expect(order).toEqual(['needed', 'near', 'far', 'prefetch']);
  });

  it('reads ranks when it hands a turn out, so a camera that moved on reorders the queue', async () => {
    const turns = new BuildTurns(), order: string[] = [];
    let target = 0, release = () => { };
    const ask = (id: string, at: number) => void turns.take(() => ({ priority: 1, distance: Math.abs(at - target) }))
      .then(r => { order.push(id); release = r; });
    ask('first', 0); ask('south', 100); ask('north', -100);
    await settle();
    target = -100;
    release(); await settle();
    expect(order).toEqual(['first', 'north']);
  });
});

describe('prefetch point', () => {
  it('looks a second ahead along a steady pan, capped', () => {
    expect(ahead({ x: 0, z: 0 }, 0, { x: 0, z: 10 }, 100)).toEqual({ x: 0, z: 110 });
    expect(ahead({ x: 0, z: 0 }, 0, { x: 0, z: 200 }, 100)).toEqual({ x: 0, z: 800 });
  });

  it('ignores a still camera, a stale step and a jump', () => {
    expect(ahead({ x: 0, z: 0 }, 0, { x: 0, z: 0 }, 100)).toBeNull();
    expect(ahead({ x: 0, z: 0 }, 0, { x: 0, z: 10 }, 900)).toBeNull();
    expect(ahead({ x: 0, z: 0 }, 0, { x: 0, z: 3000 }, 100)).toBeNull();
  });
});

describe('prefetch orbit', () => {
  it('looks a second ahead along a steady zoom-in, never past 60% of the orbit now', () => {
    expect(zoomAhead(10000, 0, 9800, 100)).toBe(7800);
    // The A16 dolly's stall: one frame's zoom in 22 ms.
    expect(zoomAhead(10545, 0, 9695, 22)).toBeCloseTo(9695 * 0.6);
  });
  it('predicts nothing when zooming out, still, or after a long gap', () => {
    expect(zoomAhead(9000, 0, 9100, 100)).toBeNull();
    expect(zoomAhead(9000, 0, 9000, 100)).toBeNull();
    expect(zoomAhead(9000, 0, 8000, 900)).toBeNull();
  });
});
