import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  readdirSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { stage } from './strip-assets.mjs';
import { packet, openStrip, replaceIfReady, readStyles } from '../web/scripts/tiles/assets.mjs';

function fixture(t, fill = 42) {
  const root = mkdtempSync(join(tmpdir(), 'strip-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = (name) => {
    const d = join(root, name);
    mkdirSync(d, { recursive: true });
    return d;
  };
  const out = join(root, 'out'),
    tiles = dir('tiles'),
    strip = dir('strip'),
    city = dir('scene/placeholder');
  function put(folder, data) {
    const hash = createHash('sha256').update(data).digest('hex');
    writeFileSync(join(folder, hash), data);
    return { hash, bytes: data.length };
  }
  const originals = new Map();
  function distinct(seed, length = 1024) {
    const data = Buffer.alloc(length, seed);
    const spec = put(strip, data);
    originals.set(spec.hash, data);
    return spec;
  }
  const geo = (seed) => ({
    ...distinct(seed),
    layout: { p: ['Uint16Array', 0, 3], idx: ['Uint16Array', 8, 3] },
  });
  const paint = Object.fromEntries([192, 512, 800, 1152].map((n, i) => [n, distinct(10 + i, 37 + i)]));
  const coarse = geo(1),
    skyline = geo(2);
  const parts = [coarse, skyline, paint[192]];
  const bundle = Buffer.concat(parts.map((x) => originals.get(x.hash)));
  const overview = put(strip, bundle);
  originals.set(overview.hash, bundle);
  const rows = Array.from({ length: 36 }, (_, i) => {
    const x = -1000 + (i % 6) * 800,
      z = -11300 + Math.floor(i / 6) * 800;
    const coverage = [x, z, Math.min(x + 800, 3500), z + 800];
    return {
      key: '0/' + (37 + (i % 6)) + '/' + (26 + Math.floor(i / 6)),
      crowns: 0,
      coverage,
      bounds: coverage,
      coarse,
      skyline,
      terrain: geo(fill),
      fallback: geo(3),
      paint,
      cornerPaint: distinct(33, 47),
      low: { width: 800, mesh: geo(4) },
      high: { width: 1152, mesh: geo(5) },
    };
  });
  const index = {
    schema: 2,
    prior: 'a'.repeat(64),
    mask: [-1000, -11300, 3500, -6500],
    rows,
    overview: { ...overview, crownOffset: bundle.length, offsets: { [coarse.hash]: 0, [skyline.hash]: 1024, [paint[192].hash]: 2048 } },
    reservations: {},
    shared: { 500: geo(6), 800: geo(7), far500: geo(8), far800: geo(9) },
  };
  function tile(seed) {
    const b = gzipSync(Buffer.alloc(128, seed));
    const spec = put(tiles, b);
    originals.set(spec.hash, b);
    return { ...spec, raw: 128 };
  }
  const coverage = { files: {}, styles: {}, pairs: [] };
  for (const id of ['board', 'east', 'south']) {
    const header = Buffer.from(JSON.stringify({ version: 1, areas: [{ id }] }));
    const bytes = Buffer.alloc(8 + header.length);
    bytes.write('WPH1');
    bytes.writeUInt32LE(header.length, 4);
    header.copy(bytes, 8);
    writeFileSync(join(city, id + '.bin.gz'), gzipSync(bytes));
    coverage.files['scene/placeholder/' + id + '.bin.gz'] = gzipSync(bytes).toString('base64');
    coverage.styles[id] = { ground: 'AA==' };
  }
  const look = {
    release: index.prior,
    coverage,
    rows: { s: [{ key: 'leaf', compact: tile(21), hot: {} }] },
    parents: { s: {} },
    tree: { leaf: {} },
    upper: { '6/0/0': tile(22), '5/1/1': tile(23), '4/0/0': {} },
  };
  const build = (target = out) => {
    writeFileSync(join(root, 'strip.json'), JSON.stringify(put(strip, Buffer.from(JSON.stringify(index)))));
    writeFileSync(join(root, 'look.json'), JSON.stringify(look));
    return stage(root, root, root, target);
  };
  const get = async (url) => new Response(readFileSync(join(out, url)));
  return { out, build, get, look, index, originals };
}

test('stage the reachable graph only and verify raw layout bytes through the browser reader', async (t) => {
  const { out, build, get, originals } = fixture(t);
  const pin = build();
  assert.match(
    readFileSync(join(out, '_headers'), 'utf8'),
    /\/strip\/v1\/\*\n  Cache-Control: public, max-age=31536000, immutable/
  );
  const { look, strip } = await openStrip(pin, get);
  assert.equal(look.rows.s[0].hot, undefined);
  assert.equal(look.upper['4/0/0'], undefined);
  assert.equal(strip.reservations, undefined);
  assert.equal(look.coverage.files, undefined);
  assert.deepEqual(Object.keys(look.coverage.styles).sort(), ['board', 'east', 'south']);
  for (const group of ['board', 'east', 'south']) {
    const json = await packet(look.coverage.styles[group], get);
    assert.deepEqual(JSON.parse(Buffer.from(json)), { [group]: { ground: 'AA==' } });
  }
  const row = strip.rows[0];
  const specs = [
    row.coarse,
    row.skyline,
    row.terrain,
    row.fallback,
    row.low.mesh,
    row.high.mesh,
    ...Object.values(row.paint),
    row.cornerPaint,
    ...Object.values(strip.shared),
    strip.overview,
    look.rows.s[0].compact,
    ...Object.values(look.upper),
  ];
  assert.equal(new Set(specs.map((x) => x.hash)).size, originals.size);
  for (const spec of specs) assert.deepEqual(Buffer.from(await packet(spec, get)), originals.get(spec.hash));
  assert.ok(row.terrain.base64);
  assert.equal(row.paint[192].ext, 'png');
  assert.equal(row.cornerPaint.ext, 'png');
  assert.equal(look.rows.s[0].compact.ext, 'bin');
  assert.throws(build);
});

test('staging is repeatable across clock changes including the pin', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
  const { out, build } = fixture(t),
    pin = build();
  t.mock.timers.tick(60000);
  assert.deepEqual(build(out + '2'), pin);
  const files = (root) =>
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => {
        const path = join(f.parentPath, f.name);
        return [path.slice(root.length), readFileSync(path)];
      })
      .sort(([a], [b]) => a.localeCompare(b));
  assert.deepEqual(files(out), files(out + '2'));
});

