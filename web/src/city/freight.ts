import { carInterval, EDGE_ALLOWANCE, type RouteInterval } from './route-interval';
import type { TerminalRoute } from './terminal-route';
import { autorackPaint, FreightBatches, freightMaterial } from './freight-batches';
import { POOL, type PoolSink } from './headlight-pools';
import * as THREE from 'three';
import type { FreightTreadPoint } from '../terrain/transport';
import { FREIGHT_LENGTH, FREIGHT_TRUCK_SPACING } from '../vignette/freight-stock';
import { COUPLER_GAP, MAX_UNITS, maxTrainLength, passageSummary, planPassage, type LineProfile, type Passage } from './freight-consist';
import { freightGeometry } from '../vignette/freight-stock';
import { Line, type P2 } from '../vignette/geom';
import { GHOST, type CityGhosts } from './ghosts';
import { keptCar, type CarPoint } from './vehicle-follow';

/** A ghost freight car's stand-in: one box, its length scaled per unit (the proxy option). */
const PROXY = new THREE.BoxGeometry(3.1, 4.2, 1).translate(0, 2.1, 0);
/** The break between proxy boxes (m), and the track dashes under a cover. */
const PROXY_GAP = 1.6;
const DASH = { pitch: 10, length: 5.5 } as const;

// A replayable model railway passage. Its phase, speed and consist are illustrative.
const ENTRY_MS = Date.parse('2026-11-20T19:12:02Z');
const SPEED_MPS = 4.5;
/** CSX-like power downtown. Autoracks and double-stack wells run since the drawn centreline was
 * smoothed to a 150 m minimum radius (#512): every kind swings at most MAX_CURVE_SWING_M on its
 * curves and clears every deck by MIN_OVERHEAD_CLEARANCE_M (freight-clearance.test.ts). Intermodal
 * stays a minority recipe on this through line (docs/freight-consists.md). */
export const DOWNTOWN_PROFILE: LineProfile = { railroad: 'csx', recipes: { manifest: 0.55, intermodal: 0.15, unit: 0.3 } };
export const DOWNTOWN_LINE = 'Atlanta Terminal Subdivision';
const LINE_ID = 'csx:downtown';
/** The downtown passage's train id (poses' userData.trainId): a freight selection names it. */
export const FREIGHT_ID = 'illustrative:freight:downtown';
/** One passage per slot, alternating direction. Fixed from the epoch so every tier and reload
 * agrees on the slot; long enough for the longest train to cross the mapped track (asserted). */
export const DOWNTOWN_SLOT_MS = 15 * 60 * 1000;
export const DOWNTOWN_ENTRY_MS = ENTRY_MS;
// Twice the former period allows a 936 m train to clear both extensions.
// Anchor the tank passage at its original downtown entry, independent of residency.
export const TERMINAL_SLOT_MS = 30 * 60 * 1000;
const TERMINAL_ANCHOR = Date.parse('2026-12-18T17:42:02Z');
const MIN_SECTION_M = 12;
const TURN = new THREE.Quaternion(0, 1, 0, 0);

/** The tread runs CityFreight draws a train on: runs joined where they meet on the chainage and in space. */
export function visibleSections(runs: FreightTreadPoint[][]) {
  const oriented = runs.filter(run => run.length >= 2).map(run =>
    run[0].s < run[run.length - 1].s ? run : [...run].reverse()).sort((a, b) => a[0].s - b[0].s);
  const sections: FreightTreadPoint[][] = [];
  for (const run of oriented) {
    const previous = sections[sections.length - 1];
    const last = previous?.[previous.length - 1];
    if (last && Math.abs(last.s - run[0].s) < .03 && last.position.distanceTo(run[0].position) < .3) {
      for (let i = 1; i < run.length; i++) previous.push(run[i]);
    } else {
      sections.push([...run]);
    }
  }
  // A sliver left by a terrain opening cannot establish a road car's two truck positions. Fixed at the
  // boxcar's 12 m truck spacing so a shorter switcher in the consist doesn't expose new slivers.
  return sections.filter(section => section[section.length - 1].s - section[0].s >= MIN_SECTION_M);
}

