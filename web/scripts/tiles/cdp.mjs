// Tile spike: a small CDP driver over scripts/chrome-cdp.mjs (own Chrome, port 0).
import { launchChrome } from '../../../scripts/chrome-cdp.mjs';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function open({ desktop = true, viewport = null, cpu = 1, flags = [] } = {}) {
  const browser = await launchChrome('spike-chrome-', ['--headless=new', '--enable-precise-memory-info', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', ...flags]);
  const ws = new WebSocket(browser.wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map(); const logs = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.consoleAPICalled') logs.push(msg.params.type + ' ' + msg.params.args.map(a => a.value ?? a.description ?? '').join(' '));
    if (msg.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description ?? ''));
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, m => m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expr, timeout = 600000) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, timeout });
    if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r.result.value;
  };
  await send('Runtime.enable'); await send('Page.enable');
  if (cpu > 1) await send('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (viewport) { await send('Emulation.setDeviceMetricsOverride', { ...viewport, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); }
  else if (desktop) await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
  return { send, evaluate, logs, ws, profile: browser.profile, async close() { try { ws.close(); } catch {} await browser.close(); } };
}
export const A16 = { width: 384, height: 692, deviceScaleFactor: 1 };
