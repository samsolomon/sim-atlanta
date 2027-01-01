import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { areaPaint } from './placeholder.node';
import { decodeEastFar, encodeEastFar } from './east-far-data';
import { createEastFar, farGround, farMasses, farRoads, farRow, farRows, farWindows, mergeRows, rowsOnScreen, sameRow, type FarView } from './east-far';
import type { PlaceholderAreaData } from './placeholder-data';
import { westDeckBytes, westDeckTriangles, savedWestBytes, savedWestTriangles } from './i85-west';
import join from '../../../pipeline/prototypes/ga400/i85-join.json';
import { farI85, onFarDeck } from '../terrain/i85-viaduct';

import { boulevardDeckNavd } from './boulevard-underpass';
import { drawEastFarDecks } from './east-far-rail';
import { RAISED_TRACK_FINISH } from '../terrain/track-bed';
import type { RowRailRun } from '../model/types';

const { groundMapMock } = vi.hoisted(() => ({ groundMapMock: vi.fn() }));
vi.mock('../terrain/ground-map', () => ({ groundMap: groundMapMock }));

const view = (over: Partial<FarView> = {}): FarView => ({
  orbitM: 600, built: ['east-s7'], busy: false, visible: ['east-s7', 'east-s6', 'east-s8', 'east-s5', 'east-s4'], ...over,
});

describe('farRows', () => {
  it('holds every row on screen, the unbuilt ones first, then the built one', () => {
    expect(farRows(view(), new Set())).toEqual(['east-s6', 'east-s8', 'east-s5', 'east-s4', 'east-s7']);
    // With nothing built yet, what is on screen still loads.
    expect(farRows(view({ built: [], visible: ['east-s2'] }), new Set())).toEqual(['east-s2']);
  });
  it('never gives up a loaded row, off screen or zoomed right out', () => {
    expect(farRows(view({ visible: [], built: [] }), new Set(['east-s2']))).toEqual(['east-s2']);
    // Past the orbit limit nothing new is fetched.
    expect(farRows(view({ orbitM: 5001 }), new Set(['east-s2']))).toEqual(['east-s2']);
    expect(farRows(view({ orbitM: 5001 }), new Set())).toEqual([]);
  });
});

describe('rowsOnScreen', () => {
  const row = (id: string, minZ: number) => ({ id, bounds: { minX: -400, maxX: 400, minZ, maxZ: minZ + 800 } });
  const rows = [row('behind', 900), row('here', -400), row('next', -1200), row('far', -9000)];
  const camera = new THREE.PerspectiveCamera(30, 1.6, 1, 50000);
  camera.position.set(0, 300, 700);
  camera.lookAt(0, 200, 0);
  it('lists what the camera sees within reach, nearest first, however little of it shows', () => {
    expect(rowsOnScreen(camera, 0, rows, 5000)).toEqual(['here', 'next']);
    expect(rowsOnScreen(camera, 0, rows, 20000)).toEqual(['here', 'next', 'far']);
  });
});

/** A 40 m square row with one 10 m high block on it. */
const area: PlaceholderAreaData = {
  area: { id: 'east-s6', ox: 20, oz: 20, bounds: { minX: 0, maxX: 40, minZ: 0, maxZ: 40 }, bottomY: -5,
    ground: { step: 40, cols: 2, rows: 2 }, buildings: 1, ringVerts: 4, roofTris: 2 },
  ground: Int16Array.from([10, 20, 30, 40]), ringN: Uint8Array.from([4]), y: Int16Array.from([0, 100]),
  xz: Int16Array.from([-50, -50, -50, 50, 50, 50, 50, -50]), roof: Uint8Array.from([0, 1, 2, 0, 2, 3]),
};
const colors = Uint8Array.from([200, 0, 0, 0, 0, 200]);

describe('the far form', () => {
  it('reads back the row and its colours from its file', () => {
    const file = encodeEastFar(area, colors);
    const back = decodeEastFar(file.buffer.slice(0) as ArrayBuffer);
    expect([...back.colors]).toEqual([...colors]);
    expect([back.area.area.id, ...back.area.ground]).toEqual(['east-s6', 10, 20, 30, 40]);
    expect(() => encodeEastFar(area, new Uint8Array(12))).toThrow();
  });
  it('lays the ground at the grid heights with the map north side up', () => {
    const g = farGround(area);
    expect([...g.getAttribute('position').array]).toEqual([0, 1, 0, 40, 2, 0, 0, 3, 40, 40, 4, 40]);
    expect([...g.getAttribute('uv').array]).toEqual([0, 1, 1, 1, 0, 0, 1, 0]);
    // Its faces look up.
    expect(g.getAttribute('normal').getY(0)).toBeGreaterThan(.9);
  });
  it('paints walls and roofs their own colours, walls facing out', () => {
    const g = farMasses(area, colors);
    const color = g.getAttribute('color'), normal = g.getAttribute('normal'), pos = g.getAttribute('position');
    // Four walls of four vertices, then the roof.
    expect([color.getX(0), color.getZ(0)]).toEqual([200 / 255, 0]);
    expect([color.getX(16), color.getZ(16), normal.getY(16)]).toEqual([0, 200 / 255, 1]);
    for (let v = 0; v < 16; v += 4) {
      const outward = (pos.getX(v) + pos.getX(v + 1)) * normal.getX(v) + (pos.getZ(v) + pos.getZ(v + 1)) * normal.getZ(v);
      expect(outward).toBeGreaterThan(0);
    }
  });
  it('mitres a bend, so both segments end on one cross-section', () => {
    const bend: PlaceholderAreaData = { ...area, deckN: Uint8Array.from([3]), deckWD: Int16Array.from([80, 10]), deckP: Int16Array.from([-100, -100, 50, 0, -100, 50, 80, -40, 50]) };
    const pos = farMasses(bend, colors).getAttribute('position');
    const at = (v: number) => [pos.getX(v), pos.getY(v), pos.getZ(v)];
    // Each segment is 12 vertices: top (a.l, c.l, c.r, a.r) and two fascias. The second starts at 32.
    expect([at(32), at(35)]).toEqual([at(21), at(22)]);
  });
  it('keeps the white\'s bridge decks, which hiding the white would take away', () => {
    const deck: PlaceholderAreaData = { ...area, deckN: Uint8Array.from([2]), deckWD: Int16Array.from([80, 10]), deckP: Int16Array.from([-100, 0, 50, 100, 0, 60]) };
    const g = farMasses(deck, colors), pos = g.getAttribute('position'), normal = g.getAttribute('normal');
    // After the block's 20 vertices: the top, then a fascia each side.
    const top = [20, 21, 22, 23].map(v => [pos.getX(v), pos.getY(v), pos.getZ(v)]);
    expect(top).toEqual([[-100, 50, 40], [100, 60, 40], [100, 60, -40], [-100, 50, -40]]);
    expect([24, 28].map(v => Math.sign(normal.getZ(v)))).toEqual([1, -1]);
    expect(g.getAttribute('position').count - farMasses(area, colors).getAttribute('position').count).toBe(12);
  });
});

