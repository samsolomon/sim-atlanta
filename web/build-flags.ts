/** Compile-time flags the app's code reads. vite.config.ts and every browser test that starts its own
 * Vite server share these: City stops with a ReferenceError when one is missing. */
export const buildFlags = {
  __CITY_FREE_CAMERA__: process.env.CITY_FREE_CAMERA === '1',
  __CITY_STRIP__: false,
  __ATLANTIC_DECK__: process.env.CITY_ATLANTIC_DECK !== '0',
  __CITY_STRIP_TEST__: false,
  __CITY_STRIP_PIN__: 'undefined',
  __LOW_PAINT_PROOF__: process.env.VITEST ? 'globalThis.__LOW_PAINT_PROOF__' : 'undefined',
  __CITY_STRIP_MASK__: 'undefined',
  __ROOF_BODIES__: 'undefined',
  __R16_VERIFIED__: false,
  __S1_BOUND__: 'undefined',
};
