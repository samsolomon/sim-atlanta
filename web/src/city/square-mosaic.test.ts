import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { bounds, isWhiteRow } from '../square-board/sections';
import { fullBoardFrame, looksNorth, mosaicPlinth, mountedBounds, nearestPoint, nearSection, northLookM, SquareMosaic } from './square-mosaic';

it('clamps the camera and walnut base to the same available ground during a partial load', () => {
  const rects = [bounds.downtown, bounds['north-band'], bounds['north-corner']];
  const base = mosaicPlinth(rects, -48);
  base.updateMatrixWorld(true);
  function covers(x: number, z: number) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(base).length > 0;
  }
  try {
    expect(covers(1790, -1690)).toBe(true);
    expect(covers(1500, -900)).toBe(true);
    expect(covers(1500, 0)).toBe(false);
    expect(covers(1500, 900)).toBe(false);
    expect(nearestPoint(rects, 1500, -900)).toEqual({ x: 1500, z: -900 });
    expect(nearestPoint(rects, 1500, 0)).toEqual({ x: 1000, z: 0 });
    for (const [x, z] of [[-1000, -1700], [1800, -1700], [-1000, 1100], [1800, 1100]]) {
      expect(nearestPoint(Object.values(bounds), x, z)).toEqual({ x, z });
    }
  } finally { base.geometry.dispose(); base.material.dispose(); }
});

it('clips canopy to the mounted rows, so a missing north row leaves no crowns past the walnut lip', () => {
  const lip = 8;
  // The full board: south and east rows are white-floor and not part of it (they load only when wanted).
  const full = Object.entries(bounds).filter(([id]) => !isWhiteRow(id)).map(([, r]) => r);
  // Brookwood station failed to load: the board, and its canopy, end at brookwood-south.
  const station = full.filter(r => r !== bounds.r16);
  const partial = station.filter(r => r !== bounds['brookwood-station']);
  for (const [rects, north] of [[full, -6500], [station, -5700], [partial, -4900]] as const) {
    const clip = mountedBounds([...rects]);
    expect(clip).toEqual({ minX: -1000, maxX: 1800, minZ: north, maxZ: 1100 });
    const base = mosaicPlinth([...rects], -48);
    const box = new THREE.Box3().setFromObject(base);
    try {
      expect(box.min.x).toBe(clip.minX - lip); expect(box.max.x).toBe(clip.maxX + lip);
      expect(box.min.z).toBe(clip.minZ - lip); expect(box.max.z).toBe(clip.maxZ + lip);
    } finally { base.geometry.dispose(); base.material.dispose(); }
  }
});

it('requests only the section within reach of the camera, including the short King corner', () => {
  for (const [x, z, direction] of [[0, -260, null], [0, -1200, 'north'], [100, -1199, null],
  [1500, -570, 'north'], [1600, 620, 'south'], [-250, 600, 'south'], [1500, 0, null]] as const) {
    expect(nearSection('north', x, z)).toBe(direction === 'north');
    expect(nearSection('south', x, z)).toBe(direction === 'south');
  }
});

it('frames the default board as the tilted diorama to its loaded edge, too far off to load R16', () => {
  const north = bounds['brookwood-station'].minZ;
  for (const aspect of [16 / 9, 1.6, 1, 390 / 844, 0.1]) {
    const frame = fullBoardFrame(1100, north, true, aspect);
    expect(frame).toEqual({ azimuth: -15, tilt: 35, targetZ: -2300,
      distance: Math.max(6800 * 2.95, 11700 / Math.max(.25, aspect)) });
    expect(looksNorth(frame.distance, () => true)).toBe(false);
  }
  // Show full board frames the whole rectangle, R16 included.
  expect(fullBoardFrame(1100, bounds.r16.minZ, true, 1.6)).toMatchObject({ targetZ: -2700, distance: 7600 * 2.95 });
  expect(looksNorth(northLookM, () => true)).toBe(true);
});

it('SquareMosaic.loads names only the areas the board will load (white placeholder)', async () => {
  {
    const { SquareMosaic } = await import('./square-mosaic');
    const square = new SquareMosaic('/data', false), midtown = new SquareMosaic('/data', true);
    expect(square.loads('king')).toBe(true);
    expect(square.loads('midtown-south')).toBe(false);
    expect(midtown.loads('midtown-south')).toBe(true);
    expect(midtown.loads('r16')).toBe(true);
    expect(midtown.loads('downtown')).toBe(false);
    expect(midtown.loads('nowhere')).toBe(false);
  }
});

