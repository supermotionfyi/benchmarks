#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

APT_PACKAGES=(
  build-essential pkg-config clang libclang-dev curl ca-certificates
  libfreetype-dev libfontconfig1-dev libvulkan-dev vulkan-tools
)

if command -v apt-get >/dev/null 2>&1; then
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
    echo "setup: a GPU driver is much faster; pick it with VK_DRIVER_FILES if both are installed"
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

echo "setup: clean release build (no shared compiler cache, see .cargo/config.toml)"
cargo clean --release
start=$(date +%s.%N)
cargo build --release --locked
end=$(date +%s.%N)
echo "setup: cargo build --release --locked took $(python3 -c "print(round($end - $start, 2))") s"

du -sh target .cache "$cargo_home/registry" "${RUSTUP_HOME:-$HOME/.rustup}/toolchains" 2>/dev/null || true
echo "setup: done, binary at target/release/fframes-bench"