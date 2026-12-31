#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_ROOT"

SEED=42
RUNS=5
REPEATS=2
TRACKS="default,tuned"
SCENES=""
TOOLS=""
TOOL_FILTER=""
NOTES=()
TRIAL=0
SKIP_SETUP=0
SKIP_COST=0
SKIP_SWEEP=0
DRY_RUN=0
RESULTS_ARG=""
MIN_FREE_GB=40

usage() {
    cat <<'USAGE'
usage: ./reproduce.sh [options]

Runs the whole benchmark on this machine: prerequisites, every tool's setup.sh,
setup cost, sweep, measured runs, picture comparison and report. Results go to a
new folder results/<machine>-<date>/ so nothing from another machine is touched.

options:
  --tool NAME        one tool folder (default: every folder in tools/ with a render.sh)
  --scene NAME       one scene (default: all five)
  --tracks LIST      default: default,tuned   (add tuned-any-encoder for the third track)
  --seed N           shuffle seed (default 42)
  --runs N           measured runs per job (default 5)
  --trial            short trial: title scene, 1 measured run, 1 sweep repeat, no setup-cost step
  --skip-setup       do not run tools/<tool>/setup.sh in place
  --skip-cost        do not measure setup cost (run.py setup)
  --skip-sweep       do not sweep (tuned runs then need --ignore-sweep, which this adds)
  --note TOOL=TEXT   a note in the setup-cost table, repeatable
  --results DIR      use an existing results folder and continue it (default: a new one)
  --dry-run          print the steps without running them
  -h, --help
USAGE
}

fail() {
    echo "error: $*" >&2
    exit 1
}

warn() {
    echo "warning: $*" >&2
}

while [ $# -gt 0 ]; do
    case "$1" in
        --tool) TOOL_FILTER="$2"; shift 2 ;;
        --scene) SCENES="$2"; shift 2 ;;
        --tracks) TRACKS="$2"; shift 2 ;;
        --seed) SEED="$2"; shift 2 ;;
        --runs) RUNS="$2"; shift 2 ;;
        --trial) TRIAL=1; shift ;;
        --skip-setup) SKIP_SETUP=1; shift ;;
        --skip-cost) SKIP_COST=1; shift ;;
        --skip-sweep) SKIP_SWEEP=1; shift ;;
        --note) NOTES+=("$2"); shift 2 ;;
        --results) RESULTS_ARG="$2"; shift 2 ;;
        --dry-run) DRY_RUN=1; shift ;;
        -h|--help) usage; exit 0 ;;
        *) usage; fail "unknown option $1" ;;
    esac
done

if [ "$TRIAL" = 1 ]; then
    RUNS=1
    REPEATS=1
    SKIP_COST=1
    [ -n "$SCENES" ] || SCENES="title"
fi

check_prerequisites() {
    local python_version free_gb encoders filters
    command -v python3 >/dev/null 2>&1 || fail "python3 is missing (sudo apt install python3.12)"
    python_version="$(python3 -c 'import sys; print("%d.%d" % sys.version_info[:2])')"
    python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)' || fail "python 3.12 or newer is needed, found $python_version"
    command -v ffmpeg >/dev/null 2>&1 || fail "ffmpeg is missing (sudo apt install ffmpeg)"
    command -v ffprobe >/dev/null 2>&1 || fail "ffprobe is missing (sudo apt install ffmpeg)"
    encoders="$(ffmpeg -hide_banner -encoders 2>/dev/null)"
    filters="$(ffmpeg -hide_banner -filters 2>/dev/null)"
    grep -qw libx264 <<<"$encoders" || fail "this ffmpeg has no libx264 encoder; install the full ffmpeg package"
    grep -qw ssim <<<"$filters" || fail "this ffmpeg has no ssim filter"
    grep -qw psnr <<<"$filters" || fail "this ffmpeg has no psnr filter"
    grep -qw drawtext <<<"$filters" || warn "this ffmpeg has no drawtext filter: contact sheets will have no labels"
    [ "$(uname -s)" = Linux ] || warn "not Linux: the harness runs, but memory is not measured and run.py exits with code 2"
    [ -r /proc/self/stat ] || [ "$(uname -s)" != Linux ] || fail "/proc is not readable, so memory cannot be measured"
    command -v git >/dev/null 2>&1 || warn "git is missing: the commit cannot be recorded"
    [ -f assets/clip.mp4 ] && [ -f assets/tone.wav ] && [ -d assets/fonts ] || fail "assets/ is incomplete: clip.mp4, tone.wav and fonts/ are needed"
    ls tools/*/render.sh >/dev/null 2>&1 || fail "no tool folder in tools/ has a render.sh"
    free_gb="$(df -k -P . 2>/dev/null | awk 'NR == 2 { printf "%d", $4 / 1048576 }' || true)"
    if [ -z "$free_gb" ] || [ "$free_gb" -lt "$MIN_FREE_GB" ]; then
        warn "only ${free_gb:-?} GiB free here; tool installs and build output may need $MIN_FREE_GB GiB"
    fi
    if command -v nvidia-smi >/dev/null 2>&1; then
        echo "gpu: $(nvidia-smi --query-gpu=name,driver_version --format=csv,noheader | paste -s -d ';' -)"
    else
        echo "gpu: none detected (nvidia-smi not found); tools that can use a GPU will run without it"
    fi
    if ! sudo -n true 2>/dev/null; then
        warn "sudo needs a password here; a setup.sh that runs 'sudo apt' will prompt or fail (run 'sudo -v' first)"
    fi
    echo "python $python_version, $(ffmpeg -version | head -n 1)"
}

machine_name() {
    local name
    name="$(hostname -s 2>/dev/null || echo machine)"
    printf '%s' "$name" | tr -c 'A-Za-z0-9-' '-' | sed 's/^-*//; s/-*$//'
    [ -n "$name" ] || echo machine
}

