import { describe, expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Raycaster, Vector3, type BufferGeometry } from 'three';
import { createFinancialCenter } from '../../models/landmarks/financial-center';
import { financialCenterForm, financialCenterSpec } from './financial-center';
import { OFFICE_BOX } from '../../materials/facade';
import { dormancy, dormantColour } from '../../landscape/dormancy';
import { dusting } from '../../materials/dusting';
import { Selection } from './selection';
import { formCost, StripLandmark } from './strip-landmark';
import { stripLandmarks } from './strip-landmarks';
import { channel, FINANCIAL_CENTER_ZERO } from '../../models/landmarks/financial-center';
import afc from '../../../../pipeline/prototypes/ga400/afc.json';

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
  it('opens the far lid for both roads and both Red Line tracks, at each end', () => {
    const mesh = new Mesh(far.geometry, new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster();
    const colour = far.geometry.attributes.color;
    for (const c of afc.channels) {
      const lane = channel(c);
      for (const [s, sign] of [[0, 1], [lane.end, -1]] as const) {
        // Look in along the lane from 60 m outside, 3 m above the rails or road.
        const mouth = lane.offset(s, 0), inward = lane.at(s + sign).sub(lane.at(s)).normalize();
        const dir = new Vector3(inward.x, 0, inward.y), y = lane.grade(s) + 3 - FINANCIAL_CENTER_ZERO;
        ray.set(new Vector3(mouth.x - spec.origin[0], y, mouth.y - spec.origin[2]).addScaledVector(dir, -60), dir);
        const from = ray.ray.origin.clone(), side = new Vector3(-dir.z, 0, dir.x);
        for (const k of [-.45, 0, .45]) {
          ray.set(from.clone().addScaledVector(side, k * c.width), dir);
          const hit = ray.intersectObject(mesh)[0];
          expect(hit, c.id + ' ' + sign + ' ' + k).toBeDefined();
          expect(colour.getX(hit.face!.a), c.id + ' ' + sign + ' ' + k).toBeLessThan(.01);
        }
      }
    }
  });
  it('gives each lit pane its own night colour, and hides it in the wall by day', () => {
    expect(near.lit.length).toBeGreaterThan(0);
    expect(near.glow).toHaveLength(3 * near.lit.length);
    expect(new Set(Array.from(near.glow!, v => v.toFixed(1))).size).toBeGreaterThan(8);
    // By day a pane in the glass has the wall's pattern, so no pane shows as a blank patch.
    const s = near.geometry.attributes.aSurface;
    expect(Array.from(near.lit).filter(i => s.getX(i) > 0).length).toBeGreaterThan(near.lit.length / 2);
  });
  it('marks glass walls for office windows after dark, and nothing else', () => {
    for (const form of [near, far]) {
      const { aStyle: style, aBase: base, aSurface: surface, normal } = form.geometry.attributes, lamps = new Set(Array.from(form.lit));
      let glass = 0;
      for (let i = 0; i < style.count; i++) {
        if (style.getX(i) === -1) { expect(base.getX(i)).toBe(1); continue; } // base 0 would take snow as a roof
        glass++;
        expect([style.getX(i), Math.round(surface.getX(i)), lamps.has(i)]).toEqual([OFFICE_BOX, 6, false]);
        expect(Math.abs(normal.getY(i))).toBeLessThan(.1);
      }
      expect(glass).toBeGreaterThanOrEqual(120);
    }
  });
  it('turns the hedges over the north mouths with the lawns, and nothing else', () => {
    expect(near.lawn!.length).toBe(4 * 36);         // a box for each of the four channels
    const camera = new PerspectiveCamera(), landmark = new StripLandmark(spec, { value: 0 }, new Selection(tier), null);
    const colours = (day: number, snow: number) => {
      dormancy.value = day; dusting.value = snow;
      camera.position.fromArray(spec.origin).add(new Vector3(0, 1000, 0));
      landmark.update(camera);
      return Float32Array.from((landmark.children.find(c => c.visible) as Mesh).geometry.attributes.color.array);
    };
    try {
      const summer = colours(0, 0), hedges = new Set(Array.from(near.lawn!));
      for (const [day, snow] of [[1, 0], [1, 1]]) {
        const now = colours(day, snow), changed = new Set<number>();
        now.forEach((v, i) => { if (v !== summer[i]) changed.add(Math.floor(i / 3)); });
        expect(changed).toEqual(hedges);
      }
      expect(colours(0, 0)).toEqual(summer);
      // Snow alone repaints them, and a trace too faint to count leaves nothing behind once it clears.
      const winter = colours(1, 0), snowy = colours(1, 1), at = 3 * near.lawn![0] + 2;
      expect(snowy[at]).not.toBe(winter[at]);
      expect(colours(1, 0)).toEqual(winter);
      colours(1, 1);
      expect(colours(1, .007)).toEqual(winter);
      expect(colours(1, 0)).toEqual(winter);
      dormancy.value = 1;
      const [r, g] = dormantColour([.4621, .5089, .3095]);
      expect(r).toBeGreaterThan(g);
    } finally { dormancy.value = dusting.value = 0; landmark.dispose(); }
  });
  it('takes the buildings\' material after dark, near and far, and its own by day', () => {
    const night = { value: 0 }, masses = new MeshLambertMaterial(), camera = new PerspectiveCamera();
    const landmark = new StripLandmark(spec, night, new Selection(tier), null, undefined, masses);
    const drawn = (distance: number, level: number) => {
      night.value = level;
      camera.position.fromArray(spec.origin).add(new Vector3(0, distance, 0));
      landmark.update(camera);
      return (landmark.children.find(c => c.visible) as Mesh).material;
    };
    const own = drawn(3000, 0);
    expect(own).not.toBe(masses);
    expect([drawn(3000, .5), drawn(1000, .5), drawn(1000, 0), drawn(3000, 1), drawn(3000, 0)]).toEqual([masses, masses, own, masses, own]);
    landmark.dispose();
  });
});

it('leaves the rails to the City and keeps them in the lab', () => {
  const count = (approaches: boolean) => createFinancialCenter({ approaches }).shell.geometry.attributes.position.count / 3;
  expect(count(true)).toBeGreaterThan(count(false) + 500);
});
