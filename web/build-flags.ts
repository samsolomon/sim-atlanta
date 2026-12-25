/** Compile-time flags the app's code reads. vite.config.ts and every browser test that starts its own
 * Vite server share these: City stops with a ReferenceError when one is missing. */
export const buildFlags = { __CITY_STRIP__: false };
