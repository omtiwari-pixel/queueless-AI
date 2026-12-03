"""Token issuing - the one place a queue token is created.

Both the website's Join Queue button (POST /api/queue/join) and the chat
assistant's booking conversation call `create_token`, so a token booked by
talking to the bot is byte-for-byte the same as one taken from a venue card.
"""
import datetime

from . import ai
from .db import cursor, CATEGORY_BASE_PRIORITY


class BookingError(Exception):
    """Raised for anything the caller should see as a 4xx."""


def create_token(department_id, patient_name, phone, priority_category="normal"):
    name = (patient_name or "").strip()
    digits = "".join(ch for ch in str(phone or "") if ch.isdigit())
    if not name:
        raise BookingError("A name is required to take a token.")
    if len(digits) < 6:
        raise BookingError("That phone number does not look complete.")
    if priority_category not in CATEGORY_BASE_PRIORITY:
        raise BookingError(
            "Unknown priority category. Use one of: " + ", ".join(sorted(CATEGORY_BASE_PRIORITY))
        )

    with cursor() as cur:
        cur.execute(
            """SELECT d.*, h.name AS hospital_name, h.id AS hospital_id
               FROM departments d JOIN hospitals h ON h.id = d.hospital_id
               WHERE d.id=?""",
            (department_id,),
        )
        row = cur.fetchone()
    if not row:
        raise BookingError("Department not found.")
    dept = dict(row)

    now = datetime.datetime.now()
    with cursor() as cur:
        cur.execute(
            "SELECT COALESCE(MAX(token_number), 39) + 1 AS n FROM tokens WHERE department_id=?",
            (department_id,),
        )
        token_number = cur.fetchone()["n"]
        cur.execute(
            """INSERT INTO tokens
               (token_number, department_id, patient_name, phone, priority_category,
                status, joined_at, last_seen_at, priority_claimed)
               VALUES (?,?,?,?,?,'waiting',?,?,?)""",
            (token_number, department_id, name, digits, priority_category,
             now.isoformat(), now.isoformat(),
             None if priority_category == "normal" else priority_category),
        )
        token_id = cur.lastrowid
        cur.execute(
            """INSERT INTO queue_events (department_id, event_type, event_time, hour_of_day, weekday)
               VALUES (?, 'join', ?, ?, ?)""",
            (department_id, now.isoformat(), now.hour, now.weekday()),
        )

    # Position comes from the same priority-ordered queue staff see, so an
    # emergency token really does report 0 people ahead.
    ordered = ai.ordered_queue(department_id)
    position = next((i for i, t in enumerate(ordered) if t["id"] == token_id), len(ordered))
    est = ai.estimate_wait(department_id, dept["counters"], dept["avg_service_min"], position)

    return {
        "token_id": token_id,
        "token_number": token_number,
        "people_ahead": position,
        "eta_minutes": est["eta_minutes"] if position else 0,
        "avg_service_min": est["avg_service_min"],
        "active_counters": est["active_counters"],
        "hospital_id": dept["hospital_id"],
        "hospital_name": dept["hospital_name"],
        "department_id": dept["id"],
        "department_name": dept["name"],
        "patient_name": name,
        "priority_category": priority_category,
    }
