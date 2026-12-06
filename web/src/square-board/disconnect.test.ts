import { describe, expect, it } from 'vitest';
import { disconnect, midtownRows, type Area, type Board } from './sections';

// Fake areas: only the joining-edge walls and the seam check's grid are touched.
function fake(id: Board) {
  const open = new Set<number>();
  return { id, open, area: {
    grid: { manifest: {}, sample: () => 0 },
    openJoin(i = 0) { open.add(i); }, closeJoin(i = 0) { open.delete(i); },
  } as unknown as Area };
}

describe('disconnect', () => {
  it('closes both sides of every join connect opened, and leaves the map', () => {
    const [a, b] = midtownRows.slice(-2) as Board[]; // brookwood-station, r16
    const station = fake(a), r16 = fake(b);
    // As connect leaves them (its seam check needs real grids; station-hold.test.ts covers that):
    // the Station's join 1 faces R16, and R16's join 0 faces the Station.
    const mounted = new Map<Board, Area>([[a, station.area], [b, r16.area]]);
    station.area.openJoin(1); r16.area.openJoin(0);
    expect(station.open.size).toBe(1);
    expect(r16.open.size).toBe(1);
    disconnect(mounted, b);
    expect(mounted.has(b)).toBe(false);
    expect(station.open.size).toBe(0);
    expect(r16.open.size).toBe(0);
  });

  it('refuses to unmount an area a mounted row stands on', () => {
    const [a, b] = midtownRows.slice(-2) as Board[];
    const mounted = new Map<Board, Area>([[a, fake(a).area], [b, fake(b).area]]);
    expect(() => disconnect(mounted, a)).toThrow(/unmount r16 first/);
    expect(mounted.has(a)).toBe(true);
  });

  it('refuses to unmount the south band a south row stands on', () => {
    const mounted = new Map<Board, Area>([['south-band', fake('south-band').area], ['summerhill-north', fake('summerhill-north').area]]);
    expect(() => disconnect(mounted, 'south-band')).toThrow(/unmount summerhill-north first/);
    disconnect(mounted, 'summerhill-north');
    disconnect(mounted, 'south-band');
    expect(mounted.size).toBe(0);
  });

  it('lets R16 and row 1 go under the east row that stands free of them, but not a parent a row needs', () => {
    const mounted = new Map<Board, Area>([['r16', fake('r16').area], ['east-s1', fake('east-s1').area], ['summerhill-north', fake('summerhill-north').area], ['east-s11', fake('east-s11').area]]);
    disconnect(mounted, 'r16');
    disconnect(mounted, 'summerhill-north');
    expect([...mounted.keys()]).toEqual(['east-s1', 'east-s11']);
    const needs = new Map<Board, Area>([['midtown-south', fake('midtown-south').area], ['east-s6', fake('east-s6').area]]);
    expect(() => disconnect(needs, 'midtown-south')).toThrow(/unmount east-s6 first/);
  });
});
