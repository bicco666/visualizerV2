#!/bin/bash
set -e
cd "$(dirname "$0")/.."

python3 - <<'PY'
import numpy as np
from audio_analyzer import AudioAnalyzer

sr = 48000
block = 2048

t = np.linspace(0, 1.0, sr, endpoint=False)
audio = 0.6 * np.sin(2*np.pi*80*t) + 0.4 * np.sin(2*np.pi*1200*t) + 0.2 * np.sin(2*np.pi*8000*t)

analyzer = AudioAnalyzer(sample_rate=sr, fft_size=2048, sensitivity_bass=1.5, sensitivity_mid=1.2, sensitivity_treble=1.1)
for i in range(0, len(audio), block):
    analyzer.process_block(audio[i:i+block])

print("RMS", analyzer.get_rms())
print("Bands", [round(b,3) for b in analyzer.get_bands()])
print("Bass/Mid/Treble", analyzer.get_bass(), analyzer.get_mid(), analyzer.get_treble())
assert 0 <= analyzer.get_bass() <= 1
assert 0 <= analyzer.get_mid() <= 1
assert 0 <= analyzer.get_treble() <= 1
print("AP-03 analyzer OK")
PY

