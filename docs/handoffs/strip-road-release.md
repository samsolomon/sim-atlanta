# The far GA 400 road drops its arrays after upload · 29 December 2026 · Refs #1309

Branch `samsolomon/strip-road-release`, from `main`. Strip only, so visitors see no change.

**What it does.** `StripRoad` frees its five vertex arrays once the graphics card has them, with the same helper as the houses. The index lists are now a copy. As views they kept the whole packet in memory.

**What it saves.** 21 bytes a point in the page's memory. With 25,859 points of road that is about 0.54 MB, and with the small crossings (2,920 points more) about 0.60 MB. The index lists stay: the road changes them as the view moves.

**After a lost graphics context** the road hides, takes its packet again and shows (`StripRuntime.watchContext`, called from City through the bridge).
- If the context goes before the first upload, the arrays are still in memory. The road keeps them and asks for nothing.
- It asks for the packet it was built from, so each tier gets its own road back even if the index holds two.
- One reload runs at a time, however often the context is lost.
- A failed request is tried again every 5 seconds, past the browser's cache. If the server no longer has the file (404 or 410), it stops, and the road stays hidden until the page is loaded again.

**The budget.** `roadCost` is unchanged: the road is still admitted at its full price.
- **First load:** the full charge stays until all five arrays are uploaded. Then `Selection.lower` gives back 21 bytes a point: 543,039 at 25,859 points, 604,359 at 28,779.
- **Restore:** a ticket of its own, `road-restore`, taken before the request and held until the next upload is complete. It is the packet plus 3 bytes a point. The index lists stay in memory, so there is no second copy to pay for.
- **No room:** the bridge drops the near squares, as it does for another area, and the road waits until the ticket fits. The near squares are asked for again once the road is uploaded.
- Until its upload the road is drawn wherever the camera looks. Off screen it would never be uploaded, and would keep its charge.

**Who else reads the arrays:** nobody. The mesh takes no raycast, orbit height comes from the pin, its bounds are worked out in the constructor, and the performance probe's hash is recorded before the arrays go.

**Checked**
- `strip-road.test.ts` and `runtime.test.ts`: the charge after four and five uploads, a loss before the upload, repeated losses, a full budget, a failed request and a missing file. Each was seen to fail with its part of the code broken.
- `web/tests/road-upload.test.ts`, in Chrome with a real renderer: sharper squares drawn from freed points, no GL error while the context is empty, and the same picture after the restore.
- `web/tests/road-context.test.ts`, in City itself. It compares the road's own pixels before and after a real context loss. **CI skips it,** because it needs a strip build:

```sh
CITY_STRIP_ROOT=<overlay from strip_road.py> CITY_STRIP_ROAD=1 pnpm --dir web exec vite build \
  --config scripts/tiles/candidate.config.ts --mode camera-test --outDir <app>
cp -R <overlay>/strip <app>/
cd web && CITY_STRIP_APP=<app> npx vitest run tests/road-context.test.ts
```

**Not checked:** a phone.
