#!/usr/bin/env python3
"""Check Sim Atlanta's local worktrees and remote-tracking branches.

Install from the merged main checkout. Create ~/Library/Logs and
~/Library/LaunchAgents, replace __HOME__ and __REPO__ in the template under
tools/launchd, and save it as ~/Library/LaunchAgents/com.simatlanta.stranded-work.plist.
Load it with launchctl bootstrap gui/$UID ~/Library/LaunchAgents/com.simatlanta.stranded-work.plist.
Run it once with launchctl kickstart gui/$UID/com.simatlanta.stranded-work.
Read ~/Library/Logs/sim-atlanta-stranded-work.log or run this script with --status.
Remove it with launchctl bootout gui/$UID/com.simatlanta.stranded-work and remove the installed plist.
Seed known findings with --seed-baseline [--exclude-branch GLOB ...] using cached remote refs.
The default baseline is ~/Library/Application Support/sim-atlanta/stranded-work-baseline.json.
Override it with --baseline PATH or SIM_ATLANTA_STRANDED_BASELINE. Keep it outside all
repository worktrees. Use --force-seed to replace it or remove the file to report everything.
"""

import argparse
from datetime import datetime, timezone
from fnmatch import fnmatchcase
from hashlib import sha256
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
NANOSECONDS = 1_000_000_000
LIST_LIMIT = 5000
CHECK_TIMEOUT = 75  # About 3x the measured 24-second audit on the shared checkout.
CALL_TIMEOUT = 40
ROOT = Path(__file__).resolve().parent.parent
ALLOWLIST = Path(__file__).with_suffix(".allowlist.json")
BASELINE_PATH = "~/Library/Application Support/sim-atlanta/stranded-work-baseline.json"
BASELINE_KEYS = {"local_branches": 1, "remote_branches": 1, "detached_heads": 1, "stale_files": 2}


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
        if not self.git_path:
            raise CheckError("git executable is missing")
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

    def github(self, kind, state, fields, *extra, limit_seconds=CALL_TIMEOUT):
        args = [kind, "list", "--repo", REPO, "--state", state, "--limit", str(LIST_LIMIT),
                "--json", fields, *extra]
        step = f"gh {kind} list ({state})"
        if self.gh_runner is None and not self.gh_path:
            raise CheckError("gh executable is missing")
        try:
            rows = (self.gh_runner(args) if self.gh_runner else
                    json.loads(command([self.gh_path, *args], timeout=min(limit_seconds, self.timeout(step)))))
        except subprocess.TimeoutExpired as error:
            raise CheckError(f"{step} timed out") from error
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            raise CheckError(f"{step} failed; check network and gh authentication") from error
        if not isinstance(rows, list) or len(rows) >= LIST_LIMIT:
            raise CheckError(f"gh {kind} list did not return a complete list")
        return rows


def merged_history(repo, tips):
    """Return tips covered by merged PRs, using only ancestry available locally."""
    rows = repo.github("pr", "merged", "headRefOid", limit_seconds=15)
    heads = set()
    for row in rows:
        oid = row.get("headRefOid") if isinstance(row, dict) else None
        if not isinstance(oid, str) or not re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?", oid):
            raise CheckError("gh merged PR list returned an invalid head")
        heads.add(oid)
    remaining = tips - heads
    if not heads or not remaining:
        return tips & heads
    probe = "".join(f"{head}\n" for head in sorted(heads)).encode("ascii")
    available = [row.split()[0] for row in repo.git(
        "cat-file", "--batch-check=%(objectname) %(objecttype)", stdin=probe,
    ).splitlines() if row.endswith(" commit")]
    if not available:
        return tips & heads
    revisions = "".join(f"{tip}\n" for tip in sorted(remaining))
    revisions += "".join(f"^{head}\n" for head in available)
    unmerged = set(repo.git("rev-list", "--stdin", stdin=revisions.encode("ascii")).splitlines())
    return tips - unmerged


def label(name):
    return name if name.isprintable() else json.dumps(name, ensure_ascii=True)


def worktree_label(path):
    # Different worktrees can have the same directory name.
    return f"{path.name}:{sha256(os.fsencode(path)).hexdigest()}"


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


