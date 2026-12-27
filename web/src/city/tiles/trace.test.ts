import { expect, it, vi } from 'vitest';

// A switch-off build (the vitest default flags) must not start the recorder, even with ?stripTrace=1.
it('stays off when the strip switch is off, whatever the URL asks', async () => {
  vi.stubGlobal('location', { search: '?stripTrace=1' });
  vi.stubGlobal('window', {});
  vi.resetModules();
  const { trace } = await import('./trace');
  expect(trace).toBeUndefined();
  expect((window as unknown as { stripTrace?: unknown }).stripTrace).toBeUndefined();
  vi.unstubAllGlobals();
});
