// Studio dry run of the real gate path: tools/device-gate.mjs --mode manual, with a private
// throttled headless Chrome opening each URL it prints. Args: dist port output URL...
import { spawn } from 'node:child_process';
import { launchChrome } from '../../scripts/chrome-cdp.mjs';

const [dist, port, output, ...urls] = process.argv.slice(2);
const gate = spawn(process.execPath, ['tools/device-gate.mjs', '--mode', 'manual', '--dist', dist, '--port', port, '--output', output, ...urls], { stdio: ['ignore', 'inherit', 'pipe'] });
const browser = await launchChrome('mount-profile-chrome-', ['--headless=new', '--enable-precise-memory-info', '--ignore-gpu-blocklist']);
const socket = new WebSocket(browser.wsUrl);
await new Promise(r => socket.addEventListener('open', r, { once: true }));
let id = 0;
const send = (method, params) => socket.send(JSON.stringify({ id: ++id, method, params }));
send('Emulation.setDeviceMetricsOverride', { width: 384, height: 692, deviceScaleFactor: 1, mobile: true });
send('Emulation.setCPUThrottlingRate', { rate: 6 });
let buffer = '';
gate.stderr.on('data', chunk => {
  buffer += chunk;
  const lines = buffer.split('\n');
  buffer = lines.pop();
  for (const line of lines) {
    if (line.startsWith('http://')) send('Page.navigate', { url: line });
    else console.error(line);
  }
});
const code = await new Promise(r => gate.once('exit', r));
socket.close();
await browser.close();
process.exit(code ?? 1);