describe('merged rows', () => {
  const strip = { minX: 0, maxX: 80, minZ: 0, maxZ: 80 };
  const moved: PlaceholderAreaData = { ...area, area: { ...area.area, oz: 60, bounds: { minX: 0, maxX: 40, minZ: 40, maxZ: 80 } } };
  it('lights only wall quads across merged rows and on the standalone draw', () => {
    const row = (top: number) => farRow({ ...area, y: Int16Array.of(-20, top) }, colors, strip).masses;
    const home = row(45), office = row(90), shed = row(5);
    const parts = [home, shed, office], draw = mergeRows(parts);
    farWindows(draw, parts);
    const styles = draw.getAttribute('aStyle').array, n = home.getAttribute('position').count;
    expect(styles).toBeInstanceOf(Int8Array);
    expect(draw.getAttribute('aBase').array).toBeInstanceOf(Int16Array);
    expect(draw.getAttribute('aBase').getX(0)).toBe(-2);
    expect([...styles.slice(0, 16)]).toEqual(Array(16).fill(17));
    expect([...styles.slice(16, 2 * n)]).toEqual(Array(2 * n - 16).fill(-1));
    expect([...styles.slice(2 * n, 2 * n + 16)]).toEqual(Array(16).fill(19));
    expect(home.hasAttribute('aStyle')).toBe(false);
    farWindows(home, [home]);
    expect(home.getAttribute('aStyle').array).toEqual(styles.slice(0, n));
  });
  it('places each row on the strip map and in the world', () => {
    const row = farRow(moved, colors, strip);
    expect([...row.land.getAttribute('uv').array].slice(0, 4)).toEqual([0, .5, .5, .5]);
    const p = row.masses.getAttribute('position');
    expect([p.getX(0), p.getY(0), p.getZ(0)]).toEqual([15, 0, 55]);
  });
  it('makes one geometry of several rows, each keeping its own triangles', () => {
    const a = farRow(area, colors, strip).masses, b = farRow(moved, colors, strip).masses, both = mergeRows([a, b]);
    const verts = a.getAttribute('position').count;
    expect(both.getAttribute('position').count).toBe(verts + b.getAttribute('position').count);
    expect(both.index!.getX(a.index!.count)).toBe(verts + b.index!.getX(0));
    expect(both.getAttribute('color').normalized).toBe(true);
    expect(mergeRows([]).index!.count).toBe(0);
  });
});

describe('the far map', () => {
  it('paints bridge roads, which the ground painter leaves out', () => {
    const roads = [{ cls: 'trunk', bridge: true, pts: [[0, 0], [10, 0]] }, { cls: 'motorway', tunnel: true, pts: [[0, 5], [10, 5]] }];
    const city = { bounds: area.area.bounds, roads, buildings: [], rail: [] } as unknown as Parameters<typeof farRoads>[0];
    expect(farRoads(city).roads.map(r => [!!r.bridge, !!r.tunnel])).toEqual([[false, false], [false, true]]);
    expect(roads[0].bridge).toBe(true);
  });
  it('leaves unpainted the I-85 ways that East S1 draws as a far deck', () => {
    const bounds = { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -5700 };
    const i85 = Object.values(join.ways).map(way => ({ cls: 'motorway', bridge: true,
      pts: way.levels.filter(p => p[0] > 1800 && p[1] > join.z).map(p => [p[0], p[1]]) }));
    const other = { cls: 'trunk', bridge: true, pts: [[1900, -6000], [2000, -6000]] };
    const city = { bounds, roads: [...i85, other], buildings: [], rail: [] } as unknown as Parameters<typeof farRoads>[0];
    const deck = farI85(city, 323.8)!;
    expect(deck.index!.count).toBeGreaterThan(0);
    const supported = farI85(city, 323.8, () => -75)!;
    expect(supported.index!.count - deck.index!.count).toBe(15 * 6 * 3);
    expect(supported.userData.portalFeet).toHaveLength(60);
    for (const i of supported.userData.portalFeet) expect(supported.attributes.position.getY(i)).toBe(-75);
    supported.dispose();
    deck.dispose();
    expect(farRoads(city, onFarDeck).roads.map(r => r.pts)).toEqual([other.pts]);
    // R16 has a separate deck. Its filter must leave these unrelated east ways alone.
    const r16 = { ...city, bounds: { ...bounds, minX: -1000, maxX: 1800 } };
    expect(farI85(r16, 323.8)).toBeNull();
    expect(farRoads(r16, onFarDeck).roads).toHaveLength(3);
  });
  it('refuses a map of another row layout', () => {
    const b = area.area.bounds;
    expect(sameRow(b, { ...b })).toBe(true);
    expect(sameRow(b, { ...b, maxZ: b.maxZ + 230 })).toBe(false);
  });
});

