// This runs before the application, only on a tagged run from the test server.
(() => {
  const runId = new URLSearchParams(location.search).get('device-run');
  const gaps = [];
  let last = 0;
  let frame;
  function recordFrame(now) {
    if (now - last >= 100) gaps.push([last, now - last]);
    last = now;
    frame = requestAnimationFrame(recordFrame);
  }
  frame = requestAnimationFrame(recordFrame);

  function read(key) {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      return new URL(data.url).searchParams.get('device-run') === runId ? data : null;
    } catch {
      return null;
    }
  }

  let resultPosted = false;
  let pending = false;
  let lastTrail = '';
  const timer = setInterval(async () => {
    if (resultPosted || pending) return;
    const result = read('perf-result');
    const trail = read('perf-trail');
    const version = JSON.stringify(trail?.phases);
    if (!result && (!trail || version === lastTrail)) return;
    pending = true;
    try {
      const response = await fetch('/__result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, result, trail, gaps, href: location.href, ua: navigator.userAgent }),
      });
      if (response.ok) {
        lastTrail = version;
        if (result) {
          resultPosted = true;
          clearInterval(timer);
          cancelAnimationFrame(frame);
        }
      }
    } catch {
      // Retry on the next tick while the page stays open.
    } finally {
      pending = false;
    }
  }, 250);
})();
