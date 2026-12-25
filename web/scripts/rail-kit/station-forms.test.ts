import { Raycaster, Vector3, type Mesh } from 'three';
import { expect, it } from 'vitest';
import { CAR_FLOOR, CAR_WIDTH } from '../../src/vignette/cq400';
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
