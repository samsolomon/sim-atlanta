import { cullRowBatches } from './brookwood-cull';
import { gardenFinish } from '../city/botanical-garden';
import { createRegalSign } from '../city/regal-sign';
import { civicLights, civicStation } from '../city/civic-station';
import { atlanticDeck } from '../terrain/atlantic-deck';
declare const __ATLANTIC_DECK__: boolean;
declare const __CITY_STRIP__: boolean;
// Rollup preserves calls inside the mount's try block through chunk
// generation. Select the builder outside it so the off build drops it.
const buildAtlantic = __ATLANTIC_DECK__ ? atlanticDeck : undefined;
import { rowSeamBuildings } from '../city/row-seam-buildings';
import { hulseyTrackJoins } from '../city/hulsey-track-joins';
import { BoulevardGround, boulevardFloor, boulevardFormation, boulevardPaint, boulevardRoad, drawBoulevard } from '../city/boulevard-underpass';
import { grocerySite, groceryRampCut } from "../city/kroger-725";
import { drawHulseyGuideway, drawHulseyFurniture, hulseyBuilding, hulseyStock } from '../city/hulsey-yard';
import { drawRowRailBridges, drawRowRailGround, groundRowTracks, modelledLegacyRail, splitRowRail, type MountedRowTrack, type RowTrackIndex } from './row-rail';
import { Builder, type P2 } from '../vignette/geom';
import type { RowRailRun } from '../model/types';
import { pierObstacles } from '../terrain/pier-clearance';
import { inConnectorLanes } from '../terrain/connector-paint';
import { officePatio } from '../city/ponce-725-patio';
import { northAvenuePlaza } from '../terrain/eastside-trail';
import { fordFactoryFinishes } from '../city/ford-factory';
import { wardOfficeFinish, wardOfficeMasses } from "../city/ward-offices";
import { factoryBuildings, factoryFinish } from "../city/telephone-factory";
import { districtBuilding } from "../city/krog-district";
import { inmanBuildings, inmanFinish } from '../city/inman-village';
import { krogFinishes, krogPorchCut, krogRoadFloor, krogSlots, krogTunnel } from "../city/krog-street";
import { breweryBuildings, breweryFinish, breweryId, breweryPorch } from "../city/new-realm-brewing";
import { drawNorthParkEntrance, drawSkatepark, skateparkGrades, skateparkLights } from '../city/skatepark';
import { drawSmallDogParkFence } from '../city/piedmont-dog-park';
import { virginiaHillFinish, virginiaHillId } from '../city/virginia-hill';
import { woodysFinish, woodysId } from '../city/woodys';
import { drawHendersonEquipment, hendersonFinish, hendersonId } from '../city/henderson-stadium';
import { parkTavernBuildings, parkTavernFinish, parkTavernId, parkTavernPools } from '../city/park-tavern';
import { capitolTunnel, capitolTunnelGround, capitolTunnelSlots } from '../terrain/capitol-tunnel';
import { eastLandingYields } from '../../../pipeline/prototypes/highway-four-ground/landing';
import { eastHighwayApproaches, eastLandingTriangles } from '../../../pipeline/prototypes/highway-four/east';
import { addTeeMarkers, golfFlags } from '../terrain/golf';
import { northeastTrailStudy } from '../city/northeast-trail-study';
import { eastPortalBank } from '../../../pipeline/prototypes/i85-openings/rear-bank';
import { matchRibbon } from '../terrain/connector-corridor';
import { rampStudySteps } from '../city/i85-ramp-study';
import { northFreeway } from '../../../pipeline/prototypes/north-freeway/carrier';
import { sharedIds, joinedPaint } from '../city/north-seam-neighborhood';
import { southSeamPaint } from '../terrain/south-seam-paint';
import { mountNorthRowSteps, type NorthRowMount } from '../city/north-row-mount';
import { underpassFloor, underpassGround } from '../terrain/underpass';
import { northAvenue } from '../terrain/north-ave';
import { boulevardGround } from '../terrain/street-chain';
import { midtownConnectorGround } from '../terrain/midtown-connector-ground';
import { freedomParkwayGround } from '../terrain/freedom-parkway';
import { fifthStreetGround } from '../terrain/fifth-street-ends';
import { midtownConnectorDecks, withoutLandBridgeTrees } from '../terrain/midtown-connector-decks';
import { midtownConnectorPiers } from '../terrain/midtown-connector-piers';
import { seventeenthAccess } from '../city/seventeenth-street';
import { neighborhoodTrees, type NeighborhoodCanopy } from '../city/neighborhood-trees';
import { loadPlaces, placeAt, sceneToLonLat } from '../core/places';

/** Five Points, the pipeline origin (main.ts CITY_ORIGIN). */
const ORIGIN = { lon: -84.3916, lat: 33.7539 };
const inAnsley = (x: number, z: number) => placeAt(...sceneToLonLat(ORIGIN, x, z)) === 'Ansley Park';
import railRows from '../city/fixtures/midtown-rail.json';
import { brookwoodCorridorRail } from '../city/brookwood-corridor';
import { midtownLights } from '../city/midtown-night';
import { northLineRail } from '../city/midtown-marta-guideway';
import { northLinePortalSlots } from '../city/midtown-marta-rail';
import trackedRows from '../../../pipeline/prototypes/square-board/midtown-rows.json';
import type { ConnectorBoard } from '../city/connector-traffic';
import { cityRoadHeight } from '../city/road-height';
import { northConnectorGround, northConnectorTransport } from './connector-ground';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { southConnectorTransport } from './south-connector-decks';
import { eastBounds, northBounds } from '../city/board-footprint';
import { houseSliver } from '../city/residential';
import { kennedyBed } from '../terrain/kennedy-bed';
import { GroundGrid, type GroundManifest } from '../terrain/grid';
import { CUT_SITES, siteCutYields } from '../terrain/bank-breaklines';
import { decodePatch, readGroundPatch } from '../terrain/ground-patch';
import { addSkirtDetails, buildDowntownTerrain, createDowntownTerrain, FAR_GROUND_ERROR_M, FAR_GROUND_SETTLED, foundation, terrainOpenings } from '../terrain/model';
import { ReadWatch } from '../core/read-watch';
import { breathe, frameOrTimeout, nextFrame, runBudgeted, runSync, sliceBudget, sliceInput, sectionWorkMs, sectionOwnWorkMs, sliceStats, type Build } from '../core/slice';
import { GroundSurface } from '../terrain/surface';
import groundBakeCode from '../terrain/bake-code';
import { BAKED_AREAS, bakeBytes, bakeFile, bakeOn, BakeReplay, bakeStats, decodeBake, type BakedGround, type BakeRecorder } from '../terrain/ground-bake';
import { prebuildSurface } from '../terrain/surface-prebuild';

