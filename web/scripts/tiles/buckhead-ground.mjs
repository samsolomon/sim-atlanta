// A16, Chrome in front, paired camera-test build served at a phone-reachable origin.
// Use an existing adb forward to chrome_devtools_remote. No network or CPU shaping.
// node web/scripts/tiles/buckhead-ground.mjs CDP_PORT APP_ORIGIN
// Two owned tabs, cache disabled. cover-ready marks publication, before the next paint.
import { setTimeout as sleep } from 'node:timers/promises';
import { committedFrame, connectCdp, withOwnedTarget } from '../../../tools/device-gate/a16-cdp.mjs';

const [port, app] = process.argv.slice(2);
const { origin } = new URL(app);
const cdp = await connectCdp(port);
try {
  for (const mode of ['jump', 'fresh']) {
    const result = await withOwnedTarget(cdp, origin, async session => {
      const send = (method, params) => cdp.send(method, params, session);
      const evaluate = async expression => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
        if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      };
      const cam = mode === 'jump' ? '490,-3025,0,55,360' : '2880,-9372,0,55,370';
      const url = origin + '/?view=city&q=low&clean&perf=silent&stripTrace=1&east=1&weather=clear' +
        '&t=2026-12-29T14:01:37-05:00&cam=' + cam;
      await send('Network.enable');
      await send('Network.setCacheDisabled', { cacheDisabled: true });
      const nav = await send('Page.navigate', { url });
      if (nav.errorText) throw Error(nav.errorText);
      await committedFrame(cdp, session, nav);
      const until = async expression => {
        const end = Date.now() + 180000;
        while (Date.now() < end) {
          const value = await evaluate(expression);
          if (value) return value;
          if (await evaluate("document.body?.innerText.includes('Buckhead couldn’t load')"))
            throw Error(mode + ' failed to load Buckhead');
          await sleep(150);
        }
        throw Error(mode + ' timed out waiting for ' + expression);
      };
      await until('window.stripTest?.bridge && !!window.stripTrace');
      let start = 0;
      if (mode === 'jump') {
        await until('stripTest.mosaic.patches.has("midtown-central")');
        start = await evaluate(`(() => {
          if (stripTest.bridge.ready || stripTrace.some(e => e[1] === 'reserved' && e[2] === 'indices'))
            throw Error('Strip already requested before jump');
          const now = performance.now();
          stripTest.cityView.lookAt(2880,-9372,{tilt:55,bearing:0,distanceM:370});
          return now;
        })()`);
      }
      const published = await until('stripTest.bridge.ready && stripTrace.find(e => e[1] === "cover-ready")?.[0]');
      const { x, z } = await evaluate('stripTest.cityView.target()');
      if (published < start || Math.hypot(x-2880,z+9372) > 1) throw Error('Unexpected Buckhead arrival');
      return { mode, firstGroundMs: published - start, x, z };
    });
    console.log(JSON.stringify(result));
  }
} finally {
  cdp.close();
}