describe('areaPaint', () => {
  it('weighs a landmark\'s colours by area, not by vertex count', () => {
    // A 100 m2 blue roof of two triangles beside a hundred tiny red ones, and a green wall.
    const pos: number[] = [], color: number[] = [];
    const tri = (a: number[], b: number[], c: number[], rgb: number[]) => { pos.push(...a, ...b, ...c); color.push(...rgb, ...rgb, ...rgb); };
    tri([0, 5, 0], [0, 5, 10], [10, 5, 10], [0, 0, 1]);
    tri([0, 5, 0], [10, 5, 10], [10, 5, 0], [0, 0, 1]);
    for (let i = 0; i < 100; i++) tri([i, 5, 20], [i, 5, 20.1], [i + .1, 5, 20.1], [1, 0, 0]);
    tri([0, 0, 0], [10, 0, 0], [10, 5, 0], [0, 1, 0]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    const paint = areaPaint(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()))!;
    expect(paint.slice(0, 3)).toEqual([0, 255, 0]);
    expect(paint[5]).toBeGreaterThan(250);
    expect(paint[3]).toBeLessThan(5);
  });
});

function expectLitBlock(mesh: THREE.Mesh) {
  const { geometry, material } = mesh;
  expect((material as THREE.Material).userData.facade.plain).toBe(false);
  expect(geometry.getAttribute('aStyle').getX(0)).toBe(19);
  expect(geometry.getAttribute('aStyle').getX(16)).toBe(-1);
  expect(geometry.getAttribute('aBase').getX(0)).toBe(0);
}

describe('R16 handover', () => {
  it('shares the preload with a quick crossing and swaps both meshes together', async () => {
    const r16 = { ...area, area: { ...area.area, id: 'r16' } };
    const ctx = { setTransform() {}, beginPath() {}, fill() {} };
    groundMapMock.mockImplementation(() => new THREE.CanvasTexture({ getContext: () => ctx, width: 10, height: 10 } as unknown as HTMLCanvasElement));
    const fetch = vi.fn(async (url: string) => url.endsWith('.bin.gz')
      ? new Response(encodeEastFar(r16, colors).buffer as ArrayBuffer)
      : Response.json({ bounds: area.area.bounds, roads: [] }));
    vi.stubGlobal('fetch', fetch);
    const white = vi.fn();
    const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8,
      strip: { minX: 40, maxX: 80, minZ: 0, maxZ: 400 },
      view: () => view({ visible: [], built: ['r16'] }), mounted: () => true, white });
    try {
      far.tick(0);
      await new Promise<void>(resolve => expect(far.prepareR16(resolve)).toBe(true));
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(far.prepareR16(vi.fn())).toBe(false);
      const [land, masses] = far.group.children as THREE.Mesh[];
      expect(land.geometry.getAttribute('uv').getX(1)).toBe(1);
      expect([land.visible, masses.visible]).toEqual([false, false]);
      expect(far.cover('r16')).toBe(true);
      expectLitBlock(masses);
      expect([land.visible, masses.visible]).toEqual([true, true]);
      expect(white).toHaveBeenCalledWith('r16', false);
      far.uncover('r16');
      expect([land.visible, masses.visible]).toEqual([false, false]);
    } finally {
      far.dispose();
      vi.unstubAllGlobals();
    }
  });
});

describe('rail handover', () => {
  it('removes the painted land and deck from the same frame while another far row still draws', async () => {
    const mounted = new Set<string>();
    const deck: RowRailRun = { id: 'osm:way:1', kind: 'bridge', mode: 'freight', cls: 'standard_gauge',
      pts: [[10, 10], [30, 30]], deckNavd88M: [329, 330] };
    const tread: RowRailRun = { id: 'osm:way:2', kind: 'ground', mode: 'freight', cls: 'standard_gauge',
      pts: [[0, 20], [40, 20]] };
    const railArea = { ...area, area: { ...area.area, id: 'east-s1' } };
    const response = (id: string) => id.endsWith('.bin.gz')
      ? new Response(encodeEastFar(id.includes('east-s1') ? railArea : area, colors).buffer as ArrayBuffer)
      : Response.json({ bounds: area.area.bounds, roads: [], terrainTransport: { rail: id.includes('east-s1') ? [deck, tread] : [] } });
    const fills: string[] = [];
    const ctx = {
      fillStyle: '', setTransform() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {},
      fill() { fills.push(this.fillStyle); }, fillRect() {}, drawImage() {}, clearRect() {},
    };
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    vi.stubGlobal('fetch', async (url: string) => response(url));
    groundMapMock.mockImplementation(() => new THREE.CanvasTexture({ getContext: () => ctx, width: 10, height: 10 } as unknown as HTMLCanvasElement));
    const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8, strip: area.area.bounds,
      view: () => view({ visible: ['east-s6', 'east-s1'], built: [...mounted] }),
      mounted: id => mounted.has(id), white() {} });
    try {
      far.tick(0);
      await vi.waitFor(() => expect(far.rows).toEqual(['east-s6']));
      far.tick(250);
      await vi.waitFor(() => expect(far.rows).toEqual(['east-s6', 'east-s1']));
      far.tick(500);
      const [land, masses] = far.group.children as [THREE.Mesh, THREE.Mesh];
      expectLitBlock(masses);
      const plain = farRow(area, colors, area.area.bounds);
      expect(fills).toContain(RAISED_TRACK_FINISH.ballast);
      expect(fills.filter(colour => colour === RAISED_TRACK_FINISH.sleeper)).toHaveLength(2);
      expect(land.geometry.index!.count).toBe(2 * plain.land.index!.count);
      expect(masses.geometry.index!.count).toBe(2 * plain.masses.index!.count + 18);
      mounted.add('east-s1');
      // City calls tick immediately before drawing, even inside the 250 ms load interval.
      far.tick(501);
      expect(far.shows('east-s1')).toBe(false);
      expectLitBlock(masses);
      expect(land.geometry.index!.count).toBe(plain.land.index!.count);
      expect(masses.geometry.index!.count).toBe(plain.masses.index!.count);
    } finally {
      far.dispose();
      vi.unstubAllGlobals();
    }
  });
});