for (const fault of ['404', 'stale digest', 'truncated']) {
  test(fault + ' on a later packet preserves the far view', async (t) => {
    const { build, get } = fixture(t);
    const pin = build();
    let view = 'far';
    const bad = async (url) => {
      const bytes = Buffer.from(await (await get(url)).arrayBuffer());
      if (fault === '404') return new Response(null, { status: 404 });
      bytes[0] ^= 1;
      return new Response(fault === 'truncated' ? bytes.subarray(1) : bytes);
    };
    await assert.rejects(openStrip(pin, bad));
    const { strip } = await openStrip(pin, get);
    const next = strip.rows[0].terrain;
    const expected = fault === '404' ? /HTTP 404/ : fault === 'truncated' ? /length/ : /digest/;
    const oneBad = (url) => (url.endsWith(next.base64.hash + '.json') ? bad(url) : get(url));
    await assert.rejects(
      replaceIfReady(
        [strip.rows[0].paint[192], next],
        () => {
          view = 'sharp';
        },
        oneBad
      ),
      expected
    );
    assert.equal(view, 'far');
    await replaceIfReady(
      [strip.rows[0].paint[192], next],
      () => {
        view = 'sharp';
      },
      get
    );
    assert.equal(view, 'sharp');
  });
}
for (const [reason, breakIt] of [
  ['mixed release', (f) => (f.look.release = 'b'.repeat(64))],
  ['missing file', (f) => (f.index.rows[1].low.mesh = { hash: '0'.repeat(64), bytes: 1 })],
  ['missing leaf', (f) => f.index.rows.pop()],
  ['wrong bounds', (f) => f.index.rows[0].coverage[0]++],
  ['stale backing', (f) => (f.look.coverage.files['scene/placeholder/board.bin.gz'] = 'AA==')],
  ['old schema', (f) => (f.index.schema = 1)],
  ['over crown cap', (f) => (f.index.rows[0].crowns = 2049)],
  ['wrong appendix length', (f) => (f.index.overview.crownOffset--)],
  ['wrong offset', (f) => (f.index.overview.offsets = {})],
]) {
  test(reason + ' leaves no staged release', (t) => {
    const f = fixture(t);
    breakIt(f);
    assert.throws(f.build);
    assert.ok(!existsSync(f.out));
  });
}

