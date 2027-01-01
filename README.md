# 🐲 Dragon Tank

**Pitch your college project to six tough AI Dragons. Find out what is weak, understand every word they say, and leave knowing what to test this week.**

Dragon Tank is a learning tool. The Dragons are AI characters inspired by public business personalities. They are not the real people, who have not taken part in or approved this project, and no real investment is offered.

## What a student can do

- **Start without a perfect pitch**: five short questions build it, and "I don't know yet" is an allowed answer.
- **Pitch** by typing or speaking. One Dragon answers at a time and goes for the weakest part of the project. The student can also choose who answers.
- **Select any words** in a reply and choose **Meaning**, **Formula** or **In my project**. Difficult words are already underlined and can be clicked. The explanation appears in the notebook on the right (a sheet on phones), uses the project's own numbers, and takes follow-up questions.
- **Choose English or Hinglish** before pitching. The Dragons' replies and the explanations both follow it, and the browser remembers it.
- **See what to do**: how to answer the Dragon's question well, tests to run this week with a clear pass or fail result, what could kill the project, and what customers use today.
- **Do the test, then come back**: press "I did this", report what happened, and the Dragons judge the new proof.
- **Get a score that is hard to earn** (see below). Every reply shows what the answer did to the score.
- **Ask for the final verdict**: all six Dragons say in, in on one condition, or out, with reasons, followed by the one test to do this week. Asking for it never changes the score. The verdict can be shared as a picture, and the full report saved as a PDF.
- **Get a pitch to present**: a one-minute script with a practice timer, a slide outline and three likely jury questions. It uses only what the student said. Missing facts are left as marked gaps, and any number the student never gave is flagged by code.
- **See the numbers**: price, costs and orders on one page, with what-ifs beside the saved plan and an undo.
- **Pitch out loud to Mira** (optional): a fictional AI investor who listens, answers aloud, can be interrupted, and points at the student's numbers while speaking. Built with [Voqalize](https://voqalize.com). Setup, privacy and a 90-second demo: [`docs/voqalize.md`](./docs/voqalize.md).
- **Submit to a class** or hackathon with one press, and withdraw it later.
- **Keep several projects**: the last 20 pitches are saved in this browser only, and can be continued or deleted on the home page.

## What a teacher or organiser can do

`/classes` makes a class without any account. Teams join with a link or a six-letter code. The teacher's private page shows every team's score, the proof behind it, how far it has improved, what to ask it, and which area the whole class is weakest in. It downloads as a spreadsheet.

- Verdicts carry a server signature, so a score cannot be edited in the browser. Students can still make false claims to the Dragons, so teachers should ask for the proof.
- The teacher's key is in the private link after the `#`. Only its hash is stored, so a lost link cannot be recovered.
- Teachers see only what a team submits, never private notes.

To switch classes on, connect Supabase (`SUPABASE_URL` and `SUPABASE_SECRET_KEY`) and run [`supabase/classes.sql`](./supabase/classes.sql) once. To try them without a database, start the backend with `CLASSES_IN_MEMORY=1`.

A new class holds 40 teams (`CLASS_TEAM_LIMIT`). To sell more room to one college, raise `team_limit` for its class, as shown at the end of `classes.sql`.

## Why the feedback is not "great idea!" every time

The AI writes the words, but it does not have the last say on the score. [`backend/evaluation.py`](./backend/evaluation.py) enforces these rules in code:

| Evidence | Example | Highest score |
|---|---|---|
| Not discussed | – | No points |
| Only your word | "Students will love this" | 4 / 10 |
| Early proof | 25 interviews, a rough prototype | 6 / 10 |
| Tested for real | 80 students used it for a month | 8 / 10 |
| Proven | 40 people paid and 22 paid again | 10 / 10 |

- Four areas are scored: real need (30%), money (30%), can you build it (20%), can it grow (20%).
- Evidence must match the founder's own words. If the AI claims proof the student never mentioned, it is treated as only a claim.
- The Dragons criticise the idea, never the student. Sentences with insulting words are removed by code.
- If one sale makes no profit, the total cannot go above 40. If money has not been discussed, it cannot go above 45.
- Margin, break-even, share of users who pay, and valuation are calculated in Python from the student's numbers, not by the AI.
- Below 50 points, no Dragon can give an unconditional "in".
- If the AI cannot be reached, the app says so and keeps the student's text. It never shows a made-up review. Common business terms still work from a built-in glossary.

## Quick start

