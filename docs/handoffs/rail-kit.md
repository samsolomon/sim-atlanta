# Rail kit · K3 · 24 December

Astra owns `samsolomon/rail-kit-k3`, stacked on [#1241](https://github.com/samsolomon/sim-atlanta/pull/1241) at 9638859b5. Code reviewed at 5868ec019. Studio lead owns integration. Refs #1157, #1228.

* [Approach](../log/rail-kit-k3/approach-day.jpg), [plan](../log/rail-kit-k3/plan-day.jpg), [crossing](../log/rail-kit-k3/frog-day.jpg), [night](../log/rail-kit-k3/frog-night.jpg), [camera poses](../log/rail-kit-k3/cameras.json). Original PNGs and controls.json are in the Studio rail-kit-k3 reports directory.
* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&clean&kit=junction&whole&q=low`. Add `&before` for the through lines alone, `&night=1` for night or switch to `q=high`.
* Kit TypeScript and 70 tests in each runner. The paired panels cost 972 High or 136 Low triangles in one colour draw. [Matched City controls](../log/rail-kit-k3/controls.json) and [manifests](../log/rail-kit-k3/manifests.json) use the same staged inputs. No production import, data rebuild or deploy needed.
* [References](../../web/scripts/rail-kit/references.md). The study simplifies the mapped legs to tangents. Only the two 400 Line ways have bridge tags here. Leave North Line height and station boarding faces unassigned.

Next is K5, the at-grade, open-cut and covered station kit. Keep the [R16 admission condition](../../web/scripts/rail-kit/low-budget.md) for B1.
