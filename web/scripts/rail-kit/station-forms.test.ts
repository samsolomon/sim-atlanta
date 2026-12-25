import { Raycaster, Vector3, type Mesh } from 'three';
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CAR_FLOOR, CAR_GAP, CAR_LENGTH, CAR_WIDTH, CQ400_DOORS } from '../../src/vignette/cq400';
import { loadFixture } from './preview';
import { study } from './buckhead.preview';
import { medianStation, tracks } from './station-forms';
import { gap } from './station-panel';

function hit(mesh: Mesh, x: number, y: number, z: number, direction = -1) {
  mesh.updateMatrixWorld();
  return new Raycaster(new Vector3(x, y, z), new Vector3(0, direction, 0))
    .intersectObject(mesh)[0]?.point.y;
}

for (const low of [true, false]) {
  it('lands both arms after independent road changes, low=' + low, () => {
    const site = { baseY: 12, deck: 6.8,
      west: { edge: 13, roadY: .8, landing: 39, landingY: 7.9 },
      east: { edge: 11, roadY: -.5, landing: 31, landingY: 6.1 } };
    const { station, context } = medianStation(site, low);
    for (const [sign, a] of [[-1, site.west], [1, site.east]] as const) {
      expect(hit(context, sign * (a.landing + .01), 25, -103)).toBeCloseTo(site.baseY + a.landingY);
      expect(hit(context, sign * (a.edge + .1), 14, -103)).toBeCloseTo(site.baseY + a.roadY);
      for (const x of [9.01, a.edge, a.landing - .01]) {
        const y = site.baseY + site.deck + (x - 9) / (a.landing - 9) * (a.landingY - site.deck);
        expect(hit(station, sign*x, y + 1, -103)).toBeCloseTo(y);
        expect(hit(station, sign*x, y + 1, -103, 1)).toBeCloseTo(y + 3.1);
        if (x >= a.edge)
          expect(hit(station, sign*x, site.baseY + a.roadY, -103, 1)).toBeGreaterThan(site.baseY + a.roadY + 4.9);
      }
      expect(hit(station, sign * (a.landing + .01), 25, -103)).toBeUndefined();
    }
  });

  it('keeps the rail envelope and island gaps clear, low=' + low, () => {
    const { station, lights } = medianStation(study, low);
    for (const track of tracks) {
      for (const z of [-103, 0, 153, 183, 209]) for (const dx of [-1.6, 0, 1.6]) {
        const y = hit(station, track + dx, 0, z, 1);
        if (z === 0) expect(y).toBeUndefined();
        else expect(y).toBeCloseTo(5.2);
      }
      const edge = track - Math.sign(track) * (CAR_WIDTH / 2 + gap);
      expect(hit(station, edge + Math.sign(track)*.01, 2, 0)).toBeUndefined();
      expect(hit(station, edge - Math.sign(track)*.5, 2, 0)).toBeCloseTo(CAR_FLOOR);
    }
    for (const z of [-90.9, 73.9]) expect(hit(station, 0, 7, z)).toBeCloseTo(study.deck, 1);
    const count = station.geometry.attributes.position.count / 3;
    expect(Object.values<number>(station.userData.parts).reduce((a, b) => a + b)).toBe(count);
    expect(count + lights.geometry.attributes.position.count / 3).toBeLessThanOrEqual(low ? 1800 : 4800);
  });
}

it('rejects inadequate clearances and broken landing inputs', () => {
  for (const change of [{ edge: 9 }, { landing: 15 }, { landingY: 9 }, { roadY: .4 }, { edge: NaN }])
    expect(() => medianStation({ ...study, west: { ...study.west, ...change } }, true)).toThrow(/Approach/);
  expect(() => medianStation({ ...study, deck: 5 }, false)).toThrow(/levels/);
});

it('toggles only the fittings and keeps the comparison bare', async () => {
  for (const before of [true, false]) {
    const params = new URLSearchParams('view=models&dev&kit=buckhead' + (before ? '&before' : ''));
    const fixture = await loadFixture(params);
    const { meshes, setNight } = fixture!(params, true, { value: 0 });
    for (const night of [false, true, false]) {
      setNight!(night);
      expect(meshes.filter(m => m.visible).map(m => m.name)).toEqual([
        'Temporary section', ...before ? [] : ['Buckhead'], ...night && !before ? ['Night fittings'] : [], 'Scale CQ400',
      ]);
    }
  }
});

it('keeps the Low support beams under the folded roof', () => {
  const { station } = medianStation(study, true);
  for (const x of [-2.12, -2, -1.88, 1.88, 2, 2.12])
    expect(hit(station, x, 8, 0)).toBeCloseTo(5.2 - .22 * Math.abs(x) + .09 * Math.hypot(1, .22), 4);
});

it('fades every pool to the underlying platform on both tiers', () => {
  for (const low of [false, true]) {
    const { lights } = medianStation(study, low);
    expect(lights.material.transparent).toBe(true);
    expect(lights.material.depthWrite).toBe(false);
    const color = lights.geometry.getAttribute('color');
    const pos = lights.geometry.getAttribute('position');
    let fans = 0;
    for (let i = 0; i < pos.count; i += 3) {
      if (Math.abs(pos.getY(i) - CAR_FLOOR - .008) > .001) {
        expect(color.getW(i)).toBe(1);
        continue;
      }
      // One transparent draw, so the full-opacity fittings must come last.
      expect(i).toBe(fans * 3);
      expect(color.getW(i)).toBeCloseTo(.72);
      expect(color.getW(i+1)).toBe(0);
      expect(color.getW(i+2)).toBe(0);
      fans++;
    }
    expect(fans).toBe(130);
  }
});

it('fits every Red Line doorway at a centred berth in both directions', () => {
  const routes = JSON.parse(readFileSync('public/data/ga/routes.json', 'utf8')).routes;
  const red = routes.find((r: { id: string }) => r.id === 'marta:route:RED');
  const vehicles = JSON.parse(readFileSync('public/data/ga/vehicle-types.json', 'utf8'));
  const type = vehicles.find((v: { id: string }) => v.id === red.vehicleType);
  const count = Math.round(type.lengthM * type.typicalUnits / CAR_LENGTH);
  expect(count).toBe(6);
  const pitch = CAR_LENGTH + CAR_GAP;
  expect(count * pitch - CAR_GAP).toBeCloseTo(141.9);
  const { station } = medianStation(study, true);
  for (const dir of [-1, 1]) for (const track of tracks) {
    const x = track - Math.sign(track) * (CAR_WIDTH/2 + gap + .5);
    const edges: number[] = [];
    for (let i = 0; i < count; i++) {
      const centre = ((count - 1)/2 - i) * pitch;
      const doors = i === 0 || i === count-1 ? CQ400_DOORS.cab : CQ400_DOORS.middle;
      for (const door of doors) for (const side of [-1, 1]) {
        const z = dir * (centre + (i < count/2 ? door : -door) + side * CQ400_DOORS.width/2);
        edges.push(z);
        expect(hit(station, x, 2, z)).toBeCloseTo(CAR_FLOOR);
      }
    }
    expect(edges).toHaveLength(36);
    expect(80 - Math.max(...edges.map(Math.abs))).toBeCloseTo(14.49);
  }
});
