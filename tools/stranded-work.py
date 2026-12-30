#!/usr/bin/env python3
"""Check Sim Atlanta's local worktrees and remote-tracking branches.

Install from the merged main checkout. Create ~/Library/Logs and
~/Library/LaunchAgents, replace __HOME__ and __REPO__ in the template under
tools/launchd, and save it as ~/Library/LaunchAgents/com.simatlanta.stranded-work.plist.
Load it with launchctl bootstrap gui/$UID ~/Library/LaunchAgents/com.simatlanta.stranded-work.plist.
Run it once with launchctl kickstart gui/$UID/com.simatlanta.stranded-work.
Read ~/Library/Logs/sim-atlanta-stranded-work.log or run this script with --status.
Remove it with launchctl bootout gui/$UID/com.simatlanta.stranded-work and remove the installed plist.
"""

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time


REPO = "samsolomon/sim-atlanta"
MAIN = "refs/remotes/origin/main"
HOUR = 3600
LIST_LIMIT = 5000
CHECK_TIMEOUT = 75  # About 3x the measured 24-second audit on the shared checkout.
CALL_TIMEOUT = 40
ROOT = Path(__file__).resolve().parent.parent
ALLOWLIST = Path(__file__).with_suffix(".allowlist.json")


class CheckError(Exception):
    pass


def search_path():
    paths = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", str(Path.home() / ".local/bin")]
    paths.extend(p for p in os.get_exec_path() if os.path.isabs(p))
    return os.pathsep.join(dict.fromkeys(paths))


def executable(name):
    override = os.environ.get(f"SIM_ATLANTA_STRANDED_{name.upper()}")
    if override is not None:
        path = Path(override).expanduser()
        return shutil.which(path) if path.is_absolute() else None
    return shutil.which(name, path=search_path())


def command(args, *, timeout, stdin=None):
    return subprocess.run(
        args, input=stdin, capture_output=True, check=True, timeout=timeout,
        env={**os.environ, "PATH": search_path(), "GIT_OPTIONAL_LOCKS": "0", "GIT_TERMINAL_PROMPT": "0",
             "GH_PROMPT_DISABLED": "1"},
    ).stdout


class Repository:
    def __init__(self, root, gh):
        self.root = root
        self.git_path = executable("git")
        self.gh_path = executable("gh") if gh is None else None
        if not self.git_path or (gh is None and not self.gh_path):
            raise CheckError("git or gh executable is missing")
        self.gh_runner = gh
        self.deadline = time.monotonic() + CHECK_TIMEOUT

    def timeout(self, step):
        remaining = self.deadline - time.monotonic()
        if remaining <= 0:
            raise CheckError(f"{step} timed out (check deadline)")
        return min(remaining, CALL_TIMEOUT)

    def git(self, *args, path=None, stdin=None):
        location = f" in {label(Path(path).name)}" if path else ""
        step = f"git {args[0]}{location}"
        try:
            return os.fsdecode(command(
                [self.git_path, "-C", path or self.root, "-c", "core.fsmonitor=false", *args],
                timeout=self.timeout(step), stdin=stdin,
            ))
        except subprocess.TimeoutExpired as error:
            raise CheckError(f"{step} timed out") from error
        except (OSError, subprocess.SubprocessError) as error:
            raise CheckError(f"{step} failed") from error

    def github(self, kind, state, fields, *extra):
        args = [kind, "list", "--repo", REPO, "--state", state, "--limit", str(LIST_LIMIT),
                "--json", fields, *extra]
        step = f"gh {kind} list ({state})"
        try:
            rows = (self.gh_runner(args) if self.gh_runner else
                    json.loads(command([self.gh_path, *args], timeout=self.timeout(step))))
        except subprocess.TimeoutExpired as error:
            raise CheckError(f"{step} timed out") from error
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            raise CheckError(f"{step} failed; check network and gh authentication") from error
        if not isinstance(rows, list) or len(rows) >= LIST_LIMIT:
            raise CheckError(f"gh {kind} list did not return a complete list")
        return rows


def label(name):
    return name if name.isprintable() else json.dumps(name, ensure_ascii=True)


