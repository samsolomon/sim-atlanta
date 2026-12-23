#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFile, appendFile, readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs, promisify } from 'node:util';
import { collector } from './device-gate.mjs';
import { committedFrame, connectCdp, rendererTrace, TargetCleanupError, withOwnedTarget } from './device-gate/a16-cdp.mjs';

const execute = promisify(execFile);
const MiB = 1024 * 1024;
const axes = ['geometry', 'texture', 'pixels', 'heap'];
const MIN_AVAILABLE_KIB = 60 * 1024;

export function parseMemAvailable(text) {
  const match = text.match(/^MemAvailable:\s+(\d+)\s+kB\b/m);
  return match ? Number(match[1]) : null;
}

export function parseProcessMemory(text) {
  const field = name => {
    const match = text.match(new RegExp(`\\bTOTAL ${name}:\\s+([0-9,]+)`));
    return match ? Number(match[1].replaceAll(',', '')) : null;
  };
  return { pssKiB: field('PSS'), rssKiB: field('RSS'), swapPssKiB: field('SWAP PSS') };
}

export function stepValues(text, axis) {
  const values = text.split(',').map(value => value.trim() ? Number(value) : NaN);
  const start = axis === 'pixels' ? 1 : 0;
  const max = axis === 'pixels' ? 2 : 768;
  if (values[0] !== start || values.some((value, i) => !Number.isFinite(value) || value > max ||
    (axis !== 'pixels' && !Number.isInteger(value)) || (i > 0 && value <= values[i - 1]))) {
    throw Error(`Invalid ${axis} steps. Start at ${start}, increase each step, and stop at ${max} or lower.`);
  }
  return values;
}

export function metrics(data) {
  const result = data?.result;
  if (!result) return null;
  const readyMs = result.summary.readyMs;
  let worstPostReadyMs = 0;
  let worstStartupMs = 0;
  for (const [at, gap] of data.gaps) {
    if (at >= readyMs) worstPostReadyMs = Math.max(worstPostReadyMs, gap);
    else worstStartupMs = Math.max(worstStartupMs, gap);
  }
  const { geometryMB, textureMB, heapMB, pixelRatio, drawingBuffer, settled, areas } = result.summary;
  return {
    fps10s: result.fps10s?.fps, sampleMs: result.sampleMs, readyMs, worstPostReadyMs, worstStartupMs, geometryMB, textureMB,
    heapMB, pixelRatio, drawingBuffer, pixels: drawingBuffer?.[0] * drawingBuffer?.[1], settled, areas,
  };
}

export function classify(run, baseline, gapMs = 1000) {
  const { metrics: m, stress, axis, step } = run;
  if (run.cliff) return 'cliff';
  const ratio = axis === 'pixels' ? step : 1;
  if (!m || m.sampleMs !== 10_000 || !Number.isFinite(m.fps10s) || !Number.isFinite(m.readyMs) || !m.pixels ||
      m.pixelRatio !== ratio || !m.areas || !stress || stress.axis !== axis || stress.step !== step ||
      stress.error || stress.bytes !== (axis === 'pixels' ? 0 : step * MiB)) return 'inconclusive';
  if (axis === 'heap' && (stress.verifiedChunks !== Math.ceil(step / 4) || !Number.isFinite(m.heapMB))) {
    return 'inconclusive';
  }
  if (baseline && m.drawingBuffer.some((size, i) =>
    Math.abs(size / ratio - baseline.drawingBuffer[i]) > 2)) return 'inconclusive';
  if (!baseline && m.fps10s > 0) {
    if (m.settled === false) return 'inconclusive';
    return m.worstPostReadyMs > gapMs ? 'baseline-unstable' : 'pass';
  }
  if (baseline && (m.fps10s < baseline.fps10s / 2 ||
      m.worstPostReadyMs > Math.max(gapMs, 2 * baseline.worstPostReadyMs))) return 'cliff';
  if (m.settled === false || m.fps10s <= 0) return 'inconclusive';
  return 'pass';
}

