import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createPrewarmer } from './prewarm';

/** A renderer double: render() "compiles" each drawable material on the camera's layer, as three.js
 * does on a first draw, except for objects listed in `refuse` (a draw that can't compile them). */
function fakeRenderer(refuse = new Set<THREE.Object3D>()) {
  const props = new Map<THREE.Material, { currentProgram?: object }>();
  let renders = 0;
  const renderer = {
    properties: { get: (m: THREE.Material) => { if (!props.has(m)) props.set(m, {}); return props.get(m)!; } },
    shadowMap: { autoUpdate: true, needsUpdate: false },
    getRenderTarget: () => null,
    setRenderTarget: () => {},
    render(scene: THREE.Scene, cam: THREE.Camera) {
      renders++;
      scene.traverseVisible(o => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (!m || !m.visible || refuse.has(o) || !o.layers.test(cam.layers)) return;
        renderer.properties.get(m).currentProgram = {};
      });
    },
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, renders: () => renders, compiled: (m: THREE.Material) => !!props.get(m)?.currentProgram };
}

const mesh = (m = new THREE.MeshBasicMaterial()) => new THREE.Mesh(new THREE.BufferGeometry(), m);

describe('createPrewarmer', () => {
  it('skips a transient fleet without losing a stable representative of the same key', () => {
    const scene = new THREE.Scene(), fleet = new THREE.Group();
    const car = mesh(), stable = mesh();
    car.frustumCulled = stable.frustumCulled = false;
    fleet.add(car);
    scene.add(fleet, stable);
    const r = fakeRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    expect(p.paperStep(fleet)).toBe(true);
    expect(r.compiled(car.material)).toBe(false);
    expect(r.compiled(stable.material)).toBe(true);
    expect(p.paperStep(fleet)).toBe(false);
    p.dispose();
  });

  it('draws a hidden, never-drawn object once and restores it', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    const group = new THREE.Group();
    group.visible = false;
    const lamp = mesh();
    group.add(lamp);
    scene.add(group);
    const r = fakeRenderer();
    const p = createPrewarmer(r.renderer, scene, camera, THREE.HalfFloatType);
    p.scan();
    expect(p.pending).toBe(1);
    expect(p.step(1)).toBe(1);
    expect(r.compiled(lamp.material)).toBe(true);
    expect(group.visible).toBe(false);
    expect(lamp.frustumCulled).toBe(true);
    expect(lamp.layers.isEnabled(31)).toBe(false);
  });

  it('never retries an object its draw could not compile, so rescans go quiet', () => {
    const scene = new THREE.Scene();
    const stubborn = mesh();
    scene.add(stubborn);
    const r = fakeRenderer(new Set([stubborn]));
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    for (let i = 0; i < 5; i++) { p.scan(); while (p.step(1)); }
    expect(r.renders()).toBe(1);
    expect(p.pending).toBe(0);
  });

  it('skips materials that are switched off, and gives up on a material after two objects', () => {
    const scene = new THREE.Scene();
    const off = new THREE.MeshBasicMaterial({ visible: false });
    scene.add(mesh(off));
    const shared = new THREE.MeshBasicMaterial();
    const many = Array.from({ length: 6 }, () => mesh(shared));
    for (const m of many) scene.add(m);
    const r = fakeRenderer(new Set(many));
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    for (let i = 0; i < 6; i++) { p.scan(); while (p.step(1)); }
    expect(r.renders()).toBe(2);
  });

  it('draws a batch of never-drawn objects in one scratch render', () => {
    const scene = new THREE.Scene();
    const objs = [mesh(), mesh(), mesh()];
    for (const o of objs) scene.add(o);
    const r = fakeRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    expect(p.step(4)).toBe(3);
    expect(r.renders()).toBe(1);
    expect(objs.every(o => r.compiled(o.material))).toBe(true);
  });

  it('separates first-use draws on a phone even when the adaptive batch has grown', () => {
    const scene = new THREE.Scene();
    scene.add(mesh(), mesh(), mesh());
    const r = fakeRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    expect(p.step(6, true)).toBe(1);
    expect(p.step(6, true)).toBe(1);
    expect(p.step(6, true)).toBe(1);
    expect(r.renders()).toBe(3);
  });

  it('uploads a hidden group before it shows, ahead of the compile backlog, and resolves when done', async () => {
    const scene = new THREE.Scene();
    const backlog = mesh();
    scene.add(backlog);
    const area = new THREE.Group();
    area.visible = false;
    const parts = [mesh(), mesh(), mesh()];
    for (const m of parts) area.add(m);
    scene.add(area);
    const r = fakeRenderer();
    // Already compiled: upload draws them anyway (the point is the buffers).
    const props = (r.renderer as unknown as { properties: { get(m: THREE.Material): { currentProgram?: object } } }).properties;
    for (const m of parts) props.get(m.material as THREE.Material).currentProgram = {};
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    let done = false;
    const up = p.upload(area).then(() => { done = true; });
    expect(p.step(2)).toBe(2);
    expect(r.compiled(backlog.material)).toBe(false);
    await Promise.resolve();
    expect(done).toBe(false);
    expect(p.step(2)).toBe(2); // the last part, then the backlog
    await up;
    expect(done).toBe(true);
    expect(r.compiled(backlog.material)).toBe(true);
    expect(area.visible).toBe(false);
  });

  it('releases an upload if no frame ever steps the queue', async () => {
    vi.useFakeTimers();
    try {
      const scene = new THREE.Scene(), area = new THREE.Group();
      area.add(mesh());
      scene.add(area);
      const p = createPrewarmer(fakeRenderer().renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
      const done = p.upload(area);
      expect(p.pending).toBe(1);
      await vi.advanceTimersByTimeAsync(4000);
      expect(p.pending).toBe(0);
      await done;
      expect(p.step()).toBe(0);
      p.dispose();
    } finally { vi.useRealTimers(); }
  });

  it('refuses a group that is not in the scene', async () => {
    const scene = new THREE.Scene();
    const p = createPrewarmer(fakeRenderer().renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    await expect(p.upload(new THREE.Group())).rejects.toThrow(/add the group to the scene/);
  });
});

describe('shadow-depth prewarm', () => {
  /** A renderer double with shadows on that records, per render, whether the shadow pass would run
   * and which map each light drew into. */
  function shadowRenderer() {
    const props = new Map<THREE.Material, { currentProgram?: object }>();
    const renders: { shadow: boolean; map: unknown; drew: THREE.Object3D[] }[] = [];
    const renderer = {
      properties: { get: (m: THREE.Material) => { if (!props.has(m)) props.set(m, {}); return props.get(m)!; } },
      shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false },
      getRenderTarget: () => null,
      setRenderTarget: () => {},
      render(scene: THREE.Scene, cam: THREE.Camera) {
        const drew: THREE.Object3D[] = [];
        let map: unknown = null;
        scene.traverseVisible(o => {
          if ((o as THREE.DirectionalLight).isLight) map = (o as THREE.DirectionalLight).shadow.map;
          const m = (o as THREE.Mesh).material as THREE.Material | undefined;
          if (!m || !o.layers.test(cam.layers)) return;
          props.get(m) ?? props.set(m, {});
          props.get(m)!.currentProgram = {};
          drew.push(o);
        });
        renders.push({ shadow: renderer.shadowMap.autoUpdate || renderer.shadowMap.needsUpdate, map, drew });
      },
    };
    return { renderer: renderer as unknown as THREE.WebGLRenderer, renders, shadowMap: renderer.shadowMap };
  }

  it('defers depth keys while City gates shadow rendering, even when a map exists', () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    sun.intensity = 0;
    const caster = mesh();
    caster.castShadow = true;
    scene.add(sun, caster);
    const r = shadowRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType,
      () => sun.intensity !== 0);
    p.scan();
    while (p.step(8));
    expect(p.pending).toBe(0);
    expect(r.renders.filter(draw => draw.shadow)).toHaveLength(0);

    const map = new THREE.WebGLRenderTarget(32, 32);
    sun.shadow.map = map;
    expect(p.step()).toBe(0);
    expect(r.renders.filter(draw => draw.shadow)).toHaveLength(0);

    sun.intensity = 1;
    expect(p.pending).toBe(1);
    expect(p.step()).toBe(1);
    expect(r.renders.filter(draw => draw.shadow)).toHaveLength(1);
    expect(sun.shadow.map).toBe(map);
    p.dispose();
    map.dispose();
  });

  it('keeps depth queued through a main shadow refresh', () => {
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(), caster = mesh();
    sun.castShadow = caster.castShadow = true;
    sun.shadow.map = new THREE.WebGLRenderTarget(64, 64);
    scene.add(sun, caster);
    const r = shadowRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    expect(p.step(12)).toBe(1);
    expect(p.step(12, false, true)).toBe(0);
    expect(p.pending).toBe(1);
    expect(r.renders.map(x => x.shadow)).toEqual([false]);
    expect(p.step(12)).toBe(1);
    expect(p.pending).toBe(0);
    expect(r.renders.map(x => x.shadow)).toEqual([false, true]);
    p.dispose();
    sun.shadow.map.dispose();
  });

  it('holds the colour batch off a main shadow refresh, then draws it whole on the next frame', () => {
    const scene = new THREE.Scene();
    for (let i = 0; i < 12; i++) scene.add(mesh());
    const r = fakeRenderer(), p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    expect(p.step(12, false, true)).toBe(0);
    expect(r.renders()).toBe(0);
    expect(p.step(12)).toBe(12);
    p.dispose();
  });

  it('draws at most four a frame, never none, while redraws run back to back', async () => {
    const scene = new THREE.Scene(), row = new THREE.Group();
    for (let i = 0; i < 6; i++) row.add(mesh());
    scene.add(row);
    const r = fakeRenderer(), p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    const mounted = p.upload(row);
    expect([1, 2, 3].map(() => p.step(12, false, true))).toEqual([0, 4, 2]);
    await mounted;
    p.dispose();
  });

  it('holds new work again after the queue drained on a redraw frame', () => {
    const scene = new THREE.Scene();
    scene.add(mesh());
    const r = fakeRenderer(), p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    expect([p.step(12, false, true), p.step(12, false, true)]).toEqual([0, 1]);
    scene.add(mesh());
    p.scan();
    expect(p.step(12, false, true)).toBe(0);
    expect(p.step(12)).toBe(1);
    p.dispose();
  });

  it('holds an area\'s compile-ahead too, at most four a frame, and holds the next one again', async () => {
    const r = fakeRenderer();
    Object.assign(r.renderer, { info: { programs: [] } });
    const p = createPrewarmer(r.renderer, new THREE.Scene(), new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    const row = (n: number) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) g.add(mesh()); return g; };
    const first = p.compileAhead(row(7), () => null);
    expect([1, 2, 3].map(() => p.step(12, false, true))).toEqual([0, 4, 3]);
    await first;
    const second = p.compileAhead(row(1), () => null);
    expect(p.step(12, false, true)).toBe(0);
    expect(p.step(12)).toBe(1);
    await second;
    p.dispose();
  });

  it('allows a single depth caster after 30 eligible frames of continuous redraws', () => {
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(), a = mesh(), b = mesh();
    sun.castShadow = a.castShadow = b.castShadow = true;
    sun.shadow.map = new THREE.WebGLRenderTarget(64, 64);
    scene.add(sun, a, b);
    const r = shadowRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    expect(p.step(12)).toBe(2);
    for (let i = 0; i < 30; i++) expect(p.step(12, false, true)).toBe(0);
    expect(p.step(12, false, true)).toBe(1);
    expect(p.pending).toBe(1);
    expect(p.step(12, false, true)).toBe(0);
    expect(p.step(12)).toBe(1);
    expect(p.pending).toBe(0);
    p.dispose();
    sun.shadow.map.dispose();
  });

  it('draws each new caster kind once with the shadow pass, into a stand-in map, after the colour backlog', () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    const real = new THREE.WebGLRenderTarget(2048, 2048);
    sun.shadow.map = real;
    scene.add(sun);
    const shared = new THREE.MeshBasicMaterial();
    const a = mesh(shared), b = mesh(shared), c = mesh(), receiver = mesh();
    for (const m of [a, b, c]) m.castShadow = true;
    // A night-only caster: hidden now, cast later.
    c.visible = false;
    scene.add(a, b, c, receiver);
    const r = shadowRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    // Colour first: four never-drawn materials... three distinct (a and b share one).
    while (p.step(8) && !r.renders.at(-1)!.shadow);
    const depth = r.renders.filter(x => x.shadow);
    expect(depth).toHaveLength(1);
    // a or b (one per key), and c, never the receiver.
    expect(depth[0].drew).toHaveLength(2);
    expect(depth[0].drew).toContain(c);
    expect(depth[0].drew).not.toContain(receiver);
    // Into the 4x4 stand-in, never the real map, which is back afterwards.
    expect(depth[0].map).not.toBe(real);
    expect((depth[0].map as THREE.WebGLRenderTarget).width).toBe(4);
    expect(sun.shadow.map).toBe(real);
    expect(r.shadowMap.needsUpdate).toBe(false);
    expect(r.shadowMap.autoUpdate).toBe(true);
    expect(c.visible).toBe(false);
    // Done: a rescan finds nothing new.
    p.scan();
    expect(p.pending).toBe(0);
  });

  it('leaves the real map paired with the shadow matrices it was drawn with', () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    sun.shadow.map = new THREE.WebGLRenderTarget(2048, 2048);
    sun.shadow.matrix.makeTranslation(1, 2, 3);
    sun.shadow.camera.position.set(5, 6, 7);
    scene.add(sun);
    const caster = mesh();
    caster.castShadow = true;
    scene.add(caster);
    const r = shadowRenderer();
    // The real shadow pass recomputes the matrices from the light (here: anything else).
    const render = r.renderer.render.bind(r.renderer);
    (r.renderer as unknown as { render: typeof render }).render = (sc, cam) => {
      if (r.shadowMap.needsUpdate) { sun.shadow.matrix.identity(); sun.shadow.camera.position.set(0, 0, 0); }
      render(sc, cam);
    };
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    while (p.step(8));
    expect(r.renders.some(x => x.shadow)).toBe(true);
    expect(sun.shadow.matrix.equals(new THREE.Matrix4().makeTranslation(1, 2, 3))).toBe(true);
    expect(sun.shadow.camera.position.toArray()).toEqual([5, 6, 7]);
  });

  it('tells instanced casters with instance colours from those without', () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    sun.shadow.map = new THREE.WebGLRenderTarget(16, 16);
    scene.add(sun);
    const shared = new THREE.MeshBasicMaterial();
    const plain = new THREE.InstancedMesh(new THREE.BufferGeometry(), shared, 2);
    const tinted = new THREE.InstancedMesh(new THREE.BufferGeometry(), shared, 2);
    tinted.setColorAt(0, new THREE.Color('red'));
    for (const m of [plain, tinted]) { m.castShadow = true; scene.add(m); }
    const r = shadowRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    while (p.step(8));
    const drawnWithShadow = r.renders.filter(x => x.shadow).flatMap(x => x.drew);
    expect(drawnWithShadow).toContain(plain);
    expect(drawnWithShadow).toContain(tinted);
  });
});

