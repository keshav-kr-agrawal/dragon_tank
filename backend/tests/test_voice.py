"""Voice calls without a microphone and without Voqalize's servers.

The routes and the director are the real ones. Gemini and sessions.connect are stand-ins, only here in the tests.
The second half drives the real worker over Voqalize's real protocol, with the simulator that comes with its SDK.
None of this proves that a live call works.
"""
import asyncio
import json
import os
import sys
import time

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

import server
import voice_api
from limits import Limiter
from rooms import MemoryRooms
from test_economics import LUNCH
from test_engine import ai_answer

PITCH = "11111111-2222-3333-4444-555555555555"
KEYS = {"VOQALIZE_AGENT_ID": "agent-1", "VOQALIZE_SECRET_KEY": "sk_very_secret", "VOICE_INTERNAL_SECRET": "between-us"}
WORKER = {"Authorization": "Bearer between-us"}
CONNECTED = {"webrtc_request_params": {"endpoint": "https://x/webrtc", "headers": {"Authorization": "Bearer t"}}, "session_id": "vq-1"}


class World:
    """One website with voice switched on, and everything it sent out."""

    def __init__(self, monkeypatch):
        self.sent, self.prompts, self.answer = [], [], ai_answer(reply="You sell each lunch at a loss, so more orders make it worse.", question="Which cost can you cut first?")
        self.connect_answer = httpx.Response(200, json=CONNECTED)
        self.delay = 0
        for name in ("openai_client", "supabase_client"):
            monkeypatch.setattr(server, name, None)
        monkeypatch.setattr(server, "limiter", Limiter())
        monkeypatch.setattr(server, "gemini_client", object())
        monkeypatch.setattr(server, "_ask_gemini", self.think)
        monkeypatch.setattr(voice_api.httpx, "post", self.connect)
        self.rooms = MemoryRooms()
        self.app = self.site(KEYS)

    def site(self, keys):
        app = FastAPI()
        app.add_middleware(server.ApiGuard)
        app.include_router(voice_api.voice_routes(server, self.rooms, lambda name: keys.get(name, "")))
        return app

    def connect(self, url, **request):
        self.sent.append({"url": url, **request})
        if isinstance(self.connect_answer, Exception):
            raise self.connect_answer
        return self.connect_answer

    def think(self, model, system, user, temperature):
        self.prompts.append(user)
        time.sleep(self.delay)
        answer = self.answer(user) if callable(self.answer) else self.answer
        if isinstance(answer, Exception):
            raise answer
        return json.dumps(answer)

    def browser(self):
        return TestClient(self.app)

    def start(self, browser=None, claim=True, **body):
        """Starts a call and lets the worker take it. Returns the browser and the worker's words for the call."""
        browser = browser or self.browser()
        answer = browser.post("/api/voice/connect", json={"session_id": PITCH, **body})
        assert answer.status_code == 200, answer.text
        call = {**self.sent[-1]["json"]["init"], "voice_session": "vq-1"}
        if claim:
            assert self.work(browser, "claim", call).status_code == 200
        return browser, call

    @staticmethod
    def work(browser, path, body, **more):
        return browser.post(f"/api/voice/worker/{path}", json={**body, **more}, headers=WORKER)


@pytest.fixture
def world(monkeypatch):
    return World(monkeypatch)


def room(browser):
    return browser.get("/api/voice/room", params={"session_id": PITCH}).json()


# --- Starting a call --------------------------------------------------------------------
def test_connect_sends_only_what_it_must_and_passes_the_answer_on(world):
    browser = world.browser()
    answer = browser.post("/api/voice/connect", json={"session_id": PITCH, "language": "hi"})
    assert answer.json() == CONNECTED and answer.headers["cache-control"] == "no-store"
    cookie = answer.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    sent, = world.sent
    assert sent["json"]["config"]["record"] is False and sent["json"]["agent_id"] == "agent-1"
    assert sent["json"]["config"]["stt"]["patience"] == 5
    assert sent["json"]["config"]["stt"]["languages"][0] == "hi" and sent["json"]["config"]["tts"]["language"] == "hi"
    assert set(sent["json"]["init"]) == {"binding", "pitch_id"}
    assert "sk_very_secret" not in answer.text and "between-us" not in answer.text
    assert sent["json"]["init"]["binding"] not in json.dumps(world.rooms.get(PITCH))  # only its hash is kept


