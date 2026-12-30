import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BufferAttribute, Color, Group, MeshLambertMaterial, type BufferGeometry, type Mesh } from 'three';
import { expect, it } from 'vitest';
import { dormancy, dormantColour } from '../../landscape/dormancy';
import { dusting } from '../../materials/dusting';
import { frames, planting, sites } from './buckhead-stations';
import type { Pin, Strip } from './packets';
import { StripRoad, type RoadPacket } from './strip-road';
import { cost, limits, Selection } from './selection';
import { stationGeometry, stationGeometryCost, stationIds, stationMount, stationNearCosts } from './station-mount';

it('prices station buffers and index spans on both tiers', () => {
  for (const tier of ['low', 'high'] as const) {
    for (const id of stationIds) {
      for (const form of ['near', 'far'] as const) {
        const built = stationGeometry(id, form, tier);
        const index = built.geometry.index!.array;
        const vertices = built.geometry.attributes.position.count;
        expect(Math.max(...index)).toBeLessThan(vertices);
        for (let i = 0; i < index.length; i += 3)
          expect(new Set(index.slice(i, i + 3)).size).toBe(3);
        const far = tier === 'low'
          ? { buckhead: [286, 134, 16100], lenox: [144, 76, 8400] }
          : { buckhead: [286, 134, 16100], lenox: [152, 80, 8944] };
        if (form === 'far') {
          const [expectedVertices, triangles, bytes] = far[id];
          expect(vertices).toBe(expectedVertices);
          expect(stationGeometryCost(built)).toEqual(cost(bytes, triangles, 1));
        } else {
          expect(stationGeometryCost(built)).toEqual(stationNearCosts[tier][id]);
        }
        built.geometry.dispose();
      }
    }
  }
});

it('retains far scenery on refusal and restores it before releasing an evicted near station', () => {
  const ledger = new Selection('low');
  const root = new Group();
  const index = new BufferAttribute(new Uint16Array([6, 7, 8, 8, 9, 6, 12, 13, 14]), 1);
  const far = [...index.array];
  const near = stationGeometry('lenox', 'near', 'low');
  const charge = stationGeometryCost(near);
  near.geometry.dispose();
  const mount = stationMount('lenox', root, index, 0, 6, ledger);
  const [x, y, z] = frames.lenox.at(0, 0, sites.lenox.level);
  ledger.charge('roads', cost(0, limits.low.triangles, 1));
  mount.update({ x, y, z }, true, 0);
  expect(root.children).toHaveLength(0);
  expect([...index.array]).toEqual(far);
  ledger.release('roads');

  mount.update({ x, y, z }, true, 0);
  expect(ledger.total()).toEqual(charge);
  expect(root.children).toHaveLength(1);
  expect([...index.array]).toEqual([6, 6, 6, 6, 6, 6, 12, 13, 14]);
  mount.update({ x, y: y + 850, z }, true, 1);
  expect(root.children).toHaveLength(1);
  mount.update({ x, y: y + 850, z }, false, 1);
  expect(root.children).toHaveLength(0);
  expect([...index.array]).toEqual(far);
  expect(ledger.total()).toEqual(cost(0));

  mount.update({ x, y, z }, true, 0);
  mount.dispose();
  expect([...index.array]).toEqual(far);
  expect(root.children).toHaveLength(0);
  expect(ledger.total()).toEqual(cost(0));
});

it('updates Lenox night lights, wet shade and snow on the first near frame', () => {
  const root = new Group(), ledger = new Selection('high');
  const index = new BufferAttribute(new Uint16Array([0, 1, 2]), 1);
  const mount = stationMount('lenox', root, index, 0, 3, ledger);
  const [x, y, z] = frames.lenox.at(0, 0, sites.lenox.level);
  const day = stationGeometry('lenox', 'near', 'high');
  try {
    dormancy.value = dusting.value = 1;
    mount.update({ x, y, z }, true, 1, .5);
    const mesh = root.children[0] as Mesh<BufferGeometry, MeshLambertMaterial>;
    const colour = mesh.geometry.getAttribute('color') as BufferAttribute;
    const original = day.geometry.getAttribute('color');
    const [i, r, , , gain] = day.lamps;
    expect(colour.getX(i)).toBeCloseTo(r * (1 + 2.3 * gain), 2);
    expect(mesh.material.color.r).toBeCloseTo(.85);
    const paint = new Color(planting).toArray();
    const lawn = Array.from({ length: original.count }, (_, j) => j)
      .find(j => [original.getX(j), original.getY(j), original.getZ(j)].every((v, k) => Math.abs(v - paint[k]) < .001));
    expect(lawn).toBeDefined();
    const snow = dormantColour(paint, 1, 1);
    expect(colour.getX(lawn!)).toBeCloseTo(snow[0], 3);
    expect(colour.updateRanges).toEqual([{ start: 0, count: colour.array.length }]);

    dormancy.value = dusting.value = 0;
    mount.update({ x, y, z }, true, 0);
    expect(colour.array).toEqual(original.array);
    expect(mesh.material.color.r).toBe(1);
  } finally {
    dormancy.value = dusting.value = 0;
    mount.dispose();
    day.geometry.dispose();
  }
});

