import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { parseEastCap, perf, ROUTES, targetBytes, textureBytes } from './perf';
import { bounds } from '../square-board/sections';

describe('perf', () => {
  it('reads &eastcap= as a row count or all, and nothing else', () => {
    expect(parseEastCap('4')).toBe(4);
    expect(parseEastCap('all')).toBe(Infinity);
    for (const v of [null, '', '0', '-1', '2.5', 'ALL', 'x']) expect(parseEastCap(v)).toBeNull();
  });

  it('measures fps and frame-time percentiles from rAF stamps', () => {
    // 60 frames at 20 ms, then one 100 ms hitch.
    let ts = 100000;
    for (let i = 0; i < 60; i++) perf.frame((ts += 20), 1, 2);
    perf.frame((ts += 100), 1, 2);
    const f = perf.fps(10000);
    expect(f.p50).toBe(20);
    expect(f.max).toBe(100);
    expect(f.fps).toBeCloseTo((60 * 1000) / (59 * 20 + 100), 0);
    expect(f.updateP50).toBe(1);
    expect(f.renderP50).toBe(2);
  });

  it('marks ready only once colour is revealed and a frame has drawn', () => {
    perf.phase('city:revealed');
    expect(perf.phases.some(p => p.name === 'ready')).toBe(false);
    perf.phase('city:first-frame');
    expect(perf.phases.filter(p => p.name === 'ready')).toHaveLength(1);
    // A second City open gets its own ready.
    perf.phase('city:open');
    perf.phase('city:first-frame');
    expect(perf.phases.filter(p => p.name === 'ready')).toHaveLength(1);
    perf.phase('city:revealed');
    expect(perf.phases.filter(p => p.name === 'ready')).toHaveLength(2);
  });

  it('estimates texture bytes with mipmaps and render targets without', () => {
    const t = new THREE.DataTexture(new Uint8Array(256 * 128 * 4), 256, 128);
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    expect(textureBytes(t)).toEqual({ gpu: Math.round(256 * 128 * 4 * 4 / 3), cpu: 256 * 128 * 4 });
    t.minFilter = THREE.LinearFilter;
    expect(textureBytes(t).gpu).toBe(256 * 128 * 4);
    const rt = new THREE.WebGLRenderTarget(100, 50, { type: THREE.HalfFloatType });
    expect(targetBytes(rt)).toBe(100 * 50 * 8 + 100 * 50 * 4);
  });
});

describe('route:eastseams', () => {
  it('crosses the S4/S5 and S7/S8 row edges on its way south, inside the strip', () => {
    const { path } = ROUTES.eastseams, [from, to] = path.slice(-2);
    expect(from[0]).toBe(to[0]);
    for (const [north, south] of [['east-s4', 'east-s5'], ['east-s7', 'east-s8']] as const) {
      const edge = bounds[north].maxZ;
      expect(edge).toBe(bounds[south].minZ);
      expect(from[1]).toBeLessThan(edge);
      expect(to[1]).toBeGreaterThan(edge);
      expect(from[0]).toBeGreaterThan(bounds[north].minX);
      expect(from[0]).toBeLessThan(bounds[north].maxX);
    }
  });
});

describe('perf.captureDraws', () => {
  it('rows sum to the frame total, and unnamed meshes in different categories stay apart', async () => {
    const scene = new THREE.Scene();
    const mesh = (tris: number, name = '') => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris * 9), 3));
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial());
      m.name = name;
      return m;
    };
    const buildings = new THREE.Group(), terrain = new THREE.Group(), transport = new THREE.Group();
    buildings.add(mesh(100), mesh(40, 'Tower'));
    terrain.add(mesh(70));
    transport.add(mesh(30));
    // A range-limited mesh: only its drawRange counts.
    const ranged = mesh(50, 'Ranged');
    ranged.geometry.setDrawRange(0, 30);
    transport.add(ranged);
    scene.add(buildings, terrain, transport);
    const roots = new Map<THREE.Object3D, 'buildings' | 'terrain' | 'transport'>([[buildings, 'buildings'], [terrain, 'terrain'], [transport, 'transport']]);
    let drawn = 0;
    const camera = new THREE.PerspectiveCamera();
    const renderer = {
      renderBufferDirect(_c: unknown, _s: unknown, g: THREE.BufferGeometry, ..._rest: unknown[]) { drawn += Math.min(g.drawRange.count, g.attributes.position.count) / 3; },
      frame() { scene.traverseVisible(o => { const m = o as THREE.Mesh; if (m.isMesh) renderer.renderBufferDirect(camera, scene, m.geometry, m.material, m, null); }); },
    };
    const raf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => { setTimeout(() => { cb(0); drawn = 0; renderer.frame(); }, 0); return 0; }) as typeof requestAnimationFrame;
    const ctx = { renderer: renderer as unknown as THREE.WebGLRenderer, scene, roots: () => roots, post: () => [], quality: 'low' };
    vi.stubGlobal('location', { href: 'http://test/', search: '' });
    vi.stubGlobal('screen', { width: 1, height: 1 });
    vi.stubGlobal('innerWidth', 1);
    vi.stubGlobal('innerHeight', 1);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    perf.attach(ctx);
    try {
      const c = await perf.captureDraws() as { total: { tri: number }; byCategory: Record<string, { tri: number }>; top: { cat: string; path: string; tri: number }[] };
      expect(c.total.tri).toBe(250);
      expect(c.total.tri).toBe(drawn);
      expect(Object.values(c.byCategory).reduce((a, b) => a + b.tri, 0)).toBe(c.total.tri);
      expect(c.byCategory).toMatchObject({ buildings: { tri: 140 }, terrain: { tri: 70 }, transport: { tri: 40 } });
      // Every row belongs to one category, and the two unnamed meshes don't merge.
      const unnamed = c.top.filter(r => r.path.includes('unnamed'));
      expect(new Set(unnamed.map(r => r.cat)).size).toBe(unnamed.length);
      expect(c.top.reduce((a, r) => a + r.tri, 0)).toBe(c.total.tri);
    } finally {
      perf.detach(ctx);
      globalThis.requestAnimationFrame = raf;
    }
  });
});

