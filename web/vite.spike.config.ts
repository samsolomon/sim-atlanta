// Tile spike (throwaway): the normal config plus a dev-only POST /__spike/write?path=… that saves
// a request body under web/public/spike/, so the in-page exporter can write tile packs to disk.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig, mergeConfig, type UserConfig } from 'vite';
import base from './vite.config';

export default defineConfig(env => mergeConfig((base as (e: typeof env) => UserConfig)(env), {
  plugins: [{
    name: 'spike-write',
    configureServer(server: { middlewares: { use(path: string, fn: (req: import('http').IncomingMessage, res: import('http').ServerResponse) => void): void } }) {
      server.middlewares.use('/__spike/write', (req, res) => {
        const url = new URL(req.url ?? '', 'http://x');
        const rel = url.searchParams.get('path') ?? '';
        if (!/^[\w./-]+$/.test(rel) || rel.includes('..')) { res.statusCode = 400; res.end('bad path'); return; }
        const file = resolve('public/spike', rel);
        const chunks: Buffer[] = [];
        req.on('data', c => chunks.push(c));
        req.on('end', () => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, Buffer.concat(chunks)); res.end('ok ' + Buffer.concat(chunks).length); });
      });
    },
  }],
}));
