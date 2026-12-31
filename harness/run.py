#!/usr/bin/env python3
from __future__ import annotations

import argparse
import contextlib
import ctypes
import fcntl
import hashlib
import json
import os
import platform
import random
import re
import resource
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import traceback

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
if HARNESS_DIR not in sys.path:
    sys.path.insert(0, HARNESS_DIR)

import common as C

PROC_ROOT_ENV = "HARNESS_PROC_ROOT"
PR_SET_CHILD_SUBREAPER = 36
COMPILE_PROCESS_NAMES = frozenset(
    {"rustc", "build-script-build", "cc", "cc1", "c++", "gcc", "g++", "ld", "lld", "lld-link", "mold", "rust-lld", "clang", "clang++"}
)
OBSERVED_PROCESS_LIMIT = 60
LEFTOVER_GRACE_S = 5.0
QUIET_CPU_SHARE = 0.10
QUIET_GPU_PERCENT = 10
QUIET_TIMEOUT_S = 120.0
LOCK_FILE = "video-benchmark.lock"
SWEEP_SCENES = ("cards", "effects", "footage")
SWEEP_REPEATS = 2
SWEEP_TRACK = "tuned"
METRIC_LOG_SCAN_BYTES = 256 * 1024 * 1024
INSTALLED_FOLDER_NAMES = frozenset(
    {"node_modules", "target", ".git", ".cache", "dist", "build", "out", ".venv", "venv", "__pycache__", ".next", ".turbo", "coverage", "release", "debug"}
)
SCENE_SOURCE_SKIP_DIRS = frozenset(
    {"node_modules", "target", ".git", ".cache", "dist", "build", "out", ".venv", "venv", "__pycache__", ".next", "coverage", "results"}
)
DISK_CATEGORIES = (
    ("browsers", ("chrome", "chromium", "playwright", "puppeteer", "firefox", "webkit", "electron", "ms-playwright")),
    ("packages", ("node_modules", "site-packages", ".venv", "venv", "vendor", "bower_components", "__pypackages__", ".pnpm-store", ".yarn", "deps")),
    ("toolchains", (".rustup", ".cargo", ".nvm", ".npm", ".bun", ".deno", ".pyenv", ".sdkman", "toolchain", ".toolchains", "go")),
    ("build_output", ("target", "dist", "build", "out", ".next", ".cache", ".turbo", "release", "debug", "cmake-build", "__pycache__")),
)
VERSION_COMMANDS = {
    "ffmpeg": ["ffmpeg", "-version"],
    "ffprobe": ["ffprobe", "-version"],
    "node": ["node", "--version"],
    "npm": ["npm", "--version"],
    "pnpm": ["pnpm", "--version"],
    "yarn": ["yarn", "--version"],
    "bun": ["bun", "--version"],
    "deno": ["deno", "--version"],
    "cargo": ["cargo", "--version"],
    "rustc": ["rustc", "--version"],
    "go": ["go", "version"],
    "git": ["git", "--version"],
    "google-chrome": ["google-chrome", "--version"],
    "chromium": ["chromium", "--version"],
    "chromium-browser": ["chromium-browser", "--version"],
}
RECORDED_ENV = ("PATH", "LANG", "LC_ALL", "LC_CTYPE", "TZ", "SHELL", "TERM", "PYTHONUNBUFFERED", "NODE_ENV")
SETUP_CACHE_ENV = {
    "CARGO_HOME": ".cargo",
    "RUSTUP_HOME": ".rustup",
    "npm_config_cache": ".npm-cache",
    "PLAYWRIGHT_BROWSERS_PATH": ".cache/ms-playwright",
    "PUPPETEER_CACHE_DIR": ".cache/puppeteer",
    "YARN_CACHE_FOLDER": ".cache/yarn",
    "BUN_INSTALL_CACHE_DIR": ".cache/bun",
    "UV_CACHE_DIR": ".cache/uv",
    "HYPERFRAMES_CACHE_DIR": ".cache/hyperframes",
    "PYTHONUSERBASE": ".python",
    "GOPATH": ".go",
}
PSS_LINE = re.compile(rb"^Pss:\s+(\d+) kB", re.MULTILINE)
MIB = 1024 * 1024


class ProcUnavailable(Exception):
    pass


def default_proc_root() -> str:
    return os.environ.get(PROC_ROOT_ENV, "/proc")


def read_small(path: str, limit: int = 1 << 16) -> bytes | None:
    try:
        descriptor = os.open(path, os.O_RDONLY)
    except OSError:
        return None
    try:
        return os.read(descriptor, limit)
    except OSError:
        return None
    finally:
        os.close(descriptor)


def read_stat(proc_root: str, pid: int) -> dict | None:
    data = read_small(os.path.join(proc_root, str(pid), "stat"))
    if data is None:
        return None
    opening = data.find(b"(")
    closing = data.rfind(b")")
    if opening < 0 or closing <= opening:
        return None
    fields = data[closing + 2 :].split()
    if len(fields) < 22:
        return None
    return {
        "pid": pid,
        "comm": data[opening + 1 : closing].decode("utf-8", "replace"),
        "state": fields[0].decode("ascii", "replace"),
        "ppid": int(fields[1]),
        "starttime": fields[19].decode("ascii", "replace"),
        "rss_pages": int(fields[21]),
    }


def list_processes(proc_root: str) -> dict[int, dict]:
    try:
        entries = os.listdir(proc_root)
    except OSError as exc:
        raise ProcUnavailable(f"cannot list {proc_root}: {exc}") from exc
    processes = {}
    for entry in entries:
        if not entry.isdigit():
            continue
        stat = read_stat(proc_root, int(entry))
        if stat:
            processes[stat["pid"]] = stat
    return processes


def descends_from(processes: dict[int, dict], pid: int, ancestor_pid: int) -> bool:
    current = pid
    for _ in range(256):
        stat = processes.get(current)
        if not stat:
            return False
        if stat["ppid"] == ancestor_pid:
            return True
        if stat["ppid"] <= 1:
            return False
        current = stat["ppid"]
    return False


def process_tree(processes: dict[int, dict], root_pid: int, owner_pid: int) -> dict[int, dict]:
    return {
        pid: stat
        for pid, stat in processes.items()
        if pid == root_pid or stat["ppid"] == owner_pid or descends_from(processes, pid, root_pid)
    }


def read_pss_bytes(proc_root: str, pid: int) -> tuple[str, int | None]:
    path = os.path.join(proc_root, str(pid), "smaps_rollup")
    try:
        descriptor = os.open(path, os.O_RDONLY)
    except FileNotFoundError:
        return "missing", None
    except PermissionError:
        return "denied", None
    except OSError:
        return "error", None
    try:
        data = os.read(descriptor, 1 << 16)
    except OSError:
        return "error", None
    finally:
        os.close(descriptor)
    match = PSS_LINE.search(data)
    if not match:
        return "missing", None
    return "ok", int(match.group(1)) * 1024


def union_seconds(intervals) -> float:
    total = 0.0
    start = end = None
    for begin, finish in sorted(intervals):
        if end is None or begin > end:
            if end is not None:
                total += end - start
            start, end = begin, finish
        else:
            end = max(end, finish)
    if end is not None:
        total += end - start
    return total


def downsample(samples, points: int) -> list[list[float]]:
    if len(samples) <= points:
        return [list(sample[:4]) for sample in samples]
    size = len(samples) / points
    picked = []
    for index in range(points):
        low = int(index * size)
        high = max(low + 1, int((index + 1) * size))
        picked.append(max(samples[low:high], key=lambda sample: (sample[2], sample[1])))
    return [list(sample[:4]) for sample in picked]


class MemorySampler:
    def __init__(
        self,
        root_pid: int,
        owner_pid: int,
        interval_s: float = C.SAMPLE_INTERVAL_S,
        proc_root: str | None = None,
        timeout_s: float | None = None,
        on_timeout=None,
    ):
        self.root_pid = root_pid
        self.owner_pid = owner_pid
        self.interval_s = interval_s
        self.proc_root = proc_root or default_proc_root()
        self.page_size = os.sysconf("SC_PAGE_SIZE") if hasattr(os, "sysconf") else 4096
        self.timeout_s = timeout_s
        self.on_timeout = on_timeout
        self.samples: list[tuple] = []
        self.seen: dict[int, dict] = {}
        self.errors = 0
        self.last_error = None
        self.proc_available = True
        self.proc_error = None
        self.timed_out = False
        self.started_at: float | None = None
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        self.started_at = time.monotonic()
        self._thread = threading.Thread(target=self._run, name="memory-sampler", daemon=True)
        self._thread.start()

    def _run(self) -> None:
        next_tick = self.started_at
        while not self._stop.is_set():
            if self.proc_available:
                try:
                    self.take_sample()
                except ProcUnavailable as exc:
                    self.proc_available = False
                    self.proc_error = str(exc)
                except Exception as exc:
                    self.errors += 1
                    self.last_error = repr(exc)
            now = time.monotonic()
            if self.timeout_s is not None and not self.timed_out and now - self.started_at > self.timeout_s:
                self.timed_out = True
                if self.on_timeout:
                    self.on_timeout()
            next_tick += self.interval_s
            delay = next_tick - now
            if delay <= 0:
                next_tick = time.monotonic()
            else:
                self._stop.wait(delay)

    def take_sample(self) -> None:
        elapsed = time.monotonic() - self.started_at
        processes = list_processes(self.proc_root)
        tree = process_tree(processes, self.root_pid, self.owner_pid)
        rss_bytes = 0
        pss_bytes = 0
        pss_read = pss_missing = pss_denied = pss_error = 0
        live = 0
        for pid, stat in tree.items():
            rss_bytes += stat["rss_pages"] * self.page_size
            self._remember(pid, stat, elapsed)
            if stat["state"] == "Z":
                continue
            live += 1
            status, value = read_pss_bytes(self.proc_root, pid)
            if status == "ok":
                pss_bytes += value
                pss_read += 1
            elif status == "missing":
                pss_missing += 1
            elif status == "denied":
                pss_denied += 1
            else:
                pss_error += 1
        self.samples.append((elapsed, rss_bytes, pss_bytes, live, pss_read, pss_missing, pss_denied, pss_error))

    def _remember(self, pid: int, stat: dict, elapsed: float) -> None:
        entry = self.seen.get(pid)
        if entry is None or entry["starttime"] != stat["starttime"]:
            entry = {"pid": pid, "comm": stat["comm"], "starttime": stat["starttime"], "first_at_s": elapsed, "last_at_s": elapsed}
            self.seen[pid] = entry
        entry["last_at_s"] = elapsed

    def stop(self, join_s: float = 10.0) -> None:
        self._stop.set()
        if self._thread:
            self._thread.join(join_s)

    def alive_descendants(self) -> list[tuple[int, str]]:
        if not self.proc_available:
            return []
        alive = []
        for pid, entry in self.seen.items():
            if pid == self.root_pid:
                continue
            stat = read_stat(self.proc_root, pid)
            if stat and stat["starttime"] == entry["starttime"] and stat["state"] != "Z":
                alive.append((pid, entry["comm"]))
        return sorted(alive)

    def summary(self) -> dict:
        if not self.proc_available:
            return {
                "available": False,
                "proc_root": self.proc_root,
                "proc_error": self.proc_error,
                "note": C.MEMORY_NOTE_UNAVAILABLE,
            }
        duration = None
        if self.samples:
            duration = round(self.samples[-1][0] + self.interval_s, 3)
        peak_rss = max(self.samples, key=lambda sample: sample[1], default=None)
        pss_samples = [sample for sample in self.samples if sample[4] > 0]
        peak_pss = max(pss_samples, key=lambda sample: sample[2], default=None)
        groups = {}
        for entry in self.seen.values():
            group = groups.setdefault(entry["comm"], {"processes": 0, "intervals": []})
            group["processes"] += 1
            group["intervals"].append((entry["first_at_s"], entry["last_at_s"] + self.interval_s))
        compile_intervals = []
        observed = {}
        for comm, group in groups.items():
            first = min(interval[0] for interval in group["intervals"])
            last = max(interval[1] for interval in group["intervals"])
            observed[comm] = {
                "processes": group["processes"],
                "first_at_s": round(first, 3),
                "last_at_s": round(last, 3),
                "seconds": round(union_seconds(group["intervals"]), 3),
            }
            if comm in COMPILE_PROCESS_NAMES:
                compile_intervals.extend(group["intervals"])
        pss_read_errors = {
            "missing": sum(sample[5] for sample in self.samples),
            "denied": sum(sample[6] for sample in self.samples),
            "error": sum(sample[7] for sample in self.samples),
        }
        pss_available = bool(pss_samples)
        if not pss_samples:
            note = C.MEMORY_NOTE_RSS
        elif any(pss_read_errors.values()):
            note = C.MEMORY_NOTE_PSS + " Some PSS readings failed, so the PSS peak is a lower bound; see pss_read_errors."
        else:
            note = C.MEMORY_NOTE_PSS
        return {
            "available": True,
            "proc_root": self.proc_root,
            "page_size": self.page_size,
            "sample_interval_ms": round(self.interval_s * 1000),
            "samples": len(self.samples),
            "sampled_duration_s": duration,
            "effective_sample_interval_ms": round(duration * 1000 / len(self.samples), 1) if duration and len(self.samples) > 1 else None,
            "sampling_errors": self.errors,
            "last_sampling_error": self.last_error,
            "main_figure": "pss" if pss_available else "rss",
            "pss_available": pss_available,
            "pss_samples": len(pss_samples),
            "pss_read_errors": pss_read_errors,
            "peak_rss_sum_bytes": peak_rss[1] if peak_rss else None,
            "peak_rss_sum_at_s": round(peak_rss[0], 3) if peak_rss else None,
            "peak_pss_sum_bytes": peak_pss[2] if peak_pss else None,
            "peak_pss_sum_at_s": round(peak_pss[0], 3) if peak_pss else None,
            "max_live_processes": max((sample[3] for sample in self.samples), default=0),
            "live_processes_at_rss_peak": peak_rss[3] if peak_rss else None,
            "live_processes_at_pss_peak": peak_pss[3] if peak_pss else None,
            "observed_processes": dict(sorted(observed.items(), key=lambda item: -item[1]["seconds"])[:OBSERVED_PROCESS_LIMIT]),
            "compile_observed_s": round(union_seconds(compile_intervals), 3) if compile_intervals else None,
            "series_downsampled": downsample(self.samples, C.SERIES_DOWNSAMPLE_POINTS),
            "note": note,
        }


