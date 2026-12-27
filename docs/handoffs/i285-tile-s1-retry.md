# S1 backing failure · #1259

The tile worker owns branch `i285-tile-s1-retry` on the #1260 draft. It includes the three commits of #1262. Once #1262 lands, retain only the study changes when restacking. The study remains off in the default build.

The City loader retries only missing inputs while a row is wanted. The study lets the pending R16 destination through after one failed retry, or immediately on a terminal error. If the loader cannot start, the existing selection clock limits waiting for colour to 15 seconds. Both paths still require a ready placeholder before unmount. Returning to S1 cancels the handover. A visible row can regain colour after the camera arrives.

For a local strip preview, run `node web/scripts/tiles/far-failure.mjs http://127.0.0.1:5527 low` and repeat with `high`. The fault injection applies only to the disposable test page. Run `cold-link.mjs` with the same arguments for the clean controls. The study build uses the existing tile and strip inputs. Rebuild transport with `pnpm data:bake` and then `pnpm build` for the production retry. No release or flag change here.
