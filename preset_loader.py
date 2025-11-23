"""Preset registry loader: JSON source of truth with optional Python hook."""
from __future__ import annotations

import importlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple


@dataclass
class PresetEntry:
    name: str
    display_name: str
    shader_path: Path
    description: str
    python_class_path: Optional[str] = None
    python_instance: Optional[object] = None
    background_tex: Optional[Path] = None


def _import_python_class(path: str) -> object:
    if ":" not in path:
        raise ValueError("python_class must be 'module:Class'")
    module_name, class_name = path.split(":", 1)
    module = importlib.import_module(module_name)
    return getattr(module, class_name)


def load_presets(base_dir: Path) -> Tuple[List[PresetEntry], List[str]]:
    """Load presets from presets.json and optionally instantiate Python hooks.

    Returns a tuple (presets, warnings).
    """
    json_path = base_dir / "presets.json"
    if not json_path.exists():
        return [], [f"presets.json not found at {json_path}"]

    warnings: List[str] = []
    with json_path.open("r", encoding="utf-8") as f:
        try:
            data = json.load(f)
        except Exception as exc:
            return [], [f"Failed to read presets.json: {exc}"]

    items = data.get("presets", []) if isinstance(data, dict) else []
    presets: List[PresetEntry] = []

    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            warnings.append(f"Preset #{idx} is not an object; skipped")
            continue
        missing = [k for k in ("name", "display_name", "shader_file") if k not in item]
        if missing:
            warnings.append(f"Preset #{idx} missing keys {missing}; skipped")
            continue

        shader_path = base_dir / item["shader_file"]
        if not shader_path.exists():
            warnings.append(f"Shader file missing for preset '{item['name']}': {shader_path}")
            continue

        description = item.get("description", "")
        python_class_path = item.get("python_class")
        python_instance: Optional[object] = None
        if python_class_path:
            try:
                cls = _import_python_class(python_class_path)
                python_instance = cls()
            except Exception as exc:
                warnings.append(f"Failed to import python_class '{python_class_path}' for preset '{item['name']}': {exc}")

        background_tex = None
        if item.get("background_tex"):
            background_tex = base_dir / item["background_tex"]
            if not background_tex.exists():
                warnings.append(f"Background texture missing for preset '{item['name']}': {background_tex}")
                background_tex = None

        presets.append(
            PresetEntry(
                name=item["name"],
                display_name=item["display_name"],
                shader_path=shader_path,
                description=description,
                python_class_path=python_class_path,
                python_instance=python_instance,
                background_tex=background_tex,
            )
        )

    return presets, warnings


__all__ = ["PresetEntry", "load_presets"]
