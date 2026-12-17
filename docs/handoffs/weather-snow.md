# City snowfall · 2026-12-16

Codex owns the surface change on `samsolomon/weather-snow`, code `8f4ab1475` against
`c3c328702`. Integrated weather-ui #1032 from main at `449ff3491`. The coordinator owns the release gate.
The control and confidence text are unchanged. The existing atmosphere maps WMO 71–77 to
0.7 snow. The shared weather control now handles `?weather=snow`. The temporary dev parser was removed.
The same eased value fades the surfaces even with reduced motion, snapping to zero below .001.

The mask covers mapped vegetation and lawn covers, plus upward style −1 faces in the
building facade shader. Independent bespoke materials and the extreme-distance unstyled
boxes are outside its scope. Plain lit batches include station fixtures and stay untouched.
No new geometry, textures, programs or budget edits. No pipeline data changes. Rebuild
the web app and refresh the downtown street bake with `pnpm data:bake` at release because
the fingerprint includes every site source. Both local builds used the stale-bake fallback.

## Views

Each pair is base on the left and head on the right. The links target the head dev server.
On base the harness supplied the same cloud 1, fog .4, rain 0 and snow .7 through
`__scene`. Stills pin the simulation, seed random placement and hold the shader time
uniform still to match flakes and grain. Each half is 1280 × 800.

