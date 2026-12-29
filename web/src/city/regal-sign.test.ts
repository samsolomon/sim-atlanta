import { readFileSync } from 'node:fs';
import { LOD, Mesh, PerspectiveCamera, Vector3, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import type { P2 } from '../vignette/geom';
import { pointInRing } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { createRegalSign, REGAL_FAR_M, regalParentId, setRegalClock } from './regal-sign';

const context = JSON.parse(readFileSync(
  new URL('../../../pipeline/prototypes/square-board/brookwood-south/context.json', import.meta.url), 'utf8',
)) as { buildings: VBuilding[] };
const zero = 323.8;
const parent = context.buildings.find(b => b.id === regalParentId)!;

const meshes = (sign: NonNullable<ReturnType<typeof createRegalSign>>) => {
  const out: Mesh[] = [];
  sign.group.updateMatrixWorld(true);
  sign.group.levels[0].object.traverse(o => { if ((o as Mesh).isMesh) out.push(o as Mesh); });
  return out;
};
function triangles(mesh: Mesh) {
  const pos = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
  const at = (i: number) => new Vector3().fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
  return Array.from({ length: (index?.count ?? pos.count) / 3 }, (_, t) => {
    const [a, b, c] = [at(t * 3), at(t * 3 + 1), at(t * 3 + 2)];
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    return { points: [a, b, c], mid: a.clone().add(b).add(c).divideScalar(3), normal };
  });
}
const visible = (sign: NonNullable<ReturnType<typeof createRegalSign>>) => meshes(sign).filter(m => m.visible);

describe.each(['low', 'high'] as const)('Regal sign, %s', quality => {
  const sign = createRegalSign(context.buildings, zero, quality)!;
  const day = meshes(sign).find(m => m.name === 'Regal sign by day')!;
  const faces = meshes(sign).find(m => m.name === 'Regal sign faces')!;

  it('keeps inside the triangle and draw budget', () => {
    setRegalClock(Date.parse('2026-12-14T22:00:00-05:00'));
    sign.setNight(0);
    expect(visible(sign)).toEqual([day]);
    expect(triangles(day).length).toBeLessThanOrEqual(quality === 'low' ? 160 : 320);
    sign.setNight(1);
    const night = visible(sign);
    expect(night).toHaveLength(2);
    expect(night.reduce((s, m) => s + triangles(m).length, 0)).toBeLessThanOrEqual(quality === 'low' ? 220 : 400);
  });

  it('stands on the arch over the canopy and faces 19th Street', () => {
    const main = triangles(faces).filter(t => t.mid.x > -440);
    const xs = main.flatMap(t => t.points.map(p => p.x)), ys = main.flatMap(t => t.points.map(p => p.y));
    const centre = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2 + zero, main[0].mid.z];
    expect(centre[0]).toBeCloseTo(-427, 1);
    expect(centre[1]).toBeCloseTo(287.3, 1);
    expect(centre[2]).toBeCloseTo(-4414.97, 1);
    for (const t of main) expect(t.normal.z).toBeCloseTo(1, 5);
    // Above the 10 m entrance bay's roof and its 1.1 m parapet, inside the arch's 27 m.
    expect(Math.min(...ys)).toBeGreaterThan(sign.floor + 11.1);
    expect(Math.max(...ys)).toBeLessThan(sign.floor + 27);
  });

  it('letters the blade faces east and west', () => {
    const blade = triangles(faces).filter(t => t.mid.x < -450);
    const east = blade.filter(t => t.normal.x > 0.99), west = blade.filter(t => t.normal.x < -0.99);
    expect(east.length + west.length).toBe(blade.length);
    expect(east.length).toBeGreaterThan(60);
    expect(west.length).toBe(quality === 'high' ? east.length : 0);
    for (const t of west) expect(t.mid.x).toBeLessThan(Math.min(...east.map(e => e.mid.x)));
  });

  // The generic shell draws a 1.1 m parapet on every part over 6 m (vignette/world.ts).
  it('clears every part of the shell', () => {
    for (const t of triangles(day)) for (const p of [...t.points, t.mid]) for (const part of parent.parts!) {
      const inside = pointInRing(p.x, p.z, part.rings[0] as P2[])
        && !part.rings.slice(1).some(hole => pointInRing(p.x, p.z, hole as P2[]));
      if (inside) expect(p.y, `${part.id} at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBeGreaterThan(sign.floor + part.h + (part.h > 6 ? 1.1 : 0));
    }
  });
});

describe('Regal sign', () => {
  const sign = createRegalSign(context.buildings, zero, 'high')!;
  const faces = meshes(sign).find(m => m.name === 'Regal sign faces')!;
  const glow = (time: string, night: number) => {
    setRegalClock(Date.parse(time));
    sign.setNight(night);
    return faces.visible && (faces.material as MeshLambertMaterial).emissiveIntensity > 0;
  };

  it('lights from dusk to midnight only', () => {
    expect(glow('2026-12-14T14:00:00-05:00', 0)).toBe(false);
    expect(glow('2026-12-14T17:45:00-05:00', 0.4)).toBe(true);
    expect(glow('2026-12-14T23:59:00-05:00', 1)).toBe(true);
    expect(glow('2026-12-15T00:00:00-05:00', 1)).toBe(false);
    expect(glow('2026-12-15T05:00:00-05:00', 1)).toBe(false);
    // Summer time: the window follows Atlanta's clock, not UTC or a fixed offset.
    expect(glow('2026-07-15T03:30:00Z', 1)).toBe(true);
    expect(glow('2026-07-15T04:30:00Z', 1)).toBe(false);
  });

  it('tells City when midnight closes the window, so it need not wait for the night factor', () => {
    setRegalClock(Date.parse('2026-12-14T23:59:00-05:00'));
    expect(setRegalClock(Date.parse('2026-12-14T23:59:30-05:00'))).toBe(false);
    expect(setRegalClock(Date.parse('2026-12-15T00:00:00-05:00'))).toBe(true);
    expect(setRegalClock(Date.parse('2026-12-15T00:01:00-05:00'))).toBe(false);
  });

  // CI has no GPU and skips web/tests/regal-midnight.test.ts, which runs City across midnight.
  it('is told the time by City every frame', () => {
    const src = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
    expect(src).toContain('if (setRegalClock(sceneTime)) nightDirty = true;');
  });

  it('draws nothing from a far camera', () => {
    const lod: LOD = sign.group;
    const camera = new PerspectiveCamera();
    const at = (distance: number) => {
      camera.position.copy(lod.position).add(new Vector3(0, 0, distance));
      camera.updateMatrixWorld(true);
      lod.updateMatrixWorld(true);
      lod.update(camera);
      return lod.getCurrentLevel();
    };
    expect(at(150)).toBe(0);
    expect(at(REGAL_FAR_M + 100)).toBe(1);
    expect(lod.levels[1].object.children).toHaveLength(0);
  });

  it('leaves the shell and every id alone', () => {
    const before = JSON.stringify(context.buildings.filter(b => b.id === regalParentId));
    createRegalSign(context.buildings, zero, 'low');
    expect(JSON.stringify(context.buildings.filter(b => b.id === regalParentId))).toBe(before);
  });
});
