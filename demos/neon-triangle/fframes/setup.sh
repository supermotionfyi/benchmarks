#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

demo=neon-triangle
bins=neon_triangle_example_bin
soundtrack=no

APT_PACKAGES=(
  build-essential pkg-config clang libclang-dev curl ca-certificates patch
  libfreetype-dev libfontconfig1-dev libvulkan-dev vulkan-tools libasound2-dev
)

if [[ "${FFRAMES_DEMO_SKIP_APT:-0}" == 1 ]]; then
  echo "setup: FFRAMES_DEMO_SKIP_APT=1, not installing system packages"
elif command -v apt-get >/dev/null 2>&1; then
  missing=()
  for package in "${APT_PACKAGES[@]}"; do
    if ! dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -q 'ok installed'; then
      missing+=("$package")
    fi
  done
  if [[ ${#missing[@]} -gt 0 ]]; then
    echo "setup: installing with apt: ${missing[*]}"
    sudo apt-get update
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${missing[@]}"
  else
    echo "setup: all system packages are installed"
  fi
  if ! ls /usr/share/vulkan/icd.d/*.json >/dev/null 2>&1; then
    echo "setup: no Vulkan driver found, installing Mesa's software Vulkan (lavapipe)"
    echo "setup: the NVIDIA driver is much faster; the benchmark's harness/gpu-driver.sh registers it"
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends mesa-vulkan-drivers
  else
    echo "setup: Vulkan drivers: $(ls /usr/share/vulkan/icd.d/)"
  fi
else
  echo "setup: install the equivalents of: ${APT_PACKAGES[*]}" >&2
  exit 1
fi

cargo_home="${CARGO_HOME:-$HOME/.cargo}"
if ! command -v rustup >/dev/null 2>&1 && [[ ! -x "$cargo_home/bin/rustup" ]]; then
  echo "setup: installing rustup (the pinned toolchain comes from rust-toolchain.toml)"
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain none
fi
if [[ -f "$cargo_home/env" ]]; then
  source "$cargo_home/env"
elif [[ -z "${CARGO_HOME:-}" ]]; then
  echo "setup: $cargo_home/env not found after installing rustup" >&2
  exit 1
fi
rustup show active-toolchain
rustc --version
cargo --version

echo "setup: copying the unmodified example and applying encoder.patch in build/"
rm -rf build
mkdir -p build/examples build/.cargo
cp -R "examples/$demo" "build/examples/$demo"
cp Cargo.toml Cargo.lock build/
cp .cargo/config.toml build/.cargo/
if command -v patch >/dev/null 2>&1; then
  (cd build && patch -p1 < ../encoder.patch)
else
  (cd build && git apply ../encoder.patch)
fi
(cd build && diff -ru "../examples/$demo/src" "examples/$demo/src" | grep -E '^[<>]' || true)

echo "setup: clean release build of the example (no shared compiler cache, see .cargo/config.toml)"
(cd build && cargo clean --release)
start=$(date +%s.%N)
(cd build && cargo build --release --locked)
end=$(date +%s.%N)
python3 - "$demo" "$start" "$end" <<'PY'
import json
import os
import sys

demo = sys.argv[1]
start, end = map(float, sys.argv[2:4])
target_bytes = 0
for dirpath, dirnames, filenames in os.walk(os.path.join("build", "target")):
    dirnames.sort()
    for name in sorted(filenames):
        try:
            target_bytes += os.lstat(os.path.join(dirpath, name)).st_size
        except OSError:
            pass
crates = 0
with open(os.path.join("build", "Cargo.lock"), encoding="utf-8") as handle:
    for line in handle:
        if line.startswith("[[package]]"):
            crates += 1
data = {"demo": demo, "compile_s": round(end - start, 3), "target_bytes": target_bytes, "crates": crates}
with open(os.path.join("build", "compile.json"), "w", encoding="utf-8") as handle:
    json.dump(data, handle, indent=2)
    handle.write("\n")
print(f"setup: cargo build --release --locked took {data['compile_s']} s; build/target {target_bytes} bytes, {crates} crates; wrote build/compile.json")
PY

if [[ "$soundtrack" == yes ]]; then
  echo "setup: synthesising the soundtrack (the example's own arm-soundtrack program)"
  (cd build && ./target/release/arm-soundtrack)
fi

for bin in $bins; do
  ls -la "build/target/release/$bin"
done
du -sh build build/target build/.cache "$cargo_home/registry" "${RUSTUP_HOME:-$HOME/.rustup}/toolchains" 2>/dev/null || true
echo "setup: done"