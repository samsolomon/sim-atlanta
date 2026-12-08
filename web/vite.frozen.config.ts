// Tile spike 0b: the spike config with no HMR and no file watching, so a long export session isn't
// reloaded by edits made meanwhile (edits reach it only after a restart).
import { defineConfig, mergeConfig, type UserConfig } from 'vite';
import spike from './vite.spike.config';
export default defineConfig(async env => {
  const base = typeof spike === 'function' ? await (spike as (e: typeof env) => UserConfig | Promise<UserConfig>)(env) : spike;
  return mergeConfig(base as UserConfig, { server: { hmr: false, watch: null } });
});
