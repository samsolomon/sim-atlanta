import { BufferAttribute, BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { dormantColour } from '../../landscape/dormancy';
import { paintCover, repaintCoverGround } from './paint';

const area = {
  area: { ground: { cols: 2, rows: 2 } },
  ringN: new Uint8Array([3]),
  y: new Int16Array([0, 20]),
} as Parameters<typeof paintCover>[1];

const cover = () => new BufferGeometry().setAttribute('position', new BufferAttribute(new Int16Array(45), 3));
const bytes = (g: BufferGeometry) => Array.from(g.getAttribute('color').array);
const tint = (rgb: number[], dormant: number, dust: number) =>
  dormantColour(rgb.map(byte => byte / 255), dormant, dust).map(c => Math.round(c * 255));

it('seasons the plain fallback from its linear summer bytes, then restores exact summer', () => {
  const g = cover();
  paintCover(g, area, false, undefined, [1, 0]);
  const winter = bytes(g);
  expect(winter.slice(0, 3)).toEqual(tint([110, 120, 86], 1, 0));
  expect(winter.slice(21, 24)).toEqual(winter.slice(0, 3));

  for (const weather of [[0.5, 0], [0, 0], [0, 1], [1, 0]] as const) {
    const original = [110, 120, 86];
    for (const _ of repaintCoverGround(g, area, false, undefined, weather)) { /* finish the repaint */ }
    expect(bytes(g).slice(0, 3)).toEqual(tint(original, weather[0], weather[1]));
    expect(bytes(g).slice(24)).toEqual(winter.slice(24));
  }
  expect(bytes(g)).toEqual(winter);
});

it('uses styled summer bytes on every pass and follows the ground on the fitted rim', () => {
  const g = cover();
  g.userData.rim = { tint: [1], massStart: 8 };
  const style = { ground: Uint8Array.from([140, 180, 65, 140, 180, 65, 120, 120, 120, 50, 100, 140]) };
  paintCover(g, area, false, style);
  const summer = bytes(g);
  expect(summer.slice(0, 3)).toEqual([67, 116, 13]);

  for (const weather of [[1, 0], [0.5, 0.4], [0, 0], [1, 1]] as const) {
    for (const _ of repaintCoverGround(g, area, false, style, weather)) { /* finish the repaint */ }
    const actual = bytes(g);
    expect(actual.slice(0, 3)).toEqual(tint(summer.slice(0, 3), weather[0], weather[1]));
    expect(actual.slice(6, 12)).toEqual(summer.slice(6, 12));
    expect(actual.slice(12, 15)).toEqual(actual.slice(3, 6));
    expect(actual.slice(15)).toEqual(summer.slice(15));
    const fresh = cover();
    fresh.userData.rim = g.userData.rim;
    paintCover(fresh, area, false, style, weather);
    expect(actual).toEqual(bytes(fresh));
  }
});