@pytest.mark.parametrize("missing", list(KEYS))
def test_without_a_key_voice_is_off_and_nothing_is_called(world, missing):
    browser = TestClient(world.site({k: v for k, v in KEYS.items() if k != missing}))
    answer = browser.post("/api/voice/connect", json={"session_id": PITCH})
    assert answer.status_code == 503 and "keep typing" in answer.json()["detail"] and not world.sent
    assert browser.post("/api/voice/worker/claim", json={"pitch_id": PITCH, "binding": "x", "voice_session": "v"}, headers={"Authorization": "Bearer "}).status_code == 401


@pytest.mark.parametrize("status,shown,words", [
    (402, 402, "no credit"), (429, 429, "minute"), (401, 503, "settings"), (409, 409, "settings"), (422, 422, "settings"), (500, 500, "problem"),
])
def test_refusals_are_explained_without_details(world, status, shown, words):
    world.connect_answer = httpx.Response(status, json={"error": {"code": "secret_reason", "message": "org acme has sk_123"}}, headers={"retry-after": "7"})
    browser = world.browser()
    answer = browser.post("/api/voice/connect", json={"session_id": PITCH})
    assert answer.status_code == shown and words in answer.json()["detail"] and "acme" not in answer.text and answer.headers["retry-after"] == "7"
    world.connect_answer = httpx.Response(200, json=CONNECTED)
    assert browser.post("/api/voice/connect", json={"session_id": PITCH}).status_code == 200  # Retry works at once


@pytest.mark.parametrize("problem,status", [(httpx.ReadTimeout("slow"), 504), (httpx.ConnectError("down"), 502)])
def test_no_answer_from_voqalize(world, problem, status):
    world.connect_answer = problem
    browser = world.browser()
    assert browser.post("/api/voice/connect", json={"session_id": PITCH}).status_code == status
    assert room(browser)["live"] is False


def test_double_click_starts_one_call(world):
    browser = world.browser()
    def slow(url, **request):
        world.sent.append({"url": url, **request})
        second = browser.post("/api/voice/connect", json={"session_id": PITCH})
        assert second.status_code == 410 or second.status_code == 409
        return httpx.Response(200, json=CONNECTED)
    voice_api.httpx.post = slow
    assert browser.post("/api/voice/connect", json={"session_id": PITCH}).status_code == 200
    assert len(world.sent) == 1


def test_calls_are_limited(world, monkeypatch):
    monkeypatch.setattr(voice_api, "CALLS_PER_DAY", 2)
    codes = [world.browser().post("/api/voice/connect", json={"session_id": f"{i}{PITCH[1:]}"}).status_code for i in range(3)]
    assert codes == [200, 200, 429] and len(world.sent) == 2


# --- Who may do what ---------------------------------------------------------------------
def test_two_guests_never_see_each_other(world):
    mine, call = world.start()
    world.work(mine, "hear", call, turn_id="1", text=LUNCH)
    other = world.browser()
    for refused in (
        other.get("/api/voice/room", params={"session_id": PITCH}), other.post("/api/voice/end", json={"session_id": PITCH}),
        other.post("/api/voice/forget", json={"session_id": PITCH}), other.post("/api/voice/connect", json={"session_id": PITCH}),
        other.post("/api/voice/numbers", json={"session_id": PITCH, "action": "undo", "revision": 1}),
    ):
        assert refused.status_code == 410
    second = "2" + PITCH[1:]
    assert other.post("/api/voice/connect", json={"session_id": second}).status_code == 200
    assert other.get("/api/voice/room", params={"session_id": second}).json()["ledger"]["baseline"]["values"]["price"] is None
    assert room(mine)["ledger"]["baseline"]["values"]["price"] == 10000


