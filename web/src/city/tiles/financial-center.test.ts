import { describe, expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { createFinancialCenter } from '../../models/landmarks/financial-center';
import { financialCenterForm, financialCenterSpec } from './financial-center';
import { formCost } from './strip-landmark';
import { stripLandmarks } from './strip-landmarks';

const highest = (g: BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; };

describe.each(['low', 'high'] as const)('the Financial Center on the strip, %s', tier => {
  const spec = financialCenterSpec(tier), far = financialCenterForm(tier, false), near = financialCenterForm(tier, true);
  it('is registered and fits both reservations', () => {
    expect(stripLandmarks(tier).map(s => s.id)).toContain('financial-center');
    const a = formCost(far.geometry, 1), b = formCost(near.geometry);
    console.log(tier, 'far', a, 'near', b, 'lit', near.lit.length);
    for (const [built, held] of [[a, spec.farCost], [b, spec.nearCost]]) {
      expect(built.triangles).toBeLessThanOrEqual(held.triangles);
      expect(built.bytes).toBeLessThanOrEqual(held.bytes);
    }
  });
  it('keeps the same outline in both forms', () => {
    const a = highest(far.geometry), b = highest(near.geometry);
    expect(Math.abs(a.max.y - b.max.y)).toBeLessThan(.1);
    for (const k of ['x', 'z'] as const) {
      expect(Math.abs(a.min[k] - b.min[k])).toBeLessThan(6);
      expect(Math.abs(a.max[k] - b.max[k])).toBeLessThan(6);
    }
  });
  it('shows the viewer the front of every far wall and roof', () => {
    // Cast through a double-sided copy from all round and above: the first surface hit has to face back.
    const mesh = new Mesh(far.geometry, new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster();
    const dark = { n: 0 }, colour = far.geometry.attributes.color;
    let hits = 0;
    for (let turn = 0; turn < 360; turn += 15) for (const tilt of [3, 25, 60]) for (let u = -90; u <= 110; u += 10) for (let y = -36; y <= 60; y += 8) {
      const a = turn * Math.PI / 180, b = tilt * Math.PI / 180, d = new Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
      const at = new Vector3(-Math.sin(a) * u, y, Math.cos(a) * u);
      ray.set(at.clone().addScaledVector(d, 600), d.clone().negate());
      const hit = ray.intersectObject(mesh)[0];
      if (!hit) continue;
      hits++;
      if (colour.getX(hit.face!.a) < .01) dark.n++;
      expect(hit.face!.normal.dot(d), hit.point.toArray().map(Math.round).join()).toBeGreaterThan(-1e-6);
    }
    expect(hits).toBeGreaterThan(3000);
    expect(dark.n).toBeGreaterThan(20); // the road openings are in front of the lid's wall
  });
  it('gives each lit pane its own night colour, and hides it in the wall by day', () => {
    for (const form of [near, far]) {
      expect(form.lit.length).toBeGreaterThan(0);
      expect(form.glow).toHaveLength(3 * form.lit.length);
    }
    expect(new Set(Array.from(near.glow!, v => v.toFixed(1))).size).toBeGreaterThan(8);
    // By day a pane in the glass has the wall's pattern, so no pane shows as a blank patch.
    const s = near.geometry.attributes.aSurface;
    expect(Array.from(near.lit).filter(i => s.getX(i) > 0).length).toBeGreaterThan(near.lit.length / 2);
  });
});

it('leaves the rails to the City and keeps them in the lab', () => {
  const count = (approaches: boolean) => createFinancialCenter({ approaches }).shell.geometry.attributes.position.count / 3;
  expect(count(true)).toBeGreaterThan(count(false) + 500);
});
