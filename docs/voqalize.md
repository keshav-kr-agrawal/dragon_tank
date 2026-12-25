# Talking to Mira: the Voqalize voice call

A student can pitch out loud to **Mira**, a fictional AI investor. Mira listens, does the sums with a calculator, answers aloud and points at the numbers on the student's screen while speaking. The student can interrupt at any time. Voice is an addition: with the switch off, or when anything fails, typing works as before.

**What has been proven so far:** everything below was tested on one computer against Voqalize's own simulator, with a stand-in for the AI. **No live Voqalize call has been made yet**, because that needs an account and its keys. See [What is tested](#what-is-tested).

## Why this needs voice, and Voqalize

- Founders defend their numbers out loud. Mira interrupts the plan with "what if ingredients go up 20 percent?", and the student has to answer now.
- Mira's screen actions run through Voqalize Stage: the number is ringed at the moment its sentence is spoken, only then does it change, and the page reports whether it worked. If the page could not follow, Mira says so and gives the result in words.
- The calculator speaks before the AI does. "You lose 5 rupees on every order" comes from Python, not from a language model.

```
 Browser ── POST /api/voice/connect ──► FastAPI ── sessions.connect (secret key) ──► Voqalize
    ▲  ▲                                  ▲  room: conversation, numbers, revision       │
    │  └── sound and screen actions ──────┼──────────────── WebRTC ─────────────────────┤
    │                                     │                                             ▼
    └── GET /api/voice/room ──────────────┘◄── /api/voice/worker/... (own secret) ── backend/voice.py
```

The worker only listens, speaks and points. The judging, the score and the calculator are the same code as for typing (`backend/pitch.py`, `backend/evaluation.py`, `backend/economics.py`).

## Set it up

### 1. Get the keys (only you can do this)

1. Sign in at https://app.voqalize.com and make an agent.
2. On the agent's **Connect** tab, make a secret key. It starts with `sk_` and is shown once.
3. Note the agent ID and the **Cortex URL**. The URL starts with `wss://`. Copy it exactly.

With Claude Code you can do the same by asking it to call `create_agent` and `create_agent_credentials` of the Voqalize connector. Do not paste keys into a chat, a screenshot or a commit.

### 2. On a Mac or Linux: two commands

In the project folder. The first one installs everything, asks for the keys and writes the settings. The keys stay on your computer.

```bash
./setup.sh
```

This starts the server, the website and the voice worker together. Ctrl+C stops them:

```bash
./start.sh
```

