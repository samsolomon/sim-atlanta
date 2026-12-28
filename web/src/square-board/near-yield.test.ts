import { existsSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import * as slice from '../core/slice';
import * as norcross from '../city/norcross-north-study';
import { northExtensionRequests } from '../city/midtown-marta-rail';
import * as ramp from '../city/i85-ramp-study';
import * as trail from '../city/northeast-trail-study';
import { addSection, type Area, type Board } from './sections';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each(['ramp', 'trail'])('cancelling after the %s frees the unfinished row before the next stage', async stop => {
  const controller = new AbortController();
  const mounted = new Map<Board, Area>([['brookwood-station', {} as Area]]);
  const driver = vi.spyOn(slice, 'runBudgeted');
  vi.spyOn(slice, 'sliceBudget').mockReturnValue(rest => rest);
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
  vi.stubGlobal('location', { search: '?trace=r16' });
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
  // Motion and concurrent shares below the cap pass through unchanged.
  const budget = driver.mock.calls[0][1].budgetMs;
  expect([1, 2, 4, 6, 8, 9, 25].map(rest => budget(rest))).toEqual([1, 2, 4, 6, 8, 8, 8]);
  expect([...mounted.keys()]).toEqual(['brookwood-station']);
});

const staged = ['downtown', 'square-board/brookwood-station', 'square-board/r16']
  .every(d => existsSync(new URL('../../public/data/scene/' + d + '/ground.json', import.meta.url)));

it.skipIf(!staged).each(['extension', 'Norcross', 'replaced line', 'replaced Station'])('%s failure frees the staged rail mesh and reverts the Station', async stop => {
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
    const driver = vi.spyOn(slice, 'runBudgeted');
    if (stop === 'Norcross' || stop === 'extension') {
      vi.stubGlobal('location', { search: '' });
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => queueMicrotask(() => cb(performance.now())));
    }
    if (stop === 'Norcross') {
      const original = norcross.norcrossNorthRailSteps;
      vi.spyOn(norcross, 'norcrossNorthRailSteps').mockImplementation(function* (...args) {
        const steps = original(...args);
        for (;;) {
          const step = steps.next();
          if (step.done) {
            step.value.mesh.geometry.addEventListener('dispose', disposed);
            return step.value;
          }
          if (step.value === 'Norcross rails') controller.abort();
          yield step.value;
        }
      });
    }
    const validate = vi.fn();
    const result = await addSection('r16', mounted, 'low', controller.signal, {
      validate,
      ready: built => {
        if (stop === 'replaced line' && built.get('r16')?.northMount) {
          return Promise.resolve().then(() => { validate.mockImplementation(() => { throw Error('R16 lost the North Line'); }); });
        }
        if (stop === 'replaced Station' && built.get('r16')?.northMount) {
          return Promise.resolve().then(() => { mounted.set('brookwood-station', Object.create(station)); });
        }
      },
      brookwood: async (m,b) => brookwoodGrid(m,b),
      prepare: function* (_, area) {
        area.northMount!.rails.geometry.addEventListener('dispose', disposed);
        if (stop === 'replaced Station' || stop === 'replaced line') return;
        controller.abort();
        yield 'north extension track';
        resumed();
      },
    }).catch(error => error);
    if (stop === 'replaced Station') expect(result instanceof Error && result.message).toBe('R16 lost the Station');
    else if (stop === 'replaced line') expect(result instanceof Error && result.message).toBe('R16 lost the North Line');
    else {
      expect(controller.signal.aborted).toBe(true);
      expect(result).toBe(controller.signal.reason);
    }
    if (stop === 'extension') {
      const boundary = driver.mock.calls.at(-1)![1].breakFrame;
      expect(boundary?.('north extension track')).toBe(true);
      expect(boundary?.('north extension tops')).toBe(false);
    }
    expect(mounted.has('r16')).toBe(false);
    expect(station.board.geometry.getAttribute('position')).toBe(before);
    expect(disposed).toHaveBeenCalledTimes(1);
    expect(resumed).not.toHaveBeenCalled();
    for (const area of mounted.values()) area.dispose();
  } finally { restore(); }
}, 30000);

it.skipIf(!staged)('mounts R16 when the Station never had a North Line', async () => {
  const { stubPage, mountRows } = await import('../terrain/ground-bake.node');
  const { brookwoodGrid } = await import('../city/brookwood');
  const restore = stubPage();
  try {
    const mounted = await mountRows('low', 'brookwood-station');
    try {
      const request = northExtensionRequests(() => undefined)();
      await addSection('r16', mounted, 'low', new AbortController().signal, {
        brookwood: async (m, b) => brookwoodGrid(m, b),
        validate: request.validate,
        prepare: function* (_, area) { yield* request.prepare(area.northMount!.rails); },
      });
      expect(mounted.has('r16')).toBe(true);
      const row = mounted.get('r16') as import('./sections').TrafficArea;
      row.northMount!.disposeBuildings();
      // The running traffic copies roadHeight before the replacement routes are ready.
      // A Peachtree axle can still be north of the cut while the car straddles it.
      const { city, roadHeight } = row.connectorBoard;
      const road = city.roads.find(r => r.name === 'Peachtree Road Northeast'
        && r.pts.some(([x, z]) => Math.abs(x + 197.1) < .05 && z === -5700))!;
      const link = city.roads.find(r => r.cls === 'motorway' && r.sub === 'link'
        && Math.abs(r.pts[0][0] - 996.63) < .05 && Math.abs(r.pts[0][1] + 5810.29) < .05)!;
      const [x, z] = link.pts[Math.floor(link.pts.length / 2)];
      const sample = () => [roadHeight(-197.1, -5701, road), roadHeight(x, z, link)];
      const heights = sample();
      expect(heights.every(Number.isFinite)).toBe(true);
      const ground = row.terrainTriangles.geometry;
      expect(row.terrainTriangles.carvedYields.length).toBeGreaterThan(0);
      expect(ground.hasAttribute('normal')).toBe(true);
      expect(ground.hasAttribute('uv')).toBe(true);
      mounted.delete('r16');
      row.dispose();
      expect(row.terrainTriangles.carvedYields).toHaveLength(0);
      expect(ground.hasAttribute('normal')).toBe(false);
      expect(ground.hasAttribute('uv')).toBe(false);
      expect(sample()).toEqual(heights);
    } finally { for (const area of [...mounted.values()].reverse()) area.dispose(); }
  } finally { restore(); }
}, 30000);
