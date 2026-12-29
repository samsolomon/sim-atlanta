import { readFileSync } from 'node:fs';
import { Box3, BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Raycaster, Scene, Vector3, type WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { createSeventeenthTower } from '../city/171-seventeenth';
import { create201Seventeenth } from '../city/201-seventeenth';
import { create271Seventeenth } from '../city/271-seventeenth';
import { createAtlantic } from '../city/the-atlantic';
import { createTwelveMidtown } from '../city/twelve-midtown';
import { atlanticDeck, cullAtlanticRowMesh, cullBehindAtlantic } from './atlantic-deck';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import type { TerrainCity } from './transport-data';

declare const __ATLANTIC_DECK__: boolean;

const root = new URL('../../../pipeline/prototypes/square-board/brookwood-south/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root));
const city = JSON.parse(read('context.json').toString()) as TerrainCity;
const manifest = JSON.parse(read('ground.json').toString());
const original = read('ground.i16');
const deck = atlanticDeck(city, manifest)!;

it('rejects a different grid or a missing podium', () => {
  expect(atlanticDeck(city, { ...manifest, sha256: 'other' })).toBeNull();
  expect(atlanticDeck({ ...city, buildings: city.buildings.filter(b => b.id !== 'osm:way:1469757369') }, manifest)).toBeNull();
});

it('pins both wall bottoms, cinema roof, arch and ten-storey apartment parapet independently', () => {
  const site = (id: string) => deck.city.buildings.find(b => b.id === 'osm:way:' + id)!;
  const parent = site('269542271'), amli = site('1469757369');
  for (const b of [parent, amli]) {
    expect(b.structuralBase).toBeCloseTo(-47.55);
    expect(b.floorY).toBe(b.structuralBase);
    for (const [x,z] of b.rings[0]) expect(deck.at(x,z), [x,z].join(',')).toBe(b.structuralBase);
  }
  const roof = (id: string) => parent.floorY! + 323.8 + parent.parts!.find(p => p.id === 'osm:way:' + id)!.h;
  expect(roof('746812474')).toBeCloseTo(293.9);
  expect(roof('1562299154')).toBeCloseTo(302.4);
  expect(amli.floorY! + 323.8 + amli.h! + 1.1).toBeCloseTo(309.25);
});

it('checks the drawn 17th Street tower shells against their own footprints', () => {
  const grid = new GroundGrid(manifest,new Uint8Array(original).buffer);
  const buildings = (__ATLANTIC_DECK__ ? deck.city : city).buildings;
  for (const [id,make] of [
    [269542125,createSeventeenthTower], [269542287,create201Seventeenth],
    [269542282,create271Seventeenth], [269542078,createAtlantic], [247997228,() => createTwelveMidtown(buildings,grid,'high')],
  ] as const) {
    const site = buildings.find(b => b.id === 'osm:way:' + id)!;
    const model = make(buildings,site,grid);
    const bounds = new Box3().setFromObject(model!.group);
    const lowest = Math.min(...site.rings[0].map(([x,z]) => grid.sample(x,z)!));
    expect(bounds.min.y + 323.8, site.id).toBeCloseTo(__ATLANTIC_DECK__ ? 276.25 : lowest-.35, 2);
    if (id === 269542125) expect(bounds.max.y+323.8).toBeCloseTo(382.4, 2);
  }
});

it('separates the upper Market turn and lower service approaches', () => {
  expect(deck.at(-323,-4459)).toBeCloseTo(-47.55);
  for (const [x,z] of [[-401,-4477],[-323,-4476],[-233,-4465],[-473,-4470]]) expect(deck.at(x,z)).toBeNull();
  for (const road of city.roads.filter(r => r.cls === 'service' && r.pts.some(([x,z]) => z < -4470 && x > -480 && x < -310))) {
    for (const [x,z] of road.pts) expect(deck.at(x,z,road)).toBeNull();
  }
});

it('seats all 23 northern shells and keeps both lower approaches and the central court open', () => {
  const fitted = deck.city.buildings.filter(b => b.structuralBase !== undefined);
  expect(fitted).toHaveLength(23);
  for (const b of fitted) for (const [x,z] of b.rings[0]) {
    expect(deck.at(x,z), b.id).toBe(b.structuralBase);
  }
  for (const [x,z] of [[-475,-4182],[-625,-4218],[-662,-4160]]) expect(deck.at(x,z)).toBeNull();
  for (const [x,z] of [[-431,-4355],[-380,-4217],[-325,-4155],[-547,-4159]]) expect(deck.at(x,z)).toBeCloseTo(-47.55);
  const tower = fitted.find(b => b.id === 'osm:way:269542125')!;
  expect(tower.parts!.map(p => p.h + 276.25).sort()).toEqual([365.4,374.4,382.4]);
  const store = fitted.find(b => b.id === 'osm:way:269542267')!;
  expect(store.parts!.map(p => p.h + 276.25).sort()).toEqual([282.2,288,293.5]);
});

it('carries the mapped lower driveway down to the Fowler carriageway', () => {
  const service = city.roads.find(r => r.cls === 'service' && r.pts.some(([x,z]) => x === -204.06 && z === -4280.82))!;
  const levels = service.pts.map(([x,z]) => deck.at(x,z,service)! + 323.8);
  expect(levels[0]).toBeGreaterThan(levels[1]);
  expect(levels[1]).toBeGreaterThan(levels[2]);
  expect(levels[2]).toBeCloseTo(267.70);
  for (const [x,z] of [[-197.3,-4286.5],[-193.9,-4275.5]]) {
    expect(deck.at(x,z,service)! - deck.at(x,z)!).toBeCloseTo(.04);
  }
});

it('meets the curved parking platform along the service drive behind the store', () => {
  const lanes = city.roads.filter(r => r.cls === 'service' && r.pts.some(([x,z]) => x === -187.82 && z === -4222.18));
  expect(lanes).toHaveLength(2);
  for (const lane of lanes) {
    let previous = 276.25;
    for (const [x,z] of lane.pts) {
      const height = deck.at(x,z,lane)! + 323.8;
      expect(height).toBeLessThanOrEqual(previous+.001);
      expect(height).toBeGreaterThanOrEqual(271.849);
      previous = height;
    }
    expect(previous).toBeCloseTo(271.85);
  }
  const store = deck.city.buildings.find(b => b.id === 'osm:way:269542267')!;
  const { group } = deck.lab(deck.city.buildings,store,true);
  group.updateMatrixWorld(true);
  const platform = group.getObjectByName('Atlantic Station department store platform')!;
  expect(platform).toBeTruthy();
  const [hit] = new Raycaster(new Vector3(-187,0,-4226.2),new Vector3(0,-1,0)).intersectObject(platform,true);
  expect(hit.point.y).toBeCloseTo(deck.at(-187,-4225.9,lanes[0])!,3);
});

it('distinguishes the apron from Fowler, the lower ramp and the upper retail walk', () => {
  expect(deck.at(-234,-4336)! + 323.8).toBeCloseTo(274.5);
  expect(deck.at(-192,-4283)! + 323.8).toBeCloseTo(267.68);
  expect(deck.at(-216,-4376.86)! + 323.8).toBeCloseTo(270.51);
  expect(deck.at(-216,-4376.86,{cls:'motorway',pts:[]})).toBeNull();
  expect(deck.at(-290,-4333)! + 323.8).toBeCloseTo(276.25);
});

it.each(['low','high'] as const)('keeps the bank below the slab and leaves the %s grid intact', tier => {
  const grid = new GroundGrid(manifest, new Uint8Array(original).buffer);
  const surface = new GroundSurface(grid, tier);
  const street = surface.sampleScene(-401,-4477);
  surface.carve(deck.cuts);
  expect(Buffer.from(grid.copyBytes()).equals(original)).toBe(true);
  expect(surface.sampleScene(-401,-4477)).toBeCloseTo(street!);
  let clearance = Infinity;
  for (let x=-650; x < -165; x+=.5) for (let z=-4469; z < -4100; z+=.5) {
    const y = deck.at(x,z); if (y !== null && y < -47.56) continue;
    if (y !== null) clearance = Math.min(clearance, y - surface.sampleScene(x,z)!);
  }
  expect(clearance).toBeGreaterThan(.03);
  const board = new Mesh(undefined, new MeshLambertMaterial());
  const light = deck.mount(board,tier === 'high');
  const top = board.children[0] as Mesh;
  const [frame,lights] = board.children[1].children[0].children as Mesh[];
  // Both ends of the sloping tread share Fowler's crossfall.
  const positions = frame.geometry.getAttribute('position');
  for (const [x,z] of [[-198.4,-4289.65],[-200.5,-4296.35]]) {
    const h = deck.at(x,z)!+.04;
    let hits = 0;
    for (let i=0; i<positions.count; i++) {
      if (Math.abs(positions.getX(i)-x)<.001 && Math.abs(positions.getZ(i)-z)<.001 &&
          Math.abs(positions.getY(i)-h)<.001) hits++;
    }
    expect(hits).toBeGreaterThan(0);
    expect(h).toBeGreaterThan(surface.sampleScene(x,z)!);
  }
  // Worst close-camera samples on the west lip and coming off the ramp.
  for (const [x,z] of [[-201.395,-4298.632],[-198.888,-4289.974]]) {
    const hits = new Raycaster(new Vector3(x,-53,z),new Vector3(0,-1,0)).intersectObject(frame);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.at(-1)!.point.y).toBeGreaterThan(surface.sampleScene(x,z)!+.03);
  }
  // The lower platform soffit and the southern edge of the service lane.
  for (const x of [-203.144,-200.152]) expect(surface.sampleScene(x,-4275.994)!).toBeLessThan(-57.18);
  expect(surface.sampleScene(-210.139,-4205.003)!).toBeLessThan(deck.at(-210.139,-4205.003)!-.03);
  expect(top.material).toBe(board.material);
  expect(top.geometry.attributes.normal.getY(0)).toBe(1);
  expect(frame.geometry.attributes.position.count / 3).toBeLessThan(tier === 'low' ? 2100 : 4400);
  light(1);
  expect(lights.visible).toBe(true);
  light(0);
  expect(lights.visible).toBe(false);
  surface.geometry.dispose();
});

it('joins both rows across Market and keeps the lower 16th Street homes off the deck', () => {
  const readSouth = (f: string) => readFileSync(new URL('../midtown-upper/' + f, root));
  const lower = JSON.parse(readSouth('context.json').toString()) as TerrainCity;
  const meta = JSON.parse(readSouth('ground.json').toString());
  const bytes = readSouth('ground.i16');
  const other = atlanticDeck(lower,meta)!;
  const sites = other.city.buildings.filter(b => b.structuralBase !== undefined);
  expect(sites).toHaveLength(5);
  const southGrid = new GroundGrid(meta,new Uint8Array(bytes).buffer);
  const buildings = (__ATLANTIC_DECK__ ? other.city : lower).buildings;
  const podium = createAtlantic(buildings,buildings.find(b => b.id === 'osm:way:269542078')!,southGrid)!;
  expect(new Box3().setFromObject(podium.group).min.y+323.8).toBeCloseTo(__ATLANTIC_DECK__ ? 276.25 : 264.465,2);
  for (const b of sites) for (const [x,z] of b.rings[0]) expect(other.at(x,z),b.id).toBe(b.structuralBase);
  expect(other.at(-250,-4041)).toBeNull();
  expect(other.at(-151,-4066)).toBeNull();
  for (let x=-649; x<=-161; x++) expect(deck.at(x,-4100)).toBe(other.at(x,-4100));
  expect(deck.at(-327,-4100)!+323.8).toBeCloseTo(274.37);
  expect(other.at(-327,-4075)!+323.8).toBeCloseTo(271.9);
  const exit = lower.roads.find(r => r.cls === 'service' && r.pts.some(([x,z]) => x === -344.58 && z === -4062.99))!;
  const board = new Mesh(undefined, new MeshLambertMaterial());
  other.mount(board,false);
  const top = board.children[0];
  top.updateMatrixWorld();
  let previous = -Infinity;
  for (let i=1; i<exit.pts.length; i++) {
    const [x,z] = exit.pts[i-1], [u,v] = exit.pts[i];
    for (let j=0; j<=30; j++) {
      const px = x+(u-x)*j/30, pz = z+(v-z)*j/30;
      const height = other.at(px,pz,exit)!;
      const hit = new Raycaster(new Vector3(px,0,pz), new Vector3(0,-1,0)).intersectObject(top)[0];
      expect(hit?.point.y).toBeCloseTo(height, 3);
      expect(height).toBeGreaterThanOrEqual(previous-.001);
      expect(height).toBeLessThanOrEqual(-47.55+.001);
      if (Number.isFinite(previous)) expect(height-previous).toBeLessThan(.25);
      previous = height;
    }
  }
  expect(previous).toBeCloseTo(-47.55);
  for (const tier of ['high','low'] as const) {
    const grid = new GroundGrid(meta,new Uint8Array(bytes).buffer);
    const surface = new GroundSurface(grid,tier);
    surface.carve(other.cuts);
    expect(Buffer.from(grid.copyBytes()).equals(bytes)).toBe(true);
    let clearance = Infinity;
    for (let x=-650; x < -160; x+=.5) for (let z=-4100; z < -4035; z+=.5) {
      const top = other.at(x,z);
      if (top !== null) clearance = Math.min(clearance,top-surface.sampleScene(x,z)!);
    }
    expect(clearance).toBeGreaterThan(.03);
    surface.geometry.dispose();
  }
});

it('culls only an entirely off-camera row and restores its range for picking and shadows', () => {
  const row = new Mesh(new BoxGeometry(2800, 120, 800), new MeshLambertMaterial());
  row.position.set(400, 0, -3700);
  row.updateMatrixWorld();
  row.geometry.setDrawRange(3, 30);
  cullAtlanticRowMesh(row);
  const camera = new PerspectiveCamera(22, 384 / 692, 20, 40000);
  camera.position.set(830, 70, -3220);
  const draw = (z: number, count: number) => {
    camera.lookAt(640, 0, z);
    camera.updateMatrixWorld();
    const args = [{} as WebGLRenderer, new Scene(), camera, row.geometry, row.material, new Group()] as const;
    row.onBeforeRender(...args);
    expect(row.geometry.drawRange).toEqual({ start: 3, count });
    row.onAfterRender(...args);
    expect(row.geometry.drawRange).toEqual({ start: 3, count: 30 });
  };
  draw(-3150, -1);
  draw(-3500, 30);
  draw(-3300, 30); // The view clips the front edge.
});

it('keeps ink and follows season changes and ground swaps in the row behind 20th', () => {
  const camera = new PerspectiveCamera(22,384/692,1,40000);
  camera.position.set(-279,4,-4592);
  camera.lookAt(-341,-47.55,-4465);
  camera.updateMatrixWorld();
  const ground = new Mesh(new BoxGeometry(2800,120,800).translate(400,0,-5300), new MeshLambertMaterial());
  const tree = new InstancedMesh(new BoxGeometry(),new MeshLambertMaterial(),1);
  tree.setMatrixAt(0,new Matrix4().makeTranslation(-341,0,-5300));
  let ink = 0;
  tree.onBeforeRender = () => { ink++; };
  cullBehindAtlantic(ground,new Group().add(tree));
  const draw = (mesh: typeof ground | typeof tree, visible: boolean) => {
    const args = [{} as WebGLRenderer,new Scene(),camera,mesh.geometry,mesh.material,new Group()] as const;
    mesh.onBeforeRender(...args);
    expect(mesh.geometry.drawRange.count).toBe(visible ? Infinity : -1);
    mesh.onAfterRender(...args);
    expect(mesh.geometry.drawRange.count).toBe(Infinity);
  };
  draw(ground,false);
  draw(tree,false);
  tree.setMatrixAt(0,new Matrix4().makeTranslation(-341,-47,-4465));
  tree.boundingBox = null;
  ground.geometry = new BoxGeometry(2800,120,800).translate(400,0,-4500);
  draw(ground,true);
  draw(tree,true);
  expect(ink).toBe(2);
});
