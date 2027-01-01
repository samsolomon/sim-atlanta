type Event = [number, string, ...(string | number | boolean)[]];
declare global {
  interface Window { stripTrace?: Event[] }
}

// One timeline per diagnostic page, including handback between City instances.
// Keep only numeric timing data and allowlisted pathnames (no URL parameters).
function record() {
  const events: Event[] = [];
  window.stripTrace = events;
  const add = (t: number, name: string, ...values: (number | string | boolean)[]) => {
    if (events.length < 60000) events.push([t, name, ...values]);
  };
  const frame = (now: number) => {
    add(now, 'frame');
    if (events.length < 60000) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  for (const type of ['resource', 'longtask']) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    const observer = new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        if (type === 'longtask') add(e.startTime, type, e.duration);
        else {
          const path = new URL(e.name).pathname;
          if (/^\/(strip\/v1\/|data\/scene\/(square-board|placeholder|king-memorial|sweet-auburn|downtown)\/)/.test(path))
            add((e as PerformanceResourceTiming).responseEnd, 'resource-end', path, e.startTime, (e as PerformanceResourceTiming).transferSize);
        }
      }
      if (events.length >= 60000) observer.disconnect();
    });
    observer.observe({ type, buffered: true });
  }
  return (name: string, ...args: (number | string | boolean)[]) => add(performance.now(), name, ...args);
}

declare const __CITY_STRIP__: boolean;
// Gated by the strip constant so a switch-off build drops the recorder (and its ?stripTrace=1 hook).
export const trace = __CITY_STRIP__ && typeof window !== 'undefined' && new URLSearchParams(location.search).get('stripTrace') === '1'
  ? record() : undefined;
