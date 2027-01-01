/** Shared City mesh for the current live or timetable bus fleet. */
import * as THREE from 'three';
import { roadWidth, travelLaneOffset, type TerrainCity, type TransportRun } from '../terrain/transport-data';
import type { VData } from '../vignette/world';
import type { BusState } from '../model/types';
import { BUS_MAX_AGE_MS } from '../live/buses';
import { makeProjector } from '../core/scene-data';
import { Line, segDist } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { BUS_FRONT_AXLE, BUS_LENGTH, BUS_REAR_AXLE, busGeometry, busMaterial } from '../vignette/xcelsior';
import { POOL, type PoolSink } from './headlight-pools';
import type { BayGeometry } from '../sched/bay-windows';

type GroundAt = (x: number, z: number, run: TransportRun) => number | null;
export type BusBounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/** Streets a MARTA bus runs on (no freeways, ramps, alleys or footways). */
export const BUS_STREETS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk']);
export const BUS_SNAP_M = 25;
const GLIDE_MS = 8000;
/** Longest straight glide between two reports on one street (m); further jumps are placed. */
const MAX_GLIDE_M = 150;
const MAX = 64;
const BUS_WIDTH = 2.6;
const TIMETABLE_SNAP_HOLD_MS = 2_000;
const TIMETABLE_SNAP_HOLD_M = 30;
const CONTACT_MS = 250;
// Two legal grades can differ by 0.30. Projecting across 0.15 m
// adds at most 45 mm of error on a continuous road.
const CONTACT_REACH = 0.15;
const MAX_ROAD_GRADE = 0.15;

/**
 * Every street a bus can be drawn on. Ordinary at-grade streets come from `vd.roads`;
 * `terrainTransport.roads` holds only the scoped mixed-way intervals and the street bridges,
 * so the index needs both (City's groundRoads uses the same split). Without measured ground,
 * the flat board's own roads, bridges included.
 */
export function busRuns(vd: TerrainCity, measured: boolean): TransportRun[] {
  const asRun = (r: VData['roads'][number]): TransportRun => ({ kind: r.bridge ? 'bridge' : 'ground', cls: r.cls, name: measured ? r.name : null, pts: r.pts });
  return measured && vd.terrainTransport
    ? [...vd.roads.filter((r) => !r.bridge && !r.tunnel).map(asRun), ...vd.terrainTransport.roads]
    : vd.roads.filter((r) => !r.tunnel).map(asRun);
}

export type BusRun = TransportRun & {
  direction?: 1 | -1;
  transitOnly?: boolean;
  berths?: boolean;
  singleLane?: boolean;
  liveOnly?: boolean;
  timetableOnly?: boolean;
  /** First segment reserved for timetable matching on a mixed-use run. */
  timetableFromSegment?: number;
  /** Covered interval, in metres along the run. */
  covered?: readonly [start: number, end: number];
};
type RoadSegment = { run: BusRun; line: Line; i: number };
type RoadSource = {
  bounds: BusBounds;
  runs: BusRun[];
  surface?: GroundAt;
};
type BusRoads = RoadSource & { index: PlacementIndex<RoadSegment>; bayBounds?: BusBounds };
const contains = (b: BusBounds, x: number, z: number) =>
  x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

interface Snap {
  x: number;
  z: number;
  a: number; // heading, atan2(dx, dz)
  run: BusRun;
  line: Line;
  s: number;
}

interface ContactPlane {
  at: number;
  run: TransportRun;
  x: number;
  z: number;
  y: number;
  dx: number;
  dz: number;
  grade: number;
}
type Contact = { plane: ContactPlane; previous?: ContactPlane };

const contactHeight = (plane: ContactPlane, x: number, z: number) =>
  plane.y + ((x-plane.x)*plane.dx + (z-plane.z)*plane.dz)*plane.grade;

interface Shown {
  id: string;
  report: BusState;
  at: number;
  from: Snap;
  to: Snap;
  t0: number;
  timetableGlideMs?: number;
  contact?: Contact;
  join?: { legs: { run: BusRun; line: Line; start: number; end: number }[]; length: number };
}

