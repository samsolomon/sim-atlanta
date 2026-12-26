// Study only (#1280): City's own config plus the in-memory tree patches. Run from web/ with --config.
import { createRequire } from 'node:module';
import { treeStudyPlugin } from './plugin.mjs';
const { mergeConfig } = await import(createRequire(new URL('../../web/package.json', import.meta.url)).resolve('vite'));
const base = (await import('../../web/vite.config.ts')).default;
export default env => mergeConfig(base(env), { plugins: [treeStudyPlugin()] });