describe('shadow-depth prewarm waits', () => {
  it('for a light without a shadow map yet, without counting as pending, and skips casters that stopped casting', () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    scene.add(sun);
    const a = mesh(), b = mesh();
    a.castShadow = b.castShadow = true;
    scene.add(a, b);
    const props = new Map<THREE.Material, { currentProgram?: object }>();
    let shadowRenders = 0;
    const renderer = {
      properties: { get: (m: THREE.Material) => { if (!props.has(m)) props.set(m, {}); return props.get(m)!; } },
      shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false },
      getRenderTarget: () => null, setRenderTarget: () => {},
      render(sc: THREE.Scene, cam: THREE.Camera) {
        if (renderer.shadowMap.needsUpdate) shadowRenders++;
        sc.traverseVisible(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && o.layers.test(cam.layers)) renderer.properties.get(m).currentProgram = {}; });
      },
    };
    const p = createPrewarmer(renderer as unknown as THREE.WebGLRenderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    p.scan();
    while (p.step(8));
    // Colour done; depth waits for the sun's map and isn't pending meanwhile.
    expect(shadowRenders).toBe(0);
    expect(p.pending).toBe(0);
    expect(sun.shadow.map).toBeNull();
    sun.shadow.map = new THREE.WebGLRenderTarget(16, 16);
    b.castShadow = false;
    expect(p.pending).toBe(2);
    while (p.step(8));
    expect(shadowRenders).toBe(1);
    // b was skipped, not marked: once it casts again a rescan queues it.
    b.castShadow = true;
    p.scan();
    expect(p.pending).toBe(1);
  });
});

