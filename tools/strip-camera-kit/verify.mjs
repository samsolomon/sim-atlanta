import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';

export const digest=input=>createHash('sha256').update(input).digest('hex');
export const hash=file=>digest(readFileSync(file));
export function inventory(root) {
  return readdirSync(root,{recursive:true}).sort().map(path=>{
    const stat=lstatSync(root+'/'+path);
    if (stat.isDirectory() || path==='SHA256SUMS') return '';
    if (!stat.isFile() || /[\r\n\\]/.test(path)) throw Error('Unexpected path '+path);
    return hash(root+'/'+path)+'  '+path+'\n';
  }).join('');
}
if (resolve(process.argv[1])===import.meta.filename) {
  const root=resolve(import.meta.dirname,'../..');
  const file=root+'/SHA256SUMS';
  if (hash(file)!==process.argv[2]) throw Error('Manifest mismatch. Supply independent SHA256SUMS digest.');
  if (inventory(root)!==readFileSync(file,'utf8')) throw Error('Kit inventory mismatch');
  console.log('Verified',hash(file));
}
