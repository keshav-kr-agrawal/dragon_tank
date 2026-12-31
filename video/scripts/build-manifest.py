"""Works out when every line starts and ends in the film, and cuts it into subtitles.

    python scripts/build-manifest.py       writes src/data/narration-manifest.json and output/DragonTank-Subtitles.srt

A line is split at its real pauses, so a subtitle changes when the voice moves on, not at a guess.
"""
import json
import re
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src" / "data"
timeline = json.loads((DATA / "timeline.json").read_text())
FPS = timeline["fps"]
BAR = round(4 * 60 / timeline["bpm"] * FPS)
starts, at = {}, 0
for scene in timeline["scenes"]:
    starts[scene["id"]] = at
    at += round(scene["bars"] * BAR)
TOTAL = at


def pauses(path, count):
    """The middles of the `count` longest silences inside a recording, in seconds"""
    x, sr = sf.read(path)
    x = x if x.ndim == 1 else x.mean(axis=1)
    hop = sr // 200
    level = np.sqrt(np.convolve(x**2, np.ones(hop * 2) / (hop * 2), "same")[::hop])
    quiet = level < level.max() * 0.03
    runs, begin = [], None
    for i, q in enumerate([*quiet, False]):
        if q and begin is None:
            begin = i
        elif not q and begin is not None:
            runs.append((begin, i))
            begin = None
    inner = [r for r in runs if r[0] > 20 and r[1] < len(quiet) - 10]
    best = sorted(sorted(inner, key=lambda r: r[0] - r[1])[:count])
    return [b * hop / sr for _, b in best]


def two_lines(text, width=46):
    if len(text) <= width:
        return text
    words = text.split()
    cuts = [(" ".join(words[:i]), " ".join(words[i:])) for i in range(1, len(words))]
    return "\n".join(min(cuts, key=lambda c: max(map(len, c)) + (0 if c[0][-1] in ",.;" else 6)))


lines, previous_end = [], 0
for line in json.loads((DATA / "narration.json").read_text()):
    path = ROOT / "public" / "narration" / f"{line['id']}.wav"
    seconds = sf.info(path).duration
    start = starts[line["scene"]] + line["at"]
    end = start + round(seconds * FPS)
    assert start >= previous_end, f"{line['id']} starts while the line before it is still speaking"
    previous_end = end
    text = line.get("show", line["text"])
    sentences = re.split(r"(?<=[.?!]) +", text)
    cuts = [0, *pauses(path, len(sentences) - 1), seconds]
    # Short sentences share a subtitle as long as two lines can hold them
    groups = []
    for i, sentence in enumerate(sentences):
        if groups and len(groups[-1][0]) + len(sentence) < 84:
            groups[-1][0] += " " + sentence
            groups[-1][2] = cuts[i + 1]
        else:
            groups.append([sentence, cuts[i], cuts[i + 1]])
    lines.append({
        "id": line["id"], "scene": line["scene"], "voice": line["voice"], "file": f"narration/{line['id']}.wav", "text": text, "on_screen": line.get("on_screen", False),
        "start": start, "end": end, "seconds": round(seconds, 3), "sentences": [round(c * FPS) for c in cuts[:-1]],
        "subtitles": [{"text": two_lines(t), "from": start + round(a * FPS), "to": start + round(b * FPS)} for t, a, b in groups],
    })

# A subtitle stays a moment after the voice, unless the next one is waiting
flat = [s for l in lines for s in l["subtitles"]]
for i, s in enumerate(flat):
    s["to"] = min(s["to"] + 10, flat[i + 1]["from"] if i + 1 < len(flat) else TOTAL)


def clock(frame):
    ms = round(frame / FPS * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


(DATA / "narration-manifest.json").write_text(json.dumps({"fps": FPS, "frames": TOTAL, "lines": lines}, ensure_ascii=False, indent=1))
(ROOT / "output").mkdir(exist_ok=True)
(ROOT / "output" / "DragonTank-Subtitles.srt").write_text("".join(f"{i}\n{clock(s['from'])} --> {clock(s['to'])}\n{s['text']}\n\n" for i, s in enumerate(flat, 1)))
print(TOTAL, "frames", len(flat), "subtitles")
for l in lines:
    print(l["id"], l["start"] - starts[l["scene"]], l["end"] - starts[l["scene"]], l["sentences"])
