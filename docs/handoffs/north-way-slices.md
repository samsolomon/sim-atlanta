# Northern track opening, 1 January 2027

Refs #1309. The loading owner carried the support and section work from `samsolomon/rail-yield-1601` at `615540cda` into `samsolomon/north-way-slices-r96`. Code `7d83f8dfd` on `dd4685fdc` has the same patch as `882dcf5` on R96. Rebuild the transport bake and web bundle. No new assets or ceilings.

The R96 Low Brookwood release interval of 744.3 ms included two consecutive tasks. The unminified replay put 257 of 339 samples in the first task's pre-upload callback, 80 in Gold clearance and 177 in northWay. The strip ticket now keeps the road positions through the final check. Cancellation closes the generator before upload. No partial way is published.

A16 Chrome, cold Low, 1300,−6000,0,55,370, 4 January at 14:00 Eastern, 0.001×. Alternating orders, starts within 0.1 °C. Station, R16 and last mount are seconds from navigation. The gap is the longest frame interval. The slice is measured inside the rail builder.

| Pair | Build | Ready | Station | R16 | Last | Gap ms | Slice ms |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | R96 | 6.294 | 11.368 | 23.620 | 47.195 | 733.3 | — |
| 1 | Sliced | 7.793 | 13.831 | 26.389 | 56.030 | 388.9 | 31.0 |
| 2 | Sliced | 6.745 | 12.127 | 23.822 | 49.347 | 355.5 | 29.9 |
| 2 | R96 | 7.134 | 11.962 | 23.283 | 50.736 | 711.2 | — |

Hold for the post-assembly task and timing spread. Both slices meet 50 ms. Only pair 2 meets the one-second mount allowance. Both frames still exceed 300 ms. Low and High fixture SHA-256 hashes matched the unsliced arrays, including unused colour capacity. The runtime test pins the Low hash.
