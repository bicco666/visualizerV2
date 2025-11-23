"""Shader compilation and hot-reload utilities."""
from __future__ import annotations

from pathlib import Path
from typing import Dict, Optional

from OpenGL.GL import (
    GL_COMPILE_STATUS,
    GL_FALSE,
    GL_FRAGMENT_SHADER,
    GL_LINK_STATUS,
    GL_VERTEX_SHADER,
    glAttachShader,
    glCompileShader,
    glCreateProgram,
    glCreateShader,
    glDeleteProgram,
    glDeleteShader,
    glGetProgramInfoLog,
    glGetProgramiv,
    glGetShaderInfoLog,
    glGetShaderiv,
    glLinkProgram,
    glShaderSource,
    glUseProgram,
)


class ShaderProgram:
    def __init__(self, vertex_path: Path, fragment_path: Path) -> None:
        self.vertex_path = Path(vertex_path)
        self.fragment_path = Path(fragment_path)
        self.current_fragment = self.fragment_path
        self.program: Optional[int] = None
        self._mtimes: Dict[Path, float] = {}
        self.reload()

    def _compile_shader(self, path: Path, shader_type) -> int:
        with path.open("r", encoding="utf-8") as f:
            source = f.read()
        shader = glCreateShader(shader_type)
        glShaderSource(shader, source)
        glCompileShader(shader)
        status = glGetShaderiv(shader, GL_COMPILE_STATUS)
        if status == GL_FALSE:
            info = glGetShaderInfoLog(shader)
            if isinstance(info, bytes):
                info = info.decode("utf-8")
            glDeleteShader(shader)
            raise RuntimeError(f"Compile error in {path}:\n{info}")
        return shader

    def reload(self) -> None:
        vertex_m = self.vertex_path.stat().st_mtime
        frag_m = self.fragment_path.stat().st_mtime
        vert = None
        frag = None
        try:
            vert = self._compile_shader(self.vertex_path, GL_VERTEX_SHADER)
            frag = self._compile_shader(self.fragment_path, GL_FRAGMENT_SHADER)
            program = glCreateProgram()
            glAttachShader(program, vert)
            glAttachShader(program, frag)
            glLinkProgram(program)
            status = glGetProgramiv(program, GL_LINK_STATUS)
            if status == GL_FALSE:
                info = glGetProgramInfoLog(program)
                if isinstance(info, bytes):
                    info = info.decode("utf-8")
                glDeleteProgram(program)
                raise RuntimeError(f"Link error:\n{info}")
            if self.program:
                glDeleteProgram(self.program)
            self.program = program
            self._mtimes = {self.vertex_path: vertex_m, self.fragment_path: frag_m}
            print(f"[shader] Loaded {self.vertex_path.name} + {self.fragment_path.name}")
        finally:
            # Safe cleanup of temporary shader objects.
            if vert is not None:
                try:
                    glDeleteShader(vert)
                except Exception:
                    pass
            if frag is not None:
                try:
                    glDeleteShader(frag)
                except Exception:
                    pass

    def reload_if_changed(self) -> None:
        try:
            vertex_m = self.vertex_path.stat().st_mtime
            frag_m = self.fragment_path.stat().st_mtime
        except FileNotFoundError:
            return
        if (
            self._mtimes.get(self.vertex_path, 0) != vertex_m
            or self._mtimes.get(self.fragment_path, 0) != frag_m
        ):
            try:
                self.reload()
            except Exception as exc:
                print(f"[shader] Hot-reload failed: {exc}")

    def use(self) -> None:
        if self.program:
            glUseProgram(self.program)

    def set_fragment(self, fragment_path: Path) -> None:
        if fragment_path == self.fragment_path:
            return
        self.fragment_path = Path(fragment_path)
        self.current_fragment = self.fragment_path
        try:
            self.reload()
        except Exception as exc:
            print(f"[shader] Failed to load {fragment_path}: {exc}")

    def get_program(self) -> Optional[int]:
        return self.program


__all__ = ["ShaderProgram"]
