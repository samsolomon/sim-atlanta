import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { classify, cliffRecord, metrics, parseMemAvailable, parseProcessMemory, recommendation, runStep, stepValues, watchPressure } from './a16-memory.mjs';
import { committedFrame, rendererForFrame, rendererTrace, TargetCleanupError, withOwnedTarget } from './device-gate/a16-cdp.mjs';

test('validate independent MiB and pixel-ratio staircases', () => {
  assert.deepEqual(stepValues('0,32,256', 'geometry'), [0, 32, 256]);
  assert.deepEqual(stepValues('1,1.125,2', 'pixels'), [1, 1.125, 2]);
  assert.deepEqual(stepValues('0,64,768', 'heap'), [0, 64, 768]);
  for (const input of ['0,  ', '0,1.2', '0,32,32', '0,769']) {
    assert.throws(() => stepValues(input, 'texture'), /Invalid texture/);
  }
  assert.throws(() => stepValues('0,1,2', 'pixels'), /Invalid pixels/);
});

test('heap proof reads the size and endpoints of retained V8-managed arrays', () => {
  const stress = readFileSync(new URL('./device-gate/a16-stress.js', import.meta.url), 'utf8');
  const window = { __a16StressRequest: { axis: 'heap', step: 5 } };
  runInNewContext(stress, { window });
  const proof = window.__a16StressProof;
  assert.equal(proof.bytes, 5 * 1024 * 1024);
  assert.equal(proof.verifiedChunks, 2);
  assert.equal(proof.error, null);
  assert.equal(classify({ ...observed('heap', 5, { heapMB: 320 }), stress: proof }), 'pass');
  window.__a16StressResources.pop();
  assert.equal(proof.bytes, 4 * 1024 * 1024);
  assert.equal(classify({ ...observed('heap', 5, { heapMB: 320 }), stress: proof }), 'inconclusive');
});

test('low MemAvailable stops at the first crossing and records attributable PSS', async () => {
  let notify;
  const pressure = watchPressure({ listen(callback) {
    notify = callback;
    return () => { notify = null; };
  } }, 'owned-session', 'owned-target');
  const sample = { availableKiB: 60 * 1024, gpu: { pssKiB: 700_000 }, renderer: { pssKiB: 300_000 } };
  pressure.observe(sample);
  assert.equal(pressure.cliff, null);
  pressure.observe({ ...sample, availableKiB: 60 * 1024 - 1 });
  await pressure.stopped;
  const record = cliffRecord({ axis: 'geometry', repeat: 2, step: 512, cliff: pressure.cliff });
  assert.equal(record.availableKiB, 60 * 1024 - 1);
  assert.equal(record.gpuPssKiB, 700_000);
  assert.equal(record.rendererPssKiB, 300_000);
  assert.equal(record.reason, 'low-memory');
  assert.equal(classify({ cliff: pressure.cliff }), 'cliff');
  pressure.close();
  assert.equal(notify, null);
});

test('only the owned target crash is a cliff, even without renderer telemetry', async () => {
  let notify;
  const pressure = watchPressure({ listen(callback) { notify = callback; return () => {}; } }, 'owned-session', 'owned-target');
  notify({ method: 'Inspector.targetCrashed', sessionId: 'other' });
  notify({ method: 'Target.targetDestroyed', params: { targetId: 'other' } });
  assert.equal(pressure.cliff, null);
  notify({ method: 'Inspector.targetCrashed', sessionId: 'owned-session' });
  await pressure.stopped;
  const record = cliffRecord({ axis: 'heap', repeat: 1, step: 640, cliff: pressure.cliff });
  assert.equal(record.reason, 'tab-killed');
  assert.equal(record.rendererPssKiB, null);
  assert.equal(classify({ cliff: pressure.cliff }), 'cliff');
});

test('an owned tab crash during failed-navigation cleanup still produces the cliff', async () => {
  const listeners = new Set();
  const cdp = {
    listen(callback) { listeners.add(callback); return () => listeners.delete(callback); },
    async send(method) {
      if (method === 'Target.createTarget') return { targetId: 'owned' };
      if (method === 'Target.getTargets') return { targetInfos: [] };
      if (method === 'Target.attachToTarget') return { sessionId: 'owned-session' };
      if (method === 'SystemInfo.getProcessInfo') return { processInfo: [] };
      if (method === 'Page.navigate' || method === 'Tracing.start') throw Error('unavailable');
    },
  };
  const adb = async () => {
    await new Promise(done => setTimeout(done, 250));
    for (const listener of listeners) listener({ method: 'Inspector.targetCrashed', sessionId: 'owned-session' });
    return { stdout: 'MemAvailable: 70000 kB' };
  };
  const record = await runStep(cdp, {}, new URL('http://localhost'), adb, 1000, new AbortController().signal);
  assert.equal(record.cliff.reason, 'tab-killed');
  assert.equal(record.cliff.sample.availableKiB, 70000);
  assert.equal(listeners.size, 0);
});

