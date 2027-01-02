import * as THREE from 'three';
import { onStudyTread, wheelPlane } from '../../../pipeline/prototypes/highway-four/contact';
import type { Build } from '../core/slice';
import { vanPaintIndex } from '../vignette/vehicles';
import { SEMI_LENGTH } from '../vignette/road-semi';
import type { TerrainCity } from '../terrain/transport-data';
import { boardHeights, type ConnectorBoard, type ConnectorTrafficOptions } from './connector-traffic';
import { farCar, farTruck, FAR_TRUCK_LENGTH } from './far-car';
import { POOL } from './headlight-pools';
import { eachFlowCar, FlowHours, flowRunSteps, flowTrack, SHORTEST, type FlowTrack } from './lane-flow';
import { CULL_MARGIN, CULL_Y, edgeFade, isTruck, MIN_CAR_PX, passengerKind, pointAt, RoadTraffic, spanAt, write, writeOnPlane, type LaneState, type Slot, type TrafficCourse } from './road-traffic';
import { inside, type Span, type ThroughFleet } from './tiles/freeway-traffic';
import { bodyLength, dealLooks, FIRST_PAINT, fleetFor } from './traffic-bodies';

type Bounds = TerrainCity['bounds'];
type FlowSlot = Slot & { length: number };
/** Lighter than the quiet streets' mix: dark paint is lost on dark asphalt from a distance, at dusk above all (#1638). */
const TONES = { colour: .26, light: .72, dark: .02 };
/** Pickups and semis are painted from this instead. */
const PAINTS = ['#f4f2ee', '#f4f2ee', '#f4f2ee', '#e9e9e7', '#e9e9e7', '#b8bcc0', '#b8bcc0', '#d9c9a3', '#a3322b', '#5b7fa6'];
/** How near (m) a car gets its full body, and how far past that it keeps it. */
const NEAR = 250, KEEP = 20;
/** The most full bodies of one kind, and the most far cars, drawn at once. */
const NEAR_CARS = 160, FAR_CARS = 9000;
/** Metres over which a car dissolves where its lane joins another. */
const JOIN_FADE = 9;
/** Height samples a frame before new road waits for its closer look. */
const CLOSE_LOOKS = 500;

/** Every highway lane of the board with its cars, dealt once: a board that loads only shows more of them. */
export interface FreewayFlow {
  through: ThroughFleet; courses: TrafficCourse[]; tracks: { lane: TrafficCourse; track: FlowTrack<FlowSlot> }[]; slots: FlowSlot[];
  /** Where each lane is drawn with these boards mounted. */
  on(boards: readonly Bounds[]): Build<ReadonlyMap<TrafficCourse, Span[]>>;
}

function flowSlot(lane: TrafficCourse, random: () => number): FlowSlot {
  const u = random(), slot = { lane, phase: 0, threshold: random(), color: new THREE.Color(PAINTS[Math.floor(random() * PAINTS.length)]) };
  if (u < lane.truckShare) {
    const semi = u < lane.truckShare * (lane.semiShare ?? .15);
    return { ...slot, kind: semi ? 'semi' : 'box', length: semi ? SEMI_LENGTH : bodyLength('boxTruck') };
  }
  const { kind } = passengerKind((u - lane.truckShare) / (1 - lane.truckShare));
  // Room for the longest body the kind may be dealt.
  return { ...slot, kind, length: 5.9 };
}

export function* freewayFlow(through: ThroughFleet): Build<FreewayFlow> {
  const courses: TrafficCourse[] = [...through.courses, ...through.lanes.filter(lane => !through.owns(lane))];
  yield 'lane flow lanes';
  const runs = yield* flowRunSteps(courses), tracks: FreewayFlow['tracks'] = [], point = { x: 0, z: 0 }, fleet = fleetFor('connector', 'high');
  for (const run of runs) {
    const lane = courses[run.lane], end = lane.line.pts.at(-1)!;
    const seed = (Math.imul(Math.round(end[0] * 8), 73856093) ^ Math.imul(Math.round(end[1] * 8), 19349663) ^ Math.round(run.from)) >>> 0;
    const track = flowTrack<FlowSlot>(run, seed, random => flowSlot(lane, random), s => pointAt(lane, s, point), CULL_Y, CULL_MARGIN);
    yield 'lane flow track';
    // Neighbours differ: each car's place in its lane is its phase here.
    track.cars.forEach((car, i) => { car.phase = i; });
    dealLooks(track.cars, fleet, tracks.length ? {} : FIRST_PAINT.connector, TONES);
    tracks.push({ lane, track });
    yield 'lane flow looks';
  }
  const passing = new Set<TrafficCourse>(through.courses);
  return {
    through, courses, tracks, slots: tracks.flatMap(t => t.track.cars),
    *on(boards) {
      const spans = new Map<TrafficCourse, Span[]>(through.on(boards).spans);
      yield 'lane flow spans';
      for (const [i, { line }] of courses.entries()) {
        if (passing.has(courses[i])) continue;
        const list: Span[] = inside(line, 0, line.length, boards);
        if (list.length && list[0].from < .01) list[0].open = 'from';
        if (list.length && list[list.length - 1].to > line.length - .01) list[list.length - 1].open = list.length > 1 || list[0].open !== 'from' ? 'to' : undefined;
        spans.set(courses[i], list);
        if (i % 8 === 7) yield 'lane flow spans';
      }
      return spans;
    },
  };
}

