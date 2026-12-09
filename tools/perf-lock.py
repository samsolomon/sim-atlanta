#!/usr/bin/env python3
"""Queue timed and untimed Studio runs alongside the legacy mkdir lock."""

import argparse
from contextlib import contextmanager
import ctypes
from datetime import datetime
import errno
import fcntl
import os
from pathlib import Path
import select
import shutil
import signal
import subprocess
import sys
import time

SHARED_LIMIT = 3
UNTIMED_AGE_SECONDS = 20 * 60


def rename_exclusive(source, target):
    # Ordinary rename can replace an empty legacy lock before it writes owner.
    libc = ctypes.CDLL(None, use_errno=True)
    if sys.platform == "darwin":
        status = libc.renamex_np(os.fsencode(source), os.fsencode(target), 0x4)
    elif sys.platform == "linux":
        status = libc.renameat2(-100, os.fsencode(source), -100, os.fsencode(target), 1)
    else:
        raise RuntimeError("perf-lock supports macOS and Linux")
    if status == 0:
        return True
    error = ctypes.get_errno()
    if error in (errno.EEXIST, errno.ENOTEMPTY):
        return False
    raise OSError(error, os.strerror(error), target)


def dead(entry):
    try:
        with (entry / "lease").open("rb") as lease:
            fcntl.flock(lease, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
    except (FileNotFoundError, BlockingIOError):
        # Missing lease means legacy or unknown ownership. Leave it alone.
        return False


def registered(owner):
    try:
        return datetime.fromisoformat(owner.rsplit(" since ", 1)[1]).timestamp()
    except (IndexError, ValueError):
        return None


def owner_text(entry):
    return (entry / "owner").read_text().strip()


def untimed_first(untimed, timed, now):
    # An older untimed process cannot accept priority while a timed ticket
    # exists. Defer only to waiters that understand the same aging rule.
    if not (untimed / "aging").is_file():
        return False
    shared_since = registered(owner_text(untimed))
    timed_since = registered(owner_text(timed))
    if shared_since is None or timed_since is None or now - shared_since <= UNTIMED_AGE_SECONDS:
        return False
    if shared_since == timed_since:
        # Owner files are written in admission order under the same mutex.
        return (untimed / "owner").stat().st_mtime_ns < (timed / "owner").stat().st_mtime_ns
    return shared_since < timed_since


class Queue:
    def __init__(self, lock):
        self.lock = lock
        self.state = lock.with_name(lock.name + ".queue")
        self.state.mkdir(parents=True, exist_ok=True)
        self.staging = self.state / "staging"

    @contextmanager
    def transaction(self):
        with (self.state / "mutex").open("ab") as mutex:
            fcntl.flock(mutex, fcntl.LOCK_EX)
            # Only a process that died in a transaction can leave these behind.
            for name in ("staging", "retired"):
                old = self.state / name
                if old.exists():
                    shutil.rmtree(old)
            if dead(self.lock):
                self.retire_holder()
            for entry in self.tickets(True) + self.tickets(False) + self.shared_holders():
                if dead(entry):
                    shutil.rmtree(entry)
            yield

    def tickets(self, timed):
        # The old wrapper reads ticket-* as its exclusive FIFO.
        pattern = "ticket-*" if timed else "shared-ticket-*"
        return sorted(self.state.glob(pattern))

    def shared_holders(self):
        return sorted(self.state.glob("shared-holder-*"))

    def retire_holder(self):
        retired = self.state / "retired"
        self.lock.rename(retired)
        shutil.rmtree(retired)

    def enqueue(self, name, timed):
        with self.transaction():
            entries = self.tickets(timed)
            if not timed:
                entries += self.shared_holders()
            number = 1 + max((int(entry.name.rsplit("-", 1)[1]) for entry in entries), default=0)
            prefix = "ticket" if timed else "shared-ticket"
            ticket = self.state / f"{prefix}-{number:020d}"
            self.staging.mkdir()
            # The descriptor, not a PID or timestamp, proves the same process
            # is still alive. A paused process keeps its kernel lease.
            lease = (self.staging / "lease").open("xb")
            try:
                fcntl.flock(lease, fcntl.LOCK_EX)
                since = datetime.fromtimestamp(time.time()).astimezone().isoformat(timespec="seconds")
                (self.staging / "owner").write_text(f"{name} since {since}\n")
                (self.staging / "kind").write_text("timed" if timed else "untimed")
                if not timed:
                    (self.staging / "aging").touch()
                self.staging.rename(ticket)
            except BaseException:
                lease.close()
                raise
            return ticket, lease

    def shared(self):
        return (self.lock / "shared").is_file() and (self.lock / "lease").is_file()

    def join_shared(self):
        # Every shared holder takes LOCK_SH on the *same* anchor. The old
        # wrapper cannot replace the directory or get LOCK_EX to reap it
        # until all shared guardians have released their anchor descriptors.
        if self.shared():
            anchor = (self.lock / "lease").open("rb")
            try:
                fcntl.flock(anchor, fcntl.LOCK_SH | fcntl.LOCK_NB)
                return anchor
            except BaseException:
                anchor.close()
                raise
        self.staging.mkdir()
        anchor = (self.staging / "lease").open("xb")
        try:
            fcntl.flock(anchor, fcntl.LOCK_SH)
            since = datetime.now().astimezone().isoformat(timespec="seconds")
            (self.staging / "owner").write_text(f"untimed holders since {since}; use the current list\n")
            (self.staging / "shared").touch()
            if rename_exclusive(self.staging, self.lock):
                return anchor
        except BaseException:
            anchor.close()
            raise
        anchor.close()
        return None

    def acquire(self, ticket, timed):
        if self.tickets(timed)[0] != ticket:
            return None, None
        timed_queue, untimed_queue = self.tickets(True), self.tickets(False)
        prefer_untimed = bool(timed_queue and untimed_queue and
                              untimed_first(untimed_queue[0], timed_queue[0], time.time()))
        if timed:
            if prefer_untimed:
                return None, None
            return (self.lock, None) if rename_exclusive(ticket, self.lock) else (None, None)
        if (timed_queue and not prefer_untimed) or len(self.shared_holders()) >= SHARED_LIMIT:
            return None, None
        if self.lock.exists() and not self.shared():
            return None, None
        anchor = self.join_shared()
        if anchor is None:
            return None, None
        holder = self.state / ticket.name.replace("shared-ticket-", "shared-holder-", 1)
        try:
            ticket.rename(holder)
        except BaseException:
            anchor.close()
            raise
        return holder, anchor

    def list(self):
        with self.transaction():
            holders = self.shared_holders() if self.shared() else [self.lock] if self.lock.exists() else []
            if not holders:
                print("Holding: none")
            for holder in holders:
                self.describe("Holding", holder)
            for ticket in self.tickets(True) + self.tickets(False):
                self.describe("Waiting", ticket)

    @staticmethod
    def describe(status, entry):
        try:
            name = owner_text(entry)
        except FileNotFoundError:
            name = "unknown legacy holder"
        try:
            kind = (entry / "kind").read_text()
        except FileNotFoundError:
            kind = "exclusive (old copy)" if (entry / "lease").exists() else "exclusive (legacy)"
        since = registered(name)
        elapsed = f"{max(0, int(time.time() - since))}s" if since is not None else "unknown"
        label = "wait" if status == "Waiting" else "age"
        print(f"{status}: {name} [{kind}] [{label}={elapsed}]")


def guard(command, cancelled):
    """Keep the lease until the command stops, even if its wrapper is killed."""
    if cancelled():
        return 1
    reader, writer = os.pipe()
    guardian = os.fork()
    if guardian == 0:
        os.close(writer)
        status = 1
        try:
            # This process inherits the lease from run(). Keep the guardian
            # outside the wrapper's terminal group and the lease out of exec.
            os.setsid()
            # EOF before launch means the wrapper died between fork and exec.
            if not select.select([reader], [], [], 0)[0]:
                child = subprocess.Popen(command, start_new_session=True)
                while child.poll() is None:
                    if select.select([reader], [], [], 0.2)[0]:
                        try:
                            os.killpg(child.pid, signal.SIGTERM)
                            child.wait(timeout=2)
                        except subprocess.TimeoutExpired:
                            os.killpg(child.pid, signal.SIGKILL)
                        except ProcessLookupError:
                            pass
                        break
                code = child.wait()
                status = code if code >= 0 else 128 - code
        except OSError as error:
            print(error, file=sys.stderr, flush=True)
        finally:
            os._exit(status)

    os.close(reader)
    try:
        while not cancelled():
            pid, status = os.waitpid(guardian, os.WNOHANG)
            if pid:
                return os.waitstatus_to_exitcode(status)
            time.sleep(0.1)
    finally:
        os.close(writer)
    os.waitpid(guardian, 0)
    return 1


def run(queue, name, command, timed):
    interrupted = 0

    def interrupt(sig, _frame):
        nonlocal interrupted
        interrupted = sig

    signal.signal(signal.SIGINT, interrupt)
    signal.signal(signal.SIGTERM, interrupt)
    ticket, lease = queue.enqueue(name, timed)
    holder = anchor = None
    try:
        while not interrupted:
            with queue.transaction():
                holder, anchor = queue.acquire(ticket, timed)
            if holder is not None:
                result = guard(command, lambda: interrupted)
                return 128 + interrupted if interrupted else result
            time.sleep(0.25)
        return 128 + interrupted
    finally:
        with lease, queue.transaction():
            if holder == queue.lock:
                queue.retire_holder()
            else:
                shutil.rmtree(holder if holder is not None else ticket)
                if anchor is not None:
                    anchor.close()
                    if dead(queue.lock):
                        queue.retire_holder()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--path", type=Path, default=os.environ.get("PERF_LOCK_PATH", "~/Developer/perf.lock"))
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("list")
    run_parser = actions.add_parser("run")
    run_parser.add_argument("--name", required=True)
    run_parser.add_argument("--timed", action="store_true", help="exclude all other runs")
    run_parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    queue = Queue(args.path.expanduser().resolve())
    if args.action == "list":
        queue.list()
        return 0
    command = args.command[1:] if args.command[:1] == ["--"] else args.command
    if not command or not args.name.strip() or "\n" in args.name or "\r" in args.name:
        run_parser.error("supply a one-line --name and a command")
    return run(queue, args.name, command, args.timed)


if __name__ == "__main__":
    sys.exit(main())
