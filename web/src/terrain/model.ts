import { cullRowMesh } from '../square-board/brookwood-cull';
import type { atlanticDeck } from './atlantic-deck';
declare const __ATLANTIC_DECK__: boolean;
declare const __CITY_STRIP__: boolean;
const strip = typeof __CITY_STRIP__ !== 'undefined' && __CITY_STRIP__;
import { buildingFootprintForFoundation } from '../city/row-seam-buildings';

import { GROUND_ALPHA } from '../vignette/ink';
import { golfBowlYields, golfTeeGrades } from './golf';
import { applyRampLandings } from './ramp-landings';
import { crownKey } from '../trees/rollout';
import { boardLines, daylightSlots, underpassMesh, type Underpass } from './underpass';
import { buildResidential } from '../city/residential';
import { createClaraMeer, gazeboId } from '../city/clara-meer';
import { createGreystone, greystoneId } from '../city/greystone';
import { createDockside, docksideId } from '../city/dockside';
import { createCuratedLandscape, curatedIds } from '../city/curated-landscape';
import { midtownFoundations } from '../city/midtown-foundations';
import { createSeventeenthTower, seventeenthTowerId } from '../city/171-seventeenth';
import { create903Peachtree, peachtree903Id } from '../city/903-peachtree';
import { create25Pine, pine25Id } from '../city/25-pine';
import { createWindsorOverPeachtree, windsorOverPeachtreeId } from '../city/windsor-over-peachtree';
import { createSkyhouseSouth, skyhouseSouthId } from '../city/skyhouse-south';
import { createNine15Midtown, nine15MidtownId } from '../city/nine15-midtown';
import { azureOnTheParkId, createAzureOnThePark } from '../city/azure-on-the-park';
import { createTwelveMidtown, twelveMidtownId } from '../city/twelve-midtown';
import { createUniversityHouse, universityHouseId } from '../city/university-house';
import { createAscentMidtown, ascentMidtownId } from '../city/ascent-midtown';
import { amliArtsCenterId, createAmliArtsCenter } from '../city/amli-arts-center';
import { createOneCocaColaPlaza, oneCocaColaId } from '../city/one-coca-cola-plaza';
import { cokeUsaId, createCocaColaUsa } from '../city/coca-cola-usa';
import { createRenaissanceMidtown, renaissanceId } from '../city/renaissance-midtown';
import { centergyOneId, createCentergyOne } from '../city/centergy-one';
import { createHamptonInnMidtown, hamptonMidtownId } from '../city/hampton-inn-midtown';
import { centergyWingId, createCentergyWing } from '../city/centergy-wing';
import { colony100Id, colony400Id, createColony100, createColony400 } from '../city/colony-square';
import { createWinship, winshipId } from '../city/winship';
import { create999Peachtree, peachtree999Id } from '../city/999-peachtree';
import { createTenPeachtreePlace, tenPeachtreePlaceId } from '../city/ten-peachtree-place';
import { create715Peachtree, peachtree715Id } from '../city/715-peachtree';
import { createElevanceTech, elevanceTechId } from '../city/elevance-tech';
import { createCrestOnPeachtree, crestOnPeachtreeId } from '../city/crest-on-peachtree';
import { createOnePeachtreePointe, onePeachtreePointeId } from '../city/one-peachtree-pointe';
import { createTwoPeachtreePointe, twoPeachtreePointeId } from '../city/two-peachtree-pointe';
import { createLilliMidtown, lilliMidtownId } from '../city/lilli-midtown';
import { createTraceMidtown, traceMidtownId } from '../city/trace-midtown';
import { createCirca730, circa730Id } from '../city/circa-730';
import { createModeraParkside, moderaParksideId } from '../city/modera-parkside';
import { createTheStandard, theStandardId } from '../city/the-standard';
import { create712WestPeachtree, westPeachtree712Id } from '../city/712-west-peachtree';
import { createNomia, nomiaId } from '../city/nomia';
import { createViewPoint, viewpointId } from '../city/viewpoint';
import { createAtlanticHouse, atlanticHouseId } from '../city/atlantic-house';
import { createProscenium, prosceniumId } from '../city/proscenium';
import { createHanoverMidtown, hanoverMidtownId } from '../city/hanover-midtown';
import { createSora, soraId } from '../city/sora';
import { create77Twelfth, twelfth77Id } from '../city/77-twelfth';
import { createEmmiMidtown, emmiMidtownId } from '../city/emmi-midtown';
import { createMidtownUnion, midtownUnionId } from '../city/midtown-union';
import { create10Tenth, tenTenthId } from '../city/10-10th';
import { atlanticId, createAtlantic } from '../city/the-atlantic';
import { create1010Midtown, midtown1010Id } from '../city/1010-midtown';
import { create1075Peachtree, peachtree1075Id } from '../city/1075-peachtree';
import { createColonyHouse, colonyHouseId } from '../city/colony-house';
import { createRambler, ramblerId } from '../city/rambler-atlanta';
import { createMira, miraId } from '../city/mira-midtown-union';
import { create201Seventeenth, seventeenth201Id } from '../city/201-seventeenth';
import { createOneGeorgiaCenter, oneGeorgiaCenterId } from '../city/one-georgia-center';
import { createCrownePlaza, crownePlazaId } from '../city/crowne-plaza-midtown';
import { createMetropolis, metropolisId } from '../city/metropolis';
import { createEuhmStaffDeck, euhmDeckId } from '../city/euhm-staff-deck';
import { createNcrHq, ncrId } from '../city/ncr-hq';
import { create1105WestPeachtree, westPeachtree1105Id } from '../city/1105-west-peachtree';
import { createLoews, loewsId } from '../city/loews-atlanta';
import { create1355Peachtree, peachtree1355Id } from '../city/peachtree-1355';
import { convocationCenterId, createConvocationCenter } from '../city/convocation-center';
import { createPonceCityMarket, ponceCityMarketId } from '../city/ponce-city-market';
import { createForth, createOverline, forthId, overlineId } from '../city/overline-forth';
import { createThePeach, thePeachId } from '../city/the-peach';
import { createRegistry, registryId } from '../city/registry-on-the-park';
import { createParkCentral, parkCentralId } from '../city/park-central';
import { createLuxe, luxeId } from '../city/luxe';
import { createHanoverHouse, hanoverHouseId } from '../city/hanover-house';
import { createMarriottSuites, marriottSuitesId } from '../city/marriott-suites';
import { createMaaMidtown, maaMidtownId } from '../city/maa-midtown';
import { create271Seventeenth, seventeenth271Id } from '../city/271-seventeenth';
import { createRegalFront } from '../city/regal-front';
import { regalParentId } from '../city/regal-sign';
import { createRegionsPlaza, regionsPlazaId } from '../city/regions-plaza';
import { createNorfolkSouthern, norfolkSouthernId } from '../city/norfolk-southern';
import { createVireo, vireoId } from '../city/vireo';
import { createPiedmontHouse, piedmontHouseId } from '../city/piedmont-house';
import { ansleyId, createAnsley } from '../city/ansley-above-the-park';
import { cityHeightsId, createCityHeights } from '../city/city-heights';
import { bethelPodiumId, bethelTowersId, createBethel } from '../city/bethel-towers';
import { seventeenthPortals } from '../city/seventeenth-street';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { emptySliceStats, runBudgeted, runSync, sliceInput, type Build } from '../core/slice';
import { Builder, compactAttributes, pointInRing, type P2 } from '../vignette/geom';
import { PlacementIndex, insideAny } from '../vignette/spatial';
import { CITY_LOW_CLUMP_SCALE, World, clipRing, type BuildingFinish, type VBuilding, type VData } from '../vignette/world';
import { inConnectorLanes } from './connector-paint';
import { GroundGrid } from './grid';

import type { GroundBake } from './ground-bake';
import { GroundSurface, joinList, type BuiltSurface, type GroundYield, type TerrainJoins, type TerrainQuality } from './surface';
import type { OpenSlot } from './openings';
import type { TerrainCity } from './transport-data';
import { createCoda, codaIds } from '../city/midtown-culture-coda';
import { createScadAtlanta, scadAtlantaId } from '../city/midtown-culture-scad';
import { createRhodesHall, rhodesHallId } from '../city/midtown-culture-rhodes';
import { createMitchellHouse, mitchellId } from '../city/midtown-culture-mitchell';
import { createVarsity, varsityId } from '../city/midtown-culture-varsity';
import { createTechLandmark, techIds } from '../city/midtown-culture-tech';
import { createMidtownMarta } from '../city/midtown-marta';
import { buildSkylineLandmark, createSkylineLandmark, skylineIds } from '../city/midtown-skyline';
import { artsCampusIds, buildArtsCampusLandmark, createArtsCampusLandmark } from '../city/arts-campus';
import { boxedFromAfar, boxesFromObject, landmarkTapped, FAR_BUILDINGS_M, FAR_LANDMARKS, FAR_NIGHT_OFF, FAR_NIGHT_ON, farBoxMesh, isWhiteFar, styledBoxSteps, type FarBox } from '../city/far-board';
import { createOlympicCauldron, olympicCauldronId } from '../city/olympic-cauldron';
import { buildLandmarkBatches, LANDMARK_LOD, landmarkBatchOff } from '../materials/landmark-batch';
import { piedmontGarden, piedmontGardenTrees } from '../city/piedmont-garden';
import { ansleyClubhouseId, createAnsleyClubhouse } from '../city/ansley-clubhouse';
import { piedmontDrivingClubId, createPiedmontDrivingClub } from '../city/piedmont-driving-club';
import { createPiedmontHospital, piedmontHospitalId } from '../city/piedmont-hospital';
import { buildMidtownLandmark, createMidtownLandmark, midtownLandmarkIds } from '../city/midtown-landmarks';
import { midtownVents } from '../city/midtown-marta-vents';
import { fifthStreetPark } from './fifth-street-park';
import { activeOval, inOvalArbor } from '../city/active-oval';
import { buildHouseLod } from '../city/house-lod';
import { COLONY_TREE, holidayHouses, PLAZA_TREE, plazaTree } from '../city/holiday-lights';
import { piedmontLampOffset, piedmontLampPaths, piedmontPark, piedmontRing } from '../city/piedmont-park';
import { createShepherdCenter, shepherdCenterIds, shepherdMainId } from '../city/shepherd-center';
import { pradoCraftsman, pradoCraftsmanId } from '../city/prado-craftsman';
import { WINN, winnPark } from '../city/winn-park';
import { underpassLights } from './underpass-lights';
import { landingPortals } from './transport';
import { bridgeApproaches } from './bridge-approaches';
import { streetPortals } from './street-bridges';
import { junctionPortals, onJunction } from './junction-decks';
import { GROUND_PX_PER_M, groundMap, groundMapSteps } from './ground-map';
import { dormantMap } from '../landscape/dormancy';
import { paintBelow, slabApplies, slabAt, slabBounds, slabEdges, slabMapArea, slabPaint, slabTop } from './slab';
import type { DrapeGround } from './drape';
import { createTrees } from '../trees/render';
import { replacedBy, treeSitesIn } from '../trees/sites';
import { gardenLights } from '../city/garden-lights';
import { hasKendedaWalk, isKendedaTree, kendedaLampBlocked, kendedaTreeSize } from '../city/kendeda-walk';
import { buildRolloutRow, rolloutPlantings, rolloutSpecies, treeMode } from '../trees/rollout-city';

