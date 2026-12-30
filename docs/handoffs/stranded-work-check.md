# Stranded-work check

Refs #1228. Branch `samsolomon/stranded-baseline`. The coordinator owns the launchd proof run.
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

The daily check reads its baseline from
`~/Library/Application Support/sim-atlanta/stranded-work-baseline.json`. An override
from `--baseline PATH` takes precedence over `SIM_ATLANTA_STRANDED_BASELINE`. Keep it
outside every checkout. The default works with the existing LaunchAgent template.

From the merged checkout, run `python3 tools/stranded-work.py --seed-baseline` to save
the current local branches, remote branches, detached heads, and stale paths. Seeding
uses cached remote refs and queries GitHub for tracking issues and PRs. The daily run
continues to refresh `origin`. Repeat `--exclude-branch 'GLOB'` for branches with active
owners. Stale files in matching branch worktrees stay visible. Remote branches match
either the branch name or the remote-qualified name.
The seed prints counts and writes a private file with mode 600. Use `--force-seed` with
`--seed-baseline` only when you intend to replace the saved set.

The daily report and `--status` show the baseline date, the number of exact matches, and
how many saved items no longer qualify. A changed branch head or stale file mtime
reports again. Missing or prunable worktrees always report. Exit 1 means there are
findings to inspect. A missing baseline restores the full report.

To disable the schedule, run `launchctl bootout gui/$UID/com.simatlanta.stranded-work`
and remove the installed plist. Remove the baseline file to discard its saved findings
independently of the schedule.
