import * as THREE from 'three';
import { lonLatToScene } from '../core/places';
import type { RoutesFile, TerminalRail, TrainState } from '../model/types';
import { Line, segDist, type P2 } from '../vignette/geom';
import { S70_LAYOUT, S70_LENGTH, s70Material, s70Sections } from '../vignette/streetcar';
import { STREETCAR_ROUTE } from './streetcar';
import { nearestOnLine } from './line-distance';
import { streetcarShapes } from './streetcar-shape';
import { POOL, type PoolSink } from './headlight-pools';

type Origin = { lon: number; lat: number };
type Height = (x: number, z: number) => number | null;
type Path = { line: Line; cum: number[] };

const IDS = ['B', 'C', 'A'] as const;
const centreOf = (id: (typeof IDS)[number]) => (S70_LAYOUT.sections[id].from + S70_LAYOUT.sections[id].to) / 2;
const lengthOf = (id: (typeof IDS)[number]) => S70_LAYOUT.sections[id].to - S70_LAYOUT.sections[id].from;

/**
 * Scene polylines of the streetcar paths, keyed by path id, with GTFS distances: the same filleted
 * shape the rails are drawn from (streetcar-shape.ts), with `cum` carried onto its points.
 */
export function streetcarPaths(rf: Pick<RoutesFile, 'paths'>, origin: Origin) {
  const out = new Map<string, Path>();
  for (const shape of streetcarShapes(rf, origin, STREETCAR_ROUTE)) out.set(shape.id, { line: new Line(shape.pts), cum: [...shape.cum] });
  return out;
}

/** Share the terminal path and its chainage between the S70 and historical road occupancy. */
export function streetcarPosition(rf: RoutesFile, origin: Origin) {
  const paths = streetcarPaths(rf, origin);
  const exits = new WeakMap<TerminalRail['points'], Path>();
  return {
    paths,
    at(t: TrainState) {
      const move = t.terminalRail;
      if (!move) {
        const path = paths.get(t.pathId);
        if (!path) return;
        const along = alongAt(path, t.s.value);
        const berth = t.terminalBerth;
        const departure = berth && paths.get(berth.pathId);
        if (!departure || !berth) return { path, along };
        const point = pointAt(departure, berth.s);
        const target = nearestOnLine(path.line, point.x, point.z).s;
        return { path, along: along + (target - along) * berth.progress };
      }
      let path = exits.get(move.points);
      if (!path) {
        const line = new Line(move.points.map(([lon, lat]) => lonLatToScene(origin, lon, lat)));
        path = { line, cum: line.cum };
        exits.set(move.points, path);
      }
      return { path, along: move.fraction * path.line.length };
    },
  };
}

/** Drawn distance along the scene polyline for a GTFS distance s (proportional per segment). */
export function alongAt(path: Path, s: number) {
  const { cum, line } = path;
  const first = cum[0],
    last = cum[cum.length - 1];
  if (s <= first) return s - first;
  if (s >= last) return line.length + (s - last);
  let lo = 0,
    hi = cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m] <= s) lo = m;
    else hi = m;
  }
  const f = cum[hi] > cum[lo] ? (s - cum[lo]) / (cum[hi] - cum[lo]) : 0;
  return line.cum[lo] + f * (line.cum[hi] - line.cum[lo]);
}

/** Scene point at a drawn distance along a path, extended straight past either end. */
export function pointAlong(path: Path, along: number) {
  const { line } = path;
  if (along < 0 || along > line.length) {
    // Off the end of the shape (a car dwelling at a terminal): continue along the end segment.
    const end = along < 0 ? line.at(0) : line.at(line.length);
    const over = along < 0 ? along : along - line.length;
    return { ...end, x: end.x + end.dx * over, z: end.z + end.dz * over };
  }
  return line.at(along);
}

/** Scene point at GTFS distance s along a path. */
export function pointAt(path: Path, s: number) {
  return pointAlong(path, alongAt(path, s));
}

