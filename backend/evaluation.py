"""Turns the raw AI judgement into a score a student can trust.

The AI writes the words. This module decides how high a score may go, from the evidence the
founder actually gave, and does all arithmetic. That is what stops every idea from being "great".
"""
import re
from typing import Any, Dict, List, Optional

from glossary import terms_in

PILLARS = {
    "need": {"label": "Real need", "weight": 30},
    "money": {"label": "Money", "weight": 30},
    "feasibility": {"label": "Can you build it", "weight": 20},
    "scale": {"label": "Can it grow", "weight": 20},
}

# How high a pillar can score for each strength of evidence.
EVIDENCE_CAPS = {"not_discussed": None, "claimed": 4, "early_proof": 6, "tested": 8, "proven": 10}

NUMBER_FIELDS = [
    "price_inr", "unit_cost_inr", "monthly_fixed_cost_inr", "users", "paying_users",
    "monthly_revenue_inr", "ask_inr", "equity_percent",
]
TEXT_FIELDS = ["name", "one_liner", "customer", "problem", "stage"]
DECISIONS = ("in", "in_if", "out")


def _text(value: Any, limit: int = 600) -> str:
    if not isinstance(value, (str, int, float)) or isinstance(value, bool):
        return ""
    # Broken characters (half an emoji, NUL) cannot be signed or stored
    text = str(value).replace("\x00", "").encode("utf-8", "ignore").decode()
    text = re.sub(r"[ \t]+", " ", text).strip()
    return "" if text.lower() in ("null", "none", "n/a") else text[:limit]


def _number(value: Any) -> Optional[float]:
    if isinstance(value, bool) or value is None:
        return None
    try:
        number = float(str(value).replace(",", "").replace("₹", "").strip())
    except ValueError:
        return None
    return number if 0 <= number < 1e13 else None


def _list(value: Any) -> List[Any]:
    return value if isinstance(value, list) else []


def _dict(value: Any) -> Dict[str, Any]:
    return value if isinstance(value, dict) else {}


def inr(value: float) -> str:
    """₹ with Indian digit grouping: 1234567 -> ₹12,34,567."""
    sign, value = ("-" if value < 0 else ""), abs(value)
    if value != int(value) and value < 100:
        return f"{sign}₹{value:.2f}"
    digits = str(round(value))
    head, tail = digits[:-3], digits[-3:]
    head = re.sub(r"(?<=\d)(?=(\d\d)+$)", ",", head)
    return f"{sign}₹{head + ',' if head else ''}{tail}"


def merge_project(previous: Any, update: Any) -> Dict[str, Any]:
    """Keep every fact the founder has given so far; newer facts replace older ones."""
    merged: Dict[str, Any] = {}
    for source in (_dict(previous), _dict(update)):
        for key in TEXT_FIELDS:
            if _text(source.get(key)):
                merged[key] = _text(source[key], 300)
        for key in NUMBER_FIELDS:
            number = _number(source.get(key))
            if number is not None:
                merged[key] = number
    return merged


def _said_by_founder(quote: str, founder_text: str) -> bool:
    """True if the quoted proof really is in the founder's own words."""
    words = re.findall(r"\w+", quote.lower())
    if not words:
        return False
    spoken = set(re.findall(r"\w+", founder_text.lower()))
    return sum(w in spoken for w in words) / len(words) >= 0.7


def judge_pillars(previous: Any, update: Any, founder_text: str) -> Dict[str, Any]:
    result: Dict[str, Any] = {}
    previous, update = _dict(previous), _dict(update)
    for key in PILLARS:
        raw = _dict(update.get(key))
        evidence = str(raw.get("evidence", "")).strip().lower().replace(" ", "_")
        score = _number(raw.get("score"))
        proof = _text(raw.get("proof"), 240)
        old = _dict(previous.get(key))

        if evidence not in EVIDENCE_CAPS or evidence == "not_discussed" or score is None:
            if old.get("evidence") in EVIDENCE_CAPS and _number(old.get("score")) is not None:
                result[key] = {
                    "score": min(_number(old["score"]), EVIDENCE_CAPS[old["evidence"]] or 0),
                    "evidence": old["evidence"],
                    "proof": _text(old.get("proof"), 240),
                    "why": _text(old.get("why")),
                    "raise_it": _text(old.get("raise_it")),
                }
            else:
                result[key] = {
                    "score": None, "evidence": "not_discussed", "proof": "",
                    "why": "You have not talked about this yet.",
                    "raise_it": _text(raw.get("raise_it")),
                }
            continue

        # Proof must be something the founder said. Otherwise it counts as a claim.
        if not _said_by_founder(proof, founder_text):
            evidence, proof = "claimed", ""
        result[key] = {
            "score": round(min(score, EVIDENCE_CAPS[evidence]), 1),
            "evidence": evidence,
            "proof": proof,
            "why": _text(raw.get("why")),
            "raise_it": _text(raw.get("raise_it")),
        }
    return result


