#!/usr/bin/env python3
"""Baut data/ctb.json: alle Citybus-Linien (inkl. Gemeinschaftslinien mit KMB)
mit Haltestellen, Koordinaten, Fahrpreisen und Takt.

Quelle: hk-bus-crawling (bereitet die offiziellen data.gov.hk-Daten auf).
Aufruf:  python3 tools/build_db.py [pfad/zu/routeFareList.min.json]
Ohne Pfad wird die Datei aus dem Netz geladen.
"""
import datetime
import json
import os
import re
import sys
import urllib.request

SRC = "https://raw.githubusercontent.com/hkbus/hk-bus-crawling/gh-pages/routeFareList.min.json"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "ctb.json")

KEEP_UPPER = {"MTR", "HK", "HKU", "HKUST", "PTI", "BBI", "KMB", "AEL", "HZMB", "HKIA",
              "II", "III", "IV", "YMCA", "HSBC", "IFC", "ICC", "AIA", "CUHK", "IVE",
              "PolyU", "HKCEC", "HKPU", "GPO", "LRT", "SKW", "TST"}


def tidy(s):
    """Wandelt GROSSBUCHSTABEN-Namen in lesbare Schreibweise um."""
    if not s:
        return ""
    if s != s.upper():
        return s.strip()

    def word(m):
        w = m.group(0)
        if w in KEEP_UPPER or len(w) <= 1 and not w.isalpha():
            return w
        return w[:1] + w[1:].lower()

    return re.sub(r"[A-Za-z][A-Za-z']*", word, s.strip())


def load(path=None):
    if path:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    with urllib.request.urlopen(SRC, timeout=120) as r:
        return json.load(r)


def main():
    d = load(sys.argv[1] if len(sys.argv) > 1 else None)
    rl, sl = d["routeList"], d["stopList"]

    stop_idx, stops = {}, []

    def sidx(sid):
        if sid not in stop_idx:
            s = sl[sid]
            stop_idx[sid] = len(stops)
            stops.append([sid, round(s["location"]["lat"], 5), round(s["location"]["lng"], 5),
                          tidy(s["name"]["en"]), s["name"]["zh"]])
        return stop_idx[sid]

    routes, days_used, seen = [], set(), set()
    for v in rl.values():
        if "ctb" not in v["co"] or not v["bound"].get("ctb") or not v["stops"].get("ctb"):
            continue
        ctb_stops = v["stops"]["ctb"]
        if any(s not in sl for s in ctb_stops):
            continue
        key = (v["route"], v["bound"]["ctb"], tuple(ctb_stops))
        if key in seen:  # identische Varianten zusammenfassen
            continue
        seen.add(key)
        joint = "kmb" in v["co"] and bool(v["stops"].get("kmb"))
        fares = v.get("fares") or []
        try:
            fares = [float(x) for x in fares]
        except (TypeError, ValueError):
            fares = []
        if fares and len(set(fares)) == 1:
            fares = fares[0]
        freq = {}
        for day, slots in (v.get("freq") or {}).items():
            days_used.add(day)
            rows = []
            for start, val in (slots or {}).items():
                if val and len(val) == 2 and val[1] is not None:
                    rows.append([start, val[0], int(val[1])])
                else:  # einzelne Abfahrt
                    rows.append([start, start, 0])
            freq[day] = sorted(rows)
        try:
            jt = round(float(v.get("jt") or 0))
        except ValueError:
            jt = 0
        routes.append([
            v["route"],
            v["bound"]["ctb"],
            v["bound"].get("kmb", "") if joint else "",
            tidy(v["orig"]["en"]), v["orig"]["zh"],
            tidy(v["dest"]["en"]), v["dest"]["zh"],
            int(v.get("serviceType") or 1),
            [sidx(s) for s in ctb_stops],
            v["stops"]["kmb"] if joint else 0,
            jt,
            fares or 0,
            freq or 0,
        ])

    def rkey(r):
        m = re.match(r"([A-Z]*)(\d*)([A-Z]*)", r[0])
        return (m.group(1), int(m.group(2) or 0), m.group(3), r[1], r[7])

    routes.sort(key=rkey)
    today = datetime.date.today().strftime("%Y%m%d")
    out = {
        "v": datetime.date.today().isoformat(),
        "s": stops,
        "r": routes,
        "d": {k: "".join(d["serviceDayMap"][k]) for k in sorted(days_used) if k in d["serviceDayMap"]},
        "h": [h for h in d.get("holidays", []) if h >= today[:4] + "0101"],
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(routes)} Varianten, {len(stops)} Haltestellen -> {os.path.getsize(OUT)//1024} KB")


if __name__ == "__main__":
    main()
