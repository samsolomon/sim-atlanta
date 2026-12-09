import { describe, expect, it } from 'vitest';
import { eastRows, bounds } from '../square-board/sections';
import { eastTourStops, windowStats } from './perf-tour';

describe('the east headroom tour', () => {
  it('stands inside each board it waits for, and visits S1 to S10, R16 and row 1', () => {
    const waited = eastTourStops.filter(s => s.board);
    for (const s of waited) {
      const b = bounds[s.board as keyof typeof bounds];
      expect(s.x >= b.minX && s.x <= b.maxX && s.z >= b.minZ && s.z <= b.maxZ, s.name).toBe(true);
    }
    expect(eastTourStops.find(s => s.hideBuilt)?.name).toBe('full-board-hidden');
    expect([...new Set(waited.map(s => s.board))]).toEqual([...eastRows.slice(0, 10), 'r16', 'summerhill-north']);
  });

  it('counts gaps between frames, not frames', () => {
    const frame = (ts: number) => ({ ts, update: 1, render: 2, triangles: 10, calls: ts > 40 ? 7 : 5 });
    const s = windowStats([0, 20, 40, 160].map(frame));
    expect(s).toMatchObject({ frames: 4, fps: 18.8, p50: 20, maxGapMs: 120, gapsOver50: 1, gapsOver100: 1, calls: 5, callsMax: 7, triangles: 10 });
    expect(windowStats([])).toMatchObject({ frames: 0, fps: 0, p95: 0, maxGapMs: 0 });
  });
});
