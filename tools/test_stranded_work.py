import contextlib
from datetime import datetime, timezone
import importlib.util
import io
import json
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).with_name("stranded-work.py")
SPEC = importlib.util.spec_from_file_location("stranded_work", SCRIPT)
audit = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(audit)
NOW = datetime(2026, 12, 30, 13, tzinfo=timezone.utc).timestamp()
OLD = "2026-12-26T08:00:00+00:00"


class StrandedWorkTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name).resolve()
        env = patch.dict(os.environ, {
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_CONFIG_NOSYSTEM": "1",
            "SIM_ATLANTA_STRANDED_BASELINE": str(self.directory / "baseline.json"),
            "SIM_ATLANTA_STRANDED_ORCA": str(self.directory / "missing-orca"),
        })
        env.start()
        self.addCleanup(env.stop)
        self.repo = self.directory / "checkout"
        self.remote = self.directory / "remote.git"
        self.baseline = self.directory / "baseline.json"
        self.no_baseline = "0 older items in the baseline dated none · 0 resolved\n"
        self.log = self.directory / "audit.log"
        self.allowlist = self.directory / "allowlist.json"
        self.allowlist.write_text("{}\n")
        self.responses = {}
        self.git("init", "--bare", "--initial-branch=main", self.remote, path=self.directory)
        self.git("init", "--initial-branch=main", self.repo, path=self.directory)
        self.git("config", "user.name", "Test Author")
        self.git("config", "user.email", "test@example.invalid")
        self.git("remote", "add", "origin", self.remote)
        self.commit("story.txt", "base")
        self.commit(".gitignore", "ignored.txt\n")
        self.git("push", "origin", "main")

    def git(self, *args, path=None):
        return subprocess.run(
            ["git", "-C", path or self.repo, *args], check=True, capture_output=True, text=True,
            env={**os.environ, "GIT_AUTHOR_DATE": OLD, "GIT_COMMITTER_DATE": OLD},
        ).stdout.strip()

    def commit(self, name, contents, path=None):
        ((path or self.repo) / name).write_text(contents)
        self.git("add", "--", name, path=path)
        self.git("commit", "-m", name, path=path)
        return self.git("rev-parse", "HEAD", path=path)

    def remote_branch(self, name="quiet/topic", *, two_commits=False):
        self.git("switch", "-c", name)
        head = self.commit("feature.txt", "feature")
        if two_commits:
            head = self.commit("more.txt", "more")
        self.git("push", "origin", name)
        self.git("switch", "main")
        return head

    def gh(self, args):
        self.assertEqual(args[args.index("--repo") + 1], audit.REPO)
        return self.responses.get((args[0], args[args.index("--state") + 1]), [])

    def run_audit(self, *args, gh=None, now=NOW):
        stdout, stderr = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            code = audit.main(["--log", str(self.log), *args], root=self.repo,
                              allowlist=self.allowlist, now=now, gh=gh or self.gh)
        return code, stdout.getvalue(), stderr.getvalue()

    def last_run(self):
        return json.loads(self.log.read_text().splitlines()[-1])

    def test_clean(self):
        self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))
        self.assertEqual(self.last_run()["exit_code"], 0)
        self.assertEqual(self.last_run()["report"], "")

    def test_baseline_hides_all_four_categories_and_shows_in_status(self):
        remote_head = self.remote_branch()
        local_head = self.commit("local.txt", "unpushed")
        detached = self.directory / "detached"
        self.git("worktree", "add", "--detach", detached, "origin/main")
        detached_head = self.commit("detached.txt", "unpushed", path=detached)
        stale = self.repo / "stale.txt"
        stale.write_text("private contents")
        timestamp = NOW - 25 * audit.HOUR
        os.utime(stale, (timestamp, timestamp))

        code, out, err = self.run_audit("--seed-baseline")
        self.assertEqual((code, err), (0, ""))
        self.assertIn("1 local branches, 1 remote branches, 1 detached heads, 1 stale files", out)
        saved = self.baseline.read_text()
        for head in (remote_head, local_head, detached_head):
            self.assertIn(head, saved)
        self.assertNotIn(str(self.directory), saved)
        self.assertNotIn("private contents", saved)
        self.assertEqual(self.baseline.stat().st_mode & 0o777, 0o600)

        date = datetime.fromtimestamp(NOW).date().isoformat()
        summary = f"4 older items in the baseline dated {date} · 0 resolved"
        self.assertEqual(self.run_audit(), (0, summary + "\n", ""))
        self.assertEqual(self.last_run()["baseline"], summary)
        self.assertIn(summary, self.run_audit("--status")[1])
        self.assertEqual(self.last_run()["findings"], 0)

    def test_moved_branch_and_file_report_with_another_item_resolved(self):
        self.git("switch", "-c", "finished")
        finished_head = self.commit("finished.txt", "done")
        self.git("switch", "main")
        self.commit("local.txt", "old commit")
        stale = self.repo / "stale.txt"
        stale.touch()
        timestamp = NOW - 25 * audit.HOUR
        os.utime(stale, (timestamp, timestamp))
        self.assertEqual(self.run_audit("--seed-baseline")[0], 0)

        self.git("push", "origin", "finished")
        self.responses["pr", "open"] = [{"headRefName": "finished", "headRefOid": finished_head,
                                         "isCrossRepository": False}]
        head = self.commit("local.txt", "new commit")
        os.utime(stale, (timestamp - 1, timestamp - 1))
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn(f"main {head[:9]}", out)
        self.assertIn("    stale.txt\n", out)
        self.assertNotIn("finished", out)
        date = datetime.fromtimestamp(NOW).date().isoformat()
        self.assertIn(f"0 older items in the baseline dated {date} · 1 resolved", out)
        self.assertEqual(self.last_run()["findings"], 2)

    def test_seed_excludes_globs_and_requires_force_to_replace(self):
        self.remote_branch()
        self.git("switch", "-c", "active/local")
        self.commit("local.txt", "unpushed")
        override = self.directory / "override.json"
        args = ("--baseline", str(override))
        self.assertEqual(self.run_audit(*args, "--seed-baseline",
                                       "--exclude-branch", "active/*", "--exclude-branch", "quiet/*")[0], 1)
        saved = override.read_bytes()
        self.assertFalse(self.baseline.exists())
        code, out, err = self.run_audit(*args)
        self.assertEqual((code, err), (1, ""))
        self.assertIn("active/local", out)
        self.assertIn("origin/quiet/topic", out)
        code, _, err = self.run_audit(*args, "--seed-baseline")
        self.assertEqual(code, 2)
        self.assertIn("baseline already exists", err)
        self.assertEqual(override.read_bytes(), saved)
        self.assertEqual(self.run_audit(*args, "--seed-baseline", "--force-seed")[0], 0)
        self.assertEqual(self.run_audit(*args)[0], 0)

    def test_seed_keeps_stale_files_visible_on_excluded_branches(self):
        active = self.directory / "active-worktree"
        self.git("worktree", "add", "-b", "active/topic", active, "main")
        timestamp = NOW - 25 * audit.HOUR
        for directory, name in ((active, "active-notes.txt"), (self.repo, "old-notes.txt")):
            path = directory / name
            path.touch()
            os.utime(path, (timestamp, timestamp))

        self.assertEqual(self.run_audit("--seed-baseline", "--exclude-branch", "active/*")[0], 1)
        saved = self.baseline.read_text()
        self.assertNotIn("active-notes.txt", saved)
        self.assertIn("old-notes.txt", saved)
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn("    active-notes.txt\n", out)
        self.assertNotIn("old-notes.txt", out)

    def test_seed_rejects_repository_paths_including_symlink_aliases(self):
        other = self.directory / "other"
        self.git("worktree", "add", "--detach", other, "main")
        alias = self.directory / "alias"
        alias.symlink_to(other, target_is_directory=True)
        for directory in (self.repo, other, alias):
            with self.subTest(directory=directory.name):
                target = directory / "baseline.json"
                code, _, err = self.run_audit("--baseline", str(target), "--seed-baseline")
                self.assertEqual(code, 2)
                self.assertIn("outside the repository", err)
                self.assertFalse(target.exists())

    def test_missing_baseline_reports_the_original_findings(self):
        head = self.commit("local.txt", "unpushed")
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn(f"main {head[:9]}", out)
        self.assertIn(self.no_baseline, out)
        self.assertEqual(self.last_run()["findings"], 1)

    def test_early_failure_with_existing_baseline_is_logged_as_unread(self):
        self.commit("local.txt", "unpushed")
        self.assertEqual(self.run_audit("--seed-baseline")[0], 0)
        with patch.dict(os.environ, {"SIM_ATLANTA_STRANDED_GIT": str(self.directory / "missing-git")}):
            code, out, err = self.run_audit()
        self.assertEqual((code, out), (2, "baseline not read\n"))
        self.assertIn("git executable is missing", err)
        self.assertEqual(self.last_run()["baseline"], "baseline not read")
        self.assertIn("baseline not read\n", self.run_audit("--status")[1])

    def test_seed_uses_local_date_when_utc_is_already_tomorrow(self):
        evening = datetime(2026, 12, 31, 1, tzinfo=timezone.utc).timestamp()
        try:
            with patch.dict(os.environ, {"TZ": "America/New_York"}):
                time.tzset()
                code, out, err = self.run_audit("--seed-baseline", now=evening)
        finally:
            time.tzset()
        self.assertEqual((code, err), (0, ""))
        self.assertIn("0 older items in the baseline dated 2026-12-30", out)
        self.assertEqual(json.loads(self.baseline.read_text())["created"], "2026-12-30")

    def test_unpushed_local_branch_and_detached_worktree(self):
        head = self.commit("local.txt", "unpushed")
        other = self.directory / "detached worktree"
        self.git("worktree", "add", "--detach", other, "origin/main")
        detached = self.commit("detached.txt", "unpushed too", path=other)
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn("Unpushed commits", out)
        self.assertIn(f"main {head[:9]}", out)
        self.assertIn(f"(detached) {detached[:9]}", out)
        self.assertIn("worktree detached worktree", out)
        self.assertNotIn(str(self.directory), out)

    def test_stale_dirty_and_untracked_names_only(self):
        other = self.directory / "dirty-worktree"
        self.git("worktree", "add", "-b", "dirty", other, "main")
        for name in ("story.txt", "untracked\nfile.txt", "ignored.txt", "fresh.txt"):
            path = other / name
            path.write_text("private file contents")
            timestamp = NOW if name == "fresh.txt" else NOW - 25 * audit.HOUR
            os.utime(path, (timestamp, timestamp))
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn("Stale files", out)
        self.assertIn("dirty-worktree", out)
        self.assertIn("story.txt", out)
        self.assertIn(r"untracked\nfile.txt", out)
        for hidden in ("private file contents", "ignored.txt", "fresh.txt", str(self.directory)):
            self.assertNotIn(hidden, out + self.log.read_text())
        self.assertEqual(self.last_run()["findings"], 2)

    def test_tracked_directory_replaced_by_file(self):
        parent = self.repo / "deck"
        (parent / "support").mkdir(parents=True)
        self.commit("deck/support/base.txt", "original")
        self.git("push", "origin", "main")
        shutil.rmtree(parent)
        parent.write_text("replacement contents")
        timestamp = NOW - 25 * audit.HOUR
        os.utime(parent, (timestamp, timestamp))
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn("    deck/support/base.txt\n", out)
        self.assertNotIn("replacement contents", out)

    def test_stale_remote_branch(self):
        head = self.remote_branch()
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn("Stale remote branches", out)
        self.assertIn(f"origin/quiet/topic {head[:9]} · 4d 5h", out)
        self.responses["issue", "open"] = [{"title": "Tracking", "body": "", "comments": [
            {"body": "Continued on `quiet/topic-more`."},
        ]}]
        self.assertEqual(self.run_audit()[0], 1)
        self.responses["issue", "open"][0]["comments"][0]["body"] = "Continued on quiet/topic."
        self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))
        self.responses.clear()
        self.responses["pr", "open"] = [{"headRefName": "quiet/topic", "headRefOid": head,
                                         "isCrossRepository": False}]
        self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))

    def test_single_word_branch_needs_explicit_issue_reference(self):
        self.remote_branch("ramps")
        issue = {"title": "Check ramps before release", "body": "Use ramps-east as a baseline.", "comments": []}
        self.responses["issue", "open"] = [issue]
        self.assertEqual(self.run_audit()[0], 1)
        for reference in ("origin/ramps", "samsolomon/ramps", "#ramps", "`ramps`",
                          f"https://github.com/{audit.REPO}/tree/ramps"):
            with self.subTest(reference=reference):
                issue["comments"] = [{"body": f"Tracked in {reference}."}]
                self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))

    def test_squash_merge_uses_exact_pr_head(self):
        head = self.remote_branch(two_commits=True)
        self.git("merge", "--squash", "quiet/topic")
        self.git("commit", "-m", "squash")
        self.git("push", "origin", "main")
        self.assertEqual(self.run_audit()[0], 1)  # Two patches combined into one.
        self.responses["pr", "merged"] = [{"headRefName": "quiet/topic", "headRefOid": head}]
        self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))
        self.git("switch", "quiet/topic")
        self.commit("follow-up.txt", "new work")
        self.git("push", "origin", "quiet/topic")
        self.assertEqual(self.run_audit()[0], 1)

    def test_merged_pr_covers_local_detached_and_remote_ancestors(self):
        head = self.remote_branch(two_commits=True)
        ancestor = self.git("rev-parse", f"{head}^")
        self.git("push", "origin", f"{ancestor}:refs/heads/older-remote")
        self.git("switch", "-c", "local-squashed")
        older = self.commit("local.txt", "original")
        merged = self.commit("local.txt", "merged")
        self.git("branch", "older-local", older)
        detached = self.directory / "detached"
        self.git("worktree", "add", "--detach", detached, merged)
        self.git("switch", "quiet/topic")
        extra = self.commit("extra.txt", "after merged PR")
        self.git("switch", "main")

        before = self.run_audit()[1]
        for marker in ("older-local", "local-squashed", "(detached)", "older-remote"):
            self.assertIn(marker, before)

        self.responses["pr", "merged"] = [{"headRefOid": head}, {"headRefOid": merged}]
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn(f"quiet/topic {extra[:9]}", out)
        for marker in ("older-local", "local-squashed", "(detached)", "older-remote"):
            self.assertNotIn(marker, out)
        self.assertEqual(self.last_run()["findings"], 1)

    def test_merged_lookup_failure_retains_local_and_remote_findings(self):
        self.remote_branch()
        local = self.commit("local.txt", "unpushed work")

        def no_merged_index(args):
            if args[0] == "pr" and "merged" in args:
                raise subprocess.CalledProcessError(1, args, stderr="private diagnostics")
            return self.gh(args)

        code, out, err = self.run_audit(gh=no_merged_index)
        self.assertEqual(code, 2)
        self.assertIn(f"main {local[:9]}", out)
        self.assertIn("origin/quiet/topic", out)
        self.assertIn("Merged PR check unavailable", err)
        self.assertNotIn("private diagnostics", err)
        self.assertEqual(self.last_run()["findings"], 2)

    def test_patch_equivalent_commit(self):
        topic = self.remote_branch()
        self.commit("on-main.txt", "main only")
        self.git("cherry-pick", topic)
        self.git("push", "origin", "main")
        self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))

    def test_closed_parked_issue_appears_once_in_footer(self):
        self.remote_branch()
        self.allowlist.write_text(json.dumps({"quiet/topic": {"issue": 123, "reason": "Parked WIP"}}))
        self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))
        self.assertEqual(self.last_run()["report"], "")
        self.responses["issue", "closed"] = [{"number": 123}]
        self.assertEqual(self.run_audit(), (0, self.no_baseline, ""))
        self.assertIn("Parked\n  quiet/topic (#123)", self.last_run()["report"])
        self.assertEqual(self.last_run()["findings"], 0)
        self.commit("local.txt", "local")
        self.assertEqual(self.run_audit()[1].count("quiet/topic"), 1)

    def test_offline_github_retains_findings_and_fetch_failure_is_reported(self):
        local = self.commit("local.txt", "unpushed work")

        def offline_gh(args):
            raise subprocess.CalledProcessError(1, args, stderr="private diagnostics")

        code, out, err = self.run_audit(gh=offline_gh)
        self.assertEqual(code, 2)
        self.assertIn(f"main {local[:9]}", out)
        self.assertIn("gh pr list (open) failed", err)
        self.assertEqual(self.last_run()["exit_code"], 2)
        self.assertNotIn("private diagnostics", err + self.log.read_text())
        self.remote.rename(self.directory / "offline")
        code, out, err = self.run_audit()
        self.assertEqual((code, out), (2, "0 older items in the baseline dated none\n"))
        self.assertIn("git fetch failed", err)
        self.assertEqual(self.last_run()["exit_code"], 2)

    def test_missing_worktree_is_a_finding_and_audit_continues(self):
        other = self.directory / "disappeared"
        self.git("worktree", "add", "-b", "missing", other, "main")
        head = self.git("rev-parse", "main")
        other.rename(self.directory / "moved")
        self.remote_branch()
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn("Missing or prunable worktrees", out)
        self.assertIn(f"missing {head[:9]} · worktree disappeared", out)
        self.assertIn("Stale remote branches", out)
        self.assertEqual(self.last_run()["findings"], 2)

    def test_prunable_worktree_with_existing_directory_is_a_finding(self):
        other = self.directory / "leftover"
        self.git("worktree", "add", "--detach", other, "main")
        (other / ".git").unlink()
        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn("Missing or prunable worktrees", out)
        self.assertIn("worktree leftover", out)

    def test_prunable_detached_worktree_keeps_unpushed_commits(self):
        other = self.directory / "detached-lost"
        self.git("worktree", "add", "--detach", other, "origin/main")
        first = self.commit("first.txt", "local", path=other)
        head = self.commit("second.txt", "also local", path=other)
        shutil.rmtree(other)
        self.assertIn("prunable", self.git("worktree", "list", "--porcelain"))

        code, out, err = self.run_audit()
        self.assertEqual((code, err), (1, ""))
        self.assertIn(f"Missing or prunable worktrees\n  (detached) {head[:9]} · worktree detached-lost", out)
        self.assertIn(f"Unpushed commits\n  (detached) {head[:9]} · 4d 5h · worktree detached-lost", out)
        self.assertIn(f"{head[:9]} (4d 5h), {first[:9]} (4d 5h)", out)

    def test_timeout_names_the_step(self):
        def timed_out(args):
            raise subprocess.TimeoutExpired(args, 1)

        code, out, err = self.run_audit(gh=timed_out)
        self.assertEqual((code, out), (2, "0 older items in the baseline dated none\n"))
        self.assertIn("gh pr list (open) timed out", err)
        with patch.object(audit.time, "monotonic", side_effect=[0, audit.CHECK_TIMEOUT]):
            code, out, err = self.run_audit()
        self.assertEqual((code, out), (2, "baseline not read\n"))
        self.assertIn("git worktree timed out (check deadline)", err)

    def test_configured_prune_does_not_delete_remote_tracking_refs(self):
        self.remote_branch()
        self.git("branch", "-D", "quiet/topic", path=self.remote)
        self.git("config", "fetch.prune", "true")
        self.assertEqual(self.run_audit()[0], 1)
        self.assertTrue(self.git("rev-parse", "refs/remotes/origin/quiet/topic"))

    def test_status_fresh_stale_and_missing(self):
        self.assertEqual(self.run_audit("--status")[0], 2)
        self.commit("local.txt", "local")
        self.assertEqual(self.run_audit()[0], 1)
        code, out, err = self.run_audit("--status", now=NOW + 26 * audit.HOUR)
        self.assertEqual((code, err), (0, ""))
        self.assertIn("2026-12-30T13:00:00+00:00 · exit 1 · 1 findings", out)
        self.assertEqual(self.run_audit("--status", now=NOW + 26 * audit.HOUR + 1)[0], 2)
        self.log.write_text("broken\n")
        self.assertEqual(self.run_audit("--status")[0], 2)

    def test_status_fresh_failure_shows_exit_code_without_findings(self):
        self.remote.rename(self.directory / "offline")
        self.assertEqual(self.run_audit()[0], 2)
        self.assertEqual(self.run_audit("--status"), (0, "2026-12-30T13:00:00+00:00 · exit 2\n"
                          "0 older items in the baseline dated none\n", ""))
        self.assertEqual(self.run_audit("--status", now=NOW + 27 * audit.HOUR)[0], 2)

    def test_log_keeps_last_30_runs(self):
        for number in range(32):
            audit.record_run(self.log, {"run": number})
        self.assertEqual([json.loads(line)["run"] for line in self.log.read_text().splitlines()],
                         list(range(2, 32)))

    def test_launchd_template(self):
        template = SCRIPT.parent / "launchd" / "com.simatlanta.stranded-work.plist.template"
        data = plistlib.loads(template.read_bytes())
        self.assertEqual(data["StartCalendarInterval"], {"Hour": 8, "Minute": 0})
        self.assertEqual(data["ProgramArguments"][-1], "__REPO__/tools/stranded-work.py")
        self.assertTrue(data["StandardErrorPath"].startswith("__HOME__/Library/Logs/"))


if __name__ == "__main__":
    unittest.main()
