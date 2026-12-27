// The private Vite test server exports farMap for the snapshot size check.
import { createEastFar, farMap, farPixels, FAR } from '../src/city/east-far';
import { farRailRuns } from '../src/city/east-far-rail';
import { bounds, eastRows } from '../src/square-board/sections';

const strip = { ...bounds[eastRows[0]], maxZ: bounds[eastRows.at(-1)].maxZ };
const rows = ['r16', ...eastRows];

async function until(ready, message) {
  const end = performance.now() + 10000;
  while (!ready()) {
    if (performance.now() > end) throw Error(message);
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

async function checkSeasonChanges(quality) {
  const make = async (day, far) => {
    far.setSeason(day);
    let now = 0;
    await until(() => {
      far.tick(now += 300);
      return far.rows.length === rows.length;
    }, quality + ' loading rows');
    return far.group.children.map(mesh => mesh.material.map).filter(Boolean)
      .sort((a, b) => b.image.height - a.image.height);
  };
  const board = () => createEastFar({
    quality, strip, dataRoot: '/data', sceneZeroM: 323.8,
    view: () => ({ orbitM: 0, built: [], busy: false, colour: true, visible: rows }),
    mounted: () => false, white() {},
  });
  // Repeated getImageData on the live map can switch Chrome to software rasterisation.
  const pixels = ({ image }) => {
    const copy = document.createElement('canvas');
    copy.width = image.width;
    copy.height = image.height;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, copy.width, copy.height).data;
  };
  const live = board(), winter = board();
  try {
    const maps = await make(195, live);
    const fresh = { 195: maps.map(pixels), 15: (await make(15, winter)).map(pixels) };
    if (maps.length !== 2) throw Error('Missing strip or R16');
    const joins = eastRows.slice(1).map(row => farPixels(bounds[row], strip, FAR.pxPerM[quality]).y);
    for (const day of [15, 195, 15]) {
      const versions = maps.map(map => map.version);
      live.setSeason(day);
      await until(() => maps.every((map, i) => map.version > versions[i]), quality + ' repaint day ' + day);
      maps.forEach((map, i) => {
        const actual = pixels(map), expected = fresh[day][i];
        // Both scanlines at each join must match a fresh paint within PNG rounding.
        if (i === 0) for (const y of joins) {
          const stride = map.image.width * 4;
          for (let j = (y - 1) * stride; j < (y + 1) * stride; j++) {
            if (Math.abs(actual[j] - expected[j]) > 2) throw Error(quality + ' seam at y=' + y);
          }
        }
        let changed = 0;
        for (let j = 0; j < actual.length; j += 4) {
          if (!actual[j + 3] || !expected[j + 3]) throw Error(quality + ' transparent texel at ' + j / 4);
          // PNG rounding and rasterising arcs at a different origin can perturb isolated edge pixels.
          for (let c = j; c < j + 4; c++) if (Math.abs(actual[c] - expected[c]) > 2) { changed++; break; }
        }
        if (changed > actual.length / 4 * .0001) throw Error(quality + ' day ' + day + ' differs at ' + changed + ' texels');
      });
    }
  } finally { live.dispose(); winter.dispose(); }
}

export async function probe() {
  const sizes = {};
  for (const tier of ['low', 'high']) {
    for (const row of rows) {
      const city = await (await fetch('/data/scene/square-board/' + row + '/context.json')).json();
      const rect = farPixels(city.bounds, row === 'r16' ? city.bounds : strip, FAR.pxPerM[tier]);
      const { paint, texture } = farMap(city, tier, row, farRailRuns(city), 15, rect);
      try { sizes[row + ' ' + tier] = (await paint?.base)?.size ?? 0; }
      finally { texture.dispose(); }
    }
    await checkSeasonChanges(tier);
  }
  return sizes;
}