/** Sample the drawn tread between trucks. Just outside an opening, extrapolate so the
 * visible end of a straddling car keeps moving through the mouth's clipping plane. */
function sample(points: FreightTreadPoint[], s: number, target: THREE.Vector3) {
  let left = 0, right = points.length - 1;
  while (right - left > 1) {
    const mid = (left + right) >> 1;
    if (s < points[mid].s) right = mid;
    else left = mid;
  }
  const a = points[left], b = points[right];
  return target.lerpVectors(a.position, b.position, (s - a.s) / (b.s - a.s));
}

function cutPlane(end: FreightTreadPoint, inside: FreightTreadPoint) {
  const normal = inside.position.clone().sub(end.position).setY(0).normalize();
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, end.position);
}

export class CityFreight {
  /** Headlight pools at night on High (city/headlight-pools.ts); unset on Low. Lead unit only. */
  lights: PoolSink | null = null;
  private readonly poolNear = new THREE.Vector3();
  private readonly poolFar = new THREE.Vector3();
  private batches: FreightBatches;
  get group() { return this.batches.group; }
  get poses() { return this.batches.poses; }
  private sections: ReturnType<typeof this.makeSection>[];
  private materials: THREE.Material[] = [];
  private nose = new THREE.Vector3();
  private tail = new THREE.Vector3();
  private orientation = new THREE.Matrix4();
  private passages = new Map<number, Passage>();
  /** Total mapped length (start of the first section to the end of the last). */
  readonly spanM: number;
  private firstS: number;
  visibleCars = 0;
  draws = 0;

  private route?: TerminalRoute;
  private edgeMaterials = new Map<THREE.Plane, THREE.Material>();
  private get extent() { return this.route?.intervals() ?? this.local; }
  private local: RouteInterval[];

  constructor(treads: FreightTreadPoint[][], private edges: THREE.Plane[], low = false, extend?: (end: number) => TerminalRoute) {
    this.batches = new FreightBatches(low);
    this.sections = visibleSections(treads).map(points => this.makeSection(points));
    this.firstS = this.sections[0]?.start ?? 0;
    this.spanM = (this.sections[this.sections.length - 1]?.end ?? 0) - this.firstS;
    const end = this.firstS + this.spanM;
    // Only extend a complete downtown bake. An old or partial set of
    // treads must never bridge an unsupported stretch by extrapolation.
    const east = this.sections[0]?.points[0].position;
    const north = this.sections.at(-1)?.points.at(-1)?.position;
    if (east && north && this.firstS === 0 && Math.abs(east.x - 1000) < .3 && Math.abs(north.z + 1300) < .3)
      this.route = extend?.(end);
    this.local = [{ start: this.firstS, end }];
    if (this.route) {
      this.firstS = this.route.first;
      this.spanM = this.route.last - this.firstS;
    }
    const needed = (this.spanM + maxTrainLength(DOWNTOWN_PROFILE)) / SPEED_MPS * 1000;
    if (needed > (this.route ? TERMINAL_SLOT_MS : DOWNTOWN_SLOT_MS)) console.warn(`Downtown freight slot is too short: ${Math.round(needed / 1000)} s needed`);
  }

  private makeSection(points: FreightTreadPoint[]) {
    const last = points.length - 1;
    // Clipping is local to a mouth: an interior car can round a bend behind that plane.
    const startCut = cutPlane(points[0], points[1]);
    const endCut = cutPlane(points[last], points[last - 1]);
    const materials = [[], [startCut], [endCut], [startCut, endCut]].map(cuts =>
      freightMaterial([...this.edges, ...cuts]));
    this.materials.push(...materials);
    for (const m of materials) this.batches.prewarm(m);
    const poses = Array.from({ length: MAX_UNITS }, () => {
      const pose = this.batches.createPose(materials[0]);
      pose.userData.trainId = FREIGHT_ID;
      pose.userData.line = DOWNTOWN_LINE;
      pose.userData.railroad = 'csx';
      return pose;
    });
    return { points, start: points[0].s, end: points[last].s, poses, materials, startCut, endCut };
  }

