import { Group, InstancedMesh, Mesh } from 'three';
import { createArmourShop } from './landmarks/armour-shop';
import { BUCKHEAD_GRAND_HEIGHT, createBuckheadGrand } from './landmarks/buckhead-grand';
import { createParamount, PARAMOUNT_HEIGHT } from './landmarks/paramount';
import { createParkAvenue, PARK_AVENUE_HEIGHT } from './landmarks/park-avenue';
import { createRitzResidences, RITZ_HEIGHT } from './landmarks/ritz-residences';
import { createLenoxSquare } from './landmarks/lenox-square';
import { createPhippsPlaza } from './landmarks/phipps-plaza';
import { createBigFish } from './landmarks/big-fish';
import { createBuckheadLibrary } from './landmarks/buckhead-library';
import { createBuckheadTheatre } from './landmarks/buckhead-theatre';
import { createSovereign } from './landmarks/sovereign';
import { createStRegis } from './landmarks/st-regis';
import { createYardsNorthFar, createYardsNorthLab, createYardsSouthFar, createYardsSouthLab } from './landmarks/atlantic-yards';
import { createTechVillage } from './landmarks/tech-village';
import { createTerminus } from './landmarks/terminus';
import { createAtlanticArenaFar, createAtlanticArenaLab } from './landmarks/atlantic-arena';
import { createAtlanticHotelFar, createAtlanticHotelLab } from './landmarks/atlantic-hotel';
import { createAtlanticLoftsFar, createAtlanticLoftsLab } from './landmarks/atlantic-lofts';
import { createYardsGarageFar, createYardsGarageLab } from './landmarks/yards-garage';
import { towerViews } from './landmarks/tower-views';
import { createWaldorf, WALDORF_HEIGHT } from './landmarks/waldorf';

type LandmarkView = { pos: [number, number, number]; target: [number, number, number]; fov: number; minAspect?: number };
interface LandmarkEntry {
  name: string;
  description: string;
  views: Record<string, LandmarkView>;
  /** A site too big for the default lab light: fit the camera depth and shadows to its bounds. */
  wide?: boolean;
  build(low: boolean): { group: Group; setNight(night: number): void };
}