it('keeps the far Boulevard road below its freight tread', () => {
  const bounds = { minX: 1800, maxX: 3500, minZ: 280, maxZ: 1100 };
  const city = { bounds } as Parameters<typeof drawEastFarDecks>[1];
  const data = { ...area, area: { ...area.area, id: 'east-s10', bounds } };
  const run: RowRailRun = { id: 'osm:way:144595771', kind: 'ground', mode: 'freight', cls: 'standard_gauge',
    pts: [[1919.48, 280], [1897.53, 288.12], [1866.13, 299]] };
  const layers: number[][] = [];
  drawEastFarDecks({ quad(a, b, c, _d, colour) {
    if (colour === RAISED_TRACK_FINISH.sleeper) layers.push(a, b, c);
  } }, city, data, [run], 323.8);
  expect(layers.length).toBeGreaterThan(0);
  for (const [, y] of layers) expect(y + 323.8).toBeCloseTo(boulevardDeckNavd + .2);
});

it('draws a far East S7\'s half of the Freedom Parkway bridge, in the masses\' draw', async () => {
  const context = JSON.parse(readFileSync(new URL('../../../pipeline/prototypes/square-board/east-s7/context.json', import.meta.url), 'utf8'));
  const bounds = context.bounds, step = 40;
  const cols = Math.ceil((bounds.maxX - bounds.minX) / step) + 1, count = Math.ceil((bounds.maxZ - bounds.minZ) / step) + 1;
  // Flat ground well below the deck.
  const s7: PlaceholderAreaData = { ...area, ground: new Int16Array(cols * count).fill(-290),
    area: { ...area.area, id: 'east-s7', ox: 2650, oz: -1615, bounds, ground: { step, cols, rows: count } } };
  const ctx = { fillStyle: '', setTransform() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, fill() {}, fillRect() {}, drawImage() {}, clearRect() {} };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => url.endsWith('.bin.gz')
    ? new Response(encodeEastFar(s7, colors).buffer as ArrayBuffer) : Response.json(context));
  groundMapMock.mockImplementation(() => new THREE.CanvasTexture({ getContext: () => ctx, width: 10, height: 10 } as unknown as HTMLCanvasElement));
  const mounted = new Set<string>();
  const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8, strip: bounds,
    view: () => view({ visible: ['east-s7'], built: [...mounted] }), mounted: id => mounted.has(id), white() {} });
  try {
    far.tick(0);
    await vi.waitFor(() => expect(far.rows).toEqual(['east-s7']));
    far.tick(250);
    const masses = far.group.children[1] as THREE.Mesh, position = masses.geometry.getAttribute('position');
    let atSeam = 0;
    for (let i = 0; i < position.count; i++)
      if (Math.abs(position.getZ(i) + 1300) < .01 && position.getX(i) > 3020 && position.getX(i) < 3040 && position.getY(i) > -22.95 && position.getY(i) < -21.9) atSeam++;
    expect(atSeam).toBeGreaterThan(0);
    // Built, the far form and its deck stand down.
    mounted.add('east-s7');
    far.tick(251);
    expect(masses.visible).toBe(false);
  } finally {
    far.dispose();
    vi.unstubAllGlobals();
  }
});

