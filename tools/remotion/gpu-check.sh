#!/usr/bin/env bash
# Writes the GL backend the tuned tracks of render.sh should use on this machine
# into node_modules/.remotion/gl-backend. On Linux with an NVIDIA GPU that is
# the documented check, `npx remotion gpu --gl=angle-egl`
# (https://www.remotion.dev/docs/cli/gpu): angle-egl if the GL renderer line
# names the GPU, null (software) if it shows SwiftShader or llvmpipe. The answer
# describes the machine, not the scene, so clean.sh keeps it.
set -euo pipefail
# The package to probe with: this folder, or the one given (demos.sh passes demos/package-remotion).
cd "${1:-$(dirname "$0")}"
file=node_modules/.remotion/gl-backend
if [[ -s "$file" ]]; then
  echo "GL backend: $(cat "$file") (checked earlier)"
  exit 0
fi
gl=null
if [[ "$(uname -s)" == Linux ]] && { command -v nvidia-smi >/dev/null 2>&1 || compgen -G '/dev/nvidia[0-9]*' >/dev/null; }; then
  probe=$(npx remotion gpu --gl=angle-egl 2>&1 || true)
  echo "$probe"
  if ! grep -q "GL renderer" <<<"$probe"; then
    echo "gpu-check: remotion gpu gave no answer in $PWD, so nothing is recorded" >&2
    exit 1
  fi
  if grep -qi "nvidia" <<<"$probe" && ! grep -qiE "swiftshader|llvmpipe" <<<"$probe"; then
    gl=angle-egl
  else
    echo "angle-egl does not reach the GPU here; the tuned tracks render in software (REMOTION_GL overrides)." >&2
  fi
fi
mkdir -p "$(dirname "$file")"
echo "$gl" > "$file"
echo "GL backend: $gl"