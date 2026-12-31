"""Writes NARRATION.md from the timing the film really uses."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
m = json.loads((ROOT / "src/data/narration-manifest.json").read_text())
words = sum(len(l["text"].split()) for l in m["lines"])
rows = "\n".join(f"| {l['start']} | {l['end']} | {l['seconds']:.2f} s | {l['voice']} | {l['text']} | `{l['id']}` |" for l in m["lines"])
(ROOT / "NARRATION.md").write_text(f"""# Narration

{words} words in {len(m['lines'])} recordings. {m['frames']} frames at {m['fps']} a second. This page is written by `scripts/write-narration-doc.py` from `src/data/narration-manifest.json`.

The brief's draft was shortened so that pictures and sound have room, and changed where the product does something else. "Six different investors" became six Dragons, and "a more investor-ready story" became what the app really gives: a verdict, reasons and tests.

- **Narrator:** Kokoro-82M, 70% `af_heart` and 30% `af_bella`, speed 0.96.
- **Dragon:** Kokoro-82M, a blend of `am_fenrir` and `am_onyx`, lowered. It imitates nobody. Its line is one sentence of the app's real reply, word for word.
- Written for the ear: "A.I." is spoken letter by letter and shown as "AI".

| Start | End | Length | Voice | Line | File |
|---:|---:|---:|---|---|---|
{rows}
""")
print(words, "words")