Then go on with [step 5](#5-check-before-the-first-call). On Windows, follow steps 2 to 4 below instead.

### 2. Install (Windows PowerShell, in the project folder)

You need Node.js 20.9+ and Python 3.12+.

```powershell
py -m venv venv
```

```powershell
.\venv\Scripts\python -m pip install -r backend\requirements.txt -r backend\requirements-voice.txt
```

```powershell
npm --prefix frontend ci
```

```powershell
if (!(Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
```

```powershell
if (!(Test-Path frontend\.env.local)) { Copy-Item frontend\.env.example frontend\.env.local }
```

This prints a random text for `VOICE_INTERNAL_SECRET`:

```powershell
.\venv\Scripts\python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### 3. Fill in the settings

In `backend\.env`:

| Name | Value | Used by |
|---|---|---|
| `GEMINI_API_KEY` | your Gemini key | server |
| `VOQALIZE_AGENT_ID` | the agent ID | server |
| `VOQALIZE_SECRET_KEY` | the `sk_` key | server |
| `VOQALIZE_AGENT_SECRET` | the same `sk_` key | worker |
| `VOQALIZE_CORTEX_URL` | the `wss://` address | worker |
| `VOICE_INTERNAL_SECRET` | the random text | both, identical |

In `frontend\.env.local`:

```
NEXT_PUBLIC_VOICE_ENABLED=1
```

No key belongs in the frontend file.

### 4. Start, each in its own PowerShell window

Server:

```powershell
.\venv\Scripts\python -m uvicorn backend.server:app --host 127.0.0.1 --port 8000
```

Website:

```powershell
npm --prefix frontend run dev
```

Voice worker:

```powershell
.\venv\Scripts\python backend\voice.py
```

### 5. Check before the first call

`voice_ready` must be `True`:

```powershell
Invoke-RestMethod http://localhost:8000/api/health
```

This checks the worker's settings and that it reaches the server. It costs nothing:

```powershell
.\venv\Scripts\python backend\voice.py --check
```

Then open http://localhost:3000, choose **Pitch my project**, then **Pitch out loud to Mira**, read the notice and press **Start the call**. Say first:

> "We sell lunch for 100 rupees. Ingredients cost 65, delivery costs 40, and there are no other costs. We sell 10,000 lunches a month."

Mira should say that you lose 5 rupees on every order, and ring −₹5 on the screen. This uses Voqalize credit.

| What you see | What to do |
|---|---|
| No voice button | `NEXT_PUBLIC_VOICE_ENABLED=1` is missing, or the website was not restarted |
| "Voice is not switched on for this site yet" | The server's log names the missing setting |
| "The site owner needs to check its settings" | Wrong agent ID or key |
| "Mira did not join" | The worker is not running, or its key or Cortex URL is wrong |
| "No credit left" | Add credit in the Voqalize dashboard |

### Switch voice off

Remove `NEXT_PUBLIC_VOICE_ENABLED` and build the website again. The page then asks for no microphone and makes no voice request. Without the Voqalize settings the server refuses calls as well.

## What Mira can do on the screen

| Action | When |
|---|---|
| Show a number | "Show my margin", or when Mira talks about it |
| Compare | A price, cost or number of orders changes |
| Open a what-if | "What if ingredients go up 20 percent?" The saved plan stays beside it |
| Undo or close | "Undo that", "Discard this scenario" |
| Open the report | "Show me the report", or after the final verdict |

They are declared in [`scene.json`](../scene.json). `voqalize stage gen` makes the worker's half (`backend/stage_gen.py`) and the page's half (`frontend/components/voice/scene.gen.ts`) from it, and CI checks that they still match. An action carries the revision of the numbers and never the numbers themselves. The page refuses an old revision, and nothing Mira says can run code or open an address. Every action also has a button.

Say "I want 20 lakh for 10 percent" to negotiate. Mira's offers are practice only and marked as fictional.

## Put it online

- **Website and server:** Vercel, as before. Add the server settings there, and `NEXT_PUBLIC_VOICE_ENABLED=1`.
- **Supabase is required for voice on Vercel.** Run [`supabase/classes.sql`](../supabase/classes.sql) and [`supabase/voice.sql`](../supabase/voice.sql) once. Calls keep their numbers there, because the copies of the server share no memory. On your own computer memory is enough.
- **The worker does not run on Vercel.** It holds a connection open to Voqalize, so it needs a host that never sleeps: a small virtual machine, or a background worker at Railway, Render or Fly. Start command: `python backend/voice.py`. It needs only `requirements-voice.txt`, the three worker settings and `DRAGON_TANK_API_URL` with your `https://` address. No port has to be opened.
- Restarting the worker ends the calls it is holding. Do it when nobody is calling.
- **HTTPS is required.** Browsers give the microphone only to `https://` pages and to `localhost`.
- With voice on, the page may connect to any `https:` address, because Voqalize picks the media address for each call. If Voqalize gives you fixed addresses, list them in `VOICE_CONNECT_SRC`. A college network that blocks WebRTC blocks the call, and the page then offers typing.
- **Costs:** a call ends after `VOICE_CALL_MINUTES` (10) and everyone together has `VOICE_CALLS_PER_DAY` (200) calls. One browser has 12 a day.

## Privacy

Shown before each call, and in full on the privacy page:

- The voice goes to Voqalize, which turns it into text. Its documentation says that sessions are processed and stored in India.
- We ask Voqalize not to record the sound (`record: false`). It keeps the text of the call.
- The text goes to our server and the AI provider, as with typing. The room of a call expires after a day and is deleted at the next call after that, or at once when the student deletes the pitch.
- We send Voqalize no name and no pitch text when a call starts, only a random word.
- No real person's voice is copied. Mira is fictional and does not speak as a real investor.

## What is tested

All of it on one computer. None of it is a live Voqalize call.

| Part | How |
|---|---|
| Calculator, understanding of spoken numbers, rooms, limits, two guests at once, worker against Voqalize's simulator | `backend/tests` |
| The database rooms on a real PostgreSQL | `backend/tests/test_database.py`, runs in CI |
| Whole calls in a real browser with a pretend microphone: ten turns, interruptions of the line, blocked microphone, no credit, time-outs, hanging up, phone size, voice switched off | `tests/voice` |

Still open until there are keys: speech recognition of Indian English and Hindi, the sound of the voice, the real delay, echo and noise, Voqalize's own network, and a real phone.

Backend tests:

```powershell
.\venv\Scripts\python -m pip install pytest
```

```powershell
.\venv\Scripts\python -m pytest backend\tests
```

For the browser tests, stop your own server first: the test bridge takes its place. Install once:

```powershell
.\venv\Scripts\python -m pip install aiortc; npm install --no-save playwright; npx playwright install chromium
```

The website must run with `NEXT_PUBLIC_VOICE_ENABLED=1` and `VOICE_CONNECT_SRC=http://localhost:8000` in `frontend\.env.local`. Remove the second line afterwards. In a second window:

```powershell
.\venv\Scripts\python tests\voice\bridge.py
```

And in a third:

```powershell
node tests\voice\browser.js desktop; node tests\voice\browser.js phone; node tests\voice\browser.js trouble
```

## 90-second demo

Practise it once with the clock. Use headphones, so Mira does not hear herself.

| Time | Do or say | On the screen |
|---|---|---|
| 0:00 | "Every college project gets told it is a great idea. Dragon Tank does the opposite." Press **Start the call** | Mira greets you |
| 0:12 | "We sell lunch for 100 rupees. Ingredients cost 65, delivery costs 40, and there are no other costs. We sell 10,000 lunches a month." | −₹5 is ringed, −₹50,000 a month |
| 0:28 | Interrupt Mira: "Change delivery to 25 rupees." | Mira stops at once. ₹10 for each order |
| 0:40 | "What if ingredients go up 20 percent?" | The what-if opens beside the saved plan: −₹3 |
| 0:52 | "Raise the price to 110 in that scenario." | ₹7, a margin of 6.36% |
| 1:02 | "Discard this scenario." | The saved plan is back |
| 1:08 | "I want 20 lakh rupees for 10 percent." | Mira's practice offer, marked as fictional |
| 1:20 | "Show me the report." Then to the audience: "The AI writes the words. The numbers and the score are checked by code." | Score, proof for each area, how the plan changed |

If the call fails on stage, press **Keep typing** and type the same sentences. The numbers behave the same.

## What was there before, and what is new

Work on voice started from commit `f9f45c0`.

| Before | New |
|---|---|
| Typed pitch with six Dragons, evidence-based score, notebook, verdict, classes, home page with a calculator | Spoken pitch with Mira over Voqalize, in English and Hindi |
| Dictation button of the browser | Two-way call with interruption, captions and reconnecting |
| Numbers were only text in the report | Numbers page with what-ifs, undo and a saved plan, for typing too |
| – | Screen actions through Voqalize Stage, practice negotiation, contradictions and "How your plan changed" in the report |

Built with: [Voqalize](https://voqalize.com) (`voqalize-agent-sdk`, `@voqalize/client-transport`, `@voqalize/stage`), [Pipecat client](https://github.com/pipecat-ai) (`@pipecat-ai/client-js`), FastAPI, Next.js, React, Tailwind CSS, Google Gemini, Supabase, httpx. Tests use aiortc and Playwright.
