# East strip share previews · R53

East-default owns the update to #1015 on `samsolomon/east-share`, stacked on the default switch.
The coordinator owns merge approval. Re-bake with `pnpm data:bake` and rebuild with `pnpm build`
to render previews. CI skips rendering. There was no Galaxy A16 run.

The six east neighbourhoods use their preview cameras for bare share paths. Explicit City cameras
win and Map links keep their hash. The share builder drops the legacy east switch. For the six new
pictures the renderer opens City with normal streaming and waits for the target row to settle.
The other 29 keep the existing non-streaming render. Ormewood Park and Lindridge/Martin Manor
remain outside this set because each has under 10% on the strip.

## Side-by-side check · 16 December

I fetched the live pages and followed each page’s preview URL, including the six that still pointed
at the downtown default. I compared all 35 regenerated JPEGs (1200 × 630) against those live pictures
and checked their generated HTML references. The [contact sheet](../log/2026-12-16-east-share-comparison.jpg)
puts live on the left of each pair. I found no missing roads, blocks or trees in the 29 existing
scenes. All six east places now show their own neighbourhoods.

The table counts a pixel if any channel changed at all. Many pixels changed slightly across renders.
For the 29 existing scenes the mean absolute channel difference was 2.50–3.45 on a 0–255 scale.
The large differences in the other six are the intended change from the downtown fallback.

| Page | Live picture | Pixels changed | Mean channel difference / 255 |
| --- | --- | ---: | ---: |
| default | default | 90.961% | 3.4462 |
| ansley-park | ansley-park | 90.529% | 3.3411 |
| ardmore | ardmore | 90.425% | 3.1562 |
| atlantic-station | atlantic-station | 87.223% | 3.0310 |
| brookwood | brookwood | 89.653% | 3.1876 |
| brookwood-hills | brookwood-hills | 88.250% | 3.2050 |
| cabbagetown | default | 99.956% | 56.4232 |
| capitol-gateway | capitol-gateway | 85.153% | 2.5338 |
| castleberry-hill | castleberry-hill | 87.590% | 3.0874 |
| collier-hills | collier-hills | 85.944% | 2.5668 |
| downtown | downtown | 90.472% | 3.3932 |
| english-avenue | english-avenue | 86.167% | 2.7708 |
| georgia-tech | georgia-tech | 87.673% | 2.9335 |
| grant-park | grant-park | 90.163% | 3.1941 |
| home-park | home-park | 89.949% | 3.1984 |
| inman-park | default | 99.973% | 58.9881 |
| loring-heights | loring-heights | 89.289% | 3.2304 |
| marietta-street-artery | marietta-street-artery | 84.910% | 2.8544 |
| mechanicsville | mechanicsville | 86.854% | 2.9045 |
| midtown | midtown | 89.100% | 3.0110 |
| morningside-lenox-park | default | 99.952% | 57.9363 |
| oakland | oakland | 89.010% | 2.9534 |
| old-fourth-ward | old-fourth-ward | 88.559% | 3.2237 |
| piedmont-heights | piedmont-heights | 86.834% | 3.0382 |
| poncey-highland | default | 99.966% | 60.3650 |
| reynoldstown | default | 99.954% | 58.7821 |
| sherwood-forest | sherwood-forest | 88.357% | 3.1609 |
| summerhill | summerhill | 87.030% | 2.7892 |
| sweet-auburn | sweet-auburn | 88.006% | 3.0135 |
| virginia-highland | default | 99.960% | 55.7510 |
| view-five-points | view-five-points | 78.035% | 2.5042 |
| view-gulch | view-gulch | 80.110% | 2.9368 |
| view-capitol | view-capitol | 85.476% | 2.7312 |
| view-centennial | view-centennial | 79.726% | 2.8261 |
| view-connector-dusk | view-connector-dusk | 80.123% | 2.7651 |

## Link checks

All six bare paths matched their camera targets both on opening and after the target row settled.
Forcing `open=centennial` at Inman Park and `open=bofa` at Morningside/Lenox Park also left
both targets in place after ten seconds (3016, −800 and 2800, −4400). The eight share tests passed.
The Studio renderer produced 253 pages and 35 pictures. The preview harness initially opened
Map during Vite dependency setup. Reloading the same City URL let it complete the full render.