  passage(slot: number) {
    let p = this.passages.get(slot);
    if (!p) {
      if (this.passages.size > 64) this.passages.clear();
      this.passages.set(slot, (p = planPassage(DOWNTOWN_PROFILE, slot, LINE_ID)));
    }
    return p;
  }

  /**
   * Where the passage is at a clock: its direction, the lead's front coupler (`head`) and each unit's
   * centre chainage. Pure: ghosts and dev readouts place hidden units from it.
   */
  at(clockMs: number) {
    const period = this.route ? TERMINAL_SLOT_MS : DOWNTOWN_SLOT_MS;
    const since = this.route ? clockMs - TERMINAL_ANCHOR - this.firstS / SPEED_MPS * 1000 : clockMs - ENTRY_MS;
    const index = Math.floor(since / period);
    const slot = this.route ? index + (TERMINAL_ANCHOR - ENTRY_MS) / DOWNTOWN_SLOT_MS : index;
    const passage = this.passage(slot);
    const travelled = (since - index * period) * SPEED_MPS / 1000;
    // Even slots run up the chainage, odd slots down it. `head` is the lead's front coupler.
    const dir: 1 | -1 = slot % 2 ? -1 : 1;
    const head = dir === 1 ? this.firstS + travelled : this.firstS + this.spanM - travelled;
    let front = head;
    const units = passage.units.map(unit => {
      const length = FREIGHT_LENGTH[unit.kind];
      const center = front - dir * length / 2;
      front -= dir * (length + COUPLER_GAP);
      return { unit, length, center };
    });
    return { passage, dir, head, units };
  }

  /** Ghosts for units under a cover (city/ghosts.ts), rust: `proxy` boxes or the `real` car shapes. */
  ghosts: CityGhosts | null = null;
  ghostMode: 'proxy' | 'real' = 'proxy';
  ghostCars = 0;
  private covered: { a: number; b: number; line: Line; y: (x: number, z: number) => number }[] = [];
  private uncovered = false;
  private ghostNose = new THREE.Vector3();
  private ghostTail = new THREE.Vector3();
  private ghostMatrix = new THREE.Matrix4();
  private ghostQuat = new THREE.Quaternion();
  private ghostScale = new THREE.Vector3();
  private ghostClip = new THREE.Vector4();
  private gapFrom = new THREE.Vector3();
  private gapTo = new THREE.Vector3();
  /**
   * The covered runs (covered-span.ts coveredRuns): their track and bed, and the freight distances of
   * the gap each fills. A hidden unit is placed along one, linear in chainage between its mouths.
   */
  setCovered(runs: readonly { pts: readonly P2[]; freightS?: [number, number]; bedAt?: (x: number, z: number) => number }[]) {
    // No covered span, no ghosts: a break in the drawn track is then just where the track stops.
    this.uncovered = runs.length === 0;
    this.covered = runs.filter(r => r.freightS && r.pts.length > 1)
      .map(r => ({ a: r.freightS![0], b: r.freightS![1], line: new Line(r.pts as P2[]), y: r.bedAt ?? (() => 0) }));
    this.dashList = undefined;
  }
  /**
   * On the gap's covered run (or a straight line where none matches) at chainage s, before the end blend.
   * A gap can reach a metre or two past its run's mouths (City's drawn track stops short of some): the
   * run carries on along its end tangent there.
   */
  private runAt(g: { s0: number; s1: number; from: THREE.Vector3; to: THREE.Vector3 }, s: number, target: THREE.Vector3) {
    const run = this.covered.find(r => Math.min(r.a, r.b) < g.s1 && Math.max(r.a, r.b) > g.s0);
    if (!run) return target.lerpVectors(g.from, g.to, (s - g.s0) / (g.s1 - g.s0 || 1));
    const u = (s - run.a) / (run.b - run.a || 1) * run.line.length, on = Math.min(run.line.length, Math.max(0, u));
    const p = run.line.at(on), x = p.x + p.dx * (u - on), z = p.z + p.dz * (u - on);
    return target.set(x, run.y(x, z), z);
  }
  /** Where the tread runs at chainage s: a drawn section's, or through a gap, meeting both ends exactly. */
  private treadAt(s: number, target: THREE.Vector3) {
    if (this.route && (s < 0 || s > this.route.downtownEnd)) return this.route.sample(s, target) !== null;
    for (const section of this.sections) if (s >= section.start && s <= section.end) { sample(section.points, s, target); return true; }
    for (const g of this.gaps) {
      if (s < g.s0 || s > g.s1) continue;
      // The run's own position, plus the offset to each drawn end blended across the gap: exact at both.
      this.runAt(g, g.s0, this.gapFrom); this.gapFrom.subVectors(g.from, this.gapFrom);
      this.runAt(g, g.s1, this.gapTo); this.gapTo.subVectors(g.to, this.gapTo);
      const t = (s - g.s0) / (g.s1 - g.s0 || 1);
      this.runAt(g, s, target).add(this.gapFrom.lerp(this.gapTo, t));
      return true;
    }
    return false;
  }