def unpushed(repo, trees, now, describe, visible, merged):
    checkouts = {(head, branch): path for path, branch, head in trees}
    local = []
    for row in repo.git("for-each-ref", "--format=%(objectname) %(refname)", "refs/heads").splitlines():
        head, ref = row.split(" ", 1)
        branch = ref.removeprefix("refs/heads/")
        local.append((head, branch, checkouts.get((head, branch))))
    local.extend((head, branch, path) for path, branch, head in trees if branch == "(detached)")
    tips = {head for head, _, _ in local if head.strip("0")} - merged
    remote_tips = set(repo.git("for-each-ref", "--format=%(objectname)", "refs/remotes").splitlines())
    excluded = "".join(f"^{head}\n" for head in sorted(remote_tips)).encode("ascii")
    revisions = "".join(f"{head}\n" for head in sorted(tips)).encode("ascii") + excluded
    commits = {oid: int(timestamp) for timestamp, oid in (
        row.split() for row in repo.git("rev-list", "--timestamp", "--stdin", stdin=revisions).splitlines()
    )}
    found = []
    for head, branch, path in local:
        if head in merged or head not in commits:
            continue
        category, name = (("detached_heads", worktree_label(path)) if branch == "(detached)"
                          else ("local_branches", branch))
        if not visible(category, (name,), head, branch if category == "local_branches" else None):
            continue
        unique = repo.git("rev-list", head, "--stdin", stdin=excluded).splitlines()
        detail = ", ".join(f"{oid[:9]} ({age(now - commits[oid])})" for oid in unique)
        found.append(f"{describe(branch, head, now - commits[head], path)} — {detail}")
    return found


def file_mtime_ns(path, deleted, root):
    try:
        return path.lstat().st_mtime_ns
    except (FileNotFoundError, NotADirectoryError):
        if not deleted:
            return None  # The file disappeared after status ran.
    # Use the nearest surviving ancestor, which may be a replacement file.
    for parent in path.parents:
        try:
            return parent.lstat().st_mtime_ns
        except (FileNotFoundError, NotADirectoryError):
            if parent == root:
                raise
    raise CheckError("cannot date a deleted file")


def stale_files(repo, trees, now, describe, visible):
    found = []
    for path, branch, head in trees:
        tree = worktree_label(path)
        owner_branch = branch if branch != "(detached)" else None
        status = repo.git("status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames", path=path)
        stale = []
        for entry in filter(None, status.split("\0")):
            name = entry[3:]
            mtime = file_mtime_ns(path / name, "D" in entry[:2], path)
            if (mtime is not None and now - mtime / NANOSECONDS > 24 * HOUR
                    and visible("stale_files", (tree, name), mtime, owner_branch)):
                stale.append((name, mtime))
        if stale:
            oldest = min(mtime for _, mtime in stale)
            header = describe(branch, head, now - oldest / NANOSECONDS, path)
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


def remote_work(repo, now, describe, allowlist, visible, merged, warnings):
    refs = repo.git("for-each-ref", "--no-merged=" + MAIN,
                    "--format=%(symref)%09%(refname)%09%(objectname)%09%(committerdate:unix)", "refs/remotes")
    fields = "headRefName,headRefOid,isCrossRepository"
    def metadata(kind, state, fields):
        try:
            return repo.github(kind, state, fields, limit_seconds=10)
        except CheckError as error:
            warnings.append(f"Remote branch metadata unavailable ({error}); showing unverified candidates")
            return []

    prs = metadata("pr", "open", fields)
    issues = metadata("issue", "open", "title,body,comments")
    open_branches = {pr["headRefName"] for pr in prs if not pr["isCrossRepository"]}
    open_heads = {(pr["headRefName"], pr["headRefOid"]) for pr in prs}
    mentions = "\n".join(text for issue in issues for text in (
        issue["title"], issue["body"] or "", *(comment["body"] for comment in issue["comments"]),
    ))
    closed = set()
    if allowlist:
        closed = {issue["number"] for issue in metadata("issue", "closed", "number")}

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

    found = []
    for remote, branch, head, timestamp in candidates:
        if head in merged:
            continue
        if any(line.startswith("+") for line in repo.git("cherry", MAIN, head).splitlines()):
            name = f"{remote}/{branch}"
            if visible("remote_branches", (name,), head, branch):
                found.append(describe(name, head, now - timestamp))
    return found, list(parked.values())


