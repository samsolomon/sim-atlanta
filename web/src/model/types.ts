/**
 * Canonical data model. The Rust pipeline (pipeline/src/emit.rs) emits JSON that
 * must match these types; web/src/model/contract.test.ts checks generated files.
 * See docs/data-model.md for the reasoning.
 */

/** How much to trust a value. Every displayed fact carries one of these. */
export type Tier =
  | 'live' //        a real-time feed reported it moments ago
  | 'scheduled' //   derived from a published timetable
  | 'reported' //    an average the operator reported (e.g. FRA Form 71)
  | 'inferred' //    filled in by us from nearby reported values
  | 'illustrative'; // a typical example, not a real observation

/** Namespaced source id, e.g. "marta-gtfs", "fra-crossings". Defined in meta.json. */
export type SourceId = string;

export interface Sourced<T> {
  value: T;
  tier: Tier;
  source: SourceId;
  /** ISO date or datetime the value reflects. */
  asOf: string;
}

/** IDs are "<feed>:<kind>:<stable name>", e.g. "marta:route:RED", "fra:crossing:718065F". */
export type Id = string;

export type Mode = 'heavy_rail' | 'light_rail' | 'streetcar' | 'intercity' | 'freight' | 'bus';

/** A physical OSM way, clipped to a streamed row in City x/z metres.
 * Its source ID is shared across rows and across any disjoint clips. */
export interface RowRailRun {
  id: `osm:way:${number}`;
  cls: 'standard_gauge' | 'narrow_gauge' | 'subway' | 'light_rail' | 'tram' | 'monorail' | 'funicular';
  mode: Exclude<Mode, 'bus'>;
  name?: string;
  sub?: string;
  pts: [number, number][];
  kind: 'ground' | 'bridge' | 'tunnel';
  /** The rendering samples or interpolates the terrain. It has no measured railhead. */
  heightTier?: Extract<Tier, 'inferred'>;
  /** Inferred deck grade at each vertex in NAVD88 metres, shared across row clips. */
  deckNavd88M?: number[];
}

export interface Source {
  id: SourceId;
  name: string;
  url: string;
  license: string;
  retrieved: string;
}

export interface Meta {
  region: string;
  generated: string;
  bbox: [number, number, number, number];
  timezone: string;
  sources: Source[];
}

export interface Route {
  id: Id;
  operator: string;
  shortName: string;
  longName: string;
  mode: Mode;
  color: string; // "#RRGGBB"
  vehicleType: Id;
  source: SourceId;
}

export interface Stop {
  id: Id;
  name: string;
  lon: number;
  lat: number;
}

/** A polyline with cumulative distances, so positions can be "metres along path". */
export interface Path {
  id: Id;
  routeId: Id;
  /** Flat [lon0, lat0, lon1, lat1, ...] rounded to 1e-5. */
  coords: number[];
  /** Cumulative metres at each vertex; cum[0] = 0. */
  cum: number[];
}

/**
 * A stopping pattern: the sequence of stops a group of trips shares, with their
 * position along the path and time offsets from the trip's start.
 */
export interface Pattern {
  id: string;
  routeId: Id;
  pathId: Id;
  headsign: string;
  stops: Id[];
  /** Metres along path for each stop. */
  dist: number[];
  /** Seconds after trip start the train arrives at each stop. */
  arr: number[];
  /** Seconds after trip start the train departs each stop. */
  dep: number[];
  /** Seconds after trip start when a block-derived terminal wait begins. */
  layoverFrom?: number | null;
}

/** Service calendar: which dates a service id runs. Dates are YYYYMMDD numbers. */
export interface Service {
  id: string;
  /** Mon..Sun as 7 booleans packed in a bitmask, bit 0 = Monday. */
  days: number;
  start: number;
  end: number;
  added: number[];
  removed: number[];
}

export interface Timetable {
  feed: string;
  timezone: string;
  patterns: Pattern[];
  services: Service[];
  /** Compact trips: [patternIndex, serviceIndex, startSeconds, tripShortName]. Start may exceed 86400. */
  trips: [number, number, number, string][];
}

export interface TimetableFile {
  sourceAsOf: Record<string, string>;
  timetables: Timetable[];
}

export interface RoutesFile {
  routes: Route[];
  stops: Stop[];
  paths: Path[];
}

/** Freight track arc properties (GeoJSON feature properties in freight.geojson). */
export interface TrackArcProps {
  id: Id; // "narn:arc:<FRAARCID>"
  owner: string; // e.g. "NS", "CSXT"
  rights: string[]; // other railroads with trackage rights
  subdiv: string | null;
  tracks: number | null;
  tracksTier: Tier | null; // null with no track count
  rightsTier: Tier | null; // null with no other railroad
  passenger: boolean;
  /** NARN network class: M main, S siding, I/O industrial, Y yard, F ferry. */
  net: string;
  /** Trains per day; tier is "reported" (from attached crossings) or "inferred". */
  tpd: number | null;
  tpdTier: Tier | null;
}

