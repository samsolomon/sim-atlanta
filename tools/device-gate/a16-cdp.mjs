import { setTimeout as sleep } from 'node:timers/promises';

export async function connectCdp(port) {
  const endpoint = `http://127.0.0.1:${port}`;
  const version = await (await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(5000) })).json();
  const url = new URL(version.webSocketDebuggerUrl ?? `ws://127.0.0.1:${port}/devtools/browser`);
  url.host = `127.0.0.1:${port}`;
  const socket = new WebSocket(url);
  let sequence = 0;
  const pending = new Map();
  const listeners = new Set();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const callback = pending.get(message.id);
    if (callback) {
      callback(message.error && Error(message.error.message), message.result);
    } else {
      for (const listener of listeners) listener(message);
    }
  });
  socket.addEventListener('close', () => {
    for (const callback of pending.values()) callback(Error('CDP disconnected'));
  });
  try {
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(Error('Could not open the Chrome browser CDP socket')), { once: true });
      AbortSignal.timeout(5000).addEventListener('abort', () => reject(Error('CDP socket connection timed out')), { once: true });
    });
  } catch (error) {
    socket.close();
    throw error;
  }
  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => finish(Error(`${method} timed out`)), 10_000);
      function finish(error, result) {
        clearTimeout(timer);
        pending.delete(id);
        if (error) reject(error);
        else resolve(result);
      }
      pending.set(id, finish);
      try { socket.send(JSON.stringify({ id, method, params, sessionId })); }
      catch (error) { finish(error); }
    });
  }
  function listen(callback) {
    listeners.add(callback);
    return () => listeners.delete(callback);
  }
  return { send, listen, close: () => socket.close() };
}

export class TargetCleanupError extends Error {}

export async function withOwnedTarget(cdp, operation) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  try {
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Target.activateTarget', { targetId });
    return await operation(sessionId, targetId);
  } finally {
    try {
      await cdp.send('Target.closeTarget', { targetId });
    } catch (error) {
      // A crashed tab may already be gone. Stop the sweep if we're unsure
      // about ownership cleanup so a surviving test tab cannot affect it.
      const found = await cdp.send('Target.getTargets').then(result =>
        result.targetInfos.some(target => target.targetId === targetId), () => true);
      if (found) throw new TargetCleanupError(`Could not close owned target ${targetId}: ${error.message}`);
    }
  }
}

export async function committedFrame(cdp, sessionId, navigation) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const { frameTree: { frame } } = await cdp.send('Page.getFrameTree', {}, sessionId);
    if (frame.id === navigation.frameId && frame.loaderId === navigation.loaderId &&
        frame.url !== 'about:blank') return frame;
    await sleep(100);
  }
  throw Error('Chrome did not commit the test navigation before renderer attribution');
}

export function rendererForFrame(events, frameId, committedUrl) {
  const frames = new Map();
  const processes = new Map();
  const readyFrames = new Map();
  for (const { name, args } of events) {
    const data = args?.data;
    if (name === 'TracingStartedInBrowser') {
      for (const frame of data?.frames ?? []) frames.set(frame.frame, frame);
    } else if (name === 'FrameCommittedInBrowser' && data?.frame) {
      frames.set(data.frame, data);
      readyFrames.delete(data.frame);
    } else if (name === 'ProcessReadyInBrowser' && data?.processId) {
      if (data.processPseudoId) processes.set(data.processPseudoId, data.processId);
      if (data.frame) readyFrames.set(data.frame, data.processId);
    }
  }
  const frame = frames.get(frameId);
  if (committedUrl && frame?.url !== committedUrl) return null;
  const pid = Number(frame?.processId) || Number(readyFrames.get(frameId)) ||
    Number(processes.get(frame?.processPseudoId));
  return Number.isSafeInteger(pid) && pid > 0 ? pid : null;
}

export async function rendererTrace(cdp, sessionId) {
  const events = [];
  let complete;
  const completed = new Promise(resolve => { complete = resolve; });
  const stop = cdp.listen(message => {
    if (message.sessionId !== sessionId) return;
    if (message.method === 'Tracing.dataCollected') events.push(...message.params.value);
    if (message.method === 'Tracing.tracingComplete') complete();
  });
  try {
    await cdp.send('Tracing.start', {
      categories: 'disabled-by-default-devtools.timeline,devtools.timeline', transferMode: 'ReportEvents',
    }, sessionId);
  } catch (error) {
    stop();
    throw error;
  }
  return async (frameId, committedUrl) => {
    try {
      await cdp.send('Tracing.end', {}, sessionId);
      await Promise.race([completed, sleep(5000, undefined, { ref: false }).then(() => {
        throw Error('Chrome renderer trace did not complete');
      })]);
      return rendererForFrame(events, frameId, committedUrl);
    } finally {
      stop();
    }
  };
}
