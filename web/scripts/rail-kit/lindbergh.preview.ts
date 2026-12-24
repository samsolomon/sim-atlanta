import { block, glass, massing, ridge, roof, stone, street } from './station-forms';

export default massing({
  title: 'Lindbergh Center massing', length: 260, platform: 189, tracks: [-6, 6.3], scaleZ: [68, 38],
  build(b, section) {
    block(b, 11.08, 0, 6, 189, -.18, 1.12, stone);
    const left = section ? 0 : -17;
    for (const side of [-1, 1]) {
      if (side < 0 && section) continue;
      block(b, side * 16, 0, 1, 260, -.18, 6.4, stone);
      block(b, side * 21.75, 0, 10.5, 260, 5.8, 6.4, street);
    }
    block(b, (17 + left) / 2, -34, 17 - left, 150, 5.8, 6.4, street);
    for (const z of [14, -77]) {
      const x = section ? 7 : 0;
      const w = section ? 14 : 34;
      block(b, x, z, w, 25, 6.4, 12, glass);
      ridge(b, x, z, 30, [[-w / 2 - 2, 11.9], [-w / 3, 13.7], [w / 3, 13.7], [w / 2 + 2, 11.9]]);
      for (const v of [-w / 2 + .6, w / 2 - .6])
        block(b, x + v, z + 14, .9, .9, 6.4, 12, stone);
    }
    for (const x of [0, 11]) {
      block(b, x, 68, 6, 52, 4.6, 5, roof);
      for (const z of [47, 68, 89]) block(b, x, z, .5, .5, 1.12, 4.6, stone);
    }
  },
});
