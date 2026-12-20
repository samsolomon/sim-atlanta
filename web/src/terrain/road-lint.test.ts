import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Builder, Line, type P2 } from '../vignette/geom';
import { drawFreewayMedians, medianSeat, medianSpans } from './freeway-median';
import type { Ribbon, Section } from './connector-corridor';
import { PARAPET_COLOR, roadLint, TREAD_COLORS, type LintBoard } from './road-lint';

/** A flat quad x0..x1, z0..z1 at height y in one vertex colour, wound to face up. */
function quad(x0: number, x1: number, z0: number, z1: number, y: number, hex: string, y1 = y) {
  const p = [[x0, y, z0], [x0, y, z1], [x1, y1, z1], [x0, y, z0], [x1, y1, z1], [x1, y1, z0]].flat();
  const c = new THREE.Color(hex);
  return { p, c: Array.from({ length: 6 }, () => [c.r, c.g, c.b]).flat() };
}
function mesh(name: string, parts: { p: number[]; c: number[] }[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap(q => q.p), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap(q => q.c), 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  m.name = name;
  return m;
}
const board: LintBoard = { id: 'test', bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, terrainAt: () => 0, terrain: [] };
const ROAD = TREAD_COLORS.road[0], WALK = TREAD_COLORS.walk[0];

describe('road lint', () => {
  it('finds missing concrete at an I-20 source-way boundary and across a board seam', () => {
    // I-20's source ways on either side of x = 2239 do not use consistent north/south labels.
    const bounds = { minX: 2120, maxX: 2260, minZ: 1164, maxZ: 1175 };
    const seamX = 2181.3, flat = () => 0, noDeck = () => null;
    const west = { ...board, id: 'west', bounds: { ...bounds, maxX: seamX } };
    const east = { ...board, id: 'east', bounds: { ...bounds, minX: seamX } };
    const scene = new THREE.Group();
    const lint = () => roadLint(scene, [west, east], { medians: medianSpans }).boards;
    expect(lint().west.medianGapM).toBeGreaterThan(50);
    expect(lint().east.medianGapM).toBeGreaterThan(50);
    for (const part of [west, east]) {
      const builder = new Builder();
      drawFreewayMedians(part.bounds, flat, noDeck, builder);
      const wall = new THREE.Mesh(builder.geometry());
      wall.name = 'Decks and embedded rails';
      scene.add(wall);
    }
    expect(lint().west.medianGapM).toBe(0);
    expect(lint().east.medianGapM).toBe(0);
    const positions = scene.children[1] as THREE.Mesh<THREE.BufferGeometry>;
    const pos = positions.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i += 3) {
      if (Math.min(pos.getX(i), pos.getX(i + 1), pos.getX(i + 2)) < seamX + .5) {
        for (let j = i; j < i + 3; j++) pos.setY(j, -10);
      }
    }
    expect(lint().east.medianGapM).toBeGreaterThan(0);
  });

  it('seats a divider on the formation at staggered deck toes', () => {
    const span = [...medianSpans({ minX: 2140, maxX: 2160, minZ: 1165, maxZ: 1174 })][0];
    expect(span).toBeDefined();
    const unevenToe = (r: Ribbon) => r === span.owner ? .7 : -.2;
    expect(medianSeat(span, span.a, 0, unevenToe)).toBe(0);
    const separateDecks = (r: Ribbon) => r === span.owner ? 2.7 : -.2;
    expect(medianSeat(span, span.a, 0, separateDecks)).toBeNull();
  });
  it('counts two road treads within 0.30 m as stacked, and not a crossing above it', () => {
    const scene = new THREE.Group();
    scene.add(mesh('Decks and embedded rails', [
      quad(0, 20, 0, 10, 5, ROAD), quad(10, 30, 0, 10, 5.1, ROAD), // 10 m × 10 m stacked 0.1 m apart
      quad(40, 50, 0, 10, 5, ROAD), quad(40, 50, 0, 10, 8, ROAD), // a crossing 3 m above
      quad(60, 70, 0, 10, 5, ROAD), quad(60, 70, 0, 10, 5.2, WALK), // a walk on a road
    ]));
    const r = roadLint(scene, [board]).boards.test;
    expect(r.stackedRoadM2).toBeGreaterThanOrEqual(100);
    expect(r.stackedRoadM2).toBeLessThanOrEqual(121);
    expect(r.stackedRoadSites).toBe(1);
    expect(r.stackedWalkM2).toBeGreaterThanOrEqual(100);
    expect(r.stackedWalkSites).toBe(1);
  });

  it('reads clearance under a middle deck, but not the terrain under a deck another passes over', () => {
    const bridge = (id: string) => ({ id, board: 'test', levelAt: (x: number, z: number) => x >= 0 && x <= 10 && z >= 0 && z <= 10 ? 5 : null,
      box: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, crossings: [{ x: 5, z: 5, spanM: 10 }], depthM: 1 });
    // Road treads at 0, 5 and 12 m: the 5 m deck has 4 m under it, whatever passes over it.
    const stacked = new THREE.Group();
    stacked.add(mesh('Decks and embedded rails', [quad(-5, 15, 0, 10, 0, ROAD), quad(0, 10, 0, 10, 5, ROAD), quad(0, 10, -5, 15, 12, ROAD)]));
    const low = roadLint(stacked, [board], { bridges: [bridge('middle')] }).bridges![0];
    expect(low.clearanceM).toBeCloseTo(4, 1);
    // No road tread under it and the crossing is a deck passing over: nothing is read.
    const over = new THREE.Group();
    over.add(mesh('Decks and embedded rails', [quad(0, 10, 0, 10, 5, ROAD), quad(0, 10, -5, 15, 12, ROAD)]));
    const deckOver = { ...bridge('lower'), crossings: [{ x: 5, z: 5, spanM: 10, deck: true }] };
    expect(roadLint(over, [board], { bridges: [deckOver] }).bridges![0].clearanceM).toBeNull();
    // A road at grade on the terrain under it is still read, whatever passes over (Codex, round 2).
    expect(roadLint(over, [board], { bridges: [bridge('at grade')] }).bridges![0].clearanceM).toBeCloseTo(4, 1);
  });

  it('counts a deck that is not drawn on the surface over it', () => {
    // A 10 m deck at 5 m with a parapet, shrunk to points under a 20 m surface at 7 m.
    const parts = [quad(0, 10, 0, 10, 5, ROAD), quad(0, 10, 10, 10.2, 8, PARAPET_COLOR)];
    const deck = mesh('Decks and embedded rails', parts);
    const whole = deck.geometry.getAttribute('position') as THREE.BufferAttribute, drawn = whole.clone();
    for (let t = 0; t < drawn.count; t += 3) for (const v of [t + 1, t + 2]) drawn.setXYZ(v, drawn.getX(t), drawn.getY(t), drawn.getZ(t));
    deck.geometry.setAttribute('position', drawn);
    deck.userData.drawnFrom = whole;
    const scene = new THREE.Group().add(deck);
    const surface = (x: number, z: number) => x >= -5 && x <= 15 && z >= -5 && z <= 15 ? 7 : null;
    // Without a surface the shrunk triangles count for nothing, as before.
    expect(roadLint(scene, [board]).boards.test).toMatchObject({ treadM2: 0, edgeM: 0 });
    // Inside the surface: tread at its height, and no edge.
    const on = roadLint(scene, [board], { surfaceAt: surface });
    expect(on.boards.test.treadM2).toBeGreaterThanOrEqual(100);
    expect(on.boards.test.elevatedM2).toBe(on.boards.test.treadM2);
    expect(on.boards.test.edgeM).toBe(0);
    expect(on.meshes['Decks and embedded rails (not drawn, on the surface)']).toBe(on.boards.test.treadM2);
    // Where the surface ends at the street's edge the drop is open: the hidden parapet walls nothing.
    const rim = roadLint(scene, [board], { surfaceAt: (x, z) => z <= 10 ? surface(x, z) : null }).boards.test;
    expect(rim.walledM).toBe(0);
    expect(rim.openM).toBeGreaterThanOrEqual(10);
    expect(rim.openM).toBeLessThanOrEqual(11);
    // A lower surface beside it is a step.
    const lower = roadLint(scene, [board], { surfaceAt: (x, z) => z <= 10 ? surface(x, z) : surface(x, z) === null ? null : 6 }).boards.test;
    expect(lower.stepM).toBeGreaterThanOrEqual(10);
    expect(lower.openM).toBe(0);
    // A drawn road at the foot of the surface's face (a ramp in a slot) has no fall on that side.
    const road = new THREE.Group().add(mesh('Decks and embedded rails', [quad(0, 10, 0, 10, 5, ROAD)]));
    const alone = roadLint(road, [board]).boards.test.openM;
    const beside = roadLint(road, [board], { surfaceAt: x => x > 10 ? 5.8 : null }).boards.test.openM;
    expect(alone - beside).toBeGreaterThanOrEqual(10);
    expect(beside).toBeGreaterThanOrEqual(30);
    // Higher than the fascia reaches, it may overhang a drop: still open.
    expect(roadLint(road, [board], { surfaceAt: x => x > 10 ? 6.2 : null }).boards.test.openM).toBe(alone);
    // Wholly under the surface the deck is not seen; where the surface ends beside it, it is.
    expect(roadLint(road, [board], { surfaceAt: () => 8 }).boards.test.openM).toBe(0);
    // Nor is a step down there.
    const stepped = new THREE.Group().add(mesh('Decks and embedded rails', [quad(0, 10, 0, 10, 5, ROAD), quad(10, 20, 0, 10, 4.2, ROAD)]));
    expect(roadLint(stepped, [board]).boards.test.stepM).toBeGreaterThanOrEqual(10);
    expect(roadLint(stepped, [board], { surfaceAt: () => 8 }).boards.test.stepM).toBe(0);
    expect(roadLint(road, [board], { surfaceAt: x => x >= 0 ? 8 : null }).boards.test.openM).toBeGreaterThanOrEqual(10);
    // A deck whose centre is off the surface counts for nothing, though its edge is over it.
    expect(roadLint(scene, [board], { surfaceAt: (x, z) => z >= 6 ? 7 : null }).boards.test.treadM2).toBe(0);
    // A bridge meeting the surface 20 cm up has a lip there, and none where it is flush.
    const bridge = { id: 'b', board: 'test', levelAt: (x: number, z: number) => x >= 20 && x <= 30 && z >= 0 && z <= 10 ? 5 : null,
      box: { minX: 20, maxX: 30, minZ: 0, maxZ: 10 }, crossings: [], depthM: 1 };
    const span = new THREE.Group().add(mesh('Decks and embedded rails', [quad(20, 30, 0, 10, 5, ROAD)]));
    const lipped = roadLint(span, [board], { bridges: [bridge], surfaceAt: x => x > 30 ? 5.2 : null }).bridges![0];
    expect(lipped.lipM).toBeGreaterThanOrEqual(10);
    const flush = roadLint(span, [board], { bridges: [bridge], surfaceAt: x => x > 30 ? 5 : null }).bridges![0];
    expect(flush.lipM).toBe(0);
    expect(flush.openM).toBeLessThan(lipped.openM + lipped.lipM);
    // A tread 20 cm under a flush join does not make it a lip.
    span.add(mesh('Decks and embedded rails', [quad(31, 40, 0, 10, 4.8, ROAD)]));
    expect(roadLint(span, [board], { bridges: [bridge], surfaceAt: x => x > 30 ? 5 : null }).bridges![0].lipM).toBe(0);
    // A surface under the old deck replaces nothing.
    expect(roadLint(scene, [board], { surfaceAt: () => 3 }).boards.test.treadM2).toBe(0);
  });

  // The two rules that excuse an edge belong to the built surface (the coordinator, 2026-12-07):
  // with the slab off the lint is given none, and every one of these edges counts.
  it('excuses an edge for the built surface only when there is one', () => {
    const road = (parts: ReturnType<typeof quad>[]) => new THREE.Group().add(mesh('Decks and embedded rails', parts));
    const stepped = road([quad(0, 10, 0, 10, 5, ROAD), quad(10, 20, 0, 10, 4.2, ROAD)]);
    // Roofed: the surface 3 m or more over both sides.
    expect(roadLint(stepped, [board]).boards.test.stepM).toBeGreaterThanOrEqual(10);
    expect(roadLint(stepped, [board], { surfaceAt: () => 8 }).boards.test).toMatchObject({ stepM: 0, openM: 0 });
    // At the foot of an upstand lower than the fascia, on the east side only.
    const alone = road([quad(0, 10, 0, 10, 5, ROAD)]);
    const off = roadLint(alone, [board]).boards.test.openM;
    expect(off - roadLint(alone, [board], { surfaceAt: x => x > 10 ? 5.8 : null }).boards.test.openM).toBeGreaterThanOrEqual(10);
  });

  it('checks the actual edge of a connected landing for a lip', () => {
    const join = 10.2;
    const bridge = {
      id: 'ramp', board: 'test', depthM: 1, crossings: [],
      box: { minX: 0, maxX: 21, minZ: 0, maxZ: 10 },
      levelAt: (x: number, z: number) => x >= 0 && x <= join && z >= 0 && z <= 10 ? 5 : null,
    };
    const score = (lip: number) => {
      const grade = (x: number) => 5 + lip - .05 * (x - join);
      const scene = new THREE.Group().add(mesh('Decks and embedded rails', [
        quad(0, join, 0, 10, 5, ROAD),
        quad(join, 21, 0, 10, grade(join), ROAD, grade(21)),
      ]));
      const landingAt = (x: number, z: number) => x >= join && x <= 21 && z >= 0 && z <= 10 ? grade(x) : null;
      return roadLint(scene, [board], { bridges: [{ ...bridge, landingAt }] }).bridges![0].lipM;
    };
    expect(score(0)).toBe(0);
    expect(score(.16)).toBeGreaterThanOrEqual(10);
  });

  it('ignores meshes that are not road structures, and allows surveyed overlays', () => {
    const scene = new THREE.Group();
    scene.add(mesh('Some landmark', [quad(0, 10, 0, 10, 5, ROAD), quad(0, 10, 0, 10, 5.1, ROAD)]));
    expect(roadLint(scene, [board]).boards.test.treadM2).toBe(0);
    const decks = new THREE.Group();
    decks.add(mesh('Decks and embedded rails', [quad(0, 10, 0, 10, 5, ROAD), quad(0, 10, 0, 10, 5.1, ROAD)]));
    expect(roadLint(decks, [board], { allowStacked: () => true }).boards.test.stackedRoadM2).toBe(0);
  });

  it('splits elevated edges into walled, step and open', () => {
    const scene = new THREE.Group();
    // A 20 m × 8 m deck 6 m up with a parapet along its north edge only.
    const parapet = quad(0, 20, -0.3, 0.3, 6.85, PARAPET_COLOR);
    scene.add(mesh('Decks and embedded rails', [quad(0, 20, 0, 8, 6, ROAD), parapet]));
    const r = roadLint(scene, [board]).boards.test;
    expect(r.elevatedM2).toBeGreaterThan(140);
    expect(r.walledM).toBeGreaterThanOrEqual(20);
    expect(r.openM).toBeGreaterThan(20);
    expect(r.openSites).toBeGreaterThanOrEqual(1);
    // The same deck with a second tread 1 m below its south edge: that edge is a step, not open.
    const stepped = new THREE.Group();
    stepped.add(mesh('Decks and embedded rails', [quad(0, 20, 0, 8, 6, ROAD), parapet, quad(0, 20, 9, 14, 5, ROAD)]));
    const s = roadLint(stepped, [board]).boards.test;
    expect(s.stepM).toBeGreaterThanOrEqual(20);
    expect(s.stepSites).toBe(1);
  });

  it('counts paint overlap between ribbons only away from their shared node', () => {
    const ribbon = (key: string, pts: P2[], half: number) => {
      const rows: Section[] = pts.map((p, i) => ({ s: i, inner: [p[0], p[1] - half] as P2, outer: [p[0], p[1] + half] as P2 }));
      return { r: { key, pts, line: new Line(pts) } as unknown as Ribbon, rows };
    };
    // Two ribbons that meet at (0, 0) and then run side by side 4 m apart, each 7 m wide:
    // they overlap 3 m × 40 m beyond the joint.
    const a = ribbon('a', [[0, 0], [40, 0]], 3.5), b = ribbon('b', [[0, 0], [40, 4]], 3.5);
    const r = roadLint(new THREE.Group(), [board], { painted: new Map([['test', [a, b]]]) }).boards.test;
    expect(r.paintOverlapPairs).toBe(1);
    expect(r.paintOverlapM2).toBeGreaterThan(60);
    // Ribbons that only touch at their joint do not count.
    const c = ribbon('c', [[0, 0], [-40, 0]], 3.5);
    expect(roadLint(new THREE.Group(), [board], { painted: new Map([['test', [a, c]]]) }).boards.test.paintOverlapM2).toBe(0);
  });
});
