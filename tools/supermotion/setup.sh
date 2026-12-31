#!/bin/sh
# setup.sh builds Super Motion 0.2.3 from its source at the pinned commit (supermotion.lock),
# from nothing, on Ubuntu 24.04. It also runs on macOS, for checking.
#
# Everything it installs stays in this folder, so its disk space can be measured: the Rust
# toolchain (.rustup), the cargo registry (.cargo), the source checkout and build output (build),
# the binary (bin, or $SUPERMOTION_BIN) and, when the ffmpeg on PATH is missing or older than
# 9.1, an ffmpeg 9.1 build (ffmpeg). The compiler's Linux libraries are the one thing installed
# through apt, each package checked before it is installed. Nothing is shared with another
# build: no compiler cache wrapper, no target folder outside build/.
#
#   SUPERMOTION_BIN   where the binary goes (default: bin/supermotion next to this script)
#   --force          rebuild even when the binary already comes from the pinned commit
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
. "$HERE/supermotion.lock"

BIN=${SUPERMOTION_BIN:-$HERE/bin/supermotion}
STAMP=$HERE/.built
FORCE=0
if [ "${1:-}" = "--force" ]; then FORCE=1; fi

START=$(date +%s)
log() { printf 'setup: [%4d s] %s\n' "$(( $(date +%s) - START ))" "$*"; }
fail() { printf 'setup: %s\n' "$*" >&2; exit 1; }

if [ "$FORCE" -eq 0 ] && [ -x "$BIN" ] && [ -f "$STAMP" ] && [ "$(cat "$STAMP")" = "$SUPERMOTION_COMMIT" ]; then
    log "$BIN is already built from $SUPERMOTION_COMMIT: $("$BIN" --version)"
    log "next: render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>"
    exit 0
fi

sha256_of() {
    if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
    else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# --- the libraries the build links on Linux ---------------------------------------------------
# supermotion's release workflow installs these; each is checked with dpkg first, so a machine
# that has some of them only gets the rest. mesa-vulkan-drivers is not in that list: its
# software Vulkan adapter runs shader passes on a machine without a GPU.
APT_PACKAGES="build-essential ca-certificates curl git python3 xz-utils pkg-config \
clang lld llvm libclang-dev libfontconfig1-dev libfreetype-dev libgl-dev libegl-dev \
libgles-dev libwayland-dev libx11-dev libvulkan-dev libzstd-dev mesa-vulkan-drivers"

if [ "$(uname -s)" = Linux ] && command -v apt-get >/dev/null 2>&1; then
    missing=""
    for package in $APT_PACKAGES; do
        if ! dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -q 'install ok installed'; then
            missing="$missing $package"
        fi
    done
    if [ -n "$missing" ]; then
        SUDO=""
        if [ "$(id -u)" -ne 0 ]; then SUDO="sudo"; fi
        log "installing with apt:$missing"
        $SUDO apt-get update -qq
        # shellcheck disable=SC2086
        $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq $missing
    else
        log "the build libraries are already installed"
    fi
fi

# --- the Rust toolchain, inside the folder ---------------------------------------------------
export RUSTUP_HOME=$HERE/.rustup
export CARGO_HOME=$HERE/.cargo
export RUSTUP_TOOLCHAIN=$RUST_TOOLCHAIN
export PATH="$CARGO_HOME/bin:$PATH"
# Only the toolchain in this folder builds: no cargo or rustc from elsewhere, no compiler cache.
unset RUSTC_WRAPPER RUSTC_WORKSPACE_WRAPPER CARGO_BUILD_CACHE CARGO_BUILD_RUSTC_WRAPPER CARGO_BUILD_RUSTC_WORKSPACE_WRAPPER
unset RUSTFLAGS CARGO_ENCODED_RUSTFLAGS CARGO_TARGET_DIR RUSTC CARGO

case "$(uname -s)-$(uname -m)" in
    Darwin-arm64 | Darwin-aarch64) HOST=aarch64-apple-darwin ;;
    Darwin-x86_64) HOST=x86_64-apple-darwin ;;
    Linux-x86_64 | Linux-amd64) HOST=x86_64-unknown-linux-gnu ;;
    Linux-aarch64 | Linux-arm64) HOST=aarch64-unknown-linux-gnu ;;
    *) fail "no Rust toolchain for $(uname -s) $(uname -m)" ;;
esac
HOST_KEY=$(printf '%s' "$HOST" | tr '-' '_')

if [ ! -x "$CARGO_HOME/bin/rustc" ] || [ ! -x "$CARGO_HOME/bin/cargo" ]; then
    log "installing Rust $RUST_TOOLCHAIN with rustup $RUSTUP_VERSION into $RUSTUP_HOME and $CARGO_HOME"
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    curl -fsSL --retry 3 -o "$tmp/rustup-init" "https://static.rust-lang.org/rustup/archive/$RUSTUP_VERSION/$HOST/rustup-init"
    eval "expected=\$RUSTUP_SHA256_$HOST_KEY"
    [ "$(sha256_of "$tmp/rustup-init")" = "$expected" ] || fail "rustup-init $RUSTUP_VERSION for $HOST does not match its SHA-256"
    chmod +x "$tmp/rustup-init"
    RUSTUP_INIT_SKIP_PATH_CHECK=yes "$tmp/rustup-init" -y --no-modify-path --profile minimal \
        --default-host "$HOST" --default-toolchain "$RUST_TOOLCHAIN" >/dev/null
