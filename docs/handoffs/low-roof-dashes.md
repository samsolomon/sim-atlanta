# Low's dashed roof edges at night (2026-12-10)

**Cause.** `vignette/world.ts` zeroes `look.capH` on Low, so the window-styled shaft runs to the top
of the 1.1 m parapet. The building material is two-sided, so the inner face of a far parapet drew
lit window cells (`materials/facade.ts`). Keeping `capH` on Low removes the dashes; `&perf&pack=off`
does not, so packed normals are not involved.

**Fix.** `patchFacades(..., { darkBacks })`, set for Low in `vignette/world.ts`: a procedural wall's
back face emits no window light. A uniform, so no new program; no geometry. Day shading, authored
night faces and glow ranges are untouched. It relies on footprint winding (outer rings negative in
x,z, courtyards positive), now checked by `city/scene.contract.test.ts`.

**Checked** (matched frames, `nopass=grade`, base rendered twice; pixels over 32 levels):

| View | Low 22:00 | Low 14:00 | High 22:00 (base-to-base noise) |
| --- | ---: | ---: | ---: |
| Sam's Boulevard view | 2,903, none brighter | 0 differ | 0 (0) |
| East S9 camera | 2,735, none brighter | 0 differ | 18 (23) |
| Downtown camera | 1,098, none brighter | not captured | 50 (62) |
| Full board | 0 differ | no pixel over 32 | 0 (0) |

Stills: `docs/log/low-roof-dashes/`.

**Gates** (on `7e5536c86`, main with #948 merged in): `pnpm test:release`, tsc and `pnpm build`
pass; `pnpm test:perf` passes with 0 retries. Low east walk: heap peak 349 MiB (limit 351),
geometry peak 174.6 MiB; highest Low geometry 185.5 (`low-r16`, under 190). High night board 478
draws; High programs 95 default, 93 board (unchanged, already inside the reserve). The first
`test:release` run failed once because Chrome did not report its DevTools port in
`camera-input.test.ts`; it passed alone and in the full rerun.

**Release.** No pipeline or data change. A web rebuild and the usual `data:bake` (the downtown
streets bake fingerprints all of `web/src`).

**Left over.**

- High has the same fault where a building is 6–12 m (parapet, no cap) and under Shop's 0.6 m cap.
  With the switch forced on, High changes about 480 more pixels at the S9 camera and 280 at the
  downtown one. Turning it on is `darkBacks: true` in `world.ts`; not done, as High had to stay put.
- On Low the outer face of a parapet still takes the window pattern, since no cap covers it. At
  Sam's view it shows as one small lit wedge in the roof notch.
