import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { Builder, type P2 } from '../vignette/geom';
import { GroundGrid } from './grid';
import { freedomParkwayGround } from './freedom-parkway';
import { abutmentX, ABUTMENT, drawHighlandUnderpass, HIGHLAND_PIERS, STONE } from './highland-underpass';
import * as piers from './piers';
import { createSurfaceTransport } from './transport';

const row = new URL('../../public/data/scene/square-board/east-s8/', import.meta.url);

describe('the Highland Avenue underpass', () => {
  it('keeps the abutment east of the trail, clear of the rail strip', () => {
    const [z0, z1] = ABUTMENT.z;
    for (const z of [z0, (z0 + z1) / 2, z1]) expect(abutmentX(z)).toBeGreaterThan(2775);
    const mesh = new Builder();
    drawHighlandUnderpass(() => -26, mesh);
    expect(mesh.pos.length).toBeGreaterThan(0);
    for (let i = 0; i < mesh.pos.length; i++) expect(Number.isFinite(mesh.pos[i])).toBe(true);
    // No stone quad is drawn reversed: each runs along the wall from north to south.
    const tx = abutmentX(z1) - abutmentX(z0), tz = z1 - z0;
    const quads: number[][][] = [];
    const spy = new Builder();
    const quad = spy.quad.bind(spy);
    spy.quad = ((a: number[], b: number[], c: number[], d: number[], colour: string) => { if (STONE.includes(colour)) quads.push([a, b]); return quad(a, b, c, d, colour); }) as typeof spy.quad;
    drawHighlandUnderpass(() => -26, spy);
    expect(quads.length).toBeGreaterThan(50);
    for (const [a, b] of quads) expect((b[0] - a[0]) * tx + (b[2] - a[2]) * tz).toBeGreaterThan(0);
    // Fewer, bigger blocks cost no more than the first regular coursing (824 quads at this ground on 2026-12-15;
    // 756 now), and the wall does not thin out to nothing.
    expect(mesh.pos.length / 9).toBeLessThanOrEqual(824);
    expect(mesh.pos.length / 9).toBeGreaterThan(756 * .9);
    // The wall reaches the ground even where it is lower than any pier foot.
    const deep = new Builder();
    drawHighlandUnderpass(() => -28, deep);
    let low = Infinity;
    for (let i = 1; i < deep.pos.length; i += 3) low = Math.min(low, deep.pos[i]);
    expect(low).toBeLessThanOrEqual(-28);
  });

  it.skipIf(!existsSync(new URL('ground.i16', row)))('paints the columns the City actually stands there', async () => {
    const manifest = JSON.parse(readFileSync(new URL('ground.json', row), 'utf8'));
    const grid = new GroundGrid(manifest, freedomParkwayGround(manifest, Uint8Array.from(readFileSync(new URL('ground.i16', row))).buffer));
    const context = JSON.parse(readFileSync(new URL('context.json', row), 'utf8'));
    const zero = manifest.vertical.sceneZeroNavd88M;
    const set = vi.spyOn(piers, 'setPiers');
    const transport = createSurfaceTransport(auburnTransport({ ...context, name: 'east-s8' }), grid, (x, z) => {
      const h = grid.sample(x, z);
      return h === null ? null : h - zero;
    });
    await vi.waitFor(() => expect(set).toHaveBeenCalled());
    const matrices = set.mock.calls.at(-1)![1];
    const placed: number[][] = [];
    for (let i = 0; i < matrices.length; i += 16) {
      const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
      new THREE.Matrix4().fromArray(matrices as unknown as number[], i).decompose(at, turn, size);
      if (at.x > 2700 && at.x < 2850 && at.z > -845 && at.z < -810)
        placed.push([at.x, at.z, at.y - size.y / 2, at.y + size.y / 2, new THREE.Euler().setFromQuaternion(turn, 'YXZ').y]);
    }
    const order = (a: number[], b: number[]) => a[1] - b[1] || a[0] - b[0];
    const want = HIGHLAND_PIERS.map(p => [...p]).sort(order);
    placed.sort(order);
    expect(placed).toHaveLength(want.length);
    placed.forEach((pier, i) => pier.forEach((v, k) => expect(Math.abs(v - want[i][k])).toBeLessThan(.1)));
    transport.dispose();
  });
});