describe('Cherokee while near boards are building', () => {
  const bounds = { minX: 1800, maxX: 3500, minZ: 1100, maxZ: 1500 };
  const s11 = { ...area, area: { ...area.area, id: 'east-s11', bounds, ox: 2650, oz: 1300,
    ground: { step: 40, cols: 44, rows: 11 } }, ground: new Int16Array(44 * 11).fill(20) };

  it('continues the raised divider to the clip in the existing mass geometry', () => {
    const { masses } = farRow(s11, colors, bounds);
    const p = masses.getAttribute('position');
    const atCut = Array.from({ length: p.count }, (_, i) => i).filter(i =>
      p.getX(i) === 1800 && Math.abs(p.getZ(i) - 1170) < 1 && p.getY(i) > 2.7);
    expect(atCut.length).toBeGreaterThan(0);
  });

  it('waits for an untouched wide target and requests only the visible missing row during backfill', () => {
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetch);
    const state = view({visible:['east-s3'], built:[], busy:true, colour:true, orbitM:3500});
    const far = createEastFar({ dataRoot:'/data', quality:'low', sceneZeroM:323.8, strip:bounds,
      view:()=>state, mounted:id=>state.built.includes(id), white() {} });
    try {
      far.tick(0);
      state.wideOpening = true;
      state.orbitM = 600;
      far.tick(250);
      state.orbitM = 3500;
      state.built = ['east-s3'];
      far.tick(500);
      state.wideOpening = false;
      state.built = [];
      far.tick(750);
      expect(fetch).not.toHaveBeenCalled();
      state.wideOpening = true;
      far.tick(1000);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(fetch).toHaveBeenCalledWith(expect.stringContaining('east-s3.bin.gz'),expect.anything());
    } finally { far.dispose(); vi.unstubAllGlobals(); }
  });

  it('dispatches a visible east row behind unbuilt R16 without starting R16 during backfill', () => {
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetch);
    const state = view({ visible: ['r16', 'east-s2'], built: [], busy: true,
      colour: true, orbitM: 3500, wideOpening: true });
    const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8, strip: bounds,
      view: () => state, mounted: id => state.built.includes(id), white() {} });
    try {
      expect(farRows(state, new Set())).toEqual(['r16', 'east-s2']);
      far.tick(0);
      expect(fetch).toHaveBeenCalledWith(expect.stringContaining('east-s2.bin.gz'), expect.anything());
      expect(fetch).not.toHaveBeenCalledWith(expect.stringContaining('r16.bin.gz'), expect.anything());
    } finally { far.dispose(); vi.unstubAllGlobals(); }
  });

  it('lets only visible unbuilt S11 through a busy mosaic after colour', () => {
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetch);
    const state = view({ visible: ['east-s11'], built: [], busy: true, colour: false });
    const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8, strip: bounds,
      view: () => state, mounted: id => state.built.includes(id), white() {} });
    try {
      far.tick(0);
      state.colour = true;
      state.visible = ['east-s2'];
      far.tick(250);
      state.visible = [];
      state.built = ['east-s11'];
      far.tick(500);
      expect(fetch).not.toHaveBeenCalled();
      state.visible = ['east-s11'];
      state.built = [];
      far.tick(750);
      expect(fetch).toHaveBeenCalledTimes(2);
      far.tick(1000);
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      far.dispose();
      vi.unstubAllGlobals();
    }
  });
});

