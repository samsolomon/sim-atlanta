import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer, preview } from 'vite';
import { expect, it, vi } from 'vitest';
import { buildFlags } from '../build-flags';
import { localServer } from './local-server';

const chrome = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = existsSync('public/data/scene/square-board/r16/context.json') && existsSync('public/data/ga/timetable.json');

it.skipIf(!chrome || !staged || process.env.SKIP_BROWSER_TESTS === '1')(
  'a failed parent releases King and repeating the search still lets Auburn load before Retry', async () => {
    process.env.CHROME = chrome;
    const { open } = await import(/* @vite-ignore */ new URL('../scripts/tiles/cdp.mjs',import.meta.url).href);
    const dir = mkdtempSync(join(tmpdir(), 'city-priority-'));
    const server = await createServer({configFile:false,define:buildFlags,cacheDir:dir,logLevel:'error',server: await localServer()});
    let browser;
    try {
      await server.listen();
      browser = await open();
      const { send, evaluate } = browser;
      const until = (expr:string) => vi.waitFor(async () => expect(await evaluate('!!('+expr+')'),expr).toBe(true),
        {timeout:60000,interval:150});
      await send('Page.addScriptToEvaluateOnNewDocument',{source:`
        const original = window.fetch.bind(window);
        const king = new Promise(resolve => window.resumeKing = resolve);
        window.fetch = async (input, init) => {
          const url = String(input.url ?? input);
          if (url.endsWith('/midtown-central/ground.i16') && !window.failedParent) {
            window.failedParent = true;
            return new Response('', { status: 503 });
          }
          if (url.endsWith('/king-memorial/ground.i16')) {
            window.kingAsked = window.failedParent ? 'after' : 'before';
            await king;
          }
          return original(input, init);
        };`});
      await send('Page.navigate',{url:server.resolvedUrls!.local[0] +
        '?view=city&clean&q=low&weather=clear&speed=0&t=2026-12-30T13:30:36Z&cam=1300,-6000,0,55,370'});
      await until('window.__city && window.kingAsked');
      expect(await evaluate('window.kingAsked')).toBe('after');
      await evaluate('window.__city.lookAt(1300,-6000,{bearing:0,tilt:55,distanceM:370});window.resumeKing()');
      await until('window.__cityDev.areas().has("auburn")');
      expect(await evaluate('window.__cityDev.areas().has("r16")')).toBe(false);
      await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Retry"&&b.offsetWidth).click()');
      await until('window.__cityDev.areas().has("r16")');
    } finally {
      try { await browser?.close(); } finally {
        try { await server.close(); } finally { await rm(dir,{recursive:true,force:true,maxRetries:3}); }
      }
    }
  }, 210000);

// Use the instrumented production candidate to see actual selection tickets.
const app = process.env.CITY_STRIP_APP;
it.skipIf(!app || !chrome || process.env.SKIP_BROWSER_TESTS === '1')(
  'Lenox requests background rows only after its close detail is admitted', async () => {
    process.env.CHROME = chrome;
    const { open } = await import(/* @vite-ignore */ new URL('../scripts/tiles/cdp.mjs',import.meta.url).href);
    const server = await preview({configFile:false,define:buildFlags,build:{outDir:resolve(app!)},logLevel:'error',
      preview:{...await localServer(),open:false}});
    let browser;
    try {
      browser = await open();
      const {send,evaluate} = browser;
      await send('Page.navigate',{url:server.resolvedUrls!.local[0] +
        '?view=city&clean&q=low&perf=silent&stripTrace=1&weather=clear&cam=2520,-10553,-84,62,535'});
      await vi.waitFor(async () => {
        const events:string[] = await evaluate(`(window.stripTrace ?? [])
          .filter(([,kind,id]) => (kind==='ticket' && id==='children') ||
            (kind==='request' && (id==='north'||id==='south'))).map(e=>e[2])`);
        expect(events).toContain('north');
        expect(events).toContain('south');
        expect(events[0]).toBe('children');
      },{timeout:60000,interval:200});
    } finally {
      try { await browser?.close(); } finally { await server.close(); }
    }
  },90000);
