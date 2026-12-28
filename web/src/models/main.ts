/** Inspect City's models and their poses against a reference photo. */
import './lab.css';
import { mountLab } from './lab-markup';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { CAR_GAP, CAR_LENGTH, LINE_COLORS, cq400Geometry, cq400Material, type MartaLine } from '../vignette/cq400';
import { gradeShader } from '../vignette/grade';
import { xe60Geometry, xe60Material, xe60DepthMaterial, xe60Pose } from '../vignette/xe60';
import { busGeometry, RAPID_LIVERY, busMaterial } from '../vignette/xcelsior';
import { commuterCoachGeometry } from '../vignette/commuter-coach';
import { FREIGHT_LENGTH, freightGeometry, type FreightUnit } from '../vignette/freight-stock';
import { FreightBatches, freightMaterial } from '../city/freight-batches';
import { COUPLER_GAP, planPassage, type LineProfile } from '../city/freight-consist';
import { NORCROSS_PROFILE } from '../city/brookwood-freight';
import { s70Geometry } from '../vignette/streetcar';
import { roadSemiGeometry, SEMI_LENGTH } from '../vignette/road-semi';
import type { CarPaint } from '../vignette/car-parts';
import { THREE_ROW_SUV, THREE_ROW_SUV_PAINTS, roadThreeRowSuvGeometry } from '../vignette/road-three-row-suv';
import { ELECTRIC_HATCH, ELECTRIC_HATCH_PAINTS, roadElectricHatchGeometry } from '../vignette/road-electric-hatch';
import { HATCHBACK, HATCHBACK_PAINTS, roadHatchbackGeometry } from '../vignette/road-hatchback';
import { MIDSIZE_SEDAN, MIDSIZE_SEDAN_PAINTS, roadMidsizeSedanGeometry } from '../vignette/road-midsize-sedan';
import { MINIVAN, MINIVAN_PAINTS, roadMinivanGeometry } from '../vignette/road-minivan';
import { BOX_TRUCK, BOX_TRUCK_PAINTS, STEP_VAN, STEP_VAN_PAINTS, roadBoxTruckGeometry, roadStepVanGeometry } from '../vignette/road-trucks';
import { WORK_VAN, WORK_VAN_PAINTS, roadWorkVanGeometry } from '../vignette/road-work-van';
import { FULL_SIZE_SUV, FULL_SIZE_SUV_PAINTS, roadFullSizeSuvGeometry } from '../vignette/road-full-size-suv';
import { OFFROAD_SUV, OFFROAD_SUV_PAINTS, roadOffroadSuvGeometry } from '../vignette/road-offroad-suv';
import { ELECTRIC_CROSSHATCH, ELECTRIC_CROSSHATCH_PAINTS, roadElectricCrosshatchGeometry } from '../vignette/road-electric-crosshatch';
import { COMPACT_SUV, COMPACT_SUV_PAINTS, roadCompactSuvGeometry } from '../vignette/road-compact-suv';
import { MIDSIZE_PICKUP, MIDSIZE_PICKUP_PAINTS, roadMidsizePickupGeometry } from '../vignette/road-midsize-pickup';
import { COMPACT_CROSSOVER, COMPACT_CROSSOVER_PAINTS, roadCompactCrossoverGeometry } from '../vignette/road-compact-crossover';
import { roadModelYGeometry } from '../vignette/road-model-y';
import { CROSSOVER_LENGTH, CROSSOVER_PAINTS, roadElectricCrossoverGeometry } from '../vignette/road-electric-crossover';
import { R2_LENGTH, R2_PAINTS, roadR2LikeGeometry } from '../vignette/road-r2-like';
import { TAXI_LENGTH, TAXI_PAINTS, roadRobotaxiGeometry } from '../vignette/road-robotaxi';
import { roadPickupLength, PICKUP_PAINTS, roadF150Geometry, type PickupTrim } from '../vignette/road-f150';
import { VARIANT_FAMILIES, entryFor, familyOf, labOpen, detailOf, resolveModel, shareParams, writeEntryParams, type VariantState } from './variants';
import { LENGTH, vehicleGeometry, vehicleMaterial } from '../vignette/vehicles';
import { stockNames, formation, layout, passengerGeometry, passengerMaterial } from '../vignette/crescent-stock';
import { FoliageMaskPass, inkShader } from '../vignette/ink';
import { figureLooks } from '../city/figure-looks';
import { createFigurePreview } from '../city/street-figures';
import { labTrack } from './track';
import { createPlatformScene, type PlatformKind } from './platform-scene';
import { createTrees, treeDims, treeTriangles, type TreePlacement } from '../trees/render';
import { SIZE_CLASSES, calendarDoy, doyOf, type SizeClass, type Species, type TreeQuality } from '../trees/species';
import { SPECIES as SPECIES_LIST } from '../trees/index';
import { GENERIC_SIZES, SPECIES_BUDGET, createGenericTrees, genericTriangles } from '../trees/generic';
import { C_FAMILY, TIP_CAP, TIP_RANGE_M, VARIANTS, createGinkgoVariant, variantTriangles, type GinkgoVariant } from '../trees/ginkgo-variants';
import { LOOKS } from '../trees/looks-index';
import { createLook, lookTriangles, type Look } from '../trees/looks';
import { LANDSCAPE_KINDS, LANDSCAPE_NOTES, createLandscapeScene, type LandscapeKind } from './landscape-scene';
import { HOUSE_KINDS, HOUSE_NOTES, createHouseScene, type HouseKind } from './house-scene';
import { createLandmarkScene, isLandmark, LANDMARKS, type LandmarkKind } from './landmark-scene';
import { widenedFov } from './view-fov';
import { MATERIAL_KINDS, MATERIAL_NOTES, createMaterialScene, type MaterialKind } from './materials-scene';

// The markup is shared with the in-app Models view (lab-markup.ts); mount it before any lookup.
mountLab();
const el = document.getElementById('stage')!;
const low = new URLSearchParams(location.search).get('q') === 'low';
const renderer = new THREE.WebGLRenderer({ antialias: !low, preserveDrawingBuffer: true });
renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
el.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const bg = new THREE.Color('#e9e5dc');
scene.background = bg;
const hemi = new THREE.HemisphereLight('#eef2f8', '#a08f78', 1.5);
const sun = new THREE.DirectionalLight('#fff3df', 2.6);
sun.position.set(-18, 30, 22);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
sun.shadow.bias = -0.0005; // without these the models shade themselves in fine stripes (shadow acne)
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 120 });
scene.add(hemi, sun);
const floorMaterial = new THREE.MeshLambertMaterial({ color: '#d9d3c6', transparent: true, depthWrite: false });
// Leave depth clear behind the floor so the ink pass only outlines model geometry.
floorMaterial.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec2 floorPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n floorPoint = position.xy;');
  shader.fragmentShader = 'varying vec2 floorPoint;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= 1.0 - smoothstep(26.0, 59.0, length(floorPoint));\n#include <opaque_fragment>');
};
const figureShadow = new THREE.ShadowMaterial({ opacity: .22, depthWrite: false });
const ground = new THREE.Mesh<THREE.CircleGeometry, THREE.Material>(new THREE.CircleGeometry(60, 48), floorMaterial);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
// A short length of track: ballast, sleepers, rails (see track.ts).
const track = labTrack();
const longTrack = labTrack(240);
scene.add(longTrack);
track.traverse((o) => ((o as THREE.Mesh).receiveShadow = true));
scene.add(track);

const night = { value: 0 };
const role = { value: 1 };
let line: MartaLine = 'gold';
const models = {
  cq400: 'Stadler CQ400',
  xe60: 'New Flyer XE60 articulated electric',
  semi589: 'Long-hood sleeper tractor · 53 ft dry van',
  modelYPremium: 'Electric crossover (2026 Premium study)',
  modelYLike: 'Electric crossover (Model Y-like)',
  compactSuv: 'Compact SUV (CR-V-like)',
  compactCrossover: 'Compact crossover (RAV4-like)',
  midsizePickup: 'Midsize pickup (Tacoma-like)',
  threeRowSuv: 'Three-row SUV (Telluride-like)',
  electricHatch: 'Small electric hatch (R3-like, as revealed)',
  hatchback: 'Hatchback (Civic-like)',
  midsizeSedan: 'Midsize sedan (Camry-like)',
  minivan: 'Minivan (Odyssey-like)',
  workVan: 'Work van (Transit-like)',
  boxTruck: '16 ft box truck',
  stepVan: 'Parcel step van',
  fullSizeSuv: 'Full-size SUV (Tahoe-like)',
  offroadSuv: 'Off-road SUV (Wrangler-like)',
  electricCrosshatch: 'Electric crossover hatch (IONIQ 5-like)',
  r2Like: 'Electric SUV (R2-like)',
  robotaxi: 'Electric crossover robotaxi',
  f150: '2027 F-150 pickup',
  xn40Rapid: 'New Flyer XN40 · Rapid A-Line',
  xpressCoach: 'Highway commuter coach · Xpress-like',
  xn40: 'New Flyer Xcelsior XN40',
  s70: 'Siemens S70 streetcar',
  freightGrainHopper: 'Three-bay covered grain hopper',
  freightTank: 'General-service tank car, DOT-117 family',
  freightCoalLoaded: 'Aluminum coal hopper · loaded',
  freightCoalEmpty: 'Aluminum coal hopper · empty',
  freightAutorack: 'Enclosed bi-level autorack',
  freightCenterbeamLumber: '73-foot centerbeam · lumber',
  freightCenterbeamEmpty: '73-foot centerbeam · empty',
  freightGondolaScrap: '52-foot mill gondola · scrap',
  freightGondolaEmpty: '52-foot mill gondola · empty',
  freightIntermodal: 'Intermodal train · 20 cars',
  freightWellA: '53-foot double-stack well car',
  freightWellB: '53-foot well car · blue over grey',
  freightWellC: '53-foot well car · single stack',
  freightBoxcar: '50-foot boxcar',
  freightBoxcarFaded: '50-foot boxcar · faded',
  freightBoxcarBlue: '50-foot boxcar · blue',
  cm44ac: 'GE/Wabtec CM44AC, CSX-like',
  cm44acNs: 'GE AC44-type, NS-like',
  es44acNs: 'GE ES44AC, NS-like',
  es44ah: 'GE ES44AH, CSX-like',
  sd70ace: 'EMD SD70ACe, NS-like',
  gp382: 'EMD GP38-2, CSX-like',
  ...stockNames, crescent: 'Full Crescent consist',
  walker: 'Walker',
  cyclist: 'Cyclist and bicycle',
  generic: 'Generic leaf-clump tree',
  ginkgo: 'Ginkgo',
  ...Object.fromEntries(LOOKS.map(l => [l.species.id, l.species.name])) as Record<string, string>,
  lineup: 'All species',
  ...LANDSCAPE_KINDS,
  ...HOUSE_KINDS,
  ...Object.fromEntries(Object.entries(LANDMARKS).map(([id, { name }]) => [id, name])) as Record<LandmarkKind, string>,
  ...MATERIAL_KINDS,
  // Picker entries for model families that are not themselves one of the ids above (models/variants.ts).
  ...Object.fromEntries(VARIANT_FAMILIES.map(f => [f.id, f.label])) as Record<string, string>,
} as const;
// Species in the lab's Trees section; 'generic' is City's current tree, the baseline.
const SPECIES: Partial<Record<string, Species>> = Object.fromEntries(SPECIES_LIST.map(s => [s.id, s]));
const SPECIES_NOTES: Record<string, string> = {
  generic: 'City’s canopy today: every crown from the canopy height map gets this faceted clump tree, coloured by a random kind. It is the baseline, and its triangles per tree are the budget a species must stay within. ',
  'willow-oak': 'Downtown’s street oak: a straight trunk under a dense oval crown of fine, narrow leaves; yellow-brown to russet late in the fall. ',
  'river-birch': 'An open, multi-stemmed tree with salmon and cream peeling bark and soft yellow fall foliage. ',
  'lacebark-elm': 'A spreading elm with fine drooping sprays, small glossy leaves and mottled tan, cinnamon and olive bark. ',
  'callery-pear': 'A full, low teardrop crown with white spring flowers, glossy green leaves and late burgundy foliage. ',
  'eastern-redbud': 'A small low-branching vase with heart-shaped leaves, rose-pink early spring and soft yellow fall. ',
  'white-oak': 'A broad irregular crown on pale spreading limbs, rounded-lobed blue-green leaves, wine-red to russet fall colour, and a few brown leaves held into winter. ',
  'water-oak': 'The yard and woods oak: a short trunk splitting into big ascending leaders under a wider, more open crown of small spatulate leaves; a yellow week in late fall, and some leaves held into winter. ',
  'loblolly-pine': 'The tall pine of Atlanta’s yards and woods: a long clear red-brown trunk under a high, open, irregular crown, its needles in tufts at the tips of bare twigs. Evergreen; the inner needles brown and drop in fall. ',
  'tulip-poplar': 'The city’s tallest tree: a straight column of trunk under a narrow oval crown of big square-tipped leaves, golden yellow early in the fall and bare by mid-November. ',
  'red-maple': 'A rounded, ascending crown on a smooth grey trunk: a red haze of flowers in the bare crown in late winter, and scarlet to orange early in the fall. ',
  sweetgum: 'A straight leader under a crown of glossy star leaves, pyramidal when young and oval later; late in the fall it turns purple, red, orange and yellow at once. ',
  'southern-magnolia': 'A dense, dark, glossy evergreen pyramid branched to the ground, with big creamy-white flowers in May and June. ',
  'crape-myrtle': 'A small multi-stem vase of smooth, mottled, peeling bark, in flower all summer (pink, red, white or purple) and yellow to red in the fall. ',
  'japanese-maple': 'The colour accent of Ansley and Midtown yards and traffic islands: a low, wide, layered umbrella on several leaning trunks, deep red-purple in summer and scarlet to crimson late in the fall (one colourway per tree). ',
  'american-elm': 'The classic street vase: a short trunk forking into erect limbs that arch out into a wide, fountain-like crown, soft yellow in the fall (Atlanta streets plant its look-alikes, lacebark elm and zelkova). ',
  'flowering-dogwood': 'The yard-edge understorey tree: low and wide in horizontal layers, white bracts on bare twigs in early April, red-maroon in the fall. ',
  lineup: 'Every species at mature size in one season, so the board’s palette reads together. The rendering buttons pick the same option for every species that has it. ',
  ginkgo: 'A gangly single leader when young; the oldest fork low into near-upright stems under a broad crown. Leaf tufts on spur shoots, butter-yellow in November and a drop of a few days to a gold carpet. ',
};
/** Lab cab paint for the semi: the red from City's traffic paint list. */
const SEMI_LAB_PAINT = '#a3322b';
const freightModels = {
  cm44ac: 'locomotive', cm44acNs: 'locomotiveNs', es44acNs: 'es44acNs',
  es44ah: 'es44ah', sd70ace: 'sd70ace', gp382: 'gp382', freightBoxcar: 'boxcar', freightBoxcarFaded: 'boxcarFaded', freightBoxcarBlue: 'boxcarBlue', freightGrainHopper: 'grainHopper', freightTank: 'tank', freightCoalLoaded: 'coalLoaded', freightCoalEmpty: 'coalEmpty', freightAutorack: 'autorack', freightCenterbeamLumber: 'centerbeamLumber', freightCenterbeamEmpty: 'centerbeamEmpty', freightGondolaScrap: 'gondolaScrap', freightGondolaEmpty: 'gondolaEmpty', freightWellA: 'wellA', freightWellB: 'wellB', freightWellC: 'wellC',
} as const satisfies Record<string, FreightUnit>;
function isFreightModel(id: string): id is keyof typeof freightModels {
  return Object.hasOwn(freightModels, id);
}
type Model = keyof typeof models;
const embedded = !!el.closest('#lab-root');
const modelParams = new URLSearchParams(location.search);
const requested = (embedded && modelParams.get('model')) || modelParams.get('v');
const aliases: Record<string, Model> = { bus: 'xn40', freight: 'cm44ac', train: 'cq400', streetcar: 's70' };
const initial = entryFor(requested && Object.hasOwn(aliases, requested) && !Object.hasOwn(models, requested) ? aliases[requested]
  : requested && Object.hasOwn(models, requested) ? requested : 'cq400', modelParams);
