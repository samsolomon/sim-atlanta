# Piedmont Driving Club handoff

Ported from the archived `study/piedmont-driving-club` (`0e1226cb`, in `~/Archive/sim-atlanta-worktrees-2026-11-26/all-local-branches.bundle`) onto main `854635989` as fresh commits, by the clubhouses-port worker. Not merged or rebased: the study branched from an old base. The granite ashlar commit it carried (`9aee57f0`) arrived with the Ansley PR (#860).

- **Carried:** `web/src/city/piedmont-driving-club.ts` and its dispatch line in `terrain/model.ts`; evidence in `docs/log/ui/piedmont-driving-club/` (new stills; the study's stills show the Nov 25 board and were dropped).
- **Changed for main:** night lighting raised (about half the windows lit, emissive 0.6) after Ansley's review showed the first port reading dark at night; the study's lit-pane occupancy was 0.11–0.26.
- **Cost:** one draw on the full-board frames (the painted shell is a hooked material), two at the club's own camera; programs unchanged. See the evidence README.
- **Deploy:** `web/src/terrain/model.ts` changed, so `pnpm data:bake`, rebuild and redeploy.
- **Open:** chimney positions are estimated from the 1938 photograph; the aerial shows white membrane decks inside the pitched edges that the pale caps only approximate; no night photograph of the street or wing windows.
