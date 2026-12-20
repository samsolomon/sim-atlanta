# 2027 F-150 in City High traffic

Refs #1177. City uses the 2027 XLT SuperCrew 5.5 ft and XL Regular Cab 8 ft traffic meshes from #1183. Their compact buffers contain 994 and 986 triangles, respectively. All High layers retain the seeded 75% XLT and 25% XL-eligible mix from the previous pickup. The XL keeps its mostly white fleet palette even when the draw budget calls for the XLT body. Both bodies use the 5.893 m XLT envelope for queue spacing and collision checks.

The renderer first computes the layer's electric draw plan. The XL may take one batch if it replaces every pickup visible in the layer or if a distant hatch or van batch can fold into the SUV batch without increasing that plan's draw count. The existing traffic material supplies paint, brake lights and fade to both trims. Low keeps its existing fleet.

[Downtown day](../log/f150-city-swap/downtown-day.jpg) · [Downtown night](../log/f150-city-swap/downtown-night.jpg) · [Midtown day](../log/f150-city-swap/midtown-day.jpg) · [Midtown night](../log/f150-city-swap/midtown-night.jpg)

The PR records the interleaved High east walk medians and the other paired Studio measurements against merged #1177. A normal web rebuild ships the change. The coordinator owns the merge decision.
