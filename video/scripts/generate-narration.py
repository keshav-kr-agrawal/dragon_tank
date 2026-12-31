"""Speaks every line of src/data/narration.json with Kokoro (Apache 2.0) on this computer, one file per line.

    python scripts/generate-narration.py <folder with kokoro.onnx and voices/*.bin> [line ids...]

The model is onnx-community/Kokoro-82M-v1.0-ONNX on Hugging Face. Writes public/narration/*.wav and
src/data/voice-lengths.json. No voice is a copy of a real person.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parents[1]
MODELS = Path(sys.argv[1])
ONLY = set(sys.argv[2:])
OUT = ROOT / "public" / "narration"
LENGTHS = ROOT / "src" / "data" / "voice-lengths.json"
# Kokoro's two best graded American voices make a warm, clear narrator. The Dragon is a blend of two deep ones.
VOICES = {"narrator": {"af_heart": 0.7, "af_bella": 0.3}, "dragon": {"am_fenrir": 0.55, "am_onyx": 0.45}}
SPEED = {"narrator": 0.96, "dragon": 0.9}
CLEAN = {
    "narrator": "highpass=f=75,equalizer=f=220:t=q:w=1:g=-1.5,equalizer=f=3400:t=q:w=1.2:g=2,acompressor=threshold=-22dB:ratio=2.6:attack=8:release=120:makeup=2",
    "dragon": "rubberband=pitch=0.9,highpass=f=55,equalizer=f=130:t=q:w=1:g=3,equalizer=f=2800:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=6:release=120:makeup=2,aecho=0.9:0.7:23|47|71:0.16|0.11|0.07",
}

npz = MODELS / "voices.npz"
np.savez(npz, **{p.stem: np.fromfile(p, np.float32).reshape(-1, 1, 256) for p in (MODELS / "voices").glob("*.bin")})
kokoro = Kokoro(str(MODELS / "kokoro.onnx"), str(npz))
OUT.mkdir(parents=True, exist_ok=True)
lengths = json.loads(LENGTHS.read_text()) if LENGTHS.exists() else {}
for line in json.loads((ROOT / "src" / "data" / "narration.json").read_text()):
    if ONLY and line["id"] not in ONLY:
        continue
    who = line["voice"]
    style = sum(kokoro.get_voice_style(v) * w for v, w in VOICES[who].items())
    audio, rate = kokoro.create(line["text"], voice=style, speed=line.get("speed", SPEED[who]), lang="en-us", trim=True)
    loud = np.abs(audio) > 0.012
    audio = audio[max(0, np.argmax(loud) - int(rate * 0.02)): len(audio) - np.argmax(loud[::-1]) + int(rate * 0.09)]
    raw = OUT / f"{line['id']}.raw.wav"
    sf.write(raw, audio, rate)
    final = OUT / f"{line['id']}.wav"
    tail = ",apad=pad_dur=0.25" if who == "dragon" else ""
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", f"{CLEAN[who]}{tail},aresample=48000:resampler=soxr", "-ac", "1", final], check=True)
    raw.unlink()
    # The same loudness for every line, measured on the spoken part
    x, _ = sf.read(final)
    x = x * (10 ** (-20 / 20) / np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2)))
    x *= min(1, 0.89 / np.abs(x).max())
    sf.write(final, x, 48000, subtype="PCM_16")
    lengths[line["id"]] = round(len(x) / 48000, 3)
    print(line["id"], lengths[line["id"]])
LENGTHS.write_text(json.dumps(lengths, indent=1))