new_results_dir() {
    local base candidate suffix
    base="results/$(machine_name)-$(date +%Y-%m-%d-%H%M)"
    candidate="$base"
    suffix=2
    while [ -e "$candidate" ]; do
        candidate="$base-$suffix"
        suffix=$((suffix + 1))
    done
    printf '%s' "$candidate"
}

record_machine() {
    {
        echo "date: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
        echo "host: $(hostname -s 2>/dev/null || echo unknown)"
        uname -srm
        echo "os: $(. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME" || echo unknown)"
        echo "cpu: $(lscpu 2>/dev/null | grep -E 'Model name|^CPU\(s\)' | sed 's/  */ /g' | paste -s -d ';' -)"
        echo "memory: $(free -g 2>/dev/null | awk '/^Mem:/ { print $2 " GiB total" }')"
        echo "gpu: $(nvidia-smi --query-gpu=name,driver_version --format=csv,noheader 2>/dev/null | paste -s -d ';' - || echo none)"
        echo "python: $(python3 --version 2>&1)"
        echo "ffmpeg: $(ffmpeg -version 2>/dev/null | head -n 1)"
    } > "$RESULTS/machine.txt"
    find assets -type f | LC_ALL=C sort | xargs sha256sum > "$RESULTS/assets.sha256"
    {
        echo "commit: $(git rev-parse HEAD 2>/dev/null || echo unknown)"
        echo "branch: $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
        echo "dirty files:"
        git status --porcelain 2>/dev/null || echo "not a git repository"
    } > "$RESULTS/git-commit.txt"
    python3 harness/run.py info > "$RESULTS/machine.json"
}