You need Node.js 20.9+, Python 3.12+ and a [Gemini API key](https://aistudio.google.com/). On a Mac or Linux:

```bash
./setup.sh
```

It installs everything and asks for your keys. Press Enter for the Voqalize ones if you do not want voice. Then start everything:

```bash
./start.sh
```

On Windows, use the commands in [`docs/voqalize.md`](./docs/voqalize.md).

Open http://localhost:3000. The browser calls `/api` on the same address and Next.js forwards it to the backend (`BACKEND_URL`, or `http://localhost:8000` by default), so the frontend needs no settings of its own.

Run the backend tests:

```bash
pip install pytest httpx && python -m pytest backend/tests
```

## How it is built

```
Browser (Next.js 16, React, Tailwind)
   │  POST /api/pitch      one turn, or the final verdict
   │  POST /api/explain    word meaning, formula, private question
   │  POST /api/kit        script, slides and likely questions
   │  /api/classes         classes and submitted verdicts
   ▼
FastAPI ── Gemini (several models) ── OpenAI if Gemini fails
   │         └─ evaluation.py checks and scores every answer
   └─ Supabase (optional) stores sessions
```

For typing, the backend keeps no session. The browser sends the conversation with each request, so a dropped connection or a serverless restart cannot make the Dragons forget the project. Voice calls do need a room on the server: see [`docs/voqalize.md`](./docs/voqalize.md).

| Path | What it does |
|---|---|
| `backend/server.py` | Dragons, prompts, AI calls, API |
| `backend/evaluation.py` | Evidence rules, scores, arithmetic |
| `backend/pitch.py` | One turn of a pitch, the same for typing and voice |
| `backend/economics.py`, `backend/spoken.py` | The calculator, and finding numbers and commands in a sentence |
| `backend/voice_api.py`, `backend/rooms.py` | Voice calls: start, rooms, worker endpoints |
| `backend/voice.py` | The voice worker with Mira. Runs on its own |
| `backend/classes.py` | Classes and their storage |
| `backend/signing.py` | Signatures on scores and verdicts |
| `backend/limits.py` | Request limits |
| `backend/glossary.py` | Built-in business terms with formulas |
| `backend/tests/` | Tests for all of the above |
| `frontend/components/HomePage.tsx` | Home page and calculator |
| `frontend/components/PitchBoardroom.tsx` | Pitch room |
| `frontend/components/pitch/` | Dragon drawings, notebook, word selection, guided pitch, verdict, share picture, saved pitches |
| `frontend/components/voice/` | The call in the browser and Mira's screen actions |
| `scene.json` | The plan of the screen actions |
| `tests/voice/` | Whole calls in a real browser, without a Voqalize account |
| `supabase/schema.sql` | Database setup |

## Before you launch

1. Set `GEMINI_API_KEY` on the server, and a spending limit for it in Google AI Studio.
2. Set `NEXT_PUBLIC_CONTACT_EMAIL`, so the privacy and terms pages show how to reach you. Have someone who knows Indian data protection law read both pages.
3. Set `NEXT_PUBLIC_SITE_URL` if you do not host on Vercel. Link previews need it.
4. Run [`supabase/classes.sql`](./supabase/classes.sql), also if you do not want classes: with it, all copies of the server count requests together. Without it each copy counts for itself, so the limits are only approximate. Then check the limits: `REQUESTS_PER_MINUTE` (one network, 240), `REQUESTS_PER_NETWORK_PER_DAY` (2500) and `REQUESTS_PER_DAY` (everyone together, 5000), which caps the AI bill. If Cloudflare or a similar service stands in front of your host, set `PUBLIC_PROXIES=1`.
5. If you ran an older `supabase/schema.sql`, remove the rule that let every logged-in user read every pitch:

```sql
DROP POLICY IF EXISTS "Allow authenticated read own sessions" ON public.sessions;
```

Supabase is optional. Without it there are no classes and no conversation is stored on the server, and the privacy page says so by itself. With it, use the secret key, not the public one: the tables refuse everything else.

### Security and scale

- **Signed scores.** The server keeps no pitch in memory, so any number of copies can run side by side. The browser carries the scores and the Dragons' replies, each with a signature. Edited ones are ignored, so a verdict submitted to a class was really given by the Dragons. What a student *claims* cannot be checked by software.
- **Rushes.** One server waits for up to 64 AI answers at once (`AI_THREADS`). Your Gemini plan has its own limit per minute, and that is usually reached first: check it before a big event.
- **Classes** are written in one database step, so many teams can submit together without overfilling a class. The class list loads only scores. Full reports load when a team is opened.
- **Locked tables.** Browsers cannot read or write any class, submission or counter, even with the public Supabase key. Internet addresses are stored only as a code.
- **Checks on every pull request** run `classes.sql` on a real database, repeat the attacks in `backend/tests/test_security.py` and look for known security problems in the packages.
- **Known limit:** page scripts use `'unsafe-inline'` in the Content-Security-Policy, which keeps pages cached and fast. Nothing in the app inserts typed text as HTML; keep it that way.

## The six Dragons


<details>
<summary><b>1. Ashneer Grover — Financial Discipline & Unit Economics Mentor</b></summary>

- **Core Scrutiny**: Unit economics, manufacturing/hosting costs, gross margin integrity (>60%), eliminating student subsidies.
- **Formal Guidance Focus**: Instructs students on real-world cost accounting: customer acquisition cost, payment gateway fees, server compute costs, and pricing structures that generate cash from Day 1.
- **Constructive Scolding Trigger**: Negative unit contribution margins, offering free products without pricing models, or celebrating survey form responses instead of paying customers.
- **Tone**: Formal, direct, no-nonsense boardroom executive.
</details>

<details>
<summary><b>2. Aman Gupta — Customer Need & Distribution Mentor</b></summary>

- **Core Scrutiny**: Real consumer adoption, product-market fit, packaging aesthetics, campus brand virality, and quick-commerce channels.
- **Formal Guidance Focus**: Guiding student founders to narrow down a cluttered feature set into one crisp "Hero Product" that solves an urgent consumer irritation.
- **Constructive Scolding Trigger**: Building products nobody asked for, disguising classroom assignments as commercial ventures, or failing to articulate why anyone will switch from existing alternatives.
- **Tone**: Energetic, street-smart, razor-sharp yet supportive.
</details>

<details>
<summary><b>3. Peyush Bansal — DeepTech Moat & Societal Purpose Visionary</b></summary>

- **Core Scrutiny**: Technical feasibility, proprietary engineering moats, automation, and long-term societal utility for Bharat’s 140 Crore citizens.
- **Formal Guidance Focus**: Helping student engineers build defensible architectures (patents, proprietary datasets, hardware automation) that cannot be cloned overnight by Big Tech.
- **Constructive Scolding Trigger**: Building thin API wrappers around generic models, presenting toy scripts without scalable backend infrastructure, or lacking problem-solving intent.
- **Tone**: Calm, deeply empathetic, highly intellectual, and visionary.
</details>

<details>
<summary><b>4. Namita Thapar — Operational Feasibility & Regulatory Leader</b></summary>

- **Core Scrutiny**: Physical supply chains, 60–90 day distributor working capital cycles, regulatory compliance (FSSAI, CDSCO, BIS, IT Act), and corporate liability.
- **Formal Guidance Focus**: Stress-testing whether a student team has the legal and logistical bandwidth to operate without burning out or running afoul of Indian law.
- **Constructive Scolding Trigger**: Making unsubstantiated medical/health claims, ignoring statutory compliance, or assuming physical fulfillment runs on magic.
- **Tone**: Dignified, corporate, disciplined, and authoritative.
</details>

<details>
<summary><b>5. Anupam Mittal — Market Sizing & Strategic Growth Mastermind</b></summary>

- **Core Scrutiny**: Total Addressable Market (TAM), India 1 (Affluent) vs. India 2 (Aspirational) sizing, structural unit economics, and network effects.
- **Formal Guidance Focus**: Teaching founders how to model cohort retention, calculate customer lifetime value, and expand beyond university walls into national markets.
- **Constructive Scolding Trigger**: Claiming "everyone in India will use our app", conflating surface activity with traction, or dodging questions on user churn.
- **Tone**: Articulate, analytical, chess-player mentality, and dignified.
</details>

<details>
<summary><b>6. Vineeta Singh — Unit Contribution & Retention Mentor</b></summary>

- **Core Scrutiny**: Cash-on-delivery logistics, Return-to-Origin (RTO) rates, 30-day and 90-day repeat cohort retention, and customer acquisition costs.
- **Formal Guidance Focus**: Guiding founders to balance academic commitments with operational discipline, proving product love through high organic repeat rates.
- **Constructive Scolding Trigger**: Boasting about total downloads when 95% of users churn within 7 days, or burning cash on advertisements without organic word-of-mouth.
- **Tone**: Fast-paced, intense, empathetic to student hustle, yet mathematically unyielding.
</details>

---

## 🔐 Security & API Key Management Vault

> [!IMPORTANT]
> **API Key Security is a Top-Priority Operational Invariant in Dragon Tank.**  
> Under no circumstances should real API keys, tokens, or private credentials be committed to version control, exposed in client bundles, or logged in console output.

### 🛡️ The 5 Golden Rules of Key Security

1. **Zero-Key Invariant in Git History**: Real `.env` files are permanently ignored via [`.gitignore`](./.gitignore). Never commit `.env`, `.env.local`, or any variant.
2. **Clear Architecture Boundary (Client vs. Server)**:
   - **Backend Private Zone** (`backend/.env`): Holds sensitive master secrets (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, and `SUPABASE_SECRET_KEY`).
   - **Frontend Public Zone** (`frontend/.env.local`): Only holds `NEXT_PUBLIC_` endpoints (`NEXT_PUBLIC_API_URL`, and the public `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - **Warning**: Never prefix private AI keys with `NEXT_PUBLIC_`. All LLM calls and private transactions are mediated exclusively through the FastAPI backend.
3. **Least Privilege Principles**: When generating API keys:
   - Restrict your Gemini and OpenAI keys to their intended models.
   - For Supabase, use Row Level Security (RLS) so the public anon key can only perform permitted operations.
4. **Automated Secret Scanning**: Pre-commit hooks block any accidental key pushes before they leave your workstation.
5. **Immediate Incident Protocol**: If a key is accidentally exposed, revoke it immediately and follow the [Incident Response Playbook](#-emergency-incident-response-playbook) below.

### 🔒 Environment File Architecture

```
dragon-tank/
├── .env.example              <-- Checked into git (Clean template with placeholder values)
├── .env                      <-- Local only (IGNORED BY GIT - Contains actual backend keys)
├── backend/
│   ├── .env.example          <-- Checked into git (Clean template for backend)
│   └── .env                  <-- Local only (IGNORED BY GIT)
└── frontend/
    ├── .env.example          <-- Checked into git (Clean template for client)
    └── .env.local            <-- Local only (IGNORED BY GIT - ONLY contains NEXT_PUBLIC_ values)
```

### ⚙️ Setting Up Pre-Commit Secret Scanning

Protect your repository by installing pre-commit secret detection:

```bash
# 1. Install pre-commit and gitleaks or detect-secrets
pip install pre-commit detect-secrets

# 2. Initialize pre-commit hook config
cat << 'EOF' > .pre-commit-config.yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.18.2
    hooks:
      - id: gitleaks
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v4.6.0
    hooks:
      - id: check-added-large-files
      - id: check-merge-conflict
      - id: detect-private-key
EOF

# 3. Install the git hook into .git/hooks
pre-commit install
```

### 🚨 Emergency Incident Response Playbook

If you suspect an API key was ever accidentally staged or pushed to a remote repository:

1. **Immediate Revocation**: Go to the provider console and delete/revoke the key instantly:
   - [Google AI Studio (Gemini Keys)](https://aistudio.google.com/app/apikey)
   - [OpenAI API Keys Console](https://platform.openai.com/api-keys)
   - [ElevenLabs Profile Keys](https://elevenlabs.io/app/speech-synthesis)
   - [Supabase Project API Settings](https://supabase.com/dashboard/project/_/settings/api)
2. **Purge Git History**: Do not just make a new commit deleting the file—the key remains in your git tree. Run [git-filter-repo](https://github.com/newren/git-filter-repo):
   ```bash
   # Install git-filter-repo
   pip install git-filter-repo

   # Scrub any trace of .env from all historical commits
   git filter-repo --path .env --invert-paths --force
   git filter-repo --path backend/.env --invert-paths --force

   # Force push sanitized history to your remote (requires admin permissions)
   git push origin --force --all
   ```
3. **Issue New Key**: Generate a fresh key and place it solely in your local `.env`.

---

## 🗄️ Database Architecture & Supabase pgvector

Dragon Tank can use **Supabase PostgreSQL 15** to keep pitch sessions. It is optional. The `market_benchmarks` table is set up for later use; the app does not read it yet.

### Schema Deployment (One-Click)

1. Open your [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to the **SQL Editor**.
3. Copy the entire contents of [`supabase/schema.sql`](./supabase/schema.sql) and paste it into the editor.
4. Click **Run**.

```sql
-- 1. Enable Required PostgreSQL Extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Pitch Sessions Table (Transcripts, UUID & JSONB Metrics)
CREATE TABLE IF NOT EXISTS public.sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id TEXT UNIQUE NOT NULL,
    transcript JSONB NOT NULL DEFAULT '[]'::jsonb,
    business_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Indian Market Benchmark Knowledge Table (pgvector)
CREATE TABLE IF NOT EXISTS public.market_benchmarks (
    id BIGSERIAL PRIMARY KEY,
    industry TEXT NOT NULL,
    stat TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    embedding VECTOR(768),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- High-performance HNSW vector index for sub-millisecond similarity search
CREATE INDEX IF NOT EXISTS idx_market_benchmarks_embedding 
ON public.market_benchmarks 
USING hnsw (embedding vector_cosine_ops);
```

### 🛡️ Row Level Security (RLS) Setup
The schema automatically enforces airtight RLS:
- `public.sessions`: Only the backend `service_role` can write transcripts; authenticated founders can view their own sessions; unauthorized public queries are blocked.
- `public.market_benchmarks`: Public read-only access for reference stats; write access is locked to the backend service role.

---

## License

MIT
