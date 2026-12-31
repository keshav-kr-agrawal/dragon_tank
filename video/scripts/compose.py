"""The score and every sound effect, made from nothing. No recordings, no samples from songs.

Strings, piano, timpani and taiko are played by FluidSynth with the FluidR3 GM soundfont (MIT licence). The pulse, bass,
pads, risers, impacts, whooshes and clicks are calculated here with numpy.

    python scripts/compose.py            writes public/music/score.wav and public/sfx/effects.wav
"""
import json
import subprocess
import tempfile
from pathlib import Path

import mido
import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src" / "data"
SR = 48000
timeline = json.loads((DATA / "timeline.json").read_text())
cues = json.loads((DATA / "cues.json").read_text())
BEAT = 60 / timeline["bpm"]
BAR = 4 * BEAT
START, at = {}, 0.0
for scene in timeline["scenes"]:
    START[scene["id"]] = at
    at += scene["bars"] * BAR
END = at
N = int((END + 0.5) * SR)
rng = np.random.default_rng(11)
SOUNDFONT = "/usr/share/sounds/sf2/FluidR3_GM.sf2"


# ---------------------------------------------------------------- tools
def filt(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, kind, fs=SR, output="sos"), x, axis=0)


def ramp(points, n=N):
    """A level that moves through (seconds, value) points"""
    t, v = zip(*points)
    return np.interp(np.arange(n) / SR, t, v)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def stereo(x, pan=0.0):
    a = (pan + 1) * np.pi / 4
    return np.column_stack([x * np.cos(a), x * np.sin(a)])


def add(bus, sound, seconds, gain=1.0):
    i = int(seconds * SR)
    if i < 0:
        sound, i = sound[-i:], 0
    k = min(len(sound), len(bus) - i)
    if k > 0:
        bus[i:i + k] += sound[:k] * gain


def room(seconds, dark, seed):
    r = np.random.default_rng(seed)
    n = int(seconds * SR)
    ir = r.standard_normal((n, 2)) * np.exp(-np.linspace(0, 6.9, n))[:, None]
    ir = filt(filt(ir, "low", dark), "high", 160)
    ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))[:, None]
    return ir / np.sqrt((ir**2).sum(axis=0))


HALL, SMALL = room(3.4, 4200, 1), room(0.9, 6500, 2)


def wet(x, ir, amount):
    return x + amount * fftconvolve(x, ir, axes=0)[: len(x)]


