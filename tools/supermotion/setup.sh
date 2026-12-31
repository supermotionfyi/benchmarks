#!/bin/sh
# setup.sh installs Super Motion the way a user does: it downloads the ready-made program and checks
# its SHA-256. Scenes are TSX files the program reads, so nothing is compiled.
#
# There is no versioned release yet, so this takes the `latest` build, which is replaced on every
# push. If it has moved on since supermotion.lock was written, the newer build is installed and its
# SHA-256 is printed. --from-source builds the locked commit instead, for an exact repeat.
#
# Everything stays in this folder: the program (bin, or $SUPERMOTION_BIN) and, when the ffmpeg on
# PATH is missing or older than 9.1, an ffmpeg 9.1 build (ffmpeg).
#
#   SUPERMOTION_BIN   where the binary goes (default: bin/supermotion next to this script)
#   SUPERMOTION_FROM_SOURCE=1   the same as --from-source, for reproduce.sh and reproduce-demos.sh
#   SUPERMOTION_NEXT=1   build the locked commit with next.patch, the unreleased speed work the demo results use
#   --from-source     build the locked commit with Rust (.rustup, .cargo and build in this folder)
#   --force           install again even when the program is already there
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
. "$HERE/supermotion.lock"

BIN=${SUPERMOTION_BIN:-$HERE/bin/supermotion}
STAMP=$HERE/.built
FORCE=0
MODE=release
[ "${SUPERMOTION_FROM_SOURCE:-0}" != 1 ] || MODE=source
[ "${SUPERMOTION_NEXT:-0}" != 1 ] || MODE=next
for arg in "$@"; do
    case "$arg" in
        --force) FORCE=1 ;;
        --from-source) MODE=source ;;
        *) printf 'setup: unknown option %s\n' "$arg" >&2; exit 2 ;;
    esac
done

START=$(date +%s)
log() { printf 'setup: [%4d s] %s\n' "$(( $(date +%s) - START ))" "$*"; }
fail() { printf 'setup: %s\n' "$*" >&2; exit 1; }

if [ "$FORCE" -eq 0 ] && [ -x "$BIN" ] && [ -f "$STAMP" ] && grep -q "^$MODE " "$STAMP"; then
    log "$BIN is already installed ($(cat "$STAMP")): $("$BIN" --version)"
    log "next: render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>"
    exit 0
fi

sha256_of() {
    if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
    else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# --- the libraries the program needs on Linux, or the build links ---------------------------------------------------
# For --from-source these are the ones supermotion's release workflow installs; each is checked with dpkg first, so a machine
# that has some of them only gets the rest. mesa-vulkan-drivers is not in that list: its
# software Vulkan adapter runs shader passes on a machine without a GPU.
APT_PACKAGES="ca-certificates curl xz-utils libfontconfig1 libfreetype6 libvulkan1"
ls /usr/share/vulkan/icd.d/*.json /etc/vulkan/icd.d/*.json >/dev/null 2>&1 || APT_PACKAGES="$APT_PACKAGES mesa-vulkan-drivers"
[ "$MODE" = release ] || APT_PACKAGES="build-essential ca-certificates curl git python3 xz-utils pkg-config \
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

if [ "$MODE" != release ]; then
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
fi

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
        # Only what supermotion runs, and the licence: ffplay alone is 180 MB.
        tar_wildcards=""
        if tar --version 2>/dev/null | grep -q GNU; then tar_wildcards=--wildcards; fi
        # shellcheck disable=SC2086
        tar -xJf "$tmp/$archive" -C "$HERE/ffmpeg" --strip-components=1 $tar_wildcards '*/bin/ffmpeg' '*/bin/ffprobe' '*/LICENSE.txt'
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

mkdir -p "$(dirname "$BIN")"
if [ "$MODE" = release ]; then
# --- the ready-made program ---------------------------------------------------------------------
case "$(uname -s)-$(uname -m)" in
    Darwin-arm64 | Darwin-aarch64) TRIPLE=aarch64-apple-darwin ;;
    Darwin-x86_64) TRIPLE=x86_64-apple-darwin ;;
    Linux-x86_64 | Linux-amd64) TRIPLE=x86_64-unknown-linux-gnu ;;
    Linux-aarch64 | Linux-arm64) TRIPLE=aarch64-unknown-linux-gnu ;;
    *) fail "no ready-made supermotion for $(uname -s) $(uname -m); use --from-source" ;;
esac
archive="supermotion-$SUPERMOTION_RELEASE-$TRIPLE.tar.gz"
url="$SUPERMOTION_REPO/releases/download/$SUPERMOTION_RELEASE/$archive"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
log "downloading $url"
curl -fsSL --retry 3 -o "$tmp/$archive" "$url"
curl -fsSL --retry 3 -o "$tmp/$archive.sha256" "$url.sha256"
actual=$(sha256_of "$tmp/$archive")
[ "$actual" = "$(awk 'NR == 1 { print $1 }' "$tmp/$archive.sha256")" ] || fail "$archive does not match its published SHA-256"
eval "locked=\$RELEASE_SHA256_$(printf '%s' "$TRIPLE" | tr '-' '_')"
if [ "$actual" = "$locked" ]; then log "this is the build named in supermotion.lock (commit $SUPERMOTION_COMMIT)"
else log "WARNING: newer than the build in supermotion.lock; results may differ (SHA-256 $actual)"; fi
tar -xzf "$tmp/$archive" -C "$tmp" supermotion
cp "$tmp/supermotion" "$BIN"
chmod 755 "$BIN"
printf 'release %s\n' "$actual" >"$STAMP"
log "installed $("$BIN" --version) at $BIN"
else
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
if [ "$MODE" = next ]; then
    log "applying next.patch"
    git apply "$HERE/next.patch"
fi

log "building with: cargo build --release --locked -p supermotion (output in $TARGET)"
export CARGO_TARGET_DIR=$TARGET
"$CARGO" build --release --locked -p supermotion
[ -x "$TARGET/release/supermotion" ] || fail "no binary at $TARGET/release/supermotion"

mkdir -p "$(dirname "$BIN")"
cp "$TARGET/release/supermotion" "$BIN"
printf '%s %s\n' "$MODE" "$SUPERMOTION_COMMIT" >"$STAMP"
log "built $("$BIN" --version) at $BIN"
fi

# --- what this folder now holds ---------------------------------------------------------------
cd "$HERE"
for dir in .rustup .cargo build bin ffmpeg assets; do
    if [ -e "$dir" ]; then du -sh "$dir" 2>/dev/null | sed 's/^/setup: disk /'; fi
done
log "next: render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>"