# Stranded-work check

Refs #1228. Branch `samsolomon/stranded-work-check`. The lead owns the PR and the launchd proof run.
Run the tests with `/usr/bin/python3 -B -m unittest discover -s tools -p test_stranded_work.py -v`.
The fixtures use temporary worktrees and a bare remote, with GitHub responses supplied by the tests.

The audit uses cached tracking refs for remotes other than `origin`. The fetch preserves tracking
refs for branches deleted upstream. Missing or prunable worktrees are reported alongside the other
findings, and their registered detached HEADs are checked for unpushed commits. A deleted file gets
the mtime of its nearest surviving ancestor, including a file that replaced a directory. The live
audit reached exit 1 in 24.21 seconds on the shared checkout. The
deadline is 75 seconds total and 40 seconds per Git or GitHub call.
The parked allowlist starts empty because the documented parked examples lacked a verified current
tracking issue. An allowlisted branch whose issue is closed appears in the run log, and in the
terminal report when there are findings. Optional Orca parent lookups use the local CLI when available.

After merge and coordinator approval, render the template from the merged main checkout and load
it as a user LaunchAgent, following the script header. Confirm `gh` is authenticated as the account
that owns that LaunchAgent. Run `launchctl kickstart gui/$UID/com.simatlanta.stranded-work`, wait
for it to finish, then run `python3 tools/stranded-work.py --status` from the merged checkout.
Check that the timestamp is newer than the kickstart and inspect the latest record in
`~/Library/Logs/sim-atlanta-stranded-work.log`. Exit 0 or 1 in that record confirms a completed
audit. Exit 2 records the failure to resolve before relying on the schedule.
