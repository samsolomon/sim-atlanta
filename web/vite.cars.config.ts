/** `pnpm data:cars`: measures parked cars' light bodies off the road models and writes src/city/parked-outlines.json. */
import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';

export default defineConfig(env => mergeConfig(base(env), { test: { include: ['scripts/cars/*.cars.ts'], testTimeout: 60_000 } }));