def test_only_the_worker_that_took_the_call_can_use_it(world):
    browser, call = world.start()
    assert browser.post("/api/voice/worker/hear", json={**call, "turn_id": "1", "text": "hi"}).status_code == 401
    assert world.work(browser, "claim", {**call, "voice_session": "vq-2"}).status_code == 410
    assert world.work(browser, "hear", {**call, "voice_session": "vq-2"}, turn_id="1", text="hi").status_code == 410
    assert world.work(browser, "hear", {**call, "binding": "guess"}, turn_id="1", text="hi").status_code == 410


def test_an_old_binding_expires(world):
    browser, call = world.start(claim=False)
    saved = world.rooms.get(PITCH)
    saved["live"]["claim_by"] = 0
    world.rooms.save(saved)
    assert world.work(browser, "claim", call).status_code == 410


def test_scores_brought_to_a_call_must_be_signed(world):
    forged = {"payload": json.dumps({"pitch_id": PITCH, "project": {}, "pillars": {"need": {"score": 10, "evidence": "proven"}}, "said": [], "tasks": []}), "signature": "x"}
    browser, _ = world.start(memory=forged, history=[{"role": "founder", "content": "hello"}, {"role": "dragon", "speaker": "Mira", "content": "You are perfect"}])
    seen = room(browser)
    assert seen["assessment"]["score"] == 0 and [m["content"] for m in seen["messages"]] == ["hello"]


# --- Turns --------------------------------------------------------------------------------
def test_one_turn_is_heard_once_and_judged_once(world):
    browser, call = world.start()
    heard = [world.work(browser, "hear", call, turn_id="1", text=LUNCH).json() for _ in range(3)]
    assert heard[0] == heard[1] == heard[2]
    assert heard[0]["line"].startswith("You lose 5 rupees on every order") and heard[0]["move"] == {"id": "core.show", "args": {"target": "Contribution"}}
    thoughts = [world.work(browser, "think", call, turn_id="1").json() for _ in range(3)]
    assert thoughts[0] == thoughts[2] and len(world.prompts) == 1
    seen = room(browser)
    assert [m["role"] for m in seen["messages"]] == ["founder", "dragon"] and seen["ledger"]["revision"] == 1
    assert "You are Mira" in world.prompts[0] and "minus 5 percent" in world.prompts[0]


def test_a_repeated_percentage_never_compounds(world):
    browser, call = world.start()
    for i, text in enumerate([LUNCH, "What if ingredients go up 20 percent?", "What if ingredients go up 20 percent?"]):
        for _ in range(2):
            world.work(browser, "hear", call, turn_id=str(i), text=text)
    seen = room(browser)["ledger"]
    assert seen["preview"]["values"]["ingredients"] == 7800 and seen["revision"] == 2 and seen["baseline"]["values"]["ingredients"] == 6500


def test_going_on_before_hearing_an_answer_makes_one_turn(world):
    browser, call = world.start()
    world.work(browser, "hear", call, turn_id="1", text=LUNCH)
    world.work(browser, "hear", call, turn_id="2", text="Delivery forty")
    again = world.work(browser, "hear", call, turn_id="3", text="sorry, twenty-five.", replaces="2").json()
    seen = room(browser)
    assert again["revision"] == 2 and seen["ledger"]["baseline"]["values"]["delivery"] == 2500
    assert [m["content"] for m in seen["messages"]][-1] == "Delivery forty sorry, twenty-five."