def number_checks(project: Dict[str, Any]) -> List[Dict[str, str]]:
    """Arithmetic on the founder's own figures. Never uses assumed values."""
    checks: List[Dict[str, str]] = []
    price, cost = project.get("price_inr"), project.get("unit_cost_inr")
    fixed = project.get("monthly_fixed_cost_inr")
    users, paying = project.get("users"), project.get("paying_users")
    revenue = project.get("monthly_revenue_inr")
    ask, equity = project.get("ask_inr"), project.get("equity_percent")

    def add(label: str, value: str, working: str, reading: str, tone: str) -> None:
        checks.append({"label": label, "value": value, "working": working, "reading": reading, "tone": tone})

    if price and cost is not None:
        profit = price - cost
        margin = round(profit / price * 100)
        if profit <= 0:
            reading, tone = "You lose money or make nothing on every sale. More customers will not fix this.", "bad"
        elif margin < 30:
            reading, tone = "Thin. One discount, refund or delivery problem can wipe this out.", "warn"
        else:
            reading, tone = "Positive on each sale. Check that delivery, payment fees and support are included.", "good"
        add("Gross margin", f"{margin}%", f"({inr(price)} − {inr(cost)}) ÷ {inr(price)}", reading, tone)
        if profit > 0 and fixed:
            units = int(-(-fixed // profit))
            reading, tone = f"You need {units:,} sales every month just to stop losing money.", "warn"
            if paying is not None:
                tone = "good" if paying >= units else "bad"
                reading += f" You told us you have {int(paying):,} paying customers."
            add("Break-even", f"{units:,} a month", f"{inr(fixed)} ÷ {inr(profit)}", reading, tone)
    if price == 0 and cost:
        add("Gross margin", "None", f"{inr(0)} − {inr(cost)}",
            f"You charge nothing and spend {inr(cost)} each time. Someone has to pay: decide who.", "bad")
    if users and paying is not None and paying < users:
        rate = paying / users * 100
        add("Users who pay", f"{rate:.1f}%", f"{int(paying):,} ÷ {int(users):,}",
            "People use it but nobody pays yet." if paying == 0 else "This is the number that shows real demand.",
            "bad" if paying == 0 else "warn" if rate < 2 else "good")
    if ask and equity and equity <= 100:
        valuation = ask / (equity / 100)
        reading, tone = "This is the price you are putting on the whole company.", "warn"
        if revenue:
            multiple = valuation / (revenue * 12)
            reading = f"That is {multiple:.1f} times your yearly sales at today's pace."
            tone = "bad" if multiple > 10 else "warn" if multiple > 4 else "good"
        elif revenue == 0 or paying == 0:
            reading, tone = "You have no sales to support this price yet.", "bad"
        add("Valuation you ask for", inr(valuation), f"{inr(ask)} ÷ {equity:g}%", reading, tone)
    return checks


def overall(pillars: Dict[str, Any], project: Dict[str, Any]) -> Dict[str, Any]:
    """Score out of 100. Pillars not discussed earn nothing, so silence never looks like success."""
    total = sum((pillars[k]["score"] or 0) / 10 * PILLARS[k]["weight"] for k in PILLARS)
    judged = sum(pillars[k]["score"] is not None for k in PILLARS)
    limit = ""
    price, cost = project.get("price_inr"), project.get("unit_cost_inr")
    if price is not None and cost is not None and price <= cost and total > 40:
        total, limit = 40, "Held at 40 because each sale currently makes no profit."
    elif pillars["money"]["score"] is None and total > 45:
        total, limit = 45, "Held at 45 until you explain who pays and how much."
    score = round(total)
    if judged == 0:
        verdict = "Not judged yet"
    elif score < 30:
        verdict = "Not proven yet"
    elif score < 50:
        verdict = "Needs real validation"
    elif score < 70:
        verdict = "Promising, now prove it"
    else:
        verdict = "Ready for a paid pilot"
    return {"score": score, "verdict": verdict, "judged": judged, "limit": limit}


# The prompt forbids insults. This is for the day a model forgets. Only words that are never fair to a student:
# "garbage" or "lazy" can describe a project or its customers.
_INSULT = re.compile(r"\b(?:delusional|stupid\w*|idiot\w*|moron\w*|pathetic\w*|laughable|ridiculous\w*|clueless|embarrassing\w*)\b", re.I)


def without_insults(text: str) -> str:
    """Leaves out the sentences that insult. The criticism around them stays."""
    if not _INSULT.search(text):
        return text
    return " ".join(s for s in re.split(r"(?<=[.!?])\s+", text) if not _INSULT.search(s))


def _votes(raw: Any, score: int, dragon_ids: List[str]) -> List[Dict[str, str]]:
    votes: Dict[str, Dict[str, str]] = {}
    for item in map(_dict, _list(raw)):
        dragon, decision = item.get("dragon_id"), str(item.get("decision", "")).lower()
        reason = without_insults(_text(item.get("reason"), 400))
        if dragon not in dragon_ids or decision not in DECISIONS or not reason:
            continue
        if decision == "in" and score < 50:
            decision = "in_if"
        votes[dragon] = {
            "dragon_id": dragon, "decision": decision,
            "reason": reason, "condition": _text(item.get("condition"), 300),
        }
    return [votes[d] for d in dragon_ids if d in votes]


def build_turn(raw: Any, previous_project: Any, previous_pillars: Any, founder_text: str,
               dragon_ids: List[str], target: Optional[str], final: bool, verified: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Validate one AI answer. Raises ValueError if there is no usable reply in it.

    `verified` are numbers from the calculator. They win over what the AI read.
    """
    raw = _dict(raw)
    reply = without_insults(_text(raw.get("reply"), 2500))
    if len(reply) < 20:
        raise ValueError("AI answer had no reply text")
    speaker = target or raw.get("speaker_id")
    if speaker not in dragon_ids:
        speaker = "strategist"

    project = {**merge_project(previous_project, raw.get("project")), **(verified or {})}
    pillars = judge_pillars(previous_pillars, raw.get("pillars"), founder_text)
    summary = overall(pillars, project)
    question = "" if final else _text(raw.get("question"), 400)

    shown = f"{reply}\n{question}"
    terms = [t for t in (_text(x, 60) for x in _list(raw.get("key_terms")))
             if t and re.search(rf"(?<!\w){re.escape(t)}(?!\w)", shown, re.I)]
    for term in terms_in(shown):
        if not any(term.lower() in t.lower() for t in terms):
            terms.append(term)

    steps = []
    for item in map(_dict, _list(raw.get("next_steps"))):
        if _text(item.get("task")):
            steps.append({k: _text(item.get(k), 400) for k in ("task", "how", "done_when", "effort")})
    alternatives = [{"name": _text(a.get("name"), 80), "why": _text(a.get("why"), 250)}
                    for a in map(_dict, _list(raw.get("alternatives"))) if _text(a.get("name"))]
    # Both statements must really be the founder's
    contradictions = [c for c in ({k: _text(item.get(k), 240) for k in ("first", "later", "why")}
                                  for item in map(_dict, _list(raw.get("contradictions"))))
                      if c["why"] and _said_by_founder(c["first"], founder_text) and _said_by_founder(c["later"], founder_text)]

    return {
        "speaker_id": speaker,
        "reply": reply,
        "question": question,
        "key_terms": terms[:8],
        "project": project,
        "assessment": {
            **summary,
            "pillars": pillars,
            "numbers": number_checks(project),
        },
        "plan": {
            "question": question,
            "answer_tips": [t for t in (_text(x, 300) for x in _list(raw.get("answer_tips"))) if t][:4],
            "strongest_point": _text(raw.get("strongest_point"), 300),
            "red_flags": [t for t in (_text(x, 300) for x in _list(raw.get("red_flags"))) if t][:3],
            "next_steps": steps[:3],
            "alternatives": alternatives[:3],
            "contradictions": contradictions[:3],
        },
        "votes": _votes(raw.get("votes"), summary["score"], dragon_ids) if final else [],
    }


def build_explanation(raw: Any, term: str) -> Dict[str, Any]:
    raw = _dict(raw)
    meaning = _text(raw.get("meaning"), 1500)
    if not meaning:
        raise ValueError("AI answer had no meaning")
    parts = [{"name": _text(p.get("name"), 80), "meaning": _text(p.get("meaning"), 200)}
             for p in map(_dict, _list(raw.get("formula_parts"))) if _text(p.get("name"))]
    return {
        "title": _text(raw.get("title"), 90) or term[:90],
        "meaning": meaning,
        "formula": _text(raw.get("formula"), 300),
        "formula_parts": parts[:6],
        "example": _text(raw.get("example"), 700),
        "for_you": _text(raw.get("for_you"), 900),
        "do_next": _text(raw.get("do_next"), 500),
        "watch_out": _text(raw.get("watch_out"), 400),
        "source": "ai",
    }


UNITS = {"lakh": 1e5, "lakhs": 1e5, "lac": 1e5, "crore": 1e7, "crores": 1e7, "k": 1e3, "thousand": 1e3}
NUMBER = re.compile(r"(₹\s*)?(\d[\d,]*(?:\.\d+)?)(?:\s*(lakhs?|lac|crores?|k|thousand|%)(?!\w))?", re.IGNORECASE)


def _numbers_in(text: str) -> List[tuple]:
    """(as written, value, whether it is clearly an amount) for every number in the text."""
    found = []
    for match in NUMBER.finditer(text):
        rupee, digits, unit = match.groups()
        value = float(digits.replace(",", "")) * UNITS.get((unit or "").lower(), 1)
        found.append((match.group(0).strip().rstrip(","), value, bool(rupee or unit)))
    return found


def unknown_numbers(text: str, project: Dict[str, Any], founder_text: str) -> List[str]:
    """Numbers in an AI text that the founder never gave and that do not follow from the founder's numbers."""
    known = {value for _, value, _ in _numbers_in(founder_text)}
    known |= {float(v) for v in project.values() if isinstance(v, (int, float))}
    if "price_inr" in project and "unit_cost_inr" in project:
        known.add(project["price_inr"] - project["unit_cost_inr"])
    for check in number_checks(project):
        known |= {value for _, value, _ in _numbers_in(f"{check['value']} {check['working']}")}
    unknown = [
        written for written, value, amount in _numbers_in(text)
        if (amount or value > 10) and not any(abs(value - k) <= 0.015 * max(k, 1) for k in known)
    ]
    return list(dict.fromkeys(unknown))[:8]


def build_kit(raw: Any, project: Any, founder_text: str) -> Dict[str, Any]:
    raw, project = _dict(raw), merge_project({}, project)
    script = [{"part": _text(p.get("part"), 40), "text": _text(p.get("text"), 900)}
              for p in map(_dict, _list(raw.get("script"))) if _text(p.get("text"))][:7]
    slides = [{"title": _text(s.get("title"), 160), "points": [_text(p, 240) for p in _list(s.get("points")) if _text(p)][:4],
               "show": _text(s.get("show"), 200)}
              for s in map(_dict, _list(raw.get("slides"))) if _text(s.get("title"))][:10]
    if not script or not slides:
        raise ValueError("AI answer had no script or slides")
    questions = [{"question": _text(q.get("question"), 300), "prepare": _text(q.get("prepare"), 400)}
                 for q in map(_dict, _list(raw.get("hard_questions"))) if _text(q.get("question"))][:3]
    written = "\n".join([p["text"] for p in script] + [t for s in slides for t in [s["title"], *s["points"]]])
    return {
        "script": script,
        "slides": slides,
        "hard_questions": questions,
        "check_numbers": unknown_numbers(written, project, founder_text),
    }
