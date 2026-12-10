# Release 42 handoff

Release integration owner is the release42 worktree. The pushed `release42` branch is pinned to the tested source, `8ead539791b92662c9cfe651aefffa766978db1e`. PR #930 and the later release 43 items stay outside this candidate.

The frozen serve directory is `~/Developer/releases/sim-atlanta-release-8ead5397/web/dist`. The sibling tarball is 88,461,138 bytes and SHA-256 is `543f08aec853fb8905d2a50dbd5e57b9cce2ef4b45423fa2899bce3c4e25ce33`. Its 564 manifest entries passed verification after extraction. See `RELEASE.md`, `A16.md` and `smoke/` in the frozen package for commands, full metrics, stills and issues.

CI, the strict pipeline suite, the build, all 26 perf ceilings, both shader sweeps, 68 requested comparisons and local HTTP smoke passed their checks. Low east walk peaked at 351 MB heap and 175.2 MB geometry. Low north's last area loaded in 29,904 ms against the 30,000 ms target. The report records two web skips, same-build controls for isolated render differences and the input snapshot differences.

The coordinator owns the A16 gate and deployment, with release 41 as the control and rollback. If the A16 gate misses, the coordinator plans to revert #928 before deployment.
