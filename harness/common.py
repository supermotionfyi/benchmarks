#!/usr/bin/env python3
from __future__ import annotations

import datetime
import hashlib
import json
import math
import os
import random
import re
import shutil
import statistics
import subprocess
import time

HARNESS_VERSION = "1.0.0"

DEFAULT_WIDTH = 1920
DEFAULT_HEIGHT = 1080
DEFAULT_FPS = 30
PIXEL_FORMAT = "yuv420p"
VIDEO_CODEC = "h264"
VIDEO_PROFILE = "High"
AUDIO_CODEC = "aac"
AUDIO_SAMPLE_RATE = 48000
AUDIO_CHANNELS = 2

TRACKS = ("default", "tuned", "tuned-any-encoder")
ANY_ENCODER_TRACK = "tuned-any-encoder"
COLD_PHASE = "cold"
MEASURED_RUN_NAMES = ("run1", "run2", "run3", "run4", "run5")
COMPARISON_FRAME_COUNT = 10
COMPILE_METRIC_NAMES = ("compile_s", "compile", "build_s", "build")
SSIM_LIMIT = 0.95
PSNR_ATTENTION_DB = 30.0

SAMPLE_INTERVAL_S = 0.05
RENDER_TIMEOUT_S = 20 * 60
CLEAN_TIMEOUT_S = 5 * 60
FFPROBE_TIMEOUT_S = 10 * 60
SETUP_TIMEOUT_S = 60 * 60
DURATION_TOLERANCE_FRAMES = 2
SERIES_DOWNSAMPLE_POINTS = 200

MEMORY_NOTE_PSS = (
    "Peak memory is the sum over the whole process tree, sampled every 50 ms. "
    "The main figure is proportional set size (PSS) from /proc/*/smaps_rollup, "
    "which splits shared pages between the processes that map them."
)
MEMORY_NOTE_RSS = (
    "Peak memory is the sum of resident set size over the whole process tree, sampled every 50 ms. "
    "Shared pages (shared libraries, copy-on-write pages shared after fork) count once per process that "
    "maps them, so tools that fork many processes are charged more than their unique memory. "
    "PSS would split shared pages, but /proc/*/smaps_rollup was not readable here."
)
MEMORY_NOTE_UNAVAILABLE = (
    "Memory was not measured: the /proc filesystem this harness reads is not available on this platform, "
    "so peak memory is unknown for every run."
)

X264_MEDIUM_OPTIONS = {
    "ref": "3",
    "bframes": "3",
    "b_adapt": "1",
    "rc_lookahead": "40",
    "me": "hex",
    "subme": "7",
    "trellis": "1",
    "weightp": "2",
    "8x8dct": "1",
    "mixed_ref": "1",
    "mbtree": "1",
    "deblock": "1:0:0",
}
X264_TARGET_CRF = "18.0"
X264_PRESET_KEYS = ("ref", "subme", "trellis", "me", "weightp", "mixed_ref", "mbtree", "rc_lookahead")
X264_PRESETS = {
    "ultrafast": dict(ref="1", subme="0", trellis="0", me="dia", weightp="0", mixed_ref="0", mbtree="0", rc_lookahead="0"),
    "superfast": dict(ref="1", subme="1", trellis="0", me="dia", weightp="1", mixed_ref="0", mbtree="0", rc_lookahead="0"),
    "veryfast": dict(ref="1", subme="2", trellis="0", me="hex", weightp="1", mixed_ref="0", mbtree="0", rc_lookahead="10"),
    "faster": dict(ref="2", subme="4", trellis="0", me="hex", weightp="1", mixed_ref="0", mbtree="1", rc_lookahead="20"),
    "fast": dict(ref="2", subme="6", trellis="0", me="hex", weightp="1", mixed_ref="1", mbtree="1", rc_lookahead="30"),
    "medium": dict(ref="3", subme="7", trellis="1", me="hex", weightp="2", mixed_ref="1", mbtree="1", rc_lookahead="40"),
    "slow": dict(ref="5", subme="9", trellis="2", me="umh", weightp="2", mixed_ref="1", mbtree="1", rc_lookahead="50"),
    "slower": dict(ref="8", subme="10", trellis="2", me="umh", weightp="2", mixed_ref="1", mbtree="1", rc_lookahead="60"),
    "veryslow": dict(ref="16", subme="10", trellis="2", me="umh", weightp="2", mixed_ref="1", mbtree="1", rc_lookahead="60"),
    "placebo": dict(ref="16", subme="11", trellis="2", me="tesa", weightp="2", mixed_ref="1", mbtree="1", rc_lookahead="60"),
}
MAX_SWEEP_ENTRIES = 8

