const thresholdMs = 250;

export function secondBuildGap({ city, frames, marks }) {
  const follow = marks.find(mark => mark.name === 'follow');
  const starts = city.filter(([name]) => name === 'r16:build-start').map(([, time]) => time);
  const finishes = city.filter(([name]) => name === 'r16:built').map(([, time]) => time);
  const [warm, start, next] = starts;
  const end = finishes.find(time => time >= start && (next === undefined || time < next));
  if (follow?.near !== false || !(warm < follow.t && follow.t <= start && start < end) ||
      !finishes.some(time => warm < time && time < follow.t)) {
    throw Error('Missing the warm build, eviction, or completed second R16 build');
  }
  if (!frames.some(frame => frame.t >= end && frame.near)) throw Error('R16 did not remount');
  let worst;
  for (let index = 1; index < frames.length; index++) {
    const from = frames[index - 1];
    if (from.t < start || from.t >= end) continue;
    const gapMs = frames[index].t - from.t;
    const gap = { gapMs, z: from.z, phase: from.phase, build: 2, gapStartMs: from.t, hit: gapMs > thresholdMs };
    if (gap.hit) return gap;
    if (!worst || gapMs > worst.gapMs) worst = gap;
  }
  if (!worst) throw Error('No consecutive frame samples starting inside the second R16 build');
  return worst;
}
