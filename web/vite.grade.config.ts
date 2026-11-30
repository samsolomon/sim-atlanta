/** `pnpm data:grade`: runs web/scripts/*.grade.ts under vitest (as vite.bake.config.ts does). */
import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';

export default defineConfig(env => mergeConfig(base(env), { test: { include: ['scripts/*.grade.ts'], testTimeout: 600_000 } }));
