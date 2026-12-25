"""TEST ONLY. Never deploy this file.

Runs the real website server and the real voice worker, so a real browser can hold a whole call without a Voqalize
account and without cost. Three things are stand-ins: the AI, Voqalize's sessions.connect, and Voqalize's media machine.
The last one is a real WebRTC peer that passes the browser's messages to Voqalize's own simulator (voqalize.conformance),
which drives the worker. Nobody can be heard: the tests say what the founder says with POST /fake/ctl/say.

    pip install aiortc        (besides backend/requirements.txt and backend/requirements-voice.txt)
    python tests/voice/bridge.py [port]
"""
import asyncio
import contextlib
import json
import os
import sys
import time
import uuid
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[2] / "backend"
sys.path[:0] = [str(BACKEND), str(BACKEND / "tests")]
os.environ.update(VOQALIZE_AGENT_ID="agent-1", VOQALIZE_SECRET_KEY="sk_test", VOICE_INTERNAL_SECRET="only-for-this-test",
                  SIGNING_SECRET="only-for-this-test", SUPABASE_URL="", SUPABASE_SECRET_KEY="", GEMINI_API_KEY="", OPENAI_API_KEY="")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000

import httpx  # noqa: E402
import uvicorn  # noqa: E402
from aiortc import RTCConfiguration, RTCPeerConnection, RTCSessionDescription  # noqa: E402
from aiortc.mediastreams import AudioStreamTrack  # noqa: E402
from fastapi import Request, Response  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from voqalize.conformance import DirectConnection, VoqalizeDriver, brain_server, generate_keypair, mint_voqalize_token  # noqa: E402

import server  # noqa: E402
import voice  # noqa: E402
import voice_api  # noqa: E402
from test_engine import ai_answer  # noqa: E402

# What the tests can change, and what they can look at
control = {"mode": "ok", "delay": 0.3, "connects": 0, "screen": [], "sends": [], "back": 0}
calls: dict = {}
keys = generate_keypair()
brain_url = ""


def stand_in_ai(model, system, user, temperature):
    time.sleep(control["delay"])
    more = {}
    if "counter_offer" in user:
        more["counter_offer"] = {"amount_inr": 1500000, "equity_percent": 15, "why": "No repeat orders yet"}
    if "FINAL VERDICT" in user:
        more["votes"] = [{"dragon_id": d, "decision": "out", "reason": "No proof of repeat orders.", "condition": "Show repeat orders."}
                         for d in server.DRAGON_PERSONAS]
    return json.dumps(ai_answer(reply="More orders will not fix a loss on each one.", question="Which cost can you cut first?", **more))


server.gemini_client = object()
server._ask_gemini = stand_in_ai


def stand_in_connect(url, json=None, headers=None, timeout=None):
    assert url == voice_api.SESSIONS_CONNECT and headers == {"Authorization": "Bearer sk_test"}
    control["connects"] += 1
    if control["mode"] == "slow":
        time.sleep(2)
    if control["mode"] == "timeout":
        raise httpx.ReadTimeout("test")
    if control["mode"] == "credit":
        return httpx.Response(402, json={"error": {"code": "credit"}})
    call_id = f"call-{uuid.uuid4().hex[:8]}"
    calls[call_id] = {"init": json["init"]}
    endpoint = "http://localhost:9/nobody" if control["mode"] == "unreachable" else f"http://localhost:{PORT}/fake/{call_id}"
    return httpx.Response(200, json={"webrtc_request_params": {"endpoint": endpoint, "headers": {"Authorization": "Bearer tok"}}, "session_id": call_id})


class OnlyConnect:
    """voice_api uses httpx for this one request"""

    post = staticmethod(stand_in_connect)

    def __getattr__(self, name):
        return getattr(httpx, name)


voice_api.httpx = OnlyConnect()
app = server.app
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def tell(call, kind, data=None):
    if call["channel"].readyState == "open":
        call["channel"].send(json.dumps({"id": uuid.uuid4().hex[:8], "label": "rtvi-ai", "type": kind, "data": data}))


async def begin(call_id, call):
    """The browser is ready: connect the worker and let Mira greet."""
    token = mint_voqalize_token(private_key_pem=keys.private_pem, session_id=call_id, agent_id="agent-1")
    call["lock"] = asyncio.Lock()
    call["driver"] = driver = VoqalizeDriver(DirectConnection(brain_url, call_id, token=token), session_id=call_id, default_timeout=15.0)
    await driver.open()

    async def pass_on():
        sent = 0
        while not call.get("hung"):
            for command in driver.ui_commands[sent:]:
                sent += 1
                control["sends"].append(command)
                tell(call, "ui-command", command)
            if any(type(entry.frame).__name__ == "EndFrame" for entry in driver.log):  # Mira hangs up
                await asyncio.sleep(0.6)
                call["channel"].send(json.dumps({"type": "signalling", "message": {"type": "peerLeft"}}))
                await asyncio.sleep(0.2)
                call["hung"] = True
                await call["peer"].close()
            await asyncio.sleep(0.02)

    call["pump"] = asyncio.create_task(pass_on())
    greeting = await driver.start_session(init=call["init"])
    tell(call, "bot-ready", {"version": "2.0.0", "about": {}})
    await asyncio.sleep(0.2)
    await speak(call, greeting.text)