/**
 * ?worker=1 builds ground surfaces in a Worker (the sliced-build work; off by default).
 * The +13 MB it used to add on low was the prebuilt near arrays kept reachable after a deck
 * carve replaced them (fixed: takeSurface); heap after GC now matches the main-thread path.
 */
function surfaceWorker() { return typeof location !== 'undefined' && new URLSearchParams(location.search).get('worker') === '1'; }
import type { GroundYield, JoiningEdge, TerrainQuality } from '../terrain/surface';
import { ansleyClubhouseId, ansleyClubGround } from '../city/ansley-clubhouse';
import { piedmontCampusMassing, piedmontNorthLink } from '../city/piedmont-campus';
import { shepherdCampusMassing } from '../city/shepherd-center';
import { buildSurfaceTransport, type createSurfaceTransport, type StructureExtra } from '../terrain/transport';
import { eastTrailLights } from '../terrain/eastside-trail';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';

export type Direction = 'north' | 'south';
export type Patch = `${Direction}-${'band' | 'corner'}`;
const rowBounds = { ...trackedRows, r16: { minZ: -6500, maxZ: -5700 } };
export type MidtownRow = keyof typeof rowBounds;
export const midtownRows = (Object.keys(rowBounds) as MidtownRow[]).sort((a, b) => rowBounds[b].maxZ - rowBounds[a].maxZ);
/**
 * The south band's rows (docs/south-band-plan.md), white-floor boards: they load when wanted and
 * unmount to white (docs/streaming-plan.md). Each mounts on the row north of it, the first on the
 * south band. City requests them only under ?stream=1 until streaming is on by default.
 */
const southRowBounds = { 'summerhill-north': { minZ: 1100, maxZ: 1500 } };
export type SouthRow = keyof typeof southRowBounds;
export const southRows = (Object.keys(southRowBounds) as SouthRow[]).sort((a, b) => southRowBounds[a].minZ - southRowBounds[b].minZ);
export const isSouthRow = (id: string): id is SouthRow => Object.hasOwn(southRowBounds, id);
/**
 * The east strip's rows (docs/east-extension-plan.md), white-floor like the south rows. Each stands
 * east of one of today's boards, its parent, along x 1800. Streaming loads them unless ?east=0.
 */
const eastRowTable = {
  'east-s1': { parent: 'r16', bounds: { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -5700 } },
  'east-s2': { parent: 'brookwood-station', bounds: { minX: 1800, maxX: 3500, minZ: -5700, maxZ: -4900 } },
  'east-s3': { parent: 'brookwood-south', bounds: { minX: 1800, maxX: 3500, minZ: -4900, maxZ: -4100 } },
  'east-s4': { parent: 'midtown-upper', bounds: { minX: 1800, maxX: 3500, minZ: -4100, maxZ: -3300 } },
  'east-s5': { parent: 'midtown-central', bounds: { minX: 1800, maxX: 3500, minZ: -3300, maxZ: -2500 } },
  'east-s6': { parent: 'midtown-south', bounds: { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1930 } },
  // S6 and S7 meet at z -1930, not at their western boards' z -1700, so Historic Fourth Ward Park is
  // whole in S7. S7 stands on the north band and also meets Midtown South.
  'east-s7': { parent: 'north-band', bounds: { minX: 1800, maxX: 3500, minZ: -1930, maxZ: -1300 } },
  'east-s8': { parent: 'north-corner', bounds: { minX: 1800, maxX: 3500, minZ: -1300, maxZ: -520 } },
  'east-s9': { parent: 'auburn', bounds: { minX: 1800, maxX: 3500, minZ: -520, maxZ: 280 } },
  // S10 meets King (z 280-640), the south corner (640-700) and the south band (700-1100) along x 1800; it stands on King.
  'east-s10': { parent: 'king', bounds: { minX: 1800, maxX: 3500, minZ: 280, maxZ: 1100 } },
  'east-s11': { parent: 'summerhill-north', bounds: { minX: 1800, maxX: 3500, minZ: 1100, maxZ: 1500 } },
} as const;
export type EastRow = keyof typeof eastRowTable;
export const eastRows = Object.keys(eastRowTable) as EastRow[];
export const isEastRow = (id: string): id is EastRow => Object.hasOwn(eastRowTable, id);
/**
 * An east row whose parent streaming sends back to white whenever an east row is wanted (R16, row 1):
 * it builds without the parent mounted, its joining edge staying a closed wall against the parent's
 * white. Every other east row needs its parent mounted.
 */
export const standsFree = (id: string): id is EastRow => isEastRow(id) && ['r16', 'summerhill-north'].includes(eastRowTable[id].parent);
/** A row off today's board: it loads only when wanted, unloads to its white and stands on one parent. */
export const isWhiteRow = (id: string): id is SouthRow | EastRow => isSouthRow(id) || isEastRow(id);
export type Section = Direction | MidtownRow | SouthRow | EastRow;
export type Board = Patch | MidtownRow | SouthRow | EastRow | 'downtown' | 'king' | 'auburn';
export type Area = ReturnType<typeof createDowntownTerrain>;
export type TrafficArea = Area & { connectorBoard: ConnectorBoard; orbitGround?: (x:number,z:number)=>number|null; northTread?: (x:number,z:number)=>number|null; northMount?: NorthRowMount;
  /** Elevated station windows share the scenery clip but stand on the bridge. */
  stationWindows?: ReturnType<typeof civicLights>['lamps'];
  /** The modelled ground tracks keyed by their stable OSM way ID. */
  railTracks?: ReadonlyMap<RowRailRun['id'], readonly MountedRowTrack[]>;
  /** The height of one of this area's transport runs' drawn tread at (x, z), or null off it. */
  deckAt?: (x:number,z:number,run:TransportRun)=>number|null };

// A copied traffic sampler can outlive the section until the next quiet frame.
// Capture only the height functions, never the section generator's disposal scope.
type DeckHeight = NonNullable<TrafficArea['deckAt']>;
function pairedDecks(primary: DeckHeight, station: DeckHeight): DeckHeight {
  return (x, z, run) => primary(x, z, run) ?? station(x, z, run);
}

function withRamp(stock: ConnectorBoard['roadHeight'], ramp: (x: number, z: number, axis: P2[]) => number | null): ConnectorBoard['roadHeight'] {
  return (x, z, road) => ramp(x, z, road.pts) ?? stock(x, z, road);
}