export function recommendation(axis, repeats) {
  const cliffs = repeats.map(runs => runs.find(run => run.status === 'cliff')?.step ?? null);
  if (repeats.some(runs => runs[0]?.status === 'cliff')) return { cliffs, status: 'baseline-unavailable' };
  if (repeats.some(runs => !runs.length || runs.some(run => run.status === 'inconclusive'))) {
    return { cliffs, status: 'inconclusive' };
  }
  const commonPass = repeats[0].filter(run => repeats.every(runs =>
    runs.some(candidate => candidate.step === run.step && candidate.status === 'pass')));
  const firstCliff = Math.min(...cliffs.filter(step => step !== null));
  const baseline = axis === 'pixels' ? 1 : 0;
  if (!Number.isFinite(firstCliff)) return { cliffs, status: 'cliff-not-observed', highestCommonPass: commonPass.at(-1)?.step };
  // On the pixels axis pressure scales with area, not the DPR itself.
  const max = axis === 'pixels'
    ? Math.sqrt(1 + (firstCliff ** 2 - 1) * 0.8)
    : baseline + (firstCliff - baseline) * 0.8;
  const safe = commonPass.findLast(run => run.step < firstCliff && run.step <= max);
  if (!safe || safe.step === baseline) return { cliffs, status: 'baseline-only', highestCommonPass: safe?.step };
  const commonSafe = repeats.map(runs => runs.find(run => run.step === safe.step).metrics);
  if (axis === 'heap' && commonSafe.some(m => !Number.isFinite(m.v8HeapMiB))) {
    return { cliffs, status: 'heap-measurement-unavailable', safeStep: safe.step };
  }
  const ceiling = axis === 'pixels' ? Math.min(...commonSafe.map(m => m.pixels))
    : axis === 'heap' ? Math.min(...commonSafe.map(m => m.v8HeapMiB))
    : Math.min(...commonSafe.map(m => axis === 'geometry' ? m.geometryMB : m.textureMB)) + safe.step;
  return { cliffs, status: 'measured-bound', safeStep: safe.step, ceiling, unit: axis === 'pixels' ? 'pixels' : 'MiB' };
}

export function watchPressure(cdp, sessionId, targetId) {
  let sample = null;
  let resolve;
  const stopped = new Promise(done => { resolve = done; });
  const stop = reason => {
    if (!pressure.cliff) {
      pressure.cliff = { reason, at: new Date().toISOString(), sample };
      resolve();
    }
  };
  const close = cdp.listen(message => {
    if ((message.sessionId === sessionId && (message.method === 'Inspector.targetCrashed' ||
          (message.method === 'Inspector.detached' && message.params?.reason === 'target_closed'))) ||
        (['Target.targetDestroyed', 'Target.targetCrashed'].includes(message.method) && message.params?.targetId === targetId)) {
      stop('tab-killed');
    }
  });
  const pressure = { stopped, close, cliff: null, observe(next) {
    sample = next;
    if (Number.isFinite(sample.availableKiB) && sample.availableKiB < MIN_AVAILABLE_KIB) stop('low-memory');
    if (pressure.cliff?.sample === null) pressure.cliff.sample = sample;
  } };
  return pressure;
}

export const cliffRecord = ({ axis, repeat, step, cliff }) => ({
  type: 'cliff', axis, repeat, step, ...cliff,
  availableKiB: cliff.sample?.availableKiB ?? null,
  gpuPssKiB: cliff.sample?.gpu?.pssKiB ?? null,
  rendererPssKiB: cliff.sample?.renderer?.pssKiB ?? null,
});

