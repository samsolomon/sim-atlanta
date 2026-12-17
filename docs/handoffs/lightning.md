# Storm lightning (stacked on the weather control PR)

- A chosen Storm or a live thunderstorm (`Atmosphere.storm`, WMO code 95+). Heavy rain alone does not flash.
- City only. Wall-clock schedule, 8-20 s apart, so a sped-up clock changes nothing; the first flash comes
  after 3-8 s. A flash is one pulse, sometimes a second at half strength 0.6 s later: at most 2 in any second
  (`city/lightning.test.ts`). 35% of flashes show a bolt.
- Off with reduced motion, on a paused clock (`speed=0`, the Pause button) and under `?perf`, so stills,
  share previews and timed runs repeat. `?perf` or dev only: `__strike(1)` holds a flash and a bolt for a
  still, `__strike(null)` releases it. A pinned clock that is running (`?t=` alone) does flash.
- Deploy: web rebuild only. No data step or bake.
- Stills and clips: `docs/log/ui/lightning/`.
