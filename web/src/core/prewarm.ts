import * as THREE from 'three';

/**
 * Compile, a few at a time in idle frames, the shader programs of everything City has built but not
 * yet drawn, so a clock or weather change never stalls a frame on a first-use compile.
 *
 * three.js compiles a material the first time an object using it draws. Rain, snow, dusk and night
 * lights, night-lit rolling stock and far areas sit in the scene hidden or culled until their moment,
 * so each used to compile on the frame it appeared (100+ ms on a desktop, several times that on a
 * phone). renderer.compile() can't stand in for that: it runs with no render target (City draws into
 * an offscreen target, which changes tone mapping and output colour space in the program key) and with
 * stale clipping state, so it compiles variants the render never asks for. A real render does it
 * right. Each step draws a few never-drawn objects, alone, through a camera that sees only a
 * scratch layer, into a 4x4 target, with the scene's real lights, fog and clipping. Nothing reaches
 * the screen.
 *
 * Shadow-depth programs: once the colour backlog is empty, every shadow caster with a material and
 * object kind not yet seen is drawn once more, a few per step, with the shadow pass on, so its depth
 * program compiles too (a caster that first enters the sun's frustum at dusk, or a night-only one,
 * used to compile then). The pass draws into a 4x4 copy of each light's shadow map swapped in for the
 * render, so the real shadows are untouched. `?perf&depthwarm=off` skips it, for A/B runs.
 *
 * Built areas, before they join the scene (compileAhead): otherwise a row mounting in view compiles
 * its new programs in the frame that also uploads and first draws it. Here the same scratch draw runs
 * first, with the area attached only for the draw, and a step stops at the first new program. One
 * program cannot be split, and the A16 has no KHR_parallel_shader_compile to link it elsewhere.
 */
const LAYER = 31;
/** A compileAhead step stops after this long even if no draw needed a new program. */
const AHEAD_STEP_MS = 8;
/** An area stops waiting after this long (a hidden tab draws no frames); the rest compiles as shown. */
const AHEAD_TIMEOUT_MS = 4000;
const depthWarmOff = (() => {
  const q = new URLSearchParams(globalThis.location?.search ?? '');
  const perf = q.get('perf');
  return perf !== null && perf !== '0' && perf !== 'off' && q.get('depthwarm') === 'off';
})();

type Drawable = THREE.Mesh | THREE.Points | THREE.Line;
type Props = { get(m: THREE.Material): { currentProgram?: unknown } };

/** Scratch draws allowed beside a main shadow redraw when redraws run back to back. */
const SHADOW_FRAME_BATCH = 4;

export interface Prewarmer {
  /** Objects still waiting for their first draw, found by the last scan. */
  readonly pending: number;
  /** Draw at most one missing colour program into the scratch target. */
  paperStep(transient?: THREE.Object3D): boolean;
  finishPaper(): void;
  /** Scan the scene for never-drawn objects (after an area mounts or freight arrives). */
  scan(): void;
  /**
   * Draw up to `maxObjects` of them in one scratch render. Returns how many it drew. `shadowFrame`: this
   * frame also redraws the main shadow map. Scratch draws wait for the next frame, or when redraws run
   * back to back go a few at a time, so the two never add up in one frame.
   */
  step(maxObjects?: number, singleColdDraw?: boolean, shadowFrame?: boolean): number;
  /**
   * Upload a finished group's buffers (and compile its programs) a batch per frame before it shows:
   * every drawable in it is drawn once on the scratch layer, whether or not its material has
   * compiled. The group must already be in the scene (hidden is fine), so the draw uses the
   * scene's lights and fog. Uploads take priority over the compile backlog. Resolves when all
   * are drawn or after four seconds, leaving any remainder to the first visible draw.
   * A sliced area build calls this before it mounts (see the streaming manager).
   */
  upload(group: THREE.Object3D): Promise<void>;
  /**
   * Compile the programs a built area will need, before it is added to the scene, one new program
   * per step. `planes` gives the clipping planes an object will have once mounted (null to keep its
   * material's own), so the program linked here is the one the mounted object uses. Returns
   * undefined when every material is already compiled.
   */
  compileAhead(root: THREE.Object3D, planes: (object: THREE.Object3D) => THREE.Plane[] | null): Promise<void> | undefined;
  dispose(): void;
}

