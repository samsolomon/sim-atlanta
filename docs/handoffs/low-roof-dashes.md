# Low's dashed roof edges at night (2026-12-10)

PR #950, not merged. Next: the coordinator's check and go; whether this shared-shader change needs
an iPhone run is also theirs.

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

Stills: `docs/log/low-roof-dashes/`. Stills and pixel diffs were taken at `a54202baa` plus the fix,
before #948 merged in; the gates below ran after it.

The winding evidence is the scene JSON (now tested) and four probed camera loads on each tier.
Footprints built in code that none of those loads drew were not probed.

**Gates** (on `7e5536c86`, main with #948 merged in): `pnpm test:release`, tsc and `pnpm build`
pass; `pnpm test:perf` passes with 0 retries. Low east walk: heap peak 349 MiB (limit 351),
geometry peak 174.6 MiB; highest Low geometry 185.5 (`low-r16`, under 190). High night board 478
draws; High programs 95 default, 93 board (unchanged, already inside the reserve). The first
`test:release` run failed once because Chrome did not report its DevTools port in
`camera-input.test.ts`; it passed alone and in the full rerun.

Over target in that run, all passing and not compared with base: texture memory (Low and High),
High board triangles 2%, `low-north` load task 200 ms (target 150) and last area 1%, `low-r16`
heap 343 MiB (target 340).

**Release.** No pipeline or data change. A web rebuild and the usual `data:bake` (the downtown
streets bake fingerprints all of `web/src`).

**Left over.**

- From reading `generic-v2.ts` (the heights were not measured separately), High has the same fault where a building is 6–12 m (parapet, no cap) and under Shop's 0.6 m cap.
  With the switch forced on, High changes about 480 more pixels at the S9 camera and 280 at the
  downtown one. Turning it on is `darkBacks: true` in `world.ts`; not done, as High had to stay put.
- The window pattern itself is still on Low's parapets, unlit: a faint stipple at night and pale
  dashes along some roof edges by day, as before. This change only removes the light.
- On Low the outer face of a parapet still takes the window pattern, since no cap covers it. At
  Sam's view it shows as one small lit wedge in the roof notch.
