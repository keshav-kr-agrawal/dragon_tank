"""The voice worker: Mira on a Voqalize call.

It dials out to Voqalize and stays connected, so it must run on a computer that is always on. It keeps no pitch and does
no arithmetic. For every founder turn it asks the website's server twice, first the calculator and then the director, and
speaks the answers. The website's server is the only place where numbers and scores change.

    python backend/voice.py            connects to Voqalize
    python backend/voice.py --check    only checks the settings
"""
import asyncio
import logging
import os
import ssl
import sys
import time
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional

import certifi
import httpx
from dotenv import load_dotenv
from loguru import logger as library_log  # comes with voqalize-agent-sdk
from voqalize.sdk import Action, Brain, SpeechChunk, SpeechEnd, SpeechStart, serve
from voqalize.sdk.stage import Mirror, Refused, Stage, StagePageEvents

sys.path.insert(0, str(Path(__file__).parent))

from stage_gen import MOVES, SPEC  # noqa: E402

VERSION = "1.0.0"
logger = logging.getLogger("dragon-tank-voice")

SAY = {
    "no_call": ("Sorry, this call has ended. Please start it again from the website.", "माफ कीजिए, यह कॉल खत्म हो गई है। वेबसाइट से फिर शुरू कीजिए।"),
    "server_down": ("I cannot reach your pitch just now. Nothing is lost. Please say that again in a moment, or type it.",
                    "मैं अभी आपकी पिच तक नहीं पहुंच पा रही हूं। कुछ खोया नहीं है। थोड़ी देर में फिर से बोलिए या टाइप कीजिए।"),
    "no_ai": ("I could not judge that just now. Your numbers are saved. Please try again in a moment.",
              "मैं अभी इसका आकलन नहीं कर पाई। आपकी संख्याएं सेव हैं। थोड़ी देर में फिर कोशिश कीजिए।"),
    "no_screen": ("Your screen did not follow me. You can open the Numbers tab yourself.", "आपकी स्क्रीन पर यह नहीं दिखा। आप खुद नंबर्स टैब खोल सकते हैं।"),
    "still_there": ("Take your time. I am listening.", "आराम से सोचिए। मैं सुन रही हूं।"),
    "silent": ("I will end the call now. Your pitch is still on the screen. Goodbye.", "मैं अब कॉल खत्म करती हूं। आपकी पिच स्क्रीन पर है। धन्यवाद।"),
    "time_up": ("Our time is up. Your pitch and your numbers are on the screen, and you can go on by typing. Goodbye.",
                "हमारा समय पूरा हुआ। आपकी पिच और संख्याएं स्क्रीन पर हैं, और आप टाइप करके आगे बढ़ सकते हैं। धन्यवाद।"),
}


class PitchUpdated(Action, name="pitch_updated"):
    """Tells the page to fetch the pitch again. It carries no numbers, so an old message can never draw old numbers."""

    revision: int
    speaker_id: str = ""
    thinking: bool = False  # the calculator has answered, and the judgement is still to come


class SiteError(Exception):
    def __init__(self, status: int, detail: str = ""):
        super().__init__(f"{status} {detail}")
        self.status = status


class Site:
    """The website's server. Every request can be repeated safely, so a lost answer is simply asked for again."""

    def __init__(self, url: str, secret: str, transport: Optional[httpx.AsyncBaseTransport] = None):
        self.http = httpx.AsyncClient(
            base_url=f"{url.rstrip('/')}/api/voice/worker/", headers={"Authorization": f"Bearer {secret}"},
            timeout=httpx.Timeout(60, connect=5), transport=transport,
        )

    async def ask(self, path: str, body: Dict[str, Any], tries: int = 3) -> Dict[str, Any]:
        for attempt in range(tries):
            try:
                answer = await self.http.post(path, json=body)
                if answer.is_success:
                    return answer.json()
                error = SiteError(answer.status_code)
                if answer.status_code not in (500, 502, 504):
                    raise error
            except httpx.HTTPError as e:
                error = SiteError(0, type(e).__name__)
            await asyncio.sleep(0.3 * (attempt + 1))
        raise error


@dataclass
class Unit:
    text: str
    heard: Optional[str] = None


@dataclass
class Turn:
    id: str
    units: List[Unit] = field(default_factory=list)
    finished: bool = False  # everything was said, nobody interrupted before that


