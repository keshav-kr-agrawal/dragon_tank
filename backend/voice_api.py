"""Voice calls: what the browser and the voice worker ask this server.

  browser --/api/voice/connect--> here --sessions.connect--> Voqalize --> voice worker (voice.py)
                                   ^                                           |
                                   +-------- /api/voice/worker/... ------------+

The pitch of a call lives in a room (rooms.py). A room belongs to one browser, known by a random cookie. Every call has
a generation: starting again, ending or resetting raises it, and everything that still arrives for an older one is refused.
"""
import asyncio
import copy
import hmac
import logging
import os
import re
import secrets
import time
from types import ModuleType
from typing import Any, Callable, Dict, List, Literal, Optional

import httpx
from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, Header, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from economics import view
from pitch import MIRA, Heard, assess, hear, only_verified, said_by, speakable
from rooms import MemoryRooms, SupabaseRooms
from signing import digest
from spoken import read

logger = logging.getLogger("dragon-tank-engine")

SESSIONS_CONNECT = "https://signal.voqalize.com/api/v1/sessions.connect"
VOICE = os.getenv("VOQALIZE_VOICE", "aurivox-1/ananya")
PATIENCE = 5  # 0 to 10. Voqalize's own is 3. A founder who lists costs stops to think between them.
CALL_MINUTES = int(os.getenv("VOICE_CALL_MINUTES", "10"))
CALLS_PER_DAY = int(os.getenv("VOICE_CALLS_PER_DAY", "200"))  # everyone together: this caps the Voqalize bill
CALLS_PER_VISITOR = 12  # in a day
TURNS_PER_CALL = 80
CLAIM_SECONDS = 120
THINK_SECONDS = 50
KEPT_TURNS = 6
COOKIE = "dt_guest"
PITCH_ID = r"^[0-9a-f-]{36}$"

NOT_READY = "Voice is not switched on for this site yet. You can keep typing."
CALL_OVER = "This call has ended."


def open_rooms(database: Any):
    """Supabase if there is one. Memory only on your own computer: the copies of a real site do not share it."""
    if database:
        return SupabaseRooms(database)
    return None if os.getenv("VERCEL") else MemoryRooms()


class Hello(BaseModel):
    """The first thing Mira says, and what the worker needs to know."""

    greeting: str
    hindi: bool
    ends_at: float


