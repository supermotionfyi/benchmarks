#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BENCH_ROOT="$REPO_ROOT/demos/bench"
cd "$REPO_ROOT"

SEED=42
RUNS=3
TRACKS="default,tuned"
TOOLS="supermotion,remotion,hyperframes,fframes"
SCENES="arm,svg-in-3d,neon-triangle"
SKIP_SETUP=0
SKIP_SWEEP=0
DRY_RUN=0
RESULTS_ARG=""
MIN_FREE_GB=40

usage() {
  cat <<'USAGE'
usage: ./reproduce-demos.sh [options]

Runs the three FFrames demos with all four tools through the unchanged harness:
GPU driver, setup, a sweep of each tool's speed settings, one cold and 3 measured runs per job (seed 42, default and
tuned), picture comparison and report. Results go to demos/bench/results/.

options:
  --tool LIST        comma-separated tools (default: supermotion,remotion,hyperframes,fframes)
  --scene LIST       comma-separated scenes (default: arm,svg-in-3d,neon-triangle)
  --tracks LIST      default: default,tuned
  --seed N           shuffle seed (default: 42)
  --runs N           measured runs per job after the cold run (default: 3)
  --skip-setup       do not run demos/bench/tools/<tool>/setup.sh in place
  --skip-sweep       do not look for each tool's fastest settings; tuned runs use its script's own
  --results DIR      use an existing results folder to continue
  --dry-run          print the steps without executing them
  -h, --help         show this help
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
    --tool) TOOLS="$2"; shift 2 ;;
    --scene) SCENES="$2"; shift 2 ;;
    --tracks) TRACKS="$2"; shift 2 ;;
    --seed) SEED="$2"; shift 2 ;;
    --runs) RUNS="$2"; shift 2 ;;
    --skip-setup) SKIP_SETUP=1; shift ;;
    --skip-sweep) SKIP_SWEEP=1; shift ;;
    --results) RESULTS_ARG="$2"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) usage; fail "unknown option $1" ;;
  esac
done

