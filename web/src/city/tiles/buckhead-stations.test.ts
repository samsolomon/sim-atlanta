import { expect, it } from 'vitest';
import { CAR_FLOOR, CAR_WIDTH } from '../../vignette/cq400';
import { berth, drawFar, drawPlatform, drawStation, frames, lenoxGhost, sites, stationYields, type SiteId } from './buckhead-stations';
import { collect, datum, lip, railLocator, stationForm } from './station-kit';
import { rails } from './station-rails.fixture';

const ids: SiteId[] = ['buckhead', 'lenox'];

it('keeps a 130 mm gap to both tracks and sits on the train floor', () => {
  for (const id of ids) for (const high of [false, true]) for (const lift of [0, 3.5]) {
    const rail = rails(lift), locate = railLocator(sites[id].route, rail, frames[id]);
    const { position } = collect(face => drawPlatform(face, id, rail, high));
    let edges = 0;
    for (let i = 0; i < position.length; i += 3) {
      const [u, v] = frames[id].local(position[i], position[i + 2]), [a, b] = locate(u);
      const top = (a.head + b.head) / 2 + CAR_FLOOR;
      // Pool cuts lie on the platform's own chords, so between samples they
      // show its true sag: up to 4.3 mm sideways and .13 mm in height.
      expect(v - a.v).toBeGreaterThanOrEqual(lip - 5e-3);
      expect(b.v - v).toBeGreaterThanOrEqual(lip - 5e-3);
      if (Math.abs(position[i + 1] - top) < 1e-3 && Math.min(v - a.v, b.v - v) < lip + 5e-3) edges++;
      else expect(position[i + 1]).toBeLessThan(top + 1e-3);
    }
    expect(edges).toBeGreaterThan(30);
  }
});

it('keeps chords within 4 cm, under a third of the boarding gap, between cuts', () => {
  for (const id of ids) {
    const locate = railLocator(sites[id].route, rails(), frames[id]);
    for (let u = -sites[id].half; u < sites[id].half; u += 10) {
      const [p, m, q] = [u, u + 5, u + 10].map(at => locate(Math.min(at, sites[id].half)));
      if (u + 10 > sites[id].half) continue;
      for (const i of [0, 1]) expect(Math.abs((p[i].v + q[i].v) / 2 - m[i].v)).toBeLessThan(.04);
    }
  }
});

it('stops six cars on the island, away from the timetable points', () => {
  const stops = { buckhead: [2208, -10457], lenox: [3084, -10173] } as const;
  for (const id of ids) {
    const b = berth(id);
    expect(b.trainHalf).toBeCloseTo(70.95);
    expect(b.spare).toBeGreaterThan(9);
    const [x, z] = stops[id], [u] = frames[id].local(x, z);
    expect(Math.abs(u)).toBeGreaterThan(60);
  }
  expect(() => berth('buckhead', 7)).toThrow(/Short/);
});

it('leaves the far masses clear of every train', () => {
  // Six Buckhead cars plus their tail pass under all three covers.
  const rail = rails(), { position, index } = collect(face => drawFar(face, 'buckhead', rail));
  const locate = railLocator('RED', rail, frames.buckhead);
  for (let i = 0; i < index.length; i += 3) {
    const corners = [0, 1, 2].map(k => {
      const j = 3 * index[i + k];
      return [...frames.buckhead.local(position[j], position[j + 2]), position[j + 1]];
    });
    // Sample each face densely and look inside the car envelope.
    for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12 - a; b++) {
      const w = [a / 12, b / 12, 1 - (a + b) / 12];
      const [u, v, h] = [0, 1, 2].map(k => corners.reduce((s, c, n) => s + w[n] * c[k], 0));
      if (u < -115 || u > 177) continue;
      for (const t of locate(u))
        expect(Math.abs(v - t.v) < CAR_WIDTH / 2 && h > t.head + .2 && h < t.head + 4.5, [u, v, h - t.head].map(n => n.toFixed(2)).join()).toBe(false);
    }
  }
});

