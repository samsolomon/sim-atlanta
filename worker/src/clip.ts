/**
 * Byte ranges for the share clip (#1281). Static files answer a Range request with 200 and the whole
 * file, and Apple's players expect 206. wrangler.toml sends `/previews/share-*.mp4` here, and no other
 * static path, so each request for a clip counts against the daily Worker requests; page visits add none.
 */
export const CLIP = /^\/previews\/share-[0-9a-f]{16}\.mp4$/;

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

/** Bytes `from` to `to` of a stream. It reads no further than it must, and never holds the whole file. */
function slice(body: ReadableStream<Uint8Array>, from: number, to: number): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  let at = 0;
  return new ReadableStream<Uint8Array>({
    async pull(out) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) throw new Error('The clip is shorter than its X-Clip-Bytes');
        const start = at;
        at += value.byteLength;
        if (at <= from) continue;
        out.enqueue(value.subarray(Math.max(0, from - start), to + 1 - start));
        if (at > to) {
          out.close();
          await reader.cancel();
        }
        return;
      }
    },
    cancel: reason => reader.cancel(reason),
  }, { highWaterMark: 0 });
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
  // Static assets do not tell a Worker how long a file is, so the build writes it in the clip's _headers
  // rule (scripts/share-clip.mjs). Without that, read the file to measure it: slower, but still a 206.
  let size = Number(file.headers.get('X-Clip-Bytes')), body = file.body;
  if (!size || !body) {
    const bytes = await file.arrayBuffer();
    size = bytes.byteLength;
    body = new Response(bytes).body!;
  }
  const part = parseRange(range, size);
  if (!part) return new Response(body, { headers });
  if (part === 'bad') {
    await body.cancel();
    headers.delete('Content-Length');
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${part.from}-${part.to}/${size}`);
  const count = part.to - part.from + 1;
  headers.set('Content-Length', String(count));
  // The whole file needs no slicing, so it passes through without running code per chunk.
  if (count === size) return new Response(body, { status: 206, headers });
  // A plain stream would go out without its Content-Length.
  return new Response(slice(body, part.from, part.to).pipeThrough(new FixedLengthStream(count)), { status: 206, headers });
}