LOCKFILE_NAMES = (
    "package-lock.json",
    "npm-shrinkwrap.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "bun.lock",
    "bun.lockb",
    "Cargo.lock",
    "flake.lock",
    "poetry.lock",
    "Pipfile.lock",
    "uv.lock",
    "go.sum",
    "mix.lock",
    "Gemfile.lock",
    "composer.lock",
    "packages.lock.json",
    "gradle.lockfile",
)

PALETTE = ("#2563EB", "#DC2626", "#16A34A", "#D97706", "#7C3AED", "#0891B2", "#BE185D", "#4B5563")

SCENE_TITLE = re.compile(r"^#\s+([A-Za-z0-9_-]+)\s*:\s*(\d+)\s+frames\s*$", re.MULTILINE)
COMMON_SIZE = re.compile(r"(\d{2,5})\s*x\s*(\d{2,5}),\s*(\d+(?:\.\d+)?)\s*fps")
AUDIO_LINE = re.compile(r"^- Audio\b", re.MULTILINE)
SILENT_LINE = re.compile(r"^- Silent\b", re.MULTILINE)
X264_SEI_PREFIX = b"x264 - core "
METRIC_LINE = re.compile(r"^harness-metric:\s*([A-Za-z0-9_.-]+)\s*=\s*(-?\d+(?:\.\d+)?)\s*$")
PRINTABLE_ASCII = frozenset(range(0x20, 0x7F))


class HarnessError(Exception):
    pass


def utc_now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds")


def monotonic_seconds() -> float:
    return time.monotonic()


def sha256_of_file(path: str) -> str | None:
    digest = hashlib.sha256()
    try:
        with open(path, "rb") as handle:
            for chunk in iter(lambda: handle.read(1 << 20), b""):
                digest.update(chunk)
    except OSError:
        return None
    return digest.hexdigest()


def sanitize(text: str, home: str | None = None, repo_root: str | None = None) -> str:
    if not isinstance(text, str):
        return text
    home = home or os.path.expanduser("~")
    replacements = []
    if home and home not in ("/", ""):
        replacements.append((home, "~"))
    if repo_root:
        replacements.append((os.path.abspath(repo_root), "<repo>"))
    for needle, replacement in replacements:
        if needle:
            text = text.replace(needle, replacement)
    return text


def display_path(path: str, repo_root: str | None = None) -> str:
    if not path:
        return path
    absolute = os.path.abspath(path)
    if repo_root:
        root = os.path.abspath(repo_root)
        if absolute.startswith(root.rstrip(os.sep) + os.sep):
            return os.path.relpath(absolute, root)
    return sanitize(absolute, repo_root=repo_root)


