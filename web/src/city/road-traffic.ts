import { electricTrafficGeometry, electricPaint, robotaxiCourse, type ElectricKind } from './electric-traffic';
import { outerAxles, wheelPlane } from '../../../pipeline/prototypes/highway-four/contact';
import * as THREE from 'three';
import { MovingQueue, MOVING_QUEUE_WAIT_S, type MovingBlocks } from './traffic-queues';
import { rng, type Line } from '../vignette/geom';
import type { VRoad } from '../vignette/world';
import { local } from '../vignette/time';
import type { TrafficData } from '../vignette/traffic';
import { fadeByTrip, PAINT, vanPaintIndex, vehicleMaterial } from '../vignette/vehicles';
import { roadSemiGeometry, SEMI_LENGTH } from '../vignette/road-semi';
import { PICKUP_PAINTS, roadF150Geometry, roadPickupLength } from '../vignette/road-f150';
import type { TerrainCity } from '../terrain/transport-data';
import { perf, perfOverrides } from '../core/perf';
import type { Build } from '../core/slice';
import { bodyGeometry, bodyLength, dealLooks, FIRST_PAINT, fleetFor, LONGEST_BODY, type BodyId, type BodyKind, type FleetName, type Look } from './traffic-bodies';
import { POOL, type PoolSink } from './headlight-pools';
import { legacySignalPositions } from './traffic-signals-legacy';
import { signalPhase, signalPositions, SIGNAL_MAX_WAIT_S, type CourseSignal } from './traffic-signals';

import { streetFade, streetBounds, useDistantBody, type StreetPlan } from './tiles/street';
import type { Span, Through } from './tiles/freeway-traffic';

declare const __CITY_STRIP__: boolean;
const allowStreet = __CITY_STRIP__ || import.meta.env.MODE === 'test';
const LAMP = { red: new THREE.Color('#ff3b30'), amber: new THREE.Color('#ffb020'), green: new THREE.Color('#34d058') };
const PHASES = ['red', 'amber', 'green'] as const;
/** Spacing (m) of each lane's cached road-height profile. */
const HEIGHT_STEP = 2;
/** A profile sample whose road surface is missing (a hole, a tunnel or off the board). */
const NO_ROAD = -Infinity;
/** Largest gap (m) allowed between a step's interpolation and the drawn road at its midpoint. */
const PROFILE_TOLERANCE = .005;
/** Fractions of a step checked against the drawn road before it may interpolate. */
const CHECKS = [.5, .25, .75, .125, .375, .625, .875];
/** Metres around a car's footprint that still count as on screen: its long low-sun shadow, and
 * an off-screen car that would block a visible one at the same spot. */
export const CULL_MARGIN = 30;
/** Scene heights a car can occupy, for culling before its height is known. */
export const CULL_Y = [-80, 150] as const;
/** A car shorter on screen than this, in CSS px, is not drawn. Trucks always are (Sam, 2026-12-14). */
export const MIN_CAR_PX = 1;
export const isTruck = (kind: Kind) => kind === 'box' || kind === 'semi';

/** For each profile step of a line: the single vertex strictly inside it, -1, or -2 for several. */
function corners(line: Line, steps: number, first = 0) {
  const out = new Int32Array(steps).fill(-1);
  const start = first ? Math.floor(line.vertexAt(first * HEIGHT_STEP)) + 1 : 1;
  for (let v = start; v < line.pts.length - 1; v++) {
    const at = line.cum[v], i = Math.floor(at / HEIGHT_STEP) - first;
    if (i >= steps) break;
    if (at === (i + first) * HEIGHT_STEP) continue; // on a sample: already exact
    out[i] = out[i] === -1 ? v : -2;
  }
  return out;
}

/** `line.at` without allocating: writes x, z into `out`. */
export function pointAt(course: TrafficCourse, s: number, out: { x: number; z: number }) {
  const { line } = course;
  const vertex = line.vertexAt(s), pts = course.travelPts ?? line.pts;
  const i = Math.min(Math.floor(vertex), pts.length - 2), f = vertex - i;
  const a = pts[i], b = pts[i + 1];
  out.x = a[0] + (b[0] - a[0]) * f;
  out.z = a[1] + (b[1] - a[1]) * f;
  return out;
}

/** One course's per-frame state, built once so the frame loop allocates nothing. */
export interface LaneState {
  course: TrafficCourse;
  slots: Slot[];
  /** Placed together with signals or a moving queue (positions depend on each other). */
  timed: boolean;
  queue?: MovingQueue;
  period: number;
  active: Slot[];
  brakes: boolean[];
  trips: { start: number; length: number }[];
  bounds: THREE.Box3;
  /** Strip pages are sampled only after the distance and view culls. */
  pages?: Map<number, LaneState>;
  /** A lane that carries on past downtown: where it is drawn, in driving order. */
  spans?: readonly Span[];
  first?: number;
  touched?: boolean;
  /** Road height every HEIGHT_STEP metres (NaN until first sampled), and the source road index there. */
  heights: Float64Array;
  runs: Int32Array;
  /** Per step: the one lane vertex strictly inside it (its index), -1 for none, -2 for several. */
  corner: Int32Array;
  /** Road height at each lane vertex (NaN until first sampled), for corners inside a step. */
  vertexHeights: Float64Array;
  /** Per step: 0 untested, 1 interpolates within PROFILE_TOLERANCE, 2 sample exactly (a deck
   * edge, a step in the drawn surface or a terrain fold inside it). */
  smooth: Uint8Array;
}

/** Every kind City may draw. Low keeps sedan, SUV and box truck; high adds hatch, the F-150-like pickup
 * (XLT SuperCrew, with XL Regular Cab on eligible work slots), van and the semi (illustrative
 * mix, picked once per slot in slotsFor). */
const models = ['sedan', 'suv', 'box', 'hatch', 'pickup', 'van', 'semi'] as const;
/** High-tier car mix, as cumulative shares of the non-truck slots. */
const CAR_MIX: [Kind, number][] = [['sedan', .40], ['suv', .67], ['hatch', .79], ['pickup', .92], ['van', 1]];
type Kind = typeof models[number];
type StandaloneKind = Exclude<Kind, BodyKind>;
/** Each car model is built once (18–43 ms for the sedan alone at 6x CPU, on every traffic rejoin);
 * a layer takes its own copy, with its own buffers, to add instance attributes to and dispose. */
type VariantKind = ElectricKind | 'pickupXL';
const WORK_PICKUP_VARIANT = { kind: 'pickupXL' } as const;
const templates = new Map<string, THREE.BufferGeometry>();
function template(key: string, build: () => THREE.BufferGeometry) {
  let geometry = templates.get(key);
  if (!geometry) templates.set(key, geometry = build());
  return geometry.clone();
}
const carGeometry = (kind: StandaloneKind | VariantKind, quality: 'low' | 'high') => template(kind === 'electricSuv' ? `${kind} ${quality}` : kind,
  () => kind === 'electricSuv' || kind === 'modelY' || kind === 'robotaxi' ? electricTrafficGeometry(kind, quality) : kindGeometry(kind));
const bodyTemplate = (body: BodyId, quality: 'low' | 'high') => template(`${body} ${quality}`, () => bodyGeometry(body, quality));
/** Build a fleet's bodies one per step, before the layer that draws them: together High's take about 150 ms on a Mac. */
export function* fleetSteps(name: FleetName, quality: 'low' | 'high'): Build<void> {
  for (const mix of Object.values(fleetFor(name, quality))) for (const [body] of mix) {
    const key = `${body} ${quality}`;
    if (templates.has(key)) continue;
    templates.set(key, bodyGeometry(body, quality));
    yield 'car body';
  }
}
/** One instanced draw: a kind, or one shaped body of it. */
export type Batch = 'far:car' | 'far:truck' | `low:${BodyId}` | StandaloneKind | `${BodyKind}:${BodyId}`;
/** Keep the electric variants' existing minimum culling reach even when their fallback body is shorter. */
const KIND_LENGTH: Record<Kind, number> = {
  sedan: 4.885, hatch: 4.1, suv: 4.9, van: 5.3, box: 8.2, pickup: roadPickupLength('xlt'), semi: SEMI_LENGTH,
};
/** Beyond this distance in a lane, every passenger car is under one pixel. The step van is the longest. */
const LONGEST_CAR = Math.max(LONGEST_BODY, ...models.filter(kind => !isTruck(kind)).map(kind => KIND_LENGTH[kind]));
/** About 1 in 4 pickups is the work trim (Sam, 2026-11-26). */
export const WORK_PICKUP_SHARE = 0.25;
const PICKUP_COLORS = Object.values(PICKUP_PAINTS);
/** Work trucks are mostly fleet white, otherwise silver or grey. */
const WORK_COLORS = [PICKUP_PAINTS.white, PICKUP_PAINTS.white, PICKUP_PAINTS.white, PICKUP_PAINTS.silver, PICKUP_PAINTS.grey];
function kindGeometry(kind: StandaloneKind | 'pickupXL') {
  if (kind === 'pickup' || kind === 'pickupXL') {
    return roadF150Geometry({ near: false, paint: '#ffffff', trim: kind === 'pickupXL' ? 'xl' : 'xlt' });
  }
  return roadSemiGeometry();
}
/**
 * The high-tier passenger kind and, for a pickup, its trim and paint, from the passenger share alone, so no
 * extra random draw shifts any other slot's phase, threshold or paint.
 */
