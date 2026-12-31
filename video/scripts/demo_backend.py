"""Runs the real, unmodified Dragon Tank backend for the film.

There was no Gemini key in the studio, so the app's own OpenAI fallback path talks to an open-weight model on this
computer (Gemma 4, Apache 2.0) through an OpenAI-compatible server. Prompts, evidence limits, scores and arithmetic are
all the product's. Only the clock differs: a model on a CPU is slower than the 25 seconds the app allows.

    record   ask the model and save every answer in src/data/demo-answers.json
    replay   answer from that file, so a capture is quick, repeatable and needs no model

    python scripts/demo_backend.py record|replay
"""
import hashlib
import json
import os
import sys
import time
from pathlib import Path

VIDEO = Path(__file__).resolve().parents[1]
ANSWERS = VIDEO / "src" / "data" / "demo-answers.json"
MODE = sys.argv[1] if len(sys.argv) > 1 else "replay"
DELAY = float(os.getenv("DEMO_DELAY", "0.8"))

os.environ.update(
    GEMINI_API_KEY="", SUPABASE_URL="", SUPABASE_SECRET_KEY="", SUPABASE_KEY="", ELEVENLABS_API_KEY="",
    OPENAI_API_KEY="local", OPENAI_BASE_URL=os.getenv("LOCAL_AI_URL", "http://127.0.0.1:8081/v1"),
    OPENAI_MODEL="local", SIGNING_SECRET="only-for-the-film",
)
sys.path.insert(0, str(VIDEO.parent / "backend"))
import server  # noqa: E402
import uvicorn  # noqa: E402

answers = json.loads(ANSWERS.read_text()) if ANSWERS.exists() else {}
real = server._ask_openai
server.openai_client = server.openai_client.with_options(timeout=1500)


def ask(model, system_prompt, user_message, temperature):
    key = hashlib.sha256(f"{system_prompt}\n{user_message}".encode()).hexdigest()[:24]
    if key in answers:
        time.sleep(DELAY if MODE == "replay" else 0)
        return answers[key]["answer"]
    if MODE == "replay":
        (VIDEO / "missing-prompt.txt").write_text(user_message)
        raise RuntimeError(f"no recorded answer {key}")
    started = time.time()
    text = real(model, system_prompt, user_message, temperature)
    server._parse_json(text)  # a broken answer is not worth keeping
    answers[key] = {"asked": user_message.strip()[-160:], "seconds": round(time.time() - started), "answer": text}
    ANSWERS.write_text(json.dumps(answers, ensure_ascii=False, indent=1))
    return text


server._ask_openai = ask

if __name__ == "__main__":
    uvicorn.run(server.app, host="127.0.0.1", port=int(os.getenv("PORT", "8000")), log_level="warning")
