// Run from the repository root against a private candidate and packaged v1 tree.
// The harness exercises native fetch, PNG decode, the module Worker and GL
// geometry disposal. City supplies its own materials in the integration step.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { open, sleep } from './cdp.mjs';

const [candidate, staged, pinFile] = process.argv.slice(2);
const files = readdirSync(resolve(candidate, 'assets')).filter(name => /^strip-[\w-]+\.js$/.test(name));
assert.equal(files.length, 1, 'Use a fresh candidate directory');
const pin = JSON.parse(readFileSync(pinFile, 'utf8'));
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/') return res.writeHead(200, {'Content-Type':'text/html'}).end('<!doctype html>');
  const root = resolve(path.startsWith('/strip/v1/') ? staged :
    path.startsWith('/three.') ? 'web/node_modules/three/build' : candidate);
  const file = resolve(root, '.' + path);
  if (!file.startsWith(root + '/')) return res.writeHead(403).end();
  try {
    const data = readFileSync(file);
    res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream',
      'Content-Length':data.length, 'Cache-Control':'no-store' }).end(data);
  } catch { res.writeHead(404).end(); }
});

async function run(tier) {
  const browser = await open();
  try {
    const { send, evaluate } = browser;
    await send('Page.navigate', { url:'http://127.0.0.1:' + server.address().port + '/?stripTrace=1' });
    for (let i = 0; i < 100; i++) {
      if (await evaluate("location.protocol === 'http:' && document.readyState === 'complete'")) break;
      await sleep(50);
    }
    const state = await evaluate(`(async () => {
      const T = await import('/three.module.js');
      const { StripRuntime } = await import('/assets/${files[0]}');
      const root = new T.Scene(), renderer = new T.WebGLRenderer();
      const camera = new T.PerspectiveCamera(60,1,.1,20000);
      renderer.setSize(100,100);
      camera.position.set(1000,7000,-9000);
      camera.lookAt(1000,0,-9000);
      const masses = new T.MeshBasicMaterial({vertexColors:true}), land = new T.MeshBasicMaterial();
      window.runtime = new StripRuntime(${JSON.stringify(pin)}, {
        root, masses,
        paint() { return { material:land, release() {} }; },
        async upload(group) { renderer.render(group,camera); }
      }, '${tier}');
      window.summary = () => ({
        groups: root.children.map(g => g.children.length),
        visible: root.children[0]?.children.filter(mesh => mesh.visible).length ?? 0,
        cost: runtime.selection.total(), geometries: renderer.info.memory.geometries
      });
      await runtime.base();
      return summary();
    })()`);
    assert.equal(state.visible, 36);
    for (const [x,z,far,n] of [[1000,-9300,false,1],[600,-9700,false,4],[1000,-9300,true,36]]) {
      const view = await evaluate(`runtime.select(${x},${z},${far}).then(summary)`);
      assert.equal(view.visible, 36-n);
      assert.equal(view.groups.length, 2);
      assert.ok(view.groups[1] >= n);
      assert.ok(view.geometries > 0);
      console.log(tier, n, view);
    }
    const ids = ['6/0/0','5/1/1',...Array.from({length:11}, (_,i) => 'east-s'+(i+1))];
    for (const id of ids) {
      const count = await evaluate(`runtime.layer('${id}').then(parts => parts.length)`);
      assert.ok(count > 0);
      await evaluate(`runtime.selection.release('layer/${id}')`);
    }
    for (const group of ['board','east','south']) {
      const count = await evaluate(`(async () => {
        const data = await fetch('/data/scene/placeholder/${group}.bin.gz');
        const raw = await new Response(data.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        return Object.keys(await runtime.styles('${group}', raw)).length;
      })()`);
      assert.ok(count > 0);
    }
    assert.deepEqual(await evaluate('runtime.dispose(); summary()'),
      { groups:[], visible:0, cost:{bytes:0,triangles:0,draws:0}, geometries:0 });
    assert.ok(await evaluate("stripTrace.some(e=>e[1]==='ticket')"));
    assert.deepEqual(browser.logs.filter(line => line.startsWith('EXCEPTION')), []);
  } finally { await browser.close(); }
}

server.listen(0, '127.0.0.1');
await once(server, 'listening');
try { for (const tier of ['low','high']) await run(tier); }
finally { server.close(); }