/** The picker entry; for a model family it differs from `model`, which is what build() draws. */
let entry: string = initial.entry;
let variantState: VariantState = initial.state;
let wellLoad: [string | null, string | null] | undefined;
let model: Model = (() => { const r = resolveModel(entry, variantState); wellLoad = r.well; return r.model as Model; })();
// A former per-state id (?v=freightCoalEmpty) opens its family; rewrite the link to the entry and its state.
if (familyOf(entry)) {
  const url = new URL(location.href);
  writeEntryParams(url, embedded ? 'model' : 'v', entry, variantState);
  if (embedded) url.searchParams.delete('v');
  history.replaceState(history.state, '', url);
}
function isPassengerUnit(id: Model): id is keyof typeof stockNames {
  return Object.hasOwn(stockNames, id);
}
let cars: THREE.Mesh[] = [];
/** Scale references drawn beside a model; camera fitting ignores them. They share the model's material. */
let props: THREE.Mesh[] = [];
let figure: ReturnType<typeof createFigurePreview> | undefined;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const phase = document.querySelector<HTMLInputElement>('#phase')!;
const lookByModel = { walker: 0, cyclist: 0 };
const nextLook = document.querySelector<HTMLButtonElement>('#next-look')!;
nextLook.addEventListener('click', () => {
  if (model !== 'walker' && model !== 'cyclist') return;
  lookByModel[model] = (lookByModel[model] + 1) % figureLooks.length;
  figure?.setLook(lookByModel[model]);
});
let cycle = 0;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
function setPlaying(next: boolean) {
  playing = next;
  play.textContent = playing ? 'Pause' : 'Play';
}
setPlaying(playing);
play.addEventListener('click', () => setPlaying(!playing));
phase.addEventListener('input', () => {
  setPlaying(false);
  cycle = phase.valueAsNumber / 100;
  figure?.setPhase(cycle);
});
const platformParam = new URLSearchParams(location.search).get('platform');
let platformKind: PlatformKind | null = platformParam === 'island' || platformParam === 'side' ? platformParam : null;
let station: ReturnType<typeof createPlatformScene> | undefined;
/** The intermodal strip's batches, which `build()` tears down like `cars`. */
let strip: { group: THREE.Group; dispose(): void } | undefined;
const STRIP_CARS = 20;

/**
 * A 20-car NS-like intermodal consist on straight track, built exactly as City builds it: the seeded
 * planner (forced to its intermodal recipe) and FreightBatches. `&slot=` picks the passage; by
 * default the first slot with at least 20 cars, so the same strip comes back on every load.
 */
