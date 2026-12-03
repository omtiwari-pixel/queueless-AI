# QueueLess AI — Backend

A real backend for the QueueLess demo: FastAPI + SQLite, zero external
services required. Powers live hospital/queue data, AI wait-time &
peak-hour prediction, a priority-queue scheduler, no-show detection, an
analytics API, and the AI chat assistant.

## Run it

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

First run creates `backend/queueless.db` and seeds 55 venues across 8
categories (hospital, bank, restaurant, college, govt, salon, service,
retail) with 136 counters and 14 days of backfilled queue history — so
peak-hour prediction has real data on first launch. Delete the `.db` file
to reseed, or bump `SCHEMA_VERSION` in `app/db.py`, which rebuilds an
older database automatically.

API docs (interactive): http://localhost:8000/docs

The static frontend (`../index.html`) auto-detects the backend at
`http://localhost:8000` — see `API_BASE` near the top of `js/app.js`. If
the backend isn't running, every backend-dependent feature (Hospitals
section, chatbot) falls back to local simulated data, so the demo never
breaks even without the backend up.

## AI features — what's actually computed vs. simulated

Everything below is a real computation over SQLite data — no hardcoded
numbers — but it's heuristic/algorithmic "AI" (rules + statistics), not a
trained ML model. That's a deliberate hackathon tradeoff: no labeled
historical dataset exists to train on, and these are the same signals a
first production model would use.

| Feature | How it works |
|---|---|
| Wait-time prediction | Exponentially-weighted average of the last 30 real service times per department × an hour-of-day load factor derived from historical join events, divided by active counters. |
| Peak-hour forecasting | Hourly histogram of join events over the backfilled history; busiest/quietest hours computed directly from it. |
| Smart priority | Every waiting token gets a live priority score = category base score (emergency > pregnant/disabled > elderly > normal) + a small per-minute "waited too long" bonus to prevent starvation. The queue order is this score, not FIFO. |
| No-show detection | Calling `/no-show-check` calls the front of the queue; anyone still silent (no status-check heartbeat) 3 minutes later is flagged and the queue advances. The warning score deliberately only applies to people who have actually been called — scoring the whole queue flagged every walk-in who has no app to ping us with. |
| Best time to visit | The quietest hour, from the same histogram used for peak-hour forecasting. |
| Analytics dashboard | Tokens/served/no-shows today, wait time, satisfaction, and staff efficiency — all aggregated from stored events for the current day. |
| Appointment booking by chat | A slot-filling conversation (venue → counter → name → phone → priority → confirm) that ends in a real token, issued through the same `booking.create_token` the website's Join Queue button calls. Partial state lives in the `chat_state` table, not memory, so it survives a serverless instance changing between two messages. |
| Callback requests | Stored in the `callbacks` table with a queue position and ETA. Outside counsellor hours (8am–8pm) the reply says when the call will actually happen instead of promising one now. One pending request per number. |
| Chat API | `POST /api/chat` classifies intent, extracts entities and answers from the live database; booking runs through `conversation.py`. The website itself uses the on-device assistant (`js/copilot.js`); this endpoint exists for other channels. If `OPENAI_API_KEY` or `GEMINI_API_KEY` is set, the grounded facts are rephrased by that model (inherited hook, untested here); otherwise templated replies are used. |

## Endpoints

- `GET  /api/hospitals` / `GET /api/hospitals/{id}` — venues + live counter stats
  (optional `?category=`, `?city=`, `?q=` filters)
- `GET  /api/categories` — venue types with counts, for the directory filters
- `GET  /api/departments/{id}/queue` — full live queue, priority-ordered
- `POST /api/queue/join` — take a token
- `GET  /api/queue/token/{id}` — poll your position/ETA (also acts as the no-show "heartbeat")
- `POST /api/queue/serve?department_id=` — staff: serve the next (priority-ordered) token
- `POST /api/departments/{id}/no-show-check` — run no-show detection now
- `GET  /api/predict/wait-time?department_id=`
- `GET  /api/predict/peak-hours?department_id=`
- `GET  /api/analytics/{hospital_id}`
- `POST /api/chat` — `{message, session_id}` → the AI assistant
- `POST /api/callback` — request a callback; returns queue position + ETA
- `GET  /api/callback/{id}` — poll one request (phone masked to last 4)
- `GET  /api/callbacks` — staff work queue (optional `?status=`)
- `POST /api/callback/{id}/status` — mark one calling/completed/failed

## Placing real phone calls

Callbacks are recorded and workable without any carrier — staff read
`GET /api/callbacks` and ring people back. To have the server dial
automatically, set the variables for one provider and restart; nothing
else in the codebase changes (see `app/telephony.py`).

```bash
# Twilio (international)
TWILIO_ACCOUNT_SID=...  TWILIO_AUTH_TOKEN=...  TWILIO_FROM=+1...
TWILIO_VOICE_URL=https://your-host/twiml   # optional; defaults to Twilio's demo

# Exotel (India — cheaper for +91 numbers, rings the agent first)
EXOTEL_SID=...  EXOTEL_TOKEN=...  EXOTEL_KEY=...
EXOTEL_CALLER_ID=...  EXOTEL_AGENT_NUMBER=...
```

With neither configured, `place_call` reports the call as `simulated`,
the request stays pending, and the UI says a person will ring back — it
does not pretend a dialler fired.

## Config

Optional environment variables (export them before running uvicorn; there is
no `.env` loader on purpose): `OPENAI_API_KEY` or `GEMINI_API_KEY` for chat
phrasing, `QUEUELESS_DB` for the SQLite path, `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_WHATSAPP_FROM` (or `TWILIO_SMS_FROM`) and `QUEUELESS_PUBLIC_URL` / `QUEUELESS_DEFAULT_CC` for WhatsApp/SMS alerts (see `app/notify.py`), and the Twilio / Exotel
variables above for outbound calls.

## Tests

```bash
pip install -r requirements-dev.txt && python -m pytest -q
```

23 tests run against a throwaway database: queue and priority logic, chat booking,
alerts (with a fake Twilio transport), the backtest harness, and one that hammers
the shared connection from 16 threads.

```bash
python scripts/backtest.py   # walk-forward test of the wait estimator; see the root README
```
