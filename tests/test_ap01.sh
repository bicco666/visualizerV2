#!/bin/bash
set -e
cd "$(dirname "$0")/.."

# Basic structure and presets validation
python3 - <<'PY'
import json
from pathlib import Path

base = Path.cwd()
required = [
    "main.py",
    "audio_capture.py",
    "audio_analyzer.py",
    "renderer.py",
    "shader.py",
    "preset_loader.py",
    "config.json",
    "requirements.txt",
    "shaders/base.vert",
    "shaders/dmt_kaleidoscope.frag",
    "presets.json",
]
missing = [p for p in required if not (base / p).exists()]
if missing:
    raise SystemExit(f"Missing files: {missing}")

with (base / "presets.json").open("r", encoding="utf-8") as f:
    data = json.load(f)

presets = data.get("presets", [])
print(f"Found {len(presets)} presets")
for p in presets:
    name = p.get("name")
    shader = base / p.get("shader_file", "")
    if not shader.exists():
        raise SystemExit(f"Preset '{name}' shader missing: {shader}")
print("Preset JSON looks OK")
PY

echo "AP-01 OK"
