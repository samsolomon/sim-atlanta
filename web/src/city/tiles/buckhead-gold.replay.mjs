// Run with the integrated City on the Vite candidate config in camera-test
// mode. The build needs the published December 29 timetable and the strip pin.
// node web/src/city/tiles/buckhead-gold.replay.mjs http://localhost:5173
import assert from 'node:assert/strict';
import { open, sleep } from '../../../scripts/tiles/cdp.mjs';

const origin = new URL(process.argv[2]);
assert.ok(['127.0.0.1', 'localhost'].includes(origin.hostname));
const seam = -9372;
const trips = [
  { id: 'marta:trip:11-48960-20261229', northbound: true, times: ['14:05:40', '14:05:46', '14:05:53'] },
  { id: 'marta:trip:13-49620-20261229', northbound: false, times: ['13:58:07', '13:58:14', '13:58:20'] },
];

function installPacketFailure() {
  const get = window.fetch;
  window.goldDetailProbe = { hash: '', failures: 0 };
  window.fetch = async (request, options) => {
    const url = new URL(request.url ?? request, location.href);
    const { hash } = window.goldDetailProbe;
    if (hash && url.pathname.startsWith('/strip/v1/' + hash + '.')) {
      window.goldDetailProbe.failures++;
      return new Response('', { status: 503 });
    }
    return get.call(window, request, options);
  };
}

function installReplay(clock) {
  window.goldReplay = async (id, iso) => {
    clock.baseSim = Date.parse(iso);
    clock.offsetMin = 0;
    clock.speed = 0;
    clock.pinned = true;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return (stripTest.northCars() ?? [])
      .filter(car => car.userData.trainId === id && car.visible)
      .map(car => ({ index: car.userData.consistIndex, pos: car.position.toArray() }))
      .sort((a, b) => a.index - b.index);
  };
}

for (const tier of ['low', 'high']) {
  const browser = await open();
  const ev = browser.evaluate;
  async function until(condition, ms = 90000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ev(condition)) return;
      await sleep(100);
    }
    throw Error(tier + ' timed out at ' + condition);
  }
  async function sample(trip) {
    const poses = [];
    for (const time of trip.times) {
      const iso = '2026-12-29T' + time + '-05:00';
      const cars = await ev(`goldReplay(${JSON.stringify(trip.id)},${JSON.stringify(iso)})`);
      assert.deepEqual(cars.map(car => car.index), [0, 1, 2, 3, 4, 5], tier + ' ' + trip.id + ' ' + time);
      poses.push(cars);
    }
    const [start, seamCars, end] = poses.map(cars => cars.map(car => car.pos[2]));
    assert.ok(trip.northbound ? start.every(z => z > seam) : start.every(z => z < seam));
    assert.ok(Math.min(...seamCars) < seam && Math.max(...seamCars) > seam);
    assert.ok(trip.northbound ? end.every(z => z < seam) : end.every(z => z > seam));
    return poses;
  }
  try {
    await browser.send('Network.enable');
    await browser.send('Network.setCacheDisabled', { cacheDisabled: true });
    await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + installPacketFailure + ')()' });
    const url = origin.origin + '/?view=city&clean&dev&speed=0&q=' + tier +
      '&t=2026-12-29T14:05:46-05:00&cam=2878,-9372,150,60,450';
    await browser.send('Page.navigate', { url });
    await until('!!window.stripTest?.bridge?.way');
    await ev(`import('/src/core/clock.ts').then(m=>{(${installReplay})(m.clock);return true})`);
    const row = await ev(`stripTest.bridge.runtime.rows().then(rows=>rows.find(({coverage:[a,b,c,d]})=>
      a<=2878&&2878<=c&&b<=-9372&&-9372<=d))`);
    assert.ok(row, 'The Gold seam has a packed terrain recipient');
    const included = 'stripTest.bridge.runtime.railAreas.has(' + JSON.stringify(row.key) + ')';
    await until(included);
    const baseline = [];
    for (const trip of trips) baseline.push(await sample(trip));

    // The North Line is still mounted while the ordinary Bridge reader
    // loses this leaf and runs its retry path. A 503 permits later retry.
    const hash = JSON.stringify(row.terrain.base64?.hash ?? row.terrain.hash);
    await ev(`goldDetailProbe.hash=${hash};stripTest.bridge.move(2878,-9372,false);true`);
    await until('goldDetailProbe.failures>0 && !' + included, 30000);
    for (const [i, trip] of trips.entries()) assert.deepEqual(await sample(trip), baseline[i]);

    await ev('goldDetailProbe.hash="";stripTest.bridge.move(2878,-9372,false);true');
    await until(included, 45000);
    for (const [i, trip] of trips.entries()) assert.deepEqual(await sample(trip), baseline[i]);
    console.log(JSON.stringify({ tier, row: row.key, trips: trips.map(t => t.id), failures: await ev('goldDetailProbe.failures') }));
  } finally {
    await browser.close();
  }
}
