# Ponce City Market stills: cameras

All with `?east=1`, `speed=0.001`, clear sky, `t=2026-11-20T14:00:00-05:00` (day) or `T23:30:00-05:00` (night),
`q=high` or `q=low`, dev server. `cam=x,z,bearing,tilt,distance`.

| Name | Camera | Notes |
|---|---|---|
| oblique | `2420,-2070,30,55,500` | sunlit courtyard faces; the tone check crops come from here |
| north | `2400,-2125,180,40,260` | north facade and tower base, from Ponce de Leon |
| east | `2455,-2040,250,38,260` | the east face of the east wing and the parking ramp |
| eye | dev only: `window.__setView(180,60,100,2409,-2142)`, then `__cityDev.camera.position` at x 2412, z −2275, 1.6 m over the ground there, `lookAt(2409, ground+32, −2142)`, `zoom 0.32`, `controls.update` replaced by a no-op | eye level, 133 m north of the tower, up the one clear sight line between neighbours (x 2403–2421). The City lens is narrow, so zoom 0.32 is needed to see the facade |

The tower reads about five window rows above the parapet in the eye view (the NRHP photo: about 5.5).
