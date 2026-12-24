# Rail kit · K5 · 24 December

Astra owns `samsolomon/rail-kit-k5`, stacked on [#1242](https://github.com/samsolomon/sim-atlanta/pull/1242) at f923f18d8. Studio lead owns integration. Code checked at b86ffdea2. Refs #1157, #1228.

* [Covered](../log/rail-kit-k5/covered-day.jpg), [boarding](../log/rail-kit-k5/doors-day.jpg), [cut](../log/rail-kit-k5/cut-day.jpg), [grade](../log/rail-kit-k5/grade-day.jpg), [night](../log/rail-kit-k5/covered-night.jpg) and [camera poses](../log/rail-kit-k5/cameras.json). Studio rail-kit-k5 reports retain originals and controls.
* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Visit `/?view=models&dev&clean&kit=station&case=covered&whole&q=low`. Other cases use `case=cut&side&curve` and `case=grade`. Add `&reverse`, `&night=1` or `&before` as needed.
* Kit TypeScript and 88 tests passed, 101 including Georgia State checks. [City comparisons](../log/rail-kit-k5/controls.json) and [build manifests](../log/rail-kit-k5/manifests.json) use matched inputs. No production import, data rebuild or deployment needed.
* [References](../../web/scripts/rail-kit/references.md). Generic 210 m sections, 580–1,182 Low triangles including track. The [R16 admission condition](../../web/scripts/rail-kit/low-budget.md) remains open.

Send two daylight angles per site before K6/K7 details. Keep station assignments open until the evidence is resolved.