function buildIntermodalStrip() {
  const profile: LineProfile = { ...NORCROSS_PROFILE, recipes: { manifest: 0, intermodal: 1, unit: 0 } };
  const lineId = 'ns:norcross:main2';
  let slot = Number(labParams.get('slot'));
  if (!labParams.has('slot') || !Number.isFinite(slot)) for (slot = 0; planPassage(profile, slot, lineId).cars < STRIP_CARS; slot++);
  const units = planPassage(profile, slot, lineId).units.filter((u) => !u.power).slice(0, STRIP_CARS);
  const batches = new FreightBatches(treeQuality === 'low');
  const material = freightMaterial([]);
  const total = units.reduce((sum, u) => sum + FREIGHT_LENGTH[u.kind] + COUPLER_GAP, -COUPLER_GAP);
  let front = total / 2;
  batches.begin();
  for (const unit of units) {
    const length = FREIGHT_LENGTH[unit.kind];
    const pose = batches.createPose(material);
    pose.position.set(0, .125, front - length / 2);
    if (unit.flip) pose.rotation.y = Math.PI;
    batches.append(unit.kind, pose, unit.load);
    front -= length + COUPLER_GAP;
  }
  const draws = batches.finish();
  scene.add(batches.group);
  strip = { group: batches.group, dispose() { batches.dispose(); material.dispose(); } };
  return { slot, draws, length: total };
}
type LabTrees = { group: THREE.Object3D; setSeason(doy: number): void; dispose(): void; update?(dt: number, camera: THREE.Camera): void; setNight?(n: number): void; draws?: number | (() => number) };
let trees: LabTrees | null = null;
// Captions over each tree in "Compare all", projected every frame so screenshots label themselves.
let compareLabels: { text: string; at: THREE.Vector3 }[] = [];
const labelLayer = document.createElement('div');
labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;font:600 14px system-ui,sans-serif';
document.getElementById('stage')!.append(labelLayer);
// Rendering options per species, and the cost test's tree count. A species with options (the
// ginkgo's A–D and C family, trees/looks-index.ts for the rest) gets 'current', each option and
// its compare rows. The lineup shows every species at once in one option letter.
type Part = { group: THREE.Object3D; setSeason(d: number): void; update?(dt: number, c: THREE.Camera): void; setNight?(n: number): void; dispose(): void; draws?: number | (() => number) };
interface Renderings {
  ids: string[];
  /** The option Sam picked, or the leading candidate: what the lineup's "Default" shows. */
  preferred: string;
  label(id: string): string;
  /** Labelled compare rows: their button label and the options left to right. */
  compares: { id: string; label: string; set: string[] }[];
  create(placements: TreePlacement[], id: string, q: TreeQuality, compare: boolean): Part;
  /** Triangles and notes for the report under the buttons. */
  report(ids: string[], size: SizeClass, q: TreeQuality): string;
}
const GINKGO_RENDERINGS: Renderings = {
  ids: Object.keys(VARIANTS),
  preferred: 'C4',
  label: id => VARIANTS[id as GinkgoVariant],
  compares: [{ id: 'all', label: 'Compare A–D', set: ['A', 'B', 'C', 'D'] }, { id: 'allC', label: 'Compare C family', set: C_FAMILY }],
  create: (p, id, q, compare) => createGinkgoVariant(p, id as GinkgoVariant, q, () => 0, compare ? { nearM: 400 } : undefined)!,
  report: (ids, size, q) => ids.map(v => `${v} ${VARIANTS[v as GinkgoVariant]} ${variantTriangles(v as GinkgoVariant, size, q).total}`).join(', ') + ` triangles per ${size} tree.`
    + (ids.includes('B') ? (q === 'low' ? ' B draws no fans at low detail (it is A).' : ' B swaps to A beyond 60 m.') : '')
    + (ids.includes('C4') ? ` C4 counts fan tips on one tree; at most ${TIP_CAP} trees within ${TIP_RANGE_M} m carry them, none at low detail.` : ''),
};
const lookRenderings = (look: Look): Renderings => ({
  ids: look.options.map(o => o.id),
  preferred: look.preferred ?? look.options[0].id,
  label: id => look.options.find(o => o.id === id)?.label ?? id,
  compares: [
    { id: 'all', label: 'Compare all', set: look.options.filter(o => /^[A-Z]$/.test(o.id)).map(o => o.id) },
    // Variants of a picked option (magnolia gloss A1–A3) get their own row beside it.
    ...look.options.some(o => /^A\d$/.test(o.id)) ? [{ id: 'allA', label: 'Compare A variants', set: look.options.filter(o => /^A\d?$/.test(o.id)).map(o => o.id) }] : [],
  ],
  create: (p, id, q) => createLook(p, look, id, q, () => 0)!,
  report: (ids, size, q) => ids.map(id => {
    const o = look.options.find(x => x.id === id)!, t = lookTriangles(look, o, size, q);
    return `${o.id} ${o.label}: ${t.total} triangles per ${size} tree (${t.skeleton} limbs, ${t.foliage} leaves, ${t.carpet} carpet). ${o.note}`;
  }).join(' '),
});
const RENDERINGS: Record<string, Renderings> = { ginkgo: GINKGO_RENDERINGS, ...Object.fromEntries(LOOKS.map(l => [l.species.id, lookRenderings(l)])) };
let rendering = new URLSearchParams(location.search).get('variant') ?? LOOKS.find(l => l.species.id === model)?.preferred ?? 'current';
let treeCount = Number(new URLSearchParams(location.search).get('n')) || 1;
let scaleFigure: ReturnType<typeof createFigurePreview> | undefined;
// Trees follow the City clock's date: ?t= as in City, otherwise today in Atlanta.
const labParams = new URLSearchParams(location.search);
const clockParam = labParams.get('t');
const clockDate = clockParam && !Number.isNaN(Date.parse(clockParam)) ? new Date(clockParam) : new Date();
const clockDoy = calendarDoy(clockDate);
let seasonDoy = clockDoy;
const sizeParam = labParams.get('size');
let treeSize: SizeClass | 'all' = sizeParam === 'all' || SIZE_CLASSES.includes(sizeParam as SizeClass) ? sizeParam as SizeClass | 'all' : 'all';
const opened = detailOf(labParams, low);
let treeQuality: TreeQuality = opened.low ? 'low' : 'high';
/** `&form=city` with Low shows a road car's smaller form, made for City traffic. */
let cityForm = opened.cityForm;
const platformReport = document.getElementById('platform-report')!;
const treeReport = document.getElementById('tree-report')!;
const seasonReport = document.getElementById('season-report')!;
const SEASONS = [['Clock date', clockDoy], ['Spring', doyOf(4, 10)], ['Summer', doyOf(7, 1)], ['Fall', doyOf(11, 8)], ['Late fall', doyOf(11, 30)], ['Winter', doyOf(1, 15)]] as const;
/** Trees in a row from smallest to largest, or one class at the origin, plus a person for scale. */
function buildTrees() {
  const sizes = treeSize === 'all' ? SIZE_CLASSES : [treeSize];
  const species = SPECIES[model];
  const spreads = sizes.map(size => species ? species.sizes[size].spreadM : GENERIC_SIZES[size].crownM * 2);
  const heights = sizes.map(size => species ? species.sizes[size].heightM : GENERIC_SIZES[size].heightM);
  const xs: number[] = [];
  let x = 0;
  sizes.forEach((_, i) => { x += (i ? spreads[i - 1] / 2 : 0) + spreads[i] / 2 + (i ? 3 : 0); xs.push(x); });
  const mid = (xs[0] - spreads[0] / 2 + xs[xs.length - 1] + spreads[spreads.length - 1] / 2) / 2;
  let row = sizes.map((size, i) => ({ size, x: xs[i] - mid, z: 0 }));
  // Cost test: a grid of N trees cycling through the shown classes.
  if (treeCount > 1) {
    const pitch = Math.max(...spreads) * 1.15;
    const cols = Math.ceil(Math.sqrt(treeCount));
    row = Array.from({ length: treeCount }, (_, i) => ({ size: sizes[i % sizes.length], x: (i % cols - (cols - 1) / 2) * pitch, z: (Math.floor(i / cols) - (cols - 1) / 2) * pitch }));
  }
  const reg = RENDERINGS[model];
  const compare = reg?.compares.find(c => c.id === rendering);
  const combine = (parts: Part[]): LabTrees => {
    const group = new THREE.Group();
    parts.forEach(p => group.add(p.group));
    return {
      group,
      setSeason: d => parts.forEach(p => p.setSeason(d)),
      update: (dt, cam) => parts.forEach(p => p.update?.(dt, cam)),
      setNight: n => parts.forEach(p => p.setNight?.(n)),
      dispose: () => { parts.forEach(p => p.dispose()); group.removeFromParent(); },
      draws: () => parts.reduce((n, p) => n + (typeof p.draws === 'function' ? p.draws() : p.draws ?? 0), 0),
    };
  };
  if (model === 'lineup') {
    // Every species at mature size, left to right in mix-weight order, each in the chosen option.
    const all: Species[] = [...LOOKS.map(l => l.species), SPECIES.ginkgo!];
    const gaps = all.map(sp => sp.sizes.mature.spreadM);
    let x = 0;
    const xs = gaps.map((g, i) => (x += i ? gaps[i - 1] / 2 + 3 + g / 2 : 0));
    const mid = (xs[0] - gaps[0] / 2 + xs[xs.length - 1] + gaps[gaps.length - 1] / 2) / 2;
    // 'default' is each species' preferred option; a letter applies wherever a species has it.
    const pick = (sp: Species) => rendering === 'default' ? RENDERINGS[sp.id]?.preferred : rendering;
    const uses = (sp: Species) => rendering !== 'current' && !!RENDERINGS[sp.id]?.ids.includes(pick(sp) ?? '');
    const parts = all.map((sp, i) => {
      const p: TreePlacement = { species: sp, size: 'mature', x: xs[i] - mid, z: 0, seed: 11, heightM: sp.sizes.mature.heightM, spreadM: sp.sizes.mature.spreadM };
      return uses(sp) ? RENDERINGS[sp.id].create([p], pick(sp)!, treeQuality, true) : createTrees([p], treeQuality, () => 0)!;
    });
    trees = combine(parts);
    row = all.map((_, i) => ({ size: 'mature' as SizeClass, x: xs[i] - mid, z: 0 }));
    compareLabels = all.map((sp, i) => ({ text: `${sp.name} · ${uses(sp) ? pick(sp) : 'current'}`, at: new THREE.Vector3(row[i].x, sp.sizes.mature.heightM * 1.04, 0) }));
    spreads.splice(0, spreads.length, ...gaps);
    heights.splice(0, heights.length, ...all.map(sp => sp.sizes.mature.heightM));
  } else if (reg && compare) {
    // Compare rows: options left to right at one class (mature when "All sizes" is chosen).
    const set = compare.set;
    const mid0 = (set.length - 1) / 2;
    const size: SizeClass = treeSize === 'all' ? 'mature' : treeSize;
    const spread = species!.sizes[size].spreadM;
    const gap = Math.max(spread + 3, size === 'sapling' ? 5 : 9);
    trees = combine(set.map((v, i) => reg.create([{ species: species!, size, x: (i - mid0) * gap, z: 0, seed: 11, heightM: species!.sizes[size].heightM, spreadM: spread }], v, treeQuality, true)));
    row = set.map((_, i) => ({ size, x: (i - mid0) * gap, z: 0 }));
    compareLabels = set.map((v, i) => ({ text: set.length > 4 ? v : `${v} · ${reg.label(v)}`, at: new THREE.Vector3(row[i].x, species!.sizes[size].heightM * 1.04, 0) }));
    spreads.splice(0, spreads.length, ...row.map(() => gap - 3));
    heights.splice(0, heights.length, ...row.map(() => species!.sizes[size].heightM));
  } else if (reg && reg.ids.includes(rendering)) {
    const placements: TreePlacement[] = row.map((r, i) => ({ species: species!, size: r.size, x: r.x, z: r.z, seed: 11 + i * 7,
      heightM: species!.sizes[r.size].heightM, spreadM: species!.sizes[r.size].spreadM }));
    trees = combine([reg.create(placements, rendering, treeQuality, false)]);
  } else if (species) {
    const placements: TreePlacement[] = row.map((r, i) => ({ species, size: r.size, x: r.x, z: r.z, seed: 11 + i * 7,
      heightM: species.sizes[r.size].heightM, spreadM: species.sizes[r.size].spreadM }));
    trees = createTrees(placements, treeQuality, () => 0);
  } else trees = createGenericTrees(row, treeQuality);
  scene.add(trees!.group);
  trees!.setNight?.(night.value);
  // A walker beside the smallest tree, facing the camera.
  scaleFigure = createFigurePreview('walker', 0);
  scaleFigure.group.position.set(row[0].x - spreads[0] / 2 - 1.5, 0, 2);
  scaleFigure.group.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  scene.add(scaleFigure.group);
  const personM = new THREE.Box3().setFromObject(scaleFigure.group).getSize(new THREE.Vector3()).y;

  ground.material = floorMaterial;
  for (const id of ['lines', 'roles', 'platforms', 'motion']) document.getElementById(id)!.hidden = true;
  nextLook.hidden = true;
  track.visible = longTrack.visible = false;
  const width = row[row.length - 1].x + spreads[spreads.length - 1] / 2 - (row[0].x - spreads[0] / 2) + 4;
  const tall = Math.max(...heights);
  ground.scale.setScalar(Math.max(1, width / 90));
  const extent = Math.max(width, tall) * 0.7;
  sun.position.set(-18, 30, 22).multiplyScalar(Math.max(1, extent / 20));
  sun.shadow.camera.far = extent * 6;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent });
  sun.shadow.camera.updateProjectionMatrix();
  const d = Math.max(width * 1.1, tall * 2.2) + 8;
  const cy = tall * 0.45;
  presets = {
    Front: { pos: [0, cy, d], target: [0, cy, 0], fov: 30 },
    '¾ front': { pos: [-d * 0.6, cy + d * 0.2, d * 0.8], target: [0, cy, 0], fov: 30 },
    Side: { pos: [-d, cy, 0.01], target: [0, cy, 0], fov: 30 },
    Rear: { pos: [0, cy, -d], target: [0, cy, 0], fov: 30 },
    Top: { pos: [0.01, d * 1.2, 0], target: [0, 0, 0], fov: 34 },
    // Standing 1.6 m up, close enough that the tallest tree fills the frame, as in a reference photo.
    'Eye level': { pos: [0, 1.6, Math.max(tall * 0.95, Math.max(...spreads) * 1.25)], target: [0, tall * 0.48, 0], fov: 58 },
  };
  camera.far = Math.max(400, d * 4);
  camera.updateProjectionMatrix();

  const variantReport = document.getElementById('variant-report')!;
  if (model === 'lineup') {
    variantReport.textContent = `Left to right roughly by City mix weight, all mature. None of these options is in City yet. ${rendering === 'current' ? 'Current: each species’ framework clump model.' : rendering === 'default' ? 'Default: Sam’s pick where he has made one (ginkgo C4), otherwise each species’ leading option A.' : `Option ${rendering} where a species has it, otherwise its current model.`}`;
  } else if (reg) {
    const size: SizeClass = treeSize === 'all' ? 'mature' : treeSize;
    variantReport.textContent = rendering === 'current'
      ? `Current: the framework clump model${model === 'ginkgo' ? ' City draws today' : ''}, ${treeTriangles(species!, size, treeQuality).total} triangles per ${size} tree.`
      : (compare ? 'Left to right: ' : '') + reg.report(compare ? compare.set : [rendering], size, treeQuality);
  }
  const per = (q: TreeQuality) => model === 'lineup' ? 'see each species' : species
    ? sizes.map(size => `${size} ${treeTriangles(species, size, q).total}`).join(', ')
    : `${genericTriangles(q).total} per tree at every size`;
  const budget = genericTriangles(treeQuality);
  const drawsOf = (trees as LabTrees | null)?.draws;
  const draws = typeof drawsOf === 'function' ? drawsOf() : drawsOf ?? budget.draws;
  treeReport.textContent = `${treeQuality === 'high' ? 'High' : 'Low'} detail. Triangles per tree: ${per(treeQuality)}`
    + ` (budget ${SPECIES_BUDGET[treeQuality]}). ${draws} instanced draws. Person ${personM.toFixed(2)} m.`;
  const dims = species ? sizes.map(size => {
    const dd = treeDims({ species, size, x: 0, z: 0, seed: 0, heightM: species.sizes[size].heightM, spreadM: species.sizes[size].spreadM });
    return `${size}: ${dd.heightM} m tall, ${dd.spreadM} m spread, ${Math.round(dd.calliperM * 100)} cm trunk`;
  }).join('; ') : '';
  document.getElementById('title')!.textContent = models[model];
  document.title = models[model] + ' · Model Lab · Sim Atlanta';
  const blurb = document.getElementById('blurb')!;
  blurb.replaceChildren(SPECIES_NOTES[model] + (dims ? dims + '. ' : ''));
  const link = document.createElement('a');
  link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/tree-species.md';
  link.textContent = 'Species notes and sources';
  blurb.append(link);
  showSeason();
}
function showSeason() {
  if (isLandscape(model)) buildLandscape();
  trees?.setSeason(seasonDoy);
  const label = new Date(Date.UTC(2026, 0, seasonDoy)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const species = SPECIES[model];
  seasonReport.textContent = `${label}${species ? ': ' + species.foliage(seasonDoy, 0).label : ''}. Clock date from ?t= as in City.`;
}
const isLandscape = (id: string): id is LandscapeKind => Object.hasOwn(LANDSCAPE_KINDS, id);
let landscape: ReturnType<typeof createLandscapeScene> | null = null;
const landscapeReport = document.createElement('p');
landscapeReport.className = 'platform-report';
/** A primitive (or the whole garden) on a sloped test plot, with draw and triangle counts for both tiers. */
function buildLandscape() {
  landscape?.dispose();
  landscape?.group.removeFromParent();
  landscape = createLandscapeScene(model as LandscapeKind, seasonDoy, treeQuality);
  landscape.group.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  scene.add(landscape.group);
  landscapeReport.textContent = `${landscape.draws} draw call${landscape.draws === 1 ? '' : 's'} (one for primitives, one for ground covers, when present). Triangles: high ${landscape.triangles.high.toLocaleString()}, `
    + `low ${landscape.triangles.low.toLocaleString()}. Showing ${treeQuality} detail.`;
  landscapeReport.hidden = false;
}
const isHouse = (id: string): id is HouseKind => Object.hasOwn(HOUSE_KINDS, id);
let houseScene: ReturnType<typeof createHouseScene> | null = null;
/** Houses drawn exactly as City draws them, with triangle and draw counts for the tier shown. */
function buildHouses() {
  houseScene = createHouseScene(model as HouseKind, treeQuality);
  scene.add(houseScene.group);
  houseScene.setNight(night.value);
  landscapeReport.textContent = `${houseScene.houses} houses, ${houseScene.draws} draw calls, `
    + `${Math.round(houseScene.triangles).toLocaleString()} triangles (${Math.round(houseScene.triangles / houseScene.houses)} per house). Showing ${treeQuality} detail.`;
  landscapeReport.hidden = false;
}
const isMaterial = (id: string): id is MaterialKind => Object.hasOwn(MATERIAL_KINDS, id);
let materialScene: ReturnType<typeof createMaterialScene> | null = null;
let landmarkScene: ReturnType<typeof createLandmarkScene> | null = null;
/** Every library material at both tiers; the lab's Night button gives the night look. */
function buildMaterials() {
  materialScene = createMaterialScene();
  scene.add(materialScene.group);
  landscapeReport.textContent = `${materialScene.swatches} materials x 2 tiers, ${materialScene.draws} draw calls plus ${materialScene.draws} shadow passes (one program per tier), `
    + `${Math.round(materialScene.triangles).toLocaleString()} triangles, 0 texture bytes.`;
  landscapeReport.hidden = false;
}
const jointSlider = document.querySelector<HTMLInputElement>('#joint-angle')!;
const jointAngle = { value: 0 };
let trailer: THREE.Mesh | undefined;
function setJoint() {
  const pose = xe60Pose(THREE.MathUtils.degToRad(Number(jointSlider.value)));
  jointAngle.value = pose.angle;
  if (trailer) trailer.rotation.y = pose.rear.yaw;
  document.getElementById('joint-value')!.textContent = jointSlider.value + '°';
}
jointSlider.oninput = setJoint;
document.getElementById('joint-reset')!.onclick = () => { jointSlider.value = '0'; setJoint(); };
/** A road car packed in white, painted by its instance colour as City traffic does. High and Low share the lab's Detail control. */
/** The shaped road cars: how each is built, its paints, what it is and its study. */
const ROAD_CARS = {
  compactSuv: { build: roadCompactSuvGeometry, paints: COMPACT_SUV_PAINTS, doc: 'road-compact-suv.md',
    text: `A ${COMPACT_SUV.length.toFixed(2)} m compact SUV in the shape of a 2026 CR-V EX-L.` },
  midsizePickup: { build: roadMidsizePickupGeometry, paints: MIDSIZE_PICKUP_PAINTS, doc: 'road-midsize-pickup.md',
    text: `A ${MIDSIZE_PICKUP.length.toFixed(2)} m midsize pickup in the shape of a 2026 Tacoma SR5 Double Cab.` },
  compactCrossover: { build: roadCompactCrossoverGeometry, paints: COMPACT_CROSSOVER_PAINTS, doc: 'road-compact-crossover.md',
    text: `A ${COMPACT_CROSSOVER.length.toFixed(2)} m compact crossover in the shape of a 2026 RAV4 XLE Premium.` },
  threeRowSuv: { build: roadThreeRowSuvGeometry, paints: THREE_ROW_SUV_PAINTS, doc: 'road-three-row-suv.md',
    text: `A ${THREE_ROW_SUV.length.toFixed(2)} m three-row SUV in the shape of a 2027 Telluride S.` },
  electricHatch: { build: roadElectricHatchGeometry, paints: ELECTRIC_HATCH_PAINTS, doc: 'road-electric-hatch.md',
    text: `A ${ELECTRIC_HATCH.length.toFixed(2)} m electric hatchback in the shape of the Rivian R3 as revealed in 2024. It is not on sale, and only its wheelbase is confirmed.` },
  hatchback: { build: roadHatchbackGeometry, paints: HATCHBACK_PAINTS, doc: 'road-hatchback.md',
    text: `A ${HATCHBACK.length.toFixed(2)} m hatchback in the shape of a 2026 Civic Hatchback Sport.` },
  midsizeSedan: { build: roadMidsizeSedanGeometry, paints: MIDSIZE_SEDAN_PAINTS, doc: 'road-midsize-sedan.md',
    text: `A ${MIDSIZE_SEDAN.length.toFixed(2)} m midsize sedan in the shape of a 2026 Camry LE.` },
  minivan: { build: roadMinivanGeometry, paints: MINIVAN_PAINTS, doc: 'road-minivan.md',
    text: `A ${MINIVAN.length.toFixed(2)} m minivan in the shape of a 2026 Odyssey EX-L.` },
  fullSizeSuv: { build: roadFullSizeSuvGeometry, paints: FULL_SIZE_SUV_PAINTS, doc: 'road-full-size-suv.md',
    text: `A ${FULL_SIZE_SUV.length.toFixed(2)} m full-size SUV in the shape of a 2026 Tahoe LT.` },
  offroadSuv: { build: roadOffroadSuvGeometry, paints: OFFROAD_SUV_PAINTS, doc: 'road-offroad-suv.md',
    text: `A ${OFFROAD_SUV.length.toFixed(2)} m four-door off-roader in the shape of a 2026 Wrangler Sport S.` },
  electricCrosshatch: { build: roadElectricCrosshatchGeometry, paints: ELECTRIC_CROSSHATCH_PAINTS, doc: 'road-electric-crosshatch.md',
    text: `A ${ELECTRIC_CROSSHATCH.length.toFixed(2)} m electric crossover hatch in the shape of a 2026 IONIQ 5 SEL.` },
};
function roadCar(geometry: THREE.BufferGeometry, paints: Record<string, CarPaint>, text: string, doc: string) {
  document.getElementById('tier')!.hidden = false;
  const car = new THREE.InstancedMesh(geometry, vehicleMaterial(night), 1);
  car.setMatrixAt(0, new THREE.Matrix4());
  car.setColorAt(0, new THREE.Color((paints[variantState.paint] ?? Object.values(paints)[0]).hex));
  car.castShadow = car.receiveShadow = true;
  cars = [car];
  scene.add(car);
  const blurb = document.getElementById('blurb')!;
  blurb.textContent = text;
  const link = document.createElement('a');
  link.href = `https://github.com/samsolomon/sim-atlanta/blob/main/docs/${doc}`;
  link.textContent = 'Dimensions and reference photos';
  blurb.append(link);
}
function build() {
  trailer = undefined;
  strip?.dispose();
  strip = undefined;
  document.getElementById('articulation')!.hidden = model !== 'xe60';
  houseScene?.dispose();
  houseScene = null;
  materialScene?.dispose();
  materialScene = null;
  landmarkScene?.dispose();
  landmarkScene = null;
  landscape?.dispose();
  landscape?.group.removeFromParent();
  landscape = null;
  landscapeReport.hidden = true;
  station?.dispose();
  station = undefined;
  platformReport.hidden = true;
  const retiredMaterials = new Set<THREE.Material>();
  for (const c of cars) {
    c.customDepthMaterial?.dispose();
    scene.remove(c);
    if (c instanceof THREE.InstancedMesh) c.dispose();
    c.geometry.dispose();
    const materials = Array.isArray(c.material) ? c.material : [c.material];
    for (const material of materials) retiredMaterials.add(material);
  }
  retiredMaterials.forEach(material => material.dispose());
  cars = [];
  for (const p of props) { scene.remove(p); p.geometry.dispose(); }
  props = [];
  figure?.dispose();
  figure = undefined;
  trees?.dispose();
  trees = null;
  compareLabels = [];
  scaleFigure?.dispose();
  scaleFigure = undefined;
  ground.visible = true;
  const isTree = model === 'generic' || model === 'lineup' || Object.hasOwn(SPECIES, model);
  eyeLevel.hidden = !isTree;
  for (const id of ['tree-size', 'season', 'tier']) document.getElementById(id)!.hidden = !isTree && !(isLandscape(model) && id !== 'tree-size');
  for (const b of document.getElementById('tier')!.querySelectorAll('button')) b.hidden = isMaterial(model);
  document.querySelector('#tier legend')!.textContent = isMaterial(model) ? 'Swatches' : 'Detail';
  // The lineup is one tree per species; the cost test's counts don't apply.
  document.getElementById('count')!.hidden = !isTree || model === 'lineup';
  document.getElementById('rendering')!.hidden = !RENDERINGS[model] && model !== 'lineup';
  if (isLandmark(model)) {
    for (const id of ['lines', 'roles', 'platforms', 'motion']) document.getElementById(id)!.hidden = true;
    document.getElementById('tier')!.hidden = false;
    nextLook.hidden = true;
    track.visible = longTrack.visible = false;
    ground.material = floorMaterial;
    ground.scale.setScalar(4.3);
    if (model === 'armour-shop') sun.position.set(240, 172, 110);
    else sun.position.set(-170, 280, 205);
    sun.shadow.normalBias = .16;
    Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, far: 730 });
    sun.shadow.camera.updateProjectionMatrix();
    const item = LANDMARKS[model];
    document.getElementById('title')!.textContent = item.name;
    document.title = item.name + ' · Model Lab · Sim Atlanta';
    document.getElementById('blurb')!.textContent = item.description;
    landmarkScene = createLandmarkScene(model, treeQuality === 'low');
    const wide = 'wide' in item && item.wide;
    ground.visible = !wide; // wide sites bring their own sloping stage
    if (model === 'armour-shop' || wide) {
      const bounds = new THREE.Box3().setFromObject(landmarkScene.group);
      const sphere = bounds.getBoundingSphere(new THREE.Sphere());
      const padding = 25;
      const presetFar = Math.max(...Object.values(LANDMARKS[model as LandmarkKind].views).map(({ pos }) =>
        sphere.center.distanceTo(new THREE.Vector3(...pos)) + sphere.radius + padding));
      // The in-app view fits the camera to the stage and raises far itself; a tier rebuild must not lower it.
      camera.far = embedded ? Math.max(camera.far, presetFar) : presetFar;
      camera.updateProjectionMatrix();

      // Move the directional light back along the same ray and fit in its own view space.
      sun.position.setLength(sphere.radius + sphere.center.length() + 2 * padding);
      const shadow = sun.shadow.camera;
      shadow.position.copy(sun.position);
      shadow.lookAt(sun.target.position);
      shadow.updateMatrixWorld(true);
      const litBounds = bounds.applyMatrix4(shadow.matrixWorldInverse).expandByScalar(padding);
      Object.assign(shadow, {
        left: litBounds.min.x, right: litBounds.max.x, bottom: litBounds.min.y, top: litBounds.max.y,
        far: -litBounds.min.z,
      });
      shadow.updateProjectionMatrix();
    }
    landmarkScene.setNight(night.value);
    scene.add(landmarkScene.group);
    landscapeReport.textContent = `${landmarkScene.triangles.toLocaleString()} triangles, ${landmarkScene.draws} draws before shadows.`;
    landscapeReport.hidden = false;
    return;
  }
  if (isHouse(model) || isMaterial(model)) {
    for (const id of ['lines', 'roles', 'platforms', 'motion', 'tree-size', 'season']) document.getElementById(id)!.hidden = true;
    // Swatches show both tiers at once, so their tier buttons are hidden above; the report still shows.
    document.getElementById('tier')!.hidden = false;
    nextLook.hidden = true;
    track.visible = longTrack.visible = false;
    ground.material = floorMaterial;
    ground.scale.setScalar(1.2);
    sun.position.set(-18, 30, 22).multiplyScalar(1.5);
    sun.shadow.normalBias = .05;
    Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 160 });
    sun.shadow.camera.updateProjectionMatrix();
    document.getElementById('title')!.textContent = models[model];
    document.title = models[model] + ' · Model Lab · Sim Atlanta';
    if (isMaterial(model)) {
      document.getElementById('blurb')!.textContent = MATERIAL_NOTES[model] + 'Patterns are illustrative stylisation, tuned against photographs.';
      buildMaterials();
      return;
    }
    document.getElementById('blurb')!.textContent = HOUSE_NOTES[model] + 'Style, siding, colour and storeys are illustrative; in City OSM tags win where present.';
    buildHouses();
    return;
  }
  if (isLandscape(model)) {
    for (const id of ['lines', 'roles', 'platforms', 'motion']) document.getElementById(id)!.hidden = true;
    nextLook.hidden = true;
    track.visible = longTrack.visible = false;
    // The test plot brings its own sloped ground; the lab's flat floor would show through it.
    ground.visible = false;
    sun.position.set(-18, 30, 22);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 120 });
    sun.shadow.normalBias = .05;
    sun.shadow.camera.updateProjectionMatrix();
    document.getElementById('title')!.textContent = models[model];
    document.title = models[model] + ' · Model Lab · Sim Atlanta';
    document.getElementById('blurb')!.textContent = LANDSCAPE_NOTES[model] + 'Planting and seasonal colour are illustrative; the season buttons change the flowers.';
    showSeason();
    return;
  }
  if (isTree) {
    buildTrees();
    return;
  }
  const person = model === 'walker' || model === 'cyclist';
  ground.material = person ? figureShadow : floorMaterial;
  const extent = person ? 6 : model === 'crescent' ? 128 : 40;
  sun.position.set(-18,30,22).multiplyScalar(model === 'crescent' ? 4 : 1);
  sun.shadow.camera.far = model === 'crescent' ? 380 : 120;
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = person ? .015 : .05;
  const passenger = model === 'crescent' || Object.hasOwn(stockNames, model);
  track.visible = (model === 'cq400' || isFreightModel(model) || model === 's70' || passenger);
  longTrack.visible = model === 'crescent';
  if (longTrack.visible) track.visible = false;
  ground.scale.setScalar(model === 'crescent' ? 2.25 : 1);
  document.getElementById('lines')!.hidden = model !== 'cq400';
  document.getElementById('roles')!.hidden = model !== 'cq400';
  document.getElementById('platforms')!.hidden = model !== 'cq400';
  document.getElementById('motion')!.hidden = !person;
  nextLook.hidden = !person;
  document.getElementById('title')!.textContent = models[model];
  document.title = models[model] + ' · Model Lab · Sim Atlanta';
  if (model === 'walker' || model === 'cyclist') {
    figure = createFigurePreview(model, lookByModel[model]);
    figure.group.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
    scene.add(figure.group);
    cycle = .125;
    phase.value = String(Math.round(cycle * 100));
    figure.setPhase(cycle);
    document.getElementById('blurb')!.textContent = model === 'walker'
      ? 'An illustrative downtown pedestrian with a swinging stride.'
      : 'An illustrative rider from the Westside Beltline Connector, on a city bicycle.';
    return;
  }
  if (model === 'crescent' || isPassengerUnit(model)) {
    const units = model === 'crescent' ? formation : [model];
    cars = layout(units).map(({unit, offset}, i) => {
      const mesh = new THREE.Mesh(passengerGeometry(unit, i === 0, i === units.length - 1), passengerMaterial(night));
      mesh.position.set(0,.125,offset);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    });
    const blurb = document.getElementById('blurb')!;
    blurb.textContent = model === 'crescent'
      ? 'Illustrative formation · two locomotives, three coaches, café, diner, sleeper and baggage-dorm. '
      : model === 'airoCoach'
        ? 'Siemens Airo corridor coach in Amtrak’s east-coast scheme. Airo does not run on the Crescent; this is a look study for future corridor service. '
        : 'Illustrative Crescent equipment. ';
    const link = document.createElement('a');
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/crescent-stock.md';
    link.textContent = 'Equipment notes and reference photos';
    blurb.append(link);
    return;
  }
  if (model === 's70') {
    const mesh = new THREE.Mesh(s70Geometry(), passengerMaterial(night));
    mesh.position.y = .125;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    cars = [mesh];
    const blurb = document.getElementById('blurb')!;
    blurb.textContent = 'Atlanta Streetcar car in its royal-blue livery, cab A leading. Three body sections, four double doors a side. ';
    const link = document.createElement('a');
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/atlanta-streetcar.md';
    link.textContent = 'Dimensions and reference photos';
    blurb.append(link);
    return;
  }
  if (model === 'freightIntermodal') {
    track.visible = longTrack.visible = false;
    ground.scale.setScalar(6);
    document.getElementById('tier')!.hidden = false;
    const { slot, draws, length } = buildIntermodalStrip();
    document.getElementById('blurb')!.textContent = `Slot ${slot} of the Norcross District's intermodal recipe, ${STRIP_CARS} wells and ${length.toFixed(0)} m, laid out as City draws them: ${draws} instanced draw${draws === 1 ? '' : 's'}. Containers are generic look-alikes with no marks; illustrative. `;
    return;
  }
  if (isFreightModel(model)) {
    const unit = freightModels[model];
    if (unit === 'grainHopper' || unit === 'tank' || unit.startsWith('well') || unit.startsWith('gondola') || unit.startsWith('centerbeam') || unit === 'autorack' || unit.startsWith('coal')) document.getElementById('tier')!.hidden = false;
    const mesh = new THREE.Mesh(freightGeometry(unit, { leadFront: true, low: treeQuality === 'low', well: wellLoad }), passengerMaterial(night));
    mesh.position.y = .125;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh); cars = [mesh];
    const blurb = document.getElementById('blurb')!;
    blurb.textContent = ({
      cm44ac: 'CSX 7257, seen at Georgia State, is a CM44AC: a GE AC4400CW rebuilt by Wabtec with a new cab. Modelled in CSX-like blue-grey and yellow. ',
      cm44acNs: 'The same GE body in an NS-like scheme, with a black hood and white nose stripes. ',
      freightGrainHopper: 'Illustrative grain car with a continuous trough hatch and three gravity outlets. ',
      freightCoalLoaded: 'Open-top aluminum coal hopper with a heaped load and longitudinal bottom chutes. ',
      freightCoalEmpty: 'The same coal hopper returning empty. ',
      freightAutorack: 'Enclosed autorack on an 89-foot flat: screened sides, an arched roof and end doors. ',
      freightCenterbeamLumber: 'Centerbeam flat with wrapped lumber bundles stacked against both faces of the beam. ',
      freightCenterbeamEmpty: 'The same centerbeam running empty, its truss and end bulkheads in the open. ',
      freightGondolaScrap: 'Open mill gondola with a low, illustrative scrap load. ',
      freightGondolaEmpty: 'The same gondola running empty. ',
      freightTank: 'Illustrative black jacketed tank car with head shields and a protected top-fittings housing. ',
      freightWellA: 'Single-unit well car carrying two 53-foot domestic containers, one above the other. ',
      freightWellB: 'The same well car with a different pair of containers. ',
      freightWellC: 'The same well car with a single container and the upper slot empty. ',
      freightBoxcar: 'Illustrative steel boxcar with a sliding door and two four-wheel trucks. ',
      freightBoxcarFaded: 'The same boxcar sun-bleached, with darker paint over removed markings. ',
      freightBoxcarBlue: 'The same boxcar in a dark blue common on CSX-family cars. ',
      es44acNs: 'GE Evolution-series road locomotive with the long flared radiator, in an NS-like black and white scheme. ',
      es44ah: 'GE Evolution-series road locomotive with the long flared radiator, in a CSX-like blue-grey and yellow scheme. ',
      sd70ace: 'EMD road locomotive with a broad safety cab, brow headlights and six-axle running gear, in an NS-like scheme. ',
      gp382: 'Compact EMD road-switcher with a narrow short hood and four-axle Blomberg trucks, in a CSX-like scheme. ',
    })[model] + 'Lab study; no logos or numbers. ';
    // A well-car load with no former entry (Empty, or a recoloured single) describes itself.
    if (wellLoad) blurb.textContent = (wellLoad[0] ? wellLoad[1] ? 'Single-unit well car carrying two 53-foot domestic containers, one above the other. '
      : 'Single-unit well car carrying one 53-foot domestic container, the upper slot empty. ' : 'Single-unit well car running empty. ') + 'Lab study; no logos or numbers. ';
    const link = document.createElement('a');
    const notes = unit.startsWith('boxcar') || unit.startsWith('well') || unit === 'grainHopper' || unit === 'tank' || unit.startsWith('gondola') || unit.startsWith('centerbeam') || unit === 'autorack' || unit.startsWith('coal') ? 'freight-consists.md' : model.startsWith('cm44ac') ? 'freight-stock.md' : 'freight-variety.md';
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/' + notes;
    link.textContent = 'Dimensions and reference photos'; blurb.append(link);
    return;
  }
  document.getElementById('blurb')!.textContent =
    model === 'cq400'
      ? 'One cab car and one middle car of a four-car MARTA set.'
      : 'MARTA’s 40-foot compressed-natural-gas bus. The roof enclosures hold its fuel tanks. The body and wheelbase follow New Flyer’s published dimensions.';
  if (model === 'xe60') {
    document.getElementById('blurb')!.textContent = 'MARTA bought the 60-foot electric XE60 for the A-Line. Its return to revenue service is unverified.';
    document.getElementById('tier')!.hidden = false;
    const parts = xe60Geometry(treeQuality);
    const material = xe60Material(night, jointAngle);
    const front = new THREE.Mesh(parts.front, material);
    trailer = new THREE.Mesh(parts.rear, material);
    const bellows = new THREE.Mesh(parts.bellows, material);
    bellows.customDepthMaterial = xe60DepthMaterial(jointAngle);
    front.position.z = 7;
    trailer.position.z = bellows.position.z = front.position.z + xe60Pose(0).rear.z;
    cars = [front, trailer, bellows];
    for (const part of cars) { part.castShadow = part.receiveShadow = true; scene.add(part); }
    setJoint();
    return;
  }
  if (model === 'modelYLike' || model === 'modelYPremium') {
    const paint = CROSSOVER_PAINTS[variantState.paint as keyof typeof CROSSOVER_PAINTS] ?? CROSSOVER_PAINTS.silver;
    const crossover = new THREE.Mesh(model === 'modelYPremium' ? roadModelYGeometry(paint) : roadElectricCrossoverGeometry(paint), vehicleMaterial(night));
    crossover.castShadow = true;
    // The mirror's filtered self-shadow reads as a dark stain on the front door.
    crossover.receiveShadow = model !== 'modelYPremium';
    cars = [crossover];
    scene.add(crossover);
    const blurb = document.getElementById('blurb')!;
    blurb.textContent = `A ${CROSSOVER_LENGTH.toFixed(2)} m electric crossover with a glass roof and front and rear light bars. `;
    const link = document.createElement('a');
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/road-electric-crossover.md';
    link.textContent = 'Dimensions and photo comparison';
    blurb.append(link);
    return;
  }
  if (model in ROAD_CARS) {
    const { build: buildCar, paints, text, doc } = ROAD_CARS[model as keyof typeof ROAD_CARS];
    roadCar(buildCar({ near: treeQuality === 'high', lean: cityForm }), paints, `${text} No badges or lettering. `, doc);
    return;
  }
  if (model === 'workVan') {
    roadCar(roadWorkVanGeometry({ near: treeQuality === 'high' }), WORK_VAN_PAINTS,
      `A ${WORK_VAN.length.toFixed(2)} m medium-roof cargo van in the proportions of a 2026 Transit 250. No badges or lettering. `, 'road-work-van.md');
    return;
  }
  if (model === 'boxTruck') {
    roadCar(roadBoxTruckGeometry({ near: treeQuality === 'high' }), BOX_TRUCK_PAINTS,
      `A ${BOX_TRUCK.length.toFixed(1)} m box truck: a 16 ft body on an E-450 class cutaway. No badges or lettering. `, 'road-trucks.md');
    return;
  }
  if (model === 'stepVan') {
    roadCar(roadStepVanGeometry({ near: treeQuality === 'high' }), STEP_VAN_PAINTS,
      `A ${STEP_VAN.length.toFixed(1)} m walk-in parcel van in the proportions of a P1000 body. No badges or lettering. `, 'road-trucks.md');
    return;
  }
  if (model === 'r2Like') {
    const paint = R2_PAINTS[variantState.paint as keyof typeof R2_PAINTS] ?? R2_PAINTS.silver;
    const suv = new THREE.Mesh(roadR2LikeGeometry(paint), vehicleMaterial(night));
    suv.castShadow = suv.receiveShadow = true;
    cars = [suv];
    scene.add(suv);
    const blurb = document.getElementById('blurb')!;
    blurb.textContent = `A ${R2_LENGTH.toFixed(2)} m electric SUV with an upright liftgate and stadium-shaped front lamps. `;
    const link = document.createElement('a');
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/road-r2-like.md';
    link.textContent = 'Dimensions and photo comparison';
    blurb.append(link);
    return;
  }
  if (model === 'robotaxi') {
    const paint = TAXI_PAINTS[variantState.paint as keyof typeof TAXI_PAINTS] ?? TAXI_PAINTS.white;
    document.getElementById('tier')!.hidden = false;
    const taxi = new THREE.Mesh(roadRobotaxiGeometry(paint, { near: treeQuality === 'high' }), vehicleMaterial(night));
    taxi.castShadow = taxi.receiveShadow = true;
    cars = [taxi];
    scene.add(taxi);
    const blurb = document.getElementById('blurb')!;
    blurb.textContent = `A ${TAXI_LENGTH.toFixed(2)} m electric crossover with a roof lidar and corner sensor housings. `;
    const link = document.createElement('a');
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/road-robotaxi.md';
    link.textContent = 'Dimensions and photo comparison';
    blurb.append(link);
    return;
  }
  if (model === 'f150') {
    // High shows the close form (Lab only); Low shows the form City traffic would draw.
    document.getElementById('tier')!.hidden = false;
    const near = treeQuality === 'high';
    const trim = (variantState.trim === 'xl' ? 'xl' : 'xlt') as PickupTrim;
    const paint = PICKUP_PAINTS[variantState.paint] ?? PICKUP_PAINTS.white;
    const material = vehicleMaterial(night);
    const truck = new THREE.Mesh(roadF150Geometry({ near, paint, trim }), material);
    if (near) {
      // Mirrors are the final triangles. Keep them in colour, out of the shadow map.
      truck.onBeforeShadow = () => { truck.geometry.drawRange.count = truck.geometry.userData.shadowCount; };
      truck.onAfterShadow = () => { truck.geometry.drawRange.count = Infinity; };
    }
    const sedan = new THREE.Mesh(vehicleGeometry('sedan'), material);
    sedan.position.z = -roadPickupLength(trim) / 2 - 3 - LENGTH.sedan / 2;
    cars = [truck];
    props = [sedan];
    for (const part of [truck, sedan]) { part.castShadow = part.receiveShadow = true; scene.add(part); }
    const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    const other = roadF150Geometry({ near: !near, trim }), today = vehicleGeometry('pickup');
    landscapeReport.textContent = `${near ? 'Close' : 'Traffic'} form shown. Triangles: close ${triangles(near ? truck.geometry : other).toLocaleString()} (Lab only), `
      + `traffic ${triangles(near ? other : truck.geometry).toLocaleString()} (City High, if adopted), today's generic pickup ${triangles(today).toLocaleString()}.`;
    other.dispose(); today.dispose();
    landscapeReport.hidden = false;
    document.getElementById('blurb')!.textContent = `2027 F-150 ${trim === 'xl' ? 'XL Regular Cab, 8 ft bed' : 'XLT SuperCrew, 5.5 ft bed'} (4×4, ${roadPickupLength(trim).toFixed(3)} m) with a midsize sedan behind for scale. No badges, oval or lettering; traffic is illustrative. `;
    const link = document.createElement('a');
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/road-f150.md';
    link.textContent = 'Dimensions and reference photos';
    document.getElementById('blurb')!.append(link);
    return;
  }
  if (model === 'semi589') {
    // High shows the close form (Lab only); Low shows the form City traffic would draw at every distance.
    document.getElementById('tier')!.hidden = false;
    const near = treeQuality === 'high';
    const material = vehicleMaterial(night);
    const rig = new THREE.Mesh(roadSemiGeometry({ near, paint: SEMI_LAB_PAINT }), material);
    const sedan = new THREE.Mesh(vehicleGeometry('sedan'), material);
    sedan.position.z = -SEMI_LENGTH / 2 - 4 - LENGTH.sedan / 2;
    cars = [rig];
    props = [sedan];
    for (const part of [rig, sedan]) { part.castShadow = part.receiveShadow = true; scene.add(part); }
    const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    const other = roadSemiGeometry({ near: !near });
    landscapeReport.textContent = `${near ? 'Close' : 'Traffic'} form shown. Triangles: close ${triangles(near ? rig.geometry : other).toLocaleString()} (Lab only), `
      + `traffic ${triangles(near ? other : rig.geometry).toLocaleString()} (City High, street-eye included; the rigid semi it replaced was 900). Low draws no semis.`;
    other.dispose();
    landscapeReport.hidden = false;
    document.getElementById('blurb')!.textContent = `A long-hood sleeper tractor in the proportions of a Peterbilt 589 (280 in wheelbase, 72 in sleeper) coupled to a generic 53 ft dry van, ${SEMI_LENGTH.toFixed(1)} m overall, with a midsize sedan behind for scale. No badges, lettering or fleet marks; traffic is illustrative. `;
    const link = document.createElement('a');
    link.href = 'https://github.com/samsolomon/sim-atlanta/blob/main/docs/road-semi.md';
    link.textContent = 'Dimensions and reference photos';
    document.getElementById('blurb')!.append(link);
    return;
  }
  if (model === 'xpressCoach') {
    document.getElementById('tier')!.hidden = false;
    document.getElementById('blurb')!.textContent = 'A 45-foot highway commuter coach like the MCI D4500s that make up most of the Xpress express-lane fleet, in look-alike colours without logos. Lab study; City placement waits on the bus-network plan.';
    const coach = new THREE.Mesh(commuterCoachGeometry(treeQuality === 'low'), busMaterial(night));
    coach.castShadow = coach.receiveShadow = true;
    cars = [coach];
    scene.add(coach);
    return;
  }
  if (model === 'xn40' || model === 'xn40Rapid') {
    if (model === 'xn40Rapid') document.getElementById('blurb')!.textContent = 'The A-Line opened with purple 40-foot XN40 buses powered by compressed natural gas.';
    const bus = new THREE.Mesh(busGeometry(model === 'xn40Rapid' ? RAPID_LIVERY : undefined), busMaterial(night));
    bus.position.z = 0;
    bus.castShadow = bus.receiveShadow = true;
    cars = [bus];
    scene.add(bus);
    return;
  }
  const color = LINE_COLORS[line];
  const cab = new THREE.Mesh(cq400Geometry({ cab: true, u0: 0, u1: 0.25 }, color), cq400Material(color, role, night));
  const mid = new THREE.Mesh(cq400Geometry({ cab: false, u0: 0.25, u1: 0.5 }, color), cq400Material(color, { value: 0 }, night));
  cab.position.z = CAR_LENGTH / 2 + CAR_GAP / 2;
  mid.position.z = -CAR_LENGTH / 2 - CAR_GAP / 2;
  cars = [cab, mid];
  if (platformKind) {
    // Illustrative station: its own two tracks replace the lab track, and the cars stop on T1.
    station = createPlatformScene(platformKind);
    scene.add(station.group);
    track.visible = false;
    for (const c of cars) c.position.x = station.trainX;
    const { gapM, stepM } = station.report;
    platformReport.textContent = `Illustrative ${platformKind === 'island' ? 'island' : 'side platforms'}: `
      + `doors open on the ${station.doorSide}. Gap ${Math.round(gapM * 1000)} mm (limit 76), `
      + `step ${Math.round(stepM * 1000)} mm (limit ±16), ${station.doors.length} door zones marked.`;
    platformReport.hidden = false;
  }
  for (const c of cars) {
    c.castShadow = c.receiveShadow = true;
    scene.add(c);
  }
}

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
let presetNear = 0.1;
/** From far orbits (City distance), a 0.1 m near plane leaves too little depth precision: layered
 * glass and decals z-fight and the ink pass hatches them. Beyond 60 m use a fifth of the orbit
 * distance, capped at City's own 20 m near plane. */