  private gapList?: { s0: number; s1: number; from: THREE.Vector3; to: THREE.Vector3 }[];
  /**
   * The passage at a clock as its card shows it: consist and lead, whether its cars are drawn or
   * covered. Null once no unit is on the mapped track (between passages in a slot).
   */
  describe(clockMs: number) {
    const { passage, units } = this.at(clockMs), extent = this.extent;
    if (!units.some(u => {
      const run = carInterval(extent, u.center, u.length);
      return run && u.center + u.length / 2 > run.start && u.center - u.length / 2 < run.end;
    })) return null;
    return { line: DOWNTOWN_LINE, railroad: 'csx' as const, consist: passageSummary(passage), lead: passage.units[0]?.kind };
  }
  /**
   * The passage's units where follow aims, lead first: on the drawn tread or through a cover, cut
   * only by the mapped track's ends and the board's edges. Empty off the mapped track.
   */
  followCars(clockMs: number): CarPoint[] {
    const extent = this.extent;
    return this.at(clockMs).units.flatMap(({ length, center }) => {
      const run = carInterval(extent, center, length);
      if (!run) return [];
      const lo = Math.max(run.start, center - length / 2), hi = Math.min(run.end, center + length / 2);
      if (hi <= lo || !this.treadAt(lo === run.start ? lo + .001 : lo, this.followFrom)
        || !this.treadAt(hi === run.end ? hi - .001 : hi, this.followTo)) return [];
      return keptCar(this.followFrom, this.followTo, this.edges, (hi - lo) / length) ?? [];
    });
  }
  private followFrom = new THREE.Vector3();
  private followTo = new THREE.Vector3();

  /** The hidden stretches between drawn sections (tunnel, lid), chainage and end positions. */
  get gaps() {
    // Sections never change: built once (treadAt asks for every car end and dash, every frame).
    return this.gapList ??= this.sections.slice(1).map((b, i) => {
      const a = this.sections[i];
      return { s0: a.end, s1: b.start, from: a.points[a.points.length - 1].position, to: b.points[0].position };
    });
  }

