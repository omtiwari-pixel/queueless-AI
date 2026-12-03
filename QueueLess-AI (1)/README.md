# QueueLess AI — Stop Standing in Queues

A virtual queue management system for hospitals, banks, restaurants, colleges,
government offices, salons, and retail — built for [Hackathon Name].

## Problem

Indians lose billions of hours every year standing in physical lines —
hospitals, banks, government offices, restaurants. It disproportionately hurts
elderly people, daily-wage workers who lose paid hours, and anyone without a
smartphone, since most "digital queue" apps assume a smartphone and a good
internet connection.

## Solution

QueueLess replaces the physical line with a virtual token that anyone can
join four different ways, so no one is left behind by the "digital" part of
digital queuing:

- **QR scan** — walk up, scan, get a token, leave.
- **Missed call / SMS** — works on any basic phone, no internet needed.
- **WhatsApp bot** — get your position and wait estimate as a chat message,
  including regional-language alerts.
- **Kiosk with voice guidance** — large-button, senior-friendly, for people who
  don't want to use a phone at all. Staff can also register someone manually.

Once you have a token, you're free to leave — QueueLess tracks your position
and pings you (SMS/WhatsApp/voice) when you're close to being served.

## The assistant (QueueLess Copilot)

The chat bubble used to show "Offline mode" and could only answer a few
canned questions whenever the backend wasn't running — which is the normal
state of a static deployment. It is now a single on-device assistant,
`js/copilot.js`, that is used **always**, with live data layered on top when
a server is reachable. No API key, no model download, no network needed.

What it does:

- **Typo- and language-tolerant:** edit-distance correction against a
  vocabulary built from the venue data ("apolo", "fevr", "haircutt"), plus
  Hindi / Hinglish input and replies ("सबसे कम इंतज़ार कहाँ है?", "mujhe
  token chahiye").
- **Remembers the conversation:** follow-ups ("and in Chennai?"), pronouns
  ("book it"), and offers ("yes" after a recommendation).
- **Books a token end to end** with slot filling (venue → counter → name →
  phone → priority → confirm). Server up → a real server-side token. Server
  down → a token explicitly labelled **Demo**, never a silent fake.
- **Says when to leave home:** "I'm 25 minutes away" → leave-by time from
  the live wait estimate.
- **Safety first:** chest pain, breathing trouble, stroke signs, self-harm
  and similar phrasings get emergency numbers *before* anything about
  queues. It checks the raw text as well as the typo-corrected text, and
  never diagnoses.
- **Compare / shortest wait / best time / opening hours / status / cancel /
  callback / privacy ("forget my details")**, plus voice input and read-aloud
  where the browser supports them, and a scripted 60-second tour (`?demo=1`,
  or ask it "show me a demo").

Honest limits: it is rule-based, not a language model — it handles the
things it was built for well and says so when it doesn't understand (after
two misses it offers a callback instead of guessing). Hindi copy was written
by us and has not been reviewed by a native speaker. Voice input uses the
browser's speech API (Chrome/Edge/Safari; needs a connection in most
browsers), so it is hidden where unsupported.

## What's real vs. simulated

- **Real backend, real database.** `backend/` is FastAPI + SQLite that owns
  venues, counters, tokens and queue history; queues are shared server
  state. 55 seeded venues, 136 counters, 8 verticals. See
  [backend/README.md](backend/README.md).
- **With no backend** the site runs on built-in sample data. The status
  pill says **"Demo data — simulated queues"**, queue numbers drift on a
  timer so the page isn't frozen, and tokens are labelled Demo. When a
  server appears the page notices (health probe, re-checked every 20 s) and
  switches to live data by itself.
- **The AI predictions are real computations, not hardcoded numbers**: an
  exponentially-weighted average of stored service times × an hour-of-day
  load factor from stored history; priority = category score + an
  anti-starvation bonus; no-show detection from call time and heartbeats.
  They are statistics and heuristics, not a trained ML model — there is no
  labelled dataset yet.
- **"Typical pattern" figures** (best time to visit) are labelled as typical
  when they come from the built-in pattern rather than the server's history.
- **WhatsApp / SMS alerts exist but are off until you configure Twilio**
  (see below). The logic — who is messaged, when, never twice — is tested
  with a fake transport; the Twilio call itself follows their public API and
  has **not been run against a live account**. Without it the UI says alerts
  come only from the open page; it never promises a message that won't come.
- **Not built (roadmap):** joining by SMS or missed call, voice-call alerts,
  a toll-free helpline, kiosk hardware with voice guidance. The website
  used to describe these as working; its copy now marks them as roadmap.
  Testimonials, pricing and "target" numbers are illustrative.
- **Chat phrasing via OpenAI/Gemini** (`backend/app/chatbot.py`) is an
  optional hook inherited from the original project. The website no longer
  depends on it. It is untouched and untested here.

## QR join, posters and tracking links

- **`/?join=<counter id>`** opens that counter's join dialog — it is what the
  QR on a counter wall encodes. A visitor who already holds a token for that
  counter is taken to their tracker instead of double-booking.
