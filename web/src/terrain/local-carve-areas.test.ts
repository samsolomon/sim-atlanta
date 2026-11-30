import { afterAll, expect, it } from 'vitest';
import { GroundSurface } from './surface';
import { mountRows, stubPage } from './ground-bake.node';

// Every carve of every area runs the local carve now. Mounted as City mounts them (north patches and
// the first Midtown row, with their openings, joins, transport cuttings and yards), each area's
// ground must come out the same as with full rebuilds: block by block, the same triangles.
const restore = stubPage();
afterAll(() => { GroundSurface.fullCarves = false; restore(); });

function blocks(s: GroundSurface) {
  const g = s.geometry, p = g.getAttribute('position'), idx = g.index!, starts = (s as unknown as { starts: Uint32Array }).starts;
  const out: Float32Array[] = [];
  for (let k = 0; k + 1 < starts.length; k++) {
    const a = new Float32Array(3 * (starts[k + 1] - starts[k]));
    for (let t = starts[k], o = 0; t < starts[k + 1]; t++) { const v = idx.getX(t); a[o++] = p.getX(v); a[o++] = p.getY(v); a[o++] = p.getZ(v); }
    out.push(a);
  }
  return out;
}

it('mounts the same ground with local carves as with full rebuilds', async () => {
  for (const quality of ['low', 'high'] as const) {
    GroundSurface.fullCarves = true;
    const full = await mountRows(quality, 'midtown-south');
    GroundSurface.fullCarves = false;
    const local = await mountRows(quality, 'midtown-south');
    try {
      let compared = 0, worst = 0;
      for (const [id, area] of full) {
        if (id === 'downtown') continue;
        const a = blocks(area.groundSurface), b = blocks(local.get(id)!.groundSurface);
        expect(b.length, id).toBe(a.length);
        const differ: number[] = [];
        for (let k = 0; k < a.length; k++) {
          if (a[k].length !== b[k].length) { differ.push(k); continue; }
          for (let j = 0; j < a[k].length; j++) worst = Math.max(worst, Math.abs(a[k][j] - b[k][j]));
          compared += a[k].length / 9;
        }
        expect(differ.slice(0, 5), `${id} ${quality}`).toEqual([]);
      }
      expect(compared).toBeGreaterThan(50_000);
      expect(worst).toBeLessThan(1e-4);
    } finally { for (const m of [full, local]) for (const a of m.values()) a.dispose(); }
  }
}, 900_000);
