import type { Plugin } from 'vite';
import { TURNBACK_COPY } from './src/city/tiles/turnback-copy';
import { LINDBERGH } from './src/sched/lindbergh-terminal';
import { TURNBACK_ID_MARKER } from './src/sched/turnback';

type Output = { fileName: string } & (
  | { type: 'chunk'; isDynamicEntry?: boolean; imports?: string[]; modules: Record<string, { renderedLength: number }>; code?: string }
  | { type: 'asset'; source: string | Uint8Array }
);

// Rollup can keep top-level work from otherwise unused modules. Vite can
// also emit a standalone worker asset before Rollup drops the caller.
// Downtown roofs share the parked-car kit. Its instanced drawer, named 'Parked cars' below, is the strip's alone.
const stripModule = /(?:^|\/)src\/city\/(?:tiles\/|strip-camera\.ts$|parked-near\.ts$)/;
const deckModule = /(?:^|\/)src\/(?:models\/landmarks\/(?:amli-atlantic-station|atlantic-facade|dillards)\.ts$|terrain\/atlantic-deck\.ts$)/;
// Include the host's strip-only probes and messages. Shared words such as
// "bridge" and "selection" are checked by module path, never as literals.
const deckNames = ['Atlantic parking surface', 'Atlantic parking frame', 'structuralBase', 'AMLI Atlantic Station (far)'];
const names = [
  '__ATLANTIC_DECK__',
  '__CITY_STRIP', 'StripCamera', 'StripOpening', 'StripRuntime', 'stripTest', 'stripTrace', 'strip-base',
  'acceptsStrip', 'stripDestination', 'strip:opening', 'strip:committed', '__studyCity', 'simulatedFix', 'study-train', 'readRim',
  'Inconsistent strip rim', 'Incomplete strip rim', 'Buckhead couldn', 'Invalid strip cost',
  'Unlisted strip layer', 'Disposed strip', 'Invalid strip target', '/strip/v1/', 'strip winter veils', 'Parked cars',
  'Buckhead candidate paint', 'Invalid tile mesh', 'Invalid upper mesh',
  TURNBACK_ID_MARKER, LINDBERGH.arrival.stop, LINDBERGH.departure!.stop, ...Object.values(TURNBACK_COPY),
];
const markers = new RegExp(names.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'));

export function stripLeaks(outputs: Output[], deckOn = false) {
  const leaks: string[] = [];
  // Models may still use the Buckhead landmarks. Follow static dependencies
  // from City, including shared chunks Rollup extracted for the lab.
  const chunks = new Map(outputs.flatMap(out => out.type === 'chunk' ? [[out.fileName, out] as const] : []));
  const city = new Set<string>();
  for (const [file, chunk] of chunks)
    if (Object.keys(chunk.modules).some(id => id.replaceAll('\\', '/').endsWith('/src/city/city.ts'))) city.add(file);
  for (const file of city) for (const dep of chunks.get(file)?.imports ?? []) city.add(dep);
  // East S1 is visible without the strip. Only its lazy entry may carry
  // the viaduct builder and packed mesh, never sections or a shared import.
  const eager = new Set(outputs.flatMap(out => out.type === 'chunk' ? out.imports ?? [] : []));
  for (const out of outputs) {
    if (out.type === 'chunk') {
      for (const [id, mod] of Object.entries(out.modules)) {
        const path = id.replaceAll('\\', '/');
        if (mod.renderedLength && city.has(out.fileName) &&
            /\/src\/models\/landmarks\/(?:armour-.*|lenox-square|phipps-plaza|mall-kit|buckhead-.*)\.ts$/.test(path))
          leaks.push(`${out.fileName} loads ${path.slice(path.lastIndexOf('src/'))} with City`);
        if (mod.renderedLength && /\/src\/terrain\/i85-viaduct\.(ts|json)$/.test(path) &&
            (!out.isDynamicEntry || eager.has(out.fileName)))
          leaks.push(`${out.fileName} eagerly renders ${path.slice(path.lastIndexOf('src/'))}`);
        if (mod.renderedLength && (stripModule.test(path) || (!deckOn && deckModule.test(path))))
          leaks.push(`${out.fileName} renders ${path.slice(path.lastIndexOf('src/'))} (${mod.renderedLength} chars)`);
      }
    }
    if (!/\.m?js$/.test(out.fileName)) continue;
    const js = out.type === 'chunk' ? out.code ?? '' :
      typeof out.source === 'string' ? out.source : new TextDecoder().decode(out.source);
    const marker = js.match(markers)?.[0] ?? (!deckOn && deckNames.find(name => js.includes(name)));
    if (marker) leaks.push(`${out.fileName} contains "${marker}" (${Buffer.byteLength(js)} bytes)`);
  }
  return leaks;
}

export function checkStripOff(deckOn: boolean): Plugin {
  const workers: Output[] = [];
  return {
    name: 'check-strip-off',
    apply: 'build',
    // Worker chunks become ordinary assets in the page bundle, losing their
    // module attribution. Capture it while the worker build still has it.
    config() {
      return { worker: { plugins: () => [{
        name: 'strip-worker-modules',
        generateBundle(_, bundle) {
          for (const out of Object.values(bundle)) if (out.type === 'chunk')
            workers.push({ type: 'chunk', fileName: out.fileName, modules: out.modules });
        },
      }] } };
    },
    configResolved(config) {
      if (config.define?.__CITY_STRIP__ !== false || config.define?.__ATLANTIC_DECK__ !== deckOn) throw Error('Expected the strip off and matching Atlantic deck flags');
    },
    writeBundle(_, bundle) {
      const start = performance.now();
      const outputs = Object.values(bundle);
      const leaks = stripLeaks([...outputs, ...workers], deckOn);
      if (deckOn && !outputs.some(out => out.type === 'chunk' &&
          out.code.includes('Atlantic parking surface') && out.code.includes('Atlantic parking frame')))
        this.error('Expected the Atlantic Station parking surface and frame in the City build');
      const ms = (performance.now() - start).toFixed(1);
      console.log(`[strip-off] ${outputs.length} outputs, ${leaks.length} leaks in ${ms} ms`);
      if (leaks.length) this.error(leaks.join('\n'));
    },
  };
}
