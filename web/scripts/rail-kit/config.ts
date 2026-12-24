import { defineConfig } from 'vitest/config';
import { groundBakeCodePlugin } from '../../ground-bake-code';

// Run from web with --config scripts/rail-kit/config.ts (Vite or Vitest).
export default defineConfig({
  plugins: [groundBakeCodePlugin()],
  test: { include: ['scripts/rail-kit/**/*.test.ts'], minWorkers: 1, maxWorkers: 1 },
});