def write_json(path: str, data) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    temporary = f"{path}.tmp-{os.getpid()}"
    with open(temporary, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    os.replace(temporary, path)


def read_json(path: str):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def read_text(path: str, max_bytes: int | None = None) -> str | None:
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as handle:
            return handle.read(max_bytes) if max_bytes else handle.read()
    except OSError:
        return None


def sanitize_json(data, sanitizer) -> object:
    return json.loads(sanitizer(json.dumps(data)))


def median(values) -> float | None:
    values = [v for v in values if v is not None]
    if not values:
        return None
    return float(statistics.median(values))


def parse_fraction(text: str | None) -> float | None:
    if not text:
        return None
    if text in ("0/0", "N/A", ""):
        return None
    try:
        if "/" in text:
            numerator, denominator = text.split("/", 1)
            denominator = float(denominator)
            if denominator == 0:
                return None
            return float(numerator) / denominator
        return float(text)
    except ValueError:
        return None


def number(value: float | None, digits: int = 3) -> float | None:
    if value is None:
        return None
    return round(float(value), digits)


def command_output(argv, timeout: float | None = None, cwd: str | None = None, env=None) -> dict:
    started = time.monotonic()
    result = {
        "argv": list(argv),
        "returncode": None,
        "stdout": "",
        "stderr": "",
        "timed_out": False,
        "not_found": False,
    }
    try:
        completed = subprocess.run(
            list(argv),
            cwd=cwd,
            env=env,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            timeout=timeout,
        )
        result["returncode"] = completed.returncode
        out, err = completed.stdout, completed.stderr
    except subprocess.TimeoutExpired as exc:
        result["timed_out"] = True
        out, err = exc.stdout or b"", exc.stderr or b""
    except OSError as exc:
        result["not_found"] = True
        err = str(exc).encode()
        out = b""
    result["stdout"] = out.decode("utf-8", "replace")
    result["stderr"] = err.decode("utf-8", "replace")
    result["wall_s"] = round(time.monotonic() - started, 4)
    return result


def command_version(argv, timeout: float = 30) -> dict | None:
    resolved = shutil.which(argv[0])
    if not resolved:
        return None
    result = command_output(argv, timeout=timeout)
    return {
        "argv": list(argv),
        "path": resolved,
        "returncode": result["returncode"],
        "output": (result["stdout"] + result["stderr"]).strip(),
    }


def parse_scenes(scenes_dir: str, only=None) -> dict[str, dict]:
    if not os.path.isdir(scenes_dir):
        raise HarnessError(f"scenes folder not found: {scenes_dir}")
    common_text = read_text(os.path.join(scenes_dir, "COMMON.md")) or ""
    width, height, fps = DEFAULT_WIDTH, DEFAULT_HEIGHT, float(DEFAULT_FPS)
    match = COMMON_SIZE.search(common_text)
    if match:
        width, height, fps = int(match.group(1)), int(match.group(2)), float(match.group(3))
    fps = int(fps) if fps.is_integer() else fps
    scenes: dict[str, dict] = {}
    for entry in sorted(os.listdir(scenes_dir)):
        if not entry.endswith(".md") or entry == "COMMON.md":
            continue
        name = entry[: -len(".md")]
        if only and name not in only:
            continue
        path = os.path.join(scenes_dir, entry)
        text = read_text(path)
        if text is None:
            raise HarnessError(f"cannot read scene file {path}")
        title = SCENE_TITLE.search(text)
        if not title or title.group(1) != name:
            raise HarnessError(f"{path} must start with '# {name}: <frames> frames'")
        if AUDIO_LINE.search(text):
            audio = True
        elif SILENT_LINE.search(text):
            audio = False
        else:
            audio = None
        scene_width, scene_height, scene_fps = width, height, fps
        scene_size = COMMON_SIZE.search(text)
        if scene_size:
            scene_width, scene_height = int(scene_size.group(1)), int(scene_size.group(2))
            scene_fps = float(scene_size.group(3))
            scene_fps = int(scene_fps) if scene_fps.is_integer() else scene_fps
        scenes[name] = {
            "name": name,
            "frames": int(title.group(2)),
            "audio": audio,
            "width": scene_width,
            "height": scene_height,
            "fps": scene_fps,
            "file": f"scenes/{entry}",
            "sha256": sha256_of_file(path),
        }
    if not scenes:
        raise HarnessError(f"no scene files found in {scenes_dir}")
    return scenes


def comparison_frames(frame_count: int, count: int = COMPARISON_FRAME_COUNT) -> list[int]:
    if frame_count <= 0:
        return []
    if count <= 1:
        return [0]
    return sorted({math.floor(k * (frame_count - 1) / (count - 1) + 0.5) for k in range(count)})


def phase_names(measured_runs: int) -> list[str]:
    return [COLD_PHASE] + [f"run{i}" for i in range(1, measured_runs + 1)]


def job_id(tool: str, scene: str, track: str) -> str:
    return f"{tool}__{scene}__{track}"


def job_id_parts(identifier: str) -> tuple[str, str, str]:
    parts = identifier.split("__")
    if len(parts) != 3:
        raise HarnessError(f"bad job id {identifier!r}")
    return parts[0], parts[1], parts[2]


def split_list(text: str | None) -> list[str] | None:
    if not text:
        return None
    return [part.strip() for part in text.split(",") if part.strip()]


def planned_order(job_ids, seed: int, measured_runs: int) -> list[dict]:
    rng = random.Random(seed)
    order = []
    for phase in phase_names(measured_runs):
        shuffled = list(job_ids)
        rng.shuffle(shuffled)
        order.extend({"phase": phase, "job": identifier} for identifier in shuffled)
    return order


def ffprobe_json(path: str, timeout: float = FFPROBE_TIMEOUT_S, count_packets: bool = True) -> dict:
    argv = ["ffprobe", "-v", "error", "-of", "json", "-show_format", "-show_streams"]
    if count_packets:
        argv.append("-count_packets")
    argv.append(path)
    result = command_output(argv, timeout=timeout)
    if result["not_found"]:
        raise HarnessError("ffprobe is not installed or not on PATH")
    if result["timed_out"]:
        raise HarnessError(f"ffprobe timed out after {timeout} s on {path}")
    if result["returncode"] != 0:
        raise HarnessError(f"ffprobe exited with {result['returncode']}: {result['stderr'].strip()[-2000:]}")
    try:
        return json.loads(result["stdout"])
    except json.JSONDecodeError as exc:
        raise HarnessError(f"ffprobe printed invalid JSON: {exc}") from exc


def video_stream(info: dict) -> dict | None:
    for stream in info.get("streams", []):
        if stream.get("codec_type") == "video":
            return stream
    return None


def audio_streams(info: dict) -> list[dict]:
    return [stream for stream in info.get("streams", []) if stream.get("codec_type") == "audio"]


def frame_count(stream: dict | None, count_packets: bool = True) -> int | None:
    if not stream:
        return None
    key = "nb_read_packets" if count_packets else "nb_read_frames"
    for candidate in (key, "nb_frames"):
        value = stream.get(candidate)
        if value not in (None, "N/A"):
            try:
                return int(value)
            except ValueError:
                continue
    return None


def x264_settings(path: str, scan_bytes: int = 8 * 1024 * 1024) -> dict | None:
    try:
        with open(path, "rb") as handle:
            data = handle.read(scan_bytes)
    except OSError:
        return None
    start = data.find(X264_SEI_PREFIX)
    if start < 0:
        return None
    end = start
    while end < len(data) and data[end] in PRINTABLE_ASCII:
        end += 1
    text = data[start:end].decode("ascii")
    result = {"raw": text}
    _, separator, options_text = text.partition("options:")
    if separator:
        options = {}
        for token in options_text.split():
            key, equals, value = token.partition("=")
            if equals:
                options[key] = value
        result["options"] = options
    return result


def x264_medium_deviations(options: dict) -> list[dict]:
    deviations = []
    for key, expected in X264_MEDIUM_OPTIONS.items():
        if key in options and options[key] != expected:
            deviations.append({"option": key, "expected": expected, "actual": options[key]})
    return deviations


def x264_preset_guess(options: dict) -> str | None:
    if any(key not in options for key in X264_PRESET_KEYS):
        return None
    for name, expected in X264_PRESETS.items():
        if all(options[key] == value for key, value in expected.items()):
            return name
    return None


def x264_key_options(options: dict) -> dict:
    keys = ("rc", "crf", "qp", "preset", *X264_PRESET_KEYS, "bframes", "b_adapt", "keyint", "cabac", "deblock", "threads")
    return {key: options[key] for key in keys if key in options}


def load_sweep_file(path: str) -> tuple[list[dict] | None, str | None]:
    try:
        data = read_json(path)
    except (OSError, json.JSONDecodeError) as exc:
        return None, f"cannot read {os.path.basename(path)}: {exc}"
    if not isinstance(data, list):
        return None, "sweep.json must be a list of {name, env} objects"
    if not data:
        return None, "sweep.json is empty"
    if len(data) > MAX_SWEEP_ENTRIES:
        return None, f"{len(data)} entries, at most {MAX_SWEEP_ENTRIES} are allowed"
    entries, names = [], set()
    for index, item in enumerate(data):
        if not isinstance(item, dict) or not isinstance(item.get("name"), str) or not item["name"].strip():
            return None, f"entry {index} needs a name"
        if not isinstance(item.get("env"), dict):
            return None, f"entry {item['name']} needs an env object"
        if item["name"] in names:
            return None, f"duplicate entry name {item['name']!r}"
        names.add(item["name"])
        env = {}
        for key, value in item["env"].items():
            if value is None:
                continue
            if isinstance(value, bool):
                value = "1" if value else "0"
            if not isinstance(value, (str, int, float)):
                return None, f"entry {item['name']}: env {key} must be a string, number or boolean"
            env[str(key)] = str(value)
        note = item.get("note") if isinstance(item.get("note"), str) else None
        entries.append({"name": item["name"].strip(), "env": env, "note": note})
    return entries, None


def parse_metric_lines(text: str) -> dict[str, float]:
    metrics = {}
    for line in text.splitlines():
        match = METRIC_LINE.match(line.strip())
        if match:
            metrics[match.group(1)] = float(match.group(2))
    return metrics


def tool_palette(names) -> dict[str, str]:
    return {name: PALETTE[index % len(PALETTE)] for index, name in enumerate(sorted(names))}


def load_tools(tools_dir: str, only=None) -> dict[str, dict]:
    if not os.path.isdir(tools_dir):
        raise HarnessError(f"tools folder not found: {tools_dir}")
    tools: dict[str, dict] = {}
    for entry in sorted(os.listdir(tools_dir)):
        directory = os.path.join(tools_dir, entry)
        if entry.startswith(".") or not os.path.isdir(directory):
            continue
        if only and entry not in only:
            continue
        if not os.path.isfile(os.path.join(directory, "render.sh")):
            continue
        hashes = {}
        lockfiles = []
        for name in sorted(os.listdir(directory)):
            path = os.path.join(directory, name)
            if not os.path.isfile(path):
                continue
            if name in ("render.sh", "clean.sh", "setup.sh", "touch.sh", "NOTES.md", "sweep.json", "rebuild.sh"):
                hashes[name] = sha256_of_file(path)
            if name in LOCKFILE_NAMES:
                lockfiles.append(name)
                hashes[name] = sha256_of_file(path)
        tools[entry] = {
            "name": entry,
            "dir": directory,
            "render": os.path.join(directory, "render.sh"),
            "clean": os.path.join(directory, "clean.sh") if os.path.isfile(os.path.join(directory, "clean.sh")) else None,
            "setup": os.path.join(directory, "setup.sh") if os.path.isfile(os.path.join(directory, "setup.sh")) else None,
            "touch": os.path.join(directory, "touch.sh") if os.path.isfile(os.path.join(directory, "touch.sh")) else None,
            "sweep": os.path.join(directory, "sweep.json") if os.path.isfile(os.path.join(directory, "sweep.json")) else None,
            "lockfiles": lockfiles,
            "hashes": hashes,
        }
    if not tools:
        raise HarnessError(f"no tool folders with a render.sh in {tools_dir}")
    return tools


class Session:
    def __init__(self, directory: str):
        self.directory = os.path.abspath(directory)

    @property
    def name(self) -> str:
        return os.path.basename(self.directory)

    @property
    def plan_path(self) -> str:
        return os.path.join(self.directory, "plan.json")

    @property
    def runs_dir(self) -> str:
        return os.path.join(self.directory, "runs")

    @property
    def logs_dir(self) -> str:
        return os.path.join(self.directory, "logs")

    @property
    def outputs_dir(self) -> str:
        return os.path.join(self.directory, "outputs")

    @property
    def interrupted_dir(self) -> str:
        return os.path.join(self.directory, "interrupted")

    @property
    def setup_dir(self) -> str:
        return os.path.join(self.directory, "setup")

    @property
    def setup_plan_path(self) -> str:
        return os.path.join(self.directory, "setup.json")

    @property
    def sweep_dir(self) -> str:
        return os.path.join(self.directory, "sweep")

    @property
    def sweep_plan_path(self) -> str:
        return os.path.join(self.directory, "sweep.json")

    def ensure(self) -> "Session":
        for folder in (self.runs_dir, self.logs_dir, self.outputs_dir, self.interrupted_dir, self.setup_dir, self.sweep_dir):
            os.makedirs(folder, exist_ok=True)
        return self

    def run_path(self, identifier: str, phase: str) -> str:
        return os.path.join(self.runs_dir, f"{identifier}__{phase}.json")

    def log_path(self, identifier: str, phase: str, kind: str = "render") -> str:
        return os.path.join(self.logs_dir, f"{identifier}__{phase}.{kind}.log")

    def output_path(self, identifier: str, phase: str) -> str:
        return os.path.join(self.outputs_dir, f"{identifier}__{phase}.mp4")

    def load_plan(self) -> dict:
        return read_json(self.plan_path)

    def final_records(self) -> dict[str, dict]:
        records = {}
        if not os.path.isdir(self.runs_dir):
            return records
        for entry in sorted(os.listdir(self.runs_dir)):
            if not entry.endswith(".json"):
                continue
            try:
                record = read_json(os.path.join(self.runs_dir, entry))
            except (OSError, json.JSONDecodeError):
                continue
            if record.get("final"):
                records[entry[: -len(".json")]] = record
        return records

    @staticmethod
    def latest(results_dir: str) -> "Session | None":
        if not os.path.isdir(results_dir):
            return None
        candidates = []
        for entry in os.listdir(results_dir):
            directory = os.path.join(results_dir, entry)
            if os.path.isfile(os.path.join(directory, "plan.json")):
                candidates.append(directory)
        if not candidates:
            return None
        return Session(max(candidates, key=lambda path: os.path.getmtime(path)))