/** Crossing properties (GeoJSON feature properties in crossings.geojson). */
export interface CrossingProps {
  id: Id; // "fra:crossing:<crossingid>"
  railroad: string;
  railroadTier: Tier;
  street: string;
  city: string;
  position: string; // "At Grade" | "RR Under" | "RR Over"
  dayTrains: number | null; // null when FRA holds no count
  nightTrains: number | null;
  passengerTrains: number;
  trainsTier: Tier | null; // day and night counts; null with none
  passengerTier: Tier | null; // null with no passenger trains
  maxSpeedMph: number | null;
  maxSpeedTier: Tier | null; // null with no speed
  arcId: Id | null;
}

export interface VehicleType {
  id: Id;
  name: string;
  lengthM: number;
  /** Typical number of these coupled together (cars per MARTA train, etc.). Illustrative. */
  typicalUnits: number;
  /** Key into the art catalog (sprites/models come later). */
  art: string;
  canCarry?: string;
}

/**
 * Normalized train state. Every source (GTFS-RT positions, MARTA arrival predictions,
 * timetables) is converted into this shape before rendering.
 */
export interface TrainState {
  id: Id;
  routeId: Id;
  pathId: Id;
  /** Metres along the path. */
  s: Sourced<number>;
  /** Degrees clockwise from north. */
  heading: number;
  lon: number;
  lat: number;
  speedMps?: number;
  lengthM: Sourced<number>;
  vehicleType: Id;
  headsign: string;
  /** Current timetable call, during a dwell or exactly at a zero-duration call. */
  scheduledStop?: Id;
  inferredLayover?: boolean;
  nextStop?: Id;
  /** Display name of the next stop when it comes from a live feed rather than a stop id. */
  nextStopName?: string;
  /** Seconds until the next stop, when a live feed predicts it. */
  nextInSec?: number;
  /** When the source observed this position (ms since epoch); live only. */
  observedAt?: number;
  label?: string;
  /** Set only on a trip repeated from an expired timetable's last published week (`s` is then
   * `inferred`): who published it and the last date it covered. */
  projectedFrom?: Projection;
  /** Position between services or on an inferred terminal exit. */
  turnback?: 'matched' | 'exit';
  /** Additional mapped alignment for an inferred terminal movement. */
  terminalRail?: TerminalRail;
  /** Settles a held streetcar into the outgoing path's berth before the handoff. */
  terminalBerth?: { pathId: Id; s: number; progress: number };
}

export interface TerminalRail {
  /** Longitude and latitude pairs on the mapped tracks. */
  points: readonly [lon: number, lat: number][];
  fraction: number;
  berthFraction: number;
  direction: 1 | -1;
  /** Share of the normal platform berth shift to keep at the seam. */
  berthWeight: number;
}

/** An expired timetable standing in for one no one has published yet. */
export interface Projection {
  feed: string;
  /** "MARTA" */
  agency: string;
  /** The feed's last published service date, YYYYMMDD. */
  ended: number;
}

/** MARTA VehiclePositions. Sourced fields share the vehicle observation time.
 * An empty asOf and null at mean the vehicle omitted its timestamp. */
export interface LiveBus {
  id: Id;
  at: number | null;
  position: Sourced<{ lon: number; lat: number }>;
  routeId?: Sourced<Id>;
  bearing?: Sourced<number>; // degrees clockwise from north
  speed?: Sourced<number>; // metres/second
}

export interface BusState extends LiveBus {
  timetable?: {
    inferredLayover?: boolean;
    destination?: Sourced<string>;
    nextStop?: Sourced<string>;
    bay?: Sourced<Id>;
    projectedFrom?: Projection;
  };
}

/** Compact wire representation; fields inherit the vehicle's observation time. */
export interface BusFix {
  id: Id;
  at: number | null;
  lon: number;
  lat: number;
  routeId?: Id;
  bearing?: number;
  speed?: number;
}

export interface BusFeed {
  source: 'marta-bus-rt';
  fetched: number;
  buses: BusFix[];
}

export type BusRoutes = Record<Id, string>; // raw GTFS route_id → stable public short name

/** A board's rectangle in scene metres (x east, z south). */
export interface BoardRect { minX: number; maxX: number; minZ: number; maxZ: number }

/** One board City can mount: a record of `scene/boards.json` (docs/streaming-plan.md §7). */
export interface BoardRecord {
  /** Stable id, e.g. 'brookwood-station'. */
  id: Id;
  bounds: BoardRect;
  /** Joining neighbours, in skirt order (a join's index is its position here). */
  neighbors: Id[];
  /** The load unit: the north and south sections each load a band and a corner together. */
  section: string;
  /** The board its seam layers stand on: it unmounts first (a row on the row before it). */
  parent?: Id;
  /** far: always mounted today; white: loads when wanted, unmounts to white (R16, new rows). */
  floor: 'far' | 'white';
  /** Built at boot and every seam's anchor: never unmounts. */
  pinned?: boolean;
  /** Data files the board loads, relative to the data root (a baked ground is not listed yet). */
  files: { ground: string; context: string };
  /** The baked white placeholder file that covers it, relative to the data root, or null (downtown
   * builds its white at runtime). */
  placeholder: string | null;
}

/** `scene/boards.json`, written by `pnpm data:bake` from the tables in square-board/sections.ts. */
export interface BoardsFile { version: 1; boards: BoardRecord[] }