  update(clockMs: number) {
    const at = this.at(clockMs), { passage, dir, head } = at;
    const summary = passageSummary(passage);
    this.visibleCars = 0;
    const extent = this.extent;
    this.batches.begin();
    for (const [nth, section] of this.sections.entries()) {
      const first = !!this.route && nth === 0, last = !!this.route && nth === this.sections.length - 1;
      const place = (s: number, target: THREE.Vector3) => {
        if (this.route && ((first && s < section.start) || (last && s > section.end))) {
          if (this.route.sample(s, target) === null) return false;
        } else sample(section.points, s, target);
        return true;
      };
      let front = head;
      section.poses.forEach((car, i) => {
        const unit = passage.units[i];
        if (!unit) { car.visible = false; return; }
        const length = FREIGHT_LENGTH[unit.kind];
        const center = front - dir * length / 2;
        front -= dir * (length + COUPLER_GAP);
        const lo = center - length / 2, hi = center + length / 2;
        if ((!first && hi <= section.start) || (!last && lo >= section.end)) { car.visible = false; return; }
        const run = carInterval(extent, center, length);
        if (!run) { car.visible = false; return; }
        const cut = Number(!first && lo < section.start) + 2 * Number(!last && hi > section.end);
        const edge = lo < run.start + EDGE_ALLOWANCE ? run.startEdge : hi > run.end - EDGE_ALLOWANCE ? run.endEdge : undefined;
        car.visible = true;
        car.material = section.materials[cut];
        if (edge) {
          let material = this.edgeMaterials.get(edge);
          if (!material) {
            material = freightMaterial([...this.edges, edge]);
            this.edgeMaterials.set(edge, material);
            this.materials.push(material);
          }
          car.material = material;
        }
        car.userData.lengthM = length;
        // A unit astride two sections has two poses: the one further along its travel is in front.
        car.userData.consistIndex = i - dir * nth / (2 * this.sections.length);
        car.userData.kind = unit.kind;
        car.userData.consist = summary;
        car.userData.lead = passage.units[0].kind;
        // The nose truck leads in the direction of travel; flipped units run the other way round.
        const truck = dir * FREIGHT_TRUCK_SPACING[unit.kind] / 2;
        const frontOk = place(center + truck, this.nose), rearOk = place(center - truck, this.tail);
        // A truck outside the exposed edge has no railhead. Keep the body
        // level with the inside truck while its corners clear the plane.
        if (!frontOk && !rearOk) {
          const inside = THREE.MathUtils.clamp(center, run.start + .01, run.end - .01);
          if (!this.treadAt(inside, this.poolNear)) { car.visible = false; return; }
          this.tail.y = this.poolNear.y;
        }
        if (!frontOk) this.nose.y = this.tail.y;
        if (!rearOk) this.tail.y = this.nose.y;
        car.position.addVectors(this.nose, this.tail).multiplyScalar(.5);
        car.quaternion.setFromRotationMatrix(this.orientation.lookAt(this.nose, this.tail, car.up));
        if (unit.flip) car.rotateY(Math.PI);
        this.batches.append(unit.kind, car, unit.load, i === 0, unit.kind === 'autorack' ? autorackPaint(passage.slot, i) : 0);
        this.visibleCars++;
        // The lead's headlamps light the track ahead of its front coupler, where that track is drawn
        // (a section's ends are its tunnel and cut mouths, so a pool never reaches under a cover).
        const far = head + dir * POOL.rail.length;
        if (i === 0 && this.lights?.active && Math.min(head, far) >= (first ? run.start : Math.max(run.start, section.start))
          && Math.max(head, far) <= (last ? run.end : Math.min(section.end, run.end))) {
          place(head, this.poolNear);
          if (this.lights.inRange(this.poolNear.x, this.poolNear.y, this.poolNear.z)) {
            place(far, this.poolFar);
            this.lights.add(this.poolNear.x, this.poolNear.y + 0.1, this.poolNear.z, this.poolFar.x, this.poolFar.y + 0.1, this.poolFar.z, POOL.rail.width, POOL.rail.power);
          }
        }
      });
    }
    this.draws = this.batches.finish();
    this.ghostCars = 0;
    if (this.ghosts && !this.uncovered) this.placeGhosts(at.units, dir);
  }

