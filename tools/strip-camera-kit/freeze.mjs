// Run from a clean checkout, under the Studio lock. Never re-use a destination.
import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {inventory,digest,hash} from './verify.mjs';
import {groundBakeCode,transportBakeCode} from '../../web/ground-bake-code.ts';

const repo=resolve(import.meta.dirname,'../..');
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8',timeout:30000}).trim();
const head=git('rev-parse','HEAD');
const dest=resolve(process.argv[2],'strip-camera-'+head);
const {I285_TILES:tiles,I285_STRIP:strip}=process.env;
function clean() {
  if (git('rev-parse','HEAD')!==head || git('status','--porcelain')) throw Error('Expected a clean, unchanged checkout');
}
clean();
if (!tiles || !strip || dest.startsWith(repo+'/')) throw Error('Supply packet roots and an external destination');
const transport=transportBakeCode(),ground=groundBakeCode();
const pin=JSON.parse(readFileSync(strip+'/strip.json')).hash;
if (hash(strip+'/strip/'+pin)!==pin) throw Error('Bad strip pin');
for (const tier of ['low','high']) {
  const bytes=gunzipSync(readFileSync(repo+'/web/public/data/scene/downtown/transport-bake-'+tier+'.bin.gz'));
  if (JSON.parse(bytes.subarray(12,12+bytes.readUInt32LE(8))).code!==transport) throw Error('Stale transport bake');
}
mkdirSync(dest);
const serve=dest+'/serve';
process.chdir(repo+'/web');
const {build}=await import('../../web/node_modules/vite/dist/node/index.js');
await build({mode:'camera-test',configFile:repo+'/web/scripts/tiles/strip.config.ts',build:{outDir:serve}});
for (const [root,name] of [[tiles,'tiles'],[strip,'strip']]) {
  cpSync(root+'/'+name,serve+'/'+name,{recursive:true,errorOnExist:true,force:false});
}
for (const f of ['run.mjs','actions.mjs','page.mjs','gate.mjs','gate.test.mjs','verify.mjs','../device-gate/a16-cdp.mjs']) {
  cpSync(import.meta.dirname+'/'+f,resolve(dest+'/tools/strip-camera-kit',f));
}
cpSync(import.meta.dirname+'/README.md',dest+'/README.md');
const study=readdirSync(serve+'/assets').filter(f=>f.endsWith('.js')).map(f=>readFileSync(serve+'/assets/'+f,'utf8')).join('');
if (!['simulatedFix','groundCheck','__studyCity'].every(k=>study.includes(k))) throw Error('Missing study hooks');
const data=digest(inventory(serve+'/data'));
if (data!==digest(inventory(repo+'/web/dist/data'))) throw Error('Data copy mismatch');
const info={head,webTree:git('rev-parse','HEAD:web'),ground,transport,data,
  tiles:hash(tiles+'/look.json'),strip:hash(strip+'/strip.json'),pin,mode:'camera-test',port:5589};
clean();
writeFileSync(dest+'/BUILD.json',JSON.stringify(info,null,2)+'\n');
const sums=inventory(dest);
writeFileSync(dest+'/SHA256SUMS',sums);
console.log(dest,sums.trim().split('\n').length,digest(sums));
