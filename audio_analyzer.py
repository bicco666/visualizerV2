"""Audio analysis: overlapping FFT, band extraction, smoothing."""
from __future__ import annotations

import numpy as np
from scipy.signal import get_window
from typing import List, Tuple


class AudioAnalyzer:
    def __init__(
        self,
        sample_rate: int = 48_000,
        fft_size: int = 2048,
        attack: float = 0.6,
        decay: float = 0.25,
        sensitivity_bass: float = 1.0,
        sensitivity_mid: float = 1.0,
        sensitivity_treble: float = 1.0,
    ) -> None:
        self.sample_rate = sample_rate
        self.fft_size = fft_size
        self.hop_size = fft_size // 2
        self.attack = attack
        self.decay = decay
        self.sensitivity_bass = sensitivity_bass
        self.sensitivity_mid = sensitivity_mid
        self.sensitivity_treble = sensitivity_treble

        self.window = get_window("hann", fft_size, fftbins=True).astype(np.float32)
        self.pending: np.ndarray = np.zeros(0, dtype=np.float32)

        self.band_edges: List[Tuple[float, float]] = [
            (20, 60),
            (60, 120),
            (120, 250),
            (250, 500),
            (500, 2000),
            (2000, 4000),
            (4000, 8000),
            (8000, 16000),
        ]

        self.band_levels = np.zeros(len(self.band_edges), dtype=np.float32)
        self.rms = 0.0
        self._freqs = np.fft.rfftfreq(self.fft_size, d=1.0 / self.sample_rate)
        self._normalize_scale = 6.0  # mild gain before clipping to [0,1]

    def process_block(self, block: np.ndarray) -> None:
        if block is None or len(block) == 0:
            return
        block = np.asarray(block, dtype=np.float32)

        # Running RMS smoothing using same attack/decay logic.
        current_rms = float(np.sqrt(np.mean(block ** 2) + 1e-12))
        mix = self.attack if current_rms > self.rms else self.decay
        self.rms = (1.0 - mix) * self.rms + mix * current_rms

        # Buffer with 50% overlap processing.
        self.pending = np.concatenate([self.pending, block])
        while len(self.pending) >= self.fft_size:
            frame = self.pending[: self.fft_size]
            self.pending = self.pending[self.hop_size :]
            self._analyze_frame(frame)

    def _analyze_frame(self, frame: np.ndarray) -> None:
        windowed = frame * self.window
        spectrum = np.fft.rfft(windowed)
        magnitudes = np.abs(spectrum)

        for i, (low, high) in enumerate(self.band_edges):
            mask = (self._freqs >= low) & (self._freqs < high)
            if not np.any(mask):
                value = 0.0
            else:
                band_power = np.sqrt(np.mean(magnitudes[mask] ** 2) + 1e-12)
                value = np.log1p(band_power) * self._normalize_scale
            value = float(np.clip(value, 0.0, 1.0))
            prev = self.band_levels[i]
            mix = self.attack if value > prev else self.decay
            self.band_levels[i] = (1.0 - mix) * prev + mix * value

    def get_rms(self) -> float:
        return float(np.clip(self.rms * self._normalize_scale, 0.0, 1.0))

    def get_bands(self) -> List[float]:
        return [float(v) for v in np.clip(self.band_levels, 0.0, 1.0)]

    def get_bass(self) -> float:
        return float(np.clip(np.mean(self.band_levels[0:3]) * 1.2 * self.sensitivity_bass, 0.0, 1.0))

    def get_mid(self) -> float:
        return float(np.clip(np.mean(self.band_levels[3:5]) * 1.1 * self.sensitivity_mid, 0.0, 1.0))

    def get_treble(self) -> float:
        return float(np.clip(np.mean(self.band_levels[5:]) * 1.1 * self.sensitivity_treble, 0.0, 1.0))


__all__ = ["AudioAnalyzer"]
