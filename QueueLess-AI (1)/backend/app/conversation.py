"""Appointment booking as a slot-filling conversation.

One slot per message - venue, counter, name, phone, priority - then a real
token is issued through `booking.create_token`, the same call the website's
Join Queue button makes. Partial state lives in the `chat_state` table, not
process memory, so it survives a serverless instance changing between two
messages. Saying "cancel" at any point reserves nothing.
"""
import datetime
import json
import re

from . import ai, booking
from .db import cursor

CANCEL_RE = re.compile(r"\b(cancel|stop|never ?mind|forget it|abort|quit|exit)\b", re.I)

PRIORITY_PATTERNS = [
    ("emergency", r"\b(emergency|urgent|critical|serious)\b"),
    ("pregnant", r"\b(pregnan\w*|expecting|maternity)\b"),
    ("disabled", r"\b(disab\w*|wheelchair|handicap\w*|differently.?abled|blind|deaf)\b"),
    ("elderly", r"\b(elderly|senior|old age|aged|6\d|7\d|8\d|9\d)\b"),
    ("normal", r"\b(normal|regular|general|none|no|standard|nothing|skip)\b"),
]

PRIORITY_PROMPT = (
    "Last one - any priority? Reply **emergency**, **pregnant**, **elderly**, "
    "**disabled**, or **normal**. (Staff verify priority at the counter.)"
)


# ----------------------------------------------------------------- storage --
def load(session_id):
    with cursor() as cur:
        cur.execute("SELECT * FROM chat_state WHERE session_id=?", (session_id,))
        row = cur.fetchone()
    if not row or row["flow"] != "booking":
        return None
    return {"step": row["step"], "data": json.loads(row["data"] or "{}")}


def _save(session_id, step, data):
    with cursor() as cur:
        cur.execute(
            """INSERT INTO chat_state (session_id, flow, step, data, updated_at)
               VALUES (?, 'booking', ?, ?, ?)
               ON CONFLICT(session_id) DO UPDATE SET
                 flow='booking', step=excluded.step, data=excluded.data, updated_at=excluded.updated_at""",
            (session_id, step, json.dumps(data), datetime.datetime.now().isoformat()),
        )


def _clear(session_id):
    with cursor() as cur:
        cur.execute("DELETE FROM chat_state WHERE session_id=?", (session_id,))


# ----------------------------------------------------------------- helpers --
def _departments(hospital_id):
    with cursor() as cur:
        cur.execute("SELECT * FROM departments WHERE hospital_id=? ORDER BY id", (hospital_id,))
        return [dict(r) for r in cur.fetchall()]


def _hospital(hospital_id):
    with cursor() as cur:
        cur.execute("SELECT * FROM hospitals WHERE id=?", (hospital_id,))
        row = cur.fetchone()
    return dict(row) if row else None


def _counter_menu(hospital):
    lines = []
    for i, d in enumerate(_departments(hospital["id"]), 1):
        with cursor() as cur:
            cur.execute("SELECT COUNT(*) c FROM tokens WHERE department_id=? AND status IN ('waiting','called')", (d["id"],))
            waiting = cur.fetchone()["c"]
        eta = ai.estimate_wait(d["id"], d["counters"], d["avg_service_min"], waiting)["eta_minutes"] if waiting else 0
        lines.append(f"{i}. {d['icon']} **{d['name']}** - {waiting} waiting, ~{eta} min")
    return "\n".join(lines)


def _pick_department(message, hospital):
    depts = _departments(hospital["id"])
    num = re.fullmatch(r"\s*#?(\d{1,2})\s*\.?\s*", message)
    if num:
        idx = int(num.group(1)) - 1
        if 0 <= idx < len(depts):
            return depts[idx]
        return None
    t = message.lower()
    for d in depts:
        words = [w for w in re.findall(r"[a-z]+", d["name"].lower()) if len(w) >= 3]
        if d["name"].lower() in t or (words and any(w in t for w in words)):
            return d
    return None


def _parse_phone(message):
    digits = "".join(ch for ch in message if ch.isdigit())
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    return digits if 10 <= len(digits) <= 13 else None


def _parse_priority(message):
    t = message.lower()
    for cat, pattern in PRIORITY_PATTERNS:
        if re.search(pattern, t):
            return cat
    return None


def _parse_name(message):
    cleaned = re.sub(r"(?i)\b(my name is|i am|i'm|this is|name)\b[:\s]*", "", message).strip(" .,!")
    if re.search(r"\d", cleaned) or not re.fullmatch(r"[A-Za-z][A-Za-z .'-]{1,59}", cleaned):
        return None
    return cleaned.title()


