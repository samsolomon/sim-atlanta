import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watchPages } from './pages.mjs';

const origin = 'http://127.0.0.1:5584';
const page = (targetId, url) => ({ type: 'page', targetId, url });
const sleeping = page('sleeping', 'https://example.org/');

test('allows the original sleeping tab and the claimed trial tab', () => {
  const tabs = watchPages([sleeping]);
  tabs.observe(page('trial', 'about:blank#device-gate'));
  tabs.claim('trial');
  const trial = page('trial', origin + '/?trace=r16');
  tabs.check([sleeping, trial], 'trial', origin);
  assert.throws(() => tabs.check([page('trial', 'https://example.net/')], 'trial', origin), /left the trace site/);
  assert.throws(() => tabs.check([sleeping, trial], undefined, origin), /still open/);
});

test('rejects a new tab even if it duplicates a startup URL or opens blank', () => {
  for (const url of [sleeping.url, 'about:blank']) {
    const tabs = watchPages([sleeping]);
    tabs.observe(page('new', url));
    assert.throws(() => tabs.check([sleeping], undefined, origin), /foreign page opened or changed/);
  }
});

test('rejects a startup tab that navigated away and returned between snapshots', () => {
  const tabs = watchPages([sleeping]);
  tabs.observe(page('sleeping', 'https://example.net/'));
  tabs.observe(sleeping);
  assert.throws(() => tabs.check([sleeping], undefined, origin), /foreign page opened or changed/);
});
