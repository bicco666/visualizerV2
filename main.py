#!/usr/bin/env python3
"""Main entry point for the audio visualizer."""

import json
import time
from pathlib import Path

from audio_capture import AudioCapture
from audio_analyzer import AudioAnalyzer
from preset_loader import load_presets
from renderer import Renderer


def main():
    base_dir = Path(__file__).parent
    config_path = base_dir / "config.json"
    config = {
        "audio_device_contains": "monitor",
        "sensitivity_bass": 1.0,
        "sensitivity_mid": 1.0,
        "sensitivity_treble": 1.0,
        "default_preset": "dmt_kaleidoscope",
        "fullscreen": False,
        "vsync": True,
    }
    if config_path.exists():
        with config_path.open("r", encoding="utf-8") as f:
            config.update(json.load(f))

    presets, preset_warnings = load_presets(base_dir)
    if not presets:
        print("No presets available. Ensure presets.json and shader files exist.")
        return

    default_name = config.get("default_preset", presets[0].name)
    start_index = next((i for i, p in enumerate(presets) if p.name == default_name), 0)

    capture = AudioCapture(
        device_hint=config.get("audio_device_contains", "monitor"),
        device_index_hint=config.get("audio_device_index"),
    )
    analyzer = AudioAnalyzer(
        sample_rate=48_000,
        fft_size=2048,
        sensitivity_bass=config.get("sensitivity_bass", 1.0),
        sensitivity_mid=config.get("sensitivity_mid", 1.0),
        sensitivity_treble=config.get("sensitivity_treble", 1.0),
    )

    capture_ok = capture.start()
    status_lines = []
    if not capture_ok:
        status_lines.append("Audio: no monitor device; running silent")
    if preset_warnings:
        status_lines.extend(preset_warnings[:3])  # avoid spam

    vertex_path = base_dir / "shaders" / "base.vert"

    renderer = Renderer(
        analyzer=analyzer,
        vertex_path=vertex_path,
        presets=presets,
        start_index=start_index,
        fullscreen=config.get("fullscreen", False),
        vsync=config.get("vsync", True),
    )
    renderer.set_status(status_lines)

    print("Visualizer running. Keys: 1-9 presets, V next, F11 fullscreen, ESC quit.")

    prev_time = time.time()
    try:
        while not renderer.should_close():
            now = time.time()
            dt = now - prev_time
            prev_time = now

            block = capture.get_block()
            if block is not None:
                analyzer.process_block(block)

            renderer.render(dt)
            time.sleep(0.001)
    except KeyboardInterrupt:
        print("Interrupted by user.")
    finally:
        capture.stop()
        renderer.terminate()


if __name__ == "__main__":
    main()
