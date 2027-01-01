import { crossesLenox } from './lenox-cover';
declare const __CITY_STRIP__: boolean;
import * as THREE from 'three';
import { CAR_LENGTH, CAR_WIDTH } from '../vignette/cq400';
import { BUS_LENGTH } from '../vignette/xcelsior';
import type { CityBuses } from './buses';

/** Freight carries its illustrative passage record so the card never infers it from names. */
export interface FreightPick { kind: 'freight'; id: string; line?: string; railroad?: 'csx' | 'ns'; consist?: string; lead?: string }
export interface YardPick { kind: 'yard'; id: string; moving: boolean; cars: number }
export type VehicleSelection = { kind: 'train'; id: string } | { kind: 'bus'; id: string } | FreightPick | YardPick;
type YardPicking = {
  mesh: THREE.Mesh;
  sets: readonly { id:string; matrices:readonly THREE.Matrix4[]; faces:readonly [number,number] }[];
  armourMoving(id:string): boolean;
};

/** Work only on a tap. Project the visible length of each drawn car into CSS pixels.
 * Comparing screen distances gives the same touch radius on both quality tiers. */
export function pickVehicle(x: number, y: number, width: number, height: number,
  camera: THREE.PerspectiveCamera, trains: THREE.Group, buses: readonly Pick<CityBuses['positions'][number], 'id' | 'x' | 'y' | 'z' | 'a'>[],
  edges: THREE.Plane[], scenery: THREE.Object3D[], freight?: THREE.Group, intercity?: THREE.Group, corridorFreight?: THREE.Group,
  streetcars?: THREE.Group, yard?: YardPicking, busEdges = edges): VehicleSelection | null {
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const hits: { vehicle: VehicleSelection; distance: number; point: THREE.Vector3 }[] = [];
  function consider(vehicle: VehicleSelection, planes: THREE.Plane[]) {
    for (const plane of [...planes, ...frustum.planes]) {
      const da = plane.distanceToPoint(a), db = plane.distanceToPoint(b);
      if (da < 0 && db < 0) return;
      if (da < 0) a.lerp(b, da / (da - db));
      else if (db < 0) b.lerp(a, db / (db - da));
    }
    a.project(camera);
    b.project(camera);
    const ax = (1 + a.x) * width / 2, ay = (1 - a.y) * height / 2;
    const dx = (b.x - a.x) * width / 2, dy = (a.y - b.y) * height / 2;
    const t = THREE.MathUtils.clamp(((x-ax)*dx + (y-ay)*dy) / (dx*dx + dy*dy || 1), 0, 1);
    const distance = Math.hypot(x - ax - t*dx, y - ay - t*dy);
    if (!(distance <= 24)) return;
    const point = a.clone().lerp(b,t).unproject(camera);
    if (__CITY_STRIP__ && (vehicle.id?.startsWith('amtrak:') || vehicle.id === 'illustrative:freight:norcross') && crossesLenox(point)) return;
    hits.push({ vehicle, distance, point });
  }
  function railCar(car: THREE.Object3D, length: number, vehicle: VehicleSelection) {
    if (!car.visible) return;
    const material = (car as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material;
    // The roof can be visible above a wall while the body is hidden.
    for (const height of [2, vehicle.kind === 'freight' ? 4 : 3.4]) {
      a.set(0, height, -length / 2).applyMatrix4(car.matrixWorld);
      b.set(0, height, length / 2).applyMatrix4(car.matrixWorld);
      consider(vehicle, material.clippingPlanes ?? edges);
    }
  }
  for (const car of trains.children) railCar(car, CAR_LENGTH, { kind: 'train', id: car.userData.trainId });
  for (const car of intercity?.children ?? []) railCar(car, car.userData.lengthM, { kind: 'train', id: car.userData.trainId });
  for (const car of streetcars?.children ?? []) railCar(car, car.userData.lengthM, { kind: 'train', id: car.userData.trainId });
  const freightPick = (car: THREE.Object3D): FreightPick => ({ kind: 'freight', id: car.userData.trainId, line: car.userData.line,
    railroad: car.userData.railroad, consist: car.userData.consist, lead: car.userData.lead });
  for (const car of [...(freight?.children ?? []), ...(corridorFreight?.children ?? [])]) railCar(car, car.userData.lengthM, freightPick(car));
  if (yard) for (const {id,matrices} of yard.sets) for (const matrix of matrices) {
    for (const y of [2,3.4]) {
      a.set(0,y,-CAR_LENGTH/2).applyMatrix4(matrix);
      b.set(0,y,CAR_LENGTH/2).applyMatrix4(matrix);
      consider({kind:'yard',id,moving:yard.armourMoving(id),cars:matrices.length},[]);
    }
  }
  for (const bus of buses) {
    const dx = Math.sin(bus.a) * BUS_LENGTH / 2, dz = Math.cos(bus.a) * BUS_LENGTH / 2;
    for (const height of [1.7, 3]) {
      a.set(bus.x - dx, bus.y + height, bus.z - dz);
      b.set(bus.x + dx, bus.y + height, bus.z + dz);
      consider({ kind: 'bus', id: bus.id }, busEdges);
    }
  }
  hits.sort((one,two) => one.distance - two.distance ||
    camera.position.distanceToSquared(one.point) - camera.position.distanceToSquared(two.point));
  const ray = new THREE.Raycaster();
  for (const hit of hits) {
    ray.set(camera.position, a.copy(hit.point).sub(camera.position).normalize());
    ray.far = camera.position.distanceTo(hit.point) - 1; // allow the near face of the vehicle
    const picked = hit.vehicle.kind==='yard' ? yard?.sets.find(set=>set.id===hit.vehicle.id) : undefined;
    const occluded = ray.intersectObjects(scenery, true).some(({ object, point, face, faceIndex }) => {
      if (picked && object === yard?.mesh && typeof faceIndex === 'number' &&
          faceIndex >= picked.faces[0] && faceIndex < picked.faces[1]) return false;
      const materials = (object as THREE.Mesh).material;
      const material = Array.isArray(materials) ? materials[face?.materialIndex ?? 0] : materials;
      return material?.visible && !material.clippingPlanes?.some(plane => plane.distanceToPoint(point) < 0);
    });
    if (occluded) continue;
    // The High distant batch has no raycast. Test its unembedded stock
    // in car coordinates, ignoring the targeted set as for embedded faces.
    if (yard && yard.sets.some(set=>set.faces[0]===set.faces[1])) {
      const half=CAR_WIDTH/2;
      const box=new THREE.Box3(new THREE.Vector3(-half,.34,-CAR_LENGTH/2),new THREE.Vector3(half,3.66,CAR_LENGTH/2));
      const inverse=new THREE.Matrix4(), local=new THREE.Ray(), point=new THREE.Vector3();
      if (yard.sets.some(set=>set!==picked && set.faces[0]===set.faces[1] && set.matrices.some(matrix=>{
        inverse.multiplyMatrices(yard.mesh.matrixWorld,matrix).invert();
        local.copy(ray.ray).applyMatrix4(inverse);
        return local.intersectBox(box,point) && local.origin.distanceTo(point)<ray.far;
      }))) continue;
    }
    return hit.vehicle;
  }
  return null;
}

/** Approximate the tap's ground location using the same surface height as the City orbit. */
export function pickGround(x: number, y: number, width: number, height: number,
  camera: THREE.PerspectiveCamera, groundY: number, groundAt: (x: number, z: number) => number) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(2 * x / width - 1, 1 - 2 * y / height), camera);
  if (ray.ray.direction.y >= 0) return null;

  const point = new THREE.Vector3();
  // Refine the target-height plane with terrain under the projected tap.
  for (let i = 0; i < 4; i++) {
    const distance = (groundY - ray.ray.origin.y) / ray.ray.direction.y;
    if (!(distance > 0 && distance <= camera.far)) return null;
    ray.ray.at(distance, point);
    groundY = groundAt(point.x, point.z);
  }
  return point;
}

/** OrbitControls captures pointer events on this canvas. A pan, pinch, or cancelled
 * gesture must never act as a tap, even when its final position returns to the start. */
export function listenForTap(canvas: HTMLCanvasElement, select: (x: number, y: number) => void) {
  const events = new AbortController();
  const options = { signal: events.signal, capture: true };
  let finger: { id: number; x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', e => {
    finger = e.button === 0 && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  }, options);
  canvas.addEventListener('pointermove', e => {
    if (finger && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 6) finger = null;
  }, options);
  canvas.addEventListener('wheel', () => { finger = null; }, { ...options, passive: true });
  canvas.addEventListener('pointercancel', () => { finger = null; }, options);
  canvas.addEventListener('pointerup', e => {
    const started = finger;
    finger = null;
    if (started?.id === e.pointerId && Math.hypot(e.clientX - started.x, e.clientY - started.y) <= 6) {
      select(e.clientX, e.clientY);
    }
  }, options);
  return () => events.abort();
}