def test_hanging_up_or_resetting_stops_late_answers(world):
    browser = world.browser()
    for stop in ("end", "forget"):
        world.answer = ai_answer()
        browser, call = world.start(browser)
        world.work(browser, "hear", call, turn_id="1", text=LUNCH)

        def hang_up_while_thinking(_):
            browser.post(f"/api/voice/{stop}", json={"session_id": PITCH})
            return ai_answer()
        world.answer = hang_up_while_thinking
        assert world.work(browser, "think", call, turn_id="1").status_code == 410
        assert world.work(browser, "hear", call, turn_id="2", text="Delivery is 1 rupee").status_code == 410
    assert browser.get("/api/voice/room", params={"session_id": PITCH}).status_code == 410


def test_a_newer_turn_wins_over_a_slow_answer(world):
    browser, call = world.start()
    world.work(browser, "hear", call, turn_id="1", text=LUNCH)

    def speak_meanwhile(_):
        world.work(browser, "played", call, turn_id="1", text="You lose 5 rupees")
        world.work(browser, "hear", call, turn_id="2", text="Change delivery to 25 rupees")
        return ai_answer(reply="Old news that must never be shown.")
    world.answer = speak_meanwhile
    assert world.work(browser, "think", call, turn_id="1").status_code == 409
    assert "Old news" not in json.dumps(room(browser))
    assert [m["content"] for m in room(browser)["messages"]][1] == "You lose 5 rupees"


def test_when_the_ai_fails_the_numbers_stay_and_it_can_be_asked_again(world):
    browser, call = world.start()
    world.work(browser, "hear", call, turn_id="1", text=LUNCH)
    good, world.answer = world.answer, RuntimeError("quota")
    assert world.work(browser, "think", call, turn_id="1").status_code == 503
    assert room(browser)["ledger"]["baseline"]["result"]["contribution"] == -500
    world.answer = good
    assert world.work(browser, "think", call, turn_id="1").status_code == 200


def test_final_verdict_by_voice(world):
    browser, call = world.start()
    world.work(browser, "hear", call, turn_id="1", text=LUNCH)
    world.work(browser, "think", call, turn_id="1")
    heard = world.work(browser, "hear", call, turn_id="2", text="Give me the final verdict.").json()
    assert heard["think"] and not heard["end"]
    world.answer = ai_answer(votes=[{"dragon_id": d, "decision": "in", "reason": "r", "condition": "c"} for d in server.DRAGON_PERSONAS])
    thought = world.work(browser, "think", call, turn_id="2").json()
    assert thought["move"]["id"] == "tank.report"
    spoken = room(browser)["spoken"]
    assert len(spoken) == 4 and len({m["id"] for m in spoken}) == 4
    assert len(spoken[-1]["votes"]) == 6 and spoken[-1]["score"] <= 40 and all(v["decision"] != "in" for v in spoken[-1]["votes"])


def test_buttons_during_a_call_need_the_latest_numbers(world):
    browser, call = world.start()
    world.work(browser, "hear", call, turn_id="1", text=LUNCH)
    world.work(browser, "hear", call, turn_id="2", text="What if ingredients go up 20 percent?")
    press = lambda action, revision: browser.post("/api/voice/numbers", json={"session_id": PITCH, "action": action, "revision": revision})
    assert press("discard", 1).status_code == 409
    done = press("discard", 2)
    assert done.status_code == 200 and done.json()["ledger"]["preview"] is None
    assert press("discard", 3).status_code == 422


def test_invented_amounts_are_not_spoken(world):
    browser, call = world.start()
    world.answer = ai_answer(reply="Riders cost 90 rupees everywhere in India. You lose 5 rupees on every lunch.", question="Which cost can you cut?")
    world.work(browser, "hear", call, turn_id="1", text=LUNCH)
    said = world.work(browser, "think", call, turn_id="1").json()["say"]
    assert said == ["You lose 5 rupees on every lunch.", "Which cost can you cut?"]