# ---------------------------------------------------------------- the soundfont players
def play(program, notes, gain, channel=0):
    """notes: (start seconds, length seconds, midi note, velocity)"""
    midi = mido.MidiFile(ticks_per_beat=960)
    track = mido.MidiTrack()
    midi.tracks.append(track)
    track.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(timeline["bpm"])))
    track.append(mido.Message("program_change", program=program, channel=channel))
    events = []
    for start, length, note, velocity in notes:
        events += [(start, 1, note, velocity), (start + length, 0, note, 0)]
    now = 0
    for t, on, note, velocity in sorted(events):
        tick = round(t / BEAT * 960)
        track.append(mido.Message("note_on" if on else "note_off", note=int(note), velocity=int(velocity), time=tick - now, channel=channel))
        now = tick
    with tempfile.TemporaryDirectory() as folder:
        midi.save(f"{folder}/a.mid")
        subprocess.run(["fluidsynth", "-ni", "-q", "-R", "0", "-C", "0", "-g", "0.9", "-r", str(SR), "-O", "float", "-T", "wav", "-F", f"{folder}/a.wav", SOUNDFONT, f"{folder}/a.mid"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x, _ = sf.read(f"{folder}/a.wav", always_2d=True)
    out = np.zeros((N, 2))
    k = min(N, len(x))
    out[:k] = x[:k] * gain
    return out


# ---------------------------------------------------------------- the synthesisers
def heart(strength=1.0):
    """Two soft thuds of a heartbeat"""
    n = int(0.55 * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for delay, level in ((0, 1.0), (0.21, 0.62)):
        s = np.clip(t - delay, 0, None)
        f = 46 + 42 * np.exp(-s * 26)
        out += level * (t >= delay) * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-s * 13) * np.clip(s * 160, 0, 1)
    return stereo(np.tanh(out * 1.5) * strength)


def boom(length=3.0, low=34, punch=1.0):
    """A cinematic hit: a falling sine, a body and a short crack of noise"""
    n = int(length * SR)
    t = np.arange(n) / SR
    f = low + 78 * np.exp(-t * 11)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.0)
    skin = filt(rng.standard_normal(n), "low", 900) * np.exp(-t * 26) * 2.2
    air = filt(rng.standard_normal(n), "band", [1500, 6000]) * np.exp(-t * 34) * 0.5
    return wet(stereo(np.tanh((body * 1.5 + skin * punch + air * punch) * 1.1)), HALL, 0.28)


def riser(length):
    n = int(length * SR)
    p = np.linspace(0, 1, n)
    noise = rng.standard_normal((n, 2))
    out = np.zeros((n, 2))
    # Noise whose colour climbs, crossfaded from band to band
    edges = np.linspace(0, 1, 9)
    for i, centre in enumerate(np.geomspace(260, 7200, 9)):
        weight = np.clip(1 - np.abs(p - edges[i]) * 8, 0, 1)[:, None]
        out += filt(noise, "band", [centre * 0.7, min(centre * 1.4, 20000)]) * weight
    tone = np.sin(2 * np.pi * np.cumsum(110 * 2 ** (p * 2)) / SR)[:, None] * 0.12
    return (out + tone) * (p**2.6)[:, None] * np.clip((1 - p) * 60, 0, 1)[:, None]


def whoosh(length=0.7, bright=1.0):
    n = int(length * SR)
    p = np.linspace(0, 1, n)
    shape = np.sin(np.pi * p**0.72) ** 2.4
    noise = rng.standard_normal(n)
    a, b = filt(noise, "band", [220, 900]), filt(noise, "band", [900, 4200 * bright])
    mono = (a * (1 - p) + b * p * 0.8) * shape
    pan = np.linspace(-0.7, 0.7, n)
    return np.column_stack([mono * np.cos((pan + 1) * np.pi / 4), mono * np.sin((pan + 1) * np.pi / 4)]) * 1.6


def click(kind="soft"):
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    f, d = {"soft": (1900, 95), "key": (2700, 190), "tap": (1250, 70)}[kind]
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * d) * 0.5 + filt(rng.standard_normal(n), "high", 2500) * np.exp(-t * d * 2.4) * 0.45
    return wet(stereo(x), SMALL[: SR // 5], 0.12)


def bell(notes, decay=3.2, spread=0.0):
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for i, note in enumerate(notes):
        s = np.clip(t - i * spread, 0, None)
        x = sum(a * np.sin(2 * np.pi * hz(note) * r * s) * np.exp(-s * decay * r**0.6) for r, a in ((1, 1), (2.0, 0.35), (3.01, 0.13), (5.4, 0.05)))
        out += stereo(x * (t >= i * spread) * np.clip(s * 400, 0, 1), (-0.35, 0.35)[i % 2])
    return wet(out * 0.3, HALL, 0.35)


def down(length=1.5):
    """A floor giving way"""
    n = int(length * SR)
    t = np.arange(n) / SR
    f = 190 * np.exp(-t * 1.7) + 30
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f * 1.01) / SR)
    return stereo(np.tanh(x) * np.clip(t * 30, 0, 1) * np.exp(-t * 2.3))


def tick():
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    return stereo(filt(rng.standard_normal(n), "band", [4200, 9500]) * np.exp(-t * 130))