type Tree = [number, number, number, number];
type Contours = { value: number };
export interface DowntownTerrainOptions {
  groundTrial?: import('../city/half-far-ground').HalfFarGround;
  atlantic?: ReturnType<typeof atlanticDeck>;
  quality: TerrainQuality;
  /** Low: leave the far-board buildings out of this build; the caller builds them with buildFar.
   * For a board built before the page is ready. */
  deferFarBoxes?: boolean;
  simpleLeafClumps?: boolean;
  /** Optional continuous road axes for the painted terrain surface. */
  underpass?: Underpass;
  extraSlots?: readonly OpenSlot[];
  boardRoads?: TerrainCity['roads'];
  /** Mapped cover carried onto the ground map from across a board join. */
  boardGround?: TerrainCity['ground'];
  boardDetails?: (builder: Builder, ground: (x:number,z:number)=>number|null, material: THREE.MeshLambertMaterial) => void;
  join?: TerrainJoins;
  bottomY?: number;
  finishFor?: (building: VBuilding) => BuildingFinish | undefined;
  /** For detailed finishes which drape paving on the carved terrain triangles. */
  finishesOnGround?: (ground: DrapeGround) => NonNullable<DowntownTerrainOptions['finishFor']>;
  separateBuilding?: string;
  /** Hard surfaces built outside this area that its drawn ground gives way to. Carved with the
   * area's own, before streets and sidewalks sample the ground. */
  yields?: readonly GroundYield[];
  /** The cut sites' pipeline patch (ground-patch.ts): their blocks taken as built, not clipped. */
  patch?: import('./surface-build').GroundPatch | null;
  /** False leaves landmark meshes in their own groups, for tests that inspect a mounted model. */
  batchLandmarks?: boolean;
  contours?: Contours;
  openings?: readonly OpenSlot[];
  /** Street and path lamps for this area, in the downtown night style. */
  lights?: Parameters<World['buildLights']>[3];
  /** Night light on the ground for a row without `lights` (World.spillSteps). */
  spill?: Parameters<World['spillSteps']>[0];
  /** The tree rollout (trees/rollout-city.ts) for a canopy-map row: every crown of the row (the
   *  high tier's list) and the Ansley Park test. */
  rollout?: { row: string; lowCount: number; allCrowns: Tree[]; inAnsley?: (x: number, z: number) => boolean };
  /** The ground surface, already built off the main thread (terrain/surface-worker.ts). */
  surface?: BuiltSurface;
  /** Baked ground (terrain/ground-bake.ts): record the mount's surface, or replay a bake of it. */
  bake?: GroundBake;
  /** Leave City-wide tree registration to the caller's commitTrees() (sliced section builds). */
  deferTrees?: boolean;
  /**
   * Dress the trees for this day of the year while building (default: summer, 180). A sliced
   * mount passes today's, so City's setSeason at mount is a no-op instead of a full pass in one
   * frame. The result is the same: setSeason depends only on the day.
   */
  dayOfYear?: number;
}

function checkBounds(grid: GroundGrid, city: VData) {
  for (const key of ['minX', 'maxX', 'minZ', 'maxZ'] as const) {
    if (city.bounds[key] !== grid.manifest.bounds[key]) throw new Error('City and ground extents differ');
  }
}

/** The ground's material. One source for every ground, so they share one shader program
 * (the east rows' far form borrows it: city/east-far.ts). */
export function groundMaterial(map: THREE.Texture, contours: Contours, sceneZeroM: number,
    pools?: { value: number }) {
  const material = new THREE.MeshLambertMaterial({ map });
  // Draw true 2 m contours on the interpolated triangle surface, antialiased in screen space.
  material.onBeforeCompile = shader => {
    dormantMap(shader);
    shader.uniforms.uContours = contours;
    // A sheet with lamp pools in its alpha passes the night level; every other ground passes none.
    shader.uniforms.uSheetPools = { value: pools ? 1 : 0 };
    shader.uniforms.uPoolNight = pools ?? { value: 0 };
    shader.vertexShader = 'varying float vGroundM;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>\n vGroundM = position.y + ${sceneZeroM.toFixed(4)};`);
    shader.fragmentShader = 'uniform float uContours; varying float vGroundM;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', `#include <map_fragment>
       float widthM = max(fwidth(vGroundM), 0.0001);
       float distM = abs(fract(vGroundM / 2.0 + 0.5) - 0.5) * 2.0;
       float contour = (1.0 - smoothstep(0.25, 1.5, distM / widthM))
         * smoothstep(0.0001, 0.01, widthM) * (1.0 - smoothstep(0.3, 1.0, widthM));
       diffuseColor.rgb *= mix(vec3(1.0), vec3(0.48, 0.55, 0.50), contour * uContours);`);
    // Midtown's lamp light (vignette/world.ts): the warm sRGB colour times the light value,
    // decoded, then 2.2 of it on the ground at night. No new program: uniforms only.
    shader.fragmentShader = 'uniform float uPoolNight;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `#ifdef USE_MAP
      // Branched, so a ground without pools pays for no pow().
      if (uSheetPools > .5) outgoingLight += diffuseColor.rgb
        * pow(vec3(1.0, 0.769, 0.502) * ((1.0 - sheetA) * 2.0 * step(.49, sheetA)), vec3(2.2)) * uPoolNight * 2.2;
      #endif
      #include <opaque_fragment>${strip ? `
      if (uSheetPools > .5) gl_FragColor.a = ${GROUND_ALPHA.toFixed(1)};` : ''}`);
  };
  return material;
}

function* makeBoard(mesh: GroundSurface, city: TerrainCity, quality: TerrainQuality, contours: Contours,
  join?: TerrainJoins, bottom = mesh.minY - mesh.grid.manifest.stepM, details?: DowntownTerrainOptions['boardDetails'], underpass?: Underpass,
  trialPaint?: Build<THREE.CanvasTexture>) {
  const { vertical, bounds: b } = mesh.grid.manifest;
  const geometry = mesh.geometry;
  const map = yield* (trialPaint ?? groundMapSteps(city, quality, underpass));
  yield 'board texture';
  const material = groundMaterial(map, contours, vertical.sceneZeroNavd88M);
  const surface = new THREE.Mesh(geometry, material);
  surface.receiveShadow = true;
  const sides = new Builder();
  const sideMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  details?.(sides, (x,z) => mesh.sampleScene(x,z), sideMaterial);
  const joins = joinList(join);
  const shared = joins.map(() => new Builder());
  // The edge east rows join (x 1800, ?east=1) stands as a wall whenever its row is white, which is most
  // of the time: it goes at the end of the skirt instead of in its own mesh, so a closed one costs no
  // draw. Not where a board dresses its skirt material (King's Grant Street night light).
  const inSkirt = details ? -1 : joins.findIndex(e => 'x' in e && e.x === EAST_LINE_X && b.maxX === EAST_LINE_X);
  const pos = geometry.getAttribute('position'), idx = geometry.index!;
  // Only skirt actual perimeter edges, including partial cells adjacent to an opening.
  const flags = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    if (i && i % 8192 === 0) yield 'board vertices';
    flags[i] = Number(pos.getX(i) === b.minX) | Number(pos.getX(i) === b.maxX) * 2 |
      Number(pos.getZ(i) === b.minZ) * 4 | Number(pos.getZ(i) === b.maxZ) * 8;
  }
  function edge(a: number, b: number) {
    if (!(flags[a] & flags[b])) return;
    const ax = pos.getX(a), bx = pos.getX(b), az = pos.getZ(a), bz = pos.getZ(b);
    const which = joins.findIndex(edge => 'x' in edge
      ? ax === edge.x && bx === edge.x && Math.min(az, bz) >= edge.minZ && Math.max(az, bz) <= edge.maxZ
      : az === edge.z && bz === edge.z && Math.min(ax, bx) >= edge.minX && Math.max(ax, bx) <= edge.maxX);
    const wall = shared[which] ?? sides;
    wall.quad([pos.getX(a), bottom, pos.getZ(a)], [pos.getX(b), bottom, pos.getZ(b)],
      [pos.getX(b), pos.getY(b), pos.getZ(b)], [pos.getX(a), pos.getY(a), pos.getZ(a)], '#b59676');
  }
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    if (i && i % 24576 === 0) yield 'board edges';
    if (flags[a] || flags[b] || flags[c]) { edge(a, b); edge(b, c); edge(c, a); }
  }
  const own = sides.pos.length / 3;
  if (inSkirt >= 0) for (let i = 0; i < shared[inSkirt].pos.length; i += 3) {
    sides.pos.push(...shared[inSkirt].pos.slice(i, i + 3));
    sides.col.push(...shared[inSkirt].col.slice(i, i + 3));
  }
  const wallsInSkirt = inSkirt >= 0 && shared[inSkirt].pos.length > 0;
  const skirt = new THREE.Mesh(sides.geometry(), sideMaterial);
  surface.add(skirt);
  if (wallsInSkirt) {
    // Two spheres, so the merged mesh is culled as the parts were: without the tail while it is open
    // (a board's far edge must not be drawn because its east wall's side is in view).
    surface.userData.skirtJoin = skirtJoin(skirt, inSkirt, own);
  }
  shared.forEach((part, index) => {
    if (!part.pos.length || (wallsInSkirt && index === inSkirt)) return;
    const wall = new THREE.Mesh(part.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    wall.name = index === 0 ? 'joining edge' : 'joining edge ' + index;
    surface.add(wall);
  });
  return surface;
}

/** Where the east strip's rows join today's boards (square-board/sections.ts). */
const EAST_LINE_X = 1800;

interface SkirtJoin { index: number; mesh: THREE.Mesh; own: number; all: THREE.Sphere; open: THREE.Sphere }

function skirtJoin(mesh: THREE.Mesh, index: number, own: number): SkirtJoin {
  mesh.geometry.computeBoundingSphere();
  const box = new THREE.Box3(), point = new THREE.Vector3(), positions = mesh.geometry.getAttribute('position');
  for (let i = 0; i < own; i++) box.expandByPoint(point.fromBufferAttribute(positions, i));
  return { index, mesh, own, all: mesh.geometry.boundingSphere!, open: box.getBoundingSphere(new THREE.Sphere()) };
}

/** Fit details after the site cuts, in the skirt's existing draw. Keep the
 * joining wall last so opening it never hides any of the new geometry. */
export function addSkirtDetails(board: THREE.Mesh, details: Builder) {
  if (!details.vertices) return;
  const skirt = board.children[0] as THREE.Mesh; // makeBoard adds the skirt before the joining walls.
  const previous = skirt.geometry;
  const extra = compactAttributes(details.geometry({ byteNormals: true }));
  const merged = mergeGeometries([extra, compactAttributes(previous)])!;
  const tail = board.userData.skirtJoin as SkirtJoin | undefined;
  skirt.geometry = merged;
  skirt.name = 'Terrain skirt and ground details';
  skirt.receiveShadow = true;
  if (tail) {
    board.userData.skirtJoin = skirtJoin(skirt, tail.index, tail.own + extra.getAttribute('position').count);
    showJoin(board, tail.index, previous.drawRange.count === Infinity);
  }
  previous.dispose();
  extra.dispose();
}