def check(root, allowlist_path, now, gh, baseline, seed):
    repo = Repository(root, gh)
    trees, missing_trees = worktrees(repo)
    common_dir = repo.git("rev-parse", "--path-format=absolute", "--git-common-dir").removesuffix("\n")
    baseline.load([root, Path(common_dir), *(path for path, _, _ in trees + missing_trees)])
    if not seed:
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

    missing = [describe(branch, head, path=path) for path, branch, head in missing_trees]
    warnings = []
    tips = set(repo.git("for-each-ref", "--format=%(objectname)", "refs/heads", "refs/remotes").splitlines())
    tips.update(head for _, branch, head in trees + missing_trees if branch == "(detached)" and head.strip("0"))
    try:
        merged = merged_history(repo, tips)
    except CheckError as error:
        merged = set()
        warnings.append(f"Merged PR check unavailable ({error}); retaining branch findings")
    commits = unpushed(repo, trees + missing_trees, now, describe, baseline.visible, merged)
    files = stale_files(repo, trees, now, describe, baseline.visible)
    branches, parked = remote_work(repo, now, describe, allowlist, baseline.visible, merged, warnings)
    groups = [("Missing or prunable worktrees", missing), ("Unpushed commits", commits), ("Stale files", files),
              ("Stale remote branches", branches), ("Parked", parked)]
    report = "\n\n".join(title + "\n" + "\n".join(f"  {item}" for item in items)
                         for title, items in groups if items)
    repo.timeout("report assembly")
    return len(missing) + len(commits) + sum(item.count("\n") for item in files) + len(branches), report, warnings


def record_run(path, record):
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        previous = path.read_text().splitlines()[-29:]
    except FileNotFoundError:
        previous = []
    atomic_write(path, "\n".join([*previous, json.dumps(record)]) + "\n", replace=True)


def atomic_write(path, contents, *, replace):
    path.parent.mkdir(parents=True, exist_ok=True)
    # Replace atomically so a reader cannot see a partial run record.
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        try:
            os.fchmod(handle.fileno(), 0o600)
            handle.write(contents)
            handle.close()
            if replace:
                temporary.replace(path)
            else:
                os.link(temporary, path)
        finally:
            temporary.unlink(missing_ok=True)


class Baseline:
    def __init__(self, path, *, seed=False, force=False, exclusions=()):
        self.path = path
        self.seed = seed
        self.force = force
        self.exclusions = exclusions
        self.date = None
        self.known = {category: {} for category in BASELINE_KEYS}
        self.seen = {category: set() for category in BASELINE_KEYS}
        self.matched = 0

    def load(self, repository_paths):
        if any(self.path.is_relative_to(path.resolve()) for path in repository_paths):
            raise CheckError("baseline must be outside the repository and its worktrees")
        if self.seed:
            if self.path.exists() and not self.force:
                raise CheckError("baseline already exists; use --force-seed to replace it")
            return
        try:
            with self.path.open() as handle:
                data = json.load(handle)
            if type(data["version"]) is not int or data["version"] != 1:
                raise ValueError
            date = datetime.strptime(data["created"], "%Y-%m-%d").date().isoformat()
            known = {}
            for category, key_length in BASELINE_KEYS.items():
                records = {}
                for row in data[category]:
                    if not isinstance(row, list) or len(row) != key_length + 1:
                        raise ValueError
                    key, value = tuple(row[:-1]), row[-1]
                    if any(not isinstance(part, str) or not part for part in key) or key in records:
                        raise ValueError
                    if category == "stale_files":
                        if type(value) is not int:
                            raise ValueError
                    elif not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?", value):
                        raise ValueError
                    records[key] = value
                known[category] = records
            self.date, self.known = date, known
        except FileNotFoundError:
            self.date = "none"
        except (OSError, ValueError, KeyError, TypeError) as error:
            raise CheckError("unreadable or invalid baseline") from error

    def visible(self, category, key, value, branch=None):
        self.seen[category].add(key)
        if self.seed:
            if branch is not None and any(
                fnmatchcase(branch, pattern) or (category == "remote_branches" and fnmatchcase(key[0], pattern))
                for pattern in self.exclusions
            ):
                return True
            self.known[category][key] = value
            return False
        if self.known[category].get(key) == value:
            self.matched += 1
            return False
        return True

    def write(self, now):
        date = datetime.fromtimestamp(now).date().isoformat()
        data = {"version": 1, "created": date}
        for category, items in self.known.items():
            data[category] = [[*key, value] for key, value in sorted(items.items())]
        try:
            atomic_write(self.path, json.dumps(data, indent=2) + "\n", replace=self.force)
        except FileExistsError as error:
            raise CheckError("baseline already exists; use --force-seed to replace it") from error
        except OSError as error:
            raise CheckError("could not write the baseline") from error
        self.date = date
        self.matched = sum(len(items) for items in self.known.values())
        print("Seeded baseline with " + ", ".join(
            f"{len(items)} {category.replace('_', ' ')}" for category, items in self.known.items()
        ))

    def summary(self, completed):
        if self.date is None:
            return "baseline not read"
        line = f"{self.matched} older items in the baseline dated {self.date}"
        if completed:
            resolved = sum(len(items.keys() - self.seen[category]) for category, items in self.known.items())
            line += f" · {resolved} resolved"
        return line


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
    if isinstance(record.get("baseline"), str):
        print(record["baseline"])
    if isinstance(record.get("warnings"), list):
        for warning in record["warnings"]:
            if isinstance(warning, str):
                print(f"stranded work: {warning}", file=sys.stderr)
    return 2 if now - timestamp.timestamp() > 26 * HOUR else 0


