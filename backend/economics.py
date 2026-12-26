"""The numbers of one business: what an order leaves, what happens in a crisis, and what an offer is worth.

Every figure that is shown or spoken comes from here. Money is whole paise, so nothing is ever rounded twice.
A ledger is a plain dictionary (it is signed and stored as JSON). Every function returns a new one.

- baseline: what the founder accepted
- preview:  an open "what if". The baseline does not change until the founder accepts it.
"""
import copy
from decimal import ROUND_CEILING, ROUND_HALF_UP, Decimal
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

MONEY = ("price", "ingredients", "delivery", "other", "fixed")
COSTS = ("ingredients", "delivery", "other")
FIELDS = ("price", *COSTS, "volume", "fixed")
LABELS = {
    "price": "Price", "ingredients": "Ingredients", "delivery": "Delivery", "other": "Other costs",
    "volume": "Orders", "fixed": "Fixed costs",
}
MAX_PAISE = 10**13  # ten thousand crore rupees
MAX_VOLUME = 10**9
HISTORY = 60
UNDO = 20


class LedgerError(ValueError):
    """The change cannot be made. The message is safe to show and to say, in English and in Hindi."""

    def __init__(self, message: str, hindi: str = ""):
        super().__init__(message)
        self.hindi = hindi or "यह बदलाव नहीं हो सकता। कृपया संख्या फिर से बताइए।"


class Edit(BaseModel):
    """One change the founder asked for. Money is in rupees, volume in orders a month."""

    model_config = ConfigDict(extra="forbid")

    field: Literal["price", "ingredients", "delivery", "other", "volume", "fixed"]
    op: Literal["set", "change_by", "change_percent"] = "set"
    value: Decimal = Field(allow_inf_nan=False, ge=-(10**12), le=10**12)


def paise(rupees: Any) -> int:
    return int((Decimal(str(rupees)) * 100).quantize(Decimal(1), ROUND_HALF_UP))


def new_ledger() -> Dict[str, Any]:
    return {
        "revision": 0, "baseline": dict.fromkeys(FIELDS), "preview": None, "scenario": 0,
        "history": [], "undo": [], "pending": None, "ask": None, "offers": [],
    }


# -----------------------------------------------------------------------------
# Arithmetic
# -----------------------------------------------------------------------------
def percent_text(value: Decimal) -> str:
    text = f"{value.quantize(Decimal('0.01'), ROUND_HALF_UP):f}"
    return text.rstrip("0").rstrip(".") if "." in text else text


def calculate(values: Dict[str, Optional[int]]) -> Dict[str, Any]:
    """What the known inputs prove, and nothing more. Unknown stays None."""
    missing = [f for f in ("price", *COSTS) if values[f] is None]
    result: Dict[str, Any] = {
        "missing": missing, "contribution": None, "margin": None, "margin_note": None,
        "monthly": None, "break_even": None, "break_even_note": None,
    }
    if missing:
        result["break_even_note"] = "unknown"
        return result
    contribution = values["price"] - sum(values[c] for c in COSTS)
    result["contribution"] = contribution
    if values["price"] > 0:
        result["margin"] = percent_text(Decimal(contribution) * 100 / values["price"])
    else:
        result["margin_note"] = "zero_price"
    if values["volume"] is not None:
        result["monthly"] = contribution * values["volume"]
    if values["fixed"] is None:
        result["break_even_note"] = "no_fixed"
    elif values["fixed"] == 0:
        result["break_even"] = 0
    elif contribution <= 0:
        result["break_even_note"] = "never"
    else:
        result["break_even"] = int((Decimal(values["fixed"]) / contribution).to_integral_value(ROUND_CEILING))
    return result


def current(ledger: Dict[str, Any]) -> Dict[str, Optional[int]]:
    """The preview if one is open, otherwise the accepted plan."""
    return ledger["preview"]["values"] if ledger["preview"] else ledger["baseline"]


def _changed_value(field: str, before: Optional[int], edit: Edit) -> int:
    if edit.op == "set":
        value = int(edit.value) if field == "volume" else paise(edit.value)
        if field == "volume" and edit.value != value:
            raise LedgerError("The number of orders must be a whole number.")
    elif before is None:
        raise LedgerError(f"I do not know your {LABELS[field].lower()} yet, so I cannot change it. Tell me the amount first.",
                          "यह खर्च मुझे अभी पता नहीं है। पहले उसकी रकम बताइए।")
    elif edit.op == "change_by":
        value = before + (int(edit.value) if field == "volume" else paise(edit.value))
    else:
        value = int((before * (100 + edit.value) / 100).quantize(Decimal(1), ROUND_HALF_UP))
    if value < 0:
        raise LedgerError(f"{LABELS[field]} cannot be below zero.")
    if value > (MAX_VOLUME if field == "volume" else MAX_PAISE):
        raise LedgerError(f"That is too large for {LABELS[field].lower()}. Please check the number.")
    return value


