import * as THREE from 'three';

// Atlantic Station can install the building hook before its row mounts.
// Keep a single owner for each draw range.
const installed = new WeakSet<THREE.Mesh>();

// A row is 2.8 km wide. Its sphere can cover the camera even when the
// entire row lies behind the view. Compare the actual mesh bounds to
// the camera volume in mesh space. Only the colour pass can skip
// the draw. Shadow maps, picking and far-board swaps keep the full mesh.
export function cullRowMesh(mesh: THREE.Mesh, planes = false) {
  if (installed.has(mesh)) return;
  installed.add(mesh);
  const frustum = planes ? new THREE.Frustum() : undefined;
  const local = new THREE.Matrix4(), view = new THREE.Box3();
  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  let saved: number;
  mesh.onBeforeRender = function brookwoodRowView(...args) {
    before.apply(this, args); // Bare branches register their ink on the first draw.
    const [, , camera, geometry] = args;
    saved = geometry.drawRange.count;
    // Tree batches invalidate their own bounds at season changes. The
    // board can swap geometries, and a new carve drops its old bounds.
    const source = mesh instanceof THREE.InstancedMesh ? mesh : geometry;
    if (!source.boundingBox) source.computeBoundingBox();
    if (frustum) {
      // From downtown a northern row can lie above the top edge while
      // still touching the box around the eight camera corners.
      local.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      frustum.setFromProjectionMatrix(local);
      if (!frustum.intersectsBox(view.copy(source.boundingBox!).expandByScalar(1))) geometry.drawRange.count = -1;
      return;
    }
    local.copy(mesh.matrixWorld).invert().multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    view.min.set(-1,-1,-1);
    view.max.set(1,1,1);
    if (!view.applyMatrix4(local).expandByScalar(1).intersectsBox(source.boundingBox!)) geometry.drawRange.count = -1;
  };
  mesh.onAfterRender = function (...args) {
    args[3].drawRange.count = saved;
    after.apply(this, args);
  };
}

// Looking south from 20th Street puts Brookwood Station behind the
// camera. Its terrain and tree batches are wider than the orbit.
export function cullRowBatches(board: THREE.Mesh, scenery: THREE.Group, row: 'brookwood-station' | 'brookwood-south' | 'band' = 'brookwood-station') {
  const attach = (mesh: THREE.Mesh) => cullRowMesh(mesh, row === 'band');
  attach(board);
  // makeBoard always adds the skirt first. It can swap its geometry and
  // shorten the active index range as the neighbouring section mounts.
  const skirt = board.children[0];
  if (row !== 'brookwood-station' && skirt instanceof THREE.Mesh) attach(skirt);
  for (const child of scenery.children) {
    if (child instanceof THREE.InstancedMesh) attach(child);
    // Fixed buildings and yards also use row-wide bounding spheres.
    else if (row !== 'brookwood-station') {
      if (child instanceof THREE.Mesh && child.userData.building) attach(child);
      else if (child.userData.perf === 'landscape') child.traverse(part => {
        if (part instanceof THREE.Mesh) attach(part);
      });
    }
  }
}