const roadPin = process.env.STATION_ROAD_PIN;
it.skipIf(!roadPin)('walks Low road-cell corners while station indices change forms', () => {
  const load = (name: string) => join(roadPin!, name);
  const pin: Pin = JSON.parse(readFileSync(load('road-pin.json'), 'utf8'));
  const strip: Strip & { lowRoad?: RoadPacket } = JSON.parse(readFileSync(load('strip/v1/' + pin.strip.hash + '.json'), 'utf8'));
  const spec = strip.lowRoad ?? strip.road;
  if (!spec) throw Error('Station walk needs a road overlay');
  const raw = Uint8Array.from(readFileSync(load('strip/v1/' + spec.hash + '.bin'))).buffer;
  const material = new MeshLambertMaterial();
  const road = new StripRoad(spec, raw, strip.rows, material, null, 'low');
  const root = new Group(), ledger = new Selection('low');
  const index = new BufferAttribute(new Uint16Array([0, 1, 2, 3, 4, 5]), 1);
  const mounts = stationIds.map((id, i) => stationMount(id, root, index, 3 * i, 3, ledger));
  const roadIndex = road.mesh.geometry.index!, far = road.mesh.geometry.drawRange.count;
  const offsets = [[-12,-12], [12,-12], [12,12], [-12,12], [-12,-12]];
  let peak = far, entered = 0, exited = 0, before = 0;
  try {
    for (const [x, z] of [[2200,-10500], [3000,-10500], [3000,-9700], [2200,-9700]]) {
      for (const distance of [310, 850, 920, 310]) for (const [dx, dz] of offsets) {
        const camera = { x: x + dx, z: z + dz, y: distance - 35 };
        road.update(camera.x, camera.z, distance);
        peak = Math.max(peak, road.mesh.geometry.drawRange.count);
        for (const mount of mounts) mount.update(camera, true, .5, .5);
        const next = root.children.length;
        if (next > before) entered++;
        if (next < before) exited++;
        before = next;
      }
    }
    expect(entered).toBeGreaterThan(0);
    expect(exited).toBeGreaterThan(0);
    expect(peak).toBeGreaterThan(far);
    expect(peak).toBeLessThanOrEqual(roadIndex.count);
    console.log({ corners: 4, samples: 80, peak, capacity: roadIndex.count, entered, exited });
  } finally {
    for (const mount of mounts) mount.dispose();
    road.mesh.geometry.dispose();
    material.dispose();
  }
  expect([...index.array]).toEqual([0, 1, 2, 3, 4, 5]);
  expect(ledger.total()).toEqual(cost(0));
});

it.each(['low', 'high'] as const)('lights the %s platforms and entrances without boosting the lamp heads', tier => {
  for (const id of stationIds) for (const form of ['near', 'far'] as const) {
    const { geometry, lamps } = stationGeometry(id, form, tier);
    try {
      const gains = (paint: string) => {
        const tint = new Color(paint);
        const values: number[] = [];
        for (let i = 0; i < lamps.length; i += 5)
          if (Math.hypot(lamps[i + 1] - tint.r, lamps[i + 2] - tint.g, lamps[i + 3] - tint.b) < .001) values.push(lamps[i + 4]);
        return values;
      };
      const glazing = id === 'buckhead' ? '#5d7480' : '#4a5f69';
      expect(Math.min(...gains(glazing))).toBeGreaterThan(10);
      expect(gains(glazing).length).toBeGreaterThan(0);
      if (form === 'near') {
        const paving = gains(id === 'buckhead' ? '#c9c3b6' : '#d8d1c2');
        if (id === 'buckhead') {
          expect(Math.max(...paving)).toBeCloseTo(5.06, 2);
          expect(Math.min(...paving)).toBeGreaterThan(1.7);
          expect(Math.min(...paving)).toBeLessThan(3);
        } else {
          expect(Math.max(...paving)).toBeGreaterThan(7);
          expect(Math.min(...paving)).toBeLessThan(2);
        }
        expect(Math.max(...gains('#fff0cf'))).toBe(60);
      }
    } finally {
      geometry.dispose();
    }
  }
});

it.each(['low', 'high'] as const)('warms the %s Buckhead paving and restores the daylight colour', tier => {
  const root = new Group(), ledger = new Selection(tier);
  const index = new BufferAttribute(new Uint16Array([0, 1, 2]), 1);
  const mount = stationMount('buckhead', root, index, 0, 3, ledger);
  const [x, y, z] = frames.buckhead.at(0, 0, sites.buckhead.level);
  const base = stationGeometry('buckhead', 'near', tier);
  try {
    mount.update({ x, y, z }, true, 1);
    const colour = (root.children[0] as Mesh<BufferGeometry>).geometry.getAttribute('color');
    const i = base.lamps.findIndex((v, k) => k % 5 === 4 && Math.abs(v - 5.06) < .001);
    expect(i).toBeGreaterThan(0);
    const [j, , g, b, gain] = base.lamps.slice(i - 4, i + 1);
    expect(colour.getY(j)).toBeCloseTo(g * (1 + 1.4 * gain), 2);
    expect(colour.getZ(j)).toBeCloseTo(b * (1 + .48 * gain), 2);
    mount.update({ x, y, z }, true, 0);
    expect(colour.getY(j)).toBeCloseTo(g, 3);
    expect(colour.getZ(j)).toBeCloseTo(b, 3);
  } finally {
    base.geometry.dispose();
    mount.dispose();
  }
});
