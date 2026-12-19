# Russell guardhouse · #1127 and #1061

District owner · `samsolomon/russell-guardhouse`. The existing booth now
sits on the last flat section of D73. Its position and height are inferred.
The stop line and retained pad are unchanged. The downtown transport bake
includes the Russell source in its code fingerprint even though its geometry
is unchanged. Run `pnpm data:bake` and `pnpm build`. Deploy or roll back
the matching data and web app together.

[Driveway](../log/russell-guardhouse/driveway-high-13.jpg) · [Pad](../log/russell-guardhouse/pad-high-13.jpg).
Use `?view=city&clean&dev&mindist=5&cam=-430,29,33,72,28` on a dev server.
The captures use scene coordinates, looking from (−445.6, 1.3, 52.8)
to (−429.9, −1.45, 29.2) and from (−443, 8, 34) to (−430, −1.5, 29).
Check all four corners against the baked pad when changing the end wall.
