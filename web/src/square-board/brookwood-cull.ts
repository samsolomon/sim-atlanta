import * as THREE from 'three';

// Atlantic Station can install the building hook before its row mounts.
// Keep a single owner for each draw range.
const installed = new WeakSet<THREE.Mesh>();

// A row is 2.8 km wide. Its sphere can cover the camera even when the
// entire row lies behind the view. Compare the actual mesh bounds to
// the camera volume in mesh space. Only the colour pass can skip
// the draw. Shadow maps, picking and far-board swaps keep the full mesh.
export function cullRowMesh(mesh: THREE.Mesh) {
  if (installed.has(mesh)) return;
  installed.add(mesh);
  const frustum = new THREE.Frustum();
  let version = -1, count = -1;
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
    if (source instanceof THREE.InstancedMesh) {
      // setMatrixAt plus needsUpdate publishes a new transform buffer.
      // Count can also change without any writes to the buffer.
      if (!source.boundingBox || source.instanceMatrix.version !== version || source.count !== count) {
        source.computeBoundingBox();
        version = source.instanceMatrix.version;
        count = source.count;
      }
    } else if (!source.boundingBox) source.computeBoundingBox();
    local.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(local);
    const box = source.boundingBox!;
    if (box.isEmpty() || !frustum.intersectsBox(view.copy(box).expandByScalar(1))) {
      geometry.drawRange.count = -1;
      return;
    }
    // The row can straddle several camera planes while lying entirely
    // behind a box face. Also test the three axes of the row itself.
    local.copy(mesh.matrixWorld).invert().multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    view.min.set(-1,-1,-1);
    view.max.set(1,1,1);
    if (!view.applyMatrix4(local).expandByScalar(1).intersectsBox(box)) geometry.drawRange.count = -1;
  };
  mesh.onAfterRender = function (...args) {
    args[3].drawRange.count = saved;
    after.apply(this, args);
  };
}

// Only the board and fixed scenery belong here. Moving actors and transport
// have their own selection rules and are never traversed.
export function cullRowBatches(board: THREE.Mesh, scenery: THREE.Group) {
  cullRowMesh(board);
  // makeBoard always adds the skirt first. It can swap its geometry and
  // shorten the active index range as the neighbouring section mounts.
  const skirt = board.children[0];
  if (skirt instanceof THREE.Mesh) cullRowMesh(skirt);
  for (const child of scenery.children) {
    // Direct instance batches include tree parts and the lamp posts and
    // heads. The latter change count at dusk without a matrix write.
    if (child instanceof THREE.InstancedMesh || (child instanceof THREE.Mesh && child.userData.building)) {
      cullRowMesh(child);
    } else if (child.userData.perf === 'landscape') {
      child.traverse(part => {
        if (part instanceof THREE.Mesh) cullRowMesh(part);
      });
    }
  }
}
