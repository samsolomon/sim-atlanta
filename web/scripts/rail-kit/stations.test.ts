import { expect, it } from 'vitest';
import { Box3, type Mesh } from 'three';
import preview from './stations.preview';

it('builds every comparison view within the agreed near caps', () => {
  const caps = { buckhead: [1750, 3900], lenox: [1400, 3000] };
  for (const site of ['buckhead', 'lenox'] as const) for (const low of [true, false]) {
    for (const form of ['&before', '&form=far', '&form=city', '&section', '']) {
      const study = preview(new URLSearchParams(`site=${site}${form}`), low, { value: 1 });
      study.setNight?.(true);
      for (const mesh of study.meshes) expect(new Box3().setFromObject(mesh as Mesh).isEmpty()).toBe(false);
      if (!form) {
        const { triangles } = study.meshes[0].userData;
        console.log(site, low ? 'low' : 'high', triangles);
        expect(triangles).toBeLessThanOrEqual(caps[site][low ? 0 : 1]);
      }
    }
  }
});