describe('far row retry', () => {
  async function exercise(status: number | 'network' | 'timeout' | 'layout' | 'body' | 'context' | 'both' | 'module', run: (f: {
    tick: (t: number, ids?: string[]) => Promise<void>; far: ReturnType<typeof createEastFar>;
    urls: string[]; recover: () => void; hold: () => () => void;
  }) => Promise<void>, loadViaduct?: Parameters<typeof createEastFar>[1]) {
    const urls: string[] = [];
    let visible = ['east-s1'], broken = true, gate: Promise<void> | undefined;
    const ctx = { setTransform() {}, beginPath() {}, fill() {}, fillRect() {}, drawImage() {}, clearRect() {} };
    groundMapMock.mockImplementation(() => new THREE.CanvasTexture({ getContext: () => ctx, width: 10, height: 10 } as unknown as HTMLCanvasElement));
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      if (gate) await gate;
      if (broken && status === 'both') return new Response(null, { status: 503 });
      if (broken && status === 'body' && url.endsWith('.bin.gz'))
        return new Response(new ReadableStream({ start(c) { c.error(new TypeError('connection lost')); } }));
      if (broken && status === 'context' && url.endsWith('.json'))
        return new Response(new ReadableStream({ start(c) { c.error(new DOMException('slow body', 'TimeoutError')); } }));
      if (!url.endsWith('.bin.gz')) return Response.json({ bounds: status === 'layout' ? { ...area.area.bounds, minX: -40 } : area.area.bounds, roads: [] });
      if (broken && status === 'network') throw new TypeError('Failed to fetch');
      if (broken && status === 'timeout') throw new DOMException('timeout', 'TimeoutError');
      if (broken && typeof status === 'number') return new Response(null, { status });
      return new Response(encodeEastFar(area, colors).buffer as ArrayBuffer);
    });
    const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8, strip: area.area.bounds,
      view: () => view({ visible, built: [] }), mounted: () => false, white() {} }, loadViaduct);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tick = async (t: number, ids = visible) => {
      visible = ids;
      far.tick(t);
      await new Promise(resolve => setTimeout(resolve, 5));
    };
    const hold = () => {
      let release!: () => void;
      gate = new Promise<void>(resolve => { release = resolve; });
      return release;
    };
    try { await run({ tick, far, urls, recover: () => { broken = false; }, hold }); }
    finally { far.dispose(); warn.mockRestore(); vi.unstubAllGlobals(); }
  }
  it('shades the Ponce tower and roof without dimming their night lighting', async () => {
    const { buildings } = JSON.parse(readFileSync(new URL('../../../pipeline/prototypes/square-board/east-s6/context.json', import.meta.url), 'utf8'));
    const bounds = { minX: 2389, maxX: 2429, minZ: -2162, maxZ: -2122 };
    const site = { ...area, area: { ...area.area, bounds, ox: 2409, oz: -2142, landmarks: 1 } };
    const ctx = { setTransform() {}, beginPath() {}, fill() {}, fillRect() {}, drawImage() {}, clearRect() {} };
    groundMapMock.mockImplementation(() => new THREE.CanvasTexture({ getContext: () => ctx, width: 10, height: 10 } as unknown as HTMLCanvasElement));
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    vi.stubGlobal('fetch', async (url: string) => url.endsWith('.bin.gz')
      ? new Response(encodeEastFar(site, colors).buffer as ArrayBuffer) : Response.json({ bounds, buildings, roads: [] }));
    const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8, strip: bounds,
      view: () => view({ visible: ['east-s6'], built: [] }), mounted: () => false, white() {} });
    try {
      far.setWet(.75);
      far.tick(0);
      await vi.waitFor(() => expect(far.rows).toEqual(['east-s6']));
      far.setNight(1);
      const meshes = far.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[];
      const lamps = meshes.map(m => m.material).filter(m => m.emissive.getHex() !== 0);
      expect(lamps).toHaveLength(5);
      const peaks = lamps.map(m => m.emissiveIntensity);
      expect(lamps.every(m => m.color.r === .775)).toBe(true);
      far.setWet(0);
      expect(lamps.every(m => m.color.r === 1)).toBe(true);
      expect(lamps.map(m => m.emissiveIntensity)).toEqual(peaks);
    } finally { far.dispose(); vi.unstubAllGlobals(); }
  });
  it('wets both east and R16 surfaces, including late arrivals and hidden standby maps', async () => {
    await exercise(503, async ({ far, tick, recover }) => {
      recover();
      far.setWet(.75);
      await tick(0);
      await tick(500, ['r16']);
      const meshes = far.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[];
      expect(meshes).toHaveLength(4);
      const shades = () => meshes.map(mesh => mesh.material.color.r);
      expect(shades()).toEqual(Array(4).fill(.775));
      far.uncover('r16');
      far.setWet(1);
      expect(shades()).toEqual(Array(4).fill(.7));
      far.setWet(0);
      expect(shades()).toEqual(Array(4).fill(1));
    });
  });
  it.each([true, false])('retries the East S1 module and still draws the row, module recovers=%s', async recovers => {
    const deck = vi.fn(farI85);
    const load = vi.fn(async () => {
      if (!recovers) throw new TypeError('Failed to fetch module');
      return { ...await import('../terrain/i85-viaduct'), farI85: deck };
    }).mockRejectedValueOnce(new TypeError('Failed to fetch module'));
    await exercise('module', async ({ tick, far, urls }) => {
      await tick(0);
      await tick(500);
      expect(load).toHaveBeenCalledTimes(1);
      expect(far.rows).toEqual([]);
      await tick(1250);
      if (!recovers) {
        await tick(5500);
        expect(far.rows).toEqual([]);
        await tick(15750);
      }
      await tick(16000);
      expect(far.shows('east-s1')).toBe(true);
      expect(load).toHaveBeenCalledTimes(recovers ? 2 : 4);
      expect(deck).toHaveBeenCalledTimes(recovers ? 1 : 0);
      if (recovers) expect(deck.mock.calls[0][2]).toEqual(expect.any(Function));
      expect(urls).toHaveLength(2);
    }, load);
  });
  it.each([503, 429, 'network', 'timeout', 'body', 'context'] as const)('recovers from %s without fetching the successful input twice', status =>
    exercise(status, async ({ tick, far, urls, recover }) => {
      await tick(0);
      recover();
      await tick(500);
      expect(urls).toHaveLength(2);
      await tick(1250);
      expect(urls).toHaveLength(3);
      expect(far.rows).toEqual(['east-s1']);
    }));
  it.each([[503, 5], [404, 2], ['layout', 2]] as const)('bounds attempts on %s', (status, count) =>
    exercise(status, async ({ tick, urls }) => {
      for (const t of [0, 1250, 3500, 8000, 17000, 33000]) await tick(t);
      expect(urls).toHaveLength(count);
    }));
  it.each([true, false])('allows three retry rounds when both inputs fail, recovery=%s', success =>
    exercise('both', async ({ tick, far, urls, recover }) => {
      await tick(0);
      await tick(1250);
      await tick(4750);
      expect(urls).toHaveLength(4);
      await tick(5500);
      expect(urls).toHaveLength(6);
      if (success) recover();
      await tick(15000);
      expect(urls).toHaveLength(6);
      await tick(15750);
      for (const t of [30000, 60000, 120000]) await tick(t);
      expect(urls).toHaveLength(8);
      expect(far.rows).toEqual(success ? ['east-s1'] : []);
    }));
  it.each(['dispose', 'unwanted'])('cancels after %s', action =>
    exercise(503, async ({ tick, far, urls }) => {
      await tick(0);
      if (action === 'dispose') far.dispose();
      await tick(1500, action === 'unwanted' ? [] : undefined);
      expect(urls).toHaveLength(2);
    }));
  it('never starts a second row during a retry', () =>
    exercise(503, async ({ tick, urls, hold, far }) => {
      await tick(0);
      const release = hold();
      try {
        await tick(1250);
        await tick(2000, ['east-s1', 'east-s2']);
        const resume = vi.fn();
        expect(far.prepareR16(resume)).toBe(true);
        expect(urls).toHaveLength(3);
        expect(resume).not.toHaveBeenCalled();
        release();
        await vi.waitFor(() => expect(resume).toHaveBeenCalledOnce());
        expect(urls).toHaveLength(5);
      } finally { release(); }
    }));
  it('resumes R16 immediately on failure and never waits for the retry', () =>
    exercise(503, async ({ far, urls }) => {
      const resume = vi.fn();
      expect(far.prepareR16(resume)).toBe(true);
      await vi.waitFor(() => expect(resume).toHaveBeenCalledOnce());
      expect(far.prepareR16(resume)).toBe(false);
      expect(urls).toHaveLength(2);
    }));
});

