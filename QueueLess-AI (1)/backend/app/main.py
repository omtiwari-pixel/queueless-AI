"""QueueLess AI backend - FastAPI + SQLite.

Run with:  uvicorn app.main:app --reload --port 8000
(from inside the backend/ directory)

Endpoints are grouped: hospitals/departments (read), queue (join/serve/
status/heartbeat), AI predictions (wait-time/peak-hours/best-visit-time),
analytics, and chat (the AI assistant).
"""
import datetime
from typing import Optional, List

from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import ai, alerts, booking, chatbot, notify, telephony
from .db import init_db, cursor, CATEGORY_BASE_PRIORITY

app = FastAPI(title="QueueLess AI API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup():
    init_db()


# ---------------------------------------------------------------- schemas --
class JoinQueueRequest(BaseModel):
    department_id: int
    patient_name: str = Field(min_length=1, max_length=80)
    phone: str = Field(min_length=6, max_length=20)
    priority_category: str = "normal"


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    session_id: str = "anon"


class CallbackRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    phone: str = Field(min_length=6, max_length=20)
    country_code: str = Field(default="+91", max_length=6)
    topic: str = "general"
    hospital_id: Optional[int] = None
    language: str = "en"
    when_pref: str = "now"          # "now" or "later"
    scheduled_for: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=400)


class CallbackStatusUpdate(BaseModel):
    status: str = Field(pattern="^(pending|calling|completed|failed|cancelled)$")


# -------------------------------------------------------------- hospitals --
def _department_public(d, waiting=None):
    if waiting is None:
        with cursor() as cur:
            cur.execute("SELECT COUNT(*) c FROM tokens WHERE department_id=? AND status IN ('waiting','called')", (d["id"],))
            waiting = cur.fetchone()["c"]
    est = ai.estimate_wait(d["id"], d["counters"], d["avg_service_min"], waiting)
    return {
        "id": d["id"],
        "name": d["name"],
        "icon": d["icon"],
        "counters": d["counters"],
        "waiting": waiting,
        # An empty counter is a zero-minute wait, not the one-person minimum.
        "eta_minutes": est["eta_minutes"] if waiting else 0,
    }


@app.get("/api/hospitals")
def list_hospitals(category: Optional[str] = None, city: Optional[str] = None, q: Optional[str] = None):
    """All venues, optionally narrowed by category, city, or a free-text
    query that also matches department names.
    """
    with cursor() as cur:
        if category and category != "all":
            cur.execute("SELECT * FROM hospitals WHERE category=? ORDER BY name", (category,))
        else:
            cur.execute("SELECT * FROM hospitals ORDER BY category, name")
        hospitals = [dict(r) for r in cur.fetchall()]
    if city and city != "all":
        hospitals = [h for h in hospitals if h["city"].lower() == city.lower()]
    out = []
    for h in hospitals:
        with cursor() as cur:
            cur.execute("SELECT * FROM departments WHERE hospital_id=?", (h["id"],))
            depts = [dict(r) for r in cur.fetchall()]
        dept_public = [_department_public(d) for d in depts]
        total_waiting = sum(d["waiting"] for d in dept_public)
        best_eta = min((d["eta_minutes"] for d in dept_public), default=0)
        out.append({
            **h,
            "specialty_tags": h["specialty_tags"].split(",") if h["specialty_tags"] else [],
            "departments": dept_public,
            "total_waiting": total_waiting,
            "fastest_eta_minutes": best_eta,
        })

    if q:
        needle = q.strip().lower()
        out = [
            h for h in out
            if needle in " ".join([
                h["name"], h["city"], h.get("address") or "", h["category"],
                " ".join(h["specialty_tags"]),
                " ".join(d["name"] for d in h["departments"]),
            ]).lower()
        ]

    return {"hospitals": out, "count": len(out)}


@app.get("/api/categories")
def list_categories():
    """Category list with live counts — powers the directory filter chips."""
    with cursor() as cur:
        cur.execute("SELECT category, icon, COUNT(*) c FROM hospitals GROUP BY category ORDER BY category")
        rows = [dict(r) for r in cur.fetchall()]
    return {"categories": rows}


