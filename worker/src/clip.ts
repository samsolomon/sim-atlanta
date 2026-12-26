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

const READ = 65_536;

/**
 * Writes bytes `from` to `to` of `body` to `out`, without holding the whole file or reading past `to`.
 * Script time counts per read, so reads are large, and a range that runs to the end of the file (what
 * Apple's player asks for) is left to the runtime once the start is skipped.
 */
async function copy(body: ReadableStream<Uint8Array>, from: number, to: number, size: number, out: WritableStream<Uint8Array>): Promise<void> {
  const writer = out.getWriter();
  let reader: ReadableStreamBYOBReader | undefined;
  try {
    const source = reader = body.getReader({ mode: 'byob' });
    let buffer = new ArrayBuffer(READ);
    const read = async (most: number) => {
      const { done, value } = await source.read(new Uint8Array(buffer, 0, Math.min(READ, most)));
      if (done || !value) throw new Error('The clip is shorter than its X-Clip-Bytes');
      // The buffer comes back with the bytes. Reuse it only at full size, or a longer read would not fit it.
      buffer = value.buffer.byteLength >= READ ? value.buffer as ArrayBuffer : new ArrayBuffer(READ);
      return value;
    };
    for (let left = from; left > 0;) left -= (await read(left)).byteLength;
    if (to === size - 1) {
      source.releaseLock();
      writer.releaseLock();
      return await body.pipeTo(out);
    }
    for (let left = to - from + 1; left > 0;) {
      const part = await read(left);
      left -= part.byteLength;
      await writer.write(part.slice());
    }
    await writer.close();
    await source.cancel();
  } catch (error) {
    // The visitor left, or the file was short. End both sides, or the visitor would wait for good; after
    // pipeTo there is nothing left to end, and these do nothing.
    await Promise.allSettled([writer.abort(error), reader?.cancel(error)]);
  }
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
    headers.set('Cache-Control', 'no-store');
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${part.from}-${part.to}/${size}`);
  const count = part.to - part.from + 1;
  headers.set('Content-Length', String(count));
  // This sends the Content-Length, which a plain stream would lose. It also holds the body to it: if
  // X-Clip-Bytes were wrong, the response would break off rather than pass for the whole file.
  const { readable, writable } = new FixedLengthStream(count);
  // It fills while the response is sent.
  void copy(body, part.from, part.to, size, writable);
  return new Response(readable, { status: 206, headers });
}
