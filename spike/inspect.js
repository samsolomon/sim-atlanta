(() => {
  const d = window.__cityDev; if (!d) return 'no __cityDev';
  const { scene, renderer } = d;
  const groups = new Map(); let meshes = 0, inst = 0;
  const h = s => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return (x >>> 0).toString(16); };
  scene.traverse(o => {
    if (!(o.isMesh || o.isLine || o.isPoints) || !o.geometry) return;
    meshes++; if (o.isInstancedMesh) inst++;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let bytes = 0; for (const a of Object.values(o.geometry.attributes)) bytes += a.array?.byteLength ?? 0; if (o.geometry.index) bytes += o.geometry.index.array.byteLength;
    for (const m of mats) {
      const key = m.type + '|' + (m.customProgramCacheKey ? m.customProgramCacheKey() : '') + '|' + (m.onBeforeCompile ? h(m.onBeforeCompile.toString()) : '') + '|' + JSON.stringify(m.defines ?? {});
      const g = groups.get(key) ?? { key, meshes: 0, mats: new Set(), bytes: 0, attrs: new Set(), inst: 0, names: new Set() };
      g.meshes++; g.mats.add(m.uuid); g.bytes += bytes / mats.length; if (o.isInstancedMesh) g.inst++;
      for (const k of Object.keys(o.geometry.attributes)) g.attrs.add(k);
      if (g.names.size < 4) g.names.add((o.name || o.parent?.name || '?') + ':' + (m.name || ''));
      groups.set(key, g);
    }
  });
  const out = [...groups.values()].sort((a, b) => b.bytes - a.bytes).map(g => ({ key: g.key.slice(0, 120), meshes: g.meshes, mats: g.mats.size, MB: +(g.bytes / 1048576).toFixed(1), inst: g.inst, attrs: [...g.attrs].join(','), names: [...g.names].join(' ; ') }));
  return { meshes, inst, programs: renderer.info.programs.length, groups: out.length, top: out.slice(0, 60) };
})()
