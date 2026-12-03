# Deck claims check

Both decks were read slide by slide and compared with what this repository
actually does. **Status** is one of: **OK** (true today), **Partly** (true
with a caveat), **Not built** (roadmap, not working), **Unsourced** (a number
with no source in the repo), **Wrong**. Nothing in the decks was edited.

The fixes already made to the *website* copy (roadmap labels, removed invented
numbers) apply to the same claims below — a judge who opens the site next to
the deck should see the same story.

## Use this deck: `QueueLess_AI_CodeFlux_Hackathon.pptx`

It is modest, labels its demo data ("Illustrative Demo Data") and calls the
business model "illustrative … to be validated with pilot partners". Fixes:

| Slide | Claim | Status | Say instead |
|---|---|---|---|
| 4 | "Scan a QR or tap join" | OK (QR join was added; `/?join=<counter>`) | — |
| 6 | Architecture shows a **Kiosk** client | Partly | "Browser kiosk demo"; hardware kiosk is roadmap |
| 6 | "A working prototype today" | OK | Add: "runs on seeded demo data; no real venue yet" |
| 8 | Team: OM, JIYA, MANTHAN, ABHINAV | Check | The other deck lists different names — make them match |

## Do not present as-is: `QueueLess_AI_Team_Dominator.pptx`

| Slide | Claim | Status | Note / say instead |
|---|---|---|---|
| 1 | "QR · SMS · WhatsApp · Kiosk" | Partly | QR: yes. WhatsApp/SMS **alerts**: code exists, off by default, **never run against a live Twilio account**. Join-by-SMS: not built. Kiosk: browser demo only. |
| 1 | "35 languages" | Partly | The language picker lists 35, but translation is Google Translate (machine quality). The assistant itself speaks English and Hindi. |
| 1 | "Real-time priority AI" | Partly | Priority is a deterministic score (category + waiting-time bonus), recomputed live. It is rules, not learned. |
| 1, 5, 7 | "136 **real** counters", "real venues, real counters, real tokens" | Wrong | They are seeded demo data. Tokens issued in the demo are real *rows in the demo database*, not real people at real venues. |
| 2 | "6.5 billion hours a year" | Unsourced | Needs a citation or removal. |
| 2 | "3 hrs average hospital wait" | Unsourced | Same. |
| 2 | "₹4,200 average daily wage lost per visit" | Unsourced, implausible | Looks roughly an order of magnitude above an average daily wage. Verify or drop. |
| 2 | "68% of elderly report queue-related health issues" | Unsourced | Same. |
| 2 | "40% abandon a service due to queues" | Unsourced | Same. |
| 3 | "Works on 2G", "no smartphone required" | Not built / unmeasured | A smartphone browser is required today. Staff can add a person from the queue board; that is the no-phone path. |
| 3 | Missed-call / SMS join on "₹500 keypad phones", alerts "in Hindi + 11 languages" | Not built | Roadmap. |
| 3 | "WhatsApp Bot — get your position as a chat message" | Not built | Alerts go out (when configured); there is no inbound bot. The `/api/chat` endpoint could back one. |
| 3 | "Kiosk with voice guidance" | Not built | Roadmap. |
| 3 | "Offline support" | Partly | App shell is cached and demo mode works offline; live queues need the server. |
| 4 | Alerts by "WhatsApp, SMS **or voice call**" | Partly | Voice alerts: not built. |
| 5 | "30-day join-event histogram" | Wrong | Seeded history is 14 days. |
| 5 | EWMA × hourly load ÷ counters | OK | This is exactly the code. |
| 5 | "Graceful fallback — UI demos on local sample data" | OK | Verified, and now labelled in the UI. |
| 6 | "No manual override" on priority | Wrong | Staff can change a queue. Priority is **self-declared** at join time. |
| 6 | "Live analytics … in real time" | Partly | The server computes them; some tiles on the dashboard's sample tab were placeholders (now labelled). |
| 7 | "73% less wait", "85% satisfaction", "10K+ tokens/day", "35% more revenue", "3× return rate", "98% on-time pickup", "73% less overcrowding" | Unsourced | No measurement exists for any of these. Remove, or label as targets. |
| 8 | "Eliminates line-jumping and corruption" | Wrong | Anyone can declare "emergency" when joining. Staff can now verify or downgrade a claim (see below), but an unverified claim still moves up until they do, and there is no staff login yet. |
| 8 | "Live in under 5 minutes", "runs on any Android phone" | Unmeasured | Time it before saying it. |
| 8 | "Fewer infections" | Speculative | Frame as a hypothesis. |
| 8 | "Plans from ₹49/mo" | Illustrative | Say so. |
| 9 | "Member 2 — Role", "Member 3 — Role" | Unfinished | Placeholders are still on the slide. |

## The question you will be asked

**"What stops everyone claiming *emergency*?"** Honest answer: the priority is
self-declared, so an unverified claim does move up the queue immediately —
that is deliberate, because delaying a real emergency is worse. What exists
now: the staff queue board marks every claim *unverified*, and one tap either
**verifies** it or sets it **back to normal**. The original claim stays on
record (`priority_claimed`), so abuse is visible. What does not exist: staff
login (the endpoint is open), per-user rate limits, or an audit log of who
changed what. Say that plainly rather than "we eliminate line-jumping".

## What a judge can verify from this repo

- `cd backend && python -m pytest -q` and `node --test tests/copilot.test.js`
- `python backend/scripts/backtest.py` — on the seeded history the shipped
  estimator's service-time error is ~25% MAPE, and it is **not** better than a
  plain running average there (the data is synthetic and has no drift). Quote
  only numbers from real timings — see `backend/scripts/timing_template.csv`.
