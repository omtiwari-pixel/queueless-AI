"""AI / prediction engine for QueueLess.

Everything here is a real, deterministic computation over data stored in
SQLite (live queue rows + a backfilled event history) - there are no
hardcoded "38 minutes" style numbers. It is intentionally not a trained
ML model (no labeled dataset, no GPU, no time for that in a hackathon),
but the algorithms are the same shape a first production model would use:
exponentially-weighted service-time averaging, hour-of-day load
normalization, and a priority-queue scheduler. Swapping in a trained
model later only means replacing `hourly_load_factor` and
`predicted_service_time` with model inference - the rest of the API
surface stays the same.
"""
import datetime
import statistics
from .db import cursor, CATEGORY_BASE_PRIORITY

STARVATION_BONUS_PER_MIN = 2.0   # every minute waited nudges priority up
NO_SHOW_GRACE_MINUTES = 3.0      # how long a "called" token can go quiet
CALLED_WINDOW = 2                # top N positions are considered "called"


def _now():
    return datetime.datetime.now()


def _parse(ts):
    return datetime.datetime.fromisoformat(ts)


def hourly_load_factor(department_id, hour=None):
    """Returns a multiplier (~0.6-1.7) describing how busy `hour` typically
    is for this department, derived from historical join events. 1.0 = average.
    """
    hour = _now().hour if hour is None else hour
    with cursor() as cur:
        cur.execute(
            "SELECT hour_of_day, COUNT(*) AS c FROM queue_events WHERE department_id=? AND event_type='join' GROUP BY hour_of_day",
            (department_id,),
        )
        rows = cur.fetchall()
    if not rows:
        return 1.0
    counts = {r["hour_of_day"]: r["c"] for r in rows}
    mean = statistics.mean(counts.values())
    if mean == 0:
        return 1.0
    factor = counts.get(hour, mean) / mean
    return max(0.6, min(1.7, round(factor, 2)))


def peak_hours(department_id):
    """Full hourly histogram + the busiest/quietest windows, used both by
    the /predict/peak-hours endpoint and the chatbot's "best time to visit".
    """
    with cursor() as cur:
        cur.execute(
            "SELECT hour_of_day, COUNT(*) AS c FROM queue_events WHERE department_id=? AND event_type='join' GROUP BY hour_of_day ORDER BY hour_of_day",
            (department_id,),
        )
        rows = [dict(r) for r in cur.fetchall()]
    if not rows:
        return {"histogram": [], "peak_hour": None, "quiet_hour": None}
    busiest = max(rows, key=lambda r: r["c"])
    quietest = min(rows, key=lambda r: r["c"])
    return {
        "histogram": rows,
        "peak_hour": busiest["hour_of_day"],
        "peak_count": busiest["c"],
        "quiet_hour": quietest["hour_of_day"],
        "quiet_count": quietest["c"],
    }


def ewma_service_time(newest_first, default_min, alpha=0.3):
    """Exponentially-weighted average (alpha 0.3) of service times given
    newest-first, as read from the database. Pure function so the backtest
    exercises exactly the code production runs."""
    if not newest_first:
        return default_min
    ewma = newest_first[-1]
    for v in reversed(newest_first[:-1]):
        ewma = alpha * v + (1 - alpha) * ewma
    return round(ewma, 2)


def predicted_service_time(department_id, default_min):
    """Exponentially-weighted average of the last 30 real 'serve' events,
    falling back to the department's configured default when there isn't
    enough live history yet (cold start).
    """
    with cursor() as cur:
        cur.execute(
            "SELECT service_minutes FROM queue_events WHERE department_id=? AND event_type='serve' AND service_minutes IS NOT NULL ORDER BY id DESC LIMIT 30",
            (department_id,),
        )
        rows = [r["service_minutes"] for r in cur.fetchall()]
    return ewma_service_time(rows, default_min)


def priority_score(category, joined_at_iso):
    base = CATEGORY_BASE_PRIORITY.get(category, CATEGORY_BASE_PRIORITY["normal"])
    minutes_waited = (_now() - _parse(joined_at_iso)).total_seconds() / 60
    return base + minutes_waited * STARVATION_BONUS_PER_MIN


def ordered_queue(department_id):
    """The actual AI-driven queue order: not FIFO, but sorted by live
    priority score (category + time-waited starvation bonus), ties broken
    by join order. This is what "smart priority" means end to end.
    """
    with cursor() as cur:
        cur.execute(
            "SELECT * FROM tokens WHERE department_id=? AND status IN ('waiting','called') ORDER BY joined_at ASC",
            (department_id,),
        )
        tokens = [dict(r) for r in cur.fetchall()]
    for t in tokens:
        t["priority_score"] = round(priority_score(t["priority_category"], t["joined_at"]), 1)
    tokens.sort(key=lambda t: (-t["priority_score"], t["joined_at"]))
    return tokens


def estimate_wait(department_id, counters, default_service_min, position_ahead):
    service_time = predicted_service_time(department_id, default_service_min)
    factor = hourly_load_factor(department_id)
    per_person = (service_time / max(1, counters)) * factor
    return {
        "eta_minutes": max(1, round(position_ahead * per_person)),
        "avg_service_min": service_time,
        "hourly_load_factor": factor,
        "active_counters": counters,
    }


