import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { stage } from './strip-assets.mjs';
import { packet, openStrip, replaceIfReady, readStyles } from '../web/scripts/tiles/assets.mjs';

function fixture(t) {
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
  const b = Buffer.alloc(1024, 42),
    base = put(strip, b);
  const geo = { ...base, layout: { p: ['Uint16Array', 0, 3], idx: ['Uint16Array', 8, 3] } };
  const paint = Object.fromEntries([192, 512, 800, 1152].map((n) => [n, base]));
  const rows = Array.from({ length: 36 }, (_, i) => {
    const x = -1000 + (i % 6) * 800,
      z = -11300 + Math.floor(i / 6) * 800;
    const coverage = [x, z, Math.min(x + 800, 3500), z + 800];
    return {
      key: '0/' + (37 + (i % 6)) + '/' + (26 + Math.floor(i / 6)),
      coverage,
      bounds: coverage,
      coarse: geo,
      skyline: null,
      terrain: geo,
      fallback: geo,
      paint,
      low: { width: 800, mesh: geo },
      high: { width: 1152, mesh: geo },
    };
  });
  const index = {
    schema: 1,
    prior: 'a'.repeat(64),
    mask: [-1000, -11300, 3500, -6500],
    rows,
    overview: { ...base, offsets: { [base.hash]: 0 } },
    reservations: {},
    shared: { 500: geo, 800: geo, far500: geo, far800: geo },
  };
  const tile = { ...put(tiles, gzipSync(b)), raw: b.length };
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
    rows: { s: [{ key: 'leaf', compact: tile, hot: {} }] },
    parents: { s: {} },
    tree: { leaf: {} },
    upper: { '6/0/0': tile, '5/1/1': tile, '4/0/0': {} },
  };
  const build = () => {
    writeFileSync(join(root, 'strip.json'), JSON.stringify(put(strip, Buffer.from(JSON.stringify(index)))));
    writeFileSync(join(root, 'look.json'), JSON.stringify(look));
    return stage(root, root, root, out);
  };
  const get = async (url) => new Response(readFileSync(join(out, url)));
  return { out, build, get, look, index, b };
}

test('stage the reachable graph only and verify raw layout bytes through the browser reader', async (t) => {
  const { out, build, get, b } = fixture(t);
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
  assert.equal(JSON.parse(new TextDecoder().decode(await packet(look.coverage.styles.east, get))).east.ground, 'AA==');
  assert.ok(strip.rows[0].terrain.wire.bytes < b.length);
  assert.deepEqual(Buffer.from(await packet(strip.rows[0].terrain, get)), b);
  assert.throws(build);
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
    const oneBad = (url) => (url.endsWith(next.wire.hash) ? bad(url) : get(url));
    await assert.rejects(
      replaceIfReady(
        [strip.rows[0].paint[192], next],
        () => {
          view = 'sharp';
        },
        oneBad
      )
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
  ['invalid attribute range', (f) => (f.index.rows[0].terrain.layout.p[2] = 10000)],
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
