import type { Plugin } from 'vite';

// Instrument only the two diagnostic builds. Keep the same source for clean and
// traced loads. A harness opts in before navigation with ?stripTrace=1.
export function stripTiming(): Plugin {
  return { name: 'strip-timing', enforce: 'pre', transform(code, id) {
    function after(anchor: string, event: string, args = '') {
      if (code.split(anchor).length !== 2) throw Error('Strip trace anchor changed: ' + anchor);
      code = code.replace(anchor, () => anchor + ' stripTimingEvent?.("' + event + '"' + (args && ', ' + args) + ');');
    }
    if (id.endsWith('/city/city.ts')) {
      after('lookAt(x, z, view) {', 'dispatch', 'x, z');
    } else if (id.endsWith('/city/square-mosaic.ts')) {
      after('this.loading.add(direction);', 'request', 'direction');
      after('release = r;', 'turn-grant', 'direction');
      after('mounted(added, reached ? p : undefined);', 'mounted', 'direction');
      after('this.loading.delete(direction); this.inflight.delete(load);', 'drain', 'direction');
    } else if (id.endsWith('/square-board/sections.ts')) {
      after('const own = { ms: 0 };', 'section', 'direction');
      code = code.replace('const own = { ms: 0 };', 'const own = { ms: 0, traceRow: direction };');
      after('if (id === \'r16\' && turn) {', 'turn-ask', 'id');
      after('if (options?.turn) {', 'turn-check', 'direction');
      after('const { terrainTransport, ...rest } = packet;', 'decoded', 'id');
      after('const workBefore = sliceStats.totalMs;', 'build-start', 'direction');
      after('for (const area of built.values()) area.commitTrees();', 'built', 'direction');
    } else if (id.endsWith('/city/east-far.ts')) {
      after('function request(row: string, now = performance.now()) {', 'far-request', 'row');
      after('entry.shown = on;', 'far-visible', 'row, on');
      after('held.set(row, { ...form, paint, shown: false });', 'far-published', 'row');
      after(code.includes('held.set(row,entry);') ? 'held.set(row,entry);' : 'held.set(row, { ...form, paint, lamps, railGround, shown: false });', 'far-published', 'row');
    } else if (id.endsWith('/core/slice.ts')) {
      after('const worked = sliceInput.workedMs;', 'slice', 'deadline-start, after-start, false, o.work?.traceRow ?? \'shared\'');
      after('if (r.done) { if (st) st.frames++;', 'slice', 'deadline-start, after-start, true, o.work?.traceRow ?? \'shared\'');
    } else if (id.endsWith('/tiles/admission.mjs')) {
      after('const reject=reason=>{', 'refusal', 'spec.id,reason');
      after('this.pending.add(token);', 'reserved', 'token.id');
      after('this.held.set(token.id,token);', 'ticket', 'token.id');
      after('this.held.delete(id);', 'release', 'id');
      after("cancel(token,reason='failed'){", 'cancel-attempt', 'token.id,reason,this.pending.has(token)');
    } else return;
    return "import { trace as stripTimingEvent } from '/src/city/tiles/trace';\n" + code;
  }};
}