async def speak(call, text):
    tell(call, "bot-started-speaking")
    for sentence in filter(None, (s.strip(" .") for s in text.replace("।", ".").split(". "))):
        tell(call, "bot-output", {"text": f"{sentence}.", "spoken": True, "aggregated_by": "sentence"})
        await asyncio.sleep(0.12)
    await asyncio.sleep(0.1)
    tell(call, "bot-stopped-speaking")


async def turn(call, text, typed=False):
    async with call["lock"]:
        if not typed:
            tell(call, "user-started-speaking")
            tell(call, "user-transcription", {"text": text, "final": True, "timestamp": "", "user_id": ""})
            tell(call, "user-stopped-speaking")
        driver, before = call["driver"], set(call["driver"].turns)
        # The worker speaks in two parts: the sums, then the judgement. Play each one when it comes.
        answer = asyncio.create_task(driver.user_says(text, quiet_for=control["delay"] + 0.25))
        played = 0
        while True:
            finished = answer.done()
            units = [unit for turn_id in driver.turns if turn_id not in before for unit in driver.turns[turn_id].units]
            if played < len(units) and units[played].ended:
                await speak(call, units[played].text)
                played += 1
            elif finished:
                break
            await asyncio.sleep(0.01)
        await answer


@app.get("/fake/ctl/state")
async def state():
    last = list(calls.values())[-1] if calls else {}
    return {**{k: control[k] for k in ("connects", "screen", "sends", "back")}, "hung": last.get("hung", False)}


@app.post("/fake/ctl/{what}")
async def command(what: str, req: Request):
    body, last = await req.json(), list(calls.values())[-1] if calls else {}
    if what == "say":
        await turn(last, body["text"])
    if what == "set":
        control.update(body)
    if what == "drop":  # the line goes dead. With {"gone": true} the call cannot be picked up again.
        last.update(body)
        await last["peer"].close()
    return {}


@app.patch("/fake/{call_id}")
async def candidates(call_id: str):
    return {"status": "success"}


@app.post("/fake/{call_id}")
async def offer(call_id: str, req: Request):
    assert req.headers.get("authorization") == "Bearer tok"
    call = calls[call_id]
    if call.get("gone"):
        return Response('{"error": "gone"}', 410)
    body = await req.json()
    peer = RTCPeerConnection(RTCConfiguration(iceServers=[]))
    peer.addTrack(AudioStreamTrack())
    call["peer"] = peer

    @peer.on("datachannel")
    def opened(channel):
        control["back"] += "driver" in call
        call["channel"] = channel

        @channel.on("message")
        def heard(raw):
            try:
                message = json.loads(raw)
            except ValueError:
                return  # keep-alive
            kind, data = message.get("type"), message.get("data") or {}
            if kind == "client-ready":
                call["task"] = asyncio.create_task(begin(call_id, call))
            elif kind == "ui-event":
                control["screen"].append(data)
                call.setdefault("jobs", []).append(asyncio.create_task(call["driver"].send_ui_event(data["event"], data.get("payload"))))
            elif kind == "send-text":
                call["typed"] = asyncio.create_task(turn(call, data["content"], typed=True))
            elif kind == "disconnect-bot":
                call["end"] = asyncio.create_task(hang_up(call))

    await peer.setRemoteDescription(RTCSessionDescription(body["sdp"], body["type"]))
    await peer.setLocalDescription(await peer.createAnswer())
    return {"sdp": peer.localDescription.sdp, "type": peer.localDescription.type, "pc_id": call_id}


async def hang_up(call):
    call["hung"] = True
    with contextlib.suppress(Exception):
        await call["driver"].end_session(timeout=3)
    await call["peer"].close()


async def main():
    global brain_url
    print(f"TEST BRIDGE on http://localhost:{PORT}. The AI and Voqalize are stand-ins.")
    site = voice.Site(f"http://localhost:{PORT}", "only-for-this-test")
    async with brain_server(lambda: voice.Mira(site), public_keys=keys.public_pem) as brain:
        brain_url = brain.url
        await uvicorn.Server(uvicorn.Config(app, port=PORT, log_level="warning")).serve()


asyncio.run(main())