export class CityBuses {
  /** Headlight pools at night on High (city/headlight-pools.ts); unset on Low. */
  lights: PoolSink | null = null;
  view?: THREE.Frustum;
  eye?: THREE.Vector3;
  triangleLimit = Infinity;
  private budgetHidden?: CityBuses['positions'][number];
  private coveredBus?: CityBuses['positions'][number];
  // Keep bodies, their near shadows and their pools around the edge of the view.
  private readonly viewSphere = new THREE.Sphere(new THREE.Vector3(), 75);
  readonly mesh: THREE.InstancedMesh;
  readonly night = { value: 0 };
  /** Footprints drawn this frame (after update), for traffic and readouts. */
  readonly positions: { id: string; x: number; y: number; z: number; a: number; pitch: number; report: BusState }[] = [];
  /** Snaps performed (one per new reported fix), for tests. */
  snaps = 0;
  private shown = new Map<string, Shown>();
  /** Fixes that didn't snap (off the board, away from bus streets): id → report time. */
  private rejected = new Map<string, number>();
  private roads = new Set<BusRoads>();
  private unmappedTimetableId?: string;
  private pending = new Map<string, { at: number; pose: Snap }>();
  private owners = new WeakMap<TransportRun, BusRoads>();
  private project: (lon: number, lat: number) => [number, number];
  private obj = new THREE.Object3D();

  constructor(private opts: {
    runs: BusRun[];
    groundAt: GroundAt;
    deckAt: (x: number, z: number, part: TransportRun) => number | null;
    origin: { lon: number; lat: number };
    bounds: BusBounds;
    joinZ?: number;
    timetableRoadPending?: (x: number, z: number) => boolean;
    geometry?: THREE.BufferGeometry;
    material?: THREE.Material;
  }) {
    this.project = makeProjector(opts.origin);
    this.addRoads({ bounds: opts.bounds, runs: opts.runs });
    this.mesh = new THREE.InstancedMesh(opts.geometry ?? busGeometry(undefined, true), opts.material ?? busMaterial(this.night), MAX);
    this.mesh.count = 0;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'Live buses';
  }

  addRoads(source: RoadSource) {
    const index = new PlacementIndex<RoadSegment>();
    const berthPoints = source.runs.filter(run => run.berths).flatMap(run => run.pts);
    const reach = BUS_SNAP_M + BUS_LENGTH + 1;
    const bayBounds = berthPoints.length ? {
      minX: Math.min(...berthPoints.map(p => p[0])) - reach,
      maxX: Math.max(...berthPoints.map(p => p[0])) + reach,
      minZ: Math.min(...berthPoints.map(p => p[1])) - reach,
      maxZ: Math.max(...berthPoints.map(p => p[1])) + reach,
    } : undefined;
    const roads = { ...source, index, bayBounds };
    this.roads.add(roads);
    this.rejected.clear();
    this.pending.clear();
    for (const run of roads.runs) {
      if ((!BUS_STREETS.has(run.cls) && !run.transitOnly) || run.pts.length < 2) continue;
      const line = new Line(run.pts);
      this.owners.set(run, roads);
      for (let i = 0; i + 1 < run.pts.length; i++) {
        const a = run.pts[i], b = run.pts[i + 1];
        if (line.cum[i] !== line.cum[i + 1]) index.add({ run, line, i }, [a, b], BUS_SNAP_M);
      }
    }
    return () => {
      this.roads.delete(roads);
      this.rejected.clear();
      this.pending.clear();
    };
  }

  private covered(x: number, z: number, inset = 0) {
    const inside = (px: number, pz: number) => {
      for (const r of this.roads) if (contains(r.bounds, px, pz)) return true;
      return false;
    };
    return inside(x, z) && (!inset ||
      inside(x-inset, z-inset) && inside(x+inset, z-inset) &&
      inside(x-inset, z+inset) && inside(x+inset, z+inset));
  }

  coversTimetablePoint(x: number, z: number) {
    return this.covered(x, z, 4);
  }

