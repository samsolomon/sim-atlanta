/** No application import. The experimental viewer supplies one immutable index hash per tab. */
type Box = [number, number, number, number];
interface Cell {
  coverage: Box;
  bounds: Box;
  children: string[];
  tier: 'both';
  errorM: number;
  bytes: number;
  decoded: number;
  triangles: number;
  sha256?: string;
}
interface Index { schema: 1; nodes: Record<string, Cell> }

function digest(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) throw Error('Invalid tile digest');
}

function check(index: Index) {
  if (index.schema !== 1) throw Error('Unsupported tile schema');
  const seen = new Set<string>();
  function visit(level: number, i: number, j: number): string[] {
    const scale = 800 * 2 ** level;
    const x = -30600 + i * scale, z = -32100 + j * scale;
    const box = [Math.max(-1000, x), Math.max(-6500, z), Math.min(3500, x + scale), Math.min(1500, z + scale)];
    if (box[0] >= box[2] || box[1] >= box[3]) return [];
    const key = [level, i, j].join('/');
    seen.add(key);
    const node = index.nodes[key];
    const children = level ? [0, 1].flatMap(a => [0, 1].flatMap(b => visit(level - 1, i * 2 + a, j * 2 + b))) : [];
    if (!node || node.tier !== 'both' || node.errorM !== 0 ||
        ![node.bytes, node.decoded, node.triangles].every(n => Number.isSafeInteger(n) && n > 0) ||
        JSON.stringify(node.coverage) !== JSON.stringify(box) ||
        JSON.stringify(node.children) !== JSON.stringify(children) ||
        !Array.isArray(node.bounds) || node.bounds.length !== 4 ||
        node.bounds.some((n, k) => !Number.isFinite(n) || (k < 2 ? n > box[k] : n < box[k]))) {
      throw Error('Invalid tile ' + key);
    }
    if (!level) {
      digest(node.sha256);
      if (node.bytes > 25 * 1024 ** 2) throw Error('Oversize tile');
    } else {
      if (node.sha256 !== undefined) throw Error('Unexpected branch packet');
      for (const field of ['bytes', 'decoded', 'triangles'] as const) {
        if (node[field] !== children.reduce((n, id) => n + index.nodes[id][field], 0)) throw Error('Invalid tile cost');
      }
      for (const id of children) {
        if (index.nodes[id].bounds.some((n, k) => k < 2 ? n < node.bounds[k] : n > node.bounds[k])) {
          throw Error('Unbounded child');
        }
      }
    }
    return [key];
  }
  visit(6, 0, 0);
  if (Object.keys(index.nodes).length !== seen.size) throw Error('Extra tile');
}

export function tileReader(fetchAsset: typeof fetch = fetch) {
  let pinned: string | undefined, pending: Promise<Index> | undefined, expired = false;
  const failed = new Set<string>();
  async function read(hash: string, size?: number) {
    digest(hash);
    for (let attempt = 0; attempt < 2; attempt++) {
      if (expired || failed.has(hash)) break;
      try {
        const response = await fetchAsset('/tiles/' + hash, { redirect: 'error' });
        if (response.status === 410) expired = true;
        if (!response.ok) continue;
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength > 25 * 1024 ** 2 || (size !== undefined && size !== bytes.byteLength)) continue;
        const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        if (Array.from(sum, n => n.toString(16).padStart(2, '0')).join('') === hash) return bytes;
      } catch { /* A transient network failure consumes the same retry as a bad packet. */ }
    }
    failed.add(hash);
    throw Error('Unavailable tile release');
  }
  return async (release: string, key: string) => {
    digest(release);
    if (pinned !== undefined && release !== pinned) throw Error('Reload to switch tile releases');
    pinned = release;
    pending ??= read(release).then(bytes => {
      const index: Index = JSON.parse(new TextDecoder().decode(bytes));
      check(index);
      return index;
    });
    const index = await pending;
    const node = Object.hasOwn(index.nodes, key) ? index.nodes[key] : undefined;
    if (!node?.sha256) throw Error('Unlisted leaf');
    return read(node.sha256, node.bytes);
  };
}
