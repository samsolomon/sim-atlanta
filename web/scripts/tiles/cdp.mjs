/** A single local test page in a disposable Chrome process. */
import { launchChrome } from '../../../scripts/chrome-cdp.mjs';
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function open() {
  const browser = await launchChrome('tile-look-', ['--headless=new', '--enable-precise-memory-info',
    '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']);
  let ws;
  try {
    ws = new WebSocket(browser.wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Chrome connection timeout')), 15000);
      ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      ws.addEventListener('error', () => { clearTimeout(timer); reject(Error('Chrome connection failed')); }, { once: true });
    });
    let id = 0;
    const pending = new Map(), logs = [];
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      pending.get(msg.id)?.(msg);
      if (msg.method === 'Runtime.consoleAPICalled') logs.push(msg.params.type+' '+msg.params.args.map(a=>a.value??a.description??'').join(' '));
      if (msg.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION '+msg.params.exceptionDetails.text+' '+(msg.params.exceptionDetails.exception?.description??''));
    });
    const send = (method, params = {}) => new Promise((resolve,reject) => {
      const n = ++id;
      const timer = setTimeout(() => { pending.delete(n); reject(Error(method+' timeout')); }, 30000);
      pending.set(n, msg => {
        clearTimeout(timer);
        pending.delete(n);
        if (msg.error) reject(Error(method+': '+msg.error.message));
        else resolve(msg.result);
      });
      ws.send(JSON.stringify({id:n,method,params}));
    });
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,timeout:25000});
      if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Runtime.enable');
    await send('Page.enable');
    return {send,evaluate,logs,async close(){
      // Closing this owned process by PID also closes its sole target on CDP failure.
      try { ws.close(); } finally { await browser.close(); }
    }};
  } catch (error) {
    try { ws?.close(); } finally { await browser.close(); }
    throw error;
  }
}