/** Show or hide one joining edge's wall: its own mesh, or the tail of the skirt (makeBoard). */
export function showJoin(board: THREE.Object3D, index: number, on: boolean) {
  const tail = board.userData.skirtJoin as SkirtJoin | undefined;
  if (tail?.index === index) {
    tail.mesh.geometry.setDrawRange(0, on ? Infinity : tail.own);
    tail.mesh.geometry.boundingSphere = on ? tail.all : tail.open;
    return;
  }
  const wall = board.getObjectByName(index === 0 ? 'joining edge' : 'joining edge ' + index);
  if (wall) wall.visible = on;
}

// Sample long footprint edges too: their endpoints can both be on the banks of a cut.
export function foundation(rings: P2[][], sceneY: (x: number, z: number) => number | null, step: number) {
  let base = Infinity;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x, z1 - z) / step));
      for (let j = 0; j < n; j++) {
        const h = sceneY(x + (x1 - x) * j / n, z + (z1 - z) * j / n);
        if (h === null) return null;
        base = Math.min(base, h);
      }
    }
  }
  return Number.isFinite(base) ? Math.floor(base) : null;
}

/** Dev only: `?houses=near|far` pins every house tile to one version, for before-and-after checks. */
function houseLodForce() {
  if (!import.meta.env.DEV || typeof location === 'undefined') return undefined;
  const v = new URLSearchParams(location.search).get('houses');
  return v === 'near' || v === 'far' ? v : undefined;
}

/** Far-board buildings on low; `?perf&farboard=off` turns them off for A/B runs. */
const farBoard = (() => {
  const p = new URLSearchParams(globalThis.location?.search ?? '');
  const perf = p.get('perf');
  return !(perf !== null && perf !== '0' && perf !== 'off' && p.get('farboard') === 'off');
})();

function makeScenery(...args: Parameters<typeof buildScenery>) {
  return runSync(buildScenery(...args));
}

/** makeScenery as a build: buildings yield every few, then trees (core/slice.ts). */
function* buildScenery(city: VData, trees: Tree[], quality: TerrainQuality, step: number,
  sceneY: (x: number, z: number) => number | null, { finishFor, separateBuilding, simpleLeafClumps, dayOfYear, deferFarBoxes, fitFarBoxes }: Partial<DowntownTerrainOptions> & { fitFarBoxes?: boolean } = {},
  replacedTree: World['replacedTree'] = null, drawnElsewhere?: (bd: VBuilding) => boolean, crownSize: World['crownSize'] = null, largeWhenBare: World['largeWhenBare'] = null) {
  const options = { cityFacades: true, terrain: 'flat' as const, clumps: quality === 'low' ? 3 : 8, lightMapMax: quality === 'low' ? 1024 : 2048,
    clumpScale: quality === 'low' ? CITY_LOW_CLUMP_SCALE : 1 };
  class TerrainScenery extends World {
    // The last cylinder group is the downward-facing foot, seated at
    // ground level. Keep all five sides and the top in both passes.
    omitTrunkFeet() {
      const geometry = this.trunks?.geometry;
      const foot = geometry?.groups[2];
      if (geometry && foot?.materialIndex === 2) geometry.setDrawRange(0, foot.start);
    }

    override ground(x: number, z: number) { return sceneY(x, z)!; }
  }
  const world = new TerrainScenery(city, null, options);
  // Tag what each pass adds, so the phone-perf report (core/perf.ts on studio-phone-perf's
  // branch) breaks memory out by category: 'buildings', 'trees' or 'landscape'.
  const tagNew = (from: number, perf: string) => world.group.children.slice(from).forEach(o => { o.userData.perf ??= perf; });
  let before = world.group.children.length;
  world.deferFarBoxes = !!deferFarBoxes;
  // Houses stay in the data (lamps and trees keep clear of them) but are drawn by house-lod.ts.
  yield* world.buildingSteps(bd => bd.id === separateBuilding || drawnElsewhere?.(bd) ? null : foundation(buildingFootprintForFoundation(bd), sceneY, step / 2), quality === 'low' ? 3 : 8, finishFor, quality,
    // White as the far form needs no boxes, except downtown's (fitted later, deferFarBoxes).
    farBoard && quality === 'low' && (!isWhiteFar() || !!deferFarBoxes || !!fitFarBoxes));
  tagNew(before, 'buildings');
  yield 'buildings done';
  world.realTrees = trees.filter(([x, z]) => sceneY(x, z) !== null);
  world.replacedTree = replacedTree;
  world.crownSize = crownSize;
  world.largeWhenBare = largeWhenBare;
  world.walkTree = isKendedaTree;
  before = world.group.children.length;
  yield* world.treeSteps(simpleLeafClumps ? new THREE.OctahedronGeometry(1) : undefined);
  tagNew(before, 'trees');
  yield* world.seasonSteps(dayOfYear ?? 180);
  return world;
}

/**
 * Low-tier far ground (GroundSurface.farGeometry): 2 m error, drawn beyond 2.5 km. There a
 * screen pixel on a phone spans over 1 m (City's 22° lens), so the 2 m bound (4 m where a
 * cell stitches to finer ones) stays within a couple of pixels; the default (~12 km) and
 * skyline (~4.5 km) views are well beyond it, street views well inside.
 */
export const FAR_GROUND_M = 2500, FAR_GROUND_ERROR_M = 2;
/** The far level is settled below the DEM too, so it doesn't bury roads and roofs (37% of road
 * samples by over 12 cm when it wasn't). `?perf&farsettle=0` draws the unsettled level. */
export const FAR_GROUND_SETTLED = (() => {
  const p = new URLSearchParams(globalThis.location?.search ?? '');
  return !(p.has('perf') && p.get('perf') !== '0' && p.get('perf') !== 'off' && p.get('farsettle') === '0');
})();
/**
 * Low-tier very-far ground: 8 m error, settled below the DEM (surface-build.ts settleBelow),
 * drawn beyond 12 km. On the A16 (1780/d px per metre, 22° lens, 692 px canvas) 8 m of vertical
 * error at City's tilt is under a pixel there; only the default (~21 km) and wider orbits reach
 * it. 115k -> 19k ground triangles across the 12 boards. `?veryfar=0` keeps the far level.
 */
export const VERY_FAR_M = 12000, VERY_FAR_BUILD_M = 10000, VERY_FAR_ERROR_M = 8;
/**
 * Opt-in (`?veryfar=1`) until the build is incremental: one board's settled 8 m level is a single
 * 145 ms task on the Studio (600+ ms on the A16), so in an idle gap mid-flight it stalled a frame,
 * and at the static default view the phone is never idle, so it never built. Off: nothing queued.
 */
let veryFarOff = new URLSearchParams(globalThis.location?.search ?? '').get('veryfar') === '0';
/** Tests: turn the very-far level on or off. */
export function setVeryFarForTests(on: boolean) { veryFarOff = !on; }
/**
 * Very-far levels build in the background, one board at a time, a few milliseconds per frame
 * (core/slice.ts runBudgeted): one board's settled level is ~145 ms of work on the Studio and
 * 600+ ms on the A16, which as a single task stalled a frame. Stats: the longest step and slice.
 */
export const veryFarStats = emptySliceStats();
if (import.meta.env?.DEV) (globalThis as { __veryFarStats?: typeof veryFarStats }).__veryFarStats = veryFarStats;
export const VERY_FAR_BUDGET_MS = 3;
let veryFarChain: Promise<unknown> = Promise.resolve();
const inPage = typeof window !== 'undefined';
let settleInTests = false;
/** Tests: settle the 2 m far level outside a page too, and wait for queued builds to finish. */
export const farSettleForTests = {
  enable(on = true) { settleInTests = on; },
  done: () => veryFarChain,
};
/** Abandon a queued build as soon as its board is disposed (a tier switch, a new City). */
function* whileAlive<T>(build: Build<T>, alive: () => boolean): Build<T | null> {
  for (;;) {
    if (!alive()) return null;
    const r = build.next();
    if (r.done) return r.value;
    yield r.value;
  }
}
function queueVeryFar<T>(build: () => Build<T>, done: (value: T) => void, alive: () => boolean): Promise<void> {
  return veryFarChain = veryFarChain.then(() => !alive() ? null : runBudgeted(whileAlive(build(), alive), {
    budgetMs: () => (sliceInput.dragging ? 1 : VERY_FAR_BUDGET_MS), stats: veryFarStats,
  })).then(v => { if (v !== null) done(v as T); }, e => { console.warn('A far-form build failed', e); });
}
let groundLodChanged = false;
/** True once after any board swapped its ground; City then redraws its manual shadow map. */
/**
 * White as the far form (city/far-board.ts setWhiteFar): what an area shows beyond
 * FAR_BUILDINGS_M instead of its coloured boxes. `toFar` dissolves the white in over the near
 * buildings and calls `done` when it covers them (the area then hides them); `toNear` dissolves
 * it out (the area shows them first). City supplies it from the white placeholder.
 */
export interface FarForm { toFar(done: () => void): void; toNear(): void }
export function takeGroundLodChange() { const c = groundLodChanged; groundLodChanged = false; return c; }

/** The openings the ground surface is cut by, so a surface built off the main thread matches. */
export function terrainOpenings(grid: GroundGrid, options: Pick<DowntownTerrainOptions, 'underpass' | 'openings' | 'extraSlots'>) {
  const zero = grid.manifest.vertical.sceneZeroNavd88M;
  const slots = options.underpass ? [...(options.openings ?? []), ...daylightSlots(options.underpass, zero)] : options.openings;
  return options.extraSlots ? [...(slots ?? []), ...options.extraSlots] : slots;
}

// Traffic can still sample a seam after its board unmounts. Keep the height inputs in
// their own scope so the delayed traffic rebuild does not pin the board and scenery.
function groundSampler(mesh: GroundSurface, quality: TerrainQuality, bare: GroundSurface['sampleScene'],
  approaches: ReturnType<typeof bridgeApproaches> | null) {
  // On the high tier the sampler also carries the drawn triangles, so ground-following
  // layers can drape (terrain/drape.ts). The low tier skips the drape until the phone
  // memory budget is known: it adds ~100k triangles across the board.
  // Forward the optional road: unconnected motorways must keep sampling bare earth.
  type Road = Parameters<NonNullable<typeof approaches>['groundAt']>[2];
  // An approach sampled over a terrain opening (an undercroft slot) can come out NaN: no height.
  return Object.assign((x: number, z: number, road?: Road) => {
    const h = approaches ? approaches.groundAt(x, z, road) : bare(x, z);
    return h !== null && Number.isFinite(h) ? h : null;
  },
    { footingTerrain: mesh, triangles: quality === 'high' ? mesh : undefined, raisedEnds: approaches?.groundAt.raisedEnds }) satisfies DrapeGround;
}

/** City entry point. groundAt returns scene y on a drawn triangle, or null in a slot,
 * void or outside the board. Absolute DEM readings remain available via grid.sample. */
export function createDowntownTerrain(grid: GroundGrid, city: TerrainCity, trees: Tree[], options: DowntownTerrainOptions) {
  return runSync(buildDowntownTerrain(grid, city, trees, options));
}

