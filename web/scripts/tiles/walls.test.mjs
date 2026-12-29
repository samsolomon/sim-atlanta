import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolveConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {requireWalls} from './walls';

const {unwalled}=JSON.parse(readFileSync(new URL('../../../pipeline/scripts/tile_ground.json',import.meta.url),'utf8'));
const load=mode=>resolveConfig({configFile:fileURLToPath(new URL('./candidate.config.ts',import.meta.url))},'build',mode);

it('refuses a production strip build while a cut has no wall, and allows test builds',()=>{
  expect(()=>requireWalls('production',[['Lenox Road',2550,2750]])).toThrow('without walls');
  expect(()=>requireWalls('production',[])).not.toThrow();
  expect(()=>requireWalls('camera-test',[['Lenox Road',2550,2750]])).not.toThrow();
});

it.runIf(unwalled.length)('stops the real production strip config',async()=>{
  await expect(load('production')).rejects.toThrow('without walls');
});
