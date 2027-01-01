# Dragon Tank: build plan

Written 1 January 2027. `business.md` says where the business should go. This page says what to build, in what order, and what must be true before the next step starts.

**Order: students first, then one teacher, then one paying department.** A college pays only if its teams use Dragon Tank and come back. So the student experience has to work before mail ID sign-in and payments are worth building.

**The number to watch:** teams that come back with the result of a real test. This is the north star in `business.md`. Not visits, not sign-ups.

## Stage 1. Student friendly (weeks 1 and 2)

A first-year student on a phone, with no business words and no teacher beside them, should get from opening the site to knowing one thing to do this week.

Built on this branch:

| What was wrong, seen on the live site on 1 January | Now |
|---|---|
| The verdict called a student's business "delusional" and "a high-school tuck shop". The Dragon profiles told the AI to scold. | The profiles ask for the gap and its fix. Code also removes sentences with insulting words. |
| Pressing Final verdict lowered the score from 56 to 53, although the student had said nothing new. | The button cannot change the score. New words still can. |
| "One sale costs us ₹78" left the numbers on a phone as a row of dashes. | It shows ₹42 left and a 35% margin. Unknown numbers are hidden. |
| Hinglish was only in the word explanations. | The student chooses before pitching, the Dragons answer in it too, and the browser remembers. |
| The verdict ended with Share and PDF. | It first gives one test for this week, with the result to look for. |
| A returning student saw only "Continue". | The home page shows the test that is waiting. |

Still to do in this stage:

1. **Watch five students use it on their own phones.** Say nothing and write down where they stop. This decides the rest of the list.
2. **Keep half-finished answers.** The five questions are lost if the phone closes the page.
3. **Count without accounts.** Pitches started, verdicts, tests reported. No names and no pitch text. Without this the gate below cannot be measured.
4. **Move a pitch to another device.** Today it lives in one browser, and students share laptops.

**Gate to stage 2:** of 20 students who are not friends of the team, 12 reach a verdict without help and 5 report a real test within 10 days. These numbers are a first guess. Change them before the trial, not after.

## Stage 2. One teacher, one class (weeks 3 to 6)

Classes are built, but **they are switched off on the live site** because no database is connected. No college can try the product until this is done.

1. Connect Supabase, run `supabase/classes.sql`, and set `SIGNING_SECRET`.
2. Set the contact email, and have the privacy page checked by someone who knows Indian data protection law.
3. Run one free pilot of up to 40 teams, with an E-Cell or one faculty member.
4. Add a one-page pilot report: teams, first and latest score, tests reported, the weakest area of the class.

Check the AI limits before the day: the server stops at 5,000 requests a day for everyone together, and the Gemini plan has its own limit per minute.

**Gate to stage 3:** the teacher sets up a second class without being asked.

## Stage 3. First paid department (weeks 7 to 12)

Build only what the first buyer needs in order to pay:

1. Sign-in with college mail ID and a list of approved domains. Pitching stays open without an account, so a student can always try it first.
2. Teacher and admin roles, and classes by department and semester.
3. A yearly department pack, paid by invoice and bank transfer. Online payment comes when invoices become slow.
4. Deletion and consent controls for the college.

**Gate to stage 4:** three departments have paid, and one has renewed or added a class.

## Later, and why not now

| Idea in `business.md` | Wait until |
|---|---|
| League, leaderboard, hackathon pack | Two colleges have active classes. A league of one is empty. |
| Proof Passport, hiring | Teachers check proof in Dragon Tank. Until then it only repeats claims. |
| Sponsor challenges | There are enough active teams to show a sponsor. |
| Founder OS, mentor bench, API, white-label, global | Paying colleges ask for it. |

## Decisions only the founders can make

1. **The Dragons' names.** They use the names of real investors, with lines written by AI. A college's legal office will ask about this, and it gets harder to change once colleges use it. Recommendation: invented names before the first pilot. What each Dragon tests stays the same.
2. **Which repository is the main one.** `dragon_tank` and `hackmas-dragon-tank` hold the same code. Recommendation: keep `dragon_tank` and archive the other.
3. **Whether `business.md` and this page stay public.** Both describe plans and prices.
