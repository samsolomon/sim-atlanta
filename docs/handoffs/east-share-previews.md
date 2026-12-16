# East strip share previews (R53)

Branch `samsolomon/east-share`.

- Six cameras added to `web/src/ui/share-cameras.json`; a camera with x > 1800 is rendered in the `?east=1` load.
- `web/src/ui/share.ts` keeps `east` in shared links. The flag and its default are unchanged.
- Without `?east=1`, an east camera is clamped onto today's board (Inman Park opens downtown; Morningside opens
  in Old Fourth Ward). A bare `/s/<name>/` page opens a random opening shot, for every place, as before.
- So until the flag is dropped, only a link carrying `east=1` shows an east place. A Map link from any page to
  one of the six now previews its City picture.
- Existing pictures: main's renderer and this one agree within 0.05% of pixels on the same data. Against live,
  atlantic-station, castleberry-hill, default, downtown, summerhill and three views differ by 0.1-0.9%, the same
  under main's renderer. Nothing picture-related is committed except the composite in `docs/log/`.
- Needs a rebuild of `web/dist` (`pnpm build`); the build has one more City load. CI does not render previews.
- Not included: Ormewood Park and Lindridge/Martin Manor (under 10% on the strip), landmark "views" for the east.
