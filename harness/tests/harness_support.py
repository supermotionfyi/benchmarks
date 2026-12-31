import json
import os
import shutil
import stat
import subprocess
import sys

HARNESS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RENDER_SH = r"""#!/usr/bin/env bash
set -euo pipefail
scene="$1"; track="$2"; out="$3"
here="$(cd "$(dirname "$0")" && pwd)"
[ -f "$here/behaviour.env" ] && . "$here/behaviour.env"
echo "fake render scene=$scene track=$track out=$out"
echo "home is $HOME"
echo "fake env FAKE_SLEEP=${FAKE_SLEEP:-none} FAKE_COLOR=${FAKE_COLOR:-none}"
if [ "${FAKE_FAIL:-0}" != "0" ]; then echo "failing on purpose" >&2; exit "$FAKE_FAIL"; fi
if [ -n "${FAKE_HANG:-}" ]; then sleep "$FAKE_HANG"; fi
if [ -n "${FAKE_SLEEP:-}" ]; then sleep "$FAKE_SLEEP"; fi
frames="${FAKE_FRAMES:-8}"
color="${FAKE_COLOR:-0x7C3AED}"
size="${FAKE_W:-64}x${FAKE_H:-36}"
fps="${FAKE_FPS:-30}"
if [ -n "${FAKE_AUDIO:-}" ]; then
  ffmpeg -v error -y -f lavfi -i "color=c=$color:s=$size:r=$fps" -f lavfi -i "sine=frequency=440:sample_rate=48000" -frames:v "$frames" -c:v libx264 -pix_fmt yuv420p -profile:v "${FAKE_PROFILE:-high}" -crf "${FAKE_CRF:-18}" -preset "${FAKE_PRESET:-medium}" -c:a aac -ac 2 "$out"
else
  ffmpeg -v error -y -f lavfi -i "color=c=$color:s=$size:r=$fps" -frames:v "$frames" -c:v libx264 -pix_fmt yuv420p -profile:v "${FAKE_PROFILE:-high}" -crf "${FAKE_CRF:-18}" -preset "${FAKE_PRESET:-medium}" "$out"
fi
if [ -n "${FAKE_CHILDREN:-}" ]; then
  for i in $(seq 1 "$FAKE_CHILDREN"); do
    python3 -c "import sys, time; data = bytearray(int(sys.argv[1]) * 1024 * 1024); time.sleep(float(sys.argv[2]))" "${FAKE_CHILD_MB:-20}" "${FAKE_CHILD_SLEEP:-0.5}" &
  done
  wait
fi
if [ -n "${FAKE_METRIC:-}" ]; then echo "harness-metric: compile_s=${FAKE_METRIC}"; fi
mkdir -p "$here/.cache"
echo "$scene" > "$here/.cache/last-render"
echo "fake done"
"""

CLEAN_SH = r"""#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
[ -f "$here/behaviour.env" ] && . "$here/behaviour.env"
if [ "${FAKE_CLEAN_FAIL:-0}" != "0" ]; then echo "clean fails on purpose" >&2; exit "$FAKE_CLEAN_FAIL"; fi
if [ -n "${FAKE_CLEAN_HANG:-}" ]; then sleep "$FAKE_CLEAN_HANG"; fi
rm -rf "$here/.cache"
echo "clean done"
"""

SETUP_SH = r"""#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
[ -f "$here/behaviour.env" ] && . "$here/behaviour.env"
echo "setup in $here"
ls ../../assets >/dev/null
if [ "${FAKE_SETUP_FAIL:-0}" != "0" ]; then exit "$FAKE_SETUP_FAIL"; fi
if [ -n "${FAKE_SETUP_SLEEP:-}" ]; then sleep "$FAKE_SETUP_SLEEP"; fi
mkdir -p "$here/node_modules/fake"
head -c 1048576 /dev/zero > "$here/node_modules/fake/blob.bin"
echo "setup done"
"""

TOUCH_SH = r"""#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
echo "touched $1" >> "$here/$1.txt"
"""


