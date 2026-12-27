import { defineConfig } from 'vite';
import base from '../../vite.config';
import { stripTiming } from './timing';

// Local integration artifact only. Until City owns this entry, the harness
// imports it explicitly and supplies the pinned pair and renderer adapters.
export default defineConfig(env => {
  const config = base(env);
  const rollup = config.build!.rollupOptions!;
  return {
    ...config,
    define: { ...config.define, __CITY_STRIP__: true },
    plugins: [...config.plugins!, stripTiming()],
    build: { ...config.build, rollupOptions: {
      ...rollup, preserveEntrySignatures: 'strict' as const,
      input: { ...rollup.input as Record<string,string>, strip: 'src/city/tiles/runtime.ts' },
    }},
  };
});
