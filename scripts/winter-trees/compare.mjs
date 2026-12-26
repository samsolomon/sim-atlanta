// node compare.mjs MAIN.json BRANCH.json : fails if a summer day or a Kendeda tree differs, or a tree changes over 15% in a day.
import { readFile } from 'node:fs/promises';
const [a, b] = await Promise.all(process.argv.slice(2, 4).map(async f => JSON.parse(await readFile(f)))), bad = [];
for (const day of Object.keys(a.exact.all)) {
  const same = a.exact.all[day] === b.exact.all[day], summer = +day >= 120 && +day <= 307;
  console.log(`day ${day} ${summer ? 'summer' : 'changing or bare'}: every tree ${same ? 'IDENTICAL' : 'differs'}`);
  if (summer && !same) bad.push(`day ${day}`);
}
const keys = Object.keys(a.exact.walk), off = keys.filter(k => a.exact.walk[k] !== b.exact.walk[k]);
console.log(`Kendeda walk: ${new Set(keys.map(k => k.split('@')[0])).size} trees on ${Object.keys(a.exact.all).length} days, ${off.length} differ`);
if (off.length || !keys.length || keys.length !== Object.keys(b.exact.walk).length) bad.push('Kendeda walk');
for (const s of ['fall', 'spring']) for (const [name, r] of [['main', a], ['branch', b]]) { const j = r.jumps[s];
  console.log(`${s} ${name}: ${j.trees} trees; largest one-day change, height ${(j.top * 100).toFixed(1)}% (${j.topM.toFixed(1)} m), width ${(j.width * 100).toFixed(1)}% (${j.widthM.toFixed(1)} m); over 15%: ${j.overTop} height, ${j.overWidth} width`);
  if (name === 'branch' && (j.overTop || j.overWidth)) bad.push(`${s} step over 15%`); }
if (bad.length) { console.error('FAILED: ' + bad.join(', ')); process.exit(1); }