export function passengerKind(passenger: number): { kind: Kind; work?: boolean; paint?: string } {
  let lower = 0;
  for (const [kind, upTo] of CAR_MIX) {
    if (passenger < upTo) {
      if (kind !== 'pickup') return { kind };
      const f = (passenger - lower) / (upTo - lower); // uniform 0..1 within the pickup band
      const work = f < WORK_PICKUP_SHARE;
      const g = work ? f / WORK_PICKUP_SHARE : (f - WORK_PICKUP_SHARE) / (1 - WORK_PICKUP_SHARE);
      const colors = work ? WORK_COLORS : PICKUP_COLORS;
      return { kind: 'pickup', work, paint: colors[Math.min(colors.length - 1, Math.floor(g * colors.length))] };
    }
    lower = upTo;
  }
  return { kind: 'van' };
}
type RoadHeight = (x: number, z: number, run: VRoad) => number | null;
export interface RoadTrafficOptions {
  /** The most cars of one body to draw at once, where a layer has many more in all. */
  mostOfBody?: number;
  street?: StreetPlan;
  /** Cars dealt once for the lanes that carry on into the strip, and where this layer draws them. */
  through?: Through;
  /** Which shaped bodies fill the layer's car, van and box truck slots. */
  fleet: FleetName;
  /** City arterial and freeway layers use electric SUVs. Only arterial courses can draw taxis. */
  electric?: 'arterial' | 'freeway';
  city: TerrainCity;
  quality: 'low' | 'high';
  /** Give an eligible movement one existing slot when rounding omitted its course. */
  reserveMovement?: (course: TrafficCourse) => boolean;
  fitWheelPlane?: (road: VRoad, x: number, z: number) => boolean;
  hourly: TrafficData['hourly'];
  roadHeight: RoadHeight;
  /** Optional fitted corner for a signal on a wide shared junction. */
  mastAt?: (key: string, dx: number, dz: number) => [number, number] | undefined;
  /** All distances in City metres. Heading is atan2(dx,dz), zero toward +z. */
  busOccupies?: (x: number, y: number, z: number, lengthM: number, headingRad: number) => boolean;
  clippingPlanes?: THREE.Plane[];
  /** Optional historical same-lane blockers, bound once per arterial course. */
  movingBlocks?: (course: TrafficCourse) => MovingBlocks | undefined;
}
/** Offstage metres for one course. A signalised course adds the longest it can be held,
 * so a trip delayed at every light still leaves before its slot's next trip begins. */
export function offstage(lane: TrafficCourse) {
  // The full red, plus headway for a 15-car queue, at every light.
  const budget = lane.signals?.length && !lane.closed ? lane.signals.length * (SIGNAL_MAX_WAIT_S + 30) : 0;
  return (lane.offstageM ?? 0) + (budget + (lane.queueWaitS ?? 0)) * lane.speedMps;
}

/** The lane's slots shown at this hour's share, into `lane.active` (step and primeQueues alike). */
function activeSlots(lane: LaneState, share: number) {
  lane.active.length = 0;
  for (const slot of lane.slots) if (slot.threshold < share) lane.active.push(slot);
}

function hasTruck(slots: Slot[]) {
  for (const slot of slots) if (isTruck(slot.kind)) return true;
  return false;
}

/** Each active slot's current trip (its start and car length), into `lane.trips`, reused in place. */
function fillTrips(lane: LaneState, seconds: number) {
  const { active, trips, period } = lane, v = lane.course.speedMps;
  trips.length = active.length;
  for (let i = 0; i < active.length; i++) {
    const trip = trips[i] ??= { start: 0, length: 0 };
    trip.start = (Math.floor((seconds * v + active[i].phase) / period) * period - active[i].phase) / v;
    trip.length = active[i].length ?? KIND_LENGTH[active[i].kind];
  }
}
export interface TrafficCourse {
  line: Line;
  /** Vehicle centres at the reference vertices, sharing signal and trip chainage. */
  travelPts?: Line['pts'];
  /** One original source road per segment. The callback selects ground, deck or a hole. */
  roads: VRoad[];
  speedMps: number;
  dailyFlow: number;
  /** Relative share of the capped illustrative fleet. Source volume stays in dailyFlow. */
  sampleWeight?: number;
  truckShare: number;
  /** High tier: share of trucks drawn as tractor-trailers instead of box trucks (default 0.15). */
  semiShare?: number;
  /** Extra time offstage between trips with separate endpoints. */
  offstageM?: number;
  /** Replay allowance for moving queues; excluded from visible-car demand. */
  queueWaitS?: number;
  closed?: boolean;
  /** Stop lines at mapped traffic signals (opt-in; courses without them run unchanged). */
  signals?: CourseSignal[];
  rush?: { center: number; radius: number; hour: number };
  /** Explicit incoming stop line for a turning course. */
  turnSignal?: Omit<CourseSignal, 'axis'> & { dx: number; dz: number };
  /** Dissolve near unresolved interior endpoints; board edges use the City's clipping. */
  fadeStartM?: number;
  fadeEndM?: number;
}
export interface Slot {
  lane: TrafficCourse;
  phase: number;
  threshold: number;
  kind: Kind;
  color: THREE.Color;
  /** Shaped body and catalogue paint for car, van and box slots. */
  look?: Look;
  batch?: Batch;
  distant?: Batch;
  usingDistant?: boolean;
  length?: number;
  /** An electric car's length for the size cull: the longest of its own body, the minimum kind length and the shaped body it may fall back to. */
  cullLength?: number;
  /** A pickup eligible for the XL work-truck body. */
  work?: boolean;
  variant?: { kind: VariantKind; color?: THREE.Color };
}

/** Where the R2's paint draw starts. Tuned by hand: City has so few R2s that only some starts give each tier one Canyon Red. */
const R2_PAINT_START = .1725;
/** The slot's own paint picks the electric one, except on the R2: its shares need an even draw, unlike the hash that picks R2 slots. */
export function electricColor(kind: ElectricKind, phase: number, red: number) {
  const palette = electricPaint[kind], at = kind === 'electricSuv' ? Math.floor(phase * 65536) * .6180339887 + R2_PAINT_START : red;
  return palette[Math.floor((at - Math.floor(at)) * palette.length)];
}

/** Shares of SUV slots. At 11% about six to eight R2s are on High's roads at midday and three or four on Low's, some
 * in every layer (midday-slots.test.ts). Illustrative: far more than Atlanta has. */
export const R2_SHARE = .11, MODEL_Y_SHARE = .035;
export function electricKind(kind: Kind, phase: number, eligible: boolean): ElectricKind | undefined {
  if (kind !== 'sedan' && kind !== 'suv' && kind !== 'hatch' && kind !== 'van') return;
  // Hash the phase without advancing the lane's random stream or using its density threshold.
  const sample = (salt: number) => {
    const bits = Math.imul(Math.floor(phase * 65536) ^ salt, 0x45d9f3b);
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
  };
  const suvShare = R2_SHARE;
  if (kind === 'suv' && sample(0x1a39) < suvShare) return 'electricSuv';
  const taxiShare = .1 / .87 / (kind === 'suv' ? 1 - suvShare : 1);
  if (eligible && sample(0x6e37) < taxiShare) return 'robotaxi';
  // Reserve the Model Y's share of all SUV slots after the R2 and in-zone taxi assignments.
  if (kind === 'suv' && sample(0x2f67) < MODEL_Y_SHARE / ((1 - suvShare) * (eligible ? 1 - taxiShare : 1))) return 'modelY';
}

// A monotone distance map concentrates existing cars at a bottleneck. Value and
// slope match free flow at both ends; slots keep their original trip periods.
export function rushDistance(s: number, course: TrafficCourse, hour: number) {
  const rush = course.rush;
  if (!rush) return s;
  const u = (s - rush.center) / rush.radius;
  const demand = Math.max(0, 1 - Math.abs(hour - rush.hour) / 2);
  return Math.abs(u) < 1 ? s - .92 * demand * (s - rush.center) * (1 - u * u) ** 2 : s;
}

function hourShare(hourly: TrafficData['hourly'], clockMs: number) {
  const { hour, weekend } = local(new Date(clockMs));
  const weights = weekend ? hourly.weekend : hourly.weekday;
  const index = Math.floor(hour);
  const next = local(new Date(clockMs + 3600000));
  const following = next.weekend ? hourly.weekend : hourly.weekday;
  return THREE.MathUtils.lerp(weights[index], following[Math.floor(next.hour)], hour - index);
}

/** Metres a trip typically spends on its course, counting the mean signal delay (about 13 s
 * per light for a 42 s red in an 84 s cycle). The cap applies to these visible cars; the
 * worst-case budget in `offstage` only adds idle slots, never fewer cars on the street. */
export function visibleLength(lane: TrafficCourse) {
  const delay = lane.signals?.length && !lane.closed ? lane.signals.length * 13 : 0;
  return lane.line.length + (lane.offstageM ?? 0) + delay * lane.speedMps;
}

/** Give every slot its car and paint, in place: the electric and work variants, then a body and paint from the fleet.
 * `eligible` holds the lanes a robotaxi may use. A layer's only paint setup, so tests of recorded slots run it too. */
export function dressSlots(slots: Slot[], opts: Pick<RoadTrafficOptions, 'electric' | 'fleet' | 'quality'>, eligible: ReadonlySet<TrafficCourse>) {
  const variantCounts = new Map<VariantKind, number>();
  // Work pickups are High slots only; the electric cars are drawn on both tiers.
  for (const slot of slots) {
    const kind = slot.work ? 'pickupXL' : opts.electric && electricKind(slot.kind, slot.phase, eligible.has(slot.lane));
    if (!kind) continue;
    if (kind === 'pickupXL') slot.variant = WORK_PICKUP_VARIANT;
    else slot.variant = { kind, color: new THREE.Color(electricColor(kind, slot.phase, slot.color.r)) };
    variantCounts.set(kind, (variantCounts.get(kind) ?? 0) + 1);
  }
  const fleet = fleetFor(opts.fleet, opts.quality);
  dealLooks(slots, fleet, FIRST_PAINT[opts.fleet]);
  return { fleet, variantCounts };
}