/**
 * Atlanta Streetcar vehicles: one Siemens S70 per scheduled (or live) trip, placed
 * by its real kinematics. The centre section rides its own truck; each end section
 * hangs from the centre at its joint and rides its power truck. Cab A leads.
 */
export function createStreetcarCars(rf: RoutesFile, origin: Origin, height: Height, clippingPlanes: THREE.Plane[]) {
  const positions = streetcarPosition(rf, origin);
  const group = new THREE.Group();
  group.name = 'Atlanta Streetcar cars';
  const night = { value: 0 };
  const material = s70Material(night) as THREE.Material;
  material.clippingPlanes = clippingPlanes;
  const geometry = s70Sections({ leadingA: true });
  const pool: THREE.Mesh[][] = [];
  // Drawn section footprints, for road traffic to yield to.
  let footprints: { a: P2; b: P2; y: number }[] = [];
  const v = new THREE.Vector3(),
    joint = new THREE.Vector3(),
    truck = new THREE.Vector3();
  // Kinematic offsets are real metres, so they apply along the drawn shape, not in GTFS
  // distance (which differs from the drawn geometry by up to 8% on some paths).
  const on = (path: Path, along: number) => {
    const p = pointAlong(path, along),
      y = height(p.x, p.z);
    return y === null ? null : new THREE.Vector3(p.x, y, p.z);
  };
  const aim = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    v.subVectors(to, from).normalize();
    mesh.rotation.set(-Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)), Math.atan2(v.x, v.z), 0, 'YXZ');
  };

  function update(states: readonly TrainState[], dark: number) {
    night.value = dark;
    footprints = [];
    let used = 0;
    for (const t of states) {
      if (t.routeId !== STREETCAR_ROUTE) continue;
      const pose = positions.at(t);
      if (!pose) continue;
      // The car's centre on the drawn shape; every pivot offset below is in drawn metres.
      const { path, along: s } = pose;
      const c0 = on(path, s - 0.9),
        c1 = on(path, s + 0.9),
        tA = on(path, s + S70_LAYOUT.sections.A.pivots[1]),
        tB = on(path, s + S70_LAYOUT.sections.B.pivots[1]);
      // Draw a car only when both of its ends stand on a mounted board.
      const ends = [on(path, s - S70_LENGTH / 2), on(path, s + S70_LENGTH / 2)];
      if (!c0 || !c1 || !tA || !tB || ends.some((e) => !e)) continue;
      let car = pool[used];
      if (!car) {
        car = geometry.map((g, k) => {
          const mesh = new THREE.Mesh(g.geometry, material);
          // Like other moving vehicles: the shadow map redraws only when the camera or sun moves.
          mesh.castShadow = false;
          mesh.receiveShadow = true;
          mesh.userData.lengthM = lengthOf(IDS[k]);
          group.add(mesh);
          return mesh;
        });
        pool[used] = car;
      }
      used++;
      const [B, C, A] = car;
      // C: midway between its axles, along their chord.
      C.position.addVectors(c0, c1).multiplyScalar(0.5);
      aim(C, c0, c1);
      C.updateMatrixWorld(true);
      for (const [mesh, id, trk] of [
        [A, 'A', tA],
        [B, 'B', tB],
      ] as const) {
        const sec = S70_LAYOUT.sections[id];
        joint.set(0, 0, sec.pivots[0]).applyMatrix4(C.matrixWorld);
        truck.copy(trk);
        // The joint's local z within the section; the section aims from joint to truck.
        const zj = sec.pivots[0] - centreOf(id);
        const forward = id === 'A' ? truck.clone().sub(joint) : joint.clone().sub(truck);
        forward.normalize();
        mesh.position.copy(joint).addScaledVector(forward, -zj);
        aim(mesh, new THREE.Vector3(), forward);
      }
      // Cab A leads, then the centre section.
      for (const [k, mesh] of car.entries()) {
        mesh.userData.consistIndex = IDS.length - 1 - k;
        mesh.userData.trainId = t.id;
        mesh.visible = true;
        const half = mesh.userData.lengthM / 2;
        const dir = new THREE.Vector3(0, 0, 1).applyEuler(mesh.rotation);
        footprints.push({
          a: [mesh.position.x - dir.x * half, mesh.position.z - dir.z * half],
          b: [mesh.position.x + dir.x * half, mesh.position.z + dir.z * half],
          y: mesh.position.y,
        });
      }
      // Cab A leads along +s: a pool on the street ahead of it, where both ends stand on a board.
      if (api.lights?.active) {
        const n0 = on(path, s + S70_LENGTH / 2 - 0.5), n1 = on(path, s + S70_LENGTH / 2 + POOL.bus.length);
        if (n0 && n1 && api.lights.inRange(n0.x, n0.y, n0.z)) api.lights.add(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, POOL.bus.width, POOL.bus.power);
      }
    }
    for (let i = used; i < pool.length; i++) for (const mesh of pool[i]) mesh.visible = false;
    return used;
  }

  const api = {
    /** Headlight pools at night on High (city/headlight-pools.ts); City sets it, unset on Low. */
    lights: null as PoolSink | null,
    group,
    update,
    /** Drawn section meshes, for Follow and picking. */
    cars: () => pool.flat().filter((m) => m.visible),
    /** True where a drawn streetcar section (1.4 m half-width) lies within margin. Given a
     * height `y`, sections on another level (2.5 m or more apart, a bridge overhead) don't count. */
    occupied(x: number, z: number, margin: number, y?: number) {
      for (const { a, b, y: fy } of footprints) {
        if (y !== undefined && Math.abs(y - fy) >= 2.5) continue;
        if (Math.min(a[0], b[0]) - margin - 2 > x || Math.max(a[0], b[0]) + margin + 2 < x) continue;
        if (Math.min(a[1], b[1]) - margin - 2 > z || Math.max(a[1], b[1]) + margin + 2 < z) continue;
        if (segDist(x, z, a, b) < 1.4 + margin) return true;
      }
      return false;
    },
    dispose() {
      for (const g of geometry) g.geometry.dispose();
      material.dispose();
      group.clear();
    },
  };
  return api;
}