/**
 * createDowntownTerrain as a generator that yields between stages and landmarks, so a
 * background mount can spread it over frames (core/slice.ts). Nothing it builds is attached
 * to the scene or registered City-wide before it returns.
 */
export function* buildDowntownTerrain(grid: GroundGrid, city: TerrainCity, trees: Tree[], options: DowntownTerrainOptions) {
  checkBounds(grid, city);
  applyRampLandings(city);
  city = midtownFoundations(city, grid.manifest.vertical.sceneZeroNavd88M);
  const atlantic = __ATLANTIC_DECK__ ? options.atlantic : null;
  const zero = grid.manifest.vertical.sceneZeroNavd88M;
  const openings = terrainOpenings(grid, options);
  const mesh = yield* GroundSurface.steps(grid, options.quality, openings, options.join, options.surface, options.bake);
  // The area's closures keep `options`; don't let them keep the prebuilt surface's arrays (or a bake) too.
  if (options.surface || options.bake) options = { ...options, surface: undefined, bake: undefined };
  yield 'ground surface';
  const bare = mesh.sampleScene.bind(mesh);
  const decked = slabApplies(grid.manifest);
  const roadCity = options.boardRoads || options.boardGround
    ? { ...city, roads: options.boardRoads ?? city.roads, ground: options.boardGround ?? city.ground } : city;
  // The built deck (terrain/slab.ts) has its own map for its paving, lawns and streets. Painted before
  // the board's: the painter records what it painted by board name (road lint), and the board's stands.
  const deckMap = decked ? groundMap({ ...slabPaint(slabMapArea(roadCity), bare), bounds: slabBounds() }, options.quality) : null;
  const trial = options.groundTrial;
  const half = trial?.initial(roadCity.bounds) ?? false;
  function* paint(reduced: boolean) {
    let start = performance.now();
    const steps = groundMapSteps(roadCity, options.quality, options.underpass, reduced ? GROUND_PX_PER_M.high / 2 : undefined, roadCity, true);
    for (;;) {
      if (sliceInput.building && trial?.pauseMount) { yield 'ground paused'; continue; }
      const step = steps.next();
      if (step.done) {
        if (decked) paintBelow(step.value.image, city.bounds, bare, roadCity.roads);
        return step.value;
      }
      if (performance.now() - start >= 2) {
        yield 'ground slice';
        start = performance.now();
      } else yield step.value;
    }
  }
  const boardSteps = makeBoard(mesh, roadCity, options.quality, options.contours ?? { value: 0 }, options.join, options.bottomY, options.boardDetails, options.underpass, trial ? paint(half) : undefined);
  // Only a background build needs these extra frame boundaries. Keep the
  // leading board in its existing boot task.
  const board = sliceInput.building || trial ? yield* boardSteps : runSync(boardSteps);
  // Under the deck nothing is drawn; its top carries the streets, from a map of its own extent.
  let deckMaterial: THREE.MeshLambertMaterial | null = null;
  if (deckMap) {
    if (!trial) paintBelow(board.material.map!.image, city.bounds, bare, roadCity.roads);
    deckMaterial = board.material.clone();
    deckMaterial.onBeforeCompile = board.material.onBeforeCompile;
    deckMaterial.map = deckMap;
  }
  yield 'board';
  const trench = options.underpass && underpassMesh(options.underpass, city.bounds, board.material.map, bare, zero, boardLines(options.underpass, roadCity.roads));
  if (trench) board.add(trench.mesh);
  const lighting = underpassLights(city,mesh,board.material.map);
  if (lighting) board.add(lighting.group);
  trial?.register(board.material, roadCity.bounds, half, paint, map => {
    board.material.map = map;
    if (trench) trench.mesh.material.map = map;
    lighting?.setPavement(map);
  });
  yield 'board';
  // The west end of 17th lands on the parking slab. Retain the eastern
  // earth approach and every other portal in the row.
  const seventeenth = seventeenthPortals(city);
  const portals = [...streetPortals(city), ...junctionPortals(city),
    ...(__ATLANTIC_DECK__ && atlantic ? seventeenth.slice(1) : seventeenth), ...landingPortals(city, bare, zero)];
  const approaches = portals.length ? bridgeApproaches(portals, grid.manifest.vertical.sceneZeroNavd88M, bare, city.bounds, city.roads) : null;
  if (approaches) {
    const top = new THREE.Mesh(approaches.geometry, board.material);
    top.name = 'bridge approaches';
    top.receiveShadow = true;
    board.add(top, new THREE.Mesh(approaches.walls, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  yield 'bridge approaches';
  const terrainAt = groundSampler(mesh, options.quality, bare, approaches);
  const groundAt = __ATLANTIC_DECK__ && atlantic
    ? Object.assign((...args: Parameters<typeof terrainAt>) => atlantic.at(...args) ?? terrainAt(...args), terrainAt)
    : terrainAt;
  const garageLights = __ATLANTIC_DECK__ && atlantic ? atlantic.mount(board, options.quality === 'high') : undefined;
  const candidate = options.separateBuilding && city.buildings.find(b => b.id === options.separateBuilding);
  const hasShepherdMain = city.buildings.some(b => b.id === shepherdMainId);
  let sceneryCity = city;
  const landmarks: NonNullable<ReturnType<typeof createMidtownLandmark>>[] = [];
  for (const site of city.buildings) {
    const create = skylineIds.has(site.id) ? createSkylineLandmark
      : codaIds.has(site.id) ? createCoda
      : site.id === scadAtlantaId ? createScadAtlanta
      : site.id === rhodesHallId ? createRhodesHall
      : site.id === mitchellId ? createMitchellHouse
      : site.id === varsityId ? createVarsity
      : techIds.has(site.id) ? createTechLandmark
      : artsCampusIds.has(site.id) ? createArtsCampusLandmark
      : midtownLandmarkIds.has(site.id) ? createMidtownLandmark
      : curatedIds.has(site.id) ? createCuratedLandscape
      : site.id === gazeboId ? createClaraMeer
      : site.id === greystoneId ? createGreystone
      : site.id === docksideId ? createDockside : null;
    const landmark = site.id === piedmontHospitalId
      ? createPiedmontHospital(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt)
      : site.id === piedmontDrivingClubId ? createPiedmontDrivingClub(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt)
      : site.id === ansleyClubhouseId ? createAnsleyClubhouse(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt)
      : shepherdCenterIds.has(site.id) ? createShepherdCenter(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt, hasShepherdMain)
      : site.id === seventeenthTowerId ? createSeventeenthTower(sceneryCity.buildings, site, grid)
      : site.id === peachtree903Id ? create903Peachtree(sceneryCity.buildings, site, grid)
      : site.id === pine25Id ? create25Pine(sceneryCity.buildings, grid, options.quality)
      : site.id === windsorOverPeachtreeId ? createWindsorOverPeachtree(sceneryCity.buildings, grid, options.quality)
      : site.id === skyhouseSouthId ? createSkyhouseSouth(sceneryCity.buildings, grid, options.quality)
      : site.id === nine15MidtownId ? createNine15Midtown(sceneryCity.buildings, grid, options.quality)
      : site.id === azureOnTheParkId ? createAzureOnThePark(sceneryCity.buildings, grid, options.quality)
      : site.id === twelveMidtownId ? createTwelveMidtown(sceneryCity.buildings, grid, options.quality)
      : site.id === universityHouseId ? createUniversityHouse(sceneryCity.buildings, grid, options.quality)
      : site.id === ascentMidtownId ? createAscentMidtown(sceneryCity.buildings, grid, options.quality)
      : site.id === amliArtsCenterId ? createAmliArtsCenter(sceneryCity.buildings, grid, options.quality)
      : site.id === oneCocaColaId ? createOneCocaColaPlaza(sceneryCity.buildings, site, grid)
      : site.id === cokeUsaId ? createCocaColaUsa(sceneryCity.buildings, site, grid)
      : site.id === renaissanceId ? createRenaissanceMidtown(sceneryCity.buildings, site, grid)
      : site.id === centergyOneId ? createCentergyOne(sceneryCity.buildings, site, grid)
      : site.id === hamptonMidtownId ? createHamptonInnMidtown(sceneryCity.buildings, site, grid)
      : site.id === centergyWingId ? createCentergyWing(sceneryCity.buildings, site, grid)
      : site.id === olympicCauldronId ? createOlympicCauldron(sceneryCity.buildings, grid, options.quality)
      : site.id === winshipId ? createWinship(sceneryCity.buildings, site, grid)
      : site.id === colony100Id ? createColony100(sceneryCity.buildings, grid)
      : site.id === colony400Id ? createColony400(sceneryCity.buildings, grid)
      : site.id === peachtree999Id ? create999Peachtree(sceneryCity.buildings, site, grid)
      : site.id === tenPeachtreePlaceId ? createTenPeachtreePlace(sceneryCity.buildings, site, grid)
      : site.id === peachtree715Id ? create715Peachtree(sceneryCity.buildings, site, grid, options.quality)
      : site.id === elevanceTechId ? createElevanceTech(sceneryCity.buildings, site, grid, options.quality)
      : site.id === crestOnPeachtreeId ? createCrestOnPeachtree(sceneryCity.buildings, site, grid, options.quality)
      : site.id === onePeachtreePointeId ? createOnePeachtreePointe(sceneryCity.buildings, site, grid, options.quality)
      : site.id === twoPeachtreePointeId ? createTwoPeachtreePointe(sceneryCity.buildings, site, grid)
      : site.id === lilliMidtownId ? createLilliMidtown(sceneryCity.buildings, site, grid, options.quality)
      : site.id === traceMidtownId ? createTraceMidtown(sceneryCity.buildings, site, grid, options.quality)
      : site.id === circa730Id ? createCirca730(sceneryCity.buildings, site, grid, options.quality)
      : site.id === moderaParksideId ? createModeraParkside(sceneryCity.buildings, site, grid)
      : site.id === theStandardId ? createTheStandard(sceneryCity.buildings, site, grid)
      : site.id === westPeachtree712Id ? create712WestPeachtree(sceneryCity.buildings, site, grid)
      : site.id === nomiaId ? createNomia(sceneryCity.buildings, site, grid)
      : site.id === viewpointId ? createViewPoint(sceneryCity.buildings, site, grid)
      : site.id === atlanticHouseId ? createAtlanticHouse(sceneryCity.buildings, site, grid)
      : site.id === prosceniumId ? createProscenium(sceneryCity.buildings, site, grid)
      : site.id === hanoverMidtownId ? createHanoverMidtown(sceneryCity.buildings, site, grid)
      : site.id === soraId ? createSora(sceneryCity.buildings, site, grid)
      : site.id === twelfth77Id ? create77Twelfth(sceneryCity.buildings, grid, options.quality)
      : site.id === emmiMidtownId ? createEmmiMidtown(sceneryCity.buildings, site, grid)
      : site.id === midtownUnionId ? createMidtownUnion(sceneryCity.buildings, site, grid)
      : site.id === tenTenthId ? create10Tenth(sceneryCity.buildings, site, grid)
      : site.id === atlanticId ? createAtlantic(sceneryCity.buildings, site, grid)
      : site.id === midtown1010Id ? create1010Midtown(sceneryCity.buildings, site, grid)
      : site.id === peachtree1075Id ? create1075Peachtree(sceneryCity.buildings, site, grid)
      : site.id === colonyHouseId ? createColonyHouse(sceneryCity.buildings, site, grid)
      : site.id === ramblerId ? createRambler(sceneryCity.buildings, site, grid)
      : site.id === miraId ? createMira(sceneryCity.buildings, site, grid)
      : site.id === seventeenth201Id ? create201Seventeenth(sceneryCity.buildings, site, grid, options.quality)
      : site.id === oneGeorgiaCenterId ? createOneGeorgiaCenter(sceneryCity.buildings, site, grid)
      : site.id === crownePlazaId ? createCrownePlaza(sceneryCity.buildings, site, grid)
      : site.id === metropolisId ? createMetropolis(sceneryCity.buildings, site, grid)
      : site.id === euhmDeckId ? createEuhmStaffDeck(sceneryCity.buildings, site, grid)
      : site.id === ncrId ? createNcrHq(sceneryCity.buildings, site, grid)
      : site.id === westPeachtree1105Id ? create1105WestPeachtree(sceneryCity.buildings, site, grid)
      : site.id === loewsId ? createLoews(sceneryCity.buildings, site, grid)
      : site.id === peachtree1355Id ? create1355Peachtree(sceneryCity.buildings, site, grid)
      : site.id === thePeachId ? createThePeach(sceneryCity.buildings, site, grid)
      : site.id === registryId ? createRegistry(sceneryCity.buildings, site, grid)
      : site.id === parkCentralId ? createParkCentral(sceneryCity.buildings, site, grid, options.quality)
      : site.id === luxeId ? createLuxe(sceneryCity.buildings, site, grid)
      : site.id === hanoverHouseId ? createHanoverHouse(sceneryCity.buildings, site, grid)
      : site.id === marriottSuitesId ? createMarriottSuites(sceneryCity.buildings, site, grid)
      : site.id === maaMidtownId ? createMaaMidtown(sceneryCity.buildings, site, grid)
      : site.id === seventeenth271Id ? create271Seventeenth(sceneryCity.buildings, site, grid)
      : site.id === regalParentId ? createRegalFront(sceneryCity.buildings, site, grid, options.quality)
      : __ATLANTIC_DECK__ && atlantic && atlantic.labSite(site.id) ? atlantic.lab(sceneryCity.buildings, site, options.quality === 'low')
      : site.id === regionsPlazaId ? createRegionsPlaza(sceneryCity.buildings, site, grid)
      : site.id === norfolkSouthernId ? createNorfolkSouthern(sceneryCity.buildings, site, grid)
      : site.id === vireoId ? createVireo(sceneryCity.buildings, site, grid)
      : site.id === convocationCenterId ? createConvocationCenter(sceneryCity.buildings, site, grid)
      : site.id === ponceCityMarketId ? createPonceCityMarket(sceneryCity.buildings, site, grid)
      : site.id === overlineId ? createOverline(sceneryCity.buildings, site, grid)
      : site.id === forthId ? createForth(sceneryCity.buildings, site, grid)
      // The heaviest landmark modules build in steps (core/slice.ts).
      : create === createSkylineLandmark ? yield* buildSkylineLandmark(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt)
      : create === createMidtownLandmark ? yield* buildMidtownLandmark(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt)
      : create === createArtsCampusLandmark ? yield* buildArtsCampusLandmark(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt)
      : site.id === piedmontHouseId ? createPiedmontHouse(sceneryCity.buildings, site, grid)
      : site.id === ansleyId ? createAnsley(sceneryCity.buildings, site, grid)
      : site.id === cityHeightsId ? createCityHeights(sceneryCity.buildings, site, grid)
      : site.id === bethelTowersId || site.id === bethelPodiumId ? createBethel(sceneryCity.buildings, grid)
      : create ? create(sceneryCity.buildings, site, foundation(site.rings, groundAt, grid.manifest.stepM / 2), groundAt)
      : createMidtownMarta(sceneryCity.buildings, site, groundAt);
    if (landmark) {
      // The footprints this landmark replaced, for the skin footprint audit (city/skin-footprint.test.ts).
      const kept = new Set(landmark.buildings);
      landmark.group.userData.replaced = sceneryCity.buildings.filter(b => !kept.has(b)).map(b => b.id);
      sceneryCity = { ...sceneryCity, buildings: landmark.buildings };
      landmarks.push(landmark);
      yield 'landmark ' + site.id;
    }
  }
  // The Fifth Street park deck, before the carve: it grades the ground beside its corner.
  const fifthPark = fifthStreetPark(city.bounds, grid.manifest.vertical.sceneZeroNavd88M, groundAt);
  if (fifthPark) landmarks.push(fifthPark);
  // Hard surfaces the drawn terrain yields to (stair runs cut into a slope).
  // Carve before anything else samples the ground inside their footprints.
  const winn = winnPark(city, groundAt, options.quality);
  const hasPiedmont = city.buildings.some(b => b.id === piedmontHospitalId) &&
    !sceneryCity.buildings.some(b => b.id === piedmontHospitalId);
  const piedmont = hasPiedmont ? piedmontGarden(Object.assign((x: number, z: number) => groundAt(x, z), { triangles: mesh }), options.quality) : null;
  const yields = [...(options.yields ?? []), ...golfBowlYields(city), ...golfTeeGrades(city, bare), ...landmarks.flatMap(l => (l as { yields?: GroundYield[] }).yields ?? []), ...(winn?.yields ?? []), ...(piedmont?.yields ?? [])];
  if (__ATLANTIC_DECK__ && atlantic) yields.push(...atlantic.cuts);
  if (yields.length) yield* mesh.carveSteps(yields, options.patch ?? undefined);
  yield 'carve';
  // Low tier: a far mesh (2 m error, cells up to 160 m) drawn instead of the board's own
  // triangles once the camera is over 2.5 km away. Render-only: placement, the audit and
  // every seam keep the near triangles; the rim is shared node for node. It is built from
  // the DEM, so it does not show stair or rail carves (sub-pixel at that range), and it is
  // built eagerly (2.9 MB across the rectangle) so a swap never stalls a frame.
  const nearGeometry = mesh.geometry;
  // The settled far level costs a settling pass per board: take it from the Worker when it
  // prebuilt one, else boot on the plain level and settle it in the background queue (a few ms
  // per frame, like the very-far level). Outside a page the plain level stays, so every mount
  // builds and frees the same geometry.
  const settleNow = FAR_GROUND_SETTLED && mesh.hasPrebuiltFar(FAR_GROUND_ERROR_M, true);
  let farGeometry = options.quality !== 'low' || !GroundSurface.farLow ? null
    : mesh.hasPrebuiltFar(FAR_GROUND_ERROR_M, settleNow) ? mesh.farGeometry(FAR_GROUND_ERROR_M, 160, settleNow)
    : yield* mesh.farGeometrySteps(FAR_GROUND_ERROR_M, 160, settleNow);
  let pendingFar: THREE.BufferGeometry | null = null;
  if (farGeometry && FAR_GROUND_SETTLED && !settleNow && (inPage || settleInTests)) {
    queueVeryFar(() => mesh.farGeometrySteps(FAR_GROUND_ERROR_M, 160, true), settled => {
      if (disposed || !farGeometry) { settled.dispose(); return; }
      // Never swap a level on screen by itself: a board drawing its far level now holds the
      // settled one until its next level change (update), where any change is already a switch.
      if (board.geometry === farGeometry) { pendingFar = settled; return; }
      farGeometry.dispose();
      farGeometry = settled;
    }, () => !disposed);
  }
  // Low tier, very far (VERY_FAR_M and out): the same far quadtree at VERY_FAR_ERROR_M, settled
  // below the DEM so nothing drawn on the ground is buried. Built lazily, one board per idle
  // slice, once the camera first passes VERY_FAR_BUILD_M; until then the far level stays.
  let veryFarGeometry: THREE.BufferGeometry | null = null;
  let veryFarQueued = false;
  /** The near ground as it was, drawn in its place while holdGround holds the board. */
  let held: ReturnType<GroundSurface['hold']> | null = null;
  const bb = grid.manifest.bounds;
  let far = false, veryFar = false, farHouses = false, disposed = false;
  yield 'far ground';
  const vents = midtownVents(city.bounds, groundAt);
  if (vents) landmarks.push(vents);
  // Houses: eave-height walls and pitched-roof finishes, fitted to the rendered ground.
  // Runs after the landmarks have claimed their sites.
  const originalFinish = options.finishesOnGround?.(groundAt) ?? options.finishFor;
  const homes = yield* buildResidential(sceneryCity, b => b.id === pradoCraftsmanId ? pradoCraftsman(groundAt) : originalFinish?.(b), groundAt, b => foundation(buildingFootprintForFoundation(b), groundAt, grid.manifest.stepM / 2), options.quality, undefined, city.buildings, trees,
    (x,z) => options.boardRoads && x >= 300 && x <= 425 && Math.abs(z+5700) < 70 ? mesh : undefined);
  sceneryCity = homes.city;
  options = { ...options, finishFor: homes.finishFor };
  yield 'residential';
  // Yard terraces have hard shelves and treads. Carve before scenery/tree placement.
  const yardLayer = yield* homes.buildYards();
  if (yardLayer?.yields.length) yield* mesh.carveSteps(yardLayer.yields);
  yield 'yards carve';
  const clearOfArbor = ([x, z]: Tree) => options.quality === 'low' || !inOvalArbor(x, z);
  let streetTrees = trees.filter(crown => clearOfArbor(crown) && !onJunction(city, crown[0], crown[1]));
  // Named species trees (trees/sites.ts) replace the generic crown the canopy map traced there.
  const named = treeSitesIn(city.bounds);
  if (piedmont) named.push(...piedmontGardenTrees);
  const namedReplace = named.length ? replacedBy(named) : null;
  // The tree rollout: some canopy crowns become a picked species; Ansley crowns are sized and paired.
  const drawTrees = treeMode(typeof location === 'undefined' ? '' : location.search);
  const rollout = options.rollout ? yield* buildRolloutRow({
    roads: city.roads, ground: city.ground, buildings: city.buildings, bounds: city.bounds,
    roundTwo: { id: options.rollout.row, eligible: new Set(options.rollout.allCrowns.slice(0, options.rollout.lowCount)
      .filter(([x, z, , r]) => !namedReplace?.(x, z, r)).map(([x, z]) => crownKey(x, z))) },
    allCrowns: options.rollout.allCrowns.filter(crown => clearOfArbor(crown) && !onJunction(city, crown[0], crown[1])),
    tierCrowns: streetTrees, inAnsley: options.rollout.inAnsley,
    // `?trees=all-species`: convert only crowns the generic World would draw (its bounds and
    // building test), and leave named sites to trees/sites.ts.
    generic: drawTrees === 'generic',
    // The walk clears crowns within 6 m and keeps the rest's shape: neither can be a large tree.
    keepsShape: isKendedaTree,
    preview: drawTrees === 'all-species' ? (blocks => ({
      drawn: (x, z) => x > city.bounds.minX + 1 && x < city.bounds.maxX - 1 && z > city.bounds.minZ + 1 && z < city.bounds.maxZ - 1
        && !blocks.at(x, z).some(ring => pointInRing(x, z, ring)),
      managed: namedReplace ?? undefined,
    }))(new PlacementIndex<P2[]>().addAll(sceneryCity.buildings.map(bd => bd.rings[0]))) : undefined,
  }) : null;
  if (rollout) streetTrees = rollout.crowns;
  yield 'rollout plan';
  const kendeda = hasKendedaWalk(city);
  const walkTrees = kendeda ? new Map<string, NonNullable<ReturnType<typeof kendedaTreeSize>>>() : null;
  if (walkTrees) {
    streetTrees = streetTrees.filter(([x, z, h]) => {
      const size = kendedaTreeSize(x, z, h);
      if (size) walkTrees.set(crownKey(x, z), size);
      return size !== null;
    });
    // Keep these crowns in World's seasonal batches in the species previews too.
    if (rollout) rollout.plan.species = rollout.plan.species.filter(sp =>
      kendedaTreeSize(sp.x, sp.z, sp.heightM) === undefined);
  }
  const replace: World['replacedTree'] = rollout
    ? (x, z, cr) => !!namedReplace?.(x, z, cr) || (rollout.replaced(x, z) && !walkTrees?.has(crownKey(x, z)))
    : namedReplace;
  // Trees landmarks plant at their own height (1180 Peachtree's terrace crape myrtles).
  // A planting with its own size (Sifly Piazza's grove) is always a generic broadleaf; one
  // without (1180's crapes) is the rollout's crape myrtle under ?trees=species.
  const spots = landmarks.flatMap(l => (l as { plantings?: { x: number; z: number; y: number; heightM?: number; spreadM?: number }[] }).plantings ?? [])
    .filter(({ x, z }) => x >= city.bounds.minX && x < city.bounds.maxX && z >= city.bounds.minZ && z < city.bounds.maxZ);
  // Generic (the default): they join the row's generic crowns, appended so no colour seed moves,
  // as 4.5 m broadleaves (the species planting's size) standing on the roof, not the ground.
  const sizeOf = (p: (typeof spots)[number]) => ({ h: p.heightM ?? 4.5, r: (p.spreadM ?? 4) / 2 });
  const genericSpots = new Map(spots.filter(p => drawTrees === 'generic' || p.heightM !== undefined).map(p => [crownKey(p.x, p.z), p]));
  if (genericSpots.size) streetTrees = [...streetTrees, ...[...genericSpots.values()].map(p => [p.x, p.z, sizeOf(p).h, sizeOf(p).r] as Tree)];
  const plantedGround = genericSpots.size ? (x: number, z: number) => genericSpots.get(crownKey(x, z))?.y ?? groundAt(x, z) : groundAt;
  // Trees and the small buildings on the deck stand on its top. A building's foundation takes the
  // lowest sample round it, so one that only touches the footprint keeps the ground.
  const sceneryGround = decked ? (x: number, z: number) => slabAt(x, z) ?? plantedGround(x, z) : plantedGround;
  const crownSize: World['crownSize'] = genericSpots.size || walkTrees?.size
    ? (x, z) => {
      const key = crownKey(x, z);
      const p = genericSpots.get(key);
      return p ? { ...sizeOf(p), broadleaf: true } : walkTrees?.get(key) ?? rollout?.crownSize(x, z);
    }
    : rollout?.crownSize ?? null;
  const scenery = yield* buildScenery(sceneryCity, streetTrees, options.quality, grid.manifest.stepM, sceneryGround, options,
    replace, bd => homes.isHouse(bd.id), crownSize, rollout?.large);
  if (strip && options.quality === 'low' && options.rollout?.row === 'east-s2') scenery.omitTrunkFeet();
  yield 'scenery';
  if (fifthPark) {
    const { box, base, raisedBed } = fifthPark.crownLight;
    scenery.crownLight.box.value.fromArray(box);
    scenery.crownLight.base.value = base;
    scenery.crownLight.raisedBed = { box: { value: new THREE.Vector4().fromArray(raisedBed.box) }, base: { value: raisedBed.base } };
  }
  const festive = holidayHouses(homes, { buildings: sceneryCity.buildings, roads: city.roads, trees: () => scenery.trees, ground: groundAt,
    thin: options.quality === 'low' });
  // Houses by distance: a bare far version for wide views, the full house when the camera comes close.
  const houses = yield* buildHouseLod({
    houses: sceneryCity.buildings.filter(bd => homes.isHouse(bd.id) && bd.id !== options.separateBuilding), bounds: city.bounds, ground: groundAt,
    foundation: bd => foundation(buildingFootprintForFoundation(bd), groundAt, grid.manifest.stepM / 2), near: festive.finish, far: bd => festive.farFinish(bd, homes.farFinishFor(bd)),
    nearTile: options.quality === 'low' ? festive.tileFinish : undefined,
    roofUnits: options.quality === 'low' ? 3 : 8, force: houseLodForce(),
    // Low tier: the far-far boxes past the very-far orbit.
    box: options.quality === 'low' ? b => homes.boxOf(b.id) : undefined,
  });
  scenery.group.add(houses.group);
  const { minX, maxX, minZ, maxZ } = city.bounds;
  const treeAt = [PLAZA_TREE, COLONY_TREE].find(([x, z]) => x >= minX && x < maxX && z >= minZ && z < maxZ);
  let treeSurface = sceneryGround;
  if (treeAt === COLONY_TREE) {
    const retail = sceneryCity.buildings.find(b => b.id === 'osm:way:1414724129');
    const roof = retail?.parts?.find(p => p.id === 'podium' && pointInRing(...COLONY_TREE, p.rings[0]));
    // Same floor and mapped part height used by World.buildingSteps for this roof deck.
    const floor = retail && roof
      ? retail.floorY ?? foundation(buildingFootprintForFoundation(retail), sceneryGround, grid.manifest.stepM / 2)
      : null;
    const roofY = floor !== null && roof ? floor + roof.h : null;
    treeSurface = () => roofY;
  }
  const plaza = treeAt ? plazaTree(scenery.group, treeSurface, options.quality === 'low', treeAt) : null;
  yield 'houses';
  for (const landmark of landmarks) { landmark.group.userData.perf = 'buildings'; scenery.group.add(landmark.group); }
  yield 'landmarks attached';
  // Far-board buildings (low): each landmark's far box, taken before batching empties its group.
  const farBoxes: FarBox[] = [];
  if (farBoard && options.quality === 'low') {
    let t1 = performance.now(), slowest = 0;
    for (const [i, landmark] of landmarks.entries()) {
      if (!boxedFromAfar(landmark.group.name)) continue;
      farBoxes.push(...boxesFromObject(landmark.group, scenery.group));
      if (i % 2 === 1) { slowest = Math.max(slowest, performance.now() - t1); yield 'landmark far boxes'; t1 = performance.now(); }
    }
    if (import.meta.env.DEV) console.info('City far-board landmark boxes', JSON.stringify({ landmarks: landmarks.length, slowestStepMs: Math.round(Math.max(slowest, performance.now() - t1)) }));
  }
  // The placeholder bake reads each landmark here, before batching (no-op on the site).
  for (const landmark of landmarks) landmarkTapped(landmark.group, scenery.group);
  // Static landmark parts that draw alike share one draw per 500 m cell (materials/landmark-batch.ts).
  const batches = !landmarkBatchOff && options.batchLandmarks !== false && landmarks.length ? yield* buildLandmarkBatches(landmarks, scenery.group, { name: 'Landmark batches', lod: LANDMARK_LOD[options.quality === 'low' ? 'low' : 'high'] }) : null;
  if (batches) {
    scenery.group.add(batches.group);
    if (import.meta.env.DEV) console.info('City landmark batches', JSON.stringify(batches.stats));
    if (import.meta.env.DEV) void batches.farReady.then(() => console.info('City landmark far versions', JSON.stringify({ ms: batches.stats.lodMs, maxStepMs: batches.stats.lodMaxStepMs, dropped: batches.stats.lodDropped })));
  }
  yield 'landmark batches';
  const carved: GroundYield[] = [];
  /** Whether a point lies in a carved footprint (a graded cut), padded by a box's reach. */
  const inCarved = (x: number, z: number) => carved.some(y => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [px, pz] of y.ring) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); minZ = Math.min(minZ, pz); maxZ = Math.max(maxZ, pz); }
    return x > minX - 60 && x < maxX + 60 && z > minZ - 60 && z < maxZ + 60;
  });
  /** Drop far boxes that stand clear of the ground (footbridges, skybridges, canopies): from that
   * far they don't read, and a stand-in should never float. In place. */
  const grounded = (list: FarBox[]) => {
    let k = 0;
    for (const b of list) {
      if (__ATLANTIC_DECK__ && atlantic && atlantic.at(b.cx, b.cz) !== null) {
        b.carried = true;
        list[k++] = b;
        continue;
      }
      let lo = Infinity, hi = -Infinity;
      const at = (x: number, z: number) => { const y = bare(x, z); if (y !== null) { lo = Math.min(lo, y); hi = Math.max(hi, y); } };
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) at(b.cx + su * b.hx * b.ux - sv * b.hz * b.uz, b.cz + su * b.hx * b.uz + sv * b.hz * b.ux);
      if (b.ring) for (let i = 0; i < b.ring.length; i += 2) at(b.ring[i], b.ring[i + 1]);
      if (hi > -Infinity && b.y0 - hi > 3) continue;
      // Down to the lowest drawn ground under it (a cut or a slope), so it never stands proud.
      if (lo < b.y0) b.y0 = lo;
      list[k++] = b;
    }
    list.length = k;
  };
  // One mesh of boxes stands in for every building of the area from afar (city/far-board.ts):
  // generic blocks, far houses and landmarks. It replaces them all beyond FAR_BUILDINGS_M.
  let farMesh: { day: THREE.Mesh; night: THREE.Mesh | null } | null = null, farOn = false, farNight = false;
  // The far boxes draw with the generic buildings' material (city/far-board.ts styledBoxMesh).
  const buildingMesh = scenery.group.children.find((o): o is THREE.Mesh => o.userData.building && (o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh);
  if (__ATLANTIC_DECK__ && atlantic && options.quality === 'low' && buildingMesh) cullRowMesh(buildingMesh);
  const buildingMaterial = buildingMesh?.material as THREE.Material | undefined;
  const garden = buildingMaterial
    ? gardenLights(scenery.group, scenery.trees, buildingMaterial, options.quality === 'low', city.bounds, sceneryGround) : null;
  const farHidden: THREE.Object3D[] = [];
  // deferFarBoxes (downtown, built before the page is ready): nothing of the far form is built
  // here. The boxes collect, and buildFar fits and meshes them afterwards, in slices.
  let farPending = false, farVersion = 0;
  // White as the far form: no coloured boxes are fitted or meshed. The area hides its near
  // buildings behind the white City gives it (setFarForm); downtown, which the placeholder file
  // doesn't cover, fits its boxes after ready for City to build its white from (buildFarBoxes).
  // Fixed at build for areas; downtown (deferred) decides at buildFarBoxes, once City knows the
  // placeholder file arrived.
  let white = isWhiteFar() && !options.deferFarBoxes;
  let farForm: FarForm | null = null;
  if (farBoard && options.quality === 'low') {
    // Landmark groups and their cell batches are flagged as buildings too; they stay unless boxed.
    const keptLandmarks = new Set<THREE.Object3D>([...landmarks.map(l => l.group).filter(g => !boxedFromAfar(g.name)), ...(batches && !FAR_LANDMARKS ? [batches.group] : [])]);
    farHidden.push(...scenery.group.children.filter(o => (o.userData.building || o.userData.roofClutter) && !keptLandmarks.has(o)), houses.group,
      ...landmarks.map(l => l.group).filter(g => boxedFromAfar(g.name)), ...(batches && FAR_LANDMARKS ? [batches.group] : []));
    // Only the styled mesh can be added late: it draws with a material City has already clipped.
    farPending = !!options.deferFarBoxes && !!buildingMaterial;
    if (!farPending && !white) {
      yield* scenery.fitFarBoxesSteps();
      // Houses: their per-house boxes from house-lod.ts (the plan's oriented rect, eave height,
      // wall colour and a roof-coloured top), shared with studio-tree-lab's far-far form.
      farBoxes.push(...scenery.farBoxes, ...houses.boxes);
      grounded(farBoxes);
      const t0 = performance.now();
      farMesh = farBoxMesh(farBoxes, inCarved, buildingMaterial);
      if (import.meta.env.DEV) console.info('City far-board mesh', JSON.stringify({ boxes: farBoxes.length, tris: (farMesh.day.geometry.index?.count ?? 0) / 3, ms: Math.round(performance.now() - t0) }));
      scenery.group.add(farMesh.day, ...(farMesh.night ? [farMesh.night] : []));
      yield 'far-board buildings';
    }
  }
  /** Add buildings to the far form: their boxes join the mesh, and their roots hide with it. */
  const addFarBuildings = (boxes: readonly FarBox[], roots: readonly THREE.Object3D[]) => {
    if (farPending) { farBoxes.push(...boxes); farHidden.push(...roots); farVersion++; return; }
    // White: the roots hide behind the white like the rest (their masses are in the bake).
    if (white) { farHidden.push(...roots); if (farOn && !farMesh) for (const o of roots) o.visible = false; return; }
    if (!farMesh) return;
    farBoxes.push(...boxes);
    grounded(farBoxes);
    farHidden.push(...roots);
    const next = farBoxMesh(farBoxes, inCarved, buildingMaterial);
    farMesh.day.parent?.add(next.day, ...(next.night ? [next.night] : []));
    for (const m of [farMesh.day, farMesh.night]) { if (!m) continue; m.removeFromParent(); m.geometry.dispose(); }
    // City clips scenery materials to the board once, on load; the new meshes take the old planes.
    for (const [a, b] of [[farMesh.day, next.day], [farMesh.night, next.night]] as const) {
      if (!a || !b || a.material === b.material) continue;
      const from = a.material as THREE.Material, to = b.material as THREE.Material;
      to.clippingPlanes = from.clippingPlanes; to.clipShadows = from.clipShadows;
    }
    farMesh = next;
    showFar(farOn);
  };
  /** After a carve: re-ground the far boxes on the cut terrain (grounded() lowers each to the lowest
   * drawn ground under it), so none floats over a cut, then rebuild the far mesh. */
  const lowerFarBoxes = () => { if (farPending) farVersion++; else if (farMesh) addFarBuildings([], []); };
  /** Show the boxes (far) or the buildings (near). */
  const showFar = (on: boolean) => {
    farOn = on;
    if (!farMesh) return; // no far form (yet): the buildings stay as they are
    farMesh.day.visible = on && (!farNight || !farMesh.night); if (farMesh.night) farMesh.night.visible = on && farNight;
    for (const o of farHidden) o.visible = !on;
  };
  /** The deferred far form: fit the boxes, ground them on the terrain as it then is and mesh them.
   * A carve or an added building part way through starts the mesh again. */
  function* farSteps() {
    yield* scenery.fitFarBoxesSteps();
    farBoxes.push(...scenery.farBoxes, ...houses.boxes);
    for (;;) {
      const version = farVersion;
      grounded(farBoxes);
      yield 'far grounded';
      const next = yield* styledBoxSteps(farBoxes.slice(), buildingMaterial!);
      if (version === farVersion) return next;
      next.day.geometry.dispose();
    }
  }
  /** White: hide (far) or show (near) the buildings the white stands in for. */
  const hideNear = (on: boolean) => { for (const o of farHidden) o.visible = !on; groundLodChanged = true; };
  /** White, downtown (deferFarBoxes): fit and ground its far boxes after ready, a few ms a frame,
   * for City to build its white masses from. Resolves with none when there are none to fit. */
  let farBoxBuild: Promise<readonly FarBox[]> | null = null;
  const buildFarBoxes = () => farBoxBuild ??= !(farPending && farBuild === null) ? Promise.resolve([]) : new Promise<readonly FarBox[]>(resolve => {
    let got = false;
    white = true;
    void queueVeryFar(function* () {
      yield* scenery.fitFarBoxesSteps();
      farBoxes.push(...scenery.farBoxes, ...houses.boxes);
      grounded(farBoxes);
      return farBoxes.slice();
    }, boxes => { got = true; farPending = false; farBoxes.length = 0; resolve(disposed ? [] : boxes); }, () => !disposed).then(() => { if (!got) resolve([]); });
  });
  let farBuild: Promise<void> | null = null;
  const buildFar = () => farBuild ??= !farPending || farBoxBuild !== null ? Promise.resolve() : queueVeryFar(farSteps, next => {
    if (disposed) { next.day.geometry.dispose(); return; }
    farPending = false;
    farMesh = next;
    scenery.group.add(next.day);
    showFar(false); // update() switches to it at the next frame if the camera is far enough
    groundLodChanged = true;
  }, () => !disposed);
  // Yards by rule around every house (walks, drives, foundation planting).
  if (yardLayer) { yardLayer.group.userData.perf = 'landscape'; scenery.group.add(yardLayer.group); }
  // Piedmont Park's Active Oval: backstops, goals, nets and its west retaining walls (high tier).
  const oval = activeOval(city.bounds, groundAt, options.quality);
  if (oval) { oval.group.userData.perf = 'landscape'; scenery.group.add(oval.group); }
  yield 'active oval';
  // Piedmont Park furniture at mapped points, entrance map kiosks (high tier) and the 10th Street gate.
  const park = piedmontPark(city, groundAt, options.quality);
  if (park) { park.group.userData.perf = 'landscape'; scenery.group.add(park.group); }
  if (winn) { winn.group.userData.perf = 'landscape'; scenery.group.add(winn.group); }
  const piedmontLandscape = piedmont ? yield* piedmont.finish() : null;
  if (piedmontLandscape) {
    piedmontLandscape.mesh.name = 'Piedmont Peachtree plaza';
    piedmontLandscape.mesh.userData.perf = 'landscape';
    scenery.group.add(piedmontLandscape.mesh);
  }
  yield 'parks and batches';
  const species = createTrees(named, options.quality, groundAt);
  if (species) { species.group.userData.perf = 'trees'; scenery.group.add(species.group); }
  // The rolled-out trees' ground heights, read here, where they always were: later carves
  // (lamps, decks) must not move them when registration is deferred (commitTrees).
  const rolloutY = rollout ? new Map(rollout.plan.species.map(sp => [`${sp.x},${sp.z}`, groundAt(sp.x, sp.z)])) : null;
  if (options.lights) {
    // Landmark sites left the generic footprints the lamps avoid. Keep lamps out of them too.
    const sites = city.buildings.filter(site => !sceneryCity.buildings.includes(site)).flatMap(site => site.rings);
    // Indexed: a linear scan over every site ring per lamp candidate was ~40% of a Midtown row's build.
    const onSite = insideAny(sites);
    const reclaimedBed = (x: number,z: number) => {
      if (!options.underpass) return false;
      const [s,t] = options.underpass.local(x,z);
      return Math.abs(t)<=options.underpass.halfWidth+2 && options.underpass.spans.some(
        span => span.finish==='disused-ballast' && s>=span.start && s<=span.end);
    };
    yield* scenery.lightSteps(board, groundAt, (x, z) => inConnectorLanes(x, z) || onSite(x, z) || reclaimedBed(x,z) || (kendeda && kendedaLampBlocked(x, z)),
      { ...options.lights, lowDetail: options.quality === 'low', dimPaths: piedmontLampPaths(city), dimOffset: piedmontLampOffset,
        dimWithin: piedmontRing(city),
        pools: [...(options.lights.pools ?? []), ...landmarks.flatMap(l => (l as { pools?: { at: [number, number]; r: number }[] }).pools ?? [])] });
    yield 'lights';
  }
  if (options.spill && !options.lights) yield* scenery.spillSteps(options.spill, board);
  let fragment: World | undefined;
  if (candidate) {
    const rings = candidate.rings.map(r => clipRing(r, city.bounds)).filter(r => r.length >= 3);
    if (rings.length) {
      // A part whose outer ring clips away is dropped, so a hole never becomes its wall.
      const parts = candidate.parts?.map(part => ({ ...part, rings: part.rings.map(r => clipRing(r, city.bounds)) }))
        .filter(part => part.rings[0].length >= 3).map(part => ({ ...part, rings: part.rings.filter(r => r.length >= 3) }));
      fragment = makeScenery({ ...city, buildings: [{ ...candidate, rings, parts }], roads: [], rail: [] }, [],
        // A deferred board (downtown) builds its white from its own boxes, the fragment's included.
        options.quality, grid.manifest.stepM, groundAt, { finishFor: options.finishFor, fitFarBoxes: !!options.deferFarBoxes });
      fragment.group.name = candidate.id;
      scenery.group.add(fragment.group);
      if (farMesh || farPending || white) addFarBuildings(fragment.farBoxes, [fragment.group]);
    }
  }
  // Drawn by the City-wide rollout batch (trees/rollout-city.ts), not in this row's scenery.
  // Registered by commitTrees, after every yield: a sliced section commits all its patches'
  // trees together when the section mounts. (Deterministic per tree: order does not change them.)
  let rolled: ReturnType<typeof rolloutSpecies> = null;
  let planted: ReturnType<typeof rolloutPlantings> = null;
  let committed = false;
  const commitTrees = () => {
    if (committed) return;
    committed = true;
    rolled = rollout ? rolloutSpecies(rollout.plan, options.quality, (x, z) => rolloutY?.get(`${x},${z}`) ?? null, undefined,
      city.ground?.some(g => g.name === 'Winn Park') ? [WINN.floor] : []) : null;
    // Trees landmarks plant (1180 Peachtree's terrace crape myrtles), drawn by the same batch.
    // A sized planting or the generic default draws in the row's generic trees instead.
    planted = rolloutPlantings(spots.filter(p => !genericSpots.has(crownKey(p.x, p.z))), options.quality);
  };
  if (!options.deferTrees) commitTrees();
  const group = new THREE.Group();
  group.add(board, scenery.group);
  const deck: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  if (deckMaterial) {
    // The board material's shader with the deck's map: no new program.
    const top = new THREE.Mesh(slabTop(slabBounds()), deckMaterial);
    const edges = new THREE.Mesh(slabEdges(bare, city.terrainTransport?.rail ?? [], city.terrainTransport?.roads ?? [], top.geometry), new THREE.MeshLambertMaterial({ vertexColors: true }));
    top.name = 'Gulch deck top';
    edges.name = 'Gulch deck edges';
    top.receiveShadow = edges.receiveShadow = edges.castShadow = true;
    group.add(top, edges);
    deck.push(top, edges);
    // Night light is patched on later (World.buildLights): the deck takes it with the board.
    board.userData.lightTwins = [top];
  }
  return {
    holidayNote(x: number, z: number) {
      if (treeAt && plaza?.mounted && Math.hypot(x - treeAt[0], z - treeAt[1]) <= (treeAt === COLONY_TREE ? 250 : 180)) {
        return treeAt === COLONY_TREE ? 'Colony Square Christmas tree' : 'Woodruff Park Christmas tree';
      }
      if (x >= minX - 75 && x <= maxX + 75 && z >= minZ - 75 && z <= maxZ + 75 && festive.nearLights(x, z)) {
        return 'Christmas lights on nearby homes';
      }
      return null;
    },
    /** Build a deferred far form (deferFarBoxes), spread over frames. Resolves once it can show,
     * or at once when there is nothing to build. */
    buildFar,
    /** White as the far form, downtown: its far boxes, fitted after ready (see buildFarBoxes). */
    buildFarBoxes,
    /** White as the far form: City's white for this area, or null (its buildings stay near). */
    setFarForm(form: FarForm | null) {
      // Only where the far form exists at all (Low, not ?perf&farboard=off): elsewhere nothing would hide.
      if (farMesh || !white || !farBoard || options.quality !== 'low') return;
      if (farOn) hideNear(false);
      farOn = false;
      farForm = form;
    },
    /** Low's far-board boxes as they stand (read-only; for checks). */
    get farBoxes() { return farBoxes as readonly FarBox[]; },
    group, board, grid, buildingFragment: fragment?.group, scenery: scenery.group, bounds: grid.manifest.bounds,
    groundPaint: { bounds: roadCity.bounds, roads: roadCity.roads, ground: roadCity.ground },
    /** Register this area's City-wide trees (no-op unless built with deferTrees). */
    commitTrees,
    bottomY: options.bottomY ?? mesh.minY - grid.manifest.stepM, groundAt,
    /** Drawn terrain triangles only, without bridge approaches. */
    terrainAt: bare, terrainTriangles: mesh,
    /** Lower the drawn terrain under hard surfaces placed after the board was built,
     * such as graded rail cuttings (terrain/cutting.ts). Layers already placed keep their heights. */
    carve(yields: readonly GroundYield[]) { if (yields.length) { mesh.carve(yields); carved.push(...yields); lowerFarBoxes(); } },
    /** carve as a build that yields while the ground re-tessellates (sliced section builds). */
    *carveSteps(yields: readonly GroundYield[]) { if (yields.length) { yield* mesh.carveSteps(yields); carved.push(...yields); lowerFarBoxes(); } },
    /**
     * Draw the near ground as it is now while carves rebuild it: for a sliced mount that carves a
     * board already on screen. `release` shows the carved ground, in the frame the things standing
     * on it appear; `revert` undoes those carves. Either ends the hold; later calls do nothing.
     */
    holdGround() {
      if (held) throw Error('This board is already held');
      const hold = held = mesh.hold(), carves = carved.length;
      // Carves lower the far boxes onto the cut (lowerFarBoxes) and may drop ones left standing
      // clear of it; a revert puts the list back as it was.
      const farBefore = farBoxes.map(b => ({ ...b }));
      if (board.geometry === nearGeometry) board.geometry = hold.shown;
      const end = () => {
        if (board.geometry === hold.shown) board.geometry = nearGeometry;
        held = null;
        hold.drop();
        groundLodChanged = true;
      };
      // `keep` (an area that may unmount later) ends the hold like `release` but keeps the snapshot,
      // so the area's unmount can still `revert`. That revert is refused (false) once the board
      // has been carved again since, because restoring the snapshot would undo that carve too.
      let keptAt = -1;
      const restore = () => {
        hold.revert(); carved.length = carves;
        if (farMesh) { farBoxes.length = 0; farBoxes.push(...farBefore); addFarBuildings([], []); }
      };
      return {
        release() { if (held === hold) end(); },
        keep() { if (held === hold) { hold.keep(); keptAt = carved.length; end(); } },
        revert(): boolean {
          if (keptAt >= 0) {
            if (carved.length !== keptAt) return false;
            keptAt = -1;
            restore();
            groundLodChanged = true;
            return true;
          }
          if (held !== hold) return false;
          restore();
          end();
          return true;
        },
      };
    },
    /** Footprints carved after the board was built, for checks that scenery isn't left floating. */
    carved: carved as readonly GroundYield[],
    /** The near ground surface (baked ground: its bake state, and the end of a replay). */
    groundSurface: mesh,
    /**
     * Swap the board between its near and far ground by the camera's distance to the board's
     * box: far beyond FAR_GROUND_M, near again inside 0.9 × that. Allocation-free (it runs every
     * frame); a swap flags the manual shadow map for a redraw (takeGroundLodChange).
     */
    update(_dt: number, camera: THREE.Camera) {
      garden?.update(camera, scenery.night.value);
      const p = camera.position;
      const dx = Math.max(bb.minX - p.x, 0, p.x - bb.maxX), dz = Math.max(bb.minZ - p.z, 0, p.z - bb.maxZ);
      const d = Math.hypot(dx, dz, Math.max(0, p.y - mesh.minY));
      if (farMesh) {
        const want = farOn ? d > 0.9 * FAR_BUILDINGS_M : d > FAR_BUILDINGS_M;
        if (want !== farOn) { showFar(want); groundLodChanged = true; }
      } else if (farForm) {
        const want = farOn ? d > 0.9 * FAR_BUILDINGS_M : d > FAR_BUILDINGS_M;
        if (want !== farOn) {
          farOn = want;
          const form = farForm;
          // Out: the white dissolves in over the buildings, which hide once it covers them. In:
          // the buildings show at once, under the white, which dissolves out.
          if (want) form.toFar(() => { if (farOn && farForm === form) hideNear(true); });
          else { hideNear(false); form.toNear(); }
        }
      }
      if (!farGeometry) return;
      const next = far ? d > 0.9 * FAR_GROUND_M : d > FAR_GROUND_M;
      if (!veryFarOff && !veryFarQueued && d > VERY_FAR_BUILD_M) {
        veryFarQueued = true;
        queueVeryFar(() => mesh.farGeometrySteps(VERY_FAR_ERROR_M, 160, true), g => { if (disposed) g.dispose(); else veryFarGeometry = g; }, () => !disposed);
      }
      // The houses' far-far form switches on the very-far ground's distances, not its build.
      const nextHouses = farHouses ? d > 0.9 * VERY_FAR_M : d > VERY_FAR_M;
      if (nextHouses !== farHouses) { farHouses = nextHouses; houses.setDetail({ farHouses }); groundLodChanged = true; }
      const nextVery = veryFarGeometry !== null && (veryFar ? d > 0.9 * VERY_FAR_M : d > VERY_FAR_M);
      if (next !== far || nextVery !== veryFar) {
        far = next;
        veryFar = nextVery;
        let replaced: THREE.BufferGeometry | null = null;
        if (pendingFar && farGeometry) { replaced = farGeometry; farGeometry = pendingFar; pendingFar = null; }
        board.geometry = veryFar ? veryFarGeometry! : far ? farGeometry : held?.shown ?? nearGeometry;
        if (replaced && replaced !== board.geometry) replaced.dispose();
        groundLodChanged = true;
      }
    },
    /**
     * Add buildings drawn outside this area's scenery (downtown's landmarks live in City's world
     * group) to its far-board form: their far boxes join the mesh, and the roots hide with it.
     */
    addFar(boxes: readonly FarBox[], roots: readonly THREE.Object3D[]) { addFarBuildings(boxes, roots); },
    openJoin(index = 0) { showJoin(board, index, false); },
    /** Undo openJoin: the neighbour on that edge unmounted (streaming), so the edge wall shows again. */
    closeJoin(index = 0) { showJoin(board, index, true); },
    /** Generic-tree level of detail (see World.setDetail). */
    setDetail(d: { farTrees?: boolean; branchShadows?: boolean; houseShadows?: boolean }) { houses.setDetail(d); scenery.setDetail(d); species?.setDetail(d); rolled?.setDetail(d); },
    setSeason(dayOfYear: number) { plaza?.sync(); festive.release(); houses.dropStale(); scenery.setSeason(dayOfYear); species?.setSeason(dayOfYear); rolled?.setSeason(dayOfYear); },
    /** Streaming rings choose a landmark cell's level ('x,z' in 500 m cells); null restores the distance rule. */
    setLandmarkDetail(cell: string, level: 'full' | 'lod' | null) { batches?.setCellDetail(cell, level); },
    setNight(factor: number) {
      if (__ATLANTIC_DECK__) garageLights?.(factor);
      const nightNow = farNight ? factor > FAR_NIGHT_OFF : factor > FAR_NIGHT_ON; if (farNight !== nightNow) { farNight = nightNow; showFar(farOn); } trench?.setNight(factor); lighting?.setNight(factor); scenery.setNight(factor); fragment?.setNight(factor); landmarks.forEach(l => l.setNight(factor)); batches?.sync(); park?.setNight(factor); houses.setNight(factor); },
    setWet(factor: number) {
      trench?.setWet(factor);
      board.material.color.setScalar(1 - 0.3 * factor);
      deckMaterial?.color.setScalar(1 - 0.3 * factor);
      scenery.setWet(factor);
      houses.setWet(factor);
      species?.setWet(factor);
      rolled?.setWet(factor);
    },
    dispose() {
      group.removeFromParent();
      board.material.map?.dispose();
      deckMaterial?.map?.dispose();
      for (const mesh of deck) { mesh.geometry.dispose(); mesh.material.dispose(); }
      board.traverse(obj => {
        if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); obj.material.dispose(); }
      });
      // The traverse disposed whichever ground is attached; release the others.
      disposed = true;
      for (const g of [nearGeometry, farGeometry, veryFarGeometry, pendingFar]) if (g && g !== board.geometry) g.dispose();
      // The traverse may have disposed a held ground; the surface's own buffers went with nearGeometry.
      held?.drop();
      held = null;
      fragment?.group.removeFromParent();
      fragment?.dispose();
      species?.dispose();
      rolled?.dispose();
      planted?.dispose();
      // Also unregisters the yard planting from the ink pass.
      yardLayer?.dispose();
      oval?.dispose();
      park?.dispose();
      winn?.dispose();
      piedmontLandscape?.dispose();
      houses.dispose();
      garden?.dispose();
      scenery.dispose();
      group.clear();
    },
  };
}

// Compatibility with the standalone evidence preview and Control's contours uniform.
export function terrainModel(grid: GroundGrid, city: VData, contours: Contours = { value: 1 }) {
  checkBounds(grid, city);
  return runSync(makeBoard(new GroundSurface(grid, 'high'), city, 'high', contours));
}
export function cityScenery(grid: GroundGrid, city: VData, trees: Tree[]) {
  const mesh = new GroundSurface(grid, 'high');
  try {
    return makeScenery(city, trees, 'high', grid.manifest.stepM, (x, z) => mesh.sampleScene(x, z)).group;
  } finally {
    mesh.geometry.dispose();
  }
}
