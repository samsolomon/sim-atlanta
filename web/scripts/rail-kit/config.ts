import { buildFlags } from '../../build-flags';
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
    // The app rewrites v to model and fills in cq400 before it imports Models.
    const kitParams = new URL(performance.getEntriesByType('navigation')[0]?.name ?? location.href).searchParams;
    const kitFixture = await loadFixture(kitParams);
    let kitStudy;
    mountLab();`);
  // Run after the lab clears the previous model's controls. Models also
  // writes its default model a second time just before calling resize().
  replace('function resize() {', `function keepStudyUrl() {
    if (!kitStudy) return;
    const url = new URL(location.href);
    if (url.searchParams.get('model') === 'cq400') {
      url.searchParams.delete('model');
      history.replaceState(history.state, '', url);
    }
  }
  function resize() {
    keepStudyUrl();`);
  const reset = "  document.getElementById('rendering')!.hidden = !RENDERINGS[model] && model !== 'lineup';";
  replace(reset, `${reset}
    const leavingStudy = !!kitStudy;
    kitStudy = undefined;
    if (leavingStudy) setNight(!!night.value);
    if (kitFixture && model === 'cq400') {
      kitStudy = kitFixture(kitParams, low, night);
      keepStudyUrl();
      cars = kitStudy.meshes;
      track.visible = longTrack.visible = ground.visible = false;
      for (const part of cars) scene.add(part);
      const extent = Math.ceil(new THREE.Box3().setFromObject(cars[0]).getSize(new THREE.Vector3()).length() / 2) + 60;
      sun.position.set(-18, 30, 22).multiplyScalar(extent / 20);
      Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, far: extent * 6 });
      sun.shadow.camera.updateProjectionMatrix();
      document.getElementById('title').textContent = kitStudy.title;
      document.getElementById('blurb').textContent = 'Illustrative rail study with a CQ400 for scale.';
      for (const id of ['lines', 'roles', 'platforms', 'motion']) document.getElementById(id).hidden = true;
      setNight(!!night.value);
      return;
    }`);
  replace('  if (cars.length && width < height', '  if (!kitStudy && cars.length && width < height');
  replace('  trees?.update?.(dt, camera);', '  trees?.update?.(dt, camera); kitStudy?.update?.(camera.position);');
  replace('  night.value = on ? 1 : 0;', '  night.value = on ? 1 : 0; kitStudy?.setNight?.(on);');
  // Add cool fill for long night studies. Restore the lab's normal lights
  // when leaving a fixture via the picker.
  replace('  trees?.setNight?.(night.value);', `  trees?.setNight?.(night.value);
    if (kitStudy && on) {
      hemi.color.set('#8ea5de');
      hemi.intensity = 1.15;
      sun.intensity = 0.35;
    }`);
  replace('  const preset = presets[activePreset];', `  const preset = kitStudy && activePreset === '¾ front'
      ? { ...presets[activePreset], pos: kitParams.has('whole') ? [0, 90, 8] : [-12, 14, 30], target: [0, 0, 0] }
      : presets[activePreset];`);
  return source;
}

// Run from web with --config scripts/rail-kit/config.ts (Vite or Vitest).
export default defineConfig({
  define: buildFlags,
  // Discover the lazy fixture dependency before app URL normalization.
  // A late Vite reload would turn the implicit CQ400 into an explicit pick.
  optimizeDeps: { include: ['three/addons/utils/BufferGeometryUtils.js'] },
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
