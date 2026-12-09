export async function connectAuditCdp(url, { Socket = WebSocket, openMs = 5000, requestMs = 15_000 } = {}) {
  const socket = new Socket(url);
  const pending = new Map();
  let sequence = 0;
  let terminalError;

  function fail(message) {
    if (terminalError) return;
    terminalError = Error(message);
    for (const finish of pending.values()) finish(terminalError);
  }

  socket.addEventListener('close', () => fail('CDP socket closed'));
  socket.addEventListener('error', () => fail('CDP socket error'));
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Inspector.targetCrashed') {
      fail('Chrome renderer crashed (Inspector.targetCrashed)');
      return;
    }
    const finish = pending.get(message.id);
    if (finish) finish(message.error ? Error(message.error.message) : null, message.result);
  });

  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(Error('CDP socket open timed out')), openMs);
      const open = () => finish();
      const stopped = () => finish(terminalError ?? Error('CDP socket failed to open'));
      function finish(error) {
        clearTimeout(timer);
        socket.removeEventListener('open', open);
        socket.removeEventListener('close', stopped);
        socket.removeEventListener('error', stopped);
        if (error) reject(error);
        else resolve();
      }
      socket.addEventListener('open', open);
      socket.addEventListener('close', stopped);
      socket.addEventListener('error', stopped);
    });
  } catch (error) {
    socket.close();
    throw error;
  }

  function send(method, params = {}, limit = requestMs) {
    if (terminalError) return Promise.reject(terminalError);
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => finish(Error('request timed out after ' + limit + ' ms')), limit);
      function finish(error, result) {
        clearTimeout(timer);
        pending.delete(id);
        if (error) reject(Error(method + ': ' + error.message, { cause: error }));
        else resolve(result);
      }
      pending.set(id, finish);
      try { socket.send(JSON.stringify({ id, method, params })); }
      catch (error) { finish(error); }
    });
  }

  return {
    send,
    close() {
      fail('CDP connection closed by auditor');
      socket.close();
    },
  };
}