- [High 14:00 150 m](../log/2026-12-16-snow/high-150.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,150)
- [High 14:00 420 m](../log/2026-12-16-snow/high-420.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,420)
- [High 14:00 full board](../log/2026-12-16-snow/high-board.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&open=board)
- [High 22:00 150 m](../log/2026-12-16-snow/high-night-150.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T22:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,150)
- [High 22:00 420 m](../log/2026-12-16-snow/high-night-420.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T22:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,420)
- [High 22:00 full board](../log/2026-12-16-snow/high-night-board.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T22:00:00-05:00&perf=silent&clean&speed=0&weather=snow&open=board)
- [Low 14:00 150 m](../log/2026-12-16-snow/low-150.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,150)
- [Low 14:00 420 m](../log/2026-12-16-snow/low-420.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,420)
- [Low 14:00 full board](../log/2026-12-16-snow/low-board.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&open=board)
- [Low 22:00 150 m](../log/2026-12-16-snow/low-night-150.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=low&t=2026-12-14T22:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,150)
- [Low 22:00 420 m](../log/2026-12-16-snow/low-night-420.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=low&t=2026-12-14T22:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1194,-4352,20,50,420)
- [Low 22:00 full board](../log/2026-12-16-snow/low-night-board.jpg) · [camera](http://127.0.0.1:5413/?view=city&q=low&t=2026-12-14T22:00:00-05:00&perf=silent&clean&speed=0&weather=snow&open=board)

## Targeted measurements

Production builds, 12 areas, December 14 at 14:00 and 22:00 ET. Low uses the 411 × 891
phone viewport at DPR 2.625 and High uses 1440 × 900 at DPR 2. Studio Chrome timings
are a single paired sample, not device measurements. The coordinator deferred the full
performance suite to release. Untimed counts use the perf harness with the three budget
openers and a subsequent snow override. Values without arrows were identical.

| View | Programs | Calls clear / snow | Triangles clear median | Triangles snow snapshot | Geometry MB clear / snow | Texture MB | Heap after GC MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 81 | 118 / 119 | 1,273,284 | 1,272,500 → 1,272,108 | 129.7 / 130.2 | 108.6 | 278 → 277 |
| High | 97 | 159 / 160 | 4,358,807 → 4,359,199 | 4,360,863 → 4,361,255 | 214.7 / 215.2 | 772 | 349 |
| High night | 97 | 176 / 177 | 4,365,216 | 4,365,218 | 214.6 / 214.6 | 772 | 349 |

The existing flake draw submits 2,500 points on Low and 6,000 on High. Other Low
budget readings were traffic samples 18.2 → 17.8, samples per Connector car 1.45,
traffic mean 0.317 → 0.261 ms and Connector 0.098 → 0.082 ms. The latter two are
incidental readings from the untimed count run. All measured entries were below ceilings.

Exclusive timing window, ms. The load proxy is renderer to first frame. WebGL CPU
time sums compileShader, linkProgram and getProgramParameter calls through the snow
sample. Drivers can compile asynchronously. Prewarm sums the main-thread steps including
first draws. Neither figure isolates GPU compilation.

| View | Clear p50 / p95 | Snow p50 / p95 | Load proxy | First render | WebGL CPU | Prewarm |
| --- | --- | --- | --- | --- | --- | --- |
| Low | 16.7 / 16.8 → 16.7 / 16.7 | 16.7 / 16.7 → 16.7 / 16.8 | 145 → 142 | 40 → 39 | 5.9 → 4.9 | 280.4 → 272.1 |
| High | 16.7 / 16.7 | 16.7 / 16.8 | 154 → 160 | 47 → 45 | 6.0 → 6.8 | 310.6 → 305.3 |
| High night | 16.7 / 16.8 → 16.7 / 16.7 | 16.7 / 16.8 → 16.7 / 16.7 | 155 → 153 | 53 | 6.0 → 6.3 | 327.3 → 337.4 |

A separate snow pass with the clock frozen removed the moving triangle deltas.
Low matched at 81 programs, 119 calls, 1,274,068 triangles and 129.7 MB. High
matched at 97, 161, 4,359,191 and 214.7 MB. High night matched at 97, 177,
4,365,918 and 214.6 MB.

## Checks and limits

94 focused tests, TypeScript and both Vite production builds passed. At exact weather
endpoints, 0 of 1,024,000 pixels differed per frame for clear, rain, storm, fog and
overcast on both High and Low. This comparison hid the controls, pinned camera and time,
held shader time and particle placement constant and set the weather easing factor to one
in both browsers. Ordinary timed transitions are not deterministic. For example, the
existing wetness code ignores changes under .01 and the radio tile can change between runs.
In a separate normal transition from snow to clear, High matched exactly after 15 seconds
and Low differed only within the radio tile. No new weather label or source was added.

Extra daytime views check [Lake Clara Meer](../log/2026-12-16-snow/high-300.jpg)
([camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=1600,-3500,30,50,300))
and [downtown rail](../log/2026-12-16-snow/high-900.jpg)
([camera](http://127.0.0.1:5413/?view=city&q=high&t=2026-12-14T14:00:00-05:00&perf=silent&clean&speed=0&weather=snow&cam=0,-100,0,55,900)).

## Review follow-up

Claude found two issues on `8448be1b9`. Both were confirmed. Hackney had a pale stripe
on every recessed sill. Only sheltered sill and slab underside quads now use the existing
plain-face base attribute as a shelter flag. The exposed parapet, ramp and parking surface
keep their dusting. The camera targets (690, 478) at 150 m with a 60° tilt. These comparisons
use the first snow implementation on the left and the corrected deck on the right.

- [0°](../log/2026-12-16-snow/deck-0.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=690,478,0,60,150)
- [90°](../log/2026-12-16-snow/deck-90.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=690,478,90,60,150)
- [180°](../log/2026-12-16-snow/deck-180.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=690,478,180,60,150)
- [270°](../log/2026-12-16-snow/deck-270.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=690,478,270,60,150)

City now clears the shared dusting uniform when the frame loop pauses or closes. The
browser regression test failed twice on the reviewed code, reading 0.521 after switching
to Models and 0.563 after closing City to Map. The same test passed with both readings
at zero and snowfall restored on resume. TypeScript and 108 focused tests passed.
The performance tables above cover the first implementation. The follow-up reuses
the same attributes and shader variants.

### Second review

Claude reviewed `bda40f5b0` and found three more cases. The steel garage builder
now marks its own 0.8 m covered ledges. New Realm and Krog supply the lowest exposed
height for their mixed batches. That keeps the market floor, tables and tunnel roadway
bare, while snow catches the market canopy, tunnel caps and the brewery's timber
canopy. Only plain faces change. The window shader still receives its original grades.
The corrected branch passed 118 focused tests, TypeScript and a production build.
The coordinator owns the final check after the two review rounds.

These views compare `bda40f5b0` on the left with the second fixes on the right.

- [Steel deck 0°](../log/2026-12-16-snow/steel-0.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=692,315,0,60,150)
- [Steel deck 90°](../log/2026-12-16-snow/steel-90.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=692,315,90,60,150)
- [Steel deck 180°](../log/2026-12-16-snow/steel-180.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=692,315,180,60,150)
- [Steel deck 270°](../log/2026-12-16-snow/steel-270.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=692,315,270,60,150)
- [Krog market](../log/2026-12-16-snow/market.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&east=1&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=2550,-377,180,60,150)
- [Krog tunnel](../log/2026-12-16-snow/portal.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&east=1&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=2566,52,159,75,150)
- [New Realm](../log/2026-12-16-snow/brewery.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&east=1&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=2722,-1688,106,66,150)
- [New Realm alternate](../log/2026-12-16-snow/newrealm.jpg) · [camera](http://127.0.0.1:5417/?view=city&dev&east=1&q=high&t=2026-12-14T14:00:00-05:00&clean&speed=0&weather=snow&cam=2724,-1684,32,75,150)
