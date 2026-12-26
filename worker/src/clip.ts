/**
 * Byte ranges for the share clip (#1281). Static files answer a Range request with 200 and the whole
 * file, and Apple's players expect 206. wrangler.toml sends the clip's exact path here, and nothing
 * else, so each request for the clip counts against the daily Worker requests; page visits add none.
 */
export const CLIP = /^\/previews\/share-[0-9a-f]+\.mp4$/;

/** The bytes a Range header asks for: null for the whole file, 'bad' when none of it exists. */
export function parseRange(header: string | null, size: number): { from: number; to: number } | null | 'bad' {
  // Several ranges at once, or anything else unusual, may be answered with the whole file (RFC 9110).
  const m = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  if (!m[1]) return Number(m[2]) && size ? { from: Math.max(0, size - Number(m[2])), to: size - 1 } : 'bad';
  const from = Number(m[1]), to = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m[2] && Number(m[2]) < from) return null;
  return from < size ? { from, to } : 'bad';
}

export async function serveClip(req: Request, assets: Fetcher): Promise<Response> {
  const file = await assets.fetch(req);
  if (file.status !== 200) return file;
  const headers = new Headers(file.headers);
  headers.set('Accept-Ranges', 'bytes');
  // The name carries the file's hash. _headers rules do not reach a Worker's own responses.
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  const range = req.headers.get('Range'), only = req.headers.get('If-Range');
  if (req.method !== 'GET' || !range || (only && only !== file.headers.get('ETag'))) return new Response(file.body, { headers });
  const bytes = await file.arrayBuffer();
  const part = parseRange(range, bytes.byteLength);
  if (!part) return new Response(bytes, { headers });
  if (part === 'bad') {
    headers.delete('Content-Length');
    headers.set('Content-Range', `bytes */${bytes.byteLength}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${part.from}-${part.to}/${bytes.byteLength}`);
  headers.set('Content-Length', String(part.to - part.from + 1));
  return new Response(bytes.slice(part.from, part.to + 1), { status: 206, headers });
}
