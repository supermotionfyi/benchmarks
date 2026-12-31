#!/usr/bin/env bash
# Some cloud images (Google Colab among them) ship NVIDIA's libraries without the two JSON files that
# register them with EGL and Vulkan, so programs fall back to software. This writes the files NVIDIA's
# own installer would, for every tool alike. It does nothing without an NVIDIA GPU or if they exist.
set -euo pipefail
command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1 || { echo "gpu-driver: no NVIDIA GPU, nothing to do"; exit 0; }
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO="sudo"

find_lib() {
  local dir
  for dir in /usr/lib/x86_64-linux-gnu /usr/lib/aarch64-linux-gnu /usr/lib64-nvidia /usr/lib64; do
    [ -e "$dir/$1" ] && { echo "$dir/$1"; return 0; }
  done
  return 1
}

if ! ls /usr/share/glvnd/egl_vendor.d/*nvidia*.json /etc/glvnd/egl_vendor.d/*nvidia*.json >/dev/null 2>&1; then
  if lib=$(find_lib libEGL_nvidia.so.0); then
    $SUDO mkdir -p /usr/share/glvnd/egl_vendor.d
    printf '{"file_format_version":"1.0.0","ICD":{"library_path":"%s"}}\n' "$lib" | $SUDO tee /usr/share/glvnd/egl_vendor.d/10_nvidia.json >/dev/null
    echo "gpu-driver: registered EGL ($lib)"
  else echo "gpu-driver: libEGL_nvidia.so.0 not found" >&2; fi
fi
if ! ls /usr/share/vulkan/icd.d/nvidia*.json /etc/vulkan/icd.d/nvidia*.json >/dev/null 2>&1; then
  lib=$(find_lib libGLX_nvidia.so.0 || find_lib libEGL_nvidia.so.0 || true)
  if [ -n "$lib" ]; then
    $SUDO mkdir -p /usr/share/vulkan/icd.d
    printf '{"file_format_version":"1.0.1","ICD":{"library_path":"%s","api_version":"1.4.312"}}\n' "$lib" | $SUDO tee /usr/share/vulkan/icd.d/nvidia_icd.json >/dev/null
    echo "gpu-driver: registered Vulkan ($lib)"
  else echo "gpu-driver: no NVIDIA Vulkan library found" >&2; fi
fi
echo "gpu-driver: done"
