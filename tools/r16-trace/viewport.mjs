const heights = new Set([636, 692]);
const width = 384;
const dpr = 2.8125;

export function viewportCheck(option) {
  if (option !== undefined && !['636', '692'].includes(option))
    throw Error('--viewport must be 636 or 692 CSS pixels tall');
  let height = option === undefined ? undefined : Number(option);
  return {
    get selected() { return height === undefined ? null : { width, height, dpr }; },
    check([actualWidth, actualHeight, actualDpr]) {
      const expected = height ?? '636 or 692';
      if (actualWidth !== width || actualDpr !== dpr || !heights.has(actualHeight) ||
          (height !== undefined && actualHeight !== height)) {
        throw Error(`Wrong viewport ${actualWidth} x ${actualHeight} at DPR ${actualDpr}. Expected ${width} x ${expected} at DPR ${dpr}`);
      }
      height = actualHeight;
    },
  };
}
