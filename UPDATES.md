# Dragon Tank: current state

Last updated 1 January 2027. This is one page for whoever picks the project up next. It records what exists, what is broken, and what is still waiting on a decision. It is not a plan.

## What it is

Dragon Tank is a browser boardroom for student founders. You pitch a college project to six AI "Dragons" who question it one at a time, score it against evidence you actually gave, and end with a verdict: in, in on one condition, or out. The Dragons are AI characters inspired by public business personalities. They are not those people, who have not taken part in or approved the project, and no real investment is offered.

- Live demo: https://dragontank-nbza.vercel.app/
- Repo: https://github.com/keshav-kr-agrawal/dragon_tank (public, `main`, last push 26 December 2026)
- Repo used for the December hack-mas entry: https://github.com/keshav-kr-agrawal/hackmas-dragon-tank

Stack: Next.js 16 frontend, FastAPI backend, Gemini as the main model with OpenAI as a fallback, optional Supabase for classes, optional Voqalize for the voice call. It needs a Gemini key to run.

## What is built and working

From the repo README, checked live on 1 January 2027.

- Guided start: five short questions build a pitch, and "I don't know yet" is an allowed answer.
- Pitch by typing or speaking. One Dragon answers at a time and goes for the weakest part. The student can choose who answers.
- Word explanations: select any words in a reply for Meaning, Formula or In my project. Hard words are already underlined. Answers land in the notebook on the right and take follow-up questions. English or Hinglish.
- Next steps after each answer: how to answer better, tests to run this week with a clear pass or fail, what could kill the project, and what customers use today.
- "I did this": the student reports what happened and the Dragons judge the new proof.
- Scoring the model does not control. `backend/evaluation.py` scores four areas (real need 30%, money 30%, can you build it 20%, can it grow 20%), and caps the total when evidence is only a claim, when one sale makes no profit (40), or when money was never discussed (45). Margin, break-even, share of users who pay and valuation are computed in Python from the student's own numbers.
- Verdict: all six Dragons vote with reasons, shareable as a picture and savable as a PDF.
- Pitch kit: one-minute script with a practice timer, a slide outline and three likely jury questions, built only from what the student said, with missing facts left as marked gaps.
- Numbers page: price, costs and orders with what-ifs beside the saved plan, and an undo.
- Classes: a teacher makes a class with no account, teams join by link or six-letter code, verdicts are signed server-side so a score cannot be edited in the browser, and the class view downloads as a spreadsheet.
- Voice, optional: "Mira", a fictional investor who listens, answers aloud, can be interrupted, and points at the student's numbers while speaking. Built on Voqalize. `docs/voqalize.md` says plainly that it was tested against Voqalize's own simulator with a stand-in for the AI, and that no live Voqalize call has been made yet, because that needs an account and its keys.
- The last 20 pitches are saved in the browser only.
- Tests and CI: `backend/tests/` covers the engine, economics, classes, database, security and voice. `.github/workflows/ci.yml` runs `supabase/classes.sql` on a real database, replays the attacks in `test_security.py`, and scans dependencies.

## What is broken

**The Final Ruling does not produce a verdict.** Last checked on the live demo on 19 December 2026: the page loads, a typed pitch gets a mentor reply, but pressing the button for the final ruling does nothing and the status stays at "Awaiting Pitch". The fault was traced to the ruling step's own code, not to the API key or to the free Gemini quota running out. The verdict screen itself exists (`frontend/components/pitch/Verdict.tsx`), so what is broken is the path that asks for the ruling, not how a verdict is displayed. Nothing has been committed since, and the repo has had no push since 26 December.

Two caveats on that. It is a check from 19 December, not a test run today, so treat it as current only until someone runs a full pitch on the demo. And it matters more than a cosmetic bug: the verdict is the product's payoff, and it is the thing the class feature signs and stores.

## hack-mas 2026 submission

- The event ran 30 to 31 December 2026. The entry was submitted on 31 December, confirmed in chat at 11:12 PM IST.
- It went in from a fresh repo, https://github.com/keshav-kr-agrawal/hackmas-dragon-tank, created 31 December 2026 at 6:45 PM IST, public, described as built for hack-mas. It carries the same code as the old repo, with a README written for the event and no older history in it.
- A demo video was recorded for the entry. Its link is not stored in either repo, so the video lives only on the hack-mas submission.
- Both READMEs point at the same Vercel deployment for the live demo.
- Status: submitted, nothing heard back. The event publishes no judging criteria, so there is nothing to prepare against.

