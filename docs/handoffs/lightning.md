# Storm lightning

- A chosen Storm or a live thunderstorm (`Atmosphere.storm`, WMO code 95+). Heavy rain alone does not flash.
- City only. Wall-clock schedule, 8-20 s apart, so a sped-up clock changes nothing; the first flash comes
  after 3-8 s. A flash is one pulse, sometimes a second at half strength 0.6 s later: at most 2 in any second
  (`city/lightning.test.ts`). 35% of flashes show a bolt.
- Off with reduced motion, on a paused clock (`speed=0`, the Pause button) and under `?perf`, so stills,
  share previews (`perf=1&speed=0`) and timed runs repeat. `?perf` or dev only: `__strike(1)` holds a flash and a bolt for a
  still, `__strike(null)` releases it.
- Pinned clock: away from the present there is no live weather, so only a chosen Storm can flash. On a
  running pinned clock it does, on wall time; only `speed=0` counts as paused (`speed=0.001` does not).
- Checked on 45 s captures: no brightness rise with reduced motion or at `speed=0`; at `speed=600` the
  flashes still came 14-18 s apart.
- A bolt strikes only the board, never the studio table beside it; with no board in the far part of the
  view, that flash has no bolt. Branches end in the air and can sit over the table on screen.
  Open edges: while `south.bin.gz` or `east.bin.gz` is late or missing, an unbuilt row there still counts
  as board; at about 32 km and a flat tilt, a rare bolt's upper trunk could cross the far plane.
  Stills: `docs/log/ui/lightning-on-board/`.
- Deploy: web rebuild only. No data step or bake.
- Stills and clips: `docs/log/ui/lightning/`. Repro:
  `/?view=city&q=high&weather=storm&t=2026-11-20T22:00:00-05:00` (add `&speed=0` and `__strike(1)` for a still).
