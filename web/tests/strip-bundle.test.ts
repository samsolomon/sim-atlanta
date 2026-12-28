import { expect, it } from 'vitest';
import { stripLeaks } from '../strip-bundle';

it('reports rendered strip modules even if minification removes all names', () => {
  const leaks = stripLeaks([{
    type: 'chunk', fileName: 'assets/city.js', code: 'a.map(b)',
    modules: {
      '/app/src/city/tiles/paint.ts': { renderedLength: 150 },
      '/app/src/city/tiles/opening.ts': { renderedLength: 0 },
      'C:\\app\\src\\city\\tiles\\north-track.ts': { renderedLength: 451 },
      '/app/src/city/tiles/north-crossings.ts': { renderedLength: 622 },
      '/app/src/city/strip-camera.ts': { renderedLength: 35 },
      '/app/src/city/city.ts': { renderedLength: 80000 },
    },
  }]);
  expect(leaks).toHaveLength(4);
  expect(leaks.join(' ')).toContain('north-track.ts (451 chars)');
});

it('checks unreferenced worker assets and host literals independently of module names', () => {
  const leaks = stripLeaks([
    { type: 'asset', fileName: 'assets/worker-abc.js', source: Buffer.from('throw Error("Invalid tile mesh")') },
    { type: 'asset', fileName: 'assets/custom.js', source: 'fetch("/strip/v1/")' },
    { type: 'chunk', fileName: 'assets/main.js', modules: {}, code: 'window.stripTest={}' },
  ]);
  expect(leaks.map(s => s.split(' contains')[0])).toEqual(['assets/worker-abc.js','assets/custom.js','assets/main.js']);
});

it('ignores shared board words and non-JavaScript assets', () => {
  expect(stripLeaks([
    { type: 'asset', fileName: 'assets/main.js.map', source: 'StripRuntime' },
    { type: 'chunk', fileName: 'assets/city.js', modules: {}, code: 'bridge.selection(strip)' },
  ])).toEqual([]);
});
