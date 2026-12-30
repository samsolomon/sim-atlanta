# Buckhead graded cars and board edges

29 December 2026 · Refs #1309

`tiles/buckhead-car.ts` exports `branchPose` and `branchVisibility`.
Supply the branch's signed clock line and side. Sample each bogie and the
Follow target with the same pose function. Its tangent is northward and
its heights are already in City metres. The caller owns travel direction.
Use the existing approach grade south of the signed branch. The endpoint
extension seats a bogie outside the drawn edge while its car is partly visible.

Visibility takes one chord in rear-to-front order. The ranges give the
car fractions to emit, including a tail alone on board. An empty result
puts the car off board. The covered stretches start at the Lindbergh hood
back and the two Lenox dark faces. The Lindbergh bore ends at the individual
north hood backs, 0.412 m apart in z. The same ranges work on return after
reversing the endpoints. Red clips at z −11300 and Gold at x 3500. The
rail owner applies the result to rendering, pick and Follow, and publishes
the explicit board-edge state once the consist has no visible cars.

The suite checks both bogies and the centre of each of six cars across
Canterbury in each travel direction, on all four tracks, at 5 m sweep
increments. Railhead height agrees within numerical precision and x
within 0.5 mm on the clock line. Board edge tests include a fully visible
car, partial cars facing either way and a fully off-board car. It also
tests the staggered hood transition and both oblique Lenox dark faces.

At Lenox, measure u toward the station from each dark face. The original
four track centres reached 1.899–3.450 m under the lid. The closest steel
edge reached 0.910 m inside, but the southwest outer ballast corner ended
0.177 m outside. Extending that cut 0.2 m north in z puts the full width
inside. Visibility still follows the same faces. Check the last visible
wheelsets there during the mounted sweep. The lead owns wiring,
combined budget checks and the mounted day/night High and Low views.
The module creates no geometry, materials or shader programs itself.

The two [station proof sheets](buckhead-station-adapter.md) use the graded
head and bogie pitch for the scale cars. The Lenox cutaway shows the
southwest covered grade. The 40 targeted rail tests and web type check
passed on the integration base `b50f8ada1`.

On pinned bake 2, local grading and data regeneration passed. The strip-on
camera-test build completed in 4.72 s. Nineteen focused tests passed,
including the final berth rerun and the pinned terrain vertex, face and
seam check. Neither new module has a production importer at these heads,
so the branches add no startup work with the strip off.
