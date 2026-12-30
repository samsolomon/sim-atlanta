import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Line } from '../vignette/geom';
import { busMaterial } from '../vignette/xcelsior';
import { CityGhosts, GHOST, GHOST_SCALE, lenoxIslandLevel, platformLevel, trackLevel, tunnelLevel } from './ghosts';
import { carCover, CityTrains, routeLevel, TRACK_WINDOW } from './trains';
import { VehicleFollow } from './vehicle-follow';
import { xrayTarget } from './xray';

const M = 6371000 * Math.PI / 180;
const bounds = { minX: -600, maxX: 600, minZ: -100, maxZ: 100 };
const manifest = { name: 'mouth', origin: { lon: 0, lat: 0 }, bounds, notes: '', sources: [], profiles: { track: { s0: 0, step: 1, z: [-12] } } };
/** A straight line along x, s = x + 600; open to the sky west of x = 0, tunnel east of it. */
const line = new Line([[-600, 0], [600, 0]]);
const intoTunnel = { line, elev: (s: number) => (s < 600 ? 0 : -12), openToSky: (s: number) => s < 600 };

function train(id: string, x: number, cars = 4, heading = 90) {
  return { id, routeId: 'blue', pathId: 'track', heading, lon: x / M, lat: 0,
    s: { value: x + 600, tier: 'scheduled' as const, source: 'test', asOf: '' }, headsign: '', vehicleType: 'rail',
    lengthM: { value: cars * 23, tier: 'illustrative' as const, source: 'test', asOf: '' } };
}