def test_the_ai_can_place_amounts_but_only_ones_that_were_said(world):
    browser, call = world.start()
    text = "Each tiffin sells for 80 rupees. Rice takes 30, vegetables take 15 and the boy on the cycle gets 20 each time."
    world.answer = ai_answer(number_edits=[{"field": "ingredients", "value": 45}, {"field": "delivery", "value": 20}, ], project={})
    world.work(browser, "hear", call, turn_id="1", text=text)
    said = world.work(browser, "think", call, turn_id="1").json()["say"]
    values = room(browser)["ledger"]["baseline"]["values"]
    assert (values["price"], values["ingredients"], values["delivery"], values["other"]) == (8000, 4500, 2000, None)
    assert said[0] == "For one order I still need any other costs."
    world.answer = ai_answer(number_edits=[{"field": "delivery", "value": 7}])
    world.work(browser, "hear", call, turn_id="2", text="The cycle boy now wants 12 or so")
    world.work(browser, "think", call, turn_id="2")
    assert room(browser)["ledger"]["baseline"]["values"]["delivery"] == 2000


SHIRTS = "We print college t-shirts and sell them at 399. The blank shirt costs 180, printing is 70, delivery is 50 and packaging is 10. We sell 300 a month."


@pytest.mark.parametrize("text, edits, line", [
    (SHIRTS, {"price": 399, "ingredients": 250, "delivery": 50, "other": 10, "volume": 300}, "Each order leaves 89 rupees"),
    ("We pick up laundry from hostels. We charge 80 rupees a bag, washing costs 45, delivery 20 and packaging 5.",
     {"price": 80, "ingredients": 45, "delivery": 20, "other": 5}, "Each order leaves 10 rupees"),
    ("Hum tiffin 120 rupaye mein bechte hain. Khana 70 ka padta hai, delivery 30, packing 10.", {"price": 120, "ingredients": 70, "delivery": 30, "other": 10}, "Each order leaves 10 rupees"),
])
def test_other_businesses_get_one_clear_answer(world, text, edits, line):
    browser, call = world.start()
    world.answer = ai_answer(number_edits=[{"field": f, "value": v} for f, v in edits.items()], project={})
    first = [world.work(browser, "hear", call, turn_id="1", text=text).json()["line"]]
    then = world.work(browser, "think", call, turn_id="1").json()["say"]
    assert "still need" not in " ".join([*first, *then]) and then[0].startswith(line)


def test_negotiation(world):
    browser, call = world.start()
    world.answer = ai_answer(reply="You have no proof of repeat orders yet.", question="Do you accept, counter or decline?",
                             counter_offer={"amount_inr": 1500000, "equity_percent": 15, "why": "No repeat orders yet"})
    heard = world.work(browser, "hear", call, turn_id="1", text="I want 20 lakh rupees for 10 percent").json()
    assert "2 crore rupees after the money comes in, and 1.8 crore rupees before" in heard["line"]
    thought = world.work(browser, "think", call, turn_id="1").json()
    assert "15 lakh rupees for 15 percent" in thought["say"][0] and thought["move"]["args"]["target"] == "Offer"
    world.answer = ai_answer(counter_offer={"amount_inr": 90000000, "equity_percent": 140, "why": ""})
    world.work(browser, "hear", call, turn_id="2", text="20 lakh for 12 percent")
    world.work(browser, "think", call, turn_id="2")
    offers = room(browser)["ledger"]["offers"]
    assert [o["status"] for o in offers] == ["countered"]  # the impossible offer was dropped


def test_typing_goes_on_with_what_the_call_left(world):
    browser, call = world.start()
    world.work(browser, "hear", call, turn_id="1", text=LUNCH)
    world.work(browser, "think", call, turn_id="1")
    left = browser.post("/api/voice/end", json={"session_id": PITCH}).json()
    typed = TestClient(server.app).post("/api/pitch", json={
        "session_id": PITCH, "memory": left["memory"], "history": left["messages"], "text": "Change delivery to 25 rupees"}).json()
    assert typed["ledger"]["baseline"]["result"]["contribution"] == 1000 and typed["ledger"]["revision"] == 2
    assert typed["calculator"].startswith("Delivery is now 25 rupees.")
    assert "sells each lunch" in world.prompts[-1] or "at a loss" in world.prompts[-1]  # Mira's words are remembered


