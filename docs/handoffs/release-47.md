# Release 47 candidate

Integrator handoff. Cut from main `3a8189728` (merge of #960), tree `bb0e05a0137bedea570af5e57e5bd9ae4182ee1a`; main had not moved. Package: `~/Developer/releases/sim-atlanta-release-3a818972/` and `.tar.gz` (sha256 `d3d00e050fdf6e1d508314e4ef93f9a53d519ca5a20063d7d4bae1353c7467ad`). Release 46 (Worker `f63ebe25-16ba-46c8-88b7-719792d60b7a`, frozen dist `~/Developer/releases/sim-atlanta-release-3c938f49/web/dist`) is the control and rollback. The coordinator deploys.

Everything is in the package's `RELEASE.md` and `smoke/`. Open points for the coordinator:

- **Amtrak:** built with `22b11ef790fe` (published 2026-12-11 16:00 GMT); `main` still pins `cb0b63a41bb1` until [#961](https://github.com/samsolomon/sim-atlanta/pull/961) merges (one field, not merged; Grok MERGEABLE on `89798235`, CI passed). Train 220's Thursday service was renumbered; no run date changed.
- **Perf:** both stop rules clear (Low east-walk peak heap 350 MiB, peak geometry 174.6 (highest Low entry 185.5, Low R16); Low north last area 30,651 ms, load task 116 ms). One new target miss: Low board traffic mean 0.691 (target 0.6, release 46 0.491), read once.
- **Not reproduced:** the close-up of a far S8's two outer ends (only #960's own stills); the whole-Parkway far-S8 view is in the package.
- A16 gate did not run (phone away); commands against release 46 are in `A16.md`.