  /** Snap a fix within 25 m of an eligible street, keeping right of travel. */
  snap(b: BusState): Snap | null {
    this.snaps++;
    const [x, z] = this.project(b.position.value.lon, b.position.value.lat);
    return this.match(x, z, !!b.timetable?.bay, b.bearing?.value, !!b.timetable);
  }

  /** Points that can snap close enough to interact with the Lindbergh bays. */
  nearTimetableBays(x: number, z: number) {
    for (const { bayBounds } of this.roads) if (bayBounds && contains(bayBounds, x, z)) return true;
    return false;
  }

  readonly bayGeometry: BayGeometry = {
    pose: (lon, lat, heading, standing) => this.match(...this.project(lon, lat), standing, heading, true),
    // Reserve half a metre of clearance, plus the path sampling allowance.
    overlaps: (a, b) => busBodiesOverlap(a, b, 1),
  };

  private match(x: number, z: number, bay: boolean, heading: number | undefined, timetable: boolean): Snap | null {
    if (!this.covered(x, z, 4)) return null;
    const bearing = bay ? undefined : heading;
    const want = bearing === undefined ? null : Math.PI - bearing * Math.PI / 180;
    let best: { score: number; pose: Snap } | undefined;
    for (const roads of this.roads) for (const { run, line, i } of roads.index.at(x, z)) {
      if (bay && !run.berths) continue;
      const a = run.pts[i], c = run.pts[i + 1];
      const d = segDist(x, z, a, c);
      if (d > (run.liveOnly ? 3 : BUS_SNAP_M) || (run.liveOnly && timetable) ||
          (!timetable && (run.timetableOnly ||
            (run.timetableFromSegment !== undefined && i >= run.timetableFromSegment)))) continue;
      const len = line.cum[i + 1] - line.cum[i];
      const dx = c[0]-a[0], dz = c[1]-a[1];
      const t = Math.min(1, Math.max(0, ((x-a[0])*dx + (z-a[1])*dz) / (len*len)));
      let heading = Math.atan2(dx, dz);
      if (run.direction === -1) heading += Math.PI;
      const angle = want === null ? 0 : want - heading;
      if (run.direction && Math.cos(angle) < 0) continue;
      // GTFS supplies the path tangent. A perpendicular street cannot carry that sample.
      if (timetable && !bay && Math.abs(Math.cos(angle)) < 0.5) continue;
      const score = d + 15 * Math.abs(Math.sin(angle));
      if (best && score >= best.score - 0.001) continue;
      if (Math.cos(angle) < 0) heading += Math.PI;
      const pose = lanePose(run, line, line.cum[i] + len*t, heading, a[0]+dx*t, a[1]+dz*t);
      if (!this.covered(pose.x, pose.z)) continue;
      best = { score, pose };
    }
    return best?.pose ?? null;
  }

  /** A pool from the front bumper forward, on this bus's own street; none where it has no surface. */
  private light(x: number, z: number, a: number, run: TransportRun) {
    const fx = Math.sin(a), fz = Math.cos(a);
    const nx = x + fx * (BUS_LENGTH / 2 - 0.5), nz = z + fz * (BUS_LENGTH / 2 - 0.5); // just under the bumper
    const ahead = BUS_LENGTH / 2 + POOL.bus.length; // the documented reach, from the bumper itself
    const ex = x + fx * ahead, ez = z + fz * ahead;
    const ny = this.surface(nx, nz, run), ey = this.surface(ex, ez, run);
    if (ny !== null && ey !== null) this.lights!.add(nx, ny, nz, ex, ey, ez, POOL.bus.width, POOL.bus.power);
  }

  /** Surface height for a bus at (x, z) on `run`: bridge tread, or the painted terrain. */
  private surface(x: number, z: number, run: TransportRun): number | null {
    if (!this.covered(x, z)) return null;
    const owner = this.owners.get(run);
    if (owner && !this.roads.has(owner)) return null;
    if (owner?.surface) return owner.surface(x, z, run);
    return run.kind === 'bridge' ? this.opts.deckAt(x, z, run) : this.opts.groundAt(x, z, run);
  }