it('prices both forms', () => {
  const count = (id: SiteId, form: 'near' | 'far', high: boolean) => collect(f => drawStation(f, id, rails(), form, high)).triangles;
  const prices = ids.map(id => ({ id, far: count(id, 'far', false), nearLow: count(id, 'near', false), nearHigh: count(id, 'near', true) }));
  console.log(JSON.stringify(prices), 'lenox platform', [false, true].map(h => collect(f => drawPlatform(f, 'lenox', rails(), h)).triangles));
  for (const p of prices) expect(p.far).toBeLessThanOrEqual(100);
  expect(prices[0].nearLow).toBeLessThanOrEqual(1750);
  expect(prices[0].nearHigh).toBeLessThanOrEqual(3900);
});

it('moves with the rails and rejects a missing track', () => {
  const y = (lift: number) => collect(f => drawPlatform(f, 'buckhead', rails(lift), false)).position.filter((_, i) => i % 3 === 1);
  const [a, b] = [y(0), y(2)];
  a.forEach((h, i) => expect(b[i] - h).toBeCloseTo(2));
  expect(() => drawPlatform(() => {}, 'buckhead', () => { throw Error('Outside track'); }, false)).toThrow(/Outside/);
});

it('cuts ground to the bed at Buckhead and never opens the Lenox bore', () => {
  const rail = rails(), locate = railLocator('RED', rail, frames.buckhead);
  const cuts = stationYields('buckhead', rail);
  for (let u = -124; u < 177; u += 7) for (const v of [-9, 0, 9]) {
    const [x, , z] = frames.buckhead.at(u, v, 0), bed = Math.min(...locate(u).map(p => p.bed));
    const under = cuts.filter(c => {
      const us = c.ring.map(p => frames.buckhead.local(...p)[0]);
      return u >= Math.min(...us) && u <= Math.max(...us);
    });
    expect(under.length).toBeGreaterThan(0);
    for (const c of under) expect(bed - c.floor(x, z)).toBeCloseTo(.13, 1);
  }
  for (const c of stationYields('lenox', rail)) {
    const [x, z] = c.ring[0];
    // Remains above the roof of the tunnel envelope.
    expect(c.floor(x, z)).toBeGreaterThan(277.2 - datum + 4.9 + .6);
  }
});

it('gives the underground outline the track height back', () => {
  const g = lenoxGhost(rails(), 289.4 - datum);
  expect(g.depthM).toBeCloseTo(12.2);
  expect(g.trackSpacingM).toBeCloseTo(14.2, 0);
  expect(g.stops).toEqual(['marta:stop:906827', 'marta:stop:908717']);
});

it('holds a form through small camera moves', () => {
  expect(stationForm(790)).toBe('near');
  expect(stationForm(850)).toBe('far');
  expect(stationForm(850, 'near')).toBe('near');
  expect(stationForm(901, 'near')).toBe('far');
});

it('pools light under each Buckhead lamp with darker paving between', () => {
  const { lights } = sites.buckhead;
  for (const high of [false, true]) {
    const { lamps, position } = collect(f => drawPlatform(f, 'buckhead', rails(), high));
    const gains = lamps.flatMap(l => typeof l.gain === 'number' ? Array<number>(4).fill(l.gain) : l.gain);
    // Match each lit corner to its place along the platform.
    const at = lamps.flatMap(l => [0, 1, 2, 3].map(k => frames.buckhead.local(position[3 * (l.first + k)], position[3 * (l.first + k) + 2])[0]));
    const near = (u: number) => Math.max(...gains.filter((_, i) => Math.abs(at[i] - u) < .35));
    expect(Math.max(...gains)).toBeLessThanOrEqual(2.1);
    for (const [i, l] of lights.entries()) {
      expect(near(l)).toBeGreaterThan(1.9);
      if (i) expect(near((l + lights[i - 1]) / 2)).toBeLessThan(near(l) / 3);
    }
  }
});