async function setupAndroid(adb, port) {
  const { stdout } = await adb('devices');
  const devices = stdout.trim().split('\n').slice(1).map(line => line.trim()).filter(Boolean);
  if (devices.length !== 1 || !/\sdevice$/.test(devices[0])) throw Error('Connect exactly one authorized USB Android phone.');
  await adb('reverse', '--no-rebind', `tcp:${port}`, `tcp:${port}`);
  let forwardPort;
  try {
    const forwarded = await adb('forward', 'tcp:0', 'localabstract:chrome_devtools_remote');
    forwardPort = Number(forwarded.stdout.trim());
    if (!Number.isSafeInteger(forwardPort) || forwardPort < 1) throw Error('adb did not return a CDP forwarding port');
    return { port: forwardPort, async close() {
      try { await adb('forward', '--remove', `tcp:${forwardPort}`); }
      finally { await adb('reverse', '--remove', `tcp:${port}`); }
    } };
  } catch (error) {
    await adb('reverse', '--remove', `tcp:${port}`);
    throw error;
  }
}

async function androidSample(adb, cdp, rendererPid) {
  const sample = { at: new Date().toISOString(), rendererPid, errors: [] };
  async function read(operation, name) {
    try { return await operation(); }
    catch (error) { sample.errors.push(`${name}: ${error.message}`); return null; }
  }
  async function processMemory(pid) {
    if (!pid) return null;
    return parseProcessMemory((await adb('shell', 'dumpsys', 'meminfo', String(pid))).stdout);
  }
  const [available, processes, renderer] = await Promise.all([
    read(async () => parseMemAvailable((await adb('shell', 'cat', '/proc/meminfo')).stdout), 'meminfo'),
    read(() => cdp.send('SystemInfo.getProcessInfo'), 'process attribution'),
    read(() => processMemory(rendererPid), 'renderer memory'),
  ]);
  const gpuPid = processes?.processInfo.find(process => process.type.toLowerCase() === 'gpu')?.id ?? null;
  const gpu = await read(() => processMemory(gpuPid), 'GPU memory');
  return { ...sample, availableKiB: available, gpuPid, gpu, renderer };
}