def main(argv=None, *, root=ROOT, allowlist=ALLOWLIST, now=None, gh=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--log", type=Path, default=os.environ.get(
        "SIM_ATLANTA_STRANDED_LOG", "~/Library/Logs/sim-atlanta-stranded-work.log",
    ), help="path to the run log")
    parser.add_argument("--status", action="store_true", help="show the last run and check its freshness")
    parser.add_argument("--baseline", type=Path, default=os.environ.get(
        "SIM_ATLANTA_STRANDED_BASELINE", BASELINE_PATH,
    ), help="baseline file outside the repository")
    parser.add_argument("--seed-baseline", action="store_true", help="save current findings as the baseline")
    parser.add_argument("--force-seed", action="store_true", help="replace an existing baseline when seeding")
    parser.add_argument("--exclude-branch", action="append", default=[], metavar="GLOB",
                        help="leave matching branches and their stale files out of the seed (repeatable)")
    args = parser.parse_args(argv)
    if (args.exclude_branch or args.force_seed) and not args.seed_baseline:
        parser.error("--exclude-branch and --force-seed require --seed-baseline")
    if args.status and args.seed_baseline:
        parser.error("--status cannot be combined with --seed-baseline")
    path = args.log.expanduser()
    now = time.time() if now is None else now
    if args.status:
        return status(path, now)

    count, report, error, warnings = 0, "", None, []
    baseline = Baseline(args.baseline.expanduser().resolve(), seed=args.seed_baseline,
                        force=args.force_seed, exclusions=args.exclude_branch)
    if baseline.path == path.resolve():
        print("stranded work: baseline and run log must use different paths", file=sys.stderr)
        return 2
    try:
        count, report, warnings = check(root, allowlist, now, gh, baseline, args.seed_baseline)
        if args.seed_baseline and not warnings:
            baseline.write(now)
        code = 2 if warnings else int(count > 0)
    except CheckError as failure:
        code, error = 2, str(failure)
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        code, error = 2, "unreadable repository, allowlist, or GitHub response"
    summary = baseline.summary(code != 2)
    try:
        record_run(path, {"time": datetime.fromtimestamp(now, timezone.utc).isoformat(),
                          "exit_code": code, "findings": count, "report": report, "error": error,
                          "baseline": summary, "warnings": warnings})
    except (OSError, ValueError):
        print("stranded work: could not write the run log", file=sys.stderr)
        code = 2
    if error:
        print(f"stranded work: {error}", file=sys.stderr)
    for warning in warnings:
        print(f"stranded work: {warning}", file=sys.stderr)
    if report and count:
        print(report)
    print(summary)
    return code


if __name__ == "__main__":
    sys.exit(main())
