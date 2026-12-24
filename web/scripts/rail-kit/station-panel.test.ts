import { it, expect } from 'vitest';
import { Raycaster, Vector3 } from 'three';
import { CAR_WIDTH, CAR_LENGTH, CAR_GAP, CQ400_DOORS } from '../../src/vignette/cq400';
import { boardingChoices } from '../../src/model/platforms';
import { dwell, floor, gap, sections } from './station-panel';
import { fixture } from './station.preview';
import { stationParts } from './station-parts';
import { loadFixture } from './preview';

for (const side of [true, false]) for (const curved of [true, false]) {
  const panel = fixture('covered', curved, side);
  const label = (side ? 'side' : 'island') + (curved ? ' curved' : ' straight');
  it('keeps all 24 doors inside the berth in both directions, ' + label, () => {
    const layout = { id: 'study', tracks: Object.keys(panel.offsets), platforms: panel.platforms };
    for (const direction of [1, -1] as const) {
      const faces = boardingChoices(layout, direction);
      expect(faces).toHaveLength(2);
      expect(faces[0].doorSide).toBe(side === (direction === 1) ? 'left' : 'right');
      for (const face of faces) {
        const train = dwell(panel, face.platformId, face.trackId, 105, direction, 8);
        const slab = sections(panel).find(s => s.id === face.platformId)!;
        const v = panel.offsets[face.trackId];
        const lip = slab.lips.find(l => Math.abs(l.v - v) < 2)!;
        expect(train.flatMap(c => c.doors)).toHaveLength(24);
        expect(Math.abs(train[7].s - train[0].s)).toBeCloseTo(7 * (CAR_LENGTH + CAR_GAP));
        for (const car of train) for (const door of car.doors) {
          expect(door - CQ400_DOORS.width / 2).toBeGreaterThan(slab.start);
          expect(door + CQ400_DOORS.width / 2).toBeLessThan(slab.end);
          const p = panel.track.point(door);
          const x = p.x - p.dz * lip.v, z = p.z + p.dx * lip.v;
          const separation = Math.abs((x - car.x) * Math.cos(car.angle) - (z - car.z) * Math.sin(car.angle));
          expect(Math.abs(separation - CAR_WIDTH / 2 - gap)).toBeLessThan(.025);
        }
      }
    }
  });

  for (const low of [true, false]) it('checks rendered lips, deck, stairs and tunnel clearance, ' + label + ' low=' + low, () => {
    const mesh = stationParts(panel, low);
    try {
      if (low) expect(mesh.geometry.attributes.position.count / 3).toBeLessThanOrEqual(1800);
      const cast = (s: number, v: number, y: number, dy: number) => {
        const p = panel.track.point(s);
        return new Raycaster(new Vector3(p.x - p.dz * v, y, p.z + p.dx * v),
          new Vector3(0, dy, 0)).intersectObject(mesh)[0]?.point.y;
      };
      for (const slab of sections(panel)) for (const lip of slab.lips) {
        expect(cast(53, lip.v + lip.inward * .12, 2, -1)).toBeCloseTo(floor + .01);
        expect(cast(53, lip.v - lip.inward * .1, 2, -1) ?? 0).toBeLessThan(.1);
      }
      for (const v of Object.values(panel.offsets)) {
        expect(cast(131, v, 1, 1)).toBeCloseTo(panel.soffit);
        expect(cast(119.35, v, 1, 1)).toBeGreaterThan(4.8);
      }
      const slab = sections(panel)[0], x = (slab.min + slab.max) / 2;
      expect(cast(140.1, x, 7, -1)).toBeCloseTo(floor + (panel.cutDepth - floor) / 27);
      expect(cast(147.9, x, 7, -1)).toBeCloseTo(panel.cutDepth);
      expect(cast(147.9, x, 2, 1)).toBeCloseTo(panel.cutDepth - (panel.cutDepth - floor) / 27);
    } finally {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  });
}

it('rejects invalid spans, blocked tracks, unsupported decks and wrong faces', () => {
  const panel = fixture('covered', false, true);
  const slab = panel.platforms[0];
  expect(() => dwell(panel, slab.id, 'b', 105, 1, 6)).toThrow(/face/);
  expect(() => dwell(panel, slab.id, 'a', 92, 1, 8)).toThrow(/berth/);
  expect(() => sections({ ...panel, cover: [190, 211] })).toThrow(/span/);
  expect(() => sections({ ...panel, platforms: [{ ...slab, start: -1 }] })).toThrow(/span/);
  expect(() => sections({ ...panel, soffit: 3 })).toThrow(/clearance/);
  expect(() => sections({ ...panel, cutDepth: 1 })).toThrow(/supported/);
  expect(() => sections({ ...panel, offsets: { a: 2, b: 5 } })).toThrow(/clearance/);
});

for (const kind of ['grade', 'cut', 'covered']) it('opens ' + kind + ' in the Models lab', async () => {
  const params = new URLSearchParams('view=models&dev&kit=station&case=' + kind);
  const preview = (await loadFixture(params))!;
  const { meshes } = preview(params, true, { value: 0 });
  try {
    const parts = meshes[0].userData.parts;
    expect(parts.walls > 0).toBe(kind !== 'grade');
    expect(parts.deck > 0).toBe(kind === 'covered');
    expect(meshes.filter(m => m.name === 'Scale CQ400')).toHaveLength(6);
  } finally {
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    }
  }
});

it('keeps the canopy underside on the specified supports and access on the requested face', () => {
  const panel = fixture('covered', false, true);
  panel.canopy = { underside: 5.7, bay: 10 };
  panel.platforms.reverse();
  const mesh = stationParts(panel, true);
  try {
    const ray = new Raycaster(new Vector3(-8, 3, 43), new Vector3(0, 1, 0));
    expect(ray.intersectObject(mesh)[0].point.y).toBeCloseTo(5.7);
    const stairs = new Raycaster(new Vector3(-9, 7, -39), new Vector3(0, -1, 0));
    expect(stairs.intersectObject(mesh)[0].point.y).toBeLessThan(panel.soffit);
    expect(() => sections({ ...panel, accessPlatform: 'missing' })).toThrow(/Access/);
    expect(() => sections({ ...panel, canopy: { underside: 3.8, bay: 10 } })).toThrow(/canopy/);
  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

it('supports the outer street at both ends of the curved cut', async () => {
  const params = new URLSearchParams('view=models&dev&kit=station&case=cut&curve&side');
  const preview = (await loadFixture(params))!;
  const { meshes } = preview(params, true, { value: 0 });
  try {
    for (const z of [-102, 102]) {
      const origin = new Vector3(25.0, 8, z);
      const hits = new Raycaster(origin, new Vector3(0, -1, 0)).intersectObject(meshes[1]);
      expect(hits).toHaveLength(2);
      expect(hits[0].point.y).toBeCloseTo(5.95);
      expect(hits[1].point.y).toBeCloseTo(-.05);
    }
  } finally {
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    }
  }
});