tool_list() {
    local tool
    for tool in tools/*/; do
        tool="$(basename "$tool")"
        [ -f "tools/$tool/render.sh" ] || continue
        [ -z "$TOOL_FILTER" ] || [ "$tool" = "$TOOL_FILTER" ] || continue
        printf '%s\n' "$tool"
    done
}

tool_args() {
    [ -z "$TOOL_FILTER" ] || printf '%s' " --tools $TOOL_FILTER"
}

scene_args() {
    [ -z "$SCENES" ] || printf '%s' " --scenes $SCENES"
}


run_step() {
    local name="$1"
    shift
    local log="$RESULTS/logs/$name.log"
    echo
    echo "== $name: $*"
    if [ "$DRY_RUN" = 1 ]; then
        return 0
    fi
    mkdir -p "$RESULTS/logs"
    set +e
    "$@" 2>&1 | tee "$log"
    local code=${PIPESTATUS[0]}
    set -e
    STEP_CODES+=("$name=$code")
    return "$code"
}

setup_in_place() {
    local tool code started elapsed
    if [ "$DRY_RUN" = 1 ]; then
        echo "would run setup.sh in place for: $(tool_list | paste -s -d ' ' -)"
        return 0
    fi
    mkdir -p "$RESULTS/logs/setup-in-place"
    [ -f "$RESULTS/setup-in-place.json" ] || echo '{}' > "$RESULTS/setup-in-place.json"
    for tool in $(tool_list); do
        if [ ! -f "tools/$tool/setup.sh" ]; then
            echo "$tool: no setup.sh"
            python3 - "$RESULTS/setup-in-place.json" "$tool" missing 0 <<'PY'
import json, sys
path, tool, status, code = sys.argv[1:5]
data = json.load(open(path))
data[tool] = {"status": status, "returncode": int(code)}
json.dump(data, open(path, "w"), indent=2)
PY
            continue
        fi
        echo
        echo "== setup in place: $tool"
        started=$(date +%s.%N)
        set +e
        ( cd "tools/$tool" && bash setup.sh ) > "$RESULTS/logs/setup-in-place/$tool.log" 2>&1
        code=$?
        set -e
        elapsed=$(python3 -c "import sys; print(round(float(sys.argv[1]) - float(sys.argv[2]), 1))" "$(date +%s.%N)" "$started")
        python3 - "$RESULTS/setup-in-place.json" "$tool" "$code" "$elapsed" <<'PY'
import json, sys
path, tool, code, elapsed = sys.argv[1:5]
data = json.load(open(path))
data[tool] = {"status": "ok" if int(code) == 0 else "failed", "returncode": int(code), "wall_s": float(elapsed), "log": f"logs/setup-in-place/{tool}.log"}
json.dump(data, open(path, "w"), indent=2)
PY
        if [ "$code" = 0 ]; then
            echo "$tool: setup done in ${elapsed}s"
        else
            warn "$tool: setup.sh exited with $code (see $RESULTS/logs/setup-in-place/$tool.log)"
            SETUP_FAILED=$((SETUP_FAILED + 1))
        fi
    done
}

main() {
    local tools session sweep_args measure_args code summary
    check_prerequisites
    if [ -n "$RESULTS_ARG" ]; then
        RESULTS="$RESULTS_ARG"
        [ -d "$RESULTS" ] || fail "--results $RESULTS_ARG does not exist"
    else
        RESULTS="$(new_results_dir)"
        [ "$DRY_RUN" = 1 ] || mkdir -p "$RESULTS"
    fi
    tools="$(tool_list | paste -s -d ' ' -)"
    [ -n "$tools" ] || fail "no tool matches"
    echo "tools: $tools"
    echo "results: $RESULTS"
    [ "$DRY_RUN" = 1 ] || bash harness/gpu-driver.sh
    [ "$DRY_RUN" = 1 ] || record_machine
    if [ "$SKIP_SETUP" = 0 ]; then
        setup_in_place
    else
        echo "== setup in place: skipped"
    fi
    if [ "$SKIP_COST" = 0 ]; then
        run_step cost python3 harness/run.py setup --results-dir "$RESULTS" --name benchmark$(tool_args) ${NOTE_ARGS[@]+"${NOTE_ARGS[@]}"} || true
    else
        echo "== setup cost: skipped"
    fi
    sweep_args="$(tool_args) --repeats $REPEATS"
    if [ "$SKIP_SWEEP" = 0 ]; then
        run_step sweep python3 harness/run.py sweep --results-dir "$RESULTS" --name benchmark --seed "$SEED" $sweep_args || true
    else
        echo "== sweep: skipped"
    fi
    measure_args="$(tool_args)$(scene_args) --seed $SEED --runs $RUNS --tracks $TRACKS"
    if [ -f "$RESULTS/benchmark/plan.json" ]; then
        measure_args="--resume benchmark $measure_args"
    else
        measure_args="--results-dir $RESULTS --name benchmark $measure_args"
    fi
    [ "$SKIP_SWEEP" = 0 ] || measure_args="$measure_args --ignore-sweep"
    run_step measure python3 harness/run.py measure $measure_args || [ "$?" = 1 ] || true
    session="$RESULTS/benchmark"
    if [ "$DRY_RUN" = 1 ]; then
        echo
        echo "== compare: python3 harness/compare.py $session$(tool_args)$(scene_args)"
        echo
        echo "== report: python3 harness/report.py $session ${NOTE_ARGS[*]+"${NOTE_ARGS[*]}"}"
    elif [ -f "$session/plan.json" ]; then
        run_step compare python3 harness/compare.py "$session"$(tool_args)$(scene_args) || true
        run_step report python3 harness/report.py "$session" ${NOTE_ARGS[@]+"${NOTE_ARGS[@]}"} || true
    else
        warn "no measurement plan in $session: nothing to compare or report"
    fi
    echo
    echo "== summary"
    echo "results folder: $RESULTS"
    for code in ${STEP_CODES[@]+"${STEP_CODES[@]}"}; do
        echo "  $code"
    done
    if [ -f "$session/report/report.md" ]; then
        echo "report: $session/report/report.md"
    fi
    if [ "${SETUP_FAILED:-0}" -gt 0 ]; then
        warn "$SETUP_FAILED setup script(s) failed; their rows in the report will show it"
    fi
    if [ "$DRY_RUN" = 1 ]; then
        echo "(dry run: nothing was executed)"
    fi
}

STEP_CODES=()
SETUP_FAILED=0
NOTE_ARGS=()
for note in ${NOTES[@]+"${NOTES[@]}"}; do
    NOTE_ARGS+=(--note "$note")
done
main