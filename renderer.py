"""OpenGL renderer with GLFW window, preset switching, and overlay UI."""
from __future__ import annotations

import time
from pathlib import Path
from typing import List, Optional

import glfw
import numpy as np
from OpenGL.GL import (
    GL_ARRAY_BUFFER,
    GL_COLOR_BUFFER_BIT,
    GL_FALSE,
    GL_FLOAT,
    GL_NEAREST,
    GL_LINEAR,
    GL_RGB,
    GL_STATIC_DRAW,
    GL_TEXTURE_2D,
    GL_TEXTURE_MAG_FILTER,
    GL_TEXTURE1,
    GL_TEXTURE_MIN_FILTER,
    GL_TEXTURE0,
    GL_TRIANGLE_STRIP,
    GL_UNSIGNED_BYTE,
    glActiveTexture,
    glBindBuffer,
    glBindTexture,
    glBindVertexArray,
    glBufferData,
    glClear,
    glClearColor,
    glDeleteTextures,
    glDrawArrays,
    glEnableVertexAttribArray,
    glGenBuffers,
    glGenTextures,
    glGenVertexArrays,
    glGetUniformLocation,
    glTexImage2D,
    glTexParameteri,
    glUniform1f,
    glUniform1fv,
    glUniform1i,
    glUniform2f,
    glUseProgram,
    glVertexAttribPointer,
    glViewport,
)

from audio_analyzer import AudioAnalyzer
from preset_loader import PresetEntry
from shader import ShaderProgram


