import { expect, it } from 'vitest';
import { paintCut } from './north-crossings';
import type { Row } from './packets';

it('repaints the Lindbergh cut without erasing the lamp pools in the sheet alpha', () => {
  const fills: string[] = [];
  const ctx = { globalCompositeOperation: 'source-over', save() {}, restore() {}, beginPath() {}, lineTo() {},
    fill() { fills.push(this.globalCompositeOperation); } };
  paintCut(ctx as unknown as CanvasRenderingContext2D, { coverage: [1400, -8100, 2200, -7300] } as unknown as Row, 0, 0, 800);
  paintCut(ctx as unknown as CanvasRenderingContext2D, { coverage: [1400, -7300, 2200, -6500] } as unknown as Row, 0, 0, 800);
  expect(fills.length).toBeGreaterThan(0);
  expect(new Set(fills)).toEqual(new Set(['source-atop']));
});