  update(fixes: BusState[] | null, now = performance.now(), observationNow?: number, priority?: string,
    timetableGlideMs = 0, reuseSample = false, followingBus = false) {
    this.positions.length = 0;
    this.budgetHidden = undefined;
    this.coveredBus = undefined;
    if (!reuseSample) this.unmappedTimetableId = undefined;
    if (!reuseSample && (fixes?.length || this.shown.size || this.rejected.size || this.pending.size)) {
      this.accept(fixes ?? [], now, observationNow, priority, timetableGlideMs, followingBus);
    }
    if (!this.shown.size) {
      this.mesh.count = 0;
      return;
    }
    this.draw(now, priority);
  }

  private accept(fixes: BusState[], now: number, observationNow: number | undefined, priority: string | undefined,
    timetableGlideMs: number, followingBus: boolean) {
    const seen = new Set<string>();
    const bayTraffic: Shown[] = [];
    for (const b of fixes) {
      if (b.timetable) {
        const pose = this.snap(b);
        if (pose) {
          seen.add(b.id);
          const prev = this.shown.get(b.id);
          const cur = timetableGlideMs && prev?.report.timetable ? this.lerp(prev, now) : undefined;
          const join = cur && this.crossesJoin(cur, pose) ? this.joinedStreet(cur, pose) : undefined;
          const glide = cur && cur.run === pose.run && Math.hypot(pose.x - cur.x, pose.z - cur.z) < MAX_GLIDE_M &&
            chordOnRun(cur, pose, pose.run);
          const sample = { id: b.id, report: b, at: 0, from: join || glide ? cur! : pose, to: pose,
            t0: now, timetableGlideMs, join, contact: join || glide ? prev?.contact : undefined };
          this.shown.set(b.id, sample);
          if (this.nearTimetableBays(pose.x, pose.z) || (cur && this.nearTimetableBays(cur.x, cur.z))) {
            bayTraffic.push(sample);
          }
        } else if (b.id === priority) {
          const prev = this.shown.get(b.id);
          const [x, z] = this.project(b.position.value.lon, b.position.value.lat);
          const pendingRoad = followingBus && this.opts.timetableRoadPending?.(x, z);
          const covered = this.covered(x, z, 4);
          if (covered && prev?.report.timetable && this.roads.has(this.owners.get(prev.to.run)!)) {
            const held = this.lerp(prev, now);
            const age = now - prev.t0;
            const brief = age <= TIMETABLE_SNAP_HOLD_MS &&
              Math.hypot(held.x - x, held.z - z) <= TIMETABLE_SNAP_HOLD_M;
            if (brief || ((!followingBus || pendingRoad) && age <= BUS_MAX_AGE_MS)) {
              const sample = { ...prev, report: b, from: held, to: held, join: undefined };
              this.shown.set(b.id, sample);
              if (this.nearTimetableBays(held.x, held.z)) bayTraffic.push(sample);
              seen.add(b.id);
            }
          }
          if (followingBus && covered && !pendingRoad && !seen.has(b.id)) this.unmappedTimetableId = b.id;
        }
        continue;
      }
      const at = b.at ?? 0;
      const prev = this.shown.get(b.id);
      if (prev && prev.at >= at && this.roads.has(this.owners.get(prev.to.run)!)) {
        seen.add(b.id);
        continue;
      }
      const alreadyRejected = this.rejected.get(b.id) === at;
      const pending = this.pending.get(b.id);
      const p = pending?.at === at ? pending.pose : alreadyRejected ? null : this.snap(b);
      const cur = prev && this.lerp(prev, now);
      const waitingForSurface = p && this.surface(p.x, p.z, p.run) === null;
      const crosses = cur && p && this.crossesJoin(cur, p);
      const join = crosses && !waitingForSurface ? this.joinedStreet(cur!, p!) : undefined;
      if (!p || waitingForSurface) {
        if (p && waitingForSurface) this.pending.set(b.id, { at, pose: p });
        else {
          this.pending.delete(b.id);
          this.rejected.set(b.id, at);
        }
        // An off-board observation ends coverage. A bad fix inside it can keep
        // the last drawn pose, with the timestamp of the last accepted report.
        if (!prev) continue;
        const [x, z] = this.project(b.position.value.lon, b.position.value.lat);
        if (this.covered(x, z, 4) && (observationNow === undefined || observationNow-prev.at <= BUS_MAX_AGE_MS)) {
          if (cur && !alreadyRejected && pending?.at !== at) {
            this.shown.set(b.id, { ...prev, from: cur, to: cur, t0: now, join: undefined });
          }
          seen.add(b.id);
        }
        continue;
      }
      this.rejected.delete(b.id);
      this.pending.delete(b.id);
      seen.add(b.id);
      const glide = cur && cur.run === p.run && Math.hypot(p.x - cur.x, p.z - cur.z) < MAX_GLIDE_M && chordOnRun(cur, p, p.run);
      this.shown.set(b.id, { id: b.id, report: b, at, from: join || glide ? cur! : p, to: p, t0: now, join, contact: join || glide ? prev?.contact : undefined });
    }
    if (bayTraffic.length > 1) {
      const rank = (bus: Shown) => bus.id === priority ? -1 : Number(!!bus.report.timetable?.inferredLayover);
      bayTraffic.sort((a, b) => rank(a) - rank(b));
      const admitted: Shown[] = [];
      for (const bus of bayTraffic) {
        if (admitted.some(other => sharesBayRoad(bus, other) && busBodiesOverlap(bus.to, other.to, 0.5))) {
          seen.delete(bus.id);
        } else {
          // The scheduled poses may have cleared before the previous render
          // poses have. Keep the glide only if the whole chord clears.
          for (const other of admitted) {
            if (!sharesBayRoad(bus, other) || (bus.from === bus.to && other.from === other.to)) continue;
            if (Math.hypot(bus.to.x - other.to.x, bus.to.z - other.to.z) >
                Math.hypot(BUS_LENGTH + 0.5, BUS_WIDTH + 0.5) + glideReach(bus) + glideReach(other)) continue;
            for (const sample of [bus, other]) {
              sample.from = sample.to;
              sample.join = undefined;
            }
          }
          admitted.push(bus);
        }
      }
    }
    for (const id of this.shown.keys()) if (!seen.has(id)) this.shown.delete(id);
    if (this.rejected.size || this.pending.size) {
      const live = new Set(fixes.map(b => b.id));
      for (const id of this.rejected.keys()) if (!live.has(id)) this.rejected.delete(id);
      for (const id of this.pending.keys()) if (!live.has(id)) this.pending.delete(id);
    }
  }