class Renderer:
    def __init__(
        self,
        analyzer: AudioAnalyzer,
        vertex_path: Path,
        presets: List[PresetEntry],
        start_index: int = 0,
        fullscreen: bool = False,
        vsync: bool = True,
    ) -> None:
        if not presets:
            raise RuntimeError("No presets available; cannot start renderer")

        self.analyzer = analyzer
        self.vertex_path = vertex_path
        self.presets = presets
        self.current_index = max(0, min(start_index, len(presets) - 1))
        self.width = 1920
        self.height = 1080
        self.fullscreen = fullscreen
        self.vsync = vsync
        self.status_lines: List[str] = []

        if not glfw.init():
            raise RuntimeError("Failed to initialize GLFW")

        glfw.window_hint(glfw.CONTEXT_VERSION_MAJOR, 3)
        glfw.window_hint(glfw.CONTEXT_VERSION_MINOR, 3)
        glfw.window_hint(glfw.OPENGL_PROFILE, glfw.OPENGL_CORE_PROFILE)

        monitor = glfw.get_primary_monitor() if fullscreen else None
        self.window = glfw.create_window(self.width, self.height, "Visualz", monitor, None)
        if not self.window:
            glfw.terminate()
            raise RuntimeError("Failed to create GLFW window")

        glfw.make_context_current(self.window)
        glfw.set_key_callback(self.window, self._key_callback)
        glfw.swap_interval(1 if vsync else 0)

        mode = glfw.get_video_mode(monitor) if monitor else None
        if mode:
            self.width, self.height = mode.size.width, mode.size.height
        glViewport(0, 0, self.width, self.height)
        glClearColor(0.0, 0.0, 0.0, 1.0)

        self._init_quad()

        self.text_frag_path = vertex_path.parent / "text.frag"
        self.shader = ShaderProgram(vertex_path, self.presets[self.current_index].shader_path)
        self.text_shader = ShaderProgram(vertex_path, self.text_frag_path)
        self.textures = self._load_background_textures()

        self.start_time = time.time()
        self.last_frame_time = self.start_time

        self.font = self._build_font()
        self.text_texture: Optional[int] = None
        self.text_texture_text = ""
        self.text_vao: Optional[int] = None
        self.text_vbo: Optional[int] = None

    def _load_background_textures(self) -> dict:
        textures = {}
        try:
            from PIL import Image
        except Exception:
            return textures
        for preset in self.presets:
            if preset.background_tex:
                path = preset.background_tex
                try:
                    img = Image.open(path).convert("RGB")
                    img_data = img.transpose(Image.FLIP_TOP_BOTTOM).tobytes()
                    tex = glGenTextures(1)
                    glBindTexture(GL_TEXTURE_2D, tex)
                    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
                    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR)
                    glTexImage2D(
                        GL_TEXTURE_2D,
                        0,
                        GL_RGB,
                        img.width,
                        img.height,
                        0,
                        GL_RGB,
                        GL_UNSIGNED_BYTE,
                        img_data,
                    )
                    aspect = img.width / float(img.height)
                    textures[preset.name] = (tex, aspect)
                except Exception:
                    continue
        return textures

    def _init_quad(self) -> None:
        vertices = np.array(
            [
                -1.0,
                -1.0,
                0.0,
                0.0,
                1.0,
                -1.0,
                1.0,
                0.0,
                -1.0,
                1.0,
                0.0,
                1.0,
                1.0,
                1.0,
                1.0,
                1.0,
            ],
            dtype=np.float32,
        )
        self.vao = glGenVertexArrays(1)
        self.vbo = glGenBuffers(1)
        glBindVertexArray(self.vao)
        glBindBuffer(GL_ARRAY_BUFFER, self.vbo)
        glBufferData(GL_ARRAY_BUFFER, vertices, GL_STATIC_DRAW)
        glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 16, None)
        glEnableVertexAttribArray(0)
        glVertexAttribPointer(1, 2, GL_FLOAT, GL_FALSE, 16, 8)
        glEnableVertexAttribArray(1)

    def _build_font(self):
        return {
            " ": [0, 0, 0, 0, 0, 0, 0, 0],
            "A": [14, 17, 17, 31, 17, 17, 17, 0],
            "B": [30, 17, 17, 30, 17, 17, 30, 0],
            "C": [14, 17, 16, 16, 16, 17, 14, 0],
            "D": [28, 18, 17, 17, 17, 18, 28, 0],
            "E": [31, 16, 16, 30, 16, 16, 31, 0],
            "F": [31, 16, 16, 30, 16, 16, 16, 0],
            "G": [14, 17, 16, 23, 17, 17, 14, 0],
            "H": [17, 17, 17, 31, 17, 17, 17, 0],
            "I": [14, 4, 4, 4, 4, 4, 14, 0],
            "J": [7, 2, 2, 2, 2, 18, 12, 0],
            "K": [17, 18, 20, 24, 20, 18, 17, 0],
            "L": [16, 16, 16, 16, 16, 16, 31, 0],
            "M": [17, 27, 21, 21, 17, 17, 17, 0],
            "N": [17, 25, 21, 19, 17, 17, 17, 0],
            "O": [14, 17, 17, 17, 17, 17, 14, 0],
            "P": [30, 17, 17, 30, 16, 16, 16, 0],
            "Q": [14, 17, 17, 17, 21, 18, 13, 0],
            "R": [30, 17, 17, 30, 20, 18, 17, 0],
            "S": [15, 16, 16, 14, 1, 1, 30, 0],
            "T": [31, 4, 4, 4, 4, 4, 4, 0],
            "U": [17, 17, 17, 17, 17, 17, 14, 0],
            "V": [17, 17, 17, 17, 17, 10, 4, 0],
            "W": [17, 17, 17, 21, 21, 27, 17, 0],
            "X": [17, 10, 4, 4, 4, 10, 17, 0],
            "Y": [17, 10, 4, 4, 4, 4, 4, 0],
            "Z": [31, 1, 2, 4, 8, 16, 31, 0],
            "0": [14, 17, 19, 21, 25, 17, 14, 0],
            "1": [4, 12, 4, 4, 4, 4, 14, 0],
            "2": [14, 17, 1, 2, 4, 8, 31, 0],
            "3": [14, 17, 1, 6, 1, 17, 14, 0],
            "4": [2, 6, 10, 18, 31, 2, 2, 0],
            "5": [31, 16, 30, 1, 1, 17, 14, 0],
            "6": [6, 8, 16, 30, 17, 17, 14, 0],
            "7": [31, 1, 2, 4, 8, 8, 8, 0],
            "8": [14, 17, 17, 14, 17, 17, 14, 0],
            "9": [14, 17, 17, 15, 1, 2, 12, 0],
            ":": [0, 4, 0, 0, 0, 4, 0, 0],
            "-": [0, 0, 0, 14, 0, 0, 0, 0],
        }

    def set_status(self, lines: List[str]) -> None:
        self.status_lines = lines

    def _key_callback(self, window, key, scancode, action, mods):
        if action != glfw.PRESS:
            return
        if key == glfw.KEY_F11:
            self._toggle_fullscreen()
        elif key == glfw.KEY_V:
            self._cycle_preset()
        elif key == glfw.KEY_ESCAPE:
            glfw.set_window_should_close(self.window, True)
        elif glfw.KEY_1 <= key <= glfw.KEY_9:
            preset_num = key - glfw.KEY_1
            if preset_num < len(self.presets):
                self._switch_preset(preset_num)

    def _toggle_fullscreen(self):
        self.fullscreen = not self.fullscreen
        monitor = glfw.get_primary_monitor() if self.fullscreen else None
        mode = glfw.get_video_mode(monitor) if monitor else None
        width = mode.size.width if mode else self.width
        height = mode.size.height if mode else self.height
        glfw.set_window_monitor(
            self.window,
            monitor,
            0,
            0,
            width,
            height,
            mode.refresh_rate if mode else 60,
        )
        self.width = width
        self.height = height
        glViewport(0, 0, width, height)

    def _cycle_preset(self):
        next_index = (self.current_index + 1) % len(self.presets)
        self._switch_preset(next_index)

    def _switch_preset(self, preset_index: int):
        preset = self.presets[preset_index]
        try:
            self.shader.set_fragment(preset.shader_path)
            self.current_index = preset_index
            if preset.python_instance and hasattr(preset.python_instance, "on_switch"):
                try:
                    preset.python_instance.on_switch()  # type: ignore[attr-defined]
                except Exception:
                    pass
            print(f"Switched to preset {preset_index + 1}: {preset.display_name}")
        except Exception as exc:
            print(f"Preset switch failed: {exc}")

    def _create_text_texture(self, text: str):
        height = 8
        char_width = 6  # 5 pixels + 1 spacing
        width = len(text) * char_width
        pixels = np.zeros((height, width, 3), dtype=np.uint8)
        for i, char in enumerate(text.upper()):
            bitmap = self.font.get(char)
            if not bitmap:
                continue
            for y in range(8):
                bits = bitmap[y]
                for x in range(5):
                    if bits & (1 << (4 - x)):
                        pixels[y, i * char_width + x] = [255, 255, 255]
        if self.text_texture is not None:
            glDeleteTextures(1, [self.text_texture])
        self.text_texture = glGenTextures(1)
        glBindTexture(GL_TEXTURE_2D, self.text_texture)
        glTexImage2D(
            GL_TEXTURE_2D,
            0,
            GL_RGB,
            width,
            height,
            0,
            GL_RGB,
            GL_UNSIGNED_BYTE,
            pixels,
        )
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST)

    def _render_text(self, text: str, x: float, y: float, scale: float = 1.0):
        if self.text_texture_text != text:
            self._create_text_texture(text)
            self.text_texture_text = text

        char_w = 0.018 * scale
        char_h = 0.04 * scale
        width = len(text) * char_w
        height = char_h

        vertices = np.array(
            [
                x,
                y,
                0.0,
                0.0,
                x + width,
                y,
                1.0,
                0.0,
                x,
                y - height,
                0.0,
                1.0,
                x + width,
                y - height,
                1.0,
                1.0,
            ],
            dtype=np.float32,
        )

        if self.text_vao is None:
            self.text_vao = glGenVertexArrays(1)
            self.text_vbo = glGenBuffers(1)
        glBindVertexArray(self.text_vao)
        glBindBuffer(GL_ARRAY_BUFFER, self.text_vbo)
        glBufferData(GL_ARRAY_BUFFER, vertices, GL_STATIC_DRAW)
        glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 16, None)
        glEnableVertexAttribArray(0)
        glVertexAttribPointer(1, 2, GL_FLOAT, GL_FALSE, 16, 8)
        glEnableVertexAttribArray(1)

        self.text_shader.reload_if_changed()
        self.text_shader.use()
        program = self.text_shader.get_program()
        if program:
            loc = glGetUniformLocation(program, "u_texture")
            glUniform1i(loc, 0)
        glActiveTexture(GL_TEXTURE0)
        glBindTexture(GL_TEXTURE_2D, self.text_texture)
        glBindVertexArray(self.text_vao)
        glDrawArrays(GL_TRIANGLE_STRIP, 0, 4)

    def _render_overlay(self):
        preset = self.presets[self.current_index]
        if preset.name == "snow_forest":
            return
        lines = [
            f"Preset {self.current_index + 1}/{len(self.presets)}: {preset.display_name}",
            "Keys: 1-9 select, V next, F11 fullscreen, ESC quit",
        ]
        lines.extend(self.status_lines)

        y = 0.9
        for line in lines:
            self._render_text(line, -0.95, y, scale=1.0)
            y -= 0.08

    def render(self, dt: float) -> None:
        glClear(GL_COLOR_BUFFER_BIT)

        self.shader.reload_if_changed()
        self.shader.use()
        program = self.shader.get_program()
        preset = self.presets[self.current_index]

        if preset.python_instance and hasattr(preset.python_instance, "update"):
            try:
                preset.python_instance.update(self.analyzer, dt)  # type: ignore[attr-defined]
            except Exception:
                pass

        if program:
            u_time = glGetUniformLocation(program, "u_time")
            u_resolution = glGetUniformLocation(program, "u_resolution")
            u_rms = glGetUniformLocation(program, "u_rms")
            u_bass = glGetUniformLocation(program, "u_bass")
            u_mid = glGetUniformLocation(program, "u_mid")
            u_treble = glGetUniformLocation(program, "u_treble")
            u_bands = glGetUniformLocation(program, "u_bands")
            u_bg = glGetUniformLocation(program, "u_bgTex")
            u_bg_aspect = glGetUniformLocation(program, "u_bgAspect")

            current_time = time.time() - self.start_time
            # Calm down all presets except the first by slowing time
            time_scale = 1.0 if self.current_index == 0 else 0.3
            glUniform1f(u_time, current_time * time_scale)
            glUniform2f(u_resolution, float(self.width), float(self.height))
            bass = self.analyzer.get_bass()
            mid = self.analyzer.get_mid()
            treble = self.analyzer.get_treble()
            # Softening response for presets beyond the first
            if self.current_index != 0:
                mid *= 0.5
                treble *= 0.5
            glUniform1f(u_rms, self.analyzer.get_rms())
            glUniform1f(u_bass, bass)
            glUniform1f(u_mid, mid)
            glUniform1f(u_treble, treble)
            bands = np.array(self.analyzer.get_bands(), dtype=np.float32)
            glUniform1fv(u_bands, 8, bands)
            # Bind background texture if available for this preset
            preset = self.presets[self.current_index]
            if u_bg != -1 and preset.name in self.textures:
                glActiveTexture(GL_TEXTURE1)
                tex, aspect = self.textures[preset.name]
                glBindTexture(GL_TEXTURE_2D, tex)
                glUniform1i(u_bg, 1)
                if u_bg_aspect != -1:
                    glUniform1f(u_bg_aspect, float(aspect))

            if preset.python_instance and hasattr(preset.python_instance, "apply_uniforms"):
                try:
                    preset.python_instance.apply_uniforms(program)  # type: ignore[attr-defined]
                except Exception:
                    pass

        glBindVertexArray(self.vao)
        glDrawArrays(GL_TRIANGLE_STRIP, 0, 4)

        self._render_overlay()

        glfw.swap_buffers(self.window)
        glfw.poll_events()

    def should_close(self) -> bool:
        return glfw.window_should_close(self.window)

    def terminate(self) -> None:
        glfw.terminate()


__all__ = ["Renderer"]