# -----------------------------------------------------------------------------
# Changes
# -----------------------------------------------------------------------------
def _next(ledger: Dict[str, Any]) -> Dict[str, Any]:
    after = copy.deepcopy(ledger)
    after["revision"] += 1
    after["pending"] = None
    return after


def _record(ledger: Dict[str, Any], kind: str, before: Dict[str, Any], changes: List[Dict[str, Any]], scenario: bool) -> None:
    values = dict(current(ledger))
    ledger["history"] = [*ledger["history"], {
        "revision": ledger["revision"], "kind": kind, "scenario": ledger["scenario"] if scenario else None,
        "changes": changes, "before": dict(before), "values": values,
    }][-HISTORY:]


def _differences(before: Dict[str, Any], after: Dict[str, Any], edits: List[Edit] = ()) -> List[Dict[str, Any]]:
    how = {e.field: {"op": e.op, "value": str(e.value)} for e in edits}
    return [{"field": f, "from": before[f], "to": after[f], **how.get(f, {})} for f in FIELDS if before[f] != after[f]]


def _is_repeat(ledger: Dict[str, Any], edit: Edit) -> bool:
    """The same relative change as the last one to this field: a retry or an echo, not a new wish."""
    if edit.op == "set":
        return False
    for entry in reversed(ledger["history"]):
        if entry["kind"] not in ("accepted", "preview"):
            return False
        for change in entry["changes"]:
            if change["field"] == edit.field:
                return change.get("op") == edit.op and Decimal(change["value"]) == edit.value
    return False


def apply_edits(ledger: Dict[str, Any], edits: List[Edit], what_if: bool = False, again: bool = False) -> Dict[str, Any]:
    """Change the open preview, or open one with what_if. Otherwise change the accepted plan.

    Returns the same ledger when nothing changes, so a repeated request never adds a revision.
    """
    if len({e.field for e in edits}) != len(edits):
        raise LedgerError("Please give me one value for each number.")
    edits = [e for e in edits if again or not _is_repeat(ledger, e)]
    in_preview = what_if or ledger["preview"] is not None
    before = dict(current(ledger))
    values = dict(before)
    for edit in edits:
        values[edit.field] = _changed_value(edit.field, values[edit.field], edit)
    changes = _differences(before, values, edits)
    if not changes:
        return ledger

    after = _next(ledger)
    if not in_preview:
        after["undo"] = [*after["undo"], after["baseline"]][-UNDO:]
        after["baseline"] = values
        _record(after, "accepted", before, changes, scenario=False)
        return after

    if after["preview"] is None:
        after["scenario"] += 1
        after["preview"] = {"values": values, "steps": []}
    elif not what_if:
        # A fact we never had is a fact, also while a what-if is open
        for change in changes:
            if after["baseline"][change["field"]] is None:
                after["baseline"][change["field"]] = change["to"]
    after["preview"] = {"values": values, "steps": [*after["preview"]["steps"], before][-UNDO:]}
    _record(after, "preview", before, changes, scenario=True)
    return after


def undo(ledger: Dict[str, Any]) -> Dict[str, Any]:
    """One step back: inside a what-if first, then in the accepted plan."""
    before = dict(current(ledger))
    after = _next(ledger)
    if after["preview"]:
        steps = after["preview"]["steps"]
        after["preview"] = {"values": steps[-1], "steps": steps[:-1]} if len(steps) > 1 else None
        _record(after, "undone", before, _differences(before, current(after)), scenario=True)
    elif after["undo"]:
        after["baseline"] = after["undo"].pop()
        _record(after, "undone", before, _differences(before, after["baseline"]), scenario=False)
    else:
        raise LedgerError("There is nothing to undo.", "वापस करने के लिए कुछ नहीं है।")
    return after


def discard(ledger: Dict[str, Any]) -> Dict[str, Any]:
    if not ledger["preview"]:
        raise LedgerError("No what-if is open. Your saved plan is what you see.", "कोई सिनेरियो खुला नहीं है। आपका सेव किया हुआ प्लान ही दिख रहा है।")
    before = dict(current(ledger))
    after = _next(ledger)
    after["preview"] = None
    _record(after, "discarded", before, _differences(before, after["baseline"]), scenario=True)
    return after


def accept(ledger: Dict[str, Any]) -> Dict[str, Any]:
    if not ledger["preview"]:
        raise LedgerError("No what-if is open, so your plan is already saved.", "कोई सिनेरियो खुला नहीं है। आपका प्लान पहले से सेव है।")
    after = _next(ledger)
    before = after["baseline"]
    after["undo"] = [*after["undo"], before][-UNDO:]
    after["baseline"] = after["preview"]["values"]
    after["preview"] = None
    _record(after, "kept", before, _differences(before, after["baseline"]), scenario=True)
    return after


# -----------------------------------------------------------------------------
# Practice investment offers. Always fictional.
# -----------------------------------------------------------------------------
class Deal(BaseModel):
    model_config = ConfigDict(extra="forbid")

    amount_inr: Decimal = Field(gt=0, le=10**11, allow_inf_nan=False)
    equity_percent: Decimal = Field(gt=0, lt=100, allow_inf_nan=False)


