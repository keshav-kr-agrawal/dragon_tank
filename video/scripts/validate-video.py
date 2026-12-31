"""Measures the finished files. Every check runs on the real file, none on the plan.

    python scripts/validate-video.py [file ...]
"""
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output"
EXPECT = {
    "DragonTank-4K.mp4": (3840, 2160, 118.8), "DragonTank-4K-share.mp4": (3840, 2160, 118.8), "DragonTank-1080p.mp4": (1920, 1080, 118.8), "DragonTank-Teaser.mp4": (1920, 1080, 30.0),
}


def run(*args):
    r = subprocess.run(args, capture_output=True, text=True)
    return r.stdout + r.stderr


def check(name):
    path = OUT / name
    width, height, length = EXPECT[name]
    info = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)).strip() or "{}")
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next(s for s in info["streams"] if s["codec_type"] == "audio")
    seconds = float(info["format"]["duration"])
    small = "scale=480:-1,blackdetect=d=0.5:pix_th=0.06,freezedetect=n=-62dB:d=2"
    # One pass over the picture, one over the sound
    seen = run("ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-map", "0:v", "-vf", small, "-f", "null", "-")
    heard = run("ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-map", "0:a", "-af", "silencedetect=n=-50dB:d=1.5,ebur128=peak=true", "-f", "null", "-")
    summary = heard[heard.rfind("Summary:"):]
    loud = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summary)[1])
    peak = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summary)[1])
    frames = int(v.get("nb_frames", 0))
    rows = [
        ("picture", f"{v['width']} x {v['height']}", (v["width"], v["height"]) == (width, height)),
        ("frame rate", v["avg_frame_rate"], v["avg_frame_rate"] == "30/1"),
        ("length", f"{seconds:.2f} s, {frames} frames", abs(seconds - length) < 0.1 and seconds <= 120 and frames == round(length * 30)),
        ("video codec", f"{v['codec_name']} {v.get('profile')} {v['pix_fmt']} {v.get('color_space')}", v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p"),
        ("audio codec", f"{a['codec_name']} {a['sample_rate']} Hz, {a['channels']} channels", a["codec_name"] == "aac" and a["sample_rate"] == "48000"),
        ("loudness", f"{loud} LUFS", abs(loud + 14) <= 1),
        ("true peak", f"{peak} dBTP", peak <= -1),
        ("black stretches", re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", seen) or "none", not re.findall(r"black_start", seen)),
        ("frozen stretches over 2 s", re.findall(r"freeze_start: ([\d.]+)", seen) or "none", "freeze_start" not in seen),
        ("silence over 1.5 s", re.findall(r"silence_start: ([\d.]+)", heard) or "none", "silence_start" not in heard),
        ("decoding errors", "none" if "rror" not in seen + heard else "found", "rror" not in seen + heard),
        ("size", f"{path.stat().st_size / 1e6:.0f} MB, {int(info['format']['bit_rate']) / 1e6:.1f} Mbit/s", True),
    ]
    return name, rows


if __name__ == "__main__":
    names = sys.argv[1:] or [n for n in EXPECT if (OUT / n).exists()]
    with ThreadPoolExecutor() as pool:
        for name, rows in pool.map(check, names):
            print(f"\n{name}")
            for what, value, good in rows:
                print(f"  {'ok  ' if good else 'LOOK'}  {what}: {value}")
