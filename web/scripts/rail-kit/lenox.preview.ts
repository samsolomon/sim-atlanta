import { block, glass, massing, ridge, roof, stone, street } from './station-forms';

export default massing({
  title: 'Lenox massing', length: 600, platform: 174, tracks: [-6.8, 7.4], scaleZ: [284, 104],
  build(b, section) {
    // Remove the near half of the street in the section. The two
    // pavilions remain at street level in either view.
    const left = section ? -1 : -18;
    block(b, (left + 18) / 2, 14, 18 - left, 512, 5.75, 6.5, street);
    for (const side of [-1, 1]) {
      if (side > 0 || !section) block(b, side * 14, 14, 1, 512, -.18, 5.75, stone);
      block(b, side * 14, -271, 1, 58, -.18, 6.5, stone);
      block(b, side * 14, 285, 1, 30, -.18, 6.5, stone);
    }
    for (const z of [-242, 270]) block(b, 0, z, 29, 1, 5.1, 5.75, roof);
    for (const z of [-12, 149]) {
      block(b, 8, z, 12, 23, 6.5, 10.1, glass);
      ridge(b, 8, z, 25, [[-7, 10], [-5, 12.8], [-2.5, 14], [0, 14.35], [2.5, 14], [5, 12.8], [7, 10]]);
      block(b, 8, z + 15, 12, 7, 9.6, 10, stone);
      for (const x of [3, 13]) block(b, x, z + 17, .6, .6, 6.5, 9.6, stone);
    }
    // A neutral plinth shows where the development spans the tracks.
    block(b, (left + 18) / 2, -110, 18 - left, 60, 6.5, 14, '#aaa49b');
  },
});