export const bounds: Record<Board, GroundManifest['bounds']> = {
  downtown: { minX: -1000, maxX: 1000, minZ: -1300, maxZ: 700 },
  king: eastBounds, auburn: northBounds,
  ...Object.fromEntries(midtownRows.map(id => [id, { minX: -1000, maxX: 1800, ...rowBounds[id] }])) as Record<MidtownRow, GroundManifest['bounds']>,
  ...Object.fromEntries(southRows.map(id => [id, { minX: -1000, maxX: 1800, ...southRowBounds[id] }])) as Record<SouthRow, GroundManifest['bounds']>,
  ...Object.fromEntries(eastRows.map(id => [id, eastRowTable[id].bounds])) as Record<EastRow, GroundManifest['bounds']>,
  'north-band': { minX: -1000, maxX: 1800, minZ: -1700, maxZ: -1300 },
  'north-corner': { minX: 1000, maxX: 1800, minZ: -1300, maxZ: -520 },
  'south-corner': { minX: 1000, maxX: 1800, minZ: 640, maxZ: 700 },
  'south-band': { minX: -1000, maxX: 1800, minZ: 700, maxZ: 1100 },
};

// Order preserves the existing City loaders' first two skirt indices.
export const neighbors: Record<Board, Board[]> = {
  downtown: ['king', 'auburn', 'north-band', 'north-corner', 'south-band', 'south-corner'],
  king: ['downtown', 'auburn', 'south-corner'],
  auburn: ['downtown', 'king', 'north-corner'],
  'north-band': ['downtown', 'north-corner', 'midtown-south'],
  ...Object.fromEntries(midtownRows.map((id, i) => [id, [midtownRows[i-1] ?? 'north-band', ...midtownRows.slice(i+1, i+2)]])) as Record<MidtownRow, Board[]>,
  'north-corner': ['north-band', 'downtown', 'auburn'],
  // A south row joins at the end, so the band's existing join indices (skirt walls) keep their names.
  'south-band': ['downtown', 'south-corner', southRows[0]],
  ...Object.fromEntries(southRows.map((id, i) => [id, [southRows[i-1] ?? 'south-band', ...southRows.slice(i+1, i+2)]])) as Record<SouthRow, Board[]>,
  'south-corner': ['south-band', 'downtown', 'king'],
  ...Object.fromEntries(eastRows.map(id => [id, [eastRowTable[id].parent]])) as Record<EastRow, Board[]>,
};
// An east row joins its parent last, for the same reason as a south row.
for (const id of eastRows) neighbors[eastRowTable[id].parent].push(id);
// S7's second join, after both parents' own, so every earlier join keeps its index.
neighbors['east-s7'].push('midtown-south');
neighbors['midtown-south'].push('east-s7');

export function seam(a: Board, b: Board): JoiningEdge {
  const p = bounds[a], q = bounds[b];
  const minX = Math.max(p.minX, q.minX), maxX = Math.min(p.maxX, q.maxX);
  const minZ = Math.max(p.minZ, q.minZ), maxZ = Math.min(p.maxZ, q.maxZ);
  if (minX === maxX && minZ < maxZ) return { x: minX, minZ, maxZ };
  if (minZ === maxZ && minX < maxX) return { z: minZ, minX, maxX };
  throw Error(`No shared edge between ${a} and ${b}`);
}

export const joins = (id: Board) => neighbors[id].map(n => seam(id, n));

export function verifySeam(a: GroundGrid, b: GroundGrid, edge: JoiningEdge) {
  const m = a.manifest, n = b.manifest, p = m.horizontal, q = n.horizontal;
  if (!p || !q || p.originLon !== q.originLon || p.originLat !== q.originLat || p.radiusM !== q.radiusM ||
    m.stepM !== 5 || n.stepM !== 5 || m.vertical.sceneZeroNavd88M !== n.vertical.sceneZeroNavd88M)
    throw Error('Square-board registration differs');
  const vertical = 'x' in edge;
  for (let t = vertical ? edge.minZ : edge.minX; t <= (vertical ? edge.maxZ : edge.maxX); t += 5) {
    const x = vertical ? edge.x : t, z = vertical ? t : edge.z;
    const h = a.sample(x, z);
    if (h === null || h !== b.sample(x, z)) throw Error(`Square-board seam differs at ${x},${z}`);
  }
}

function verifyAddition(mounted: Map<Board, Area>, additions: Map<Board, Area>) {
  const all = new Map([...mounted, ...additions]);
  for (const [id, area] of additions) {
    for (const other of neighbors[id]) {
      const adjacent = all.get(other);
      if (adjacent) verifySeam(area.grid, adjacent.grid, seam(id, other));
    }
  }
  return all;
}

// Validate the entire addition before hiding any skirts on the mounted board.
export function connect(mounted: Map<Board, Area>, additions: Map<Board, Area>) {
  const all = verifyAddition(mounted, additions);
  for (const [id, area] of additions) {
    mounted.set(id, area);
    neighbors[id].forEach((other, i) => {
      const adjacent = all.get(other);
      if (adjacent) { area.openJoin(i); adjacent.openJoin(neighbors[other].indexOf(id)); }
    });
  }
}

/**
 * Undo connect for one area (streaming unmount): every mounted neighbour shows its joining-edge
 * wall again, and the area leaves the map. The caller disposes it.
 */
export function disconnect(mounted: Map<Board, Area>, id: Board) {
  const area = mounted.get(id);
  if (!area) return;
  // A row mounts on its first neighbour (addSection), so a dependant unmounts first.
  const dependant = [...mounted.keys()].find(d => [...midtownRows, ...southRows, ...eastRows].some(row => row === d) && neighbors[d][0] === id && !standsFree(d));
  if (dependant) throw Error(`${id} has ${dependant} mounted on it; unmount ${dependant} first`);
  mounted.delete(id);
  neighbors[id].forEach((other, i) => {
    const adjacent = mounted.get(other);
    if (adjacent) { area.closeJoin(i); adjacent.closeJoin(neighbors[other].indexOf(id)); }
  });
}

/** One of a section's required files: a missing one rejects, and so does one that stalls (core/read-watch.ts). */
export function readFile<T>(watch: ReadWatch, url: string, body: (r: Response) => Promise<T>) {
  return watch.read(url, r => {
    if (!r.ok) throw Error(`${url} (${r.status})`);
    return body(r);
  });
}

export type BrookwoodGrid = (manifest: GroundManifest, bytes: ArrayBuffer) => Promise<GroundGrid>;

export async function gridAt(path: string, watch: ReadWatch, northBand = false, brookwood?: BrookwoodGrid) {
  const [manifest, bytes]: [GroundManifest, ArrayBuffer] = await Promise.all([
    readFile(watch, path + '/ground.json', r => r.json()),
    readFile(watch, path + '/ground.i16', r => r.arrayBuffer()),
  ]);
  if (manifest.scaleM !== 0.1 || manifest.offsetM !== 0 || manifest.noData !== -32768)
    throw Error('Incompatible elevation units or mask at ' + path);
  const digest = new Uint8Array(await watch.wait(() => crypto.subtle.digest('SHA-256', bytes)));
  if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== manifest.sha256)
    throw Error('Ground checksum mismatch at ' + path);
  let terrain = midtownConnectorGround(manifest, bytes);
  if (path.endsWith('/east-s11')) terrain = boulevardGround(manifest, terrain);
  if (path.endsWith('/midtown-central')) terrain = fifthStreetGround(manifest, terrain);
  if (brookwood) return brookwood(manifest, terrain);
  if (northBand) return northConnectorGround(manifest, bytes);
  if (path.endsWith('/midtown-south')) underpassGround(northAvenue, manifest, terrain);
  if (path.endsWith('/south-band')) capitolTunnelGround(manifest, terrain);
  if (path.endsWith('/east-s7') || path.endsWith('/east-s8')) terrain = freedomParkwayGround(manifest, terrain);
  if (path.endsWith('/east-s11')) terrain = kennedyBed(manifest, terrain);
  if (path.endsWith('/east-s9') || path.endsWith('/east-s10')) return new BoulevardGround(manifest, terrain);
  return new GroundGrid(manifest, terrain);
}