it('counts a south row as on the board, and holds a follow into it, only when it loads south rows', () => {
  // Loads that never finish: what is asked for, and what a follow waits on.
  vi.stubGlobal('fetch', () => new Promise(() => { }));
  vi.stubGlobal('location', { search: '' });
  try {
    const inRow = { x: 400, z: 1300 };
    for (const south of [true, false]) {
      const mosaic = new SquareMosaic('/data', true, undefined, undefined, south);
      expect(mosaic.bounds.maxZ).toBe(south ? 1500 : 1100);
      expect(mosaic.pending(inRow)).toBe(false);
      // A followed vehicle in the row, with the camera downtown and no south band yet.
      mosaic.seek(inRow);
      mosaic.approach(0, 0, 'low', new AbortController().signal, () => { }, () => { });
      expect(mosaic.pending(inRow), `south ${south}`).toBe(south);
    }
  } finally { vi.unstubAllGlobals(); }
});

it('does not hold a south row for the full board, which never includes it', () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true);
  mosaic.requestFullBoard(false);
  expect(mosaic.holds('south-band')).toBe(true);
  expect(mosaic.holds('summerhill-north')).toBe(false);
  mosaic.seek({ x: 400, z: 1300 });
  expect(mosaic.holds('summerhill-north')).toBe(true);
});

it('heads for a south row from the pan before the target reaches it, only when streaming and not held back', () => {
  vi.stubGlobal('fetch', () => new Promise(() => { }));
  vi.stubGlobal('location', { search: '' });
  let now = 1000;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  try {
    for (const [south, paused] of [[true, false], [true, true], [false, false]] as const) {
      const mosaic = new SquareMosaic('/data', true, undefined, undefined, south);
      mosaic.prefetchPaused = paused;
      const at = (z: number) => mosaic.approach(0, z, 'low', new AbortController().signal, () => { }, () => { });
      at(200); now += 100; at(260);
      // 600 m/s: a second on, the target stands within the row's reach; the target itself is 540 m short.
      expect(mosaic.reaches('summerhill-north', 0, 260)).toBe(false);
      expect(mosaic.holds('summerhill-north'), `south ${south}, paused ${paused}`).toBe(south && !paused);
      now += 5000;
      expect(mosaic.holds('summerhill-north')).toBe(false);
      now += 100;
    }
  } finally { clock.mockRestore(); vi.unstubAllGlobals(); }
});

it('ranks a section asked for only as a prefetch behind one the camera asks for now', () => {
  vi.stubGlobal('fetch', () => new Promise(() => { }));
  vi.stubGlobal('location', { search: '' });
  let now = 1000;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  try {
    const mosaic = new SquareMosaic('/data', true, undefined, undefined, true);
    const rank = (s: string) => (mosaic as unknown as { rank(s: string): { priority: number } }).rank(s).priority;
    const at = (z: number) => mosaic.approach(0, z, 'low', new AbortController().signal, () => { }, () => { });
    // Panning south from well short of the south band's reach: the band is only wanted for row 1 ahead.
    at(200); now += 100; at(260);
    expect(rank('south')).toBe(2);
    // The camera arrives: the row's reach asks for the band now.
    now += 100; at(900);
    expect(rank('south')).toBe(1);
  } finally { clock.mockRestore(); vi.unstubAllGlobals(); }
});

it.skipIf(process.env.CITY_FREE_CAMERA !== '1')('limits an orbit to enabled sections independently of coverage and white attachment', () => {
  for (const [midtown, south, east] of [[true, true, true], [true, true, false], [true, false, false], [false, false, false]] as const) {
    const m = new SquareMosaic('/data', midtown, undefined, undefined, south, east);
    m.areas.set('downtown', { bounds: bounds.downtown } as never);
    const north = midtown ? -6500 : -1700, bottom = south ? 1500 : 1100, right = east ? 3500 : 1800;
    expect(m.orbitPoint(5000, -8000)).toEqual({ x: right, z: north });
    expect(m.orbitPoint(-2000, 2000)).toEqual({ x: -1000, z: bottom });
    expect(m.orbitPoint(1600, -1500)).toEqual({ x: 1600, z: -1500 });
    expect(m.point(1600, -1500)).toEqual({ x: 1000, z: -1300 });
    expect(m.orbitPoint(2200, -6000)).toEqual({ x: east ? 2200 : 1800, z: midtown ? -6000 : -1700 });
  }
});
