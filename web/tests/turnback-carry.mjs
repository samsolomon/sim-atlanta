// Run against a City camera-test build with the station strip packets.
// node web/tests/turnback-carry.mjs BUILD [PROOF_DIRECTORY] [--clip]
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from '../scripts/tiles/cdp.mjs';

const outDir = resolve(process.argv[2]);
const proof = process.argv[3] && resolve(process.argv[3]);
let holdStation = false;
const held = [];
const releaseStation = () => {
  holdStation = false;
  held.splice(0).forEach(next => next());
};
const server = await preview({
  configFile: false, build: { outDir }, logLevel: 'error',
  preview: { host: '127.0.0.1', port: 0, open: false },
  plugins: [{
    name: 'delay-turnback-station',
    configurePreviewServer({ middlewares }) {
      middlewares.use((req, _res, next) => {
        if (holdStation && req.url?.includes('/square-board/brookwood-station/ground.i16')) held.push(next);
        else next();
      });
    },
  }],
});
let browser;
process.once('SIGTERM', async () => { releaseStation(); await browser?.close(); await server.close(); process.exit(124); });

const arrival = 'marta:trip:27-77520-20270108';
const turn = 'marta:turnback:27-77520-20270108';
const departure = 'marta:trip:25-78960-20270108';
const holdText = 'Estimated movement between timetable trips';
const turnTitle = 'Turning back at Lindbergh Center';
const at = '2027-01-08T21:46:59-05:00';
const card = "document.querySelector('#card-content').innerText";
const title = "document.querySelector('#card-content h2')?.textContent";
const showingHold = `${card}.includes(${JSON.stringify(holdText)})`;
const showingTurnTitle = `${title} === ${JSON.stringify(turnTitle)}`;
const showingInferredTurn = `${showingTurnTitle} && (() => {
  const position = [...document.querySelectorAll('#card-content dt')]
    .find(label => label.textContent === 'Position')?.nextElementSibling;
  return position?.textContent.includes(${JSON.stringify(holdText)})
    && position.querySelector('.chip.inferred')?.textContent === 'Inferred';
})()`;
const cars = id => `stripTest.northCars?.()?.some(car => car.userData.trainId === ${JSON.stringify(id)})`;
const followId = id => `stripTest.follow?.active && stripTest.follow.vehicle?.id === ${JSON.stringify(id)}`;
const scene = (seconds) => `__scene({offsetMin:${seconds / 60}, conditions:{hour:14,cloud:0}}); true`;

async function check(name, run) {
  browser = await open();
  const { evaluate, send } = browser;
  const until = async (expression, ms = 35000) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      if (await evaluate(expression)) return;
      await sleep(90);
    }
    const state = await evaluate(`({ card: ${card}, follow: window.stripTest?.follow?.vehicle,
      loading: !document.querySelector('#city-loading').hidden, view: location.search })`);
    throw Error(`Timed out waiting for ${expression}: ${JSON.stringify(state)}`);
  };
  try {
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    const query = new URLSearchParams({
      view: 'city', q: 'high', clean: '1', perf: 'silent', east: '1', weather: 'clear', speed: '0',
      cam: '2020,-7550,12,65,170', t: at, train: arrival,
    });
    await send('Page.navigate', { url: server.resolvedUrls.local[0] + '?' + query });
    await until("window.stripTest?.bridge?.way && document.querySelector('#city-loading').hidden");
    await until(cars(arrival));
    await until(`${card}.includes('Timetable; delays not shown')`);
    await evaluate(scene(231));
    await until(cars(turn));
    await until(showingHold);
    const screenshot = async label => {
      if (!proof) return;
      mkdirSync(proof, { recursive: true });
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
      writeFileSync(resolve(proof, label + '.jpg'), Buffer.from(data, 'base64'));
    };
    const navigate = url => send('Page.navigate', { url });
    await run({ evaluate, until, screenshot, navigate });
    console.log(`PASS ${name}`);
    return true;
  } catch (error) {
    console.error(`FAIL ${name}: ${error.stack}`);
    return false;
  } finally {
    releaseStation();
    await browser.close();
    browser = undefined;
  }
}

