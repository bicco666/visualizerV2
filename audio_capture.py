"""Audio capture utility using sounddevice.

- auto-detects monitor device containing the hint
- streams float32 mono audio at 48 kHz
- supplies blocks via a non-blocking queue for the analyzer
"""
from __future__ import annotations

import queue
from typing import Optional

import numpy as np

try:
    import sounddevice as sd
except Exception as exc:  # pragma: no cover - import guard
    sd = None
    _import_error = exc
else:
    _import_error = None


class AudioCapture:
    """Capture audio blocks from the system monitor device."""

    def __init__(
        self,
        sample_rate: int = 48_000,
        block_size: int = 2048,
        device_hint: str = "monitor",
        device_index_hint: Optional[int] = None,
    ) -> None:
        self.sample_rate = sample_rate
        self.block_size = block_size
        self.device_hint = device_hint.lower()
        self.device_index_hint = device_index_hint
        self.stream: Optional[sd.InputStream] = None if sd else None
        self._queue: "queue.Queue[np.ndarray]" = queue.Queue(maxsize=8)
        self.device_index: Optional[int] = None
        self.device_name: Optional[str] = None
        self.available = sd is not None
        self.channels = 1

    def _find_device(self) -> Optional[int]:
        if not sd:
            return None
        try:
            devices = sd.query_devices()
        except Exception:
            return None
        names = [str(dev.get("name", "")).lower() for dev in devices]

        # If user provided an explicit index and it has inputs, honor it first.
        if self.device_index_hint is not None:
            if 0 <= self.device_index_hint < len(devices):
                max_in = int(devices[self.device_index_hint].get("max_input_channels", 0))
                if max_in > 0:
                    print(f"[audio] Using explicit device index {self.device_index_hint}: {names[self.device_index_hint]}")
                    return self.device_index_hint
                else:
                    print(f"[audio] Explicit device index {self.device_index_hint} has no input channels (max_input_channels={max_in}).")
            else:
                print(f"[audio] Explicit device index {self.device_index_hint} is out of range (0..{len(devices)-1}).")

        # Build flexible search terms/tokens
        hint = self.device_hint
        base = hint.replace(".monitor", "").replace("monitor", "").strip()
        search_terms = [hint]
        if base and base not in search_terms:
            search_terms.append(base)
        if base:
            search_terms.append(f"monitor of {base}")
        if "monitor" not in hint:
            search_terms.append(f"{hint}.monitor")

        # First pass: simple substring matches
        matches = []
        for idx, name in enumerate(names):
            for term in search_terms:
                if term in name:
                    matches.append((name, idx))
                    break

        # Second pass: token-overlap score if no direct match
        if not matches:
            import re
            tokens = [t for t in re.split(r"[^a-z0-9]+", hint) if len(t) > 1]
            for idx, name in enumerate(names):
                score = sum(1 for t in tokens if t in name)
                max_in = int(devices[idx].get("max_input_channels", 0))
                if score and max_in > 0:
                    matches.append((score, name, idx))
            if matches:
                matches.sort(key=lambda x: (-x[0], ".monitor" not in x[1], x[1]))
                best = matches[0][2]
                print("[audio] Token-match device candidates:", [(m[1], m[2]) for m in matches])
                return best

        if matches:
            # Prefer entries containing ".monitor"
            matches.sort(key=lambda x: (".monitor" not in x[0], x[0]))
            best = matches[0][1]
            print("[audio] Matching devices:", matches)
            return best

        # Fallback: first device with input channels
        for idx, dev in enumerate(devices):
            max_in = int(dev.get("max_input_channels", 0))
            if max_in > 0:
                print(f"[audio] No match found; falling back to first input device [{idx}] {names[idx]} (in={max_in}).")
                return idx

        print("[audio] No device matched terms", search_terms)
        print("[audio] Available input devices (lowercase):")
        for i, n in enumerate(names):
            print(f"  [{i}] {n}")
        return None

    def start(self) -> bool:
        """Start capturing audio. Returns False if unavailable."""
        if not sd:
            print(f"[audio] sounddevice import failed: {_import_error}")
            self.available = False
            return False

        self.device_index = self._find_device()
        if self.device_index is None:
            print(f"[audio] No monitor device containing '{self.device_hint}' found. Running muted.")
            self.available = False
            return False

        try:
            info = sd.query_devices(self.device_index)
            self.device_name = info.get("name", str(self.device_index))
            max_in = int(info.get("max_input_channels", 0))
            if max_in <= 0:
                print(f"[audio] Device '{self.device_name}' reports no input channels (max_input_channels={max_in}).")
                print("[audio] Available input devices (lowercase):")
                for i, dev in enumerate(sd.query_devices()):
                    print(f"  [{i}] {dev.get('name','').lower()} (in={dev.get('max_input_channels')})")
                self.available = False
                return False

            # try the highest available (cap at 2 for efficiency) down to 1
            start_ch = min(2, max_in) if max_in > 1 else 1
            tried = []
            for ch in range(start_ch, 0, -1):
                tried.append(ch)
                try:
                    self.stream = sd.InputStream(
                        device=self.device_index,
                        channels=ch,
                        samplerate=self.sample_rate,
                        blocksize=self.block_size,
                        dtype="float32",
                        callback=self._callback,
                    )
                    self.stream.start()
                    self.channels = ch
                    self.available = True
                    print(
                        f"[audio] Capturing from '{self.device_name}' "
                        f"({self.sample_rate} Hz, block {self.block_size}, channels {ch})."
                    )
                    return True
                except Exception as exc_inner:
                    print(f"[audio] Failed with {ch} channel(s): {exc_inner}")
                    self.stream = None
            print(f"[audio] Unable to start stream with channels tried {tried}.")
            self.available = False
            return False
        except Exception as exc:
            print(f"[audio] Failed to start InputStream: {exc}")
            self.available = False
            return False

    def _callback(self, indata, frames, time, status):  # type: ignore[override]
        if status:
            print(f"[audio] stream status: {status}")
        if indata is None:
            return
        if indata.ndim == 1:
            block = np.copy(indata)
        else:
            # Downmix stereo to mono
            block = np.mean(indata[:, : self.channels], axis=1).astype(np.float32)
        try:
            self._queue.put_nowait(block)
        except queue.Full:
            # Drop oldest to keep latency low.
            try:
                _ = self._queue.get_nowait()
                self._queue.put_nowait(block)
            except queue.Empty:
                pass

    def get_block(self) -> Optional[np.ndarray]:
        try:
            return self._queue.get_nowait()
        except queue.Empty:
            return None

    def stop(self) -> None:
        if self.stream:
            try:
                self.stream.stop()
                self.stream.close()
            except Exception:
                pass
        self.stream = None


__all__ = ["AudioCapture"]