export function slotsFor(routes: TrafficCourse[], cap: number, peak: number, seed: number, quality: 'low' | 'high' = 'low', ratio?: number,
    reserveMovement?: (course: TrafficCourse) => boolean) {
  const random = rng(seed);
  const demand = routes.map(r => r.dailyFlow * (r.sampleWeight ?? 1) * peak / 3600 * (r.line.length + offstage(r)) / r.speedMps);
  const visible = routes.map(r => r.dailyFlow * (r.sampleWeight ?? 1) * peak / 3600 * visibleLength(r) / r.speedMps);
  const total = visible.reduce((sum, n) => sum + n, 0);
  const factor = Math.min(1, allowStreet && ratio !== undefined ? ratio : cap / total);
  let cumulative = 0;
  const slots: Slot[] = [];
  for (const [i, lane] of routes.entries()) {
    cumulative += demand[i] * factor;
    const count = Math.round(cumulative) - slots.length;
    const offset = random();
    for (let j = 0; j < count; j++) {
      const u = random();
      const phase = (j + offset + .65*(random()-.5)) / count * (lane.line.length + offstage(lane));
      const threshold = random();
      let color = new THREE.Color(PAINT[Math.floor(random()*PAINT.length)]);
      let kind: Kind, work = false;
      if (u < lane.truckShare) {
        kind = quality === 'high' && u < lane.truckShare * (lane.semiShare ?? .15) ? 'semi' : 'box';
      } else if (quality === 'high') {
        // Reuse the passenger portion of this draw to preserve every slot's phase, threshold and paint.
        const passenger = (u - lane.truckShare) / (1 - lane.truckShare);
        const pick = passengerKind(passenger);
        kind = pick.kind;
        work = !!pick.work;
        if (pick.paint) color = new THREE.Color(pick.paint);
      } else {
        kind = u < lane.truckShare + .35 ? 'suv' : 'sedan';
      }
      slots.push({ lane, phase, threshold, kind, color, ...(work ? { work } : {}) });
    }
  }
  // Short disconnected courses can each have a single slot. Count a
  // named street as one donor, while the Connector still counts lanes.
  if (reserveMovement) coverMovement(slots, routes, reserveMovement, c => c.roads[0].name ?? c);
  return slots;
}

function coverMovement(slots: Slot[], courses: TrafficCourse[], matches: (course: TrafficCourse) => boolean,
    group: (course: TrafficCourse) => TrafficCourse | string = c => c) {
  if (slots.some(slot => matches(slot.lane))) return;
  const target = courses.find(matches);
  if (!target) return;
  const counts = new Map<TrafficCourse | string, number>();
  let spare: Slot | undefined;
  let largest = 1;
  for (const slot of slots) {
    const key = group(slot.lane);
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count > largest) {
      largest = count;
      spare = slot;
    }
  }
  if (!spare) return;
  spare.phase *= (target.line.length + offstage(target)) / (spare.lane.line.length + offstage(spare.lane));
  spare.lane = target;
}

/** Cars dissolve over the last metres before a stretch that is not drawn, and so never at a join between two that are. */
export const EDGE_FADE = 18;
export function spanAt(spans: readonly Span[], s: number) {
  for (const span of spans) if (s >= span.from && s <= span.to) return span;
}
export function edgeFade(spans: readonly Span[], s: number, half: number) {
  const at = spans.findIndex(span => s >= span.from && s <= span.to);
  const shown = (span: Span | undefined) => !!span && (!span.drawn || span.drawn());
  if (!shown(spans[at])) return 0;
  let a = at, b = at;
  while (shown(spans[a - 1]) && spans[a].from - spans[a - 1].to < .01) a--;
  while (shown(spans[b + 1]) && spans[b + 1].from - spans[b].to < .01) b++;
  return Math.min(1, spans[a].open === 'from' ? 1 : (s - half - spans[a].from) / EDGE_FADE, spans[b].open === 'to' ? 1 : (spans[b].to - s - half) / EDGE_FADE);
}

/** A clock-seekable, illustrative layer. Source volumes describe typical demand.
 * A null road-surface sample or an observed bus has priority over a model car.
 */
export class RoadTraffic {
  readonly group = new THREE.Group();
  readonly night = { value: 0 };
  visibleCars = 0;
  /** Signalised cars the footprint check dropped behind another car on their own course this
   * frame. A queue should never need it; opposing lanes pinching at a node are not counted. */
  signalOverlaps = 0;
  protected readonly material = vehicleMaterial(this.night, true);
  protected readonly contactAxles = new Map<Batch, ReturnType<typeof outerAxles>>();
  protected readonly meshes = new Map<Batch, THREE.InstancedMesh>();
  private slots: Slot[];
  declare private streetRevision?: number;
  declare private streetLanes?: Set<TrafficCourse>;
  /** SUV batches a far hatch, van or other SUV body can join, the main body first; and the batches that may join one. */
  private readonly farSuvs: THREE.InstancedMesh[] = [];
  private readonly farFolds: THREE.InstancedMesh[] = [];
  private readonly variantMeshes = new Map<VariantKind, THREE.InstancedMesh>();
  private readonly sharedSuvBodies = new Map<'electricSuv' | 'modelY', THREE.BufferGeometry>();
  private readonly variantCandidates = new Map<THREE.InstancedMesh, (Slot['variant'])[]>();
  private readonly variantMatrix = new THREE.Matrix4();
  private readonly variantColor = new THREE.Color();
  private readonly movingQueues = new Map<TrafficCourse, MovingQueue>();
  private readonly peak: number;
  private share = 0;
  private pose = new THREE.Object3D();
  protected lanes: LaneState[] = [];
  protected readonly frustumBox = new THREE.Box3();
  protected readonly axles = [{ x: 0, z: 0, y: 0 }, { x: 0, z: 0, y: 0 }, { x: 0, z: 0, y: 0 }];
  protected readonly point = { x: 0, z: 0 };
  protected readonly lightPoint = { x: 0, z: 0 };
  /** Headlight pools at night on High (city/headlight-pools.ts); unset on Low. stepLegacy draws none. */
  lights: PoolSink | null = null;
  /** Streaming, between an unmount and this layer's rebuild: no headlight pool past these planes, as
   * the cars there are already clipped. Null otherwise. */
  poolPlanes: readonly THREE.Plane[] | null = null;
  private readonly visible: { x: number; z: number; y: number; half: number; ux: number; uz: number; lane?: TrafficCourse }[] = [];
  /** One mast and head per stop line, coloured from the shared controller every frame. */
  private readonly heads: { mesh: THREE.InstancedMesh; masts: THREE.InstancedMesh; signals: CourseSignal[]; last: Uint8Array; street: boolean }[] = [];

