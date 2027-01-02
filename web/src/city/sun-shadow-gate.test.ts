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

it('allows one requested dark boot pass and refreshes the first lit visitor frame', () => {
  const { map, sun, view, scratch, scene, draws, updates } = setup();
  sun.intensity = 0;
  // The comparison hook may leave the boot request off until the opening frame has drawn.
  map.render([sun], scene, view);
  expect(draws).toEqual([]);
  map.needsUpdate = true;
  map.render([sun], scene, scratch);
  expect(draws).toEqual([]);
  map.render([sun], scene, view);
  expect(draws).toEqual([[sun]]);

  map.needsUpdate = true;
  map.render([sun], scene, view);
  map.render([sun], scene, scratch);
  expect(draws).toEqual([[sun]]);

  // The prewarm pass may consume its own request. That must not clear the visitor refresh.
  sun.intensity = Number.MIN_VALUE;
  map.render([sun], scene, scratch);
  expect(updates()).toBe(1);
  expect(map.needsUpdate).toBe(false);
  map.render([sun], scene, view);
  expect(draws).toEqual([[sun], [sun], [sun]]);
  expect(updates()).toBe(2);
  map.render([sun], scene, view);
  expect(draws).toHaveLength(3);
});

it('keeps other casting lights eligible and respects the shadow-off renderer setting', () => {
  const { map, sun, other, view, scene, draws, updates } = setup();
  map.needsUpdate = true;
  map.render([sun, other], scene, view);
  sun.intensity = 0;
  map.needsUpdate = true;
  map.render([sun, other], scene, view);
  expect(draws).toEqual([[sun, other], [other]]);
  expect(updates()).toBe(1);

  sun.intensity = 1;
  map.enabled = false;
  map.render([sun, other], scene, view);
  expect(draws).toEqual([[sun, other], [other]]);
  map.enabled = true;
  map.render([sun, other], scene, view);
  expect(draws).toEqual([[sun, other], [other], [sun, other]]);
  expect(updates()).toBe(2);
});

it('draws with stand-ins for the visitor only, when a redraw was asked for', () => {
  const { map, sun, other, view, scratch, scene } = setup();
  let used = 0;
  gateSunShadows(map, sun, view, () => {}, { during: (_, __, draw) => { used++; draw(); } });
  map.render([sun], scene, view);
  expect(used).toBe(0);
  map.needsUpdate = true;
  map.render([sun], scene, scratch);
  expect(used).toBe(0);
  map.needsUpdate = true;
  map.render([sun], scene, view);
  expect([used, map.needsUpdate]).toEqual([1, false]);
  map.needsUpdate = true;
  map.render([sun, other], scene, view);
  expect(used).toBe(1);
});
