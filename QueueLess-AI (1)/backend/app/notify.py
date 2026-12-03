"""WhatsApp / SMS alerts - the "we'll message you when you're 2 away" promise.

Off by default. Set these and restart; nothing else changes:

  TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN         (required)
  TWILIO_WHATSAPP_FROM=+14155238886             WhatsApp (Twilio sandbox number
                                                or your approved sender), or
  TWILIO_SMS_FROM=+1555...                      plain SMS
  QUEUELESS_DEFAULT_CC=91                       country code for 10-digit numbers
  QUEUELESS_PUBLIC_URL=https://your.site        used for the tracking link

With nothing configured, `enabled()` is False, no message is attempted, and
the API reports `alert_channel: null` so the UI never promises a message that
will not come.

NOTE: this follows Twilio's public Messages API but has NOT been run against
a live account from this repository. The logic around it (who gets messaged,
when, and never twice) is covered by tests using a fake transport. With the
WhatsApp sandbox each recipient must first send Twilio's join phrase to the
sandbox number; that is a Twilio rule, not something this code can bypass.
"""
import os

from . import telephony


def _sid():
    return os.environ.get("TWILIO_ACCOUNT_SID", "")


def channel():
    """'whatsapp', 'sms', or None when alerts are not configured."""
    if not (_sid() and os.environ.get("TWILIO_AUTH_TOKEN")):
        return None
    if os.environ.get("TWILIO_WHATSAPP_FROM"):
        return "whatsapp"
    if os.environ.get("TWILIO_SMS_FROM"):
        return "sms"
    return None


def enabled():
    return channel() is not None


def e164(phone_digits):
    """Digits as stored on the token -> '+<country><number>'.
    10 digits get the default country code; longer numbers are assumed to
    already carry one."""
    digits = "".join(ch for ch in str(phone_digits or "") if ch.isdigit())
    if not digits:
        return None
    if len(digits) == 10:
        digits = os.environ.get("QUEUELESS_DEFAULT_CC", "91") + digits
    return "+" + digits


def send(phone_digits, body):
    """Send one message. Returns {ok, channel, detail}; never raises."""
    ch = channel()
    if ch is None:
        return {"ok": False, "channel": None, "detail": "alerts not configured"}
    to = e164(phone_digits)
    if not to:
        return {"ok": False, "channel": ch, "detail": "no usable phone number"}
    frm = os.environ["TWILIO_WHATSAPP_FROM"] if ch == "whatsapp" else os.environ["TWILIO_SMS_FROM"]
    if ch == "whatsapp":
        to, frm = f"whatsapp:{to}", f"whatsapp:{frm if frm.startswith('+') else '+' + frm}"
    try:
        status, _ = telephony._post(
            f"https://api.twilio.com/2010-04-01/Accounts/{_sid()}/Messages.json",
            {"To": to, "From": frm, "Body": body},
            _sid(), os.environ["TWILIO_AUTH_TOKEN"],
        )
        return {"ok": 200 <= status < 300, "channel": ch, "detail": f"HTTP {status}"}
    except Exception as err:  # noqa: BLE001 - a failed alert must never break a queue action
        return {"ok": False, "channel": ch, "detail": f"{type(err).__name__}: {err}"}


# ---------------------------------------------------------------- messages --
def _link(token_id):
    base = os.environ.get("QUEUELESS_PUBLIC_URL", "").rstrip("/")
    return f"\nTrack live: {base}/?token={token_id}" if base else ""


def confirmation_text(token):
    ahead = token["people_ahead"]
    where = f"{token['hospital_name']} - {token['department_name']}"
    pos = "You're next." if ahead == 0 else f"{ahead} ahead of you, about {token['eta_minutes']} min."
    return (f"QueueLess: token #{token['token_number']} confirmed at {where}. {pos} "
            f"We'll message you when you're 2 away. You can go about your day." + _link(token["token_id"]))


def near_turn_text(row, position):
    if position == 0:
        return (f"QueueLess: it's your turn - token #{row['token_number']} at {row['hospital_name']} "
                f"({row['department_name']}). Please head to the counter now.")
    return (f"QueueLess: almost your turn - {position} ahead of token #{row['token_number']} at "
            f"{row['hospital_name']} ({row['department_name']}). Start heading back.")
