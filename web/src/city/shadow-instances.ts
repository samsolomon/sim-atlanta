import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Object3D, type BufferGeometry, type DirectionalLight, type Material, type Object3D as Node } from 'three';

/** A batch smaller than this is drawn as it is. */
const SMALLEST = 32;
type Source = InstancedMesh<BufferGeometry, Material>;

/**
 * Three casts an instanced batch whole. City's trees and roof parts come as batches a whole row long, so a sun shadow
 * redraw near one corner sent thousands outside the shadow box. For the length of the redraw these batches step aside
 * for stand-ins that hold only the instances inside it. Those keep the batch's own numbers to the bit, so the shadow map
 * is the same one.
 */
export class ShadowInstances {
  readonly group = new Group();
  private readonly casters = new Map<string, InstancedMesh>();
  private readonly shapes = new WeakMap<BufferGeometry, string>();
  private readonly toBox = new Matrix4();
  constructor(private readonly sun: DirectionalLight, private readonly smallest = SMALLEST) {
    this.group.name = 'Shadow instances';
    this.group.visible = false;
  }

  /** Runs `draw`, the shadow pass of `scene` as `layers` sees it, with the stand-ins in place. */
  during(scene: Node, layers: Node['layers'], draw: () => void) {
    // The warm-up's own scene draws a few meshes to compile them, and must not cost the board its stand-ins.
    if (this.group.parent !== scene) { draw(); return; }
    const sources: Source[] = [], sets = new Map<string, Source[]>();
    const look = (o: Node) => {
      if (!o.visible || o === this.group) return;
      const mesh = o as Source;
      if (mesh.isInstancedMesh && mesh.castShadow && mesh.count >= this.smallest && o.layers.test(layers) && replaceable(mesh)) {
        const key = this.key(mesh), set = sets.get(key);
        if (set) set.push(mesh); else sets.set(key, [mesh]);
        sources.push(mesh);
      }
      for (const child of o.children) look(child);
    };
    look(scene);
    for (const caster of this.casters.values()) caster.count = 0;
    if (sources.length) {
      // The pass fits the camera to the light again itself: the same sum.
      this.sun.shadow.updateMatrices(this.sun);
      const { camera } = this.sun.shadow, view = this.toBox.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      for (const [key, set] of sets) this.fill(key, set, view, camera.projectionMatrix.elements);
    }
    // A shape whose last batch left the board must not hold its geometry.
    for (const [key, caster] of this.casters) if (!sets.has(key)) { this.group.remove(caster); caster.dispose(); this.casters.delete(key); }
    for (const mesh of sources) mesh.castShadow = false;
    this.group.visible = true;
    try { draw(); } finally {
      this.group.visible = false;
      for (const mesh of sources) mesh.castShadow = true;
    }
  }

  private fill(key: string, set: Source[], view: Matrix4, projection: readonly number[]) {
    const { geometry, material, matrixWorld } = set[0], most = set.reduce((n, mesh) => n + mesh.count, 0);
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere!, v = TO.multiplyMatrices(view, matrixWorld).elements, scale = matrixWorld.getMaxScaleOnAxis();
    let caster = this.casters.get(key), n = 0;
    for (const mesh of set) {
      const from = mesh.instanceMatrix.array;
      for (let i = 0, o = 0; i < mesh.count; i++, o += 16) {
        const x = from[o] * center.x + from[o + 4] * center.y + from[o + 8] * center.z + from[o + 12];
        const y = from[o + 1] * center.x + from[o + 5] * center.y + from[o + 9] * center.z + from[o + 13];
        const z = from[o + 2] * center.x + from[o + 6] * center.y + from[o + 10] * center.z + from[o + 14];
        const size = Math.max(from[o] ** 2 + from[o + 1] ** 2 + from[o + 2] ** 2, from[o + 4] ** 2 + from[o + 5] ** 2 + from[o + 6] ** 2, from[o + 8] ** 2 + from[o + 9] ** 2 + from[o + 10] ** 2);
        const r = radius * scale * Math.sqrt(size);
        if (Math.abs(v[0] * x + v[4] * y + v[8] * z + v[12]) > 1 + r * projection[0] ||
            Math.abs(v[1] * x + v[5] * y + v[9] * z + v[13]) > 1 + r * projection[5]) continue;
        if (!caster || n === caster.instanceMatrix.count) {
          const old = caster?.instanceMatrix.array;
          caster = this.caster(key, set[0], Math.min(most, Math.max(64, n * 2)));
          if (old) caster.instanceMatrix.array.set(old);
        }
        const to = caster.instanceMatrix.array;
        for (let k = 0; k < 16; k++) to[n * 16 + k] = from[o + k];
        n++;
      }
    }
    if (!caster) return;
    caster.geometry = geometry;
    caster.material = material;
    caster.matrixWorld.copy(matrixWorld);
    caster.count = n;
    caster.visible = n > 0;
    caster.instanceMatrix.clearUpdateRanges();
    caster.instanceMatrix.addUpdateRange(0, n * 16);
    caster.instanceMatrix.needsUpdate = true;
  }

  private caster(key: string, like: Source, size: number) {
    const old = this.casters.get(key);
    if (old) { this.group.remove(old); old.dispose(); }
    const mesh = new InstancedMesh(like.geometry, like.material, size);
    mesh.name = 'Shadow instances';
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    // Placed where its batch is, by fill.
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    this.casters.set(key, mesh);
    this.group.add(mesh);
    return mesh;
  }

  /** Batches with one key cast the same shape from the same place through the same depth material. */
  private key({ geometry, material: m, matrixWorld }: Source) {
    let shape = this.shapes.get(geometry);
    if (shape === undefined) {
      const { array, count } = geometry.attributes.position;
      let sum = 0;
      for (let i = 0; i < array.length; i++) sum = Math.imul(sum, 31) + Math.round(array[i] * 4096) | 0;
      const index = geometry.index?.array;
      for (let i = 0; index && i < index.length; i++) sum = Math.imul(sum, 31) + index[i] | 0;
      this.shapes.set(geometry, shape = `${count},${index?.length ?? 0},${geometry.drawRange.start},${geometry.drawRange.count},${sum}`);
    }
    return `${shape},${m.side},${m.shadowSide},${clips(m) || m.alphaTest > 0 || m.alphaToCoverage ? m.uuid : ''},${matrixWorld.elements.join()}`;
  }
  dispose() { for (const caster of this.casters.values()) caster.dispose(); this.casters.clear(); this.group.clear(); }
}
const TO = new Matrix4();
const clips = (m: Material) => m.clipShadows && !!m.clippingPlanes?.length;
/** Anything that changes what the depth pass draws for this one batch keeps it as it is. */
const replaceable = (mesh: Source) => !Array.isArray(mesh.material) && mesh.material.visible && !mesh.customDepthMaterial && !mesh.morphTexture &&
  !Object.keys(mesh.geometry.morphAttributes).length && !(mesh.material as Material & { wireframe?: boolean; displacementMap?: unknown }).wireframe &&
  !(mesh.material as Material & { displacementMap?: unknown }).displacementMap &&
  mesh.onBeforeShadow === Object3D.prototype.onBeforeShadow && mesh.onAfterShadow === Object3D.prototype.onAfterShadow;
