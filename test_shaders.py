#!/usr/bin/env python3
"""Test shader compilation."""

from pathlib import Path
from shader import ShaderProgram

def test_shader(shader_name):
    base_dir = Path(__file__).parent
    vertex_path = base_dir / "shaders" / "base.vert"
    fragment_path = base_dir / "shaders" / f"{shader_name}.frag"

    try:
        program = ShaderProgram(vertex_path, fragment_path)
        print(f"[OK] {shader_name}.frag compiled successfully")
        return True
    except Exception as e:
        print(f"[ERROR] {shader_name}.frag failed: {e}")
        return False

if __name__ == "__main__":
    shaders = ["matrix", "neon_rain"]
    all_ok = True
    for shader in shaders:
        if not test_shader(shader):
            all_ok = False
    if all_ok:
        print("All shaders compiled without errors.")
    else:
        print("Some shaders failed to compile.")