// Measure synchronous decode only, excluding the download and the build queue.
function decoded<T>(id: string, part: string, read: () => T): T {
  const events = __CITY_STRIP__ && globalThis.window?.stripTrace;
  if (!events) return read();
  const start = performance.now();
  const result = read();
  events.push([performance.now(), 'row-decode', id, part, performance.now() - start]);
  return result;
}

async function readPatch(id: Patch | MidtownRow | SouthRow | EastRow, quality: TerrainQuality, signal: AbortSignal, watch: ReadWatch, budget: ((restMs: number) => number) | null, dataRoot = '/data', brookwood?: BrookwoodGrid,
  turn?: () => Promise<unknown>, work?: { ms: number }) {
  const path = dataRoot + '/scene/square-board/' + id;
  type Context = Omit<TerrainCity, 'terrainTransport'> & NeighborhoodCanopy & { name: string };
  type Packed = Context & { terrainTransport?: { version: 1; roads: TransportRun[]; rail: (TransportRun | RowRailRun)[]; railFallback?: TransportRun[] } };
  const [grid, packet]: [GroundGrid, Packed] = await Promise.all([
    gridAt(path, watch, id === 'north-band', id === 'r16' || id === 'brookwood-station' || id === 'brookwood-south' ? brookwood : undefined), readFile(watch, path + '/context.json', async r => {
      if (!__CITY_STRIP__ || !globalThis.window?.stripTrace) return r.json();
      const text = await r.text();
      return decoded(id, 'context', () => JSON.parse(text));
    }),
  ]);
  const { terrainTransport, ...rest } = packet;
  const rail = terrainTransport && splitRowRail(id, terrainTransport.rail);
  const source: TerrainCity & Context = {
    ...rest, rowRail: rail?.visible,
    terrainTransport: terrainTransport && { version: 1, roads: terrainTransport.roads, rail: terrainTransport.railFallback ?? rail!.legacy },
  };
  const context = id === 'east-s6' ? northAvenuePlaza(source) : source;
  if (context.name !== id || !Array.isArray(context.trees) || Object.entries(bounds[id]).some(([k, v]) =>
    grid.manifest.bounds[k as keyof typeof context.bounds] !== v || context.bounds?.[k as keyof typeof context.bounds] !== v) || !context.roads.length || !context.buildings.length)
    throw Error('Wrong or incomplete square-board patch ' + id);
  // Not watched: no visitor reads these two today (bakes need ?bake=1, and CUT_SITES is empty).
  const baked = await readBake(path, id, quality, grid, signal);
  const patchBytes = CUT_SITES[id] ? await readGroundPatch(path, quality, signal) : null;
  // R16's ramp study builds geometry, so it waits for the section's turn like the rest of its build.
  if (id === 'r16' && turn) { await turn(); signal.throwIfAborted(); }
  const study = id === 'r16' ? rampStudySteps(grid, quality, joins(id)) : undefined;
  const ramp = study && (budget ? await runBudgeted(study, { budgetMs: budget, stats: sliceStats, work }) : runSync(study));
  // A completed runBudgeted can resume this continuation in the very same frame.
  // Until buildPatches takes ownership, cancellation must free both studies here.
  let trail: ReturnType<typeof northeastTrailStudy> | undefined;
  try {
    if (ramp && budget) { await nextFrame(); signal.throwIfAborted(); }
    // The orbit and the lower road still use the original exposed surface.
    const drawnGrid = ramp ? eastPortalBank(grid) : grid;
    trail = ramp && northeastTrailStudy(grid.manifest.bounds, ramp.originalHeight);
    const slots = id === "east-s9" ? krogSlots : ramp && [...ramp.slots, ...(trail?.slots ?? [])];
    return { id, grid: drawnGrid, context, ramp, trail, slots, baked, patchBytes };
  } catch (error) {
    trail?.dispose();
    ramp?.dispose();
    throw error;
  }
}

/**
 * The area's baked ground (terrain/ground-bake.ts), when it has one for this grid and tier, or
 * null: missing, unreadable or stale bakes count as fallbacks and the area builds as before.
 */
async function readBake(path: string, id: string, quality: TerrainQuality, grid: GroundGrid, signal: AbortSignal): Promise<BakedGround | null> {
  if (!BAKED_AREAS.has(id) || !bakeOn() || surfaceWorker()) return null;
  const miss = (why: string) => { bakeStats.fallbacks++; bakeStats.reasons.push(`${id} ${quality}: ${why}`); return null; };
  let r: Response;
  try { r = await fetch(`${path}/${bakeFile(quality)}`, { signal }); } catch (e) { if (signal.aborted) throw e; return miss('bake not fetched'); }
  if (!r.ok) return miss(`bake ${r.status}`);
  let baked: BakedGround | null = null;
  try {
    const bytes = await bakeBytes(r);
    baked = decoded(id, 'ground', () => decodeBake(bytes));
  } catch (e) { if (signal.aborted) throw e; }
  if (!baked) return miss('bake unreadable');
  if (baked.id !== id || baked.quality !== quality || baked.gridSha256 !== grid.manifest.sha256) return miss('bake for another grid');
  if (baked.code !== groundBakeCode) {
    // Made by other code (a staged bake older than an edit on the bake path): never adopt it.
    console.warn(`Baked ground for ${id} (${quality}) was made by other code (${baked.code}, this build ${groundBakeCode}); building it here. Run pnpm data:bake.`);
    return miss('bake made by other code');
  }
  return baked;
}

/**
 * A building the seam clips in two reads as one. The south row's half takes the mounted half's floor,
 * because a footing fitted to each half alone steps the roof (3 m on osm:way:271168933). A house's
 * sliver too small or narrow to roof is left out when the mounted half can be roofed: it would stand
 * as a flat 8 m box against the pitched roof. The mounted half is already on screen, so it never changes.
 */
