"""Backend tests. Run from backend/:  python -m pytest -q

Uses a throwaway SQLite file (QUEUELESS_DB) so the demo database is never
touched, and a fixed chat session per test so flows don't leak.
"""
import os
import sys
import tempfile
from pathlib import Path

_tmp = tempfile.mkdtemp()
os.environ["QUEUELESS_DB"] = str(Path(_tmp) / "test.db")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:   # runs the startup hook -> init_db()
        yield c


def _dept(client, venue_name, dept_name=None):
    for h in client.get("/api/hospitals").json()["hospitals"]:
        if h["name"] == venue_name:
            d = h["departments"]
            return h, (next(x for x in d if x["name"] == dept_name) if dept_name else d[0])
    raise AssertionError(venue_name)


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_seed_shape(client):
    data = client.get("/api/hospitals").json()
    assert data["count"] == 55
    assert sum(len(h["departments"]) for h in data["hospitals"]) == 136
    assert len(client.get("/api/categories").json()["categories"]) == 8


def test_filters(client):
    banks = client.get("/api/hospitals?category=bank").json()["hospitals"]
    assert banks and all(h["category"] == "bank" for h in banks)
    pune = client.get("/api/hospitals?city=Pune").json()["hospitals"]
    assert pune and all(h["city"] == "Pune" for h in pune)
    assert any(h["name"] == "Apollo Hospitals" for h in client.get("/api/hospitals?q=apollo").json()["hospitals"])


