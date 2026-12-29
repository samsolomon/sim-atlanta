import * as THREE from 'three';

// A row is 2.8 km wide. Its sphere can cover the camera even when the
// entire row lies behind the view. Compare the actual mesh bounds to
// the eight clip corners in mesh space. Only the colour pass can skip
// the draw. Shadow maps, picking and far-board swaps keep the full mesh.
export function cullRowMesh(mesh: THREE.Mesh) {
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
export function cullBrookwood(board: THREE.Mesh, scenery: THREE.Group, row: 'brookwood-station' | 'brookwood-south' = 'brookwood-station') {
  cullRowMesh(board);
  // makeBoard always adds the skirt first. It can swap its geometry and
  // shorten the active index range as the neighbouring section mounts.
  const skirt = board.children[0];
  if (row === 'brookwood-south' && skirt instanceof THREE.Mesh) cullRowMesh(skirt);
  for (const child of scenery.children) {
    if (child instanceof THREE.InstancedMesh) cullRowMesh(child);
    // Looking north from R16 leaves South behind the camera. Its fixed
    // buildings and yards still intersect the view by bounding sphere.
    else if (row === 'brookwood-south') {
      if (child instanceof THREE.Mesh && child.userData.building) cullRowMesh(child);
      else if (child.userData.perf === 'landscape') child.traverse(part => {
        if (part instanceof THREE.Mesh) cullRowMesh(part);
      });
    }
  }
}