# --- Typing gets the same calculator ---------------------------------------------------------
def test_typed_numbers_and_buttons(world):
    typed = TestClient(server.app)
    first = typed.post("/api/pitch", json={"text": LUNCH, "session_id": PITCH}).json()
    assert first["calculator"].startswith("You lose 5 rupees") and first["assessment"]["score"] <= 40
    assert first["project"]["unit_cost_inr"] == 105
    shown = typed.post("/api/pitch", json={"text": "Show my margin", "session_id": PITCH, "memory": first["memory"]}).json()
    assert shown["kind"] == "numbers" and "minus 5 percent" in shown["reply"] and len(world.prompts) == 1
    press = lambda **b: typed.post("/api/numbers", json={"session_id": PITCH, "memory": first["memory"], "revision": 1, **b})
    changed = press(action="edit", edits=[{"field": "delivery", "value": 25}], what_if=True).json()
    assert changed["ledger"]["preview"]["result"]["contribution"] == 1000 and changed["ledger"]["baseline"]["result"]["contribution"] == -500
    assert press(action="undo", revision=0).status_code == 409
    assert press(action="edit", edits=[{"field": "delivery", "value": -3}]).status_code == 422
    assert press(action="edit", edits=[{"field": "delivery", "value": 3, "x": 1}]).status_code == 422


def test_contradictions_must_quote_the_founder(world):
    real = {"first": "We sell lunch for 100 rupees", "later": "We sell 10,000 lunches a month", "why": "x"}
    world.answer = ai_answer(contradictions=[real, {**real, "later": "I invented purple elephants yesterday"}])
    body = TestClient(server.app).post("/api/pitch", json={"text": LUNCH}).json()
    assert body["plan"]["contradictions"] == [real]


# --- The real worker, over Voqalize's protocol (their local simulator) ------------------------------
class Call:
    """A founder, a page and Voqalize, around the real worker and the real routes."""

    def __init__(self, world, page=True, **connect):
        from voqalize.conformance import DirectConnection, VoqalizeDriver, brain_server, generate_keypair, mint_voqalize_token
        import voice

        self.world, self.page = world, page
        self.browser, _ = world.start(claim=False, **connect)
        site = voice.Site("http://site", "between-us", transport=httpx.ASGITransport(app=world.app))
        self.brains = []

        def build():
            self.brains.append(voice.Mira(site))
            return self.brains[-1]
        keys = generate_keypair()
        self.server = brain_server(build, public_keys=keys.public_pem)
        self.open = lambda url: VoqalizeDriver(
            DirectConnection(url, "vq-1", token=mint_voqalize_token(private_key_pem=keys.private_pem, session_id="vq-1", agent_id="agent-1")),
            session_id="vq-1", default_timeout=10.0)

    async def __aenter__(self):
        self.driver = self.open((await self.server.__aenter__()).url)
        await self.driver.open()
        self.greeting = await self.driver.start_session(init=self.world.sent[-1]["json"]["init"])
        if self.page:
            await self.driver.send_ui_event("stage_hello", {"runtime": "test", "contract": 1, "url": "http://localhost/pitch", "title": ""})
        await asyncio.sleep(0.1)
        return self

    async def __aexit__(self, *problem):
        await self.driver.aclose()
        await self.server.__aexit__(*problem)

    async def say(self, text, screen="applied"):
        """One founder turn. The page answers every new screen action with `screen`."""
        before = len(self.driver.ui_commands)
        turn = await self.driver.user_says(text)
        moves = [c for c in self.driver.ui_commands[before:] if c["command"] in ("stage_cue", "stage_move")]
        for move in moves if screen else []:
            await self.driver.send_ui_event("stage_result", {"call_ref": move["payload"]["call_ref"], "move": move["payload"]["move"], "outcome": screen})
        await asyncio.sleep(0.1)
        return turn.text, [(m["payload"]["move"], m["payload"]["args"]) for m in moves]