  constructor(protected readonly opts: RoadTrafficOptions, courses: TrafficCourse[], cap: number, seed: number, name: string) {
    this.group.name = name;
    this.group.userData.positionTier = 'illustrative';
    const profiles = [opts.hourly.weekday, opts.hourly.weekend];
    const usable = profiles.every(p => p.length === 24 && p.every(n => Number.isFinite(n) && n >= 0));
    this.peak = usable ? Math.max(...profiles.flat()) : 0;
    // Heads first: a stop line whose head cannot be placed is dropped, so no car waits at a
    // light it cannot see.
    courses = this.buildHeads(courses);
    courses = courses.map(course => {
      const blocks = opts.movingBlocks?.(course);
      if (!blocks) return course;
      // A delayed trip gets three additional minutes before its slot repeats.
      const queued = { ...course, queueWaitS: MOVING_QUEUE_WAIT_S };
      this.movingQueues.set(queued, new MovingQueue(queued.signals ?? [], queued.line.length, queued.speedMps, blocks));
      return queued;
    });
    this.slots = this.peak > 0 ? slotsFor(courses, cap, this.peak, seed, opts.quality) : [];
    if (opts.reserveMovement) coverMovement(this.slots, courses, opts.reserveMovement);
    // Keep the host allocation, movement reservation and paint deal independent
    // of every strip road. A row rebuild must not change either random stream.
    const { fleet, variantCounts } = dressSlots(this.slots, opts, new Set(opts.electric === 'arterial' ? courses.filter(robotaxiCourse) : []));
    if (allowStreet && opts.street?.courses.length && this.peak > 0) {
      const { seed, ratio, compactFleet, reserveMovement } = opts.street;
      // Size trips for every mapped stop, even if its cell arrives later.
      const extra = opts.street.courses.map(c => c.signals?.length ? { ...c } : c);
      if (!(ratio > 0 && ratio <= 1)) throw Error('Invalid street ratio');
      const added = slotsFor(extra, Infinity, this.peak, seed, opts.quality, ratio, reserveMovement);
      // Deal before combining so neither stream changes paint, phase or model.
      if (compactFleet && opts.quality === 'high') {
        for (const slot of added) {
          if (slot.kind === 'hatch') slot.kind = 'sedan';
          if (slot.kind === 'van' || slot.kind === 'pickup') slot.kind = 'suv';
        }
        dealLooks(added,{sedan:[['sedan',1]],suv:[['compactSuv',1]],box:fleet.box});
      } else dealLooks(added, fleet, FIRST_PAINT[opts.fleet]);
      this.streetLanes = new Set(extra);
      this.slots.push(...added);
      courses = courses.concat(extra);
    }
    if (allowStreet && opts.through && this.peak > 0) {
      // First in line, so no other car takes their place on the road.
      const { courses: on, slots } = opts.through.fleet;
      // Dealt and dressed as ever above, less the cars whose place on these roads they take.
      this.slots = [...slots, ...opts.through.keep(this.slots, courses)];
      courses = [...on, ...courses.filter(course => !opts.through!.fleet.owns(course))];
    }
    this.lanes = this.buildLanes(courses);
    if (allowStreet && this.streetLanes && opts.street) {
      this.streetRevision = opts.street.revision();
      this.refreshStreetHeads(opts.street);
    }
    this.material.clippingPlanes = opts.clippingPlanes ?? [];
    const fade = (allowStreet && !!this.streetLanes) || courses.some(course => course.fadeStartM || course.fadeEndM);
    if (fade) {
      const through = allowStreet ? opts.through : undefined;
      fadeByTrip(this.material, through?.fleet.edgeZ ?? (allowStreet && this.streetLanes ? streetBounds.maxZ : undefined), !!through);
    }
    for (const slot of this.slots) {
      if (slot.kind === 'pickup' || slot.kind === 'semi') {
        slot.batch = slot.kind;
        continue;
      }
      if (!slot.look) throw new Error(`No ${opts.quality} ${opts.fleet} body for ${slot.kind}`);
      slot.color = new THREE.Color(slot.look.hex);
      // A body in both the sedan and SUV mixes is one draw, the SUV one.
      const { body } = slot.look, kind = fleet.suv?.some(([id]) => id === body) ? 'suv' : slot.kind;
      slot.batch = `${kind}:${body}`;
      slot.length = bodyLength(body);
    }
    if (allowStreet && this.streetLanes && opts.quality === 'high') {
      const counts = new Map<BodyId, number>();
      for (const slot of this.slots) if (slot.look && this.streetLanes.has(slot.lane)) {
        const id = slot.look.body;
        slot.distant = `low:${id}`;
        counts.set(id,(counts.get(id) ?? 0)+1);
      }
      for (const [id,count] of counts) {
        const mesh = this.carMesh(bodyTemplate(id,'low'),count,fade);
        mesh.name = 'Distant '+id;
        this.meshes.set(`low:${id}`,mesh);
      }
    }
    const work = variantCounts.has('pickupXL');
    for (const kind of models) {
      const standalone = kind === 'pickup' || kind === 'semi';
      const bodies = standalone ? [undefined] : (fleet[kind] ?? []).map(([id]) => id);
      for (const [i, body] of bodies.entries()) {
        const batch: Batch = body ? `${kind as BodyKind}:${body}` : kind as StandaloneKind;
        const count = this.slots.filter(s => s.batch === batch).length;
        // An SUV batch also takes far hatches, vans and other SUV bodies (drawVariants).
        const takesFar = kind === 'suv' && variantCounts.size > 0 && this.slots.some(s => s.kind === 'suv');
        if (!count && !(takesFar && i === 0)) continue;
        const capacity = takesFar ? this.slots.filter(s => s.kind === 'hatch' || s.kind === 'van' || s.batch!.startsWith('suv')).length : count;
        const mesh = this.carMesh(body ? bodyTemplate(body, opts.quality) : carGeometry(kind as StandaloneKind, opts.quality), capacity, fade);
        mesh.name = kind;
        if (body) mesh.userData.body = body;
        if (takesFar) this.farSuvs.push(mesh);
        // Far away one SUV body looks like another, so a second one can pay for an electric car's draw too.
        if (kind === 'hatch' || kind === 'van' || (takesFar && i > 0)) this.farFolds.push(mesh);
        if (opts.fitWheelPlane) this.contactAxles.set(batch, outerAxles(mesh.geometry.getAttribute('position')));
        this.meshes.set(batch, mesh);
        if ((variantCounts.size && (kind === 'suv' || kind === 'hatch' || kind === 'van' || kind === 'sedan')) ||
            (work && kind === 'pickup')) this.variantCandidates.set(mesh, []);
      }
    }
    for (const [kind, count] of variantCounts) {
      if (kind === 'electricSuv' || kind === 'modelY') continue;
      const mesh = this.carMesh(carGeometry(kind, opts.quality), count, fade);
      mesh.name = kind;
      this.variantMeshes.set(kind, mesh);
    }
    const suvKinds = (['electricSuv', 'modelY'] as const).filter(kind => variantCounts.has(kind));
    if (suvKinds.length) {
      const capacity = Math.max(...suvKinds.map(kind => variantCounts.get(kind)!));
      const body = carGeometry(suvKinds[0], opts.quality);
      const mesh = this.carMesh(body, capacity, fade);
      mesh.name = suvKinds[0];
      for (const kind of suvKinds) {
        const geometry = kind === suvKinds[0] ? body : carGeometry(kind, opts.quality);
        for (const name of ['braking', 'tripOpacity']) {
          const attribute = body.getAttribute(name);
          if (attribute) geometry.setAttribute(name, attribute);
        }
        this.sharedSuvBodies.set(kind, geometry);
        this.variantMeshes.set(kind, mesh);
      }
    }
    // The shaped body dealt to an electric slot may be shorter than the car drawn there, and is itself
    // drawn when the electric body is not (R2 and Model Y share one mesh).
    const drawn = new Map<VariantKind, number>();
    for (const slot of this.slots) if (slot.variant && slot.variant.kind !== 'pickupXL') {
      const { kind } = slot.variant;
      if (!drawn.has(kind)) {
        const geometry = kind === 'robotaxi' ? this.variantMeshes.get(kind)!.geometry : this.sharedSuvBodies.get(kind)!;
        const { min, max } = new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position') as THREE.BufferAttribute);
        drawn.set(kind, max.z - min.z);
      }
      slot.cullLength = Math.max(KIND_LENGTH[slot.kind], drawn.get(kind)!, slot.length ?? 0);
    }
  }