test('read Android measurements and map the traced root-frame renderer', () => {
  assert.equal(parseMemAvailable('MemTotal: 3532892 kB\nMemAvailable: 117120 kB\n'), 117120);
  assert.equal(parseMemAvailable('Permission denied'), null);
  assert.deepEqual(parseProcessMemory(' TOTAL PSS: 1,504,643  TOTAL RSS: 152090  TOTAL SWAP PSS: 89291'),
    { pssKiB: 1504643, rssKiB: 152090, swapPssKiB: 89291 });
  assert.deepEqual(parseProcessMemory('No process found'), { pssKiB: null, rssKiB: null, swapPssKiB: null });
  const events = [
    { name: 'TracingStartedInBrowser', args: { data: { frames: [{ frame: 'other', processId: 77 }] } } },
    { name: 'FrameCommittedInBrowser', args: { data: { frame: 'root', processPseudoId: 1, url: 'http://localhost' } } },
    { name: 'ProcessReadyInBrowser', args: { data: { processPseudoId: 1, processId: 42 } } },
  ];
  assert.equal(rendererForFrame(events, 'root', 'http://localhost'), 42);
  assert.equal(rendererForFrame(events, 'root', 'about:blank'), null);
  assert.equal(rendererForFrame(events, 'missing'), null);
});

test('renderer attribution waits for the matching navigation loader', async () => {
  const committed = { id: 'root', loaderId: 'test', url: 'http://localhost' };
  const frames = [{ id: 'root', loaderId: 'blank', url: 'about:blank' }, committed];
  const cdp = { async send() { return { frameTree: { frame: frames.shift() } }; } };
  assert.equal(await committedFrame(cdp, 'session', { frameId: 'root', loaderId: 'test' }), committed);
});

test('page-session tracing associates a process-ready event with the committed renderer', async () => {
  let listener;
  const cdp = {
    listen(callback) {
      listener = callback;
      return () => { listener = null; };
    },
    async send(method, _params, sessionId) {
      assert.equal(sessionId, 'page-session');
      if (method !== 'Tracing.end') return;
      listener({ method: 'Tracing.dataCollected', sessionId, params: { value: [
        { name: 'FrameCommittedInBrowser', args: { data: { frame: 'root', url: 'http://localhost' } } },
        { name: 'ProcessReadyInBrowser', args: { data: { frame: 'root', processId: 123 } } },
      ] } });
      listener({ method: 'Tracing.tracingComplete', sessionId });
    },
  };
  const finish = await rendererTrace(cdp, 'page-session');
  assert.equal(await finish('root', 'http://localhost'), 123);
  assert.equal(listener, null);
});

const base = {
  fps10s: 30, sampleMs: 10_000, readyMs: 1000, worstPostReadyMs: 1000, areas: 12, geometryMB: 140,
  textureMB: 104, pixelRatio: 1, drawingBuffer: [384, 692], pixels: 384 * 692,
};
const observed = (axis, step, result = {}) => ({
  axis, step, stress: { axis, step, bytes: axis === 'pixels' ? 0 : step * 1024 * 1024 },
  metrics: { ...base, ...result },
});

test('separate startup gaps and use strict post-ready and FPS criteria', () => {
  const result = { summary: base, fps10s: { fps: 30 } };
  const report = metrics({ result, gaps: [[500, 2000], [1000, 314]] });
  assert.equal(report.worstStartupMs, 2000);
  assert.equal(report.worstPostReadyMs, 314);
  assert.equal(classify(observed('geometry', 32, { fps10s: 15 }), base), 'pass');
  assert.equal(classify(observed('geometry', 32, { fps10s: 14.9 }), base), 'cliff');
  assert.equal(classify(observed('geometry', 0, { worstPostReadyMs: 1133 })), 'baseline-unstable');
  assert.equal(classify(observed('geometry', 0, { settled: false })), 'inconclusive');
  assert.equal(classify(observed('pixels', 1, { worstPostReadyMs: 1133 })), 'baseline-unstable');
  assert.equal(classify(observed('texture', 32, { worstPostReadyMs: 2001 }), base), 'cliff');
  assert.equal(classify(observed('texture', 32, { worstPostReadyMs: 1900 }), base), 'pass');
  assert.equal(classify(observed('texture', 32, { worstPostReadyMs: 900 }), { ...base, worstPostReadyMs: 400 }), 'pass');
  assert.equal(classify(observed('texture', 32, { worstPostReadyMs: 2001 }), base, 2500), 'pass');
  assert.equal(classify(observed('pixels', 2, { pixelRatio: 2, drawingBuffer: [780, 1384], pixels: 780 * 1384 }), base),
    'inconclusive');
  assert.equal(classify({ ...observed('texture', 32), stress: { bytes: 0 } }, base), 'inconclusive');
});

