import { Plane } from 'three';
import { expect, it } from 'vitest';
import { carInterval } from '../../src/city/route-interval';
import { fork, outbound } from './fork.fixture';
import { resolvePath, routeIntervals, routeMetres } from './route-interval';

for (const direction of [1, -1] as const) {
  for (const path of ['west', 'east', 'turn']) {
    for (const track of ['main', 'parallel']) {
      it(`follows ${track} ${path} ${direction} regardless of input order`, () => {
        const key = { path, direction, track };
        const spans = resolvePath(fork().reverse(), key);
        expect(spans).toEqual(resolvePath(fork(), key));
        const names = ['south', 'stem'];
        if (path !== 'turn') names.push(path);
        if (direction < 0) names.reverse();
        expect(spans.map(s => s.edge.id)).toEqual(names.map(name => track + '/' + name));
        const cuts = spans.map(() => ({ startEdge: new Plane(), endEdge: new Plane() }));
        const runs = routeIntervals(spans, new Map(spans.map((s, i) => [s.edge.id, cuts[i]])));
        const start = (track === 'parallel' ? 5 : 0) + (path === 'east' ? 500 : 0);
        expect(runs).toHaveLength(1);
        expect(runs[0].start).toBe(start);
        expect(runs[0].end).toBe(start + 100 * names.length);
        expect(runs[0].startEdge).toBe(cuts.at(direction === 1 ? 0 : -1)!.startEdge);
        expect(runs[0].endEdge).toBe(cuts.at(direction === 1 ? -1 : 0)!.endEdge);
        expect(carInterval(runs, start + 100, 23)).toBe(runs[0]);
        expect(routeMetres(spans[1], spans[0].edge.length + spans[1].edge.length / 2)).toBe(spans[1].enter + direction * 50);
      });
    }
  }
}

it('keeps a missing row open', () => {
  const runs = routeIntervals(resolvePath(fork(), outbound), new Map([['main/south', {}], ['main/west', {}]]));
  expect(runs).toEqual([{ start: 0, end: 100 }, { start: 200, end: 300 }]);
  expect(carInterval(runs, 150, 23)).toBeUndefined();
});

it('separates physical spacing from GTFS chainage across a join', () => {
  const [a, b] = resolvePath(fork(), outbound);
  expect(routeMetres(a, 85)).toBeCloseTo(8500 / 95);
  expect(routeMetres(b, 107)).toBeCloseTo(100 + 1200 / 110);
  expect(() => routeMetres(a, 96)).toThrow();
});

it.each(['missing', 'main/east', 'parallel/west', 'main/south', null])('rejects successor %s', next => {
  const edges = fork();
  edges[1].uses[0].next = next;
  expect(() => resolvePath(edges, outbound)).toThrow();
});

it('rejects a missing final edge', () => {
  expect(() => resolvePath(fork().filter(e => e.id !== 'main/west'), outbound)).toThrow(/successor/);
});

it.each(['bridge/C', 'parallel/C', 'main/D'])('will not jump ports to %s', port => {
  const edges = fork();
  edges[2].from = port;
  expect(() => resolvePath(edges, outbound)).toThrow(/Disconnected/);
});

it('rejects discontinuous chainage even at a shared port', () => {
  const edges = fork();
  edges[1].uses[0].enter++;
  expect(() => resolvePath(edges, outbound)).toThrow(/Disconnected/);
});

it('rejects duplicate edges and duplicate path uses', () => {
  const edges = fork();
  expect(() => resolvePath([...edges, edges[0]], outbound)).toThrow(/duplicate/);
  edges[0].uses = [...edges[0].uses, edges[0].uses[0]];
  expect(() => resolvePath(edges, outbound)).toThrow(/Ambiguous/);
});

it('preserves exact anchors at fractional physical lengths', () => {
  const edges = fork();
  edges[0].length = 100.1;
  edges[1].length = 0.01;
  const [, stem, west] = resolvePath(edges, outbound);
  expect(routeMetres(stem, west.offset)).toBe(west.enter);
});

it('rejects an unreachable cycle beside a valid short turn', () => {
  const edges = fork();
  const use = { ...outbound, enter: 300, leave: 400, next: 'loop' };
  edges.push({ id: 'loop', from: 'X', to: 'X', length: 100, uses: [use] });
  expect(() => resolvePath(edges, outbound)).toThrow(/cycle/);
});
