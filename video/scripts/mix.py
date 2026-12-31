"""Puts voice, score and effects together: the score steps back under speech, and the whole film lands on -14 LUFS.

    python scripts/mix.py          writes public/audio/film.wav (48 kHz, 24 bit)
"""
import json
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
levels = json.loads((ROOT / "src/data/mix.json").read_text())
manifest = json.loads((ROOT / "src/data/narration-manifest.json").read_text())
SR = 48000
N = round(manifest["frames"] / manifest["fps"] * SR)
db = lambda x: 10 ** (x / 20)  # noqa: E731


def read(path):
    x, sr = sf.read(PUBLIC / path, always_2d=True)
    assert sr == SR, path
    x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x
    return np.pad(x, ((0, max(0, N - len(x))), (0, 0)))[:N]


meter = pyloudnorm.Meter(SR)
voice, speaking = np.zeros((N, 2)), np.zeros(N)
for line in manifest["lines"]:
    x, sr = sf.read(PUBLIC / line["file"], always_2d=True)
    x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x
    # Every line is equally loud. Lines too short to measure are measured three times in a row.
    loud = meter.integrated_loudness(np.tile(x, (max(1, int(np.ceil(1.5 * SR / len(x)))), 1)))
    x = x * db(levels["voice_lufs"] + levels["dragon_db"] * (line["voice"] == "dragon") - loud)
    i = round(line["start"] / manifest["fps"] * SR)
    voice[i:i + len(x)] += x[: N - i]
    speaking[i:i + len(x)] = 1

# Speech pushes the score down quickly and lets it come back slowly
hold = maximum_filter1d(speaking[::480], 25)
duck = uniform_filter1d(uniform_filter1d(hold, 14), 14)
duck = np.interp(np.arange(N), np.arange(len(duck)) * 480, duck)[:, None]
score = read("music/score.wav") * db(levels["score_db"])
effects = read("sfx/effects.wav") * db(levels["effects_db"])
# Under a voice the score also loses the middle, where words live
middle = sosfilt(butter(2, [700, 3800], "band", fs=SR, output="sos"), score, axis=0)
score = (score - middle * duck * 0.45) * db(-levels["duck_db"] * duck)
effects = effects * db(-levels["duck_db"] * 0.35 * duck)
film = voice + score + effects


def limit(x, ceiling):
    """A look-ahead limiter that listens between the samples too"""
    peak = np.abs(resample_poly(x, 4, 1, axis=0)).max(axis=1)
    peak = peak[: len(x) * 4].reshape(-1, 4).max(axis=1)
    need = np.minimum(1, ceiling / np.maximum(peak, 1e-9))
    width = int(0.006 * SR)
    gain = -maximum_filter1d(-need, width * 2 + 1)
    return x * uniform_filter1d(gain, width)[:, None]


for _ in range(4):
    film = limit(film * db(levels["film_lufs"] - meter.integrated_loudness(film)), db(levels["peak_db"]))
film[-int(0.04 * SR):] *= np.linspace(1, 0, int(0.04 * SR))[:, None]
(PUBLIC / "audio").mkdir(exist_ok=True)
sf.write(PUBLIC / "audio" / "film.wav", film, SR, subtype="PCM_24")

# The teaser is cut from the finished film, so its sound is too. Cuts are 20 ms crossfades that start on a hit.
timeline = json.loads((ROOT / "src/data/timeline.json").read_text())
bar = 240 / timeline["bpm"] * timeline["fps"]
starts, at = {}, 0
for scene in timeline["scenes"]:
    starts[scene["id"]] = at
    at += round(scene["bars"] * bar)
cuts = json.loads((ROOT / "src/data/teaser.json").read_text())["cuts"]
sample = lambda frame: round(frame / manifest["fps"] * SR)  # noqa: E731
fade = int(0.02 * SR)
teaser = np.zeros((sum(sample(b - a) for _, a, b in cuts), 2))
at = 0
for scene, a, b in cuts:
    i, n = sample(starts[scene] + a), sample(b - a)
    lead = min(fade, at)
    piece = film[i - lead:i + n].copy()
    if at:
        piece[:lead] *= np.linspace(0, 1, lead)[:, None]
        teaser[at - lead:at] *= np.linspace(1, 0, lead)[:, None]
    teaser[at - lead:at + n] += piece
    at += n
for _ in range(3):
    teaser = limit(teaser * db(levels["film_lufs"] - meter.integrated_loudness(teaser)), db(levels["peak_db"]))
teaser[:fade] *= np.linspace(0, 1, fade)[:, None]
sf.write(PUBLIC / "audio" / "teaser.wav", teaser, SR, subtype="PCM_24")
true_peak = 20 * np.log10(np.abs(resample_poly(film, 4, 1, axis=0)).max())
talk = speaking > 0
rms = lambda x: 20 * np.log10(np.sqrt((x**2).mean()) + 1e-9)  # noqa: E731
print(f"{len(film) / SR:.2f} s, {meter.integrated_loudness(film):.1f} LUFS, true peak {true_peak:.2f} dB")
print(f"while someone speaks: voice {rms(voice[talk]):.1f} dB, score {rms(score[talk]):.1f} dB, effects {rms(effects[talk]):.1f} dB; score alone {rms(score[~talk]):.1f} dB")
