/** A DevTools connection whose commands always settle: with an answer, an
 * error, a timeout, or the loss of the connection.
 * @param {WebSocket} ws
 * @param {(message: any) => void} [onEvent]
 * @param {number} [timeout] ms allowed for opening and for each command
 */
export async function connect(ws, onEvent, timeout = 30000) {
  const pending = new Map();
  let lost, n = 0;
  const lose = reason => {
    lost ??= Error(reason);
    for (const { no } of [...pending.values()]) no(lost);
  };
  /** Runs `start` under a timer, and keeps it where `lose` can reach it. */
  const settle = (id, name, start) => new Promise((ok, no) => {
    if (lost) return no(lost);
    const timer = setTimeout(() => done(no)(Error(`${name} took over ${timeout} ms`)), timeout);
    const done = f => v => { clearTimeout(timer); pending.delete(id); f(v); };
    pending.set(id, { ok: done(ok), no: done(no) });
    try { start(); } catch (e) { pending.get(id)?.no(e); }
  });
  ws.addEventListener('close', () => lose('Chrome closed the DevTools connection'));
  ws.addEventListener('error', () => lose('The DevTools connection failed'));
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data), wait = pending.get(m.id);
    if (!wait) onEvent?.(m);
    else if (m.error) wait.no(Error(m.error.message));
    else wait.ok(m.result);
  });
  await settle(0, 'Opening DevTools', () => ws.addEventListener('open', () => pending.get(0)?.ok(), { once: true }));
  return {
    send(method, params = {}, sessionId) {
      const id = ++n;
      return settle(id, method, () => ws.send(JSON.stringify({ id, method, params, sessionId })));
    },
    /** Why the connection ended, once it has. */
    get lost() { return lost; },
    close: () => ws.close(),
  };
}
