// Run after identical build:app invocations with the same staged data.
// Compare bytes, including both public transport bakes and every JS chunk.
import {readFileSync,readdirSync,statSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {deepStrictEqual,notStrictEqual,ok} from 'node:assert';

const [base,head]=process.argv.slice(2).map(p=>realpathSync(p));
notStrictEqual(base,head);
function files(root,path='') {
  return readdirSync(join(root,path)).sort().flatMap(name=>{
    const file=join(path,name);
    return statSync(join(root,file)).isDirectory()?files(root,file):[file];
  });
}
const paths=files(base);
deepStrictEqual(files(head),paths);
for(const required of ['index.html','data/scene/downtown/transport-bake-high.bin.gz',
  'data/scene/downtown/transport-bake-low.bin.gz','data/scene/square-board/south-band/context.json'])
  ok(paths.includes(required),'Missing '+required);
ok(paths.some(p=>p.endsWith('.js')),'Missing app');
for(const p of paths)ok(readFileSync(join(base,p)).equals(readFileSync(join(head,p))),'Changed '+p);
console.log(paths.length,'identical files');