def test_join_and_status(client):
    _, dept = _dept(client, "Fortis Hospital")
    r = client.post("/api/queue/join", json={
        "department_id": dept["id"], "patient_name": "Asha Verma", "phone": "9876543210"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["token_number"] >= 40 and body["hospital_name"] == "Fortis Hospital"
    st = client.get(f"/api/queue/token/{body['token_id']}").json()
    assert st["token_number"] == body["token_number"]
    assert st["status"] in ("waiting", "called")


def test_join_validation(client):
    _, dept = _dept(client, "Fortis Hospital")
    bad_phone = client.post("/api/queue/join", json={
        "department_id": dept["id"], "patient_name": "X", "phone": "123456"})
    assert bad_phone.status_code in (200, 400)  # 6 digits is the documented minimum
    assert client.post("/api/queue/join", json={
        "department_id": 99999, "patient_name": "X", "phone": "9876543210"}).status_code == 404
    assert client.post("/api/queue/join", json={
        "department_id": dept["id"], "patient_name": "X", "phone": "9876543210",
        "priority_category": "vip"}).status_code == 400


def test_emergency_jumps_the_queue(client):
    _, dept = _dept(client, "AIIMS Delhi", "General OPD")
    normal = client.post("/api/queue/join", json={
        "department_id": dept["id"], "patient_name": "Normal Person", "phone": "9876543210"}).json()
    emergency = client.post("/api/queue/join", json={
        "department_id": dept["id"], "patient_name": "Urgent Person", "phone": "9876543211",
        "priority_category": "emergency"}).json()
    assert emergency["people_ahead"] == 0
    assert normal["people_ahead"] > emergency["people_ahead"]


def test_serve_next_serves_highest_priority(client):
    _, dept = _dept(client, "Apollo Hospitals", "Lab & Diagnostics")
    client.post("/api/queue/join", json={
        "department_id": dept["id"], "patient_name": "Front Of Line", "phone": "9876543210",
        "priority_category": "emergency"})
    served = client.post(f"/api/queue/serve?department_id={dept['id']}").json()
    assert served["patient_name"] == "Front Of Line"


def test_predictions_and_analytics(client):
    h, dept = _dept(client, "City General Hospital")
    wt = client.get(f"/api/predict/wait-time?department_id={dept['id']}").json()
    assert wt["eta_minutes"] >= 1
    ph = client.get(f"/api/predict/peak-hours?department_id={dept['id']}").json()
    assert ph["peak_hour"] is not None and ph["suggested_best_time"]
    an = client.get(f"/api/analytics/{h['id']}").json()
    assert an["departments"]


def _chat(client, session, message):
    r = client.post("/api/chat", json={"message": message, "session_id": session})
    assert r.status_code == 200, r.text
    return r.json()


def test_chat_intents_are_grounded(client):
    assert "Apollo" in _chat(client, "t1", "what's the wait at Apollo?")["reply"]
    assert _chat(client, "t1", "which hospital has the shortest wait")["intent"] == "shortest_wait"
    assert _chat(client, "t1", "how busy is the network")["intent"] == "network_status"
    assert _chat(client, "t1", "call me back")["action"] == "open_callback"


def test_chat_booking_flow_issues_real_token(client):
    s = "t-book"
    r = _chat(client, s, "book an appointment at Fortis")
    assert r["booking_step"] == "counter"
    assert _chat(client, s, "1")["booking_step"] == "name"
    assert _chat(client, s, "Ravi Kumar")["booking_step"] == "phone"
    assert _chat(client, s, "12")["booking_step"] == "phone"        # too short, re-asks
    assert _chat(client, s, "98765 43210")["booking_step"] == "priority"
    done = _chat(client, s, "normal")
    assert done["booking_step"] == "done"
    tok = done["booking"]
    assert tok["patient_name"] == "Ravi Kumar" and tok["hospital_name"] == "Fortis Hospital"
    assert client.get(f"/api/queue/token/{tok['token_id']}").json()["token_number"] == tok["token_number"]


def test_chat_booking_cancel_reserves_nothing(client):
    s = "t-cancel"
    _chat(client, s, "book an appointment")
    r = _chat(client, s, "cancel")
    assert r["booking_step"] == "cancelled"
    # the flow is over: a bare number is no longer a counter pick
    assert _chat(client, s, "3")["intent"] != "book_appointment"


def test_callback_lifecycle(client):
    r = client.post("/api/callback", json={"name": "Meera", "phone": "9123456780", "topic": "demo"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["provider"] == "simulated" and body["dialled"] in (None, False)
    again = client.post("/api/callback", json={"name": "Meera", "phone": "9123456780"}).json()
    assert again["already_queued"] and again["callback_id"] == body["callback_id"]
    got = client.get(f"/api/callback/{body['callback_id']}").json()
    assert got["phone"].endswith("6780") and "9123" not in got["phone"]
    assert client.post(f"/api/callback/{body['callback_id']}/status", json={"status": "completed"}).json()["status"] == "completed"
    assert client.post("/api/callback", json={"name": "A", "phone": "12"}).status_code in (400, 422)


def test_concurrent_db_access_is_serialised(client):
    """The page fires many requests at once; they share one SQLite connection.
    Without the lock in db.cursor() this raised InterfaceError ("bad parameter
    or other API misuse") and surfaced as HTTP 500 in roughly a third of
    parallel requests."""
    import threading
    from app import db

    errors = []

    def worker():
        try:
            for _ in range(150):
                with db.cursor() as cur:
                    cur.execute("SELECT COUNT(*) c FROM tokens WHERE department_id=? AND status IN ('waiting','called')", (1,))
                    cur.fetchone()
        except Exception as err:  # noqa: BLE001 - any failure is the bug
            errors.append(repr(err))

    threads = [threading.Thread(target=worker) for _ in range(16)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert not errors, errors[:3]


# --------------------------------------------------------------- alerts ---
@pytest.fixture
def fake_twilio(monkeypatch):
    """Alerts configured, with the HTTP call replaced by a recorder."""
    from app import telephony
    monkeypatch.setenv("TWILIO_ACCOUNT_SID", "ACtest")
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "secret")
    monkeypatch.setenv("TWILIO_WHATSAPP_FROM", "+14155238886")
    monkeypatch.delenv("TWILIO_SMS_FROM", raising=False)
    sent = []

    def fake_post(url, fields, user, password, timeout=8):
        sent.append({"url": url, **fields})
        return 201, "{}"

    monkeypatch.setattr(telephony, "_post", fake_post)
    return sent


def _join(client, dept_id, name, phone="9876543210", priority="normal"):
    r = client.post("/api/queue/join", json={"department_id": dept_id, "patient_name": name,
                                              "phone": phone, "priority_category": priority})
    assert r.status_code == 200, r.text
    return r.json()


_quiet_counter = [0]


def _quiet_dept(client):
    """A brand-new empty counter, so queue positions in the test are known."""
    from app import db
    _quiet_counter[0] += 1
    with db.cursor() as cur:
        cur.execute("INSERT INTO hospitals (name, city, category) VALUES (?, 'Testville', 'service')",
                    (f"Alert Test Venue {_quiet_counter[0]}",))
        hid = cur.lastrowid
        cur.execute("INSERT INTO departments (hospital_id, name, counters, avg_service_min) VALUES (?, 'Test Counter', 1, 5.0)", (hid,))
        return cur.lastrowid


def test_alerts_off_by_default(client, monkeypatch):
    for k in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WHATSAPP_FROM", "TWILIO_SMS_FROM"):
        monkeypatch.delenv(k, raising=False)
    assert client.get("/api/notify/status").json() == {"enabled": False, "channel": None}
    assert _join(client, _quiet_dept(client), "No Alerts")["alert_channel"] is None


def test_confirmation_and_near_turn_messages_send_once_each(client, fake_twilio):
    assert client.get("/api/notify/status").json() == {"enabled": True, "channel": "whatsapp"}
    dept = _quiet_dept(client)
    first = _join(client, dept, "Alert One", "9000000001")
    assert first["alert_channel"] == "whatsapp"
    # confirmation went to a WhatsApp-formatted E.164 number
    assert len(fake_twilio) == 1
    msg = fake_twilio[0]
    assert msg["To"] == "whatsapp:+919000000001" and msg["From"] == "whatsapp:+14155238886"
    assert "confirmed" in msg["Body"] and f"#{first['token_number']}" in msg["Body"]

    # Alone in the queue = position 0, so the first queue change announces "your turn" exactly once.
    from app import alerts
    assert alerts.notify_near_turn(dept) == [first["token_number"]]
    assert "your turn" in fake_twilio[-1]["Body"]
    n = len(fake_twilio)
    assert alerts.notify_near_turn(dept) == []          # never twice for the same stage
    assert len(fake_twilio) == n


def test_far_back_tokens_are_not_messaged_until_close(client, fake_twilio):
    from app import alerts
    dept = _quiet_dept(client)
    toks = [_join(client, dept, f"Q{i}", f"90000001{i:02d}") for i in range(5)]
    fake_twilio.clear()
    sent = alerts.notify_near_turn(dept)
    # positions 0,1,2 are inside the window; 3 and 4 are not
    assert sent == [t["token_number"] for t in toks[:3]]
    bodies = " | ".join(m["Body"] for m in fake_twilio)
    assert "almost your turn" in bodies and "your turn - token" in bodies
    # serving one moves the next person into the window, and only them
    fake_twilio.clear()
    client.post(f"/api/queue/serve?department_id={dept}")   # its background task alerts whoever moved
    by_token = {m["Body"].split("#")[1].split()[0]: m["Body"] for m in fake_twilio}
    assert set(by_token) == {str(toks[1]["token_number"]), str(toks[3]["token_number"])}
    assert "your turn - token" in by_token[str(toks[1]["token_number"])]      # moved up to the front
    assert "almost your turn" in by_token[str(toks[3]["token_number"])]       # newly inside the window
    assert alerts.notify_near_turn(dept) == []              # and nobody is messaged twice


def test_failed_send_retries_next_time(client, monkeypatch, fake_twilio):
    from app import alerts, telephony
    dept = _quiet_dept(client)
    t = _join(client, dept, "Flaky", "9000000077")
    fake_twilio.clear()
    monkeypatch.setattr(telephony, "_post", lambda *a, **k: (500, "boom"))
    assert alerts.notify_near_turn(dept) == []           # failed -> nothing reported sent
    monkeypatch.setattr(telephony, "_post", lambda url, fields, *a, **k: (fake_twilio.append(fields) or (201, "{}")))
    assert alerts.notify_near_turn(dept) == [t["token_number"]]   # stage was restored, so it retries


def test_token_status_carries_venue_for_shared_links(client):
    """A WhatsApp link (/?token=<id>) must be able to open the tracker on a
    device that has never seen this token, so status has to say where it is."""
    dept = _quiet_dept(client)
    tok = _join(client, dept, "Link Opener", "9000000555")
    live = client.get(f"/api/queue/token/{tok['token_id']}").json()
    assert live["hospital_name"] == tok["hospital_name"] and live["department_name"] == "Test Counter"
    assert live["department_id"] == dept and live["people_ahead"] == 0
    client.post(f"/api/queue/token/{tok['token_id']}/cancel")
    done = client.get(f"/api/queue/token/{tok['token_id']}").json()
    assert done["status"] == "cancelled" and done["hospital_name"] == tok["hospital_name"]


# ------------------------------------------------------------- backtest ---
def test_ewma_function_is_what_production_uses():
    """The backtest must score the shipped code, not a copy of it."""
    from app import ai, db
    dept = _quiet_dept(None)
    with db.cursor() as cur:
        for v in (5.0, 6.0, 9.0, 4.0, 7.0):
            cur.execute("INSERT INTO queue_events (department_id, event_type, event_time, hour_of_day, weekday, service_minutes) "
                        "VALUES (?, 'serve', '2026-01-01T10:00:00', 10, 3, ?)", (dept, v))
    assert ai.predicted_service_time(dept, 99.0) == ai.ewma_service_time([7.0, 4.0, 9.0, 6.0, 5.0], 99.0)
    assert ai.ewma_service_time([], 99.0) == 99.0


def test_backtest_scores_drift_correctly(tmp_path):
    """A counter that really speeds up: the configured default (stuck at 10)
    must lose to both adaptive methods, and a stable counter must not."""
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
    import backtest
    drifting = ([10.0] * 15 + [4.0] * 40, 10.0)         # speeds up from 10 to 4 minutes
    summary, used = backtest.evaluate({"drift": drifting})
    assert used == 1
    assert summary["EWMA-30 (production)"]["mae"] < summary["configured default"]["mae"]
    assert summary["running mean"]["mae"] < summary["configured default"]["mae"]
    assert summary["EWMA-30 (production)"]["mae"] < summary["running mean"]["mae"]   # adapts faster than a long mean
    stable = ([6.0] * 50, 6.0)
    s2, _ = backtest.evaluate({"stable": stable})
    assert s2["configured default"]["mae"] == 0 and s2["EWMA-30 (production)"]["mae"] == 0


def test_backtest_reads_csv(tmp_path):
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
    import backtest
    f = tmp_path / "t.csv"
    f.write_text("counter,service_minutes\n" + "\n".join(f"A,{5 + (i % 3)}" for i in range(20)) + "\nB,3\n")
    series = backtest.series_from_csv(str(f), assume=6.0)
    assert len(series["A"][0]) == 20 and series["A"][1] == 6.0 and series["B"][0] == [3.0]
    summary, used = backtest.evaluate(series)
    assert used == 1                                    # B has too few rows to score


# ------------------------------------------------- priority verification ---
def test_priority_claims_can_be_verified_or_downgraded_by_staff(client):
    dept = _quiet_dept(client)
    first = _join(client, dept, "Waiting Normal", "9000001001")                       # position 0
    claimer = _join(client, dept, "Says Emergency", "9000001002", priority="emergency")
    q = client.get(f"/api/departments/{dept}/queue").json()["queue"]
    assert q[0]["id"] == claimer["token_id"], "an emergency claim jumps the queue"
    assert q[0]["priority_claimed"] == "emergency" and q[0]["priority_verified"] is False
    normal_row = next(r for r in q if r["id"] == first["token_id"])
    assert normal_row["priority_claimed"] is None

    # staff downgrade: the claimer drops behind the person who was waiting
    r = client.post(f"/api/queue/token/{claimer['token_id']}/priority", json={"action": "downgrade"})
    assert r.status_code == 200 and r.json()["position"] == 1
    q = client.get(f"/api/departments/{dept}/queue").json()["queue"]
    row = next(x for x in q if x["id"] == claimer["token_id"])
    assert row["priority_category"] == "normal" and row["priority_claimed"] == "emergency"   # the claim stays on record
    # nothing left to review on a normal token
    assert client.post(f"/api/queue/token/{claimer['token_id']}/priority", json={"action": "verify"}).status_code == 400

    # verify keeps the priority and marks it confirmed
    vip = _join(client, dept, "Really Elderly", "9000001003", priority="elderly")
    assert client.post(f"/api/queue/token/{vip['token_id']}/priority", json={"action": "verify"}).json()["ok"]
    row = next(x for x in client.get(f"/api/departments/{dept}/queue").json()["queue"] if x["id"] == vip["token_id"])
    assert row["priority_category"] == "elderly" and row["priority_verified"] is True


def test_priority_review_rejects_bad_input(client):
    assert client.post("/api/queue/token/99999999/priority", json={"action": "verify"}).status_code == 404
    dept = _quiet_dept(client)
    t = _join(client, dept, "Someone", "9000001010", priority="pregnant")
    assert client.post(f"/api/queue/token/{t['token_id']}/priority", json={"action": "promote"}).status_code == 422
    client.post(f"/api/queue/token/{t['token_id']}/cancel")
    assert client.post(f"/api/queue/token/{t['token_id']}/priority", json={"action": "verify"}).status_code == 400
