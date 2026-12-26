// The main link's clip (scripts/share-clip.mjs): tags on the main page only, and none without a clip.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { checkClipLength, loadClip, writeSharePages } from '../../scripts/share-clip.mjs';

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const pages = new Map([['downtown', { name: 'Downtown', cam: '1,2,3,4,5' }], ['a-b', { name: 'A & "B"', cam: undefined }]]);
const bytes = Buffer.from('a clip'), hash = createHash('sha256').update(bytes).digest('hex');
let dist: string, file: string;
beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), 'share-clip-test-'));
  mkdirSync(join(dist, 'previews'));
  writeFileSync(join(dist, 'index.html'), index);
  writeFileSync(join(dist, 'previews/default.jpg'), 'picture');
  writeFileSync(file = join(dist, 'kept.mp4'), bytes);
});
afterEach(() => rmSync(dist, { recursive: true, force: true }));
const read = (path: string) => readFileSync(join(dist, path), 'utf8');
const all = () => ['index.html', 's/downtown/index.html', 's/a-b/index.html'].map(read);

it('leaves every page and file as it was without a clip', async () => {
  await writeSharePages(dist, pages, await loadClip(undefined, () => { throw Error('rendered'); }));
  expect(read('index.html')).toBe(index);
  expect(all().join()).not.toContain('og:video');
  expect(readdirSync(join(dist, 'previews'))).toEqual(['default.jpg']);
  expect(existsSync(join(dist, '_headers'))).toBe(false);
  expect(read('s/downtown/index.html')).toContain('<meta property="og:image" content="https://atlanta.solomon.io/previews/downtown.jpg">');
  expect(read('s/a-b/index.html')).toContain('<title>A &amp; &quot;B&quot; · Sim Atlanta</title>');
});

it('adds the tags, with the hashed name, to the main page only', async () => {
  await writeSharePages(dist, pages, null);
  const [, ...before] = all();
  const clip = await loadClip(file, undefined, hash);
  await writeSharePages(dist, pages, clip);
  const [main, ...after] = all(), name = `share-${hash.slice(0, 16)}.mp4`, url = 'https://atlanta.solomon.io/previews/' + name;
  expect(after).toEqual(before);
  const added = main.split('\n').filter(line => line.includes('og:video')).map(line => line.trim());
  expect(added).toEqual([['og:video', url], ['og:video:secure_url', url], ['og:video:type', 'video/mp4'], ['og:video:width', '1200'], ['og:video:height', '630']]
    .map(([property, content]) => `<meta property="${property}" content="${content}">`));
  // Nothing else on the page changes, the picture's own tags included.
  expect(main.split('\n').filter(line => !line.includes('og:video')).join('\n')).toBe(index);
  expect(readFileSync(join(dist, 'previews', name))).toEqual(bytes);
});

it('starts clean when it runs again over the same build', async () => {
  await writeSharePages(dist, pages, await loadClip(file, undefined, hash));
  await writeSharePages(dist, pages, await loadClip(file, undefined, hash));
  expect(read('index.html').match(/og:video"/g)).toHaveLength(1);
  expect(read('s/downtown/index.html')).not.toContain('og:video');
  await writeSharePages(dist, pages, null);
  expect(read('index.html')).toBe(index);
  expect(readdirSync(join(dist, 'previews'))).toEqual(['default.jpg']);
});

it('caches the clip for good and keeps the other header rules', async () => {
  const other = '/strip/*\n  X-Test: 1\n', clip = await loadClip(file, undefined, hash);
  writeFileSync(join(dist, '_headers'), other);
  await writeSharePages(dist, pages, clip);
  await writeSharePages(dist, pages, clip);
  expect(read('_headers')).toBe(`${other}/previews/${clip!.name}\n  Cache-Control: public, max-age=31536000, immutable\n  X-Clip-Bytes: ${bytes.length}\n`);
  await writeSharePages(dist, pages, null);
  expect(read('_headers')).toBe(other);
});

it('stops when the length in _headers is not the length of the file', async () => {
  const { name } = (await loadClip(file, undefined, hash))!, rule = (lines: string) => writeFileSync(join(dist, '_headers'), `/previews/${name}\n${lines}/other\n  X-Clip-Bytes: ${bytes.length}\n`);
  writeFileSync(join(dist, 'previews', name), bytes);
  rule(`  X-Clip-Bytes: ${bytes.length}\n`);
  await checkClipLength(dist, name);
  rule(`  X-Clip-Bytes: ${bytes.length + 1}\n`);
  await expect(checkClipLength(dist, name)).rejects.toThrow(`but the file has ${bytes.length} bytes`);
  rule('  Cache-Control: no-store\n');
  await expect(checkClipLength(dist, name)).rejects.toThrow('a length of nothing');
});

it('stops on a missing file or one that is not the approved clip', async () => {
  await expect(loadClip(file, undefined)).rejects.toThrow('not the approved clip');
  await expect(loadClip(join(dist, 'gone.mp4'), undefined, hash)).rejects.toThrow('ENOENT');
});

it('takes a rendered clip and says it is not the approved one', async () => {
  const clip = await loadClip('render', async (folder: string) => writeFileSync(join(folder, 'curve.mp4'), bytes));
  expect(clip).toMatchObject({ approved: false, sha256: hash });
});