def value_deal(deal: Deal) -> Dict[str, Any]:
    """A simple round where all the money goes into the company for new shares."""
    amount = paise(deal.amount_inr)
    post = int((Decimal(amount) * 100 / deal.equity_percent).quantize(Decimal(1), ROUND_HALF_UP))
    return {"amount": amount, "equity": percent_text(deal.equity_percent), "post": post, "pre": post - amount}


def set_ask(ledger: Dict[str, Any], deal: Deal) -> Dict[str, Any]:
    ask = value_deal(deal)
    if ledger["ask"] == ask:
        return ledger
    after = _next(ledger)
    after["ask"] = ask
    # A new ask is the founder's answer to an open offer
    if after["offers"] and after["offers"][-1]["status"] == "open":
        after["offers"][-1]["status"] = "countered"
    return after


def make_offer(ledger: Dict[str, Any], deal: Deal, why: str) -> Dict[str, Any]:
    after = _next(ledger)
    for offer in after["offers"]:
        if offer["status"] == "open":
            offer["status"] = "replaced"
    after["offers"] = [*after["offers"], {**value_deal(deal), "why": why, "status": "open", "round": len(after["offers"]) + 1}][-10:]
    return after


def answer_offer(ledger: Dict[str, Any], accepted: bool) -> Dict[str, Any]:
    if not ledger["offers"] or ledger["offers"][-1]["status"] != "open":
        raise LedgerError("There is no open practice offer to answer.", "अभी कोई प्रैक्टिस ऑफर खुला नहीं है।")
    after = _next(ledger)
    after["offers"][-1]["status"] = "accepted" if accepted else "declined"
    return after


# -----------------------------------------------------------------------------
# What the screen and the report show
# -----------------------------------------------------------------------------
def _sheet(values: Dict[str, Any]) -> Dict[str, Any]:
    return {"values": values, "result": calculate(values)}


def view(ledger: Dict[str, Any]) -> Dict[str, Any]:
    last = ledger["history"][-1] if ledger["history"] else None
    return {
        "revision": ledger["revision"],
        "baseline": _sheet(ledger["baseline"]),
        "preview": {**_sheet(ledger["preview"]["values"]), "steps": len(ledger["preview"]["steps"])} if ledger["preview"] else None,
        "last": {
            "kind": last["kind"], "revision": last["revision"], "changes": last["changes"],
            "before": _sheet(last["before"]), "after": _sheet(last["values"]),
        } if last else None,
        "history": [
            {"revision": h["revision"], "kind": h["kind"], "scenario": h["scenario"], "changes": h["changes"],
             "contribution": calculate(h["values"])["contribution"]}
            for h in ledger["history"][-12:]
        ],
        "can_undo": bool(ledger["preview"] or ledger["undo"]),
        "ask": ledger["ask"],
        "offers": ledger["offers"],
        "question": ledger["pending"]["say"] if ledger["pending"] else "",
        "story": story(ledger),
    }


def story(ledger: Dict[str, Any]) -> Dict[str, Any]:
    """For the report: the first complete plan, every crisis with the founder's answer to it, and the final plan."""
    accepted = [h for h in ledger["history"] if h["kind"] == "accepted"]
    complete = [h for h in accepted if calculate(h["values"])["contribution"] is not None]
    crises = []
    for number in dict.fromkeys(h["scenario"] for h in ledger["history"] if h["scenario"]):
        steps = [h for h in ledger["history"] if h["scenario"] == number]
        moves = [h for h in steps if h["kind"] == "preview"]
        if not moves:
            continue
        ending = {"kept": "kept", "discarded": "discarded", "undone": "undone"}.get(steps[-1]["kind"], "open")
        crises.append({
            "shock": moves[0]["changes"], "shock_result": calculate(moves[0]["values"]),
            "response": [c for h in moves[1:] for c in h["changes"]],
            "response_result": calculate(moves[-1]["values"]) if len(moves) > 1 else None,
            "ending": ending,
        })
    return {
        "first": _sheet(complete[0]["values"]) if complete else None,
        "crises": crises[-4:],
        "final": _sheet(ledger["baseline"]),
    }


def project_numbers(ledger: Dict[str, Any]) -> Dict[str, float]:
    """The accepted plan in the words the score rules use."""
    plan, facts = ledger["baseline"], {}
    if plan["price"] is not None:
        facts["price_inr"] = plan["price"] / 100
    if all(plan[c] is not None for c in COSTS):
        facts["unit_cost_inr"] = sum(plan[c] for c in COSTS) / 100
    if plan["fixed"] is not None:
        facts["monthly_fixed_cost_inr"] = plan["fixed"] / 100
    if ledger["ask"]:
        facts["ask_inr"] = ledger["ask"]["amount"] / 100
        facts["equity_percent"] = float(ledger["ask"]["equity"])
    return facts