def pad(chords, level, dark):
    """Slow detuned saws. chords: (start, end, notes)"""
    out = np.zeros((N, 2))
    for start, end, notes in chords:
        n = int((end - start + 1.6) * SR)
        t = np.arange(n) / SR
        voice = np.zeros((n, 2))
        for note in notes:
            for detune, pan in ((-0.07, -0.8), (0.0, 0.0), (0.06, 0.8)):
                phase = (hz(note + detune) * t + rng.random()) % 1
                voice += stereo(2 * phase - 1, pan)
        env = np.clip(t / 0.9, 0, 1) * np.clip((end - start + 1.6 - t) / 1.6, 0, 1)
        add(out, voice * env[:, None] / len(notes), start)
    out = filt(filt(out, "low", dark, 3), "high", 90)
    return wet(out, HALL, 0.5) * level[:, None]


# ---------------------------------------------------------------- the score
def bars(scene, start, end):
    return START[scene] + start * BAR, START[scene] + end * BAR


def compose():
    s = START
    score = np.zeros((N, 2))

    # Harmony. D minor while the founder is in the dark, D major once the thinking holds.
    Dm, Bb, Gm, A, F, C = (50, 57, 62, 65), (46, 53, 62, 65), (43, 55, 58, 62), (45, 52, 61, 64), (41, 53, 60, 69), (48, 55, 64, 67)
    G, D, Bm, Asus = (43, 55, 59, 62), (50, 57, 62, 66), (47, 54, 62, 66), (45, 52, 62, 64)
    plan = [("problem", 0, 1.5, Dm), ("problem", 1.5, 3, Bb), ("problem", 3, 4, A)]
    plan += [("reveal", 0, 1, Dm), ("reveal", 1, 2, Bb), ("reveal", 2, 3, F), ("reveal", 3, 4.5, C)]
    plan += [("investors", 0, 1.5, Dm), ("investors", 1.5, 3, Bb), ("investors", 3, 4.5, Gm), ("investors", 4.5, 7, A)]
    plan += [("demo", i * 1.5, min(11.5, (i + 1) * 1.5), c) for i, c in enumerate((Dm, Bb, F, C, Dm, Bb, F, C))]
    plan += [("numbers", 0, 1.5, Dm), ("numbers", 1.5, 3, Gm), ("numbers", 3, 4.5, Bb), ("numbers", 4.5, 6, F), ("numbers", 6, 7.5, C)]
    plan += [("change", 0, 1.25, Gm), ("change", 1.25, 2.5, Bb), ("change", 2.5, 3.75, F), ("change", 3.75, 5, Asus)]
    plan += [("finale", 0, 1, Bm), ("finale", 1, 2, G), ("finale", 2, 5.5, D)]
    chords = [(*bars(scene, a, b), notes) for scene, a, b, notes in plan]

    # 1. Low bed
    level = ramp([(0, 0), (s["hook"] + 1, 0.05), (s["problem"] - 1.9, 0.12), (s["problem"] - 1.7, 0.0), (s["problem"] + 1, 0.10), (s["reveal"] - 0.2, 0.17), (s["reveal"] + 0.1, 0.24),
                  (s["investors"], 0.15), (s["demo"], 0.12), (s["numbers"], 0.12), (s["change"], 0.15), (s["finale"] - 0.5, 0.2), (s["finale"] + 1, 0.22), (END - 2.6, 0.24), (END - 0.15, 0)])
    score += pad([(0.4, s["problem"] - 1.75, (38, 45, 50)), *chords], level, 900)

    # 2. Strings carry the feeling
    strings, high = [], []
    for start, end, notes in chords:
        grow = 1.0 if start >= s["finale"] or s["reveal"] <= start < s["investors"] else 0.72 if start >= s["change"] else 0.5
        strings += [(start, end - start + 0.12, n, 50 + 46 * grow) for n in notes]
        if grow > 0.7:
            high += [(start, end - start + 0.12, max(notes) + 12, 46 + 40 * grow)]
    score += wet(play(48, strings, 0.42), HALL, 0.4)
    score += wet(play(49, high, 0.30), HALL, 0.5)
    # A high tremolo that tightens in the hook
    score += wet(play(44, [(s["hook"] + 2.4, BAR * 3 - 1.8, 74, 58), (s["hook"] + 4.8, BAR * 2 - 1.8, 75, 66)], 0.42), HALL, 0.5) * ramp([(0, 0), (2.4, 0), (s["problem"] - 1.75, 1), (s["problem"] - 1.7, 0)])[:, None]

    # 3. A plucked pulse in sixteenths: the machine that keeps asking
    pulse = np.zeros((N, 2))
    for start, end, notes in chords:
        busy = s["reveal"] + BAR <= start < s["change"]
        if not busy and not start >= s["change"]:
            continue
        ladder = [n + 12 for n in notes] + [notes[1] + 24, notes[2] + 12]
        step = BEAT / 4 if busy else BEAT / 2
        for i in range(int(round((end - start) / step))):
            if busy and i % 8 in (3, 6):
                continue
            note = ladder[(i * 5) % len(ladder)]
            n = int(0.32 * SR)
            t = np.arange(n) / SR
            tone = np.sign(np.sin(2 * np.pi * hz(note) * t)) * 0.35 + np.sin(2 * np.pi * hz(note) * t)
            tone = filt(tone, "low", 1500 + 900 * (i % 4 == 0)) * np.exp(-t * 17) * np.clip(t * 700, 0, 1)
            add(pulse, stereo(tone, 0.55 * (-1) ** i), start + i * step, 0.75 if i % 4 == 0 else 0.48)
    score += wet(pulse, HALL, 0.22) * ramp([(0, 0), (s["reveal"] + BAR, 0.05), (s["investors"], 0.115), (s["demo"], 0.085), (s["numbers"], 0.10), (s["change"] - 0.1, 0.11), (s["change"], 0.05), (s["finale"], 0.09), (END - 3, 0.05), (END, 0)])[:, None]

    # 4. Bass and drums
    bass = np.zeros((N, 2))
    for start, end, notes in chords:
        if s["reveal"] + BAR <= start < s["change"] or start >= s["finale"]:
            root = notes[0] - (12 if notes[0] > 45 else 0)
            for i in range(int(round((end - start) / (BEAT * 2)))):
                n = int(BEAT * 1.9 * SR)
                t = np.arange(n) / SR
                x = np.sin(2 * np.pi * hz(root) * t) + 0.3 * np.sin(4 * np.pi * hz(root) * t)
                add(bass, stereo(np.tanh(x * 1.4) * np.clip(t * 90, 0, 1) * np.exp(-t * 1.5)), start + i * BEAT * 2, 0.17)
    score += bass
    kicks, hats = np.zeros((N, 2)), np.zeros((N, 2))
    n = int(0.4 * SR)
    t = np.arange(n) / SR
    kick = stereo(np.tanh(np.sin(2 * np.pi * np.cumsum(44 + 90 * np.exp(-t * 38)) / SR) * np.exp(-t * 11) * 1.6))
    hat = tick()
    for scene, a, b, soft in (("investors", 1.5, 7, 0.8), ("demo", 0, 11.5, 0.6), ("numbers", 0, 2.4, 0.75), ("numbers", 4.5, 7.5, 0.9)):
        start, end = bars(scene, a, b)
        for i in range(int(round((end - start) / BEAT))):
            add(kicks, kick, start + i * BEAT, 0.3 * soft if i % 2 == 0 else 0.13 * soft)
            for q in (0.5, 0.75):
                add(hats, hat, start + (i + q) * BEAT, (0.07 if q == 0.5 else 0.035) * soft)
    score += kicks + wet(hats, SMALL, 0.15)
    taiko = [(START["problem"] - 1.8 - BEAT * k, 1.0, 45, v) for k, v in ((8, 60), (6, 70), (4, 82), (3, 90), (2, 100), (1.5, 104), (1, 112), (0.5, 120))]
    taiko += [(s["reveal"], 2, 41, 118), (s["finale"], 2, 41, 100), (s["finale"] + BAR, 2, 41, 108), (s["finale"] + 2 * BAR, 2, 38, 124)]
    score += wet(play(116, taiko, 0.5), HALL, 0.35)
    score += wet(play(47, [(s["finale"] + 2 * BAR - BEAT * 1.5 + i * BEAT / 8, 0.1, 38, 40 + i * 6) for i in range(12)] + [(s["finale"] + 2 * BAR, 2, 38, 118)], 0.45), HALL, 0.4)

    # 5. A small piano figure: first alone and unsure in the problem, later whole in the change and the finale
    a = s["problem"]
    piano = [(a + BEAT * b, 2.2, n, v) for b, n, v in ((0, 74, 58), (1.5, 77, 50), (3, 76, 54), (6, 70, 52), (7.5, 74, 48), (9, 72, 50), (12, 69, 54), (13.5, 73, 50), (15, 76, 46))]
    a = s["change"]
    piano += [(a + BEAT * b, 2.4, n, v) for b, n, v in ((0, 74, 62), (1.5, 77, 58), (3, 79, 60), (5, 74, 60), (6.5, 77, 58), (8, 82, 64), (10, 81, 66), (11.5, 77, 60), (13, 84, 68), (15, 76, 62), (16.5, 81, 64), (18, 86, 70))]
    a = s["finale"] + 2 * BAR
    piano += [(a + BEAT * b, 3.5, n, v) for b, n, v in ((0, 50, 80), (0, 62, 78), (0, 74, 84), (0, 78, 80), (0, 81, 84), (2, 86, 60), (3, 90, 54), (4, 93, 52))]
    score += wet(play(0, piano, 0.62), HALL, 0.42)

    # Silence before the founder's answer, and a clean end
    hush = s["problem"] - 1.72
    score *= ramp([(0, 1), (hush - 0.02, 1), (hush + 0.10, 0.10), (s["problem"] - 0.25, 0.10), (s["problem"], 1), (END - 1.9, 1), (END - 0.05, 0), (END + 1, 0)])[:, None]
    return score


