# Generated from scene.json by `voqalize stage gen`. Do not edit — regenerate with:
#   voqalize stage gen scene.json --py backend/stage_gen.py --ts frontend/components/voice/scene.gen.ts
"""The moves of dragon_tank, from its Stage Spec."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

from voqalize.sdk.stage import Move, MoveClass, MoveSet, StageSpec, load_spec

#: The spec itself, carried here so the brain never reads the JSON at run
#: time (and a deploy that ships this file ships the spec with it).
SPEC: StageSpec = load_spec(
    '{"id":"dragon_tank","moves":[{"args":[{"enum":["Contribution","Margin","Monthly","Break-even","Price","Ingredients","Delivery","Other costs","Orders","Fixed costs","Offer"],"name":"target"}],"class":"look","id":"core.show","say":"{show: Contribution} rings one number of the pitch.","verb":"show"},{"args":[{"name":"revision","type":"integer"},{"name":"changed","optional":true}],"class":"look","id":"tank.compare"},{"args":[{"name":"revision","type":"integer"}],"claims":["I am opening the what-if"],"class":"reversible","id":"tank.shock"},{"args":[{"name":"revision","type":"integer"},{"enum":["back","close"],"name":"how"}],"claims":["I am closing the what-if"],"class":"reversible","id":"tank.undo"},{"args":[{"name":"revision","type":"integer"}],"class":"look","id":"tank.report"}],"stage":1}'
)
#: The spec's hash: a page reading another spec reports a different one.
SPEC_SHA256 = "1f9fc961f7e3b38f8fb210d700b2d623b9fe2a5c36d82f9d238e89bcd2949379"


class ShowArgs(BaseModel):
    """The arguments of ``core.show``."""

    target: Literal["Contribution", "Margin", "Monthly", "Break-even", "Price", "Ingredients", "Delivery", "Other costs", "Orders", "Fixed costs", "Offer"]


class CompareArgs(BaseModel):
    """The arguments of ``tank.compare``."""

    revision: int
    changed: str | None = None


class ShockArgs(BaseModel):
    """The arguments of ``tank.shock``."""

    revision: int


class UndoArgs(BaseModel):
    """The arguments of ``tank.undo``."""

    revision: int
    how: Literal["back", "close"]


class ReportArgs(BaseModel):
    """The arguments of ``tank.report``."""

    revision: int


SHOW = Move(
    id="core.show",
    verb="show",
    cls=MoveClass.LOOK,
    args=("target",),
    say="{show: Contribution} rings one number of the pitch.",
)

COMPARE = Move(
    id="tank.compare",
    verb=None,
    cls=MoveClass.LOOK,
    args=(
        "revision",
        "changed",
    ),
)

SHOCK = Move(
    id="tank.shock",
    verb=None,
    cls=MoveClass.REVERSIBLE,
    args=("revision",),
    claims=("I am opening the what-if",),
)

UNDO = Move(
    id="tank.undo",
    verb=None,
    cls=MoveClass.REVERSIBLE,
    args=(
        "revision",
        "how",
    ),
    claims=("I am closing the what-if",),
)

REPORT = Move(
    id="tank.report",
    verb=None,
    cls=MoveClass.LOOK,
    args=("revision",),
)

MOVES = MoveSet(
    (
        SHOW,
        COMPARE,
        SHOCK,
        UNDO,
        REPORT,
    )
)

#: The line each cue is taught with, in the spec's order.
PROMPT_LINES: tuple[str, ...] = ("{show: Contribution} rings one number of the pitch.",)