test('an aborted selection never publishes a late response', async (t) => {
  const { build, get } = fixture(t);
  const { strip } = await openStrip(build(), get);
  const controller = new AbortController();
  let published = false;
  const pending = replaceIfReady(
    [strip.rows[0].terrain],
    () => {
      published = true;
    },
    get,
    controller.signal
  );
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(published, false);
});

test('a damaged backing reference cannot activate styles', async (t) => {
  const { build, get } = fixture(t);
  const { look } = await openStrip(build(), get);
  await assert.rejects(readStyles(look, 'east', new ArrayBuffer(4), get), /length/);
});

for (const [reason, breakIt] of [
  ['missing upper level', (f) => delete f.look.upper['6/0/0']],
  ['missing parent', (f) => delete f.look.parents.s],
  ['missing tree leaf', (f) => delete f.look.tree.leaf],
  ['unverified nested packet', (f) => (f.look.rows.s[0].compact.wire = { hash: '1'.repeat(64), bytes: 5 })],
  ['missing compact list', (f) => (f.look.rows = {})],
  ['position count beyond packet', (f) => (f.index.rows[0].terrain.layout.p[2] = 600)],
  ['position count indivisible by three', (f) => (f.index.rows[0].terrain.layout.p[2] = 10000)],
  ['missing parent position', (f) => delete f.index.rows[0].fallback.layout.p],
]) {
  test(reason + ' blocks staging', (t) => {
    const f = fixture(t);
    breakIt(f);
    assert.throws(f.build);
    assert.ok(!existsSync(f.out));
  });
}

test('a valid stored blob cannot stand in for a different decoded packet', async (t) => {
  const { build, get } = fixture(t);
  const { strip } = await openStrip(build(), get);
  const stale = { ...strip.rows[0].terrain, hash: '0'.repeat(64) };
  await assert.rejects(packet(stale, get), /digest/);
});

test('the immutable rule covers only content addresses and never the release pin', async (t) => {
  const { out, build, get } = fixture(t);
  const pin = build();
  assert.equal(
    readFileSync(join(out, '_headers'), 'utf8'),
    '/strip/v1/*\n  Cache-Control: public, max-age=31536000, immutable\n'
  );
  const root = join(out, 'strip/v1');
  const names = readdirSync(root, { recursive: true });
  assert.equal(names.length, 24);
  for (const name of names) {
    const bytes = readFileSync(join(root, name));
    assert.match(name, /^[a-f0-9]{64}\.(json|png|bin)$/);
    assert.ok(bytes.length < 25 * 1024 ** 2);
    assert.equal(name.split('.')[0], createHash('sha256').update(bytes).digest('hex'));
    assert.notEqual(bytes.toString(), JSON.stringify(pin));
  }
  for (const index of [pin.look, pin.strip]) assert.ok(names.includes(index.hash + '.json'));
  assert.deepEqual(readdirSync(out).sort(), ['_headers', 'strip']);
  assert.deepEqual(readdirSync(join(out, 'strip')), ['v1']);
  await openStrip(pin, get);
});

