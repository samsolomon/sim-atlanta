/** Keep the startup page identities and URLs for the whole run. */
export function watchPages(initial) {
  const known = new Map();
  for (const { type, targetId, url } of initial) {
    if (type !== 'page') continue;
    if (known.has(targetId) && known.get(targetId) !== url) {
      throw Error('A page changed while recording the startup tabs');
    }
    known.set(targetId, url);
  }
  const owned = new Set();
  const changed = new Set();
  function observe({ type, targetId, url }) {
    if (type === 'page' && !owned.has(targetId) && (!known.has(targetId) || known.get(targetId) !== url)) {
      changed.add(targetId);
    }
  }
  function assertUnchanged() {
    if (changed.size) throw Error('A foreign page opened or changed during the run');
  }
  return {
    startupCount: known.size,
    observe,
    assertUnchanged,
    claim(targetId) {
      // Discovery can report the new tab before createTarget returns its ID.
      owned.add(targetId);
      changed.delete(targetId);
    },
    check(pages, trialId, origin) {
      for (const page of pages) {
        if (page.type !== 'page') continue;
        if (page.targetId === trialId) {
          if (URL.parse(page.url)?.origin !== origin) throw Error('The trial tab left the trace site');
        } else {
          if (owned.has(page.targetId)) throw Error('A previous trial tab is still open');
          observe(page);
        }
      }
      assertUnchanged();
    },
  };
}