async function checkCarry() {
  const titles = await check('City, Map and their frozen links mark the turnback position Inferred', async ({ evaluate, until, navigate, screenshot }) => {
    const share = `(() => {
      document.querySelector('.a2-share').click();
      document.querySelector('[name=a2-share-mode][value=freeze]').click();
      const url = document.querySelector('.a2-share-url').textContent;
      document.querySelector('.a2-share').click();
      return url;
    })()`;
    assert.ok(await evaluate(showingInferredTurn), 'City card must show the turnback title and inferred position');
    const cityLink = await evaluate(share);
    await evaluate("document.querySelector('.a2-three-d').click(); true");
    await until("document.querySelector('#view3d').hidden");
    assert.ok(await evaluate(showingInferredTurn), 'Map card must show the turnback title and inferred position');
    const mapLink = await evaluate(share);
    for (const link of [cityLink, mapLink]) {
      const url = new URL(link);
      assert.equal(url.searchParams.get('train'), departure);
      assert.ok(url.searchParams.has('t'), 'the link must freeze the hold time');
      url.searchParams.set('clean', '1');
      url.searchParams.set('perf', 'silent');
      await navigate(url.href);
      const city = link === cityLink;
      await until(`${showingInferredTurn} && !document.querySelector('#card').hidden`);
      await screenshot(city ? 'shared-city-title' : 'shared-map-title');
    }
  });
  const map = await check('published share ID and Map carry across departure', async ({ evaluate, until }) => {
    const shared = await evaluate(`(() => {
      document.querySelector('.a2-share').click();
      return new URL(document.querySelector('.a2-share-url').textContent).searchParams.get('train');
    })()`);
    await evaluate("document.querySelector('.a2-share').click(); document.querySelector('.a2-three-d').click(); true");
    await until("document.querySelector('#view3d').hidden");
    const gap = await evaluate(card);
    await evaluate(scene(543));
    let recovered = true;
    try { await until(`${card}.includes('Timetable; delays not shown')`, 3500); }
    catch { recovered = false; }
    assert.deepEqual({ shared, waiting: gap.includes('This trip has no timetable position'), recovered },
      { shared: departure, waiting: true, recovered: true }, gap);
  });
  const returnToCity = await check('the waiting train card and Follow return from Map to City', async ({ evaluate, until, screenshot }) => {
    await evaluate("document.querySelector('[data-follow]').click(); window.previousStrip = stripTest; true");
    await until(followId(turn));
    await evaluate("document.querySelector('.a2-three-d').click(); true");
    await until("document.querySelector('#view3d').hidden");
    assert.match(await evaluate(card), /This trip has no timetable position/);
    await evaluate("document.querySelector('.a2-three-d').click(); true");
    await until("window.stripTest && stripTest !== window.previousStrip && document.querySelector('#city-loading').hidden");
    await until(cars(turn));
    await until(`${showingHold} && !document.querySelector('#card').hidden`, 5000);
    await until(followId(turn), 5000);
    await screenshot('map-return-follow');
  });
  const graphics = await check('Follow survives a Graphics rebuild with the Station row delayed', async ({ evaluate, until, screenshot }) => {
    await evaluate("document.querySelector('[data-follow]').click(); window.previousStrip = stripTest; true");
    await until(followId(turn));
    holdStation = true;
    await evaluate("document.querySelector('[data-gfx=low]').click(); true");
    await until("window.stripTest && stripTest !== window.previousStrip && stripTest.cityView.quality === 'low' && document.querySelector('#city-loading').hidden");
    for (let i = 0; i < 100 && !held.length; i++) await sleep(90);
    assert.ok(held.length > 0, 'the new Station row must still be waiting');
    await sleep(900);
    const loadingCard = await evaluate(card);
    assert.ok(await evaluate(showingInferredTurn), 'the Graphics loading card must show the turnback title and inferred position');
    await screenshot('graphics-loading');
    releaseStation();
    await until(cars(turn));
    await until(followId(turn), 12000);
    await until(showingHold);
    assert.match(loadingCard, /Restoring Follow/);
    await screenshot('graphics-follow-resumed');
  });
  return titles && map && returnToCity && graphics;
}

async function captureTurn() {
  assert.ok(proof, 'a proof directory is required for the clip');
  return check('High daytime turnback with its card', async ({ evaluate, until, screenshot }) => {
    await evaluate("stripTest.cityView.lookAt(2020, -7550, {bearing:62,tilt:58,distanceM:350}); true");
    const range = (first, last, step) => Array.from({ length: Math.floor((last - first) / step) + 1 }, (_, i) => first + i * step);
    const times = [...range(-26, 0, 2), ...range(2, 80, 3), ...range(82, 458, 12),
      ...range(460, 538, 3), ...range(540, 588, 3)];
    for (const [i, t] of times.entries()) {
      await evaluate(scene(t + 1));
      if (i === 0) await until(`${card}.includes('Timetable; delays not shown')`);
      if (t === 2) await until(`${showingHold} && ${showingTurnTitle}`);
      if (t === 540) await until(`${card}.includes('Timetable; delays not shown') && !${showingHold}`);
      await evaluate(`(async () => {
        const frame = () => new Promise(requestAnimationFrame);
        await frame(); await frame();
        const { northCars, camera, cityView } = stripTest;
        const cars = northCars().filter(car => car.userData.trainId === ${JSON.stringify(t <= 0 ? arrival : t < 540 ? turn : departure)});
        if (cars.length) {
          const positions = cars.map(car => car.getWorldPosition(car.position.clone()));
          const x = positions.reduce((sum, p) => sum + p.x, 0) / positions.length;
          const z = positions.reduce((sum, p) => sum + p.z, 0) / positions.length;
          const right = camera.matrixWorld.elements;
          cityView.lookAt(x + 45 * right[0], z + 45 * right[2], {bearing:62,tilt:58,distanceM:350});
        }
        await frame(); await frame();
        return true;
      })()`);
      if (t >= 180 && t <= 380) {
        assert.equal(await evaluate(title), turnTitle);
        const inView = await evaluate(`stripTest.northCars().filter(car => car.userData.trainId === ${JSON.stringify(turn)}).map(car => {
          const p = car.getWorldPosition(car.position.clone()).project(stripTest.camera);
          return p.x > -.95 && p.x < .4 && Math.abs(p.y) < .85;
        })`);
        assert.deepEqual(inView, Array(6).fill(true), 'the held consist must fit beside the card');
      }
      await screenshot(`turn-${String(i).padStart(4, '0')}`);
    }
  });
}

try {
  if (!await (process.argv.includes('--clip') ? captureTurn() : checkCarry())) process.exitCode = 1;
} finally {
  await server.close();
}