test('an old tab keeps its far view when the next deploy omits an old packet', async (t) => {
  const old = fixture(t);
  const pin = old.build();
  const tab = await openStrip(pin, old.get);
  const next = fixture(t, 43);
  const current = next.build();
  const missing = [];
  const get = async (url) => {
    if (existsSync(join(next.out, url))) return next.get(url);
    missing.push(url);
    return new Response(null, { status: 404 });
  };
  const shared = tab.look.coverage.styles.board;
  const needed = tab.strip.rows[0].terrain;
  let view = 'far';
  const publish = () => {
    view = 'sharp';
  };
  await assert.rejects(replaceIfReady([shared, needed], publish, get), /HTTP 404/);
  assert.deepEqual(missing, ['/strip/v1/' + needed.base64.hash + '.json']);
  assert.equal(view, 'far');
  await assert.rejects(openStrip(pin, get), /HTTP 404/);
  const fresh = await openStrip(current, get);
  await replaceIfReady([shared, fresh.strip.rows[0].terrain], publish, get);
  assert.equal(view, 'sharp');
});

test('reject a forged extension before dispatch', async () => {
  await assert.rejects(
    packet({ hash: '1'.repeat(64), bytes: 1, ext: '../bad' }, () => assert.fail('fetched')),
    /Invalid strip format/
  );
});

test('stage every square\'s own far index, and refuse one that is missing or unused', async (t) => {
  const { out, build, get, index } = fixture(t);
  const own = structuredClone(index.shared.far800);
  index.rows[3].far = 'far/' + index.rows[3].key;
  assert.throws(() => build(), /Unstaged shared index/);
  index.shared[index.rows[3].far] = own;
  const { strip } = await openStrip(build(), get);
  const spec = strip.shared[strip.rows[3].far];
  assert.ok(existsSync(join(out, 'strip/v1', spec.base64.hash + '.json')));
  assert.equal((await packet(spec, get)).byteLength, own.bytes);
  // City would look a list up as the single key 'a,b'.
  const key = index.rows[3].far;
  index.shared.second = structuredClone(own);
  index.rows[3].far = [key, 'second'];
  assert.throws(() => build(out + '-3'), /Invalid far index/);
  delete index.shared.second;
  delete index.rows[3].far;
  assert.throws(() => build(out + '-2'), /Unstaged shared index/);
});

test('the strip baker publishes the dedicated far artwork under its own hash', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'corner-bake-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (name, data) => writeFileSync(join(root, name), data);
  const name = '0-37-26', count = 161 * 161;
  const coverage = [-1000, -11300, -200, -10500];
  write('world.json', JSON.stringify({ schema: 2, keys: ['0/37/26'] }));
  write('reserves.json', '[]');
  write(name + '.json', JSON.stringify({ name, coverage, bounds: coverage, y: 0, low: 0,
    trees: [], buildings: [], roofs: [] }));
  write(name + '.raw', Buffer.from(new Int16Array(count * 4).fill(2600).buffer));
  write(name + '.rgb', Buffer.alloc(count * 3));
  write('800.ids', Buffer.from(new Uint16Array([0, 1, 161]).buffer));
  write('800.coarse', Buffer.from(new Uint16Array([0, 2, 1]).buffer));
  for (const size of [192, 512, 800, 1152, 'corner']) write(name + '-' + size + '.png', String(size));
  const bake = fileURLToPath(new URL('../web/scripts/tiles/strip-bake.mjs', import.meta.url));
  execFileSync(process.execPath, [bake, root, root], { timeout: 15000 });
  const read = ref => readFileSync(join(root, 'strip', ref.hash));
  const index = JSON.parse(read(JSON.parse(readFileSync(join(root, 'strip.json')))));
  assert.equal(read(index.rows[0].cornerPaint).toString(), 'corner');
});
