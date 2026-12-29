import { createServer } from 'node:net';
import type { ServerOptions } from 'vite';

/** Vite server options on a port nobody else holds. `port: 0` does not do this: Vite 7 reads it as
 * unset and starts from 5173. Another process can still take the port before Vite binds it, so Vite
 * may move on to the next one. A test must read `server.resolvedUrls`, never assume the port.
 * Pass a port to insist on it, for debugging. */
export async function localServer(port?: string) {
  const free = () => new Promise<number>((resolve, reject) => {
    const probe = createServer().once('error', reject).listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
  return { host: '127.0.0.1', port: port ? Number(port) : await free(), strictPort: !!port, hmr: false } satisfies ServerOptions;
}