function fitNearPlane() {
  const dist = camera.position.distanceTo(controls.target);
  const near = dist > 60 ? Math.min(20, dist * 0.2) : presetNear;
  if (near !== camera.near) { camera.near = near; camera.updateProjectionMatrix(); }
}
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
/** `near` defaults to the lab's 0.1 m; the swatches' City-distance view uses City's 20 m so the ink matches. */
type ViewPreset = { pos: [number, number, number]; target: [number, number, number]; fov: number; near?: number; minAspect?: number };
/**
 * The 20-well intermodal strip, keyed by the Lab's View buttons: ¾ front (the initial view) is a
 * close run of cars, Front and Rear are each half of the train side-on, Side is the whole train
 * and Top looks down on it.
 */
const STRIP_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [-150, 60, 118], target: [0, 2, 118], fov: 40 },
  '¾ front': { pos: [-55, 22, 150], target: [0, 2.5, 175], fov: 42 },
  'Side': { pos: [-230, 150, 0], target: [0, 2, 0], fov: 50 },
  'Rear': { pos: [-150, 60, -118], target: [0, 2, -118], fov: 40 },
  // Every preset keeps the whole 473 m train inside the Lab's 400 m far plane.
  'Top': { pos: [0.01, 260, 0], target: [0, 0, 0], fov: 60 },
};
const TRAIN_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 2.3, 48], target: [0, 2.0, 22], fov: 18 },
  '¾ front': { pos: [-11, 4.2, 36], target: [0, 2.0, 18], fov: 28 },
  'Side': { pos: [-30, 2.6, 16], target: [0, 2.0, 16], fov: 32 },
  'Rear': { pos: [0, 2.3, -60], target: [0, 2.0, -22], fov: 20 },
  'Top': { pos: [0.01, 60, 2], target: [0, 0, 2], fov: 40 },
};
let activePreset = '';
let manualCamera = false;
let fitFrame = 0;
controls.addEventListener('start', () => { manualCamera = true; cancelAnimationFrame(fitFrame); });

