import {
  BufferAttribute, BufferGeometry, Float16BufferAttribute, InstancedMesh, LOD, Matrix4, Mesh, Vector3,
  type Camera, type Material, type Object3D, type Plane,
} from 'three';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { applySurfaces, surfaceDefaults } from '../../materials';
import { fadeByTrip, vehicleMaterial } from '../../vignette/vehicles';
import { ParkedCars, type ParkedCar } from '../parked-cars';
import { dormancy, dormantColour } from '../../landscape/dormancy';
import { dusting } from '../../materials/dusting';
import { cost, type Cost, type Selection } from './selection';

/** One landmark standing on the strip: a single mesh, near or far by camera distance. */
export interface StripLandmarkSpec {
  id: string;
  /** Where the model's local frame sits in City. */
  origin: [number, number, number];
  turn: number;
  /** The near form loads inside `enter` metres and goes beyond `leave`. */
  enter: number;
  leave: number;
  /** What each form holds while resident, both copies of its buffers. */
// #region lab-models
  /** A sharp row already owns this tower's box. Only its index range changes. */
  packedFar?: { mesh: Mesh; show(visible: boolean): void };
// #endregion lab-models
  farCost: Cost;
  nearCost: Cost;
  build(near: boolean): StripForm;
  /** Parked cars in the model's frame, with the near form and only while the ledger has room for them. */
  cars?: { cost: Cost; list(): ParkedCar[] };
}
export interface StripForm {
  /** Float position, byte normal, half-float colour and aSurface, unindexed. With aStyle and aBase as well, the
   * form draws with the strip buildings' shader after dark, which lights windows in the walls it marks. */
  geometry: BufferGeometry;
  /** Vertices that light after dark. */
  lit: ArrayLike<number>;
  /** Night colour of each lit vertex, linear, when a model has more than one. */
  glow?: ArrayLike<number>;
  /** Planted vertices, all in one lawn paint. They turn with City's lawns and hold snow. */
  lawn?: ArrayLike<number>;
}

/** Lit panes' night colour, linear. It stands in for the Lab's emissive lamp mesh in one draw. */
const GLOW = [20, 9, 2.2];
const RETRY_MS = 1000;

