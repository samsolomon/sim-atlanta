// Compare the ordinary and private builds from the same checkout. The
// marker is assigned in the only constructor for both kinds of strip map.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

const [ordinary,candidate] = process.argv.slice(2);
for (const root of [ordinary,candidate]) {
  const dir = join(root,'assets');
  const js = readdirSync(dir).filter(path=>path.endsWith('.js'));
  assert.ok(js.length);
  const paint = js.filter(path=>readFileSync(join(dir,path),'utf8').includes('Buckhead candidate paint'));
  assert.equal(paint.length, root===ordinary ? 0 : 1, root);
  console.log(root===ordinary?'ordinary':'candidate',paint);
}