/** The highways' cars as a pattern of the clock (lane-flow.ts), on one layer for as long as City is open. */
export class FreewayTraffic extends RoadTraffic {
  private readonly tracks: { state: LaneState; track: FlowTrack<FlowSlot> }[];
  private readonly hours = new FlowHours();
  private readonly boards: ConnectorBoard[];

  constructor(opts: ConnectorTrafficOptions, flow: FreewayFlow, spans: ReadonlyMap<TrafficCourse, Span[]>) {
    const boards: ConnectorBoard[] = [opts, ...opts.neighbors ?? []];
    super({ ...opts, fleet: 'connector', electric: undefined, mostOfBody: NEAR_CARS, roadHeight: boardHeights(boards),
      fitWheelPlane: (road, x, z) => boards.some(board => board.city.bounds.minZ === -6500) && onStudyTread(road.pts, x, z),
      through: { fleet: { ...flow.through, courses: flow.courses as ThroughFleet['courses'], slots: flow.slots, owns: () => true }, spans, keep: () => [] } },
      [], 1, 0, 'Illustrative Connector traffic');
    this.boards = boards;
    this.closeLooks = CLOSE_LOOKS;
    const states = new Map(this.lanes.map(lane => [lane.course, lane]));
    this.tracks = flow.tracks.map(({ lane, track }) => ({ track, state: states.get(lane)! }));
    for (const batch of ['far:car', 'far:truck'] as const) {
      const truck = batch === 'far:truck', mesh = this.carMesh(truck ? farTruck() : farCar(), flow.slots.filter(s => isTruck(s.kind) === truck).length, true, FAR_CARS);
      mesh.name = truck ? 'Far trucks' : 'Far cars';
      this.meshes.set(batch, mesh);
    }
  }

  /** The boards on the table changed: the same cars, shown on other stretches. */
  mount(boards: readonly ConnectorBoard[], spans: ReadonlyMap<TrafficCourse, Span[]>) {
    this.boards.splice(0, Infinity, ...boards);
    for (const lane of this.lanes) lane.spans = spans.get(lane.course);
    this.refreshHeights();
  }