  private contactPose(s: Shown, p: Snap, now: number) {
    const owner = this.owners.get(p.run);
    if (owner && !this.roads.has(owner)) return;
    const dx = Math.sin(p.a), dz = Math.cos(p.a);
    const nearby = (plane: ContactPlane) =>
      Math.hypot(p.x-plane.x,p.z-plane.z) + Math.hypot(dx-plane.dx,dz-plane.dz)*BUS_FRONT_AXLE <= CONTACT_REACH;
    const cached = s.contact;
    let contact = cached?.plane.run === p.run && nearby(cached.plane) ? cached : undefined;
    if (!contact || now - contact.plane.at >= CONTACT_MS) {
      let frontAt = BUS_FRONT_AXLE, rearAt = BUS_REAR_AXLE;
      if (p.run.kind === 'bridge') {
        // Stay on this run's tread. Fit the plane over the available
        // distance when an axle reaches the end of that tread.
        const tangent = p.line.at(p.s);
        const direction = Math.sign(dx*tangent.dx + dz*tangent.dz) || 1;
        const onDeck = (offset: number) =>
          (THREE.MathUtils.clamp(p.s+direction*offset, 0, p.line.length)-p.s)*direction;
        frontAt = onDeck(frontAt);
        rearAt = onDeck(rearAt);
      }
      const front = this.surface(p.x + dx*frontAt, p.z + dz*frontAt, p.run);
      const rear = this.surface(p.x + dx*rearAt, p.z + dz*rearAt, p.run);
      if (front === null && rear === null) {
        s.contact = undefined;
        return;
      }
      const span = frontAt - rearAt;
      const slope = front === null || rear === null || span < 0.5 ? Infinity : (front-rear)/span;
      const onSameGrade = Math.abs(slope) <= MAX_ROAD_GRADE;
      // A single visible axle or a deck-to-ground discontinuity is not a
      // road grade. Keep the vehicle level on the deck through that gap.
      const y = onSameGrade ? rear! - rearAt*slope : Math.max(front ?? -Infinity, rear ?? -Infinity);
      contact = s.contact = {
        plane: { at: now, run: p.run, x: p.x, z: p.z, y, dx, dz, grade: onSameGrade ? slope : 0 },
        previous: onSameGrade ? contact?.plane : undefined,
      };
    }
    const { plane, previous } = contact;
    const from = previous && nearby(previous) ? previous : undefined;
    const f = from ? Math.min(1, (now-plane.at)/CONTACT_MS) : 1;
    const y = contactHeight(plane, p.x, p.z);
    return from
      ? { y: THREE.MathUtils.lerp(contactHeight(from,p.x,p.z), y, f), pitch: -Math.atan(THREE.MathUtils.lerp(from.grade,plane.grade,f)) }
      : { y, pitch: -Math.atan(plane.grade) };
  }

