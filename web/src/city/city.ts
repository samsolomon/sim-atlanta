import { FollowHold } from './follow-hold';
import { cullRowBatches } from '../square-board/brookwood-cull';
import { warmPaperPasses } from './tiles/paper-warm';
import { loadingGround } from './tiles/loading-ground';
import { brookwoodPreset, insideR16, StripOpening } from './tiles/opening';
import { StripCamera, type StripHost } from './strip-camera';
declare const __CITY_STRIP__: boolean;
declare const __CITY_STRIP_PIN__: import('./tiles/runtime').Pin;
declare const __CITY_STRIP_MASK__: import('./tiles/packets').Box;
declare const __CITY_STRIP_TEST__: boolean;
import type { CityTrainSupplement } from '../core/trains';
import type { Terminal, TurnbackReader } from '../sched/turnback';
import { LINDBERGH } from '../sched/lindbergh-terminal';
import type { MedianDeckAt } from '../terrain/freeway-median';
import { TerminalRoute } from './terminal-route';
import { grantFormation } from './grant-street';
import { dusting } from '../materials/dusting';
import { dormancy, dormancyAt } from '../landscape/dormancy';
import { hazeSky, sceneryDay, seasonChoice, summerHaze } from '../landscape/season';
import { createSeasonFade } from './season-fade';
import { railApproachYields } from '../terrain/rail-structures';
import { CUT_SITES, siteCutYields } from '../terrain/bank-breaklines';
import { decodePatch, readGroundPatch } from '../terrain/ground-patch';
import { createPierMesh } from '../terrain/piers';
import { capitolTunnelGround, capitolTunnelSlots } from '../terrain/capitol-tunnel';
import { clipAtWalls, cutGround, deckCutWalls, joinWalls, lostDeck, lostDeckApplies, lostDeckGround, lostDeckNodeSet, lostDeckWalls, nearDecks } from '../terrain/lost-deck';
import { joinGroundMaps } from './north-seam-texture';
import { eastRowNormals, healEastSeam } from './east-seam';
/** Ground map rows (about 0.49 m each) blended each side of a south row's seam: about 8 m. */
const SOUTH_SEAM_BLEND_PX = 16;
/** The longest an unmount's traffic rebuild waits for the camera to be still. */
const TRAFFIC_WAIT_MS = 15_000;
import { rowJoinNormals } from './north-seam-ground';
import { mountStationFragments } from './north-seam-neighborhood';
import type { TrafficArea as SeamArea } from '../square-board/sections';
import { nsRunningTracks } from './tiles/buckhead-ns-line';
import { northFreightMain } from './norcross-north-study';
/**
 * City: downtown Atlanta as a model-railway diorama, in the same style as the East Portal
 * vignette (ink lines, colour grade, tilt-shift) and built by the same engine (`vignette/world`).
 * Loaded on demand from the main app, so the Map never pays for Three.js.
 *
 * Downtown terrain, transport and train geometry share one vertical reference. Older scene
 * bakes use the flat board. Quality is selected once when the view opens.
 */
import * as THREE from 'three';
import { ORBIT_MIN, minOrbitDistance } from './dev-camera';
import { takeHouseLodChange, watchHouseContext } from './house-lod';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { guardBloom } from './bloom-guard';
import type { Atmosphere } from '../core/atmosphere';
import { parseCityCamera, type GroundCamera } from '../core/camera';
import type { RoutesFile, TrainState } from '../model/types';
import { makeProjector, type SceneManifest } from '../core/scene-data';
import { northExtensionRequests, prepareNorthLine, type createNorthLine } from './midtown-marta-rail';
import { drawnAt } from './drawn-at';
import { FOLLOW_CAMERA, inNorthBore, keptCar, leadFirst, liveSource, needsHandoff, trainHidden, type Fix, type Followed, type VehicleFollow } from './vehicle-follow';
import { alignment } from '../vignette/alignment';
import { Line, pointInRing } from '../vignette/geom';
import { gradeShader } from '../vignette/grade';
import { applyCloud } from './cloud-veil';
import { applySkyLook, gradeLift } from './sky-look';
import { installShadowEdgeFade, LOW_REACH_M, NEAR_REACH_M, stepShadowBox } from './shadow-box';
import { checkFrozen, freezeSelf, freezeStatic } from './freeze';
import { hideEmptyMeshes } from './empty-draws';
import { alignOrbit, ManualHeight } from './manual-orbit';
import { frameFraction } from './camera-damping';
import { bindDirectDrag } from './direct-drag';
import { CityGlass } from './glass';
import { canvasGlassAllowed, GLASS_STRIDE, glassSource, setCanvasGlass } from '../ui/glass';
import { FoliageMaskPass, inkShader } from '../vignette/ink';
import { foldShadowClipPrograms } from './shadow-clip';
import { local } from '../vignette/time';
import { setGardenLightsDate } from './garden-lights';
import { holiday, setHoliday } from './holiday-lights';
import type { TrafficData } from '../vignette/traffic';
import { tiltShiftShader } from '../vignette/tiltshift';
import { Rain } from '../vignette/weather';
import { gateSunShadows } from './sun-shadow-gate';
import { createLightning } from './lightning';
import { Bolt } from './lightning-bolt';
import { PAL, World, turnerGarageId, type Alignment, type VData } from '../vignette/world';
import { GroundGrid, type GroundManifest } from '../terrain/grid';
import type { TriangleSource } from '../terrain/drape';
import { GroundSurface, type BuiltSurface } from '../terrain/surface';
import { prebuildSurface } from '../terrain/surface-prebuild';
import { checkedTransport, fetchDowntownBake, transportPrint, type DowntownBake } from './downtown-bake';
import { civicApproach, civicTrainEdge } from './civic-center';
import downtownBakeCode from './downtown-bake-code';
import { inConnectorLanes } from '../terrain/connector-paint';
import { buildDowntownTerrain, createDowntownTerrain, foundation, FAR_GROUND_ERROR_M, takeGroundLodChange, type FarForm } from '../terrain/model';
import { takeFarChange, updateFarForms } from '../terrain/far-form';
import { underpassDrive } from './underpass-drive';
import { buildSurfaceTransport, createSurfaceTransport, type BakedTransport } from '../terrain/transport';
import { applyRampDecks } from '../terrain/ramp-decks';
import { applyLids } from '../terrain/lids';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { terrainAlignment, terrainOpenings } from './terrain-rail';
import { boardPoint, eastBounds, eastJoin, nearEast, nearNorth, northBounds, northSouthJoin, northWestJoin } from './board-footprint';
import { prepareEastCut } from './east-cut';
import { cutStreetGrade, setBackParking } from './east-cut-streets';
import { cutFloor, cutOpenings, maskCut } from './east-cut-ground';
import { buildingCover, coveredPlans, coveredRuns, coveredSlots, coveredSpanData, drawCoveredSpans, fitRecesses, mouthHeight, nearNsMouth, portalApronYields, withCoveredRail } from './covered-span';
import { ConnectorTraffic, type ConnectorBoard } from './connector-traffic';
import { StreetFigures } from './street-figures';
import { PARK_BOARDS, ParkPeople, parkRouteSteps, type ParkRoute } from './park-people';
import { cityTravellers, type BakedWalkway, type Traveller } from './walkways';
import { ArterialTraffic } from './arterial-traffic';
import { fleetSteps, type RoadTraffic } from './road-traffic';
import midtownRowBounds from '../../../pipeline/prototypes/square-board/midtown-rows.json';
import { loadArterials } from './arterials';
import { cityRoadHeight } from './road-height';
import { buildStreetcarTrack, poleBlocked, roadSurface, streetcarLines, withoutTram } from './streetcar';
import { createStreetcarCars, streetcarCovers } from './streetcar-cars';
import { streetcarTraffic } from './streetcar-traffic';
import { buildStreetcarStops, platformFootprints, platformSites, streetcarStops } from './streetcar-stops';
import { orbitNear } from './depth-range';
import { CityFreight, FREIGHT_ID } from './freight';
import { freightNight } from './freight-batches';
import { HeadlightPools } from './headlight-pools';
import { CityBuses, busRuns } from './buses';
import type { BusState } from '../model/types';
import { CityTrains } from './trains';
import { CAR_LENGTH } from '../vignette/cq400';
import { CityGhosts, GHOST, platformLevel, pushCarEnds } from './ghosts';
import { stationBerths, type StationLevel } from './ghost-stations';
import { northGhostAlignment, placeholderGround } from './north-ghost';
import undergroundStations from './fixtures/underground-stations.json';
import { xrayTarget } from './xray';
import { MODE_COLOR } from '../map/layers';
import { registerStationLine, stationTrack, type StationTrack } from './station-track';
import { createGeorgiaState } from './station';
import { georgiaStateScene } from './georgia-state-geometry';
import { createFloyd } from './floyd';
import { createGeorgiaPower } from './georgia-power';
import { createPeachtreeTowers } from './peachtree-towers';
import { createGeorgiaPacific } from './georgia-pacific';
import { createFootballHall } from './football-hall';
import { createMuseumTower } from './museum-tower';
import { createCourtlandGrand } from './courtland-grand';
import { createOneParkTower } from './one-park-tower';
import { createParkPlaceTower } from './park-place-tower';
import { createTDeck } from './t-deck';
import { createHardRock } from './hard-rock';
import { createTheLandmark } from './the-landmark';
import { createInternationalGarage } from './international-garage';
import { createLandmarkDeck } from './landmark-deck';
import { createFairliePoplar } from './fairlie-poplar';
import { createFiftyFiveParkPlace } from './55-park-place';
import { createFultonBank } from './55-marietta';
import { createDavisons } from './davisons';
import { createRitzCarlton } from './ritz-carlton-atlanta';
import { createSouthernBell } from './southern-bell';
import { createRhodesHaverty } from './rhodes-haverty';
import { createEmpireBuilding } from './empire-building';
import { createCommerceBuilding } from './commerce-building';
import { createHundredEdgewood } from './100-edgewood';
import { createMetropolitan } from './metropolitan';
import { createMariettaBackdrop } from './marietta-backdrop';
import { createOne12Courtland } from './one12-courtland';
import { createCitizensTrust } from './citizens-trust';
import { createFultonGovernmentCenter } from './fulton-government-center';
import { createPeachtreeInternationalDeck } from './peachtree-international-deck';
import { createGeorgiaAquarium } from './georgia-aquarium';
import { createWorldOfCocaCola } from './world-of-coca-cola';
import { createWilliams250 } from './250-williams';
import { createFultonCourthouse } from './fulton-courthouse';
import { createPeachtreeOffices } from './peachtree-offices';
import { createWilliamOliver } from './william-oliver';
import { createOmniAtlanta } from './omni-atlanta';
import { createFivePointsPlaza } from './five-points-plaza';
import { createTwoPeachtree } from './two-peachtree';
import { createHealey } from './healey';
import { createFlatiron } from './flatiron';
import { createCentralLibrary } from './central-library';
import { createPeachtreeCenter } from './peachtree-center';
import { createHubPeachtreeCenter } from './hub-peachtree-center';
import { createPeachtree191 } from './peachtree-191';
import { createHyattRegency } from './hyatt-regency';
import { createAltitudeApartments } from './altitude-apartments';
import { createAmericanHotel } from './american-hotel';
import { createThirtyAllen } from './thirty-allen';
import { createWdGrantBuilding } from './wd-grant-building';
import { createEllisHotel } from './ellis-hotel';
import { createHiltonAtlanta } from './hilton-atlanta';
import { createMarriottMarquis } from './marriott-marquis';
import { createMarquisOne, createMarquisTwo } from './marquis-offices';
import { createCapitalCityClub } from './capital-city-club';
import { create260PeachtreeParking } from './peachtree-260-parking';
import { createMedicalArts } from './medical-arts';
import { createJwMarriott } from './jw-marriott-downtown';
import { createTwelveCentennial } from './twelve-centennial';
import { createTruistPlaza } from './truist-plaza';
import { createWestin } from './westin';
import { createCoreyTower } from './corey';
import { createRussellBuilding } from './russell-building';
import { createCentennialTower } from './centennial-tower';
import { createSkyView } from './skyview-atlanta';
import { createStadium } from './stadium';
import { createCapitol } from './capitol';
import { createAtlantaCityHall } from './atlanta-city-hall';
import { createAmericasMart } from './americasmart';
import { createHurtBuilding } from './hurt-building';
import { createHurtPlazaGarage } from './hurt-plaza-garage';
import { createAymDeck } from './aym-deck';
import { createTheMitchell } from './the-mitchell';
import { createRenaissanceLofts } from './renaissance-lofts';
import { createBarclayHotel } from './barclay-hotel';
import { createAllenPlaza55 } from './allen-plaza-55';
import { createOneParkPlace, createTenParkPlace } from './park-place';
import { createGeorgeMuse } from './george-muse';
import { createTheCenter } from './the-center';
import { createSamNunn } from './sam-nunn';
import { createImperialHotel } from './imperial-hotel';
import { createCandler } from './candler';
import { createEquitable } from './equitable';
import { createOlympia } from './olympia-building';
import { setRegalClock } from './regal-sign';
import { createGrady } from './grady';
import { createStateFarmArena } from './state-farm-arena';
import { createCongressCenter } from './congress-center';
import { gulchMast, underSouthRamp, underSouthWalk } from '../terrain/gulch-arms';
import { onSlab, roadOnSlab, slab, slabApplies, slabAt } from '../terrain/slab';
import { mapGestures } from './map-gestures';
import { createWhiteModel } from './white-model';
import type { Placeholder } from './placeholder';
/** Ink strength while City is a white model (as in colour; dev: ?whiteink= to tune). */
/** View depth (m) past which ink is fully faded (keep in step with vignette/ink.ts), plus a margin. */
const INK_FADE_END_M = 4300;
/** Summer haze: the warm it takes the distance and the sun to. */
const EXPOSURE = 1.05, FLASH_SKY = new THREE.Color('#dfe6ff');
const HAZE_WARM = new THREE.Color('#e9dcbb'), HAZE_SUN = new THREE.Color('#ffd9a0');
/** OrbitControls' default damping, and City's glide-to step, as fractions per 60 Hz frame. */
const DAMPING_PER_60HZ_FRAME = 0.05;
const GLIDE_PER_60HZ_FRAME = 0.12;
const WHITE_INK = (import.meta.env.DEV && Number(new URLSearchParams(location.search).get('whiteink'))) || 0.9;
import { listenForTap, pickGround, pickVehicle, type FreightPick, type VehicleSelection, type YardPick } from './pick';
import { Snow } from './snow';
import { weatherCentre } from '../vignette/weather-box';
import { boxedFromAfar, boxesFromObject, FAR_LANDMARKS, isWhiteFar, setWhiteFar } from './far-board';
import { paperWarmAllowanceMs, pickOpeningShot, shotDistance } from './opening-shots';
import { batchLandmarkBodies, batchLandmarks, buildLandmarkBatches, LANDMARK_LOD, landmarkBatchOff, landmarkBatchReport, type LandmarkEntry } from '../materials/landmark-batch';
import { surfaceDefaults } from '../materials';
import { geometryBytes, lowEastRows, StreamCity } from './stream/stream-city';
import { boardsFromSections } from './stream/boards';
import { eastRowsOn, streamMode } from './stream/mode';
import { breathe, cameraWatch, deferIdle, frameOrTimeout, nextFrame as nextPaint, releaseCamera, runBudgeted, runInTasks, runSync, SHARE, sliceBudget, sliceInput, sliceStats, type Build } from '../core/slice';
import { LatestBuild } from './traffic-rejoin';
import { distToLine } from './line-distance';
import { perf, perfEnabled, perfOverrides, type PerfCategory } from '../core/perf';
import { shadowStepM } from './shadow-step';
import { createPrewarmer, type Prewarmer } from '../core/prewarm';
import { deviceFacts, deviceTier } from '../core/device-tier';
import { rolloutBatch } from '../trees/rollout-city';
import { takePrefetched } from '../core/prefetch';
import { glassFloorStrength, installGlassFloor } from '../vignette/glass-floor';

export type Quality = 'low' | 'high';

export interface CityView {
  readonly holidayActive: boolean;
  measuredGround: boolean;
  hasFreight: boolean;
  hasTraffic: boolean;
  hasPeople: boolean;
  bounds: VData['bounds'];
  /** Centre the view on scene metres (x east, z −north). */
  lookAt(x: number, z: number, camera?: (GroundCamera | { bearing: number; distanceM: number }) & { tilt?: number }): void;
  target(): { x: number; z: number };
  /** Where a link or lookAt is still headed while its area loads (the camera waits at the nearest
   * loaded edge), or null. A rebuild keeps this, not the clamped target. */
  prepareStrip?(): Promise<boolean>;
  pendingTarget(): { x: number; z: number } | null;
  /** True when scene metres (x, z) lie on a mounted area, or with `eventually`, anywhere on
   * the board once every area has mounted. */
  onBoard(x: number, z: number, eventually?: boolean): boolean;
  /** Load the area a vehicle stands in, without moving the camera. */
  seek(x: number, z: number): void;
  camera(): GroundCamera & { tilt: number };
  /** Orbit distance in metres, the last field of a `cam` link. */
  distance(): number;
  /** Pan by a screen offset in CSS pixels (keyboard movement). */
  pan(dxPx: number, dyPx: number): void;
  /** Turn the view by degrees (Q/E). */
  rotate(degrees: number): void;
  /** Zoom a step in (+1) or out (−1). */
  zoom(dir: 1 | -1): void;
  /** Sun, darkness and weather from the shared atmosphere; the date sets the season. */
  setAtmosphere(a: Atmosphere, now: Date): void;
  quality: Quality;
  /** Live buses drawn this frame; `occupies` lets illustrative traffic avoid them (call after the frame's bus update). */
  buses: Pick<CityBuses, 'occupies' | 'summary' | 'positions' | 'trackedPosition'>;
  /** Where City draws this train right now, for its card: a car out on the North Line open
   * cut (inferred track) or a Crescent berthed on the Brookwood model (inferred berth).
   * Recomputed on every call, so it follows the train into a tunnel or along a corridor. */
  drawnAt(trainId: string): { inferredTrack: boolean; inferredBerth: boolean };
  /** The passage a freight id is drawing now (it changes each slot), or null when none is drawn. */
  freightPassage(trainId: string): FreightPick | null;
  yardStock(id: string): YardPick | null | undefined;
  stats(): { roadVehicles: number; arterialCars: number; freightCars: number; surfaceCars: number; buses: number; fps: number; drawCalls: number; triangles: number; buildMs: number; stages: Record<string, number> };
  pause(): void;
  resume(): boolean;
  dispose(): void;
  /** Resolves when colour starts to show (at once without the white model). */
  revealed: Promise<void>;
  /** The host has placed the camera and set the atmosphere: start the white-model reveal, in
   * `mode` if it must change (the map's view fell off the board). */
  beginReveal(mode?: 'paper' | 'map' | 'fade'): void;
  /** Glide the view's centre to scene metres, keeping bearing, tilt and distance (A2c: a selection). */
  glide(x: number, z: number): void;
}

/** Phones, mobile GPUs and small-memory devices get the light tier (core/device-tier.ts);
 * `?q=low|high` overrides. */
export function pickQuality(): Quality {
  const q = new URLSearchParams(location.search).get('q');
  if (q === 'low' || q === 'high') return q;
  return deviceTier(deviceFacts()).tier;
}

const BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

// Before City compiles any lit material: the sun's shadow fades toward its box's edges.
installShadowEdgeFade();