  protected override step(clockMs: number, darkness: number, view?: THREE.Frustum, eye?: THREE.Vector3, pxPerMetre = 0) {
    const reach = eye && pxPerMetre > 0 ? pxPerMetre / MIN_CAR_PX : Infinity, [front, rear, centre] = this.axles, box = this.opts.through!.fleet.bounds, { lights } = this;
    this.night.value = darkness;
    for (const mesh of this.meshes.values()) mesh.count = 0;
    this.visibleCars = this.signalOverlaps = 0;
    if (!Number.isFinite(clockMs)) return;
    this.hours.set(clockMs);
    for (const { state, track } of this.tracks) {
      const { course, spans } = state, { line } = course, { from, to } = track.run;
      if (!spans?.length || (view && !view.intersectsBox(state.bounds))) continue;
      this.lanesStepped++;
      eachFlowCar(track, this.hours, view, (slot, s) => {
        const truck = isTruck(slot.kind), { length } = slot, half = length / 2;
        if (s < half || s > line.length - half) return;
        let alpha = edgeFade(spans, s, half);
        // A lane too short for the rest of the rules is a link: its cars dissolve at both ends.
        const link = line.length <= SHORTEST;
        if (from > 0 || link) alpha = Math.min(alpha, (s - half - from) / JOIN_FADE);
        if (to < line.length || link) alpha = Math.min(alpha, (to - s - half) / JOIN_FADE);
        if (course.fadeStartM) alpha = Math.min(alpha, (s - half) / course.fadeStartM);
        if (course.fadeEndM) alpha = Math.min(alpha, (line.length - s - half) / course.fadeEndM);
        if (alpha <= 0) return;
        const c = pointAt(course, s, this.point), distance = eye ? Math.hypot(c.x - eye.x, eye.y, c.z - eye.z) : 0;
        if (!truck && distance > length * reach) return;
        this.frustumBox.min.set(c.x - CULL_MARGIN, CULL_Y[0], c.z - CULL_MARGIN);
        this.frustumBox.max.set(c.x + CULL_MARGIN, CULL_Y[1], c.z + CULL_MARGIN);
        if (view && !view.intersectsBox(this.frustumBox)) return;
        if (!this.axle(state, s + half, box, front) || !this.axle(state, s - half, box, rear) || !this.axle(state, s, box, centre)) return;
        const { x, y, z } = centre, dx = front.x - rear.x, dz = front.z - rear.z, flat = Math.hypot(dx, dz);
        if (!flat || this.opts.busOccupies?.(x, y, z, length, Math.atan2(dx, dz))) return;
        // The same car near and far: its place, length and paint don't change, only how much of it is drawn.
        const far = slot.usingDistant = (eye ? Math.hypot(x - eye.x, y - eye.y, z - eye.z) : 0) > (slot.usingDistant ? NEAR : NEAR + KEEP);
        const mesh = this.meshes.get(far ? truck ? 'far:truck' : 'far:car' : slot.batch!)!;
        if (mesh.count >= mesh.instanceMatrix.count) return;
        const i = mesh.count++, scale = far && truck ? length / FAR_TRUCK_LENGTH : 1;
        this.visibleCars++;
        const dy = front.y - rear.y, slope = Math.hypot(flat, dy), ux = dx / flat, uz = dz / flat, cx = flat / slope, sx = -dy / slope;
        const span = spanAt(spans, s), past = !!span?.drawn && !span.cached?.(), m = mesh.instanceMatrix.array as Float32Array;
        // Ramps with a modelled tread seat each near car on all its wheels, as the other layers do.
        const road = !far && !past ? course.roads[Math.min(course.roads.length - 1, Math.floor(line.vertexAt(s)))] : undefined;
        const plane = road && this.opts.fitWheelPlane!(road, x, z) ? wheelPlane(this.contactAxles.get(slot.batch!)!,
          (at, px, pz) => this.exactHeight(state, at, px, pz), s, x, z, ux, uz) : undefined;
        if (plane) writeOnPlane(m, i * 16, plane, x, z, ux, uz);
        else write(m, i * 16, uz, 0, -ux, ux * sx, cx, uz * sx, ux * cx * scale, -sx * scale, uz * cx * scale, x, (front.y + rear.y) * .5 + .03, z);
        // The sign exempts cars on R16's far form from the board's clipping.
        (mesh.geometry.getAttribute('tripOpacity').array as Float32Array)[i] = past && x < 1800 ? -alpha : alpha;
        (mesh.geometry.getAttribute('braking').array as Float32Array)[i] = slot.kind === 'semi' ? 2 * vanPaintIndex(slot.threshold) : 0;
        slot.color.toArray(mesh.instanceColor!.array as Float32Array, i * 3);
        if (!lights?.active || !lights.inRange(x, y, z)) return;
        const pool = truck ? POOL.truck : POOL.car, at = s + half + pool.length;
        if (at > line.length || edgeFade(spans, at, 0) <= 0) return;
        const p = pointAt(course, at, this.lightPoint);
        if (!(past && x < 1800) && this.poolPlanes?.some(({ normal: n, constant }) => n.x * p.x + n.z * p.z + constant < 0 || n.x * front.x + n.z * front.z + constant < 0)) return;
        const px = p.x, pz = p.z, ey = this.heightAt(state, at, px, pz);
        if (ey !== null) lights.add(front.x - ux * .5, front.y - dy / flat * .5, front.z - uz * .5, px, ey, pz, pool.width, pool.power * alpha);
      });
    }
    // Every car moves every frame, so each used range is sent, and only that.
    for (const mesh of this.meshes.values()) if (mesh.count) for (const attribute of [mesh.instanceMatrix, mesh.instanceColor!,
      mesh.geometry.getAttribute('braking'), mesh.geometry.getAttribute('tripOpacity')] as THREE.InstancedBufferAttribute[]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}