/** Embedded track lanes for road traffic, with each segment's heading (one-way loop). */
export function streetcarLanes(rf: Pick<RoutesFile, 'paths'>, origin: Origin) {
  return [...streetcarPaths(rf, origin).values()].map(({ line }) => ({
    pts: line.pts,
    halfWidth: 1.6,
    headings: line.pts.slice(1).map((b, i) => Math.atan2(b[0] - line.pts[i][0], b[1] - line.pts[i][1])),
  }));
}

/** Half a model car's width plus a little clearance. A car in the next lane (about 3.3 m
 * from the streetcar's centreline) stays drawn; one in the streetcar's lane, or crossing its
 * path, does not. */
const CAR_HALF_WIDTH_M = 1;

/** True when a car centred at (x, y, z), `lengthM` long and heading `headingRad` (clockwise from
 * +z, as `Math.atan2(dx, dz)`), would overlap a drawn streetcar: its centre or either end
 * comes within the streetcar's half width plus the car's, on the same level. */
export function streetcarCovers(streetcar: { occupied(x: number, z: number, margin: number, y?: number): boolean },
  x: number, y: number, z: number, lengthM: number, headingRad: number) {
  const hx = Math.sin(headingRad) * lengthM / 2, hz = Math.cos(headingRad) * lengthM / 2;
  return streetcar.occupied(x, z, CAR_HALF_WIDTH_M, y)
    || streetcar.occupied(x + hx, z + hz, CAR_HALF_WIDTH_M, y)
    || streetcar.occupied(x - hx, z - hz, CAR_HALF_WIDTH_M, y);
}
