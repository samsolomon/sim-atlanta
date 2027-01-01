# Phase A capture index

[Open the captioned 24-frame composite](comparison.webp). Rows group Downtown, Midtown and Buckhead, with High above Low in each group. The columns read 70°, 78°, 85° and 88° from vertical.

| View | Target x, z (m) | Bearing | Source stills in the Studio report |
| --- | ---: | ---: | --- |
| Downtown, Centennial Olympic Park | 286, −335 | 143° | `stills/downtown-high/`, `stills/downtown-low/` |
| Midtown | 640, −3150 | 250° | `stills/midtown-high/`, `stills/midtown-low/` |
| Buckhead, Red Line cut | 2165, −10530 | 0° | `stills/buckhead-high/`, `stills/buckhead-low/` |

Each source directory contains `70.jpg`, `78.jpg`, `85.jpg`, `88.jpg` and `poses.json`. The JSON records the launch query and measured 3D positions. At the fixed 400 m radius the eye was 136.8, 83.2, 34.9 and 14.0 m above the target, respectively. Local terrain at the eye can differ from terrain at the target.

## What the camera reveals

| Place | High | Low |
| --- | --- | --- |
| Downtown | Plain sky starts to show at 78°. At 85° it opens up above the buildings and the street reads through a narrow gap. At 88° façades cover more of the ground and the foreground trees enter the frame. | The same gap and occlusion. The closest foliage and roadway soften, with the façade outlines still legible. |
| Midtown | A foreground tower already covers the right side at 70°. By 85° the left tower closes in, leaving a narrow street view and a strip of featureless sky. At 88° foreground roofs rise into the frame. | The same obstruction and sky strip. Some foreground windows and balconies simplify, and the lower edges of the image soften. |
| Buckhead | At 78° the nearby façades fill the frame and hide the station. At 85° the façades still block the view. At 88° the hillside fills much of the lower frame. | Occlusion starts at the same angle. At 88° the terrain and walls fill the frame here too. |

No board edge was visible in these three bearings. The Buckhead images show line-of-sight occlusion. They do not establish whether the eye entered a building or crossed the terrain. Phase A measures still frames at one distance and one clock per location.
