#!/bin/bash
set -e
cd "$(dirname "$0")/.."

python3 - <<'PY'
import numpy as np
from audio_analyzer import AudioAnalyzer

sr = 48000
fft = 2048
an = AudioAnalyzer(sample_rate=sr, fft_size=fft, sensitivity_bass=1.8, sensitivity_mid=1.3, sensitivity_treble=1.5)

# Helper to process a tone for 0.5s
def measure_tone(freq):
    t = np.linspace(0, 0.5, int(sr*0.5), endpoint=False)
    sig = 0.8 * np.sin(2*np.pi*freq*t).astype(np.float32)
    for i in range(0, len(sig), fft//2):
        an.process_block(sig[i:i+fft//2])
    return an.get_bass(), an.get_mid(), an.get_treble(), an.get_bands()

bass_vals = measure_tone(80.0)
treble_vals = measure_tone(8000.0)
mid_vals = measure_tone(1000.0)

print("Bass tone -> bass/mid/treble:", bass_vals[:3])
print("Mid tone  -> bass/mid/treble:", mid_vals[:3])
print("High tone -> bass/mid/treble:", treble_vals[:3])

bass_bass = bass_vals[0]
bass_mid = bass_vals[1]
bass_tr = bass_vals[2]
mid_mid = mid_vals[1]
high_tr = treble_vals[2]

assert bass_bass > bass_mid and bass_bass > bass_tr, "Bass tone did not dominate bass band"
assert mid_mid > bass_mid * 0.8, "Mid tone did not register in mid band"
assert high_tr > bass_tr and high_tr > mid_mid, "High tone did not dominate treble band"
print("Audio analyzer responds correctly to synthetic tones.")
PY

echo "AP-05 audio response OK"
