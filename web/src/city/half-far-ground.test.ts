import { afterEach, expect, it, vi } from 'vitest';
import { CanvasTexture, MeshLambertMaterial, type WebGLRenderer } from 'three';
import { sliceInput } from '../core/slice';
import { distanceToBoard, halfAt, HalfFarGround } from './half-far-ground';

const bounds = { minX: -1000, minZ: -4900, maxX: 1800, maxZ: -4100 };
const far = { x: 1300, z: -6150 }, near = { x: 0, z: -4500 };
const image = (width: number, height = width) => ({ width, height } as HTMLCanvasElement);
const texture = (width: number) => new CanvasTexture(image(width));
const frame = () => ({ initTexture: vi.fn(), getContext: () => ({ isContextLost: () => false, NO_ERROR: 0, getError: () => 0 }) });
const prior = { ...sliceInput };
afterEach(() => { Object.assign(sliceInput, prior); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('uses distance to the nearest board point and retains the current size in the hysteresis band', () => {
  expect(distanceToBoard(near, bounds)).toBe(0);
  expect(distanceToBoard(far, bounds)).toBe(1250);
  expect(distanceToBoard({x: 2100, z: -5300}, bounds)).toBe(500);
  expect([900,901,1200,1201].map(d => halfAt(d))).toEqual([false,false,false,true]);
  expect([900,901,1200,1201].map(d => halfAt(d,true))).toEqual([false,true,true,true]);
});

function setup() {
  const trial = new HalfFarGround(far);
  const old = texture(2), material = new MeshLambertMaterial({ map: old });
  const areas = new Map([['row', {board: {material}}]]);
  const renderer = frame();
  const paint = vi.fn(function* (half: boolean) { yield 'land'; return texture(half ? 2 : 4); });
  trial.register(material, bounds, true, paint, map => { material.map = map; });
  function tick(p = near, frames = 1) {
    for (let i = 0; i < frames; i++) trial.frame(p, areas, renderer as unknown as WebGLRenderer);
  }
  return { trial, areas, old, material, renderer, paint, tick };
}

it('defers work during input and inertia, then uploads before retiring the old map', () => {
  const {old, material, renderer, paint, tick} = setup();
  const retired = vi.spyOn(old, 'dispose');
  sliceInput.dragging = true;
  tick();
  sliceInput.dragging = false;
  sliceInput.inputAt = performance.now();
  tick();
  expect(paint).not.toHaveBeenCalled();
  sliceInput.inputAt = -Infinity;
  renderer.initTexture.mockImplementation(() => {
    expect(material.map).toBe(old);
    expect(retired).not.toHaveBeenCalled();
  });
  tick(near, 5);
  expect(material.map!.image.width).toBe(4);
  expect(retired).toHaveBeenCalledOnce();
  renderer.initTexture.mockReset();
  tick(far, 5);
  expect(material.map!.image.width).toBe(2);
});

it('cancels a staged replacement on movement, season change or eviction', () => {
  const { areas, old, material, renderer, paint, tick } = setup();
  tick();
  sliceInput.dayOfYear++;
  tick();
  expect(paint).toHaveBeenCalledTimes(2);
  tick(far);
  tick();
  areas.clear();
  tick(near, 5);
  expect(material.map).toBe(old);
  expect(renderer.initTexture).not.toHaveBeenCalled();
});

it('keeps the old map after upload failure', () => {
  const { old, material, renderer, tick } = setup();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  renderer.initTexture.mockImplementation(() => { throw Error('no storage'); });
  tick(near, 5);
  expect(material.map).toBe(old);
  expect(renderer.initTexture).toHaveBeenCalledOnce();
});

it('replays east repairs on a resized canvas and removes them from the current generation', () => {
  const {trial, material, tick} = setup();
  vi.stubGlobal('document', {createElement: () => ({getContext: () => ({drawImage() {}})})});
  const widths: number[] = [];
  const undo = trial.repair(material, c => widths.push(c.width));
  tick(far, 5);
  tick(near, 5);
  const patched = material.map!.image;
  undo();
  tick(near, 5);
  expect(widths).toEqual([2,4]);
  expect(material.map!.image).not.toBe(patched);
  expect(material.map!.image.width).toBe(4);
});

it('undoes a mixed join against the promoted paint after the other board leaves', () => {
  const { trial, areas, material, tick } = setup();
  vi.stubGlobal('document', {createElement: () => ({getContext: () => ({drawImage() {}})})});
  const north = new MeshLambertMaterial({ map: texture(2) });
  areas.set('north', {board: {material: north}});
  trial.register(north, { ...bounds, minZ: -6900, maxZ: -6100 }, true, function* () {
    throw Error('the distant neighbour should stay small');
  }, map => { north.map = map; });
  const undo = trial.join(north, material);
  tick(near, 10);
  expect(north.map!.image.height).toBe(2 + 8);
  expect(material.map!.image.height).toBe(4 + 16);
  expect(material.map!.repeat.y).toBe(4 / 20);
  areas.delete('north');
  undo();
  tick(near, 5);
  expect(material.map!.image.height).toBe(4);
  expect(material.map!.repeat.y).toBe(1);
});

it('lets new rows mount during sustained Follow but holds swaps and pauses during a drag', () => {
  const trial = new HalfFarGround(far, undefined, () => true);
  sliceInput.inputAt = performance.now();
  expect(trial.moving).toBe(true);
  expect(trial.pauseMount).toBe(false);
  sliceInput.dragging = true;
  expect(trial.pauseMount).toBe(true);
});