def age(seconds):
    hours = max(0, int(seconds // HOUR))
    days, hours = divmod(hours, 24)
    return f"{days}d {hours}h" if days else f"{hours}h"


def worktrees(repo):
    present, missing = [], []
    for item in repo.git("worktree", "list", "--porcelain", "-z").split("\0\0"):
        if not item:
            continue
        fields = dict(field.partition(" ")[::2] for field in item.split("\0"))
        if "bare" in fields:
            continue
        path = Path(fields["worktree"])
        branch = fields.get("branch", "(detached)").removeprefix("refs/heads/")
        head = fields["HEAD"]
        if "prunable" in fields or not path.is_dir():
            missing.append((path, branch, head))
            continue
        top = repo.git("rev-parse", "--show-toplevel", path=path).removesuffix("\n")
        if Path(top).resolve() != path.resolve():
            raise CheckError(f"unreadable worktree {label(path.name)}")
        present.append((path, branch, head))
    return present, missing


def orca_parent(orca, path):
    if orca:
        try:
            data = json.loads(command(
                [orca, "worktree", "show", "--worktree", f"path:{path}", "--json"], timeout=1,
            ))
            parent = data["result"]["worktree"]["parent"]
            if parent and parent["state"] == "known":
                selector = parent["address"]["worktree"]
                if selector.startswith("path:") or "::" in selector:
                    return label(Path(selector.split(":", 1)[1].rsplit("::", 1)[-1]).name)
        except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError):
            pass
    return None


def unpushed(repo, trees, now, describe):
    checkouts = {(head, branch): path for path, branch, head in trees}
    local = []
    for row in repo.git("for-each-ref", "--format=%(objectname) %(refname)", "refs/heads").splitlines():
        head, ref = row.split(" ", 1)
        branch = ref.removeprefix("refs/heads/")
        local.append((head, branch, checkouts.get((head, branch))))
    local.extend((head, branch, path) for path, branch, head in trees if branch == "(detached)")
    tips = {head for head, _, _ in local if head.strip("0")}
    remote_tips = set(repo.git("for-each-ref", "--format=%(objectname)", "refs/remotes").splitlines())
    excluded = "".join(f"^{head}\n" for head in sorted(remote_tips)).encode("ascii")
    revisions = "".join(f"{head}\n" for head in sorted(tips)).encode("ascii") + excluded
    commits = {oid: int(timestamp) for timestamp, oid in (
        row.split() for row in repo.git("rev-list", "--timestamp", "--stdin", stdin=revisions).splitlines()
    )}
    found = []
    for head, branch, path in local:
        if head not in commits:
            continue
        unique = repo.git("rev-list", head, "--stdin", stdin=excluded).splitlines()
        detail = ", ".join(f"{oid[:9]} ({age(now - commits[oid])})" for oid in unique)
        found.append(f"{describe(branch, head, now - commits[head], path)} — {detail}")
    return found


def file_mtime(path, deleted, root):
    try:
        return path.lstat().st_mtime
    except (FileNotFoundError, NotADirectoryError):
        if not deleted:
            return None  # The file disappeared after status ran.
    # Use the nearest surviving ancestor, which may be a replacement file.
    for parent in path.parents:
        try:
            return parent.lstat().st_mtime
        except (FileNotFoundError, NotADirectoryError):
            if parent == root:
                raise
    raise CheckError("cannot date a deleted file")


def stale_files(repo, trees, now, describe):
    found = []
    for path, branch, head in trees:
        status = repo.git("status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames", path=path)
        stale = []
        for entry in filter(None, status.split("\0")):
            name = entry[3:]
            mtime = file_mtime(path / name, "D" in entry[:2], path)
            if mtime is not None and now - mtime > 24 * HOUR:
                stale.append((name, mtime))
        if stale:
            oldest = min(mtime for _, mtime in stale)
            header = describe(branch, head, now - oldest, path)
            names = "\n".join(f"    {label(name)}" for name, _ in sorted(stale))
            found.append(f"{header}\n{names}")
    return found


def mentioned_in_issue(branch, remote, text):
    name = re.escape(branch)
    owner = REPO.partition("/")[0]
    prefixes = rf"{re.escape(remote)}/|{re.escape(owner)}/|https://github\.com/{re.escape(REPO)}/tree/|#"
    # Namespaced branches stand on their own. Single names need an explicit reference.
    prefix = rf"(?:{prefixes})" + ("?" if "/" in branch else "")
    return re.search(rf"(?<![\w./#-]){prefix}{name}(?![\w/-]|\.[\w.-])|`{name}`", text)


def remote_work(repo, now, describe, allowlist):
    refs = repo.git("for-each-ref", "--no-merged=" + MAIN,
                    "--format=%(symref)%09%(refname)%09%(objectname)%09%(committerdate:unix)", "refs/remotes")
    fields = "headRefName,headRefOid,isCrossRepository"
    prs = repo.github("pr", "open", fields)
    issues = repo.github("issue", "open", "title,body,comments")
    open_branches = {pr["headRefName"] for pr in prs if not pr["isCrossRepository"]}
    open_heads = {(pr["headRefName"], pr["headRefOid"]) for pr in prs}
    mentions = "\n".join(text for issue in issues for text in (
        issue["title"], issue["body"] or "", *(comment["body"] for comment in issue["comments"]),
    ))
    closed = set()
    if allowlist:
        closed = {issue["number"] for issue in repo.github("issue", "closed", "number")}

    parked = {}
    candidates = []
    for row in refs.splitlines():
        symref, ref, head, timestamp = row.split("\t")
        if symref:
            continue
        remote, branch = ref.removeprefix("refs/remotes/").split("/", 1)
        if branch in allowlist:
            issue = allowlist[branch]["issue"]
            if issue in closed:
                parked[branch] = f"{label(branch)} (#{issue}) — {label(allowlist[branch]['reason'])}"
            continue
        timestamp = int(timestamp)
        if now - timestamp <= 48 * HOUR or (branch, head) in open_heads:
            continue
        if remote == "origin" and branch in open_branches:
            continue
        if mentioned_in_issue(branch, remote, mentions):
            continue
        candidates.append((remote, branch, head, timestamp))

    # List merged PRs in one paginated query. Each match uses the same branch and
    # exact GitHub head OID as a per-branch `gh pr list --state merged --head` call.
    merged = {(pr["headRefName"], pr["headRefOid"]) for pr in repo.github(
        "pr", "merged", "headRefName,headRefOid",
    )} if candidates else set()
    found = []
    for remote, branch, head, timestamp in candidates:
        if (branch, head) in merged:
            continue
        if any(line.startswith("+") for line in repo.git("cherry", MAIN, head).splitlines()):
            found.append(describe(f"{remote}/{branch}", head, now - timestamp))
    return found, list(parked.values())


def check(root, allowlist_path, now, gh):
    repo = Repository(root, gh)
    # Override pruning and maintenance even if enabled in the local Git config.
    repo.git("fetch", "--no-prune", "--no-prune-tags", "--no-auto-maintenance",
             "--no-recurse-submodules", "--no-write-fetch-head", "origin")
    allowlist = json.loads(allowlist_path.read_text())
    for entry in allowlist.values():
        if type(entry["issue"]) is not int or entry["issue"] < 1 or not isinstance(entry["reason"], str):
            raise CheckError("invalid parked branch entry")

    parents = {}
    orca = executable("orca")

    def describe(branch, head, seconds=None, path=None):
        summary = f"{label(branch)} {head[:9] if head.strip('0') else '(unborn)'}"
        if seconds is not None:
            summary += f" · {age(seconds)}"
        if path:
            if path not in parents:
                parents[path] = orca_parent(orca, path)
            summary += f" · worktree {label(path.name)}"
            if parents[path]:
                summary += f" · Orca parent {parents[path]}"
        return summary

    trees, missing_trees = worktrees(repo)
    missing = [describe(branch, head, path=path) for path, branch, head in missing_trees]
    commits = unpushed(repo, trees + missing_trees, now, describe)
    files = stale_files(repo, trees, now, describe)
    branches, parked = remote_work(repo, now, describe, allowlist)
    groups = [("Missing or prunable worktrees", missing), ("Unpushed commits", commits), ("Stale files", files),
              ("Stale remote branches", branches), ("Parked", parked)]
    report = "\n\n".join(title + "\n" + "\n".join(f"  {item}" for item in items)
                         for title, items in groups if items)
    repo.timeout("report assembly")
    return len(missing) + len(commits) + sum(item.count("\n") for item in files) + len(branches), report


def record_run(path, record):
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        previous = path.read_text().splitlines()[-29:]
    except FileNotFoundError:
        previous = []
    # Replace atomically so a reader cannot see a partial run record.
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        try:
            handle.write("\n".join([*previous, json.dumps(record)]) + "\n")
            handle.close()
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def status(path, now):
    try:
        record = json.loads(path.read_text().splitlines()[-1])
        timestamp = datetime.fromisoformat(record["time"])
        if (timestamp.tzinfo is None or record["exit_code"] not in (0, 1, 2)
                or type(record["findings"]) is not int or record["findings"] < 0):
            raise ValueError
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        print("stranded work: no readable last run", file=sys.stderr)
        return 2
    summary = f"{timestamp.isoformat()} · exit {record['exit_code']}"
    if record["exit_code"] != 2:
        summary += f" · {record['findings']} findings"
    print(summary)
    return 2 if now - timestamp.timestamp() > 26 * HOUR else 0


def main(argv=None, *, root=ROOT, allowlist=ALLOWLIST, now=None, gh=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--log", type=Path, default=os.environ.get(
        "SIM_ATLANTA_STRANDED_LOG", "~/Library/Logs/sim-atlanta-stranded-work.log",
    ), help="path to the run log")
    parser.add_argument("--status", action="store_true", help="show the last run and check its freshness")
    args = parser.parse_args(argv)
    path = args.log.expanduser()
    now = time.time() if now is None else now
    if args.status:
        return status(path, now)

    count, report, error = 0, "", None
    try:
        count, report = check(root, allowlist, now, gh)
        code = int(count > 0)
    except CheckError as failure:
        code, error = 2, str(failure)
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        code, error = 2, "unreadable repository, allowlist, or GitHub response"
    try:
        record_run(path, {"time": datetime.fromtimestamp(now, timezone.utc).isoformat(),
                          "exit_code": code, "findings": count, "report": report, "error": error})
    except (OSError, ValueError):
        print("stranded work: could not write the run log", file=sys.stderr)
        code = 2
    if error:
        print(f"stranded work: {error}", file=sys.stderr)
    if code == 1 and report:
        print(report)
    return code


if __name__ == "__main__":
    sys.exit(main())