fi
[ -x "$CARGO_HOME/bin/rustc" ] && [ -x "$CARGO_HOME/bin/cargo" ] || fail "rustup left no rustc or cargo in $CARGO_HOME/bin"
RUSTC=$CARGO_HOME/bin/rustc
CARGO=$CARGO_HOME/bin/cargo
log "$("$RUSTC" --version) and $("$CARGO" --version), host $HOST"

# --- ffmpeg 9.1 or newer, which supermotion needs at run time -------------------------------
# supermotion refuses an older one, and Ubuntu 24.04 ships 6.1. The pinned build of
# supermotion.lock, the one supermotion's CI installs, is unpacked into ./ffmpeg, where
# render.sh finds it; a 9.1 or newer on PATH (or in $FFMPEG) is used as is.
if [ -x "$HERE/ffmpeg/bin/ffmpeg" ]; then
    log "using $HERE/ffmpeg/bin/ffmpeg"
else
    ffmpeg_major=0
    ffmpeg_minor=0
    set -- $("${FFMPEG:-ffmpeg}" -version 2>/dev/null | sed -n 's/^ffmpeg version [^0-9]*\([0-9]*\)\.\([0-9]*\).*/\1 \2/p' | head -n 1)
    [ "$#" -eq 2 ] && ffmpeg_major=$1 && ffmpeg_minor=$2
    if [ "$ffmpeg_major" -gt 9 ] || { [ "$ffmpeg_major" -eq 9 ] && [ "$ffmpeg_minor" -ge 1 ]; }; then
        log "using ffmpeg $ffmpeg_major.$ffmpeg_minor from PATH"
    else
        case "$(uname -s)-$(uname -m)" in
            Linux-x86_64 | Linux-amd64) FFMPEG_ARCH=x86_64; FFMPEG_FLAVOUR=linux64 ;;
            Linux-aarch64 | Linux-arm64) FFMPEG_ARCH=aarch64; FFMPEG_FLAVOUR=linuxarm64 ;;
            *) fail "ffmpeg 9.1 or newer is needed and there is no ffmpeg build for $(uname -s) $(uname -m); install one and set FFMPEG" ;;
        esac
        eval "expected=\$FFMPEG_SHA256_$FFMPEG_ARCH"
        archive="$FFMPEG_BUILD-$FFMPEG_FLAVOUR-gpl-9.1.tar.xz"
        log "the ffmpeg on PATH is missing or older than 9.1 (found '${ffmpeg_major}.${ffmpeg_minor}'); downloading $archive"
        tmp=$(mktemp -d)
        trap 'rm -rf "$tmp"' EXIT
        curl -fsSL --retry 3 -o "$tmp/$archive" "$FFMPEG_BASE/releases/download/$FFMPEG_RELEASE/$archive"
        [ "$(sha256_of "$tmp/$archive")" = "$expected" ] || fail "$archive does not match its SHA-256"
        mkdir -p "$HERE/ffmpeg"
        # Only the programs and the licence: the documentation is most of the archive.
        tar_wildcards=""
        if tar --version 2>/dev/null | grep -q GNU; then tar_wildcards=--wildcards; fi
        # shellcheck disable=SC2086
        tar -xJf "$tmp/$archive" -C "$HERE/ffmpeg" --strip-components=1 $tar_wildcards '*/bin/*' '*/LICENSE.txt'
    fi
fi

# --- the benchmark assets, beside the scenes ---------------------------------------------------
# The bundler refuses a file outside this folder, through a symlink too, so the scenes import
# copies of the repository's assets.
REPO_ASSETS=$HERE/../../assets
if [ ! -f "$HERE/assets/captions.json" ] || ! cmp -s "$HERE/assets/clip.mp4" "$REPO_ASSETS/clip.mp4"; then
    log "copying the repository's assets into $HERE/assets"
    rm -rf "$HERE/assets"
    mkdir -p "$HERE/assets"
    cp "$REPO_ASSETS/clip.mp4" "$REPO_ASSETS/tone.wav" "$REPO_ASSETS/captions.json" "$HERE/assets/"
fi

# --- the source, at the pinned commit, and a clean release build ----------------------------
SRC=$HERE/build/src
TARGET=$HERE/build/target
log "fetching $SUPERMOTION_REPO at $SUPERMOTION_COMMIT into $SRC"
rm -rf "$HERE/build"
mkdir -p "$SRC"
cd "$SRC"
git init -q
git config advice.detachedHead false
git remote add origin "$SUPERMOTION_REPO"
git fetch -q --depth 1 origin "$SUPERMOTION_COMMIT"
git checkout -q --detach FETCH_HEAD
[ "$(git rev-parse HEAD)" = "$SUPERMOTION_COMMIT" ] || fail "checkout is $(git rev-parse HEAD), not $SUPERMOTION_COMMIT"

log "building with: cargo build --release --locked -p supermotion (output in $TARGET)"
export CARGO_TARGET_DIR=$TARGET
"$CARGO" build --release --locked -p supermotion
[ -x "$TARGET/release/supermotion" ] || fail "no binary at $TARGET/release/supermotion"

mkdir -p "$(dirname "$BIN")"
cp "$TARGET/release/supermotion" "$BIN"
printf '%s\n' "$SUPERMOTION_COMMIT" >"$STAMP"
log "built $("$BIN" --version) at $BIN"

# --- what this folder now holds ---------------------------------------------------------------
cd "$HERE"
for dir in .rustup .cargo build bin ffmpeg assets; do
    if [ -e "$dir" ]; then du -sh "$dir" 2>/dev/null | sed 's/^/setup: disk /'; fi
done
log "next: render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>"