- **On the page:** the *Join by QR* card (Live Venues section, and the mobile
  menu) lets anyone pick a venue and counter, shows the QR, and prints the
  poster. The live token card also shows a *Track on your phone* QR for real
  (non-demo) tokens. A phone cannot open `localhost`, so the address inside
  the QR is editable; use your computer's network address or the deployed
  site.
- **Posters:** on the staff queue board, *QR poster → This counter / All
  counters* opens `/poster.html`, one A4 page per counter with a QR (vendored
  `qrcode-generator`, MIT, works offline). The address the QR points at is
  editable on that page — set it to your deployed site before printing, and
  scan one before printing the lot.
- **`/?token=<id>`** opens the live tracker for a token on any device; the
  confirmation message links to it when `QUEUELESS_PUBLIC_URL` is set. Token
  ids are sequential and the status endpoint is unauthenticated (it exposes
  position and venue, not name or phone) — fine for a demo, not for production.

## Emergency help and the venue picker

- The red **Emergency** button (header, Live Venues quick actions, mobile
  menu) opens a screen that leads with 112 / 108 / 102 / 101 / 100 as `tel:`
  links, then lists the three shortest-wait hospital counters in the chosen
  city with a *Join as emergency* shortcut. It says plainly that a token does
  not replace calling 112, and labels demo waits as demo. 108 and 102 are not
  available in every state.
- The assistant treats a plain statement such as "I have a medical emergency"
  as an emergency (112 first). Questions such as "emergency counter wait at
  apollo" are still ordinary queries.
- The venue directory has no "All venues" view. One type is shown at a time,
  six cards at a time with *Show more*; typing in the search box searches
  every type.

## Priority is self-declared — staff can check it

Anyone joining can claim emergency/pregnant/elderly/disabled, and the claim
moves them up immediately (delaying a real emergency is worse). On the staff
queue board every claim is flagged *unverified*, with one-tap **Verify** or
**↓ Normal**; the original claim is kept (`priority_claimed`). There is no
staff login yet, so those endpoints are open.

## WhatsApp / SMS alerts

```bash
export TWILIO_ACCOUNT_SID=... TWILIO_AUTH_TOKEN=...
export TWILIO_WHATSAPP_FROM=+14155238886     # Twilio sandbox, or your approved sender
#      or TWILIO_SMS_FROM=+1...              # plain SMS
export QUEUELESS_PUBLIC_URL=https://your.site  # optional, for the tracking link
uvicorn app.main:app --port 8000
```

A confirmation goes out when a token is issued, then "almost your turn" the
first time it is ≤ 2 from the front and "it's your turn" at the front — each
at most once. With the WhatsApp sandbox every recipient must first send
Twilio's join phrase to the sandbox number (a Twilio rule). `GET
/api/notify/status` reports whether a channel is active.

## Measuring the estimator

```bash
cd backend
python scripts/backtest.py --wrong-default 1.5 --sweep-alpha   # seeded demo history
python scripts/backtest.py --csv my_timings.csv --assume 6      # your stopwatch data
```

On the seeded history the shipped EWMA's service-time error is about 25% MAPE
and it is **slightly worse than a plain running average** (the synthetic data
is independent noise, so a fast-reacting average chases randomness). That is
a property of the data, not evidence for or against the estimator on real
queues; the script exists so a real measurement can be dropped in
(`backend/scripts/timing_template.csv`). The `--wrong-default` run is a labelled
simulation, not a measurement.

## Running it

```bash
# 1. Frontend only (works on its own, in demo-data mode)
python3 -m http.server 8100        # open http://localhost:8100

# 2. Full stack (second terminal) — page switches to Live automatically
cd backend && pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

```bash
# Tests
node --test tests/copilot.test.js                                          # 43 assistant tests
cd backend && pip install -r requirements-dev.txt && python -m pytest -q   # 23 API tests
```

## Demo script (about 90 seconds)

1. Open the page with **no backend running**. Point at the pill: "Demo data
   — simulated queues". Nothing is hidden; nothing is broken.
2. Open the chat → type **"I have a fever and cough"** → it asks, then
   finds the quickest suitable counter (cards with wait times).
3. **"yes"** → give a name, a number, **"elderly"** → confirm. A token card
   appears marked *Demo*; the banner on the page picks it up.
4. **"I'm 20 minutes away"** → it tells you when to leave.
5. **"I have chest pain"** → emergency numbers first, queue second.
6. Type **"सबसे कम इंतज़ार कहाँ है?"** → answers in Hindi.
7. Start the backend, wait a few seconds, send any message: the pill flips
   to **Live** and the next booking is a real token (`GET /api/queue/token/{id}`
   shows it). Or open `/?demo=1` and let the scripted tour do steps 2–6.

## One-time setup before you demo (5 minutes)

The "Free Trial" and "Enterprise Inquiry" forms are wired to actually send
data, but need an endpoint:

