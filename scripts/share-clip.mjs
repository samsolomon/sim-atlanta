// The share pages, and the short clip that goes with the main link's picture (#1281). Used by
// share-previews.mjs. The clip is not in git: a release brings the approved file or renders a new one,
// and a build with neither leaves the video tags out. See docs/share-video.md.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = 'https://atlanta.solomon.io';
/** The approved clip, the only file SHARE_CLIP=<path> accepts. A newly approved render changes this. */
export const APPROVED_SHA256 = '6b0f4c4e2b7f1b379b122b65de20c279f32a17fdc863ca7b50c6fde1fca723c6';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/**
 * The clip `source` (SHARE_CLIP) asks for, or null when it is unset:
 *   <path>   the approved file, whose bytes must match `approved`
 *   render   a new one from `render(folder)`, which writes curve.mp4 there
 * Its name carries its hash, so another clip gets another address and this one can be cached for good.
 */
export async function loadClip(source, render, approved = APPROVED_SHA256) {
  if (!source) return null;
  let bytes;
  if (source === 'render') {
    const folder = await mkdtemp(join(tmpdir(), 'share-clip-'));
    try {
      await render(folder);
      bytes = await readFile(join(folder, 'curve.mp4'));
    } finally { await rm(folder, { recursive: true, force: true }); }
  } else {
    bytes = await readFile(source);
    if (sha256(bytes) !== approved) throw Error(`SHARE_CLIP: ${source} is not the approved clip (sha256 ${sha256(bytes)}, expected ${approved})`);
  }
  const hash = sha256(bytes);
  return { bytes, sha256: hash, approved: hash === approved, name: `share-${hash.slice(0, 16)}.mp4` };
}

const VIDEO_TAG = /^[ \t]*<meta property="og:video[^>]*>\r?\n/gm;
const CLIP_RULE = /^\/previews\/share-[0-9a-f]+\.mp4\n(?:[ \t]+.*\n?)*/gm;
const PICTURE_TAG = /^([ \t]*)<meta property="og:image" [^>]*>\r?\n/m;

/** The main page with the clip's tags after its picture's, which stays as the fallback. */
export function withClip(html, name) {
  const url = `${SITE}/previews/${name}`;
  const tags = [['og:video', url], ['og:video:secure_url', url], ['og:video:type', 'video/mp4'], ['og:video:width', '1200'], ['og:video:height', '630']];
  if (!PICTURE_TAG.test(html)) throw Error('No og:image tag to put the clip after');
  return html.replace(PICTURE_TAG, (line, indent) => line + tags.map(([property, content]) => `${indent}<meta property="${property}" content="${content}">\n`).join(''));
}

const escape = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** The length the Worker is told (`X-Clip-Bytes`) must be the written file's, or its byte ranges are wrong. */
export async function checkClipLength(dist, name) {
  const rule = (await readFile(join(dist, '_headers'), 'utf8')).split(/\n(?=\S)/).find(r => r.startsWith(`/previews/${name}\n`));
  const stated = /^[ \t]+X-Clip-Bytes: (\d+)$/m.exec(rule ?? '')?.[1], { size } = await stat(join(dist, 'previews', name));
  if (Number(stated) !== size) throw Error(`_headers gives ${name} a length of ${stated ?? 'nothing'}, but the file has ${size} bytes`);
}

/** Write `pages` (id → { name, cam }) under dist/s/, and the clip and its tags for the main page only. */
export async function writeSharePages(dist, pages, clip) {
  const main = join(dist, 'index.html'), previews = join(dist, 'previews');
  const built = await readFile(main, 'utf8');
  // A second run over the same dist starts clean, or its share pages would copy the main page's clip.
  const template = built.replace(VIDEO_TAG, '');
  await mkdir(previews, { recursive: true });
  for (const f of await readdir(previews)) if (/^share-[0-9a-f]+\.mp4$/.test(f)) await rm(join(previews, f));
  if (clip) await writeFile(join(previews, clip.name), clip.bytes);
  // The name changes with the bytes, so the clip may be kept for a year. The Worker needs its length to
  // answer byte ranges (worker/src/clip.ts), and static assets do not report one. Other files' rules stay.
  const rules = join(dist, '_headers');
  const others = (existsSync(rules) ? await readFile(rules, 'utf8') : '').replace(CLIP_RULE, '');
  if (clip) await writeFile(rules, `${others}/previews/${clip.name}\n  Cache-Control: public, max-age=31536000, immutable\n  X-Clip-Bytes: ${clip.bytes.length}\n`);
  else if (others) await writeFile(rules, others);
  else await rm(rules, { force: true });
  if (clip) await checkClipLength(dist, clip.name);
  const page = clip ? withClip(template, clip.name) : template;
  if (page !== built) await writeFile(main, page);
  for (const [id, { name, cam }] of pages) {
    const title = escape(name + ' · Sim Atlanta');
    const html = template.replaceAll(`"${SITE}/"`, `"${SITE}/s/${id}/"`)
      .replaceAll('content="Sim Atlanta"', `content="${title}"`).replace('<title>Sim Atlanta</title>', `<title>${title}</title>`)
      .replaceAll('/previews/default.jpg', `/previews/${cam ? id : 'default'}.jpg`);
    const dir = join(dist, 's', id);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'index.html'), html);
  }
}