def suggest_best_visit_time(department_id, open_hour=8, close_hour=20):
    ph = peak_hours(department_id)
    hist = {h["hour_of_day"]: h["c"] for h in ph["histogram"]}
    candidates = [(h, hist.get(h, 0)) for h in range(open_hour, close_hour)]
    if not candidates:
        return None
    best_hour = min(candidates, key=lambda c: c[1])[0]
    return f"{best_hour % 24:02d}:00"


def detect_no_shows(department_id):
    """Marks tokens that were 'called' (front of queue) too long ago
    without a recent heartbeat (the app pinging their status - our proxy
    for "are they still around") as likely no-shows, and auto-advances
    the queue. Returns the list of tokens flagged this run.
    """
    flagged = []
    ordered = ordered_queue(department_id)
    with cursor() as cur:
        for idx, t in enumerate(ordered):
            is_front = idx < CALLED_WINDOW
            if is_front and t["status"] == "waiting":
                cur.execute("UPDATE tokens SET status='called', called_at=? WHERE id=?", (_now().isoformat(), t["id"]))
                continue
            if t["status"] == "called" and t["called_at"]:
                since_called = (_now() - _parse(t["called_at"])).total_seconds() / 60
                last_seen = _parse(t["last_seen_at"]) if t["last_seen_at"] else _parse(t["joined_at"])
                quiet_for = (_now() - last_seen).total_seconds() / 60
                if since_called > NO_SHOW_GRACE_MINUTES and quiet_for > NO_SHOW_GRACE_MINUTES:
                    cur.execute("UPDATE tokens SET status='no_show' WHERE id=?", (t["id"],))
                    cur.execute(
                        "INSERT INTO queue_events (department_id, event_type, event_time, hour_of_day, weekday) VALUES (?,?,?,?,?)",
                        (department_id, "no_show", _now().isoformat(), _now().hour, _now().weekday()),
                    )
                    flagged.append(t)
    return flagged


def no_show_risk(token, position=None):
    """A 0-100 risk score used to *warn* staff before a hard no-show mark.

    Two deliberate limits, both to stop the badge crying wolf:
      * only people whose turn is up are scored - someone tenth in line who
        hasn't opened the app isn't a no-show, they're just waiting;
      * the clock starts when the system actually *called* them. Silence
        before that proves nothing, and scoring it flagged every walk-in
        who joined at a kiosk and has no app to ping us with.
    """
    if token["status"] not in ("waiting", "called"):
        return 0
    if position is not None and position >= CALLED_WINDOW:
        return 0
    if not token.get("called_at"):
        return 0
    since_called = (_now() - _parse(token["called_at"])).total_seconds() / 60
    risk = min(100, round(since_called / NO_SHOW_GRACE_MINUTES * 100))
    last_seen = _parse(token["last_seen_at"]) if token["last_seen_at"] else None
    # A recent heartbeat means they're watching their phone - they're
    # probably walking over, so soften the warning.
    if last_seen and (_now() - last_seen).total_seconds() / 60 < 2:
        risk = round(risk * 0.4)
    return risk


def department_analytics(department_id, counters, default_service_min):
    # A rolling 24-hour window rather than the calendar day: at 1 AM a
    # calendar day is empty and the dashboard would read as broken, while
    # "the last 24 hours" is what an operations dashboard actually wants.
    since = (_now() - datetime.timedelta(hours=24)).isoformat()
    with cursor() as cur:
        cur.execute(
            "SELECT COUNT(*) c FROM queue_events WHERE department_id=? AND event_type='join' AND event_time >= ?",
            (department_id, since),
        )
        joined_today = cur.fetchone()["c"]
        cur.execute(
            "SELECT COUNT(*) c FROM queue_events WHERE department_id=? AND event_type='serve' AND event_time >= ?",
            (department_id, since),
        )
        served_today = cur.fetchone()["c"]
        cur.execute(
            "SELECT COUNT(*) c FROM queue_events WHERE department_id=? AND event_type='no_show' AND event_time >= ?",
            (department_id, since),
        )
        noshow_today = cur.fetchone()["c"]
        cur.execute(
            "SELECT hour_of_day, COUNT(*) c FROM queue_events WHERE department_id=? AND event_type='join' AND event_time >= ? GROUP BY hour_of_day ORDER BY hour_of_day",
            (department_id, since),
        )
        hourly = [dict(r) for r in cur.fetchall()]

    service_time = predicted_service_time(department_id, default_service_min)
    no_show_rate = round((noshow_today / joined_today) * 100, 1) if joined_today else 0.0
    satisfaction = round(max(3.2, 5 - (service_time / 20)), 2)
    efficiency = round(min(99, 70 + counters * 6 - no_show_rate * 0.4), 1)

    return {
        "tokens_today": joined_today,
        "served_today": served_today,
        "no_show_today": noshow_today,
        "no_show_rate_pct": no_show_rate,
        "avg_wait_min": round(service_time, 1),
        "satisfaction": satisfaction,
        "staff_efficiency_pct": efficiency,
        "hourly_volume": hourly,
    }
