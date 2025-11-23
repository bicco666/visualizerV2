#!/bin/bash
set -e
cd "$(dirname "$0")/.."

python3 - <<'PY'
try:
    import sounddevice as sd
    devices = sd.query_devices()
    monitors = [d for d in devices if 'monitor' in d.get('name','').lower() or 'pulse' in d.get('name','').lower()]
    print(f"Found {len(devices)} devices; {len(monitors)} look like monitor sources")
    for d in monitors:
        print("-", d.get('name'))
except Exception as exc:
    print(f"sounddevice not available: {exc}")
PY

echo "AP-04 audio device listing done"