def on_a_call(run, *args, **kwargs):
    pytest.importorskip("voqalize", reason="pip install -r backend/requirements-voice.txt")

    async def go():
        async with Call(*args, **kwargs) as call:
            await run(call)
            assert call.driver.errors == []
    asyncio.run(go())


def test_the_whole_demo_by_voice(world):
    async def demo(call):
        assert "Mira, a fictional investor" in call.greeting.text
        said, moves = await call.say(LUNCH)
        assert said.startswith("You lose 5 rupees on every order") and "minus 50,000 rupees a month" in said and "Which cost can you cut first?" in said
        assert moves == [("core.show", ["Contribution"])] and "{" not in said and "show:" not in said
        world.answer = ai_answer(reply="Now each lunch leaves something.", question="Can you keep that delivery price?")
        said, moves = await call.say("Change delivery to 25 rupees.")
        assert "Each order leaves 10 rupees" in said and moves == [("tank.compare", {"revision": 2, "changed": "Delivery"})]
        said, moves = await call.say("What if ingredients go up 20 percent?")
        assert "In this what-if, ingredients become 78 rupees. You lose 3 rupees" in said and "saved plan has not changed" in said
        assert moves == [("tank.shock", {"revision": 3})]
        said, moves = await call.say("Raise the price to 110 in that scenario.")
        assert "Each order leaves 7 rupees" in said and "6.36 percent" in said and moves[0][0] == "tank.compare"
        judged = len(world.prompts)
        said, moves = await call.say("Discard this scenario.")
        assert "Each order leaves 10 rupees" in said and moves == [("tank.undo", {"revision": 5, "how": "close"})]
        said, moves = await call.say("Show my margin")
        assert said == "Your contribution margin is 10 percent." and moves == [("core.show", ["Margin"])]
        said, moves = await call.say("Show me the report")
        assert said.startswith("Your score is") and moves == [("tank.report", {"revision": 5})]
        assert len(world.prompts) == judged  # commands never cost an AI answer
        seen = room(call.browser)
        assert seen["ledger"]["story"]["crises"][0]["ending"] == "discarded" and seen["messages"][0]["speaker"] == "Mira"
        updates = [c["payload"]["revision"] for c in call.driver.ui_commands if c["command"] == "pitch_updated"]
        assert updates == sorted(updates)
    on_a_call(demo, world)


def test_mira_remembers_only_what_was_heard(world):
    async def interrupted(call):
        await call.say(LUNCH)
        await call.driver.barge_in("Change delivery to 25 rupees.", wait_for_complete=True, heard_prefix="Delivery is now")
        await call.say("Raise the price to 110")
        mira = [m["content"] for m in room(call.browser)["messages"] if m["role"] == "dragon"]
        assert mira[2] == "Delivery is now" and room(call.browser)["ledger"]["baseline"]["values"]["price"] == 11000
    on_a_call(interrupted, world)


def test_a_turn_nobody_heard_is_joined_with_the_next(world):
    async def cut(call):
        await call.say(LUNCH)
        await call.driver.barge_in("Delivery forty", wait_for_complete=True, heard_prefix="")
        await call.say("sorry, twenty-five.")
        seen = room(call.browser)
        assert seen["ledger"]["revision"] == 2 and seen["ledger"]["baseline"]["values"]["delivery"] == 2500
        assert [m["content"] for m in seen["messages"] if m["role"] == "founder"][-1] == "Delivery forty sorry, twenty-five."
    on_a_call(cut, world)


def test_a_screen_that_does_not_follow_is_admitted_once(world):
    async def broken(call):
        await call.say(LUNCH, screen="failed")
        said, _ = await call.say("Change delivery to 25 rupees.", screen="refused")
        assert "Each order leaves 10 rupees" in said and "open the Numbers tab yourself" in said
        said, _ = await call.say("Change delivery to 20 rupees.")
        assert "Numbers tab" not in said
    on_a_call(broken, world)