@contextlib.contextmanager
def only_one_benchmark(lock_path: str | None = None):
    lock_path = lock_path or os.path.join(tempfile.gettempdir(), LOCK_FILE)
    with open(lock_path, "a", encoding="utf-8") as handle:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise C.HarnessError(f"another benchmark is already running on this machine (lock: {lock_path}); runs are never made in parallel") from None
        yield


def cpu_ticks(proc_root: str) -> tuple[int, int] | None:
    raw = read_small(os.path.join(proc_root, "stat"))
    fields = raw.split(b"\n", 1)[0].split() if raw else []
    if len(fields) < 6 or fields[0] != b"cpu":
        return None
    values = [int(value) for value in fields[1:9]]
    return sum(values), values[3] + values[4]


def cpu_busy_share(proc_root: str, interval_s: float) -> float | None:
    before = cpu_ticks(proc_root)
    if before is None:
        return None
    time.sleep(interval_s)
    after = cpu_ticks(proc_root)
    if after is None or after[0] <= before[0]:
        return 0.0
    total = after[0] - before[0]
    return round((total - (after[1] - before[1])) / total, 4)


def gpu_busy_percent() -> int | None:
    try:
        result = subprocess.run(
            ["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"], capture_output=True, text=True, timeout=20
        )
        return max(int(line) for line in result.stdout.split()) if result.returncode == 0 else None
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None


def wait_until_quiet(proc_root: str, timeout_s: float = QUIET_TIMEOUT_S, interval_s: float = 1.0) -> dict | None:
    started = time.monotonic()
    while True:
        cpu = cpu_busy_share(proc_root, interval_s)
        if cpu is None:
            return None
        gpu = gpu_busy_percent()
        waited = round(time.monotonic() - started, 1)
        if cpu <= QUIET_CPU_SHARE and (gpu is None or gpu <= QUIET_GPU_PERCENT):
            return {"cpu_busy_share": cpu, "gpu_busy_percent": gpu, "waited_s": waited}
        if waited >= timeout_s:
            raise C.HarnessError(
                f"the machine is not quiet after {waited:.0f} s (CPU {cpu:.0%} busy, GPU {gpu if gpu is not None else '?'}% busy); stop the other work, then continue with --resume"
            )


def enable_subreaper() -> bool:
    if not sys.platform.startswith("linux"):
        return False
    try:
        libc = ctypes.CDLL(None, use_errno=True)
        return libc.prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0) == 0
    except Exception:
        return False


def terminate(pid: int, sig=signal.SIGTERM) -> None:
    try:
        os.kill(pid, sig)
    except OSError:
        pass


def terminate_group(pid: int, sig=signal.SIGKILL) -> None:
    try:
        os.killpg(pid, sig)
    except OSError:
        terminate(pid, sig)


