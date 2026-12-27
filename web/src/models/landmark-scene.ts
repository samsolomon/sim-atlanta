import { Group, Mesh } from 'three';
import { createArmourShop } from './landmarks/armour-shop';
import { createSovereign } from './landmarks/sovereign';
import { createTerminus } from './landmarks/terminus';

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
    description: 'The Armour Rail Services Facility and its seven mapped shop-track approaches.',
    views: {
      '¾ front': { pos: [209, 29, 45], target: [65, 6, 6], fov: 34 },
      Front: { pos: [596, 35, 65], target: [60, 7, 8], fov: 17 },
      Side: { pos: [191, 203, 372], target: [-8, 7, 2], fov: 40 },
      Rear: { pos: [-218, 28, -36], target: [-76, 7, -5], fov: 34 },
      Top: { pos: [0, 540, .1], target: [0, 0, 0], fov: 33 },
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
} satisfies Record<string, LandmarkEntry>;

export type LandmarkKind = keyof typeof LANDMARKS;
export const isLandmark = (id: string): id is LandmarkKind => Object.hasOwn(LANDMARKS, id);

export function createLandmarkScene(id: LandmarkKind, low: boolean) {
  const model = LANDMARKS[id].build(low);
  const meshes: Mesh[] = [];
  model.group.traverse(object => { if (object instanceof Mesh) meshes.push(object); });
  const triangles = meshes.reduce((total, { geometry }) =>
    total + (geometry.index?.count ?? geometry.getAttribute('position').count) / 3, 0);
  const bytes = meshes.reduce((total, { geometry }) =>
    total + (geometry.index?.array.byteLength ?? 0)
    + Object.values(geometry.attributes).reduce((size, attribute) => size + attribute.array.byteLength, 0), 0);
  return {
    ...model, triangles, bytes, draws: meshes.length,
    dispose() {
      model.group.removeFromParent();
      const materials = new Set(meshes.flatMap(mesh => mesh.material));
      for (const mesh of meshes) mesh.geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