function fitModel(animate: boolean) {
  if (!embedded || !activePreset || manualCamera || el.closest('[hidden]')) return;
  const stage = el.getBoundingClientRect();
  const visibleRect = (selector: string) => {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return rect && rect.width && rect.height ? rect : null;
  };
  const browser = visibleRect('.a2-browser');
  const details = visibleRect('.a2-model-details');
  const card = visibleRect('.a2-model-card');
  const dock = visibleRect('.a2-appbar');
  const phone = innerWidth <= 600;
  const left = !phone && browser ? browser.right : stage.left;
  const right = !phone && details ? details.left : stage.right;
  const top = !browser && card ? card.bottom : stage.top;
  const bottom = Math.min(dock?.top ?? stage.bottom, phone && details ? details.top : stage.bottom,
    phone ? visibleRect('.a2-details-btn')?.top ?? stage.bottom : stage.bottom);
  const width = right - left, height = bottom - top;
  if (width < 44 || height < 44) return;

  const box = new THREE.Box3();
  // The leading cab points along +Z in the lab.
  const lead = cars.map(car => new THREE.Box3().setFromObject(car)).sort((a,b) => b.max.z - a.max.z)[0];
  // Upright, a train or bus shows its near end only. A road vehicle, up to the 8.3 m step van, is short enough to show whole.
  if (lead && lead.max.z - lead.min.z > 9 && width < height && stage.width < stage.height) {
    box.copy(lead);
    if (activePreset === 'Rear') {
      box.copy(cars.map(car => new THREE.Box3().setFromObject(car)).sort((a, b) => a.min.z - b.min.z)[0]);
      box.max.z = box.min.z + .35 * (box.max.z - box.min.z);
    } else {
      box.min.z = box.max.z - .35 * (box.max.z - box.min.z);
    }
  } else {
    for (const part of [...cars, strip?.group, figure?.group, houseScene?.group, landmarkScene?.group, materialScene?.group, landscape?.group, trees?.group])
      if (part) box.expandByObject(part);
  }
  if (box.isEmpty()) return;
  const preset = presets[activePreset];
  const direction = new THREE.Vector3(...preset.pos).sub(new THREE.Vector3(...preset.target)).normalize();
  const stripLength = strip && activePreset === '¾ front' ? box.max.z - box.min.z : 0;
  if (stripLength) {
    // Frame the leading wells at +Z; the following cars recede behind this group.
    box.min.z = Math.max(box.min.z, box.max.z - 4 * (FREIGHT_LENGTH.wellA + COUPLER_GAP));
    direction.set(-0.7, 0.35, 1).normalize();
  }
  const horizontal = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
  const vertical = direction.clone().cross(horizontal);
  const centre = box.getCenter(new THREE.Vector3());
  // Perspective makes the near cab wider than the far end. Fit the projected
  // rectangle and centre its silhouette, instead of centring the 3D box midpoint.
  const pixels = stage.height / (2 * Math.tan(THREE.MathUtils.degToRad(preset.fov / 2)));
  // Keep room to zoom the full strip into the available panel space from the lead-end target.
  if (stripLength) camera.far = Math.max(camera.far, stripLength * (2 + 4 * pixels / width));
  const corners: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const corner = new THREE.Vector3(x, y, z).sub(centre);
    corners.push(new THREE.Vector3(horizontal.dot(corner), vertical.dot(corner), direction.dot(corner)));
  }
  const projected = (distance: number) => {
    const rect = new THREE.Box2();
    for (const p of corners) rect.expandByPoint(new THREE.Vector2(p.x, p.y).multiplyScalar(pixels / (distance - p.z)));
    return rect;
  };
  let near = Math.max(...corners.map(p => p.z)) + camera.near;
  let far = near + pixels * 2 * box.getSize(new THREE.Vector3()).length() / (Math.min(width, height) * .88);
  for (let i = 0; i < 20; i++) {
    const mid = (near + far) / 2;
    const size = projected(mid).getSize(new THREE.Vector2());
    if (size.x > width * .88 || size.y > height * .88) near = mid;
    else far = mid;
  }
  const end = centre.clone().addScaledVector(direction, far);
  camera.far = Math.max(camera.far, far + box.getSize(new THREE.Vector3()).length());
  const offset = projected(far).getCenter(new THREE.Vector2());
  camera.setViewOffset(stage.width, stage.height, (stage.left + stage.right - left - right) / 2 + offset.x,
    (stage.top + stage.bottom - top - bottom) / 2 - offset.y, stage.width, stage.height);
  const start = camera.position.clone(), target = controls.target.clone(), since = performance.now();
  cancelAnimationFrame(fitFrame);
  const step = (now: number) => {
    const t = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.min(1, (now - since) / 300) : 1;
    const f = t * t * (3 - 2 * t);
    controls.target.lerpVectors(target, centre, f);
    camera.position.lerpVectors(start, end, f);
    controls.update();
    fitFrame = t < 1 ? requestAnimationFrame(step) : 0;
  };
  step(since);
}
document.addEventListener('lab-layout', () => fitModel(true));