export function seamBuildings<T extends TerrainCity>(city: T, parent: TrafficArea): T {
  const published = new Map(parent.connectorBoard.city.buildings.map(b => [b.id.split('/')[0], b]));
  return { ...city, buildings: city.buildings.flatMap(building => {
    const other = published.get(building.id.split('/')[0]);
    if (!other) return [building];
    if (houseSliver(building) && !houseSliver(other)) return [];
    const floorY = other.floorY ?? foundation(other.rings, parent.groundAt, parent.grid.manifest.stepM / 2);
    return [floorY === null ? building : { ...building, floorY }];
  }) };
}

/** Work a page adds to a row's build, as its last steps before the row connects to the board. */
export type PrepareRow = (id: Board, area: TrafficArea) => Build<void> | undefined;
/** Called with a section's built areas before they join the board; a promise holds the join. */
export type ReadyRows = (built: Map<Board, TrafficArea>) => Promise<void> | undefined;

export async function addSection(direction: Section, mounted: Map<Board, Area>, quality: TerrainQuality, signal: AbortSignal, options?: { groundTrial?: import('../city/half-far-ground').HalfFarGround; northBuilding?: string; dataRoot?: string; brookwood?: BrookwoodGrid; prepare?: PrepareRow; ready?: ReadyRows;
  /** The strip has complete backing under skipped Midtown neighbours. */
  standalone?: boolean;
  backfill?: boolean;
  openingIdle?: () => boolean;
  /** Recheck dependencies after prewarming, before opening any joins. */
  validate?: () => void;
  /** The bake script: record this row's ground (terrain/ground-bake.ts) instead of replaying a bake. */
  record?: (id: Board) => BakeRecorder | undefined;
  /** City loads south rows (?stream=1). Only then does the south band build its z 1100 edge as a join:
   * a join keeps full ground detail there on Low, which today's board doesn't have. */
  southRows?: boolean;
  /** City loads east rows (?east=1). Only then does a parent build its x 1800 edge as a join. */
  eastRows?: boolean;
  /** Placeholder assets retain row-local scenery, independently of their neighbours. */
  rowSeams?: boolean;
  /** Awaited between the fetch and the build: the streaming scheduler starts one build at a time.
   * Calling it again returns the same turn. */
  turn?: () => Promise<unknown> }) {
  const square = direction === 'north' || direction === 'south';
  const standalone = __CITY_STRIP__ && options?.standalone && direction !== 'r16' && midtownRows.some(id => id === direction);
  if (!square && !standalone && !standsFree(direction) && !mounted.has(neighbors[direction][0])) throw Error(direction + ' requires ' + neighbors[direction][0]);
  const ids: (Patch | MidtownRow | SouthRow | EastRow)[] = square ? [`${direction}-band`, `${direction}-corner`] : [direction];
  const station = direction === 'r16' ? mounted.get('brookwood-station') as TrafficArea | undefined : undefined;
  const share = sliceBudget();
  // After a drag stops, do not combine R16's allocation-heavy steps into a long idle slice.
  const idle = __CITY_STRIP__ && direction !== 'r16' && (square || standalone) ? options?.openingIdle : undefined;
  const next = idle ? () => idle() ? breathe(65) : frameOrTimeout() : undefined;
  const normal = share && (direction === 'r16' || (__CITY_STRIP__ && options?.backfill)) ? (rest: number) => Math.min(8, share(rest)) : share;
  const budget = idle && normal ? (rest: number) => idle() ? 20 : normal(rest) : normal;
  // A row off the board is a join only where City loads such rows; a row's own join to its parent always is.
  const joinsTo = (id: Board, other: Board) => !(id === 'south-band' && !options?.southRows && isSouthRow(other)) && !(!isEastRow(id) && !options?.eastRows && isEastRow(other));
  const buildJoins = (id: Board) => joins(id).filter((_, i) => joinsTo(id, neighbors[id][i]));
  // This section's own sliced steps: its study, its area build and its mount (core/slice.ts).
  const own = { ms: 0 };
  // One watch for the section's files: a byte of any of them counts as progress for all.
  const watch = new ReadWatch(signal);
  // East S1 also draws the viaduct with the strip off. Load its mesh only with that row.
  const [patches, viaduct] = await Promise.all([
    Promise.all(ids.map(id => readPatch(id, quality, signal, watch, budget, options?.dataRoot, options?.brookwood, options?.turn, own))),
    direction === 'east-s1' ? import('../terrain/i85-viaduct') : undefined,
    // Neighbourhood outlines, for the rollout's Ansley Park rules (failures leave them off, a stalled read included).
    Promise.resolve().then(() => loadPlaces((options?.dataRoot ?? '/data') + '/ga/neighborhoods.json')).catch(() => undefined),
  ]);
  let surfaces;
  try {
    if (budget && patches.some(p => p.trail)) await nextFrame();
    signal.throwIfAborted();
    if (options?.turn) { await options.turn(); signal.throwIfAborted(); }
    // ?worker=1: every patch's ground surface is built in a Worker, in parallel, before the
    // synchronous area build, which then adopts it. Same triangles (terrain/surface.test.ts).
    surfaces = surfaceWorker() ? await Promise.all(patches.map(({ id, grid, slots }) => prebuildSurface(grid, quality,
      terrainOpenings(grid, { extraSlots: slots, underpass: id === 'midtown-south' ? northAvenue : undefined, openings: id === 'brookwood-station' ? northLinePortalSlots(grid) : id === 'south-band' ? capitolTunnelSlots() : undefined }),
      buildJoins(id), quality === 'low' && GroundSurface.farLow ? FAR_GROUND_ERROR_M : undefined, FAR_GROUND_SETTLED))) : undefined;
    signal.throwIfAborted();
  } catch (error) {
    for (const { trail, ramp } of patches) { trail?.dispose(); ramp?.dispose(); }
    throw error;
  }
  // Hand each prebuilt surface over once and drop it here: the area's closures keep this scope
  // alive, and a deck carve replaces the near arrays, which must not stay reachable (+13 MB on
  // low, all typed-array stores, in a heap snapshot diff).
  const takeSurface = (i: number) => { const s = surfaces?.[i]; if (surfaces) surfaces[i] = undefined as never; return s; };
  const added = new Map<Board, TrafficArea>();
  // One build, two drivers: a few ms per frame, or straight through under ?slice=0 and in Node.
  function* buildPatches(): Build<Map<Board, TrafficArea>> {
  try {
    for (const [patchIndex, { id, grid, context, ramp, trail, slots, baked, patchBytes }] of patches.entries()) {
      if (!context.terrainTransport?.rail.length && Object.hasOwn(railRows, id)) {
        const rail = northLineRail(id, brookwoodCorridorRail(railRows[id as keyof typeof railRows] as TransportRun[], grid));
        context.terrainTransport = { version: 1, roads: context.terrainTransport?.roads ?? [], rail };
      }
      const groundRuns = groundRowTracks(id, context.rowRail);
      const boulevard = id === 'east-s9' || id === 'east-s10';
      const zero = grid.manifest.vertical.sceneZeroNavd88M;
      const railFormation = boulevard ? (way: string, x: number, z: number, ground: number) =>
        boulevardFormation(way, x, z, ground, zero) : undefined;
      const rowTracks: RowTrackIndex | undefined = groundRuns.length ? new Map() : undefined;
      if (rowTracks && context.terrainTransport) {
        context.terrainTransport.rail = modelledLegacyRail(context.terrainTransport.rail, groundRuns);
      }
      const contextWithDecks = id === 'north-band' ? northConnectorTransport(context) :
        id === 'south-band' ? southConnectorTransport(context) :
        id === 'brookwood-south' || id === 'midtown-upper' ? seventeenthAccess(auburnTransport(context)) : auburnTransport(context);
      const freeway = id in rowBounds ? northFreeway(midtownConnectorDecks(contextWithDecks)) : contextWithDecks;
      const mapped = id === "r16" ? eastHighwayApproaches(freeway) : viaduct ? viaduct.i85Viaduct(freeway) : freeway;
      // A row standing free of its parent has no mounted half to match: its buildings keep their own floors against the parent's white.
      // Every board it joins that is in: S7 matches the north band and Midtown south.
      const joined = (isWhiteRow(id) ? neighbors[id] : []).reduce((own, other) => {
        const host = mounted.get(other) as TrafficArea | undefined;
        return host ? seamBuildings(own, host) : own;
      }, mapped);
      // Fit before separating the scenery. Accessories and movers also
      // read the row outside the terrain builder.
      const atlantic = buildAtlantic?.(joined, grid.manifest);
      const city = __ATLANTIC_DECK__ && atlantic ? { ...joined, buildings: atlantic.city.buildings } : joined;
      const canopy = id in rowBounds ? withoutLandBridgeTrees(context) : context;
      const edgeRow = (id === 'r16' || id === 'brookwood-station') ? id : undefined;
      const rowSeams = options?.rowSeams !== false;
      const joinedBuildings = rowSeams ? rowSeamBuildings(id, city.buildings) : city.buildings;
      const rowBuildings = id === 'r16' ? shepherdCampusMassing(piedmontCampusMassing(joinedBuildings)) : joinedBuildings;
      let scenery = edgeRow ? {...city, buildings: rowBuildings.filter(b => !sharedIds.has(b.id))}
        : id === 'east-s5' ? { ...city, buildings: parkTavernBuildings(joinedBuildings) }
        : id === 'east-s6' ? grocerySite(city)
        : id === 'east-s7' ? { ...city, buildings: wardOfficeMasses(factoryBuildings(breweryBuildings(city.buildings))) }
        : id === 'east-s8' ? { ...city, buildings: inmanBuildings(joinedBuildings) }
        : id === 'east-s9' ? { ...city, buildings: [...joinedBuildings.map(districtBuilding), krogTunnel] }
        : joinedBuildings === city.buildings ? city : { ...city, buildings: joinedBuildings };
      const skatepark = id === 'east-s8' && quality === 'high';
      const terrainY = (x: number, z: number) => {
        const h = grid.sample(x, z);
        return h === null ? null : h - grid.manifest.vertical.sceneZeroNavd88M;
      };
      const patio = id === 'east-s6' && quality === 'high' ? officePatio(city, terrainY) : undefined;
      if (patio && patio.office.floorY === undefined) {
        // The plaza fills the low point on the north office wall. Preserve the
        // tower and roof datum from the mapped footprint before grading it.
        const floorY = foundation(patio.office.rings, terrainY, grid.manifest.stepM/2);
        if (floorY !== null) scenery = { ...scenery, buildings: scenery.buildings.map(b =>
          b.id === patio.office.id ? { ...b, floorY } : b) };
      }
      const trackJoins = rowSeams && boulevard ? (run: Pick<RowRailRun, 'id' | 'pts'>) =>
        hulseyTrackJoins(id, run, (x, z) => {
          const y = terrainY(x, z);
          return y === null ? null : boulevardFormation(run.id, x, z, y, zero);
        }) : undefined;
      const cuts = siteCutYields(id, terrainY, grid.manifest.bounds, grid.manifest.stepM, city);
      const krogFinish = id === "east-s9" ? krogFinishes(quality === "high", terrainY) : undefined;
      const tavern = id === 'east-s5' ? parkTavernFinish(quality === 'high', terrainY) : undefined;
      let skirtCuts: GroundYield[] | undefined;
      const crowns = neighborhoodTrees(canopy, quality);
      const downtownPaint = id === 'south-band' ? mounted.get('downtown')?.groundPaint : undefined;
      const southPaint = downtownPaint && southSeamPaint(city, downtownPaint);
      const boardRoads = southPaint?.roads ?? (edgeRow ? joinedPaint(edgeRow, city) : boulevard ? boulevardPaint(city.roads) : undefined);
      const area = yield* buildDowntownTerrain(grid, scenery, patio ? [...crowns,...patio.trees] : crowns, {
        ...(__ATLANTIC_DECK__ && atlantic ? { atlantic } : {}),
        finishesOnGround: id === "east-s6" && quality === "high" ? drawn =>
          fordFactoryFinishes((x,z) => terrainY(x,z) ?? 0, patio, drawn) : undefined,
        finishFor: id === 'midtown-upper' ? gardenFinish(quality === 'high')
          : tavern ? b => {
            if (b.id === parkTavernId) return tavern;
            if (b.id === virginiaHillId) return virginiaHillFinish(quality === 'high', terrainY);
            if (b.id === woodysId) return woodysFinish(quality === 'high', terrainY);
            if (b.id === hendersonId) return hendersonFinish(quality === 'high', terrainY);
          }
          : id === 'east-s8' ? inmanFinish(quality === 'high', terrainY) : id === "east-s7" ? b => b.id === breweryId ? breweryFinish : factoryFinish(b.id) ?? wardOfficeFinish(b.id, quality === "high", grid) : id === "east-s9" ? b => hulseyBuilding(b.id) ?? krogFinish?.(b) : id === "east-s10" ? b => hulseyBuilding(b.id) : undefined,
        groundTrial: options?.groundTrial, boardRoads, boardGround: southPaint?.ground,
        // The S10 trail bridge is more than a kilometre away. Use the
        // existing skirt batch so the King Memorial seam adds no draw.
        boardDetails: id === 'east-s10'
          ? (mesh, ground) => {
            drawBoulevard(mesh, zero);
            drawHulseyGuideway(mesh, id, city, zero, ground, quality === 'high', rowSeams);
            if (rowTracks) skirtCuts = runSync(drawRowRailGround(mesh, groundRuns, ground, quality === 'high',
              rowTracks, city.bounds, trackJoins, railFormation));
          }
          : undefined,
        quality, simpleLeafClumps: context.treeLowCount !== undefined,
        bottomY: mounted.get('downtown')!.bottomY, join: buildJoins(id),
        separateBuilding: id === 'brookwood-station' ? 'osm:way:265350477' : id === 'north-band' ? options?.northBuilding : undefined,
        lights: id in rowBounds ? midtownLights : eastTrailLights(city, skatepark ? skateparkLights(city)?.pools : undefined),
        spill: id === 'east-s5' ? parkTavernPools : undefined,
        underpass: id === 'midtown-south' ? northAvenue : undefined,
        openings: id === 'brookwood-station' ? northLinePortalSlots(grid) : id === 'south-band' ? capitolTunnelSlots() : undefined,
        extraSlots: slots,
        // Bank breaklines (road kit, Sam's F2): carved before streets drape, so they follow the bank.
        // The cut sites (road kit 4): their yields, and the pipeline's patch of them (ground-patch.ts).
        yields: id === 'east-s6' && quality === 'high' ? [...cuts, ...(patio?.cuts ?? []), ...groceryRampCut(city.buildings)]
          : id === 'east-s7' && city.buildings.some(b => b.id === breweryId) ? [...cuts, breweryPorch]
          : skatepark ? [...cuts, ...skateparkGrades(city, terrainY)] : id === "east-s9" ? [...cuts, krogPorchCut]
          : id === 'east-s10' ? [...cuts, boulevardFloor(zero)] : cuts,
        patch: patchBytes ? decodePatch(patchBytes, cuts) : null,
        // The tree rollout on canopy-map rows: planned from the row's full crown list.
        rollout: canopy.treeLowCount !== undefined ? { row: id, lowCount: canopy.treeLowCount, allCrowns: canopy.trees, inAnsley } : undefined,
        surface: takeSurface(patchIndex),
        bake: (rec => rec ? { record: rec } : baked ? { replay: new BakeReplay(baked) } : undefined)(options?.record?.(id)),
        // Trees join the City-wide batch only when the whole section mounts.
        deferTrees: true,
        // Sliced: dress the trees for today now, not in one pass when the section mounts.
        dayOfYear: budget ? sliceInput.dayOfYear : undefined,
      });
      if (quality === 'low') cullRowBatches(area.board, area.scenery);
      // One mesh and draw for the flags, the tee markers and the Ansley clubhouse's pool, drive, bed and flagpole.
      const clubhouseGrounds = id === 'brookwood-station' && city.buildings.some(b => b.id === ansleyClubhouseId);
      const flags = golfFlags(city.points?.golfFlags, area.terrainAt, b => {
        addTeeMarkers(b, city.points?.golfMarkers, area.terrainAt);
        if (clubhouseGrounds) ansleyClubGround(area.groundAt, b);
      });
      if (flags) area.board.add(flags);
      const transports: ReturnType<typeof createSurfaceTransport>[] = [];
      const data = city.terrainTransport!;
      const hospitalLink = id === 'r16' ? piedmontNorthLink(rowBuildings, data.roads, area.groundAt) : null;
      let yardStock: ReturnType<typeof hulseyStock> | undefined;
      try {
        const stationRoad = id === 'brookwood-station' && city.roads.find(road => road.id === 'osm:way:38978515');
        const separate = stationRoad ? data.roads.filter(run => run.pts === stationRoad.pts) : [];
        const base = separate.length || hospitalLink
          ? { ...city, terrainTransport: { ...data, roads: data.roads.filter(run => !separate.includes(run) && run !== hospitalLink?.run) } }
          : city;
        const railCuts: GroundYield[] = skirtCuts ?? [];
        const bridges = city.rowRail?.filter(run => run.kind === 'bridge') ?? [];
        const civic = id === 'north-band' && bridges.some(run => run.id === 'osm:way:702089816');
        // These west-side corridors sit outside the old street batches. The
        // board skirt already spans them, so they leave street culling intact.
        const skirtGround = id === 'north-band' || id === 'midtown-south' || id === 'south-band';
        if (skirtGround && rowTracks) {
          const mesh = new Builder();
          railCuts.push(...(yield* drawRowRailGround(mesh, groundRuns, area.groundAt, quality === 'high', rowTracks, city.bounds)));
          addSkirtDetails(area.board, mesh);
        }
        const streetGround = !skirtGround && id !== 'east-s10' ? rowTracks : undefined;
        function* rowRailExtra(mesh: Parameters<StructureExtra>[0]) {
          if (streetGround) {
            railCuts.push(...(yield* drawRowRailGround(mesh, groundRuns, area.groundAt, quality === 'high',
              streetGround, city.bounds, trackJoins, railFormation)));
          }
          if (id === 'east-s9') {
            drawHulseyFurniture(mesh, area.groundAt, quality === 'high');
            railCuts.push(...drawHulseyGuideway(mesh, id, city, grid.manifest.vertical.sceneZeroNavd88M, area.groundAt, quality === 'high', rowSeams));
          }
          if (id === 'east-s5') drawHendersonEquipment(mesh, area.groundAt, quality === 'high');
          if (civic) civicStation(mesh, zero, area.groundAt);
          if (bridges.length) {
            const clearPier = bridges.some(run => run.deckNavd88M) ? pierObstacles(city.roads, inConnectorLanes, data.rail) : undefined;
            railCuts.push(...drawRowRailBridges(mesh, bridges, area.groundAt, city.bounds, {
              zero: grid.manifest.vertical.sceneZeroNavd88M, high: quality === 'high', approaches: rowTracks, clearPier,
            }));
          }
        }
        const extra: StructureExtra | undefined = skatepark ? mesh => drawSkatepark(mesh, city, area.groundAt, area.terrainTriangles)
          : id === 'east-s7' && quality === 'high' ? mesh => drawNorthParkEntrance(mesh, area.groundAt)
          : id === 'east-s4' && quality === 'high' ? mesh => drawSmallDogParkFence(mesh, area.terrainAt)
          : id === 'east-s5' || id === 'east-s9' || bridges.length || streetGround ? rowRailExtra
          : undefined;
        const decks = yield* buildSurfaceTransport(base, grid, area.groundAt, undefined, extra);
        decks.cutting.push(...railCuts);
        if (id === 'r16') decks.cutting.push(...eastLandingYields(eastLandingTriangles(city)));
        transports.push(decks);
        yield* area.carveSteps(trail ? [...decks.cutting, ...trail.yields] : decks.cutting);
        area.group.add(decks.group);
        if (id === "east-s9") {
          yardStock = hulseyStock(area.groundAt, quality === "high", rowTracks);
          if (yardStock) area.group.add(yardStock.group);
        }
        if (hospitalLink) area.group.add(hospitalLink.mesh);
        yield 'decks';
        if (stationRoad && separate.length) {
          const stationDeck = yield* buildSurfaceTransport({ ...city, roads: [stationRoad], terrainTransport: { version: 1, roads: separate, rail: [] } }, grid, area.groundAt);
          transports.push(stationDeck);
          stationDeck.group.name = stationRoad.id!;
          area.group.add(stationDeck.group);
        }
        // Only the Station has a second deck. A closure here would retain the whole row.
        const deckHeight = transports[1] ? pairedDecks(decks.deckAt, transports[1].deckAt) : decks.deckAt;
        const nbWays = new Set([28038801, 1416312985, 484857197, 369529900]);
        const nbRuns = id === 'r16' || id === 'brookwood-station' ? data.roads.filter(run => {
          const axis = run.sourceAxis ?? run.pts;
          return axis.length > 1 && run.cls === 'motorway' && nbWays.has(matchRibbon(axis[0],axis[1],false)?.id ?? -1);
        }) : [];
        const northTread = (x:number,z:number) => {
          for (const run of nbRuns) {
            const y = deckHeight(x,z,run);
            if (y !== null) return y;
          }
          return null;
        };
        // The covered Connector's mouths under Capitol Gateway (the tubes' slots are cut above).
        const tunnel = id === 'south-band' ? capitolTunnel(area.terrainAt) : undefined;
        if (tunnel) area.group.add(tunnel.group);
        const piers = id in rowBounds ? midtownConnectorPiers(city, area.groundAt, deckHeight) : undefined;
        if (piers) area.group.add(piers.mesh);
        if (ramp) area.group.add(ramp.surface, ramp.lining);
        if (trail) area.group.add(trail.mountTread(area.terrainAt), trail.lining);
        const stockRoadHeight = cityRoadHeight(city, area.groundAt, deckHeight);
        if (ramp) for (const road of city.roads) {
          if (road.cls === 'motorway' && road.sub === 'link') ramp.register(road.pts);
        }
        const roadHeight = ramp ? withRamp(stockRoadHeight, ramp.roadHeight) : stockRoadHeight;
        yield 'piers and road heights';
        const lights = civic ? civicLights(zero) : undefined;
        if (lights) area.group.add(lights.lamps);
        const regal = id === 'brookwood-south' ? createRegalSign(city.buildings, zero, quality) : null;
        if (regal) area.group.add(regal.group);
        added.set(id, {
          ...area, stationWindows: lights?.lamps, northTread, railTracks: rowTracks, orbitGround: id === "east-s9" ? krogRoadFloor : ramp?.originalHeight, deckAt: deckHeight,
          setNight(factor: number) { area.setNight(factor); decks.setNight?.(factor); tunnel?.setNight(factor); lights?.setNight(factor); regal?.setNight(factor); },
          connectorBoard: { city, roadHeight: boulevard ? (x, z, road) =>
            boulevardRoad(road) ? area.terrainAt(x, z) : roadHeight(x, z, road)
            : id !== 'midtown-south' ? roadHeight : (x, z, road) => {
            if (road.name === northAvenue.roadName) {
              const [s, t] = northAvenue.local(x, z);
              if (s >= northAvenue.start && s <= northAvenue.end && Math.abs(t) <= northAvenue.halfWidth)
                return underpassFloor(northAvenue, s, t, area.terrainAt, grid.manifest.vertical.sceneZeroNavd88M);
            }
            return roadHeight(x, z, road);
          } },
          dispose() {
            for (const detail of [flags, lights?.lamps]) {
              detail?.geometry.dispose();
              detail?.material.dispose();
            }
            yardStock?.dispose();
            hospitalLink?.dispose();
            regal?.dispose();
            for (const t of transports) t.dispose();
            tunnel?.dispose();
            piers?.mesh.geometry.dispose();
            (piers?.mesh.material as { dispose(): void } | undefined)?.dispose();
            trail?.dispose();
            ramp?.dispose();
            area.dispose();
            area.terrainTriangles.retireForSampling();
          },
        });
      } catch (error) { yardStock?.dispose(); hospitalLink?.dispose(); for (const t of transports) t.dispose(); area.dispose(); throw error; }
      // R16 preparation needs its completed northMount rails.
      const own = id === 'r16' ? undefined : options?.prepare?.(id, added.get(id)!);
      if (own) yield* own;
    }
    return added;
  } catch (error) {
    for (const area of added.values()) area.dispose();
    throw error;
  }
  }
  // A sliced build that is abandoned still runs to completion in the background and is then
  // disposed: nothing half-built is registered or left behind (the area is not in the scene).
  if (direction === 'r16') performance.mark('r16:build-start');
  const workBefore = sliceStats.totalMs;
  const built = budget ? await runBudgeted(buildPatches(), { breakFrame: options?.groundTrial?.pause, budgetMs: budget, nextFrame: next, stats: sliceStats, work: own }) : runSync(buildPatches());
  if (budget) sectionWorkMs[direction] = Math.round(sliceStats.totalMs - workBefore);
  // A replayed bake that the mount left stale (fewer carves than baked) builds its ground now.
  for (const area of built.values()) area.groundSurface.endBake();
  const north = built.get('r16');
  try {
    // Before anything joins or cuts a neighbour, so a wait here never shows a half-made seam.
    const ready = options?.ready?.(built);
    if (ready) await ready;
    signal.throwIfAborted();
    if (north) {
      if (!station || mounted.get('brookwood-station') !== station) throw Error('R16 lost the Station');
      // R16's mount work also cuts the Station, so the seam is proved first.
      verifyAddition(mounted, built);
      const mount = mountNorthRowSteps(north, station, quality);
      north.northMount = budget ? await runBudgeted(mount, { budgetMs: budget, stats: sliceStats, work: own }) : runSync(mount);
      signal.throwIfAborted();
      const pending = options?.prepare?.('r16', north);
      // Only local path data is pending here. Never resume on a torn-down Station.
      function* checked(build: Build<void>): Build<void> {
        for (const label of build) {
          yield label;
          signal.throwIfAborted();
        }
      }
      const extension = pending && checked(pending);
      if (extension) {
        if (budget) await runBudgeted(extension, {
          budgetMs: budget, stats: sliceStats, work: own,
          breakFrame: label => label === 'north extension track',
        });
        else runSync(extension);
        signal.throwIfAborted();
      }
      // Those steps added structures to the row; the Station on screen is unchanged until commit.
      const spans = options?.ready?.(built);
      if (spans) await spans;
      signal.throwIfAborted();
      if (mounted.get('brookwood-station') !== station) throw Error('R16 lost the Station');
    }
    options?.validate?.();
    connect(mounted, built);
  } catch (error) {
    // Aborted, or a seam failed validation: nothing of this section survives.
    north?.northMount?.disposeBuildings();
    for (const area of built.values()) area.dispose();
    throw error;
  }
  north?.northMount?.commit();
  if (budget) sectionOwnWorkMs[direction] = Math.round(own.ms);
  for (const area of built.values()) area.commitTrees();
  if (direction === 'r16') performance.mark('r16:built');
  return built;
}
