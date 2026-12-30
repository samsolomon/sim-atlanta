# Divided junctions on High

Traffic owns `samsolomon/traffic-divided-junction`, from `9d474425a`. Rebuild the camera app. No strip bake, pin change or publication. Low stays off. Locations are mapped, signal timing and cars illustrative.

On the base, the new regression found Lenox 134° on 2716,−10749 instead of 2737,−10723. The 330° approach was green while 134° was red. Keep the original 25 m clustering and the first physical stop on each approach. Give the divided crossings below one clock each after resolving turns. Retain the redundant stop's time offstage so the 302-slot deal stays unchanged.

## All candidate pairs

I checked 120 distinct approach records at 58 controllers against the pinned November 18 Overture centre lines. Include different clocks if either their centres or their rounded stop positions are within 46 m and bearings are within 30° of opposite or perpendicular. Numbers below are bearings clockwise from north. Repeated turning trips at the same stop count once.

| First key | Second key | Bearing pairs | Decision |
| --- | --- | --- | --- |
| 1720,−10659 | 1728,−10698 | 221/41, 41/221 | Separate Lenox stops at the Tower Place access and next secondary access. Both directions have consecutive stops. |
| 2069,−9518 | 2077,−9456 | 337/157 | Separate staggered East Paces Ferry legs on Piedmont, 63 m between centres. |
| 2077,−9456 | 2101,−9442 | 157/337 | Same East Paces Ferry crossing of divided Piedmont. Keep first key. |
| 2143,−9315 | 2168,−9298 | 158/341 | Same Peachtree Drive crossing of divided Piedmont. Keep first key. |
| 2168,−9298 | 2174,−9240 | 341/167 | Peachtree Drive and Pharr Road, separate. |
| 2179,−8600 | 2180,−8635 | 182/2, 0/180 | East Wesley and Darlington, separate 35 m apart. |
| 2424,−10978 | 2440,−10991 | 102/286 | Same Phipps Boulevard crossing of divided Lenox. Keep first key. |
| 2716,−10749 | 2737,−10723 | 134/330, 134/36 | Lenox at Peachtree. Keep second key. |
| 2716,−10749 | 2748,−10767 | 134/218, 134/38 | Same junction. Use 2737,−10723. |
| 2737,−10723 | 2748,−10767 | 330/218, 330/38, 36/218 | Same junction. Keep first key. |

The five reassigned keys leave 53 controllers. Lenox uses axis 0 and Peachtree axis 1. The two Peachtree heads looking northeast were successive stops on one course. The second is redundant. The High return fixture now peaks at 56,100 profile bytes and 1,876,853 bytes including replacement and margin.