# ---------------------------------------------------------------- the effects
def effects():
    bus = np.zeros((N, 2))
    make = {
        "heart": lambda c: heart(), "boom": lambda c: boom(c.get("length", 3.0), c.get("low", 34), c.get("punch", 1.0)), "whoosh": lambda c: whoosh(c.get("length", 0.7), c.get("bright", 1.0)),
        "click": lambda c: click("soft"), "tap": lambda c: click("tap"), "key": lambda c: click("key"), "good": lambda c: bell((74, 81), spread=0.07), "bad": lambda c: bell((62, 61), 4.0, 0.09),
        "logo": lambda c: bell((62, 69, 74, 78), 1.7, 0.05), "down": lambda c: down(), "tick": lambda c: tick(), "chime": lambda c: bell((c.get("note", 74),), 5.0),
    }
    for cue in cues:
        t = START[cue["scene"]] + cue["at"] / timeline["fps"]
        if cue["kind"] == "riser":  # `at` is where it arrives
            add(bus, riser(cue.get("length", 2.0)), t - cue.get("length", 2.0), cue.get("gain", 0.3))
            continue
        for i in range(cue.get("times", 1)):
            wobble = 1 + 0.25 * (rng.random() - 0.5) if cue.get("times", 1) > 1 else 1
            add(bus, make[cue["kind"]](cue), t + i * cue.get("every", 4) / timeline["fps"], cue.get("gain", 0.5) * wobble)
    return bus


if __name__ == "__main__":
    for name, x in (("music/score", compose()), ("sfx/effects", effects())):
        path = ROOT / "public" / f"{name}.wav"
        path.parent.mkdir(parents=True, exist_ok=True)
        peak = np.abs(x).max()
        print(name, f"peak {peak:.2f}, {len(x) / SR:.2f} s")
        sf.write(path, x / max(1, peak / 0.95), SR, subtype="PCM_24")
