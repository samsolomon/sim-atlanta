// Runs inside the browser, via CDP Runtime.evaluate.
export async function readFrame() {
  const { camera, controls, scene, renderer } = window.__cityDev;
  const { Frustum, Matrix4, Vector3, Sphere } = await import('/node_modules/.vite/deps/three.js');
  const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const rendered = new Set();
  const original = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (cam, sc, geometry, material, object, group) {
    if (cam === camera && object.userData.toeRows) rendered.add(object.id);
    return original.call(this, cam, sc, geometry, material, object, group);
  };
  let passes;
  try {
    for (let i = 0; i < 3 && !passes; i++) passes = await __perf.captureDraws({ limit: 0 });
  } finally {
    renderer.renderBufferDirect = original;
  }
  if (!passes?.byPass.main) throw new Error('No main pass captured');
  const rows = [];
  const tiles = new Map();
  const resident = [];
  const nearTiles = [];
  scene.traverse(mesh => {
    if (mesh.isLOD && mesh.nearWorld && mesh.houses) {
      nearTiles.push({ near: mesh.isNear, houses: mesh.houses.length, sample: mesh.houses[0].rings[0][0],
        bulbs: mesh.nearWorld.group.children.flatMap(m => m.userData.toeRows ?? []).reduce((n, t) => n + t.bulbs, 0) });
    }
    if (mesh.userData.toeRows) resident.push(...mesh.userData.toeRows);
  });
  scene.traverseVisible(mesh => {
    if (!mesh.userData.toeRows) return;
    const lod = mesh.parent?.parent?.parent;
    if (!tiles.has(lod?.id)) tiles.set(lod?.id, lod?.houses?.length ?? null);
    const planes = mesh.material.clippingPlanes ?? [];
    for (const t of mesh.userData.toeRows) {
      const crown = new Vector3(t.x, t.y + (t.th ?? 2 + t.s * .6) + 2.455 * t.s, t.z);
      const sphere = new Sphere(crown, 2.5 * t.s + .15);
      const clipped = planes.some(plane => plane.distanceToPoint(crown) < -sphere.radius);
      rows.push({ ...t, tile: lod?.id, submitted: rendered.has(mesh.id),
        inFrame: !clipped && frustum.intersectsSphere(sphere),
        distance: crown.distanceTo(camera.position), fromTarget: Math.hypot(t.x - controls.target.x, t.z - controls.target.z) });
    }
  });
  const r = __perf.report(false);
  const inventory = __perf.inventory();
  return { quality: r.quality, camera: camera.position.toArray(), target: controls.target.toArray(),
    dark: window.__toeNight, bake: __perf.downtownBake, areas: r.areas, buffer: r.renderer.drawingBuffer,
    calls: passes.byPass.main.counted + (passes.byPass.post?.counted ?? 0),
    triangles: passes.byPass.main.tri + (passes.byPass.post?.tri ?? 0),
    programs: r.renderer.programs, geometries: r.renderer.geometries,
    geometryMiB: inventory.total.geometryMB, buildingMiB: inventory.categories?.buildings?.geometryMB,
    passes: passes.byPass, tiles: [...tiles.values()], rows, nearTiles, residentBulbs: resident.reduce((n,t) => n + t.bulbs, 0) };
}