check_prerequisites() {
  local python_version free_gb encoders filters tool scene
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
  [ -d "$BENCH_ROOT/scenes" ] || fail "demos/bench/scenes is missing"
  [ -s "$BENCH_ROOT/assets/fonts/Inter-SemiBold.ttf" ] || fail "demos/bench/assets/fonts/Inter-SemiBold.ttf is missing"
  for tool in ${TOOLS//,/ }; do
    [ -f "$BENCH_ROOT/tools/$tool/render.sh" ] || fail "demos/bench/tools/$tool/render.sh is missing"
    [ -f "$BENCH_ROOT/tools/$tool/setup.sh" ] || fail "demos/bench/tools/$tool/setup.sh is missing"
    [ -f "$BENCH_ROOT/tools/$tool/clean.sh" ] || fail "demos/bench/tools/$tool/clean.sh is missing"
  done
  for scene in ${SCENES//,/ }; do
    [ -f "$BENCH_ROOT/scenes/$scene.md" ] || fail "demos/bench/scenes/$scene.md is missing"
  done
  free_gb="$(df -k -P . 2>/dev/null | awk 'NR == 2 { printf "%d", $4 / 1048576 }' || true)"
  if [ -z "${free_gb:-}" ] || [ "$free_gb" -lt "$MIN_FREE_GB" ]; then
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
  base="$BENCH_ROOT/results/$(machine_name)-$(date +%Y-%m-%d-%H%M)"
  candidate="$base"
  suffix=2
  while [ -e "$candidate" ]; do
    candidate="$base-$suffix"
    suffix=$((suffix + 1))
  done
  printf '%s' "$candidate"
}

run_step() {
  local name="$1"
  shift
  echo
  echo "== $name: $*"
  if [ "$DRY_RUN" = 1 ]; then
    return 0
  fi
  mkdir -p "$RESULTS/logs"
  local log="$RESULTS/logs/$name.log" code
  "$@" 2>&1 | tee "$log"
  code=${PIPESTATUS[0]}
  STEP_CODES+=("$name=$code")
  return "$code"
}

setup_in_place() {
  local tool code log
  if [ "$DRY_RUN" = 1 ]; then
    echo
    echo "would run setup in place for: ${TOOLS//,/ }"
    return 0
  fi
  mkdir -p "$RESULTS/logs"
  for tool in ${TOOLS//,/ }; do
    if [ ! -f "$BENCH_ROOT/tools/$tool/setup.sh" ]; then
      warn "$tool: no setup.sh"
      SETUP_FAILED=$((SETUP_FAILED + 1))
      continue
    fi
    echo
    echo "== setup in place: $tool"
    log="$RESULTS/logs/setup-$tool.log"
    set +e
    (cd "$BENCH_ROOT/tools/$tool" && bash setup.sh) > "$log" 2>&1
    code=$?
    set -e
    STEP_CODES+=("setup-$tool=$code")
    if [ "$code" -eq 0 ]; then
      echo "$tool: setup done (log: $log)"
    else
      warn "$tool: setup.sh exited with $code (log: $log)"
      SETUP_FAILED=$((SETUP_FAILED + 1))
    fi
  done
}

collect_compile() {
  local command=(python3 "$REPO_ROOT/demos/bench/compile_data.py" collect --repo-root "$REPO_ROOT" --output "$RESULTS/fframes-compile.json" --machine "$(machine_name)")
  if [ "$DRY_RUN" = 1 ]; then
    echo
    echo "== compile data: ${command[*]}"
    return 0
  fi
  "${command[@]}"
}

write_compile_report() {
  local input="$RESULTS/fframes-compile.json"
  local output="$RESULTS/benchmark/report/compile.md"
  if [ "$DRY_RUN" = 1 ]; then
    echo
    echo "== compile report: python3 $REPO_ROOT/demos/bench/compile_data.py report --input $input --output $output"
    return 0
  fi
  if [ -f "$input" ]; then
    python3 "$REPO_ROOT/demos/bench/compile_data.py" report --input "$input" --output "$output"
  fi
}

print_compile_summary() {
  if [ "$DRY_RUN" = 1 ]; then
    echo "fframes compile data: $RESULTS/fframes-compile.json (written after setup)"
    echo "fframes compile table: $RESULTS/benchmark/report/compile.md"
    return 0
  fi
  if [ -f "$RESULTS/fframes-compile.json" ]; then
    echo
    echo "== FFrames compile (clean build, separate from render times)"
    python3 "$REPO_ROOT/demos/bench/compile_data.py" summary --input "$RESULTS/fframes-compile.json"
  fi
}

main() {
  local code report_path
  check_prerequisites
  if [ -n "$RESULTS_ARG" ]; then
    RESULTS="$RESULTS_ARG"
    [ -d "$RESULTS" ] || fail "--results $RESULTS_ARG does not exist"
  else
    RESULTS="$(new_results_dir)"
  fi
  echo "tools: ${TOOLS//,/ }"
  echo "scenes: ${SCENES//,/ }"
  echo "results: $RESULTS"
  if [ "$DRY_RUN" = 1 ]; then
    echo
    echo "== gpu-driver: bash harness/gpu-driver.sh"
  else
    mkdir -p "$RESULTS"
    set +e
    run_step gpu-driver bash harness/gpu-driver.sh
    code=$?
    set -e
    [ "$code" -eq 0 ] || exit "$code"
  fi
  if [ "$SKIP_SETUP" = 0 ]; then
    setup_in_place
  else
    echo "== setup in place: skipped"
  fi
  collect_compile
  if [ "$SKIP_SWEEP" = 1 ]; then
    SWEEP_FLAG=(--ignore-sweep)
    echo "== sweep: skipped"
  else
    local session=(--name benchmark)
    [ ! -f "$RESULTS/benchmark/sweep.json" ] || session=(--resume benchmark)
    run_step sweep python3 harness/run.py sweep --repo-root "$BENCH_ROOT" --results-dir "$RESULTS" "${session[@]}" --tools "$TOOLS" --sweep-scenes "$SCENES" --repeats 1 --seed "$SEED" || warn "the sweep ended with an error; see $RESULTS/logs/sweep.log"
  fi
  if [ "$DRY_RUN" = 1 ]; then
    echo
    if [ -f "$RESULTS/benchmark/plan.json" ]; then
      echo "== measure: python3 harness/run.py measure --repo-root $BENCH_ROOT --results-dir $RESULTS --tools $TOOLS --scenes $SCENES --tracks $TRACKS --seed $SEED --runs $RUNS --resume benchmark"
    else
      echo "== measure: python3 harness/run.py measure --repo-root $BENCH_ROOT --results-dir $RESULTS --name benchmark --tools $TOOLS --scenes $SCENES --tracks $TRACKS --seed $SEED --runs $RUNS"
    fi
    echo
    echo "== compare: python3 harness/compare.py $RESULTS/benchmark --repo-root $BENCH_ROOT --tools $TOOLS --scenes $SCENES"
    echo
    echo "== report: python3 harness/report.py $RESULTS/benchmark"
    echo
    echo "== compile report: python3 $REPO_ROOT/demos/bench/compile_data.py report --input $RESULTS/fframes-compile.json --output $RESULTS/benchmark/report/compile.md"
    echo
    echo "== summary"
    echo "results folder: $RESULTS"
    echo "report: $RESULTS/benchmark/report/report.md"
    print_compile_summary
    echo "(dry run: nothing was executed)"
    return 0
  fi

  if [ -f "$RESULTS/benchmark/plan.json" ]; then
    set +e
    run_step measure python3 harness/run.py measure --repo-root "$BENCH_ROOT" --results-dir "$RESULTS" --resume benchmark --tools "$TOOLS" --scenes "$SCENES" --tracks "$TRACKS" --seed "$SEED" --runs "$RUNS" ${SWEEP_FLAG[@]+"${SWEEP_FLAG[@]}"}
    code=$?
    set -e
  else
    set +e
    run_step measure python3 harness/run.py measure --repo-root "$BENCH_ROOT" --results-dir "$RESULTS" --name benchmark --tools "$TOOLS" --scenes "$SCENES" --tracks "$TRACKS" --seed "$SEED" --runs "$RUNS" ${SWEEP_FLAG[@]+"${SWEEP_FLAG[@]}"}
    code=$?
    set -e
  fi
  if [ "$code" -ne 0 ] && [ "$code" -ne 1 ]; then
    exit "$code"
  fi

  report_path="$RESULTS/benchmark/report/report.md"
  if [ -f "$RESULTS/benchmark/plan.json" ]; then
    set +e
    run_step compare python3 harness/compare.py "$RESULTS/benchmark" --repo-root "$BENCH_ROOT" --tools "$TOOLS" --scenes "$SCENES"
    code=$?
    set -e
    if [ "$code" -gt 1 ]; then
      exit "$code"
    fi
    set +e
    run_step report python3 harness/report.py "$RESULTS/benchmark"
    code=$?
    set -e
    if [ "$code" -gt 1 ]; then
      exit "$code"
    fi
    write_compile_report
  else
    warn "no measurement plan in $RESULTS/benchmark: nothing to compare or report"
  fi

  echo
  echo "== summary"
  echo "results folder: $RESULTS"
  for code in ${STEP_CODES[@]+${STEP_CODES[@]}}; do
    echo "  $code"
  done
  if [ -f "$report_path" ]; then
    echo "report: $report_path"
  fi
  if [ -f "$RESULTS/benchmark/report/compile.md" ]; then
    echo "compile table: $RESULTS/benchmark/report/compile.md"
  fi
  print_compile_summary
  if [ "${SETUP_FAILED:-0}" -gt 0 ]; then
    warn "${SETUP_FAILED} setup script(s) failed; their rows in the report will show it"
    return 1
  fi
}

STEP_CODES=()
SWEEP_FLAG=()
SETUP_FAILED=0
main "$@"
