import assert from 'node:assert/strict';
import test from 'node:test';
import { connectAuditCdp } from '../scripts/ground-audit-cdp.mjs';

class MockSocket extends EventTarget {
  static instance;
  sent = [];
  constructor() {
    super();
    MockSocket.instance = this;
    queueMicrotask(() => this.dispatchEvent(new Event('open')));
  }
  close() { this.dispatchEvent(new Event('close')); }
  send(text) { this.sent.push(JSON.parse(text)); }
  event(message) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) })); }
}

test('CDP resolves the matching request and rejects pending calls immediately on renderer crash', async () => {
  const client = await connectAuditCdp('ws://test', { Socket: MockSocket });
  const socket = MockSocket.instance;
  const navigation = client.send('Page.navigate');
  socket.event({ id: socket.sent[0].id, result: { frameId: 'a' } });
  assert.deepEqual(await navigation, { frameId: 'a' });
  const a = client.send('Runtime.evaluate');
  const b = client.send('Page.getFrameTree');
  socket.event({ method: 'Inspector.targetCrashed' });
  await Promise.all([
    assert.rejects(a, /Runtime.evaluate: Chrome renderer crashed/),
    assert.rejects(b, /Page.getFrameTree: Chrome renderer crashed/),
  ]);
  await assert.rejects(client.send('Runtime.enable'), /Chrome renderer crashed/);
  client.close();
});

test('CDP rejects on socket closure and bounds request and open time', async () => {
  const client = await connectAuditCdp('ws://test', { Socket: MockSocket, requestMs: 10 });
  await assert.rejects(client.send('Runtime.evaluate'), /timed out after 10 ms/);
  const pending = client.send('Runtime.evaluate');
  MockSocket.instance.close();
  await assert.rejects(pending, /CDP socket closed/);
  class NeverOpens extends EventTarget { close() {} }
  await assert.rejects(connectAuditCdp('ws://test', { Socket: NeverOpens, openMs: 10 }), /socket open timed out/);
});