function setup() {
  const edges = Array.from({ length: 4 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
  const trains = new CityTrains([intoTunnel], manifest, bounds, new Map([['blue', '#0075b2']]), edges);
  const ghosts = new CityGhosts();
  trains.ghosts = ghosts;
  const cab = () => ghosts.batch('cq400 cab', () => new THREE.BufferGeometry(), edges, 64);
  const mid = () => ghosts.batch('cq400 middle', () => new THREE.BufferGeometry(), edges, 192);
  const run = (states: ReturnType<typeof train>[]) => { ghosts.begin(); trains.update(states, 0); ghosts.end(); };
  /** Every ghost car this frame: world centre x, level and clip. */
  const ghostCars = () => [cab(), mid()].flatMap(b => Array.from({ length: b.n }, (_, i) => {
    const m = new THREE.Matrix4();
    b.mesh.getMatrixAt(i, m);
    const clip = new THREE.Vector4().fromArray(b.mesh.geometry.getAttribute('aGhostClip').array as Float32Array, i * 4);
    return { x: new THREE.Vector3().setFromMatrixPosition(m).x, level: Math.round((b.mesh.geometry.getAttribute('aGhost').array[i] as number) * GHOST_SCALE), clip };
  }));
  const drawn = (id = 't') => trains.group.children.filter(c => c.visible && c.userData.trainId === id);
  return { trains, ghosts, run, ghostCars, drawn, edges };
}

describe('Ghost underground classification', () => {
  it('sorts a car into open, straddling a mouth (with the mouth found) or hidden', () => {
    expect(carCover(intoTunnel, 500)).toEqual({ kind: 'open' });
    const straddle = carCover(intoTunnel, 605);
    expect(straddle.kind).toBe('straddle');
    if (straddle.kind === 'straddle') {
      expect(straddle.mouth).toBeCloseTo(600, 3);
      expect(straddle.ahead).toBe(true);
    }
    expect(carCover(intoTunnel, 700)).toEqual({ kind: 'hidden' });
    // Coming out of the tunnel the other way: hidden behind (toward −s).
    const out = carCover({ line, elev: () => 0, openToSky: (s: number) => s > 600 }, 595);
    expect(out.kind === 'straddle' && !out.ahead && Math.abs(out.mouth - 600) < 1e-3).toBe(true);
    // Past the line's ends nothing is hidden: no ghost beyond the drawn track.
    expect(carCover({ line, elev: () => 0, openToSky: () => true }, 1199).kind).toBe('open');
  });

  it('ranks tunnel depth from the schematic profile, deeper fainter', () => {
    expect(tunnelLevel(-5)).toBe(GHOST.tunnel);
    expect(tunnelLevel(-10)).toBeLessThan(tunnelLevel(-16));
    expect(tunnelLevel(-16)).toBeLessThan(tunnelLevel(-22));
    expect(tunnelLevel(-200)).toBe(GHOST.tunnelDeepest);
    expect(trackLevel(0, 200)).toBe(GHOST.track);
    expect(trackLevel(200, 200)).toBe(GHOST.trackFaintest);
    expect(trackLevel(50, 200)).toBeLessThan(trackLevel(150, 200));
  });

  it('ghosts only the selected train (Sam, 2026-11-29): an unselected one never, the selected one every car', () => {
    const { trains, run, ghostCars, drawn } = setup();
    const units = 4, pitch = 23.8;
    for (let x = -120; x <= 160; x += 4) {
      trains.xrayId = null;
      run([train('t', x, units)]);
      expect(ghostCars(), `unselected at ${x}`).toHaveLength(0);
      trains.xrayId = 't';
      run([train('t', x, units)]);
      const ghosts = ghostCars();
      expect(ghosts, `selected at ${x}`).toHaveLength(units);
      // Every car of the selected train, open or buried; open ones are drawn too.
      for (let i = 0; i < units; i++) {
        const c = x + ((units - 1) / 2 - i) * pitch;
        expect(ghosts.some(g => Math.abs(g.x - c) < 0.5)).toBe(true);
        if (c + 11.45 < 0) expect(drawn().some(d => Math.abs(d.position.x - c) < 0.5)).toBe(true);
      }
    }
  });

  it("draws a ghosted train's whole underground route, both tracks, portal to portal", () => {
    const { trains, run, ghosts, edges } = setup();
    const dashes = () => {
      const b = ghosts.track(edges);
      return Array.from({ length: b.n }, (_, i) => {
        const m = new THREE.Matrix4();
        b.mesh.getMatrixAt(i, m);
        return new THREE.Vector3().setFromMatrixPosition(m);
      });
    };
    trains.eye.set(300, 400, 300);
    trains.xrayId = 't';
    run([train('t', 200, 4)]);
    const d = dashes();
    // The tunnel runs from x = 0 (the mouth) to the line's end at 600: every 10 m, on both tracks.
    expect(d.every(p => p.x >= 0)).toBe(true);
    expect(Math.min(...d.map(p => p.x))).toBeLessThan(10);
    expect(Math.max(...d.map(p => p.x))).toBeGreaterThan(590);
    expect(new Set(d.map(p => Math.round(p.z * 10))).size).toBe(2);
    expect(d.length).toBeGreaterThan(110);
    // Deselected: no route, no ghost.
    trains.xrayId = null;
    run([train('t', 200, 4)]);
    expect(trains.ghostedRoutes.size).toBe(0);
    expect(ghosts.track(edges).n).toBe(0);
  });

  it("shows the route's other tunnels from its shapes, where none of its trains is yet", () => {
    const edges = Array.from({ length: 4 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
    // A second tunnel 60 m south (z = 60), all hidden, joined to the first by the route's shape.
    const south = { line: new Line([[-500, 60], [500, 60]]), elev: () => -14, openToSky: () => false };
    const make = (paths: boolean) => {
      const trains = new CityTrains([intoTunnel, south], manifest, bounds, new Map([['blue', '#0075b2']]), edges);
      const ghosts = new CityGhosts();
      trains.ghosts = ghosts;
      trains.eye.set(0, 400, 0);
      trains.xrayId = 't';
      if (paths) trains.setRoutePaths([{ routeId: 'blue', coords: [-590 / M, 0, 590 / M, 0, 480 / M, -60 / M, -480 / M, -60 / M] },
        { routeId: 'gold', coords: [0, 0, 1 / M, 0] }]);
      ghosts.begin(); trains.update([train('t', 200, 4)], 0); ghosts.end();
      const b = ghosts.track(edges);
      return Array.from({ length: b.n }, (_, i) => { const m = new THREE.Matrix4(); b.mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); });
    };
    // Only the train's own tunnel without shapes; both with them.
    expect(make(false).some(p => p.z > 40)).toBe(false);
    const d = make(true);
    expect(d.filter(p => p.z > 40).length).toBeGreaterThan(150);
    expect(d.some(p => Math.abs(p.z) < 5 && p.x > 500)).toBe(true);
  });

  it('draws one copy of a tunnel two alignments of the route share (4 m apart)', () => {
    const edges = Array.from({ length: 4 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
    const twin = { line: new Line([[-600, 4], [600, 4]]), elev: intoTunnel.elev, openToSky: intoTunnel.openToSky };
    const count = (both: boolean) => {
      const trains = new CityTrains([intoTunnel, twin], manifest, bounds, new Map([['blue', '#0075b2'], ['gold', '#d4a017']]), edges);
      const ghosts = new CityGhosts();
      trains.ghosts = ghosts;
      trains.eye.set(300, 400, 300);
      trains.xrayId = 't';
      // The selected train's route runs on one alignment, or (its shapes) on both.
      if (both) (trains as unknown as { routeAlignments: Map<string, Set<unknown>> }).routeAlignments.set('blue', new Set([twin]));
      ghosts.begin(); trains.update([train('t', 200, 4)], 0); ghosts.end();
      return { dashes: ghosts.track(edges).n, alignments: (trains as unknown as { routeAlignments: Map<string, Set<unknown>> }).routeAlignments.get('blue')!.size };
    };
    const one = count(false), two = count(true);
    expect(two.alignments).toBe(2);
    expect(two.dashes).toBe(one.dashes);
  });

  it('keeps a tunnel whose only twin beside it is open there (east and west halves)', () => {
    const edges = Array.from({ length: 4 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
    // Blue hidden east of x = 0 (as intoTunnel); gold 4 m beside it, hidden only west of x = 0.
    const west = { line: new Line([[-600, 4], [600, 4]]), elev: (s: number) => (s < 600 ? -12 : 0), openToSky: (s: number) => s >= 600 };
    const trains = new CityTrains([intoTunnel, west], manifest, bounds, new Map([['blue', '#0075b2'], ['gold', '#d4a017']]), edges);
    const ghosts = new CityGhosts();
    trains.ghosts = ghosts;
    trains.eye.set(0, 400, 0);
    trains.xrayId = 't';
    (trains as unknown as { routeAlignments: Map<string, Set<unknown>> }).routeAlignments.set('blue', new Set([west]));
    ghosts.begin(); trains.update([train('t', 200, 4)], 0); ghosts.end();
    const b = ghosts.track(edges);
    const xs = Array.from({ length: b.n }, (_, i) => { const m = new THREE.Matrix4(); b.mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m).x; });
    expect(xs.some(x => x < -100)).toBe(true);
    expect(xs.some(x => x > 100)).toBe(true);
  });

  it('moves the route when its track is replaced, the camera still', () => {
    const { trains, run, ghosts, edges } = setup();
    const ys = () => { const b = ghosts.track(edges); return Array.from({ length: b.n }, (_, i) => { const m = new THREE.Matrix4(); b.mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m).y; }); };
    trains.eye.set(300, 400, 300);
    trains.xrayId = 't';
    run([train('t', 200, 4)]);
    const before = Math.min(...ys());
    trains.setTracks([{ ...intoTunnel, elev: (s: number) => (s < 600 ? 0 : -30) }], bounds);
    run([train('t', 200, 4)]);
    expect(Math.min(...ys())).toBeLessThan(before - 10);
  });

  it('fades the selected train’s route with distance from the eye, at the strong step', () => {
    expect(routeLevel(100, false)).toBe(GHOST.track + 1);
    expect(routeLevel(100, true)).toBe(GHOST.track);
    expect(routeLevel(1000, false)).toBeGreaterThan(routeLevel(500, false));
    expect(routeLevel(1e5, false)).toBe(GHOST.trackFaintest);
    const { trains, run, ghosts, edges } = setup();
    trains.eye.set(-600, 300, 0); // the tunnel spans 600–1300 m from here
    trains.xrayId = 't';
    run([train('t', 200, 4)]);
    const b = ghosts.track(edges);
    const codes = Array.from({ length: b.n }, (_, i) => Math.round((b.mesh.geometry.getAttribute('aGhost').array[i] as number) * GHOST_SCALE));
    expect(Math.max(...codes)).toBeGreaterThan(Math.min(...codes));
    trains.eye.set(600, 50, 0);
    run([train('t', 200, 4)]);
    const near = Array.from({ length: b.n }, (_, i) => Math.round((b.mesh.geometry.getAttribute('aGhost').array[i] as number) * GHOST_SCALE));
    expect(Math.min(...near)).toBe(GHOST.track);
  });

  it('x-rays every car of the selected train, open or buried, unclipped', () => {
    const { trains, run, ghostCars } = setup();
    trains.xrayId = 'sel';
    run([train('sel', -40, 4), train('other', 300, 4)]);
    const g = ghostCars();
    const x = g.filter(c => c.level === GHOST.xrayTrain);
    expect(x).toHaveLength(4);
    expect(x.every(c => c.clip.x === 0 && c.clip.w === 1)).toBe(true);
    // Its centreline for ink's self test: both ends of each car, one polyline from lead to tail.
    expect(trains.xrayPoints).toHaveLength(8);
    const xs = trains.xrayPoints.map(p => p.x);
    expect(xs).toEqual([...xs].sort((a, b) => b - a));
    // The other train, in tunnel but unselected, draws no ghost.
    expect(g.filter(c => c.level !== GHOST.xrayTrain)).toHaveLength(0);
  });

  it('adds nothing without a ghost layer (?perf&ghost=off)', () => {
    const edges = [new THREE.Plane()];
    const trains = new CityTrains([intoTunnel], manifest, bounds, new Map([['blue', '#0075b2']]), edges);
    trains.update([train('t', 200, 4)], 0);
    expect(trains.ghostCars).toBe(0);
    expect(trains.surfaceCars).toBe(0);
  });
});

describe('X-ray target hand-off', () => {
  it('follows the followed vehicle, through a tier handoff, then falls back to the selection', () => {
    const follow = new VehicleFollow();
    const card = { kind: 'train' as const, id: 'timetable-trip' };
    expect(xrayTarget(follow.vehicle, card)).toEqual({ kind: 'train', id: 'timetable-trip' });
    follow.start({ kind: 'train', id: 'timetable-trip', pathId: 'p', tier: 'scheduled' });
    follow.frame({ id: 'timetable-trip', pathId: 'p', tier: 'scheduled', routeId: 'r', heading: 90, x: 0, z: 0, cars: [{ x: 0, z: 0 }], hidden: null },
      { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 }, 0, false);
    // Live rail replaces the timetable trip: follow hands the camera to the matched live train.
    follow.handoff([{ id: 'live-7', pathId: 'p', tier: 'live', routeId: 'r', heading: 92, x: 40, z: 0, cars: [], hidden: 'underground' }]);
    expect(xrayTarget(follow.vehicle, card)).toEqual({ kind: 'train', id: 'live-7' });
    follow.stop();
    expect(xrayTarget(follow.vehicle, card)).toEqual({ kind: 'train', id: 'timetable-trip' });
    expect(xrayTarget(follow.vehicle, null)).toBeNull();
  });

  it('covers buses, and never freight', () => {
    expect(xrayTarget(undefined, { kind: 'bus', id: 'marta:bus:1' })).toEqual({ kind: 'bus', id: 'marta:bus:1' });
    expect(xrayTarget({ kind: 'bus', id: 'marta:bus:2', tier: 'live' }, null)).toEqual({ kind: 'bus', id: 'marta:bus:2' });
    expect(xrayTarget({ kind: 'freight', id: 'f', tier: 'illustrative' }, { kind: 'bus', id: 'b' })).toBeNull();
    expect(xrayTarget(undefined, { kind: 'freight', id: 'f', line: '', railroad: '', consist: '', lead: 0 } as never)).toBeNull();
  });
});

describe('Ghost draw', () => {
  it('shares the bus program: same custom key and defines, depth test off, opaque', () => {
    const ghosts = new CityGhosts();
    const edges = Array.from({ length: 4 }, () => new THREE.Plane());
    const m = ghosts.batch('k', () => new THREE.BoxGeometry(), edges, 2).mesh.material as THREE.MeshLambertMaterial;
    const bus = busMaterial({ value: 0 });
    expect(m.customProgramCacheKey()).toBe(bus.customProgramCacheKey());
    expect([m.type, m.vertexColors, m.side, m.transparent, m.blending, m.flatShading]).toEqual([bus.type, bus.vertexColors, bus.side, bus.transparent, bus.blending, bus.flatShading]);
    expect(m.clippingPlanes).toBe(edges);
    expect([m.depthTest, m.depthWrite]).toEqual([false, false]);
  });

  it('draws only when armed and restores every GL state it changes by hand', () => {
    const ghosts = new CityGhosts();
    const geometry = new THREE.BoxGeometry();
    ghosts.begin();
    ghosts.batch('k', () => geometry, [], 4).add(new THREE.Matrix4(), GHOST.tunnel);
    ghosts.end();
    const calls: string[] = [];
    const gl = new Proxy({ BLEND_EQUATION_RGB: 1, BLEND_EQUATION_ALPHA: 2, COLOR_CLEAR_VALUE: 3, FUNC_ADD: 10, MIN: 11, BLEND: 12, COLOR_BUFFER_BIT: 13 } as Record<string, unknown>, {
      get: (t, k: string) => k in t ? t[k] : (...a: unknown[]) => {
        calls.push(`${k}(${a.join(',')})`);
        if (k === 'getParameter') return a[0] === 3 ? new Float32Array([0.1, 0.2, 0.3, 1]) : 32774;
      },
    });
    const renderer = { getContext: () => gl, state: { setBlending: vi.fn(), buffers: { color: { setMask: vi.fn(), setClear: vi.fn() } } }, renderBufferDirect: vi.fn(() => { calls.push('draw'); }) } as unknown as THREE.WebGLRenderer;
    const camera = new THREE.PerspectiveCamera();
    ghosts.draw(renderer, new THREE.Scene(), camera);
    expect(renderer.renderBufferDirect).not.toHaveBeenCalled();
    ghosts.armed = true;
    ghosts.draw(renderer, new THREE.Scene(), camera);
    expect(renderer.renderBufferDirect).toHaveBeenCalledTimes(1);
    expect(ghosts.armed).toBe(false);
    expect(calls).toContain('colorMask(false,false,false,true)');
    // Overlaps keep the lowest code: blending on with MIN on alpha before the batch draws.
    const at = (c: string) => calls.indexOf(c);
    expect(at('enable(12)')).toBeGreaterThan(-1);
    expect(at('blendEquationSeparate(10,11)')).toBeGreaterThan(at('enable(12)'));
    expect(at('draw')).toBeGreaterThan(at('blendEquationSeparate(10,11)'));
    expect(at('disable(12)')).toBeGreaterThan(at('draw'));
    expect(calls.filter(c => c !== 'draw').slice(-3)).toEqual(['disable(12)', 'blendEquation(10)', 'colorMask(true,true,true,true)']);
    expect(calls.some(c => c.startsWith('getParameter'))).toBe(false);
  });
});

describe('Ghost platforms (Sam, 2026-11-28)', () => {
  it('keeps the Lenox fill behind every train and preserves the original depth for ink', () => {
    for (let h = 0; h >= -45; h--) {
      const code = lenoxIslandLevel(h);
      expect(code).toBeGreaterThan(GHOST.freightTrack);
      expect(code).toBeLessThan(GHOST.track);
      expect(9 + 2 * (code - 29)).toBe(platformLevel(h));
    }
  });

  const station = { slug: 's', name: 'S', level: 'L', lines: [], layout: 'combined' as const, centre: [300, 0] as [number, number],
    bearing: 90, lengthM: 183, widthM: 17.2, depthM: 25, trackSpacingM: 8.7, stops: [] };
  function stationSetup() {
    const s = setup();
    // Fixtures place stations in scene metres: lon/lat are x/z for this projector.
    (s.trains as unknown as { project: (lon: number, lat: number) => [number, number] }).project = (lon, lat) => [lon * M, -lat * M];
    s.trains.setStations([{ ...station, centre: [300 / M, 0] }]);
    return s;
  }
  const platformCodes = (ghosts: CityGhosts, edges: THREE.Plane[]) => {
    const b = ghosts.platforms(edges);
    return Array.from({ length: b.n }, (_, i) => Math.round((b.mesh.geometry.getAttribute('aGhost').array[i] as number) * GHOST_SCALE));
  };

  it('shows the selected train’s station, island and both sides, at its depth', () => {
    const { trains, run, ghosts, edges, ghostCars } = stationSetup();
    trains.xrayId = 't';
    run([train('t', 250, 4)]);
    const codes = platformCodes(ghosts, edges);
    expect(trains.platformSegments).toBe(codes.length);
    expect(codes.length).toBe(3 * 30); // island + two sides, 6 m segments over 183 m
    expect(new Set(codes).size).toBe(1);
    expect(codes[0]).toBe(platformLevel(-25));
    // The selected train at the platform: x-rayed (its depth is in its pose, not its code).
    const atPlatform = ghostCars().filter(c => Math.abs(c.x - 300) < 60);
    expect(atPlatform.length).toBeGreaterThan(0);
    expect(atPlatform.every(c => c.level === GHOST.xrayTrain)).toBe(true);
  });

  it('shows a route’s stations only with the selected train, from wherever it is', () => {
    const { trains, run } = stationSetup();
    run([train('t', 250, 4)]); // in tunnel at the station, unselected: nothing
    expect(trains.platformSegments).toBe(0);
    trains.xrayId = 't';
    run([train('t', -300, 4)]); // selected, out in the open far west: its route and station show
    expect(trains.platformSegments).toBeGreaterThan(0);
  });
});

describe('Ghost route chunks (CPU)', () => {
  it('reuses the route until the eye moves a cell, and uploads nothing for an unchanged set', () => {
    const { trains, ghosts, edges } = setup();
    const run = (x: number) => { ghosts.begin(); trains.update([train('t', x, 4)], 0); ghosts.end(); };
    trains.eye.set(300, 400, 300);
    trains.xrayId = 't';
    run(200);
    const b = ghosts.track(edges);
    const version = b.mesh.instanceMatrix.version;
    run(205); // the train moves; the eye doesn't: same route, nothing uploaded
    expect(b.mesh.instanceMatrix.version).toBe(version);
    trains.eye.x += 100; // the eye moves cells: codes recomputed and uploaded
    run(205);
    expect(b.mesh.instanceMatrix.version).toBeGreaterThan(version);
    // The group moving (a terrain-anchored board) rebuilds in world space and uploads again.
    const v2 = b.mesh.instanceMatrix.version;
    trains.group.position.y += 20;
    run(205);
    expect(b.mesh.instanceMatrix.version).toBeGreaterThan(v2);
    // Follow frames the consist where it's drawn.
    expect(trains.drawnCentre('t')?.x).toBeCloseTo(205, 1);
  });
});
