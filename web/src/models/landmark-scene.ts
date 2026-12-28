import { Group, InstancedMesh, Mesh } from 'three';
import { createArmourShop } from './landmarks/armour-shop';
import { createLenoxSquare } from './landmarks/lenox-square';
import { createPhippsPlaza } from './landmarks/phipps-plaza';
import { createBigFish } from './landmarks/big-fish';
import { createBuckheadLibrary } from './landmarks/buckhead-library';
import { createBuckheadTheatre } from './landmarks/buckhead-theatre';
import { createSovereign } from './landmarks/sovereign';
import { createStRegis } from './landmarks/st-regis';
import { createTechVillage } from './landmarks/tech-village';
import { createTerminus } from './landmarks/terminus';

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
} satisfies Record<string, LandmarkEntry>;

export type LandmarkKind = keyof typeof LANDMARKS;
export const isLandmark = (id: string): id is LandmarkKind => Object.hasOwn(LANDMARKS, id);

export function createLandmarkScene(id: LandmarkKind, low: boolean) {
  const model = LANDMARKS[id].build(low);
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