test('recommend a common measured step below the earliest cliff', () => {
  const runs = [[0, 32, 64, 96], [0, 32, 64], [0, 32, 64, 96]].map(trial =>
    trial.map((step, i) => ({ ...observed('geometry', step), status: i === trial.length - 1 ? 'cliff' : 'pass' })));
  assert.deepEqual(recommendation('geometry', runs), {
    cliffs: [96, 64, 96], status: 'measured-bound', safeStep: 32, ceiling: 172, unit: 'MiB',
  });
  assert.equal(recommendation('geometry', [[runs[0][0]]]).status, 'cliff-not-observed');
  assert.equal(recommendation('geometry', [[{ status: 'inconclusive', step: 0 }]]).status, 'inconclusive');
  const pixels = [1, 1.5, 1.75, 2].map(step => ({
    ...observed('pixels', step, { pixels: Math.round(base.pixels * step * step) }),
    status: step === 2 ? 'cliff' : 'pass',
  }));
  assert.equal(recommendation('pixels', [pixels]).safeStep, 1.75);
  const heap = [0, 64, 128].map(step => ({
    ...observed('heap', step, { heapMB: 240, v8HeapMiB: 320 + step }),
    status: step === 128 ? 'cliff' : 'pass',
  }));
  assert.equal(recommendation('heap', [heap]).ceiling, 384);
  delete heap[1].metrics.v8HeapMiB;
  assert.equal(recommendation('heap', [heap]).status, 'heap-measurement-unavailable');
});

test('close only the target created by this run, even after a failed navigation', async () => {
  const targets = new Set(['unrelated']);
  const cdp = { async send(method, params) {
    if (method === 'Target.createTarget') {
      targets.add('owned');
      return { targetId: 'owned' };
    }
    if (method === 'Target.getTargets') return { targetInfos: [...targets].map(targetId =>
      ({ targetId, type: 'page', url: 'about:blank' })) };
    assert.equal(params.targetId, 'owned');
    if (method === 'Target.attachToTarget') return { sessionId: 'session' };
    if (method === 'Target.closeTarget') return { success: targets.delete(params.targetId) };
  } };
  await assert.rejects(withOwnedTarget(cdp, 'http://localhost', async session => {
    assert.equal(session, 'session');
    throw Error('navigation failed');
  }), /navigation failed/);
  assert.deepEqual([...targets], ['unrelated']);
});

test('a target cleanup failure stops the sweep if the owned target still exists', async () => {
  const cdp = { async send(method) {
    if (method === 'Target.createTarget') return { targetId: 'owned' };
    if (method === 'Target.attachToTarget') return { sessionId: 'session' };
    if (method === 'Target.getTargets') return { targetInfos: [{ targetId: 'owned', type: 'page', url: 'about:blank' }] };
    if (method === 'Target.closeTarget') throw Error('busy');
  } };
  await assert.rejects(withOwnedTarget(cdp, 'http://localhost', async () => 'result'), TargetCleanupError);
});

test('a lost create reply can only be recovered by the unique blank marker', async () => {
  const closed = [];
  let marker;
  const cdp = { async send(method, params) {
    if (method === 'Target.createTarget') {
      marker = params.url;
      throw Error('Target.createTarget timed out');
    }
    if (method === 'Target.getTargets') return { targetInfos: [
      { targetId: 'foreign', type: 'page', url: 'about:blank' },
      ...(!closed.length ? [{ targetId: 'created', type: 'page', url: marker }] : []),
    ] };
    if (method === 'Target.closeTarget') {
      closed.push(params.targetId);
      return { success: true };
    }
    assert.fail(`Unexpected CDP method ${method}`);
  } };
  await assert.rejects(withOwnedTarget(cdp, 'http://localhost', () => assert.fail('no session')), /timed out/);
  assert.deepEqual(closed, ['created']);
});
