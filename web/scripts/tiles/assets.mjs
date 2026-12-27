/** Shipping contract prototype. No City import until the runtime port. */
export const prefix = '/strip/v1/';
export const limit = 25 * 1024 ** 2;

export function checkRef(ref) {
  if (
    typeof ref?.hash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(ref.hash) ||
    !Number.isSafeInteger(ref.bytes) ||
    ref.bytes < 1 ||
    ref.bytes > limit
  )
    throw Error('Invalid strip reference');
}

async function verify(ref, bytes) {
  if (bytes.byteLength !== ref.bytes) throw Error('Wrong strip length');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(digest, (v) => v.toString(16).padStart(2, '0')).join('') !== ref.hash)
    throw Error('Wrong strip digest');
}

// Fetch sees the static file after the browser handles HTTP compression.
// For base64 geometry also bind the decoded buffer to its layout hash.
export async function packet(ref, get = fetch, signal) {
  checkRef(ref);
  const body = ref.base64 ?? ref;
  checkRef(body);
  const ext = ref.ext ?? 'json';
  if (!['bin', 'png', 'json'].includes(ext) || (ref.base64 && ext !== 'json') || ref.wire)
    throw Error('Invalid strip format');
  const response = await get(prefix + body.hash + '.' + ext, { redirect: 'error', signal });
  if (!response.ok) throw Error('Strip HTTP ' + response.status);
  const payload = await response.arrayBuffer();
  await verify(body, payload);
  if (!ref.base64) return payload;
  const text = JSON.parse(new TextDecoder().decode(payload));
  if (typeof text !== 'string') throw Error('Invalid strip base64');
  const raw = (
    Uint8Array.fromBase64 ? Uint8Array.fromBase64(text) : Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
  ).buffer;
  await verify(ref, raw);
  return raw;
}

export async function openStrip(pin, get = fetch, signal) {
  if (pin.schema !== 1) throw Error('Unsupported strip contract');
  const read = async (ref) => JSON.parse(new TextDecoder().decode(await packet(ref, get, signal)));
  const [look, strip] = await Promise.all([read(pin.look), read(pin.strip)]);
  if (strip.schema !== 1 || !strip.prior || strip.prior !== look.release)
    throw Error('Mismatched strip indices');
  signal?.throwIfAborted();
  return { look, strip };
}

// City already loads each placeholder. Bind paint to the exact decoded bytes.
export async function readStyles(look, group, decoded, get, signal) {
  const { backing, styles } = look.coverage;
  checkRef(backing[group]);
  await verify(backing[group], decoded);
  const data = await packet(styles[group], get, signal);
  signal?.throwIfAborted();
  return JSON.parse(new TextDecoder().decode(data));
}

// Caller owns the far view. Only hand over the complete verified group.
// Keep pending bytes charged until even the slowest sibling has settled.
export async function replaceIfReady(refs, publish, get, signal) {
  const results = await Promise.allSettled(refs.map((ref) => packet(ref, get, signal)));
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
  signal?.throwIfAborted();
  return publish(results.map((r) => r.value));
}
