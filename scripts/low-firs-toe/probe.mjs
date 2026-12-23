// Vite-only experiments. This plugin is never loaded by the app's normal config.
export function toeProbe() {
  function replace(source, before, after) {
    if (!source.includes(before)) throw new Error('Probe anchor missing: ' + before);
    return source.replace(before, after);
  }
  return {
    name: 'low-firs-toe-probe',
    enforce: 'pre',
    transform(source, id) {
      if (id.endsWith('/src/city/city.ts')) {
        return replace(source, '    const night = atm.dark;', '    const night = atm.dark;\n    globalThis.__toeNight = night;');
      }
      if (id.endsWith('/src/city/holiday-lights.ts')) {
        if (source.includes('const count = Math.round(turns *')) {
          return replace(source, '  if (fir && remaining >= 3) pineSpiral(fir, yard, remaining);', `  if (fir && remaining >= 3) {
    const before = yard.pos.length;
    pineSpiral(fir, yard, remaining);
    (glow.toeRows ??= []).push({ ...fir, house: p.id, bulbs: (yard.pos.length - before) / 9 });
  }`);
        }
        source = replace(source, '  const n = spiralBulbs(turns, t.s);', `  const n = spiralBulbs(turns, t.s);
  const count = thin && toeVariant === 'sparse' ? Math.ceil(n / 2) : n;`);
        source = replace(source, 'for (let i = 0; i < n; i++) {\n    const f = (i + .5) / n', 'for (let i = 0; i < count; i++) {\n    const f = (i + .5) / count');
        source = replace(source, 'type V3 = number[];', `type V3 = number[];
const toeVariant = new URLSearchParams(globalThis.location?.search).get('toeVariant');`);
        return replace(source, '              for (const t of yardFirs ?? []) pineSpiral(t, glow, true);', `              for (const t of yardFirs ?? []) {
                const camera = globalThis.__cityDev?.camera.position;
                const centreY = t.y + (t.th ?? 2 + t.s * .6) + 2.455 * t.s;
                const inRange = toeVariant !== 'range' || Math.hypot(t.x - camera.x, centreY - camera.y, t.z - camera.z) <= 225;
                const litNow = toeVariant !== 'night' || globalThis.__toeNight > 0;
                const target = toeVariant === 'merge' ? (glow.toeBatch ??= new Builder()) : glow;
                const before = target.pos.length;
                if (inRange && litNow) pineSpiral(t, target, true);
                (target.toeRows ??= []).push({ ...t, house: b.id, bulbs: (target.pos.length - before) / 9 });
              }`);
      }
      if (id.endsWith('/src/vignette/world.ts')) {
        return replace(source, '    this.group.add(mesh);\n    const cm = instanced', `    mesh.userData.toeRows = stringLights?.toeRows;
    this.group.add(mesh);
    const batch = stringLights?.toeBatch;
    if (batch?.pos.length) {
      const geometry = batch.geometry();
      const count = geometry.getAttribute('position').count;
      geometry.setAttribute('aStyle', new THREE.Float32BufferAttribute(new Float32Array(count).fill(-6), 1));
      geometry.setAttribute('aBase', new THREE.Float32BufferAttribute(new Float32Array(count), 1));
      if (this.pack) compactAttributes(geometry);
      const spirals = new THREE.Mesh(geometry, mat);
      spirals.name = 'yard fir spiral batch';
      spirals.castShadow = spirals.receiveShadow = true;
      spirals.userData.building = true;
      spirals.userData.toeRows = batch.toeRows;
      this.group.add(spirals);
    }
    const cm = instanced`);
      }
    },
  };
}