describe('perf overlay', () => {
  it('makes no synchronous GL queries after the first renderer read', () => {
    // getParameter, getExtension, getError and readPixels are synchronous round trips to the GPU
    // process; the overlay repaints every 0.5 s, so any of them there stalls a frame (#506).
    const calls: string[] = [];
    const gl = new Proxy({}, {
      get: (_t, k) => typeof k === 'string' && /^(getParameter|getExtension|getError|readPixels|getSupportedExtensions)$/.test(k)
        ? (...a: unknown[]) => { calls.push(k); return k === 'getExtension' ? { UNMASKED_RENDERER_WEBGL: 1 } : (a.length ? 'gpu' : null); }
        : 0,
    });
    const renderer = {
      getContext: () => gl, getPixelRatio: () => 1, domElement: { width: 1, height: 1 },
      info: { render: { calls: 0, triangles: 0, points: 0, lines: 0 }, memory: { geometries: 0 }, programs: [] },
      shadowMap: { enabled: false, autoUpdate: false },
    } as unknown as THREE.WebGLRenderer;
    const ctx = { renderer, scene: new THREE.Scene(), roots: () => new Map(), post: () => [], quality: 'high' };
    vi.stubGlobal('location', { href: 'http://test/', search: '' });
    vi.stubGlobal('screen', { width: 1, height: 1 });
    vi.stubGlobal('innerWidth', 1);
    vi.stubGlobal('innerHeight', 1);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    perf.attach(ctx);
    try {
      perf.report(false);
      const first = calls.length;
      for (let i = 0; i < 5; i++) perf.report(false);
      expect(calls.length).toBe(first);
    } finally {
      perf.detach(ctx);
      vi.unstubAllGlobals();
    }
  });
});

describe('perf.run load settling', () => {
  it.each([6000, 5000])('waits for matching geometry and area checks with a %d ms deadline', async maxWaitMs => {
    vi.useFakeTimers();
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', { title: '' });
    vi.stubGlobal('location', { href: 'http://test/' });
    vi.stubGlobal('screen', { width: 1, height: 1 });
    vi.stubGlobal('innerWidth', 1);
    vi.stubGlobal('innerHeight', 1);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const info = {
      render: { calls: 1, triangles: 100, points: 0, lines: 0 },
      memory: { geometries: 10, textures: 0 },
      programs: [{}],
    };
    let areas = ['downtown', 'midtown'];
    const renderer = {
      info, getPixelRatio: () => 1, domElement: { width: 1, height: 1 },
      shadowMap: { enabled: false, autoUpdate: false },
    } as unknown as THREE.WebGLRenderer;
    const ctx = { renderer, areas: () => areas, scene: new THREE.Scene(), roots: () => new Map(), post: () => [], quality: 'low' };
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    perf.attach(ctx);
    try {
      perf.phase('ready');
      perf.phase('city:prewarmed');
      setInterval(() => perf.frame(performance.now(), 0, 0, 100), 50);
      setTimeout(() => { info.memory.geometries = 12; }, 1800);
      // Equal area count, different identities. Reordering the same set later changes nothing.
      setTimeout(() => { areas = ['downtown', 'auburn']; }, 3350);
      setTimeout(() => { areas.reverse(); }, 4600);
      const result = perf.run({ quietMs: 0, maxWaitMs, sampleMs: 500 });
      await vi.advanceTimersByTimeAsync(6500);
      const { summary } = await result;
      expect(summary.sampleLoad).toMatchObject({ geometries: 12, areas: ['auburn', 'downtown'] });
      expect(summary.settled).toBe(maxWaitMs === 6000);
      if (summary.settled) expect(summary.sampleLoad!.frame).toBeGreaterThanOrEqual(5500);
      else expect(summary.settleError).toContain('load did not settle in 5s');
    } finally {
      perf.detach(ctx);
      log.mockRestore();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