def _result(reply, step, quick=None, **extra):
    return {"reply": reply, "intent": "book_appointment", "booking_step": step,
            "quick_replies": quick or ["Cancel booking"], **extra}


def _ask_for(step, data):
    if step == "counter":
        hospital = _hospital(data["hospital_id"])
        return (f"Which counter at **{hospital['name']}**? Reply with the number or name.\n"
                + _counter_menu(hospital))
    if step == "name":
        return "What name should I put on the token?"
    if step == "phone":
        return "And a mobile number, so we can alert you when your turn is close?"
    return PRIORITY_PROMPT


# --------------------------------------------------------------- the flow --
def start(session_id, hospital):
    """Begin a booking, skipping the venue question if the opening message
    already named one."""
    if hospital:
        data = {"hospital_id": hospital["id"]}
        _save(session_id, "counter", data)
        return _result("Happy to book that. " + _ask_for("counter", data), "counter")
    _save(session_id, "venue", {})
    return _result(
        "Happy to book that - which venue? Name a hospital, bank, salon or any place on "
        "the network (e.g. \"Apollo\", \"HDFC\", or a city). Say **cancel** any time to stop.",
        "venue", ["Apollo", "HDFC Bank", "Cancel booking"])


def advance(session_id, message, state, hospital):
    if CANCEL_RE.search(message):
        _clear(session_id)
        return {"reply": "No problem - nothing was booked. Ask me anything else, or say "
                         "\"book an appointment\" to start again.",
                "intent": "cancel_booking", "booking_step": "cancelled",
                "quick_replies": ["Book an appointment", "Where is the shortest wait?"]}

    step, data = state["step"], state["data"]

    if step == "venue":
        if not hospital:
            return _result("I couldn't find that venue. Try the name (e.g. \"Fortis\") or a city.",
                           "venue", ["Apollo", "HDFC Bank", "Cancel booking"])
        data["hospital_id"] = hospital["id"]
        _save(session_id, "counter", data)
        return _result(_ask_for("counter", data), "counter")

    if step == "counter":
        dept = _pick_department(message, _hospital(data["hospital_id"]))
        if not dept:
            return _result("I didn't catch which counter. " + _ask_for("counter", data), "counter")
        data["department_id"] = dept["id"]
        _save(session_id, "name", data)
        return _result(f"{dept['icon']} **{dept['name']}** it is. " + _ask_for("name", data), "name")

    if step == "name":
        name = _parse_name(message)
        if not name:
            return _result("Just the name please, letters only (e.g. \"Asha Verma\").", "name")
        data["name"] = name
        _save(session_id, "phone", data)
        return _result(f"Thanks, {name.split()[0]}. " + _ask_for("phone", data), "phone")

    if step == "phone":
        phone = _parse_phone(message)
        if not phone:
            return _result("That number looks incomplete - I need 10 digits.", "phone")
        data["phone"] = phone
        _save(session_id, "priority", data)
        return _result(_ask_for("priority", data), "priority",
                       ["Normal", "Elderly", "Pregnant", "Disabled", "Emergency"])

    # step == "priority": the last slot, then issue the real token.
    priority = _parse_priority(message)
    if not priority:
        return _result("Please pick one: " + PRIORITY_PROMPT, "priority",
                       ["Normal", "Elderly", "Pregnant", "Disabled", "Emergency"])
    try:
        token = booking.create_token(data["department_id"], data["name"], data["phone"], priority)
    except booking.BookingError as err:
        _clear(session_id)
        return {"reply": f"I couldn't issue that token: {err} Say \"book an appointment\" to try again.",
                "intent": "book_appointment", "booking_step": "failed",
                "quick_replies": ["Book an appointment"]}
    _clear(session_id)
    ahead = token["people_ahead"]
    ahead_txt = "you're next" if ahead == 0 else f"**{ahead}** {'person' if ahead == 1 else 'people'} ahead of you"
    return {
        "reply": (f"Booked! Token **#{token['token_number']}** at **{token['hospital_name']}** "
                  f"({token['department_name']}) - {ahead_txt}, about **{token['eta_minutes']} min**. "
                  "You're free to go; I'll keep your place."),
        "intent": "book_appointment", "booking_step": "done", "booking": token,
        "quick_replies": ["How long for my token?", "Cancel my token", "Find another venue"],
    }
