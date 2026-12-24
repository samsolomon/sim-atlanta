import { block, glass, massing, roof, stone, street } from './station-forms';

export default massing({
  title: 'Buckhead massing', length: 450, platform: 160, tracks: [-5.8, 6.1], scaleZ: [49, -49],
  build(b) {
    for (const side of [-1, 1]) {
      block(b, side * 24, 0, 24, 450, -.6, -.16, '#716f69');
      block(b, side * 11.7, 0, .5, 450, -.18, 1, stone);
      block(b, side * 36, 0, .9, 450, -.18, 6.1, stone);
      block(b, side * 23.5, -103, 25, 5, 5.5, 6.1, stone);
      block(b, side * 22.5, -103, 27, 4, 6.1, 9.1, glass);
      block(b, side * 23, -103, 26, 5, 9.1, 9.5, roof);
    }
    // North pedestrian crossing and south Peachtree cover.
    for (const [z, length] of [[-103, 24], [145, 142]]) {
      block(b, 0, z, 22, length, 5.2, 6.1, street);
      for (const x of [-10, 10]) block(b, x, z, .8, length, -.18, 5.2, stone);
    }
    block(b, 0, -103, 18, 18, 6.1, 10.2, glass);
    block(b, 0, -103, 20, 20, 10.2, 10.7, roof);
    block(b, 0, 183, 72, 36, 6.1, 6.9, street);
    for (const z of [153, 209]) {
      block(b, 0, z, 17, 12, 6.1, 10.6, glass);
      block(b, 0, z, 19, 14, 10.6, 11.1, roof);
    }
    block(b, 0, -5, 8.2, 143, 4.45, 4.9, roof);
    for (let z = -70; z < 67; z += 15) block(b, 0, z, .6, .6, 1.12, 4.45, stone);
  },
});
