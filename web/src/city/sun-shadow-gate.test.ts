import { DirectionalLight, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { gateSunShadows } from './sun-shadow-gate';

function setup() {
  const sun = new DirectionalLight();
  const other = new DirectionalLight();
  const view = new PerspectiveCamera();
  const scratch = new PerspectiveCamera();
  const scene = new Scene();
  const draws: DirectionalLight[][] = [];
  const map: WebGLRenderer['shadowMap'] = {
    enabled: true, autoUpdate: false, needsUpdate: false, type: 1, cullFace: undefined,
    render(lights) {
      if (!this.enabled || (!this.autoUpdate && !this.needsUpdate)) return;
      draws.push(lights as DirectionalLight[]);
      this.needsUpdate = false;
    },
  };
  let updates = 0;
  gateSunShadows(map, sun, view, () => { updates++; });
  return { map, sun, other, view, scratch, scene, draws, updates: () => updates };
}

it('suppresses forced zero-sun redraws and refreshes the first lit visitor frame', () => {
  const { map, sun, view, scratch, scene, draws, updates } = setup();
  sun.intensity = 0;
  map.needsUpdate = true;
  map.render([sun], scene, view);
  map.render([sun], scene, scratch);
  expect(draws).toEqual([]);

  // The prewarm pass may consume its own request. That must not clear the visitor refresh.
  sun.intensity = Number.MIN_VALUE;
  map.render([sun], scene, scratch);
  expect(updates()).toBe(0);
  expect(map.needsUpdate).toBe(false);
  map.render([sun], scene, view);
  expect(draws).toEqual([[sun], [sun]]);
  expect(updates()).toBe(1);
  map.render([sun], scene, view);
  expect(draws).toHaveLength(2);
});

it('keeps other casting lights eligible and respects the shadow-off renderer setting', () => {
  const { map, sun, other, view, scene, draws, updates } = setup();
  sun.intensity = 0;
  map.needsUpdate = true;
  map.render([sun, other], scene, view);
  expect(draws).toEqual([[other]]);
  expect(updates()).toBe(0);

  sun.intensity = 1;
  map.enabled = false;
  map.render([sun, other], scene, view);
  expect(draws).toEqual([[other]]);
  map.enabled = true;
  map.render([sun, other], scene, view);
  expect(draws).toEqual([[other], [sun, other]]);
  expect(updates()).toBe(1);
});
