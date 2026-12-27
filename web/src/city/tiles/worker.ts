import { decode, type Input } from './decode';

self.onmessage = async ({ data }: MessageEvent<Input>) => {
  try {
    const mesh = await decode(data);
    const transfer = Object.values(mesh).flatMap(v => typeof v === 'string' ? [] : [v.buffer]);
    self.postMessage(mesh, { transfer });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