class Mira(Brain):
    def __init__(self, site: Site):
        self.site = site
        self.call: Dict[str, str] = {}
        self.hello: Optional[Dict[str, Any]] = None
        self.turn: Optional[Turn] = None
        self.count = 0
        self.waiting: Deque[Unit] = deque()  # spoken units whose "heard" report is still to come
        self.settled = asyncio.Event()
        self.greeting_saved = False
        self.lost_moves = 0
        self.told_about_screen = False
        self.tasks: List[asyncio.Task] = []
        self.stage = Stage(dispatch=lambda action: self.session.dispatch(action), moves=MOVES, mirror=Mirror(SPEC))

    def words(self, key: str) -> str:
        return SAY[key][bool(self.hello and self.hello["hindi"])]

    # --- Start and end -----------------------------------------------------------
    async def on_session_start(self, session) -> None:
        self.call = {"pitch_id": str(session.init.get("pitch_id", "")), "binding": str(session.init.get("binding", "")), "voice_session": session.id}
        try:
            self.hello = await self.site.ask("claim", self.call)
        except SiteError as e:
            logger.warning("A call could not be claimed: %s", e.status)
            return
        self.tasks = [asyncio.create_task(self.stage.watch(self._screen_answered)), asyncio.create_task(self._time_limit(session))]

    async def greet(self, session) -> str:
        if self.hello:
            return self.hello["greeting"]
        asyncio.get_running_loop().call_later(6, session.end, "not_claimed")
        return self.words("no_call")

    async def _time_limit(self, session) -> None:
        """A last resort. Normally the call ends politely in on_user_message or on_user_idle."""
        await asyncio.sleep(max(0, self.hello["ends_at"] + 40 - time.time()))
        session.end("time_up")

    async def on_session_end(self, session) -> None:
        for task in self.tasks:
            task.cancel()
        if self.hello:
            try:
                await self.site.ask("ended", self.call, tries=1)
            except SiteError:
                pass  # the call also runs out by itself

    async def on_error(self, session, error) -> None:
        logger.warning("Voqalize reports %s in session %s", error.code, session.id)

    # --- What was heard ------------------------------------------------------------
    async def on_finalize(self, session, fin) -> None:
        if not self.waiting:
            if self.hello and not self.greeting_saved:  # the greeting: we did not open a unit for it
                self.greeting_saved = True
                self.tasks.append(asyncio.create_task(self._save("greeted", "greeting", fin.heard)))
            return
        self.waiting.popleft().heard = fin.heard
        if not self.waiting:
            self.settled.set()

    async def _save(self, path: str, turn_id: str, text: str) -> None:
        try:
            await self.site.ask(path, {**self.call, "turn_id": turn_id, "text": text})
        except SiteError as e:
            logger.info("Could not save what was heard: %s", e.status)

    async def _close_last_turn(self) -> Optional[str]:
        """Settles the turn before this one. Returns its id if nobody heard an answer to it."""
        last, self.turn = self.turn, None
        if not last:
            return None
        if self.waiting:
            self.settled.clear()
            try:
                await asyncio.wait_for(self.settled.wait(), 0.6)
            except asyncio.TimeoutError:
                self.waiting.clear()
        heard = " ".join(u.heard for u in last.units if u.heard).strip()
        if last.finished and all(u.heard in (None, u.text) for u in last.units):
            return None
        if not heard:
            return last.id
        await self._save("played", last.id, heard)
        return None

    # --- A founder turn ---------------------------------------------------------------
    async def on_user_message(self, session, msg):
        started, first = time.perf_counter(), None
        self.stage.begin_turn()
        async for event in self.stage.cued(self._answer(session, msg.text)):
            if first is None and isinstance(event, SpeechChunk):
                first = time.perf_counter()
            yield event
        self.stage.end_turn()
        # Times only. What was said never goes into a log.
        logger.info("Turn %d of %s: first words after %d ms, done after %d ms", self.count, session.id,
                    ((first or time.perf_counter()) - started) * 1000, (time.perf_counter() - started) * 1000)

    async def _answer(self, session, text: str):
        if not self.hello:
            async for event in self._speak(self.words("no_call")):
                yield event
            session.end("not_claimed")
            return
        if time.time() >= self.hello["ends_at"]:
            async for event in self._speak(self.words("time_up")):
                yield event
            session.end("time_up")
            return

        replaces = await self._close_last_turn()
        self.count += 1
        self.turn = turn = Turn(f"{session.id}:{self.count}")
        try:
            heard = await self.site.ask("hear", {**self.call, "turn_id": turn.id, "text": text[:4000], "replaces": replaces})
        except SiteError as e:
            gone = e.status == 410
            async for event in self._speak(self.words("no_call" if gone else "server_down")):
                yield event
            if gone:
                session.end("call_over")
            turn.finished = True
            return

        session.dispatch(PitchUpdated(revision=heard["revision"], thinking=heard["think"]))
        first = " ".join(p for p in (heard["line"], "" if heard["think"] else heard["question"]) if p)
        cue = self._move(heard["move"])
        if first:
            async for event in self._speak(first, cue):
                yield event
        if heard["end"]:
            turn.finished = True
            session.end("founder_said_goodbye")
            return

        if heard["think"]:
            try:
                thought = await self.site.ask("think", {**self.call, "turn_id": turn.id})
            except SiteError as e:
                session.dispatch(PitchUpdated(revision=heard["revision"]))
                if e.status != 409:  # 409: the founder has moved on, so there is nothing to say
                    async for event in self._speak(self.words("no_ai")):
                        yield event
                turn.finished = True
                return
            session.dispatch(PitchUpdated(revision=thought["revision"], speaker_id=thought["speaker_id"]))
            say = [self._screen_note(), *thought["say"]]
            cue = self._move(thought["move"])
            async for event in self._speak(" ".join(p for p in say if p), cue):
                yield event
        turn.finished = True

    async def _speak(self, text: str, cue: str = ""):
        if not text:
            return
        unit = Unit(text)
        if self.turn:
            self.turn.units.append(unit)
        self.waiting.append(unit)
        yield SpeechStart()
        yield SpeechChunk(cue + text)
        yield SpeechEnd()

    # --- The screen -----------------------------------------------------------------------
    def _move(self, move: Optional[Dict[str, Any]]) -> str:
        """Asks the page to show something. Returns the cue to write into the speech, if this move is one."""
        if not move or self.stage.hello is None:  # no page is listening, and the voice says it all anyway
            return ""
        if move["id"] == "core.show":
            return f"{{show: {move['args']['target']}}}"
        try:
            self.stage.send(move["id"], move["args"])
        except (Refused, KeyError) as e:
            logger.info("Screen action not sent: %s", e)
        return ""

    def _screen_note(self) -> str:
        """Mira never claims that something opened. If it did not, she says where to find it, once."""
        if not self.lost_moves or self.told_about_screen:
            return ""
        self.told_about_screen = True
        return self.words("no_screen")

    def _screen_answered(self, result) -> None:
        logger.info("Screen action %s: %s after %s ms", result.move, result.outcome, result.ms)
        # "interrupted" and "stale" mean the words were cut off, so nothing went wrong on the screen
        if result.outcome in ("refused", "failed", "unknown") and not result.late and result.detail not in ("interrupted", "stale"):
            self.lost_moves += 1

    async def on_rtvi(self, session, msg) -> None:
        event = StagePageEvents.parse(msg)
        result = self.stage.handle(event) if event is not None else None
        if result is not None and hasattr(result, "outcome"):
            self._screen_answered(result)

    # --- Silence -----------------------------------------------------------------------------
    async def on_user_idle(self, session, idle):
        if self.hello and time.time() >= self.hello["ends_at"]:
            async for event in self._speak(self.words("time_up")):
                yield event
            session.end("time_up")
        elif idle.level == 1:
            async for event in self._speak(self.words("still_there")):
                yield event
        elif idle.level >= 4:
            async for event in self._speak(self.words("silent")):
                yield event
            session.end("silent")