it('repaints visible east and hidden R16, and paints a pending row with the latest day', async () => {
  const marks: { radii: number[]; opacity: number; colour: string }[] = [];
  const ctx = {
    fillStyle: '', globalAlpha: 1, radii: [] as number[],
    setTransform() {}, beginPath() { this.radii = []; }, fillRect() {}, drawImage() {}, clearRect() {},
    save() {}, restore() {}, rect() {}, clip() {}, moveTo() {},
    arc(_x: number, _z: number, radius: number) { this.radii.push(radius); },
    fill() { marks.push({ radii: this.radii, opacity: this.globalAlpha, colour: this.fillStyle }); },
  };
  const summer = [
    { radii: [8], opacity: 1, colour: '#566e43' },
    { radii: [6.3], opacity: 1, colour: '#737b48' },
  ];
  const winter = { radii: [8, 6.3], opacity: .5, colour: '#875c5d' };
  const canvas = () => ({ getContext: () => ctx, width: 10, height: 10,
    toBlob: (send: (blob: Blob) => void) => send(new Blob()) });
  groundMapMock.mockImplementation(() => new THREE.CanvasTexture(canvas() as unknown as HTMLCanvasElement));
  vi.stubGlobal('document', { createElement: canvas });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const decode = vi.fn(async () => { await gate; return { close() {} }; });
  vi.stubGlobal('createImageBitmap', decode);
  const fetch = vi.fn(async (url: string) => {
    if (url.includes('east-s2')) await gate;
    if (url.endsWith('.bin.gz')) return new Response(encodeEastFar(area, colors).buffer as ArrayBuffer);
    return Response.json({ bounds: area.area.bounds, roads: [], treeLowCount: 2, trees: [[0, 0, 10, 8], [1, 0, 10, 6.3], [2, 0, 10, 4]] });
  });
  vi.stubGlobal('fetch', fetch);
  const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8, strip: area.area.bounds,
    view: () => view({ visible: ['east-s1', 'r16', 'east-s2'], built: [] }), mounted: id => id === 'r16', white() {} });
  try {
    far.setSeason(195);
    far.tick(0);
    await vi.waitFor(() => expect(far.rows).toHaveLength(1));
    far.tick(500);
    await vi.waitFor(() => expect(far.rows).toHaveLength(2));
    far.tick(1000);
    expect(far.shows('east-s1')).toBe(true);
    expect(far.shows('r16')).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(6);
    expect(marks).toEqual([...summer, ...summer]);
    const maps = (far.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[])
      .flatMap(mesh => mesh.material.map ? [mesh.material.map] : []);
    expect(maps).toHaveLength(2);
    const versions = maps.map(map => map.version);
    far.setSeason(93);
    await vi.waitFor(() => expect(decode).toHaveBeenCalledOnce());
    far.setSeason(15);
    release();
    await vi.waitFor(() => expect(marks.slice(4)).toEqual([winter, winter, winter]));
    expect(maps[0].version).toBeGreaterThan(versions[0]);
    expect(maps[1].version).toBeGreaterThan(versions[1]);
    far.setSeason(16); // Auto, still bare.
    far.cover('r16');
    far.tick(1500);
    expect(decode).toHaveBeenCalledTimes(3);
    expect(fetch).toHaveBeenCalledTimes(6);
    // A refused decode leaves that row alone and does not block the others.
    decode.mockRejectedValueOnce(new Error('out of memory'));
    far.setSeason(195);
    await vi.waitFor(() => expect(marks.slice(7)).toEqual([...summer, ...summer]));
    expect(fetch).toHaveBeenCalledTimes(6);
  } finally { release(); far.dispose(); vi.unstubAllGlobals(); }
});