// The renderer calls update() on any LOD it traverses, so City needs no per-frame hook.
export class StripLandmark extends LOD {
  private readonly material = new StaticLandmarkMaterial();
  private readonly far: Mesh;
  private near?: Mesh;
  private cars?: ParkedCars;
  private paint?: Material;
  private standing?: string;
  private readonly forms = new Map<Mesh, { windows: boolean; lit: ArrayLike<number>; glow?: ArrayLike<number>; day: Float32Array; level: number; lawn: ArrayLike<number>; paint: number[]; season: string }>();
  private readonly centre: Vector3;
  private retry = 0;
  private disposed = false;
  constructor(private readonly spec: StripLandmarkSpec, private readonly night: { value: number },
      private readonly selection: Selection, private readonly planes: Plane[] | null, private readonly now = () => performance.now(),
      private readonly windows?: Material, private readonly ground?: () => ReadonlyMap<string, unknown>) {
    super();
    this.name = 'Strip landmark ' + spec.id;
    this.position.fromArray(spec.origin);
    this.centre = new Vector3().fromArray(spec.origin);
    this.rotation.y = spec.turn;
    this.material.clippingPlanes = planes;
    if (surfaceDefaults.enabled) applySurfaces(this.material);
// #region lab-models
    if (spec.packedFar) {
      this.far = spec.packedFar.mesh;
      return;
    }
// #endregion lab-models
    this.far = this.mesh(spec.build(false));
    this.add(this.far);
  }
  private mesh({ geometry, lit, glow, lawn = [] }: StripForm) {
    const mesh = new Mesh(geometry, this.material);
    mesh.name = this.name;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    const colour = geometry.getAttribute('color') as Float16BufferAttribute;
    const day = new Float32Array(3 * lit.length);
    for (let i = 0; i < lit.length; i++) day.set([colour.getX(lit[i]), colour.getY(lit[i]), colour.getZ(lit[i])], 3 * i);
    this.forms.set(mesh, { windows: !!geometry.getAttribute('aStyle'), lit, glow, day, level: 0, lawn, season: '',
      paint: lawn.length ? [colour.getX(lawn[0]), colour.getY(lawn[0]), colour.getZ(lawn[0])] : [] });
    return mesh;
  }
  override raycast() {}
  override update(camera: Camera) {
    if (this.disposed) return;
    const d = camera.position.distanceTo(this.centre);
    if (!this.near && d < this.spec.enter) this.load();
    else if (this.near && d > this.spec.leave) this.unload();
    if (this.near && !this.cars) this.park();
    this.settle();
// #region lab-models
    if (this.spec.packedFar && !this.near) return;
// #endregion lab-models
    this.light(this.near ?? this.far);
    this.turn(this.near ?? this.far);
  }
  private key() { return 'landmark/' + this.spec.id; }
  private load() {
    if (this.now() < this.retry) return;
    if (!this.selection.charge(this.key(), this.spec.nearCost)) {
      this.retry = this.now() + RETRY_MS;
      return;
    }
    this.near = this.mesh(this.spec.build(true));
    this.add(this.near);
    this.near.updateWorldMatrix(true, false);
// #region lab-models
    if (this.spec.packedFar) return this.spec.packedFar.show(false);
// #endregion lab-models
    this.far.visible = false;
  }
  /** The road cars' own program: the same fade patch and brake lamps, and four planes. */
  private park() {
    const { cars } = this.spec;
    if (!cars || this.now() < this.retry) return;
    if (!this.selection.charge(this.key() + '/cars', cars.cost)) {
      this.retry = this.now() + RETRY_MS;
      return;
    }
    if (!this.paint) {
      fadeByTrip(this.paint = vehicleMaterial(this.night, true));
      this.paint.clippingPlanes = this.planes;
    }
    this.cars = new ParkedCars(cars.list(), this.paint);
    this.add(this.cars);
    this.cars.updateMatrixWorld(true);
  }
  /** Lot cars show only over the detailed ground: the coarse ground is up to 9 m off it. */
  private settle() {
    if (!this.cars || !this.ground) return;
    const rows = this.ground(), standing = [...rows.keys()].sort().join();
    if (standing === this.standing) return;
    this.standing = standing;
    this.cars.place(null, car => !car.row || rows.has(car.row));
  }
  private unload() {
    if (this.cars) {
      this.cars.dispose();
      this.cars = this.standing = undefined;
      this.selection.release(this.key() + '/cars');
    }
    const near = this.near!;
    this.near = undefined;
    this.forms.delete(near);
    near.removeFromParent();
    near.geometry.dispose();
    this.selection.release(this.key());
// #region lab-models
    if (this.spec.packedFar) return this.spec.packedFar.show(true);
// #endregion lab-models
    this.far.visible = true;
  }
  private light(mesh: Mesh) {
    const form = this.forms.get(mesh)!;
    const level = Math.round(this.night.value * 64) / 64;
    if (level === form.level) return;
    form.level = level;
    // Its program is the one the buildings around already use, and the walls keep their own colour in it.
    if (form.windows && this.windows) mesh.material = level > 0 ? this.windows : this.material;
    if (!form.lit.length) return;
    const colour = mesh.geometry.getAttribute('color') as BufferAttribute;
    for (let i = 0; i < form.lit.length; i++) {
      const [r, g, b] = [0, 1, 2].map(k => form.day[3 * i + k] * (1 - level) + (form.glow?.[3 * i + k] ?? GLOW[k]) * level);
      colour.setXYZ(form.lit[i], r, g, b);
    }
    colour.needsUpdate = true;
  }
  /** Planting on the building follows the ground's lawns through the year and under snow. */
  private turn(mesh: Mesh) {
    const form = this.forms.get(mesh)!;
    if (!form.lawn.length) return;
    // The colour comes from the rounded values too, so one key is always one colour.
    const [day, snow] = [dormancy, dusting].map(v => Math.round(v.value * 64) / 64), season = day + ' ' + snow;
    if (season === form.season) return;
    form.season = season;
    const colour = mesh.geometry.getAttribute('color') as BufferAttribute, today = dormantColour(form.paint, day, snow);
    for (let i = 0; i < form.lawn.length; i++) colour.setXYZ(form.lawn[i], ...today);
    colour.needsUpdate = true;
  }
  dispose() {
    if (this.near) this.unload();
    this.disposed = true;
// #region lab-models
    if (!this.spec.packedFar)
// #endregion lab-models
    this.far.geometry.dispose();
    this.material.dispose();
    this.paint?.dispose();
    this.removeFromParent();
  }
}

