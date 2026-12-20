# Model Y Premium in City High traffic

Refs #1182. The illustrative High SUV mix assigns 5% of slots to the 2026 Model Y Premium using the Lab's compact City buffers. A deterministic phase hash leaves R2 and robotaxi assignments intact. Low keeps its existing fleet.

The Model Y shares the R2 layer's instanced mesh, matrix, paint, brake and fade buffers. Capacity is the larger of the two candidate counts. Each has its own body geometry. A visible R2 takes priority when both would use the shared mesh. The Model Y can take the batch when the existing draw plan has room. A work pickup keeps its earlier priority.

[Downtown day](../log/model-y-city/downtown-day.jpg) · [Downtown night](../log/model-y-city/downtown-night.jpg) · [Midtown day](../log/model-y-city/midtown-day.jpg) · [Midtown night](../log/model-y-city/midtown-night.jpg)

The PR records the paired Studio results. A normal web rebuild ships the change. The coordinator owns the merge decision.
