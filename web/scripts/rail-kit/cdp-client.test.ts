import { expect, it } from 'vitest';
import { connect } from './cdp-client.mjs';

class Socket extends EventTarget {
  sent: { id: number; method: string }[] = [];
  send(text: string) { this.sent.push(JSON.parse(text)); }
  close() { this.dispatchEvent(new Event('close')); }
  answer(message: object) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) })); }
}
const open = async (timeout?: number, onEvent?: (m: { method?: string }) => void) => {
  const ws = new Socket(), client = connect(ws as unknown as WebSocket, onEvent, timeout);
  ws.dispatchEvent(new Event('open'));
  return { ws, client: await client };
};

it('answers each command, and passes on events and errors', async () => {
  const events: (string | undefined)[] = [], { ws, client } = await open(1000, m => events.push(m.method));
  const a = client.send('A'), b = client.send('B');
  ws.answer({ method: 'Page.loaded' });
  ws.answer({ id: ws.sent[1].id, error: { message: 'no such page' } });
  ws.answer({ id: ws.sent[0].id, result: { data: 7 } });
  await expect(b).rejects.toThrow('no such page');
  expect(await a).toEqual({ data: 7 });
  expect(events).toEqual(['Page.loaded']);
});

it('fails a waiting screenshot, and every later command, when Chrome goes away', async () => {
  const { ws, client } = await open(60000), shot = client.send('Page.captureScreenshot');
  expect(client.lost).toBeUndefined();
  ws.close();
  expect(client.lost).toBeInstanceOf(Error);
  await expect(shot).rejects.toThrow('closed the DevTools connection');
  await expect(client.send('Page.enable')).rejects.toThrow('closed the DevTools connection');
});

it('gives up on a command, or an opening, that never answers', async () => {
  const { client } = await open(20);
  await expect(client.send('Page.captureScreenshot')).rejects.toThrow('Page.captureScreenshot took over 20 ms');
  await expect(connect(new Socket() as unknown as WebSocket, undefined, 20)).rejects.toThrow('Opening DevTools took over 20 ms');
});
