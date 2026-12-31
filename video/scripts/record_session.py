"""Holds the film's demo pitch with the running backend, sending exactly what the browser would send.
Start scripts/demo_backend.py record first. Every AI answer is then in src/data/demo-answers.json for the capture.

    python scripts/record_session.py [turns to stop after]
"""
import json
import sys
import urllib.request
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "src" / "data"
API = "http://127.0.0.1:8000"
PLAN = json.loads((DATA / "demo-pitch.json").read_text())
NAMES = {"roaster": "Ashneer Grover", "marketing": "Aman Gupta", "tech": "Peyush Bansal", "operator": "Namita Thapar",
         "strategist": "Anupam Mittal", "d2c": "Vineeta Singh", "mira": "Mira"}


def post(path, body):
    request = urllib.request.Request(API + path, json.dumps(body).encode(), {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(request, timeout=1500).read())


state = {"history": [], "memory": None, "session_id": None, "ledger": None, "tasks": [], "project": {}}
out = []


def say(text="", final=False, dragon=None):
    body = {"text": text, "dragon_id": None if final else dragon, "final": final, "history": state["history"], "open_tasks": state["tasks"][:10]}
    body |= {k: state[k] for k in ("memory", "session_id") if state[k]}
    turn = post("/api/pitch", body)
    if text:
        state["history"].append({"role": "founder", "speaker": "Founder", "content": text})
    state["history"].append({"role": "dragon", "speaker": NAMES[turn["speaker_id"]],
                             "content": "\n".join(t for t in (turn["reply"], turn["question"]) if t)})
    state.update(memory=turn["memory"], session_id=turn["session_id"], ledger=turn["ledger"], project=turn["project"])
    if turn["plan"]:
        state["tasks"] = [s["task"] for s in turn["plan"]["next_steps"]]
    out.append(turn)
    a = turn["assessment"]
    print(f"\n### {turn['speaker_id']}  score {a['score']} ({a['verdict']}) {a['limit']}\n{turn['calculator']}\n{turn['reply']}\n? {turn['question']}")
    print("terms", turn["key_terms"], "\npillars", {k: (p["score"], p["evidence"]) for k, p in a["pillars"].items()})
    for s in (turn["plan"] or {}).get("next_steps", []):
        print(" -", s)
    print("flags", (turn["plan"] or {}).get("red_flags"))
    for v in turn["votes"]:
        print("  vote", v)


def numbers(action, edits=(), what_if=False):
    done = post("/api/numbers", {"action": action, "edits": list(edits), "what_if": what_if, "revision": state["ledger"]["revision"],
                                 "session_id": state["session_id"], "memory": state["memory"]})
    state.update(memory=done["memory"], ledger=done["ledger"], project=done["project"])
    sheet = done["ledger"]["preview"] or done["ledger"]["baseline"]
    print("\n### numbers", action, sheet["result"])


def explain(term):
    turn = out[-1]
    answer = post("/api/explain", {"text": term, "context": f"{turn['reply']} {turn['question']}"[:3000], "mode": "meaning", "question": None,
                                   "hinglish": False, "project": state["project"], "history": state["history"]} | {"question": ""})
    print("\n### explain", term, json.dumps(answer, ensure_ascii=False, indent=1))


stop = int(sys.argv[1]) if len(sys.argv) > 1 else 99
for step in PLAN["steps"][:stop]:
    kind = step["do"]
    if kind == "say":
        say(step["text"], dragon=step.get("dragon"))
    elif kind == "explain":
        explain(step["term"])
    elif kind == "numbers":
        numbers(step["action"], step.get("edits", []), step.get("what_if", False))
    elif kind == "verdict":
        say(final=True)
(DATA / "demo-session.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
