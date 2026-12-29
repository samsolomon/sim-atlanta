# No ink between ground and ground on the Buckhead strip · 29 December 2026 · Refs #1309

Branch `samsolomon/strip-ink-banks`. Strip only: without the flag the ink shader's text is the same as before, and visitors see no change.

**What the dark dashes were.** The strip's ground has a node every 5 m. Where a steep bank crosses that grid at an angle, it becomes a row of small ridges. Each hides a little ground behind it, and the ink pass drew that as an outline.

**The change.** The strip's ground writes 2 into the scene's alpha, where everything else solid writes 1. The ink pass draws no depth line where a pixel and its four neighbours are all ground, unless the drop behind is large (a whole hill). Ghost trains use the same alpha with codes below 1. They used to clear it first; with the strip on they no longer do, so the mark survives.

**Cost.** No triangles, draws, textures or shader programs.

**Pictures.** [Before and after](../log/strip-ink/before-after.jpg).

**Tried first and dropped.** Telling a bend from an edge by the slope on each side. The dashes stayed and tree outlines broke up.

**Not checked.** A phone, a moving camera, snow, a followed train at night, and a ghost under the strip's own ground (its tunnels are not wired up yet). A new material that leaves less than 1 in the scene's alpha would show as a ghost while the strip is on.

**Deploy.** `pnpm data:bake`, then a rebuild of `web/dist`: the ground bake carries a fingerprint of the terrain code, and `terrain/model.ts` changed. No new strip bake.