@app.get("/api/hospitals/{hospital_id}")
def get_hospital(hospital_id: int):
    with cursor() as cur:
        cur.execute("SELECT * FROM hospitals WHERE id=?", (hospital_id,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "Hospital not found")
    h = dict(row)
    with cursor() as cur:
        cur.execute("SELECT * FROM departments WHERE hospital_id=?", (hospital_id,))
        depts = [dict(r) for r in cur.fetchall()]
    return {
        **h,
        "specialty_tags": h["specialty_tags"].split(",") if h["specialty_tags"] else [],
        "departments": [_department_public(d) for d in depts],
    }


@app.get("/api/departments/{department_id}/queue")
def department_queue(department_id: int):
    with cursor() as cur:
        cur.execute("SELECT * FROM departments WHERE id=?", (department_id,))
        dept = cur.fetchone()
    if not dept:
        raise HTTPException(404, "Department not found")
    dept = dict(dept)
    ordered = ai.ordered_queue(department_id)
    out = []
    for i, t in enumerate(ordered):
        est = ai.estimate_wait(department_id, dept["counters"], dept["avg_service_min"], i)
        out.append({
            "id": t["id"],
            "token_number": t["token_number"],
            "patient_name": t["patient_name"],
            "priority_category": t["priority_category"],
            "priority_claimed": t.get("priority_claimed"),
            "priority_verified": bool(t.get("priority_verified")),
            "status": t["status"],
            "position": i,
            "eta_minutes": est["eta_minutes"],
            "no_show_risk": ai.no_show_risk(t, i),
        })
    return {"department": dept, "queue": out}


# ------------------------------------------------------------------ queue --
@app.post("/api/queue/join")
def join_queue(req: JoinQueueRequest, background: BackgroundTasks):
    # The chat assistant issues tokens through the same helper, so a token
    # booked by talking to the bot is identical to one taken from the site.
    try:
        token = booking.create_token(
            req.department_id, req.patient_name, req.phone, req.priority_category
        )
    except booking.BookingError as err:
        raise HTTPException(404 if "not found" in str(err).lower() else 400, str(err))
    # `alert_channel` tells the page whether a message is really going out,
    # so it only says "we'll WhatsApp you" when that is true.
    token["alert_channel"] = notify.channel()
    if notify.enabled():
        background.add_task(alerts.confirm_booking, dict(token))
    return token


@app.get("/api/notify/status")
def notify_status():
    return {"enabled": notify.enabled(), "channel": notify.channel()}


@app.get("/api/queue/token/{token_id}")
def token_status(token_id: int):
    with cursor() as cur:
        cur.execute("SELECT * FROM tokens WHERE id=?", (token_id,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "Token not found")
    token = dict(row)
    with cursor() as cur:
        cur.execute("SELECT * FROM departments WHERE id=?", (token["department_id"],))
        dept_row = cur.fetchone()
        cur.execute("UPDATE tokens SET last_seen_at=? WHERE id=?", (datetime.datetime.now().isoformat(), token_id))
    if not dept_row:
        raise HTTPException(404, "Department for this token no longer exists")
    dept = dict(dept_row)
    with cursor() as cur:
        cur.execute("SELECT name FROM hospitals WHERE id=?", (dept["hospital_id"],))
        hosp = cur.fetchone()
    # Lets a shared tracking link (/?token=<id>) open the tracker on any device.
    where = {"hospital_id": dept["hospital_id"], "hospital_name": hosp["name"] if hosp else "",
             "department_id": dept["id"], "department_name": dept["name"]}

    if token["status"] in ("served", "no_show", "cancelled"):
        return {"token_number": token["token_number"], "status": token["status"], "position": 0,
                "people_ahead": 0, "eta_minutes": 0, **where}

    ordered = ai.ordered_queue(token["department_id"])
    position = next((i for i, t in enumerate(ordered) if t["id"] == token_id), 0)
    est = ai.estimate_wait(token["department_id"], dept["counters"], dept["avg_service_min"], position)
    return {
        "token_number": token["token_number"],
        "status": "called" if position < ai.CALLED_WINDOW else "waiting",
        "position": position,
        "people_ahead": position,
        **where,
        **est,
    }


@app.post("/api/queue/serve")
def serve_next(department_id: int, background: BackgroundTasks):
    with cursor() as cur:
        cur.execute("SELECT * FROM departments WHERE id=?", (department_id,))
        dept = cur.fetchone()
    if not dept:
        raise HTTPException(404, "Department not found")

    dept = dict(dept)
    ordered = ai.ordered_queue(department_id)
    if not ordered:
        raise HTTPException(400, "Queue is empty")
    next_token = ordered[0]
    now = datetime.datetime.now()

    # Service time is the gap since the previous serve at this counter - i.e.
    # how long this person actually took. (Measuring "how long they waited"
    # instead fed the queue's own backlog into the estimator, so every serve
    # inflated the next ETA.) Clamped to a plausible band around the
    # configured pace so neither a rapid demo nor an idle lunch break can
    # drag the running average somewhere silly.
    default_min = dept["avg_service_min"]
    with cursor() as cur:
        cur.execute(
            "SELECT event_time FROM queue_events WHERE department_id=? AND event_type='serve' ORDER BY id DESC LIMIT 1",
            (department_id,),
        )
        prev = cur.fetchone()
    if prev:
        gap = (now - datetime.datetime.fromisoformat(prev["event_time"])).total_seconds() / 60
    else:
        gap = default_min
    service_minutes = round(min(max(gap, default_min * 0.4), default_min * 2.0), 2)

    with cursor() as cur:
        cur.execute("UPDATE tokens SET status='served', served_at=? WHERE id=?", (now.isoformat(), next_token["id"]))
        cur.execute(
            "INSERT INTO queue_events (department_id, event_type, event_time, hour_of_day, weekday, service_minutes) VALUES (?,?,?,?,?,?)",
            (department_id, "serve", now.isoformat(), now.hour, now.weekday(), service_minutes),
        )
    background.add_task(alerts.notify_near_turn, department_id)
    return {"served_token_number": next_token["token_number"], "patient_name": next_token["patient_name"]}


@app.post("/api/queue/token/{token_id}/heartbeat")
def heartbeat(token_id: int):
    with cursor() as cur:
        cur.execute("UPDATE tokens SET last_seen_at=? WHERE id=?", (datetime.datetime.now().isoformat(), token_id))
    return {"ok": True}


class PriorityReview(BaseModel):
    action: str = Field(pattern="^(verify|downgrade)$")


@app.post("/api/queue/token/{token_id}/priority")
def review_priority(token_id: int, review: PriorityReview):
    """Staff check a self-declared priority. `verify` marks it confirmed;
    `downgrade` puts the token back in the normal tier (the original claim
    stays on record). NOTE: the app has no staff login yet, so this endpoint
    is open - fine for a demo, not for production."""
    with cursor() as cur:
        cur.execute("SELECT id, priority_category, status, department_id FROM tokens WHERE id=?", (token_id,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "Token not found")
    if row["status"] not in ("waiting", "called"):
        raise HTTPException(400, "That token is no longer in the queue")
    if row["priority_category"] == "normal":
        raise HTTPException(400, "That token has no priority claim to review")
    with cursor() as cur:
        if review.action == "verify":
            cur.execute("UPDATE tokens SET priority_verified=1 WHERE id=?", (token_id,))
        else:
            cur.execute("UPDATE tokens SET priority_category='normal', priority_verified=0 WHERE id=?", (token_id,))
    position = next((i for i, t in enumerate(ai.ordered_queue(row["department_id"])) if t["id"] == token_id), None)
    return {"ok": True, "action": review.action, "position": position}


@app.post("/api/queue/token/{token_id}/cancel")
def cancel_token(token_id: int):
    with cursor() as cur:
        cur.execute("UPDATE tokens SET status='cancelled' WHERE id=?", (token_id,))
    return {"ok": True}


@app.post("/api/departments/{department_id}/no-show-check")
def no_show_check(department_id: int, background: BackgroundTasks):
    flagged = ai.detect_no_shows(department_id)
    background.add_task(alerts.notify_near_turn, department_id)
    return {"flagged": [{"token_number": t["token_number"], "patient_name": t["patient_name"]} for t in flagged]}


# ------------------------------------------------------------------- AI ---
@app.get("/api/predict/wait-time")
def predict_wait_time(department_id: int):
    with cursor() as cur:
        cur.execute("SELECT * FROM departments WHERE id=?", (department_id,))
        dept = cur.fetchone()
    if not dept:
        raise HTTPException(404, "Department not found")
    dept = dict(dept)
    with cursor() as cur:
        cur.execute("SELECT COUNT(*) c FROM tokens WHERE department_id=? AND status IN ('waiting','called')", (department_id,))
        waiting = cur.fetchone()["c"]
    return ai.estimate_wait(department_id, dept["counters"], dept["avg_service_min"], max(1, waiting))


@app.get("/api/predict/peak-hours")
def predict_peak_hours(department_id: int):
    result = ai.peak_hours(department_id)
    result["suggested_best_time"] = ai.suggest_best_visit_time(department_id)
    return result


@app.get("/api/analytics/{hospital_id}")
def analytics(hospital_id: int):
    with cursor() as cur:
        cur.execute("SELECT * FROM hospitals WHERE id=?", (hospital_id,))
        hospital = cur.fetchone()
    if not hospital:
        raise HTTPException(404, "Hospital not found")
    with cursor() as cur:
        cur.execute("SELECT * FROM departments WHERE hospital_id=?", (hospital_id,))
        depts = [dict(r) for r in cur.fetchall()]
    dept_analytics = []
    for d in depts:
        stats = ai.department_analytics(d["id"], d["counters"], d["avg_service_min"])
        dept_analytics.append({"department": d["name"], "icon": d["icon"], **stats})
    return {"hospital": dict(hospital)["name"], "departments": dept_analytics}


# ----------------------------------------------------------------- chat --
@app.post("/api/chat")
def chat(req: ChatRequest):
    return chatbot.get_reply(req.message, req.session_id)


# ------------------------------------------------------------ callbacks --
# Counsellors work 8am-8pm; outside that a request is taken but answered
# the next morning, and the UI says so rather than promising a call.
CALLBACK_OPEN_HOUR = 8
CALLBACK_CLOSE_HOUR = 20
CALLBACK_MINUTES_EACH = 3

VALID_TOPICS = {"general", "demo", "pricing", "support", "accessibility", "partnership"}


def _counsellors_available(now=None):
    now = now or datetime.datetime.now()
    return CALLBACK_OPEN_HOUR <= now.hour < CALLBACK_CLOSE_HOUR


def _callback_queue_position(callback_id):
    """How many pending requests were logged before this one."""
    with cursor() as cur:
        cur.execute(
            "SELECT COUNT(*) c FROM callbacks WHERE status IN ('pending','calling') AND id < ?",
            (callback_id,),
        )
        return cur.fetchone()["c"]


def _next_open_time(now):
    """When counsellors are next at their desks."""
    opens = now.replace(hour=CALLBACK_OPEN_HOUR, minute=0, second=0, microsecond=0)
    if now.hour >= CALLBACK_CLOSE_HOUR:
        opens += datetime.timedelta(days=1)
    return opens


@app.post("/api/callback")
def request_callback(req: CallbackRequest):
    """Log a callback request and, when a carrier is configured, dial it."""
    digits = "".join(ch for ch in req.phone if ch.isdigit())
    if len(digits) < 6:
        raise HTTPException(422, "That phone number does not look complete.")
    if req.when_pref not in ("now", "later"):
        raise HTTPException(422, "when_pref must be 'now' or 'later'.")
    if req.when_pref == "later" and not req.scheduled_for:
        raise HTTPException(422, "Pick a time for a scheduled callback.")

    topic = req.topic if req.topic in VALID_TOPICS else "general"
    now = datetime.datetime.now()

    with cursor() as cur:
        # One pending request per number keeps a double-tap on the button
        # from ringing somebody twice.
        cur.execute(
            "SELECT id FROM callbacks WHERE phone=? AND status IN ('pending','calling')",
            (digits,),
        )
        existing = cur.fetchone()
        if existing:
            callback_id = existing["id"]
        else:
            cur.execute(
                """INSERT INTO callbacks
                   (name, country_code, phone, topic, hospital_id, language,
                    when_pref, scheduled_for, notes, status, requested_at)
                   VALUES (?,?,?,?,?,?,?,?,?,'pending',?)""",
                (req.name.strip(), req.country_code, digits, topic, req.hospital_id,
                 req.language, req.when_pref, req.scheduled_for,
                 (req.notes or "").strip() or None, now.isoformat()),
            )
            callback_id = cur.lastrowid

    position = _callback_queue_position(callback_id)
    available = _counsellors_available(now)
    dialled = None

    if req.when_pref == "now" and available and not existing:
        dialled = telephony.place_call(req.country_code, digits)
        with cursor() as cur:
            cur.execute(
                """UPDATE callbacks
                   SET attempts = attempts + 1,
                       status = CASE WHEN ? THEN 'calling' ELSE 'pending' END,
                       called_at = CASE WHEN ? THEN ? ELSE called_at END,
                       last_error = ?
                   WHERE id=?""",
                (dialled["ok"], dialled["ok"], now.isoformat(),
                 None if dialled["ok"] else dialled["detail"], callback_id),
            )

    if req.when_pref == "later":
        message = "Scheduled. We will call you at the time you picked."
    elif not available:
        opens = _next_open_time(now)
        message = f"Logged. Counsellors are in from {CALLBACK_OPEN_HOUR}:00, so we will call you after {opens.strftime('%I:%M %p on %d %b').lstrip('0')}."
    elif position == 0:
        message = "You are next - your phone should ring within a minute."
    else:
        message = f"You are number {position + 1} in the callback queue."

    return {
        "callback_id": callback_id,
        "already_queued": bool(existing),
        "position": position,
        "eta_minutes": (position + 1) * CALLBACK_MINUTES_EACH if available else None,
        "counsellors_available": available,
        "opens_at": f"{CALLBACK_OPEN_HOUR}:00",
        "closes_at": f"{CALLBACK_CLOSE_HOUR}:00",
        "provider": (dialled or {}).get("provider", telephony.provider_name() or "simulated"),
        "dialled": (dialled or {}).get("ok"),
        "message": message,
    }


@app.get("/api/callback/{callback_id}")
def callback_status(callback_id: int):
    with cursor() as cur:
        cur.execute("SELECT * FROM callbacks WHERE id=?", (callback_id,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "No such callback request.")
    row = dict(row)
    # Never hand the full number back to a browser - anyone with the id
    # could poll it. The last four digits are enough to recognise your own.
    row["phone"] = "\u2022" * max(0, len(row["phone"]) - 4) + row["phone"][-4:]
    row["position"] = _callback_queue_position(callback_id) if row["status"] == "pending" else 0
    return row


@app.get("/api/callbacks")
def list_callbacks(status: Optional[str] = None, limit: int = 50):
    """Staff view: the work queue, oldest request first."""
    query = """SELECT c.*, h.name AS hospital_name FROM callbacks c
               LEFT JOIN hospitals h ON h.id = c.hospital_id"""
    params = []
    if status:
        query += " WHERE c.status=?"
        params.append(status)
    query += " ORDER BY c.requested_at ASC LIMIT ?"
    params.append(max(1, min(limit, 200)))
    with cursor() as cur:
        cur.execute(query, params)
        rows = [dict(r) for r in cur.fetchall()]
    with cursor() as cur:
        cur.execute("SELECT status, COUNT(*) c FROM callbacks GROUP BY status")
        counts = {r["status"]: r["c"] for r in cur.fetchall()}
    return {
        "callbacks": rows,
        "counts": counts,
        "provider": telephony.provider_name() or "simulated",
        "counsellors_available": _counsellors_available(),
    }


@app.post("/api/callback/{callback_id}/status")
def update_callback(callback_id: int, req: CallbackStatusUpdate):
    now = datetime.datetime.now().isoformat()
    with cursor() as cur:
        cur.execute("SELECT id FROM callbacks WHERE id=?", (callback_id,))
        if not cur.fetchone():
            raise HTTPException(404, "No such callback request.")
        cur.execute(
            """UPDATE callbacks
               SET status=?,
                   completed_at = CASE WHEN ? IN ('completed','cancelled','failed') THEN ? ELSE completed_at END
               WHERE id=?""",
            (req.status, req.status, now, callback_id),
        )
    return {"callback_id": callback_id, "status": req.status}


@app.get("/api/health")
def health():
    return {"status": "ok", "time": datetime.datetime.now().isoformat()}
