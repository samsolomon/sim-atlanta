import { existsSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import * as ramp from '../city/i85-ramp-study';
import * as trail from '../city/northeast-trail-study';
import { addSection, type Area, type Board } from './sections';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each(['ramp', 'trail'])('cancelling after the %s frees the unfinished row before the next stage', async stop => {
  const controller = new AbortController();
  const mounted = new Map<Board, Area>([['brookwood-station', {} as Area]]);
  const events: string[] = [];
  const steps = ramp.rampStudySteps, draw = trail.northeastTrailStudy;
  vi.spyOn(ramp, 'rampStudySteps').mockImplementation(function* (...args) {
    const part = yield* steps(...args);
    events.push('ramp');
    return { ...part, dispose() { events.push('free ramp'); part.dispose(); } };
  });
  vi.spyOn(trail, 'northeastTrailStudy').mockImplementation((...args) => {
    const part = draw(...args);
    events.push('trail');
    return { ...part, dispose() { events.push('free trail'); part.dispose(); } };
  });
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('fetch', async (url: string) => {
    if (!url.includes('/r16/')) return new Response(null, { status: 404 });
    const path = new URL('../../../pipeline/prototypes/square-board/r16/' + url.split('/').pop(), import.meta.url);
    return new Response(Uint8Array.from(readFileSync(path)).buffer);
  });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => queueMicrotask(() => {
    if (events.at(-1) === stop) controller.abort();
    cb(performance.now());
  }));
  const mark = vi.spyOn(performance, 'mark');
  const result = await addSection('r16', mounted, 'low', controller.signal).catch(error => error);
  expect(events).toEqual(stop === 'ramp' ? ['ramp', 'free ramp'] : ['ramp', 'trail', 'free trail', 'free ramp']);
  expect(mark).not.toHaveBeenCalledWith('r16:build-start');
  expect(result).toBe(controller.signal.reason);
  expect(controller.signal.aborted).toBe(true);
  expect([...mounted.keys()]).toEqual(['brookwood-station']);
});

const staged = ['downtown', 'square-board/brookwood-station', 'square-board/r16']
  .every(d => existsSync(new URL('../../public/data/scene/' + d + '/ground.json', import.meta.url)));

it.skipIf(!staged)('teardown between extension tracks frees the staged rail mesh and reverts the Station', async () => {
  const { stubPage, mountRows } = await import('../terrain/ground-bake.node');
  const { brookwoodGrid } = await import('../city/brookwood');
  const restore = stubPage();
  try {
    const mounted = await mountRows('low', 'brookwood-station');
    const station = mounted.get('brookwood-station')!;
    const before = station.board.geometry.getAttribute('position');
    const controller = new AbortController();
    const disposed = vi.fn();
    const resumed = vi.fn();
    const result = await addSection('r16', mounted, 'low', controller.signal, {
      brookwood: async (m,b) => brookwoodGrid(m,b),
      prepare: function* (_, area) {
        area.northMount!.rails.geometry.addEventListener('dispose', disposed);
        controller.abort();
        yield 'north extension track';
        resumed();
      },
    }).catch(error => error);
    expect(result).toBe(controller.signal.reason);
    expect(mounted.has('r16')).toBe(false);
    expect(station.board.geometry.getAttribute('position')).toBe(before);
    expect(disposed).toHaveBeenCalledTimes(1);
    expect(resumed).not.toHaveBeenCalled();
    for (const area of mounted.values()) area.dispose();
  } finally { restore(); }
}, 30000);