function viewFov(fov: number) {
  // The standalone sidebar can narrow the stage. Keep the full width in the wide presets, and a whole
  // road car in every one.
  const minAspect = model in ROAD_CARS ? 1.2 : presets[activePreset]?.minAspect;
  return embedded ? fov : widenedFov(fov, minAspect, camera.aspect);
}

function view(name: string) {
  const v = presets[name];
  if (!v) return;
  activePreset = name;
  manualCamera = false;
  if (!embedded) camera.position.set(...v.pos);
  if (!embedded) controls.target.set(...v.target);
  // Keep the presets centred on the train when a station moves it off the lab's centre line.
  const dx = embedded ? 0 : station?.trainX ?? 0;
  camera.position.x += dx;
  controls.target.x += dx;
  camera.fov = viewFov(v.fov);
  presetNear = camera.near = v.near ?? 0.1;
  camera.updateProjectionMatrix();
  controls.update();
  fitModel(true);
  document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === name)));
}

const composer = new EffectComposer(renderer, (() => {
  const t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  t.depthTexture = new THREE.DepthTexture(1, 1);
  return t;
})());
composer.addPass(new RenderPass(scene, camera));
let foliageMask: FoliageMaskPass;
const ink = new ShaderPass(inkShader());
// Foliage mask for inkFoliageMesh leaves: drawn after the scene, read by the ink pass.
foliageMask = new FoliageMaskPass(scene, camera, ink);
composer.insertPass(foliageMask, 1);
composer.addPass(ink);
composer.addPass(new OutputPass());
const grade = new ShaderPass(gradeShader());
composer.addPass(grade);
let inkOn = true;

function resize() {
  const w = el.clientWidth;
  const h = el.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / Math.max(1, h);
  if (!embedded && activePreset && presets[activePreset]) camera.fov = viewFov(presets[activePreset].fov);
  camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio();
  ink.uniforms.uTexel.value.set(1 / (w * pr), 1 / (h * pr));
  ink.uniforms.uWidth.value = pr;
  grade.uniforms.uRes.value.set(w * pr, h * pr);
  fitModel(true);
}
new ResizeObserver(resize).observe(el);
resize();

function setNight(on: boolean) {
  night.value = on ? 1 : 0;
  const armour = model === 'armour-shop';
  const yardFloodlit = on && armour;
  sun.color.set(armour ? '#eef4ff' : '#fff3df');
  hemi.groundColor.set(armour ? '#a2a6a3' : '#a08f78');
  hemi.intensity = on ? (yardFloodlit ? .80 : .50) : 1.5;
  hemi.color.set(on ? (yardFloodlit ? '#879bc1' : '#5d6fa8') : '#eef2f8');
  sun.intensity = on ? (yardFloodlit ? 1.05 : .15) : 2.6;
  bg.set(on ? '#1f2535' : '#e9e5dc');
  floorMaterial.color.set(on ? '#2a3040' : '#d9d3c6');
  trees?.setNight?.(night.value);
  landmarkScene?.setNight(night.value);
}

let lastFrame = 0;
const intervals: number[] = [];
// Cost readout for the Trees section: CPU time to submit a frame, and what the GPU was sent.
const perf = (() => {
  const ms: number[] = [];
  let frames = 0;
  return {
    push(m: number, tri: number, calls: number) {
      ms.push(m); if (ms.length > 60) ms.shift();
      if (++frames % 30 || !trees) return;
      const avg = ms.reduce((a, b) => a + b, 0) / ms.length;
      document.getElementById('perf-report')!.textContent =
        `${treeCount} tree${treeCount > 1 ? 's' : ''}: ${tri.toLocaleString()} triangles and ${calls} draw calls per frame (all passes), ${avg.toFixed(1)} ms CPU to submit, ${(1000 / (intervals.reduce((a, b) => a + b, 0) / Math.max(1, intervals.length))).toFixed(0)} fps (60-frame means).`;
    },
  };
})();
/** One render, also callable from captures when a background tab throttles requestAnimationFrame. */
const draw = (t: number) => {
  if (figure && playing) {
    cycle = (cycle + Math.min(t - lastFrame, 100) / 1000 * figure.cyclesPerSecond) % 1;
    figure.setPhase(cycle);
    phase.value = String(Math.round(cycle * 100));
  }
  const dt = Math.min(t - lastFrame, 100) / 1000;
  intervals.push(t - lastFrame); if (intervals.length > 60) intervals.shift();
  labelLayer.replaceChildren(...compareLabels.map(l => {
    const p = l.at.clone().project(camera);
    const d = document.createElement('div');
    d.textContent = l.text;
    d.style.cssText = `position:absolute;left:${(p.x + 1) / 2 * 100}%;top:${(1 - p.y) / 2 * 100}%;transform:translate(-50%,-100%);background:#000c;color:#fff;padding:3px 8px;border-radius:4px;white-space:nowrap`;
    return d;
  }));
  trees?.update?.(dt, camera);
  lastFrame = t;
  controls.update();
  if (model === 'xpressCoach' || isLandmark(model)) fitNearPlane();
  ink.uniforms.tDepth.value = composer.readBuffer.depthTexture;
  ink.uniforms.uNear.value = camera.near;
  ink.uniforms.uFar.value = camera.far;
  ink.uniforms.uStrength.value = inkOn ? 0.9 : 0;
  grade.uniforms.uTime.value = t / 1000;
  const t0 = performance.now();
  renderer.info.autoReset = false;
  renderer.info.reset();
  composer.render();
  perf.push(performance.now() - t0, renderer.info.render.triangles, renderer.info.render.calls);
};
const frame = (t: number) => {
  // Inside the app the lab sits in a view that hides when Map or City shows: draw nothing then.
  // __lab.render() still draws on demand for captures.
  if (!el.closest('[hidden]')) draw(t);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// ---- UI --------------------------------------------------------------------------------
const mk = (parent: string, label: string, on: () => void, pressed = false) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', () => {
    document.querySelectorAll(`#${parent} button`).forEach((x) => x.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', 'true');
    on();
  });
  document.getElementById(parent)!.appendChild(b);
};
for (const l of Object.keys(LINE_COLORS) as MartaLine[]) mk('lines', l[0].toUpperCase() + l.slice(1), () => ((line = l), build()), l === line);
mk('roles', 'Leading', () => (role.value = 1), true);
mk('roles', 'Tail', () => (role.value = -1));
mk('roles', 'Coupled', () => (role.value = 0));
for (const [kind, label] of [[null, 'None'], ['island', 'Island'], ['side', 'Side platforms']] as const) {
  mk('platforms', label, () => {
    platformKind = kind;
    const url = new URL(location.href);
    if (kind) url.searchParams.set('platform', kind); else url.searchParams.delete('platform');
    history.replaceState(history.state, '', url);
    build();
    view('¾ front');
  }, platformKind === kind);
}
document.getElementById('platforms')!.append(platformReport); // after the buttons
for (const v of Object.keys(TRAIN_VIEWS)) mk('views', v, () => view(v));
// Trees also get an eye-level view, framed like a reference photograph.
mk('views', 'Eye level', () => view('Eye level'));
const eyeLevel = document.querySelector<HTMLButtonElement>('#views button:last-of-type')!;
const BUS_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 1.8, 30], target: [0, 1.6, 6], fov: 13 },
  '¾ front': { pos: [-12, 4.0, 19], target: [0, 1.5, 1.5], fov: 30 },
  'Side': { pos: [-34, 1.7, 0], target: [0, 1.7, 0], fov: 26 },
  'Rear': { pos: [0, 1.8, -30], target: [0, 1.6, -6], fov: 13 },
  'Top': { pos: [0.01, 34, 0], target: [0, 0, 0], fov: 30 },
};
const CROSSOVER_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 1.6, 9], target: [0, .79, 0], fov: 26 },
  '¾ front': { pos: [6.9, 2.5, 6.2], target: [0, .77, 0], fov: 32 },
  'Side': { pos: [11, 1.6, 0], target: [0, .80, 0], fov: 29 },
  'Rear': { pos: [0, 1.65, -9], target: [0, .82, 0], fov: 26 },
  '¾ rear': { pos: [7.7, 2.9, -5.8], target: [0, .80, 0], fov: 32 },
  'Top': { pos: [.01, 11, 0], target: [0, 0, 0], fov: 30 },
};
const R2_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 1.7, 9], target: [0, .84, 0], fov: 26 },
  '¾ front': { pos: [6.8, 2.5, 7.4], target: [0, .84, 0], fov: 32 },
  'Side': { pos: [11, 1.65, 0], target: [0, .84, 0], fov: 29 },
  'Rear': { pos: [0, 1.7, -9], target: [0, .84, 0], fov: 26 },
  '¾ rear': { pos: [-7.7, 3.8, -6.6], target: [0, .84, 0], fov: 32 },
  'Top': { pos: [.01, 11, 0], target: [0, 0, 0], fov: 30 },
};
/** The work van is 6 m long: the car presets, each held wider in a narrow window so the whole body fits. */
const VAN_VIEWS: Record<string, ViewPreset> = Object.fromEntries(Object.entries(R2_VIEWS)
  // Top lies the van's length across the window, so it needs the most.
  .map(([name, view]) => [name, { ...view, minAspect: name === 'Top' ? 1.5 : name === 'Side' ? 1.3 : 1.25 }]));