  private draw(now: number, priority: string | undefined) {
    let i = 0;
    const candidates = [];
    const eye = this.eye;
    for (const s of this.shown.values()) {
      const p = this.lerp(s, now);
      const covered = p.run.covered;
      if (covered && p.s >= covered[0] - BUS_LENGTH / 2 && p.s <= covered[1] + BUS_LENGTH / 2) {
        s.contact = undefined;
        if (s.id === priority) {
          this.coveredBus = { id: s.id, x: p.x, y: 0, z: p.z, a: p.a, pitch: 0, report: s.report };
        }
        continue;
      }
      const contact = this.contactPose(s, p, now);
      if (!contact) continue;
      const { y, pitch } = contact;
      this.viewSphere.center.set(p.x, y, p.z);
      if (s.id !== priority && this.view && !this.view.intersectsSphere(this.viewSphere)) continue;
      const distance = s.id === priority ? -1 : eye ? this.viewSphere.center.distanceToSquared(eye) : 0;
      candidates.push({ s, p, y, pitch, distance });
    }
    candidates.sort((a, b) => a.distance - b.distance);
    const triangles = this.trianglesPerBus();
    const limit = Math.min(MAX, Math.floor(this.triangleLimit / triangles));
    for (const { s, p, y, pitch } of candidates) {
      const position = { id: s.id, x: p.x, y, z: p.z, a: p.a, pitch, report: s.report };
      if (i >= limit) {
        if (s.id === priority) this.budgetHidden = position;
        break;
      }
      const run = p.run;
      this.positions.push(position);
      this.obj.position.set(p.x, y, p.z);
      this.obj.rotation.set(pitch, p.a, 0, 'YXZ');
      this.obj.updateMatrix();
      this.mesh.setMatrixAt(i++, this.obj.matrix);
      // A ground-height pool must stop before reaching a covered approach.
      const beforePortal = run.covered && p.s < run.covered[0] &&
        p.s + BUS_LENGTH / 2 + POOL.bus.length >= run.covered[0];
      if (!beforePortal && this.lights?.active && this.lights.inRange(p.x, y, p.z)) this.light(p.x, p.z, p.a, run);
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Would an illustrative car (centre, length, heading = atan2(dx, dz)) overlap a drawn bus?
   * Oriented-rectangle test with a 1 m margin; levels more than 3 m apart don't interact.
   */
  occupies(x: number, y: number, z: number, lengthM: number, headingRad: number) {
    const car = { x, z, a: headingRad, hl: lengthM / 2 + 0.5, hw: 1.0 + 0.5 };
    return this.positions.some((b) =>
      Math.abs(b.y - y) < 3 && Math.hypot(b.x - x, b.z - z) < BUS_LENGTH / 2 + lengthM / 2 + 3 &&
      obbOverlap(car, { x: b.x, z: b.z, a: b.a, hl: BUS_LENGTH / 2 + 0.5, hw: BUS_WIDTH / 2 + 0.5 }));
  }

  /** Selection and Follow also see a priority pose under cover or withheld by the triangle cap. */
  trackedPosition(id: string | null | undefined) {
    if (this.coveredBus?.id === id) return this.coveredBus;
    return this.budgetHidden?.id === id ? this.budgetHidden : this.positions.find(p => p.id === id);
  }

  followPosition(id: string) {
    const position = this.trackedPosition(id);
    if (!position) return null;
    const { x, z, report } = position;
    const covered = position === this.coveredBus;
    return { id, x, z, cars: covered || position === this.budgetHidden ? [] : [{ x, z }],
      tier: report.position.tier, hidden: covered ? 'covered' as const : null };
  }

  leftMappedRoads(id: string) {
    return this.unmappedTimetableId === id;
  }

  /** A known road can have a temporary gap in its published surface. */
  waitingForRoad(id: string) {
    return this.pending.get(id)?.pose ?? this.shown.get(id)?.to;
  }

  private trianglesPerBus() {
    const geometry = this.mesh.geometry;
    return (geometry.index?.count ?? geometry.attributes.position.count) / 3;
  }

  drawnTriangles() {
    return this.mesh.count * this.trianglesPerBus();
  }

  summary() {
    return { count: this.positions.length };
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }

  private crossesJoin(from: Snap, to: Snap) {
    const seam = this.opts.joinZ;
    return seam !== undefined && (from.z < seam) !== (to.z < seam);
  }

  private joinedStreet(from: Snap, to: Snap): Shown['join'] {
    if (!from.run.name || !to.run.name) return;
    const streetName = (run: TransportRun) => run.name?.replace(/ (Northwest|Northeast)$/, '');
    if (streetName(from.run) !== streetName(to.run)) return;
    type Leg = { run: BusRun; line: Line; start: number; end: number };
    const walk = (leg: Leg, distance: number, chain: Leg[]): Leg[] | undefined => {
      const length = Math.abs(leg.end-leg.start);
      if (distance > 900 || chain.length >= 16) return;
      if (leg.run === to.run && (to.s-leg.start)*(leg.end-leg.start) >= 0 &&
          Math.abs(to.s-leg.start) <= length && distance+Math.abs(to.s-leg.start) <= 900) return [...chain, { ...leg, end: to.s }];
      if (distance+length > 900) return;
      const end = leg.line.at(leg.end);
      const forward = Math.sign(leg.end-leg.start);
      for (const roads of this.roads) for (const next of roads.index.at(end.x, end.z)) {
        if (next.run === leg.run || chain.some(l => l.run === next.run) || streetName(next.run) !== streetName(to.run)) continue;
        for (const direction of [1, -1] as const) {
          if (next.run.direction && direction !== next.run.direction) continue;
          const start = direction === 1 ? 0 : next.line.length;
          if (next.i !== (direction === 1 ? 0 : next.run.pts.length-2)) continue;
          const entry = next.line.at(start);
          if (Math.hypot(entry.x-end.x, entry.z-end.z) > 0.15 ||
              (entry.dx*end.dx+entry.dz*end.dz)*direction*forward < 0.9) continue;
          const path = walk({ run: next.run, line: next.line, start, end: next.line.length-start }, distance+length, [...chain, leg]);
          if (path) return path;
        }
      }
    };
    const tangent = from.line.at(from.s);
    const direction = Math.sin(from.a)*tangent.dx + Math.cos(from.a)*tangent.dz > 0 ? 1 : -1;
    const legs = walk({ run: from.run, line: from.line, start: from.s, end: direction === 1 ? from.line.length : 0 }, 0, []);
    if (legs) return { legs, length: legs.reduce((n, l) => n+Math.abs(l.end-l.start), 0) };
  }

  private lerp(s: Shown, now: number): Snap {
    if (s.from === s.to) return s.to;
    const fraction = Math.min(1, (now - s.t0) / (s.timetableGlideMs || GLIDE_MS));
    const e = s.timetableGlideMs ? fraction : smooth(fraction);
    if (e === 1) return s.to;
    if (e === 0) return s.from;
    if (s.join) {
      let d = s.join.length * e;
      for (const leg of s.join.legs) {
        const length = Math.abs(leg.end-leg.start);
        if (d < length) {
          const direction = Math.sign(leg.end-leg.start);
          const station = leg.start + direction*d;
          const point = leg.line.at(station);
          return lanePose(leg.run, leg.line, station, Math.atan2(point.dx*direction, point.dz*direction), point.x, point.z);
        }
        d -= length;
      }
      return s.to;
    }
    const da = Math.atan2(Math.sin(s.to.a - s.from.a), Math.cos(s.to.a - s.from.a));
    return { ...s.from, s: s.from.s + (s.to.s-s.from.s)*e, x: s.from.x + (s.to.x - s.from.x) * e, z: s.from.z + (s.to.z - s.from.z) * e, a: s.from.a + da * e };
  }
}

function lanePose(run: BusRun, line: Line, s: number, a: number, x: number, z: number): Snap {
  const tangent = line.at(s);
  const reverse = Math.sin(a)*tangent.dx + Math.cos(a)*tangent.dz < 0;
  const lane = run.singleLane ? 0 : travelLaneOffset(run, reverse);
  return { x: x - Math.cos(a)*lane, z: z + Math.sin(a)*lane, a, run, line, s };
}

/**
 * Does the straight glide from a to b stay on the street? Around a bend the chord can cut across a
 * block, so sample it and require every sample within a carriageway of the run's centreline.
 */
function chordOnRun(a: { x: number; z: number }, b: { x: number; z: number }, run: TransportRun) {
  const limit = roadWidth(run) / 2 + 2;
  for (let k = 1; k < 8; k++) {
    const x = a.x + ((b.x - a.x) * k) / 8, z = a.z + ((b.z - a.z) * k) / 8;
    let d = Infinity;
    for (let i = 1; i < run.pts.length; i++) d = Math.min(d, segDist(x, z, run.pts[i - 1], run.pts[i]));
    if (d > limit) return false;
  }
  return true;
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function sharesBayRoad(a: Shown, b: Shown) {
  return a.report.timetable?.bay || b.report.timetable?.bay ||
    ((a.to.run.berths || a.from.run.berths) && (b.to.run.berths || b.from.run.berths));
}

function glideReach(bus: Shown) {
  return bus.join ? bus.join.length + BUS_SNAP_M : Math.hypot(bus.to.x - bus.from.x, bus.to.z - bus.from.z);
}

type Box = { x: number; z: number; a: number; hl: number; hw: number };

type BusPose = Pick<Box, 'x' | 'z' | 'a'>;
export function busBodiesOverlap(a: BusPose, b: BusPose, gap = 0) {
  const hl = (BUS_LENGTH + gap) / 2, hw = (BUS_WIDTH + gap) / 2;
  if (Math.abs(a.x - b.x) > BUS_LENGTH + BUS_WIDTH + gap ||
      Math.abs(a.z - b.z) > BUS_LENGTH + BUS_WIDTH + gap) return false;
  return obbOverlap({ ...a, hl, hw }, { ...b, hl, hw });
}

/** Separating-axis overlap of two rectangles (half length along heading, half width across). */
function obbOverlap(p: Box, q: Box) {
  const axes = [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2].map((a) => [Math.sin(a), Math.cos(a)]);
  const dx = q.x - p.x, dz = q.z - p.z;
  const extent = (b: Box, [ux, uz]: number[]) => {
    const fx = Math.sin(b.a), fz = Math.cos(b.a);
    return b.hl * Math.abs(fx * ux + fz * uz) + b.hw * Math.abs(-fz * ux + fx * uz);
  };
  return axes.every((u) => Math.abs(dx * u[0] + dz * u[1]) <= extent(p, u) + extent(q, u));
}
