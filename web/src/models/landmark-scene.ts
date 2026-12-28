import { Group, Mesh } from 'three';
import { createArmourShop } from './landmarks/armour-shop';
import { BUCKHEAD_GRAND_HEIGHT, createBuckheadGrand } from './landmarks/buckhead-grand';
import { createParamount, PARAMOUNT_HEIGHT } from './landmarks/paramount';
import { createParkAvenue, PARK_AVENUE_HEIGHT } from './landmarks/park-avenue';
import { createRitzResidences, RITZ_HEIGHT } from './landmarks/ritz-residences';
import { createSovereign } from './landmarks/sovereign';
import { createTerminus } from './landmarks/terminus';
import { towerViews } from './landmarks/tower-views';
import { createWaldorf, WALDORF_HEIGHT } from './landmarks/waldorf';

type LandmarkView = { pos: [number, number, number]; target: [number, number, number]; fov: number };
interface LandmarkEntry {
  name: string;
  description: string;
  views: Record<string, LandmarkView>;
  build(low: boolean): { group: Group; setNight(night: number): void };
}

export const LANDMARKS = {
  'armour-shop': {
    name: 'Armour Yard repair shop',
    description: 'Seven shop tracks, nine storage roads and illustrative parked trains.',
    views: {
      '¾ front': { pos: [209, 29, 45], target: [65, 6, 6], fov: 34 },
      Front: { pos: [581, 24, -35], target: [41, 7, -28], fov: 24 },
      Side: { pos: [238, 340, 278], target: [48, 7, -15], fov: 44 },
      Rear: { pos: [-218, 28, -36], target: [-76, 7, -5], fov: 34 },
      Top: { pos: [12, 645, 20], target: [12, 0, -4], fov: 52 },
    },
    build: createArmourShop,
  },
  sovereign: {
    name: '3344 Peachtree · Sovereign',
    description: 'The curved Peachtree office tower, with Sovereign residences above its club terrace.',
    views: {
      '¾ front': { pos: [193, 175, 270], target: [0, 92, -2], fov: 38 },
      Front: { pos: [-112, 84, -86], target: [-4, 32, 4], fov: 37 },
      Side: { pos: [102, 189, 102], target: [7, 161, -10], fov: 40 },
      Rear: { pos: [-322, 110, -37], target: [0, 113, -2], fov: 33.5 },
      Top: { pos: [4, 373, .01], target: [4, 45, 0], fov: 39 },
    },
    build: createSovereign,
  },
  terminus: {
    name: 'Terminus',
    description: 'Terminus 100, Terminus 200 and 10 Terminus Place at Peachtree and Piedmont.',
    views: {
      '¾ front': { pos: [-228, 173, 305], target: [4, 65, 5], fov: 37 },
      Front: { pos: [435, 34, 138], target: [5, 70, 92], fov: 24 },
      Side: { pos: [-110, 105, 52], target: [0, 28, -20], fov: 34 },
      Rear: { pos: [232, 170, -274], target: [7, 65, 0], fov: 38 },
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
} satisfies Record<string, LandmarkEntry>;

export type LandmarkKind = keyof typeof LANDMARKS;
export const isLandmark = (id: string): id is LandmarkKind => Object.hasOwn(LANDMARKS, id);

export function createLandmarkScene(id: LandmarkKind, low: boolean) {
  const model = LANDMARKS[id].build(low);
  const meshes: Mesh[] = [];
  model.group.traverse(object => { if (object instanceof Mesh) meshes.push(object); });
  const triangles = meshes.reduce((total, { geometry }) =>
    total + (geometry.index?.count ?? geometry.getAttribute('position').count) / 3, 0);
  const geometries = new Set(meshes.map(mesh => mesh.geometry));
  const buffers = new Set([...geometries].flatMap(geometry => [
    ...(geometry.index ? [geometry.index.array.buffer] : []),
    ...Object.values(geometry.attributes).map(attribute => attribute.array.buffer),
  ]));
  const bytes = [...buffers].reduce((total, buffer) => total + buffer.byteLength, 0);
  return {
    ...model, triangles, bytes, draws: meshes.length,
    dispose() {
      model.group.removeFromParent();
      const materials = new Set(meshes.flatMap(mesh => mesh.material));
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
