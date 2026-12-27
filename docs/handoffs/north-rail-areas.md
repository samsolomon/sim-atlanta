# Sharp ground for the North Line

Refs #1309 #1259. PR 2 adds a read-only collection of height samplers to the existing candidate runtime. The switch stays off in shipping builds. No asset format, network request, program, texture, geometry buffer, draw or triangle is added. The publication owns a map and a small JS object per selected cell. Each borrows the CPU position view already charged with that mesh. A disposed handle drops the view and returns null. No extra 51,842-byte height copy per full cell is needed.

Read `bridge.runtime.railAreas` anew on each publication. Use the cell key and object identity together. Coordinates are Five Points metres. The two closed sides of a shared edge agree, so use route ownership to choose a single producer. Missing or retired sharp cells have no sampler. The coarse parent cannot establish a running height. `roadHeight` accepts only confirmed ground. The route still needs separate rail, cut and deck heights.

The reader verifies bytes and indices first. The sampler checks the 5 m vertex order and the split between the northwest and southeast corners before using barycentric interpolation. The same stage that adds the group publishes the samplers. During a replacement the old map stays valid until the new upload succeeds. Aborting a pending upload keeps the charge until real completion. Release clears the retired map, including a new publication with identical keys.

## Checks

Run `pnpm --filter web exec vitest run src/city/tiles`. The synthetic fixtures run without a bake. Set `CITY_STRIP_ROOT` to the staged candidate root containing pin.json for the additional packet proof. All 36 pinned cells passed, including six 500 m wide cells. The check sampled 875,196 vertex instances, 1,728,000 face centroids and 9,335 shared vertex repeats. Maximum allowed error is 0.0000001 m for the vertex and face comparisons. The test rejects the wrong datum and diagonal. A corrupt replacement and an aborted upload preserve the previous publication. Reload and disposal invalidate old handles. Four isolated mutations (datum, triangle branch, disposal and publication) turned the tests red.

For a release use `pnpm data:bake` and `pnpm build`. The candidate needs its own camera-test build with the same pin as [the runtime](port-runtime.md). No running track or train appearance changes here.

The focused run passed 190 tests and skipped the unrelated legacy tile index case. TypeScript, fresh bake, ordinary build and camera-test build passed. The ordinary preview generator emitted local API proxy warnings and wrote 253 entries. On Studio Chrome, Low and High both returned scene Y −65.4 at (1460, −6550), −64.1 at (2030, −7615) and −62.6 at (3330, −7700). Both released all samplers and invalidated the retained eastern handle on the return to mounted R16 at (1000, −6400), within 1 m with no pending target. These are functional checks, not device or timing gates.

PR 2 estimate 6 / 9 / 14 h. Actual 11:13:25–11:31:40 EST, 0.30 h wall including 0.12 h diverted to the opening review and 0.09 h waiting on the performance lock. About 0.09 h on PR 2 including 0.03 h waiting on builds. The separate join-line check and continuation research overlapped the lock wait.