  protected carMesh(geometry: THREE.BufferGeometry, count: number, fade: boolean, most = this.opts.mostOfBody ?? Infinity) {
    count = Math.min(count, most);
    const mesh = new THREE.InstancedMesh(geometry, this.material, count);
    geometry.setAttribute('braking', new THREE.InstancedBufferAttribute(new Float32Array(count), 1)
      .setUsage(THREE.DynamicDrawUsage));
    if (fade) geometry.setAttribute('tripOpacity', new THREE.InstancedBufferAttribute(new Float32Array(count), 1)
      .setUsage(THREE.DynamicDrawUsage));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Prewarm and the first visible instance must use the same instance-color shader.
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3)
      .setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    this.group.add(mesh);
    return mesh;
  }

  private copyCar(source: THREE.InstancedMesh, i: number, target: THREE.InstancedMesh, j: number, color?: THREE.Color) {
    source.getMatrixAt(i, this.variantMatrix);
    target.setMatrixAt(j, this.variantMatrix);
    source.getColorAt(i, this.variantColor);
    target.setColorAt(j, color ?? this.variantColor);
    for (const name of ['braking', 'tripOpacity']) {
      const attr = target.geometry.getAttribute(name);
      if (attr) {
        attr.setX(j, source.geometry.getAttribute(name).getX(i));
        attr.needsUpdate = true;
      }
    }
    target.instanceMatrix.needsUpdate = true;
    target.instanceColor!.needsUpdate = true;
  }

  private drawVariants(eye: THREE.Vector3, pxPerMetre: number) {
    const suv = this.farSuvs[0];
    if (!this.variantMeshes.size) return false;
    const sources = [...this.variantCandidates.keys()];
    // Process SUVs first so folds append after retained instances.
    for (const mesh of [...this.farSuvs].reverse()) {
      sources.splice(sources.indexOf(mesh), 1);
      sources.unshift(mesh);
    }
    const active = new Set<VariantKind>();
    let originalDraws = 0;
    for (const source of sources) {
      if (source.count) originalDraws++;
      const candidates = this.variantCandidates.get(source)!;
      for (let i = 0; i < source.count; i++) {
        const candidate = candidates[i];
        if (candidate) active.add(candidate.kind);
      }
    }
    if (!active.size) return false;

    // Low draws only sedans and SUVs, so no batch can fold to pay for a draw: the robotaxi and the
    // shared SUV mesh add one each (Refs #1071). R2 has priority in the shared mesh, as on High.
    if (this.opts.quality === 'low') {
      const enabled = new Set<VariantKind>(active.has('robotaxi') ? ['robotaxi'] : []);
      if (active.has('electricSuv')) enabled.add('electricSuv');
      else if (active.has('modelY')) enabled.add('modelY');
      this.useSharedBody(enabled);
      this.replaceVariants(sources, suv, enabled, new Set());
      return true;
    }

    const foldable: THREE.InstancedMesh[] = [];
    if (this.farSuvs.some(mesh => mesh.count)) for (const mesh of this.farFolds) {
      if (!mesh.count) continue;
      const matrices = mesh.instanceMatrix.array;
      const body = mesh.userData.body as BodyId | undefined;
      const minDistance = (body ? bodyLength(body) : KIND_LENGTH[mesh.name as Kind]) * pxPerMetre / 12;
      let distant = true;
      for (let i = 0; i < mesh.count; i++) {
        const offset = 16 * i + 12;
        if (Math.hypot(matrices[offset] - eye.x, matrices[offset + 1] - eye.y,
          matrices[offset + 2] - eye.z) < minDistance) {
          distant = false;
          break;
        }
      }
      if (distant) foldable.push(mesh);
    }

    const electric = (['robotaxi', 'electricSuv'] as const).filter(kind => active.has(kind));
    const plan = (enabled: Set<VariantKind>, limit: number) => {
      const remaining = sources.filter(source => {
        const candidates = this.variantCandidates.get(source)!;
        for (let i = 0; i < source.count; i++) {
          const candidate = candidates[i];
          if (!candidate || !enabled.has(candidate.kind)) return true;
        }
        return false;
      });
      // Far cars join any SUV body still drawn. An electric car may have emptied the main one.
      const target = this.farSuvs.find(mesh => remaining.includes(mesh)) ?? suv;
      const folds = foldable.filter(source => source !== target && remaining.includes(source));
      let cost = enabled.size + remaining.length;
      const folded = new Set<THREE.InstancedMesh>();
      for (const source of folds) {
        if (cost <= limit) break;
        folded.add(source);
        cost--;
        if (folded.size === 1 && target && !remaining.includes(target)) cost++;
      }
      return cost <= limit ? { cost, folded, target } : undefined;
    };

    // First preserve the electric fleet's previous allocation and draw total.
    for (let size = electric.length; size >= 0; size--) {
      const enabled = new Set<VariantKind>(electric.slice(0, size));
      const baseline = plan(enabled, originalDraws);
      if (!baseline) continue;
      let chosen = baseline;
      for (const kind of ['pickupXL', 'modelY'] as const) {
        // R2 and Model Y take turns using one instanced mesh and the same instance buffers.
        if (!active.has(kind) || (kind === 'modelY' && enabled.has('electricSuv'))) continue;
        enabled.add(kind);
        const next = plan(enabled, chosen.cost);
        if (next) chosen = next;
        else enabled.delete(kind);
      }
      if (!enabled.size) return false;
      this.useSharedBody(enabled);
      this.replaceVariants(sources, chosen.target, enabled, chosen.folded);
      return true;
    }
    return false;
  }

  /** Point the one mesh R2 and Model Y share at the body this frame draws. */
  private useSharedBody(enabled: Set<VariantKind>) {
    for (const [kind, geometry] of this.sharedSuvBodies) {
      if (!enabled.has(kind)) continue;
      const mesh = this.variantMeshes.get(kind)!;
      mesh.geometry = geometry;
      mesh.name = kind;
    }
  }

  private replaceVariants(sources: THREE.InstancedMesh[], suv: THREE.InstancedMesh | undefined,
    enabled: Set<VariantKind>, folded: Set<THREE.InstancedMesh>) {
    for (const source of sources) {
      const candidates = this.variantCandidates.get(source)!;
      const count = source.count;
      let kept = 0;
      for (let i = 0; i < count; i++) {
        const candidate = candidates[i];
        const replacement = candidate && enabled.has(candidate.kind) ? this.variantMeshes.get(candidate.kind) : undefined;
        if (replacement) this.copyCar(source, i, replacement, replacement.count++, candidate!.color);
        else if (suv && folded.has(source)) this.copyCar(source, i, suv, suv.count++);
        else if (i !== kept) this.copyCar(source, i, source, kept++);
        else kept++;
      }
      source.count = kept;
    }
  }

  private refreshStreetHeads(street: StreetPlan) {
    if (!street.courses.some(c=>c.signals?.length)) return;
    const previous = this.heads.findIndex(h=>h.street);
    if (previous >= 0) {
      const [old] = this.heads.splice(previous,1);
      this.disposeHeads(old);
    }
    const active = this.buildHeads(street.courses,street);
    // Only replace scenery on approaches whose stop and mast both seated.
    if (allowStreet) street.headsChanged?.(active);
    let i=0;
    for (const course of this.streetLanes!) {
      if (i === active.length) break; // appended mainlines have no signals
      const signals = active[i++].signals;
      if (course.signals) course.signals = signals;
    }
    for (const lane of this.lanes) if (this.streetLanes!.has(lane.course))
      lane.timed = !lane.course.closed && !!lane.course.signals?.length;
  }

  private buildHeads(courses: TrafficCourse[], street?: StreetPlan): TrafficCourse[] {
    const placed: { m: THREE.Matrix4; sig: CourseSignal; x: number; z: number }[] = [];
    const kept = courses.map(course => {
      if (!course.signals?.length) return course;
      const signals = course.signals.filter(sig => {
        const p = course.line.at(sig.s);
        const run = course.roads[Math.min(course.roads.length - 1, Math.floor(course.line.vertexAt(sig.s)))];
        const y = street ? street.height(p.x,p.z,run) : this.sample(p.x, p.z, run);
        if (y === null || !Number.isFinite(y)) return false;
        // On the approach's right, just beyond the lane, facing the oncoming driver.
        const mast = street ? street.mastAt?.(sig) : this.opts.mastAt?.(sig.key, p.dx, p.dz);
        if (mast === null) return false;
        const [x, z] = mast ?? [p.x - p.dz * 5, p.z + p.dx * 5];
        // A mast can sit across a cell edge or uphill of the stop line.
        const foot = street ? street.height(x,z,run) : y;
        if (foot === null || !Number.isFinite(foot)) return false;
        // Turn courses reuse the existing approach head rather than adding a
        // second mast a few metres before the same controller.
        if (!course.turnSignal || !placed.some(h => h.sig.key === sig.key && h.sig.axis === sig.axis && Math.hypot(h.x-x,h.z-z)<12))
          placed.push({ m: new THREE.Matrix4().makeRotationY(Math.atan2(-p.dx, -p.dz)).setPosition(x, foot, z), sig, x, z });
        return true;
      });
      return { ...course, signals };
    });
    if (!placed.length) return kept;
    // Match the four host planes' shader variant, with independent limits.
    const clippingPlanes = allowStreet && street ? [
      new THREE.Plane(new THREE.Vector3(1,0,0),-streetBounds.minX),
      new THREE.Plane(new THREE.Vector3(-1,0,0),streetBounds.maxX),
      new THREE.Plane(new THREE.Vector3(0,0,1),-streetBounds.minZ),
      new THREE.Plane(new THREE.Vector3(0,0,-1),street.bounds?.maxZ ?? streetBounds.maxZ),
    ] : this.opts.clippingPlanes ?? [];
    const masts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 5.2, 0.22).translate(0, 2.6, 0),
      new THREE.MeshLambertMaterial({ color: '#3d4247', clippingPlanes }), placed.length);
    // Unlit, so the lamp reads at night; illustrative timing at a mapped signal.
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.2, 0.45).translate(0, 5.6, 0),
      new THREE.MeshBasicMaterial({ clippingPlanes }), placed.length);
    placed.forEach(({ m }, i) => { masts.setMatrixAt(i, m); mesh.setMatrixAt(i, m); mesh.setColorAt(i, LAMP.red); });
    masts.name = 'Signal masts'; mesh.name = 'Signal heads';
    this.group.add(masts, mesh);
    this.heads.push({ mesh, masts, signals: placed.map(p => p.sig), last: new Uint8Array(placed.length).fill(255), street: !!street });
    return kept;
  }

  private buildLanes(courses: TrafficCourse[]): LaneState[] {
    const byCourse = new Map<TrafficCourse, Slot[]>();
    for (const slot of this.slots) {
      const list = byCourse.get(slot.lane);
      if (list) list.push(slot); else byCourse.set(slot.lane, [slot]);
    }
    // Slots are generated course by course, so this keeps the original placement priority.
    return courses.flatMap(course => {
      const slots = byCourse.get(course);
      if (!slots) return [];
      const queue = this.movingQueues.get(course);
      const bounds = new THREE.Box3();
      for (const [x, z] of (course.travelPts ?? course.line.pts)) bounds.expandByPoint(new THREE.Vector3(x, 0, z));
      bounds.min.set(bounds.min.x - CULL_MARGIN, CULL_Y[0], bounds.min.z - CULL_MARGIN);
      bounds.max.set(bounds.max.x + CULL_MARGIN, CULL_Y[1], bounds.max.z + CULL_MARGIN);
      const lazy = allowStreet && this.streetLanes?.has(course);
      const n = lazy ? 0 : Math.ceil(course.line.length / HEIGHT_STEP) + 2;
      return [{
        course, slots, queue, bounds,
        timed: !course.closed && (!!course.signals?.length || !!queue),
        period: course.line.length + offstage(course),
        active: [], brakes: [], trips: slots.map(() => ({ start: 0, length: 0 })),
        ...(lazy ? { pages: new Map<number, LaneState>() } : {}),
        ...(allowStreet && this.opts.through?.spans.has(course) ? { spans: this.opts.through.spans.get(course) } : {}),
        heights: new Float64Array(n).fill(NaN), runs: new Int32Array(n), corner: corners(course.line, n),
        vertexHeights: new Float64Array(lazy ? 0 : course.line.pts.length).fill(NaN), smooth: new Uint8Array(n),
      }];
    });
  }

  /** The hour's share of peak demand, worked out once per clock second: building the local date
   * costs more than a frame's signal work, and the share drifts about 0.03% a second. A seek or
   * speed change lands on another second and recomputes. */
  private shareAt(clockMs: number) {
    const second = Math.floor(clockMs / 1000);
    if (second !== this.shareSecond) {
      this.shareSecond = second;
      this.shareCached = hourShare(this.opts.hourly, clockMs) / this.peak;
    }
    return this.shareCached;
  }
  private shareSecond = NaN;
  private shareCached = 0;

  /** Forget cached road heights, for when the ground under existing courses changes. */
  refreshHeights() {
    for (const lane of this.lanes) {
      if (allowStreet && lane.pages) lane.pages.clear();
      lane.heights.fill(NaN);
      lane.vertexHeights.fill(NaN);
      lane.smooth.fill(0);
    }
  }

  // One 64 m run plus the shared endpoint. A page borrows the original line
  // and road indices, so a page seam cannot change the interpolation.
  private streetPage(lane: LaneState, step: number) {
    const first = Math.floor(step/32)*32;
    let page = lane.pages!.get(first);
    if (!page) {
      const n = 33;
      page = { ...lane, pages:undefined, first,
        heights:new Float64Array(n).fill(NaN), runs:new Int32Array(n),
        corner:corners(lane.course.line,n,first), smooth:new Uint8Array(n),
        vertexHeights:new Float64Array(n).fill(NaN) };
      lane.pages!.set(first,page);
    }
    page.touched = true;
    return page;
  }

  /** Road height at `s` on a lane, from its cached profile; null where no road is drawn. */
  protected heightAt(lane: LaneState, s: number, x: number, z: number): number | null {
    if (allowStreet && lane.spans) {
      const span = spanAt(lane.spans, s);
      if (span?.drawn && !span.cached?.()) return span.drawn() ? span.height!(s) : null;
    }
    const step = Math.floor(s / HEIGHT_STEP), length = lane.course.line.length;
    if (allowStreet && lane.pages) lane = this.streetPage(lane,step);
    const i = allowStreet && lane.first ? step - lane.first : step;
    // The last step is shorter: its upper sample sits at the lane's end, not a full step on.
    const s0 = step * HEIGHT_STEP, span = Math.min(s0 + HEIGHT_STEP, length) - s0;
    if (!(span > 0) || s <= s0) {
      const a = this.profile(lane, i);
      return a === NO_ROAD ? this.exactHeight(lane, s, x, z) : a;
    }
    let smooth = lane.smooth[i];
    // Over the frame's share: the line between its two ends will do, and a later frame looks closer.
    if (!smooth && this.samples > this.closeLooks) return this.interpolate(lane, i, s0, span, s) ?? this.exactHeight(lane, s, x, z);
    if (!smooth) {
      // First use of this step: keep interpolating only if the drawn road agrees at its eighths,
      // which catches deck edges, steps in the surface and terrain folds.
      smooth = 1;
      for (const t of CHECKS) {
        const at = s0 + span * t, p = pointAt(lane.course, at, this.point);
        const want = this.exactHeight(lane, at, p.x, p.z), got = this.interpolate(lane, i, s0, span, at);
        if (want === null || got === null || Math.abs(want - got) > PROFILE_TOLERANCE) { smooth = 2; break; }
      }
      lane.smooth[i] = smooth;
    }
    return smooth === 1 ? this.interpolate(lane, i, s0, span, s) : this.exactHeight(lane, s, x, z);
  }

  /** The profile's height at `s` inside step `i`, or null where it cannot interpolate. */
  private interpolate(lane: LaneState, i: number, s0: number, span: number, s: number): number | null {
    const a = this.profile(lane, i), b = this.profile(lane, i + 1);
    const roads = lane.course.roads, corner = lane.corner[i];
    if (a === NO_ROAD || b === NO_ROAD || corner === -2 || roads[lane.runs[i]] !== roads[lane.runs[i + 1]]) return null;
    if (corner >= 0) {
      // The lane turns inside this step: interpolate to the corner's own height on each side,
      // so a bend never cuts a chord below the road.
      const at = lane.course.line.cum[corner];
      // At most one corner per interpolated step. Pages need no full-line vertex array.
      const index = allowStreet && lane.first !== undefined ? i : corner;
      let h = lane.vertexHeights[index];
      if (h !== h) {
        const [vx, vz] = (lane.course.travelPts ?? lane.course.line.pts)[corner];
        const y = this.sample(vx, vz, roads[Math.min(roads.length - 1, corner)],lane);
        h = lane.vertexHeights[index] = y === null || !Number.isFinite(y) ? NO_ROAD : y;
      }
      if (h === NO_ROAD) return null;
      return s <= at ? a + (h - a) * ((s - s0) / (at - s0)) : h + (b - h) * ((s - at) / (s0 + span - at));
    }
    return a + (b - a) * ((s - s0) / span);
  }

  protected exactHeight(lane: LaneState, s: number, x: number, z: number) {
    const { line, roads } = lane.course;
    const y = this.sample(x, z, roads[Math.min(roads.length - 1, Math.floor(line.vertexAt(s)))],lane);
    return y === null || !Number.isFinite(y) ? null : y;
  }

  private profile(lane: LaneState, i: number) {
    const h = lane.heights;
    if (i >= h.length) return NO_ROAD;
    let y = h[i];
    if (y !== y) { // NaN: not sampled yet
      const { line, roads } = lane.course;
      const s = Math.min((allowStreet && lane.first ? i + lane.first : i) * HEIGHT_STEP, line.length);
      const run = Math.min(roads.length - 1, Math.floor(line.vertexAt(s)));
      const p = pointAt(lane.course, s, this.point);
      const sampled = this.sample(p.x, p.z, roads[run],lane);
      y = h[i] = sampled === null || !Number.isFinite(sampled) ? NO_ROAD : sampled;
      lane.runs[i] = run;
    }
    return y;
  }

  /**
   * Pose this frame's cars. `view` (the camera frustum) skips cars that cannot be seen; without
   * it every car is placed. Signalised and queued lanes are placed only while any part of them
   * is in view, except moving queues, which step every frame to keep their replay continuous.
   */
  /**
   * Replay every moving-block queue (streetcar courses) to `clockMs` in tasks, before the layer
   * shows: otherwise the first update seeks each queue from its trips' start in one frame (A16: a
   * 0.5-0.65 s task after ready; test:perf low-north 305-322 ms). Uses the trips step() will ask for,
   * so its first queue.at() only carries on.
   */
  *primeQueues(clockMs: number): Build<void> {
    if (!this.slots.length || !Number.isFinite(clockMs)) return;
    const share = hourShare(this.opts.hourly, clockMs) / this.peak;
    const seconds = (clockMs - Date.UTC(2026, 0, 1)) / 1000;
    for (const lane of this.lanes) {
      if (!lane.queue || !lane.timed) continue;
      activeSlots(lane, share);
      if (!lane.active.length) continue;
      fillTrips(lane, seconds);
      yield* lane.queue.prime(lane.trips, seconds);
    }
  }

  /** `eye` and `pxPerMetre` (CSS px one metre spans at one metre away) drop cars under
   * MIN_CAR_PX; without them every car in view is placed. */
  update(clockMs: number, darkness: number, view?: THREE.Frustum, eye?: THREE.Vector3, pxPerMetre = 0) {
    const started = performance.now();
    this.samples = this.lanesStepped = 0;
    if (allowStreet && this.streetLanes) {
      const revision = this.opts.street!.revision();
      if (revision !== this.streetRevision) {
        this.refreshHeights();
        this.refreshStreetHeads(this.opts.street!);
        this.streetRevision = revision;
      }
      this.step(clockMs,darkness,view,eye,pxPerMetre);
      for (const lane of this.lanes) {
        if (!lane.pages) continue;
        for (const [key,page] of lane.pages) {
          if (!page.touched) lane.pages.delete(key);
          else page.touched = false;
        }
      }
    } else if (perfOverrides.trafficLegacy && !(allowStreet && this.opts.through)) this.stepLegacy(clockMs, darkness);
    else this.step(clockMs, darkness, perfOverrides.trafficNoCull ? undefined : view,
      perfOverrides.trafficAllSizes ? undefined : eye, pxPerMetre);
    const ms = performance.now() - started;
    perf.traffic(ms, this.visibleCars, this.samples, this.lanesStepped);
    if (perf.trafficTiming) perf.trafficLayer(this.group.name, { ms, queueMs: this.queueMs, heightMs: this.heightMs, planeMs: this.planeMs,
      cars: this.visibleCars, samples: this.samples, lanes: this.lanesStepped, planes: this.planes });
    this.queueMs = this.heightMs = this.planeMs = this.planes = 0;
  }

  /** Per-update phase times and counts for `?perf` (perf.trafficLayer), reset after each update. */
  private queueMs = 0;
  private heightMs = 0;
  private planeMs = 0;
  private planes = 0;

  /** Road-surface samples and lanes stepped in the current update, for `?perf` (per-frame means). */
  protected samples = 0;
  /** Past this many samples in an update, a new stretch of road is not checked against its surface yet. */
  protected closeLooks = Infinity;
  protected lanesStepped = 0;
  private sample(x: number, z: number, road: VRoad, lane?: LaneState) {
    this.samples++;
    if (allowStreet && lane && this.streetLanes?.has(lane.course))
      return this.opts.street!.height(x,z,road);
    return this.opts.roadHeight(x, z, road);
  }

  protected step(clockMs: number, darkness: number, view?: THREE.Frustum, eye?: THREE.Vector3, pxPerMetre = 0) {
    // Metres of camera distance per metre of car length, at MIN_CAR_PX.
    const reach = eye && pxPerMetre > 0 ? pxPerMetre / MIN_CAR_PX : Infinity;
    const timing = perf.trafficTiming;
    this.night.value = darkness;
    const counts = this.meshCounts;
    counts.clear();
    for (const [kind, mesh] of this.meshes) counts.set(kind, mesh.count), mesh.count = 0;
    for (const mesh of this.variantMeshes.values()) mesh.count = 0;
    this.visibleCars = 0;
    this.signalOverlaps = 0;
    if (!this.slots.length || !Number.isFinite(clockMs)) return this.finish(counts, false);
    this.share = this.shareAt(clockMs);
    const localTime = local(new Date(clockMs));
    const rushHour = localTime.weekend ? -24 : localTime.hour + (clockMs % 60000) / 3600000;
    const seconds = (clockMs - Date.UTC(2026, 0, 1)) / 1000;
    for (const { mesh, signals, last } of this.heads) {
      let changed = false;
      for (let i = 0; i < signals.length; i++) {
        const phase = allowStreet && signals[i].clock ? signals[i].clock!.phase(seconds)
          : signalPhase(signals[i].key, signals[i].axis, seconds);
        const k = phase === 'red' ? 0 : phase === 'amber' ? 1 : 2;
        if (last[i] === k) continue;
        last[i] = k;
        mesh.setColorAt(i, LAMP[PHASES[k]]);
        changed = true;
      }
      if (changed) mesh.instanceColor!.needsUpdate = true;
    }
    const focus = allowStreet && this.streetLanes ? this.opts.street!.target() : undefined;
    let streetRoom = allowStreet && focus ? this.opts.street!.triangleLimit?.() : undefined;
    let dirty = false;
    for (const lane of this.lanes) {
      const { course, slots, active, trips } = lane;
      const street = allowStreet && focus && this.streetLanes?.has(course);
      const spans = allowStreet ? lane.spans : undefined;
      const box = allowStreet && street ? this.opts.street!.bounds ?? streetBounds : spans ? this.opts.through!.fleet.bounds : this.opts.city.bounds;
      const inView = !view || view.intersectsBox(lane.bounds);
      if (!inView && !lane.queue) continue;
      this.lanesStepped++;
      activeSlots(lane, this.share);
      if (!active.length) continue;
      // Beyond every car's reach only trucks draw. A lane with none needs no pass at all, except a
      // moving queue: that replays frame to frame, and a skipped stretch would replay in one go.
      if (eye && !lane.queue && lane.bounds.distanceToPoint(eye) > LONGEST_CAR * reach && !hasTruck(active)) continue;
      const v = course.speedMps, period = lane.period;
      let positions: readonly (number | null)[] | null = null;
      if (lane.timed) {
        fillTrips(lane, seconds);
        const q0 = timing ? performance.now() : 0;
        positions = lane.queue?.at(trips, seconds) ?? signalPositions(course.signals!, course.line.length, v, trips, seconds, lane.brakes);
        if (timing) this.queueMs += performance.now() - q0;
      }
      if (!inView) continue;
      const line = course.line;
      for (let i = 0; i < active.length; i++) {
        const slot = active[i];
        const timed = positions ? positions[i] : undefined;
        if (timed === null) continue;
        const free = THREE.MathUtils.euclideanModulo(seconds * v + slot.phase, period);
        const s = timed ?? rushDistance(free, course, rushHour);
        const length = slot.length ?? KIND_LENGTH[slot.kind], half = length / 2;
        if (!course.closed && (s < half || s > line.length - half)) continue;
        let alpha = spans ? edgeFade(spans, s, half) : 1;
        if (alpha <= 0) continue;
        if (view || eye || (allowStreet && street)) {
          const c = pointAt(course, course.closed ? THREE.MathUtils.euclideanModulo(s, line.length) : s, this.point);
          if (allowStreet && street && focus) {
            alpha = streetFade(this.opts.quality,Math.hypot(c.x-focus.x,c.z-focus.z),isTruck(slot.kind));
            if (!alpha) continue;
          }
          // Road heights are tens of metres, the reach kilometres: measured to y = 0.
          if (eye && !isTruck(slot.kind) && (c.x - eye.x) ** 2 + eye.y ** 2 + (c.z - eye.z) ** 2 > ((slot.cullLength ?? length) * reach) ** 2) continue;
          this.frustumBox.min.set(c.x - CULL_MARGIN, CULL_Y[0], c.z - CULL_MARGIN);
          this.frustumBox.max.set(c.x + CULL_MARGIN, CULL_Y[1], c.z + CULL_MARGIN);
          if (view && !view.intersectsBox(this.frustumBox)) continue;
        }
        const [front, rear, centre] = this.axles;
        const h0 = timing ? performance.now() : 0;
        const seated = this.axle(lane, s + half, box, front) && this.axle(lane, s - half, box, rear) && this.axle(lane, s, box, centre);
        if (timing) this.heightMs += performance.now() - h0;
        if (!seated) continue;
        const { x, y, z } = centre;
        // Off the roads this layer was built with: on the viaduct, in the strip or on R16's far form.
        const span = spans && spanAt(spans, s), past = !!span?.drawn && !span.cached?.();
        if (allowStreet && !street && this.opts.street?.hostFade) {
          const road = course.roads[Math.min(course.roads.length-1,Math.floor(line.vertexAt(s)))];
          alpha = this.opts.street.hostFade(road,x,z,half);
          if (!alpha) continue;
        }
        let batch = slot.batch!;
        if (allowStreet && street && slot.distant && eye) {
          slot.usingDistant = useDistantBody(Math.hypot(x-eye.x,y-eye.y,z-eye.z),slot.usingDistant);
          if (slot.usingDistant) batch = slot.distant;
        }
        const dx = front.x - rear.x, dz = front.z - rear.z, horizontal = Math.hypot(dx, dz);
        if (!horizontal) continue;
        const heading = Math.atan2(dx, dz);
        if (this.opts.busOccupies?.(x, y, z, length, heading)) continue;
        const ux = dx / horizontal, uz = dz / horizontal, end = half + .75;
        const blocked = this.blocked(x, y, z, ux, uz, end);
        if (blocked) {
          if (timed != null && blocked === course) this.signalOverlaps++;
          continue;
        }
        if (allowStreet && street && streetRoom !== undefined) {
          const geometry = this.meshes.get(batch)!.geometry;
          const triangles = (geometry.index?.count ?? geometry.attributes.position.count)/3;
          if (triangles > streetRoom) continue;
          streetRoom -= triangles;
        }
        const place = this.visible[this.visibleCars] ??= { x, y, z, half: end, ux, uz };
        place.x = x; place.y = y; place.z = z; place.half = end; place.ux = ux; place.uz = uz; place.lane = course;
        this.visibleCars++;
        const mesh = this.meshes.get(batch)!;
        const index = mesh.count++;
        const candidates = this.variantCandidates.get(mesh);
        if (candidates) candidates[index] = slot.variant;
        const brake = mesh.geometry.getAttribute('braking') as THREE.InstancedBufferAttribute;
        const braking = timed != null ? (lane.queue?.brakes ?? lane.brakes)[i] : course.rush && free < course.rush.center &&
          rushDistance(free + 1, course, rushHour) - s < .65;
        // The index above the lamp bit selects the semi's van paint.
        const lamp = (braking ? 1 : 0) + (slot.kind === 'semi' ? 2 * vanPaintIndex(slot.threshold) : 0);
        if (brake.getX(index) !== lamp) { brake.setX(index, lamp); brake.needsUpdate = true; }
        // Rotation YXZ: heading about y, then pitch about x, written straight into the matrix.
        const dy = front.y - rear.y, slope = Math.hypot(horizontal, dy);
        const cy = uz, sy = ux, cx = horizontal / slope, sx = -dy / slope;
        const m = mesh.instanceMatrix.array as Float32Array, o = index * 16;
        const owner = !street && !past && this.opts.fitWheelPlane && !perfOverrides.wheelPlaneOff && course.roads[Math.min(course.roads.length - 1, Math.floor(line.vertexAt(s)))];
        const p0 = timing ? performance.now() : 0;
        const plane = owner && this.opts.fitWheelPlane?.(owner, x, z) ? wheelPlane(this.contactAxles.get(slot.batch!)!,
          (at, px, pz) => this.exactHeight(lane, at, px, pz), s, x, z, ux, uz) : undefined;
        if (timing && plane !== undefined) { this.planeMs += performance.now() - p0; this.planes++; }
        if (plane) {
          dirty = writeOnPlane(m, o, plane, x, z, ux, uz) || dirty;
        } else {
          dirty = write(m, o, cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx,
            x, (front.y + rear.y) * .5 + .03, z) || dirty;
        }
        const opacity = mesh.geometry.getAttribute('tripOpacity') as THREE.InstancedBufferAttribute | undefined;
        if (opacity) {
          const fromStart = course.fadeStartM ? (s - half) / course.fadeStartM : 1;
          const toEnd = course.fadeEndM ? (line.length - s - half) / course.fadeEndM : 1;
          alpha = Math.min(alpha, fromStart, toEnd);
          // The sign exempts southern strip extensions, and highway cars on R16's far form, from host clipping.
          const unclipped = (allowStreet && street && z >= streetBounds.maxZ) || (past && x < 1800);
          const a = unclipped ? -alpha : alpha;
          const arr = opacity.array as Float32Array;
          if (arr[index] !== Math.fround(a)) { arr[index] = a; opacity.needsUpdate = true; }
        }
        const colors = mesh.instanceColor?.array as Float32Array | undefined, c = slot.color;
        if (!colors || colors[index * 3] !== Math.fround(c.r) || colors[index * 3 + 1] !== Math.fround(c.g) ||
            colors[index * 3 + 2] !== Math.fround(c.b)) {
          mesh.setColorAt(index, c);
          mesh.instanceColor!.needsUpdate = true;
        }
        const lights = this.lights;
        if (lights?.active && lights.inRange(x, y, z)) {
          // On this car's own lane, from the front axle sample ahead: decks and ramps carry it, and a road
          // crossing overhead never does. No pool where the lane has no drawn surface or leaves the board.
          const reach = slot.kind === 'semi' || slot.kind === 'box' ? POOL.truck : POOL.car;
          let at = s + half + reach.length;
          if (course.closed) at = THREE.MathUtils.euclideanModulo(at, line.length);
          if (at <= line.length) {
            const p = pointAt(course, at, this.lightPoint);
            const inside = p.x > box.minX && p.x < box.maxX && p.z > box.minZ && p.z < box.maxZ &&
              (street || past || !this.poolPlanes?.some(({ normal: n, constant: c }) => n.x * p.x + n.z * p.z + c < 0 || n.x * front.x + n.z * front.z + c < 0));
            // Freeway axles may run beyond the cut to let the body shader
            // clip the last car. The shared pool quad has no such shader.
            // Keep its full width inside both cuts, including at the bumper.
            if (past) {
              const margin = reach.width / 2;
              if (x > streetBounds.maxX || z < streetBounds.minZ ||
                  Math.max(front.x - ux * .5, p.x) + margin > streetBounds.maxX ||
                  Math.min(front.z - uz * .5, p.z) - margin < streetBounds.minZ) continue;
            }
            const ey = inside ? this.heightAt(lane, at, p.x, p.z) : null;
            if (ey !== null) {
              // Start half a metre under the bumper, so the light meets the car rather than floating ahead.
              const grade = (front.y - rear.y) / horizontal; // along the car's own pitch, no extra height sample
              lights.add(front.x - ux * 0.5, front.y - grade * 0.5, front.z - uz * 0.5, p.x, ey, p.z, reach.width, reach.power * Math.max(0, alpha));
            }
          }
        }
      }
    }
    // Low's variants never read `eye` (no folding), so `?traffic=allsizes` keeps its vehicle mix.
    const folded = (this.opts.quality === 'low' || (!!eye && pxPerMetre > 0)) && this.drawVariants(eye!, pxPerMetre);
    this.finish(counts, dirty || folded);
  }

  private readonly meshCounts = new Map<Batch, number>();

  /** Upload instance matrices only when a pose or the drawn count changed. */
  private finish(previous: Map<Batch, number>, dirty: boolean) {
    for (const [kind, mesh] of this.meshes) {
      if (!dirty && mesh.count === previous.get(kind)) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** One axle on the lane's drawn road, or false where the road is missing or off the board. */
  protected axle(lane: LaneState, at: number, box: TerrainCity['bounds'], out: { x: number; z: number; y: number }) {
    const line = lane.course.line;
    if (lane.course.closed) at = THREE.MathUtils.euclideanModulo(at, line.length);
    const p = pointAt(lane.course, at, out);
    if (p.x <= box.minX || p.x >= box.maxX || p.z <= box.minZ || p.z >= box.maxZ) return false;
    const y = this.heightAt(lane, Math.min(Math.max(at, 0), line.length), p.x, p.z);
    if (y === null) return false;
    out.y = y;
    return true;
  }

  /** The course of an already placed car whose footprint this car's would overlap, if any.
   * Both oriented footprints are checked: two crossing cars can touch even when neither
   * centre is inside the other's lane, or pass on different levels. */
  private blocked(x: number, y: number, z: number, ux: number, uz: number, end: number) {
    const side = 1.1;
    for (let i = 0; i < this.visibleCars; i++) {
      const prev = this.visible[i], vx = prev.x - x, vz = prev.z - z;
      if (Math.abs(prev.y - y) >= 2.5 || Math.abs(vx) > end + prev.half + 2 * side ||
          Math.abs(vz) > end + prev.half + 2 * side) continue;
      const dot = Math.abs(ux * prev.ux + uz * prev.uz), cross = Math.abs(ux * prev.uz - uz * prev.ux);
      if (Math.abs(vx * ux + vz * uz) < end + prev.half * dot + side * cross &&
          Math.abs(vx * uz - vz * ux) < side + prev.half * cross + side * dot &&
          Math.abs(vx * prev.ux + vz * prev.uz) < prev.half + end * dot + side * cross &&
          Math.abs(vx * prev.uz - vz * prev.ux) < side + end * cross + side * dot) return prev.lane ?? true;
    }
    return null;
  }

  /** The pre-2026-11-24 path, kept for `?perf&traffic=legacy` A/B runs on a device. */
  private stepLegacy(clockMs: number, darkness: number) {
    this.night.value = darkness;
    for (const mesh of this.meshes.values()) mesh.count = 0;
    for (const mesh of this.variantMeshes.values()) mesh.count = 0;
    this.visibleCars = 0;
    this.signalOverlaps = 0;
    if (!this.slots.length || !Number.isFinite(clockMs)) return;
    this.share = hourShare(this.opts.hourly, clockMs) / this.peak;
    const localTime = local(new Date(clockMs));
    const rushHour = localTime.weekend ? -24 : localTime.hour + (clockMs % 60000) / 3600000;
    const seconds = (clockMs - Date.UTC(2026, 0, 1)) / 1000;
    for (const { mesh, signals } of this.heads) {
      signals.forEach((sig, i) => mesh.setColorAt(i, LAMP[allowStreet && sig.clock ? sig.clock.phase(seconds) : signalPhase(sig.key, sig.axis, seconds)]));
      mesh.instanceColor!.needsUpdate = true;
    }
    const box = this.opts.city.bounds;
    // Signalised courses: place every shown car on the course together, so they queue.
    const signalled = new Map<Slot, number | null>();
    const byLane = new Map<TrafficCourse, Slot[]>();
    for (const slot of this.slots) {
      if (slot.threshold >= this.share || (!slot.lane.signals?.length && !this.movingQueues.has(slot.lane)) || slot.lane.closed) continue;
      const list = byLane.get(slot.lane);
      if (list) list.push(slot); else byLane.set(slot.lane, [slot]);
    }
    for (const [lane, slots] of byLane) {
      const period = lane.line.length + offstage(lane), v = lane.speedMps;
      const trips = slots.map(sl => ({
        start: (Math.floor((seconds * v + sl.phase) / period) * period - sl.phase) / v, length: sl.length ?? KIND_LENGTH[sl.kind] }));
      const pos = this.movingQueues.get(lane)?.at(trips, seconds)
        ?? legacySignalPositions(lane.signals!, lane.line.length, v, trips, seconds);
      slots.forEach((sl, i) => signalled.set(sl, pos[i]));
    }
    for (const slot of this.slots) {
      if (slot.threshold >= this.share) continue;
      const { line, roads } = slot.lane;
      const timed = signalled.get(slot);
      if (timed === null) continue;
      const free = THREE.MathUtils.euclideanModulo(seconds * slot.lane.speedMps + slot.phase, line.length + offstage(slot.lane));
      const s = timed ?? rushDistance(free, slot.lane, rushHour);
      const length = slot.length ?? KIND_LENGTH[slot.kind], half = length / 2;
      if (!slot.lane.closed && (s < half || s > line.length - half)) continue;
      const axle = (at: number) => {
        if (slot.lane.closed) at = THREE.MathUtils.euclideanModulo(at,line.length);
        const p = pointAt(slot.lane, at, this.point);
        if (p.x <= box.minX || p.x >= box.maxX || p.z <= box.minZ || p.z >= box.maxZ) return null;
        const run = roads[Math.min(roads.length - 1, Math.floor(line.vertexAt(at)))];
        const y = this.sample(p.x, p.z, run);
        return y === null || !Number.isFinite(y) ? null : { x: p.x, z: p.z, y };
      };
      const front = axle(s + half), rear = axle(s - half), centre = axle(s);
      if (!front || !rear || !centre) continue;
      const { x, y, z } = centre;
      const dx = front.x-rear.x, dz = front.z-rear.z, horizontal = Math.hypot(dx,dz);
      if (!horizontal) continue;
      const heading = Math.atan2(dx,dz);
      if (this.opts.busOccupies?.(x, y, z, length, heading)) continue;
      // Check both oriented footprints. Two crossing cars can touch even when
      // neither centre is inside the other's lane, or pass on different levels.
      const ux = dx/horizontal, uz = dz/horizontal, end = half + .75, side = 1.1;
      let occupied = false, sameCourse = false;
      for (let i = 0; i < this.visibleCars; i++) {
        const prev = this.visible[i], vx = prev.x-x, vz = prev.z-z;
        if (Math.abs(prev.y-y) >= 2.5 || Math.abs(vx) > end+prev.half+2*side ||
            Math.abs(vz) > end+prev.half+2*side) continue;
        const dot = Math.abs(ux*prev.ux + uz*prev.uz), cross = Math.abs(ux*prev.uz - uz*prev.ux);
        if (Math.abs(vx*ux + vz*uz) < end + prev.half*dot + side*cross &&
            Math.abs(vx*uz - vz*ux) < side + prev.half*cross + side*dot &&
            Math.abs(vx*prev.ux + vz*prev.uz) < prev.half + end*dot + side*cross &&
            Math.abs(vx*prev.uz - vz*prev.ux) < side + end*cross + side*dot) {
          occupied = true;
          sameCourse = prev.lane === slot.lane;
          break;
        }
      }
      if (occupied) {
        if (timed != null && sameCourse) this.signalOverlaps++;
        continue;
      }
      const place = this.visible[this.visibleCars] ??= { x, y, z, half:end, ux, uz };
      place.x = x; place.y = y; place.z = z; place.half = end; place.ux = ux; place.uz = uz; place.lane = slot.lane;
      this.visibleCars++;
      this.pose.position.set(x, (front.y+rear.y)*.5+.03, z);
      this.pose.rotation.set(-Math.atan2(front.y-rear.y,horizontal), heading, 0, 'YXZ');
      this.pose.updateMatrix();
      const mesh = this.meshes.get(slot.batch!)!;
      const opacity = mesh.geometry.getAttribute('tripOpacity');
      if (opacity) {
        const fromStart = slot.lane.fadeStartM ? (s-half) / slot.lane.fadeStartM : 1;
        const toEnd = slot.lane.fadeEndM ? (line.length-s-half) / slot.lane.fadeEndM : 1;
        opacity.setX(mesh.count, Math.min(1, fromStart, toEnd));
      }
      mesh.setColorAt(mesh.count, slot.color);
      mesh.setMatrixAt(mesh.count++, this.pose.matrix);
    }
    for (const mesh of this.meshes.values()) {
      const opacity = mesh.geometry.getAttribute('tripOpacity');
      if (opacity) opacity.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private disposeHeads(head: {mesh: THREE.InstancedMesh; masts: THREE.InstancedMesh}) {
    for (const m of [head.mesh, head.masts]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const head of this.heads) this.disposeHeads(head);
    const meshes = new Set([...this.meshes.values(), ...this.variantMeshes.values()]);
    const geometries = new Set([...this.sharedSuvBodies.values(), ...Array.from(meshes, mesh => mesh.geometry)]);
    for (const geometry of geometries) geometry.dispose();
    for (const mesh of meshes) {
      mesh.dispose();
    }
    this.material.dispose();
    this.group.clear();
  }
}

/** A car's matrix on the plane its wheels were fitted to. */
export function writeOnPlane(m: Float32Array, o: number, plane: { grade: number; roll: number; y: number }, x: number, z: number, ux: number, uz: number) {
  // Forward and lateral tangents share the fitted plane. Orthonormalize
  // before writing the matrix so crossfall does not shear the body.
  const { grade, roll } = plane, forwardNorm = Math.hypot(1, grade), upNorm = Math.hypot(1, grade, roll);
  const fx = ux / forwardNorm, fy = grade / forwardNorm, fz = uz / forwardNorm;
  const upX = (-ux * grade - uz * roll) / upNorm, upY = 1 / upNorm, upZ = (-uz * grade + ux * roll) / upNorm;
  return write(m, o, upY * fz - upZ * fy, upZ * fx - upX * fz, upX * fy - upY * fx, upX, upY, upZ, fx, fy, fz, x, plane.y, z);
}

/** Write a pose (rotation columns, then position) at `o` of a column-major matrix array; true
 * if any element changed. */
export function write(m: Float32Array, o: number, e0: number, e1: number, e2: number, e4: number, e5: number, e6: number,
  e8: number, e9: number, e10: number, x: number, y: number, z: number) {
  const before = m[o] !== Math.fround(e0) || m[o + 1] !== Math.fround(e1) || m[o + 2] !== Math.fround(e2) ||
    m[o + 4] !== Math.fround(e4) || m[o + 5] !== Math.fround(e5) || m[o + 6] !== Math.fround(e6) ||
    m[o + 8] !== Math.fround(e8) || m[o + 9] !== Math.fround(e9) || m[o + 10] !== Math.fround(e10) ||
    m[o + 12] !== Math.fround(x) || m[o + 13] !== Math.fround(y) || m[o + 14] !== Math.fround(z) || m[o + 15] !== 1;
  if (!before) return false;
  m[o] = e0; m[o + 1] = e1; m[o + 2] = e2; m[o + 3] = 0;
  m[o + 4] = e4; m[o + 5] = e5; m[o + 6] = e6; m[o + 7] = 0;
  m[o + 8] = e8; m[o + 9] = e9; m[o + 10] = e10; m[o + 11] = 0;
  m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
  return true;
}
