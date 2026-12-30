import { expect, it } from 'vitest';
import { stripLeaks } from '../strip-bundle';

it('rejects deck geometry, probes and worker strings in the rollback build', () => {
  expect(stripLeaks([
    { type: 'chunk', fileName: 'assets/a.js', modules: { '/src/terrain/atlantic-deck.ts': { renderedLength: 2 } } },
    { type: 'chunk', fileName: 'assets/d.js', modules: { '/src/models/landmarks/atlantic-facade.ts': { renderedLength: 2 } } },
    { type: 'asset', fileName: 'assets/b.js', source: 'Atlantic parking surface' },
    { type: 'chunk', fileName: 'assets/c.js', modules: {}, code: 'b.structuralBase' },
  ])).toHaveLength(4);
});

it('allows the deck in City while still rejecting strip modules, worker strings and unresolved flags', () => {
  expect(stripLeaks([
    { type: 'chunk', fileName: 'city.js', modules: {
      '/src/terrain/atlantic-deck.ts': { renderedLength: 2 },
      '/src/models/landmarks/amli-atlantic-station.ts': { renderedLength: 2 },
      '/src/models/landmarks/dillards.ts': { renderedLength: 2 },
    }, code: 'Atlantic parking frame, Atlantic parking surface, structuralBase' },
    { type: 'chunk', fileName: 'bad.js', modules: { '/src/city/tiles/paint.ts': { renderedLength: 1 } } },
    { type: 'asset', fileName: 'worker.js', source: 'Atlantic parking surface, StripRuntime' },
    { type: 'chunk', fileName: 'flag.js', modules: {}, code: '__ATLANTIC_DECK__' },
  ], true).map(leak => leak.split(' ')[0])).toEqual(['bad.js', 'worker.js', 'flag.js']);
});

it('lets downtown share the parked-car kit, but not the drawer, near form or list only the strip uses', () => {
  expect(stripLeaks([
    { type: 'chunk', fileName: 'assets/a.js', modules: { '/src/city/parked-cars.ts': { renderedLength: 2 } } },
    { type: 'chunk', fileName: 'assets/b.js', modules: { '/src/city/parked-forms.ts': { renderedLength: 2 } } },
  ])).toEqual([]);
  expect(stripLeaks([
    { type: 'chunk', fileName: 'assets/a.js', modules: { '/src/city/parked-near.ts': { renderedLength: 2 } } },
    { type: 'chunk', fileName: 'assets/b.js', modules: { '/src/city/tiles/lenox-cars.ts': { renderedLength: 2 } } },
    { type: 'chunk', fileName: 'assets/c.js', modules: {}, code: 'this.name="Parked cars"' },
  ])).toHaveLength(3);
});

it('reports rendered strip modules even if minification removes all names', () => {
  const leaks = stripLeaks([{
    type: 'chunk', fileName: 'assets/city.js', code: 'a.map(b)',
    modules: {
      '/app/src/city/tiles/paint.ts': { renderedLength: 150 },
      '/app/src/city/tiles/opening.ts': { renderedLength: 0 },
      'C:\\app\\src\\city\\tiles\\north-track.ts': { renderedLength: 451 },
      '/app/src/city/tiles/north-crossings.ts': { renderedLength: 622 },
      '/app/src/city/tiles/turnback-copy.ts': { renderedLength: 42 },
      '/app/src/city/strip-camera.ts': { renderedLength: 35 },
      '/app/src/city/city.ts': { renderedLength: 80000 },
    },
  }]);
  expect(leaks).toHaveLength(5);
  expect(leaks.join(' ')).toContain('north-track.ts (451 chars)');
  expect(leaks.join(' ')).toContain('turnback-copy.ts (42 chars)');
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

it('detects Lindbergh IDs and waiting copy while allowing public terminal cards', () => {
  const outputs = [
    'id.replace(":trip:",":turnback:")',
    'marta:stop:907823',
    'This trip has no timetable position at the selected time. <span class="chip inferred">Inferred</span>',
    'Waiting at Centennial Olympic Park <span class="chip inferred">Inferred</span>',
  ].map((source, index) => ({ type: 'asset' as const, fileName: `assets/${index}.js`, source }));

  expect(stripLeaks(outputs).map(leak => leak.split(' contains')[0]))
    .toEqual(['assets/0.js', 'assets/1.js', 'assets/2.js']);
});

it('allows the East S1 builder and mesh only in a lazy chunk with no static import', () => {
  const deck = { type: 'chunk' as const, fileName: 'i85.js', isDynamicEntry: true, modules: {
    '/src/terrain/i85-viaduct.ts': { renderedLength: 100 },
    '/src/terrain/i85-viaduct.json': { renderedLength: 105766 },
  } };
  expect(stripLeaks([deck], true)).toEqual([]);
  expect(stripLeaks([{ ...deck, fileName: 'sections.js', isDynamicEntry: false }], true)).toHaveLength(2);
  expect(stripLeaks([deck, { type: 'chunk', fileName: 'sections.js', imports: ['i85.js'], modules: {} }])).toHaveLength(2);
});

it('keeps Buckhead lab models out of City’s static imports even in shared chunks', () => {
  const lab = { type: 'chunk' as const, fileName: 'shared.js', modules: {
    '/src/models/landmarks/lenox-square.ts': { renderedLength: 42 },
  } };
  const city = { type: 'chunk' as const, fileName: 'city.js', modules: {
    '/src/city/city.ts': { renderedLength: 42 },
  } };
  expect(stripLeaks([city, lab])).toEqual([]);
  expect(stripLeaks([{ ...city, imports: ['common.js'] }, lab,
    { type: 'chunk', fileName: 'common.js', modules: {}, imports: ['shared.js'] }])).toHaveLength(1);
});
