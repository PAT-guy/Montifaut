#!/usr/bin/env python3
"""Fusionne les calendriers iCal (Airbnb, Booking, etc.) et les blocages manuels
dans data/availability.json, lu par le site.

Les adresses iCal sont lues dans la variable d'environnement ICAL_URLS
(une adresse par ligne ou séparées par des virgules). Ne les écrivez pas dans le dépôt.
"""
import hashlib
import json
import os
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "availability.json"
MANUAL = ROOT / "data" / "manual-blocks.json"
# Dernières dates lues pour chaque source : elles servent de secours si une source est en panne.
# Les adresses n'y figurent pas, seulement une empreinte.
CACHE = ROOT / "data" / "ical-sources.json"
ALERT_AFTER = timedelta(hours=24)


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "gite-sync/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", errors="replace")


def unfold(text: str) -> list[str]:
    lines: list[str] = []
    for raw in text.replace("\r\n", "\n").split("\n"):
        if raw.startswith((" ", "\t")) and lines:
            lines[-1] += raw[1:]
        else:
            lines.append(raw)
    return lines


def to_date(value: str) -> date:
    m = re.match(r"(\d{4})(\d{2})(\d{2})", value.strip())
    if not m:
        raise ValueError(value)
    return date(int(m[1]), int(m[2]), int(m[3]))


def parse_events(text: str) -> list[tuple[date, date]]:
    events, cur = [], None
    for line in unfold(text):
        if line == "BEGIN:VEVENT":
            cur = {}
        elif line == "END:VEVENT" and cur is not None:
            if "DTSTART" in cur:
                start = to_date(cur["DTSTART"])
                end = to_date(cur["DTEND"]) if "DTEND" in cur else start + timedelta(days=1)
                if end <= start:
                    end = start + timedelta(days=1)
                events.append((start, end))
            cur = None
        elif cur is not None and ":" in line:
            key, _, val = line.partition(":")
            cur[key.split(";")[0].upper()] = val
    return events


def merge(ranges: list[tuple[date, date]]) -> list[tuple[date, date]]:
    out: list[list[date]] = []
    for s, e in sorted(ranges):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])
    return [(s, e) for s, e in out]


def main() -> int:
    urls = [u.strip() for u in re.split(r"[\n,]", os.environ.get("ICAL_URLS", "")) if u.strip()]
    ranges: list[tuple[date, date]] = []
    old = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    cache: dict[str, dict] = {}
    now = datetime.now(timezone.utc)
    alert = False

    for n, url in enumerate(urls, 1):
        key = hashlib.sha256(url.encode()).hexdigest()[:12]
        prev = old.get(key, {})
        try:
            text = fetch(url)
            if "BEGIN:VCALENDAR" not in text:
                raise ValueError("la réponse n'est pas un calendrier")
            found = parse_events(text)
            entry = {"blocked": [[s.isoformat(), e.isoformat()] for s, e in merge(found) if e >= date.today()]}
        except Exception as exc:  # une source en panne garde ses dernières dates connues
            # Ni l'adresse ni le message complet : les journaux du dépôt sont publics.
            print(f"Source iCal n° {n} en échec ({type(exc).__name__}) : dernières dates connues conservées.", file=sys.stderr)
            since = prev.get("failing_since") or now.isoformat(timespec="seconds")
            entry = {"blocked": prev.get("blocked", []), "failing_since": since}
            # Jamais lue avec succès, ou en panne depuis plus de 24 h : on alerte.
            if "blocked" not in prev or now - datetime.fromisoformat(since) > ALERT_AFTER:
                alert = True
        cache[key] = entry
        ranges += [(date.fromisoformat(a), date.fromisoformat(b)) for a, b in entry["blocked"]]

    if cache or CACHE.exists():
        CACHE.write_text(json.dumps(cache, indent=2) + "\n", encoding="utf-8")

    if MANUAL.exists():
        for b in json.loads(MANUAL.read_text(encoding="utf-8")).get("blocked", []):
            ranges.append((date.fromisoformat(b["start"]), date.fromisoformat(b["end"])))

    today = date.today()
    merged = [(s, e) for s, e in merge(ranges) if e >= today]
    data = {
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "blocked": [{"start": s.isoformat(), "end": e.isoformat()} for s, e in merged],
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(merged)} période(s) bloquée(s) écrite(s).")
    if alert and os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write("alerte=oui\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
