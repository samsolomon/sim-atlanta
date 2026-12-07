import { describe, expect, it } from 'vitest';
import { boardsFromSections } from './boards';

const boards = boardsFromSections();
const byId = new Map(boards.map(b => [b.id, b]));
const touch = (a: { minX: number; maxX: number; minZ: number; maxZ: number }, b: typeof a) =>
  (a.minX === b.maxX || a.maxX === b.minX) && a.minZ < b.maxZ && b.minZ < a.maxZ ||
  (a.minZ === b.maxZ || a.maxZ === b.minZ) && a.minX < b.maxX && b.minX < a.maxX;

describe('board manifest (from sections)', () => {
  it('lists the 25 boards, downtown pinned, R16 and the south and east rows white-floor', () => {
    expect(boards).toHaveLength(25);
    expect(byId.get('downtown')).toMatchObject({ pinned: true, placeholder: null, floor: 'far' });
    expect(byId.get('r16')).toMatchObject({ floor: 'white', parent: 'brookwood-station', section: 'r16' });
    expect(byId.get('north-corner')!.section).toBe('north');
    // Row 1 loads alone, stands on the south band, and unloads to its baked white.
    expect(byId.get('summerhill-north')).toMatchObject({ floor: 'white', parent: 'south-band', section: 'summerhill-north', placeholder: 'scene/placeholder/south.bin.gz' });
    // S6 does the same beside Midtown south, which lists it and S7 last (its other joins keep their indices).
    expect(byId.get('east-s6')).toMatchObject({ floor: 'white', parent: 'midtown-south', section: 'east-s6', placeholder: 'scene/placeholder/east.bin.gz' });
    expect(byId.get('midtown-south')!.neighbors.slice(-2)).toEqual(['east-s6', 'east-s7']);
    // The other ten east rows stand on their own parents the same way.
    for (const [id, parent] of [['east-s1', 'r16'], ['east-s2', 'brookwood-station'], ['east-s3', 'brookwood-south'], ['east-s4', 'midtown-upper'], ['east-s5', 'midtown-central'], ['east-s7', 'north-band'], ['east-s8', 'north-corner'], ['east-s9', 'auburn'], ['east-s10', 'king'], ['east-s11', 'summerhill-north']])
      expect(byId.get(id)).toMatchObject({ floor: 'white', parent, section: id, placeholder: 'scene/placeholder/east.bin.gz' });
  });
  it('has symmetric neighbours that share an edge, and no overlaps', () => {
    for (const b of boards) for (const n of b.neighbors) {
      expect(byId.get(n)!.neighbors, `${n} lists ${b.id}`).toContain(b.id);
      expect(touch(b.bounds, byId.get(n)!.bounds), `${b.id}–${n} share an edge`).toBe(true);
    }
    for (const a of boards) for (const b of boards) if (a !== b) {
      const overlap = a.bounds.minX < b.bounds.maxX && b.bounds.minX < a.bounds.maxX && a.bounds.minZ < b.bounds.maxZ && b.bounds.minZ < a.bounds.maxZ;
      expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
    }
  });
  it('gives every row a mounted-first parent it neighbours', () => {
    for (const b of boards) if (b.parent) expect(b.neighbors[0]).toBe(b.parent);
  });
});