export async function createCity(container: HTMLElement, rf: RoutesFile, quality = pickQuality(), options: {
  signal?: AbortSignal;
  openingCamera?: { x:number; z:number };
  preload?: AbortController;
  progress?: (label: string) => void;
  /** The area notice, and a retry for the failed areas it names when they can be retried. */
  areaNote?: (text: string | null, retry?: () => void) => void;
  /** Maps-style input (A2c, ?ui=next): drag pans, right/Ctrl-drag rotates, zoom to cursor, twist, two-finger tilt. */
  mapGestures?: boolean;
  /** Arrive as a white study model, then fade colour in (A2c step 9; see white-model.ts). */
  whiteModel?: false | 'paper' | 'map' | 'fade';
  trains: (supplement?: CityTrainSupplement) => TrainState[];
  terminalTurnbacks?: (terminal: Terminal) => TurnbackReader;
  trainById?: (id: string) => TrainState | undefined;
  /** Reserve illustrative Norcross slots against timetable trips only. */
  scheduledAmtrakAt?: (clockMs: number) => readonly TrainState[];
  /** Timetable-only historical samples for deterministic streetcar following. */
  scheduledStreetcarsAt?: (clockMs: number) => readonly TrainState[];
  /** Where the timetable stops trains along a path (for platform berthing). */
  stopDistances?: (pathId: string, stopId: string) => number[];
  clockMs: () => number;
  /** The clock is stopped, so the view is a still: no lightning. */
  clockPaused?: () => boolean;
  clockSpeed?: () => number;
  /** The clock is the real present (live vehicles may show). */
  clockLive?: () => boolean;
  /** The storm came from a live reading that has since aged out: no lightning from it. */
  stormExpired?: () => boolean;
  /** Current live bus fixes from the shared feed, or null off the real present (City shows none). */
  buses?: () => BusState[] | null;
  timetableBuses?: (ms: number, priority: string | undefined,
    visible: (lon: number, lat: number, prioritized: boolean) => boolean,
    geometry?: import('../sched/bay-windows').BayGeometry) => BusState[] | null;
  busObservationNow?: () => number;
  beforeFrame?: (timestamp: number) => void;
  follow?: VehicleFollow;
  select?: (hit: VehicleSelection | { kind: 'holiday'; note: string } | null) => void;
  /** The vehicle the card shows now, if any: City x-rays it where it is hidden (city/ghosts.ts). */
  selected?: () => VehicleSelection | null;
  /** The bake (`pnpm data:bake`, city/downtown-bake.node.ts): called with downtown's ground and streets
   * once they are built, before anything else uses them. It may throw to stop the build there. */
  /** The bake: record downtown's streets (instead of fetching a bake). */
  recordDowntownBake?: (bake: DowntownBake) => void;
  boardHook?: (board: { terrain: ReturnType<typeof createDowntownTerrain>; transport: ReturnType<typeof createSurfaceTransport>; roads: readonly TransportRun[]; travellers: Traveller[] }) => void;
}): Promise<CityView> {
  const DATA = `${BASE}/data`;
  const low = quality === 'low';
  const opening = options.openingCamera;
  // Shaded glass keeps a floor (vignette/glass-floor.ts): a Lambert source patch, so no new programs.
  installGlassFloor(glassFloorStrength(location.search, import.meta.env.DEV));
  // Library materials follow the quality tier; ?surfaces=off draws every landmark flat (A/B).
  surfaceDefaults.tier = quality;
  surfaceDefaults.enabled = new URLSearchParams(globalThis.location?.search ?? '').get('surfaces') !== 'off';
  async function asset(name: string) {
    const url = `${DATA}/scene/downtown/${name}`;
    // A City landing started these at boot (core/prefetch.ts); otherwise fetch now.
    const r = (await takePrefetched(url, options.signal)) ?? await fetch(url, { signal: options.signal });
    options.signal?.throwIfAborted();
    if (!r.ok) throw new Error(`City ${name} (${r.status})`);
    return r;
  }
  async function optionalJSON<T>(name: string): Promise<T | null> {
    try {
      return await (await asset(name)).json() as T;
    } catch {
      options.signal?.throwIfAborted();
      return null;
    }
  }
  // Downtown's baked streets (city/downtown-bake.ts), fetched while the rest loads and builds.
  let downtownBake: Promise<DowntownBake | null> | undefined = options.recordDowntownBake ? undefined : fetchDowntownBake(DATA, quality, options.signal);
  // vignette.json's text, kept only until the streets are built: the bake's print reads it.
  let vignetteText: string | undefined;
  const [vd, manifest, trees, trafficData, arterialData] = await Promise.all([
    asset('vignette.json').then(r => r.text()).then(text => { vignetteText = text; return JSON.parse(text) as TerrainCity; }),
    asset('scene.json').then(r => r.json() as Promise<SceneManifest>),
    asset('trees.json').then(r => r.json() as Promise<{ trees: [number, number, number, number][] }>),
    optionalJSON<Pick<TrafficData, 'hourly'>>('traffic.json'),
    optionalJSON<unknown>('arterials.json'),
  ]);
  perf.phase('city:data');
  // Downtown halves of the stacked Connector ramps take their measured spans too.
  applyRampDecks(vd);
  civicApproach(vd);
  // The downtown edge of the Capitol Gateway lid draws its streets on the lid.
  applyLids(vd);
  let grid: GroundGrid | undefined, groundBytes: ArrayBuffer | undefined, cutPatchBytes: Uint8Array | null = null;
  if (manifest.rail?.version === 1 && vd.terrainTransport?.version === 1) {
    try {
      const [spec, bytes, patchBytes] = await Promise.all([
        asset('ground.json').then(r => r.json() as Promise<GroundManifest>),
        asset('ground.i16').then(r => r.arrayBuffer()),
        // The Connector cut site's pipeline patch (road kit 4, ground-patch.ts); optional.
        CUT_SITES.downtown ? readGroundPatch(`${DATA}/scene/downtown`, quality, options.signal) : null,
      ]);
      cutPatchBytes = patchBytes;
      // Node builds use the module default or an explicit bake parity test setting.
      // Only a dev server can opt into the older raised-ground experiment.
      const deckQuery = new URLSearchParams(location.search);
      if (!options.boardHook) slab.on = deckQuery.get('slab') !== 'off';
      lostDeck.on = import.meta.env.DEV && !slab.on && deckQuery.get('deck') === 'on';
      if (lostDeck.on) lostDeck.on = lostDeckApplies(spec);
      groundBytes = lostDeckGround(spec, bytes);
      grid = new GroundGrid(spec, groundBytes);
      // No at-grade road drapes down one of its retaining walls.
      if (lostDeckApplies(spec)) {
        vd.roads = clipAtWalls(vd.roads);
        vd.terrainTransport!.roads = [...vd.terrainTransport!.roads.filter(r => r.kind !== 'ground'), ...clipAtWalls(vd.terrainTransport!.roads.filter(r => r.kind === 'ground'))];
      }
    } catch {
      options.signal?.throwIfAborted();
      // Older or partially refreshed caches can still render the legacy profiles.
      console.warn('City ground grid unavailable. Using the flat board.');
    }
  }
  const query = new URLSearchParams(location.search);
  /** `?worker=0`: build downtown's first ground surface on the main thread (A/B runs). */
  const surfaceWorkerOff = () => query.get('worker') === '0';
  // A/B for phone measurements: ?ground=old draws the near ground at every distance.
  GroundSurface.farLow = query.get('ground') !== 'old';
  const board = query.get('board');
  const joinedEast = board !== 'downtown' && query.get('east') === 'king-memorial';
  const rectangle = board === null && !joinedEast;
  const midtown = rectangle || board === 'midtown';
  const brookwoodStudy = midtown && query.get('site') === 'brookwood';
  let brookwood: ReturnType<typeof import('./brookwood').createBrookwood> | undefined;
  let preparedBrookwood: typeof brookwood;
  let railModule: Promise<typeof import('./brookwood') | undefined> | undefined;
  async function brookwoodGrid(spec: GroundManifest, bytes: ArrayBuffer) {
    // Prepare the station before either row is cut. Both rows retain the original
    // surface and generic structures if the chunk or the model is unavailable.
    railModule ??= import('./brookwood').then(async mod => {
      if (eastController.signal.aborted) return;
      const build = mod.createBrookwoodSteps(spec.vertical.sceneZeroNavd88M, !low, northFreightMain,
        __CITY_STRIP__ && bridge ? { tracks: nsRunningTracks(low), amtrakAt: options.scheduledAmtrakAt } : undefined), budget = sliceBudget();
      const built = budget ? await runBudgeted(build, { budgetMs: budget, stats: sliceStats }) : runSync(build);
      if (eastController.signal.aborted) { built.dispose(); return; }
      preparedBrookwood = built;
      return mod;
    }).catch(error => {
      console.warn('Brookwood station unavailable', error);
      return undefined;
    });
    const mod = await railModule;
    if (!mod) return new GroundGrid(spec, bytes);
    // Grading the ground under the rail takes a share of each frame, as the row's build does.
    const budget = sliceBudget();
    return budget ? runBudgeted(mod.brookwoodGridSteps(spec, bytes), { budgetMs: budget, stats: sliceStats }) : mod.brookwoodGrid(spec, bytes);
  }
  const replaced: {parent: THREE.Object3D; object: THREE.Object3D}[] = [];
  const requestedSquare = midtown || board === 'square';
  const square = grid && requestedSquare ? await import('./square-mosaic').catch(error => {
    console.warn('City square unavailable', error);
    return undefined;
  }) : undefined;
  options.signal?.throwIfAborted();
  if (requestedSquare && !square) options.areaNote?.('Showing the available downtown board.');
  const seamNormals = rowJoinNormals(), eastNormals = eastRowNormals();
  const southBandNormals = rowJoinNormals(vd.bounds.maxZ);
  /** Where a page builds in steps, wait a frame between two pieces of main-thread work. */
  const nextFrame = () => sliceBudget() ? frameOrTimeout() : Promise.resolve();
  // The North Line is built with its row, aside, and joins the row's group when City mounts it.
  const northLines = new WeakMap<object, {
    holder: THREE.Group;
    line: ReturnType<typeof createNorthLine>;
    way?: NonNullable<typeof bridge>['way'];
    attach?: (mounted: boolean) => void;
  }>();
  const extensions = new WeakMap<SeamArea, () => void>();
  const beginExtension = northExtensionRequests(() => northLine);
  function beginRow(direction: string) {
    if (direction !== 'r16') return { prepare: prepareStation };
    const extension = beginExtension();
    return {
      validate: extension.validate,
      *prepare(_: string, area: SeamArea) {
        if (!area.northMount) throw Error('R16 requires mounted rails');
        extensions.set(area, yield* extension.prepare(area.northMount.rails));
      },
    };
  }
  function prepareStation(id: string, area: SeamArea): Build<void> | undefined {
    if (id !== 'brookwood-station') return;
    return (function* () {
      const prepared = yield* prepareNorthLine(area, rf, manifest.origin, trains.group, line => { if (northLine === line) northLine = undefined; });
      const way = __CITY_STRIP__ && bridge?.way;
      if (way && prepared.line?.prepareConnection) {
        const attach = yield* prepared.line.prepareConnection(way, options.stopDistances);
        northLines.set(area, { ...prepared, way, attach });
      } else northLines.set(area, prepared);
    })();
  }
  // Streaming (on unless ?stream=0, city/stream/mode.ts) also loads the south band's rows (row 1,
  // summerhill-north) when wanted, white-floor.
  const streaming = streamMode(query);
  const streamSouth = streaming !== 'off';
  // The east strip: its rows stand on Midtown rows, so only the Midtown board loads them.
  const streamEast = eastRowsOn(query);
  const mosaic = square && new square.SquareMosaic(DATA, midtown, midtown ? brookwoodGrid : undefined, beginRow, streamSouth, streamEast);
  const bridge = __CITY_STRIP__ && typeof __CITY_STRIP_PIN__ !== 'undefined' && mosaic && streamEast
    ? (await import('./tiles/bridge')).dormant(__CITY_STRIP_PIN__, __CITY_STRIP_MASK__, quality, options.signal)
    : undefined;
  if (__CITY_STRIP__ && bridge && mosaic) mosaic.bridge = bridge;
  const warmPaper = __CITY_STRIP__ && bridge && low && options.whiteModel === 'paper' &&
    !perfOverrides.prewarmOff && !options.follow?.active && !options.selected?.();
  // Every area not loaded yet draws as the white study model (city/placeholder.ts). Its file loads
  // beside the board's build; it joins the scene before the first frame.
  const placeholderLoad = mosaic ? import('./placeholder').then(async m => {
    const data = __CITY_STRIP__ && bridge ? await m.loadPlaceholder(DATA,options.signal,{path:m.placeholderFile,bridge}) : await m.loadPlaceholder(DATA, options.signal);
    return data && { m, data };
  }).catch(error => { console.warn('City placeholder unavailable', error); return null; }) : Promise.resolve(null);
  // When streaming, the south rows' white comes in a file of its own, fetched beside the board's and
  // never waited for with it; without it a row just stays mounted.
  const southPlaceholder = mosaic && streamSouth
    ? import('./placeholder').then(m => __CITY_STRIP__ && bridge ? m.loadPlaceholder(DATA,options.signal,{path:m.southPlaceholderFile,bridge}) : m.loadPlaceholder(DATA, options.signal, m.southPlaceholderFile)).catch(() => null)
    : Promise.resolve(null);
  const eastPlaceholder = mosaic && streamEast
    ? import('./placeholder').then(m => __CITY_STRIP__ && bridge ? m.loadPlaceholder(DATA,options.signal,{path:m.eastPlaceholderFile,bridge}) : m.loadPlaceholder(DATA, options.signal, m.eastPlaceholderFile)).catch(() => null)
    : Promise.resolve(null);
  let placeholder: Placeholder | null = null;
  let directCover = false;
  if (__CITY_STRIP__ && bridge) void placeholderLoad.then(p => { directCover = !!p; });
  // White as the far form (city/far-board.ts; Sam's option B, 2026-11-28): Low's mosaic draws each
  // loaded area's generic buildings and houses as its white masses beyond the far switch, and never
  // builds the coloured far boxes. It turns on once the placeholder file has arrived with its
  // landmark counts, for the areas built after that (usually all of them; the file decodes in a
  // few ms). An area built before, or every area if the file fails, keeps coloured boxes.
  setWhiteFar(false);
  if (low) void placeholderLoad.then(p => { if (p && !cityDisposed && p.data.every(d => d.area.landmarks !== undefined)) setWhiteFar(true); });
  /** The white far form of an area the placeholder can stand in for, or null. */
  const farFormOf = (id: string): FarForm | null => !isWhiteFar() || !placeholder?.canFar(id) ? null : {
    toFar: done => placeholder?.far(id, true, done),
    toNear: () => placeholder?.far(id, false),
  };
  type FarFormArea = { setFarForm?: (form: FarForm | null) => void };
  /** Settles once the placeholder has joined the scene, or is known not to (no file, disposed). */
  let placeholderSettled: () => void = () => {};
  const placeholderAttached = new Promise<void>(r => { placeholderSettled = r; });
  void placeholderLoad.then(p => { if (!p) placeholderSettled(); });
  let cityDisposed = false;
  const markRects = new Float32Array(16 * 4);
  // With the south band, which draws the Capitol tunnel, downtown's edge of its north-east
  // portals is cut into the bank too. Downtown alone (board=downtown, or no square board) keeps
  // its ground and no tunnel cut.
  if (mosaic && grid && groundBytes) grid = new GroundGrid(grid.manifest, capitolTunnelGround(grid.manifest, groundBytes));
  const previewEast = !!mosaic || (!!grid && joinedEast);
  const previewNorth = !!mosaic || (previewEast && query.get('north') === 'sweet-auburn');
  const cut = prepareEastCut(rf, manifest, grid, vd.terrainTransport?.rail);
  if (cut && grid && groundBytes) {
    cutStreetGrade(grid, groundBytes);
    setBackParking(vd);
  }
  const b = vd.bounds;

  // ---- the board ----------------------------------------------------------------------
  const t0 = performance.now();
  const stages: Record<string, number> = {};
  const build = async (name: string, fn: () => void | Promise<void>) => {
    options.progress?.(`Building ${name}…`);
    // Let the loading plate paint (a frame when one is due: core/slice.ts breathe) and a Map click
    // cancel between construction stages.
    await breathe();
    options.signal?.throwIfAborted();
    const start = performance.now();
    await fn();
    stages[name] = Math.round(performance.now() - start);
    perf.phase(`stage:${name}`);
  };
  /** Inside a stage: hand the main thread back, with a painted frame when one is due (core/slice.ts
   * breathe: on the A16 two such tasks ran back to back as one 1.15 s gap), then go on. The part
   * done so far gets a phase, `stage:<stage>/<part>`. */
  const pause = async (part: string) => {
    perf.phase(`stage:${part}`);
    await breathe();
    options.signal?.throwIfAborted();
  };
  /** A generator build run in tasks of about 40 ms (core/slice.ts runInTasks). */
  const inTasks = <T,>(b: Build<T>) => runInTasks(b, 40, options.signal);
  // The night light map is 2 m texels on low (7 MB instead of 28 MB for downtown's 2 km board).
  const worldOptions = { cityFacades: true, terrain: 'flat' as const, clumps: low ? 4 : 8, lightMapMax: low ? 1024 : 2048 };
  let terrain: ReturnType<typeof createDowntownTerrain> | undefined;
  let east: (ReturnType<typeof createDowntownTerrain> & { connectorBoard: ConnectorBoard }) | undefined;
  let downtownBatches: ReturnType<typeof batchLandmarks> | undefined;
  let eastRail: { dispose(): void; setNight(dark: number, boulevardTerrain?: TriangleSource): void } | undefined;
  let eastRailFailed = false;
  const areaFailures = new Map<string, string>();
  const openingStrip = __CITY_STRIP__ && bridge ? new StripOpening(bridge,
    note => areaResult('strip',note), () => {
      eastFar?.installRim?.();
      // The coloured R16 backing carries both painted Norcross mains even
      // when the detailed row yields its ticket to the strip.
      if (bridge.way && (bridge.way.ribbon || (!low && bridge.runtime.packed))) void eastFar?.ensureWest();
      if (bridge.streets.midtown) void extendMidtownArterials([],true);
      if (through) extendConnectorTraffic();
      if (bridge.way) northLine?.connect(bridge.way,!!mosaic?.areas.has('r16'),options.stopDistances);
      updatePlinth(mosaicBase());
      resampleTargetHeight();
      renderer.shadowMap.needsUpdate = true;
    }, options.signal, () => !!bridge.driver?.waitingForRail) : undefined;
  if (__CITY_STRIP__ && mosaic) mosaic.openingStrip = openingStrip;
  if (__CITY_STRIP__ && bridge) bridge.paintFailed = () =>
    areaResult('strip-paint', 'Some ground colours couldn’t load.');
  // Brookwood's station model is prepared once at boot; the notice offers no retry for it.
  const retryable = (key: string) => key !== 'brookwood-rail' &&
    !(__CITY_STRIP__ && key === 'strip' && openingStrip?.loading);
  function areaResult(key: string, note: string | null) {
    // Keep the failed destination for Retry, but let unrelated rows fill.
    if (note && retryable(key) && mosaic?.dependsOn(key)) finishPriority();
    if (mosaic) {
      if (note) areaFailures.set(key, note);
      else areaFailures.delete(key);
    } else {
      areaFailures.clear();
      if (note) areaFailures.set(key, note);
    }
    const text = [...areaFailures.values()].join(' · ') || null;
    options.areaNote?.(text, [...areaFailures.keys()].some(retryable) ? retryAreas : undefined);
  }
  /** The notice's Retry: loads each failed area again from where the last request stood, asking
   * for no area that never failed. Retry itself never moves the camera; a camera link's pending
   * destination in that area still resumes once it loads. A failure that recurs puts its note
   * back. A failure the camera has since moved away from clears its own note (the mosaic's
   * onForget, approachEast, approachNorth), so the notice never offers a retry that loads nothing. */
  function retryAreas() {
    const failed = [...areaFailures.keys()].filter(retryable);
    for (const key of failed) areaFailures.delete(key);
    options.areaNote?.([...areaFailures.values()].join(' · ') || null);
    if (__CITY_STRIP__ && failed.includes('strip')) void openingStrip?.retry();
    if (__CITY_STRIP__ && failed.includes('strip-paint')) bridge?.retryPaint();
    const retryEast = eastFailed, retryNorth = northFailed;
    eastFailed = northFailed = false;
    mosaic?.retryFailed();
    if (east && eastRailFailed) loadKingRail(east);
    // The full board loads King Memorial and Sweet Auburn from the board's middle (as Show full
    // board does); a single-area preview retries where the camera is, since that is near it.
    const at = mosaic ? { x: 1400, z: 0 } : controls.target;
    if (retryEast) approachEast(at.x, at.z);
    if (retryNorth) approachNorth(at.x, at.z);
  }
  if (mosaic) mosaic.onForget = d => areaResult(d, null);
  // Where trains are drawn and followed, and the rail cover they follow: downtown until the east area joins.
  const trainBounds = { ...b };
  let trainRail = manifest.rail;
  let north: typeof east;
  let eastPlinth: THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshLambertMaterial> | undefined;
  let downtownPlinth: THREE.Mesh | undefined;
  const eastController = new AbortController();
  let transport: ReturnType<typeof createSurfaceTransport> | undefined;
  let coveredStats: ReturnType<typeof drawCoveredSpans> | undefined;
  let cutWalls: ReturnType<typeof deckCutWalls> = { yields: [], walls: [] };
  /** Covered-span lids and portals, for the hidden-vehicles ghosts (covered-span.ts). */
  let coveredSpans: ReturnType<typeof coveredSpanData> = [];
  // The covered CSX runs with their freight distances: hidden freight ghosts ride them (freight.ts).
  let coveredFreight: ReturnType<typeof coveredRuns> = [];
  let streetcarDowntown: ReturnType<typeof buildStreetcarTrack> | undefined;
  // Street surface under the streetcar, per board, for its track and its cars.
  const streetcarSurface: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; height: (x: number, z: number) => number | null }[] = [];
  let stopsDowntown: ReturnType<typeof buildStreetcarStops> | undefined;
  let northStops: ReturnType<typeof buildStreetcarStops> | undefined;
  const streetcarStopList = () => streetcarStops(rf, manifest.origin, (path, stop) => (options.stopDistances?.(path, stop) ?? []).length > 0);
  // Elevated roads get their own structural geometry. Place lamps on ground roads.
  const groundRoads = grid ? [...vd.roads.filter(r => !r.bridge && !r.tunnel),
    ...vd.terrainTransport!.roads.filter(r => r.kind === 'ground').map(r =>
      ({ ...r, name: null, bridge: false, tunnel: false }))] : vd.roads;
  class DowntownWorld extends World {
    override ground(x: number, z: number) {
      if (!grid) return super.ground(x, z);
      const h = grid.sample(x, z);
      return h === null ? 0 : h - grid.manifest.vertical.sceneZeroNavd88M;
    }
  }
  const world = new DowntownWorld({ ...vd, roads: groundRoads }, null, worldOptions);
  const disposeBoard = () => {
    eastController.abort();
    preparedBrookwood?.dispose();
    streetcarDowntown?.dispose();
    stopsDowntown?.dispose();
    for (const {parent, object} of replaced) parent.add(object);
    seamNormals.reset();
    southBandNormals.reset();
    mosaic?.dispose();
    eastRail?.dispose();
    north?.dispose();
    east?.dispose();
    terrain?.dispose();
    transport?.dispose();
    world.dispose();
    world.group.removeFromParent();
  };
  let travellers: Traveller[] = [];
  let marta: Alignment[] = [];
  const stationSite = georgiaStateScene(manifest.origin);
  let station: StationTrack | undefined;
  let floyd: ReturnType<typeof createFloyd> = null;
  let georgiaPower: ReturnType<typeof createGeorgiaPower> = null;
  let peachtreeTowers: ReturnType<typeof createPeachtreeTowers> = null;
  let georgiaPacific: ReturnType<typeof createGeorgiaPacific> = null;
  let footballHall: ReturnType<typeof createFootballHall> = null;
  let museumTower: ReturnType<typeof createMuseumTower> = null;
  let courtlandGrand: ReturnType<typeof createCourtlandGrand> = null;
  let oneParkTower: ReturnType<typeof createOneParkTower> = null;
  let parkPlaceTower: ReturnType<typeof createParkPlaceTower> = null;
  let tDeck: ReturnType<typeof createTDeck> = null;
  let hardRock: ReturnType<typeof createHardRock> = null;
  let theLandmark: ReturnType<typeof createTheLandmark> = null;
  let landmarkDeck: ReturnType<typeof createLandmarkDeck> = null;
  let fiftyFiveParkPlace: ReturnType<typeof createFiftyFiveParkPlace> = null;
  let fultonBank: ReturnType<typeof createFultonBank> = null;
  let davisons: ReturnType<typeof createDavisons> = null;
  let ritzCarlton: ReturnType<typeof createRitzCarlton> = null;
  let southernBell: ReturnType<typeof createSouthernBell> = null;
  let rhodesHaverty: ReturnType<typeof createRhodesHaverty> = null;
  let empireBuilding: ReturnType<typeof createEmpireBuilding> = null;
  let commerceBuilding: ReturnType<typeof createCommerceBuilding> = null;
  let hundredEdgewood: ReturnType<typeof createHundredEdgewood> = null;
  let metropolitan: ReturnType<typeof createMetropolitan> = null;
  let mariettaBackdrop: ReturnType<typeof createMariettaBackdrop> = null;
  let one12Courtland: ReturnType<typeof createOne12Courtland> = null;
  let citizensTrust: ReturnType<typeof createCitizensTrust> = null;
  let fultonGovernmentCenter: ReturnType<typeof createFultonGovernmentCenter> = null;
  let internationalGarage: ReturnType<typeof createInternationalGarage> = null;
  let georgiaAquarium: ReturnType<typeof createGeorgiaAquarium> = null;
  let peachtreeInternationalDeck: ReturnType<typeof createPeachtreeInternationalDeck> = null;
  let worldOfCocaCola: ReturnType<typeof createWorldOfCocaCola> = null;
  let williams250: ReturnType<typeof createWilliams250> = null;
  let fultonCourthouse: ReturnType<typeof createFultonCourthouse> = null;
  let peachtreeOffices: ReturnType<typeof createPeachtreeOffices> = null;
  let williamOliver: ReturnType<typeof createWilliamOliver> = null;
  let omniAtlanta: ReturnType<typeof createOmniAtlanta> = null;
  let fivePointsPlaza: ReturnType<typeof createFivePointsPlaza> = null;
  let twoPeachtree: ReturnType<typeof createTwoPeachtree> = null;
  let fairliePoplar: ReturnType<typeof createFairliePoplar> = null;
  let healey: ReturnType<typeof createHealey> = null;
  let flatiron: ReturnType<typeof createFlatiron> = null;
  let library: ReturnType<typeof createCentralLibrary> = null;
  let peachtreeCenter: ReturnType<typeof createPeachtreeCenter> = null;
  let hub: ReturnType<typeof createHubPeachtreeCenter> = null;
  let peachtree: ReturnType<typeof createPeachtree191> = null;
  let hyatt: ReturnType<typeof createHyattRegency> = null;
  let parking260: ReturnType<typeof create260PeachtreeParking> = null;
  let altitude: ReturnType<typeof createAltitudeApartments> = null;
  let americanHotel: ReturnType<typeof createAmericanHotel> = null;
  let thirtyAllen: ReturnType<typeof createThirtyAllen> = null;
  let wdGrant: ReturnType<typeof createWdGrantBuilding> = null;
  let ellisHotel: ReturnType<typeof createEllisHotel> = null;
  let hilton: ReturnType<typeof createHiltonAtlanta> = null;
  let marquis: ReturnType<typeof createMarriottMarquis> = null;
  let marquisOne: ReturnType<typeof createMarquisOne> = null;
  let medicalArts: ReturnType<typeof createMedicalArts> = null;
  let jwMarriott: ReturnType<typeof createJwMarriott> = null;
  let marquisTwo: ReturnType<typeof createMarquisTwo> = null;
  let capitalCityClub: ReturnType<typeof createCapitalCityClub> = null;
  let twelve: ReturnType<typeof createTwelveCentennial> = null;
  let truist: ReturnType<typeof createTruistPlaza> = null;
  let westin: ReturnType<typeof createWestin> = null;
  let arena: ReturnType<typeof createStateFarmArena> = null;
  let atlantaCityHall: ReturnType<typeof createAtlantaCityHall> = null;
  let americasMart: ReturnType<typeof createAmericasMart> = null;
  let hurtBuilding: ReturnType<typeof createHurtBuilding> = null;
  let hurtGarage: ReturnType<typeof createHurtPlazaGarage> = null;
  let theCenter: ReturnType<typeof createTheCenter> = null;
  let samNunn: ReturnType<typeof createSamNunn> = null;
  let aymDeck: ReturnType<typeof createAymDeck> = null;
  let theMitchell: ReturnType<typeof createTheMitchell> = null;
  let renaissanceLofts: ReturnType<typeof createRenaissanceLofts> = null;
  let barclayHotel: ReturnType<typeof createBarclayHotel> = null;
  let allenPlaza55: ReturnType<typeof createAllenPlaza55> = null;
  let tenParkPlace: ReturnType<typeof createTenParkPlace> = null;
  let oneParkPlace: ReturnType<typeof createOneParkPlace> = null;
  let imperialHotel: ReturnType<typeof createImperialHotel> = null;
  let georgeMuse: ReturnType<typeof createGeorgeMuse> = null;
  let candler: ReturnType<typeof createCandler> = null;
  let equitable: ReturnType<typeof createEquitable> = null;
  let olympia: ReturnType<typeof createOlympia> = null;
  let grady: ReturnType<typeof createGrady> = null;
  let russell: ReturnType<typeof createRussellBuilding> = null;
  let centennial: ReturnType<typeof createCentennialTower> = null;
  let skyView: ReturnType<typeof createSkyView> = null;
  let capitol: ReturnType<typeof createCapitol> = null;
  let platforms: ReturnType<typeof createGeorgiaState> | undefined;
  /** The downtown data as City draws its ground and streets. */
  let drawn = vd;
  try {
    await build('alignments', () => {
      ({ tracks: marta, station } = martaAlignments(rf, manifest, b, stationSite, grid));
      const ground = grid;
      if (station && ground) {
        floyd = createFloyd(vd.buildings, station.passage, (x, z) => {
          const y = ground.sample(x, z);
          return y == null ? null : y - ground.manifest.vertical.sceneZeroNavd88M;
        });
        if (floyd) station.alignment.visibleInStation = station.visibleInStation;
      }
      if (cut) marta = marta.map(maskCut);
    });
    if (grid) {
      const ground = grid;
      // Covered spans (covered-span.ts): portal recess slots. Recess depths first: the aprons and the
      // fill behind each headwall read them.
      const spanPlans = coveredPlans(mouthHeight(ground, undefined, cut), vd.terrainTransport?.rail);
      fitRecesses(spanPlans, vd.buildings);
      // Downtown's first ground surface depends on the grid and its openings alone, so a Worker builds
      // it while the landmarks build here (terrain/surface-prebuild.ts; same triangles). The plain far
      // level, as the in-page build boots on: the settled one follows in the background as before.
      const downtownJoin = mosaic ? mosaic.joins('downtown') : previewNorth ? [eastJoin, northWestJoin] : previewEast ? eastJoin : undefined;
      const downtownOpenings = [...terrainOpenings(marta), ...(cut ? cutOpenings(ground) : []), ...(mosaic ? capitolTunnelSlots() : []), ...coveredSlots(spanPlans, vd.buildings)];
      /** The ground patch downtown's terrain applied (its bytes), for the streets bake's print. */
      let downtownPatchBytes: Uint8Array | null = null;
      let downtownSurface: Promise<BuiltSurface> | undefined = surfaceWorkerOff() ? undefined
        : prebuildSurface(ground, quality, downtownOpenings, downtownJoin, quality === 'low' && GroundSurface.farLow ? FAR_GROUND_ERROR_M : undefined, false, true)
          // When the Worker's ground arrives, against the landmark stages it overlaps (1c: is it ever waited on?).
          .then(built => { perf.phase('surface:ready'); return built; });
      await build('terrain', async () => {
        const buildings = floyd?.buildings ?? vd.buildings;
        const groundAt = (x: number, z: number) => {
          const h = ground.sample(x, z);
          return h === null ? null : h - ground.manifest.vertical.sceneZeroNavd88M;
        };
        westin = createWestin(buildings, groundAt);
        peachtree = createPeachtree191(westin?.buildings ?? buildings, groundAt);
        const remaining = peachtree?.buildings ?? westin?.buildings ?? buildings;
        peachtreeCenter = createPeachtreeCenter(remaining, ground);
        const afterPeachtreeCenter = peachtreeCenter?.buildings ?? remaining;
        hub = createHubPeachtreeCenter(afterPeachtreeCenter, ground);
        const afterCenter = hub?.buildings ?? afterPeachtreeCenter;
        marquis = createMarriottMarquis(afterCenter, ground);
        const afterMarriott = marquis?.buildings ?? afterCenter;
        marquisOne = createMarquisOne(afterMarriott, ground);
        const afterOne = marquisOne?.buildings ?? afterMarriott;
        marquisTwo = createMarquisTwo(afterOne, ground);
        const afterTwo = marquisTwo?.buildings ?? afterOne;
        capitalCityClub = createCapitalCityClub(afterTwo, ground);
        const afterClub = capitalCityClub?.buildings ?? afterTwo;
        medicalArts = createMedicalArts(afterClub, ground);
        const afterMedicalArts = medicalArts?.buildings ?? afterClub;
        jwMarriott = createJwMarriott(afterMedicalArts, ground);
        const hotelSite = jwMarriott?.buildings ?? afterMedicalArts;
        hilton = createHiltonAtlanta(hotelSite, ground);
        const afterHilton = hilton?.buildings ?? hotelSite;
        altitude = createAltitudeApartments(afterHilton, ground);
        const afterAltitude = altitude?.buildings ?? afterHilton;
        parking260 = create260PeachtreeParking(afterAltitude, ground);
        const afterParking260 = parking260?.buildings ?? afterAltitude;
        hyatt = createHyattRegency(afterParking260, ground);
        const afterHyatt = hyatt?.buildings ?? afterParking260;
        twelve = createTwelveCentennial(afterHyatt, ground);
        const afterTwelve = twelve?.buildings ?? afterHyatt;
        truist = createTruistPlaza(afterTwelve, groundAt);
        const librarySite = truist?.buildings ?? afterTwelve;
        library = createCentralLibrary(librarySite, groundAt);
        flatiron = createFlatiron(library?.buildings ?? librarySite, groundAt);
        const towerSite = flatiron?.buildings ?? library?.buildings ?? librarySite;
        healey = createHealey(towerSite, groundAt);
        await pause('terrain/landmarks 1');
        const afterHealey = healey?.buildings ?? towerSite;
        hardRock = createHardRock(afterHealey, ground);
        const afterHardRock = hardRock?.buildings ?? afterHealey;
        theLandmark = createTheLandmark(afterHardRock, ground);
        landmarkDeck = createLandmarkDeck(theLandmark?.buildings ?? afterHardRock, ground, afterHardRock);
        const afterLandmark = landmarkDeck?.buildings ?? theLandmark?.buildings ?? afterHardRock;
        tDeck = createTDeck(afterLandmark, ground);
        const afterTDeck = tDeck?.buildings ?? afterLandmark;
        parkPlaceTower = createParkPlaceTower(afterTDeck, ground);
        const afterParkPlaceTower = parkPlaceTower?.buildings ?? afterTDeck;
        fiftyFiveParkPlace = createFiftyFiveParkPlace(afterParkPlaceTower, ground);
        const afterFiftyFiveParkPlace = fiftyFiveParkPlace?.buildings ?? afterParkPlaceTower;
        fultonBank = createFultonBank(afterFiftyFiveParkPlace, ground);
        const afterFultonBank = fultonBank?.buildings ?? afterFiftyFiveParkPlace;
        americanHotel = createAmericanHotel(afterFultonBank, ground);
        const afterAmericanHotel = americanHotel?.buildings ?? afterFultonBank;
        thirtyAllen = createThirtyAllen(afterAmericanHotel, ground);
        const afterThirtyAllen = thirtyAllen?.buildings ?? afterAmericanHotel;
        wdGrant = createWdGrantBuilding(afterThirtyAllen, ground, quality);
        const afterWdGrant = wdGrant?.buildings ?? afterThirtyAllen;
        ellisHotel = createEllisHotel(afterWdGrant, ground, quality);
        const afterEllis = ellisHotel?.buildings ?? afterWdGrant;
        davisons = createDavisons(afterEllis, ground);
        ritzCarlton = createRitzCarlton(davisons?.buildings ?? afterEllis, ground);
        const afterRitzCarlton = ritzCarlton?.buildings ?? davisons?.buildings ?? afterEllis;
        southernBell = createSouthernBell(afterRitzCarlton, ground);
        const afterSouthernBell = southernBell?.buildings ?? afterRitzCarlton;
        rhodesHaverty = createRhodesHaverty(afterSouthernBell, ground);
        const afterRhodesHaverty = rhodesHaverty?.buildings ?? afterSouthernBell;
        empireBuilding = createEmpireBuilding(afterRhodesHaverty, ground);
        commerceBuilding = createCommerceBuilding(empireBuilding?.buildings ?? afterRhodesHaverty, ground);
        const afterCommerceBuilding = commerceBuilding?.buildings ?? empireBuilding?.buildings ?? afterRhodesHaverty;
        hundredEdgewood = createHundredEdgewood(afterCommerceBuilding, ground);
        const afterHundredEdgewood = hundredEdgewood?.buildings ?? afterCommerceBuilding;
        metropolitan = createMetropolitan(afterHundredEdgewood, ground);
        const afterMetropolitan = metropolitan?.buildings ?? afterHundredEdgewood;
        mariettaBackdrop = createMariettaBackdrop(afterMetropolitan, ground);
        const afterMariettaBackdrop = mariettaBackdrop?.buildings ?? afterMetropolitan;
        one12Courtland = createOne12Courtland(afterMariettaBackdrop, ground);
        const afterOne12Courtland = one12Courtland?.buildings ?? afterMariettaBackdrop;
        citizensTrust = createCitizensTrust(afterOne12Courtland, ground);
        const afterCitizensTrust = citizensTrust?.buildings ?? afterOne12Courtland;
        fultonGovernmentCenter = createFultonGovernmentCenter(afterCitizensTrust, ground);
        internationalGarage = createInternationalGarage(fultonGovernmentCenter?.buildings ?? afterCitizensTrust, ground);
        const afterFultonGovernmentCenter = internationalGarage?.buildings ?? fultonGovernmentCenter?.buildings ?? afterCitizensTrust;
        georgiaAquarium = createGeorgiaAquarium(afterFultonGovernmentCenter, ground);
        peachtreeInternationalDeck = createPeachtreeInternationalDeck(georgiaAquarium?.buildings ?? afterFultonGovernmentCenter, ground);
        const afterGeorgiaAquarium = peachtreeInternationalDeck?.buildings ?? georgiaAquarium?.buildings ?? afterFultonGovernmentCenter;
        worldOfCocaCola = createWorldOfCocaCola(afterGeorgiaAquarium, ground);
        const afterWorldOfCocaCola = worldOfCocaCola?.buildings ?? afterGeorgiaAquarium;
        williams250 = createWilliams250(afterWorldOfCocaCola, ground);
        const afterWilliams250 = williams250?.buildings ?? afterWorldOfCocaCola;
        fultonCourthouse = createFultonCourthouse(afterWilliams250, ground);
        const afterFultonCourthouse = fultonCourthouse?.buildings ?? afterWilliams250;
        peachtreeOffices = createPeachtreeOffices(afterFultonCourthouse, ground);
        const afterPeachtreeOffices = peachtreeOffices?.buildings ?? afterFultonCourthouse;
        williamOliver = createWilliamOliver(afterPeachtreeOffices, ground);
        const afterWilliamOliver = williamOliver?.buildings ?? afterPeachtreeOffices;
        omniAtlanta = createOmniAtlanta(afterWilliamOliver, ground);
        const afterOmniAtlanta = omniAtlanta?.buildings ?? afterWilliamOliver;
        fivePointsPlaza = createFivePointsPlaza(afterOmniAtlanta, ground);
        const afterFivePointsPlaza = fivePointsPlaza?.buildings ?? afterOmniAtlanta;
        twoPeachtree = createTwoPeachtree(afterFivePointsPlaza, ground);
        const afterTwoPeachtree = twoPeachtree?.buildings ?? afterFivePointsPlaza;
        fairliePoplar = createFairliePoplar(afterTwoPeachtree, ground);
        const afterFairliePoplar = fairliePoplar?.buildings ?? afterTwoPeachtree;
        footballHall = createFootballHall(afterFairliePoplar, ground);
        const afterFootballHall = footballHall?.buildings ?? afterFairliePoplar;
        museumTower = createMuseumTower(afterFootballHall, ground);
        const afterMuseumTowerOnly = museumTower?.buildings ?? afterFootballHall;
        courtlandGrand = createCourtlandGrand(afterMuseumTowerOnly, ground);
        const afterMuseumTower = courtlandGrand?.buildings ?? afterMuseumTowerOnly;
        oneParkTower = createOneParkTower(afterMuseumTower, ground);
        const afterOnePark = oneParkTower?.buildings ?? afterMuseumTower;
        await pause('terrain/landmarks 2');
        georgiaPower = createGeorgiaPower(afterOnePark, ground);
        const afterPower = georgiaPower?.buildings ?? afterOnePark;
        peachtreeTowers = createPeachtreeTowers(afterPower, ground);
        const afterPeachtreeTowers = peachtreeTowers?.buildings ?? afterPower;
        georgiaPacific = createGeorgiaPacific(afterPeachtreeTowers, groundAt);
        const stackSite = georgiaPacific?.buildings ?? afterPeachtreeTowers;
        const stack = createCoreyTower(stackSite, ground);
        const stadiumSite = stack?.buildings ?? stackSite;
        const stadium = createStadium(stadiumSite, ground);
        const afterStadium = stadium?.buildings ?? stadiumSite;
        russell = createRussellBuilding(afterStadium, ground);
        const afterRussell = russell?.buildings ?? afterStadium;
        centennial = createCentennialTower(afterRussell, ground);
        const afterCentennialTower = centennial?.buildings ?? afterRussell;
        skyView = createSkyView(afterCentennialTower, ground);
        const afterCentennial = skyView?.buildings ?? afterCentennialTower;
        capitol = createCapitol(afterCentennial, (x, z) => {
          const h = ground.sample(x, z);
          return h === null ? null : h - ground.manifest.vertical.sceneZeroNavd88M;
        });
        const exhibitionSite = capitol?.buildings ?? afterCentennial;
        const congressCenter = createCongressCenter(exhibitionSite, ground);
        const arenaSite = congressCenter?.buildings ?? exhibitionSite;
        arena = createStateFarmArena(arenaSite, groundAt);
        const hospitalSite = arena?.buildings ?? arenaSite;
        grady = createGrady(hospitalSite, ground);
        const afterGrady = grady?.buildings ?? hospitalSite;
        candler = createCandler(afterGrady, ground);
        const afterCandler = candler?.buildings ?? afterGrady;
        equitable = createEquitable(afterCandler, ground);
        const samNunnSite = equitable?.buildings ?? afterCandler;
        atlantaCityHall = createAtlantaCityHall(samNunnSite, ground);
        const afterAtlantaCityHall = atlantaCityHall?.buildings ?? samNunnSite;
        americasMart = createAmericasMart(afterAtlantaCityHall, ground);
        const afterAmericasMart = americasMart?.buildings ?? afterAtlantaCityHall;
        hurtBuilding = createHurtBuilding(afterAmericasMart, ground);
        const afterHurtBuilding = hurtBuilding?.buildings ?? afterAmericasMart;
        hurtGarage = createHurtPlazaGarage(afterHurtBuilding, ground, quality);
        const afterHurtGarage = hurtGarage?.buildings ?? afterHurtBuilding;
        theCenter = createTheCenter(afterHurtGarage, ground);
        const afterTheCenter = theCenter?.buildings ?? afterHurtGarage;
        samNunn = createSamNunn(afterTheCenter, ground);
        const afterSamNunn = samNunn?.buildings ?? afterTheCenter;
        aymDeck = createAymDeck(afterSamNunn, ground);
        const afterAymDeck = aymDeck?.buildings ?? afterSamNunn;
        theMitchell = createTheMitchell(afterAymDeck, ground, low ? 'low' : 'high');
        const afterTheMitchell = theMitchell?.buildings ?? afterAymDeck;
        olympia = createOlympia(afterTheMitchell, ground, low ? 'low' : 'high');
        const afterOlympia = olympia?.buildings ?? afterTheMitchell;
        renaissanceLofts = createRenaissanceLofts(afterOlympia, ground, low ? 'low' : 'high');
        const afterRenaissanceLofts = renaissanceLofts?.buildings ?? afterOlympia;
        barclayHotel = createBarclayHotel(afterRenaissanceLofts, ground, low ? 'low' : 'high');
        const afterBarclayHotel = barclayHotel?.buildings ?? afterRenaissanceLofts;
        allenPlaza55 = createAllenPlaza55(afterBarclayHotel, ground, low ? 'low' : 'high');
        const afterAllenPlaza55 = allenPlaza55?.buildings ?? afterBarclayHotel;
        tenParkPlace = createTenParkPlace(afterAllenPlaza55, ground, low ? 'low' : 'high');
        const afterTenParkPlace = tenParkPlace?.buildings ?? afterAllenPlaza55;
        oneParkPlace = createOneParkPlace(afterTenParkPlace, ground, low ? 'low' : 'high');
        const afterOneParkPlace = oneParkPlace?.buildings ?? afterTenParkPlace;
        imperialHotel = createImperialHotel(afterOneParkPlace, ground);
        const afterImperialHotel = imperialHotel?.buildings ?? afterOneParkPlace;
        georgeMuse = createGeorgeMuse(afterImperialHotel, ground, low ? 'low' : 'high');
        await pause('terrain/landmarks 3');
        // The Landmark deck draws its own lot, aisles included.
        drawn = landmarkDeck ? { ...vd, roads: vd.roads.filter(r => !landmarkDeck!.ownDrive(r)),
          terrainTransport: vd.terrainTransport && { ...vd.terrainTransport, roads: vd.terrainTransport.roads.filter(r => !landmarkDeck!.ownDrive(r)) } } : vd;
        const city = { ...drawn, buildings: georgeMuse?.buildings ?? afterImperialHotel,
          ground: congressCenter ? [...(vd.ground ?? []), congressCenter.apron] : vd.ground };
        // Rail cuts through the raised precinct get straight walls (terrain/lost-deck.ts).
        const raisedNodes = lostDeckNodeSet(ground.manifest), gb = ground.manifest.bounds, step = ground.manifest.stepM;
        // No wall yield may raise or cut the ground under a bridge.
        const runs = [...(vd.terrainTransport?.roads ?? []), ...(vd.terrainTransport?.rail ?? [])];
        const decks = nearDecks(runs);
        // The deck's retaining walls where its edge is sheer (terrain/lost-deck.ts), drawn like the cut walls.
        const edgeWalls = lostDeckWalls(ground.manifest, undefined, decks);
        // Footbridges over the plaza at an NS mouth don't stop its cut wall short of the headwall.
        const mouth = nearNsMouth(spanPlans);
        cutWalls = deckCutWalls(vd.terrainTransport?.rail ?? [], (x, z) => { const h = ground.sample(x, z); return h === null ? null : h - ground.manifest.vertical.sceneZeroNavd88M; },
          (x, z) => raisedNodes.has(Math.round((z - gb.minZ) / step) * ground.manifest.cols + Math.round((x - gb.minX) / step)), 6.5, 4, nearDecks(runs, 9, (x, z) => !mouth(x, z)));
        cutWalls = joinWalls(cutWalls, edgeWalls);
        // Cut banks and benches (road kit 4) are carved with the board's own ground before streets drape;
        // the rail viaduct's approach fills (rail-structures.ts) too. A block a fill touches is clipped
        // here rather than taken from the cut patch.
        // Taken once: City's closures keep this scope, and must not keep the prebuilt arrays.
        // 1c: whether the Worker's ground is waited on here (wait to in), with landmarks before it or not.
        perf.phase('terrain:surface-wait');
        const surface = await downtownSurface;
        perf.phase('terrain:surface-in');
        downtownSurface = undefined;
        const cutYields = mosaic ? siteCutYields('downtown', (x, z) => { const h = ground.sample(x, z); return h === null ? null : h - ground.manifest.vertical.sceneZeroNavd88M; }, ground.manifest.bounds, ground.manifest.stepM, city) : [];
        const downtownPatch = cutPatchBytes && cutYields.length ? decodePatch(cutPatchBytes, cutYields) : null;
        if (downtownPatch) downtownPatchBytes = cutPatchBytes;
        const crowns = slabApplies(ground.manifest) ? trees.trees.filter(([x,z]) => !underSouthWalk(x,z)) : trees.trees;
        terrain = await inTasks(buildDowntownTerrain(ground, city, crowns, { quality, yields: [...(landmarkDeck?.yields ?? []), ...cutYields, ...cutWalls.yields, ...portalApronYields(spanPlans, cutGround((x, z) => { const h = ground.sample(x, z); return h === null ? null : h - ground.manifest.vertical.sceneZeroNavd88M; }, cutWalls.yields)), ...railApproachYields(vd.terrainTransport?.rail ?? [], (x, z) => { const y = ground.sample(x, z); return y !== null && Number.isFinite(y) ? y - ground.manifest.vertical.sceneZeroNavd88M : null; })], patch: downtownPatch, bottomY: midtown && square ? square.midtownBaseNavd88M - ground.manifest.vertical.sceneZeroNavd88M : undefined, separateBuilding: square?.summitDowntown, join: downtownJoin, openings: downtownOpenings, surface, deferFarBoxes: true }));
        await pause('terrain/ground');
        mosaic?.areas.set('downtown', terrain);
        downtownPlinth = world.buildPlinth(terrain.bottomY);
        const landmarksFrom = world.group.children.length;
        if (floyd) world.group.add(floyd.group);
        if (hyatt) world.group.add(hyatt.group);
        if (parking260) world.group.add(parking260.group);
        if (marquis) world.group.add(marquis.group);
        if (marquisOne) world.group.add(marquisOne.group);
        if (marquisTwo) world.group.add(marquisTwo.group);
        if (capitalCityClub) world.group.add(capitalCityClub.group);
        if (medicalArts) world.group.add(medicalArts.group);
        if (jwMarriott) world.group.add(jwMarriott.group);
        if (hilton) world.group.add(hilton.group);
        if (altitude) world.group.add(altitude.group);
        if (americanHotel) world.group.add(americanHotel.group);
        if (thirtyAllen) world.group.add(thirtyAllen.group);
        if (wdGrant) world.group.add(wdGrant.group);
        if (ellisHotel) world.group.add(ellisHotel.group);
        if (twelve) world.group.add(twelve.group);
        if (truist) world.group.add(truist.group);
        if (westin) world.group.add(westin.group);
        if (peachtreeCenter) world.group.add(peachtreeCenter.group);
        if (hub) world.group.add(hub.group);
        if (peachtree) world.group.add(peachtree.group);
        if (library) world.group.add(library.group);
        if (flatiron) world.group.add(flatiron.group);
        if (healey) world.group.add(healey.group);
        if (footballHall) world.group.add(footballHall.group);
        if (museumTower) world.group.add(museumTower.group);
        if (courtlandGrand) world.group.add(courtlandGrand.group);
        if (oneParkTower) world.group.add(oneParkTower.group);
        if (parkPlaceTower) world.group.add(parkPlaceTower.group);
        if (tDeck) world.group.add(tDeck.group);
        if (hardRock) world.group.add(hardRock.group);
        if (theLandmark) world.group.add(theLandmark.group);
        if (landmarkDeck) world.group.add(landmarkDeck.group);
        if (fiftyFiveParkPlace) world.group.add(fiftyFiveParkPlace.group);
        if (fultonBank) world.group.add(fultonBank.group);
        if (davisons) world.group.add(davisons.group);
        if (ritzCarlton) world.group.add(ritzCarlton.group);
        if (southernBell) world.group.add(southernBell.group);
        if (rhodesHaverty) world.group.add(rhodesHaverty.group);
        if (empireBuilding) world.group.add(empireBuilding.group);
        if (commerceBuilding) world.group.add(commerceBuilding.group);
        if (hundredEdgewood) world.group.add(hundredEdgewood.group);
        if (metropolitan) world.group.add(metropolitan.group);
        if (mariettaBackdrop) world.group.add(mariettaBackdrop.group);
        if (one12Courtland) world.group.add(one12Courtland.group);
        if (citizensTrust) world.group.add(citizensTrust.group);
        if (fultonGovernmentCenter) world.group.add(fultonGovernmentCenter.group);
        if (internationalGarage) world.group.add(internationalGarage.group);
        if (georgiaAquarium) world.group.add(georgiaAquarium.group);
        if (peachtreeInternationalDeck) world.group.add(peachtreeInternationalDeck.group);
        if (worldOfCocaCola) world.group.add(worldOfCocaCola.group);
        if (williams250) world.group.add(williams250.group);
        if (fultonCourthouse) world.group.add(fultonCourthouse.group);
        if (peachtreeOffices) world.group.add(peachtreeOffices.group);
        if (williamOliver) world.group.add(williamOliver.group);
        if (omniAtlanta) world.group.add(omniAtlanta.group);
        if (fivePointsPlaza) world.group.add(fivePointsPlaza.group);
        if (twoPeachtree) world.group.add(twoPeachtree.group);
        if (fairliePoplar) world.group.add(fairliePoplar.group);
        if (georgiaPower) world.group.add(georgiaPower.group);
        if (peachtreeTowers) world.group.add(peachtreeTowers.group);
        if (georgiaPacific) world.group.add(georgiaPacific.group);
        if (stack) world.group.add(stack.group);
        if (stadium) world.group.add(stadium.group);
        if (russell) world.group.add(russell.group);
        if (centennial) world.group.add(centennial.group);
        if (skyView) world.group.add(skyView.group);
        if (capitol) world.group.add(capitol.group);
        if (congressCenter) world.group.add(congressCenter.group);
        if (arena) world.group.add(arena.group);
        if (atlantaCityHall) world.group.add(atlantaCityHall.group);
        if (americasMart) world.group.add(americasMart.group);
        if (hurtBuilding) world.group.add(hurtBuilding.group);
        if (hurtGarage) world.group.add(hurtGarage.group);
        if (theCenter) world.group.add(theCenter.group);
        if (samNunn) world.group.add(samNunn.group);
        if (aymDeck) world.group.add(aymDeck.group);
        if (theMitchell) world.group.add(theMitchell.group);
        if (renaissanceLofts) world.group.add(renaissanceLofts.group);
        if (barclayHotel) world.group.add(barclayHotel.group);
        if (allenPlaza55) world.group.add(allenPlaza55.group);
        if (tenParkPlace) world.group.add(tenParkPlace.group);
        if (oneParkPlace) world.group.add(oneParkPlace.group);
        if (imperialHotel) world.group.add(imperialHotel.group);
        if (georgeMuse) world.group.add(georgeMuse.group);
        if (candler) world.group.add(candler.group);
        if (equitable) world.group.add(equitable.group);
        if (olympia) world.group.add(olympia.group);
        if (grady) world.group.add(grady.group);
        const landmarks = world.group.children.slice(landmarksFrom);
        for (const c of landmarks) c.userData.perf = 'buildings';
        // Far-board buildings (low): downtown's landmarks join the downtown area's box mesh, from
        // boxes taken before batching empties their groups.
        const boxed = landmarks.filter(g => boxedFromAfar(g.name));
        const farBoxesDowntown = low ? boxed.flatMap(g => boxesFromObject(g, terrain!.scenery)) : [];
        const farRoots: THREE.Object3D[] = [...boxed];
        if (landmarkBatchOff) { const bodies = batchLandmarkBodies(landmarks); world.group.add(bodies); if (FAR_LANDMARKS) farRoots.push(bodies); }
        else {
          // Each landmark with its night switch, which the batcher probes. A new landmark goes here
          // too, next to its setNight call; one missing from this list is drawn unbatched.
          const listed = ([
            floyd, hyatt, parking260, marquis, marquisOne, marquisTwo, capitalCityClub, medicalArts, jwMarriott, hilton, altitude, americanHotel, thirtyAllen, wdGrant, ellisHotel, twelve, truist, westin, peachtreeCenter, hub,
            peachtree, library, flatiron, healey, footballHall, museumTower, courtlandGrand, oneParkTower, parkPlaceTower, tDeck, hardRock, theLandmark, landmarkDeck,
            fiftyFiveParkPlace,
            fultonBank, davisons, ritzCarlton, southernBell, rhodesHaverty, empireBuilding, commerceBuilding,
            hundredEdgewood, metropolitan, mariettaBackdrop, one12Courtland, citizensTrust, fultonGovernmentCenter, internationalGarage,
            georgiaAquarium, peachtreeInternationalDeck, worldOfCocaCola, williams250, fultonCourthouse, peachtreeOffices, williamOliver,
            omniAtlanta, fivePointsPlaza, twoPeachtree, fairliePoplar, georgiaPower, peachtreeTowers, georgiaPacific, stack, stadium, russell,
            centennial, skyView, capitol, congressCenter, arena, atlantaCityHall, americasMart, hurtBuilding, hurtGarage, theCenter,
            samNunn, imperialHotel, candler, equitable, grady, georgeMuse, tenParkPlace, oneParkPlace, allenPlaza55, barclayHotel, renaissanceLofts, aymDeck, theMitchell, olympia,
          ] as (LandmarkEntry | null | undefined)[]).filter((l): l is LandmarkEntry => !!l);
          perf.phase('landmarks:batch');
          const batches = downtownBatches = await inTasks(buildLandmarkBatches(listed, world.group, { name: 'Downtown landmark batches', lod: low ? LANDMARK_LOD.low : LANDMARK_LOD.high }));
          perf.phase('landmarks:batched');
          world.group.add(batches.group);
          if (FAR_LANDMARKS) farRoots.push(batches.group);
          if (import.meta.env.DEV) {
            const unlisted = landmarks.filter(g => !listed.some(l => l.group === g)).map(g => g.name || '(unnamed)');
            if (unlisted.length) console.warn('Landmarks missing from the batch list, drawn unbatched:', unlisted.join(', '));
            console.info('City landmark batches (downtown)', JSON.stringify(batches.stats));
            void batches.farReady.then(() => console.info('City landmark far versions (downtown)', JSON.stringify({ ms: batches.stats.lodMs, maxStepMs: batches.stats.lodMaxStepMs, dropped: batches.stats.lodDropped })));
          }
        }
        terrain!.addFar(farBoxesDowntown, farRoots);
      });
      await build('streets and freight', async () => {
        // Covered spans (covered-span.ts): portals, lids, and track under them on an illustrative bed.
        const surface = withoutTram(americasMart?.surfaceData(drawn) ?? drawn);
        const plans = coveredPlans(mouthHeight(ground, terrain!.groundAt, cut), surface.terrainTransport?.rail);
        fitRecesses(plans, vd.buildings);
        const withCovered = withCoveredRail(surface, plans);
        const covers = buildingCover(vd.buildings);
        // Baked streets: adopted when their print matches this page's inputs (city/downtown-bake.ts).
        const print = () => transportPrint(quality, vignetteText ?? '',
          { gridSha256: ground.manifest.sha256, openings: downtownOpenings, join: downtownJoin, yields: terrain!.terrainTriangles.carvedYields, patch: downtownPatchBytes },
          { plans, walls: cutWalls.walls, cut });
        const bake = await downtownBake;
        downtownBake = undefined;
        const replay = checkedTransport(bake ?? null, print) ?? undefined;
        // The same vignette, grid, grade and cut checks cover walkable
        // intervals. A stale street file must never select the wrong road.
        const walks: BakedWalkway[] = [];
        travellers = cityTravellers(vd, onSlab(ground.manifest, terrain!.groundAt), low,
          replay ? bake!.walks : undefined, options.recordDowntownBake ? walks : undefined);
        if (!replay) await pause('sidewalks and trails');
        const recordPrint = options.recordDowntownBake ? print() : 0;
        const record = options.recordDowntownBake && ((transport: BakedTransport) => options.recordDowntownBake!({ code: downtownBakeCode, quality, print: recordPrint, walks, transport }));
        vignetteText = undefined;
        transport = await inTasks(buildSurfaceTransport(withCovered, ground, terrain!.groundAt, cut,
          b => {
            coveredStats = drawCoveredSpans(b, plans, terrain!.terrainAt, covers, low);
            // Both faces: a wall is seen from the cut and, over its coping, from the deck.
            for (const w of cutWalls.walls) {
              const [p, q, r, t] = [[w.a[0], w.bed[0], w.a[1]], [w.b[0], w.bed[1], w.b[1]], [w.b[0], w.top[1], w.b[1]], [w.a[0], w.top[0], w.a[1]]];
              b.quad(p, q, r, t, PAL.concreteDark);
              b.quad(p, t, r, q, PAL.concreteDark);
            }
          }, { replay, record, leadPiers: true }));
        await pause('streets and freight/transport');
        // With the slab: the road material's slope-scaled depth offset pulls faces seen near edge-on far
        // enough forward to draw them through slab faces (rows of dots). The constant offset stays.
        if (slabApplies(ground.manifest)) transport.group.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m?.polygonOffset) m.polygonOffsetFactor = 0; });
        coveredSpans = coveredSpanData(plans);
        coveredFreight = coveredRuns(plans, surface.terrainTransport?.rail ?? []);
        if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__coveredSpans = { plans, stats: coveredStats, data: coveredSpans, terrain };
        await inTasks(terrain!.carveSteps(transport.cutting));
        terrain!.groundSurface.endBake();
        options.boardHook?.({ terrain: terrain!, transport, travellers, roads: withCovered.terrainTransport?.roads ?? [] });
      });
    } else {
      if (trees.trees.length) world.realTrees = trees.trees;
      await build('board', () => { world.setOpenCuts(marta); world.buildBoard(); });
      await build('streets', () => world.buildStreets());
      await build('ground', () => world.buildGround());
      await build('freight', () => world.buildFreight());
      await build('buildings', () => world.buildBuildings(undefined, 8, undefined, quality));
      await build('trees', () => world.buildTrees());
    }
    // The Atlanta Streetcar draws its own embedded track and wire from the GTFS shapes,
    // the geometry its vehicles run on. The OSM tram strips stopped at the downtown edge.
    await build('streetcar', () => {
      const flat = (x: number, z: number) => world.ground(x, z) + 0.2; // vignette road surface
      const ground = terrain ? terrain.groundAt : flat;
      const height = roadSurface(vd.roads, cityRoadHeight(vd, ground, transport?.deckAt, !!cut), ground);
      const lines = streetcarLines(rf, manifest.origin);
      const sites = platformSites(streetcarStopList(), lines, vd.roads);
      const blocked = poleBlocked(vd.roads, vd.buildings), onPlatform = platformFootprints(sites);
      streetcarDowntown = buildStreetcarTrack(lines, b, height, (x, z) => blocked(x, z) || onPlatform(x, z));
      streetcarSurface.push({ bounds: b, height });
      world.group.add(streetcarDowntown.group);
      stopsDowntown = buildStreetcarStops(sites, b, height);
      world.group.add(stopsDowntown.group);
    });
    await build('MARTA', () => {
      const lower = transport;
      const pierAllowed = lower ? (x: number, z: number) =>
        lower.clearOfFreight(x, z) && !inConnectorLanes(x, z, 1.8) : undefined;
      for (const al of marta) world.buildMarta(al, pierAllowed);
      if (station && floyd) {
        platforms = createGeorgiaState(station, stationSite, floyd.eastFace);
        world.group.add(platforms.group);
      }
    });
    // Fill the schedule's service-day and terminal caches between boot stages.
    // The frame still samples the current clock and live feed for every pose.
    if (__CITY_STRIP__ && warmPaper) await build('train schedule', () => { options.trains(); });
    const deckLights = grid && slabApplies(grid.manifest);
    await build('lights', () => world.buildLights(terrain?.board, terrain && onSlab(grid!.manifest, terrain.groundAt),
      terrain ? (x,z) => inConnectorLanes(x,z) || (!!deckLights && underSouthRamp(x,z)) : undefined));
  } catch (err) {
    disposeBoard();
    throw err;
  }
  const buildMs = Object.values(stages).reduce((sum, ms) => sum + ms, 0);
  options.progress?.('Drawing downtown…');

  // ---- renderer -------------------------------------------------------------------------
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !low, powerPreference: 'high-performance' });
  } catch (err) {
    disposeBoard();
    throw err;
  }
  renderer.info.autoReset = false;
  renderer.localClippingEnabled = true;
  const foldPrograms = !perfOverrides.nopass.has('program-fold');
  const disposeShadowClip = foldPrograms ? foldShadowClipPrograms(renderer) : undefined;
  // The tier's (or ?perf&pr's) ratio for the display City is on now; see watchPixelRatio below.
  const wantedPixelRatio = () => perfOverrides.pixelRatio ?? (low ? 1 : Math.min(devicePixelRatio, 2));
  renderer.setPixelRatio(wantedPixelRatio());
  renderer.shadowMap.enabled = perfOverrides.shadow !== 'off';
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  // Hidden (layout kept) until City's first render: the setup below yields a painted frame
  // (breathe), and an undrawn canvas paints black over the map or the paper plate.
  renderer.domElement.style.visibility = 'hidden';
  perf.phase('city:renderer');

  const scene = new THREE.Scene();
  if (__CITY_STRIP__ && bridge) scene.add(bridge.root);
  // `?perf&freeze=off` keeps three.js recomposing every static matrix each frame, for A/B runs.
  const freezeOn = !(perfEnabled && new URLSearchParams(location.search).get('freeze') === 'off');
  if (freezeOn) freezeSelf(scene);
  let staticFrozen = !freezeOn;
  // `?perf&empty=draw` keeps drawing meshes with no vertices (city/empty-draws.ts), for A/B runs.
  const keepEmpty = perfEnabled && new URLSearchParams(location.search).get('empty') === 'draw';
  let emptyHidden = false;
  const bg = new THREE.Color('#e7e2d8');
  scene.background = bg;
  scene.fog = new THREE.Fog('#e7e2d8', 5000, 12000);
  scene.add(world.group);
  // The tree rollout's species, one batch for every board row (trees/rollout-city.ts).
  scene.add(rolloutBatch.group);
  if (terrain && transport) scene.add(terrain.group, transport.group);
  // Every board's bridge supports, as one instanced mesh (terrain/piers.ts).
  const lampPosts = world.group.getObjectByName('Street lamp posts') as THREE.InstancedMesh | undefined;
  const piers = createPierMesh(lampPosts?.material as THREE.Material | undefined);
  scene.add(piers.group);
  if (cut && grid) scene.add(cutFloor(grid));
  // Trim content to the board, retaining the ground, cut edge and walnut lip.
  const edgePlanes = (box: typeof b) => [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -box.minX),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), box.maxX),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -box.minZ),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), box.maxZ),
  ];
  const edges = edgePlanes(b);
  const perimeter = mosaic && edgePlanes(mosaic.bounds);
  function clipScenery(group: THREE.Object3D, planes: THREE.Plane[]) {
    group.traverse(o => {
      const material = (o as THREE.Mesh).material;
      for (const mat of Array.isArray(material) ? material : material ? [material] : []) {
        mat.clippingPlanes = planes;
        mat.clipShadows = true;
      }
    });
  }
  const clipped = world.group.children.slice(terrain ? 1 : 3);
  if (terrain && transport) clipped.push(terrain.scenery, transport.group);
  for (const child of clipped) clipScenery(child, edges);
  // Keep the downtown trees rooted on their own board, but let their crowns overhang the
  // southern edge once it becomes an interior join. Leave the clip on transport and buildings.
  if (low && mosaic && terrain) cullRowBatches(terrain.board, terrain.scenery);
  const downtownTreeEdges = mosaic && terrain ? edges.map(plane => plane.clone()) : undefined;
  if (terrain && downtownTreeEdges) for (const tree of terrain.scenery.children) {
    if (tree.userData.perf === 'trees') clipScenery(tree, downtownTreeEdges);
  }
  const colors = new Map(rf.routes.filter(r => r.mode === 'heavy_rail').map(r => [r.id, r.color]));
  // Trains clip to their own copy of the board edges, so the east area can open them alone.
  const trainEdges = edges.map(p => p.clone());
  let northLine: ReturnType<typeof createNorthLine>;
  // The ghost-only North Line tunnel (north-ghost.ts): built once the placeholder's ground is in, and
  // again on the drawn North Line's mouth when its row mounts, so a train crosses it without a step.
  let northGround: ((x: number, z: number) => number | null) | null = null;
  let northGhostMouth: object | null = null;
  function mountNorthGhost() {
    if (!northGround || !mosaic) return;
    const mouth = northLine?.mouth;
    if (northGhostMouth !== null && northGhostMouth === (mouth ?? null)) return;
    // It starts where downtown's tunnel stops (its padded alignment runs past the board edge, past
    // Civic Center), at that track's height, so the two never overlap or step.
    let southZ = b.minZ, southY: number | undefined;
    for (const t of marta) for (const s of [0, t.line.length]) {
      const p = t.line.at(s);
      if (p.z < southZ && p.x > 250 && p.x < 500) { southZ = p.z; southY = t.elev(s); }
    }
    const al = northGhostAlignment(rf, makeProjector(manifest.origin), northGround, southZ, mouth, southY);
    if (!al) return;
    northGhostMouth = mouth ?? null;
    // The square board as built (board=square ends at z −1700, without the Midtown rows).
    const reach = mosaic.bounds;
    trains.addGhostAlignments([al], reach, edgePlanes(reach));
  }
  const trains = new CityTrains(marta, manifest, trainBounds, colors, trainEdges, cut);
  // A ghosted train shows its line's whole tunnel: the alignments its route's shapes run on.
  trains.setRoutePaths(rf.paths);
  // Atlanta Streetcar: Siemens S70s on the published schedule, drawn where a board is mounted.
  const streetcar = createStreetcarCars(rf, manifest.origin, (x, z) => {
    for (const { bounds: r, height } of streetcarSurface)
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return height(x, z);
    return null;
  }, []);
  const scenery = scene.children.slice();
  // Added after the scenery snapshot, so a streetcar never occludes its own pick.
  scene.add(streetcar.group);
  scene.add(trains.group);
  // Ghost tunnels and the selected vehicle's x-ray (city/ghosts.ts). `?perf&ghost=off` for A/B runs.
  const ghosts = (perfEnabled || import.meta.env.DEV) && query.get('ghost') === 'off' ? null : new CityGhosts();
  if (ghosts) {
    scene.add(ghosts.group);
    trains.ghosts = ghosts;
    // `?perf&ghoststations=off` (also in dev): #737's ghosts without platforms or estimated depth, for A/B runs.
    if (!((perfEnabled || import.meta.env.DEV) && query.get('ghoststations') === 'off')) {
      trains.setStations(undergroundStations as StationLevel[]);
      if (options.stopDistances) trains.setStationBerths(stationBerths(rf, makeProjector(manifest.origin), undergroundStations as StationLevel[], options.stopDistances));
    }
    // The North Line in tunnel under Midtown (city/north-ghost.ts): ghosts and its stations'
    // platforms, on the square board, once the placeholder's ground grids are in.
    // `?perf&northghost=off` (also in dev) leaves it out, for A/B runs.
    if (mosaic && !((perfEnabled || import.meta.env.DEV) && query.get('northghost') === 'off')) {
      void placeholderLoad.then(loaded => {
        if (!loaded || cityDisposed) return;
        northGround = placeholderGround(loaded.data);
        mountNorthGhost();
      });
    }
    // After the scene's transparent objects, with its lights still bound (same program key).
    scene.onAfterRender = (r, sc, cam) => ghosts.draw(r, sc as THREE.Scene, cam);
  }
  // Independent of row residency: mounting a row must never move a passage on the clock.
  const eastLine = mosaic?.east && square && grid ? square : undefined;
  // Freight shares the mounted north limit. The east limit includes far
  // track, with the route intervals cutting out any still-white row.
  const terminal = mosaic && grid ? (end: number) => new TerminalRoute(end,
    id => mosaic.areas.has(id) || !!eastFar?.shows(id),
    (id, x, z) => {
      const area = mosaic.areas.get(id);
      if (id === 'east-s9' || id === 'east-s10') {
        const rail = fittedRail('osm:way:144595771', x, z);
        if (rail !== null) return rail;
        const ground = area?.groundAt(x, z) ?? eastFar?.railGround(id, x, z);
        return ground == null ? null : ground + .13;
      }
      const ground = area?.groundAt(x, z);
      if (ground == null) return null;
      return (id === 'king' ? grantFormation(x, ground, grid!.manifest.vertical.sceneZeroNavd88M) : ground) + .13;
    }) : undefined;
  const freight = transport?.freightTreads.length ? new CityFreight(transport.freightTreads,
    terminal ? [edges[0], new THREE.Plane(new THREE.Vector3(-1, 0, 0), mosaic!.bounds.maxX), perimeter![2], edges[3]] : edges,
    low, terminal) : undefined;
  const eastLimit = mosaic?.bounds.maxX ?? eastBounds.maxX;
  function fittedRail(id: `osm:way:${number}`, x: number, z: number) {
    const row = mosaic?.patches.get(z > 280 ? 'east-s10' : 'east-s9');
    return eastLine?.fittedHead(row?.railTracks?.get(id), x) ?? null;
  }
  function railGround(x: number, z: number) {
    if (x <= eastBounds.maxX) return east?.groundAt(x, z) ?? null;
    if (!mosaic) return null;
    x = Math.min(x, eastLimit);
    const id = z > 280 ? 'east-s10' : 'east-s9';
    return mosaic.areas.get(id)?.groundAt(x, z) ?? eastFar?.railGround(id, x, z) ?? null;
  }
  // Headlight pools on the road and track ahead of every lit vehicle at night, High only (Low is at its
  // program budget). One instanced draw for all producers; the hidden template compiles it at boot.
  // Capacity covers every producer's maximum: road traffic caps, 64 buses, trains, streetcars, freight.
  // Dev: ?pools=0 turns them off for matched before/after stills from one build.
  const lightPools = low || (import.meta.env.DEV && query.get('pools') === '0') ? null
    : new HeadlightPools(typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__ && query.get('laneflow') === '1' ? 1200 : 640);
  if (lightPools) scene.add(lightPools.mesh, lightPools.template);
  if (freight) scene.add(freight.group);
  // Freight under the covered spans as rust ghosts (illustrative, like the cars). `?freightghost=` (dev
  // or ?perf): `real` draws each car kind's own shape (a batch per kind), `off` none; default proxy boxes.
  const freightGhostMode = (perfEnabled || import.meta.env.DEV) ? query.get('freightghost') : null;
  const freightGhosts = !!freight && freightGhostMode !== 'off';
  if (freight && freightGhosts) {
    freight.ghostMode = freightGhostMode === 'real' ? 'real' : 'proxy';
    freight.setCovered(coveredFreight);
  }
  // Live buses on the drawn streets: terrain-painted ground and exact bridge treads, or the
  // flat board's ribbons when there is no measured ground.
  const busStreets = busRuns(vd, !!(grid && vd.terrainTransport));
  const stripBusKit = __CITY_STRIP__ && bridge && await import('./tiles/ground-traffic');
  const flatY = (x: number, z: number) => world.ground(x, z) + 0.2;
  const awaitingBusRoad = (x: number, z: number) => !!(__CITY_STRIP__ && bridge &&
    (mosaic?.unmountedAt(x, z) || (!bridge.ready && openingStrip?.contains(x, z))));
  const buses = new CityBuses({
    runs: busStreets,
    // Use the snapped street for the body and both ends of the headlight
    // pool. Elliott Street stays on the ground below the boulevard ramp.
    groundAt: terrain ? roadOnSlab(grid!.manifest, (x, z) => terrain!.groundAt(x, z)) : flatY,
    deckAt: transport ? roadOnSlab(grid!.manifest, transport.deckAt) : (x, z) => Math.max(0.2, flatY(x, z)),
    origin: manifest.origin,
    bounds: b,
    joinZ: stripBusKit ? stripBusKit.busStreetBounds.seamZ : undefined,
    timetableRoadPending: awaitingBusRoad,
  });
  const removeBusRoads = new WeakMap<SeamArea, () => void>();
  const busBounds = { ...b };
  let busRoadWait: { id: string; since: number } | undefined;
  const busEdges = edgePlanes(busBounds);
  const extendBusBounds = (box: typeof b) => {
    busBounds.minX = Math.min(busBounds.minX, box.minX);
    busBounds.maxX = Math.max(busBounds.maxX, box.maxX);
    busBounds.minZ = Math.min(busBounds.minZ, box.minZ);
    busBounds.maxZ = Math.max(busBounds.maxZ, box.maxZ);
    edgePlanes(busBounds).forEach((plane, i) => busEdges[i].copy(plane));
  };
  const stripBusFloor = __CITY_STRIP__ && bridge && stripBusKit
    ? stripBusKit.edgeHeights(bridge.streetHeight, row => mosaic?.areas.get(row) ?? eastFar?.streetGrid(row))
    : undefined;
  if (stripBusFloor && stripBusKit) {
    const { busStreetBounds, stripBusRoads, busStreetHeight } = stripBusKit;
    // Bus snap geometry exists while Midtown switches between its two forms.
    // The published terrain determines whether a pose can actually be drawn.
    buses.addRoads({ bounds: busStreetBounds, runs: stripBusRoads(),
      surface: (x, z) => busStreetHeight(stripBusFloor.height, x, z, !!bridge.way) });
    extendBusBounds(busStreetBounds);
  }
  (buses.mesh.material as THREE.Material).clippingPlanes = busEdges;
  scene.add(buses.mesh);
  const hourly = trafficData?.hourly;
  const trafficOptions = terrain && Array.isArray(hourly?.weekday) && Array.isArray(hourly?.weekend)
    ? { city: vd, quality, hourly, clippingPlanes: edges,
        // A model car never drives through a live bus or a drawn streetcar: it skips that frame.
        busOccupies: (x: number, y: number, z: number, lengthM: number, headingRad: number) =>
          buses.occupies(x, y, z, lengthM, headingRad) || streetcarCovers(streetcar, x, y, z, lengthM, headingRad),
        roadHeight: roadOnSlab(grid!.manifest, cityRoadHeight(vd, terrain.groundAt, transport?.deckAt, !!cut)) }
    : undefined;
  if (trafficOptions) await inTasks(fleetSteps('connector', quality));
  // High: highway cars carry on past x 1820 into the strip (#1484). Only camera builds can turn them off.
  let through: import('./tiles/freeway-traffic').ThroughFleet | undefined;
  const pastDowntown: import('./tiles/freeway-traffic').Drawn = { viaduct: () => false, strip: () => !!(bridge?.ready && bridge.runtime.atlas?.road), west: () => false, westBoard: () => false, westHeight: () => null };
  if (__CITY_STRIP__ && bridge && trafficOptions && !low &&
      !(typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__ && query.get('freewayTraffic') === '0')) {
    const [{ throughFleet }, { westDeckHeight }] = await Promise.all([import('./tiles/freeway-traffic'), import('./i85-west')]);
    // R16's far form while its board is out, and the board itself until this layer is rebuilt with it.
    pastDowntown.westHeight = (x, z, road) => {
      const board = mosaic?.patches.get('r16')?.connectorBoard;
      return board ? board.roadHeight(x, z, road) : westDeckHeight(x, z);
    };
    through = await inTasks(throughFleet(pastDowntown));
  }
  // More cars (#1638), camera builds with ?laneflow=1 only: the highways' cars are dealt once for the whole board.
  let flow: import('./freeway-flow').FreewayFlow | undefined, flowTraffic: import('./freeway-flow').FreewayTraffic | undefined;
  const flowPlanes = edges.map(plane => plane.clone());
  if (typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__ && trafficOptions && through && query.get('laneflow') === '1') {
    const { freewayFlow, FreewayTraffic } = await import('./freeway-flow');
    flow = await inTasks(freewayFlow(through));
    flowTraffic = new FreewayTraffic({ ...trafficOptions, clippingPlanes: flowPlanes }, flow, await inTasks(flow.on([vd.bounds])));
  }
  let traffic: RoadTraffic | undefined = flowTraffic ?? (trafficOptions && new ConnectorTraffic(through ? { ...trafficOptions, through } : trafficOptions));
  /** Set when an area mounts: ground and joins may change, so cached car heights refresh next frame. */
  let trafficHeightsStale = false;
  const trafficRejoin = new LatestBuild();
  /** Rejoin Connector traffic across the mounted boards: in a page that builds in steps, a share of
   * each frame from the next one, so no mount carries it. The old cars stay until it is done. */
  function extendConnectorTraffic() {
    trafficHeightsStale = true;
    if (!trafficOptions) return;
    trafficRejoin.start(joinConnectorTraffic).catch(error => console.warn('City: traffic rejoin failed', error));
  }
  /** The traffic's clip: downtown's edges, reaching to whatever else is mounted now. */
  function fitTrafficPlanes(planes: THREE.Plane[]) {
    edges.forEach((edge, i) => planes[i].copy(edge));
    if (east) planes[1].constant = east.bounds.maxX;
    for (const { bounds: r } of mosaic?.areas.values() ?? []) {
      planes[1].constant = Math.max(planes[1].constant, r.maxX);
      planes[2].constant = Math.max(planes[2].constant, -r.minZ);
      planes[3].constant = Math.max(planes[3].constant, r.maxZ);
    }
  }
  /** The running Connector traffic's clip planes, shared with its materials. */
  let trafficPlanes: THREE.Plane[] | undefined = flowTraffic && flowPlanes;
  /**
   * Streaming unmounts: the area's cars are clipped away at once, and the rebuild without it (Midtown's
   * arterials still in one task) waits until the camera is still, but no longer than TRAFFIC_WAIT_MS: a followed vehicle keeps the camera moving for as long as it lasts,
   * and the old traffic holds the unmounted area's roads and heights.
   */
  function rebuildTrafficWhenQuiet(id: string) {
    if (trafficPlanes) fitTrafficPlanes(trafficPlanes);
    // Their headlight pools go with them (the arterials' cars are clipped to `perimeter`, already moved).
    if (traffic) traffic.poolPlanes = trafficPlanes ?? null;
    if (midtownArterials) midtownArterials.poolPlanes = perimeter || null;
    trafficHeightsStale = true;
    // A rejoin under way holds the unmounted area; the one below (or a later mount's) replaces it. An
    // arterial rebuild holds only arterial rows, so only losing one of those stops it.
    trafficRejoin.cancel();
    if (trafficRow(id)) { midtownBuild++; midtownRejoin.cancel(); }
    const asked = performance.now();
    const later = () => {
      const left = Math.max(1, asked + TRAFFIC_WAIT_MS - performance.now());
      if (typeof window.requestIdleCallback === 'function') deferIdle(run, Math.min(5000, left));
      else setTimeout(run, Math.min(500, left));
    };
    const run = () => {
      // A mount since has rebuilt a layer for what is mounted now, or is doing so.
      const connector = !trafficRejoin.startedSince(asked), arterials = trafficRow(id) && !midtownRejoin.startedSince(asked);
      if (eastController.signal.aborted || (!connector && !arterials)) return;
      const moving = sliceInput.dragging || performance.now() - sliceInput.inputAt < SHARE.idleAfterMs;
      if (moving && performance.now() - asked < TRAFFIC_WAIT_MS) { later(); return; }
      if (connector) extendConnectorTraffic();
      if (arterials) void extendMidtownArterials([id]);
    };
    later();
  }
  function* joinConnectorTraffic(): Build<void> {
    if (!trafficOptions || eastController.signal.aborted) return;
    // The boards mounted when the rebuild starts: any mount or unmount after this replaces it.
    const clippingPlanes = edges.map(p => p.clone());
    const neighbors = [east, north, ...(mosaic?.patches.values() ?? [])].flatMap(a => a ? [a.connectorBoard] : []);
    if (flow && flowTraffic) {
      const spans = yield* flow.on([trafficOptions, ...neighbors].map(board => board.city.bounds));
      if (eastController.signal.aborted) return;
      fitTrafficPlanes(flowPlanes);
      flowTraffic.mount([trafficOptions, ...neighbors], spans);
      return;
    }
    const options = { ...trafficOptions, neighbors, clippingPlanes,
      ...(through ? { through } : {}) };
    yield* fleetSteps('connector', quality);
    const routes = yield* ConnectorTraffic.routeSteps(options);
    if (through) {
      yield 'through lanes';
      through.on([trafficOptions, ...neighbors].map(board => board.city.bounds));
    }
    yield 'connector layer';
    if (eastController.signal.aborted) return;
    fitTrafficPlanes(clippingPlanes);
    const joined = new ConnectorTraffic(options, routes);
    traffic?.dispose();
    traffic = joined;
    trafficPlanes = clippingPlanes;
    scene.add(joined.group);
  }
  // Midtown's arterials join as their rows mount: HPMS volumes, illustrative positions.
  let midtownArterials: import('./midtown-arterial-traffic').MidtownArterialTraffic | undefined;
  let midtownBuild = 0;
  const midtownRejoin = new LatestBuild();
  function trafficRow(id: string) { return id === 'r16' || Object.hasOwn(midtownRowBounds, id); }
  async function extendMidtownArterials(added: Iterable<string>, opening = false) {
    if (!trafficOptions || !mosaic) return;
    // A direct strip landing may have no Midtown rows at all. Do not
    // allocate a street layer before the base ticket has been admitted.
    const street = __CITY_STRIP__ && bridge?.ready ? bridge.streets.midtown : undefined;
    if (!opening && ![...added].some(trafficRow)) return;
    const build = ++midtownBuild;
    const { MidtownArterialTraffic } = await import('./midtown-arterial-traffic');
    if (build !== midtownBuild || eastController.signal.aborted) return;
    const { city: _city, roadHeight: _height, ...shared } = trafficOptions;
    midtownRejoin.start(function* (): Build<void> {
      if (!mosaic || eastController.signal.aborted) return;
      const boards = [...mosaic.patches].filter(([id]) => trafficRow(id))
        .map(([row, a]) => ({ row, ...a.connectorBoard }));
      yield* fleetSteps('midtown', quality);
      const routes = yield* MidtownArterialTraffic.routeSteps(boards);
      yield 'arterial layer';
      if (eastController.signal.aborted) return;
      // Share the four-plane shader variants with downtown. The perimeter moves as rows mount.
      const next = new MidtownArterialTraffic({ ...shared, clippingPlanes: perimeter,
        ...(__CITY_STRIP__ && street ? { street } : {}) }, boards, routes);
      midtownArterials?.dispose();
      midtownArterials = next;
      scene.add(next.group);
    }).catch(error => console.warn('City: arterial rebuild failed', error));
  }
  const corridors = trafficOptions && loadArterials(arterialData, vd).corridors;
  const movingBlocks = trafficOptions && options.scheduledStreetcarsAt
    ? streetcarTraffic(rf, manifest.origin, options.scheduledStreetcarsAt, (x,z) => {
      for (const { bounds:r, height } of streetcarSurface)
        if (x>=r.minX && x<=r.maxX && z>=r.minZ && z<=r.maxZ) return height(x,z);
      return null;
    }, trafficOptions.roadHeight) : undefined;
  const trafficView = new THREE.Frustum(), trafficViewMatrix = new THREE.Matrix4();
  // Downtown's arterial cars (with the streetcars' moving blocks) are built once colour shows, in
  // tasks, so they hold up neither the first frame nor the reveal nor a frame after it: the cars
  // join a moment after the city shows, placed by the same clock (startArterials, from the frame loop).
  let arterials: ArterialTraffic | undefined;
  let arterialsStarted = false;
  const startArterials = () => {
    if (arterialsStarted || cityDisposed || options.signal?.aborted) return;
    arterialsStarted = true;
    if (!trafficOptions || !corridors?.length) return;
    // In tasks of ~40 ms, so the layer never holds a frame back on a phone (A16: one 0.9-1.2 s gap after ready, built whole).
    // The layer, then its streetcar queues replayed to the scene clock (road-traffic.ts primeQueues).
    const opts = { ...trafficOptions, arterials: corridors, movingBlocks,
      mastAt: grid && slabApplies(grid.manifest) ? gulchMast : undefined };
    const build = function* () { const built = yield* ArterialTraffic.steps(opts); yield* built.primeQueues(options.clockMs()); return built; };
    runInTasks(build(), 40, options.signal).then(async built => {
      if (cityDisposed) { built.dispose(); return; }
      // Hidden until the prewarmer has drawn it on its scratch layer (core/prewarm.ts upload): its
      // programs compile and its buffers upload in prewarm steps, a frame apart, not in the frame the
      // cars first show with their first update (test:perf low-north: one 305-322 ms task after ready).
      built.group.visible = false;
      scene.add(built.group);
      if (prewarmer) await prewarmer.upload(built.group);
      if (cityDisposed) { scene.remove(built.group); built.dispose(); return; }
      built.group.visible = true;
      arterials = built;
      perf.phase('arterials:shown');
      // Their shadow-depth programs, and night variants, the usual way.
      requestPrewarm();
    }, error => { if (!options.signal?.aborted) console.warn('City: arterial traffic failed', error); });
  };
  if (traffic) scene.add(traffic.group);
  const reducedPeople = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const parkPeople = perfOverrides.parksOff ? undefined : new ParkPeople(low, reducedPeople);
  let stripPeopleLoad: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  const figures = terrain && travellers.length ? new StreetFigures(travellers, onSlab(grid!.manifest, terrain.groundAt), low,
    midtown ? (x,z) => mosaic?.areas.get('midtown-upper')?.groundAt(x,z) ?? null : undefined, parkPeople, __CITY_STRIP__ && !!bridge) : undefined;
  if (figures) scene.add(figures.group);
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;

  // The studio table under the diorama.
  const tableMat = new THREE.MeshLambertMaterial({ color: '#d8d2c6' });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), tableMat);
  table.rotation.x = -Math.PI / 2;
  table.position.set(cx, (terrain?.bottomY ?? -18) - 6.05, cz);
  table.name = 'Studio table';
  // The plinth ends the model. Keep distant city shadows off the studio backdrop.
  table.receiveShadow = false;
  // Summer haze warms the fog over the city and stops there: the table takes the backdrop's own
  // colour as its fog, so the two still match (Sam, 2026-12-14). A uniform swap, so no new program.
  const cityFog = new THREE.Color();
  table.onBeforeRender = () => { const f = scene.fog as THREE.Fog | null; if (f) { cityFog.copy(f.color); f.color.copy(bg); } };
  table.onAfterRender = () => { (scene.fog as THREE.Fog | null)?.color.copy(cityFog); };
  scene.add(table);

  const hemi = new THREE.HemisphereLight('#e4ecf7', '#a48d72', 1.5);
  const sun = new THREE.DirectionalLight('#fff1da', 2.8);
  sun.castShadow = true;
  // The shadow box follows the camera's target, so shadows stay sharp wherever you look. Its strength
  // fades toward its edges, and on High it grows with the orbit (shadow-box.ts).
  // The drawn box's half-width, m.
  let reach = stepShadowBox(sun.shadow, 0, 90, low, low ? LOW_REACH_M : NEAR_REACH_M);
  const sc = sun.shadow.camera;
  sc.near = 100;
  sc.far = 4000;
  const shadowSize = typeof perfOverrides.shadow === 'number' ? perfOverrides.shadow : low ? 1024 : 4096;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const cityShadowBias = -0.0016, cityShadowNormalBias = 1.2;
  sun.shadow.bias = cityShadowBias;
  sun.shadow.normalBias = cityShadowNormalBias;
  scene.add(hemi, sun, sun.target);

  const rain = new Rain(low ? 4000 : 9000, 2400, 450);
  const snow = new Snow(low ? 2500 : 6000);
  const lightning = createLightning();
  const bolt = new Bolt(rain.mesh.material as THREE.ShaderMaterial);
  scene.add(rain.mesh, snow.mesh, bolt.mesh);
  let boltStrike = 0, boltStruck = false;
  /** The middle of the rain's and snow's box this frame. */
  const weatherAt = new THREE.Vector3();
  /** ?perf and dev only: holds a flash at this level, for a still. null: the schedule runs. */
  let heldFlash: number | null = null;
  if (perfEnabled || import.meta.env.DEV) Object.assign(window, { __strike: (level: number | null) => { heldFlash = level; if (level !== null) boltStrike = -1; } });

  // ---- camera ---------------------------------------------------------------------------
  const drive = underpassDrive(query, vd);
  const camera = new THREE.PerspectiveCamera(drive ? 66 : 22, 1, drive ? 0.18 : 20, midtown ? 40000 : 20000);
  let refreshedSun = false;
  const installSunShadowGate = () => gateSunShadows(renderer.shadowMap, sun, camera, () => {
    refreshedSun = true;
    perf.shadowUpdate();
  });
  installSunShadowGate();
  const onContextRestored = () => {
    // Three installs a fresh WebGLShadowMap when the renderer's context is restored.
    installSunShadowGate();
    renderer.shadowMap.needsUpdate = true;
  };
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);
  if (__CITY_STRIP__ && bridge) bridge.runtime.treeView = {
    camera, changed: () => { renderer.shadowMap.needsUpdate = true; },
  };
  const controls = new OrbitControls(camera, renderer.domElement);
  let streetBusTriangles = 0;
  // Both tiers run through traffic. Only camera builds can disable it.
  if (__CITY_STRIP__ && bridge && trafficOptions &&
      !(typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__ && query.get('groundTraffic') === '0')) {
    const { groundPlan, controlledSpots, edgeHeights } = await import('./tiles/ground-traffic');
    const join = typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__ && query.get('groundTraffic') === '1';
    const floor = join ? edgeHeights(bridge.streetHeight, row => mosaic?.areas.get(row) ?? eastFar?.streetGrid(row)) : {
      revision: () => bridge.streetHeight.revision,
      height: (x:number,z:number) => bridge.streetHeight.at(x,z,'ground'),
    };
    bridge.streets.midtown = groundPlan(quality, { target: () => controls.target, ...floor }, join);
    if (quality === 'low') bridge.streets.midtown.triangleLimit =
      () => bridge.runtime.selection.lowStreetCarTriangles(streetBusTriangles);
    else bridge.streets.midtown.headsChanged = courses => bridge.runtime.excludeTrafficHeads(controlledSpots(courses));
  }
  controls.enableDamping = true;
  controls.dampingFactor = DAMPING_PER_60HZ_FRAME;
  // `?camera=legacy` keeps the per-frame (frame-rate dependent) smoothing, for one release.
  const legacyCamera = new URLSearchParams(location.search).get('camera') === 'legacy';
  // `?camera=direct`: drags track the pointer 1:1 and inertia starts on release from
  // the pointer's last velocity, as map apps do; mouse-wheel zoom steps ease in (city/map-gestures.ts).
  const directCamera = !legacyCamera && new URLSearchParams(location.search).get('camera') === 'direct';
  const orbitInternals = controls as unknown as { state: number; _panOffset: THREE.Vector3; _sphericalDelta: THREE.Spherical };
  const directDrag = directCamera ? bindDirectDrag(controls, DAMPING_PER_60HZ_FRAME) : undefined;
  // OrbitControls calls update() from its own pointer and wheel handlers too, and each call took
  // a damping step: the smoothing then depended on how often input arrived. Outside the frame
  // loop an update still applies everything immediate (zoom, a set view) but advances no damping;
  // the frame loop advances it once per frame, by the time that elapsed.
  let cameraFrame = false;
  if (!legacyCamera) {
    const update = controls.update.bind(controls);
    controls.update = (deltaTime?: number | null) => {
      if (cameraFrame) return update(deltaTime);
      const factor = controls.dampingFactor;
      controls.dampingFactor = 0;
      try { return update(deltaTime); } finally { controls.dampingFactor = factor; }
    };
  }
  controls.minPolarAngle = THREE.MathUtils.degToRad(20);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(72);
  controls.minDistance = minOrbitDistance(query, import.meta.env.DEV);
  // A closer dev orbit needs a nearer clip plane, or the subject is cut away.
  if (controls.minDistance < ORBIT_MIN && !drive) { camera.near = Math.min(camera.near, controls.minDistance / 4); camera.updateProjectionMatrix(); }
  controls.maxDistance = midtown ? 32000 : mosaic ? 11000 : 6500;
  controls.screenSpacePanning = false;
  controls.keys = { LEFT: '', UP: '', RIGHT: '', BOTTOM: '' }; // the shell owns the keyboard
  const squareButton = mosaic ? document.createElement('button') : undefined;
  let eastLoading = false;
  let eastFailed = false;
  let pendingEastTarget: { x: number; z: number } | undefined;
  let northLoading = false, northFailed = false;
  let wholeBoardRequested = false;
  let priorityFiles = options.preload;
  let priorityTimeout: ReturnType<typeof setTimeout> | undefined;
  if (mosaic) mosaic.onPriorityReleased = resumeBackground;
  function cancelPriorityWork() {
    clearTimeout(priorityTimeout);
    priorityFiles?.abort();
  }
  options.signal?.addEventListener('abort', cancelPriorityWork, {once:true});
  function prioritize(x:number,z:number) {
    if (!rectangle || !mosaic || !square || options.follow?.active) return;
    const strip = __CITY_STRIP__ && openingStrip?.contains(x,z) && !bridge?.ready;
    const row = mosaic.unmountedAt(x,z);
    if (!strip && !row) { finishPriority(); return; }
    const direct = __CITY_STRIP__ && directCover && row && !strip ? mosaic.directChain(row) : undefined;
    const chain = strip ? [] : direct ?? square.cameraChain(x,z);
    if (!strip && !chain.length) return;
    if (mosaic.priority && chain.length === mosaic.priority.size && chain.every(id => mosaic.priority!.has(id))) return;
    mosaic.priority = new Set(chain);
    clearTimeout(priorityTimeout);
    priorityTimeout = setTimeout(finishPriority, 60_000);
    // A repeated search does not retry a failed dependency. Its notice is
    // already up, so no second failure callback will release this hold.
    for (const key of areaFailures.keys()) {
      if (retryable(key) && mosaic.dependsOn(key)) { finishPriority(); return; }
    }
    if (!priorityFiles || priorityFiles !== options.preload || !opening || x !== opening.x || z !== opening.z || priorityFiles.signal.aborted) {
      priorityFiles?.abort();
      priorityFiles = new AbortController();
      square.preloadChain(DATA, chain.filter(id=>!mosaic.areas.has(id)), priorityFiles.signal);
    }
  }
  function finishPriority() {
    mosaic?.finishPriority();
  }
  function resumeBackground() {
    if (!mosaic) return;
    cancelPriorityWork();
    if (!wholeBoardRequested) return;
    // Wait for the mount or retarget to publish the latest camera.
    queueMicrotask(() => {
      if (eastController.signal.aborted || mosaic.priority) return;
      mosaic.rerun();
      approachEast(1400,0);
      approachNorth(1400,0);
    });
  }
  let pendingNorthTarget: { x: number; z: number } | undefined;
  let showPaper = false;
  function updatePlinth(next: NonNullable<typeof eastPlinth>) {
    if (eastPlinth) {
      eastPlinth.removeFromParent();
      eastPlinth.geometry.dispose(); eastPlinth.material.dispose();
    }
    if (downtownPlinth) downtownPlinth.visible = false;
    if (__CITY_STRIP__ && bridge && !bridge.ready && showPaper) {
      const paper = loadingGround(next.material,bridge.mask,bridge.runtime.selection);
      if (paper) next.add(paper);
    }
    eastPlinth = next;
    scene.add(next);
  }
  /** Behind ?east=1 each area clips to its own span of the mounted ground (square-mosaic spanClip). */
  const ownClips = new WeakMap<object, THREE.Plane[]>();
  function mosaicBase() {
    civicTrainEdge(trainBounds, trainEdges[2], b.minZ, mosaic!.areas.get('north-band')?.bounds.minZ);
    if (downtownTreeEdges) downtownTreeEdges[3].constant = mosaic!.areas.get('south-band')?.bounds.maxZ ?? b.maxZ;
    const rects = Array.from(mosaic!.areas.values(), a => a.bounds);
    if (streamEast) for (const area of mosaic!.areas.values()) {
      const planes = ownClips.get(area);
      if (planes) edgePlanes(square!.spanClip(area.bounds, rects)).forEach((plane, i) => planes[i].copy(plane));
    }
    // Follow the mounted footprint, so a row that is missing or failed leaves no crowns over the table.
    if (perimeter) edgePlanes(square!.mountedBounds(rects)).forEach((plane, i) => perimeter[i].copy(plane));
    if (__CITY_STRIP__ && bridge && (bridge.ready || showPaper)) {
      const [minX,minZ,maxX] = bridge.mask;
      return square!.mosaicPlinth([{minX,minZ,maxX,maxZ:mosaic!.southEdge}],terrain!.bottomY);
    }
    return square!.mosaicPlinth(rects, terrain!.bottomY);
  }
  // Set once the prewarm scheduler exists (below); an area mounting before then is covered by its first run.
  let requestPrewarm = () => {};
  let prewarmer: Prewarmer | undefined;
  let colourShown = !options.whiteModel;
  let prewarmDone = false;
  let checkedHeldStreetcarProgram = false;
  let paperAllowance = paperWarmAllowanceMs(null);
  let colourDeadline = 0, paperDone = false;
  /** The bare limbs' mask program, one quiet frame after the boot prewarm (FoliageMaskPass.warm). */
  let maskWarm = false;
  let prewarmBatch = 2;
  let bloomWarmFrames = 0;
  // setNight gating (environment()); `?perf&night=every` applies it every frame, for A/B runs.
  const nightEveryFrame = perfEnabled && query.get('night') === 'every';
  let nightDirty = true;
  let nightApplied = NaN;
  let nightGeometries = -1;
  let nightFrames = 0;
  /** A board's park paths, built a share of each frame after it mounts (park-people.ts). */
  const parkAreas = new Map<string, unknown>();
  function addParkRoutes(id: string, owner: unknown, city: TerrainCity, groundAt: (x: number, z: number) => number | null) {
    if (!parkPeople || !PARK_BOARDS.includes(id)) return;
    parkAreas.set(id, owner);
    const steps = parkRouteSteps(city, groundAt, low);
    const budget = sliceBudget();
    // A board unmounted while its paths were building adds none.
    const done = (routes: ParkRoute[]) => { if (parkAreas.get(id) === owner) parkPeople.setBoard(id, routes); };
    if (!budget) done(runSync(steps));
    else void runBudgeted(steps, { budgetMs: budget, stats: sliceStats }).then(done)
      .catch(error => console.warn('City: park paths failed', error));
  }
  // Downtown is not mounted through addArea: its parks follow the same ground as its walkers.
  if (terrain && grid) addParkRoutes('downtown', terrain, vd, onSlab(grid.manifest, terrain.groundAt));
  // Compile the elevated station windows with the same planes used at mount.
  function clippedRoots(area: SeamArea) {
    return area.stationWindows ? [area.scenery, area.stationWindows] : [area.scenery];
  }
  function addArea(area: SeamArea, id: string) {
    // Its placeholder dissolves into it from the next frame, then hides (or, beyond the far
    // switch, settles as its far form: the area's first update decides).
    placeholder?.reveal(id);
    (area as FarFormArea).setFarForm?.(farFormOf(id));
    requestPrewarm();
    nightDirty = true;
    // A crown rooted inside the mosaic can overhang its outer edge. Interior joins stay open.
    if (perimeter) {
      // The same four planes' worth of shader either way; only the values differ.
      const planes = streamEast ? edgePlanes(square!.spanClip(area.bounds, Array.from(mosaic!.areas.values(), a => a.bounds))) : perimeter;
      if (streamEast) ownClips.set(area, planes);
      for (const root of clippedRoots(area)) clipScenery(root, planes);
    }
    scene.add(area.group);
    if (__CITY_STRIP__ && bridge) {
      const { city } = area.connectorBoard;
      const atStripSeam = stripBusKit && area.bounds.minZ === stripBusKit.busStreetBounds.seamZ;
      removeBusRoads.set(area, buses.addRoads({ bounds: area.bounds, runs: busRuns(city, true),
        surface: (x, z, run) => {
          if (run.kind === 'bridge') return area.deckAt?.(x, z, run) ?? null;
          // A headlight may reach the strip while its bus still stands on Midtown's road.
          if (atStripSeam && z <= area.bounds.minZ) return stripBusFloor?.height(x, z) ?? null;
          return area.groundAt(x, z);
        } }));
      extendBusBounds(area.bounds);
    }
    addParkRoutes(id, area, area.connectorBoard.city, area.groundAt);
    if (!keepEmpty) hideEmptyMeshes(area.group);
    scenery.push(area.group);
    // The area is in place: its board and scenery never move again (city/freeze.ts). Its transport
    // subgroup keeps updating (freight runs in it).
    if (freezeOn) {
      freezeSelf(area.group);
      freezeStatic(area.board);
      freezeStatic(area.scenery);
    }
    const date = local(new Date(options.clockMs()));
    const epoch = holiday.epoch;
    setHoliday(date);
    setGardenLightsDate(date);
    const day = sceneryDay(date.doy);
    // A row can finish between atmosphere updates. Apply a holiday flip to boards
    // already on screen too, including the plaza tree downtown.
    if (holiday.epoch !== epoch) applySceneSeason(day, area);
    else dormancy.value = dormancyAt(day);
    area.setSeason(day);
    if (squareButton && mosaic) squareButton.textContent = mosaic.countedAreas === mosaic.areaCount
      ? 'Frame the full board' : `Show full board (${mosaic.countedAreas}/${mosaic.areaCount} areas loaded)`;
    renderer.shadowMap.needsUpdate = true;
  }
  function attachBrookwood(area: NonNullable<typeof east>) {
    if (!preparedBrookwood) {
      areaResult('brookwood-rail', 'Brookwood station model unavailable.');
      return;
    }
    if (!brookwood) {
      brookwood = preparedBrookwood;
      scene.add(brookwood.group);
      scenery.push(brookwood.structure);
    }
    const stationArea = mosaic?.areas.get('brookwood-station');
    if (stationArea) brookwood.mountLandings(stationArea.terrainAt, stationArea.terrainTriangles);
    brookwood.setNorthEdge((__CITY_STRIP__ && stationArea ? stationArea : area).bounds.minZ);
    for (const id of ['osm:way:265350477', 'osm:way:38978515']) {
      const object = area.group.getObjectByName(id);
      if (object?.parent) {
        replaced.push({parent: object.parent, object});
        object.removeFromParent();
      }
    }
    renderer.shadowMap.needsUpdate = true;
  }
  // Phone load time: building a far area blocks the main thread for seconds on a phone, which
  // starves the white model's settle frames and delays colour. While the reveal runs, a camera
  // holds far areas back, including the default whole-board request; they start once colour shows
  // (or after 8 s at most). A destination or a manual crossing onto missing ground needs its area now.
  let holdEast = false;
  let attachNorthWhite: (() => void) | undefined;
  let areasHeld = !!options.whiteModel;
  let heldAt: { x: number; z: number } | undefined;
  // R16 bare earth spans -87.6 to -34.7 m in scene coordinates.
  const northBoundsBox = square?.northStudyBounds && new THREE.Box3(
    new THREE.Vector3(square.northStudyBounds.minX, -88, square.northStudyBounds.minZ),
    new THREE.Vector3(square.northStudyBounds.maxX, -34, square.northStudyBounds.maxZ));
  const northFrustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const clipCorners = [-1, 1].flatMap(z => [-1, 1].flatMap(y => [-1, 1].map(x => new THREE.Vector3(x, y, z))));
  const worldCorners = clipCorners.map(() => new THREE.Vector3());
  const frustumFaces = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6]];
  const faceTriangle = new THREE.Triangle();
  const northVisible = () => {
    if (!northBoundsBox) return false;
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    northFrustum.setFromProjectionMatrix(viewProjection);
    if (!northFrustum.intersectsBox(northBoundsBox)) return false;
    if (northFrustum.containsPoint(northBoundsBox.min)) return true;
    // The plane-only rejection above can admit a wide row entirely outside a close view.
    // For the remaining cases, a frustum face must meet the row box.
    for (let i = 0; i < worldCorners.length; i++) worldCorners[i].copy(clipCorners[i]).unproject(camera);
    return frustumFaces.some(([a, b, c, d]) =>
      northBoundsBox.intersectsTriangle(faceTriangle.set(worldCorners[a], worldCorners[b], worldCorners[c])) ||
      northBoundsBox.intersectsTriangle(faceTriangle.set(worldCorners[a], worldCorners[c], worldCorners[d])));
  };
  // Dev: `?placeholderhold` loads no area past downtown, so the placeholder can be reviewed.
  const holdAreas = import.meta.env.DEV && query.has('placeholderhold');
  function approachMosaic(x: number, z: number, needed = false) {
    if (holdAreas) return;
    if (areasHeld && mosaic) {
      heldAt = { x, z };
      if (!needed) return;
    }
    if (mosaic) mosaic.prefetchPaused = areasHeld;
    mosaic?.approach(x, z, quality, eastController.signal, (added, target) => {
      // A south row's ground map joins the row north of it: shared filter footprint, and an 8 m
      // colour blend where the two contexts paint the edge differently. Undone when the row unmounts.
      for (const [id, row] of added) {
        if (!square!.isSouthRow(id)) continue;
        const parent = mosaic!.areas.get(square!.boardNeighbors[id][0]);
        if (!parent) continue;
        const restore = joinGroundMaps(parent.board.material.map as THREE.CanvasTexture, row.board.material.map as THREE.CanvasTexture, SOUTH_SEAM_BLEND_PX);
        const disposeRow = row.dispose.bind(row);
        row.dispose = () => { restore(); disposeRow(); };
      }
      // An east row's ground map gets its neighbour's road ink at the shared edge (east-seam.ts).
      // Whichever of the pair mounts second: S1 and S11 can be in before their parent.
      for (const [id, row] of mosaic!.areas) {
        if (!square!.isEastRow(id)) continue;
        // Every board it joins along x 1800: its parent, and for S7 Midtown south too.
        for (const parentId of square!.boardNeighbors[id]) {
          const parent = mosaic!.areas.get(parentId);
          if (!parent || !(added.has(id) || added.has(parentId))) continue;
          let undo: (() => void) | undefined, gone = false;
          const disposeRow = row.dispose.bind(row);
          row.dispose = () => { gone = true; undo?.(); disposeRow(); };
          void healEastSeam(DATA, { id: parentId, area: parent }, { id, area: row }, quality, () => !gone && !eastController.signal.aborted)
            .then(restore => { undo = restore; })
            .catch(error => console.warn('City: east seam roads failed', error));
        }
      }
      // Two east rows that touch get each other's road ink too. Either may unload first.
      for (const [i, id] of (square?.eastRows ?? []).entries()) {
        const nextId = square!.eastRows[i + 1], north = mosaic!.areas.get(id), south = nextId ? mosaic!.areas.get(nextId) : undefined;
        if (!north || !south || !(added.has(id) || added.has(nextId))) continue;
        let undo: (() => void) | undefined, gone = false;
        for (const row of [north, south]) {
          const dispose = row.dispose.bind(row);
          row.dispose = () => { gone = true; undo?.(); undo = undefined; dispose(); };
        }
        void healEastSeam(DATA, { id, area: north }, { id: nextId, area: south }, quality, () => !gone && !eastController.signal.aborted)
          .then(restore => { undo = restore; })
          .catch(error => console.warn('City: east row seam roads failed', error));
      }
      const northernRow = added.get('r16');
      if (northernRow) {
        const station = mosaic!.areas.get('brookwood-station') as SeamArea;
        const { freightRailhead, passengerRailhead, disposeBuildings } = northernRow.northMount!;
        const restoreMaps = joinGroundMaps(
          northernRow.board.material.map as THREE.CanvasTexture, station.board.material.map as THREE.CanvasTexture);
        preparedBrookwood?.mountNorthRail(freightRailhead, passengerRailhead);
        const northCommit = extensions.get(northernRow);
        extensions.delete(northernRow);
        northCommit?.();

        const disposeArea = northernRow.dispose.bind(northernRow);
        northernRow.dispose = () => {
          restoreMaps();
          // Drop detailed profiles. The published strip can continue over painted R16.
          northLine?.retract();
          preparedBrookwood?.unmountNorthRail();
          disposeBuildings();
          seamNormals.reset();
          disposeArea();
        };
      }
      for (const [id, area] of added) addArea(area, id);
      perf.phase(`area:${[...added.keys()].join('+')}`);
      const atl = added.get('brookwood-station');
      if (atl) {
        const disposeFragments = mountStationFragments(atl, quality, perimeter ? group => clipScenery(group, perimeter) : undefined);
        const dispose = atl.dispose.bind(atl);
        atl.dispose = () => { disposeFragments(); dispose(); };
        const prepared = northLines.get(atl);
        northLines.delete(atl);
        if (prepared?.holder.children.length) atl.group.add(...prepared.holder.children);
        northLine = prepared?.line;
        if (__CITY_STRIP__ && bridge?.way) {
          const mounted = mosaic!.areas.has('r16');
          // The strip might have opened or retried while the row waited.
          if (prepared?.way === bridge.way && prepared.attach) prepared.attach(mounted);
          else northLine?.connect(bridge.way, mounted, options.stopDistances);
        }
        mountNorthGhost();
      }
      const railArea = atl ?? added.get('brookwood-south');
      if (railArea) attachBrookwood(railArea);
      updatePlinth(mosaicBase());
      extendConnectorTraffic();
      void extendMidtownArterials(added.keys());
      const first = added.keys().next().value!;
      areaResult(first === 'north-band' ? 'north' : first === 'south-band' ? 'south' : first, null);
      if (target) {
        // The pending camera jumps as soon as its row mounts. Give newly
        // registered decks the same LOD history whether or not a frame
        // happened between construction and mount. A jump into the
        // hysteresis band must preserve the form at the clamped camera.
        updateFarForms(camera.position, quality, world.night.value);
        const offset = camera.position.clone().sub(controls.target);
        manualHeight.reset();
        controls.target.set(target.x, targetY(target.x, target.z), target.z);
        camera.position.copy(controls.target).add(offset);
        controls.update();
        if (atl && brookwoodStudy) setView(65, 66, 165, target.x, target.z);
      } else if (!options.follow?.active || (mosaic?.whiteStands.size && [...added.keys()].some(id => square!.isEastRow(id)))) {
        resampleTargetHeight();
      }
    }, direction => areaResult(direction, `Could not load ${direction === 'east-s6' ? 'the Old Fourth Ward north section' : square!.isEastRow(direction) ? 'an eastern section' : `the ${direction} section`}.`),
      () => ({ orbitM: camera.position.distanceTo(controls.target), inView: northVisible }));
  }
  // Streaming (docs/streaming-plan.md), on unless ?stream=0 (=eager: every permitted demotion). 1b: a white-floor board (R16) unmounts to its white placeholder when unwanted and
  // over budget; today's 12 areas are pinned.
  const stream: StreamCity | import('./tiles/driver').Driver | undefined = mosaic && square && streaming !== 'off'
    ? new (__CITY_STRIP__ && bridge ? bridge.driverClass({
      pending: () => mosaic.pendingTarget,
      following: () => !!options.follow?.active,
      failed: id => mosaic.hasFailed(id),
      requestable: id => mosaic.canRequestRow(id),
      waitingForRail: () => mayUnmountGround('r16') && !canHandOverR16(true),
      ready: id => !!eastFar?.rows.includes(id),
      unavailable: id => !!eastFar?.unavailable?.(id),
      retry: () => mosaic.rerun(),
    }) : StreamCity)({
    // The board manifest (city/stream/boards.ts). Far-floor boards stay pinned until 1a frees detail.
    boards: boardsFromSections().filter(b => b.pinned || mosaic.loads(b.id))
      .map(b => ({ id: b.id, bounds: b.bounds, floor: b.floor, pinned: b.pinned || b.floor === 'far' })),
    mounted: () => mosaic.areas as ReadonlyMap<string, { group: THREE.Object3D }>,
    camera,
    fogFar: () => (scene.fog as THREE.Fog).far,
    // The shadow box follows the target, ±reach in light space: a square of 1.5 × reach around the
    // target covers it for every sun azimuth, with a margin for the light's offset.
    inShadow: r => {
      const t = controls.target, h = reach * 1.5;
      return r.maxX >= t.x - h && r.minX <= t.x + h && r.maxZ >= t.z - h && r.minZ <= t.z + h;
    },
    needed: id => mosaic.holds(id as never),
    // Wanted: R16's loading rule (looking north within 5 km), a south row's (the target within its
    // reach), or the orbit target stands on it.
    wanted: (id): boolean => {
      const r = square.boardBounds[id as keyof typeof square.boardBounds], t = controls.target;
      if (r && t.x >= r.minX && t.x <= r.maxX && t.z >= r.minZ && t.z <= r.maxZ) return true;
      if (mosaic.reaches(id as never, t.x, t.z)) return true;
      // An east row the view calls for, within the same 5 km orbit as a look north.
      if (square.isEastRow(id)) return camera.position.distanceTo(controls.target) <= square.eastView.lookM && stream?.seenEastRow(controls.target) === id;
      return id === 'r16' && square.looksNorth(camera.position.distanceTo(controls.target), northVisible);
    },
    sceneGeometryMB: () => geometryBytes(scene) / 1048576,
    unmount: (id, inView) => unmountArea(id, inView),
    // One east row resident: R16, row 1 and the other east rows go to white before a row builds.
    eastEvicts: ['r16', 'summerhill-north', ...square.eastRows],
    eastRows: square.eastRows,
    standsOn: (id, t = controls.target) => { const r = square.boardBounds[id as keyof typeof square.boardBounds]; return !!r && t.x >= r.minX && t.x <= r.maxX && t.z >= r.minZ && t.z <= r.maxZ; },
    whiteIn: id => mosaic.whiteStands.has(id as never),
    // A row that stands free of its parent (S1 on R16, S11 on row 1) doesn't need it, so the parent goes like any other board.
    eastParent: id => square.standsFree(id) ? undefined : square.boardNeighbors[id as keyof typeof square.boardNeighbors]?.[0],
    releaseFullNorth: () => mosaic.releaseFullNorth(),
    eastCap: low ? 1 : perfOverrides.eastCap ?? square.highEastRows,
    eastFree: !low && perfOverrides.eastFree,
    target: () => controls.target,
    eastSeen: mosaic.east ? t => {
      const own = controls.target;
      // A destination outranks the view until it is reached: its row is the one to build.
      if (mosaic.pendingTarget || Math.hypot(t.x - own.x, t.z - own.z) > 1) return null;
      const orbitM = camera.position.distanceTo(own);
      const boards = [...square.eastRows, 'r16' as const, 'summerhill-north' as const].map(id => ({ id, bounds: square.boardBounds[id] }));
      return { orbitM, shares: square.screenShares(camera, own.y, boards, orbitM * 2.5 + 1000) };
    } : undefined,
    canUnmount: id => mayUnmountGround(id) &&
      (!__CITY_STRIP__ || !bridge || id !== 'r16' || canHandOverR16(true)),
    // Low takes &eastcap and &eastfree under ?perf too, for the phone's A/B (docs/plans/row-seams.md).
    // A spread after the fields above, so it auto-merges with the residency work on east-large.
    ...(low ? { eastCap: perfOverrides.eastCap ?? (mosaic.east ? lowEastRows : 1), eastFree: perfOverrides.eastFree } : {}),
    low,
  }, streaming === 'eager') : undefined;
  if (stream && mosaic?.east) {
    mosaic.eastGate = (id, target, record) => stream.mayBuildEast(id, target, performance.now(), record);
    mosaic.eastSeen = target => stream.seenEastRow(target);
    mosaic.rowLeaving = () => stream.rowToLeave();
  }
  const eastFarView = (): import('./east-far').FarView | null => {
    if (!placeholder || !square || !mosaic) return null;
    const own = controls.target, orbitM = camera.position.distanceTo(own);
    const rows = ['r16', ...square.eastRows] as const;
    const boards = rows.map(id => ({ id, bounds: square.boardBounds[id] }));
    const all = perfOverrides.eastFarAll;
    return { orbitM: all ? 0 : orbitM, visible: all ? [...rows] : square.rowsOnScreen(camera, own.y, boards, (scene.fog as THREE.Fog).far),
      built: rows.filter(id => mosaic.areas.has(id)), busy: mosaic.building,
      // Recheck motion at dispatch, including glides after input ends.
      wideOpening: __CITY_STRIP__ && mosaic.wideOpening(own, opening, directCover,
        !!options.follow?.active, sliceInput.dragging, performance.now() - sliceInput.inputAt),
      colour: firstFrame && (!whiteModel || whiteModel.phase === 'done') };
  };
  /** East rows on screen that aren't built, in colour (east-far.ts). */
  const eastFar = square && mosaic?.east && terrain && grid ? square.createEastFar({
    dataRoot: DATA, quality, sceneZeroM: grid.manifest.vertical.sceneZeroNavd88M, signal: options.signal,
    ...(__CITY_STRIP__ && bridge ? { bridge } : {}),
    view: eastFarView,
    strip: square.eastRows.map(id => square.boardBounds[id]).reduce((s, b) => ({ minX: Math.min(s.minX, b.minX), maxX: Math.max(s.maxX, b.maxX), minZ: Math.min(s.minZ, b.minZ), maxZ: Math.max(s.maxZ, b.maxZ) })),
    mounted: id => mosaic.areas.has(id as never),
    white: (id, on) => { if (!on) placeholder?.hide(id); else placeholder?.show(id); },
  }) : undefined;
  if (eastFar) scene.add(eastFar.group);
  if (mosaic && eastFar) mosaic.ensureWest = eastFar.ensureWest;
  pastDowntown.westBoard = () => !!mosaic?.areas.has('r16');
  pastDowntown.west = () => !!(mosaic?.areas.has('r16') || eastFar?.shows('r16'));
  pastDowntown.viaduct = () => !!(mosaic?.areas.has('east-s1') || eastFar?.shows('east-s1'));
  function mayUnmountGround(id: string) {
    return !perfOverrides.streamHold && !!placeholder && [...placeholder.ids].includes(id);
  }
  function r16Backing(includeHidden = false) {
    return eastFar?.streetGrid('r16',includeHidden)?.groundAt;
  }
  function canHandOverR16(includeHidden = false) {
    const ground = r16Backing(includeHidden);
    if (northLine && !northLine.canUnmountR16(!!ground)) return false;
    const nsReady = bridge?.way && (bridge.way.ribbon || (!low && bridge.runtime.packed));
    return !brookwood || brookwood.canUnmountNorthRail(nsReady ? ground : undefined);
  }
  /** Undo a white-floor board's mount (its dispose runs the seam and rail undo paths). */
  function unmountArea(id: string, inView: boolean) {
    const area = mosaic?.patches.get(id as never);
    if (!mosaic || !area) return;
    // Never a blank square: without this board's white (file missing or old), it stays mounted.
    if (!placeholder || ![...placeholder.ids].includes(id) || perfOverrides.streamHold) return;
    const go = () => {
      if (mosaic.patches.get(id as never) !== area) return;
      // Called off: the rules no longer permit it from the camera now (it came closer, or the board
      // became needed or wanted during the dissolve). The white dissolves back out, and the driver
      // may ask again later.
      if (stream && !stream.permits(id)) {
        eastFar?.uncover(id);
        placeholder?.reveal(id);
        stream?.cancel(id);
        return;
      }
      if (__CITY_STRIP__ && bridge && id === 'r16') {
        const ready = !!bridge.way && (bridge.way.ribbon || (!low && bridge.runtime.packed));
        const ground = ready ? r16Backing() : undefined;
        if (!canHandOverR16()) {
          eastFar?.uncover(id);
          placeholder?.reveal(id);
          stream?.cancel(id);
          return;
        }
        // Publish the painted rail before dispose drops the detailed profiles.
        brookwood?.setStripRail(ready,ground);
      }
      const i = scenery.indexOf(area.group);
      if (i >= 0) scenery.splice(i, 1);
      try { mosaic.unmount(id as never); }
      catch (error) { console.warn('City streaming: unmount refused', error); return; }
      if (__CITY_STRIP__) bridge?.driver?.leave(id);
      removeBusRoads.get(area)?.();
      parkAreas.delete(id);
      parkPeople?.removeBoard(id);
      updatePlinth(mosaicBase());
      rebuildTrafficWhenQuiet(id);
      if (squareButton) squareButton.textContent = mosaic.countedAreas === mosaic.areaCount
        ? 'Frame the full board' : `Show full board (${mosaic.countedAreas}/${mosaic.areaCount} areas loaded)`;
      requestPrewarm();
      nightDirty = true;
      renderer.shadowMap.needsUpdate = true;
      perf.phase(`unmount:${id}`);
      // An east build held for this eviction goes ahead once the last one is gone.
      mosaic.rerun();
    };
    // In view (D5, Sam 2026-11-29), the white dissolves in over the area, which goes once covered.
    // An east row hands over to its coloured far form at once, with no white between.
    const handOver = () => {
      if (cityDisposed || mosaic.patches.get(id as never) !== area) return;
      if (eastFar?.cover(id)) go();
      else if (inView && placeholder) placeholder.appear(id, go);
      else { placeholder?.show(id); go(); }
    };
    if (id === 'r16' && eastFar?.prepareR16(handOver)) return;
    handOver();
  }
  // A fling can cross the entire parent before King or Auburn starts.
  const enteringEast = (id: 'east-s9' | 'east-s10', x: number, z: number) =>
    mosaic?.east && mosaic.unmountedAt(x, z) === id;
  function approachNorth(x: number, z: number) {
    if (mosaic?.priority && !mosaic.priority.has('auburn')) return;
    if (holdAreas) return;
    if (!previewNorth || north || !east || !terrain || !grid) return;
    if (!nearNorth(x, z) && !enteringEast('east-s9', x, z)) {
      // The full board still needs a failed Sweet Auburn wherever the camera is: keep its Retry.
      if (northFailed && mosaic && wholeBoardRequested) return;
      if (northFailed) areaResult('auburn', null);
      northFailed = false;
      return;
    }
    if (northLoading || northFailed || eastController.signal.aborted) return;
    northLoading = true;
    const downtown = terrain, king = east, westGrid = grid, signal = eastController.signal;
    void Promise.all([import('./sweet-auburn-board'), import('./king-memorial-board')]).then(async ([{ loadNorth }, { joinedPlinth }]) => {
      signal.throwIfAborted();
      const area = await loadNorth(DATA, westGrid, king.grid, quality, downtown.bottomY, signal, mosaic?.joins('auburn').slice(2));
      if (signal.aborted) { area.dispose(); return; }
      // The streetcar's track and stops are ready before the board shows, a frame apart.
      const board = area.connectorBoard;
      const { surface, track, stops } = await (async () => {
        await nextFrame();
        const surface = roadSurface(board.city.roads, board.roadHeight, area.groundAt);
        const lines = streetcarLines(rf, manifest.origin);
        const sites = platformSites(streetcarStopList(), lines, board.city.roads);
        const blocked = poleBlocked(board.city.roads, board.city.buildings), onPlatform = platformFootprints(sites);
        await nextFrame();
        const track = buildStreetcarTrack(lines, area.bounds, surface, (x, z) => blocked(x, z) || onPlatform(x, z));
        await nextFrame();
        const stops = buildStreetcarStops(sites, area.bounds, surface);
        await nextFrame();
        return { surface, track, stops };
      })().catch(error => { area.dispose(); throw error; });
      const discard = () => { track.dispose(); stops.dispose(); };
      if (signal.aborted) { discard(); area.dispose(); return; }
      try { mosaic?.mount('auburn', area); }
      catch (error) { discard(); throw error; }
      updatePlinth(mosaic ? mosaicBase() : joinedPlinth(b, downtown.bottomY, northBounds.minZ));
      addArea(area, 'auburn');
      north = area;
      {
        const entry = { bounds: area.bounds, height: surface };
        streetcarSurface.push(entry);
        area.group.add(track.group);
        // Match the downtown track and shelter shaders while keeping the interior seam open.
        if (perimeter) {
          clipScenery(track.group, perimeter);
          clipScenery(stops.group, perimeter);
        }
        area.group.add(stops.group);
        northStops = stops;
        const disposeArea = area.dispose.bind(area);
        area.dispose = () => {
          track.dispose();
          stops.dispose();
          if (northStops === stops) northStops = undefined;
          const i = streetcarSurface.indexOf(entry);
          if (i >= 0) streetcarSurface.splice(i, 1);
          disposeArea();
        };
      }
      extendConnectorTraffic();
      if (!mosaic) {
        downtown.openJoin(1); king.openJoin(1); area.openJoin(); area.openJoin(1);
      }
      renderer.shadowMap.needsUpdate = true;
      areaResult('auburn', null);
      perf.phase('area:auburn');
      if (mosaic?.east) mosaic.rerun();
      if (mosaic && !options.follow?.active) resampleTargetHeight();
      if (pendingNorthTarget) {
        const { x, z } = pendingNorthTarget;
        const offset = camera.position.clone().sub(controls.target);
        controls.target.set(x, area.groundAt(x,z) ?? 0, z);
        camera.position.copy(controls.target).add(offset);
        controls.update();
      }
    }).catch(err => {
      if (!signal.aborted) {
        northFailed = true;
        areaResult('auburn', 'Sweet Auburn could not load. Downtown and King Memorial are available.');
        console.warn('Sweet Auburn board unavailable', err);
      }
    }).finally(() => { northLoading = false; if (!northFailed) pendingNorthTarget = undefined; }); // a failure keeps it for Retry
  }
  function approachEast(x: number, z: number) {
    if (mosaic?.priority && !mosaic.priority.has('king')) return;
    if (holdAreas) return;
    if (!previewEast || east || !terrain || !grid) return;
    if (!nearEast(x, z) && !(previewNorth && nearNorth(x, z)) &&
      !enteringEast('east-s9', x, z) && !enteringEast('east-s10', x, z)) {
      // The full board still needs a failed King Memorial wherever the camera is: keep its Retry.
      if (eastFailed && mosaic && wholeBoardRequested) return;
      if (eastFailed) areaResult('king', null);
      eastFailed = false;
      pendingEastTarget = undefined;
      return;
    }
    if (eastLoading || eastFailed || eastController.signal.aborted) return;
    eastLoading = true;
    const downtown = terrain;
    const westGrid = grid;
    void import('./king-memorial-board').then(async ({ loadEast, joinedPlinth }) => {
      eastController.signal.throwIfAborted();
      const area = await loadEast(DATA, westGrid, quality, downtown.bottomY, eastController.signal, mosaic ? mosaic.joins('king').slice(1) : previewNorth ? northSouthJoin : undefined);
      if (eastController.signal.aborted) { area.dispose(); return; }
      mosaic?.mount('king', area);
      updatePlinth(mosaic ? mosaicBase() : joinedPlinth(b, downtown.bottomY));
      addArea(area, 'king');
      if (!mosaic) { area.openJoin(); downtown.openJoin(); }
      east = area;
      extendConnectorTraffic();
      loadKingRail(area);
      const next = pendingNorthTarget ?? controls.target;
      if (wholeBoardRequested) approachNorth(1400, 0);
      else approachNorth(next.x, next.z);
      areaResult('king', null);
      perf.phase('area:king');
      if (mosaic?.east) mosaic.rerun();
      if (mosaic && !options.follow?.active) resampleTargetHeight();
      renderer.shadowMap.needsUpdate = true;
      if (pendingEastTarget) {
        const { x, z } = pendingEastTarget;
        const offset = camera.position.clone().sub(controls.target);
        controls.target.set(x, east.groundAt(x, z) ?? 0, z);
        camera.position.copy(controls.target).add(offset);
        controls.update();
      }
    }).catch(err => {
      if (!eastController.signal.aborted) {
        eastFailed = true;
        areaResult('king', 'King Memorial could not load. Downtown is available.');
        console.warn('King Memorial board unavailable', err);
      }
    }).finally(() => { eastLoading = false; if (!eastFailed) pendingEastTarget = undefined; }); // a failure keeps it for Retry
  }
  // MARTA through the east area (track, station, trains). Rail owns this; the area mount calls it.
  function loadKingRail(area: NonNullable<typeof east>) {
    eastRailFailed = false;
    void attachEastRail(area).then(() => {
      if (mosaic && !eastController.signal.aborted) areaResult('rail', null);
    }).catch(err => {
      if (eastController.signal.aborted) return;
      eastRailFailed = true;
      if (mosaic) areaResult('rail', 'King Memorial rail could not load.');
      console.warn('MARTA east of the board unavailable', err);
    });
  }
  async function attachEastRail(area: { groundAt(x: number, z: number): number | null }) {
    if (!grid || eastRail) return;
    const ground = grid;
    const mod = await import('./east-rail');
    const r = await fetch(`${DATA}/scene/king-memorial/corridor.json`, { signal: eastController.signal });
    if (!r.ok) throw new Error(`corridor.json (${r.status})`);
    const pack = await r.json();
    if (eastController.signal.aborted) return;
    const extended = mod.extendRail(manifest, rf);
    const union = { ...b, maxX: eastBounds.maxX };
    // The alignments and the track are built over several frames (core/slice.ts), then attached in one.
    const budget = sliceBudget();
    const inFrames = async <T>(steps: Build<T>) => budget ? runBudgeted(steps, { budgetMs: budget, stats: sliceStats }) : runSync(steps);
    const rebuilt = await inFrames(martaAlignmentSteps(rf, extended, union, stationSite, mod.joinedGround(ground, area.groundAt)));
    if (eastController.signal.aborted) return;
    if (rebuilt.station && floyd) rebuilt.station.alignment.visibleInStation = rebuilt.station.visibleInStation;
    const tracks = cut ? rebuilt.tracks.map(maskCut) : rebuilt.tracks;
    for (const t of tracks) {
      const inStation = t.visibleInStation;
      // Cars stay visible under the open-sided King Memorial canopy, like Georgia State's.
      t.visibleInStation = s => !!inStation?.(s) || (t.coverAt?.(s) === 'roofed' && t.formAt?.(s) === 'station' && t.line.at(s).x > b.maxX);
    }
    const rail = await inFrames(mod.eastRailSteps(extended, rf, pack, area.groundAt, ground.manifest.vertical.sceneZeroNavd88M, b.maxX, !low));
    const berths = options.stopDistances && mod.kingMemorialBerths(rf, extended, pack.station?.platforms ?? [], options.stopDistances);
    // Let the last build step paint first: a plain animation frame resumes before the paint.
    if (budget) await nextPaint();
    if (eastController.signal.aborted) { rail.dispose(); return; }
    scene.add(rail.mesh);
    scenery.push(rail.mesh); // occludes picking: no selecting a train hidden under the canopy
    trainBounds.maxX = eastLine ? eastLimit : union.maxX;
    if (eastLine) {
      trains.eastTrack = eastLine.eastPassengerTracks(railGround, ground.manifest.vertical.sceneZeroNavd88M, fittedRail, rail.approach);
      const shown = (id: 'east-s9' | 'east-s10') => !!(mosaic?.areas.has(id) || eastFar?.shows(id));
      trains.eastClip = (x, z) => eastLine.eastCarClip(shown('east-s10'), shown('east-s9'), x, z);
    }
    trains.setTracks(tracks, trainBounds);
    if (berths) trains.setBerths(berths);
    trainRail = extended.rail;
    trainEdges[1].constant = trainBounds.maxX;
    eastRail = rail;
    renderer.shadowMap.needsUpdate = true;
  }
  function patchY(x: number, z: number) {
    if (mosaic) for (const a of mosaic.patches.values()) {
      const y = a.groundAt(x, z) ?? a.orbitGround?.(x,z) ?? null;
      if (y !== null) return y;
    }
    return null;
  }
  const adapter: StripHost | undefined = __CITY_STRIP__ ? bridge ?? (window as Window & { strip?: StripHost }).strip : undefined;
  const stripCamera = __CITY_STRIP__ && adapter && (!adapter.scene || adapter.scene === scene) ? new StripCamera(adapter) : undefined;
  const followHold = new FollowHold();
  let followedWithoutR16 = false;
  let followedWithoutStrip = false;
  const inR16 = (p: { x: number; z: number }) => {
    const r = square?.boardBounds.r16;
    return !!r && p.z >= r.minZ && p.z <= r.maxZ && p.x >= r.minX && p.x <= r.maxX;
  };
  const onFarR16 = (x: number, z: number) => {
    const r = square?.boardBounds.r16;
    return stripCamera && r && z >= r.minZ && z <= r.maxZ && x >= r.minX && x <= r.maxX && eastFar?.shows('r16');
  };
  // A manual crossing can stand on Brookwood’s white rows on the way
  // to the paper. Follow and vehicle availability still need real cover.
  const onBrookwoodPaper = (x:number,z:number) => bridge && square &&
    z >= bridge.mask[3] && z <= square.boardBounds['brookwood-south'].maxZ &&
    x >= bridge.mask[0] && x <= bridge.mask[2];
  const pointOnBoard = (x: number, z: number) => __CITY_STRIP__ && onFarR16(x,z) ? {x,z} :
    (__CITY_STRIP__ ? bridge?.point(x,z) ?? stripCamera?.point(x,z) : undefined) ?? mosaic?.point(x, z) ?? boardPoint(b, !!east, x, z, !!north);
  const destinationPoint = __CITY_STRIP__ && bridge
    ? (x:number,z:number) => !options.follow?.active && onBrookwoodPaper(x,z) ? {x,z} : pointOnBoard(x,z)
    : pointOnBoard;
  // The orbit aims at the deck's top where there is one, not the ground under it.
  const deckY = (x: number, z: number) => grid && slabApplies(grid.manifest) ? slabAt(x, z) : null;
  // Over an east row that isn't loaded, the camera stands at the white file's ground.
  const whiteY = (x: number, z: number) => (mosaic?.whiteStands.size ? placeholder?.groundAt(x, z) ?? null : null);
  const targetY = (x: number, z: number) =>
    (__CITY_STRIP__ ? stripCamera?.height(x,z) ?? (openingStrip?.contains(x,z) ? terrain?.bottomY : null) ?? (onFarR16(x,z) ? placeholder?.groundAt(x,z) : null) : null) ??
    deckY(x, z) ?? patchY(x, z) ?? north?.groundAt(x, z) ?? east?.groundAt(x, z) ?? (previewNorth ? terrain?.groundAt(x, z) : null) ?? whiteY(x, z) ?? world.ground(x, z);
  /** The opening shot's target while its row loads (city/opening-shots.ts): the camera aims there over
   * the white placeholder, unclamped, until the row mounts or the camera moves. */
  let openingTarget: { x: number; z: number } | null = null;
  const manualHeight = new ManualHeight();
  function orbitY(x: number, z: number, missing: boolean) {
    if (!mosaic || options.follow?.active || mosaic.pendingTarget || pendingEastTarget || pendingNorthTarget) {
      manualHeight.reset();
      return targetY(x, z);
    }
    const plinth = __CITY_STRIP__ && !!openingStrip?.contains(x, z) && !bridge?.ready;
    const y = missing ? placeholder?.groundAt(x, z) ?? null : targetY(x, z);
    return manualHeight.sample(controls.target.y, y, missing ? 'paper' : plinth ? 'plinth' : 'mounted');
  }
  // Ground may arrive under a stationary camera, with no controls change.
  const resampleTargetHeight = () => {
    if (drive || openingTarget) return;
    const t = controls.target;
    const y = orbitY(t.x, t.z, !!mosaic?.unmountedAt(t.x, t.z));
    alignOrbit(t, camera.position, t, y);
  };
  const clampTarget = () => {
    if (drive) return;
    const t = controls.target;
    const manual = mosaic && !options.follow?.active && !mosaic.pendingTarget && !pendingEastTarget && !pendingNorthTarget;
    // Keep both the shipping bridge and the study host in charge of the strip.
    const stripPoint = __CITY_STRIP__ && manual ? bridge?.point(t.x, t.z) ?? stripCamera?.point(t.x, t.z) : undefined;
    const point = manual ? stripPoint ?? mosaic.manualPoint(t.x, t.z) : destinationPoint(t.x, t.z);
    const missing = manual && mosaic.unmountedAt(point.x, point.z);
    if (missing && square?.isEastRow(missing)) releaseEast();
    // Follow asks for the original fix. Manual motion asks for the point
    // actually reached, even when a fling overshoots the perimeter.
    const request = manual ? point : t;
    approachMosaic(request.x, request.z, !!missing);
    approachEast(request.x, request.z);
    approachNorth(request.x, request.z);
    if (openingTarget && mosaic?.pendingTarget && Math.hypot(t.x - openingTarget.x, t.z - openingTarget.z) < 1) return;
    openingTarget = null;
    const stopAtEdge = directCamera || (__CITY_STRIP__ && openingStrip && !bridge?.ready);
    alignOrbit(t, camera.position, point, grid ? orbitY(point.x, point.z, !!missing) : t.y,
      stopAtEdge ? orbitInternals._panOffset : undefined);
  };
  controls.addEventListener('change', clampTarget);

  function setView(azDeg: number, polarDeg: number, dist: number, tx = controls.target.x, tz = controls.target.z) {
    manualHeight.reset();
    const ty = targetY(tx, tz);
    controls.target.set(tx, ty, tz);
    const az = THREE.MathUtils.degToRad(azDeg);
    const po = THREE.MathUtils.degToRad(polarDeg);
    camera.position.set(tx + dist * Math.sin(po) * Math.sin(az), ty + dist * Math.cos(po), tz + dist * Math.sin(po) * Math.cos(az));
    controls.update();
  }
  // Opening view: downtown at a glance from the southwest — the Gulch in front, Five Points,
  // and the Peachtree Center towers behind.
  setView(-28, 57, 5500, -40, -260);
  const profileCameras:Record<string,[number,number,number,number,number]> = {
    baker:[878,-936,-38,52,.32],courtland:[690,-1162,84,72,.26],peachtree:[563,-1274,-50,48,.23],
    turner:[320,-1445,85,72,.26],capitol:[354,1050,85,72,.26],mlk:[595,626,9,72,.26],decatur:[855,452,3,72,.26],
  };
  const profile=query.get('bridgeProfile') ?? '';
  if (Object.hasOwn(profileCameras,profile)) {
    const [x,z,bearing,tilt,scale]=profileCameras[profile];
    mosaic?.remember(x,z);
    approachMosaic(x,z,true);
    setView(-bearing,tilt,Math.max(150,scale*container.clientHeight/(2*Math.tan(THREE.MathUtils.degToRad(11)))),x,z);
  }
  if (brookwoodStudy) {
    mosaic?.remember(-92,-5054);
    approachMosaic(-92,-5054,true);
  }

  // ---- post: ink, ambient occlusion, bloom, tilt-shift, grade ------------------------------
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  sceneTarget.depthTexture = new THREE.DepthTexture(1, 1);
  const composer = new EffectComposer(renderer, sceneTarget);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const ink = new ShaderPass(inkShader());
  // Named species' leaves (inkFoliageMesh) draw into a mask the ink pass reads; with none on the
  // board the pass does nothing and the ink is unchanged.
  const foliageMask = new FoliageMaskPass(scene, camera, ink, foldPrograms);
  composer.addPass(foliageMask);
  composer.addPass(ink);
  const gtaoOld = perfEnabled && new URLSearchParams(location.search).get('gtao') === 'old';
  const gtao = low ? null : new GTAOPass(scene, camera, 1, 1);
  // `?perf&aoblend=old` keeps GTAOPass's copy-then-blend output, for A/B runs.
  const aoBlend = gtao && !(perfEnabled && query.get('aoblend') === 'old') ? new ShaderPass({
    name: 'AoBlend',
    uniforms: { tDiffuse: { value: null }, tAO: { value: null }, intensity: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // GTAOBlendShader's colour, applied as its multiply blend did: dst * mix(1, ao, intensity).
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse, tAO;
      uniform float intensity;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec4 ao = texture2D(tAO, vUv);
        gl_FragColor = vec4(c.rgb * mix(vec3(1.0), ao.rgb, intensity), c.a * ao.a);
      }`,
  }) : null;
  if (gtao) {
    // Read the scene pass's own depth instead of re-rendering the whole scene with a normal
    // override (which doubled draw calls and triangles). The scene is flat-shaded, so normals
    // rebuilt from depth match face normals. The depth texture is set per frame, below.
    // `?perf&gtao=old` keeps the previous normal-override pass, for A/B runs from one build.
    if (!gtaoOld) {
      gtao.setGBuffer(sceneTarget.depthTexture);
      // AO only on the boards (aoClip, per frame, since joined boards arrive later). Normals
      // rebuilt from depth band on the far, grazing paper table (hyperbolic depth has no
      // precision left there), and the table needs no contact shading.
      gtao.setSceneClipBox(new THREE.Box3());
    }
    gtao.updateGtaoMaterial({ radius: 6, distanceExponent: 1.5, thickness: 4, scale: 1.2 });
    // Six steps along a 6 m ray need several pixels. Once the first samples round
    // to the receiver's own depth texel, flat faces can shadow themselves in bands
    // as the projected radius changes down the screen. Fade per receiver before
    // denoising. Use the AO pass's CSS pixels so 1x and 2x keep the same look.
    gtao.gtaoMaterial.defines.FRAGMENT_OUTPUT =
      'vec4(vec3(mix(1.0, ao, smoothstep(7.0, 14.0, radiusToUse * cameraProjectionMatrix[1][1] * resolution.y * 0.5 / -viewPos.z))), 1.0)';
    gtao.blendIntensity = 0.9;
    composer.addPass(gtao);
    if (aoBlend) {
      // GTAOPass's default output copies the whole frame, then multiplies the AO over it with
      // blending: two full-resolution passes. One pass that multiplies as it copies does the same.
      gtao.output = GTAOPass.OUTPUT.Off;
      gtao.needsSwap = false;
      aoBlend.uniforms.tAO.value = gtao.pdRenderTarget.texture;
      aoBlend.uniforms.intensity.value = gtao.blendIntensity;
      composer.addPass(aoBlend);
    }
  }
  // `?perf&bloom=device` keeps the old device-px bloom, for A/B runs.
  const bloomCss = !(perfEnabled && query.get('bloom') === 'device');
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0, 0.55, 0.82);
  guardBloom(bloom);
  composer.addPass(bloom);
  const hts = new ShaderPass(tiltShiftShader([1, 0]));
  const vts = new ShaderPass(tiltShiftShader([0, 1]));
  composer.addPass(hts);
  composer.addPass(vts);
  // Grade does OutputPass's tone mapping and sRGB output itself (one fewer full-resolution pass).
  // `?perf&output=pass` keeps the separate pass, for A/B runs.
  const outputPass = perfEnabled && query.get('output') === 'pass';
  if (outputPass) composer.addPass(new OutputPass());
  // High draws the glass panels' blurred backings itself (city/glass.ts), so the DOM can drop
  // backdrop-filter and the canvas is presented directly. `?perf&glass=css` keeps the CSS blur.
  // The blur reads grade's input, so it applies the same output step grade does.
  const glass = !low && !(perfEnabled && query.get('glass') === 'css') ? new CityGlass({ output: !outputPass }) : null;
  if (glass) composer.addPass(glass.pass);
  // When ink is skipped, the freeway's negative paint marks can survive
  // to the canvas. They describe coverage inside the scene, never page transparency.
  const grade = new ShaderPass(gradeShader({
    output: !outputPass, after: glass?.gradeHook,
    opaque: __CITY_STRIP__ && !!through,
  }));
  // ShaderPass clones its uniforms; the glass hook's must stay the live objects CityGlass updates.
  if (glass) Object.assign(grade.uniforms, glass.gradeHook.uniforms);
  composer.addPass(grade);
  let glassDrawn = false;
  const showGlass = (drawn: boolean) => {
    if (drawn !== glassDrawn) setCanvasGlass(glassDrawn = drawn);
  };
  const gl = renderer.getContext();
  const stopWatchingHouses = watchHouseContext(renderer.domElement, scene);
  if (__CITY_STRIP__) bridge?.watchContext(renderer.domElement);
  const onContextLost = () => showGlass(false);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  const tilt = Number(new URLSearchParams(location.search).get('tilt') ?? 0.65);

  // A picked season crossfades from a copy of the last old frame (season-fade.ts).
  const seasonFade = createSeasonFade(renderer.domElement);
  let seenSeason = seasonChoice.value;
  /** A frame has drawn since City last (re)started, so there is something on screen to fade from. */
  let onScreen = false;
  let frameDt = 0;
  let flashing3d = false;
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    seasonFade.drop();
    renderer.setSize(w, h);
    camera.aspect = w / h;
    if (mosaic && !drive) {
      controls.maxDistance = midtown ? Math.max(32000, 11700 / Math.max(.25, camera.aspect)) : Math.max(11000, 9600 / Math.max(.25, camera.aspect));
      if (__CITY_STRIP__ && bridge) {
        const frame = square!.fullBoardFrame(mosaic.southEdge,bridge.mask[1],true,camera.aspect);
        controls.maxDistance = Math.max(controls.maxDistance,frame.distance);
      }
      camera.far = Math.max(20000, controls.maxDistance + 4000);
    }
    camera.updateProjectionMatrix();
    // A new shape can bring an east row on screen with the camera still (a no-op before the first approach).
    if (mosaic?.east) mosaic.rerun();
    composer.setSize(w, h);
    // Render soft contact shading at CSS resolution. Ink and façades keep the display resolution.
    gtao?.setSize(w, h);
    // The composer sizes every pass in device px; bloom works in CSS px, so its glow is the same
    // size at every pixel ratio (and a 2x display doesn't pay for a full-resolution bloom chain).
    if (bloomCss) bloom.setSize(w, h);
    const pr = renderer.getPixelRatio();
    ink.uniforms.uTexel.value.set(1 / (w * pr), 1 / (h * pr));
    ink.uniforms.uWidth.value = Math.max(1, pr);
    grade.uniforms.uRes.value.set(w * pr, h * pr);
    const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
    glass?.setSize(buffer.x, buffer.y, buffer.x / w);
    for (const p of [hts, vts]) {
      p.uniforms.uTexel.value.set(1 / w, 1 / h);
      p.uniforms.uStrength.value = tilt;
      p.enabled = tilt > 0.01 && !perfOverrides.nopass.has('tilt');
    }
  }
  const inkWanted = !perfOverrides.nopass.has('ink');
  if (perfOverrides.nopass.size) {
    for (const p of composer.passes) if (p instanceof FoliageMaskPass && perfOverrides.nopass.has('ink')) p.enabled = false;
    ink.enabled = inkWanted;
    grade.enabled = !perfOverrides.nopass.has('grade');
    if (gtao) gtao.enabled = !perfOverrides.nopass.has('gtao');
    if (aoBlend) aoBlend.enabled = !perfOverrides.nopass.has('gtao');
  }
  if (__CITY_STRIP__ && warmPaper && !perfOverrides.postOff) {
    warmPaperPasses(renderer, composer, tilt > 0.01 && !perfOverrides.nopass.has('tilt') ? [ink, hts] : [ink]);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  // A window dragged to a display with another devicePixelRatio doesn't resize the container, so
  // the frame loop checks the ratio itself (one global read; a resolution media query's change
  // event isn't fired everywhere). The buffer, the composer and every pass's targets follow it.
  let seenDpr = devicePixelRatio;
  const followPixelRatio = () => {
    if (devicePixelRatio === seenDpr) return;
    seenDpr = devicePixelRatio;
    const pr = wantedPixelRatio();
    if (pr === renderer.getPixelRatio()) return;
    renderer.setPixelRatio(pr);
    composer.setPixelRatio(pr);
    resize();
  };
  const perfContext: Parameters<typeof perf.attach>[0] = {
    renderer, scene, quality,
    rotate: degrees => { rotateBy(degrees); controls.update(); },
    pan: (dx, dy) => panPx(dx, dy),
    view: (x, z, dist, bearing, tilt) => { manualCamera(); setView(-bearing, tilt, THREE.MathUtils.clamp(dist, controls.minDistance, controls.maxDistance), x, z); },
    post: () => [sceneTarget, composer, ...composer.passes, ...(glass?.targets() ?? [])],
    areas: () => mosaic ? [...mosaic.areas.keys()] : ['downtown', ...(east ? ['king'] : []), ...(north ? ['auburn'] : [])],
    areaGroups: () => new Map<string, THREE.Object3D>([...mosaic?.areas ?? []].map(([id, a]) => [id, a.group])),
    eastRules: () => mosaic?.east ? stream?.eastRules ?? null : null,
    farRows: () => eastFar?.rows.length ?? 0,
    roots: () => {
      const m = new Map<THREE.Object3D, PerfCategory>();
      const set = (o: THREE.Object3D | null | undefined, c: PerfCategory) => { if (o) m.set(o, c); };
      for (const v of [trains.group, buses.mesh, freight?.group, traffic?.group, arterials?.group, midtownArterials?.group, figures?.group,
        brookwood?.cars, brookwood?.freight, (northLine as { group?: THREE.Object3D } | undefined)?.group, streetcar.group]) set(v, 'vehicles');
      // An area's group holds its board, scenery and surface transport; the nearer roots win.
      for (const a of [terrain, east, north, ...(mosaic ? [...mosaic.areas.values(), ...mosaic.patches.values()] : [])]) {
        set(a?.group, 'transport'); set(a?.board, 'terrain'); set(a?.scenery, 'scenery');
      }
      set(brookwood?.group, 'transport');
      set(transport?.group, 'transport');
      set(world.group, 'transport'); // streetcar track, MARTA guideway, lamps; landmarks are tagged
      return m;
    },
  };
  // A load cancelled while building must not take over from the City that replaced it.
  if (!options.signal?.aborted) perf.attach(perfContext);

  /** A point the orbit target is gliding to (framing a place). */
  let glideTo: THREE.Vector3 | null = null;
  const cancelPendingTarget = () => {
    finishPriority();
    if (__CITY_STRIP__) openingStrip?.cancel();
    if (__CITY_STRIP__) stripCamera?.cancel();
    mosaic?.cancelTarget();
    pendingNorthTarget = undefined;
    pendingEastTarget = undefined;
  };
  const manualCamera = () => {
    cancelPendingTarget();
    if (options.follow?.active) options.follow.stop();
  };
  // Observe pan input before damping. A touch starts in PAN even when a second
  // finger is about to turn it into an orbit. Use the same 6 px slop as picking.
  const orbitInput = controls as unknown as { state: number; _pan(dx: number, dy: number): void };
  const applyPan = orbitInput._pan.bind(controls);
  let panX = 0, panY = 0;
  orbitInput._pan = (dx, dy) => {
    if (options.follow?.active) {
      panX += dx;
      panY += dy;
      if (Math.hypot(panX, panY) <= 6) return;
      dx = panX;
      dy = panY;
      manualCamera();
    }
    applyPan(dx, dy);
  };
  const startGesture = () => {
    panX = panY = 0;
    // In three r180 wheel zoom starts in NONE (-1), mouse dolly in DOLLY (1).
    if (orbitInput.state === -1 || orbitInput.state === 1) manualCamera();
  };
  if (__CITY_STRIP__ && mosaic) {
    const touched = () => { mosaic.touched = true; };
    for (const event of ['pointerdown','wheel','keydown']) window.addEventListener(event, touched, {capture:true, passive:true, once:true, signal:eastController.signal});
  }
  controls.addEventListener('start', startGesture);
  // A press keeps a link's pending target until it travels past the picking slop. A tap (inspecting
  // a vehicle, focusing the page) is not a camera move; dropping the target on pointerdown left a
  // Brookwood link parked at the downtown edge it was clamped to while its row loaded.
  const pressEvents = new AbortController();
  // Per pointer, so a second finger lifting does not forget the first one's press.
  const pressedAt = new Map<number, { x: number; y: number }>();
  renderer.domElement.addEventListener('pointerdown', e => {
    // Only the buttons OrbitControls moves the camera with (a pen eraser or a side button does not).
    if (e.button < 0 || e.button > 2) return;
    // A second finger is a pinch or twist: that takes the camera however small it stays.
    if (pressedAt.size) cancelPendingTarget();
    pressedAt.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }, { capture: true, signal: pressEvents.signal });
  renderer.domElement.addEventListener('pointermove', e => {
    const at = pressedAt.get(e.pointerId);
    if (!at || Math.hypot(e.clientX - at.x, e.clientY - at.y) <= 6) return;
    pressedAt.clear();
    cancelPendingTarget();
  }, { capture: true, signal: pressEvents.signal });
  for (const type of ['pointerup', 'pointercancel'] as const)
    renderer.domElement.addEventListener(type, e => { pressedAt.delete(e.pointerId); }, { capture: true, signal: pressEvents.signal });
  // A press released in another window never reports here; it must not make the next tap a pinch.
  window.addEventListener('blur', () => pressedAt.clear(), { signal: pressEvents.signal });
  // Sliced area builds stay out of the way while the camera is in use: while a gesture is held
  // (here) and whenever the view moves (watched once a frame, below).
  releaseCamera();
  const watchCamera = cameraWatch();
  controls.addEventListener('start', () => { sliceInput.dragging = true; sliceInput.inputAt = performance.now(); });
  controls.addEventListener('end', () => { sliceInput.dragging = false; sliceInput.inputAt = performance.now(); });
  // A gesture the browser cancels, or one whose window loses focus, never ends.
  const dropGesture = () => { sliceInput.dragging = false; };
  window.addEventListener('blur', dropGesture);
  renderer.domElement.addEventListener('pointercancel', dropGesture);
  /** Turn the view about its target; the frame loop's controls.update() applies it. */
  const rotateBy = (degrees: number) => {
    cancelPendingTarget();
    glideTo = null;
    const off = new THREE.Vector3().subVectors(camera.position, controls.target);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(degrees));
    camera.position.copy(controls.target).add(off);
  };
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  function holidayNote(x: number, z: number) {
    const core = terrain?.holidayNote(x, z) ?? east?.holidayNote(x, z) ?? north?.holidayNote(x, z);
    if (core) return core;
    if (mosaic) for (const area of mosaic.patches.values()) {
      const note = area.holidayNote(x, z);
      if (note) return note;
    }
    return null;
  }
  // Observe wheels for tap cancellation before the map gesture handler can consume them.
  const stopPicking = listenForTap(renderer.domElement, (clientX, clientY) => {
    if (!options.select) return;
    const r = renderer.domElement.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    const way = __CITY_STRIP__ ? bridge?.way : undefined;
    const yard = way?.yardSets.length
      ? { mesh:way.mesh,sets:way.yardSets,armourMoving:way.armourMoving } : undefined;
    const vehicle = pickVehicle(x, y, r.width, r.height, camera, trains.group, buses.positions, edges,
      scenery, freight?.poses, brookwood?.cars, brookwood?.freightPoses, streetcar.group,yard,busEdges);
    if (vehicle) return options.select(vehicle);
    const ground = holiday.on ? pickGround(x, y, r.width, r.height, camera, controls.target.y, targetY) : null;
    const note = ground && holidayNote(ground.x, ground.z);
    options.select(note ? { kind: 'holiday', note } : null);
  });
  const stopGestures = options.mapGestures ? mapGestures(controls, renderer.domElement, rotateBy, manualCamera, { legacy: legacyCamera, easeWheel: directCamera, motionPreference,
    // Over the east strip a zoom out doesn't drag the target back west toward the board.
    holdOnZoomOut: mosaic?.east ? () => square!.eastRows.some(id => { const r = square!.boardBounds[id], t = controls.target; return t.x >= r.minX && t.x <= r.maxX && t.z >= r.minZ && t.z <= r.maxZ; }) : undefined,
  }) : undefined;
  function releaseEast() {
    holdEast = false;
    attachNorthWhite?.();
    attachNorthWhite = undefined;
  }
  if (squareButton && mosaic) {
    squareButton.type = 'button';
    squareButton.textContent = 'Show full board';
    document.getElementById('city-info')?.append(squareButton);
    const loadFullBoard = (includeNorth = true) => {
      wholeBoardRequested = true;
      eastFailed = northFailed = false;
      mosaic.requestFullBoard(includeNorth);
      if (east && eastRailFailed) loadKingRail(east);
      // This explicit request also works as a retry when any geographic pack is missing.
      approachMosaic(400, -1500);
      approachEast(1400, 0);
      approachNorth(1400, 0);
    };
    const showBoard = (includeNorth:boolean) => {
      const frame = square!.fullBoardFrame(__CITY_STRIP__ && bridge?.ready ? mosaic.southEdge : 1100, __CITY_STRIP__ && bridge?.ready ? bridge.mask[1] : mosaic.framedNorthEdge(includeNorth), midtown, camera.aspect);
      if (__CITY_STRIP__ && bridge?.ready) {
        controls.maxDistance = Math.max(controls.maxDistance,frame.distance);
        const x = (bridge.mask[0] + bridge.mask[2])/2;
        mosaic.remember(x,frame.targetZ);
        setView(frame.azimuth,frame.tilt,frame.distance,x,frame.targetZ);
        return;
      }
      mosaic.remember(400, frame.targetZ);
      setView(frame.azimuth, frame.tilt, Math.min(controls.maxDistance, frame.distance), 400, frame.targetZ);
    };
    const frameFullBoard = (includeNorth = false) => {
      const frame = () => showBoard(includeNorth);
      if (__CITY_STRIP__ && (includeNorth || query.get('open')==='board') &&
          openingStrip?.waitForBoard(frame)) return;
      frame();
    };
    // Open on a curated landmark shot (city/opening-shots.ts; Sam, 2026-11-28), not the full board,
    // so no one starts beyond the far switch. A link with its own camera (cam=, a share URL) is placed
    // by main.ts after this and wins; profile cameras, the Brookwood study and drive keep theirs.
    // `?open=board` keeps the full-board frame.
    if (opening) prioritize(opening.x, opening.z);
    const ownCamera = opening || drive || brookwoodStudy || Object.hasOwn(profileCameras, profile) || !!parseCityCamera(query.get('cam'));
    const shot = rectangle && !ownCamera ? pickOpeningShot(query, undefined, undefined, camera.aspect) : null;
    // The opening owns the deadline even if the camera moves during the reveal.
    if (__CITY_STRIP__ && warmPaper) paperAllowance = paperWarmAllowanceMs(shot);
    if (shot) {
      holdEast = !!eastFar && shot.id === 'centennial' && !!options.whiteModel;
      const [x, z, bearing, tilt] = shot.cam;
      prioritize(x, z);
      // Aim at the shot from the first frame. A row not mounted yet draws as the white placeholder,
      // which dissolves into colour when the row arrives (requested first, ahead of the opening's
      // hold), so nothing jumps and the reveal waits for nothing.
      mosaic.remember(x, z);
      const at = pointOnBoard(x, z), offBoard = Math.hypot(at.x - x, at.z - z) >= 1;
      if (offBoard) openingTarget = { x, z };
      setView(-bearing, tilt, Math.min(controls.maxDistance, shotDistance(shot, camera.aspect, low ? 'low' : 'high')), x, z);
      approachMosaic(x, z, offBoard);
      // Keep the full-board request live. Only the opening chain starts
      // until the target mounts, fails or the visitor moves away.
      loadFullBoard(false);
    } else if (rectangle || !midtown) {
      loadFullBoard(false);
      if (!opening && !drive && !brookwoodStudy && !Object.hasOwn(profileCameras, profile)) frameFullBoard();
    }
    squareButton.onclick = () => {
      manualCamera();
      glideTo = null;
      loadFullBoard();
      frameFullBoard(true);
    };
  }

  // ---- sun, sky, weather --------------------------------------------------------------
  const C = (x: string) => new THREE.Color(x);
  const pal = {
    skyDay: C('#e4ecf7'), skyNight: C('#6f86c8'),
    gndDay: C('#a48d72'), gndNight: C('#2c3346'),
    bgDay: C('#e7e2d8'), bgDusk: C('#e2b998'), bgNight: C('#232a3f'),
    tableDay: C('#d8d2c6'), tableNight: C('#2b3142'),
    sunHigh: C('#fff1da'), sunLow: C('#ffa45c'),
    greySky: C('#cfd4da'), greyBg: C('#c6c8c9'), greyBgNight: C('#1e2229'), greySun: C('#e8ecf0'),
    overcastSky: C('#f4f5f2'), overcastGround: C('#c4bdb0'), overcastHaze: C('#e2e5e6'),
    morningSky: C('#ffe0c6'), morningHaze: C('#efbcab'),
    eveningSun: C('#ffbe62'), eveningHaze: C('#f7c48c'), afterglow: C('#ffb479'), twilightSky: C('#9daed6'),
    snowBg: C('#eef0f2'),
  };
  const sm = (a: number, c: number, x: number) => {
    const k = Math.min(1, Math.max(0, (x - a) / (c - a)));
    return k * k * (3 - 2 * k);
  };
  let atm: Atmosphere = { sunElev: 40, sunAz: 180, dark: 0, cloud: 0, rain: 0, snow: 0, fog: 0, storm: false };
  let skyDay = 180;
  function applySceneSeason(day: number, mounting?: SeamArea) {
    // Crowns grow and drop with the day, and a picked season moves no sun to redraw their shadows.
    if (day !== skyDay) renderer.shadowMap.needsUpdate = true;
    sliceInput.dayOfYear = skyDay = day;
    dormancy.value = dormancyAt(day);
    (terrain ?? world).setSeason(day);
    eastFar?.setSeason(day);
    if (__CITY_STRIP__) bridge?.runtime.setSeason(day);
    east?.setSeason(day);
    north?.setSeason(day);
    if (mosaic) for (const a of mosaic.patches.values()) if (a !== mounting) a.setSeason(day);
  }
  const wx = { cloud: 0, rain: 0, snow: 0, fog: 0 }; // eased toward the atmosphere's weather
  const reduceMotion = motionPreference.matches;
  const shadowTarget = new THREE.Vector3(Infinity, 0, Infinity);
  // The shadow camera moves in grid steps (80 m on low, 60 m on high), so a pan redraws the
  // map a few times instead of every frame (each redraw re-renders every caster in the box).
  // The light sits over the stepped point, snapped to whole shadow-map texels in light space,
  // so a re-centre lands the same shadow edges in the same places and nothing shimmers.
  const SHADOW_STEP_M = perfOverrides.shadowStepM ?? (low ? 80 : 60);
  // ...and at most one move-driven redraw per 250 ms; the last step lands once the pan settles.
  // On high, a target more than half the box from the centre (a fast pan when zoomed out)
  // redraws at once, so the shadowed patch never trails the view. Low keeps the gap.
  const SHADOW_GAP_MS = SHADOW_STEP_M ? 250 : 0;
  const lightX = new THREE.Vector3(), lightY = new THREE.Vector3(), lightZ = new THREE.Vector3();
  const shadowCentre = new THREE.Vector3();
  let shadowDrawnAt = -Infinity;
  // Low, far orbits: shadows fade out where a typical building's shadow is under 2 pixels, and the
  // map stops redrawing there, so every pan re-centre is free (a redraw at the default view submits
  // ~1.4M triangles, more than half a second scene).
  // The threshold is screen-space: a TYPICAL_H building's shadow (h / tan(sun elevation)) against
  // the pixel size at the orbit distance, so long dusk shadows stay further out. Strength fades
  // across 0.85-1x the threshold with the orbit, so a zoom never pops; redraws stop at zero
  // strength. Shadow programs stay compiled: toggling shadowMap.enabled or castShadow would change
  // every lit material's program key. ?perf&farshadow=<m> fixes the threshold (0: never).
  const TYPICAL_H = 12, SHADOW_PX = 2;
  let shadowsFar = false;
  let shadowDebug: object = {};
  if (perfEnabled) Object.assign(window, { __shadowFar: () => shadowDebug });
  const farShadowAt = (elevDeg: number) => {
    if (!low) return Infinity;
    if (perfOverrides.farShadowM !== null) return perfOverrides.farShadowM;
    const shadowLen = TYPICAL_H / Math.tan(Math.max(elevDeg, 2) * (Math.PI / 180));
    const pxPerM = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    // shadowLen / (orbit / pxPerM) < SHADOW_PX  =>  orbit > shadowLen * pxPerM / SHADOW_PX
    return (shadowLen * pxPerM) / SHADOW_PX;
  };
  let shadowLodDirty = false;
  let shadowElev = Infinity;
  let shadowAz = Infinity;

  function environment(dt: number) {
    const el = atm.sunElev;
    const day = sm(-6, 10, el);
    const gold = (1 - sm(3, 28, el)) * sm(-3, 2, el);
    const elDir = Math.max(el, 4) * (Math.PI / 180);
    const az = atm.sunAz * (Math.PI / 180);
    const t = controls.target;
    const orbit = camera.position.distanceTo(t);
    if (__CITY_STRIP__) {
      // The apron is the first shadow receiver. At a close Lindbergh view the
      // wide-board bias can skip the narrow tyre contact on that surface.
      const distance = Math.max(Math.abs(t.x - 2035), Math.abs(t.z + 7720));
      const contact = bridge?.way ? (1 - sm(100, 180, distance)) * (1 - sm(300, 500, orbit)) : 0;
      sun.shadow.bias = THREE.MathUtils.lerp(cityShadowBias, -0.0002, contact);
      sun.shadow.normalBias = THREE.MathUtils.lerp(cityShadowNormalBias, 0.06, contact);
    }
    const farAt = farShadowAt(el);
    const nextReach = stepShadowBox(sun.shadow, orbit, el, low, reach);
    if (nextReach !== reach) {
      reach = nextReach;
      // A resized box redraws at once: the fade's span is already measured against it.
      shadowLodDirty = true;
      shadowDrawnAt = -Infinity;
    }
    // Full strength inside 0.85x, none beyond 1x; casters off once beyond (strength is 0 there).
    sun.shadow.intensity = Number.isFinite(farAt) ? THREE.MathUtils.clamp((farAt - orbit) / (0.15 * farAt), 0, 1) : 1;
    if (perfEnabled) shadowDebug = { orbit: Math.round(orbit), farAt: Math.round(farAt), intensity: sun.shadow.intensity, far: shadowsFar, elev: Math.round(el * 10) / 10 };
    const nextFar = shadowsFar ? orbit > 0.97 * farAt : orbit > farAt;
    if (nextFar !== shadowsFar) {
      shadowsFar = nextFar;
      // Going far the map just stops redrawing (strength is 0 there). Coming back it is stale, so
      // redraw once. (three's shadow pass tests casters against the main camera's layers, so a
      // layer on the shadow camera cannot empty it; the saving is the skipped redraws.)
      if (!nextFar) renderer.shadowMap.needsUpdate = true;
    }
    // A house tile that swapped its near and far versions changes what casts shadows.
    // Bitwise so both flags are consumed every frame (the house one also counts frames).
    // Transport far form (terrain/far-form.ts): lamp heads follow the same glow as world.setNight.
    updateFarForms(camera.position, low ? 'low' : 'high', world.night.value);
    // Low: a swap marks the map dirty and redraws within the same 250 ms gap as a camera move, so
    // a fly-over that swaps tiles every few frames redraws ~4 times a second, not every swap (route:north
    // logged 206-216 redraws in 10 s, each about a million triangles). High redraws on each swap.
    if (Number(takeHouseLodChange()) | Number(takeGroundLodChange()) | Number(takeFarChange())) {
      if (low && !perfOverrides.shadowGapOld) shadowLodDirty = true; else renderer.shadowMap.needsUpdate = true;
      // A late swap changes what draws: ?perf=run must not sample before it settles.
      if (perfEnabled) perf.phase('lod:swap');
    }
    // Low re-centres on a step that grows with the orbit (0.15 x, at least 80 m): from far away the
    // same 80 m step came round many times a second while panning, for shadows a few pixels wide.
    // Capped at a quarter of the shadow box (260 m on low): an uncapped 0.15 x orbit is ~3.2 km at
    // the default view, three times the box, and with the 0.6 hysteresis the target could pan ~1.9 km
    // away from its shadows before the box followed. Far orbits are the far-shadow rule's to handle.
    const step = low && SHADOW_STEP_M && !perfOverrides.shadowGapOld ? shadowStepM(camera.position.distanceTo(t), SHADOW_STEP_M, 2 * reach) : SHADOW_STEP_M;
    const snap = (v: number) => step ? Math.round(v / step) * step : v;
    const sx = snap(t.x), sz = snap(t.z);
    const now = performance.now();
    // Hysteresis: re-centre only once the target is 0.6 of a step from the current centre on an
    // axis (a fresh centre is at most half a step away), so a target resting on a cell boundary
    // cannot flip the shadow box back and forth.
    const off = (v: number, c: number) => Math.abs(v - c) > step * 0.6;
    const moved = SHADOW_STEP_M ? off(t.x, shadowTarget.x) || off(t.z, shadowTarget.z) : t.distanceToSquared(shadowTarget) > 1;
    const far = !low && Math.max(Math.abs(t.x - shadowTarget.x), Math.abs(t.z - shadowTarget.z)) > reach / 2;
    const turned = Math.abs(el - shadowElev) > 0.1 || Math.abs(atm.sunAz - shadowAz) > 0.1;
    // The gap applies to sun moves too, so a sped-up clock cannot redraw every frame.
    // Far from the board the centre still follows the target (the light sits over it; a session
    // that opens far would otherwise keep the initial Infinity), but nothing redraws.
    if ((moved || turned || shadowLodDirty) && (shadowsFar || far || now - shadowDrawnAt >= SHADOW_GAP_MS)) {
      if (!shadowsFar) renderer.shadowMap.needsUpdate = true;
      shadowLodDirty = false;
      shadowDrawnAt = now;
      shadowTarget.set(sx, t.y, sz);
      shadowElev = el;
      shadowAz = atm.sunAz;
    }
    const lx = SHADOW_STEP_M ? shadowTarget.x : t.x, lz = SHADOW_STEP_M ? shadowTarget.z : t.z;
    // Light-space axes as the shadow camera's lookAt builds them (z toward the sun, up = +y).
    lightZ.set(Math.sin(az) * Math.cos(elDir), Math.sin(elDir), -Math.cos(az) * Math.cos(elDir));
    lightX.crossVectors(sun.shadow.camera.up, lightZ).normalize();
    lightY.crossVectors(lightZ, lightX);
    shadowCentre.set(lx, 0, lz);
    const shadowTexel = (2 * reach) / shadowSize;
    const q = (v: number) => Math.round(v / shadowTexel) * shadowTexel - v;
    shadowCentre.addScaledVector(lightX, q(shadowCentre.dot(lightX))).addScaledVector(lightY, q(shadowCentre.dot(lightY)));
    sun.target.position.copy(shadowCentre);
    sun.position.copy(shadowCentre).addScaledVector(lightZ, 2000);
    sun.intensity = 2.9 * sm(-1, 7, el);
    sun.color.copy(pal.sunHigh).lerp(pal.sunLow, gold);
    hemi.color.copy(pal.skyNight).lerp(pal.skyDay, day);
    hemi.groundColor.copy(pal.gndNight).lerp(pal.gndDay, day);
    hemi.intensity = 1.05 + 0.45 * day;
    bg.copy(pal.bgNight).lerp(pal.bgDay, day).lerp(pal.bgDusk, gold * 0.7);
    tableMat.color.copy(pal.tableNight).lerp(pal.tableDay, day);
    const night = atm.dark;
    // ~60 landmarks and every area take setNight; night only moves with the clock, so apply it when
    // it moves, when something mounts (addArea, or any new geometry), and once a second regardless.
    const geometries = renderer.info.memory.geometries;
    const applyNight = nightEveryFrame || nightDirty || !(Math.abs(night - nightApplied) <= 0.001)
      || geometries !== nightGeometries || ++nightFrames >= 60;
    if (applyNight) {
      nightDirty = false;
      nightApplied = night;
      nightGeometries = geometries;
      nightFrames = 0;
      world.setNight(night);
      platforms?.setNight(night);
      floyd?.setNight(night);
      eastRail?.setNight(night, mosaic?.areas.get('east-s10')?.terrainTriangles);
      eastFar?.setNight(night);
      if (__CITY_STRIP__ && bridge) {
        bridge.night.value = night;
        bridge.way?.night(night);
      }
      hyatt?.setNight(night);
      parking260?.setNight(night);
      marquis?.setNight(night);
      marquisOne?.setNight(night);
      marquisTwo?.setNight(night);
      capitalCityClub?.setNight(night);
      medicalArts?.setNight(night);
      jwMarriott?.setNight(night);
      hilton?.setNight(night);
      altitude?.setNight(night);
      americanHotel?.setNight(night);
      thirtyAllen?.setNight(night);
      wdGrant?.setNight(night);
      ellisHotel?.setNight(night);
      twelve?.setNight(night);
      truist?.setNight(night);
      westin?.setNight(night);
      peachtreeCenter?.setNight(night);
      hub?.setNight(night);
      peachtree?.setNight(night);
      library?.setNight(night);
      flatiron?.setNight(night);
      healey?.setNight(night);
      footballHall?.setNight(night);
      museumTower?.setNight(night);
      courtlandGrand?.setNight(night);
      oneParkTower?.setNight(night);
      parkPlaceTower?.setNight(night);
      tDeck?.setNight(night);
      hardRock?.setNight(night);
      theLandmark?.setNight(night);
      landmarkDeck?.setNight(night);
      fiftyFiveParkPlace?.setNight(night);
      fultonBank?.setNight(night);
      davisons?.setNight(night);
      ritzCarlton?.setNight(night);
      southernBell?.setNight(night);
      rhodesHaverty?.setNight(night);
      empireBuilding?.setNight(night);
      commerceBuilding?.setNight(night);
      hundredEdgewood?.setNight(night);
      metropolitan?.setNight(night);
      mariettaBackdrop?.setNight(night);
      one12Courtland?.setNight(night);
      citizensTrust?.setNight(night);
      fultonGovernmentCenter?.setNight(night);
      internationalGarage?.setNight(night);
      georgiaAquarium?.setNight(night);
      peachtreeInternationalDeck?.setNight(night);
      worldOfCocaCola?.setNight(night);
      williams250?.setNight(night);
      fultonCourthouse?.setNight(night);
      peachtreeOffices?.setNight(night);
      williamOliver?.setNight(night);
      omniAtlanta?.setNight(night);
      fivePointsPlaza?.setNight(night);
      twoPeachtree?.setNight(night);
      fairliePoplar?.setNight(night);
      georgiaPower?.setNight(night);
      peachtreeTowers?.setNight(night);
      georgiaPacific?.setNight(night);
      russell?.setNight(night);
      centennial?.setNight(night);
      skyView?.setNight(night);
      capitol?.setNight(night);
      arena?.setNight(night);
      atlantaCityHall?.setNight(night);
      americasMart?.setNight(night);
      hurtBuilding?.setNight(night);
      hurtGarage?.setNight(night);
      theCenter?.setNight(night);
      samNunn?.setNight(night);
      aymDeck?.setNight(night);
      theMitchell?.setNight(night);
      renaissanceLofts?.setNight(night);
      barclayHotel?.setNight(night);
      allenPlaza55?.setNight(night);
      tenParkPlace?.setNight(night);
      oneParkPlace?.setNight(night);
      imperialHotel?.setNight(night);
      georgeMuse?.setNight(night);
      candler?.setNight(night);
      equitable?.setNight(night);
      olympia?.setNight(night);
      grady?.setNight(night);
      terrain?.setNight(night);
      east?.setNight(night);
      north?.setNight(night);
      stopsDowntown?.setNight(night);
      northStops?.setNight(night);
      if (mosaic) for (const a of mosaic.patches.values()) a.setNight(night);
    }
    downtownBatches?.sync(); // after every downtown landmark's setNight
    bloom.strength = 0.55 * night;
    // A one-frame warm-up runs bloom at strength 0 by day (it adds nothing), so its blur shaders compile
    // then and not on the first dusk frame.
    bloom.enabled = !low && (night > 0.02 || bloomWarmFrames > 0) && !perfOverrides.nopass.has('bloom');
    if (bloomWarmFrames > 0) bloomWarmFrames--;

    const ease = 1 - Math.exp(-dt * 2);
    wx.cloud += (atm.cloud - wx.cloud) * ease;
    wx.rain += (atm.rain - wx.rain) * ease;
    wx.snow += (atm.snow - wx.snow) * ease;
    dusting.value = wx.snow < .001 ? 0 : wx.snow;
    if (__CITY_STRIP__) bridge?.setCoverWeather(dormancy.value, dusting.value);
    wx.fog += (atm.fog - wx.fog) * ease;
    const cl = wx.cloud;
    // Cloud dims and greys the clear-sky lights (cloud-veil.ts).
    const dry = applyCloud({ sun, hemi, bg }, pal, wx, el, day);
    // The rising sun is east of the meridian. Ease from civil dawn into the morning sky.
    const morning = sm(-6, 2, el) * (1 - sm(4, 24, el)) * sm(0, 0.65, Math.sin(az))
      * dry * (1 - 0.75 * cl) * (1 - wx.fog);
    hemi.color.lerp(pal.morningSky, 0.38 * morning);
    bg.lerp(pal.morningHaze, 0.45 * morning);
    // Low western sun picks out façades and tree crowns; the sky keeps its cool ambient fill.
    const west = sm(0, 0.65, -Math.sin(az)) * dry * (1 - cl) * (1 - wx.fog);
    const evening = (1 - sm(5, 16, el)) * west;
    const beam = sm(-1.25, 5, el) * evening;
    sun.color.lerp(pal.eveningSun, 0.9 * beam);
    sun.intensity += 1.7 * beam;
    // The visible solar disc fades first. Scattered light above the horizon outlasts it.
    const twilight = sm(-9, -2, el) * (1 - sm(1, 8, el)) * west;
    hemi.color.lerp(pal.twilightSky, 0.55 * twilight);
    hemi.intensity += 0.45 * twilight;
    bg.lerp(pal.eveningHaze, 0.32 * beam);
    bg.lerp(pal.afterglow, 0.48 * twilight * sm(-7, -1, el));
    bg.lerp(pal.snowBg, wx.snow * day * 0.4);
    // Amber low sun, cool shade, the weather-tinted backdrop and the daylight grade (sky-look.ts).
    applySkyLook({ sun, hemi, bg, table: tableMat }, wx, el, atm.sunAz, orbit, skyDay);
    grade.uniforms.uLift.value = gradeLift(el);
    // Storm's lightning (lightning.ts): the lights and backdrop already in the scene, set afresh each
    // frame, so a flash leaves nothing behind. Off with reduced motion, on a paused clock and under
    // ?perf, so stills and timed runs repeat.
    const flashing = atm.storm && !motionPreference.matches && !options.clockPaused?.() && !options.stormExpired?.() && !perfEnabled;
    const flash = lightning(dt, flashing);
    const level = heldFlash ?? flash.level;
    if (level > 0) {
      hemi.color.lerp(FLASH_SKY, 0.6 * level);
      hemi.groundColor.lerp(FLASH_SKY, 0.4 * level);
      hemi.intensity += 1.2 * level;
      bg.lerp(FLASH_SKY, 0.3 * level);
      tableMat.emissive.lerp(FLASH_SKY, 0.3 * level * (1 - night));
    }
    renderer.toneMappingExposure = EXPOSURE * (1 + 0.12 * level);
    const showBolt = heldFlash === null ? flash.bolt : heldFlash > 0;
    if (showBolt && (heldFlash === null ? flash.strike !== boltStrike : boltStrike === -1)) {
      boltStrike = heldFlash === null ? flash.strike : 0;
      boltStruck = !!bolt.strike(camera, controls.target.y, renderer.domElement.clientHeight,
        // The whole footprint only while the white file draws what isn't built; without it, built ground.
        (x, z) => mosaic && placeholder ? mosaic.covers(x, z) : Math.hypot(pointOnBoard(x, z).x - x, pointOnBoard(x, z).z - z) < 1);
    }
    bolt.mesh.visible = showBolt && boltStruck;
    // A held ?perf still is not a flash to wait out.
    flashing3d = heldFlash === null && (level > 0 || bolt.mesh.visible);
    world.setWet(wx.rain);
    eastFar?.setWet(wx.rain);
    if (__CITY_STRIP__) bridge?.setWet(wx.rain);
    terrain?.setWet(wx.rain);
    east?.setWet(wx.rain);
    north?.setWet(wx.rain);
    if (mosaic) for (const a of mosaic.patches.values()) a.setWet(wx.rain);
    // A dev close orbit (?dev&mindist) keeps the fog of the normal 150 m limit, so nearby detail stays clear.
    const dist = Math.max(camera.position.distanceTo(controls.target), controls.minDistance < ORBIT_MIN ? ORBIT_MIN : 0);
    const f = Math.max(wx.fog, wx.rain * 0.5);
    const fog = scene.fog as THREE.Fog;
    // Summer's warm haze grades the sun and the city's distance, under clear and overcast skies only.
    // The backdrop keeps its colour. It is not weather: no card reads it.
    const haze = summerHaze(skyDay) * gradeLift(el) * hazeSky(wx.rain, wx.snow, wx.fog);
    fog.color.copy(bg);
    if (haze) { fog.color.lerp(HAZE_WARM, 0.75 * haze); sun.color.lerp(HAZE_SUN, 0.6 * haze); }
    // Haze starts nearer than weather fog, so it shows in a close view without closing the far one.
    fog.near = dist * Math.min(1.5 - 0.65 * f, 1.5 - 1.3 * haze);
    fog.far = dist * Math.min(3.0 - 1.25 * f, 3.0 - 1.6 * haze);
    // The drive view looks a few metres ahead, so its orbit distance says nothing: its box stays unsized.
    const weatherOrbit = drive ? 0 : camera.position.distanceTo(controls.target);
    if (drive) weatherAt.copy(controls.target);
    else weatherCentre(camera.position, controls.target, weatherAt);
    rain.update(reduceMotion ? 0 : performance.now() / 1000, weatherAt, reduceMotion ? 0 : wx.rain, weatherOrbit);
    snow.update(performance.now() / 1000, weatherAt, reduceMotion ? 0 : wx.snow, renderer.getPixelRatio(), weatherOrbit);
    // Keep the centre readable while fog softens the edges, matching the Map atmosphere.
    for (const pass of [hts, vts]) {
      pass.uniforms.uStrength.value = tilt + wx.fog * 4;
      pass.enabled = tilt + wx.fog * 4 > 0.01 && !perfOverrides.nopass.has('tilt');
    }
  }

  // ---- loop -----------------------------------------------------------------------------
  let raf = 0;
  let frames = 0;
  let speciesTs = performance.now();
  let fpsT = performance.now();
  let fps = 0;
  let lastFrame = performance.now();
  const project = makeProjector(manifest.origin);
  const busSampleMs = 250;
  const timetableReach = new THREE.Sphere(new THREE.Vector3(), 125);
  let timetableFixes: BusState[] | null = null;
  let nextBusSample = 0;
  let busSamplePriority: string | undefined;
  let lastBusClock: number | undefined;
  let lastBusWall = 0;
  const visibleTimetableBus = (lon: number, lat: number, prioritized: boolean) => {
    const [x, z] = project(lon, lat);
    if (prioritized && (mosaic?.unmountedAt(x, z) || openingStrip?.contains(x, z))) return true;
    if (!buses.coversTimetablePoint(x, z)) return false;
    // Bay ownership needs the surrounding timetable traffic even off camera.
    if (prioritized || buses.nearTimetableBays(x, z)) return true;
    // Include the snap allowance, nearby shadows, and differences between orbit and road height.
    timetableReach.center.set(x, targetY(x, z), z);
    return trafficView.intersectsSphere(timetableReach);
  };
  const driveStart = performance.now();
  let readTurnbacks: TurnbackReader | undefined;
  const citySupplement: CityTrainSupplement | undefined = __CITY_STRIP__ ? now => {
    if (!northLine?.getBatches()) return;
    readTurnbacks ??= options.terminalTurnbacks?.(LINDBERGH);
    if (readTurnbacks) return northLine.turnbacks(readTurnbacks(now));
  } : undefined;
  function locate(v: Followed, states: ReturnType<typeof options.trains>): (Fix & { cabBeyondStation?: boolean }) | null {
    if (__CITY_STRIP__ && typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__ && v.id === 'study-train')
      return (window as Window & { simulatedFix?: Fix }).simulatedFix ?? null;
    if (__CITY_STRIP__ && v.kind==='yard') {
      const way=bridge?.way, set=way?.yardSets.find(stock=>stock.id===v.id);
      if (!set || !way) return null;
      const cars=set.matrices.map(({elements:m})=>({x:m[12],z:m[14]}));
      if (way.armourEastbound(v.id)) cars.reverse();
      // The middle pair frames the whole set and stays centred across shunt reversals.
      const mid = cars.length / 2;
      const centre = { x: (cars[mid-1].x + cars[mid].x) / 2, z: (cars[mid-1].z + cars[mid].z) / 2 };
      return {id:v.id,tier:'illustrative',...centre,cars,aim:[centre],hidden:null};
    }
    if (v.kind === 'train') {
      const t = states.find(s => s.id === v.id) ?? options.trainById?.(v.id);
      if (!t) return null;
      const [gx, gz] = project(t.lon, t.lat);
      // Where the consist is drawn (a timetable train calling at a ghost platform is berthed along it,
      // up to ~140 m from its GTFS point), so follow frames the ghost it shows; the cover is judged
      // at the source position.
      const drawn = trains.drawnCentre(t.id);
      const [x, z] = drawn ? [drawn.x, drawn.z] : [gx, gz];
      const cars = leadFirst([...trains.group.children, ...(brookwood?.cars.children ?? []), ...streetcar.cars()]
        .filter(c => c.userData.trainId === t.id));
      // Where MARTA's cars run, tunnels included: CityTrains' places, and the North Line's own cars
      // (in the same group) where it draws them. Only the board's edges cut these.
      const board = perimeter || trainEdges;
      const places = trains.followCars(t.id, board);
      for (const c of trains.group.children) {
        if (!c.visible || c.userData.trainId !== t.id || c.userData.cityTrains) continue;
        c.updateWorldMatrix(true, false);
        places.set(c.userData.consistIndex, keptCar(
          new THREE.Vector3(0, 0, -CAR_LENGTH / 2).applyMatrix4(c.matrixWorld),
          new THREE.Vector3(0, 0, CAR_LENGTH / 2).applyMatrix4(c.matrixWorld),
          c.userData.northBoard ?? board, 1, !!c.userData.northBoard));
      }
      const aim = [...places].sort((a, b) => a[0] - b[0]).flatMap(([, c]) => c ?? []);
      return { id: t.id, pathId: t.pathId, tier: t.s.tier, routeId: t.routeId, heading: t.heading, turnback: t.turnback, x, z, cars,
        ...(aim.length && { aim }),
        ...(__CITY_STRIP__ && bridge && !bridge.way && northLine?.cabBeyondStation?.(t) && { cabBeyondStation:true }),
        hidden: __CITY_STRIP__ && bridge?.way && northLine && !cars.length &&
          inNorthBore(northLine.cars(),t.id,bridge.way.clipZ) ? 'underground' : trainHidden(trainRail, t.routeId, t.pathId, t.s.value, gx, gz) };
    }
    if (v.kind === 'freight') {
      const cars = leadFirst([...(freight?.poses.children ?? []), ...(brookwood?.freightPoses.children ?? [])]
        .filter(c => c.userData.trainId === v.id));
      if (__CITY_STRIP__ && bridge && v.id === 'illustrative:freight:norcross') {
        const cab = brookwood?.freightCab();
        if (cab) return { id: v.id, tier: 'illustrative', ...cab, cars, hidden: null,
          cabBeyondStation: !bridge.way && cab.z < -5700 };
      }
      // The downtown passage's units wherever they run, under cover too, so follow stays on the lead.
      const aim = freight && String(v.id).startsWith(FREIGHT_ID) ? freight.followCars(options.clockMs()) : [];
      if (!cars.length) {
        // Wholly under a cover.
        if (!aim.length) return null;
        return { id: v.id, tier: 'illustrative', x: aim[0].x, z: aim[0].z, cars: [], aim, hidden: 'covered' };
      }
      return { id: v.id, tier: 'illustrative', x: cars[0].x, z: cars[0].z, cars, ...(aim.length && { aim }), hidden: null };
    }
    if (v.kind === 'bus') return buses.followPosition(v.id);
    return null;
  }
  /** The x-rayed vehicle's centreline (world, at mid-height) and the ink's self radius. */
  const xraySelf: THREE.Vector3[] = [];
  const ghostView = new THREE.Frustum(), ghostViewMatrix = new THREE.Matrix4();
  /** Whether ink ran last frame (ghosts are drawn by it). */
  let inkRan = false;
  /** The x-rayed body around its centreline: half width, and reach below and above (metres). */
  const xraySelf_ = { r: 1.8, below: 2.8, above: 2.15 };
  const BODY = { train: { r: 1.8, below: 2.8, above: 2.15 }, bus: { r: 1.5, below: 2.0, above: 1.85 } };
  /** The x-rayed vehicle's service colour (map/layers.ts MODE_COLOR: colour means the kind of service). */
  const xrayColor = new THREE.Color(MODE_COLOR.heavy_rail);
  const routeMode = new Map(rf.routes.map(r => [r.id, r.mode]));
  // Downtown's board edges would cut away a car x-rayed on another board (Brookwood): such cars
  // keep their own four planes, or none.
  const NO_CLIP = Array.from({ length: 4 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
  const xrayMatrix = new THREE.Matrix4();
  /**
   * X-ray everything of the selected vehicle that CityTrains doesn't place: a bus, a streetcar,
   * and rail cars from other sources (the North Line, Brookwood). Each source mesh's geometry is
   * its own batch, drawn from its world matrix; its centreline lets ink skip the visible part.
   */
  function xrayOthers(target: ReturnType<typeof xrayTarget>, states: readonly TrainState[]) {
    xraySelf.length = 0;
    if (!ghosts || !target) return;
    if (target.kind === 'bus') {
      const i = buses.positions.findIndex(p => p.id === target.id);
      if (i < 0) return;
      buses.mesh.getMatrixAt(i, xrayMatrix);
      ghosts.batch(buses.mesh.geometry, () => buses.mesh.geometry, busEdges, 1, false).add(xrayMatrix.premultiply(buses.mesh.matrixWorld), GHOST.xrayBus);
      pushCarEnds(xraySelf, xrayMatrix, 5.5, 1.6);
      Object.assign(xraySelf_, BODY.bus);
      xrayColor.set(MODE_COLOR.bus);
      return;
    }
    xraySelf.push(...trains.xrayPoints);
    Object.assign(xraySelf_, BODY.train);
    const routeId = states.find(t => t.id === target.id)?.routeId;
    xrayColor.set(MODE_COLOR[(routeId && routeMode.get(routeId)) || 'heavy_rail'] ?? MODE_COLOR.heavy_rail);
    const trams = new Set<THREE.Object3D>(streetcar.cars());
    const cars = [...trains.group.children, ...(brookwood?.cars.children ?? []), ...trams]
      .filter(c => c.visible && c.userData.trainId === target.id && !c.userData.cityTrains) as THREE.Mesh[];
    // Lead first, so the centreline runs along the consist.
    cars.sort((a, b) => (a.userData.consistIndex ?? 0) - (b.userData.consistIndex ?? 0));
    if (__CITY_STRIP__ && cars.some(c => c.userData.lenox)) {
      const cuts = northLine?.branchCuts();
      if (cuts) ghosts.platforms(NO_CLIP, 1).add(cuts.island, platformLevel(-cuts.depth));
    }
    for (const car of cars) {
      if (!car.isMesh) continue;
      const streetcarCar = trams.has(car);
      car.updateWorldMatrix(true, false);
      const own = (Array.isArray(car.material) ? car.material[0] : car.material)?.clippingPlanes;
      ghosts.batch(car.geometry, () => car.geometry, car.userData.northBoard ?? (own?.length === 4 ? own : NO_CLIP), 8, false)
        .add(car.matrixWorld, streetcarCar ? GHOST.xrayStreetcar : GHOST.xrayTrain);
      // Each source's own body: its geometry's box (a Viewliner roof stands higher than a CQ400's).
      const box = car.geometry.boundingBox ?? (car.geometry.computeBoundingBox(), car.geometry.boundingBox!);
      const mid = (box.min.y + box.max.y) / 2, half = (box.max.y - box.min.y) / 2;
      pushCarEnds(xraySelf, car.matrixWorld, (car.userData.lengthM ?? CAR_LENGTH) / 2 - 1, mid);
      xraySelf_.r = Math.max(xraySelf_.r, Math.max(box.max.x, -box.min.x) + 0.2);
      xraySelf_.above = Math.max(xraySelf_.above, half + 0.25);
      xraySelf_.below = Math.max(xraySelf_.below, half + 0.9);
    }
  }
  const frame = (ts: number) => {
    refreshedSun = false;
    if (mosaic?.priority && (options.follow?.active ||
        (mosaic.priority.size && [...mosaic.priority].every(id => mosaic.areas.has(id))))) {
      if (__CITY_STRIP__ && square && mosaic.direct && mosaic.direct !== 'r16' && !options.follow?.active && mosaic.priority.size === 1) {
        const boards = Object.entries(square.boardBounds).map(([id,bounds]) => ({id,bounds}));
        const shares = square.screenShares(camera, controls.target.y, boards, camera.position.distanceTo(controls.target)*2.5+1000);
        if (!mosaic.extendVisible(shares,camera.position)) finishPriority();
      } else finishPriority();
    }
    raf = requestAnimationFrame(frame);
    const frameStart = performance.now();
    // The reveal can finish during a frame. Release on the next frame, before a pan or
    // follow draws, with complete white cover even if colour takes another round trip.
    if (!holdEast && attachNorthWhite) releaseEast();
    if (!emptyHidden) {
      // Downtown is all built by the first frame; areas are checked as they mount (addArea).
      emptyHidden = true;
      if (!keepEmpty) hideEmptyMeshes(scene);
    }
    followPixelRatio();
    if (!staticFrozen) {
      // Downtown's world, board and scenery are all built by the first frame.
      staticFrozen = true;
      freezeStatic(world.group);
      freezeSelf(terrain?.group);
      freezeStatic(terrain?.board);
      freezeStatic(terrain?.scenery);
      freezeStatic(rolloutBatch.group);
    }
    options.beforeFrame?.(ts);
    // Camera smoothing is tuned per 60 Hz frame; scale it by the real frame time so a drag coasts
    // the same at 30, 60 and 120 fps (city/camera-damping.ts). `?camera=legacy` keeps it per frame.
    const frameMs = legacyCamera ? 1000 / 60 : ts - lastFrame;
    // While a pointer is down, the old controls also took a damping step from each (frame-aligned)
    // pointer event: two per 60 Hz frame. Keep that feel, now by time instead of event count.
    const dragging = orbitInternals.state !== -1;
    const step = frameFraction(DAMPING_PER_60HZ_FRAME, frameMs);
    controls.dampingFactor = legacyCamera || !dragging ? step : 1 - (1 - step) * (1 - step);
    directDrag?.frame(ts);
    stopGestures?.tick?.(frameMs);
    frameDt = Math.min(1, Math.max(0, (ts - lastFrame) / 1000));
    environment(frameDt);
    lastFrame = ts;
    if (__CITY_STRIP__ && stripCamera) {
      const link = stripCamera.takeLink();
      if (link && !options.follow?.active) {
        camera.position.sub(controls.target);
        controls.target.set(link.x, targetY(link.x, link.z), link.z);
        camera.position.add(controls.target);
      }
    }
    // Watching a vehicle counts as using the camera, even while it stands still.
    if (options.follow?.vehicle) sliceInput.inputAt = performance.now();
    if (glideTo) {
      // A glide onto east white follows the ground it lands on: the row may mount under it.
      if (mosaic?.whiteStands.size) glideTo.y = targetY(glideTo.x, glideTo.z);
      const step = glideTo.clone().sub(controls.target).multiplyScalar(reduceMotion ? 1 : frameFraction(GLIDE_PER_60HZ_FRAME, frameMs));
      controls.target.add(step);
      camera.position.add(step);
      // Done within a fixed distance, the same at any frame rate (0.05 m of a 60 Hz step).
      if (glideTo.distanceTo(controls.target) < 0.05 / GLIDE_PER_60HZ_FRAME) glideTo = null;
    }
    if (drive) {
      controls.enabled = false;
      const {eye,ahead} = drive((ts-driveStart)/1000);
      approachMosaic(eye.x,eye.z);
      approachEast(eye.x,eye.z);
      approachNorth(eye.x,eye.z);
      const floor = (p:typeof eye) => {
        const boards = [trafficOptions, east?.connectorBoard, north?.connectorBoard,
          ...Array.from(mosaic?.patches.values() ?? [], a=>a.connectorBoard)];
        for (const board of boards) {
          if(!board)continue;
          const b=board.city.bounds;
          if(p.x<b.minX || p.x>b.maxX || p.z<b.minZ || p.z>b.maxZ)continue;
          const y=board.roadHeight(p.x,p.z,p.road);
          if(y!==null) return y;
        }
        return targetY(p.x,p.z);
      };
      camera.position.set(eye.x, floor(eye)+1.55, eye.z);
      controls.target.set(ahead.x,floor(ahead)+1.65,ahead.z);
      camera.lookAt(controls.target);
      if (scene.fog instanceof THREE.Fog) { scene.fog.near=110; scene.fog.far=800; }
    } else {
      if (options.follow?.active) manualHeight.reset();
      const dy = manualHeight.advance(frameMs);
      controls.target.y += dy;
      camera.position.y += dy;
      cameraFrame = true;
      controls.update();
      cameraFrame = false;
    }
    freightNight.value = atm.dark;
    if (lightPools) {
      lightPools.setNight(atm.dark, wx.rain);
      lightPools.setEye(camera.position);
      lightPools.begin();
    }
    // Every producer each frame: traffic layers and the North Line are rebuilt as boards mount.
    buses.lights = trains.lights = streetcar.lights = lightPools;
    if (freight) freight.lights = lightPools;
    if (northLine) northLine.lights = lightPools;
    brookwood?.setLights(lightPools);
    for (const layer of [traffic, arterials, midtownArterials]) if (layer) layer.lights = lightPools;
    buses.night.value = atm.dark;
    const busFollow = options.follow?.vehicle;
    const busPick = busFollow?.kind === 'bus' ? busFollow : options.selected?.();
    const busPriority = busPick?.kind === 'bus' ? busPick.id : undefined;
    const liveBusFixes = options.buses?.() ?? null;
    const timetableFleet = !liveBusFixes && !!options.timetableBuses;
    const busWall = timetableFleet ? performance.now() : ts;
    const sceneTime = options.clockMs();
    // A scrub or clock reset publishes the new pose immediately. Normal playback
    // draws from the sampled street poses between timetable ticks.
    const clockJump = timetableFleet && lastBusClock !== undefined &&
      Math.abs(sceneTime - lastBusClock - (busWall - lastBusWall) * (options.clockSpeed?.() ?? 1)) > 50;
    const sampleBuses = timetableFleet && (ts >= nextBusSample || busPriority !== busSamplePriority || clockJump);
    if (sampleBuses || (__CITY_STRIP__ && bridge && (liveBusFixes?.length || timetableFixes?.length))) {
      camera.updateMatrixWorld();
      trafficView.setFromProjectionMatrix(trafficViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (__CITY_STRIP__ && bridge) buses.view = trafficView;
    }
    if (sampleBuses) {
      timetableFixes = options.timetableBuses!(sceneTime, busPriority, visibleTimetableBus, stripBusKit ? buses.bayGeometry : undefined);
      nextBusSample = ts + busSampleMs;
      busSamplePriority = busPriority;
    } else if (!timetableFleet) {
      timetableFixes = null;
      nextBusSample = 0;
    }
    lastBusClock = timetableFleet ? sceneTime : undefined;
    lastBusWall = busWall;
    const busFixes = timetableFleet ? timetableFixes : liveBusFixes;
    buses.eye = camera.position;
    const streetBudget = __CITY_STRIP__ && low ? bridge?.runtime.selection : undefined;
    // The selected/followed bus gets first claim within the street limit.
    // Cars yield to both fleets when their combined draw would exceed the street room.
    buses.triangleLimit = timetableFleet ? streetBudget?.lowStreetTriangles() ?? Infinity : Infinity;
    buses.update(busFixes, ts, timetableFleet ? undefined : options.busObservationNow?.(), busPriority,
      timetableFleet && !clockJump ? busSampleMs : 0, timetableFleet && !sampleBuses, busFollow?.kind === 'bus');
    streetBusTriangles = buses.drawnTriangles();
    const states = options.trains(__CITY_STRIP__ && options.terminalTurnbacks ? citySupplement : undefined);
    // The followed vehicle, else the selected one (main.ts): its cars x-ray wherever hidden.
    // Ghosts draw only while ink runs (decided below, last frame's answer here): beyond ink's fade
    // they build nothing, so the far view pays no CPU and no ghost buffers.
    const ghostsLive = !!ghosts && inkRan;
    let xray = ghostsLive ? xrayTarget(options.follow?.vehicle, options.selected?.() ?? null) : null;
    if (xray?.kind === 'train') {
      const train = options.trainById?.(xray.id);
      if (train && train.id !== xray.id) xray = { ...xray, id: train.id };
    }
    ghosts?.begin();
    trains.ghosts = ghostsLive ? ghosts : null;
    if (ghostsLive) {
      // Ghosts only for trains in view (the selected train keeps its x-ray).
      camera.updateMatrixWorld();
      ghostView.setFromProjectionMatrix(ghostViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      trains.view = ghostView;
      trains.eye.copy(camera.position);
    }
    trains.xrayId = xray?.kind === 'train' ? xray.id : null;
    trains.followId = options.follow?.vehicle?.kind === 'train' ? options.follow.vehicle.id : null;
    // The paper frame conceals the entire train group. Allow the first
    // CQ400 geometry build on the next update, before any colour frame.
    if (!(__CITY_STRIP__ && warmPaper && !firstFrame && whiteModel?.phase === 'white' &&
        !options.follow?.active && !options.selected?.())) trains.update(states, atm.dark);
    trains.surfaceCars += northLine?.(states, atm.dark) ?? 0;
    trains.surfaceCars += streetcar.update(states, atm.dark);
    if (brookwood) {
      if (__CITY_STRIP__ && bridge?.way) brookwood.setStripRail(
        bridge.way.ribbon || (!low && bridge.runtime.packed), eastFar?.streetGrid('r16')?.groundAt);
      trains.surfaceCars += brookwood.update(states, atm.dark);
    }
    if (ghostsLive) xrayOthers(xray, states);
    else xraySelf.length = 0;
    // Pair wall time with the simulation sample. The RAF timestamp predates
    // row work, which can otherwise look like a time seek at 30×.
    const followWall = options.follow?.active ? performance.now() : ts;
    if (setRegalClock(sceneTime)) nightDirty = true; // applied next frame
    if (__CITY_STRIP__) bridge?.way?.advanceArmour(sceneTime);
    if (__CITY_STRIP__) bridge?.runtime.updateStreet(controls.target.x, controls.target.z, sceneTime, atm.dark);
    // Only while the downtown freight train is selected or followed (Sam: ghosts only for a selection).
    const picked = options.follow?.vehicle ?? options.selected?.() ?? null;
    const freightPicked = picked?.kind === 'freight' && String(picked.id).startsWith(FREIGHT_ID);
    if (freight) freight.ghosts = ghostsLive && freightGhosts && freightPicked ? ghosts : null;
    freight?.update(sceneTime);
    brookwood?.updateFreight(sceneTime);
    const followed = options.follow?.vehicle;
    let fix = followed ? locate(followed, states) : null;
    let waitForBus = false;
    if (followed?.kind === 'bus' && !fix) {
      const report = busFixes?.find(bus => bus.id === followed.id);
      if (report && buses.leftMappedRoads(report.id)) {
        options.follow!.stop('off-road');
      } else if (report) {
        const known = buses.waitingForRoad(report.id);
        const [x, z] = project(report.position.value.lon, report.position.value.lat);
        const road = known ?? (awaitingBusRoad(x, z) ? { x, z } : undefined);
        if (road) {
          if (busRoadWait?.id !== report.id) busRoadWait = { id: report.id, since: followWall };
          if (followWall-busRoadWait.since < 20_000) {
            // GPS can request a missing row. Only a drawn pose can move the camera.
            if (__CITY_STRIP__ && openingStrip?.contains(road.x, road.z)) void openingStrip.start();
            mosaic?.seek(road);
            approachMosaic(road.x, road.z);
            options.follow!.phase = 'loading';
            waitForBus = true;
          }
        } else if (!(mosaic?.covers(x, z) || openingStrip?.contains(x, z))) {
          const point = pointOnBoard(x, z);
          if (point.x !== x || point.z !== z) options.follow!.stop('outside');
        }
      }
    }
    if (!waitForBus) busRoadWait = undefined;
    if (fix && followed?.kind === 'train' && fix.id !== followed.id) options.follow!.continueTurn(fix);
    // A timetable trip replaced by live rail (or the reverse) hands off to its nearest match.
    if (followed && needsHandoff(options.follow?.vehicle, fix)) {
      const others = states.filter(s => liveSource(s.s.tier) !== liveSource(followed.tier)).flatMap(s => locate({ kind: 'train', id: s.id, tier: s.s.tier }, states) ?? []);
      fix = options.follow!.handoff(others) ?? fix;
    }
    // A followed vehicle loads the area it is heading into, without a manual pan. On the full
    // board follow runs to the mounted edge. Off the mosaic, a train heading east keeps its trip
    // (as "out of view") while King Memorial and its rail load, then falls back to downtown.
    let followBounds: typeof trainBounds | ((p: { x: number; z: number }) => boolean) = trainBounds;
    const norcross = followed?.id === 'illustrative:freight:norcross';
    const stripTrain = __CITY_STRIP__ && openingStrip && (norcross || fix?.routeId === 'amtrak:route:Crescent' ||
      fix?.routeId === 'marta:route:RED' || fix?.routeId === 'marta:route:GOLD');
    if (__CITY_STRIP__ && bridge && square)
      bridge.followTrain(options.follow?.active && (followed?.kind === 'train' || norcross) ? fix : null, square.boardBounds.r16);
    const r16Mounted = mosaic?.areas.has('r16') || (__CITY_STRIP__ && stripTrain && bridge?.way && eastFar?.shows('r16'));
    const r16Unavailable = __CITY_STRIP__ && !!stripTrain && !!eastFar?.unavailable?.('r16');
    const waitForStrip = __CITY_STRIP__ && fix && (stripTrain
      ? openingStrip!.holdTrain(fix, controls.target, {
          active: !!options.follow?.active, ready: !!r16Mounted, unavailable: r16Unavailable, far: eastFar?.shows('r16'),
          bounds: square?.boardBounds.r16, ensure: mosaic?.ensureWest,
        }, followHold, followWall, sceneTime)
      : openingStrip?.holdFollow(fix));
    // A detailed R16 arrival can release Brookwood before strip publication.
    if (fix && mosaic && (!waitForStrip || (__CITY_STRIP__ && stripTrain && bridge && (bridge.ready || fix.z >= bridge.mask[3])))) {
      mosaic.seek(fix);
      approachMosaic(fix.x, fix.z);
      // Per mounted area, so a failed row counts as off the board. A row still on its way to the
      // vehicle keeps the trip, as the east board does.
      const rects = Array.from(mosaic.areas.values(), a => a.bounds);
      followBounds = p => rects.some(r => p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ) ||
        mosaic.pending(p, options.follow?.framingRequested);
      if (__CITY_STRIP__ && stripCamera) {
        const mounted = followBounds;
        // The hold above owns a deferred row. After it releases, only
        // resident or genuinely pending ground keeps a trip on the board.
        followBounds = p => mounted(p) || stripCamera.contains(p) || ((!stripTrain || !!bridge?.way) && !!onFarR16(p.x, p.z));
      }
    } else if (fix && previewEast) {
      approachEast(fix.x, fix.z);
      if (!eastFailed && !eastRailFailed && !eastRail && (eastLoading || east)) followBounds = { ...b, maxX: eastBounds.maxX };
    }
    const frameFromPreset = options.follow?.framingRequested;
    const preset = __CITY_STRIP__ && waitForStrip && frameFromPreset && fix?.cabBeyondStation
      ? brookwoodPreset(fix, mosaic?.areas.get('brookwood-station')?.bounds) : undefined;
    let focus = waitForBus || (waitForStrip && !preset) ? undefined :
      options.follow?.frame(preset ?? fix, followBounds, ts, !!motionPreference?.matches, controls.target);
    if (!options.follow?.active) followHold.reset();
    // A Brookwood preset must leave the hold armed for the arrival frame.
    else if (focus && mosaic && !preset) {
      // A pending car is a valid Follow fix, but its ground may still be
      // missing. Never pass that aim to the nearest-edge orbit clamp.
      const point = inR16(focus) ? pointOnBoard(focus.x, focus.z) : focus;
      // After strip failure mosaic.pending can still keep a trip active.
      // Bare far ground passes pointOnBoard but cannot carry this train.
      const waiting = point.x !== focus.x || point.z !== focus.z ||
        (__CITY_STRIP__ && !!stripTrain && !r16Mounted && insideR16(focus, square?.boardBounds.r16));
      // Detail can arrive while the last car still provides a valid aim
      // south of the seam. Pace the change to the newly visible lead car
      // even if the orbit clamp never had to hold a missing ground point.
      const newLead = followedWithoutR16 && r16Mounted && inR16(focus) ||
        (__CITY_STRIP__ && followedWithoutStrip && stripTrain && bridge?.ready && stripCamera?.contains(focus));
      if (newLead && !frameFromPreset &&
          Math.hypot(focus.x - controls.target.x, focus.z - controls.target.z) > 8) {
        followHold.hold(followWall, sceneTime);
      }
      focus = followHold.frame(controls.target, focus, followWall, sceneTime, waiting, !!frameFromPreset, options.follow, options.clockSpeed?.());
    }
    if (__CITY_STRIP__ && stripTrain && options.follow?.active && waitForStrip && !fix?.cars.length)
      options.follow.phase = 'loading';
    if (__CITY_STRIP__) followedWithoutStrip = !!stripTrain && !!options.follow?.active && !bridge?.ready;
    followedWithoutR16 = !!options.follow?.active && (followed?.kind === 'train' || norcross) && !r16Mounted;
    if (focus) {
      glideTo = null;
      // An area that finishes loading must not pull the camera back to a remembered point.
      cancelPendingTarget();
      if (frameFromPreset) {
        setView(-FOLLOW_CAMERA.bearing, FOLLOW_CAMERA.tilt, FOLLOW_CAMERA.distance, focus.x, focus.z);
      } else {
        // Translate the orbit with the vehicle, including changes in ground height.
        const t = controls.target;
        const y = targetY(focus.x, focus.z);
        camera.position.x += focus.x - t.x;
        camera.position.y += y - t.y;
        camera.position.z += focus.z - t.z;
        t.set(focus.x, y, focus.z);
        clampTarget();
      }
    }
    if (__CITY_STRIP__ && !drive) {
      if (bridge && !bridge.ready && square) {
        openingStrip?.paperFrame(ts, controls.target, !!options.follow?.active);
        const north = controls.target.z < square.boardBounds.r16.maxZ;
        if (north !== showPaper) {
          showPaper = north;
          updatePlinth(mosaicBase());
        }
      }
      openingStrip?.approach(controls.target.z);
      if (mosaic?.awaitingCover && !mosaic.waitForDirectCover()) {
        mosaic.awaitingCover = false;
        mosaic.rerun();
      }
      stripCamera?.frame(ts, controls.target, camera);
      if (mosaic?.priority?.size === 0 && bridge?.ready && !bridge.waitingForDetail) finishPriority();
    }
    watchCamera(camera.position, controls.target, camera.quaternion);
    treeDetail();
    if (__CITY_STRIP__ && bridge?.ready && figures) {
      const nearStrip = controls.target.z < bridge.mask[3] + 600;
      if (!nearStrip && stripPeopleLoad === 'failed') stripPeopleLoad = 'idle';
      if (nearStrip && stripPeopleLoad === 'idle') {
        stripPeopleLoad = 'loading';
        void import('./tiles/strip-people').then(({ StripPeople }) => {
          if (cityDisposed || options.signal?.aborted) return;
          figures.setStrip(new StripPeople(bridge, low, reducedPeople));
          stripPeopleLoad = 'ready';
        }).catch(error => {
          stripPeopleLoad = 'failed';
          if (!cityDisposed && !options.signal?.aborted) console.warn('City: strip people unavailable', error);
        });
      }
    }
    parkPeople?.setSky(atm);
    figures?.update(sceneTime, camera, container.clientHeight, atm, states);
    // Cars off screen (with a shadow-length margin) are not posed or height-sampled.
    if (trafficHeightsStale) {
      trafficHeightsStale = false;
      for (const layer of [traffic, arterials, midtownArterials]) layer?.refreshHeights();
    }
    camera.updateMatrixWorld();
    trafficView.setFromProjectionMatrix(trafficViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const pxPerMetre = container.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    if (__CITY_STRIP__ && bridge?.way) {
      const owner = options.follow?.vehicle ?? picked;
      const connected=northLine?.getBatches();
      if (!connected) bridge.way.yardBatch?.begin();
      (connected ?? bridge.way.yardBatch)?.finish(camera, trafficView, pxPerMetre,
        owner?.kind === 'train' ? owner.id : undefined, atm.dark);
    }
    traffic?.update(sceneTime, atm.dark, trafficView, camera.position, pxPerMetre);
    arterials?.update(sceneTime, atm.dark, trafficView, camera.position, pxPerMetre);
    midtownArterials?.update(sceneTime, atm.dark, trafficView, camera.position, pxPerMetre);
    lightPools?.end();
    if (import.meta.env.DEV && lightPools?.overflowed) console.warn('Headlight pools over capacity this frame');
    const speciesDt = Math.min(0.1, Math.max(0, (ts - speciesTs) / 1000));
    speciesTs = ts;
    for (const a of [terrain, east, north, ...(mosaic ? mosaic.patches.values() : [])]) (a as { update?: (dt: number, c: THREE.Camera) => void } | undefined)?.update?.(speciesDt, camera);
    const northEdge = mosaic?.areas.get('r16'), southEdge = mosaic?.areas.get('brookwood-station');
    if (northEdge && southEdge) seamNormals.sync(northEdge.board.geometry, southEdge.board.geometry);
    const southBand = mosaic?.areas.get('south-band');
    if (terrain && southBand) southBandNormals.sync(terrain.board.geometry, southBand.board.geometry);
    if (square && mosaic?.east) eastNormals(square.eastRows.map(id => {
      const board = mosaic.areas.get(id)?.board as THREE.Mesh | undefined;
      return board && { bounds: square.boardBounds[id], board };
    }));
    rolloutBatch.update(speciesDt, camera, camera.position.distanceTo(controls.target));
    if (!drive) {
      // Tighten the depth range with the orbit distance (city/depth-range.ts).
      const p = camera.position;
      // A dev close-up orbit (?dev&mindist) keeps its shorter near plane; the default 150 m orbit keeps 20 m.
      const near = orbitNear(p.distanceTo(controls.target), p.y - targetY(p.x, p.z), Math.min(20, controls.minDistance / 4));
      if (Math.abs(near - camera.near) > 0.05 * camera.near) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
    }
    ink.uniforms.tDepth.value = composer.readBuffer.depthTexture;
    // Ink fades out completely by 4.2 km of view depth (vignette/ink.ts). View depth is linear in
    // position, so its minimum over the boards' box is at a corner: when even that is beyond the
    // fade, the pass (and its foliage mask) would only copy the frame, so skip them.
    if (inkWanted) {
      camera.updateMatrixWorld();
      const m = camera.matrixWorldInverse.elements;
      let near = Infinity;
      for (const r of [b, mosaic?.bounds, east?.bounds, north?.bounds]) {
        if (!r) continue;
        for (const x of [r.minX, r.maxX]) for (const y of [-200, 600]) for (const z of [r.minZ, r.maxZ])
          near = Math.min(near, -(m[2] * x + m[6] * y + m[10] * z + m[14]));
      }
      ink.enabled = foliageMask.enabled = near < INK_FADE_END_M;
    }
    // Decided only now: the first frame, before this check, mustn't build ghosts for a far view.
    inkRan = ink.enabled;
    if (gtao && !gtaoOld) {
      // The scene pass draws into the composer's current read buffer, which alternates between
      // its two targets, so point AO at whichever depth texture it fills this frame.
      gtao.depthTexture = composer.readBuffer.depthTexture!;
      gtao.gtaoMaterial.uniforms.tDepth.value = gtao.depthTexture;
      gtao.pdMaterial.uniforms.tDepth.value = gtao.depthTexture;
      const lo = gtao.gtaoMaterial.uniforms.sceneBoxMin.value as THREE.Vector3;
      const hi = gtao.gtaoMaterial.uniforms.sceneBoxMax.value as THREE.Vector3;
      lo.set(b.minX, -500, b.minZ);
      hi.set(b.maxX, 3000, b.maxZ);
      for (const r of [mosaic?.bounds, east?.bounds, north?.bounds]) {
        if (!r) continue;
        lo.x = Math.min(lo.x, r.minX); lo.z = Math.min(lo.z, r.minZ);
        hi.x = Math.max(hi.x, r.maxX); hi.z = Math.max(hi.z, r.maxZ);
      }
    }
    ink.uniforms.uNear.value = camera.near;
    ink.uniforms.uFar.value = camera.far;
    ink.uniforms.uStrength.value = 0.9;
    if (placeholder) {
      placeholder.update(ts);
      stream?.tick(ts);
      if (!holdEast) eastFar?.tick(ts);
      if (__CITY_STRIP__ && bridge?.ready) bridge.distant.update(camera, sun);
      // Night blue with cream ink after dark; white while the opening's white model holds.
      const dark = whiteModel?.phase === 'white' ? 0 : atm.dark;
      placeholder.setNight(dark);
      ink.uniforms.uMarkNight.value = dark;
      if (dark > 0) {
        ink.uniforms.uMarkCount.value = placeholder.rects(markRects);
        (ink.uniforms.uMarkRects.value as THREE.Vector4[]).forEach((r, i) => r.fromArray(markRects, i * 4));
        camera.updateMatrixWorld();
        (ink.uniforms.uInvViewProj.value as THREE.Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
      }
    }
    if (ghosts) {
      ghosts.end();
      // Ghost codes live in the scene's alpha until ink reads them: draw only when ink runs, and
      // not while the opening's white model stands in for colour.
      const white = whiteModel && (whiteModel.phase === 'waiting' || whiteModel.phase === 'white');
      ghosts.armed = ghosts.enabled && ghosts.count > 0 && ink.enabled && !white && !perfOverrides.postOff;
      ink.uniforms.uGhost.value = ghosts.armed ? 1 : 0;
      if (ghosts.armed) {
        ink.uniforms.uGhostNight.value = atm.dark;
        camera.updateMatrixWorld();
        (ink.uniforms.uInvViewProj.value as THREE.Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
        const pts = ink.uniforms.uGhostSelf.value as THREE.Vector3[];
        for (let i = 0; i < Math.min(pts.length, xraySelf.length); i++) pts[i].copy(xraySelf[i]);
        ink.uniforms.uGhostSelfCount.value = Math.min(pts.length, xraySelf.length);
        ink.uniforms.uGhostSelfR.value = xraySelf_.r;
        (ink.uniforms.uGhostXray.value as THREE.Color).copy(xrayColor);
        (ink.uniforms.uGhostSelfY.value as THREE.Vector2).set(xraySelf_.below, xraySelf_.above);
      }
    }
    grade.uniforms.uAmount.value = 1;
    grade.uniforms.uTime.value = ts / 1000;
    // A held S70 can be the only car to use its passenger program at this clock. Warm one
    // visible section on the existing scratch layer while the white frames settle.
    let warmBeforeColour = false;
    const whitePhase = whiteModel?.phase;
    if (prewarmer && !perfOverrides.postOff && !checkedHeldStreetcarProgram && streetcar.group.visible &&
      ((firstFrame && whitePhase === 'white') || whitePhase === 'colour')) {
      const section = streetcar.cars().find(car => {
        if (!states.some(state => state.id === car.userData.trainId && state.turnback === 'matched')) return false;
        car.updateWorldMatrix(true, false);
        return trafficView.intersectsObject(car);
      });
      if (section) {
        checkedHeldStreetcarProgram = true;
        const pending = prewarmer.compileAhead(section, () => null);
        // If it arrived after the white frames, keep the still for the scratch step.
        warmBeforeColour = !!pending && whitePhase === 'colour';
      }
    }
    if (__CITY_STRIP__ && warmPaper && prewarmer && firstFrame && !paperDone && !perfOverrides.postOff) {
      if (whitePhase === 'colour' && !colourDeadline) colourDeadline = performance.now() + paperAllowance;
      if (mosaic?.touched || options.follow?.active || (whitePhase !== 'white' && whitePhase !== 'colour') ||
          (colourDeadline && performance.now() >= colourDeadline)) {
        paperDone = true;
      } else if (!prewarmer.pending) {
        // Joining the first rows replaces the Connector fleet and disposes
        // its materials, releasing any program warmed just for those cars.
        if (!prewarmer.paperStep(traffic?.group)) paperDone = true;
        else if (whitePhase === 'colour') warmBeforeColour = true;
      }
      if (paperDone) prewarmer.finishPaper();
    }
    renderer.info.reset();
    const renderStart = performance.now();
    const programsBefore = firstFrame ? 0 : renderer.info.programs?.length ?? 0;
    whiteModel?.before();
    // The backings go with the composer's frame: no composer, or no grade, means CSS blurs.
    const composed = !perfOverrides.postOff && !whiteModel?.holding && !warmBeforeColour;
    // A lost context renders nothing, so the panels need CSS until it is restored.
    const glassRects = glass && composed && canvasGlassAllowed() && grade.enabled && !gl.isContextLost() ? glassSource(renderer.domElement) : null;
    glass?.prepare(glassRects);
    if (__CITY_STRIP__ && bridge?.runtime.atlas) {
      const atlas = bridge.runtime.atlas;
      atlas.skyline.update(camera,atlas.tiles,controls.target.z);
      const distance = camera.position.distanceTo(controls.target);
      atlas.road?.updateFrame(controls.target.x,controls.target.z,distance);
      bridge.railDetail(controls.target.x,controls.target.z,distance);
      bridge.stationDetail(camera.position);
      bridge.way?.freightDetail(controls.target.x,controls.target.z,distance);
    }
    if (perfOverrides.postOff) renderer.render(scene, camera);
    else if (composed) composer.render();
    if (glass) showGlass(!!glassRects && glass.drew());
    if (!warmBeforeColour) whiteModel?.after();
    // In this task, while the drawing buffer still holds the frame.
    if (seasonFade.pending || seasonFade.active) {
      const p = camera.position, q = camera.quaternion, m = camera.projectionMatrix.elements;
      const pr = renderer.getPixelRatio(), d = glassRects?.data;
      const backings = d ? Array.from({ length: glassRects!.count }, (_, i) => {
        const o = i * GLASS_STRIDE;
        return [d[o] * pr, d[o + 1] * pr, d[o + 2] * pr, d[o + 3] * pr, d[o + 6]] as const;
      }) : [];
      seasonFade.frame({ dt: frameDt, drawn: composed && !gl.isContextLost(), flash: flashing3d, following: !!options.follow?.vehicle, glass: backings, clockMs: options.clockMs(), live: !!options.clockLive?.(),
        view: { x: p.x, y: p.y, z: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w, sx: m[0], sy: m[5], dist: p.distanceTo(controls.target) } });
    }
    onScreen = composed;
    const renderEnd = performance.now();
    perf.frame(ts, renderStart - frameStart, renderEnd - renderStart, renderer.info.render.triangles);
    if (!firstFrame && !warmBeforeColour) { firstFrame = true; renderer.domElement.style.visibility = ''; perf.firstRender(renderEnd - renderStart, programsBefore, renderer.info.programs?.length ?? 0); perf.phase('city:first-frame'); void (whiteModel?.revealed ?? Promise.resolve()).then(() => setTimeout(startArterials, 0)); }
    if (import.meta.env.DEV && freezeOn && frames % 120 === 0) {
      const moved = checkFrozen(scene);
      if (moved.length) console.error(`Frozen objects moved without refreeze() (city/freeze.ts): ${moved.length}`, moved.slice(0, 10));
    }
    // A few never-drawn objects per frame in one scratch render, after the frame's own work.
    if (prewarmer?.pending) {
      // The batch adapts: it doubles while steps stay quick (most first draws reuse a compiled
      // program) and halves after a slow one (a real compile), so a phone that compiles slowly
      // never stacks several compiles into one frame.
      const t = performance.now();
      // A phone can spend a whole frame linking one new material. Keep the
      // adaptive batch for uploads, where many objects share a compiled program.
      // The scratch camera deliberately bypasses culling, so a batch can add 12 colour draws, and
      // 12 depth draws, to a full shadow refresh. It waits for the next frame instead.
      if (prewarmer.step(prewarmBatch, low, refreshedSun)) {
        const ms = performance.now() - t;
        perf.prewarmStep(ms);
        prewarmBatch = ms > 20 ? Math.max(1, prewarmBatch >> 1) : ms < 8 ? Math.min(low ? 6 : 12, prewarmBatch * 2) : prewarmBatch;
      }
      if (colourShown && !prewarmer.pending && !prewarmDone) { prewarmDone = true; bloomWarmFrames = 1; maskWarm = inkWanted; perf.phase('city:prewarmed'); }
    }
    else if (maskWarm && composer.readBuffer.depthTexture) {
      maskWarm = false;
      foliageMask.warm(renderer, composer.readBuffer.depthTexture);
    }
    if (perfOverrides.hide.size && frames % 30 === 0) perf.applyHide();
    frames++;
    if (ts - fpsT > 1000) {
      fps = (frames * 1000) / (ts - fpsT);
      frames = 0;
      fpsT = ts;
    }
  };
  // The first frames: a white study model of this exact scene, then colour (white-model.ts).
  const whiteModel = options.whiteModel ? createWhiteModel({
    renderer, scene, camera, container,
    // Read each frame: some vehicle layers arrive after createCity returns.
    hide: () => [trains.group, ghosts?.group, buses.mesh, freight?.group, traffic?.group, arterials?.group, midtownArterials?.group, figures?.group,
      brookwood?.cars, (northLine as { group?: THREE.Object3D } | undefined)?.group, rain.mesh, snow.mesh],
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    inkBoost: () => { ink.uniforms.uStrength.value = WHITE_INK; },
    skipPasses: [gtao, aoBlend],
    massesOnly: on => placeholder?.massesOnly(on),
    mode: options.whiteModel,
  }) : undefined;
  if (whiteModel) controls.addEventListener('start', () => whiteModel.cancel());
  if (holdEast) void whiteModel!.revealed.then(() => { holdEast = false; });
  if (areasHeld) {
    const release = () => {
      if (!areasHeld) return;
      areasHeld = false;
      perf.phase('city:areas-released');
      if (heldAt && !options.signal?.aborted) approachMosaic(heldAt.x, heldAt.z);
    };
    void (whiteModel?.revealed ?? Promise.resolve()).then(release);
    setTimeout(release, 8000);
  }
  if (import.meta.env.DEV) Object.assign(window, { __cityScene: scene });
  // Downtown's far-board buildings are only seen from beyond 15 km, so they build after colour
  // shows, a few ms a frame, instead of holding up ready; until then its buildings draw as near.
  void (whiteModel?.revealed ?? Promise.resolve()).then(async () => {
    if (!terrain || options.signal?.aborted) return;
    // White as the far form: downtown isn't in the placeholder file (it's built before any frame),
    // so its white masses come from its own far boxes, fitted now, a few ms a frame. Without the
    // file it builds its coloured far boxes as before.
    await placeholderAttached;
    if (!isWhiteFar() || !placeholder) await terrain.buildFar();
    else {
      const boxes = await terrain.buildFarBoxes();
      if (placeholder && boxes.length && !options.signal?.aborted && !cityDisposed) {
        const m = await import('./placeholder');
        const mesh = placeholder.addArea(m.areaFromBoxes('downtown', boxes, terrain.bounds));
        if (freezeOn) freezeStatic(mesh);
        terrain.setFarForm(farFormOf('downtown'));
      }
    }
    if (!options.signal?.aborted) perf.phase('city:far-boards');
  });
  // Compile what City may show later (weather, dusk and night lights, culled areas) a little at a
  // time once colour shows, so a clock or weather change never stalls on a first-use shader compile.
  // Waits for the reveal: the white model swaps materials while it holds. ?perf&prewarm=0 for an A/B.
  if (!perfOverrides.prewarmOff) {
    prewarmer = createPrewarmer(renderer, scene, camera, sceneTarget.texture.type, () => sun.intensity !== 0);
    perf.setPrewarmPending(() => prewarmer?.pending ?? 0);
    const rescan = () => { if (colourShown && !options.signal?.aborted) prewarmer?.scan(); };
    requestPrewarm = () => setTimeout(rescan, 500);
    // Freight, vehicles and night-lit stock can join later; a scan only walks the scene.
    const rescanTimer = setInterval(rescan, 10000);
    options.signal?.addEventListener('abort', () => clearInterval(rescanTimer), { once: true });
    void (whiteModel?.revealed ?? Promise.resolve()).then(() => { colourShown = true; rescan(); });
    // A built row compiles its new shaders before it joins, one a frame (core/prewarm.ts).
    if (mosaic) mosaic.beforeMount = built => {
      // Not while the boot prewarm still runs: the rows that mount then would push it back, and an
      // early "Show full board" needs it as far on as it can get.
      if (!prewarmDone || options.signal?.aborted) return undefined;
      const waits = [...built.values()].map(area => {
        // addArea clips the row's scenery to the board's edge: compile those with the same plane count.
        const clipped = new Set<THREE.Object3D>();
        if (perimeter) for (const root of clippedRoots(area)) root.traverse(o => { clipped.add(o); });
        return prewarmer?.compileAhead(area.group, o => clipped.has(o) ? perimeter! : null);
      }).filter(wait => !!wait);
      return waits.length ? Promise.all(waits).then(() => {}) : undefined;
    };
  }
  let firstFrame = false;
  // Low tier: generic tree limbs are a few pixels beyond ~800 m of orbit, so drop them there
  // (World.setDetail, owned by the tree framework), with hysteresis so a zoom does not flicker.
  const FAR_TREES_M = perfOverrides.farTreesM ?? (low ? 800 : 0);
  let farTrees = false;
  // Low tier: houses cast no shadow beyond this orbit (city/house-lod.ts setDetail).
  const HOUSE_SHADOWS_M = low ? 9000 : 0;
  let houseNoShadow = false;
  const FAR_LAMPS_M = 800;
  let farLamps = false;
  // Areas (and the downtown World) that already carry the current detail; a newly mounted or
  // swapped area is caught here without allocating every frame.
  let detailed = new WeakSet<object>();
  function treeDetail() {
    const d = camera.position.distanceTo(controls.target);
    const far = FAR_TREES_M > 0 && (farTrees ? d > FAR_TREES_M * 0.85 : d > FAR_TREES_M);
    // Past HOUSE_SHADOWS_M houses stop casting: an 8 m house shadow is under 2 px there on the A16, and a
    // 2.4 km far block goes whole into the shadow pass (100k triangles at the default view).
    const noHouseShadows = HOUSE_SHADOWS_M > 0 && (houseNoShadow ? d > HOUSE_SHADOWS_M * 0.84 : d > HOUSE_SHADOWS_M);
    // Both tiers: park path lamps drop out by day beyond this orbit, where their posts read as a
    // fence line of dark dots on open lawn (World.setDetail farLamps).
    const lampsFar = farLamps ? d > FAR_LAMPS_M * 0.85 : d > FAR_LAMPS_M;
    if (far !== farTrees || noHouseShadows !== houseNoShadow || lampsFar !== farLamps) { farTrees = far; houseNoShadow = noHouseShadows; farLamps = lampsFar; detailed = new WeakSet(); }
    // Limb shadows stay on until a moving-camera A16 run shows they cost something.
    const detail = { farTrees: far, houseShadows: !noHouseShadows, farLamps: lampsFar };
    let applied = false;
    const apply = (a: { setDetail(d: { farTrees?: boolean }): void } | undefined) => {
      if (!a || detailed.has(a)) return;
      a.setDetail(detail);
      detailed.add(a);
      applied = true;
    };
    apply(world);
    apply(terrain);
    apply(east);
    apply(north);
    if (mosaic) {
      for (const a of mosaic.areas.values()) apply(a);
      for (const a of mosaic.patches.values()) apply(a);
    }
    if (!applied) return;
    // Limbs cast shadows, and the low shadow map only redraws on camera steps.
    renderer.shadowMap.needsUpdate = true;
    if (perfOverrides.hide.size) perf.applyHide();
  }
  // The placeholder joins before the first frame when its file is in (it loads beside the board's
  // build), so the opening's white still holds it.
  const attachPlaceholder = (loaded: Awaited<typeof placeholderLoad>, late: boolean) => {
    if (!loaded || options.signal?.aborted || cityDisposed) { placeholderSettled(); return; }
    if (__CITY_STRIP__ && bridge && !late) {
      const day = sceneryDay(local(new Date(options.clockMs())).doy);
      bridge.setCoverWeather(dormancyAt(day), dusting.value);
    }
    const p = placeholder = loaded.m.createPlaceholder(loaded.data, {
      ...(__CITY_STRIP__ && bridge ? { bridge } : {}),
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      // A dissolve that ends (or an area shown again) changes what casts shadows: redraw Low's
      // manual shadow map then, not every frame of the dissolve.
      changed: () => { renderer.shadowMap.needsUpdate = true; },
      // The skirts end at this board's plinth bottom (the square alone sits higher than Midtown's).
      bottomY: terrain?.bottomY,
    });
    // White stands in only for an area this board will load; the square alone never loads Midtown.
    // A file that arrives after the first frame dissolves in rather than popping.
    for (const id of p.ids) if (mosaic!.areas.has(id as never) || !mosaic!.loads(id)) p.hide(id); else if (late) p.appear(id); else p.show(id);
    // Areas that mounted before the file arrived take their white far form now.
    for (const [id, area] of new Map<string, unknown>([...mosaic!.areas, ...mosaic!.patches])) (area as FarFormArea).setFarForm?.(farFormOf(id));
    scene.add(p.group);
    if (freezeOn) freezeStatic(p.group);
    renderer.shadowMap.needsUpdate = true;
    if (!options.follow?.active) resampleTargetHeight();
    placeholderSettled();
    for (const file of [southPlaceholder, eastPlaceholder]) void file.then(rows => {
      if (!rows || options.signal?.aborted || cityDisposed) return;
      const attach = (rows: NonNullable<Awaited<typeof file>>, whole = false) => {
        // The east strip's rows share one or two meshes (one draw, not one per row).
        const batched = __CITY_STRIP__ && bridge ? null : file === eastPlaceholder ? p.addBatch(rows) : null;
        if (freezeOn) for (const m of batched ?? []) freezeStatic(m);
        for (const d of rows) {
          const id = d.area.id, mesh = batched ? null : p.addArea(d), area = mosaic!.areas.get(id as never);
          if (freezeOn && mesh) freezeStatic(mesh);
          // The orbit target may stand on an east row's white before the row loads.
          if (square?.isEastRow(id) && mosaic!.east) mosaic!.whiteStands.add(id as never);
          // Added hidden: a row still unloaded dissolves in (unless its coloured far form already stands
          // there); a mounted one takes it as its far form.
          if (!area) { if (!eastFar?.shows(id)) whole ? p.show(id) : p.appear(id); } else (area as FarFormArea).setFarForm?.(farFormOf(id));
        }
        if (!options.follow?.active) resampleTargetHeight();
      };
      if (file === eastPlaceholder && holdEast) {
        // Centennial sees only the southern batch (S7–11). Keep the original batch
        // boundary so the packed coordinates and the final draw count stay unchanged.
        const groups = loaded.m.placeholderGroups(rows);
        attach(groups.pop() ?? [], true);
        const north = groups.flat();
        attachNorthWhite = () => attach(north, true);
      } else attach(rows);
      // The file's promise outlives this closure (it is compared above): empty its array, so the decoded rings, roofs and decks aren't held for the page's life.
      rows.length = 0;
    });
  };
  // A painted frame here and before the first render (core/slice.ts breathe): City's setup since the
  // lights stage and the first render ran back to back on the A16, a 1.1-1.4 s frame gap. Code past
  // this point already tolerates a yield (the placeholder race below can wait 400 ms). No abort check:
  // the renderer and canvas exist now, and the caller disposes a City it no longer wants (main.ts).
  await breathe(0);
  // Wait briefly: a file that misses this dissolves in when it arrives (appear), so ready never waits on it.
  if (__CITY_STRIP__ && openingStrip) void (whiteModel?.revealed ?? Promise.resolve())
    .then(()=>requestAnimationFrame(()=>openingStrip.reveal()));
  const early = __CITY_STRIP__ && mosaic?.direct ? {p:await placeholderLoad} : await Promise.race([placeholderLoad.then(p => ({ p })), new Promise<null>(r => setTimeout(() => r(null), 400))]);
  if (early) attachPlaceholder(early.p, false);
  else void placeholderLoad.then(p => attachPlaceholder(p, true));
  await breathe();
  raf = requestAnimationFrame(frame);

  const panPx = (dxPx: number, dyPx: number) => {
    glideTo = null;
    // Metres per pixel at the target, from the camera distance and vertical field of view.
    const dist = camera.position.distanceTo(controls.target);
    const mpp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / Math.max(1, container.clientHeight);
    const fwd = new THREE.Vector3().subVectors(controls.target, camera.position).setY(0).normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const move = right.multiplyScalar(dxPx * mpp).addScaledVector(fwd, -dyPx * mpp * 1.3);
    controls.target.add(move);
    camera.position.add(move);
    clampTarget();
  };

  if (import.meta.env.DEV) {
    // Dev-only: frame a camera link (bearing, tilt, distance, x, z) without a reload.
    // zoom > 1 narrows the lens from the same position, for close-up evidence shots.
    (window as unknown as Record<string, unknown>).__setView = (bearing: number, tilt: number, dist: number, x: number, z: number, zoom = 1) => {
      manualCamera();
      setView(-bearing, tilt, THREE.MathUtils.clamp(dist, controls.minDistance, controls.maxDistance), x, z);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    };
    (window as unknown as Record<string, unknown>).__cityDev = { scene, camera, renderer, controls, ghosts, trains, freight, areas: () => mosaic?.areas, areaCount: () => mosaic?.areaCount, eastFar, eastFarView };
    // Dev-only: which landmark meshes draw on their own, and why (materials/landmark-batch.ts).
    (window as unknown as Record<string, unknown>).__landmarkBatchReport = landmarkBatchReport;
    // Dev-only ground-contact audit (see terrain/ground-audit.ts): window.__groundAudit().
    (window as unknown as Record<string, unknown>).__groundAudit = async (o?: object) => {
      const { groundAudit, cityLayer, CITY_COLORS } = await import('../terrain/ground-audit');
      const areas: [string, NonNullable<typeof terrain>][] = mosaic ? [...mosaic.areas] : [];
      if (!mosaic && terrain) areas.push(['downtown', terrain]);
      if (!mosaic && east) areas.push(['king', east]);
      return groundAudit(scene, areas.map(([id, area]) => ({ id, bounds: area.bounds, terrainAt: area.terrainAt, terrain: [area.board] })), { layer: cityLayer, colors: CITY_COLORS, ...o });
    };
    // Dev-only bridge inventory (terrain/bridge-inventory.ts): every bridge over the Connector and I-20.
    (window as unknown as Record<string, unknown>).__bridgeInventory = async () => {
      const { inventory } = await import('../terrain/bridge-inventory');
      const { builtTransports } = await import('../terrain/transport');
      const built = [...builtTransports.values()];
      return inventory(built).map(b => {
        const t = built.find(q => q.board === b.board && b.runs.every(r => q.roads.includes(r) || q.rail.includes(r)))!;
        return { id: b.id, board: b.board, name: b.name, cls: b.cls, rail: b.rail, deckM: Math.round(b.deckM), kinkDeg: +b.kinkDeg.toFixed(1),
          sources: [...new Set(b.runs.map(r => b.rail ? 'rail' : t.source(r)))],
          crossings: b.crossings.map(c => ({ x: Math.round(c.x), z: Math.round(c.z), road: c.road, under: c.under, skewDeg: +c.skewDeg.toFixed(1), spanM: Math.round(c.spanM), bearingDeg: Math.round(c.bearingDeg) })) };
      });
    };
    // Dev-only road-kit lint (see terrain/road-lint.ts and scripts/road-lint.mjs): window.__roadLint().
    (window as unknown as Record<string, unknown>).__roadLint = async (o?: object) => {
      const { roadLint } = await import('../terrain/road-lint');
      const { medianSpans } = await import('../terrain/freeway-median');
      const { paintedStrips, paintedGores } = await import('../terrain/connector-paint');
      const areas: [string, NonNullable<typeof terrain>][] = mosaic ? [...mosaic.areas] : [];
      // Board ids in City, keyed by the board data's own name.
      const named: Record<string, string> = { 'sweet-auburn': 'auburn', 'king-memorial': 'king' };
      const painted = new Map([...paintedStrips].map(([name, strips]) => [named[name] ?? name, strips]));
      const gores = new Set([...paintedGores.values()].flatMap(set => [...set]));
      const { lintBridges } = await import('../terrain/bridge-inventory');
      const { builtTransports } = await import('../terrain/transport');
      // Bridge rows carry the board data's name; the lint's areas use City's ids.
      const bridges = lintBridges([...builtTransports.values()]).map(b => ({ ...b, board: named[b.board] ?? b.board }));
      // The Gulch slab's top stands in for the decks it hides (terrain/slab.ts).
      let surfaceAt = grid && slabApplies(grid.manifest) ? slabAt : undefined;
      // The structural pass skips buildings. At the two Ted Turner driveways
      // it needs the parking roof beside the tread, just as it needs the slab.
      // Use the same footprint, foundation and height as the building pass.
      const garage = vd.buildings.find(b => b.id === turnerGarageId);
      if (surfaceAt && grid && terrain && garage?.h && garage.rings.length === 1 && !garage.parts?.length) {
        const floor = garage.floorY ?? foundation(garage.rings, terrain.terrainAt, grid.manifest.stepM / 2);
        if (floor !== null) {
          const roof = floor + garage.h;
          surfaceAt = (x, z) => slabAt(x, z) ?? (pointInRing(x, z, garage.rings[0]) ? roof : null);
        }
      }
      // The one flush deck edge the lint cannot see the approach fill beside (terrain/open-exemptions.ts); ?lintraw measures without it.
      const { allowOpenOnApproachFill } = await import('../terrain/open-exemptions');
      const { alignmentKinks } = await import('../terrain/alignment-lint');
      const { ribbons } = await import('../terrain/connector-corridor');
      const allowOpen = new URLSearchParams(location.search).has('lintraw') ? undefined : allowOpenOnApproachFill;
      const transport = [...builtTransports];
      const roadAxes = [
        ...areas.flatMap(([, area]) => area.groundPaint.roads),
        ...transport.flatMap(([, built]) => built.roads),
      ].filter(run => /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)$/.test(run.cls));
      const railAxes = transport.flatMap(([city, built]) => [
        ...built.rail, ...(city.rowRail ?? []).map(run => ({ name: run.id, pts: run.pts })),
      ]);
      const eastAxes = [70, 250].flatMap(heading => {
        const track = trains.eastTrack?.(1800, 320, heading);
        return track ? [{ name: heading < 180 ? 'MARTA East eastbound' : 'MARTA East westbound', pts: track.al.line.pts }] : [];
      });
      const kinks = alignmentKinks([
        ...roadAxes.map(run => ({ kind: 'road' as const, name: run.name, pts: run.pts })),
        ...ribbons.map(r => ({ kind: 'road' as const, name: `${r.road ?? 'Connector'} ${r.direction}${r.link ? ' ramp' : ''}`, pts: r.pts })),
        ...marta.map(al => ({ kind: 'rail' as const, name: 'MARTA downtown', pts: al.line.pts })),
        ...[...railAxes, ...eastAxes].map(run => ({ kind: 'rail' as const, name: run.name, pts: run.pts })),
      ]);
      const deckSeats = new Map<string, MedianDeckAt[]>();
      for (const t of builtTransports.values()) {
        const id = named[t.board] ?? t.board, set = deckSeats.get(id);
        if (set) set.push(t.medianDeckAt); else deckSeats.set(id, [t.medianDeckAt]);
      }
      const result = roadLint(scene, areas.map(([id, area]) => ({
        id, bounds: area.bounds, terrainAt: area.terrainAt, terrain: [area.board], medianDeckAt: (r, p) => {
          for (const at of deckSeats.get(id) ?? []) {
            const y = at(r, p);
            if (y !== null) return y;
          }
          return null;
        },
      })), { painted, gores, bridges, surfaceAt, allowOpen, medians: medianSpans, ...o });
      return { ...result, kinks, kinkAxes: eastAxes.length };
    };
  }
  console.info(`City: built in ${Math.round(buildMs)} ms (${Math.round(performance.now() - t0)} ms including yields), quality ${quality}`);
  console.info('City build stages (ms)', stages);
  // Models borrows the building and lawn shaders while City is parked. The first
  // resumed frame restores the eased snowfall from wx before it draws.
  function pauseRendering() {
    if (__CITY_STRIP__) { openingStrip?.leavePaper(); openingStrip?.cancel(); }
    cancelAnimationFrame(raf);
    raf = 0;
    onScreen = false;
    seasonFade.flush();
    dusting.value = 0;
    showGlass(false);
  }
  const cityView: CityView = {
    pause: pauseRendering,
    resume() {
      if (renderer.getContext().isContextLost()) return false;
      lastFrame = fpsT = performance.now();
      frames = 0;
      if (!raf) raf = requestAnimationFrame(frame);
      return true;
    },
    measuredGround: !!terrain,
    hasFreight: !!freight,
    hasPeople: !!figures,
    buses,
    get hasTraffic() { return !!(traffic?.group.children.length || arterials?.group.children.length || midtownArterials?.group.children.length); },
    bounds: __CITY_STRIP__ && bridge && mosaic ? { ...mosaic.bounds, minZ: bridge.mask[1] } : b,
    quality,
    ...(__CITY_STRIP__ && openingStrip ? { prepareStrip: () => openingStrip.start() } : {}),
    lookAt(x, z, view) {
      prioritize(x,z);
      if (__CITY_STRIP__) openingStrip?.visit(x,z);
      // A carried Map pose or Graphics rebuild supersedes the shot. Restore all
      // white stands before mosaic.point decides whether to clamp that pose.
      releaseEast();
      manualHeight.reset();
      if (__CITY_STRIP__ && !bridge) stripCamera?.remember(x, z);
      glideTo = null;
      pendingEastTarget = previewEast && !east && x > b.maxX && x <= eastBounds.maxX &&
        z >= eastBounds.minZ && z <= eastBounds.maxZ ? { x, z } : undefined;
      pendingNorthTarget = previewNorth && !north && x > b.maxX && x <= northBounds.maxX &&
        z >= northBounds.minZ && z < northBounds.maxZ ? { x, z } : undefined;
      mosaic?.remember(x, z);
      const offBoard = mosaic ? Math.hypot(mosaic.point(x, z).x - x, mosaic.point(x, z).z - z) >= 1 : false;
      approachMosaic(x, z, offBoard);
      approachEast(x, z);
      approachNorth(x, z);
      const point = destinationPoint(x, z);
      if (view) {
        const dist = 'distanceM' in view ? view.distanceM : view.metresPerPixel * Math.max(1, container.clientHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        const tilt = THREE.MathUtils.clamp(view.tilt ?? THREE.MathUtils.radToDeg(controls.getPolarAngle()),
          THREE.MathUtils.radToDeg(controls.minPolarAngle), THREE.MathUtils.radToDeg(controls.maxPolarAngle));
        setView(-view.bearing, tilt, THREE.MathUtils.clamp(dist, controls.minDistance, controls.maxDistance),
          point.x, point.z);
        return;
      }
      const off = new THREE.Vector3().subVectors(camera.position, controls.target);
      controls.target.set(point.x, targetY(point.x, point.z), point.z);
      clampTarget();
      camera.position.copy(controls.target).add(off);
      controls.update();
    },
    target: () => ({ x: controls.target.x, z: controls.target.z }),
    get holidayActive() { return holiday.on; },
    pendingTarget: () => {
      const p = mosaic?.pendingTarget || pendingNorthTarget || pendingEastTarget;
      return p ? { x: p.x, z: p.z } : null;
    },
    distance: () => camera.position.distanceTo(controls.target),
    seek(x, z) {
      if (__CITY_STRIP__ && openingStrip?.contains(x,z)) void openingStrip.start();
      mosaic?.seek({ x, z });
      approachMosaic(controls.target.x, controls.target.z);
    },
    onBoard(x, z, eventually = false) {
      if (__CITY_STRIP__ && stripCamera?.contains({x,z})) return true;
      if (__CITY_STRIP__ && openingStrip?.contains(x,z)) return eventually;
      if (eventually && mosaic) return mosaic.covers(x, z);
      const p = pointOnBoard(x, z);
      return Math.hypot(p.x - x, p.z - z) < 1;
    },
    camera: () => ({
      bearing: -THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()),
      tilt: THREE.MathUtils.radToDeg(controls.getPolarAngle()),
      metresPerPixel: 2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, container.clientHeight),
    }),
    pan(dx, dy) { manualCamera(); panPx(dx, dy); },
    rotate(degrees) {
      rotateBy(degrees);
      controls.update();
    },
    zoom(dir) {
      manualCamera();
      glideTo = null;
      const off = new THREE.Vector3().subVectors(camera.position, controls.target);
      const d = THREE.MathUtils.clamp(off.length() * (dir > 0 ? 0.8 : 1.25), controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(off.setLength(d));
      controls.update();
    },
    setAtmosphere(a, now) {
      atm = a;
      const date = local(now), day = sceneryDay(date.doy);
      const season = () => {
        const { epoch } = holiday;
        setHoliday(date);
        if (holiday.epoch !== epoch) nightDirty = true; // 1180 Peachtree's sails change colour with it
        setGardenLightsDate(date);
        applySceneSeason(day);
      };
      // A pick fades; boot, a resume, a follow and the calendar's own steps snap. The button applies
      // twice, so a pass already waiting for its copy is only replaced.
      const picked = seasonChoice.value !== seenSeason && day !== skyDay;
      seenSeason = seasonChoice.value;
      if (seasonFade.pending || (picked && onScreen && raf && !options.follow?.vehicle)) seasonFade.request(season);
      else season();
    },
    drawnAt: (trainId: string) => drawnAt(trainId, trains.group.children, [...(brookwood?.cars.children ?? []), ...streetcar.cars()]),
    freightPassage: (trainId: string) => {
      // The downtown passage from its own clock: its card stays right while all its cars are covered.
      const downtown = trainId.startsWith(FREIGHT_ID) ? freight?.describe(options.clockMs()) : null;
      if (downtown) return { kind: 'freight', id: trainId, ...downtown };
      const car = [...(freight?.poses.children ?? []), ...(brookwood?.freightPoses.children ?? [])]
        .find(c => c.visible && c.userData.trainId === trainId);
      return car ? { kind: 'freight', id: trainId, line: car.userData.line, railroad: car.userData.railroad,
        consist: car.userData.consist, lead: car.userData.lead } : null;
    },
    yardStock: (id:string) => {
      if (__CITY_STRIP__ && !bridge?.ready) return undefined;
      const way = __CITY_STRIP__ ? bridge?.way : undefined;
      const set=way?.yardSets.find(set=>set.id===id);
      return way && set ? {kind:'yard',id,moving:way.armourMoving(id),cars:set.matrices.length} : null;
    },
    stats: () => ({ roadVehicles: (traffic?.visibleCars ?? 0) + (arterials?.visibleCars ?? 0) + (midtownArterials?.visibleCars ?? 0), arterialCars: (arterials?.visibleCars ?? 0) + (midtownArterials?.visibleCars ?? 0), freightCars: (freight?.visibleCars ?? 0) + (brookwood?.freightCars ?? 0), surfaceCars: trains.surfaceCars, buses: buses.summary().count, fps, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, buildMs, stages }),
    revealed: whiteModel?.revealed ?? Promise.resolve(),
    beginReveal(mode) {
      if (mode) whiteModel?.setMode(mode);
      whiteModel?.begin();
    },
    glide(x, z) {
      if (__CITY_STRIP__) openingStrip?.visit(x,z);
      if (__CITY_STRIP__) stripCamera?.cancel();
      // A loading area must not pull the camera back to a remembered point afterwards.
      mosaic?.cancelTarget();
      pendingNorthTarget = undefined;
      pendingEastTarget = undefined;
      prioritize(x,z);
      approachMosaic(x,z,true);
      approachEast(x,z);
      approachNorth(x,z);
      const p = destinationPoint(x, z);
      glideTo = new THREE.Vector3(p.x, targetY(p.x, p.z), p.z);
    },
    dispose() {
      cancelPriorityWork();
      piers.dispose();
      prewarmer?.dispose();
      perf.setPrewarmPending(null);
      perf.detach(perfContext);
      whiteModel?.dispose();
      cityDisposed = true;
      placeholder?.dispose();
      if (__CITY_STRIP__ && typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__) {
        const probe = window as Window & { stripTest?: { cityView: CityView } };
        if (probe.stripTest?.cityView === cityView) delete probe.stripTest;
      }
      if (__CITY_STRIP__) { openingStrip?.dispose(); bridge?.dispose(); }
      eastFar?.dispose();
      stopGestures?.();
      directDrag?.dispose();
      squareButton?.remove();
      pauseRendering();
      stopWatchingHouses();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      glass?.dispose();
      ro.disconnect();
      stopPicking();
      pressEvents.abort();
      controls.removeEventListener('start', startGesture);
      window.removeEventListener('blur', dropGesture);
      renderer.domElement.removeEventListener('pointercancel', dropGesture);
      // A drag held while City leaves gets no 'end'.
      releaseCamera();
      controls.dispose();
      sun.shadow.dispose();
      figures?.dispose();
      freight?.dispose();
      streetcar.dispose();
      buses.dispose();
      traffic?.dispose();
      arterials?.dispose();
      midtownArterials?.dispose();
      disposeBoard();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) mat.dispose();
      });
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
      sceneTarget.dispose();
      disposeShadowClip?.();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  if (__CITY_STRIP__ && typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__)
    Object.assign(window, { stripTest: { get freewayTraffic() { return traffic; }, get arterialTraffic() { return midtownArterials; }, bridge, cityView, camera, controls, renderer, mosaic, eastFar, placeholder, brookwoodCars: () => brookwood?.cars.children, norcrossCars: () => brookwood?.freightPoses.children, northCars: () => northLine?.cars(), follow: options.follow } });
  return cityView;
}

/**
 * Every heavy-rail MARTA path that crosses the board, one per corridor: the two directions
 * (and lines sharing track) are near-identical centrelines, so a path that runs within a few
 * metres of one already kept is skipped. Tunnels aren't drawn; buildMarta shows open track only.
 */
function martaAlignments(...args: Parameters<typeof martaAlignmentSteps>) {
  return runSync(martaAlignmentSteps(...args));
}

function* martaAlignmentSteps(rf: RoutesFile, manifest: SceneManifest, b: VData['bounds'], site: ReturnType<typeof georgiaStateScene>, grid?: GroundGrid) {
  let station: StationTrack | undefined;
  const kept: Alignment[] = [];
  // Keep through services first. A short-turn shape ending at Five Points would
  // otherwise claim half a corridor and be drawn again under the full alignment.
  const ids = Object.keys(manifest.profiles).sort((a, b) => {
    const length = (id: string) => manifest.profiles[id].z.length * manifest.profiles[id].step;
    return length(b) - length(a);
  });
  for (const id of ids) {
    yield 'rail alignment';
    let al: ReturnType<typeof alignment>;
    try {
      al = alignment(rf, manifest, b, id);
    } catch {
      continue;
    }
    if (al.line.length < 20) continue;
    let near = 0;
    let total = 0;
    for (let s = 0; s < al.line.length; s += 25) {
      const p = al.line.at(s);
      if (p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ) continue;
      total++;
      if (kept.some((k) => distToLine(k.line, p.x, p.z, 6) < 6)) near++;
    }
    if (!total || near / total >= 0.9) continue;
    const registered = grid && !station ? registerStationLine(al, site, manifest.rail?.paths[id]) : undefined;
    if (registered) al = registered;
    const track = grid ? terrainAlignment(al, id, manifest, grid) : al;
    if (registered) {
      station = stationTrack(track, al.pathMetresAt, manifest.rail?.paths[id]);
    }
    kept.push(track);
  }
  return { tracks: kept, station };
}

