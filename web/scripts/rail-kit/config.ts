import { defineConfig } from 'vitest/config';
import { groundBakeCodePlugin } from '../../ground-bake-code';

// The runner alone patches the lab. Keep source anchors exact so a lab
// refactor fails visibly instead of displaying the stock model as evidence.
export function patchLab(source: string) {
  const replace = (anchor: string, change: string) => {
    if (source.split(anchor).length !== 2) throw Error('Models hook changed: ' + anchor);
    source = source.replace(anchor, () => change);
  };
  replace('mountLab();', `
    import { loadFixture } from '/scripts/rail-kit/preview.ts';
    const kitParams = new URLSearchParams(location.search);
    const kitFixture = await loadFixture(kitParams);
    let kitStudy;
    mountLab();`);
  replace('  scaleFigure = undefined;', `  scaleFigure = undefined;
    kitStudy = undefined;
    if (kitFixture && !new URLSearchParams(location.search).has('v')) {
      kitStudy = kitFixture(kitParams, low, night);
      cars = kitStudy.meshes;
      track.visible = longTrack.visible = ground.visible = false;
      for (const part of cars) scene.add(part);
      kitStudy.setNight?.(!!night.value);
      return;
    }`);
  replace('  if (cars.length && width < height', '  if (!kitStudy && cars.length && width < height');
  replace('  night.value = on ? 1 : 0;', '  night.value = on ? 1 : 0; kitStudy?.setNight?.(on);');
  return source;
}

// Run from web with --config scripts/rail-kit/config.ts (Vite or Vitest).
export default defineConfig({
  plugins: [groundBakeCodePlugin(), {
    name: 'rail-kit-models',
    apply: 'serve',
    enforce: 'pre',
    transform(source, id) {
      if (id.endsWith('/src/models/main.ts')) return patchLab(source);
    },
  }],
  test: { include: ['scripts/rail-kit/**/*.test.ts'], minWorkers: 1, maxWorkers: 1 },
});
