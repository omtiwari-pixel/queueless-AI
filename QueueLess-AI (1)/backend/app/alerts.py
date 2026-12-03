"""Decides who to message and when. Sending lives in notify.py.

Two messages per token at most: "almost your turn" the first time it reaches
position <= NEAR_AHEAD (stage 1), and "it's your turn" at position 0
(stage 2). The stage is written *before* sending so two overlapping triggers
cannot both send; a failed send puts the stage back so the next queue change
retries.
"""
from . import ai, notify
from .db import cursor

NEAR_AHEAD = 2


def _stage_for(position):
    return 2 if position == 0 else 1 if position <= NEAR_AHEAD else 0


def _claim(token_id, new_stage):
    """Atomically move the stage forward. True only for the caller that won."""
    with cursor() as cur:
        cur.execute("UPDATE tokens SET alert_stage=? WHERE id=? AND alert_stage < ?",
                    (new_stage, token_id, new_stage))
        return cur.rowcount == 1


def _restore(token_id, stage):
    with cursor() as cur:
        cur.execute("UPDATE tokens SET alert_stage=? WHERE id=?", (stage, token_id))


def notify_near_turn(department_id):
    """Call after anything that moves a queue (serve, no-show sweep).
    Returns the token numbers messaged."""
    if not notify.enabled():
        return []
    with cursor() as cur:
        cur.execute(
            """SELECT d.name AS department_name, h.name AS hospital_name
               FROM departments d JOIN hospitals h ON h.id = d.hospital_id WHERE d.id=?""",
            (department_id,))
        meta = cur.fetchone()
    if not meta:
        return []
    sent = []
    for position, token in enumerate(ai.ordered_queue(department_id)):
        if position > NEAR_AHEAD:
            break
        stage = _stage_for(position)
        previous = token.get("alert_stage") or 0
        if stage <= previous or not token.get("phone"):
            continue
        if not _claim(token["id"], stage):
            continue
        row = {"token_number": token["token_number"], **dict(meta)}
        result = notify.send(token["phone"], notify.near_turn_text(row, position))
        if result["ok"]:
            sent.append(token["token_number"])
        else:
            _restore(token["id"], previous)
    return sent


def confirm_booking(token):
    """The booking confirmation. Independent of the stages above."""
    if not notify.enabled():
        return False
    with cursor() as cur:
        cur.execute("SELECT phone FROM tokens WHERE id=?", (token["token_id"],))
        row = cur.fetchone()
    if not row:
        return False
    return notify.send(row["phone"], notify.confirmation_text(token))["ok"]