## The Developers Assemble route (Voqalize)

On 1 January 2027 at 8:01 PM IST a mail arrived in keshavhack13@gmail.com. Display name "communityX Buildathon", sender on events@communityx.in, Reply-To on voqalize.com, signed as a Voqalize co-founder, subject "Pitch me something, Dragon Tank Mentor". An earlier mail from the same sender arrived 31 December 2026 at 6:21 AM IST carrying the same endpoint. Message ID for the 1 January mail: `1a2d1a9a2fa1341b`.

What it asks for:

1. Connect Voqalize's MCP server to Claude Code. The mail's command uses the `claude mcp add` CLI, http transport, server name `voqalize`, and the endpoint `app.voqalize.com/mcp/`. The exact paste-ready line is in the mail above. It is deliberately not copied into this file, so that nobody runs it out of a repo.
2. Then, in an empty folder, paste a build prompt from the same mail. It asks for a small pitch-practice web app (pitch for one minute, a tough investor asks three hard questions out loud, a scorecard fills in on screen), a Voqalize voice agent created through the MCP server, and a test call on localhost to finish.
3. Deadline stated in the mail: entries close 9 January 2027, 11:30 PM IST. The same mail offers $70 in credits and a WhatsApp community.

**Nothing here has been run. Nothing has been connected.**

What connecting it would give that server: an MCP server registered in Claude Code runs with the session, so it shows up as tools the coding agent can call and can see the project and the conversation it is used in. This one is asked to create a Voqalize agent and its credentials and to start a build from code, which means it would act on the Voqalize account and hand an agent key back into the session. It stays connected until it is removed. It is a standing grant, not a one-off.

Two things worth knowing before deciding. The repo already has the Voqalize voice integration (`docs/voqalize.md`, `backend/voice.py`, `backend/rooms.py`, `backend/stage_gen.py`), and that doc says the agent and its keys can also be made by hand in the Voqalize dashboard. So the MCP connection is a shortcut for creating the agent, not the only way to get Mira working. And the event's rules were read on 26 December as requiring work built for the contest. If that reading still holds, Dragon Tank as it stands may not qualify, and the Mentor idea would have to be built fresh.

## Dragon Tank Mentor

This is the direction the Voqalize mail is pushing: a pitch coach that argues back like an investor. The student pitches, an investor pushes on the weak parts, and the student has to defend the numbers out loud. It is not built. Nothing in either repo implements it.

It sits close to what Mira already does, a voice investor who interrupts and points at numbers, so the honest framing is that Mentor is a different product wrapped around the same voice and scoring machinery: a coach that keeps pushing, rather than a boardroom that ends in a verdict.

## Open decisions

1. **Which repo is the trunk.** `dragon_tank` and `hackmas-dragon-tank` now hold the same code with different READMEs, and two trunks will drift. Pick one and archive the other.
2. **Fix the Final Ruling before anything else is demoed.** It is the payoff, and it does not work.
3. **Whether to connect the Voqalize MCP server.** It is a standing grant to a third party inside the coding agent, and the same result is reachable by making an agent and keys by hand in the Voqalize dashboard.
4. **Whether Mentor is new work or an extension of Dragon Tank.** That decides whether it can be entered in Developers Assemble at all.
5. **Names and likeness.** The six Dragons voice real Shark Tank India investors with AI-written lines, and the name sits close to Shark Tank and Dragons' Den. An earlier read suggested invented mentors and a rename. No decision has been made, and both the repo and the demo are public.
6. **`business.md` is in a public repo.** It carries the college-paid pricing plan. Fine if that is intentional.

## How this was checked

- The repo was read live on 1 January 2027: file tree, README, `docs/voqalize.md`, `frontend/components/pitch/Verdict.tsx`.
- The 1 January mail was read in keshavhack13@gmail.com, message ID above.
- The hack-mas date and repo come from the repo's own creation time and from chat on 31 December 2026.
- The Final Ruling fault is the 19 December 2026 live check. It has not been retested, so it stands until someone runs a pitch on the demo.
