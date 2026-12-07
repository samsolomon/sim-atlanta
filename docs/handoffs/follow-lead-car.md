# Follow stays on the lead car through tunnels

Branch `follow-lead`. Web only: needs a `web/dist` rebuild and redeploy; no data, bake or worker change.

- `Fix.aim` (city/vehicle-follow.ts): where each car is, cover or not. The camera frames it; `cars`
  (drawn) still decides the phase and status words.
- `CityTrains.followCars` and `CityFreight.followCars` supply it. `CityFreight.leadAt` is gone.
- The North Line's own cars override CityTrains' places where it draws them.
- Brookwood, streetcar, Norcross freight and buses have no tunnel and send no `aim`: unchanged.
- The status can read "Following train" while the lead is hidden and rear cars still show.
- Screenshot: `docs/log/2026-12-06-follow-lead-portal.jpg`.

## Merged

#866 merged as `6c7e3faca` (head `810fb2690`). Web only; ships in r33.

## Known follow items

The coordinator accepted these on 2026-12-06 as out of scope. The first two behave this way without
#866 too.

- At a board edge, follow ends when the last car's centre leaves the board, not its last metre
  (`VehicleFollow.frame`, `inside`).
- Where a drawn alignment ends, the camera steps about 18 m: `CityTracks.locate` holds the train at
  the end, then drops it.
- Blue eastbound in the Five Points east cut still has a 9 m step (and an 8 m one) near the mouths
  (timetable trip `marta:trip:4-49800-20261120`, 80 s and 87 s after 13:58 on 2026-11-20).
