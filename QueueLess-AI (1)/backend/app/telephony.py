"""Optional outbound calling for callback requests.

Callbacks are always recorded and workable by staff without any carrier. If
one provider's environment variables are set, `place_call` also dials the
number. With none set it reports the call as simulated (ok=False) so the
caller leaves the request pending instead of pretending a dialler fired.

Providers (set the variables for one, restart, nothing else changes):
  Twilio : TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM [, TWILIO_VOICE_URL]
  Exotel : EXOTEL_SID, EXOTEL_TOKEN, EXOTEL_KEY, EXOTEL_CALLER_ID, EXOTEL_AGENT_NUMBER

NOTE: these two code paths follow each provider's public REST docs but have
not been exercised against a live account from this repository.
"""
import base64
import json
import os
import urllib.error
import urllib.parse
import urllib.request

TWILIO_DEMO_URL = "http://demo.twilio.com/docs/voice.xml"


def _twilio_configured():
    return all(os.environ.get(k) for k in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM"))


def _exotel_configured():
    return all(os.environ.get(k) for k in (
        "EXOTEL_SID", "EXOTEL_TOKEN", "EXOTEL_KEY", "EXOTEL_CALLER_ID", "EXOTEL_AGENT_NUMBER"))


def provider_name():
    """The configured provider, or None."""
    if _twilio_configured():
        return "twilio"
    if _exotel_configured():
        return "exotel"
    return None


def _post(url, fields, user, password, timeout=8):
    body = urllib.parse.urlencode(fields).encode()
    token = base64.b64encode(f"{user}:{password}".encode()).decode()
    req = urllib.request.Request(url, data=body, headers={
        "Authorization": f"Basic {token}",
        "Content-Type": "application/x-www-form-urlencoded",
    })
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read().decode("utf-8", "replace")


def place_call(country_code, digits):
    """Dial `country_code + digits`. Returns {ok, provider, detail}."""
    to = f"{country_code}{digits}"
    provider = provider_name()
    if provider is None:
        return {"ok": False, "provider": "simulated",
                "detail": "No carrier configured - request logged for staff."}
    try:
        if provider == "twilio":
            sid = os.environ["TWILIO_ACCOUNT_SID"]
            status, _ = _post(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Calls.json",
                {"To": to, "From": os.environ["TWILIO_FROM"],
                 "Url": os.environ.get("TWILIO_VOICE_URL", TWILIO_DEMO_URL)},
                sid, os.environ["TWILIO_AUTH_TOKEN"],
            )
        else:
            sid = os.environ["EXOTEL_SID"]
            # Exotel rings the agent first, then bridges the customer.
            status, _ = _post(
                f"https://api.exotel.com/v1/Accounts/{sid}/Calls/connect.json",
                {"From": os.environ["EXOTEL_AGENT_NUMBER"], "To": to,
                 "CallerId": os.environ["EXOTEL_CALLER_ID"]},
                os.environ["EXOTEL_KEY"], os.environ["EXOTEL_TOKEN"],
            )
        return {"ok": 200 <= status < 300, "provider": provider, "detail": f"HTTP {status}"}
    except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as err:
        return {"ok": False, "provider": provider, "detail": f"{type(err).__name__}: {err}"}
