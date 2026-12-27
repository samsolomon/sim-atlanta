// The clock for scripts that need MARTA trains on screen. It dates them the way the tests do
// (web/src/testing/feed-days.ts): the first ordinary such weekday in the feed being shown. A moment
// without MARTA trains is an error, or a script would photograph or measure empty tracks (#1207).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const web = fileURLToPath(new URL('../web/', import.meta.url));

/** `read(name)` returns a parsed file of the data/ga folder the page itself will load. */
export async function feedClock(read) {
  const { runnerImport } = await import(createRequire(join(web, 'package.json')).resolve('vite'));
  const load = async path => (await runnerImport(join(web, path), { root: web, configFile: false, logLevel: 'error' })).module;
  const [{ atlanta, ordinaryDay }, { Schedule }, { inHolidayWindow }] =
    [await load('src/testing/feed-days.ts'), await load('src/sched/engine.ts'), await load('src/city/holiday-lights.ts')];
  const [routes, timetable, vehicles] = await Promise.all(['routes.json', 'timetable.json', 'vehicle-types.json'].map(read));
  const schedule = new Schedule(routes, timetable, vehicles);
  const { services } = timetable.timetables.find(t => t.feed === 'marta');
  const trains = when => schedule.trainsAt(new Date(when)).filter(t => t.routeId.startsWith('marta:')).length;
  /** Throws unless MARTA trains run at `when`; returns it. */
  const need = (when, what) => {
    if (!trains(when)) throw new Error(`${what}: no MARTA trains run at ${when} in the staged feed. Use a date it covers (scripts/feed-clock.mjs).`);
    return when;
  };
  /** `clock` ("14:00", Atlanta) on the feed's first ordinary weekday (0 = Monday); `plain` keeps
   * out of the weeks when Christmas decor is up. */
  const at = (clock, what, { weekday = 0, plain = false } = {}) =>
    need(atlanta(ordinaryDay(services, weekday, plain ? inHolidayWindow : undefined), clock).toISOString(), what);
  return { at, need, trains };
}