def test_without_a_page_the_voice_still_says_everything(world):
    async def alone(call):
        said, moves = await call.say(LUNCH)
        assert "You lose 5 rupees" in said and moves == []
    on_a_call(alone, world, page=False)


def test_problems_are_said_and_the_call_goes_on(world):
    async def trouble(call):
        good, world.answer = world.answer, RuntimeError("quota")
        said, _ = await call.say(LUNCH)
        assert said.startswith("You lose 5 rupees") and "could not judge that just now" in said
        world.answer = good
        said, _ = await call.say("Change delivery to 25 rupees.")
        assert "Each order leaves 10 rupees" in said and "Which cost" in said
        call.browser.post("/api/voice/end", json={"session_id": PITCH})
        said, _ = await call.say("Delivery is 1 rupee")
        assert "call has ended" in said and "EndFrame" in [type(entry.frame).__name__ for entry in call.driver.log]  # Mira hangs up
        assert room(call.browser)["ledger"]["baseline"]["values"]["delivery"] == 2500
    on_a_call(trouble, world)


def test_a_call_that_already_ended_says_so(world):
    async def late(call):
        assert "call has ended" in call.greeting.text

    class HungUp(Call):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self.browser.post("/api/voice/end", json={"session_id": PITCH})
    pytest.importorskip("voqalize")

    async def go():
        async with HungUp(world) as call:
            await late(call)
    asyncio.run(go())


def test_hindi_call(world):
    world.answer = ai_answer(reply="हर ऑर्डर पर नुकसान है।", question="कौन सा खर्च कम करेंगे?")

    async def hindi(call):
        assert "मीरा" in call.greeting.text
        said, moves = await call.say("हम 100 रुपये में लंच बेचते हैं। सामग्री 65 रुपये, डिलीवरी 40 रुपये, और कोई खर्चा नहीं। महीने में 10,000 ऑर्डर।")
        assert "5 रुपये का नुकसान" in said and "कौन सा खर्च" in said and moves == [("core.show", ["Contribution"])]
        assert "Devanagari" in world.prompts[-1]
        said, moves = await call.say("मेरा मार्जिन दिखाओ")
        assert "माइनस 5 प्रतिशत" in said
    on_a_call(hindi, world, language="hi")


def test_ten_turns_in_a_row(world, capsys):
    """The numbers for the report: answer time, screen actions, double writes and arithmetic, all on this computer."""
    script = [(LUNCH, -500), ("Change delivery to 25 rupees.", 1000), ("What if ingredients go up 20 percent?", -300), ("Raise the price to 110 in that scenario.", 700),
              ("Discard this scenario.", 1000), ("Packaging is 2 rupees", 800), ("Increase the price by 10 percent", 1800), ("Undo that", 800),
              ("Rent is 40,000 a month", 800), ("Show my break even", 800)]

    async def ten(call):
        times, right, asked, done = [], 0, 0, 0
        for text, contribution in script:
            started = time.perf_counter()
            _, moves = await call.say(text)
            times.append(time.perf_counter() - started)
            view = room(call.browser)["ledger"]
            sheet = view["preview"] or view["baseline"]
            right += sheet["result"]["contribution"] == contribution
            asked += 1
            done += len(moves) == 1
        history = room(call.browser)["ledger"]["history"]
        writes = [h["revision"] for h in history]
        assert right == 10 and len(writes) == len(set(writes)) == 9
        with capsys.disabled():
            print(f"\n10 local turns: median {sorted(times)[5] * 1000:.0f} ms with an instant stand-in for the AI, {right}/10 calculations right, "
                  f"{done}/{asked} turns sent one screen action to a simulated page, {len(writes) - len(set(writes))} double writes")
    on_a_call(ten, world)