1. Go to [formspree.io](https://formspree.io), sign up free, create a new form.
2. Copy the endpoint it gives you (looks like `https://formspree.io/f/xxxxxxxx`).
3. Open `js/app.js`, find the line near the top of the "LEAD CAPTURE" section:
   ```js
   const LEAD_ENDPOINT = '';
   ```
   and paste your endpoint between the quotes.
4. Submit the form once yourself to confirm you get an email — now you can
   show a judge a real submission landing in your inbox live.

Until you set this, submissions are still saved locally (open DevTools →
Application → Local Storage → key `ql_leads` to show judges the data is
captured either way) — the demo never breaks, it just won't email you.

## Callbacks, section pages, accessibility

**Request a callback.** From the nav, the mobile menu, the Get Started
section, or by asking the assistant to call you. The request is queued
with a position and ETA; outside counsellor hours (8am–8pm) the reply
says when the call will actually happen. Whether a phone really rings
depends on a carrier being configured — see `backend/README.md`. Without
one, the request is logged for staff and the UI says so.

**Every section has its own URL.** `/how-it-works`, `/venues`,
`/live-demo`, `/impact`, `/why-queueless`, `/pricing`, `/accessibility`,
`/faq`, `/contact` — each with its own title and description, all
listed in `sitemap.xml`. `/` still serves the full one-page site. One
document holds every section and a History API router shows the one the
URL asks for, so links, the back button and sharing all behave.

**Accessibility.** Dialogs trap Tab, close on Escape and return focus to
whatever opened them; changes that happen without a page load are
announced through a live region; there is a skip link, a visible focus
ring, and `prefers-reduced-motion` support. The palette was measured
against WCAG AA and four colour tokens were darkened to pass.

Known gap: at 320px wide the venue-category chips still push the page
sideways. Every width from 360px up is clean.

## Deploying

- **Frontend:** any static host. The chat, demo-mode booking and all queue
  views work with no server (verified locally on a plain static server). The
  service worker caches the app shell; bump `CACHE_NAME` in `sw.js` when you
  change shell files.
- **Backend:** any host that can run `uvicorn app.main:app`. The page looks
  for the API at `window.QUEUELESS_API_BASE`, else `http://localhost:8000`
  on localhost, else the page's own origin.
- No `vercel.json` / serverless entry point is included — the earlier README
  described one that was not in the project, so it was removed rather than
  shipped untested.

## Roadmap (what production would add)

- Real SMS/WhatsApp Business API and telephony (missed-call/IVR) integration.
- A proper ML model trained on historical queue data across venues, replacing
  the current statistical estimator with something that generalizes
  (time of day, day of week, staff count, seasonality).
- Venue-side admin accounts and auth (the admin portal is currently open).
- Postgres instead of SQLite, and websockets instead of 5-second polling.

## Project structure

```
index.html            – single-page app (all sections)
css/style.css         – styles
js/app.js             – site logic, API layer + health probe, Venues section,
                        join flow, live token tracker, lead capture
poster.html, js/poster.js, js/vendor/qrcode.js – printable counter QR posters
docs/DECK_CLAIMS_CHECK.md – the two pitch decks checked against the code
js/copilot.js         – the assistant's brain (NLU, memory, booking, safety)
js/chat.js            – chat UI: cards, streaming, voice in/out, demo tour
js/i18n.js            – language switching
sw.js                 – service worker (app-shell caching; never caches /api/)
tests/                – node tests for the assistant

backend/
  app/main.py         – FastAPI routes
  app/booking.py      – the one place a token is created (website + chat)
  app/conversation.py – booking-by-chat for API clients (e.g. WhatsApp)
  app/ai.py           – wait-time, peak-hour, priority, no-show logic
  app/telephony.py    – optional Twilio / Exotel dialling
  app/notify.py       – WhatsApp/SMS sending (Twilio), off by default
  app/alerts.py       – who gets messaged and when, at most once per stage
  scripts/backtest.py – walk-forward test of the wait estimator
  app/chatbot.py      – intent classification (+ optional LLM phrasing)
  app/db.py           – schema, seed data, thread-safe cursor()
  tests/test_api.py   – 23 API tests
```

## Fixed along the way

- The backend could not start as shipped (it imported modules that were not
  in the project). It is repaired and covered by tests.
- Concurrent requests shared one SQLite connection with no lock, and about
  38% of a parallel test burst returned HTTP 500; `db.cursor()` is now
  serialised (regression test included).
- One failed request used to flip the whole page to "offline" — including a
  400/422 from a live server. Offline is now decided by a health probe.
- An invisible toast sat on top of the chat button on phones and swallowed
  taps.
- The website advertised things that do not exist (SMS/missed-call join,
  voice-guided kiosks, voice alerts, a toll-free number, a Large Text Mode, a
  "98.2% accuracy" figure, invented dashboard metrics). Roadmap items are now
  labelled, the invented number and metrics are gone, and Large Text Mode
  (header **A+** button) was actually built. See `docs/DECK_CLAIMS_CHECK.md`
  for the decks, which were not edited.
