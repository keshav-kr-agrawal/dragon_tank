"""Asks the product's own calculator again for every number the film shows.

    python scripts/check-numbers.py        (with the backend's packages installed)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "backend"))
from economics import calculate  # noqa: E402

base = dict(price=12000, ingredients=6000, delivery=3500, other=700, volume=1400, fixed=1800000)  # in paise, as the app stores them
source = (ROOT / "src/scenes/FinancialSimulation.tsx").read_text()
shown = [(int(a), int(b)) for a, b in re.findall(r"left: (\d+), breakEven: (\d+)", source)]
wanted = [base, base | {"ingredients": 7200}, base | {"ingredients": 7200, "price": 13000}]
for values, (left, even) in zip(wanted, shown, strict=True):
    r = calculate(values)
    r = r if isinstance(r, dict) else r.model_dump()
    month = r["monthly"] / 100 - 18000
    print(f"left {r['contribution'] / 100:g}, break-even {r['break_even']}, month after fixed costs {month:g}")
    assert (r["contribution"] / 100, r["break_even"]) == (left, even), "the film shows something else"
print("every number on the chart is the app's own")