describe('compileAhead', () => {
  /** A renderer double that links one program per distinct material colour on the camera's layer, and
   * records the clipping planes each program was linked with. */
  function programRenderer() {
    const props = new Map<THREE.Material, { currentProgram?: object }>();
    const programs: string[] = [];
    const drawn: { object: THREE.Object3D }[] = [];
    const renderer = {
      properties: { get: (m: THREE.Material) => { if (!props.has(m)) props.set(m, {}); return props.get(m)!; } },
      shadowMap: { autoUpdate: true, needsUpdate: false },
      info: { programs },
      getRenderTarget: () => null,
      setRenderTarget: () => {},
      render(scene: THREE.Scene, cam: THREE.Camera) {
        scene.traverseVisible(o => {
          const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (!m || !o.layers.test(cam.layers)) return;
          const planes = m.clippingPlanes?.length ?? 0, key = `${m.color.getHexString()}|${planes}`;
          if (!programs.includes(key)) programs.push(key);
          renderer.properties.get(m).currentProgram = {};
          drawn.push({ object: o });
        });
      },
    };
    return { renderer: renderer as unknown as THREE.WebGLRenderer, programs, drawn };
  }
  const coloured = (color: string) => mesh(new THREE.MeshBasicMaterial({ color }));
  const build = () => {
    const area = new THREE.Group();
    const red = coloured('red'), redAgain = coloured('red'), blue = coloured('blue');
    area.add(red, redAgain, blue);
    return { area, red, redAgain, blue };
  };

  it('compiles a detached area one new program per step, and leaves it detached and unchanged', async () => {
    const scene = new THREE.Scene(), r = programRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    const { area, red, redAgain, blue } = build();
    let done = false;
    const wait = p.compileAhead(area, () => null)!.then(() => { done = true; });
    expect(p.pending).toBe(1);
    p.step(8);
    expect(r.programs).toEqual(['ff0000|0']);
    await Promise.resolve();
    expect(done).toBe(false);
    p.step(8); // the second red material reuses red's program, then blue links its own
    expect(r.programs).toEqual(['ff0000|0', '0000ff|0']);
    await wait;
    expect(p.pending).toBe(0);
    expect(r.drawn.map(d => d.object)).toEqual([red, redAgain, blue]);
    expect(area.parent).toBeNull();
    expect(red.layers.isEnabled(31)).toBe(false);
  });

  it('compiles with the planes an object will be clipped by, and puts its own back', async () => {
    const scene = new THREE.Scene(), r = programRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    const { area, red, blue } = build();
    const edges = [new THREE.Plane(), new THREE.Plane()];
    const wait = p.compileAhead(area, o => o === blue ? edges : null);
    while (p.pending) p.step(8);
    await wait;
    expect(r.programs).toEqual(['ff0000|0', '0000ff|2']);
    expect((blue.material as THREE.Material).clippingPlanes).toBeNull();
    expect((blue.material as THREE.Material).clipShadows).toBe(false);
    expect((red.material as THREE.Material).clippingPlanes).toBeNull();
  });

  it('has nothing to wait for when every material is compiled, and releases waiters on dispose', async () => {
    const scene = new THREE.Scene(), r = programRenderer();
    const p = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    const { area } = build();
    const wait = p.compileAhead(area, () => null);
    p.dispose();
    await wait;
    const again = createPrewarmer(r.renderer, scene, new THREE.PerspectiveCamera(), THREE.HalfFloatType);
    area.children.forEach(o => { (r.renderer.properties.get((o as THREE.Mesh).material as THREE.Material) as { currentProgram?: object }).currentProgram = {}; });
    expect(again.compileAhead(area, () => null)).toBeUndefined();
  });
});