  /** Units in a gap between drawn sections, or astride one's end: their hidden part, in rust. */
  private placeGhosts(units: ReturnType<CityFreight['at']>['units'], dir: 1 | -1) {
    const gaps = this.gaps;
    units.forEach(({ unit, length, center }, i) => {
      const lo = center - length / 2, hi = center + length / 2;
      const gi = gaps.findIndex(g => hi > g.s0 && lo < g.s1);
      // A car longer than its cover (spanning both portals) has one clip plane to give: skip its ghost.
      if (gi < 0 || (lo < gaps[gi].s0 && hi > gaps[gi].s1)) return;
      const truck = dir * FREIGHT_TRUCK_SPACING[unit.kind] / 2;
      if (!this.treadAt(center + truck, this.ghostNose) || !this.treadAt(center - truck, this.ghostTail)) return;
      this.ghostQuat.setFromRotationMatrix(this.orientation.lookAt(this.ghostNose, this.ghostTail, THREE.Object3D.DEFAULT_UP));
      if (unit.flip) this.ghostQuat.multiply(TURN);
      // Real shapes, except wells: their containers come per car from a load the ghost batch can't
      // carry (an empty well would show the default double stack), so wells keep the proxy box.
      const proxy = this.ghostMode === 'proxy' || unit.kind.startsWith('well');
      // A visible break between proxy boxes, so a train reads as cars, not a ribbon.
      this.ghostScale.set(1, 1, proxy ? Math.max(1, length - PROXY_GAP) : 1);
      this.ghostMatrix.compose(this.gapFrom.addVectors(this.ghostNose, this.ghostTail).multiplyScalar(0.5), this.ghostQuat, this.ghostScale);
      // Astride a mouth, keep the gap side of that section end (the drawn car is clipped to the other).
      const g = gaps[gi];
      let clip: THREE.Vector4 | null = null;
      const end = lo < g.s0 ? this.sections[gi].endCut : hi > g.s1 ? this.sections[gi + 1].startCut : null;
      if (end) clip = this.ghostClip.set(-end.normal.x, -end.normal.y, -end.normal.z, -end.constant);
      const batch = proxy
        ? this.ghosts!.batch('freight proxy', () => PROXY, this.edges, MAX_UNITS)
        : this.ghosts!.batch(`freight ${unit.kind}`, () => freightGeometry(unit.kind, { low: false, leadFront: true }), this.edges, MAX_UNITS);
      // Alternate cars take the alternate code: the ink outlines where the code changes, each car's break.
      if (batch.add(this.ghostMatrix, i % 2 ? GHOST.freightAlt : GHOST.freight, clip)) this.ghostCars++;
    });
    // Every cover on the route shows its whole track, portal to portal, wherever the train is (Sam, as
    // for MARTA routes), as dashes in the route track's batch. Their code is above the cars', so under a
    // car the car wins and its breaks stay inked.
    const track = this.ghosts!.track(this.edges);
    for (const dash of this.dashes) track.add(dash, GHOST.freightTrack);
  }

  private dashList?: THREE.Matrix4[];
  /** The covers' track dashes, built once: sections and covered runs don't change after setCovered. */
  private get dashes() {
    return this.dashList ??= this.gaps.flatMap(g => {
      const out: THREE.Matrix4[] = [];
      // Each whole dash inside the gap: none reaches past a portal onto drawn track.
      for (let s = g.s0 + DASH.pitch / 2; s + DASH.length / 2 <= g.s1; s += DASH.pitch) {
        if (!this.treadAt(s, this.ghostNose) || !this.treadAt(Math.min(g.s1, s + 1), this.ghostTail)) continue;
        this.ghostQuat.setFromRotationMatrix(this.orientation.lookAt(this.ghostNose, this.ghostTail, THREE.Object3D.DEFAULT_UP));
        this.ghostScale.set(1, 1, DASH.length);
        out.push(new THREE.Matrix4().compose(this.ghostNose, this.ghostQuat, this.ghostScale));
      }
      return out;
    });
  }

  dispose() {
    this.batches.dispose();
    for (const mat of this.materials) mat.dispose();
  }
}
