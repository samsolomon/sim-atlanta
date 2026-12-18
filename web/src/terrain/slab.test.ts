import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCongressCenter } from '../city/congress-center';
import fixture from '../city/fixtures/gulch-slab.json';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import type { TransportRun } from './transport-data';
import { hideCovered, lowerService, movedToRamp, onSlab, paintBelow, reject, roadOnSlab, slab, slabApplies, slabAt, slabBounds, slabCovers, slabEdges, slabMapArea, slabPaint, slabTop, wallStations } from './slab';
import { createSurfaceTransport } from './transport';
import { pointInRing, segDist, type P2 } from '../vignette/geom';

const shipped = slab.on;
const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'ground.json', 'ground.i16'].every(f => existsSync(resolve(dir, f)));
const json = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
const flat = fixture.slabs.filter(s => !('ys' in s));
afterEach(() => { reject.on = true; slab.on = shipped; vi.unstubAllGlobals(); });

describe('the Gulch deck as a built slab', () => {
  it('ships on for the pinned grid only and can be switched off', () => {
    expect(shipped).toBe(true);
    expect(slabApplies({ sha256: fixture.gridSha256 })).toBe(true);
    expect(slabApplies({ sha256: 'rebuilt terrain' })).toBe(false);
    slab.on = false;
    expect(slabApplies({ sha256: fixture.gridSha256 })).toBe(false);
  });

  it('bounds the deck paint while keeping whole crossings and enclosing polygons', () => {
    const cross = { cls: 'tertiary', pts: [[-950, -350], [900, -350]] as P2[] };
    const outside = { cls: 'service', pts: [[0, 10], [40, 60]] as P2[] };
    const block = { rings: [[[-990, -900], [-990, 50], [100, 50], [100, -900]] as P2[]] };
    const city = { roads: [cross, outside], ground: [block, { rings: [outside.pts] }] };
    const local = slabMapArea(city);
    expect(local.roads).toEqual([cross]);
    expect(local.ground).toEqual([block]);
    expect(city.roads).toHaveLength(2);
  });

  // A lidar scan reads roofs and canopies too: print and bound the highest terrace.
  it('stands nothing above the deck heights the lidar shows', () => {
    const levels = flat.map(s => s.y).sort((a, b) => a - b);
    expect(levels[0]).toBeGreaterThan(-6);
    expect(levels.at(-1)).toBeLessThanOrEqual(3);
  });

  it.skipIf(!staged)('is made for the staged grid, and covers the lawn Sam circled west of the arena', () => {
    const m = json('ground.json');
    expect((fixture as { gridSha256: string }).gridSha256).toBe(m.sha256);
    expect(slabAt(-620, -380)).not.toBeNull();
    expect(slabAt(-900, -380)).toBeNull();
    const city = json('vignette.json');
    const painted = slabPaint(city);
    expect(painted.ground.filter((g: { kind: string }) => g.kind === 'slab_lawn').length).toBe(fixture.lawn.length);
    // The paint only: the data the geometry and traffic read keeps its runs.
    expect(city.terrainTransport.roads.length).toBeLessThan(painted.terrainTransport.roads.length);
    expect(painted.roads).toBe(city.roads);
  });

  // A step in the deck inks a line across the paving: one level, the arena street part of it.
  it('is one level, at the base of the ATLANTA sign, from the doors to the arena street', () => {
    expect(new Set(flat.map(s => s.y))).toEqual(new Set([-1.6]));
    for (const [x, z] of [[-689, -495], [-503, -522], [-625, -380], [-430, -277], [-280, -358]]) expect(slabAt(x, z)).toBe(-1.6);
  });

  // Where a street leaves that level it ramps down to what r28 draws there: no step at any foot.
  it.skipIf(!staged)('ramps gently onto r28\'s streets, from the arena street and Andrew Young Blvd', () => {
    slab.on = true;
    const m = json('ground.json'), city = json('vignette.json');
    const grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const ground = (x: number, z: number) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M;
    const transport = createSurfaceTransport(city, grid, ground);
    const ramps = (fixture.slabs as { ys?: number[]; rings: number[][][] }[]).filter(s => s.ys);
    const mid = (ring: number[][], i: number, j: number) => [(ring[i][0] + ring[j][0]) / 2, (ring[i][1] + ring[j][1]) / 2];
    for (const { ys, rings: [ring] } of ramps) {
      const [top, foot] = [mid(ring, 0, 3), mid(ring, 1, 2)];
      expect((ys![0] - ys![1]) / Math.hypot(foot[0] - top[0], foot[1] - top[1])).toBeLessThan(0.08);
    }
    // A piece's foot is the deck, the next piece's top, or the street r28 draws.
    const ends = ramps.filter(r => !ramps.some(o => Math.hypot(mid(o.rings[0], 0, 3)[0] - mid(r.rings[0], 1, 2)[0], mid(o.rings[0], 0, 3)[1] - mid(r.rings[0], 1, 2)[1]) < 0.5));
    // State Farm Drive joins the side of the arena ramp, checked separately below.
    expect(ends.length).toBe(6);
    for (const { rings: [ring] } of ends) {
      const [top, foot] = [mid(ring, 0, 3), mid(ring, 1, 2)];
      const [x, z] = [foot[0] + (top[0] - foot[0]) * 0.02, foot[1] + (top[1] - foot[1]) * 0.02];
      if (Math.abs(x + 531) < 1 && Math.abs(z + 238) < 1) continue;
      const cls = Math.abs(x + 527.8) < 1 && Math.abs(z + 124) < 1 ? 'service' : 'tertiary';
      const under = city.terrainTransport.roads.filter((r: { cls: string }) => r.cls === cls)
        .map((r: { kind: string }) => r.kind === 'bridge' ? transport.deckAt(x, z, r as never) : null).filter((y: number | null) => y !== null) as number[];
      expect(Math.min(...[...under, ground(x, z)].map(y => Math.abs(y - slabAt(x, z)!)))).toBeLessThan(0.35);
    }
  });

  it.skipIf(!staged).each(['low', 'high'] as const)('fits the ramps, opens State Farm Drive and keeps the six garage joins on %s', quality => {
    const m = json('ground.json'), city = json('vignette.json');
    const grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const surface = new GroundSurface(grid, quality);
    const roads: TransportRun[] = city.terrainTransport.roads;
    const garages = roads.filter(r => r.kind === 'bridge' && lowerService(r));
    expect(garages).toHaveLength(6);
    const shared = roads.filter(r => r.kind === 'bridge' && ['tertiary', 'footway'].includes(r.cls))
      .flatMap(r => r.pts.filter(([x, z]) => garages.some(g => g.pts.some(([a, b]) => x === a && z === b)))
        .map(p => ({ r, p })));
    expect(shared.filter(({ r }) => r.cls === 'tertiary')).toHaveLength(6);
    const sample = (on: boolean) => {
      slab.on = on;
      const t = createSurfaceTransport(city, grid, (x, z) => surface.sampleScene(x, z));
      if (on) {
        // Both edges of the original arena bridge used to leave their
        // parapets through State Farm Drive, even with the slab edges clear.
        const bridge = t.group.getObjectByName('Decks and embedded rails') as Mesh;
        const across = [[-532.5, -236.7], [-531, -237.4], [-529.5, -238.1],
          [-532.5, -226.8], [-531, -227.6], [-529.5, -228.4], [-525, -230.6], [-523, -231.5]];
        for (const [x, z] of across) {
          const ray = new Raycaster(new Vector3(x, 0, z), new Vector3(0, -1, 0), 0, -slabAt(x, z)!);
          expect(ray.intersectObject(bridge), `parapet at ${x},${z}`).toHaveLength(0);
        }
        for (const [x, z, cls, foot] of [[-542, -226.4, 'tertiary', -2.56], [-527.8, -124, 'service', -9.44]] as const) {
          const under = roads.filter(r => r.kind === 'bridge' && r.cls === cls)
            .map(r => t.deckAt(x, z, r)).filter(y => y !== null);
          expect(under).toHaveLength(1);
          expect(Math.abs(under[0]! - foot)).toBeLessThan(0.1);
          expect(slabAt(x, z - 0.01)).toBeCloseTo(foot, 2);
        }
      }
      const heights = [...shared, ...garages.flatMap(r => r.pts.map(p => ({ r, p })))]
        .map(({ r, p }) => t.deckAt(...p, r));
      t.dispose();
      return heights;
    };
    const before = sample(false);
    expect(before.slice(0, shared.length)).not.toContain(null);
    expect(sample(true)).toEqual(before);
  });

  it.skipIf(!staged)('keeps the east landing above the crown of the rising ground', () => {
    const m = json('ground.json'), grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    for (const [x, z] of [[-392, -455.5], [-391.5, -456], [-390.5, -457]]) {
      expect(slabAt(x, z)).toBeGreaterThan(grid.sample(x, z)! - m.vertical.sceneZeroNavd88M);
    }
  });

  it('closes the lawn notch and the apron beside both edges of State Farm Drive', () => {
    for (const [x, z] of [[-656, -270], [-659, -277], [-643, -286], [-538, -242], [-519, -248], [-510, -251]])
      expect(slabAt(x, z)).toBe(-1.6);
    expect(slabAt(-530, -244)).toBeLessThan(-2);
  });

  it('closes the last shallow stretch of the arena apron against the ramp', () => {
    const edges = new Mesh(slabEdges(() => -15, []), new MeshBasicMaterial({ side: DoubleSide }));
    const across = new Raycaster(new Vector3(-501.7, -1.64, -251), new Vector3(0, 0, -1), 0, 1.3);
    expect(across.intersectObject(edges).length).toBeGreaterThan(0);
    // Look along the carriageway just under the flat street where it
    // overlaps the top of the ramp. No concrete face crosses the lane.
    const along = new Raycaster(new Vector3(-499, -1.61, -248), new Vector3(1, 0, 0), 0, 1.5);
    expect(along.intersectObject(edges)).toHaveLength(0);
    // Andrew Young's east crest overlaps the flat deck by 20 cm.
    // No sloping concrete kerb should run across the asphalt there.
    const east = new Raycaster(new Vector3(-446.5, -1.61, -452.4), new Vector3(1, 0, 0), 0, 1.5);
    expect(east.intersectObject(edges)).toHaveLength(0);
    edges.geometry.dispose();
    edges.material.dispose();
  });

  it.skipIf(!staged)('gives State Farm Drive shoulders on both sides of the shared junction', () => {
    const roads = json('vignette.json').roads as { name: string; pts: P2[] }[];
    const node: P2 = [-530.55, -232.83];
    for (const name of ['State Farm Drive', 'Centennial Olympic Park Drive Northwest'])
      expect(roads.some(r => r.name === name && r.pts.some(([x, z]) => x === node[0] && z === node[1]))).toBe(true);
    expect(slabAt(...node)).toBeCloseTo(-2.30, 1);
    for (const [x, z] of [[-531, -245], [-530.4, -217], [-529.1, -173]]) {
      for (const side of [-3.5, 3.5]) {
        const shoulder = slabAt(x + side, z);
        expect(shoulder).not.toBeNull();
        expect(Math.abs(shoulder! - slabAt(x, z)!)).toBeLessThan(0.4);
      }
    }
  });

  it('descends State Farm Drive to the arena approach without a step or barrier', () => {
    const edges = new Mesh(slabEdges(() => -18, []), new MeshBasicMaterial());
    for (const dx of [-1.5, 0, 1.5]) {
      let last = -1.6;
      for (let i = 0; i <= 325; i++) {
        const z = -287 + i / 2;
        const x = (z < -237 ? -530 - i / 100 : -531 + (z + 237) * 3.2 / 113) + dx;
        const y = slabAt(x, z)!;
        expect(y).not.toBeNull();
        expect(Math.abs(y - last)).toBeLessThan(0.08);
        const hits = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObject(edges);
        expect(hits.some(h => h.point.y > y + 0.1)).toBe(false);
        last = y;
      }
      expect(last).toBeCloseTo(-9.4, 1);
    }
    edges.geometry.dispose();
    edges.material.dispose();
  });

  it.skipIf(!staged)('draws no bridge deck under itself, and still reads that deck\'s height', () => {
    const m = json('ground.json'), grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const ground = (x: number, z: number) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M;
    // Drawn faces under the middle of the arena street (clear of its ground), and r28's deck height there.
    const [x, z] = [-358, -300];
    const run = (on: boolean) => {
      slab.on = on;
      const city = json('vignette.json'), transport = createSurfaceTransport(city, grid, ground);
      const mesh = transport.group.getObjectByName('Decks and embedded rails') as Mesh;
      const ray = new Raycaster(new Vector3(x, -1.7, z), new Vector3(0, -1, 0), 0, -1.7 - ground(x, z) - 1.5);
      const decks = city.terrainTransport.roads.filter((r: { kind: string }) => r.kind === 'bridge')
        .map((r: never) => transport.deckAt(x, z, r)).filter((y: number | null) => y !== null) as number[];
      return { hits: ray.intersectObject(mesh).length, deck: Math.max(...decks) };
    };
    const before = run(false), after = run(true);
    expect(slabCovers(x, before.deck, z, ground)).toBe(true);
    expect(before.hits).toBeGreaterThan(0);
    expect(after.hits).toBe(0);
    expect(after.deck).toBe(before.deck);
  });

  it('stands what moves on the deck, and leaves tunnels and higher ways alone', () => {
    const manifest = { sha256: (fixture as { gridSha256: string }).gridSha256 };
    const ground = () => -12, road = (_x: number, _z: number, r: { tunnel?: boolean; y: number }) => r.y;
    slab.on = false;
    expect(onSlab(manifest, ground)).toBe(ground);
    slab.on = true;
    const stood = onSlab(manifest, ground), driven = roadOnSlab(manifest, road);
    expect([stood(-625, -380), stood(0, 0)]).toEqual([-1.6, -12]);
    expect(driven(-625, -380, { y: -12 })).toBe(-1.6);
    expect(driven(-625, -380, { y: -12, tunnel: true })).toBe(-12);
    expect(driven(-625, -380, { y: 3 })).toBe(3);
    expect(driven(0, 0, { y: -12 })).toBe(-12);
    expect(roadOnSlab(manifest, () => null)(-625, -380, {})).toBeNull();
  });

  it('blanks the ground under the deck and under ramps standing clear of it', () => {
    const filled = (ground: number) => {
      const paths: [number, number][][] = [];
      let path: [number, number][] = [];
      const ctx = { setTransform() {}, closePath() {}, fillStyle: '', beginPath: () => { path = []; }, fill: () => paths.push(path),
        moveTo: (x: number, z: number) => path.push([x, z]), lineTo: (x: number, z: number) => path.push([x, z]) };
      paintBelow({ width: 1, height: 1, getContext: () => ctx as unknown as CanvasRenderingContext2D }, slabBounds(), () => ground);
      return paths.length;
    };
    expect(filled(-100)).toBe(fixture.slabs.length);
    // Above every ramp only the flat deck is blanked. Andrew Young now
    // climbs from that deck, so its upper reaches also cover ground at -1.6.
    expect(filled(3)).toBe(flat.length);
    expect(filled(-1.6)).toBeGreaterThan(flat.length);
  });

  // The road ramps took their street with them: its paint goes wherever the ramp clears the ground by
  // half a metre, though the rest of that piece is down on it.
  it('blanks a road ramp over the part of a piece that clears the ground', () => {
    const road = (fixture.slabs as unknown as { road?: boolean; ys?: number[]; rings: [number, number][][] }[]).filter(s => s.road);
    const { rings: [r], ys } = road[2];
    const points: [number, number][] = [];
    const ctx = { setTransform() {}, closePath() {}, fillStyle: '', beginPath() {}, fill() {},
      moveTo: (x: number, z: number) => points.push([x, z]), lineTo: (x: number, z: number) => points.push([x, z]) };
    // Ground 3 m under the piece's near end, rising to meet it at the far end.
    const a = r[0], len = Math.hypot(r[1][0] - a[0], r[1][1] - a[1]);
    const along = (x: number, z: number) => ((x - a[0]) * (r[1][0] - a[0]) + (z - a[1]) * (r[1][1] - a[1])) / (len * len);
    const ground = (x: number, z: number) => { const t = along(x, z); return t < -0.2 || t > 1.2 ? 100 : ys![0] - 3 + 3 * t + (ys![1] - ys![0]) * t; };
    paintBelow({ width: 1, height: 1, getContext: () => ctx as unknown as CanvasRenderingContext2D }, slabBounds(), ground);
    const reached = points.filter(p => Math.hypot(p[0] - a[0], p[1] - a[1]) < len * 1.2).map(p => along(...p)).filter(t => t > -0.1 && t < 1.1);
    expect(Math.max(...reached)).toBeGreaterThan(0.8);
    expect(Math.max(...reached)).toBeLessThan(0.999);
  });

  it('keeps Elliott Street paint and traffic on the ground under Andrew Young', () => {
    const road = { name: 'Elliott Street', cls: 'unclassified', pts: [[-634.3, -202.5], [-629.1, -199.1], [-624.1, -195], [-622, -191]] as P2[] };
    const crossing: P2 = [-626, -197];
    const ground = () => -16;
    expect(slabAt(...crossing)).toBeGreaterThan(-12);
    slab.on = true;
    const drive = roadOnSlab({ sha256: fixture.gridSha256 }, (_x, _z, _road: typeof road) => ground());
    expect(drive(...crossing, road)).toBe(-16);
    expect(drive(...crossing, { ...road, name: 'Andrew Young International Boulevard' })).toBe(slabAt(...crossing));

    let ring: P2[] = [], protectedRoad = false;
    const ctx = { setTransform() {}, save() {}, restore() {}, rect() {}, closePath() {}, fill() {},
      beginPath() { ring = []; }, moveTo(x: number, z: number) { ring.push([x, z]); },
      lineTo(x: number, z: number) { ring.push([x, z]); },
      clip(rule: string) { protectedRoad = rule === 'evenodd' && pointInRing(...crossing, ring); } };
    paintBelow({ width: 1, height: 1, getContext: () => ctx as unknown as CanvasRenderingContext2D }, slabBounds(), ground, [road]);
    expect(protectedRoad).toBe(true);
  });

  it.skipIf(!staged)('keeps the six low garage approaches out of the arena street paint and traffic', () => {
    const city = json('vignette.json');
    const lower = city.terrainTransport.roads.filter(lowerService);
    expect(lower).toHaveLength(6);
    expect(city.roads.filter(lowerService)).toHaveLength(6);
    const painted = slabPaint({ roads: [], terrainTransport: { roads: lower } });
    expect(painted.terrainTransport.roads).toEqual(lower);
    slab.on = true;
    const drive = roadOnSlab({ sha256: fixture.gridSha256 }, (_x, _z, _road: object) => -10);
    for (const run of lower) {
      const point = run.pts.find(([x, z]: P2) => slabAt(x, z) !== null);
      expect(point).toBeDefined();
      expect(drive(point[0], point[1], run)).toBe(-10);
    }
  });

  // Elliott Street passes under the south ramp: its paint belongs to the ground, not the ramp.
  it.skipIf(!staged)('leaves a street passing under a road ramp off the ramp', () => {
    const m = json('ground.json'), grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const city = json('vignette.json');
    const painted = slabPaint(city, (x, z) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M);
    const elliott = (roads: { name?: string; pts: [number, number][] }[]) => roads.filter(r => r.name === 'Elliott Street')
      .flatMap(r => r.pts.slice(1).map((b, i) => segDist(-627, -197, r.pts[i], b))).reduce((n, d) => Math.min(n, d), Infinity);
    expect(elliott(city.roads)).toBeLessThan(4);
    expect(elliott(painted.roads)).toBeGreaterThan(4);
    // Only that street is cut: the sidewalk beside the east ramp stays on it.
    const cut = (city.roads as object[]).filter(r => !(painted.roads as object[]).includes(r)) as { name: string | null }[];
    expect(cut.map(r => r.name)).toEqual(['Elliott Street']);
  });

  // The tracks by the Omni run under the deck and come out of its south face (Sam, 2026-12-03):
  // no well over them, no floor across the trains, a wall at each side of the mouth.
  it.skipIf(!staged)('closes over the tracks, with a portal where they leave its south face', () => {
    const m = json('ground.json'), grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const city = json('vignette.json');
    for (const z of [-300, -280, -260, -240]) expect(slabAt(-565, z)).toBe(-1.6);
    const edges = new Mesh(slabEdges((x, z) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M, city.terrainTransport.rail), new MeshBasicMaterial());
    const hits = (from: Vector3, to: Vector3, far: number) => new Raycaster(from, to.normalize(), 0, far).intersectObject(edges).length;
    // A floor band's height, looked at across the face: at the track, and beside it.
    const across = (x: number) => hits(new Vector3(x, -6.8, -212), new Vector3(0, 0, -1), 28);
    expect(across(-564)).toBe(0);
    expect(across(-577)).toBeGreaterThan(0);
    // Sweep a 3.4 m wide, 6 m tall test train along the through track, in
    // either direction. Nothing in City is scheduled on this bed.
    const track: P2[] = city.terrainTransport.rail.find((r: { pts: P2[] }) =>
      r.pts.some(([x, z]) => x === -562.93 && z === -229.06) && r.pts[0][1] > 0).pts;
    edges.material.side = DoubleSide;
    for (let i = 1; i < track.length; i++) {
      const [x, z] = track[i - 1], [xx, zz] = track[i];
      if (zz > -210 || z < -250) continue;
      const len = Math.hypot(xx - x, zz - z);
      const dir = new Vector3((xx - x) / len, 0, (zz - z) / len);
      for (const side of [-1.7, 0, 1.7]) for (const y of [-9.5, -6.5, -3.5]) {
        const from = new Vector3(x - side * dir.z, y, z + side * dir.x);
        expect(hits(from, dir, len)).toBe(0);
      }
    }
    // Along the face, 2 m behind it under the deck: a side wall each way.
    for (const way of [-1, 1]) expect(hits(new Vector3(-565.3, -6.8, -225.9), new Vector3(0.772 * way, 0, -0.635 * way), 16)).toBeGreaterThan(0);
    // The east wall stops short of the track that runs aslant across its way.
    expect(hits(new Vector3(-562, -6.8, -239.5), new Vector3(1, 0, 0), 5)).toBe(0);
  });

  it('keeps both approach footways right up to each end of the arena street', () => {
    const ends = fixture.slabs.filter(l => 'ys' in l && !('road' in l));
    expect(ends).toHaveLength(2);
    for (const { rings: [[a, b, , d]] } of ends) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const side of [-0.25, 1.25]) {
        const at = (m: number): P2 => [0, 1].map(i => a[i] + side * (d[i] - a[i]) + m * (b[i] - a[i]) / len) as P2;
        expect(slabCovers(at(-1)[0], -4.66, at(-1)[1], () => -12)).toBe(true);
        // The west ramp's north walk now enters the solid arena apron.
        const apron = a[0] < -400 && side < 0;
        expect(slabAt(...at(2))).toBe(apron ? -1.6 : null);
        expect(slabCovers(at(2)[0], -4.66, at(2)[1], () => -12)).toBe(apron);
      }
    }
  });

  // A footway just outside the street's reach: its quads go or stay whole.
  it('hides a quad whole, never one of its two triangles', () => {
    slab.on = true;
    // A 2 m quad across the arena street's 4 m reach, one triangle's middle inside it and one's outside.
    const at = (x: number, z: number) => slabAt(x, z) !== null || slabCovers(x, -4, z, () => -12);
    let edge = -345;
    while (at(-300, edge)) edge += 0.05;
    // Narrow in x: the street's edge runs aslant. The triangles' middles lie 0.7 m in and out.
    const q = [[-300.05, -4, edge - 2], [-299.95, -4, edge - 2], [-299.95, -4, edge + 2.2], [-300.05, -4, edge + 2.2]];
    const out = hideCovered(new Float32BufferAttribute([q[0], q[1], q[2], q[0], q[2], q[3]].flat(), 3), [0, 1], () => -12);
    const flatAt = (t: number) => out.getZ(3 * t) === out.getZ(3 * t + 1) && out.getZ(3 * t) === out.getZ(3 * t + 2) && out.getX(3 * t) === out.getX(3 * t + 1);
    expect(edge).toBeLessThan(-320);
    expect(flatAt(0)).toBe(flatAt(1));
  });

  // A footway's straight 70 m parapet ran in under the street: one quad, hidden with its middle.
  it('breaks a wall run where the slab starts to cover it', () => {
    slab.on = true;
    // South to north up x = -300 into the arena street, 3 m under it.
    const pts = Array.from({ length: 31 }, (_, i) => [-300, -4.66, -290 - 2 * i]);
    const ends = (part: number[][]) => [0, part.length - 1];
    const covered = pts.slice(1).map((p, i) => slabCovers(-300, -4.66, (p[2] + pts[i][2]) / 2, () => -12));
    const changes = covered.flatMap((c, i) => i && c !== covered[i - 1] ? [i] : []);
    expect(changes.length).toBeGreaterThan(0);
    expect(wallStations(pts, pts, () => -12, ends)).toEqual([0, ...changes, 30]);
    // A base too near the ground to count as covered, under faces that do: still broken there.
    expect(slabCovers(-300, -4.66, -335, () => -6)).toBe(false);
    expect(wallStations(pts, pts, () => -6, ends).length).toBeGreaterThan(2);
    // Wholly clear of it, the run stays one piece.
    expect(wallStations(pts.slice(0, 4), pts.slice(0, 4), () => -12, ends)).toEqual([0, 3]);
    // An outer line clear of the slab all the way, with the inner face running under it.
    const outer = pts.map(([, y, z]) => [-300, y, z + 200]);
    expect(wallStations(outer, outer, () => -12, ends)).toEqual([0, 30]);
    expect(wallStations(outer, pts, () => -12, ends).length).toBeGreaterThan(2);
  });

  // r28 draws this leg of Andrew Young Blvd just over the Gulch floor; it has moved up to the ramp.
  it.skipIf(!staged)('draws no copy of a road below the ramp it moved onto', () => {
    slab.on = true;
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) });
    const manifest = json('ground.json'), grid = new GroundGrid(manifest, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const ground = (x: number, z: number) => grid.sample(x, z)! - manifest.vertical.sceneZeroNavd88M;
    const t = createSurfaceTransport(json('vignette.json'), grid, ground);
    const mesh = t.group.getObjectByName('Decks and embedded rails') as Mesh;
    const road = (fixture.slabs as { road?: boolean; ys?: number[]; rings: number[][][] }[]).filter(s => s.road && s.rings[0][0][0] < -600);
    for (const { ys, rings: [r] } of road.slice(0, 5)) {
      const x = (r[0][0] + r[1][0] + r[2][0] + r[3][0]) / 4, z = (r[0][1] + r[1][1] + r[2][1] + r[3][1]) / 4;
      const low = Math.min(...ys!) - 1;
      const under = new Raycaster(new Vector3(x, low, z), new Vector3(0, -1, 0)).intersectObject(mesh);
      expect(under.filter(h => h.distance < low - ground(x, z) + 2).length, `copy under ${x}, ${z}`).toBe(0);
    }
    t.dispose?.();
  });

  // Only the way that moved up loses its low deck: a road passing under the ramp keeps its own.
  it('takes only a way running along a road ramp as having moved onto it', () => {
    const road = (fixture.slabs as { road?: boolean; rings: number[][][] }[]).filter(s => s.road && s.rings[0][0][0] < -600);
    const { rings: [r] } = road[road.length - 4];
    const a: [number, number] = [(r[0][0] + r[3][0]) / 2, (r[0][1] + r[3][1]) / 2], b: [number, number] = [(r[1][0] + r[2][0]) / 2, (r[1][1] + r[2][1]) / 2];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    expect(len).toBeGreaterThan(10);
    expect(movedToRamp([a, b])).toBe(true);
    expect(movedToRamp([[m[0] - u[1] * 20, m[1] + u[0] * 20], [m[0] + u[1] * 20, m[1] - u[0] * 20]])).toBe(false);
  });

  // The bounding-box rejects only save work: every lookup answers as it did without them.
  it('answers every lookup the same with the box rejects as without', () => {
    slab.on = true;
    const { minX, maxX, minZ, maxZ } = slabBounds();
    const points: [number, number][] = [];
    for (let x = minX - 40; x <= maxX + 40; x += 3.1) for (let z = minZ - 40; z <= maxZ + 40; z += 3.1) points.push([x, z]);
    // And either side of each reach (walls 1 m, sidewalks 4 m) around every corner.
    const offsets = [-4.001, -3.999, -1.001, -0.999, 0, 0.999, 1.001, 3.999, 4.001];
    for (const l of fixture.slabs) for (const [x, z] of l.rings[0]) for (const dx of offsets) for (const dz of offsets) points.push([x + dx, z + dz]);
    const answers = () => points.map(([x, z]) => `${slabAt(x, z)} ${slabCovers(x, -6, z, () => -12)} ${slabCovers(x, -12, z, () => -12.4, true)}`);
    const boxed = answers();
    reject.on = false;
    const brute = answers();
    expect(boxed.findIndex((a, i) => a !== brute[i])).toBe(-1);
    // The sample reaches every kind of answer.
    for (const kind of [/^null false false/, /^-1\.6 true/, / true$/]) expect(brute.some(a => kind.test(a))).toBe(true);
  });

  it.skipIf(!staged)('takes the same streets as moved, and paints the same ones, with the box rejects as without', () => {
    slab.on = true;
    const m = json('ground.json'), grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const city = json('vignette.json'), ground = (x: number, z: number) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M;
    const run = () => ({ moved: [...city.roads, ...city.terrainTransport.roads].map((r: { pts: [number, number][] }) => movedToRamp(r.pts)),
      painted: JSON.stringify(slabPaint(city, ground)) });
    const boxed = run();
    reject.on = false;
    const brute = run();
    expect(boxed.moved).toEqual(brute.moved);
    expect(boxed.moved.filter(Boolean).length).toBeGreaterThan(0);
    expect(boxed.painted === brute.painted).toBe(true);
  }, 60_000);

  // Lone triangles as well as quads: the covered ones shrink to their first corner, the rest stay.
  it('collapses exactly the covered triangles, paired or alone', () => {
    slab.on = true;
    const quad = (x: number, y: number) => [[x, y, -380], [x + 1, y, -380], [x + 1, y, -379], [x, y, -380], [x + 1, y, -379], [x, y, -379]];
    const lone = (x: number, y: number) => [[x, y, -370], [x + 1, y, -370], [x + 1, y, -369]];
    // A covered quad, a covered triangle alone, one far off the slab, one above it, a covered quad last.
    const parts = [quad(-600, -6), lone(-600, -6), lone(900, -6), lone(-590, 3), quad(-610, -6)];
    const flat = parts.flat(2), position = new Float32BufferAttribute(flat, 3), count = position.count / 3;
    const out = hideCovered(position, Array.from({ length: count }, (_, t) => t), () => -12);
    const collapsed = Array.from({ length: count }, (_, t) => [1, 2].every(k => [0, 1, 2].every(j => out.array[9 * t + 3 * k + j] === out.array[9 * t + j])));
    expect(collapsed).toEqual([true, true, true, false, false, true, true]);
    expect(Array.from(out.array.slice(27, 45))).toEqual(flat.slice(27, 45));
    expect(Array.from(position.array)).toEqual(Array.from(new Float32Array(flat)));
  });

  // Nor do the edges' and the hidden decks' shortcuts change what is drawn.
  it.skipIf(!staged)('draws the same edges and hides the same decks with the box rejects as without', () => {
    slab.on = true;
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) });
    const m = json('ground.json'), grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const city = json('vignette.json'), ground = (x: number, z: number) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M;
    const run = () => {
      const t = createSurfaceTransport(city, grid, ground);
      const decks = (t.group.getObjectByName('Decks and embedded rails') as Mesh).geometry.getAttribute('position').array;
      const edges = slabEdges(ground, city.terrainTransport.rail, city.terrainTransport.roads).getAttribute('position').array;
      t.dispose();
      return { decks, edges };
    };
    const boxed = run();
    reject.on = false;
    const brute = run();
    expect(boxed.edges.length).toBeGreaterThan(0);
    for (const k of ['decks', 'edges'] as const) {
      expect(boxed[k].length).toBe(brute[k].length);
      expect(boxed[k].findIndex((v, i) => v !== brute[k][i])).toBe(-1);
    }
  }, 120_000);

  it('stands a parapet all along a drop, whatever crosses it', () => {
    // The arena street's northern edge, from (-493.6, -236.5) to (-353.6, -294.5).
    const a = [-493.6, -236.5], dx = 140, dz = -58, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    const at = (s: number, inward: number): [number, number] => [a[0] + ux * s + uz * inward, a[1] + uz * s - ux * inward];
    expect(slabAt(...at(70, 3))).not.toBeNull();
    const across = { cls: 'residential', kind: 'bridge', pts: [at(70, 20), at(70, -20)] };
    const under = { ...across, kind: 'ground' };
    /** Where parapet tops stand on that edge, in metres along it. */
    const tops = (roads: typeof across[]) => {
      const mesh = new Mesh(slabEdges(() => -10, [], roads), new MeshBasicMaterial());
      // A single planar cap can span many samples. Check the face at
      // walking distance intervals, independent of its triangulation.
      for (let s = 1; s < len - 1; s += 0.5) {
        const [x, z] = at(s, 0.14);
        const hits = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObject(mesh);
        expect(hits[0]?.point.y, `cap at ${s} m`).toBeCloseTo(-0.7, 3);
      }
      mesh.geometry.dispose();
      mesh.material.dispose();
    };
    for (const roads of [[], [across], [{ ...across, cls: 'primary' }], [under]]) tops(roads);
    // The parapet has a top, 0.28 m deep, facing up, and its faces face out, in and up.
    const g = slabEdges(() => -10, []), pos = g.getAttribute('position').array;
    let caps = 0;
    for (let i = 0; i < pos.length; i += 9) {
      const e = [0, 1, 2].map(k => [pos[i + 3 * k], pos[i + 3 * k + 1], pos[i + 3 * k + 2]]);
      const up = (e[1][2] - e[0][2]) * (e[2][0] - e[0][0]) - (e[1][0] - e[0][0]) * (e[2][2] - e[0][2]);
      if (up > 0 && e.every(q => Math.abs(q[1] - (-1.6 + 0.9)) < 0.05)) caps++;
    }
    expect(caps).toBeGreaterThan(10);
    // No parapet where there is no drop.
    // The boulevard rises above the plaza. Put the hypothetical ground
    // level with the uppermost ramp too and measure each face locally.
    const flat = slabEdges(() => 1.65, []).getAttribute('position').array;
    expect(Math.max(...Array.from({ length: flat.length / 3 }, (_, i) => flat[3 * i + 1]))).toBeLessThanOrEqual(1.65 + 1e-4);
    const plaza = Array.from({ length: flat.length / 3 }, (_, i) => i).filter(i => flat[3*i] > -580);
    expect(Math.max(...plaza.map(i => flat[3*i+1]))).toBeLessThanOrEqual(-1.6 + 1e-4);
  });

  it('winds its top up, with the ground map coordinates', () => {
    const g = slabTop({ minX: -1000, maxX: 1000, minZ: -1300, maxZ: 700 });
    const p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i += 3) {
      const a = new Vector3().fromBufferAttribute(p, i), b = new Vector3().fromBufferAttribute(p, i + 1), c = new Vector3().fromBufferAttribute(p, i + 2);
      expect(b.sub(a).cross(c.sub(a)).y).toBeGreaterThanOrEqual(0);
    }
    expect(uv.getX(0)).toBeCloseTo((p.getX(0) + 1000) / 2000, 6);
    expect(uv.getY(0)).toBeCloseTo((700 - p.getZ(0)) / 2000, 6);
  });

  it.skipIf(!staged)('stands the Congress Center doors on the deck, and buries none of its roofs', () => {
    const m = json('ground.json'), city = json('vignette.json'), zero = m.vertical.sceneZeroNavd88M;
    const grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    slab.on = true;
    const model = createCongressCenter(city.buildings, grid)!;
    model.group.updateMatrixWorld(true);
    const ray = new Raycaster(), down = new Vector3(0, -1, 0);
    // A ray on each canopy's lowest step: 7.16 m over the door sill.
    for (const [x, z] of [[-501, -526.4], [-687, -493.4]]) {
      ray.set(new Vector3(x, 100, z), down);
      expect(ray.intersectObject(model.group)[0].point.y).toBeCloseTo(slabAt(x, z)! + 7.16, 1);
    }
    const campus = city.buildings.find((b: { name?: string }) => b.name === 'Georgia World Congress Center');
    const xs = campus.rings[0].map((p: number[]) => p[0]), zs = campus.rings[0].map((p: number[]) => p[1]);
    const buried: string[] = [];
    let sampled = 0;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 4) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 4) {
      const forecourt = (x >= -552 && x <= -455 && z > -537) || (x >= -718 && x <= -660 && z > -504) || z > -482;
      const y = slabAt(x, z);
      if (forecourt || y === null) continue;
      ray.set(new Vector3(x, 100, z), down);
      const hit = ray.intersectObject(model.group)[0];
      if (!hit) continue;
      sampled++;
      if (y - hit.point.y > 1 && grid.sample(x, z)! - zero < y) buried.push(`${x.toFixed(0)},${z.toFixed(0)} ${(y - hit.point.y).toFixed(1)}`);
    }
    expect(sampled).toBeGreaterThan(50);
    expect(buried).toEqual([]);
  }, 60_000);
});
