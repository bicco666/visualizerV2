#!/bin/bash
set -e
cd "$(dirname "$0")/.."

python3 - <<'PY'
import importlib
modules = [
    "audio_capture",
    "audio_analyzer",
    "renderer",
    "shader",
    "preset_loader",
]
for m in modules:
    importlib.import_module(m)
    print(f"Imported {m}")
print("All imports OK")
PY

echo "AP-02 OK"
