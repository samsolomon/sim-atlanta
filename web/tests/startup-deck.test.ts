import { expect, it, vi } from 'vitest';
declare const __CITY_STRIP__: boolean;

// Import the two City consumers with the visitor flags. Even evaluating
// the viaduct module parses its mesh and looks up the palette.
const loaded = vi.hoisted(() => vi.fn());
vi.mock('../src/terrain/i85-viaduct', async importOriginal => {
  loaded();
  return importOriginal();
});

it('keeps the East S1 deck out of strip-off City startup', async () => {
  expect(__CITY_STRIP__).toBe(false);
  await Promise.all([import('../src/square-board/sections'), import('../src/city/east-far')]);
  expect(loaded).not.toHaveBeenCalled();
}, 30_000);

it('packs a roof body once across cars and garages', async () => {
  const forms = await import('../src/city/parked-forms');
  const build = vi.spyOn(forms, 'lightCarGeometry');
  try {
    const { appendLightCar } = await import('../src/city/parked-cars');
    const { Builder } = await import('../src/vignette/geom');
    const body = { body: 'sedan', paint: '#ffffff', x: 0, y: 0, z: 0, turn: 0 } as const;
    const first = new Builder(), next = new Builder();
    appendLightCar(first, body);
    appendLightCar(next, { ...body, x: 4, paint: '#000000' });
    expect(build).toHaveBeenCalledTimes(1);
    expect(next.pos[0]).toBeCloseTo(first.pos[0] + 4);
    expect(next.col).not.toEqual(first.col);
    first.release();
    next.release();
  } finally {
    build.mockRestore();
  }
});
