# The far GA 400 road drops its arrays after upload · 29 December 2026 · Refs #1309

Branch `samsolomon/strip-road-release`, from `main`. Strip only, so visitors see no change.

**What it does.** `StripRoad` frees its five vertex arrays once the graphics card has them, with the same helper as the houses. The index lists are now a copy. As views they kept the whole packet in memory.

**What it saves.** 21 bytes a point in the page's memory. With 25,859 points of road that is about 0.54 MB, and with the small crossings (2,920 points more) about 0.60 MB. The index lists stay: the road changes them as the view moves.

**After a lost graphics context** the road hides, takes its packet again and shows. It retries every 5 seconds while that fails. `StripRuntime.watchContext` does this.

**The ticket (`roadCost`) is unchanged here.** Its owner lowers it. While a context is being restored the arrays are back for a moment, as at the first load, so that peak still has to fit.

**Who else reads the arrays:** nobody. The mesh takes no raycast, orbit height comes from the pin, its bounds are worked out in the constructor, and the performance probe's hash is recorded before the arrays go.

**Checked**
- `strip-road.test.ts`: arrays gone, the index still changes, no list keeps the packet alive, `restore` puts the same values back.
- `web/tests/road-upload.test.ts`, in Chrome with a real renderer: drawn before and after the release, sharper squares drawn from freed points, nothing drawn and no GL error while the context is empty, and the same picture after the restore.

**Not checked:** a lost context in City itself, and a phone.
