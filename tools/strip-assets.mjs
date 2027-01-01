/** Offline only. Stage beside dist, never in public or in the default build. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { checkRef, limit, prefix } from '../web/scripts/tiles/assets.mjs';

function ref(data) {
  const hash = createHash('sha256').update(data).digest('hex');
  const spec = { hash, bytes: data.length };
  checkRef(spec);
  return spec;
}

function read(root, spec) {
  checkRef(spec);
  const data = readFileSync(join(root, spec.hash));
  if (data.length !== spec.bytes || ref(data).hash !== spec.hash) throw Error('Stale input ' + spec.hash);
  return data;
}

const inflate = (data) => gunzipSync(data, { maxOutputLength: limit });

// The exact sRGB colours painted by pipeline/scripts/tile_surface.py.
const defaultLawn = 0xb5bd97;
const lawns = new Set([defaultLawn, 0xb7c298, 0xadbe90, 0xa5b46e, 0x94aa82, 0x94ad78, 0x78a467]);
const paving = new Set([0x76787c, 0xd6cdbd, 0xd8bd79]);

function styleGround(encoded, { cols, rows }) {
  const count = cols * rows;
  const rgb = Buffer.from(encoded, 'base64');
  if (rgb.length !== count * 3) throw Error('Coverage grid mismatch');
  const queue = new Uint32Array(count);
  let end = 0;
  for (let i = 0; i < count; i++) {
    if (lawns.has(rgb.readUIntBE(3 * i, 3))) queue[end++] = i;
  }

  // Flood paving from its nearest lawn on the grid. Water and other colours are
  // barriers, so a lawn across a waterway cannot bleed onto the far bank.
  function spread(i, colour) {
    if (!paving.has(rgb.readUIntBE(3 * i, 3))) return;
    rgb.writeUIntBE(colour, 3 * i, 3);
    queue[end++] = i;
  }
  for (let start = 0; start < end; start++) {
    const i = queue[start], col = i % cols;
    const colour = rgb.readUIntBE(3 * i, 3);
    if (col > 0) spread(i - 1, colour);
    if (col + 1 < cols) spread(i + 1, colour);
    if (i >= cols) spread(i - cols, colour);
    if (i + cols < count) spread(i + cols, colour);
  }
  for (let i = 0; i < count; i++) {
    if (paving.has(rgb.readUIntBE(3 * i, 3))) rgb.writeUIntBE(defaultLawn, 3 * i, 3);
  }
  return rgb.toString('base64');
}

// Existing City placeholders already contain the board, east and south
// bytes. Compare decoded content so different gzip headers do not matter.
function coverageParts(coverage, dataRoot, json) {
  const { files, styles, ...rest } = coverage;
  const result = { ...rest, backing: {}, styles: {} };
  const seen = new Set();
  for (const group of ['board', 'east', 'south']) {
    const path = 'scene/placeholder/' + group + '.bin.gz';
    const data = inflate(readFileSync(join(dataRoot, path)));
    if (!inflate(Buffer.from(files[path], 'base64')).equals(data) || data.toString('ascii', 0, 4) !== 'WPH1')
      throw Error('Stale City backing ' + group);
    result.backing[group] = ref(data);
    const { areas } = JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4)));
    const shard = {};
    for (const { id, ground } of areas) {
      if (seen.has(id) || !Object.hasOwn(styles, id)) throw Error('Wrong style ' + id);
      seen.add(id);
      const style = styles[id];
      shard[id] = style.ground ? { ...style, ground: styleGround(style.ground, ground) } : style;
    }
    result.styles[group] = json(shard);
  }
  if (Object.keys(files).length !== 3 || seen.size !== Object.keys(styles).length)
    throw Error('Extra coverage');
  return result;
}

function checkLayout(spec, position) {
  const sizes = { Uint16Array: 2, Int16Array: 2, Uint32Array: 4, Uint8Array: 1, Int8Array: 1 };
  if (position && (spec.layout.p?.[0] !== 'Uint16Array' || spec.layout.p[2] % 3))
    throw Error('Invalid quantized positions');
  if (!position && !spec.layout.idx) throw Error('Missing shared index');
  for (const [type, offset, count] of Object.values(spec.layout)) {
    const size = sizes[type];
    if (
      !Number.isInteger(size) ||
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      offset % size ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      offset + size * count > spec.bytes
    )
      throw Error('Invalid attribute range');
  }
}

function packageGraph(lookRoot, stripRoot, dataRoot, dest) {
  const dir = join(dest, prefix);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dest, '_headers'), prefix + '*\n  Cache-Control: public, max-age=31536000, immutable\n');
  // Hash the static body before transport compression. Keep binary layout
  // references separate so overview offsets remain valid.
  function put(data, ext = 'json') {
    const spec = ref(data);
    writeFileSync(join(dir, spec.hash + '.' + ext), data);
    return spec;
  }
  function checkInput(spec) {
    if ('wire' in spec || 'base64' in spec || 'ext' in spec) throw Error('Already packaged');
  }
  const json = (value) => put(Buffer.from(JSON.stringify(value)));
  const look = JSON.parse(readFileSync(join(lookRoot, 'look.json')));
  const root = join(stripRoot, 'strip');
  const index = JSON.parse(read(root, JSON.parse(readFileSync(join(stripRoot, 'strip.json')))));
  if (index.schema !== 2 || !/^[a-f0-9]{64}$/.test(index.prior) || index.prior !== look.release)
    throw Error('Mismatched strip indices');
  delete index.reservations;
  look.coverage = coverageParts(look.coverage, dataRoot, json);

  // Compact and upper packets are already gzip. Their worker decodes them once.
  function tile(spec) {
    checkInput(spec);
    const b = read(join(lookRoot, 'tiles'), spec);
    if (inflate(b).length !== spec.raw) throw Error('Bad tile length');
    put(b, 'bin');
    spec.ext = 'bin';
  }
  if (
    !look.upper['6/0/0'] ||
    !look.upper['5/1/1'] ||
    !Object.keys(look.rows).length ||
    Object.values(look.rows).some((row) => !Array.isArray(row) || !row.length)
  )
    throw Error('Incomplete look');
  if (Object.keys(look.parents).length !== Object.keys(look.rows).length) throw Error('Wrong parent count');
  for (const [id, row] of Object.entries(look.rows)) {
    if (!look.parents[id]) throw Error('Missing parent ' + id);
    for (const cell of row) {
      if (!look.tree[cell.key]) throw Error('Missing tile ' + cell.key);
      delete cell.hot;
      tile(cell.compact);
    }
  }
  for (const [key, spec] of Object.entries(look.upper)) {
    if (/^[56]\//.test(key)) tile(spec);
    else delete look.upper[key];
  }

  const bundle = read(root, index.overview);
  const offset = index.overview.crownOffset;
  if (!Number.isSafeInteger(offset) || offset < 0 ||
      index.rows.some(r => !Number.isInteger(r.crowns) || r.crowns < 0 || r.crowns > 2048 || r.paint[192].bytes > 512 * 1024) ||
      offset + index.rows.reduce((n,r) => n + 6*r.crowns, 0) !== bundle.length)
    throw Error('Invalid overview crowns');
  function stageFile(spec, paint = false, bundled = false) {
    const data = read(root, spec);
    if (bundled) {
      const start = index.overview.offsets[spec.hash];
      if (
        !Number.isSafeInteger(start) ||
        start < 0 || start + data.length > offset ||
        !bundle.subarray(start, start + data.length).equals(data)
      )
        throw Error('Wrong overview range');
    }
    checkInput(spec);
    if (paint) {
      put(data, 'png');
      spec.ext = 'png';
    } else {
      spec.base64 = json(data.toString('base64'));
    }
  }
  function mesh(spec, bundled = false) {
    checkLayout(spec, true);
    stageFile(spec, false, bundled);
  }
  if (JSON.stringify(index.mask) !== '[-1000,-11300,3500,-6500]' || index.rows.length !== 36)
    throw Error('Wrong strip extent');
  const cells = new Map(index.rows.map((row) => [row.key, row]));
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      const row = cells.get([0, 37 + i, 26 + j].join('/'));
      const x = -1000 + 800 * i,
        z = -11300 + 800 * j;
      const box = [x, z, Math.min(x + 800, 3500), z + 800];
      if (
        !row ||
        JSON.stringify(row.coverage) !== JSON.stringify(box) ||
        box.some((n, k) => !Number.isFinite(row.bounds[k]) || (k < 2 ? row.bounds[k] > n : row.bounds[k] < n))
      )
        throw Error('Invalid strip cell');
      if (row.low.width !== 800 || row.high.width !== 1152) throw Error('Wrong tier');
      for (const spec of [row.terrain, row.fallback, row.low.mesh, row.high.mesh]) mesh(spec);
      mesh(row.coarse, true);
      if (row.skyline) mesh(row.skyline, true);
      if (row.bank) mesh(row.bank);
      if (row.outer) {
        mesh(row.outer.mesh);
        stageFile(row.outer.paint, true, false);
      }
      for (const size of [192, 512, 800, 1152]) stageFile(row.paint[size], true, size === 192);
    }
  // Squares crossed by open track bring their own far index.
  const own = index.rows.filter((row) => row.far !== undefined).map((row) => row.far);
  // City looks this up as one key, so a list would pass here and fail there.
  if (own.some((key) => typeof key !== 'string')) throw Error('Invalid far index');
  if (Object.keys(index.shared).length !== 4 + own.length) throw Error('Unstaged shared index');
  for (const key of ['500', '800', 'far500', 'far800', ...own]) {
    if (!index.shared[key]) throw Error('Missing shared index ' + key);
    checkLayout(index.shared[key], false);
    stageFile(index.shared[key]);
  }
  stageFile(index.overview);
  return { schema: 2, look: json(look), strip: json(index) };
}

export function stage(lookRoot, stripRoot, dataRoot, out) {
  if (existsSync(out)) throw Error('Use a fresh output directory');
  const temp = mkdtempSync(out + '.tmp-');
  try {
    const pin = packageGraph(lookRoot, stripRoot, dataRoot, temp);
    renameSync(temp, out);
    return pin;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  if (process.argv.length !== 6)
    throw Error('Usage: node tools/strip-assets.mjs LOOK STRIP CITY_DATA NEW_OUT');
  console.log(JSON.stringify(stage(...process.argv.slice(2))));
}
