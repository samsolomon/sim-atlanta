import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPENING_SHOTS, pickOpeningShot } from './opening-shots';
import { FAR_BUILDINGS_M } from './far-board';
import { bounds } from '../square-board/sections';

/** A session store like the browser's, per test. */
function stubSession() {
  const m = new Map<string, string>();
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  return m;
}
afterEach(() => vi.unstubAllGlobals());
const q = (s: string) => new URLSearchParams(s);

describe('opening shot', () => {
  it('keeps the full board behind ?open=board, and names a shot with ?open=<id>', () => {
    stubSession();
    expect(pickOpeningShot(q('open=board'))).toBeNull();
    expect(pickOpeningShot(q('open=centennial'))?.id).toBe('centennial');
    // An unknown id falls back to the usual pick.
    expect(pickOpeningShot(q('open=nowhere'), OPENING_SHOTS, () => 0)).toBe(OPENING_SHOTS[0]);
  });

  it('opens perf runs on the first shot, so budgets repeat', () => {
    stubSession();
    expect(pickOpeningShot(q('perf=run'), OPENING_SHOTS, () => 0.99)).toBe(OPENING_SHOTS[0]);
    expect(pickOpeningShot(q('perf=run&open=centennial'))?.id).toBe('centennial');
  });

  it('picks at random per fresh visit and keeps it on reload', () => {
    const session = stubSession();
    const first = pickOpeningShot(q(''), OPENING_SHOTS, () => 0.99);
    expect(first).toBe(OPENING_SHOTS[OPENING_SHOTS.length - 1]);
    // A reload in the same session ignores the dice.
    expect(pickOpeningShot(q(''), OPENING_SHOTS, () => 0)).toBe(first);
    // A fresh visit (new session) rolls again.
    session.clear();
    expect(pickOpeningShot(q(''), OPENING_SHOTS, () => 0)).toBe(OPENING_SHOTS[0]);
  });

  it('still opens when storage is blocked', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } });
    expect(pickOpeningShot(q(''), OPENING_SHOTS, () => 0.5)).toBe(OPENING_SHOTS[1]);
  });

  it('frames every shot on the board, well inside the far switch', () => {
    const ids = new Set<string>();
    for (const s of OPENING_SHOTS) {
      const [x, z, , tilt, dist] = s.cam;
      expect(ids.has(s.id)).toBe(false); ids.add(s.id);
      expect(Object.values(bounds).some(b => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ)).toBe(true);
      expect(tilt).toBeGreaterThan(0); expect(tilt).toBeLessThan(85);
      expect(dist).toBeLessThan(FAR_BUILDINGS_M / 4);
    }
  });
});

describe('shot distance', () => {
  it('backs off on narrow windows, up to 3 times, and never comes nearer than minDist', async () => {
    const { shotDistance } = await import('./opening-shots');
    const s = { id: 't', name: 't', cam: [0, 0, 0, 60, 1000] as const };
    expect(shotDistance(s, 1.6)).toBe(1000);
    expect(shotDistance(s, 2.4)).toBe(1000);
    expect(shotDistance(s, 0.8)).toBe(2000);
    expect(shotDistance(s, 0.2)).toBe(3000);
    expect(shotDistance({ ...s, minDist: 2400 }, 1.6)).toBe(2400);
    expect(shotDistance({ ...s, minDist: 2400 }, 0.4)).toBe(3000);
  });
});

describe('the Ansley shot', () => {
  it('opens no nearer than 2400 m (its near houses put High over 300 MB at 1287 m)', () => {
    const ansley = OPENING_SHOTS.find(s => s.id === 'ansley');
    expect(ansley?.minDist).toBeGreaterThanOrEqual(2400);
  });
});
