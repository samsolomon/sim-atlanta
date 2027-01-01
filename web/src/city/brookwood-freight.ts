import { crossesLenox } from './lenox-cover';
declare const __CITY_STRIP__: boolean;
import { carInterval } from './route-interval';
import { autorackPaint, FreightBatches, freightMaterial } from './freight-batches';
import { POOL, type PoolSink } from './headlight-pools';
import * as THREE from 'three';
import { Line, type P2 } from '../vignette/geom';
import { FREIGHT_LENGTH, FREIGHT_TRUCK_SPACING } from '../vignette/freight-stock';
import { COUPLER_GAP, MAX_UNITS, passageSummary, planPassage, type LineProfile, type Passage } from './freight-consist';

/** An illustrative Norfolk Southern passage on Main 2 of the Norcross District.
 * Timing, direction, speed and consist are all invented. The Crescent keeps Main 1. */
export const NORCROSS_LINE = 'NS Norcross District';
export const NORCROSS_PROFILE: LineProfile = { railroad: 'ns', recipes: { manifest: 0.45, intermodal: 0.35, unit: 0.2 } };
const LINE_ID = 'ns:norcross:main2';
export const FREIGHT_SPEED_MPS = 6.7;
/** One passage may begin every 20 minutes, alternating direction. */
export const FREIGHT_SLOT_MS = 20 * 60 * 1000;

// 8.13 km plus a 33-unit train cannot clear in the original 20 minutes.
export const THROUGH_SLOT_MS = 25 * 60 * 1000;

export interface FreightPass { slot: number; dir: 1 | -1; head: number; passage: Passage }

const passages = new Map<number, Passage>();
/** The seeded train for a slot (cached; the plan is a pure function of the slot). */
export function norcrossPassage(slot: number) {
  let p = passages.get(slot);
  if (!p) {
    if (passages.size > 64) passages.clear();
    passages.set(slot, (p = planPassage(NORCROSS_PROFILE, slot, LINE_ID)));
  }
  return p;
}

/** The head position (metres along Main 2 from the west edge) for a passage in this
 * slot, or null once its tail has left the board. */
export function freightPass(clockMs: number, lineLength: number, edgeAllowance = 0, slotMs = FREIGHT_SLOT_MS): FreightPass | null {
  // At a diagonal board edge one corner of the end car crosses before the
  // coupler centre. Let the clip plane reveal and hide those last vertices.
  const slot = Math.floor((clockMs + edgeAllowance / FREIGHT_SPEED_MPS * 1000) / slotMs);
  const passage = norcrossPassage(slot);
  const travelled = ((clockMs - slot * slotMs) / 1000) * FREIGHT_SPEED_MPS;
  if (travelled > lineLength + passage.lengthM + edgeAllowance) return null;
  const dir = slot % 2 ? -1 : 1;
  return { slot, dir, head: dir === 1 ? travelled : lineLength - travelled, passage };
}

