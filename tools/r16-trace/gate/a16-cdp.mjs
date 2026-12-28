import { randomUUID } from 'node:crypto';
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
  function send(method, params = {}, sessionId, timeout = 10_000) {
    if (socket.readyState !== WebSocket.OPEN) return Promise.reject(Error('CDP disconnected'));
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => finish(Error(`${method} timed out`)), timeout);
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
  async function listPages(timeout) {
    const response = await fetch(`${endpoint}/json/list`, { signal: AbortSignal.timeout(timeout) });
    if ([404, 405, 501].includes(response.status)) return [];
    if (!response.ok) throw Error(`Chrome /json/list returned HTTP ${response.status}`);
    return (await response.json()).filter(info => info.type === 'page')
      .map(info => ({ targetId: info.id, type: info.type, url: info.url }));
  }
  return { send, listen, listPages, reconnect: () => connectCdp(port), close: () => socket.close() };
}

export class TargetCleanupError extends Error {}

function mayClose(url, ownBlank, origin) {
  if (url === '' || url === ownBlank || url === 'about:blank') return true;
  const parsed = URL.parse(url);
  return parsed && ['http:', 'https:'].includes(parsed.protocol) &&
    (parsed.origin === origin || ['localhost', '127.0.0.1'].includes(parsed.hostname));
}

export async function withOwnedTarget(cdp, origin, operation, replaceConnection) {
  // The marker also identifies our tab if Chrome creates it but loses the reply.
  const ownBlank = `about:blank#device-gate-${randomUUID()}`;
  const ownedIds = new Set();
  const closingIds = new Set();
  let targetId;
  try {
    ({ targetId } = await cdp.send('Target.createTarget', { url: ownBlank }));
    ownedIds.add(targetId);
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Target.activateTarget', { targetId });
    return await operation(sessionId, targetId);
  } finally {
    let httpListError;
    async function listTargets(connection, timeout = 2000) {
      const [cdpList, httpList] = await Promise.allSettled([
        connection.send('Target.getTargets', {}, undefined, timeout),
        connection.listPages?.(timeout),
      ]);
      if (httpList.status === 'rejected') httpListError ??= httpList.reason;
      return { cdpList, httpList };
    }

    function ownedPages(targetInfos, httpPages) {
      const pages = [...targetInfos, ...httpPages].filter(info => info.type === 'page');
      for (const page of pages) {
        if (page.url === ownBlank) ownedIds.add(page.targetId);
      }
      return pages.filter(page => ownedIds.has(page.targetId));
    }

    async function closeOwned(connection) {
      const { cdpList, httpList } = await listTargets(connection);
      if (cdpList.status === 'rejected') throw cdpList.reason;
      const pages = ownedPages(cdpList.value.targetInfos, httpList.value ?? []);
      for (const id of new Set(pages.map(page => page.targetId))) {
        if (pages.some(page => page.targetId === id && !mayClose(page.url, ownBlank, origin))) continue;
        closingIds.add(id);
        const { success } = await connection.send('Target.closeTarget', { targetId: id }, undefined, 2000);
        if (!success) throw Error(`Chrome declined to close target ${id}`);
      }

      if (!closingIds.size) return [];
      const deadline = Date.now() + 2000;
      let lastCdpPages = [];
      let lastHttpPages = [];
      let lingering = [];
      while (Date.now() < deadline) {
        const { cdpList, httpList } = await listTargets(connection, Math.max(1, deadline - Date.now()));
        if (cdpList.status === 'rejected' && httpList.value === undefined && !lingering.length) {
          throw cdpList.reason;
        }
        // A missing response cannot clear target IDs from the previous poll.
        lastCdpPages = cdpList.value?.targetInfos ?? lastCdpPages;
        lastHttpPages = httpList.value ?? lastHttpPages;
        const remaining = ownedPages(lastCdpPages, lastHttpPages);
        lingering = remaining.filter(page => closingIds.has(page.targetId) ||
          mayClose(page.url, ownBlank, origin));
        if (!lingering.length || deadline - Date.now() <= 100) break;
        await sleep(100);
      }
      return [...new Set(lingering.map(page => page.targetId))];
    }

    let retry;
    try {
      let lingering;
      try {
        lingering = await closeOwned(cdp);
      } catch {
        // Recover from a disconnected socket, or a close racing a tab crash.
        retry = await cdp.reconnect?.();
      }
      if (lingering?.length !== 0) lingering = await closeOwned(retry ?? cdp);
      if (lingering.length) throw Error(`Targets still listed after retry: ${lingering.join(', ')}`);
      if (retry && replaceConnection) {
        replaceConnection(retry);
        retry = undefined;
      }
    } catch (error) {
      const listing = httpListError ? `; /json/list also failed: ${httpListError.message}` : '';
      throw new TargetCleanupError(`Could not close owned target ${targetId ?? ownBlank}: ${error.message}${listing}`, { cause: error });
    } finally {
      retry?.close();
    }
    if (httpListError) {
      throw new TargetCleanupError(`Could not check /json/list for owned target ${targetId ?? ownBlank}: ${httpListError.message}`,
        { cause: httpListError });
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