/** A Lab model group as one unindexed geometry: shell, lit panes and instanced boxes. Its
 * lamp mesh (any body that is not the static shell) is marked to light. Disposes the group's own
 * geometry and materials. Meshes must sit at the group's frame. */
export function mergeForm(group: Object3D): StripForm {
  const parts: { geometry: BufferGeometry; matrix: Matrix4; colour?: [number, number, number]; lit: boolean }[] = [];
  const meshes: Mesh[] = [];
  group.traverse(o => { if (o instanceof Mesh) meshes.push(o); });
  for (const mesh of meshes) {
    if (mesh instanceof InstancedMesh) {
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new Matrix4(), c = mesh.instanceColor!;
        mesh.getMatrixAt(i, matrix);
        parts.push({ geometry: mesh.geometry, matrix, colour: [c.getX(i), c.getY(i), c.getZ(i)], lit: false });
      }
    } else {
      // The shell's only other painted body is its lamp mesh.
      parts.push({ geometry: mesh.geometry, matrix: new Matrix4(), lit: !(mesh.material instanceof StaticLandmarkMaterial) });
    }
  }
  const count = parts.reduce((n, p) => n + p.geometry.attributes.position.count, 0);
  const position = new Float32Array(3 * count), normal = new Int8Array(3 * count), surface = new Uint16Array(4 * count);
  const colour = new Float16BufferAttribute(new Uint16Array(3 * count), 3);
  const lit: number[] = [], glow: number[] = [], v = new Vector3();
  let at = 0;
  for (const part of parts) {
    const p = part.geometry.attributes.position, n = part.geometry.attributes.normal;
    const c = part.geometry.attributes.color, s = part.geometry.attributes.aSurface;
    const g = part.lit && part.geometry.attributes.glow;
    if (s) surface.set(s.array as Uint16Array, 4 * at); // half-float bits
    for (let i = 0; i < p.count; i++, at++) {
      v.fromBufferAttribute(p, i).applyMatrix4(part.matrix).toArray(position, 3 * at);
      v.fromBufferAttribute(n, i).transformDirection(part.matrix).multiplyScalar(127).round().toArray(normal, 3 * at);
      if (part.colour) colour.setXYZ(at, ...part.colour);
      else colour.setXYZ(at, c.getX(i), c.getY(i), c.getZ(i));
      if (part.lit) lit.push(at);
      if (g) glow.push(g.getX(i), g.getY(i), g.getZ(i));
    }
  }
  for (const mesh of meshes) {
    mesh.geometry.dispose();
    for (const m of [mesh.material].flat()) m.dispose();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3, true));
  geometry.setAttribute('color', colour);
  geometry.setAttribute('aSurface', new Float16BufferAttribute(surface, 4));
  geometry.computeBoundingSphere();
  if (glow.length && glow.length !== 3 * lit.length) throw Error('Every lamp needs a night colour, or none');
  return { geometry, lit, ...(glow.length ? { glow } : {}) };
}

/** Both copies of every buffer, as the ledger counts them. */
export function formCost(geometry: BufferGeometry, draws = 0) {
  const bytes = Object.values(geometry.attributes).reduce((n, a) => n + a.array.byteLength, 0);
  return cost(2 * bytes, geometry.attributes.position.count / 3, draws);
}
