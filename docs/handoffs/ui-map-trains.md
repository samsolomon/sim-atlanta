# 2D Map timetable trains (audit r51, finding 2)

**Cause.** `icon-halo` drew nothing around the train mask (a hard-edged canvas image, not a
distance field), so a timetable train was a plain white capsule.

**Fix (`web/src/map/trains.ts`).** Timetable and inferred trains have their own layer and a
full-colour image per service colour: white casing, thick service-colour rim, white body. Live
trains keep the solid tinted mask and draw above them. Solid = live, outlined = timetable.
City rail and streetcar are blue, the Crescent violet. No freight trains are drawn on the 2D
Map (freight is rust lines only); a rust image is registered in case one ever is.

**Checked** in headless Chrome at 1440 and 390, zooms 9–17.5, day and night palettes, a
selected train, and the real present with live MARTA (proxied from the live site). Stills:
`docs/log/ui-map-trains/`. Test: `web/src/map/trains.test.ts`.

**Not done.** No selection ring (audit finding 7). The Key has no solid/outlined row.
Not checked on a real phone or GPU.

**Deploy.** `pnpm build` only; no data or worker change.
