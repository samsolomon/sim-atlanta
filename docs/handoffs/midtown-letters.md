# MIDTOWN letters at Midtown Green (#1059)

- Branch `samsolomon/midtown-letters`. Code: `web/src/city/midtown-letters.ts`, hooked in
  `city/piedmont-park.ts` (both tiers). No terrain or data change, so no bake or deploy step beyond the
  usual web build.
- Sources: [Midtown Alliance](https://www.midtownatl.com/post/popular-midtown-letters-make-comeback-at-new-14th-street-public-space),
  [WSB-TV](https://www.wsbtv.com/news/local/iconic-midtown-letters-return-atlanta-after-5-year-hiatus/MYA42YGDANCF7IEUCOZAKAGJOA/).
  Reported: seven letters, 8 ft tall, 24 in deep, plywood, northern edge of the Green, facing 14th Street.
- Photos (all daylight, on the Alliance page): a front view of the installation and a wide view from the
  lawn give colours, shapes, the 1230 Peachtree plaza behind and the path in front.
- Estimated: letter and stroke widths, band heights, colours, spacing, the pad, and the exact spot (about 10 m).
- Lighting: none seen in the photos; no night photo found. The letters are unlit.
- Cost: 800 triangles, 0 draw calls, programs unchanged (High 97, Low 82, day and night, before and after).
- Camera: `/?view=city&cam=534,-3721,0,62,150&t=2026-12-17T13:00:00-05:00`. Reads at 150 m; a colour
  stripe at 300 m.
- Stills: `docs/log/midtown-letters/`. The 90 m and 45 m views need `&dev&mindist=20`.
- Not run: `pnpm test:perf` (no new mesh, material or program) and `audit:ground`.
