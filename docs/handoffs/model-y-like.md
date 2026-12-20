# Model Y-like crossover second pass

The Codex worker owns `samsolomon/model-y-pass2` for #1071 and #1168. The Lab uses the 2026 Model Y Premium AWD refreshed body. Silver, daylight and night are framed at matching cameras. [Stills, sources and dimensions](../road-electric-crossover.md)

The Lab mesh is 3,448 triangles with six draw calls and six shader programs. The optional 372-triangle mesh is exposed as `roadElectricCrossoverTrafficGeometry` for a future City caller. The existing Lab entry, paint names, and dimensions are stable.

The roof crown and raised hatch were checked against the calibrated trace at full size. The Lab and compact meshes both reach 1.624 m. The coordinator can merge #1175 once CI is green.