def voice_routes(site: ModuleType, rooms: Any, secret: Callable[[str], str]) -> APIRouter:
    """`site` is server.py: the same director, limits and signatures as for typing."""
    agent_id, secret_key, worker_secret = secret("VOQALIZE_AGENT_ID"), secret("VOQALIZE_SECRET_KEY"), secret("VOICE_INTERNAL_SECRET")
    missing = [n for n, v in (("VOQALIZE_AGENT_ID", agent_id), ("VOQALIZE_SECRET_KEY", secret_key), ("VOICE_INTERNAL_SECRET", worker_secret),
                              ("SUPABASE_SECRET_KEY", rooms)) if not v]
    if missing and len(missing) < 4:
        logger.warning(f"Voice is off. Still missing: {', '.join(missing)}")
    routes = APIRouter(prefix="/api/voice")
    routes.ready = not missing
    routes.missing = missing

    class Start(BaseModel):
        session_id: str = Field(pattern=PITCH_ID)
        memory: Optional[site.Sealed] = None
        history: List[site.Message] = Field(default_factory=list, max_length=200)
        open_tasks: List[str] = Field(default_factory=list, max_length=10)
        language: Literal["en", "hi"] = "en"

    class Room(BaseModel):
        session_id: str = Field(pattern=PITCH_ID)

    class RoomNumbers(site.NumbersRequest):
        pass

    # --- Rooms ----------------------------------------------------------------
    def owner_of(guest: Optional[str]) -> Optional[str]:
        return digest("guest", guest) if guest and re.fullmatch(r"[\w-]{43}", guest) else None

    def change(pitch_id: str, edit: Callable[[Dict[str, Any]], Any]) -> Any:
        """Load, edit, save. Starts again with fresh data if someone else saved first."""
        for attempt in range(8):
            try:
                room = rooms.get(pitch_id)
                if not room:
                    raise HTTPException(410, CALL_OVER)
                before = copy.deepcopy(room)
                result = edit(room)
                if room == before or rooms.save(room):
                    return result
            except HTTPException:
                raise
            except Exception as e:
                logger.error(f"Voice storage failed: {type(e).__name__}: {e}")
                raise HTTPException(503, "The call could not be saved just now. Please try again.")
            time.sleep(0.02 * attempt)
        raise HTTPException(503, "The call is busy. Please try again.")

    def mine(guest: Optional[str]) -> Callable[[Dict[str, Any]], None]:
        def guard(room: Dict[str, Any]) -> None:
            # The same answer as for a room that does not exist, so nobody can find other people's pitches
            if not hmac.compare_digest(room["owner"], owner_of(guest) or "-"):
                raise HTTPException(410, CALL_OVER)
        return guard

    def shown(room: Dict[str, Any]) -> Dict[str, Any]:
        """What the browser draws. The signed memory lets typing go on after the call."""
        pitch, live = room["pitch"], room["live"]
        return {
            "session_id": room["pitch_id"], "generation": room["generation"], "live": bool(live and live["ends_at"] > time.time()),
            # `spoken` is what this call added. The browser puts it after the messages it already has.
            "messages": room["history"], "spoken": [m for m in room["history"] if m.get("id")], "memory": site.seal_pitch(pitch), "project": pitch["project"], "assessment": assess(pitch),
            "plan": pitch.get("plan"), "ledger": view(pitch["ledger"]), "votes": room["votes"], "receipt": room["receipt"],
        }

    # --- For the browser --------------------------------------------------------
    @routes.post("/connect")
    def connect(req: Start, request: Request, dt_guest: Optional[str] = Cookie(None)):
        """Starts a call and hands the browser what it needs to reach Voqalize."""
        if missing:
            raise HTTPException(503, NOT_READY)
        guest = dt_guest if owner_of(dt_guest) else secrets.token_urlsafe(32)
        owner = owner_of(guest)
        now = time.time()
        old = rooms.get(req.session_id)
        if old:
            mine(guest)(old)
            if old["live"] and old["live"]["starting"] and old["live"]["starting"] > now - 15:
                raise HTTPException(409, "The call is already starting.")
        who = site.visitor(request)
        site.check([
            (f"voice-guest:{owner}", CALLS_PER_VISITOR, site.DAY, "You have used your calls for today. You can keep typing."),
            *([(f"voice:{who}", CALLS_PER_VISITOR * 10, site.DAY, "Your network has used its calls for today. You can keep typing.")] if who else []),
            ("voice:everyone", CALLS_PER_DAY, site.DAY, "All calls for today are used. You can keep typing."),
        ])

        # What the browser brings is signed. What it does not bring, or changed, does not count.
        pitch, history = site.recall(req)
        binding = secrets.token_urlsafe(32)
        room = {
            "pitch_id": req.session_id, "version": old["version"] if old else 0, "owner": owner,
            "generation": (old["generation"] if old else 0) + 1, "language": req.language,
            "pitch": pitch, "history": [m.model_dump() for m in history],
            "open_tasks": [t for t in req.open_tasks if digest("task", t) in pitch["tasks"]],
            "votes": [], "receipt": None, "turns": [],
            "live": {"binding": digest("binding", binding), "session": None, "claim_by": now + CLAIM_SECONDS,
                     "ends_at": now + CALL_MINUTES * 60, "starting": now, "turns": 0},
        }
        if not rooms.save(room):
            raise HTTPException(409, "The call is already starting.")

        def ready(answer: Optional[httpx.Response]) -> None:
            def edit(r):
                if r["generation"] == room["generation"] and r["live"]:
                    r["live"] = {**r["live"], "starting": 0} if answer is not None and answer.is_success else None
            change(req.session_id, edit)

        language = "hi" if req.language == "hi" else "en"
        body = {
            "agent_id": agent_id,
            # Only a random word that is useless without our own key. No name, no pitch text.
            "init": {"binding": binding, "pitch_id": req.session_id},
            "config": {
                "tts": {"voice": VOICE, "language": "hi" if language == "hi" else "en-IN"},
                "stt": {"model": "audira-multi", "languages": ["hi", "en"] if language == "hi" else ["en", "hi"],
                        "patience": PATIENCE},
                "idle": {"timeout_ms": 25_000},
                "record": False,
            },
        }
        try:
            answer = httpx.post(SESSIONS_CONNECT, json=body, headers={"Authorization": f"Bearer {secret_key}"}, timeout=httpx.Timeout(12, connect=5))
        except httpx.HTTPError as e:
            ready(None)
            logger.warning(f"Voqalize could not be reached: {type(e).__name__}")
            response = JSONResponse({"detail": "The voice service did not answer. Please try again, or keep typing."}, 504 if isinstance(e, httpx.TimeoutException) else 502)
        else:
            ready(answer)
            # The body holds a short-lived token for this call. It goes to the browser untouched and is never logged.
            response = Response(answer.content, answer.status_code, media_type="application/json") if answer.is_success else refused(answer)
        response.set_cookie(COOKIE, guest, max_age=site.DAY * 7, httponly=True, samesite="lax", path="/api",
                            secure=request.headers.get("x-forwarded-proto", request.url.scheme) == "https")
        return response

    def refused(answer: httpx.Response) -> JSONResponse:
        try:
            code = str(answer.json()["error"]["code"])[:60]
        except Exception:
            code = "unknown"
        logger.warning(f"Voqalize refused a call: {answer.status_code} {code}")
        message = {
            402: "The voice service has no credit left. You can keep typing.",
            429: "Too many calls right now. Please wait a minute, or keep typing.",
        }.get(answer.status_code, "The voice service is not ready. The site owner needs to check its settings. You can keep typing."
              if answer.status_code < 500 else "The voice service has a problem. Please try again, or keep typing.")
        headers = {"Retry-After": answer.headers["retry-after"]} if answer.headers.get("retry-after", "").isdigit() else None
        # 401 and 403 from Voqalize are about our key, not about this visitor
        status = 503 if answer.status_code in (401, 403, 404) else answer.status_code
        return JSONResponse({"detail": message, "code": code}, status, headers)

    @routes.get("/room", dependencies=[Depends(site.limit_classes)])
    def look(session_id: str, dt_guest: Optional[str] = Cookie(None)):
        if missing or not re.fullmatch(PITCH_ID, session_id):
            raise HTTPException(410, CALL_OVER)

        def see(room):
            mine(dt_guest)(room)
            return shown(room)
        return change(session_id, see)

    @routes.post("/numbers", dependencies=[Depends(site.limit_classes)])
    def room_numbers(req: RoomNumbers, dt_guest: Optional[str] = Cookie(None)):
        """The buttons beside the numbers, during a call."""
        def edit(room):
            mine(dt_guest)(room)
            room["pitch"]["ledger"] = site.change_numbers(room["pitch"]["ledger"], req)
            return shown(room)
        return change(req.session_id, edit)

    @routes.post("/end", dependencies=[Depends(site.limit_classes)])
    def end(req: Room, dt_guest: Optional[str] = Cookie(None)):
        """Hang up. Whatever the worker still sends for this call is refused from now on."""
        def edit(room):
            mine(dt_guest)(room)
            if room["live"]:
                room["generation"] += 1
                room["live"] = None
            return shown(room)
        return change(req.session_id, edit)

    @routes.post("/forget", dependencies=[Depends(site.limit_classes)])
    def forget(req: Room, dt_guest: Optional[str] = Cookie(None)):
        """New pitch: the old one leaves the server."""
        change(req.session_id, mine(dt_guest))
        rooms.delete(req.session_id)
        return {"forgotten": True}

    # --- For the voice worker ----------------------------------------------------
    def worker(authorization: str = Header("")) -> None:
        if missing or not hmac.compare_digest(authorization.encode(), f"Bearer {worker_secret}".encode()):
            raise HTTPException(401, "Not allowed.")

    WORKER = [Depends(worker)]

    class Call(BaseModel):
        pitch_id: str = Field(pattern=PITCH_ID)
        binding: str = Field(max_length=100)
        voice_session: str = Field(min_length=1, max_length=100)

    class Said(Call):
        turn_id: str = Field(min_length=1, max_length=80)
        text: site.CleanText = Field(min_length=1, max_length=4000)
        replaces: Optional[str] = Field(None, max_length=80)  # an earlier turn that nobody heard an answer to

    class Turn(Call):
        turn_id: str = Field(min_length=1, max_length=80)

    class Played(Turn):
        text: str = Field("", max_length=6000)

    def on_call(room: Dict[str, Any], call: Call) -> Dict[str, Any]:
        live = room["live"]
        if not live or not hmac.compare_digest(live["binding"], digest("binding", call.binding)) or live["session"] != call.voice_session:
            raise HTTPException(410, CALL_OVER)
        if time.time() > live["ends_at"] + 60:
            raise HTTPException(410, CALL_OVER)
        return live

    def find(room: Dict[str, Any], turn_id: str) -> Optional[Dict[str, Any]]:
        return next((t for t in room["turns"] if t["id"] == turn_id), None)

    @routes.post("/worker/claim", dependencies=WORKER)
    def claim(call: Call) -> Hello:
        """The worker takes the call. The random word works for one Voqalize session only, and only for two minutes."""
        def edit(room):
            live = room["live"]
            if not live or not hmac.compare_digest(live["binding"], digest("binding", call.binding)):
                raise HTTPException(410, CALL_OVER)
            if live["session"] is None and time.time() > live["claim_by"] or live["session"] not in (None, call.voice_session):
                raise HTTPException(410, CALL_OVER)
            live["session"] = call.voice_session
            hindi, before = room["language"] == "hi", any(m["role"] == "founder" for m in room["history"])
            if hindi:
                text = ("मैं मीरा हूं, एक काल्पनिक निवेशक। " + ("चलिए आपकी पिच आगे बढ़ाते हैं। क्या बदला है?" if before
                        else "बताइए, आप क्या बेचते हैं, कौन खरीदता है और कितने में?"))
            else:
                text = ("I am Mira, a fictional investor. " + ("Let us go on with your pitch. What would you like to change or test?" if before
                        else "Tell me what you sell, who buys it, and for how much."))
            return Hello(greeting=text, hindi=hindi, ends_at=live["ends_at"])
        return change(call.pitch_id, edit)

    @routes.post("/worker/greeted", dependencies=WORKER)
    def greeted(call: Played):
        def edit(room):
            on_call(room, call)
            if call.text and not any(t["id"] == "greeting" for t in room["turns"]):
                room["turns"].append({"id": "greeting", "status": "done"})
                add_reply(room, call.text)
        change(call.pitch_id, edit)
        return {"ok": True}

    def add_message(room: Dict[str, Any], role: str, text: str, **more: Any) -> None:
        speaker = MIRA if role == "dragon" else "Founder"
        room["history"] = [*room["history"], {"id": secrets.token_hex(6), "role": role, "speaker": speaker, "content": text, **more}][-200:]

    def add_reply(room: Dict[str, Any], text: str, **more: Any) -> None:
        add_message(room, "dragon", text, **more)
        room["pitch"]["said"] = [*room["pitch"]["said"], said_by(MIRA, text)][-120:]

    @routes.post("/worker/hear", dependencies=WORKER)
    def hear_turn(call: Said):
        """Step 1: the calculator. Asking again with the same turn gives the same answer and changes nothing."""
        def edit(room):
            live = on_call(room, call)
            known = find(room, call.turn_id)
            if known:
                return known["heard"]
            if live["turns"] >= TURNS_PER_CALL:
                raise HTTPException(429, "This call has had many turns. Please start a new one.")
            text, last = call.text.strip(), room["turns"][-1] if room["turns"] else None
            if call.replaces and last and last["id"] == call.replaces and last.get("before") and read(text, room["pitch"]["ledger"]).kind != "control":
                # The founder went on speaking before hearing anything: both parts are one turn.
                room["history"] = last["before"]["history"]
                if room["pitch"]["ledger"]["revision"] == last["revision"]:
                    room["pitch"] = last["before"]["pitch"]
                if last["text"].lower().strip(" .!?।,") not in text.lower():
                    text = f"{last['text']} {text}"
                room["turns"].pop()
            before = {"pitch": copy.deepcopy(room["pitch"]), "history": copy.deepcopy(room["history"])}
            hindi = room["language"] == "hi"
            heard = hear(room["pitch"], text, hindi)
            room["pitch"]["ledger"] = heard.ledger
            add_message(room, "founder", text)
            answer = {
                "line": speakable(heard.line, hindi) if heard.line else "", "question": speakable(heard.question, hindi) if heard.question else "",
                "move": heard.move, "think": heard.ask_ai or heard.final, "end": heard.end, "revision": heard.ledger["revision"],
            }
            if not answer["think"]:
                add_reply(room, f"{heard.line}\n{heard.question}".strip())
            live["turns"] += 1
            room["turns"] = [{k: v for k, v in t.items() if k != "before"} for t in room["turns"]][1 - KEPT_TURNS:]
            room["turns"].append({
                "id": call.turn_id, "text": text, "status": "heard" if answer["think"] else "done", "heard": answer, "before": before,
                "revision": heard.ledger["revision"], "started": 0,
                "notes": {"line": heard.line, "question": heard.question, "final": heard.final, "offer": heard.offer, "unsure": heard.unsure,
                          "what_if": heard.what_if, "fields": sorted(heard.fields)},
            })
            return answer
        return change(call.pitch_id, edit)

    def stopped() -> HTTPException:
        return HTTPException(409, "The founder has moved on.")

    @routes.post("/worker/think", dependencies=WORKER)
    async def think(call: Turn, background: BackgroundTasks):
        """Step 2: the same director as for typing, once for each turn."""
        def begin(room):
            on_call(room, call)
            turn = find(room, call.turn_id)
            if not turn or turn is not room["turns"][-1]:
                raise stopped()
            if turn["status"] == "done":
                return turn, None
            if turn["status"] == "thinking" and time.time() - turn["started"] < THINK_SECONDS:
                return None, None  # asked twice: the first one is still working
            turn.update(status="thinking", started=time.time())
            return turn, copy.deepcopy(room)

        until = time.time() + THINK_SECONDS
        while True:
            turn, room = await run_in_threadpool(change, call.pitch_id, begin)
            if room:
                break
            if turn:
                return turn["thought"] if turn.get("thought") else {"say": [], "move": None, "speaker_id": "", "revision": turn["revision"]}
            if time.time() > until:
                raise HTTPException(504, "The answer took too long.")
            await asyncio.sleep(0.5)

        def give_up(room):
            open_turn = find(room, call.turn_id)
            if open_turn and open_turn["status"] == "thinking":
                open_turn["status"] = "heard"

        notes, hindi = turn["notes"], room["language"] == "hi"
        heard = Heard(room["pitch"]["ledger"], **{k: notes[k] for k in ("line", "question", "final", "offer", "unsure", "what_if")}, fields=set(notes["fields"]))
        history = [site.Message(**m) for m in room["history"]]
        try:
            await run_in_threadpool(site.check, [("ai:everyone", site.REQUESTS_PER_DAY, site.DAY, site.DAY_USED)])
            done = await site.direct(room["pitch"], history, heard, final=heard.final, open_tasks=room["open_tasks"], voice=True, hindi=hindi)
        except site.AIUnavailable as e:
            await run_in_threadpool(change, call.pitch_id, give_up)
            raise site.ai_error(e)
        except BaseException:
            await asyncio.shield(run_in_threadpool(change, call.pitch_id, give_up))
            raise

        new, answer = done["pitch"], done["turn"]
        founder_text = "\n".join(m.content for m in history if m.role == "founder")
        reply = only_verified(answer["reply"], new["ledger"], new["project"], founder_text)
        say = [speakable(part, hindi) for part in (*done["lines"], reply, answer["question"]) if part]

        def finish(room_now):
            on_call(room_now, call)
            turn_now = find(room_now, call.turn_id)
            if not turn_now or turn_now is not room_now["turns"][-1] or turn_now["status"] != "thinking":
                raise stopped()
            moved = done["move"]
            if room_now["pitch"]["ledger"]["revision"] != room["pitch"]["ledger"]["revision"]:
                new["ledger"], moved = room_now["pitch"]["ledger"], None  # a button was pressed meanwhile, and it wins
            room_now["pitch"] = new
            text = "\n".join(p for p in (turn_now["heard"]["line"], *say) if p)
            result = answer["assessment"]
            add_reply(room_now, text, view=answer["speaker_id"], score=result["score"], **({"votes": answer["votes"], "verdict": result["verdict"]} if answer["votes"] else {}))
            room_now["open_tasks"] = list(dict.fromkeys([*room_now["open_tasks"], *(s["task"] for s in answer["plan"]["next_steps"])]))[-10:]
            if answer["votes"]:
                room_now["votes"], room_now["receipt"] = answer["votes"], done["receipt"]
            thought = {"say": say, "move": {"id": "tank.report", "args": {"revision": new["ledger"]["revision"]}} if heard.final else moved,
                       "speaker_id": answer["speaker_id"], "revision": new["ledger"]["revision"]}
            turn_now.update(status="done", thought=thought)
            return thought, room_now["history"]

        thought, spoken = await run_in_threadpool(change, call.pitch_id, finish)
        background.add_task(site.save_pitch, new, [site.Message(**{k: m[k] for k in ("role", "speaker", "content")}) for m in spoken], answer["votes"])
        return thought

    @routes.post("/worker/played", dependencies=WORKER)
    def played(call: Played):
        """The founder interrupted. Mira only remembers what was heard."""
        def edit(room):
            on_call(room, call)
            turn = find(room, call.turn_id)
            if not turn or turn is not room["turns"][-1]:
                return
            if turn["status"] != "done":  # stopped after the calculator spoke, before the director did
                turn["status"] = "done"
                if call.text:
                    add_reply(room, call.text)
                return
            if room["history"][-1]["role"] != "dragon":
                return
            last = room["history"].pop()
            if last.get("votes") and not call.text:
                call.text = last["content"]  # the votes are on the screen, so the verdict stays
            if call.text:
                add_reply(room, call.text, **{k: v for k, v in last.items() if k not in ("role", "speaker", "content")})
        change(call.pitch_id, edit)
        return {"ok": True}

    @routes.post("/worker/ended", dependencies=WORKER)
    def ended(call: Call):
        def edit(room):
            on_call(room, call)
            room["generation"] += 1
            room["live"] = None
        try:
            change(call.pitch_id, edit)
        except HTTPException:
            pass  # the browser hung up first
        return {"ok": True}

    return routes