export function createPrewarmer(
  renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, textureType: THREE.TextureDataType,
  canDrawDepth = () => true,
): Prewarmer {
  const props = (renderer as unknown as { properties: Props }).properties;
  const target = new THREE.WebGLRenderTarget(4, 4, { type: textureType });
  const cam = camera.clone();
  let queue: Drawable[] = [];
  /** Shadow casters whose depth program may not be compiled yet, one per depth key. */
  let depthQueue: Drawable[] = [];
  let deferredDepthFrames = 0;
  /** The last step landed on a main shadow redraw and was held back. */
  let heldForShadow = false;
  const depthSeen = new Set<string>();
  /** What decides a caster's depth program: its materials (variants and custom depth materials are
   * per material), and how its geometry is drawn. */
  const depthKey = (o: Drawable) => {
    const m = o as THREE.Mesh & { isInstancedMesh?: boolean; isBatchedMesh?: boolean; isSkinnedMesh?: boolean; customDepthMaterial?: THREE.Material };
    const inst = m as THREE.InstancedMesh;
    return `${materials(o).map(x => x.uuid).join('+')}|${m.customDepthMaterial?.uuid ?? ''}|${m.isInstancedMesh ? 'i' : ''}${m.isInstancedMesh && inst.instanceColor ? 'c' : ''}${m.isBatchedMesh ? 'b' : ''}${m.isSkinnedMesh ? 's' : ''}${m.morphTargetInfluences?.length ? 'm' : ''}`;
  };
  /** A 4x4 stand-in per light's shadow map, of the same kind, for the depth draws. */
  const scratchMaps = new Map<THREE.Light, THREE.WebGLRenderTarget>();
  type Upload = { left: Drawable[]; done: () => void };
  const uploads: Upload[] = [];
  type Ahead = { root: THREE.Object3D; todo: Drawable[]; planes: (object: THREE.Object3D) => THREE.Plane[] | null; done: () => void };
  const aheads: Ahead[] = [];
  const isDrawable = (o: THREE.Object3D): o is Drawable => !!((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine);
  const compiled = (m: THREE.Material) => !!props.get(m).currentProgram;
  // One attempt per object. A draw can leave a material uncompiled (three.js skips material.visible
  // false, and some objects never render on this layer); without this, every 10 s rescan would queue
  // such an object again, and each attempt costs a whole-scene traversal.
  const tried = new WeakSet<THREE.Object3D>();
  // Only materials a draw can compile: a hidden material never renders, so it can't stall a frame
  // until it becomes visible (and then it is one object, on one frame).
  // A material that two draws didn't compile won't on a third (thousands of objects can share it).
  const attempts = new WeakMap<THREE.Material, number>();
  const wanted = (m: THREE.Material) => m.visible && !compiled(m) && (attempts.get(m) ?? 0) < 2;
  const materials = (o: Drawable) => (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean) as THREE.Material[];

  /** Draw a batch of objects alone on the scratch layer into the 4x4 target, then put everything
   * back. One render per batch: each render walks the whole scene, and most first draws reuse a
   * program another material already compiled, so a batch costs little more than one object. */
  function draw(batch: Drawable[], shadows = false, ahead?: Ahead) {
    const restore: (() => void)[] = [];
    if (ahead) {
      // Attached for this render only: no frame of City's own ever sees it.
      if (!ahead.root.parent) { scene.add(ahead.root); restore.push(() => { scene.remove(ahead.root); }); }
      for (const o of batch) {
        const planes = ahead.planes(o);
        if (!planes) continue;
        for (const m of materials(o)) {
          const own = m.clippingPlanes, shadows = m.clipShadows;
          m.clippingPlanes = planes;
          m.clipShadows = true;
          restore.push(() => { m.clippingPlanes = own; m.clipShadows = shadows; });
        }
      }
    }
    if (shadows) {
      // The shadow pass draws into each light's map: swap in the 4x4 stand-ins for this render.
      scene.traverse(l => {
        const light = l as THREE.DirectionalLight;
        const map = light.isLight && light.castShadow ? light.shadow?.map : null;
        if (!map) return;
        let scratch = scratchMaps.get(light);
        if (!scratch) { scratch = map.clone(); scratch.setSize(4, 4); scratchMaps.set(light, scratch); }
        light.shadow.map = scratch;
        // The pass recomputes the shadow's matrices from the light as it is now; the real map was
        // drawn with the ones it has, which must stay paired with it.
        const shadow = light.shadow, cam = shadow.camera;
        const matrix = shadow.matrix.clone(), position = cam.position.clone(), quaternion = cam.quaternion.clone();
        const world = cam.matrixWorld.clone(), inverse = cam.matrixWorldInverse.clone();
        restore.push(() => {
          shadow.map = map;
          shadow.matrix.copy(matrix);
          cam.position.copy(position); cam.quaternion.copy(quaternion);
          cam.matrixWorld.copy(world); cam.matrixWorldInverse.copy(inverse);
        });
      });
    }
    // Lights must be on the scratch layer too, or the programs compile for an unlit scene.
    scene.traverse(l => { if ((l as THREE.Light).isLight && !l.layers.isEnabled(LAYER)) { l.layers.enable(LAYER); restore.push(() => l.layers.disable(LAYER)); } });
    for (const o of batch) {
      for (let p: THREE.Object3D | null = o; p; p = p.parent) {
        if (!p.visible) { const q = p; q.visible = true; restore.push(() => { q.visible = false; }); }
      }
      if (o.frustumCulled) { o.frustumCulled = false; restore.push(() => { o.frustumCulled = true; }); }
      if (!o.layers.isEnabled(LAYER)) { o.layers.enable(LAYER); restore.push(() => o.layers.disable(LAYER)); }
    }
    cam.copy(camera as THREE.PerspectiveCamera);
    cam.layers.set(LAYER);
    const prevTarget = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.needsUpdate;
    const prevAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = shadows;
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = prevAuto;
      renderer.shadowMap.needsUpdate = prevShadow;
      for (let i = restore.length - 1; i >= 0; i--) restore[i]();
    }
  }
  const shadowsOn = () => !depthWarmOff && renderer.shadowMap.enabled;
  /** One compileAhead step: single-object draws until one adds a program, `limit` are drawn or the time is up. */
  function stepAhead(limit: number) {
    const a = aheads[0], start = performance.now();
    const programs = () => renderer.info.programs?.length ?? 0;
    const before = programs();
    let drawn = 0;
    while (a.todo.length && drawn < limit && programs() === before && performance.now() - start < AHEAD_STEP_MS) {
      const o = a.todo.shift()!;
      if (!materials(o).some(wanted)) continue;
      draw([o], false, a);
      drawn++;
    }
    if (!a.todo.length) { aheads.shift(); a.done(); }
    return drawn;
  }
  // The white pass restores the real materials before this scan. Keep its
  // camera and clipping planes. Ignore hidden objects and grouped draws,
  // which can link multiple programs at once.
  let paper: Drawable[] | undefined;
  function openingDraws(transient?: THREE.Object3D) {
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const choices = new Map<string, { object: Drawable; score: number }>();
    scene.traverseVisible(o => {
      if (!isDrawable(o) || o.parent === transient || !o.layers.test(camera.layers) || Array.isArray(o.material) ||
          !wanted(o.material) || o.userData.placeholder || !o.geometry.drawRange.count ||
          (o.frustumCulled && !frustum.intersectsObject(o))) return;
      const m = o.material as THREE.MeshLambertMaterial;
      const instanced = !!(o as THREE.InstancedMesh).isInstancedMesh;
      const custom = m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
      // Prefer terrain, clipped surfaces and the unlit vertex colours used
      // by the tunnel lamps. These are the most costly Low links on Android.
      const score = (m.isMeshLambertMaterial && custom ? 8 : 0) +
        (m.type === 'MeshBasicMaterial' && m.vertexColors && !m.clippingPlanes ? 7 : 0) +
        (m.isMeshLambertMaterial && m.vertexColors && m.clippingPlanes ? 5 : 0) +
        (m.map ? 2 : 0) + (m.type === 'MeshPhongMaterial' ? 2 : 0);
      // This only chooses representatives. Three owns the actual program key.
      const key = [m.type, instanced, m.vertexColors, !!m.map, !!m.normalMap, m.side,
        m.clippingPlanes?.length, m.transparent, m.customProgramCacheKey()].join('|');
      if (!choices.has(key)) choices.set(key, {object:o, score});
    });
    return [...choices.values()].sort((a,b)=>b.score-a.score).map(v=>v.object);
  }

  /** The casting lights, found by the last scan. */
  let casters: THREE.DirectionalLight[] = [];
  /** Defer depth draws until the renderer can submit them and the casting lights have maps.
   * Keep the queue intact while depth rendering is gated. */
  const depthReady = () => canDrawDepth() && casters.every(l => !!l.shadow.map);

  return {
    get pending() { return queue.length + uploads.length + aheads.length + (depthReady() ? depthQueue.length : 0); },
    paperStep(transient) {
      paper ??= openingDraws(transient);
      while (paper.length) {
        const o = paper.shift()!;
        if (!o.parent || !o.visible || Array.isArray(o.material) || !wanted(o.material)) continue;
        draw([o]);
        return true;
      }
      return false;
    },
    finishPaper() { paper = undefined; },
    scan() {
      const seen = new Set<THREE.Material>();
      queue = [];
      scene.traverse(o => {
        const d = o as Drawable;
        if (!((d as THREE.Mesh).isMesh || (d as THREE.Points).isPoints || (d as THREE.Line).isLine)) return;
        // One object per uncompiled material is enough to compile it.
        if (tried.has(d)) return;
        const fresh = materials(d).filter(m => wanted(m) && !seen.has(m));
        if (!fresh.length) return;
        for (const m of fresh) seen.add(m);
        queue.push(d);
      });
      depthQueue = [];
      casters = [];
      if (!shadowsOn()) return;
      scene.traverse(l => { const light = l as THREE.DirectionalLight; if (light.isLight && light.castShadow && light.shadow) casters.push(light); });
      const keys = new Set<string>();
      scene.traverse(o => {
        const d = o as Drawable;
        if (!((d as THREE.Mesh).isMesh || (d as THREE.Points).isPoints || (d as THREE.Line).isLine) || !d.castShadow) return;
        if (!materials(d).some(m => m.visible)) return;
        const k = depthKey(d);
        if (depthSeen.has(k) || keys.has(k)) return;
        keys.add(k);
        depthQueue.push(d);
      });
    },
    step(maxObjects = 4, singleColdDraw = false, shadowFrame = false) {
      const waiting = () => aheads.length + uploads.length + queue.length > 0;
      // City stops calling once nothing waits, so the next work's first redraw frame must hold again.
      const drew = (n: number) => { if (!waiting()) heldForShadow = false; return n; };
      if (!shadowFrame) heldForShadow = false;
      else if (waiting()) {
        // A lone redraw passes in a frame. On a long pan every frame can be one, and an area waiting
        // to mount gives up after four seconds, so keep a small batch going.
        if (!heldForShadow) { heldForShadow = true; return 0; }
        maxObjects = Math.min(maxObjects, SHADOW_FRAME_BATCH);
      }
      // A finished area waits on these to mount: they go first, and alone.
      if (aheads.length) return drew(stepAhead(shadowFrame ? SHADOW_FRAME_BATCH : Infinity));
      const batch: Drawable[] = [];
      // Uploads first: a finished area waits on them to mount.
      while (uploads.length && batch.length < maxObjects) {
        const u = uploads[0];
        const o = u.left.shift();
        if (o) { if (o.parent) { tried.add(o); batch.push(o); } }
        if (!u.left.length) { uploads.shift(); u.done(); }
      }
      // Avoid stacking first-use shader links on a phone. Ahead already stops
      // after one new program. Leave bulk uploads and shadow casters batched.
      while (queue.length && batch.length < (singleColdDraw ? 1 : maxObjects)) {
        const o = queue.shift()!;
        if (!o.parent || !materials(o).some(wanted)) continue;
        tried.add(o);
        for (const m of materials(o)) if (wanted(m)) attempts.set(m, (attempts.get(m) ?? 0) + 1);
        batch.push(o);
      }
      if (batch.length) { draw(batch); return drew(batch.length); }
      // Then the depth programs, once nothing else waits, and only once every casting light has its
      // shadow map: the swap needs one to stand in for, or the pass would allocate and fill the real one.
      if (!depthQueue.length || !depthReady()) return 0;
      // High can swap shadow casters every frame on a long pan. After 30
      // skipped batches, admit just one caster alongside the main redraw.
      if (shadowFrame && deferredDepthFrames < 30) {
        deferredDepthFrames++;
        return 0;
      }
      deferredDepthFrames = 0;
      if (shadowFrame) maxObjects = 1;
      while (depthQueue.length && batch.length < maxObjects) {
        const o = depthQueue.shift()!;
        const k = depthKey(o);
        // A caster that stopped casting would be skipped by the pass: leave its key for a rescan.
        if (!o.parent || !o.castShadow || depthSeen.has(k)) continue;
        depthSeen.add(k);
        batch.push(o);
      }
      if (batch.length) draw(batch, true);
      return batch.length;
    },
    upload(group) {
      let inScene = false;
      for (let p: THREE.Object3D | null = group; p; p = p.parent) if (p === scene) inScene = true;
      if (!inScene) return Promise.reject(new Error('prewarmer.upload: add the group to the scene first (hidden is fine)'));
      const left: Drawable[] = [];
      group.traverse(o => {
        const d = o as Drawable;
        if ((d as THREE.Mesh).isMesh || (d as THREE.Points).isPoints || (d as THREE.Line).isLine) left.push(d);
      });
      if (!left.length) return Promise.resolve();
      // As with compileAhead, release a waiting layer if frames stop. It
      // can still upload on its first visible draw when painting resumes.
      return new Promise<void>(resolve => {
        const upload = { left, done: () => { clearTimeout(timer); resolve(); } };
        const timer = setTimeout(() => {
          const i = uploads.indexOf(upload);
          if (i >= 0) uploads.splice(i, 1);
          resolve();
        }, AHEAD_TIMEOUT_MS);
        uploads.push(upload);
      });
    },
    compileAhead(root, planes) {
      const todo: Drawable[] = [];
      const seen = new Set<THREE.Material>();
      // One object per uncompiled material.
      root.traverse(o => {
        if (!isDrawable(o)) return;
        const fresh = materials(o).filter(m => wanted(m) && !seen.has(m));
        if (!fresh.length) return;
        for (const m of fresh) seen.add(m);
        todo.push(o);
      });
      if (!todo.length) return undefined;
      return new Promise<void>(resolve => {
        const a: Ahead = { root, todo, planes, done: () => { clearTimeout(timer); resolve(); } };
        const timer = setTimeout(() => { const i = aheads.indexOf(a); if (i >= 0) aheads.splice(i, 1); resolve(); }, AHEAD_TIMEOUT_MS);
        aheads.push(a);
      });
    },
    dispose() {
      for (const a of aheads.splice(0)) a.done();
      target.dispose();
      for (const m of scratchMaps.values()) m.dispose();
      scratchMaps.clear();
      queue = [];
      depthQueue = [];
      // Nothing will draw them now; let waiters go on.
      for (const u of uploads.splice(0)) u.done();
    },
  };
}