// From behind, the car preset cuts off the van's roof at any width: aim higher and open it a little.
VAN_VIEWS.Rear = { ...VAN_VIEWS.Rear, target: [0, 1.2, 0], fov: 28 };
/** The trucks are up to 8.3 m long and 3.2 m tall. */
const TRUCK_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 2.6, 15], target: [0, 1.6, 0], fov: 26, minAspect: 1 },
  '¾ front': { pos: [10.5, 4, 11.5], target: [0, 1.5, 0], fov: 32, minAspect: 1 },
  'Side': { pos: [19, 2.6, 0], target: [0, 1.6, 0], fov: 29, minAspect: 1 },
  'Rear': { pos: [0, 2.6, -15], target: [0, 1.6, 0], fov: 26, minAspect: 1 },
  '¾ rear': { pos: [-10.5, 5, -10], target: [0, 1.5, 0], fov: 32, minAspect: 1 },
  'Top': { pos: [.01, 23, 0], target: [0, 0, 0], fov: 30, minAspect: 1 },
};
const TAXI_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 1.65, 9], target: [0, .93, 0], fov: 26 },
  '¾ front': { pos: [6.9, 2.6, 7.5], target: [0, .93, 0], fov: 32 },
  'Side': { pos: [11, 1.3, 0], target: [0, .93, 0], fov: 29 },
  'Rear': { pos: [0, 1.65, -9], target: [0, .93, 0], fov: 26 },
  '¾ rear': { pos: [-7.7, 3.0, -6.6], target: [0, .93, 0], fov: 32 },
  'Top': { pos: [.01, 11, 0], target: [0, 0, 0], fov: 30 },
};
/** The pickup is centred on its 5.9 m footprint; the scale sedan follows 3 m behind. */
const PICKUP_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 1.4, 24], target: [0, 1.1, 2.5], fov: 14 },
  '¾ front': { pos: [-7.5, 2.8, 9], target: [0, 1.0, 0.6], fov: 34 },
  'Side': { pos: [-24, 1.4, -3.2], target: [0, 1.0, -3.2], fov: 30 },
  'Rear': { pos: [7.5, 3.6, -19], target: [0, 1.1, -1.5], fov: 24 },
  'Top': { pos: [0.01, 24, -3], target: [0, 0, -3], fov: 40 },
  'Eye level': { pos: [-4.2, 1.6, 9.5], target: [0, 1.15, 1.5], fov: 46 },
};
/** The rig is centred on its 22.9 m footprint; the scale sedan follows 4 m behind the van. */
const SEMI_VIEWS: Record<string, ViewPreset> = {
  'Front': { pos: [0, 2.0, 46], target: [0, 2.0, 8], fov: 12 },
  '¾ front': { pos: [-12, 4.2, 20], target: [0, 1.9, 5.5], fov: 34 },
  'Side': { pos: [-56, 2.4, -4.5], target: [0, 2.0, -4.5], fov: 25 },
  'Rear': { pos: [6, 3.4, -46], target: [0, 2.0, -12], fov: 15 },
  'Top': { pos: [0.01, 62, -4.5], target: [0, 0, -4.5], fov: 34 },
  'Eye level': { pos: [-6.5, 1.6, 17.5], target: [0, 1.9, 6], fov: 50 },
};
const FIGURE_VIEWS: Record<string, ViewPreset> = {
  Front: { pos: [0, 1.03, 4.5], target: [0, .88, 0], fov: 30 },
  '¾ front': { pos: [-3.3, 1.7, 3.4], target: [0, .87, 0], fov: 30 },
  Side: { pos: [-4.7, 1.05, 0], target: [0, .87, 0], fov: 30 },
  Rear: { pos: [0, 1.14, -4.5], target: [0, .87, 0], fov: 30 },
  Top: { pos: [0, 5.0, .01], target: [0, 0, 0], fov: 32 },
};
let presets: Record<string, ViewPreset>;
const HOUSE_VIEWS: Record<string, ViewPreset> = {
  Front: { pos: [0, 16, 62], target: [0, 3, 0], fov: 40 },
  '¾ front': { pos: [-34, 22, 46], target: [0, 3, 0], fov: 42 },
  Side: { pos: [-60, 12, 0], target: [0, 3, 0], fov: 40 },
  Rear: { pos: [0, 16, -62], target: [0, 3, 0], fov: 40 },
  Top: { pos: [.01, 80, 0], target: [0, 0, 0], fov: 40 },
};
// Swatch rows run back to front; the high-tier block is on the left (x < 0), low on the right.
// The lab's view buttons are fixed names: ¾ front and Side are close-ups of the high and low
// blocks, and Rear is the City's lens (22°) from about 200 m, where detail fades to flat colour.
const MATERIAL_VIEWS: Record<string, ViewPreset> = {
  Front: { pos: [0, 48, 62], target: [0, 2, 0], fov: 42 },
  '¾ front': { pos: [-24, 12, 30], target: [-24, 4, 4], fov: 40 },
  Side: { pos: [24, 12, 30], target: [24, 4, 4], fov: 40 },
  Rear: { pos: [0, 120, 165], target: [0, 3, 0], fov: 22, near: 20 },
  Top: { pos: [.01, 90, 0], target: [0, 0, 0], fov: 40 },
};
const LANDSCAPE_VIEWS: Record<string, ViewPreset> = {
  Front: { pos: [0, 8, 26], target: [0, 1.2, 0], fov: 40 },
  '¾ front': { pos: [-17, 11, 19], target: [0, 1.2, 0], fov: 40 },
  Side: { pos: [-26, 6, 0], target: [0, 1.2, 0], fov: 40 },
  Rear: { pos: [0, 10, -26], target: [0, 1.2, 0], fov: 40 },
  Top: { pos: [.01, 36, 0], target: [0, 0, 0], fov: 40 },
};
const modelSelect = document.querySelector<HTMLSelectElement>('#model-select')!;
function setModel(id: Model) {
  model = id;
  const passengerViews: Record<string, ViewPreset> = {
    Front: { pos: [0,2.7,27], target: [0,2.3,10], fov: 28 },
    Rear: { pos: [0,2.7,-27], target: [0,2.3,-10], fov: 28 },
    Side: { pos: [-38,3,0], target: [0,2,0], fov: 39 },
    Top: { pos: [.01,49,0], target: [0,0,0], fov: 36 },
    '¾ front': { pos: [-19,6.8,18], target: [0,2,0], fov: 38 },
  };
  if (id === 'crescent') {
    for (const preset of Object.values(passengerViews)) {
      const scale = 8.65 / Math.min(1, camera.aspect);
      preset.pos = preset.pos.map(n => n * scale) as ViewPreset['pos'];
      preset.target[2] *= 8.65;
    }
  }
  camera.far = id === 'crescent' ? 1800 : isLandmark(id) ? 900 : 400;
  presets = isLandmark(id) ? LANDMARKS[id].views : id === 'freightIntermodal' ? STRIP_VIEWS : isMaterial(id) ? MATERIAL_VIEWS : isHouse(id) ? HOUSE_VIEWS : isLandscape(id) ? LANDSCAPE_VIEWS : id === 'crescent' || id === 's70' || isFreightModel(id) || isPassengerUnit(id) ? passengerViews : ({ cq400: TRAIN_VIEWS, xn40: BUS_VIEWS, xn40Rapid: BUS_VIEWS, xpressCoach: BUS_VIEWS, xe60: passengerViews, semi589: SEMI_VIEWS, f150: PICKUP_VIEWS, compactSuv: R2_VIEWS, compactCrossover: R2_VIEWS, midsizePickup: R2_VIEWS, threeRowSuv: R2_VIEWS, electricHatch: R2_VIEWS, hatchback: R2_VIEWS, midsizeSedan: R2_VIEWS, minivan: R2_VIEWS, workVan: VAN_VIEWS, boxTruck: TRUCK_VIEWS, stepVan: TRUCK_VIEWS, fullSizeSuv: R2_VIEWS, offroadSuv: R2_VIEWS, electricCrosshatch: R2_VIEWS, r2Like: R2_VIEWS, robotaxi: TAXI_VIEWS, modelYLike: CROSSOVER_VIEWS, modelYPremium: CROSSOVER_VIEWS, walker: FIGURE_VIEWS, cyclist: FIGURE_VIEWS, generic: TRAIN_VIEWS, ginkgo: TRAIN_VIEWS } as Record<string, Record<string, ViewPreset>>)[id];
  modelSelect.value = entry;
  renderingButtons();
  document.querySelectorAll<HTMLButtonElement>('[data-model]').forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset.model === entry)));
  setNight(night.value === 1);
  build();
  variantControls();
  view(id === 'generic' || id === 'lineup' || isMaterial(id) || Object.hasOwn(SPECIES, id) ? 'Front' : '¾ front');
}
/** Open a picker entry: a family opens on its default state, except that choosing the entry already
 * shown (the app's Reset view) keeps its controls. */
function selectModel(id: Model) {
  if (id === entry) applyEntry(entry, variantState);
  else applyEntry(entryFor(id).entry, entryFor(id).state);
}
function applyEntry(next: string, state: VariantState) {
  entry = next;
  variantState = state;
  const url = new URL(location.href);
  writeEntryParams(url, embedded ? 'model' : 'v', entry, variantState);
  if (embedded) url.searchParams.delete('v');
  history.replaceState(history.state, '', url);
  const r = resolveModel(entry, variantState);
  wellLoad = r.well;
  setModel(r.model as Model);
}
/** One fieldset per control of the current family (load, paint, scheme, containers), state in the URL. */
function variantControls() {
  const box = document.getElementById('variant-controls')!;
  box.replaceChildren();
  const family = familyOf(entry);
  if (!family) return;
  for (const control of family.controls) {
    const set = document.createElement('fieldset');
    set.id = `variant-${control.key}`;
    set.append(Object.assign(document.createElement('legend'), { textContent: control.legend }));
    // The well car's containers have nothing to show when it runs empty.
    set.hidden = control.key === 'containers' && variantState.load === 'empty';
    box.append(set);
    for (const option of control.options) mk(set.id, option.label, () => {
      variantState = { ...variantState, [control.key]: option.value };
      const url = new URL(location.href);
      writeEntryParams(url, embedded ? 'model' : 'v', entry, variantState);
      history.replaceState(history.state, '', url);
      const r = resolveModel(entry, variantState);
      wellLoad = r.well;
      // Same model family, same views: rebuild in place and keep the camera.
      model = r.model as Model;
      build();
      variantControls();
    }, variantState[control.key] === option.value);
  }
  // The title names the entry and its state, e.g. "53-foot well car · Empty".
  const title = [family.label, ...family.controls.filter(c => !(c.key === 'containers' && variantState.load === 'empty'))
    .map(c => c.options.find(o => o.value === variantState[c.key])?.label)].filter(Boolean).join(' · ');
  document.getElementById('title')!.textContent = title;
  document.title = title + ' · Model Lab · Sim Atlanta';
}
for (const [group, ids] of [['vehicles', ['cq400', 's70', 'xn40', 'xn40Rapid', 'xpressCoach', 'xe60', 'semi589', 'f150', 'midsizePickup', 'compactSuv', 'compactCrossover', 'threeRowSuv', 'electricHatch', 'hatchback', 'midsizeSedan', 'minivan', 'workVan', 'boxTruck', 'stepVan', 'fullSizeSuv', 'offroadSuv', 'electricCrosshatch', 'modelYLike', 'modelYPremium', 'r2Like', 'robotaxi', ...Object.keys(freightModels) as (keyof typeof freightModels)[], ...Object.keys(stockNames) as (keyof typeof stockNames)[], 'crescent']], ['consists', ['freightIntermodal']], ['people', ['walker', 'cyclist']], ['trees', ['generic', 'ginkgo', ...LOOKS.map(l => l.species.id as Model), 'lineup' as Model]], ['landscape', Object.keys(LANDSCAPE_KINDS) as LandscapeKind[]], ['houses', Object.keys(HOUSE_KINDS) as HouseKind[]], ['landmarks', Object.keys(LANDMARKS)], ['materials', Object.keys(MATERIAL_KINDS) as MaterialKind[]]] as const) {
  const list = document.getElementById(group)!;
  const options = document.createElement('optgroup');
  options.label = list.querySelector('h2')!.textContent!;
  // One entry per physical model: a family's state and paint members fold into its entry.
  for (const id of [...new Set((ids as readonly string[]).map(id => entryFor(id).entry))] as Model[]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.model = id;
    button.textContent = models[id];
    button.addEventListener('click', () => selectModel(id));
    list.append(button);
    options.append(new Option(models[id], id));
  }
  modelSelect.append(options);
}
// Tree controls: size class, season and detail tier.
const setParam = (key: string, value: string | null) => {
  const url = new URL(location.href);
  if (value === null) url.searchParams.delete(key); else url.searchParams.set(key, value);
  history.replaceState(history.state, '', url);
};
for (const size of [...SIZE_CLASSES, 'all'] as const)
  mk('tree-size', size === 'all' ? 'All sizes' : size[0].toUpperCase() + size.slice(1), () => { treeSize = size; setParam('size', size); build(); view('Front'); }, size === treeSize);
