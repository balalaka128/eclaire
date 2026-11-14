#!/usr/bin/env bash
set -e
ECLAIRE_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ECLAIRE_WEBKIT="/home/claude/.cache/ms-playwright/webkit-2370/minibrowser-wpe"
export WEBKIT_EXEC_PATH="$ECLAIRE_WEBKIT/bin"
export WEBKIT_INJECTED_BUNDLE_PATH="$ECLAIRE_WEBKIT/lib"
export WEBKIT_INSPECTOR_RESOURCES_PATH="$ECLAIRE_WEBKIT/share"
export LD_LIBRARY_PATH="$ECLAIRE_ROOT/.browser-libs/usr/lib/aarch64-linux-gnu:$ECLAIRE_WEBKIT/lib:$ECLAIRE_WEBKIT/sys/lib"
export __EGL_VENDOR_LIBRARY_FILENAMES="$ECLAIRE_ROOT/.browser-libs/usr/share/glvnd/egl_vendor.d/50_mesa.json"
export LIBGL_ALWAYS_SOFTWARE=1
export WEBKIT_FORCE_COMPLEX_TEXT=1
exec "$ECLAIRE_WEBKIT/bin/MiniBrowser" "$@"
