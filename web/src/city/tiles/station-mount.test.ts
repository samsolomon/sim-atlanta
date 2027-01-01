import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BufferAttribute, Color, Float16BufferAttribute, Group, MeshLambertMaterial, type BufferGeometry, type Mesh } from 'three';
import { expect, it } from 'vitest';
import { dormancy, dormantColour } from '../../landscape/dormancy';
import { dusting } from '../../materials/dusting';
import { frames, planting, sites } from './buckhead-stations';
import type { Pin, Strip } from './packets';
import { StripRoad, type RoadPacket } from './strip-road';
import { cost, limits, Selection } from './selection';
import { stationGeometry, stationGeometryCost, stationIds, stationMount, stationNearCosts, writeRailLamp } from './station-mount';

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
          ? { buckhead: [286, 134, 16100], lenox: [144, 76, 8280] }
          : { buckhead: [286, 134, 16100], lenox: [152, 80, 8744] };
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
    expect(colour.getX(i)).toBe(new Float16BufferAttribute(3, 3).setXYZ(0, r - 1.6 * gain, 0, 0).getX(0));
    const glass = new Color('#4a5f69');
    const lamp = day.lamps.findIndex((r, offset) => offset % 5 === 1 &&
      Math.abs(r - glass.r) < .001 && Math.abs(day.lamps[offset + 1] - glass.g) < .001 &&
      Math.abs(day.lamps[offset + 2] - glass.b) < .001);
    expect(lamp).toBeGreaterThan(0);
    const [glassVertex, glassR, glassG, glassB, glassGain] = day.lamps.slice(lamp - 1, lamp + 4);
    const expected = new Float16BufferAttribute(3, 3).setXYZ(0,
      glassR * (1 + 2.3 * glassGain), glassG * (1 + 1.55 * glassGain), glassB * (1 + .72 * glassGain));
    expect(colour.array.slice(3 * glassVertex, 3 * glassVertex + 3)).toEqual(expected.array);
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
      expect(Math.min(...gains(glazing).map(Math.abs))).toBeGreaterThan(10);
      expect(gains(glazing).length).toBeGreaterThan(0);
      if (id === 'lenox' && form === 'far') {
        const pools = gains('#cfc8ba');
        expect(pools).toHaveLength(tier === 'low' ? 6 : 10);
        const { r, g, b } = new Color('#cfc8ba');
        const written = new Float16BufferAttribute(3, 3);
        const expected = new Float16BufferAttribute(3, 3)
          .setXYZ(0, r + 1.6 * 4.8, g + .51 * 4.8, b + .06 * 4.8);
        for (const gain of pools) {
          writeRailLamp(written, 0, r, g, b, gain, 1);
          expect(written.array).toEqual(expected.array);
        }
      }
      if (form === 'near') {
        const paving = gains(id === 'buckhead' ? '#c9c3b6' : '#d8d1c2');
        expect(paving.length).toBeGreaterThan(0);
        expect(paving.every(gain => gain < 0)).toBe(true);
        expect(Math.max(...paving.map(Math.abs))).toBeGreaterThan(7);
        expect(Math.min(...paving.map(Math.abs))).toBeLessThan(id === 'lenox' ? 3 : 2);
        expect(Math.max(...gains('#fff0cf'))).toBe(60);
      }
    } finally {
      geometry.dispose();
    }
  }
});
