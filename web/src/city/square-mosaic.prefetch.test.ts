/**
 * The scheduler's prefetch paths in SquareMosaic that need a build to finish or fail: addSection is a
 * stand-in whose builds the test settles by hand, so no data or geometry is involved.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Area, Board, Section, TrafficArea } from '../square-board/sections';
import { SquareMosaic } from './square-mosaic';

interface Build { section: Section; started: boolean; settle: (error?: Error) => void }
const builds: Build[] = [];

vi.mock('../square-board/sections', async importOriginal => {
  const actual = await importOriginal<typeof import('../square-board/sections')>();
  return {
    ...actual,
    /** Takes its turn as the real one does, then waits for the test. */
    addSection: (section: Section, mounted: Map<Board, Area>, _q: unknown, _s: unknown, options?: { turn?: () => Promise<unknown> }) => {
      let settle!: (error?: Error) => void;
      const done = new Promise<void>((resolve, reject) => { settle = error => error ? reject(error) : resolve(); });
      const build: Build = { section, started: false, settle };
      builds.push(build);
      return (async () => {
        await options?.turn?.();
        build.started = true;
        await done;
        const ids: Board[] = section === 'north' || section === 'south' ? [`${section}-band`, `${section}-corner`] : [section];
        return new Map(ids.map(id => {
          const area = { bounds: actual.bounds[id], dispose() { } } as unknown as Area;
          mounted.set(id, area);
          return [id, area];
        }));
      })();
    },
  };
});

let now = 1000;
beforeEach(() => { builds.length = 0; now = 1000; vi.spyOn(performance, 'now').mockImplementation(() => now); });
afterEach(() => vi.restoreAllMocks());

const settled = () => new Promise(r => setTimeout(r, 0));
const asked = () => builds.map(b => b.section);

function stage() {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true);
  const failures: Section[] = [];
  const at = (z: number) => mosaic.approach(0, z, 'low', new AbortController().signal, () => { }, d => failures.push(d));
  /** A 600 m/s pan south, still short of the south band's own reach: only the heading asks for it. */
  const panSouth = () => { at(200); now += 100; at(260); };
  return { mosaic, failures, at, panSouth };
}

it('asks again when a prefetched row’s parent mounts, though the camera has stopped', async () => {
  const { panSouth } = stage();
  panSouth();
  expect(asked()).toEqual(['south']);
  await settled();
  builds[0].settle();
  await settled();
  expect(asked()).toEqual(['south', 'summerhill-north']);
});

it('drops a prefetch the camera stopped heading for before its turn, quietly', async () => {
  const { failures, at, panSouth } = stage();
  // The north section takes the first turn and keeps it.
  at(-1200);
  await settled();
  expect([asked(), builds[0].started]).toEqual([['north'], true]);
  now += 1000;
  panSouth();
  await settled();
  const south = builds.find(b => b.section === 'south')!;
  expect(south.started).toBe(false);
  // The camera goes back north and the heading runs out before the turn comes free.
  now += 5000;
  at(-1200);
  builds[0].settle();
  await settled();
  await settled();
  expect(south.started).toBe(false);
  expect(failures).toEqual([]);
});

it('retries East S1 after a module download TypeError when the notice is used', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  const failures: Section[] = [];
  mosaic.patches.set('north-band', { dispose() {} } as TrafficArea);
  mosaic.areas.set('brookwood-station', {} as TrafficArea);
  mosaic.approach(2500, -6100, 'low', new AbortController().signal, () => {}, d => failures.push(d));
  await settled();
  builds[0].settle(new TypeError('Failed to fetch module'));
  await settled();
  expect(failures).toEqual(['east-s1']);
  mosaic.retryFailed();
  expect(asked()).toEqual(['east-s1', 'east-s1']);
  await settled();
  builds[1].settle();
  await mosaic.idle();
  expect(mosaic.patches.has('east-s1')).toBe(true);
  mosaic.dispose();
});

it('leaves a failed prefetch without a notice, and loads it when the camera arrives', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => { });
  const { mosaic, failures, at, panSouth } = stage();
  panSouth();
  await settled();
  builds[0].settle(new Error('offline'));
  await settled();
  expect(failures).toEqual([]);
  expect(warn).toHaveBeenCalled();
  // Heading there again soon doesn't fetch it again.
  const before = builds.length;
  now += 100; panSouth();
  expect(asked().slice(before)).toEqual([]);
  // Arriving does.
  now += 5000;
  at(900);
  expect(asked().slice(before)).toContain('south');
  mosaic.dispose();
});

it('asks for R16 on a zoom-in toward it, not on a step a stalled frame made look like a jump', () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true);
  const station = { bounds: { minX: -1000, maxX: 1800, minZ: -5700, maxZ: -4900 }, dispose() {} } as unknown as TrafficArea;
  mosaic.areas.set('brookwood-station', station);
  const at = (orbitM: number) => mosaic.approach(0, -2100, 'low', new AbortController().signal, () => { }, () => { },
    () => ({ orbitM, inView: () => true }));
  // A normal zoom must wait until City has published the Station patch.
  at(6600); now += 100; at(6000);
  expect(asked()).not.toContain('r16');
  mosaic.patches.set('brookwood-station', station);
  now += 5000; at(10545); now += 22; at(9695);
  expect(asked()).not.toContain('r16');
  now += 5000; at(6600); now += 100; at(6000);
  expect(asked()).toContain('r16');
  mosaic.dispose();
});

it.skipIf(process.env.CITY_FREE_CAMERA !== '1')('continues a stopped pan through all north parents without scheduling a jump', async () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  mosaic.freeCamera = true;
  const jumps: unknown[] = [];
  mosaic.remember(400, -6100);
  expect(mosaic.pendingTarget).toBeUndefined();
  mosaic.approach(400, -6100, 'low', new AbortController().signal, (_, target) => {
    if (target) jumps.push(target);
  }, () => { throw Error('unexpected failure'); });
  for (const section of ['north', 'midtown-south', 'midtown-central', 'midtown-upper', 'brookwood-south', 'brookwood-station', 'r16']) {
    await settled();
    expect(builds.at(-1)?.section).toBe(section);
    builds.at(-1)!.settle();
  }
  await mosaic.idle();
  expect(mosaic.areas.has('r16')).toBe(true);
  expect(jumps).toEqual([]);
});

it.skipIf(process.env.CITY_FREE_CAMERA !== '1')('continues a south request only while the camera still wants it', async () => {
  const { mosaic, at } = stage();
  mosaic.freeCamera = true;
  at(1350);
  await settled();
  now += 6000;
  at(0);
  builds[0].settle();
  await mosaic.idle();
  expect(asked()).toEqual(['south']);
  at(1350);
  expect(asked()).toEqual(['south', 'summerhill-north']);
  builds[1].settle();
  await mosaic.idle();
});
