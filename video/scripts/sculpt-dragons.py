"""Swells the flat shapes from make-dragons.mjs into relief: colour, normal, height and eye maps for the boardroom.

    python scripts/sculpt-dragons.py <work folder>          (needs numpy, scipy, pillow)
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom

WORK = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[1] / "public" / "dragons"
FULL, HALF = 2048, 1024
UNIT = HALF / 128  # pixels for one unit of the app's 120 x 120 drawing


def load(name):
    return np.asarray(Image.open(WORK / name).convert("RGBA"), np.float32) / 255


def swell(mask, reach, amount):
    """A soft pillow over a flat shape: steep at the edge, level where it is more than `reach` units inside."""
    inside = distance_transform_edt(mask > 0.5) / UNIT
    t = np.clip(inside / reach, 0, 1)
    return amount * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1))


def normals(height):
    dy, dx = np.gradient(height * UNIT)
    n = np.dstack([-dx, dy, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return (n * 0.5 + 0.5) * 255


def scales():
    """Overlapping scales, as a height between 0 and 1"""
    y, x = np.mgrid[0:HALF, 0:HALF] / UNIT
    best = np.zeros((HALF, HALF))
    w, h = 4.6, 2.7
    row = np.floor(y / h)
    for step in (0, 1):
        r = row + step
        cx = (np.floor(x / w - 0.5 * (r % 2)) + 0.5 + 0.5 * (r % 2)) * w
        d = np.hypot((x - cx) / (w * 0.62), (y - r * h) / (h * 1.25))
        best = np.maximum(best, np.sqrt(np.clip(1 - d**2, 0, 1)) * (1 - 0.35 * step))
    return gaussian_filter(best, 1.2)


def save(name, array, mode=None):
    Image.fromarray(np.clip(array, 0, 255).astype(np.uint8), mode).save(OUT / name, optimize=True)


def pack(height, top, inside):
    """Height as one 8-bit picture. The normal map carries the detail.

    Outside the shape the nearest height goes on, so the cut-out edge never lies on a cliff and stays smooth from the side.
    """
    near = distance_transform_edt(~inside, return_distances=False, return_indices=True)
    filled = gaussian_filter(height[tuple(near)], 5)
    return zoom(np.clip(filled / top, 0, 1), 0.5, order=1) * 255


def face(job):
    key, shapes = job
    colour = np.zeros((FULL, FULL, 4), np.float32)
    eye = np.zeros((FULL, FULL, 4), np.float32)
    height = np.zeros((HALF, HALF), np.float32)
    skin = max((i for i, s in enumerate(shapes) if s["d"].startswith("M60 23")), default=0)
    pattern = scales()
    for i, s in enumerate(shapes):
        img = load(s["file"])
        a = img[..., 3:]
        mask = zoom(img[..., 3], 0.5, order=1)
        lid = i > skin and s["d"].startswith(("M63 42", "M64 42"))
        if s["eye"]:
            eye[..., :3] = img[..., :3] * a + eye[..., :3] * (1 - a)
            eye[..., 3:] = np.maximum(eye[..., 3:], a)
            continue
        if lid or (i > skin and s["d"].startswith("M62 60")):
            eye[..., 3:] *= 1 - a
        colour[..., :3] = img[..., :3] * a + colour[..., :3] * (1 - a)
        colour[..., 3:] = np.maximum(colour[..., 3:], a)
        if s["d"].startswith("M43 104"):  # lines on the jaw plates are grooves
            height -= gaussian_filter(mask, 2) * 1.0
        elif i < 4:  # horns and fins, behind the head
            height = np.where(mask > 0.5, np.maximum(height, 1 + swell(mask, 5.5, 5)), height)
        elif i == 4:  # jaw
            height = np.where(mask > 0.5, np.maximum(height, 5 + swell(mask, 13, 9)), height)
        elif i == skin:  # one skin over brow, cheeks and snout
            body = 8 + swell(mask, 30, 15)
            yy, xx = np.mgrid[0:HALF, 0:HALF] / UNIT - 4
            snout = np.exp(-(((xx - 60) / 21) ** 2 + ((yy - 79) / 13) ** 2) ** 1.3)
            sockets = np.exp(-(((np.abs(xx - 60) - 17) / 12) ** 2 + ((yy - 55) / 10) ** 2) ** 2)
            body += 7 * snout - 3.5 * sockets + 0.55 * pattern * (1 - 0.7 * snout) * (1 - sockets)
            height = np.where(mask > 0.5, body, height)
        elif lid:
            # A heavy brow: full at the lower edge, melting into the forehead above it
            y = np.mgrid[0:HALF, 0:HALF][0] / UNIT - 4
            height += gaussian_filter(swell(mask, 5, 4.2) * np.clip((y - 42.5) / 6, 0, 1), 3)
        elif s["d"].startswith("M66 78"):  # nostrils go in
            height -= swell(mask, 3, 3)
        elif s["stroke"] == "#17191E" and s["fill"] == "none" and s["d"] not in ("rect",) and not s["d"].startswith("M58 52"):
            height -= gaussian_filter(mask, 3) * 1.6  # the lip line is a cut
        elif s["d"].startswith("M70 93"):
            height += swell(mask, 2.5, 3.5)
        else:
            height += swell(mask, 4, 3.4)
    alpha = zoom(colour[..., 3], 0.5, order=1)
    height = gaussian_filter(height, 1.6) * (alpha > 0.02)
    save(f"{key}-colour.webp", colour * 255)
    save(f"{key}-normal.webp", normals(gaussian_filter(height, 1.0)))
    save(f"{key}-height.png", pack(height, 34, alpha > 0.97))
    save(f"{key}-eye.webp", eye * 255)
    return key


def suit():
    parts = {n: load(f"suit-{n}.png")[..., 3] for n in ("cloth", "shirt", "collarRight", "collarLeft", "lapelRight", "lapelLeft")}
    look = {"cloth": (34, 35, 41), "shirt": (222, 214, 200), "collarRight": (236, 229, 216), "collarLeft": (236, 229, 216), "lapelRight": (24, 25, 30), "lapelLeft": (24, 25, 30)}
    colour, height = np.zeros((FULL, FULL, 4), np.float32), np.zeros((HALF, HALF), np.float32)
    unit = 240 / 128  # this drawing is wider, so its pixels are bigger
    for name, a in parts.items():
        colour[..., :3] = np.array(look[name]) * a[..., None] + colour[..., :3] * (1 - a[..., None])
        colour[..., 3] = np.maximum(colour[..., 3], a * 255)
        mask = zoom(a, 0.5, order=1)
        if name == "cloth":
            height = swell(mask, 26, 18)
        elif name == "shirt":
            height -= swell(mask, 5, 1.5)
        else:
            height += swell(mask, 2.0, 1.6)
    height = gaussian_filter(height, 1.5)
    save("suit-colour.webp", colour)
    save("suit-normal.webp", normals(height))
    save("suit-height.png", pack(height, 34, zoom(colour[..., 3], 0.5, order=1) > 247))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = list(json.loads((WORK / "manifest.json").read_text()).items())
    with ProcessPoolExecutor(2) as pool:
        print(*pool.map(face, jobs))
    suit()