def write_executable(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(text)
    os.chmod(path, os.stat(path).st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


def write_sweep(tool_dir, entries):
    write_file(os.path.join(tool_dir, "sweep.json"), json.dumps(entries, indent=1))


def write_file(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(text)


def make_fake_tool(repo_root, name, behaviour=None, with_setup=True, with_touch=False):
    behaviour = behaviour or {}
    tool_dir = os.path.join(repo_root, "tools", name)
    write_executable(os.path.join(tool_dir, "render.sh"), RENDER_SH)
    write_executable(os.path.join(tool_dir, "clean.sh"), CLEAN_SH)
    if with_setup:
        write_executable(os.path.join(tool_dir, "setup.sh"), SETUP_SH)
    if with_touch:
        write_executable(os.path.join(tool_dir, "touch.sh"), TOUCH_SH)
    write_file(os.path.join(tool_dir, "behaviour.env"), "".join(f"{key}={value}\n" for key, value in behaviour.items()))
    write_file(os.path.join(tool_dir, "NOTES.md"), "# fake tool\n")
    write_file(os.path.join(tool_dir, "package-lock.json"), '{"lockfileVersion": 3}\n')
    return tool_dir


def make_fake_repo(root, tools=None, common="64x36, 30 fps.", scenes=None):
    tools = tools if tools is not None else {"fake": {}}
    scenes = scenes if scenes is not None else {"tiny": "- Silent.\n", "tone": "- Audio: a tone.\n"}
    scenes = {**scenes, **{name: "- Silent.\n" for name in ("cards", "effects", "footage") if name not in scenes}}
    os.makedirs(root, exist_ok=True)
    write_file(os.path.join(root, "scenes", "COMMON.md"), f"# Shared values\n\n{common}\n")
    for scene, body in scenes.items():
        frames = 8 if scene != "tone" else 12
        write_file(os.path.join(root, "scenes", f"{scene}.md"), f"# {scene}: {frames} frames\n\n{body}")
    write_file(os.path.join(root, "assets", "font.txt"), "fake asset\n")
    write_file(os.path.join(root, ".gitignore"), "node_modules/\ntarget/\nout/\n.cache/\n")
    for name, behaviour in tools.items():
        make_fake_tool(root, name, behaviour)
    return root


def init_git(repo_root):
    env = dict(os.environ, GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t", GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@t")
    subprocess.run(["git", "init", "-q"], cwd=repo_root, env=env, check=True)
    subprocess.run(["git", "add", "-A"], cwd=repo_root, env=env, check=True)
    subprocess.run(["git", "commit", "-q", "-m", "init"], cwd=repo_root, env=env, check=True)


def load_module(name, filename):
    import importlib.util

    if HARNESS_DIR not in sys.path:
        sys.path.insert(0, HARNESS_DIR)
    spec = importlib.util.spec_from_file_location(name, os.path.join(HARNESS_DIR, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def write_fake_proc(proc_root, processes):
    for entry in processes:
        pid_dir = os.path.join(proc_root, str(entry["pid"]))
        os.makedirs(pid_dir, exist_ok=True)
        rss_pages = entry.get("rss_pages", 0)
        with open(os.path.join(pid_dir, "stat"), "w", encoding="utf-8") as handle:
            fields = [entry.get("state", "S"), str(entry["ppid"]), "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", str(entry.get("starttime", 1)), "0", str(rss_pages)]
            handle.write(f"{entry['pid']} ({entry['comm']}) " + " ".join(fields) + "\n")
        pss = entry.get("pss_kb")
        if pss is None:
            continue
        if pss == "denied":
            path = os.path.join(pid_dir, "smaps_rollup")
            with open(path, "w") as handle:
                handle.write("Pss:\t 1 kB\n")
            os.chmod(path, 0)
            continue
        with open(os.path.join(pid_dir, "smaps_rollup"), "w") as handle:
            handle.write(f"00100000-00200000 r--p 00000000 08:01 1 /bin/fake\nRss:\t\t {pss} kB\nPss:\t\t {pss} kB\n")


def have_ffmpeg():
    return shutil.which("ffmpeg") and shutil.which("ffprobe")