export function createNorcrossFreight(pts: P2[], railhead: (x: number, distance: number) => number, planes: THREE.Plane[], highTier = true, edgeAllowance = 0,
    slotMs = FREIGHT_SLOT_MS, reserved?: (start: number, end: number) => boolean) {
  const line = new Line(pts);
  const batches = new FreightBatches(!highTier);
  const material = freightMaterial(planes);
  batches.prewarm(material);
  const cars = Array.from({ length: MAX_UNITS }, () => {
    const car = batches.createPose(material);
    car.userData.trainId = 'illustrative:freight:norcross';
    car.userData.line = NORCROSS_LINE;
    car.userData.railroad = 'ns';
    return car;
  });
  const nose = new THREE.Vector3(), tail = new THREE.Vector3(), m = new THREE.Matrix4();
  const poolNear = new THREE.Vector3(), poolFar = new THREE.Vector3();
  // Straddling cars extend along the end tangent so they slide out through the clip planes.
  function at(s: number, target: THREE.Vector3) {
    const clamped = THREE.MathUtils.clamp(s, 0, line.length), p = line.at(clamped), beyond = s - clamped;
    const x = p.x + beyond * p.dx, z = p.z + beyond * p.dz;
    return target.set(x, railhead(x, clamped), z);
  }
  // Decide once for the entire slot, including when scrubbing backwards.
  // A timetable arrival must never cancel a freight already in view.
  let checkedSlot: number | undefined, occupied = false;
  const runs = [{ start: 0, end: line.length, startEdge: planes[1], endEdge: planes[0] }];
  let visibleCars = 0, draws = 0;
  let active: FreightPass | null = null;
  function update(clockMs: number, crescentOnCorridor: boolean, mountedLength = line.length) {
    runs[0].end = mountedLength;
    let pass = freightPass(clockMs, line.length, edgeAllowance, slotMs);
    if (pass && reserved && pass.slot !== checkedSlot) {
      checkedSlot = pass.slot;
      const start = pass.slot * slotMs;
      occupied = reserved(start, start + slotMs);
    }
    if (reserved ? occupied : crescentOnCorridor) pass = null;
    active = pass;
    visibleCars = 0;
    let front = pass?.head ?? 0;
    batches.begin();
    const units = pass?.passage.units ?? [];
    const summary = pass ? passageSummary(pass.passage) : '';
    cars.forEach((car, i) => {
      const unit = units[i];
      if (!pass || !unit) { car.visible = false; return; }
      const length = FREIGHT_LENGTH[unit.kind];
      const center = front - (pass.dir * length) / 2;
      front -= pass.dir * (length + COUPLER_GAP);
      const show = !!carInterval(runs, center, length);
      car.visible = show;
      if (!show) return;
      car.userData.lengthM = length;
      car.userData.consistIndex = i;
      car.userData.kind = unit.kind;
      car.userData.consist = summary;
      car.userData.lead = units[0].kind;
      // The leading truck is the nose in the direction of travel; flipped units run the other way round.
      const half = (pass.dir * FREIGHT_TRUCK_SPACING[unit.kind]) / 2;
      at(center + half, nose);
      at(center - half, tail);
      car.position.addVectors(nose, tail).multiplyScalar(0.5);
      car.quaternion.setFromRotationMatrix(m.lookAt(nose, tail, car.up));
      if (unit.flip) car.rotateY(Math.PI);
      batches.append(unit.kind, car, unit.load, i === 0, unit.kind === 'autorack' ? autorackPaint(pass.passage.slot, i) : 0);
      visibleCars++;
      // The lead's headlamps on the track ahead of its front coupler, within the mounted corridor.
      const lights = api.lights, far = pass.head + pass.dir * POOL.rail.length;
      if (i === 0 && lights?.active && Math.min(pass.head, far) >= 0 && Math.max(pass.head, far) <= mountedLength) {
        at(pass.head, poolNear);
        if (lights.inRange(poolNear.x, poolNear.y, poolNear.z)) {
          at(far, poolFar);
          if (__CITY_STRIP__ && crossesLenox(poolNear,poolFar)) return;
          lights.add(poolNear.x, poolNear.y - 0.05, poolNear.z, poolFar.x, poolFar.y - 0.05, poolFar.z, POOL.rail.width, POOL.rail.power);
        }
      }
    });
    draws = batches.finish();
    return visibleCars;
  }
  const api = {
    /** Headlight pools at night on High (city/headlight-pools.ts); unset on Low. */
    lights: null as PoolSink | null,
    group: batches.group, poses: batches.poses,
    update,
    // The source cab keeps moving during a cold strip load, even if the
    // last drawn wagon has gone. At an outer exit Follow uses the tail.
    cab() {
      if (!active) return;
      const { head, dir, passage } = active;
      const s = head - dir * FREIGHT_LENGTH[passage.units[0].kind] / 2;
      if (s < 0 || s > line.length) return;
      const { x, z, dx, dz } = line.at(s);
      return { x, z, heading: (Math.atan2(dir*dx,-dir*dz)*180/Math.PI + 360) % 360 };
    },
    get visibleCars() { return visibleCars; },
    /** Instanced draws this frame (one per car kind present). */
    get draws() { return draws; },
    dispose() {
      batches.dispose();
      material.dispose();
    },
  };
  return api;
}
