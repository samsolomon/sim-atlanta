/**
 * The code fingerprint baked downtown streets are checked against (web/ground-bake-code.ts
 * transportBakeCode). The project's Vite config replaces this module with the hash; without that
 * config this placeholder matches no bake, and the streets build in the browser.
 */
const code: string = 'unhashed';
export default code;
