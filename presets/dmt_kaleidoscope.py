"""Example Python preset hook (optional).

Implements the expected interface:
- update(analyzer, dt): per-frame CPU logic
- apply_uniforms(program): set extra uniforms if needed

This implementation keeps light state (bass pulse) to demonstrate hooks.
"""
from __future__ import annotations

import math
from OpenGL.GL import glGetUniformLocation, glUniform1f


class Preset:
    def __init__(self) -> None:
        self.bass_pulse = 0.0

    def update(self, analyzer, dt: float) -> None:
        target = analyzer.get_bass()
        # Light smoothing for an example extra parameter.
        self.bass_pulse = self.bass_pulse * 0.9 + target * 0.1

    def apply_uniforms(self, program: int) -> None:
        if not program:
            return
        loc = glGetUniformLocation(program, "u_bass_pulse")
        if loc != -1:
            glUniform1f(loc, self.bass_pulse)


__all__ = ["Preset"]
