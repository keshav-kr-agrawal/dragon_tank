# What Dragon Tank is

Read from the repository on 31 December 2026: `README.md`, `backend/`, `frontend/`, the tests and the running app. The film may only claim what is in this file.

## The problem
Students and first-time founders hear "great idea" from friends. Nobody asks about cost, profit, law or repeat customers until a jury or an investor does, and then it is too late to prepare.

## Who it is for
College students with a project, their teachers, and hackathon teams. The home page says "Pitch your college project to six AI investors." The film says "startup", as the brief asks. The app itself keeps speaking to students.

## How it works
1. The founder types a pitch. Six Dragons listen and **one** answers, the one whose subject is weakest.
2. The reply names the problem and ends in one question. Hard words are underlined. A tap opens a note: meaning, formula, "for your project".
3. The founder answers with proof. The score moves only with evidence.
4. Price, costs, orders and fixed costs go into a calculator. What-ifs can be tried, kept, undone or discarded.
5. "Final verdict": all six vote *in*, *in on one condition* or *out*, each with a reason. A score card, a list of tests and a PDF report follow.

## The six Dragons
| Tests | The question behind it (the app's own words) |
|---|---|
| Profit | After every cost, what is left for you? |
| Customers | Why would anyone switch to this? |
| Technology | What stops someone copying it tomorrow? |
| Operations | Is it legal, safe and possible to run every day? |
| Market | How many people will really pay for this? |
| Repeat sales | Do customers come back a second time? |

## What is worked out in code, not by the AI
- **Arithmetic** (`backend/economics.py`): what is left from one order, margin, monthly total, break-even.
- **Score limits** (`backend/evaluation.py`): a claim is worth at most 4 of 10, early proof 6, tested 8, proven 10. Need counts 30, money 30, feasibility 20, scale 20. Without a profit on each sale the total stops at 40.

This is the difference from a general chatbot: fixed roles, one hard question at a time, a score that charm cannot raise, and numbers no model made up.

## What works, and what the film leaves out
| Part | State | In the film |
|---|---|---|
| Pitch, replies, terms, score, notebook | works, filmed live | yes |
| Calculator with what-ifs | works, filmed live | yes |
| Verdict with six votes, list of tests | works, filmed live | yes |
| Pitch kit (script, slides, jury questions), PDF, share picture | in the code | not shown |
| Classes for teachers | needs a Supabase project | not shown |
| Voice call with Mira through Voqalize | in the code, needs keys. The repository says no live call has been made yet | **not shown, not claimed** |
| Spoken Dragon replies | a function exists in the backend, typed replies are not spoken in the app | the film voices one real reply and says so on screen |

## Not claimed anywhere
User numbers, revenue, funding, partners, testimonials, accuracy, success rates. The repository holds no evidence for any of them.
