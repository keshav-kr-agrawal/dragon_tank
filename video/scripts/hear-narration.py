"""Lets a speech recogniser (Whisper base.en through sherpa-onnx) write down what it hears, to catch words the voice says wrong.

    python scripts/hear-narration.py <folder with the whisper model>
"""
import json
import re
import sys
from pathlib import Path

import sherpa_onnx
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parents[1]
m = Path(sys.argv[1])
ear = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=str(m / "base.en-encoder.int8.onnx"), decoder=str(m / "base.en-decoder.int8.onnx"), tokens=str(m / "base.en-tokens.txt"), num_threads=2)
plain = lambda t: re.sub(r"[^a-z0-9 ]", "", t.lower().replace("-", " ")).split()  # noqa: E731
for line in json.loads((ROOT / "src/data/narration.json").read_text()):
    x, _ = sf.read(ROOT / "public/narration" / f"{line['id']}.wav", always_2d=True)
    stream = ear.create_stream()
    stream.accept_waveform(16000, resample_poly(x.mean(axis=1), 1, 3).astype("float32"))
    ear.decode_stream(stream)
    heard = stream.result.text.strip()
    print("same  " if plain(heard) == plain(line.get("show", line["text"])) else "differs", line["id"], "|", heard)
