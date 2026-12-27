import { Group, Mesh } from 'three';
import { createTerminus } from './landmarks/terminus';

type LandmarkView = { pos: [number, number, number]; target: [number, number, number]; fov: number };
interface LandmarkEntry {
  name: string;
  description: string;
  views: Record<string, LandmarkView>;
  build(low: boolean): { group: Group; setNight(night: number): void };
}

export const LANDMARKS = {
  terminus: {
    name: 'Terminus',
    description: 'Terminus 100, Terminus 200 and 10 Terminus Place at Peachtree and Piedmont.',
    views: {
      '¾ front': { pos: [-228, 173, 305], target: [4, 65, 5], fov: 37 },
      Front: { pos: [-73, 166, 206], target: [5, 120, 98], fov: 32 },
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
