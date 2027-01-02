import { describe, expect, it } from 'vitest';
import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { Line } from '../vignette/geom';
import { eachFlowCar, FLOW_CLEAR, FLOW_MOST, FLOW_SLOWEST, FlowHours, flowRuns, flowTrack } from './lane-flow';
import { freewayTrafficAt } from './traffic-hours';

/** A lane past Five Points: 5 km in, 5 km out. Tuesday. */
const line = new Line(Array.from({ length: 401 }, (_, i) => [60 + 20 * Math.sin(i / 9), 5000 - i * 25] as [number, number]));
let id = 0;
const make = (seed: number, l = line) => flowTrack({ line: l, from: 0, to: l.length }, seed, random => ({ id: id++, threshold: random(), length: random() < .1 ? 22.97 : 4.76 }), undefined, [-1, 1]);
const tracks = [1, 2, 3, 4, 5, 6].map(n => make(n));
const day = Date.parse('2027-01-12T05:00:00Z'), clock = (hour: number, s = 0) => day + hour * 3.6e6 + s * 1000;
type At = { id: number; s: number; length: number };
const hours = new FlowHours();
const at = (track: typeof tracks[0], ms: number, view?: Frustum) => { const out: At[] = []; hours.set(ms); eachFlowCar(track, hours, view, (c, s) => out.push({ id: c.id, length: c.length, s })); return out.sort((a, b) => a.s - b.s); };

describe('lane flow', () => {
  it('is sized for every hour the profile asks for', () => {
    let most = 0, slowest = Infinity;
    for (let m = 0; m < 7 * 1440; m += 5) for (const way of ['inbound', 'outbound'] as const) {
      const c = freewayTrafficAt(new Date(day + m * 60000), way), v = c.speedMph * .44704;
      most = Math.max(most, c.density / 1000 * v); slowest = Math.min(slowest, v);
    }
    expect(most).toBeLessThanOrEqual(FLOW_MOST); expect(most).toBeGreaterThan(FLOW_MOST * .9);
    expect(slowest).toBeGreaterThanOrEqual(FLOW_SLOWEST - 1e-9);
  });
  it.each([[8, 30], [12, 15], [17, 30], [23, 6]])('at %i:00 carries about %i cars a km', (hour, want) => {
    let n = 0;
    for (const track of tracks) for (let t = -600; t <= 600; t += 200) n += at(track, clock(hour, t)).length;
    const density = n / 7 / tracks.length / line.length * 1000;
    expect(density).toBeGreaterThan(want * .85); expect(density).toBeLessThan(want * 1.15);
  });
  it('never lets two cars of a lane touch, at any hour', () => {
    for (const track of tracks) for (let h = 0; h < 48; h += .37) {
      const cars = at(track, clock(h));
      for (let i = 1; i < cars.length; i++) expect(cars[i].s - cars[i - 1].s - (cars[i].length + cars[i - 1].length) / 2).toBeGreaterThan(FLOW_CLEAR - .2);
    }
  });
  it('drives every car on without a jump, and lets none come or go on the road', () => {
    for (const track of tracks) for (const h of [5.5, 7.9, 8, 9.3, 12, 16, 17, 18.7, 22.99, 23.99]) {
      const a = at(track, clock(h)), b = new Map(at(track, clock(h, 1)).map(c => [c.id, c]));
      for (const c of a) {
        const d = b.get(c.id);
        if (!d) { expect(c.s).toBeGreaterThan(line.length - 32); continue; }
        b.delete(c.id);
        expect(d.s - c.s).toBeGreaterThan(21 * .447 * .8); expect(d.s - c.s).toBeLessThan(60 * .447 * 1.2);
      }
      for (const d of b.values()) expect(d.s).toBeLessThan(32);
    }
  });
  it('changes speed past Five Points over 2 km, not at a point', () => {
    const speed = new Map<number, number[]>();
    for (const track of tracks) for (let t = 0; t < 900; t += 30) { const a = at(track, clock(8, t)), b = new Map(at(track, clock(8, t + 1)).map(c => [c.id, c.s]));
      for (const c of a) { const n = b.get(c.id); if (n === undefined) continue; const k = Math.round(c.s / 250); (speed.get(k) ?? speed.set(k, []).get(k)!).push(n - c.s); } }
    const mean = [...speed].sort((a, b) => a[0] - b[0]).map(([, v]) => v.reduce((a, b) => a + b, 0) / v.length);
    expect(mean[4]).toBeLessThan(10); expect(mean.at(-5)!).toBeGreaterThan(12.8);
    for (let i = 1; i < mean.length; i++) expect(Math.abs(mean[i] - mean[i - 1])).toBeLessThan(.9);
  });
  it('is the same for the same clock, whatever came before', () => {
    const a = at(tracks[0], clock(17)); at(tracks[0], clock(3)); at(tracks[0], clock(17, 86400 * 40));
    expect(at(tracks[0], clock(17))).toEqual(a);
  });
  it('leaves out only cars outside the view', () => {
    const cam = new PerspectiveCamera(22, 1.6, 1, 5000); cam.position.set(300, 200, 900); cam.lookAt(60, 0, 600); cam.updateMatrixWorld();
    const view = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const track of tracks) {
      const all = at(track, clock(17)), seen = new Set(at(track, clock(17), view).map(c => c.id));
      expect(seen.size).toBeLessThan(all.length); expect(seen.size).toBeGreaterThan(0);
      for (const c of all) { const p = line.at(c.s); if (view.containsPoint(new Vector3(p.x, 0, p.z))) expect(seen.has(c.id)).toBe(true); }
    }
  });
  it('gives a lane the road that a scrap too short for cars lies on', () => {
    const scrap = new Line([[0, 0], [0, 58]]), lane = new Line([[0, 0], [0, 1000]]);
    expect(flowRuns([scrap, lane].map(l => ({ line: l })))).toMatchObject([{ lane: 1, from: 0, to: 1000 }]);
  });
  it('keeps the cars of a short link that stands alone', () => {
    const link = new Line([[0, 0], [0, 59]]), stub = new Line([[500, 0], [500, 20]]);
    expect(flowRuns([link, stub].map(l => ({ line: l })))).toMatchObject([{ lane: 0, from: 0, to: 59 }]);
  });
  it('puts cars once where lanes merge, and on both roads of a crossing', () => {
    const main = new Line([[0, 0], [0, 1000]]), ramp = new Line([[40, 0], [0, 500], [0, 1000]]), over = new Line([[-500, 700], [500, 700]]);
    const runs = flowRuns([main, ramp, over].map(l => ({ line: l })));
    expect(runs.filter(r => r.lane === 0)).toMatchObject([{ from: 0, to: 1000 }]);
    expect(runs.filter(r => r.lane === 1)).toHaveLength(1);
    expect(runs.find(r => r.lane === 1)!.to).toBeLessThan(505);
    expect(runs.filter(r => r.lane === 2)).toMatchObject([{ from: 0, to: 1000 }]);
  });
});
