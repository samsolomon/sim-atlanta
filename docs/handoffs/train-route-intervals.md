# Train route intervals · #1144

Codex owns `samsolomon/train-route-intervals`, based on `459f0e773`. Await coordinator
review before merging. See the [matched comparisons](../build-log.md#2026-12-19--a-freight-train-longer-than-its-map)
and the draft PR for the performance pairs.

Use `/?view=city&clean&q=high&t=2026-12-18T17:52:40.600Z&speed=0&cam=-605,-1300,6,63,335`
for the tank cars. At the same date use 17:42:25Z at `1000,556,60,60,375` (Low) for King.
For the Crescent use `730,-5735,42,55,490` at 13:33:31Z (High) or 07:05:35Z (Low).
Let the northern row mount.

Run `pnpm data:bake` and rebuild the web app. The transport bake fingerprints changed.
With staged data, run `pnpm --filter web exec vitest run src/city/route-interval.test.ts tests/train-edge.test.ts`.
The offline sweep uses the published bus boundary samples in `fixtures/bus-seams.json`.
It lists the downtown bus inset (#1152) and MARTA South Band (#1153) as KNOWN.
Keep the illustrative freight clock independent of loaded rows. The route reads the existing
mounted and distant rail signals. No changes to streaming or performance ceilings.
