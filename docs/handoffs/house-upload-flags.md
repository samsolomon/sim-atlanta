# House upload browser test · 29 December 2026

On `01130a896` the Mac Chrome probe failed in `Houses.buildingSteps` because the raw test page bypassed Vite's flag injection. The harness now transforms its HTML and waits for the page to finish loading before importing the probe. Visitor files are unchanged.

The untimed `house-upload-fix` run passed the real Chrome context-loss test, both build flag checks and the web TypeScript check. CI skips the browser test. The coordinator owns review and the PR for `samsolomon/house-upload-flags` following #1402.