def settings() -> Dict[str, str]:
    here = Path(__file__).parent
    load_dotenv(here / ".env")
    load_dotenv(here.parent / ".env")
    values = {n: os.getenv(n, "").strip() for n in ("VOQALIZE_AGENT_SECRET", "VOQALIZE_CORTEX_URL", "VOICE_INTERNAL_SECRET")}
    values = {n: "" if v.startswith("your_") else v for n, v in values.items()}
    missing = [n for n, v in values.items() if not v]
    if missing:
        sys.exit(f"Voice worker cannot start. Set these in backend/.env: {', '.join(missing)}")
    return {**values, "url": os.getenv("DRAGON_TANK_API_URL", "http://127.0.0.1:8000").strip()}


def mac_certificates() -> None:
    """Python from python.org has no certificates on a Mac, so it could not reach Voqalize."""
    if sys.platform == "darwin" and not ssl.get_default_verify_paths().cafile:
        os.environ.setdefault("SSL_CERT_FILE", certifi.where())


async def main() -> None:
    values = settings()
    mac_certificates()
    site = Site(values["url"], values["VOICE_INTERNAL_SECRET"])
    try:
        ready = (await site.http.get(f"{values['url'].rstrip('/')}/api/health")).json().get("voice_ready")
        print(f"Website server: {'ready for voice' if ready else 'reached, but voice is not switched on there. See its log.'}")
    except (httpx.HTTPError, ValueError) as e:
        print(f"Website server: not reached at {values['url']} ({type(e).__name__}). Start it first.")
    if "--check" in sys.argv:
        return
    print("Connecting to Voqalize. Stop with Ctrl+C.")
    await serve(lambda: Mira(site), version=VERSION, cortex_url=values["VOQALIZE_CORTEX_URL"], api_key=values["VOQALIZE_AGENT_SECRET"])


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    # Voqalize's library writes the sentences of a call into its log. Keep only its warnings.
    library_log.remove()
    library_log.add(sys.stderr, level="WARNING")
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Voice worker stopped.")
