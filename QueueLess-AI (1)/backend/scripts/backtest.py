"""Walk-forward backtest of the service-time estimator.

For every counter, replay its service times in order and, before each one,
predict it from only what had been seen so far. Compare:

  configured default   the pace a venue admin typed in (cold-start value)
  running mean         average of everything seen so far
  EWMA-30 (production) ai.ewma_service_time over the last 30 - the real code

Usage (from backend/):
  python scripts/backtest.py                       # the seeded demo history
  python scripts/backtest.py --csv timings.csv     # YOUR stopwatch data
  python scripts/backtest.py --csv timings.csv --assume 6   # what you assumed

CSV: header `counter,service_minutes`, one row per person served, in the
order served (see timing_template.csv).

READ THIS BEFORE QUOTING A NUMBER: the seeded history is synthetic - each
service time is an independent draw centred on the configured pace - so it
cannot show the estimator adapting to anything. Quote results only from
real timings. `--wrong-default K` runs a labelled SIMULATION in which the
configured pace is K times the true one, to show what adaptation is for.
"""
import argparse
import csv
import json
import math
import os
import statistics
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import ai  # noqa: E402

METHODS = ["configured default", "running mean", "EWMA-30 (production)"]


def series_from_db():
    from app.db import init_db, cursor
    init_db()
    with cursor() as cur:
        cur.execute("SELECT id, avg_service_min FROM departments")
        defaults = {r["id"]: r["avg_service_min"] for r in cur.fetchall()}
        cur.execute("SELECT department_id, service_minutes FROM queue_events "
                    "WHERE event_type='serve' AND service_minutes IS NOT NULL ORDER BY id")
        rows = cur.fetchall()
    grouped = defaultdict(list)
    for r in rows:
        grouped[r["department_id"]].append(r["service_minutes"])
    return {f"dept {k}": (v, defaults.get(k, 6.0)) for k, v in grouped.items()}


def series_from_csv(path, assume):
    grouped = defaultdict(list)
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            grouped[row["counter"].strip()].append(float(row["service_minutes"]))
    return {k: (v, assume) for k, v in grouped.items()}


def evaluate(series, min_history=1):
    """Pooled absolute/squared/percentage errors per method, plus per-series wins."""
    errs = {m: [] for m in METHODS}
    wins = {m: 0 for m in METHODS}
    used = 0
    for name, (values, default) in series.items():
        if len(values) < 10:
            continue
        used += 1
        per = {m: [] for m in METHODS}
        for i in range(min_history, len(values)):
            hist, actual = values[:i], values[i]
            preds = {
                "configured default": default,
                "running mean": statistics.fmean(hist),
                "EWMA-30 (production)": ai.ewma_service_time(list(reversed(hist[-30:])), default),
            }
            for m, p in preds.items():
                per[m].append((abs(p - actual), (p - actual) ** 2, abs(p - actual) / max(actual, 1e-9)))
        best = min(METHODS, key=lambda m: statistics.fmean(e[0] for e in per[m]))
        wins[best] += 1
        for m in METHODS:
            errs[m].extend(per[m])
    summary = {}
    for m in METHODS:
        e = errs[m]
        if not e:
            continue
        summary[m] = {"mae": statistics.fmean(x[0] for x in e),
                      "rmse": math.sqrt(statistics.fmean(x[1] for x in e)),
                      "mape_pct": 100 * statistics.fmean(x[2] for x in e),
                      "counters_won": wins[m]}
    return summary, used


def sweep_alpha(series, alphas=(0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6)):
    """Pooled MAPE of the EWMA at each smoothing value (0.3 is what ships)."""
    out = {}
    for a in alphas:
        errs = []
        for values, default in series.values():
            if len(values) < 10:
                continue
            for i in range(1, len(values)):
                p = ai.ewma_service_time(list(reversed(values[max(0, i - 30):i])), default, alpha=a)
                errs.append(abs(p - values[i]) / max(values[i], 1e-9))
        out[a] = 100 * statistics.fmean(errs) if errs else float("nan")
    return out


def render(title, summary, used, n_obs):
    print(f"\n## {title}\n")
    print(f"{used} counters, {n_obs} service times\n")
    print("| method | MAE (min) | RMSE (min) | MAPE | counters where best |")
    print("|---|---|---|---|---|")
    for m, v in summary.items():
        print(f"| {m} | {v['mae']:.2f} | {v['rmse']:.2f} | {v['mape_pct']:.1f}% | {v['counters_won']} |")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--csv", help="real timings: counter,service_minutes")
    ap.add_argument("--assume", type=float, default=6.0, help="configured pace for CSV data (default 6)")
    ap.add_argument("--wrong-default", type=float, metavar="K",
                    help="SIMULATION: configured pace = K x true pace (e.g. 1.5)")
    ap.add_argument("--sweep-alpha", action="store_true",
                    help="score EWMA smoothing values 0.05-0.6 on this data (use REAL data to choose)")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    if args.csv:
        series, label = series_from_csv(args.csv, args.assume), f"REAL DATA: {args.csv}"
    else:
        series, label = series_from_db(), "SYNTHETIC seeded history (independent draws around the configured pace)"
    n_obs = sum(len(v[0]) for v in series.values())
    summary, used = evaluate(series)
    if args.json:
        print(json.dumps({"data": label, "counters": used, "results": summary}, indent=2))
    else:
        render(label, summary, used, n_obs)

    if args.sweep_alpha:
        sw = sweep_alpha(series)
        if args.json:
            print(json.dumps({"alpha_sweep_mape_pct": sw}, indent=2))
        else:
            print(f"\n## EWMA smoothing sweep on: {label}\n\n| alpha | MAPE |\n|---|---|")
            for a, v in sw.items():
                print(f"| {a}{' (ships)' if a == 0.3 else ''} | {v:.1f}% |")
            if not args.csv:
                print("\nSynthetic data has no drift, so low alpha always wins here. "
                      "Do not pick production alpha from this table.")

    if args.wrong_default:
        wrong = {k: (v, d * args.wrong_default) for k, (v, d) in series.items()}
        s2, u2 = evaluate(wrong)
        if args.json:
            print(json.dumps({"scenario": f"SIMULATION configured pace = {args.wrong_default}x true", "results": s2}, indent=2))
        else:
            render(f"SIMULATION - configured pace is {args.wrong_default}x the true pace (not a measurement)", s2, u2, n_obs)


if __name__ == "__main__":
    main()