export async function runStep(cdp, state, url, adb, timeout, signal) {
  let captured;
  try {
    return await withOwnedTarget(cdp, url.origin, async (sessionId, targetId) => {
      signal.throwIfAborted();
      const samples = [];
      const attributionErrors = [];
      let rendererPid = null;
      let rendererReady;
      let endTrace;
      let v8HeapMiB;
      const telemetry = new AbortController();
      const pressure = watchPressure(cdp, sessionId, targetId);
      const capture = stress => {
        captured = { stress, samples, attributionErrors, data: state.data, cliff: pressure.cliff, v8HeapMiB };
        return captured;
      };
      try {
        await cdp.send('Inspector.enable', {}, sessionId);
      } catch (error) {
        pressure.close();
        throw error;
      }
      if (adb) {
        try { endTrace = await rendererTrace(cdp, sessionId); }
        catch (error) { attributionErrors.push(error.message); }
      }
      let poll;
      try {
        const pendingNavigation = cdp.send('Page.navigate', { url: url.href }, sessionId);
        if (adb) poll = (async () => {
          while (!telemetry.signal.aborted) {
            const sample = await androidSample(adb, cdp, rendererPid);
            samples.push(sample);
            pressure.observe(sample);
            if (pressure.cliff) break;
            await sleep(3000, undefined, { signal: telemetry.signal }).catch(() => {});
          }
        })().catch(error => attributionErrors.push(`memory sampling: ${error.message}`));
        const navigation = await Promise.race([
          pendingNavigation, pressure.stopped,
        ]);
        if (pressure.cliff) return capture();
        if (navigation.errorText) throw Error(navigation.errorText);
        if (endTrace) {
          const finishTrace = endTrace;
          endTrace = null;
          rendererReady = (async () => {
            let frame;
            try { frame = await committedFrame(cdp, sessionId, navigation); }
            catch (error) { attributionErrors.push(error.message); }
            rendererPid = await finishTrace(frame?.id, frame?.url);
            if (!rendererPid) attributionErrors.push('No renderer PID matched the committed page');
          })().catch(error => attributionErrors.push(error.message));
        }
        const deadline = new AbortController();
        const timer = setTimeout(() => deadline.abort(), timeout);
        try {
          await Promise.race([state.completed, pressure.stopped, sleep(timeout + 1, undefined,
            { signal: AbortSignal.any([signal, deadline.signal]) })]).catch(() => {});
        } finally {
          clearTimeout(timer);
          deadline.abort();
        }
        if (pressure.cliff || signal.aborted) return capture();
        let stress;
        try {
          const proof = await Promise.race([cdp.send('Runtime.evaluate', {
            expression: 'window.__a16StressProof', returnByValue: true,
          }, sessionId), pressure.stopped]);
          stress = proof?.result.value;
        } catch (error) {
          attributionErrors.push(`allocation proof: ${error.message}`);
        }
        if (stress?.axis === 'heap' && !pressure.cliff) {
          try {
            const heap = await Promise.race([cdp.send('Runtime.getHeapUsage', {}, sessionId), pressure.stopped]);
            if (Number.isFinite(heap?.usedSize)) v8HeapMiB = heap.usedSize / MiB;
          } catch (error) {
            attributionErrors.push(`live V8 heap: ${error.message}`);
          }
        }
        return capture(stress);
      } catch (error) {
        // Navigation may reject just before the corresponding crash event.
        await Promise.race([pressure.stopped, sleep(200)]);
        if (pressure.cliff) return capture();
        return Object.assign(capture(), { error: error.message });
      } finally {
        telemetry.abort();
        if (endTrace) await endTrace(null).catch(() => {});
        await rendererReady;
        await poll;
        if (captured) captured.cliff = pressure.cliff;
        pressure.close();
      }
    });
  } catch (error) {
    if (error instanceof TargetCleanupError && captured?.cliff) {
      return { ...captured, terminal: true, cleanupError: error.message };
    }
    throw error;
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      dist: { type: 'string', default: 'web/dist' }, port: { type: 'string', default: '5306' },
      axes: { type: 'string', default: axes.join(',') },
      'steps-mib': { type: 'string', default: '0,32,64,96,128,160,192,224,256' },
      'pixel-ratios': { type: 'string', default: '1,1.125,1.25,1.375,1.5,1.625,1.75,1.875,2' },
      repeats: { type: 'string', default: '3' }, cooldown: { type: 'string', default: '10' },
      timeout: { type: 'string', default: '200' }, output: { type: 'string' },
      'gap-ms': { type: 'string', default: process.env.A16_GAP_MS ?? '1000' },
      'cdp-port': { type: 'string' }, help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log('Usage: node tools/a16-memory.mjs --output NEW.jsonl [--dist DIR] [--port PORT] [--axes geometry,texture,pixels,heap] [--steps-mib 0,64,…,768] [--pixel-ratios 1,1.125,…,2] [--repeats 3] [--cooldown 10] [--timeout 200] [--gap-ms 1000] [--cdp-port DESKTOP_PORT] URL');
    return;
  }
  const selected = values.axes.split(',');
  const port = Number(values.port);
  const repeats = Number(values.repeats);
  const timeout = Number(values.timeout) * 1000;
  const cooldown = Number(values.cooldown) * 1000;
  const gapMs = Number(values['gap-ms']);
  if (new Set(selected).size !== selected.length || selected.some(axis => !axes.includes(axis)) ||
      !Number.isInteger(port) || port < 0 || port > 65535 || !Number.isInteger(repeats) || repeats < 1 || repeats > 10 ||
      !Number.isFinite(timeout) || timeout < 1000 || timeout > 600_000 ||
      !Number.isFinite(cooldown) || cooldown < 0 || cooldown > 600_000 ||
      !Number.isFinite(gapMs) || gapMs <= 0 || !values.output || positionals.length !== 1) {
    throw Error('Invalid options. See --help.');
  }
  const steps = Object.fromEntries(selected.map(axis => [axis, stepValues(
    axis === 'pixels' ? values['pixel-ratios'] : values['steps-mib'], axis)]));
  const route = positionals[0];
  if (!route.startsWith('/') || route.startsWith('//')) throw Error('Pass a server-relative City URL.');
  await stat(resolve(values.dist, 'index.html'));
  const source = await readFile(new URL('./device-gate/a16-stress.js', import.meta.url), 'utf8');
  const adb = values['cdp-port'] ? null : (...args) => execute('adb', args, { timeout: 10_000 });
  let active;
  const server = await collector(values.dist, report => {
    if (active?.runId !== report.runId) return false;
    if (!active.data?.result) active.data = report;
    if (report.result) active.finish();
    return true;
  }, runId => active?.runId === runId
    ? `<script>window.__a16StressRequest=${JSON.stringify(active.request)};\n${source}</script>` : '');
  await writeFile(values.output, '', { flag: 'wx' });
  await new Promise((ready, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', ready);
  });
  const listenPort = server.address().port;
  const controller = new AbortController();
  const stop = signal => controller.abort(signal);
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  let android, cdp;
  async function emit(record) {
    const line = JSON.stringify(record);
    await appendFile(values.output, line + '\n');
    if (record.type === 'step') {
      const { samples, attributionErrors, data, ...summary } = record;
      console.log(JSON.stringify(summary));
    } else console.log(line);
  }
  try {
    android = adb ? await setupAndroid(adb, listenPort) : null;
    cdp = await connectCdp(android?.port ?? Number(values['cdp-port']));
    await cdp.send('Target.setDiscoverTargets', { discover: true });
    let attempted = 0;
    sweep: for (const axis of selected) {
      const trials = [];
      for (let repeat = 1; repeat <= repeats && !controller.signal.aborted; repeat++) {
        const runs = [];
        trials.push(runs);
        for (const step of steps[axis]) {
          if (attempted++ > 0) await sleep(cooldown, undefined, { signal: controller.signal }).catch(() => {});
          if (controller.signal.aborted) break;
          const url = new URL(route, `http://127.0.0.1:${listenPort}`);
          if (url.origin !== `http://127.0.0.1:${listenPort}`) throw Error('URL leaves the test server');
          url.searchParams.delete('motion');
          url.searchParams.delete('peak');
          url.searchParams.set('view', 'city');
          url.searchParams.set('q', 'low');
          url.searchParams.set('perf', 'silent');
          url.searchParams.set('pr', String(axis === 'pixels' ? step : 1));
          const runId = randomUUID();
          url.searchParams.set('device-run', runId);
          active = { runId, request: { axis, step } };
          active.completed = new Promise(done => { active.finish = done; });
          let capture;
          try { capture = await runStep(cdp, active, url, adb, timeout, controller.signal); }
          catch (error) {
            if (error instanceof TargetCleanupError) throw error;
            capture = { error: error.message, data: active.data };
          }
          finally { active = null; }
          const record = { type: 'step', axis, repeat, step, gapMs, url: url.href, ...capture, metrics: metrics(capture.data) };
          if (record.metrics && Number.isFinite(capture.v8HeapMiB)) record.metrics.v8HeapMiB = capture.v8HeapMiB;
          record.status = controller.signal.aborted ? 'interrupted' : classify(record, runs[0]?.metrics, gapMs);
          if (record.status === 'inconclusive') process.exitCode = 1;
          await emit(record);
          if (record.cliff) await emit(cliffRecord(record));
          if (record.terminal) {
            process.exitCode = 1;
            await emit({ type: 'axis', axis, status: 'target-cleanup-failed', error: record.cleanupError });
            break sweep;
          }
          runs.push(record);
          if (!['pass', 'baseline-unstable'].includes(record.status)) break;
        }
      }
      if (controller.signal.aborted) {
        await emit({ type: 'axis', axis, status: 'interrupted' });
        break;
      }
      const unstableBaselines = trials.flatMap((runs, i) => runs[0]?.status === 'baseline-unstable' ? [i + 1] : []);
      await emit({ type: 'axis', axis, unstableBaselines, ...recommendation(axis, trials) });
    }
    if (controller.signal.aborted) process.exitCode = controller.signal.reason === 'SIGTERM' ? 143 : 130;
  } finally {
    cdp?.close();
    try { await android?.close(); }
    finally {
      await new Promise(done => server.close(done));
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
