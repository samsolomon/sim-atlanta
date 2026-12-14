import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Box3, Color } from 'three';
import { describe, expect, it } from 'vitest';
import { decodeEastFar } from './east-far-data';
import { claimed, farBuffers, farGroundAt, farRow } from './east-far';
import { ponceCityMarketAxis, ponceCityMarketOrigin, ponceShippingRoomId } from './ponce-city-market';
import { pcmFarCovers, pcmFarForm } from './ponce-city-market-far';

const far = 'public/data/scene/placeholder/far/east-s6.bin.gz', context = 'public/data/scene/square-board/east-s6/context.json';

describe.skipIf(!existsSync(far) || !existsSync(context))('Ponce City Market far form', () => {
  const load = () => {
    const { area, colors } = decodeEastFar(new Uint8Array(gunzipSync(readFileSync(far))).buffer);
    const { buildings } = JSON.parse(readFileSync(context, 'utf8'));
    return { area, colors, buildings, ground: (x: number, z: number) => farGroundAt(area, x, z) ?? 0 };
  };
  const strip = { minX: 1800, maxX: 3500, minZ: -6500, maxZ: 1500 };

  it('replaces the baked boxes on its site and leaves 725 Ponce', () => {
    const { area, colors } = load();
    const taken = claimed(area, pcmFarCovers);
    expect(taken.size).toBe(13);
    // One landmark's paint: nothing of a neighbour's goes with them.
    expect(new Set([...taken].map(i => colors.subarray(i * 6, i * 6 + 6).join())).size).toBe(1);
    expect(pcmFarCovers(2536, -2108)).toBe(false);
  });

  it('keeps the courtyard open and reaches the tower\'s height', () => {
    const { buildings, ground } = load();
    const pcm = pcmFarForm(buildings, ground, farBuffers)!;
    const grade = ground(2409, -2139);
    const all = [pcm.body, ...pcm.glows.map(g => g.geometry)];
    const box = new Box3();
    let courtyard = -Infinity;
    for (const g of all) {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        box.expandByPoint({ x: p.getX(i), y: p.getY(i), z: p.getZ(i) } as never);
        // Between the two wings, south of the shipping room: nothing but its own low block.
        if (p.getX(i) > 2325 && p.getX(i) < 2385 && p.getZ(i) > -2030 && p.getZ(i) < -1990) courtyard = Math.max(courtyard, p.getY(i));
      }
    }
    expect(courtyard).toBeLessThan(grade + 20);
    expect(box.max.y).toBeGreaterThan(grade + 85);
    expect(box.max.y).toBeLessThan(grade + 90);
  });

  it('stands the courtyard terrace on the courtyard\'s grade', () => {
    const { buildings, ground } = load();
    const ring = buildings.find((b: { id: string }) => b.id === ponceShippingRoomId).rings[0] as [number, number][];
    const yard = ring.reduce((sum, [x, z]) => sum + ground(x, z), 0) / ring.length;
    const pcm = pcmFarForm(buildings, ground, farBuffers)!;
    const p = pcm.body.getAttribute('position'), colour = pcm.body.getAttribute('color');
    const deck = new Color('#b9b1a4');
    const heights = [];
    for (let i = 0; i < p.count; i++)
      if (Math.abs(colour.getX(i) - deck.r) < 0.004 && Math.abs(colour.getY(i) - deck.g) < 0.004) heights.push(p.getY(i));
    expect(heights.length).toBeGreaterThan(0);
    for (const y of heights) expect(y).toBeCloseTo(yard + 4.6, 1);
  });

  it('puts the ramp\'s open levels proud of its east face', () => {
    const { buildings, ground } = load();
    const pcm = pcmFarForm(buildings, ground, farBuffers)!;
    const p = pcm.body.getAttribute('position'), colour = pcm.body.getAttribute('color');
    const slot = new Color('#434547'), [c, s] = ponceCityMarketAxis, [ox, oz] = ponceCityMarketOrigin;
    let found = 0;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(colour.getX(i) - slot.r) > 0.004 || Math.abs(colour.getY(i) - slot.g) > 0.004) continue;
      const u = (p.getX(i) - ox) * c + (p.getZ(i) - oz) * s;
      if (u < 72) continue;
      found++;
      expect(u).toBeGreaterThan(72.45);
    }
    expect(found).toBe(20);
  });

  it('is what the row draws', () => {
    const { area, colors, buildings } = load();
    const row = farRow(area, colors, strip, undefined, undefined, null, buildings);
    const plain = farRow(area, colors, strip);
    expect(row.glows?.map(g => g.name)).toEqual(['lamps', 'sign', 'flood', 'wash', 'red']);
    expect(plain.glows).toBeUndefined();
    expect(row.masses.getAttribute('position').count).toBeGreaterThan(plain.masses.getAttribute('position').count);
  });
});
