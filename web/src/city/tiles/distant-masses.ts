import { Box3, Frustum, Matrix4, type DirectionalLight, type Mesh, type PerspectiveCamera } from 'three';
import type { PlaceholderArea } from '../placeholder-data';

type Entry = { mesh: Mesh; visible: boolean };

// The board and strip use the same world coordinates. One row is one rigid,
// unbatched mesh. Never use the nominal board rectangle: roofs can overhang it.
export class DistantMasses {
  private rows = new Map<string, { entry: Entry; box: Box3; triangles: number }>();
  private view = new Frustum();
  private shadow = new Frustum();
  private matrix = new Matrix4();
  omitted = 0;

  add(area: PlaceholderArea, entry: Entry) {
    if (!/^(summerhill-north|east-s([5-9]|10|11))$/.test(area.id)) return;
    const { geometry, matrix } = entry.mesh;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!.clone().applyMatrix4(matrix).expandByScalar(1);
    this.rows.set(area.id, { entry, box, triangles: 2 * area.ringVerts + area.roofTris });
  }

  // Run after the dissolves and stream swaps, before either render pass.
  update(camera: PerspectiveCamera, sun: DirectionalLight) {
    camera.updateMatrixWorld();
    this.view.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // Three updates the light camera on redraw only. Test the upcoming box
    // without moving the cached shadow map or changing its sampling matrix.
    const sc = sun.shadow.camera;
    this.matrix.identity().lookAt(sun.position, sun.target.position, sc.up).setPosition(sun.position).invert();
    this.shadow.setFromProjectionMatrix(this.matrix.premultiply(sc.projectionMatrix));
    this.omitted = 0;
    for (const { entry, box, triangles } of this.rows.values()) {
      const skip = !this.view.intersectsBox(box) && !this.shadow.intersectsBox(box);
      // Cull only a whole invisible row. Keep the real range (including a
      // partial fade) and the full reservation for ground, skirts and decks.
      entry.mesh.visible = entry.visible && !skip;
      if (skip) this.omitted += triangles;
    }
  }
}
