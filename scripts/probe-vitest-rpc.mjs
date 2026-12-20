// Branch-only diagnostic for the Vitest 3.2.7 bundled birpc. Change only task-update deadlines.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../web/node_modules/vitest/dist/chunks/index.B521nVV-.js', import.meta.url);
const flag = 'const probeTimeout =';
let source = readFileSync(file, 'utf8');
if (source.includes(flag)) throw new Error('Vitest RPC probe already installed');

function replace(before, after) {
  if (source.split(before).length !== 2) throw new Error(`Unexpected birpc source: ${before}`);
  source = source.replace(before, after);
}

replace('const DEFAULT_TIMEOUT = 6e4;', `const DEFAULT_TIMEOUT = 6e4;
const probeTimeout = Number(process.env.VITEST_RPC_PROBE_MS) || DEFAULT_TIMEOUT;
let activeFile;
function probe(event, data) {
  process.stderr.write('[rpc-probe] ' + JSON.stringify({ event, pid: process.pid, at: Date.now(), ...data }) + '\\n');
}
let heartbeat = Date.now();
setInterval(() => {
  const now = Date.now();
  if (now - heartbeat > 1500) probe('loop-gap', { ms: now - heartbeat, activeFile });
  heartbeat = now;
}, 500).unref();`);
replace('const sendEvent = (...args) => {', `const sendEvent = (...args) => {
        if (method === "onCollected") {
          activeFile = args[0].map(file => file.name).join(", ");
          probe("collected", { activeFile });
        }`);
replace('const id = nanoid();', `const id = nanoid();
          const trace = method === "onTaskUpdate" ? { sent: Date.now(), worker: process.pid, activeFile } : undefined;
          const deadline = trace ? probeTimeout : timeout;`);
replace('if (timeout >= 0) {', 'if (deadline >= 0) {');
replace('const handleResult = options.onTimeoutError?.(method, args);', `if (trace) probe("timeout", { id, ...trace });
                const handleResult = options.onTimeoutError?.(method, args);`);
replace('}, timeout);', '}, deadline);');
replace('i: id, t: "q"', 'i: id, t: "q", trace');
replace('let result, error;', 'let result, error;\n      const received = Date.now();');
replace('post(serialize({ t: TYPE_RESPONSE, i: msg.i, r: result }), ...extra);', `const trace = msg.trace && { ...msg.trace, received, replied: Date.now() };
            if (trace && trace.replied - trace.sent > 1000) probe("slow-main", { id: msg.i, ...trace });
            post(serialize({ t: TYPE_RESPONSE, i: msg.i, r: result, trace }), ...extra);`);
replace('const promise = rpcPromiseMap.get(ack);', `const promise = rpcPromiseMap.get(ack);
      if (msg.trace && Date.now() - msg.trace.sent > 1000) {
        probe("slow-ack", { id: ack, ...msg.trace, pending: Boolean(promise) });
      }`);

writeFileSync(file, source);