export const LANDMARKS = {
  'armour-shop': {
    name: 'Armour Yard repair shop',
    description: 'Seven shop tracks, nine storage roads and illustrative parked trains.',
    views: {
      '¾ front': { pos: [209, 29, 45], target: [65, 6, 6], fov: 34, minAspect: 1.45 },
      Front: { pos: [581, 24, -35], target: [41, 7, -28], fov: 24, minAspect: 1.45 },
      Side: { pos: [238, 340, 278], target: [48, 7, -15], fov: 44, minAspect: 1.45 },
      Rear: { pos: [-218, 28, -36], target: [-76, 7, -5], fov: 34, minAspect: 1.45 },
      Top: { pos: [12, 645, 20], target: [12, 0, -4], fov: 52, minAspect: 1.35 },
    },
    build: createArmourShop,
  },
  'lenox-square': {
    name: 'Lenox Square',
    description: 'The Peachtree Road mall: glazed spine, anchor blocks, north entrance and parking decks.',
    wide: true,
    views: {
      '¾ front': { pos: [-300, 270, -500], target: [0, 0, -30], fov: 36, minAspect: 1.45 },
      Front: { pos: [-139, 26, -308], target: [-76, 14, -193], fov: 30, minAspect: 1.45 },
      Side: { pos: [-640, 330, 200], target: [0, 0, 0], fov: 36, minAspect: 1.45 },
      Rear: { pos: [270, 330, 570], target: [0, 0, 30], fov: 36, minAspect: 1.45 },
      Top: { pos: [0, 960, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: (low: boolean) => createLenoxSquare(low),
  },
  'lenox-square-far': {
    name: 'Lenox Square · far form',
    description: 'The distant six-box massing.',
    wide: true,
    views: {
      '¾ front': { pos: [-300, 270, -500], target: [0, 0, -30], fov: 36, minAspect: 1.45 },
      Front: { pos: [-139, 26, -308], target: [-76, 14, -193], fov: 30, minAspect: 1.45 },
      Side: { pos: [-640, 330, 200], target: [0, 0, 0], fov: 36, minAspect: 1.45 },
      Rear: { pos: [270, 330, 570], target: [0, 0, 30], fov: 36, minAspect: 1.45 },
      Top: { pos: [0, 960, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: (low: boolean) => createLenoxSquare(low, true),
  },
  'phipps-plaza': {
    name: 'Phipps Plaza',
    description: 'The mall and its glass atrium, One Phipps Plaza, the Nobu Hotel and the block between.',
    wide: true,
    views: {
      '¾ front': { pos: [-430, 230, 190], target: [-35, 8, -5], fov: 36, minAspect: 1.45 },
      Front: { pos: [-390, 110, 40], target: [-85, 20, -30], fov: 32, minAspect: 1.45 },
      Side: { pos: [60, 260, 480], target: [-25, 5, 0], fov: 36, minAspect: 1.45 },
      Rear: { pos: [400, 260, -270], target: [0, 8, 0], fov: 36, minAspect: 1.45 },
      Top: { pos: [0, 700, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: (low: boolean) => createPhippsPlaza(low),
  },
  'phipps-plaza-far': {
    name: 'Phipps Plaza · far form',
    description: 'The distant seven-box massing.',
    wide: true,
    views: {
      '¾ front': { pos: [-430, 230, 190], target: [-35, 8, -5], fov: 36, minAspect: 1.45 },
      Front: { pos: [-390, 110, 40], target: [-85, 20, -30], fov: 32, minAspect: 1.45 },
      Side: { pos: [60, 260, 480], target: [-25, 5, 0], fov: 36, minAspect: 1.45 },
      Rear: { pos: [400, 260, -270], target: [0, 8, 0], fov: 36, minAspect: 1.45 },
      Top: { pos: [0, 700, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: (low: boolean) => createPhippsPlaza(low, true),
  },
  'big-fish': {
    name: 'The Big Fish',
    description: 'The leaping copper fish outside Atlanta Fish Market on Pharr Road, weathered to verdigris.',
    views: {
      '¾ front': { pos: [-27, 9, 36], target: [-4, 9, 0], fov: 38, minAspect: 0.7 },
      Front: { pos: [-4, 5, 46], target: [-4, 9.5, 0], fov: 34, minAspect: 0.7 },
      Side: { pos: [-44, 8, 8], target: [-3, 9.5, 0], fov: 34 },
      Rear: { pos: [22, 14, -36], target: [-3, 8, 0], fov: 38 },
      Top: { pos: [-5, 70, .01], target: [-5, 0, 0], fov: 30, minAspect: 0.65 },
    },
    build: createBigFish,
  },
  'buckhead-library': {
    name: 'Buckhead Library',
    description: 'The slate-shingled branch library on Buckhead Avenue, with its steel sails and The Storyteller.',
    views: {
      '¾ front': { pos: [-68, 30, 82], target: [0, 4, 6], fov: 36, minAspect: 1.3 },
      Front: { pos: [-4, 12, 112], target: [-4, 4.5, 0], fov: 30, minAspect: 1.35 },
      Side: { pos: [-150, 30, -7], target: [0, 4, -7], fov: 32, minAspect: 1.45 },
      Rear: { pos: [45, 36, -112], target: [0, 3, -10], fov: 34, minAspect: 1.1 },
      Top: { pos: [0, 175, -7.99], target: [0, 0, -8], fov: 36, minAspect: 0.9 },
    },
    build: createBuckheadLibrary,
  },
  'buckhead-theatre': {
    name: 'Buckhead Theatre',
    description: 'The 1930 Spanish Baroque theatre on Roswell Road, with Charlie Loudermilk Park across the street.',
    views: {
      '¾ front': { pos: [52, 26, 74], target: [-2, 5, 8], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 8, 37], target: [0, 6.2, 0], fov: 46, minAspect: 1.15 },
      Side: { pos: [84, 30, 44], target: [8, 4, 22], fov: 40, minAspect: 1.45 },
      Rear: { pos: [-20, 32, -100], target: [6, 4, -14], fov: 38, minAspect: 1.45 },
      Top: { pos: [-6, 215, 22.01], target: [-6, 0, 22], fov: 34, minAspect: 0.8 },
    },
    build: createBuckheadTheatre,
  },
  sovereign: {
    name: '3344 Peachtree · Sovereign',
    description: 'The curved Peachtree office tower, with Sovereign residences above its club terrace.',
    views: {
      '¾ front': { pos: [193, 175, 270], target: [0, 92, -2], fov: 38 },
      Front: { pos: [-112, 84, -86], target: [-4, 32, 4], fov: 37, minAspect: 1.35 },
      Side: { pos: [102, 189, 102], target: [7, 161, -10], fov: 40, minAspect: 0.9 },
      Rear: { pos: [-322, 110, -37], target: [0, 113, -2], fov: 33.5 },
      Top: { pos: [4, 373, .01], target: [4, 45, 0], fov: 39 },
    },
    build: createSovereign,
  },
  'yards-north': {
    name: 'Atlantic Yards · north office',
    description: '170 17th Street: brick bands and ribbon windows, on the Atlantic Station deck.',
    views: {
      '¾ front': { pos: [-115, 68, -132], target: [3, 12, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [4, 30, -170], target: [4, 14, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-175, 42, 25], target: [0, 12, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [95, 62, 140], target: [0, 12, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [4, 230, 2.01], target: [4, 0, 2], fov: 32, minAspect: 1.45 },
    },
    build: createYardsNorthLab,
  },
  'yards-north-far': {
    name: 'Atlantic Yards · north office, far form',
    description: 'The distant massing, for beyond 1,150 m.',
    views: {
      '¾ front': { pos: [-115, 68, -132], target: [3, 12, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [4, 30, -170], target: [4, 14, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-175, 42, 25], target: [0, 12, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [95, 62, 140], target: [0, 12, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [4, 230, 2.01], target: [4, 0, 2], fov: 32, minAspect: 1.45 },
    },
    build: () => {
      const night = { value: 0 };
      return { group: createYardsNorthFar(night), setNight(n: number) { night.value = n; } };
    },
  },
  'yards-south': {
    name: 'Atlantic Yards · south office',
    description: '200 17th Street: the curved brick-grid tower over its parking base.',
    views: {
      '¾ front': { pos: [165, 100, -180], target: [-4, 26, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [-4, 56, -262], target: [-4, 27, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [260, 68, 34], target: [20, 22, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [-166, 100, 188], target: [-4, 26, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [-4, 320, 2.01], target: [-4, 15, 2], fov: 32, minAspect: 1.45 },
    },
    build: createYardsSouthLab,
  },
  'yards-south-far': {
    name: 'Atlantic Yards · south office, far form',
    description: 'The distant massing, for beyond 1,150 m.',
    views: {
      '¾ front': { pos: [160, 85, -175], target: [-4, 14, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [-4, 40, -235], target: [-4, 17, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [220, 45, 30], target: [20, 8, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [-150, 80, 165], target: [-4, 14, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [-4, 300, 2.01], target: [-4, 0, 2], fov: 32, minAspect: 1.45 },
    },
    build: () => {
      const night = { value: 0 };
      return { group: createYardsSouthFar(night), setNight(n: number) { night.value = n; } };
    },
  },
  'st-regis': {
    name: 'The St. Regis Atlanta',
    description: 'The hotel and residences tower on West Paces Ferry Road, with its slate mansard roof.',
    views: {
      '¾ front': { pos: [-135, 90, 185], target: [0, 42, -6], fov: 34, minAspect: 1.1 },
      Front: { pos: [0, 56, 230], target: [0, 45, 0], fov: 30, minAspect: 1 },
      Side: { pos: [230, 60, -10], target: [0, 44, -16], fov: 32, minAspect: 1 },
      Rear: { pos: [70, 95, -220], target: [0, 40, -14], fov: 33, minAspect: 1 },
      Top: { pos: [0, 300, -3.99], target: [0, 0, -4], fov: 36, minAspect: 0.9 },
    },
    build: createStRegis,
  },
  'tech-village': {
    name: 'Atlanta Tech Village',
    description: 'The five-storey startup office at Piedmont and Lenox roads, with its wavy silver bands.',
    views: {
      '¾ front': { pos: [-58, 42, 70], target: [0, 10, -10], fov: 36, minAspect: 1.1 },
      Front: { pos: [-4, 18, 84], target: [-2, 11, -6], fov: 36, minAspect: 1.2 },
      Side: { pos: [88, 36, 30], target: [8, 10, -16], fov: 36, minAspect: 1.35 },
      Rear: { pos: [10, 46, -120], target: [2, 9, -20], fov: 36, minAspect: 1.2 },
      Top: { pos: [0, 160, -15.99], target: [0, 0, -16], fov: 34, minAspect: 0.8 },
    },
    build: createTechVillage,
  },
  terminus: {
    name: 'Terminus',
    description: 'Terminus 100, Terminus 200 and 10 Terminus Place at Peachtree and Piedmont.',
    views: {
      '¾ front': { pos: [-228, 173, 305], target: [4, 65, 5], fov: 37, minAspect: 0.85 },
      Front: { pos: [435, 34, 138], target: [5, 70, 92], fov: 24, minAspect: 1.45 },
      Side: { pos: [-110, 105, 52], target: [0, 28, -20], fov: 34, minAspect: 1.45 },
      Rear: { pos: [232, 170, -274], target: [7, 65, 0], fov: 38, minAspect: 0.95 },
      Top: { pos: [4, 373, .01], target: [4, 45, 0], fov: 48 },
    },
    build: createTerminus,
  },
  waldorf: {
    name: 'Waldorf Astoria Buckhead',
    description: 'The stepped limestone shaft and gold crown at 3376 Peachtree.',
    views: towerViews(WALDORF_HEIGHT, { bearing: 215, tilt: .12, range: 2.4 }),
    build: createWaldorf,
  },
  'ritz-residences': {
    name: 'Ritz-Carlton Residences',
    description: 'The glass office block and residential shaft at 3630 Peachtree.',
    views: towerViews(RITZ_HEIGHT, { bearing: 232, tilt: .08, range: 2.4 }),
    build: createRitzResidences,
  },
  'park-avenue': {
    name: 'Park Avenue Condominiums',
    description: 'Curved balconies and a rose medallion crown at 750 Park Avenue.',
    views: towerViews(PARK_AVENUE_HEIGHT, { bearing: 195, tilt: .1, range: 2.3 }),
    build: createParkAvenue,
  },
  'paramount': {
    name: 'The Paramount at Buckhead',
    description: 'The stone tower with rounded corner balconies at 3445 Stratford Road.',
    views: towerViews(PARAMOUNT_HEIGHT, { bearing: 205, tilt: .2, range: 2.4 }),
    build: createParamount,
  },
  'buckhead-grand': {
    name: 'Buckhead Grand',
    description: 'The glass slab with a bowed end, a sloped roof and a white steel frame at 3338 Peachtree.',
    views: towerViews(BUCKHEAD_GRAND_HEIGHT, { bearing: 355, tilt: .55, range: 2.6 }),
    build: createBuckheadGrand,
  },
  'atlantic-arena': {
    name: 'Atlantic Station arena',
    description: 'The metal-vaulted basketball arena on 17th Street.',
    wide: true,
    views: {
      '¾ front': { pos: [-130, 62, -130], target: [0, 5, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 28, -175], target: [0, 7, 0], fov: 34, minAspect: 1.45 },
      // The two end walls.
      Side: { pos: [150, 16, -28], target: [20, 2, 0], fov: 32, minAspect: 1.45 },
      Rear: { pos: [-150, 26, 55], target: [-20, 2, 0], fov: 32, minAspect: 1.45 },
      Top: { pos: [0, 230, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: createAtlanticArenaLab,
  },
  'atlantic-arena-far': {
    name: 'Atlantic Station arena · far form',
    description: 'The distant massing.',
    wide: true,
    views: {
      '¾ front': { pos: [-130, 62, -130], target: [0, 5, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 28, -175], target: [0, 7, 0], fov: 34, minAspect: 1.45 },
      // The two end walls.
      Side: { pos: [150, 16, -28], target: [20, 2, 0], fov: 32, minAspect: 1.45 },
      Rear: { pos: [-150, 26, 55], target: [-20, 2, 0], fov: 32, minAspect: 1.45 },
      Top: { pos: [0, 230, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: () => {
      const night = { value: 0 };
      return { group: createAtlanticArenaFar(night), setNight(n: number) { night.value = n; } };
    },
  },
  'atlantic-hotel': {
    name: 'Atlantic Station hotel',
    description: 'The six-storey hotel at 17th and State.',
    wide: true,
    views: {
      '¾ front': { pos: [-125, 66, -135], target: [0, 9, -6], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 30, -170], target: [0, 11, -20], fov: 34, minAspect: 1.45 },
      Side: { pos: [-185, 45, 0], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [120, 80, 125], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 250, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: createAtlanticHotelLab,
  },
  'atlantic-hotel-far': {
    name: 'Atlantic Station hotel · far form',
    description: 'The distant massing.',
    wide: true,
    views: {
      '¾ front': { pos: [-125, 66, -135], target: [0, 9, -6], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 30, -170], target: [0, 11, -20], fov: 34, minAspect: 1.45 },
      Side: { pos: [-185, 45, 0], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [120, 80, 125], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 250, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: () => {
      const night = { value: 0 };
      return { group: createAtlanticHotelFar(night), setNight(n: number) { night.value = n; } };
    },
  },
  'atlantic-17th-lofts': {
    name: '17th Street Lofts',
    description: 'The seven-storey brick lofts on 17th Street.',
    wide: true,
    views: {
      '¾ front': { pos: [-100, 55.00000000000001, 105.0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 30.0, 160.0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-160.0, 30.0, 0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [100, 60.0, -105.0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 220.00000000000003, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: low => createAtlanticLoftsLab('lofts17', low),
  },
  'atlantic-17th-lofts-far': {
    name: '17th Street Lofts · far form',
    description: 'The distant massing.',
    wide: true,
    views: {
      '¾ front': { pos: [-100, 55.00000000000001, 105.0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 30.0, 160.0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-160.0, 30.0, 0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [100, 60.0, -105.0], target: [0, 11, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 220.00000000000003, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: () => {
      const night = { value: 0 };
      return { group: createAtlanticLoftsFar('lofts17', night), setNight(n: number) { night.value = n; } };
    },
  },
  'atlantic-district-lofts': {
    name: 'District Lofts',
    description: 'The brick lofts west of the 17th Street Lofts.',
    wide: true,
    views: {
      '¾ front': { pos: [-120, 66.0, 126.0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 36.0, 192.0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-192.0, 36.0, 0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [120, 72.0, -126.0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 264.0, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: low => createAtlanticLoftsLab('district', low),
  },
  'atlantic-district-lofts-far': {
    name: 'District Lofts · far form',
    description: 'The distant massing.',
    wide: true,
    views: {
      '¾ front': { pos: [-120, 66.0, 126.0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 36.0, 192.0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-192.0, 36.0, 0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [120, 72.0, -126.0], target: [0, 8, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 264.0, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: () => {
      const night = { value: 0 };
      return { group: createAtlanticLoftsFar('district', night), setNight(n: number) { night.value = n; } };
    },
  },
  'atlantic-market-blocks': {
    name: 'Market Street blocks',
    description: 'The two brick blocks over the shops on Market Street.',
    wide: true,
    views: {
      '¾ front': { pos: [-125, 68.75, 131.25], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 37.5, 200.0], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-200.0, 37.5, 0], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [125, 75.0, -131.25], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 275.0, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: low => createAtlanticLoftsLab('market', low),
  },
  'atlantic-market-blocks-far': {
    name: 'Market Street blocks · far form',
    description: 'The distant massing.',
    wide: true,
    views: {
      '¾ front': { pos: [-125, 68.75, 131.25], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Front: { pos: [0, 37.5, 200.0], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Side: { pos: [-200.0, 37.5, 0], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Rear: { pos: [125, 75.0, -131.25], target: [0, 10, 0], fov: 34, minAspect: 1.45 },
      Top: { pos: [0, 275.0, .01], target: [0, 0, 0], fov: 32, minAspect: 1.45 },
    },
    build: () => {
      const night = { value: 0 };
      return { group: createAtlanticLoftsFar('market', night), setNight(n: number) { night.value = n; } };
    },
  },
  'yards-garage': {
    name: 'Atlantic Yards garage base',
    description: 'The brick garage under the two offices at Atlantic Station, and the open decks under 17th Street.',
    wide: true,
    views: {
      '¾ front': { pos: [262, 92, 118], target: [20, -10, -10], fov: 36, minAspect: 1.45 },
      Front: { pos: [250, 8, 0], target: [78, -8, -4], fov: 34, minAspect: 1.45 },
      // The open decks under 17th Street, from the northeast.
      Side: { pos: [215, 8, -160], target: [66, -8, -42], fov: 40, minAspect: 1.45 },
      // Market Street's brick cheek.
      Rear: { pos: [-245, 135, 100], target: [-30, -8, -4], fov: 36, minAspect: 1.45 },
      Top: { pos: [0, 330, .01], target: [0, -10, -16], fov: 36, minAspect: 1.45 },
    },
    build: createYardsGarageLab,
  },
  'yards-garage-far': {
    name: 'Atlantic Yards garage base · far form',
    description: 'The distant stand-in.',
    wide: true,
    views: {
      '¾ front': { pos: [262, 92, 118], target: [20, -10, -10], fov: 36, minAspect: 1.45 },
      Front: { pos: [250, 8, 0], target: [78, -8, -4], fov: 34, minAspect: 1.45 },
      Side: { pos: [215, 8, -160], target: [66, -8, -42], fov: 40, minAspect: 1.45 },
      Rear: { pos: [-245, 135, 100], target: [-30, -8, -4], fov: 36, minAspect: 1.45 },
      Top: { pos: [0, 330, .01], target: [0, -10, -16], fov: 36, minAspect: 1.45 },
    },
    build: () => ({ group: createYardsGarageFar(), setNight() {} }),
  },
} satisfies Record<string, LandmarkEntry>;

export type LandmarkKind = keyof typeof LANDMARKS;
export const isLandmark = (id: string): id is LandmarkKind => Object.hasOwn(LANDMARKS, id);

export function createLandmarkScene(id: LandmarkKind, low: boolean) {
  return measureLandmark(LANDMARKS[id].build(low));
}

export function measureLandmark(model: ReturnType<LandmarkEntry["build"]>) {
  const meshes: Mesh[] = [];
  const staged: Mesh[] = [];
  model.group.traverse(object => { if (object instanceof Mesh) (object.userData.labOnly ? staged : meshes).push(object); });
  const triangles = meshes.reduce((total, mesh) =>
    total + (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3
      * (mesh instanceof InstancedMesh ? mesh.count : 1), 0);
  const geometries = new Set(meshes.map(mesh => mesh.geometry));
  const buffers = new Set([...geometries].flatMap(geometry => [
    ...(geometry.index ? [geometry.index.array.buffer] : []),
    ...Object.values(geometry.attributes).map(attribute => attribute.array.buffer),
  ]));
  for (const mesh of meshes) if (mesh instanceof InstancedMesh) {
    buffers.add(mesh.instanceMatrix.array.buffer);
    if (mesh.instanceColor) buffers.add(mesh.instanceColor.array.buffer);
  }
  const bytes = [...buffers].reduce((total, buffer) => total + buffer.byteLength, 0);
  return {
    ...model, triangles, bytes, draws: meshes.length,
    dispose() {
      model.group.removeFromParent();
      const materials = new Set([...meshes, ...staged].flatMap(mesh => mesh.material));
      for (const mesh of [...meshes, ...staged]) if (mesh instanceof InstancedMesh) mesh.dispose();
      for (const geometry of new Set([...geometries, ...staged.map(mesh => mesh.geometry)])) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