def process_exists(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def reap_child(pid: int) -> tuple[bool, float, float] | None:
    try:
        waited, _, rusage = os.wait4(pid, os.WNOHANG)
    except ChildProcessError:
        return None
    if waited == 0:
        return False, 0.0, 0.0
    return True, rusage.ru_utime, rusage.ru_stime


def drain(pending: dict[int, str], deadline: float, result: dict) -> None:
    while pending and time.monotonic() < deadline:
        for pid in list(pending):
            reaped = reap_child(pid)
            gone = reaped is None and not process_exists(pid)
            if reaped is not None and reaped[0]:
                result["leftover_cpu_user_s"] += reaped[1]
                result["leftover_cpu_system_s"] += reaped[2]
                gone = True
            if gone:
                del pending[pid]
        if pending:
            time.sleep(0.05)


def collect_leftovers(sampler: MemorySampler | None, grace_s: float = LEFTOVER_GRACE_S) -> dict:
    alive = sampler.alive_descendants() if sampler else []
    result = {
        "leftover_processes": [{"pid": pid, "comm": comm} for pid, comm in alive],
        "leftover_cpu_user_s": 0.0,
        "leftover_cpu_system_s": 0.0,
        "leftover_sigterm": 0,
        "leftover_sigkill": [],
        "leftover_still_alive": [],
    }
    if not alive:
        return result
    for pid, _ in alive:
        terminate(pid, signal.SIGTERM)
    result["leftover_sigterm"] = len(alive)
    pending = dict(alive)
    drain(pending, time.monotonic() + grace_s, result)
    for pid, comm in pending.items():
        terminate(pid, signal.SIGKILL)
        result["leftover_sigkill"].append(comm)
    drain(pending, time.monotonic() + 2.0, result)
    result["leftover_still_alive"] = sorted(pending.values())
    result["leftover_cpu_user_s"] = round(result["leftover_cpu_user_s"], 4)
    result["leftover_cpu_system_s"] = round(result["leftover_cpu_system_s"], 4)
    return result


def sanitize_file(path: str, replacements) -> bool:
    pairs = [(needle.encode(), replacement.encode()) for needle, replacement in replacements if needle]
    if not pairs:
        return False
    keep = max(len(needle) for needle, _ in pairs) - 1
    changed = False
    parts = []
    tail = b""
    with open(path, "rb") as source:
        while True:
            data = source.read(1 << 20)
            if not data:
                break
            buffer = tail + data
            limit = max(len(buffer) - keep, 0)
            position = 0
            work = b""
            while True:
                found = None
                for needle, replacement in pairs:
                    index = buffer.find(needle, position)
                    if index != -1 and index < limit and (found is None or index < found[0]):
                        found = (index, needle, replacement)
                if found is None:
                    break
                index, needle, replacement = found
                work += buffer[position:index] + replacement
                position = index + len(needle)
                changed = True
            cut = max(position, limit)
            parts.append(work + buffer[position:cut])
            tail = buffer[cut:]
    for needle, replacement in pairs:
        if needle in tail:
            tail = tail.replace(needle, replacement)
            changed = True
    parts.append(tail)
    if changed:
        with open(path, "wb") as target:
            target.write(b"".join(parts))
    return changed


class Watchdog:
    def __init__(self, pid: int, on_fire=None):
        self.pid = pid
        self.timed_out = False
        self.on_fire = on_fire
        self.timer = None

    def fire(self) -> None:
        self.timed_out = True
        terminate_group(self.pid, signal.SIGKILL)
        if self.on_fire:
            self.on_fire()

    def arm(self, timeout_s: float | None) -> None:
        if timeout_s is None:
            return
        self.timer = threading.Timer(timeout_s, self.fire)
        self.timer.daemon = True
        self.timer.start()

    def disarm(self) -> None:
        if self.timer:
            self.timer.cancel()


def run_command(
    argv,
    cwd: str,
    log_path: str,
    timeout_s: float | None,
    sample: bool = True,
    proc_root: str | None = None,
    sanitizer: Sanitizer | None = None,
    env: dict | None = None,
) -> dict:
    os.makedirs(os.path.dirname(log_path), exist_ok=True)
    launched_epoch = time.time()
    started = time.monotonic()
    sampler = None
    watchdog = None
    status = None
    rusage = None
    failure = None
    process = None
    wall_s = 0.0
    with open(log_path, "wb") as log:
        try:
            process = subprocess.Popen(
                list(argv),
                cwd=cwd,
                stdin=subprocess.DEVNULL,
                stdout=log,
                stderr=subprocess.STDOUT,
                start_new_session=True,
                env=env,
            )
        except OSError as exc:
            return {
                "argv": display_argv(argv, sanitizer),
                "returncode": None,
                "signal": None,
                "error": f"could not launch: {exc}",
                "not_found": isinstance(exc, FileNotFoundError),
                "wall_s": 0.0,
                "launched_epoch": round(launched_epoch, 3),
                "cpu_user_s": 0.0,
                "cpu_system_s": 0.0,
                "cpu_total_s": 0.0,
                "max_rss_single_process_bytes": 0,
                "timed_out": False,
                "memory": None,
                "leftovers": None,
            }
        if sample:
            watchdog = Watchdog(process.pid)
            sampler = MemorySampler(process.pid, os.getpid(), proc_root=proc_root, timeout_s=timeout_s, on_timeout=watchdog.fire)
            sampler.start()
        else:
            watchdog = Watchdog(process.pid)
            watchdog.arm(timeout_s)
        while True:
            try:
                _, status, rusage = os.wait4(process.pid, 0)
                break
            except ChildProcessError as exc:
                failure = f"wait4 failed: {exc}"
                break
        wall_s = time.monotonic() - started
    if sampler:
        sampler.stop()
    if watchdog:
        watchdog.disarm()
    leftovers = collect_leftovers(sampler) if sampler else None
    if sanitizer:
        sanitizer.log(log_path)
    exit_code = os.waitstatus_to_exitcode(status) if status is not None else None
    if exit_code is not None:
        process.returncode = exit_code
    user = rusage.ru_utime if rusage else 0.0
    system = rusage.ru_stime if rusage else 0.0
    leftover_user = leftovers["leftover_cpu_user_s"] if leftovers else 0.0
    leftover_system = leftovers["leftover_cpu_system_s"] if leftovers else 0.0
    max_rss_kb = rusage.ru_maxrss if rusage else 0
    if sys.platform == "darwin":
        max_rss_kb //= 1024
    return {
        "argv": display_argv(argv, sanitizer),
        "pid": process.pid,
        "returncode": exit_code,
        "signal": -exit_code if exit_code is not None and exit_code < 0 else None,
        "error": failure,
        "wall_s": round(wall_s, 4),
        "launched_epoch": round(launched_epoch, 3),
        "cpu_user_s": round(user + leftover_user, 4),
        "cpu_system_s": round(system + leftover_system, 4),
        "cpu_total_s": round(user + system + leftover_user + leftover_system, 4),
        "max_rss_single_process_bytes": max_rss_kb * 1024,
        "timed_out": bool(sampler and sampler.timed_out) or bool(watchdog and watchdog.timed_out),
        "timeout_s": timeout_s,
        "memory": sampler.summary() if sampler else None,
        "leftovers": leftovers,
    }


def display_argv(argv, sanitizer: Sanitizer | None) -> list[str]:
    return [sanitizer.text(str(part)) if sanitizer else str(part) for part in argv]


def tree_snapshot(root: str) -> dict[str, int]:
    snapshot = {}
    for dirpath, _, filenames in os.walk(root, followlinks=False):
        for filename in filenames:
            path = os.path.join(dirpath, filename)
            try:
                snapshot[os.path.relpath(path, root)] = os.lstat(path).st_size
            except OSError:
                continue
    return snapshot


def top_level_totals(files: dict[str, int], limit: int = 15) -> dict[str, int]:
    totals = {}
    for path, size in files.items():
        top = path.split(os.sep)[0]
        totals[top] = totals.get(top, 0) + size
    return dict(sorted(totals.items(), key=lambda item: -item[1])[:limit])


def snapshot_diff(before: dict[str, int], after: dict[str, int]) -> dict:
    deleted = {path: size for path, size in before.items() if path not in after}
    added = {path: size for path, size in after.items() if path not in before}
    return {
        "deleted_files": len(deleted),
        "deleted_bytes": sum(deleted.values()),
        "deleted_by_top_level": top_level_totals(deleted),
        "deleted_examples": sorted(deleted)[:25],
        "added_files": len(added),
        "added_bytes": sum(added.values()),
        "files_before": len(before),
        "files_after": len(after),
    }


def categorize_path(relative_path: str) -> str | None:
    components = [part.lower() for part in relative_path.split(os.sep)]
    for category, names in DISK_CATEGORIES:
        if any(component in names for component in components):
            return category
    return None


def disk_usage(root: str) -> dict:
    files = dirs = 0
    total = allocated = 0
    by_top: dict[str, int] = {}
    categories = {name: 0 for name, _ in DISK_CATEGORIES}
    categories["other"] = 0
    for dirpath, _, filenames in os.walk(root, followlinks=False):
        dirs += 1
        for filename in filenames:
            path = os.path.join(dirpath, filename)
            try:
                stat = os.lstat(path)
            except OSError:
                continue
            files += 1
            total += stat.st_size
            allocated += getattr(stat, "st_blocks", 0) * 512
            relative = os.path.relpath(path, root)
            top = relative.split(os.sep)[0]
            by_top[top] = by_top.get(top, 0) + stat.st_size
            categories[categorize_path(relative) or "other"] += stat.st_size
    return {
        "files": files,
        "dirs": dirs,
        "bytes": total,
        "allocated_bytes": allocated,
        "by_top_level": dict(sorted(by_top.items(), key=lambda item: -item[1])),
        "categories": dict(sorted(categories.items(), key=lambda item: -item[1])),
        "category_note": "categories are a heuristic from folder names (node_modules, target, .cache, chrome, .cargo, ...)",
    }


def read_os_release() -> dict:
    info = {}
    for line in (C.read_text("/etc/os-release") or "").splitlines():
        key, separator, value = line.partition("=")
        if separator:
            info[key] = value.strip('"')
    return info


def parse_keyvals_file(path: str) -> dict[str, str]:
    values = {}
    for line in (C.read_text(path) or "").splitlines():
        key, separator, value = line.partition(":")
        if separator:
            values[key] = value.strip()
    return values


def parse_lscpu(text: str) -> dict:
    wanted = {
        "Architecture", "CPU(s)", "Thread(s) per core", "Core(s) per socket", "Socket(s)", "Model name", "CPU family",
        "Model", "Stepping", "CPU max MHz", "CPU min MHz", "L1d cache", "L1i cache", "L2 cache", "L3 cache", "NUMA node(s)",
        "Virtualization", "Hypervisor vendor",
    }
    parsed = {}
    for line in text.splitlines():
        key, separator, value = line.partition(":")
        key = key.strip()
        if not separator:
            continue
        if key in wanted:
            parsed[key] = value.strip()
        elif key == "Flags":
            flags = set(value.split())
            parsed["avx2"] = "avx2" in flags
            parsed["avx512f"] = "avx512f" in flags
    return parsed


def darwin_sysctl(name: str) -> str | None:
    result = C.command_output(["sysctl", "-n", name], timeout=15)
    return result["stdout"].strip() if result["returncode"] == 0 else None


def capture_machine() -> dict:
    info = {
        "captured": C.utc_now(),
        "system": platform.system(),
        "kernel": platform.release(),
        "kernel_version": platform.version(),
        "machine": platform.machine(),
        "python": platform.python_version(),
        "cpu_count": os.cpu_count(),
        "memory_proc_root": default_proc_root(),
    }
    if sys.platform.startswith("linux"):
        info["os_release"] = read_os_release()
        meminfo = parse_keyvals_file("/proc/meminfo")
        for key, name in (("MemTotal", "mem_total_bytes"), ("SwapTotal", "swap_total_bytes"), ("MemAvailable", "mem_available_bytes")):
            if key in meminfo:
                info[name] = int(meminfo[key].split()[0]) * 1024
        info["kernel_cmdline"] = (C.read_text("/proc/cmdline") or "").strip()
        info["cpu_governor"] = (C.read_text("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor") or "").strip() or None
        info["cpu_governor_driver"] = (C.read_text("/sys/devices/system/cpu/cpu0/cpufreq/scaling_driver") or "").strip() or None
        lscpu = C.command_output(["lscpu"], timeout=30)
        if lscpu["returncode"] == 0:
            info["lscpu"] = parse_lscpu(lscpu["stdout"])
        nvidia = C.command_output(["nvidia-smi", "--query-gpu=name,driver_version,memory.total", "--format=csv,noheader"], timeout=30)
        if nvidia["returncode"] == 0:
            info["nvidia_smi"] = nvidia["stdout"].strip().splitlines()
        lspci = C.command_output(["lspci", "-nn"], timeout=30)
        if lspci["returncode"] == 0:
            info["pci_display"] = [line.strip() for line in lspci["stdout"].splitlines() if re.search(r"VGA|3D|Display", line)]
        try:
            info["loadavg"] = list(os.getloadavg())
        except OSError:
            info["loadavg"] = None
    elif sys.platform == "darwin":
        memsize = darwin_sysctl("hw.memsize")
        info["mem_total_bytes"] = int(memsize) if memsize and memsize.isdigit() else None
        info["cpu"] = darwin_sysctl("machdep.cpu.brand_string")
    return info


def machine_fingerprint(machine: dict) -> str:
    keys = [
        machine.get("system"),
        machine.get("kernel"),
        machine.get("machine"),
        (machine.get("os_release") or {}).get("VERSION_ID"),
        (machine.get("lscpu") or {}).get("Model name"),
        machine.get("cpu"),
        machine.get("cpu_count"),
        machine.get("mem_total_bytes"),
        (machine.get("nvidia_smi") or [None])[0],
    ]
    return hashlib.sha256(json.dumps(keys, sort_keys=True).encode()).hexdigest()[:16]


def git_info(repo_root: str) -> dict:
    info = {"commit": None, "dirty_tool_files": []}
    head = C.command_output(["git", "rev-parse", "HEAD"], cwd=repo_root, timeout=30)
    if head["returncode"] == 0:
        info["commit"] = head["stdout"].strip()
    status = C.command_output(["git", "status", "--porcelain", "--", "tools"], cwd=repo_root, timeout=30)
    if status["returncode"] == 0:
        info["dirty_tool_files"] = [line for line in status["stdout"].splitlines() if line.strip()][:200]
    return info


def capture_versions(repo_root: str, tools: dict) -> dict:
    versions = {"ffmpeg": None, "ffprobe": None, "others": {}, "tools": {}, "git": git_info(repo_root), "env": {}}
    for name, argv in VERSION_COMMANDS.items():
        found = C.command_version(argv)
        if not found:
            continue
        if name in ("ffmpeg", "ffprobe"):
            lines = found["output"].splitlines()
            found["first_line"] = lines[0] if lines else ""
            found["configuration"] = next((line for line in lines if line.startswith("configuration:")), "")
            versions[name] = found
        else:
            versions["others"][name] = {"path": found["path"], "output": found["output"].splitlines()[0] if found["output"] else ""}
    for name, tool in tools.items():
        entry = {"hashes": tool["hashes"], "lockfiles": tool["lockfiles"], "versions_sh": None}
        hook = os.path.join(tool["dir"], "versions.sh")
        if os.path.isfile(hook):
            argv, _ = launch_argv(hook, "versions.sh")
            result = C.command_output(argv, cwd=tool["dir"], timeout=120)
            entry["versions_sh"] = {"returncode": result["returncode"], "output": (result["stdout"] + result["stderr"]).strip()}
        versions["tools"][name] = entry
    for key in RECORDED_ENV:
        if key in os.environ:
            versions["env"][key] = os.environ[key]
    return versions


def launch_argv(script: str, fallback_name: str) -> tuple[list[str], str | None]:
    if os.access(script, os.X_OK):
        return [script], None
    return ["bash", script], f"{fallback_name} is not executable, launched with bash"


def make_check(name: str, severity: str, expected, actual, ok=None, note=None) -> dict:
    check = {"name": name, "severity": severity, "expected": expected, "actual": actual}
    if ok is not None:
        check["ok"] = bool(ok)
    else:
        check["ok"] = severity == "info" or expected == actual
    if note:
        check["note"] = note
    return check


def within(value: float | None, target: float, tolerance: float) -> bool:
    return value is not None and abs(value - target) <= tolerance


def validate_output(
    path: str,
    scene: dict,
    track: str,
    launched_epoch: float | None,
    count_packets: bool = True,
    timeout: float = C.FFPROBE_TIMEOUT_S,
) -> tuple[dict | None, list[dict], dict | None]:
    encoder_severity = "info" if track == C.ANY_ENCODER_TRACK else "warn"
    checks = []
    if not os.path.isfile(path):
        checks.append(make_check("output_exists", "fail", True, False))
        return None, checks, None
    size = os.path.getsize(path)
    mtime = os.path.getmtime(path)
    checks.append(make_check("output_exists", "fail", True, True))
    checks.append(make_check("output_non_empty", "fail", True, size > 0, note=f"{size} bytes"))
    if launched_epoch is not None:
        checks.append(
            make_check(
                "output_written_by_this_run",
                "fail",
                True,
                mtime >= launched_epoch - 1,
                note=f"mtime {mtime:.3f}, launched {launched_epoch:.3f}",
            )
        )
    info = C.ffprobe_json(path, timeout=timeout, count_packets=count_packets)
    video = C.video_stream(info)
    audio = C.audio_streams(info)
    if not video:
        checks.append(make_check("video_stream", "fail", True, False))
        return info, checks, None
    checks.append(make_check("video_stream", "fail", True, True))
    checks.append(make_check("width", "fail", scene["width"], video.get("width")))
    checks.append(make_check("height", "fail", scene["height"], video.get("height")))
    checks.append(make_check("pixel_format", "fail", C.PIXEL_FORMAT, video.get("pix_fmt")))
    fps_r = C.parse_fraction(video.get("r_frame_rate"))
    fps_avg = C.parse_fraction(video.get("avg_frame_rate"))
    fps_ok = any(fps is not None and abs(fps - scene["fps"]) < 0.01 for fps in (fps_r, fps_avg))
    checks.append(make_check("frame_rate", "fail", scene["fps"], {"r_frame_rate": fps_r, "avg_frame_rate": fps_avg}, ok=fps_ok))
    frames = C.frame_count(video, count_packets)
    checks.append(make_check("frame_count", "fail", scene["frames"], frames, note="nb_read_packets" if count_packets else "nb_read_frames"))
    expected_duration = scene["frames"] / scene["fps"]
    tolerance = C.DURATION_TOLERANCE_FRAMES / scene["fps"]
    duration = C.parse_fraction((info.get("format") or {}).get("duration"))
    checks.append(
        make_check(
            "duration_s",
            "fail",
            round(expected_duration, 4),
            C.number(duration),
            ok=within(duration, expected_duration, tolerance),
            note=f"tolerance {C.DURATION_TOLERANCE_FRAMES} frames",
        )
    )
    checks.append(make_check("video_stream_duration_s", "info", None, C.number(C.parse_fraction(video.get("duration")))))
    checks.append(make_check("video_start_time_s", "info", 0, C.number(C.parse_fraction(video.get("start_time")))))
    checks.append(make_check("video_codec", encoder_severity, C.VIDEO_CODEC, video.get("codec_name")))
    checks.append(make_check("profile", encoder_severity, C.VIDEO_PROFILE, video.get("profile")))
    checks.append(make_check("level", "info", None, video.get("level")))
    checks.append(make_check("bit_rate_bps", "info", None, (info.get("format") or {}).get("bit_rate")))
    if scene["audio"] is True:
        checks.append(make_check("audio_stream", "fail", True, bool(audio)))
        first = audio[0] if audio else {}
        try:
            sample_rate = int(first.get("sample_rate"))
        except (TypeError, ValueError):
            sample_rate = None
        checks.append(make_check("audio_codec", "warn", C.AUDIO_CODEC, first.get("codec_name")))
        checks.append(make_check("audio_sample_rate", "warn", C.AUDIO_SAMPLE_RATE, sample_rate))
        checks.append(make_check("audio_channels", "warn", C.AUDIO_CHANNELS, first.get("channels")))
        audio_duration = C.parse_fraction(first.get("duration"))
        checks.append(
            make_check(
                "audio_duration_s",
                "warn",
                round(expected_duration, 4),
                C.number(audio_duration),
                ok=within(audio_duration, expected_duration, tolerance),
            )
        )
    elif scene["audio"] is False:
        present = [stream.get("codec_name") for stream in audio]
        checks.append(make_check("audio_stream_in_silent_scene", "info", "none (an empty stream is allowed)", present or "none"))
    else:
        present = [stream.get("codec_name") for stream in audio]
        checks.append(make_check("audio_streams", "info", "not specified by the scene", present or "none"))
    encoder = C.x264_settings(path)
    if encoder and "options" in encoder:
        options = encoder["options"]
        checks.append(
            make_check(
                "x264_rate_control",
                encoder_severity,
                {"rc": "crf", "crf": C.X264_TARGET_CRF},
                {"rc": options.get("rc"), "crf": options.get("crf")},
                ok=options.get("rc") == "crf" and options.get("crf") == C.X264_TARGET_CRF,
            )
        )
        deviations = C.x264_medium_deviations(options)
        checks.append(make_check("x264_preset_medium_options", encoder_severity, "medium", deviations or "medium", ok=not deviations))
    else:
        checks.append(make_check("x264_settings", "info", "x264 options SEI in the first bytes", "not found" if not encoder else "present"))
    color = {key: video.get(key) for key in ("color_space", "color_primaries", "color_transfer", "color_range")}
    checks.append(make_check("color_tags", "info", "bt709 for all three", color))
    return info, checks, encoder


def status_from(render: dict, output_exists: bool, checks: list[dict], ffprobe_error: str | None) -> tuple[str, list[dict], str | None]:
    deviations = [check for check in checks if check["severity"] == "warn" and not check["ok"]]
    failed = [check for check in checks if check["severity"] == "fail" and not check["ok"]]
    if render["error"]:
        return "harness_error", deviations, render["error"]
    if render["timed_out"]:
        return "timeout", deviations, f"render exceeded the {render['timeout_s']:g} s limit and was killed"
    if render["returncode"] != 0:
        reason = f"exit code {render['returncode']}" if render["returncode"] is not None else "not launched"
        if render.get("signal"):
            reason = f"killed by signal {render['signal']}"
        return "failed", deviations, reason
    if not output_exists:
        return "failed", deviations, "exit code 0 but no output file"
    if ffprobe_error:
        return "ffprobe_failed", deviations, ffprobe_error
    if failed:
        return "invalid", deviations, "output check failed: " + ", ".join(check["name"] for check in failed)
    return "ok", deviations, None


def compile_time(metrics: dict, memory: dict | None) -> tuple[float | None, str | None]:
    for name in C.COMPILE_METRIC_NAMES:
        if name in metrics:
            return metrics[name], "harness-metric line in the render log"
    if memory and memory.get("available") and memory.get("compile_observed_s") is not None:
        return memory["compile_observed_s"], "rustc and linker processes seen in the tree, 50 ms samples"
    return None, None


def render_stage(
    job: dict,
    output_path: str,
    log_path: str,
    timeout_s: float,
    repo_root: str,
    scenes: dict,
    sanitizer,
    proc_root: str | None = None,
    count_packets: bool = True,
    env_overrides: dict | None = None,
) -> dict:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    if os.path.exists(output_path):
        os.remove(output_path)
    tool = job["tool_info"]
    scene = scenes[job["scene"]]
    argv, note = launch_argv(tool["render"], "render.sh")
    argv = argv + [job["scene"], job["track"], output_path]
    quiet = wait_until_quiet(proc_root or default_proc_root())
    try:
        loadavg = list(os.getloadavg())
    except OSError:
        loadavg = None
    env = {**os.environ, **env_overrides} if env_overrides else None
    render = run_command(argv, tool["dir"], log_path, timeout_s, proc_root=proc_root, sanitizer=sanitizer, env=env)
    output = {"path": C.display_path(output_path, repo_root), "exists": os.path.isfile(output_path)}
    if output["exists"]:
        output["size_bytes"] = os.path.getsize(output_path)
        output["sha256"] = C.sha256_of_file(output_path)
        output["mtime_epoch"] = round(os.path.getmtime(output_path), 3)
    ffprobe_raw, checks, encoder, ffprobe_error = None, [], None, None
    if output["exists"]:
        try:
            ffprobe_raw, checks, encoder = validate_output(
                output_path, scene, job["track"], render["launched_epoch"], count_packets=count_packets
            )
        except C.HarnessError as exc:
            ffprobe_error = str(exc)
            checks.append(make_check("ffprobe", "fail", "ran", "failed", note=str(exc)))
    else:
        checks.append(make_check("output_exists", "fail", True, False))
    if ffprobe_raw is not None and sanitizer:
        ffprobe_raw = sanitizer.json(ffprobe_raw)
    status, deviations, reason = status_from(render, output["exists"], checks, ffprobe_error)
    metrics = C.parse_metric_lines(C.read_text(log_path, METRIC_LOG_SCAN_BYTES) or "") if os.path.isfile(log_path) else {}
    compile_s, compile_source = compile_time(metrics, render["memory"])
    return {
        "command": render["argv"],
        "launch_note": note,
        "env_overrides": sanitizer.json(env_overrides) if env_overrides else {},
        "pid": render["pid"],
        "returncode": render["returncode"],
        "signal": render["signal"],
        "error": render["error"],
        "wall_s": render["wall_s"],
        "cpu_user_s": render["cpu_user_s"],
        "cpu_system_s": render["cpu_system_s"],
        "cpu_total_s": render["cpu_total_s"],
        "max_rss_single_process_bytes": render["max_rss_single_process_bytes"],
        "timed_out": render["timed_out"],
        "timeout_s": timeout_s,
        "memory": render["memory"],
        "leftovers": render["leftovers"],
        "loadavg_before": loadavg,
        "quiet_before": quiet,
        "log": C.display_path(log_path, repo_root),
        "metrics": metrics,
        "compile_s": compile_s,
        "compile_source": compile_source,
        "output": output,
        "ffprobe": ffprobe_raw,
        "encoder_settings": encoder,
        "checks": checks,
        "status": status,
        "deviations": deviations,
        "reason": reason,
    }


def write_series(memory: dict, path: str) -> None:
    with open(path, "w", encoding="utf-8") as handle:
        handle.write("t_s,rss_sum_bytes,pss_sum_bytes,live_processes\n")
        for sample in memory.get("series_downsampled", []):
            handle.write(",".join(str(value) for value in sample) + "\n")


def keep_output(phase: str, policy: str) -> bool:
    if policy == "all":
        return True
    if policy == "none":
        return False
    return phase == C.COLD_PHASE


def tuned_env(job: dict, sweep: dict) -> tuple[dict | None, dict | None]:
    if not job["track"].startswith("tuned"):
        return None, None
    result = sweep.get(job["tool"])
    if not result:
        return None, {"status": "no sweep.json"}
    winner = result.get("winner")
    if result.get("ignored"):
        return None, {"status": result["status"], "ignored": True}
    if not winner:
        return None, {"status": result.get("status"), "note": "no valid sweep entry; tuned runs use the tool's own settings"}
    return winner["env"], {"status": result.get("status"), "name": winner["name"], "total_s": winner.get("total_s")}


def execute_run(job: dict, phase: str, session: C.Session, ctx: dict) -> dict:
    identifier = C.job_id(job["tool"], job["scene"], job["track"])
    run_path = session.run_path(identifier, phase)
    record = {
        "job": identifier,
        "tool": job["tool"],
        "scene": job["scene"],
        "track": job["track"],
        "phase": phase,
        "status": "running",
        "final": False,
        "started": C.utc_now(),
        "pid": os.getpid(),
    }
    C.write_json(run_path, record)
    tool = job["tool_info"]
    try:
        output_path = session.output_path(identifier, phase)
        clean = run_clean(tool, session.log_path(identifier, phase, "clean"), ctx)
        record["clean"] = clean
        if clean["missing"]:
            record["status"] = "clean_failed"
            record["reason"] = "no clean.sh in the tool folder"
            record["render"] = None
        elif clean["timed_out"]:
            record["status"] = "clean_failed"
            record["reason"] = f"clean.sh exceeded {ctx['clean_timeout_s']:g} s and was killed"
            record["render"] = None
        elif clean["returncode"] != 0:
            record["status"] = "clean_failed"
            record["reason"] = f"clean.sh exit code {clean['returncode']}"
            record["render"] = None
        else:
            env_overrides, sweep_entry = tuned_env(job, ctx.get("sweep") or {})
            record["sweep_entry"] = sweep_entry
            stage = render_stage(
                job,
                output_path,
                session.log_path(identifier, phase, "render"),
                ctx["timeout_s"],
                ctx["repo_root"],
                ctx["scenes"],
                ctx["sanitizer"],
                proc_root=ctx.get("proc_root"),
                count_packets=ctx["count_packets"],
                env_overrides=env_overrides,
            )
            record["render"] = stage
            record["status"] = stage["status"]
            record["reason"] = stage["reason"]
            record["deviations"] = stage["deviations"]
            stage["output"]["kept"] = bool(stage["output"]["exists"] and keep_output(phase, ctx["keep_outputs"]))
            if stage["output"]["exists"] and not stage["output"]["kept"]:
                os.remove(output_path)
    except Exception as exc:
        record["status"] = "harness_error"
        record["reason"] = f"harness exception: {exc!r}"
        record["traceback"] = traceback.format_exc()
    record["finished"] = C.utc_now()
    record["final"] = True
    memory = ((record.get("render") or {}).get("memory")) or {}
    if ctx.get("keep_series") and memory.get("available"):
        write_series(memory, run_path[: -len(".json")] + ".memory.csv")
    return record


def run_clean(tool: dict, log_path: str, ctx: dict) -> dict:
    if not tool["clean"]:
        return {"returncode": None, "timed_out": False, "wall_s": 0.0, "log": None, "missing": True, "deleted": None}
    before = tree_snapshot(tool["dir"])
    argv, note = launch_argv(tool["clean"], "clean.sh")
    result = run_command(argv, tool["dir"], log_path, ctx["clean_timeout_s"], sample=False, sanitizer=ctx["sanitizer"])
    result["deleted"] = snapshot_diff(before, tree_snapshot(tool["dir"]))
    result["log"] = C.display_path(log_path, ctx["repo_root"])
    result["launch_note"] = note
    result["missing"] = False
    for key in ("argv", "memory", "leftovers", "max_rss_single_process_bytes", "launched_epoch", "pid"):
        del result[key]
    return result


def split_list(text: str | None) -> list[str] | None:
    if not text:
        return None
    return [part.strip() for part in text.split(",") if part.strip()]


def parse_tracks(text: str) -> list[str]:
    tracks = split_list(text) or []
    unknown = [track for track in tracks if track not in C.TRACKS]
    if unknown or not tracks:
        raise C.HarnessError(f"tracks must be a subset of {', '.join(C.TRACKS)}; got {text!r}")
    return tracks


def resolve_repo_root(explicit: str | None) -> str:
    if explicit:
        return os.path.abspath(explicit)
    return os.path.dirname(HARNESS_DIR)


class Sanitizer:
    def __init__(self, repo_root: str):
        home = os.path.expanduser("~")
        self.replacements = ((home, "~"), (os.path.abspath(repo_root), "<repo>"))

    def text(self, text: str) -> str:
        for needle, replacement in self.replacements:
            if needle:
                text = text.replace(needle, replacement)
        return text

    def json(self, data) -> object:
        return json.loads(self.text(json.dumps(data)))

    def log(self, path: str) -> None:
        sanitize_file(path, self.replacements)


def build_jobs(tools: dict, scenes: dict, tracks: list[str]) -> dict[str, dict]:
    jobs = {}
    for tool_name, tool in tools.items():
        for scene_name in scenes:
            for track in tracks:
                jobs[C.job_id(tool_name, scene_name, track)] = {
                    "tool": tool_name,
                    "scene": scene_name,
                    "track": track,
                    "tool_info": tool,
                }
    return jobs


def resolve_session(results_dir: str, resume: str | None, name: str | None, seed: int | None, plan_file: str = "plan.json") -> tuple[C.Session, bool]:
    if resume:
        if resume == "latest":
            session = C.Session.latest(results_dir)
            if not session:
                raise C.HarnessError(f"no session with a plan.json under {results_dir}")
        else:
            session = C.Session(resume if os.path.isdir(resume) else os.path.join(results_dir, resume))
        if not any(os.path.isfile(path) for path in (session.plan_path, session.setup_plan_path, session.sweep_plan_path)):
            raise C.HarnessError(f"no plan.json, setup.json or sweep.json in {session.directory}")
        return session.ensure(), True
    session_name = name or f"{time.strftime('%Y%m%d-%H%M%S')}-s{seed}"
    session = C.Session(os.path.join(results_dir, session_name)).ensure()
    plan_path = os.path.join(session.directory, plan_file)
    if os.path.isfile(plan_path):
        raise C.HarnessError(f"{plan_path} already exists; use --resume {session_name} to continue it")
    return session, False


def validate_plan_jobs(plan: dict, jobs: dict) -> list[str]:
    return [f"{job['id']} is in the plan but cannot be loaded now" for job in plan["jobs"] if job["id"] not in jobs]


def main_mib(memory: dict) -> tuple[str | None, float | None]:
    if memory.get("main_figure") == "pss":
        return "pss", C.number((memory.get("peak_pss_sum_bytes") or 0) / MIB, 1)
    if memory.get("available"):
        return "rss", C.number((memory.get("peak_rss_sum_bytes") or 0) / MIB, 1)
    return "memory", None


def cmd_measure(args) -> int:
    repo_root = resolve_repo_root(args.repo_root)
    tools = C.load_tools(os.path.join(repo_root, "tools"), split_list(args.tools))
    scenes = C.parse_scenes(os.path.join(repo_root, "scenes"), split_list(args.scenes))
    tracks = parse_tracks(args.tracks)
    jobs = build_jobs(tools, scenes, tracks)
    results_dir = args.results_dir or os.path.join(repo_root, "results", "raw")
    session, resuming = resolve_session(results_dir, args.resume, args.name, args.seed)
    sanitize = Sanitizer(repo_root)
    machine = capture_machine()
    versions = capture_versions(repo_root, tools)
    subreaper = enable_subreaper()
    sweep = sweep_for_measure(tools, tracks, session, repo_root, args.ignore_sweep)
    if resuming:
        plan = session.load_plan() if os.path.isfile(session.plan_path) else None
        if plan is None:
            raise C.HarnessError(f"{session.directory} has no measurement plan; start one without --resume")
        problems = validate_plan_jobs(plan, jobs)
        if problems:
            raise C.HarnessError("; ".join(problems))
        if args.seed is not None and args.seed != plan["seed"]:
            raise C.HarnessError(f"plan seed is {plan['seed']}, --seed says {args.seed}")
        fingerprint = machine_fingerprint(machine)
        event = {"started": C.utc_now(), "fingerprint": fingerprint, "warnings": [], "machine": machine, "versions": sanitize.json(versions)}
        if fingerprint != plan["machine"].get("fingerprint"):
            message = "machine fingerprint changed since the session was created"
            event["warnings"].append(message)
            if not args.allow_machine_change:
                raise C.HarnessError(message + "; use --allow-machine-change to continue anyway")
        for tool_name, tool in tools.items():
            if tool_name not in plan["tools"]:
                continue
            before = plan["tools"][tool_name].get("hashes", {})
            changed = sorted(name for name, digest in tool["hashes"].items() if before.get(name) != digest)
            if changed:
                event["warnings"].append(f"{tool_name}: files changed since the plan was written: {', '.join(changed)}")
        for tool_name, result in sweep.items():
            previous = (plan.get("sweep") or {}).get(tool_name) or {}
            if previous.get("sweep_json_sha256") != result["sweep_json_sha256"]:
                event["warnings"].append(f"{tool_name}: sweep.json changed since the plan was written")
        plan["sweep"] = sweep
        plan.setdefault("resume_events", []).append(event)
        C.write_json(session.plan_path, plan)
    else:
        first_scene = next(iter(scenes.values()))
        plan = {
            "harness_version": C.HARNESS_VERSION,
            "session": session.name,
            "created": C.utc_now(),
            "argv": sanitize.text(" ".join(sys.argv)),
            "repo_root": "<repo>",
            "git_commit": versions["git"]["commit"],
            "seed": args.seed,
            "measured_runs": args.runs,
            "timeout_s": args.timeout,
            "clean_timeout_s": args.clean_timeout,
            "sample_interval_ms": round(C.SAMPLE_INTERVAL_S * 1000),
            "ffprobe_frame_count_method": args.ffprobe_count,
            "keep_outputs": args.keep_outputs,
            "subreaper": subreaper,
            "proc_root": default_proc_root(),
            "platform_supported": sys.platform.startswith("linux"),
            "memory_note": C.MEMORY_NOTE_PSS if sys.platform.startswith("linux") else C.MEMORY_NOTE_UNAVAILABLE,
            "machine": {**machine, "fingerprint": machine_fingerprint(machine)},
            "versions": sanitize.json(versions),
            "scenes": scenes,
            "expected": {
                "width": first_scene["width"],
                "height": first_scene["height"],
                "fps": first_scene["fps"],
                "pixel_format": C.PIXEL_FORMAT,
                "video_codec": C.VIDEO_CODEC,
                "profile": C.VIDEO_PROFILE,
                "audio_codec": C.AUDIO_CODEC,
                "audio_sample_rate": C.AUDIO_SAMPLE_RATE,
                "audio_channels": C.AUDIO_CHANNELS,
                "duration_tolerance_frames": C.DURATION_TOLERANCE_FRAMES,
                "x264": {"rc": "crf", "crf": C.X264_TARGET_CRF, "preset": "medium", "preset_options": C.X264_MEDIUM_OPTIONS},
                "tracks_requiring_x264": [track for track in tracks if track != C.ANY_ENCODER_TRACK],
            },
            "tools": {
                name: {"dir": C.display_path(tool["dir"], repo_root), "hashes": tool["hashes"], "lockfiles": tool["lockfiles"]}
                for name, tool in tools.items()
            },
            "jobs": [
                {"id": identifier, "tool": job["tool"], "scene": job["scene"], "track": job["track"]}
                for identifier, job in sorted(jobs.items())
            ],
            "tracks": tracks,
            "order": C.planned_order(sorted(jobs), args.seed, args.runs),
            "order_note": "every job runs once per phase; the order inside each phase is shuffled from the seed and fixed in this file",
            "sweep": sweep,
            "sweep_note": "tuned runs get the env of the winning sweep entry; see sweep/<tool>.json for every entry",
            "metric_protocol": "a line 'harness-metric: <name>=<seconds>' in the render log is recorded per run; compile_s fills the compile column",
            "resume_events": [],
        }
        C.write_json(session.plan_path, plan)
    ctx = {
        "repo_root": repo_root,
        "scenes": scenes,
        "timeout_s": args.timeout,
        "clean_timeout_s": args.clean_timeout,
        "keep_outputs": args.keep_outputs,
        "keep_series": args.keep_series,
        "sanitizer": sanitize,
        "proc_root": args.proc_root,
        "count_packets": args.ffprobe_count == "packets",
        "sweep": plan.get("sweep") or {},
    }
    records = session.final_records()
    total = len(plan["order"])
    counts = {"ok": 0, "failed": 0}
    for index, item in enumerate(plan["order"], start=1):
        identifier, phase = item["job"], item["phase"]
        key = f"{identifier}__{phase}"
        prefix = f"[{index}/{total}] {phase:<5} {identifier}"
        if key in records:
            record = records[key]
            counts["ok" if record["status"] == "ok" else "failed"] += 1
            print(f"{prefix} skip ({record['status']}, already recorded)", flush=True)
            continue
        run_path = session.run_path(identifier, phase)
        if os.path.exists(run_path):
            os.makedirs(session.interrupted_dir, exist_ok=True)
            os.replace(run_path, os.path.join(session.interrupted_dir, f"{key}.{time.strftime('%Y%m%d-%H%M%S')}.json"))
            print(f"{prefix} previous attempt was interrupted; its record is under interrupted/", flush=True)
        if args.dry_run:
            print(f"{prefix} would run", flush=True)
            continue
        record = execute_run(jobs[identifier], phase, session, ctx)
        C.write_json(run_path, record)
        render = record.get("render") or {}
        figure, mib = main_mib(render.get("memory") or {})
        memory_text = f"{figure} {mib} MiB" if mib is not None else "memory n/a"
        line = f"{prefix} {record['status']:<13} wall {render.get('wall_s', 0):8.2f}s cpu {render.get('cpu_total_s', 0):8.2f}s {memory_text}"
        if record["status"] != "ok":
            line += f"  -> {record.get('reason')}"
        elif record.get("deviations"):
            line += f"  ({len(record['deviations'])} deviation(s))"
        if (record.get("sweep_entry") or {}).get("name"):
            line += f"  [sweep: {record['sweep_entry']['name']}]"
        print(line, flush=True)
        counts["ok" if record["status"] == "ok" else "failed"] += 1
    if args.dry_run:
        return 0
    print()
    print(f"session {C.display_path(session.directory, repo_root)}: {counts['ok']} ok, {counts['failed']} not ok")
    print(f"report: python3 harness/report.py {C.display_path(session.directory, repo_root)}")
    if not sys.platform.startswith("linux") or not os.path.isdir(default_proc_root()):
        print(f"WARNING: {C.MEMORY_NOTE_UNAVAILABLE}", file=sys.stderr)
        return 2
    return 1 if counts["failed"] else 0


def sweep_slug(text: str) -> str:
    slug = re.sub(r"[^A-Za-z0-9._-]+", "-", text).strip("-")
    return slug or "entry"


def sweep_run_id(entry: dict, scene: str, repeat: int) -> str:
    return f"{sweep_slug(entry['name'])}__{scene}__r{repeat}"


def sweep_order(entries: list[dict], scenes: list[str], repeats: int, seed, tool_name: str) -> list[dict]:
    runs = [
        {"entry": entry["name"], "scene": scene, "repeat": repeat, "id": sweep_run_id(entry, scene, repeat)}
        for entry in entries
        for scene in scenes
        for repeat in range(1, repeats + 1)
    ]
    random.Random(f"{seed}:{tool_name}").shuffle(runs)
    return runs


def execute_sweep_run(tool: dict, entry: dict, item: dict, session: C.Session, ctx: dict) -> dict:
    job = {"tool": tool["name"], "scene": item["scene"], "track": ctx["sweep_track"], "tool_info": tool}
    sanitize = ctx["sanitizer"]
    output_path = os.path.join(session.sweep_dir, tool["name"], "outputs", f"{item['id']}.mp4")
    log_path = session.log_path(f"{tool['name']}__sweep", item["id"])
    record = {
        "tool": tool["name"],
        "entry": entry["name"],
        "env": sanitize.json(entry["env"]),
        "scene": item["scene"],
        "track": ctx["sweep_track"],
        "repeat": item["repeat"],
        "status": "running",
        "final": False,
        "started": C.utc_now(),
    }
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    run_path = os.path.join(session.sweep_dir, tool["name"], "runs", f"{item['id']}.json")
    C.write_json(run_path, record)
    try:
        clean = run_clean(tool, session.log_path(f"{tool['name']}__sweep", item["id"], "clean"), ctx)
        record["clean"] = clean
        if clean["missing"] or clean["timed_out"] or clean["returncode"] != 0:
            record["status"] = "clean_failed"
            record["reason"] = "no clean.sh in the tool folder" if clean["missing"] else f"clean.sh exit code {clean['returncode']}"
        else:
            stage = render_stage(
                job, output_path, log_path, ctx["timeout_s"], ctx["repo_root"], ctx["scenes"], sanitize,
                proc_root=ctx.get("proc_root"), count_packets=ctx["count_packets"], env_overrides=entry["env"],
            )
            record["render"] = stage
            record["status"] = stage["status"]
            record["reason"] = stage["reason"]
            record["deviations"] = stage["deviations"]
            if stage["output"]["exists"]:
                os.remove(output_path)
                stage["output"]["kept"] = False
    except Exception as exc:
        record["status"] = "harness_error"
        record["reason"] = f"harness exception: {exc!r}"
        record["traceback"] = traceback.format_exc()
    record["finished"] = C.utc_now()
    record["final"] = True
    return record


def sweep_records(session: C.Session, tool_name: str) -> dict[str, dict]:
    runs_dir = os.path.join(session.sweep_dir, tool_name, "runs")
    records = {}
    if not os.path.isdir(runs_dir):
        return records
    for entry in sorted(os.listdir(runs_dir)):
        if not entry.endswith(".json"):
            continue
        try:
            record = C.read_json(os.path.join(runs_dir, entry))
        except (OSError, json.JSONDecodeError):
            continue
        if record.get("final"):
            records[entry[: -len(".json")]] = record
    return records


def summarize_sweep(entries: list[dict], scenes: list[str], repeats: int, records: dict[str, dict]) -> dict:
    rows = []
    for entry in entries:
        scene_results = {}
        valid = True
        for scene in scenes:
            walls, statuses = [], []
            for repeat in range(1, repeats + 1):
                record = records.get(sweep_run_id(entry, scene, repeat))
                statuses.append(record["status"] if record else "missing")
                if record and record["status"] == "ok":
                    walls.append(record["render"]["wall_s"])
            scene_median = C.median(walls) if len(walls) == repeats else None
            valid = valid and scene_median is not None
            scene_results[scene] = {"median_s": scene_median, "walls_s": walls, "statuses": statuses}
        score = sum(part["median_s"] for part in scene_results.values()) if valid else None
        rows.append({"name": entry["name"], "env": entry["env"], "note": entry.get("note"), "scenes": scene_results, "total_s": score, "valid": valid})
    winners = [row for row in rows if row["valid"]]
    winner = min(winners, key=lambda row: row["total_s"]) if winners else None
    tie = [row["name"] for row in winners if winner and row["total_s"] == winner["total_s"] and row["name"] != winner["name"]]
    return {"entries": rows, "winner": None if winner is None else {"name": winner["name"], "env": winner["env"], "total_s": winner["total_s"], "tied_with": tie}}


def cmd_sweep(args) -> int:
    repo_root = resolve_repo_root(args.repo_root)
    tools = C.load_tools(os.path.join(repo_root, "tools"), split_list(args.tools))
    scenes = C.parse_scenes(os.path.join(repo_root, "scenes"), None)
    sweep_scenes = split_list(args.sweep_scenes) or list(SWEEP_SCENES)
    missing = [scene for scene in sweep_scenes if scene not in scenes]
    if missing:
        raise C.HarnessError(f"sweep scenes not found: {', '.join(missing)}")
    results_dir = args.results_dir or os.path.join(repo_root, "results", "raw")
    session, resuming = resolve_session(results_dir, args.resume, args.name, None, "sweep.json")
    sanitize = Sanitizer(repo_root)
    enable_subreaper()
    machine = capture_machine()
    versions = capture_versions(repo_root, tools)
    plan_path = session.sweep_plan_path
    plan = C.read_json(plan_path) if os.path.isfile(plan_path) else None
    if plan is None:
        plan = {
            "harness_version": C.HARNESS_VERSION,
            "session": session.name,
            "created": C.utc_now(),
            "argv": sanitize.text(" ".join(sys.argv)),
            "seed": args.seed,
            "repeats": args.repeats,
            "track": args.sweep_track,
            "scenes": sweep_scenes,
            "timeout_s": args.timeout,
            "machine": machine,
            "versions": sanitize.json(versions),
            "tools": {},
            "winners": {},
            "final": False,
        }
    else:
        plan.setdefault("resume_events", []).append({"started": C.utc_now(), "machine": machine})
        plan["final"] = False
    ctx = {
        "repo_root": repo_root,
        "scenes": scenes,
        "timeout_s": args.timeout,
        "clean_timeout_s": args.clean_timeout,
        "sanitizer": sanitize,
        "proc_root": args.proc_root,
        "count_packets": True,
        "sweep_track": args.sweep_track,
    }
    exit_code = 0
    for name, tool in tools.items():
        result_path = os.path.join(session.sweep_dir, f"{name}.json")
        if tool["sweep"] is None:
            plan["tools"][name] = {"sweep_json": None}
            print(f"{name}: no sweep.json, nothing to sweep", flush=True)
            continue
        digest = C.sha256_of_file(tool["sweep"])
        if not args.force and os.path.isfile(result_path):
            existing = C.read_json(result_path)
            if existing.get("final") and existing.get("sweep_json_sha256") == digest:
                plan["winners"][name] = existing.get("winner")
                plan["tools"][name] = {"sweep_json": C.display_path(tool["sweep"], repo_root), "sha256": digest, "status": existing.get("status")}
                print(f"{name}: sweep already recorded (winner {(existing.get('winner') or {}).get('name')})", flush=True)
                continue
        entries, error = C.load_sweep_file(tool["sweep"])
        plan["tools"][name] = {"sweep_json": C.display_path(tool["sweep"], repo_root), "sha256": digest, "status": "invalid" if error else "running"}
        if entries is None:
            result = {"tool": name, "status": "invalid", "error": error, "sweep_json_sha256": digest, "entries": [], "winner": None, "order": [], "final": True, "finished": C.utc_now()}
            C.write_json(result_path, result)
            plan["winners"][name] = None
            plan["tools"][name]["status"] = "invalid"
            print(f"{name}: sweep.json invalid: {error}", flush=True)
            exit_code = 1
            continue
        order = sweep_order(entries, sweep_scenes, args.repeats, args.seed, name)
        records = sweep_records(session, name)
        total = len(order)
        for index, item in enumerate(order, start=1):
            if item["id"] in records:
                continue
            if args.dry_run:
                print(f"[{index}/{total}] {name} {item['id']} would run", flush=True)
                continue
            entry = next(candidate for candidate in entries if candidate["name"] == item["entry"])
            record = execute_sweep_run(tool, entry, item, session, ctx)
            C.write_json(os.path.join(session.sweep_dir, name, "runs", f"{item['id']}.json"), record)
            records[item["id"]] = record
            render = record.get("render") or {}
            figure, mib_value = main_mib(render.get("memory") or {})
            memory_text = f"{figure} {mib_value} MiB" if mib_value is not None else "memory n/a"
            line = f"[{index}/{total}] {name} {item['id']:<40} {record['status']:<13} wall {render.get('wall_s', 0):8.2f}s {memory_text}"
            if record["status"] != "ok":
                line += f"  -> {record.get('reason')}"
            print(line, flush=True)
        if args.dry_run:
            continue
        summary = summarize_sweep(entries, sweep_scenes, args.repeats, records)
        status = "ok" if summary["winner"] else "no_valid_entry"
        result = {
            "tool": name,
            "status": status,
            "sweep_json": C.display_path(tool["sweep"], repo_root),
            "sweep_json_sha256": digest,
            "seed": args.seed,
            "repeats": args.repeats,
            "track": args.sweep_track,
            "scenes": sweep_scenes,
            "order": order,
            "runs": {identifier: {"status": record["status"], "wall_s": (record.get("render") or {}).get("wall_s"), "reason": record.get("reason"), "log": (record.get("render") or {}).get("log")} for identifier, record in records.items()},
            "entries": summary["entries"],
            "winner": summary["winner"],
            "final": True,
            "finished": C.utc_now(),
            "note": "each entry renders every sweep scene twice after clean.sh with the entry's env on the tuned command; total_s is the sum of per-scene medians; the entry with the lowest total_s that produced a valid file every time wins",
        }
        C.write_json(result_path, result)
        plan["winners"][name] = summary["winner"]
        plan["tools"][name]["status"] = status
        print(f"{name}: winner {(summary['winner'] or {}).get('name')} total {(summary['winner'] or {}).get('total_s')} s ({status})", flush=True)
        if status != "ok":
            exit_code = 1
    if not args.dry_run:
        plan["final"] = True
        plan["finished"] = C.utc_now()
        C.write_json(plan_path, plan)
        print(f"sweep results: {C.display_path(session.sweep_dir, repo_root)}")
    return exit_code


def sweep_for_measure(tools: dict, tracks: list[str], session: C.Session, repo_root: str, ignore: bool) -> dict:
    sweep = {}
    if not any(track.startswith("tuned") for track in tracks):
        return sweep
    for name, tool in tools.items():
        if tool["sweep"] is None:
            continue
        result_path = os.path.join(session.sweep_dir, f"{name}.json")
        digest = C.sha256_of_file(tool["sweep"])
        result = C.read_json(result_path) if os.path.isfile(result_path) else None
        if result is None or not result.get("final"):
            if ignore:
                sweep[name] = {"status": "missing", "ignored": True, "winner": None, "sweep_json_sha256": digest}
                continue
            raise C.HarnessError(f"{name} has a sweep.json but no sweep result in {session.name}; run `run.py sweep --resume {session.name}` first, or pass --ignore-sweep")
        if result.get("sweep_json_sha256") != digest:
            if ignore:
                sweep[name] = {"status": "stale", "ignored": True, "winner": None, "sweep_json_sha256": digest}
                continue
            raise C.HarnessError(f"the sweep for {name} is stale: sweep.json changed after the sweep ran; run `run.py sweep --force --resume {session.name}`")
        sweep[name] = {"status": result.get("status"), "ignored": False, "winner": result.get("winner"), "sweep_json_sha256": digest, "file": C.display_path(result_path, repo_root)}
    return sweep

def copy_tool_sources(repo_root: str, tool: dict, destination: str) -> dict:
    relative_tool_dir = os.path.relpath(tool["dir"], repo_root)
    listing = C.command_output(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", relative_tool_dir], cwd=repo_root, timeout=120
    )
    if listing["returncode"] == 0:
        names = [name for name in listing["stdout"].split("\0") if name]
        method = "git ls-files: tracked files plus untracked files that are not ignored; installed folders are excluded by .gitignore"
    else:
        names = []
        for dirpath, dirnames, filenames in os.walk(tool["dir"], followlinks=False):
            dirnames[:] = [name for name in dirnames if name not in INSTALLED_FOLDER_NAMES]
            names.extend(os.path.relpath(os.path.join(dirpath, filename), repo_root) for filename in filenames)
        method = "folder walk excluding installed folders (git unavailable)"
    copied = failed = 0
    for name in names:
        source = os.path.join(repo_root, name)
        target = os.path.join(destination, os.path.relpath(source, tool["dir"]))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        try:
            shutil.copy2(source, target, follow_symlinks=False)
            copied += 1
        except OSError:
            failed += 1
    return {"method": method, "files": copied, "failed": failed}


def install_from_empty_folder(tool: dict, session: C.Session, args, repo_root: str, sanitize: Sanitizer) -> dict:
    if not tool["setup"]:
        return {"status": "missing", "error": "no setup.sh in the tool folder", "wall_s": None, "disk_after": None}
    temp_root = tempfile.mkdtemp(prefix=f"harness-setup-{tool['name']}-", dir=args.setup_tmp)
    copy_root = os.path.join(temp_root, "repo")
    destination = os.path.join(copy_root, "tools", tool["name"])
    os.makedirs(destination)
    assets = os.path.join(repo_root, "assets")
    if os.path.isdir(assets):
        os.symlink(assets, os.path.join(copy_root, "assets"))
    source = copy_tool_sources(repo_root, tool, destination)
    argv, note = launch_argv(os.path.join(destination, "setup.sh"), "setup.sh")
    log_path = os.path.join(session.setup_dir, f"{tool['name']}__install.log")
    env = dict(os.environ)
    overrides = {}
    if getattr(args, "isolate_setup_env", True):
        for key, relative in SETUP_CACHE_ENV.items():
            env[key] = os.path.join(destination, relative)
            overrides[key] = C.display_path(env[key], repo_root)
    run = run_command(argv, destination, log_path, args.install_timeout, sanitizer=sanitize, env=env)
    disk = disk_usage(destination)
    kept = bool(args.keep_setup)
    if not kept:
        shutil.rmtree(temp_root, ignore_errors=True)
    status = "ok"
    if run["timed_out"]:
        status = "timeout"
    elif run["returncode"] != 0:
        status = "failed"
    return {
        "status": status,
        "wall_s": run["wall_s"],
        "cpu_total_s": run["cpu_total_s"],
        "cpu_user_s": run["cpu_user_s"],
        "cpu_system_s": run["cpu_system_s"],
        "returncode": run["returncode"],
        "signal": run["signal"],
        "error": run["error"],
        "timed_out": run["timed_out"],
        "timeout_s": args.install_timeout,
        "launch_note": note,
        "memory": run["memory"],
        "leftovers": run["leftovers"],
        "log": C.display_path(log_path, repo_root),
        "source": source,
        "env_overrides": overrides,
        "disk_after": disk,
        "temp_copy_kept": kept,
        "temp_copy": C.display_path(destination, repo_root) if kept else None,
        "note": "setup.sh ran in a temporary copy of the tool folder; wall time includes downloads and compilation; disk_after is the size of that copy after setup; package, browser and toolchain caches are redirected into that copy with env_overrides",
    }


def find_scene_source_files(tool_dir: str, scene: str, limit: int = 100) -> list[str]:
    matches = []
    for dirpath, dirnames, filenames in os.walk(tool_dir, followlinks=False):
        dirnames[:] = [name for name in dirnames if name not in SCENE_SOURCE_SKIP_DIRS]
        for filename in filenames:
            if os.path.splitext(filename)[0].lower() == scene.lower():
                matches.append(os.path.join(dirpath, filename))
                if len(matches) >= limit:
                    return sorted(matches)
    return sorted(matches)


def apply_scene_change(tool: dict, scene: str, session: C.Session, repo_root: str, sanitize: Sanitizer, mode: str) -> dict:
    if mode == "touch-script":
        if not tool["touch"]:
            return {"method": "none", "files": [], "error": "no touch.sh in the tool folder"}
        argv, _ = launch_argv(tool["touch"], "touch.sh")
        log_path = os.path.join(session.setup_dir, f"{tool['name']}__touch-{scene}.log")
        result = run_command(argv + [scene], tool["dir"], log_path, 300, sample=False, sanitizer=sanitize)
        if result["returncode"] != 0:
            return {"method": "none", "files": [], "error": f"touch.sh exit code {result['returncode']}", "log": C.display_path(log_path, repo_root)}
        return {"method": "touch.sh", "files": [], "log": C.display_path(log_path, repo_root)}
    if mode == "mtime":
        files = find_scene_source_files(tool["dir"], scene)
        for path in files:
            os.utime(path, None)
        return {"method": "mtime" if files else "none", "files": [C.display_path(path, repo_root) for path in files]}
    return {"method": "none", "files": []}


def brief_render(stage: dict) -> dict:
    memory = stage["memory"] or {}
    return {
        "status": stage["status"],
        "reason": stage["reason"],
        "wall_s": stage["wall_s"],
        "cpu_total_s": stage["cpu_total_s"],
        "peak_pss_sum_bytes": memory.get("peak_pss_sum_bytes"),
        "peak_rss_sum_bytes": memory.get("peak_rss_sum_bytes"),
        "compile_s": stage["compile_s"],
        "compile_source": stage["compile_source"],
        "log": stage["log"],
        "output": stage["output"],
        "deviations": stage["deviations"],
    }


def measure_rebuild(tool: dict, scene_name: str, track: str, session: C.Session, args, repo_root: str, scenes: dict, sanitize: Sanitizer, proc_root) -> dict:
    scene = scenes[scene_name]
    job = {"tool": tool["name"], "scene": scene_name, "track": track, "tool_info": tool}
    identifier = C.job_id(tool["name"], scene_name, track)
    output_dir = os.path.join(session.setup_dir, "outputs")
    os.makedirs(output_dir, exist_ok=True)
    change = {"method": "none", "files": []}
    stages = {}
    for label in ("warmup", "warm", "rebuild"):
        if label == "rebuild":
            change = apply_scene_change(tool, scene_name, session, repo_root, sanitize, args.rebuild_change)
            if change["method"] == "none":
                break
        output_path = os.path.join(output_dir, f"{identifier}__{label}.mp4")
        stage = render_stage(
            job, output_path, session.log_path(identifier, f"rebuild-{label}"), args.timeout, repo_root, scenes, sanitize, proc_root=proc_root
        )
        stage["output"]["kept"] = bool(stage["output"]["exists"] and args.keep_setup)
        if stage["output"]["exists"] and not stage["output"]["kept"]:
            os.remove(output_path)
        stages[label] = stage
    warm, rebuild = stages.get("warm"), stages.get("rebuild")
    return {
        "scene": scene_name,
        "track": track,
        "frames": scene["frames"],
        "change": change,
        "warmup": brief_render(stages["warmup"]),
        "warm": brief_render(warm) if warm else None,
        "rebuild": brief_render(rebuild) if rebuild else None,
        "rebuild_s": round(rebuild["wall_s"] - warm["wall_s"], 4) if rebuild and warm else None,
        "reason": None if rebuild else "not measured: no way to change the scene (no touch.sh hook)",
        "note": "warmup and warm renders run back to back without clean.sh; rebuild is the render after the change; rebuild_s = rebuild wall - warm wall",
    }


def cmd_setup(args) -> int:
    repo_root = resolve_repo_root(args.repo_root)
    tools = C.load_tools(os.path.join(repo_root, "tools"), split_list(args.tools))
    scenes = {} if args.no_rebuild else C.parse_scenes(os.path.join(repo_root, "scenes"), split_list(args.rebuild_scenes))
    results_dir = args.results_dir or os.path.join(repo_root, "results", "raw")
    session, resuming = resolve_session(results_dir, args.resume, args.name, None, "setup.json")
    sanitize = Sanitizer(repo_root)
    enable_subreaper()
    machine = capture_machine()
    versions = capture_versions(repo_root, tools)
    plan_path = session.setup_plan_path
    plan = C.read_json(plan_path) if os.path.isfile(plan_path) else None
    if plan is None:
        plan = {
            "harness_version": C.HARNESS_VERSION,
            "session": session.name,
            "created": C.utc_now(),
            "argv": sanitize.text(" ".join(sys.argv)),
            "install_timeout_s": args.install_timeout,
            "rebuild_scenes": sorted(scenes),
            "rebuild_track": args.rebuild_track,
            "rebuild_change": args.rebuild_change,
            "isolate_setup_env": not args.no_isolate_setup_env,
            "machine": machine,
            "versions": sanitize.json(versions),
            "tools": {name: {"hashes": tool["hashes"]} for name, tool in tools.items()},
            "results": {},
            "final": False,
        }
    else:
        plan.setdefault("resume_events", []).append({"started": C.utc_now(), "machine": machine})
        plan["final"] = False
    C.write_json(plan_path, plan)
    exit_code = 0
    for name, tool in tools.items():
        result_path = os.path.join(session.setup_dir, f"{name}.json")
        if not args.force and os.path.isfile(result_path):
            existing = C.read_json(result_path)
            if existing.get("final"):
                print(f"{name}: setup already recorded (install {((existing.get('install') or {}).get('status'))})", flush=True)
                plan["results"][name] = existing.get("summary")
                continue
        result = {
            "tool": name,
            "started": C.utc_now(),
            "install": None,
            "rebuild": [],
            "disk_tool_folder": disk_usage(tool["dir"]),
            "final": False,
        }
        if not args.no_install:
            result["install"] = install_from_empty_folder(tool, session, args, repo_root, sanitize)
            print(f"{name}: install {result['install']['status']} in {result['install']['wall_s']} s", flush=True)
        if not args.no_rebuild:
            for scene_name in sorted(scenes):
                rebuild = measure_rebuild(tool, scene_name, args.rebuild_track, session, args, repo_root, scenes, sanitize, args.proc_root)
                result["rebuild"].append(rebuild)
                print(f"{name}: rebuild {scene_name} {rebuild['rebuild_s']} s ({rebuild['change']['method']})", flush=True)
        result["finished"] = C.utc_now()
        result["final"] = True
        result["summary"] = {
            "install_status": (result["install"] or {}).get("status"),
            "install_wall_s": (result["install"] or {}).get("wall_s"),
            "disk_bytes_after_install": ((result["install"] or {}).get("disk_after") or {}).get("bytes"),
            "rebuild": {item["scene"]: item["rebuild_s"] for item in result["rebuild"]},
        }
        C.write_json(result_path, result)
        plan["results"][name] = result["summary"]
        C.write_json(plan_path, plan)
        install_bad = result["install"] is not None and result["install"]["status"] != "ok"
        rebuild_missing = not args.no_rebuild and bool(tool["touch"]) and any(item["rebuild_s"] is None for item in result["rebuild"])
        if install_bad or rebuild_missing:
            exit_code = 1
    plan["final"] = True
    plan["finished"] = C.utc_now()
    C.write_json(plan_path, plan)
    print(f"setup results: {C.display_path(session.setup_dir, repo_root)}")
    return exit_code


def cmd_info(args) -> int:
    repo_root = resolve_repo_root(args.repo_root)
    sanitize = Sanitizer(repo_root)
    tools = C.load_tools(os.path.join(repo_root, "tools"), split_list(args.tools))
    scenes = C.parse_scenes(os.path.join(repo_root, "scenes"), split_list(args.scenes))
    info = {
        "machine": capture_machine(),
        "versions": capture_versions(repo_root, tools),
        "tools": {name: {"dir": C.display_path(tool["dir"], repo_root), "hashes": tool["hashes"]} for name, tool in tools.items()},
        "scenes": scenes,
        "subreaper_available": enable_subreaper(),
        "proc_root": default_proc_root(),
        "proc_readable": os.path.isdir(default_proc_root()),
    }
    print(json.dumps(sanitize.json(info), indent=2))
    return 0


def cmd_validate(args) -> int:
    repo_root = resolve_repo_root(args.repo_root)
    scenes = C.parse_scenes(os.path.join(repo_root, "scenes"), [args.scene])
    exit_code = 0
    for path in args.files:
        try:
            _, checks, _ = validate_output(path, scenes[args.scene], args.track, None, count_packets=args.ffprobe_count == "packets")
        except C.HarnessError as exc:
            print(f"{path}: ffprobe failed: {exc}")
            exit_code = 1
            continue
        failed = [check for check in checks if check["severity"] == "fail" and not check["ok"]]
        print(f"{path}: {'ok' if not failed else 'INVALID'}")
        for check in checks:
            flag = "ok  " if check["ok"] else ("FAIL" if check["severity"] == "fail" else check["severity"])
            print(f"  [{flag}] {check['name']}: expected {check['expected']!r} got {check['actual']!r}")
        if failed:
            exit_code = 1
    return exit_code


def add_common_arguments(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--repo-root", help="repository root (default: the folder that contains harness/)")
    parser.add_argument("--results-dir", help="folder for sessions (default: <repo>/results/raw)")
    parser.add_argument("--proc-root", help=f"alternative /proc location, for tests (env {PROC_ROOT_ENV})")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="run.py", description="Measures render time, memory and output checks for every tool.")
    subparsers = parser.add_subparsers(dest="command")

    measure = subparsers.add_parser("measure", help="cold run then N measured runs per job (the default command)")
    add_common_arguments(measure)
    measure.add_argument("--seed", type=int, default=42)
    measure.add_argument("--runs", type=int, default=5)
    measure.add_argument("--timeout", type=float, default=C.RENDER_TIMEOUT_S, help="render time limit in seconds")
    measure.add_argument("--clean-timeout", type=float, default=C.CLEAN_TIMEOUT_S)
    measure.add_argument("--tracks", default="default,tuned")
    measure.add_argument("--tools", help="comma separated tool folder names")
    measure.add_argument("--scenes", help="comma separated scene names")
    measure.add_argument("--name", help="session folder name")
    measure.add_argument("--resume", nargs="?", const="latest", help="continue a session (default: the latest)")
    measure.add_argument("--allow-machine-change", action="store_true")
    measure.add_argument("--keep-outputs", choices=("cold", "all", "none"), default="cold")
    measure.add_argument("--keep-series", action="store_true", help="write the downsampled memory series to a CSV per run")
    measure.add_argument("--ffprobe-count", choices=("packets", "frames"), default="packets")
    measure.add_argument("--dry-run", action="store_true")
    measure.add_argument("--ignore-sweep", action="store_true", help="start tuned runs even when a sweep.json has no up-to-date sweep result")
    measure.set_defaults(func=cmd_measure)

    sweep = subparsers.add_parser("sweep", help="try every entry of tools/<tool>/sweep.json on the sweep scenes and pick the fastest")
    add_common_arguments(sweep)
    sweep.add_argument("--tools", help="comma separated tool folder names")
    sweep.add_argument("--name")
    sweep.add_argument("--resume", nargs="?", const="latest")
    sweep.add_argument("--seed", type=int, default=42)
    sweep.add_argument("--sweep-scenes", default=",".join(SWEEP_SCENES))
    sweep.add_argument("--repeats", type=int, default=SWEEP_REPEATS)
    sweep.add_argument("--sweep-track", default=SWEEP_TRACK, choices=C.TRACKS)
    sweep.add_argument("--timeout", type=float, default=C.RENDER_TIMEOUT_S)
    sweep.add_argument("--clean-timeout", type=float, default=C.CLEAN_TIMEOUT_S)
    sweep.add_argument("--ffprobe-count", choices=("packets", "frames"), default="packets")
    sweep.add_argument("--force", action="store_true", help="sweep again even if a result exists")
    sweep.add_argument("--dry-run", action="store_true")
    sweep.set_defaults(func=cmd_sweep)

    setup = subparsers.add_parser("setup", help="install time, rebuild time and disk space per tool")
    add_common_arguments(setup)
    setup.add_argument("--tools", help="comma separated tool folder names")
    setup.add_argument("--name")
    setup.add_argument("--resume", nargs="?", const="latest")
    setup.add_argument("--install-timeout", type=float, default=C.SETUP_TIMEOUT_S)
    setup.add_argument("--rebuild-scenes", default="title")
    setup.add_argument("--rebuild-track", default="default", choices=C.TRACKS)
    setup.add_argument("--rebuild-change", choices=("touch-script", "mtime", "none"), default="touch-script")
    setup.add_argument("--timeout", type=float, default=C.RENDER_TIMEOUT_S, help="render time limit for rebuild renders")
    setup.add_argument("--no-install", action="store_true")
    setup.add_argument("--no-rebuild", action="store_true")
    setup.add_argument("--keep-setup", action="store_true", help="keep the temporary install copy and the rebuild outputs")
    setup.add_argument("--no-isolate-setup-env", action="store_true", help="do not point cargo, npm, playwright, puppeteer, ... caches at the temporary copy")
    setup.add_argument("--setup-tmp", help="where the temporary install copy is created")
    setup.add_argument("--force", action="store_true", help="re-run tools that already have a setup result")
    setup.set_defaults(func=cmd_setup)

    info = subparsers.add_parser("info", help="print machine, versions, tools and scenes as JSON")
    add_common_arguments(info)
    info.add_argument("--tools")
    info.add_argument("--scenes")
    info.set_defaults(func=cmd_info)

    validate = subparsers.add_parser("validate", help="check a rendered file against a scene with ffprobe")
    validate.add_argument("--repo-root")
    validate.add_argument("--scene", required=True)
    validate.add_argument("--track", default="default", choices=C.TRACKS)
    validate.add_argument("--ffprobe-count", choices=("packets", "frames"), default="packets")
    validate.add_argument("files", nargs="+")
    validate.set_defaults(func=cmd_validate)
    return parser


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    parser = build_parser()
    if not argv or (argv[0] not in ("measure", "setup", "sweep", "info", "validate") and not argv[0].startswith("-")):
        argv = ["measure"] + argv
    args = parser.parse_args(argv)
    runs_renders = args.func in (cmd_measure, cmd_sweep, cmd_setup) and not getattr(args, "dry_run", False)
    try:
        with only_one_benchmark() if runs_renders else contextlib.nullcontext():
            return args.func(args)
    except C.HarnessError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