describe('I-85 west backing', () => {
  const r16 = { ...area, area: { ...area.area, id: 'r16' } };
  it('adds the same reserved deck after the skirt for visitors and the strip', () => {
    const roads = [
      [[1800,-6387.04],[1529.01,-6269.26]], [[1512.77,-6232.2],[1717.61,-6327.17]],
      [[1717.61,-6327.17],[1800,-6362.07]], [[982.48,-5830.41],[1512.77,-6232.2]],
      [[1529.01,-6269.26],[805.58,-5704.19]], [[1500,-6100],[1800,-6362.07]],
    ].map((pts,i) => ({ pts, bridge:i !== 3 && i !== 4, cls:'motorway' }));
    const city = { roads, bounds:{minX:-1000,maxX:1800,minZ:-6500,maxZ:-5700} } as unknown as Parameters<typeof farRoads>[0];
    const make = (row = r16) => {
      const { masses } = farRow(row, colors, row.area.bounds);
      farWindows(masses, [masses]);
      return masses;
    };
    try {
      vi.stubGlobal('__CITY_STRIP__', false);
      const off = make({ ...r16, area: { ...r16.area, id: 'east-s2' } });
      const visitor = make();
      expect(farRoads(city).roads.map(r => r.pts)).toEqual(roads.slice(3).map(r => r.pts));
      expect(off.index!.count).toBe(18*3);
      vi.stubGlobal('__CITY_STRIP__', true);
      const on = make();
      expect(visitor.index!.array).toEqual(on.index!.array);
      expect(visitor.attributes.position.array).toEqual(on.attributes.position.array);
      expect(farRoads(city).roads.map(r => r.pts)).toEqual(roads.slice(3).map(r => r.pts));
      expect(on.index!.array).toBeInstanceOf(Uint16Array);
      expect(on.index!.count-off.index!.count).toBe(westDeckTriangles*3);
      const base = off.attributes.position.count;
      expect(on.attributes.position.count-base).toBe(1006);
      expect(on.userData.skirt).toEqual(off.userData.skirt);
      for (const [name, a] of Object.entries(off.attributes))
        expect(on.attributes[name].array.slice(0,a.array.length)).toEqual(a.array);
      const size = (g: THREE.BufferGeometry) => g.index!.array.byteLength +
        Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0);
      expect(2*(size(on)-size(off))).toBe(westDeckBytes);
      const p = on.attributes.position;
      for (const [i,y,z] of [[10,-54.96,-6362.07],[41,-54.95,-6387.04]]) {
        expect(p.getX(base+i)).toBeCloseTo(1800,1);
        expect(p.getY(base+i)).toBeCloseTo(y,2);
        expect(p.getZ(base+i)).toBeCloseTo(z,2);
      }
    } finally { vi.unstubAllGlobals(); }
  });

  it('keeps both full edges and medians when the Low strip spaces out the lane dashes', () => {
    const build = (thinWest: boolean) => {
      const {masses} = farRow({...r16,thinWest},colors,r16.area.bounds);
      farWindows(masses,[masses]);
      return masses;
    };
    const full = build(false), low = build(true);
    const size = (g: THREE.BufferGeometry) => g.index!.array.byteLength +
      Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0);
    expect(full.index!.count-low.index!.count).toBe(savedWestTriangles*3);
    expect(2*(size(full)-size(low))).toBe(savedWestBytes);
    expect(savedWestTriangles).toBe(80);
    // Every white divider must still reach the west landing. Each lane
    // starts near x 1800, then its four-vertex dashes run west in order.
    const pos = low.attributes.position;
    let west = 1800, dividers = 0;
    for (let i=pos.count-187*4-2*18; i<pos.count;) {
      const c = low.attributes.color;
      if (c.getX(i)>2*c.getZ(i)) { i+=18; continue; } // median
      if (pos.getX(i)>west+20) {
        expect(west).toBeLessThan(1550);
        dividers++;
      }
      west = pos.getX(i+2);
      i+=4;
    }
    expect(west).toBeLessThan(1550);
    expect(dividers+1).toBe(8);
    // Treads, white edges and each 18-vertex median retain their coordinates.
    const xyz = (g: THREE.BufferGeometry) => {
      const p = g.attributes.position;
      return new Set(Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)].join()));
    };
    const retained = xyz(low);
    const p = full.attributes.position;
    for (let i=p.count-1006;i<p.count;i++) {
      if (i<p.count-1006+62 || p.getX(i)>1730 ||
          full.attributes.color.getX(i)>2*full.attributes.color.getZ(i))
        expect(retained.has([p.getX(i),p.getY(i),p.getZ(i)].join())).toBe(true);
    }
    low.dispose();
    full.dispose();
  });

  it('continues the four lane dividers and median on each side of the oblique cut', () => {
    vi.stubGlobal('__CITY_STRIP__',true);
    try {
      const { masses } = farRow(r16, colors, r16.area.bounds);
      const p = masses.attributes.position;
      // Project back into the eastern road kit’s frame. The near packet
      // ends at station 0 NB and -2.14 SB, measured towards the west.
      for (const [z, slope, last, median] of [
        [-6362.07,41.88/101.44,0,-8.875], [-6387.04,8.21/19.36,-2.14,8.875],
      ]) {
        const points = [];
        for (let i=p.count-1006+62; i<p.count; i++) {
          const x=p.getX(i)-1800, dz=p.getZ(i)-z, scale=Math.hypot(1,slope);
          points.push({ s:(dz*slope-x)/scale, offset:(dz+x*slope)/scale });
        }
        for (const lane of [-1.5,-.5,.5,1.5]) {
          const line = points.filter(v=>Math.abs(v.offset-lane*3.55)<.2 && v.s>5 && v.s<15);
          expect(line).toHaveLength(4);
          const ends = line.map(v=>v.s).sort((a,b)=>a-b);
          expect(ends[0]).toBeCloseTo(last+9,1);
          expect(ends[3]).toBeCloseTo(last+12,1);
          const across = line.map(v=>v.offset);
          expect(Math.max(...across)-Math.min(...across)).toBeCloseTo(.28,1);
        }
        expect(points.filter(v=>Math.abs(v.offset-median)<.18 && Math.abs(v.s-median*slope)<.1)).toHaveLength(2);
      }
      masses.dispose();
    } finally { vi.unstubAllGlobals(); }
  });

  it.each([true,false].flatMap(strip => [0,1,2].map(failures => ({strip, failures}))))(
    'shares a west request before S1 and bounds failures at one retry (strip $strip, $failures failures)', async ({strip, failures}) => {
    vi.stubGlobal('__CITY_STRIP__',strip);
    const ctx = { setTransform() {}, beginPath() {}, fill() {}, fillRect() {}, drawImage() {}, clearRect() {} };
    groundMapMock.mockImplementation(() => new THREE.CanvasTexture({ getContext: () => ctx, width: 10, height: 10 } as unknown as HTMLCanvasElement));
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    let resume!: () => void, tries = 0;
    const wait = new Promise<void>(resolve => { resume = resolve; });
    vi.stubGlobal('fetch', async (url: string) => {
      if (!url.endsWith('.bin.gz')) return Response.json({bounds:area.area.bounds, roads:[]});
      if (url.includes('r16')) {
        tries++;
        await wait;
        if (tries <= failures) return new Response(null,{status:503});
        return new Response(encodeEastFar(r16,colors).buffer as ArrayBuffer);
      }
      return new Response(encodeEastFar(area,colors).buffer as ArrayBuffer);
    });
    const warn = vi.spyOn(console,'warn').mockImplementation(()=>{});
    const far = createEastFar({dataRoot:'/data',quality:'low',sceneZeroM:323.8,strip:area.area.bounds,
      bridge:strip ? {takeOpening:()=>true} as unknown as NonNullable<Parameters<typeof createEastFar>[0]['bridge']> : undefined,
      view:()=>view({visible:strip ? ['east-s1'] : ['east-s1','r16'],built:[]}),mounted:()=>false,white(){}});
    try {
      far.tick(0);
      expect(tries).toBe(1); // Far S1 started the request before the near build.
      const near = far.ensureWest();
      await new Promise(resolve=>setTimeout(resolve,10));
      expect(tries).toBe(1);
      expect(far.rows).toEqual([]);
      resume();
      await near;
      expect(far.shows('r16')).toBe(failures<2);
      await vi.waitFor(()=>expect(far.rows).toContain('east-s1'));
      far.tick(250);
      expect(far.shows('east-s1')).toBe(true);
      expect(tries).toBe(Math.min(2,failures+1));
    } finally { resume(); far.dispose(); warn.mockRestore(); vi.unstubAllGlobals(); }
  });
});
