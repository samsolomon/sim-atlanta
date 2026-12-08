/**
 * Tile spike (throwaway; docs/scaling-plan-v3.md §3.5, §6 step 5): people and cars at their caps,
 * placed by a rule around the camera on made-up paths and lanes, only where a level 0 tile draws.
 * A slot's place is a function of the slot, the clock and the camera's cell, so nothing is stored
 * per tile. The meshes reuse City's own figure and car geometry and materials (no new programs).
 */
import * as THREE from 'three';

const hash = (n: number) => { let x = (n | 0) ^ 0x9e3779b9; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

/** A copy of an instanced template sized to `cap`: shared vertex attributes, own per-instance ones. */
function sized(template: THREE.InstancedMesh, cap: number) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(template.geometry.attributes)) {
    if ((a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) {
      const ia = a as THREE.InstancedBufferAttribute;
      const arr = new Float32Array(cap * ia.itemSize);
      if (k === 'tripOpacity') arr.fill(1);
      g.setAttribute(k, new THREE.InstancedBufferAttribute(arr, ia.itemSize));
    } else g.setAttribute(k, a);
  }
  g.setIndex(template.geometry.index);
  const m = new THREE.InstancedMesh(g, template.material, cap);
  if (template.instanceColor) {
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    for (let i = 0; i < cap; i++) m.instanceColor.setXYZ(i, 0.3 + 0.6 * hash(i * 7), 0.3 + 0.5 * hash(i * 11), 0.3 + 0.5 * hash(i * 13));
  }
  m.frustumCulled = false;
  m.count = 0;
  return m;
}

export class SpikeAgents {
  readonly group = new THREE.Group();
  private people?: THREE.InstancedMesh;
  private cars?: THREE.InstancedMesh;
  private ms = 0; private frames = 0; private shownPeople = 0; private shownCars = 0; private maxMs = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3(1, 1, 1);
  private readonly p = new THREE.Vector3();

  constructor(templates: { car?: THREE.InstancedMesh; person?: THREE.InstancedMesh }, readonly caps: { people: number; cars: number },
    readonly reach: { people: number; cars: number }, private readonly drawnLeaf: (x: number, z: number) => boolean, private readonly groundY: (x: number, z: number) => number) {
    this.group.name = 'tile spike agents';
    this.group.userData.perf = 'vehicles';
    if (templates.person) { this.people = sized(templates.person, caps.people); this.group.add(this.people); }
    if (templates.car) { this.cars = sized(templates.car, caps.cars); this.group.add(this.cars); }
  }

  update(eye: THREE.Vector3, target: THREE.Vector3, clockMs: number) {
    const t0 = performance.now();
    const t = clockMs / 1000;
    const place = (mesh: THREE.InstancedMesh | undefined, cap: number, reach: number, speed: number, pathStep: number, len: number) => {
      if (!mesh) return 0;
      let n = 0;
      // Slots live on a lattice of path cells around the target; each slot's cell and phase are fixed.
      const cell = reach * 2 / Math.ceil(Math.sqrt(cap));
      const cx = Math.floor(target.x / cell), cz = Math.floor(target.z / cell);
      const side = Math.ceil(Math.sqrt(cap));
      for (let k = 0; k < cap; k++) {
        const gx = cx + (k % side) - (side >> 1), gz = cz + Math.floor(k / side) - (side >> 1);
        const id = gx * 73856093 ^ gz * 19349663;
        const along = ((hash(id) * len + t * speed) % len + len) % len;
        const x = gx * cell + (hash(id + 1) * cell);
        const z = gz * cell + Math.round(hash(id + 2) * (cell / pathStep)) * pathStep * 0 + along * (cell / len);
        if (Math.hypot(x - eye.x, z - eye.z) > reach || !this.drawnLeaf(x, z)) continue;
        this.p.set(x, this.groundY(x, z), z);
        this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, speed > 0 ? 0 : Math.PI);
        this.m.compose(this.p, this.q, this.s);
        mesh.setMatrixAt(n++, this.m);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      return n;
    };
    this.shownPeople = place(this.people, this.caps.people, this.reach.people, 1.4, 25, 400);
    this.shownCars = place(this.cars, this.caps.cars, this.reach.cars, 12, 50, 800);
    const ms = performance.now() - t0;
    this.ms += ms; this.frames++; this.maxMs = Math.max(this.maxMs, ms);
  }

  stats() {
    return { people: this.shownPeople, cars: this.shownCars, capPeople: this.caps.people, capCars: this.caps.cars, msMean: this.frames ? Math.round(this.ms / this.frames * 1000) / 1000 : 0, msMax: Math.round(this.maxMs * 100) / 100, hasTemplates: { people: !!this.people, cars: !!this.cars } };
  }
}