document.getElementById('tree-size')!.append(treeReport);
for (const [label, doy] of SEASONS) mk('season', label, () => { seasonDoy = doy; showSeason(); }, label === 'Clock date');
document.getElementById('season')!.append(seasonReport);
/** Rendering buttons for the selected species, from its registry; the lineup offers every option letter. */
function renderingButtons() {
  const box = document.getElementById('rendering')!;
  box.querySelectorAll('button').forEach(b => b.remove());
  const reg = RENDERINGS[model];
  box.querySelector('legend')!.textContent = model === 'lineup' ? 'Rendering, every species' : `${models[model]} rendering`;
  const ids = model === 'lineup' ? [...new Set(Object.values(RENDERINGS).flatMap(r => r.ids))].sort() : reg?.ids ?? [];
  const compares = model === 'lineup' ? [] : reg?.compares ?? [];
  if (rendering !== 'current' && !(model === 'lineup' && rendering === 'default') && !ids.includes(rendering) && !compares.some(c => c.id === rendering)) {
    rendering = 'current';
    setParam('variant', null);
  }
  const buttons: [string, string][] = [['current', 'Current'], ...(model === 'lineup' ? [['default', 'Default']] as [string, string][] : []), ...ids.map(id => [id, model === 'lineup' ? id : `${id} ${reg!.label(id)}`] as [string, string]), ...compares.map(c => [c.id, c.label] as [string, string])];
  // The ginkgo keeps its order: A–D, compare, then the C family and its compare.
  if (model === 'ginkgo') buttons.splice(0, buttons.length, ...(['current', 'A', 'B', 'C', 'D', 'all', 'C1', 'C2', 'C3', 'C4', 'allC'].map(r => [r, r === 'current' ? 'Current' : reg!.compares.find(c => c.id === r)?.label ?? `${r} ${reg!.label(r)}`] as [string, string])));
  for (const [r, label] of buttons) mk('rendering', label, () => { rendering = r; setParam('variant', r); build(); view('Front'); }, r === rendering);
  box.append(document.getElementById('variant-report')!);
}
for (const n of [1, 20, 50, 300])
  mk('count', String(n), () => { treeCount = n; setParam('n', String(n)); build(); view('Front'); }, n === treeCount);
document.getElementById('count')!.append(document.getElementById('perf-report')!);
for (const tier of ['high', 'low'] as const)
  mk('tier', tier === 'high' ? 'High' : 'Low', () => {
    treeQuality = tier;
    setParam('tier', tier);
    // The City form is a Low form: High leaves it, and Low then shows the Lab's own.
    if (tier === 'high') cityForm = false;
    if (!cityForm) setParam('form', null);
    build();
    variantControls(); // build() names the model only; this names its paint too
  }, tier === treeQuality);
document.getElementById('tier')!.append(landscapeReport);
modelSelect.addEventListener('change', () => selectModel(modelSelect.value as Model));
setModel(model);
const nightBtn = document.getElementById('night')!;
if (new URLSearchParams(location.search).get('night') === '1') {
  setNight(true);
  (houseScene as ReturnType<typeof createHouseScene> | null)?.setNight(1);
  nightBtn.setAttribute('aria-pressed', 'true');
}
nightBtn.addEventListener('click', () => {
  const on = nightBtn.getAttribute('aria-pressed') !== 'true';
  nightBtn.setAttribute('aria-pressed', String(on));
  setNight(on);
  houseScene?.setNight(on ? 1 : 0);
  const url = new URL(location.href);
  if (on) url.searchParams.set('night', '1'); else url.searchParams.delete('night');
  history.replaceState(history.state, '', url);
});
const inkBtn = document.getElementById('ink')!;
if (embedded) {
  for (const button of [nightBtn, inkBtn]) {
    button.setAttribute('role', 'switch');
    const sync = () => button.setAttribute('aria-checked', String(button.getAttribute('aria-pressed') === 'true'));
    sync();
    new MutationObserver(sync).observe(button, { attributes: true, attributeFilter: ['aria-pressed'] });
  }
}
inkBtn.addEventListener('click', () => {
  inkOn = !inkOn;
  inkBtn.setAttribute('aria-pressed', String(inkOn));
});
const ref = document.getElementById('ref') as HTMLImageElement;
const file = document.querySelector<HTMLInputElement>('#file')!;
const opacity = document.querySelector<HTMLInputElement>('#opacity')!;
const clearPhoto = document.getElementById('clear-photo')!;
function setPhoto(photo?: File) {
  if (ref.hasAttribute('src')) URL.revokeObjectURL(ref.src);
  if (photo) ref.src = URL.createObjectURL(photo);
  else ref.removeAttribute('src');
  ref.hidden = !photo;
  opacity.disabled = !photo;
  clearPhoto.hidden = !photo;
}
file.addEventListener('change', () => { if (file.files?.[0]) setPhoto(file.files[0]); });
clearPhoto.addEventListener('click', () => { setPhoto(); file.value = ''; });
opacity.addEventListener('input', () => { ref.style.opacity = opacity.value; });
/** Render `frames` frames back to back (ink, grade and shadows on) and report the mean cost; finish() flushes the GPU. */
function bench(frames = 60) {
  const gl = renderer.getContext();
  composer.render(); gl.finish();
  renderer.info.autoReset = false;
  const t0 = performance.now();
  let tri = 0, calls = 0;
  for (let i = 0; i < frames; i++) {
    trees?.update?.(1 / 60, camera);
    renderer.info.reset();
    composer.render();
    tri = renderer.info.render.triangles; calls = renderer.info.render.calls;
  }
  gl.finish();
  return { msPerFrame: (performance.now() - t0) / frames, triangles: tri, calls };
}
/**
 * Foliage overdraw: renders only the leaf meshes (with their alpha test), adding 1 per fragment
 * that survives the test, and reports layers per covered pixel. Depth test is off, so this is
 * the worst case before early-z rejection.
 */
function overdraw() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.FloatType });
  const leaves: THREE.InstancedMesh[] = [];
  scene.traverse(o => { if (o instanceof THREE.InstancedMesh && /foliage|leaves|tips|chips|sleeves/.test(o.name) && o.visible) leaves.push(o); });
  const saved = new Map<THREE.Object3D, THREE.Material | THREE.Material[]>();
  const hidden: THREE.Object3D[] = [];
  scene.traverse(o => { if ((o as THREE.Mesh).isMesh && !leaves.includes(o as THREE.InstancedMesh) && o.visible) { o.visible = false; hidden.push(o); } });
  // Hide every other renderable, lines and points included.
  scene.traverse(o => { if (((o as THREE.Line).isLine || (o as THREE.Points).isPoints) && o.visible) { o.visible = false; hidden.push(o); } });
  for (const l of leaves) {
    const src = l.material as THREE.MeshLambertMaterial;
    saved.set(l, l.material);
    // Exactly 1.0 per fragment that survives the alpha test, whatever the tint or atlas colour.
    const counter = new THREE.MeshBasicMaterial({ map: src.map ?? null, alphaTest: src.alphaTest, side: THREE.DoubleSide,
      transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false });
    counter.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor = vec4(1.0);'); };
    l.material = counter;
  }
  const bgSaved = scene.background;
  scene.background = null;
  renderer.setRenderTarget(rt);
  const clearSaved = renderer.getClearColor(new THREE.Color()), alphaSaved = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  const px = new Float32Array(size.x * size.y * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, size.x, size.y, px);
  renderer.setRenderTarget(null);
  renderer.setClearColor(clearSaved, alphaSaved);
  scene.background = bgSaved;
  for (const [o, mat] of saved) { ((o as THREE.Mesh).material as THREE.Material).dispose(); (o as THREE.Mesh).material = mat; }
  for (const o of hidden) o.visible = true;
  rt.dispose();
  let covered = 0, sum = 0, max = 0;
  for (let i = 0; i < px.length; i += 4) { const n = px[i]; if (n > 0.5) { covered++; sum += n; max = Math.max(max, n); } }
  return { coveredPct: +(100 * covered / (size.x * size.y)).toFixed(1), layersPerCoveredPixel: +(sum / Math.max(1, covered)).toFixed(2), maxLayers: Math.round(max) };
}
/**
 * Crown colour as Sam sees it: renders a frame through ink and grade, reads the canvas, and
 * averages only the pixels where foliage is visible (a mask render: foliage white with its own
 * alpha test and leaf-drop patch, everything else black, depth-tested). Foliage is any mesh
 * named foliage/leaves/tips/chips/sleeves/plumes, or the generic canopy's clump and cone meshes.
 * Luminance is Rec. 709 on the display values (0–1); saturation is HSV.
 */
function crownStats() {
  const gl = renderer.getContext();
  draw(performance.now());
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const shown = new Uint8Array(size.x * size.y * 4);
  gl.readPixels(0, 0, size.x, size.y, gl.RGBA, gl.UNSIGNED_BYTE, shown);
  const isFoliage = (o: THREE.Mesh) => /foliage|leaves|tips|chips|sleeves|plume/.test(o.name)
    // The generic canopy: instanced clumps and cone tiers (lab props are not instanced).
    || ((o as THREE.InstancedMesh).isInstancedMesh && ['OctahedronGeometry', 'DodecahedronGeometry', 'ConeGeometry'].includes(o.geometry.type));
  const saved = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const made: THREE.Material[] = [];
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, toneMapped: false });
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !o.visible) return;
    saved.set(m, m.material);
    if (!isFoliage(m)) { m.material = black; return; }
    const src = m.material as THREE.MeshLambertMaterial;
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff, map: src.map ?? null, alphaTest: src.alphaTest, side: THREE.DoubleSide, toneMapped: false });
    const patch = src.userData?.maskShader as ((sh: THREE.WebGLProgramParametersWithUniforms) => void) | undefined;
    if (patch) { white.onBeforeCompile = sh => patch(sh); white.customProgramCacheKey = () => 'crownStats:' + (src.userData.maskKey ?? 'p'); }
    made.push(white);
    m.material = white;
  });
  const rt = new THREE.WebGLRenderTarget(size.x, size.y);
  const bgSaved = scene.background;
  scene.background = new THREE.Color(0x000000);
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  const mask = new Uint8Array(size.x * size.y * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, size.x, size.y, mask);
  renderer.setRenderTarget(null);
  scene.background = bgSaved;
  for (const [m, mat] of saved) m.material = mat;
  for (const mat of [...made, black]) mat.dispose();
  rt.dispose();
  let n = 0, lum = 0, sat = 0;
  for (let i = 0; i < mask.length; i += 4) {
    // Instance colours and the atlas tint the mask's white; the background is pure black.
    if (mask[i] + mask[i + 1] + mask[i + 2] < 6) continue;
    const r = shown[i] / 255, g = shown[i + 1] / 255, b = shown[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    lum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sat += mx > 0 ? (mx - mn) / mx : 0;
    n++;
  }
  draw(performance.now());
  return { pixels: n, luminance: +(lum / Math.max(1, n)).toFixed(3), saturation: +(sat / Math.max(1, n)).toFixed(3) };
}
Object.assign(window, { __lab: { framed: () => activePreset !== '' && fitFrame === 0, crownStats, overdraw, bench, view, setNight, resize, render: () => draw(performance.now()), role, scene, camera, controls, station: () => station } });

/**
 * The app's handle on an already-loaded Lab (web/src/main.ts): the current entry and control state
 * (for Share), and opening any id, including a former per-state id from City's "See the model".
 */
export const lab = {
  current: () => ({ entry, state: { ...variantState }, share: shareParams(variantState, { low: treeQuality === 'low', cityForm: cityForm && model in ROAD_CARS }) }),
  /** Open a request from the app (models/variants.ts labOpenRequest); the URL is always rewritten. */
  open(request: { id: string; params?: URLSearchParams; preset: boolean }) {
    const { next, url } = labOpen({ entry, state: variantState }, request, location.href, embedded);
    history.replaceState(history.state, '', url);
    // Back and Forward reach a mounted Lab too, so the address decides the detail as well as the model.
    const detail = detailOf(url.searchParams, low), tier = detail.low ? 'low' : 'high';
    const changed = tier !== treeQuality || detail.cityForm !== cityForm;
    treeQuality = tier;
    cityForm = detail.cityForm;
    document.querySelectorAll('#tier button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent?.toLowerCase() === tier)));
    if (next) applyEntry(next.entry, next.state);
    else if (changed) { build(); variantControls(); }
    return !!next;
  },
};
