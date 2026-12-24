import type { Mesh, Vector3 } from 'three';

export interface Study {
  title: string;
  meshes: Mesh[];
  setNight?(on: boolean): void;
  update?(eye: Vector3): void;
}

export type Fixture = (params: URLSearchParams, low: boolean, night: { value: number }) => Study;

export function selectedFixture(params: URLSearchParams) {
  if (params.get('view') !== 'models' || !params.has('dev') || params.has('v') || params.has('model')) return;
  return params.get('kit') || undefined;
}

export async function loadFixture(params: URLSearchParams) {
  const name = selectedFixture(params);
  if (!name) return;
  const fixtures = import.meta.glob<{ default: Fixture }>('./*.preview.ts');
  const entry = fixtures['./' + name + '.preview.ts'];
  if (!entry) throw Error('Unknown kit fixture: ' + name);
  return (await entry()).default;
}
