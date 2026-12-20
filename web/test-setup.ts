// Vitest's worker reports progress over messages with a fixed 60 s limit. Synchronous tests run one
// after another without letting the replies in, so a slow machine (CI) fails the run with
// "Timeout calling onTaskUpdate" although every test passed. Turn the event loop between tests;
// the longest tests also turn it between their own steps.
import { afterEach, beforeEach, vi, type MockInstance } from 'vitest';
import { turn } from './src/testing/turn';

// These development counters describe each board build and are repeated by
// tests that mount several rows. Filter them before Vitest forwards the console.
const boardBuildDiagnostics = new Set([
  'City far-board landmark boxes',
  'City far-board mesh',
  'City landmark batches',
  'City landmark far versions',
]);

let boardBuildInfo: MockInstance<typeof console.info>;
beforeEach(() => {
  const info = console.info.bind(console);
  boardBuildInfo = vi.spyOn(console, 'info').mockImplementation((message, ...args) => {
    if (!boardBuildDiagnostics.has(message)) info(message, ...args);
  });
});

afterEach(async () => {
  try {
    await turn();
  } finally {
    boardBuildInfo?.mockRestore();
  }
});
