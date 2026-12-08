// Tile spike: one export session from a JSON plan.
// node spike/export-run.mjs '{"url":..., "low":bool, "wait":s, "steps":[{"view":[b,t,d,x,z], "wait":s} | {"export":{form,level,mapPx,lmPx,tier,leaves}}]}'
import { open, sleep, A16 } from './cdp.mjs';
const plan = JSON.parse(process.argv[2]);
const board = []; for (let i = 37; i <= 42; i++) for (let j = 32; j <= 41; j++) board.push(`${i},${j}`);
const b = await open(plan.low ? { viewport: A16 } : { desktop: true });
const t0 = Date.now();
try {
  await b.send('Page.navigate', { url: plan.url });
  await sleep(plan.wait * 1000);
  for (const st of plan.steps) {
    if (st.view) { await b.evaluate(`__setView(${st.view.join(',')})`); await sleep((st.wait ?? 30) * 1000); continue; }
    if (st.wait) { await sleep(st.wait * 1000); continue; }
    if (st.eval) { console.log('eval', await b.evaluate(st.eval)); continue; }
    const e = { ...st.export, leaves: st.export.leaves ?? board };
    const inv = await b.evaluate(`JSON.stringify(__perf.inventory().total)`);
    const r = JSON.parse(await b.evaluate(`__tileSpike.export(${JSON.stringify(e)}).then(r => JSON.stringify(r))`, 900000));
    const sizes = Object.values(r.written);
    console.log(`${e.tier} ${e.form}: ${sizes.length} leaves, ${(sizes.reduce((a, c) => a + c, 0) / 1048576).toFixed(1)} MB raw, ${r.ms} ms; stats ${JSON.stringify(r.stats)}; scene ${inv}`);
  }
  console.log('done in', Math.round((Date.now() - t0) / 1000), 's');
  console.log('logs:', [...new Set(b.logs.filter(l => /error|EXCEPTION/i.test(l)).map(l => l.slice(0, 300)))].slice(0, 6).join('\n'));
} finally { await b.close(); }
