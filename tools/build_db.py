#!/usr/bin/env python3
"""Baut data/hk.json: Busse (Citybus, KMB/Long Win, New Lantao Bus), MTR und Fähren
mit Haltestellen, Koordinaten, Fahrpreisen und Takt bzw. Fahrplan.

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
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "hk.json")

# Reihenfolge = Rangfolge, wenn eine Fahrt mehreren Betreibern gehört
OPERATORS = ["ctb", "kmb", "nlb", "mtr", "sunferry", "hkkf", "fortuneferry"]
CO_ORDER = {c: i for i, c in enumerate(OPERATORS)}

KEEP_UPPER = {"MTR", "HK", "HKU", "HKUST", "PTI", "BBI", "KMB", "AEL", "HZMB", "HKIA",
              "II", "III", "IV", "YMCA", "HSBC", "IFC", "ICC", "AIA", "CUHK", "IVE",
              "GPO", "LRT", "TST", "HKCEC", "PLK", "TWGH", "YWCA", "KCR", "SKH"}


def tidy(s):
    """Wandelt GROSSBUCHSTABEN-Namen in lesbare Schreibweise um."""
    if not s:
        return ""
    s = s.strip()
    if s != s.upper():
        return s

    def word(m):
        w = m.group(0)
        if w in KEEP_UPPER:
            return w
        return w[:1] + w[1:].lower()

    return re.sub(r"[A-Za-z][A-Za-z']*", word, s)


def load(path=None):
    if path:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    with urllib.request.urlopen(SRC, timeout=180) as r:
        return json.load(r)


def num(x):
    try:
        return round(float(x or 0))
    except (TypeError, ValueError):
        return 0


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
        cos = [c for c in v["co"] if c in CO_ORDER and v["bound"].get(c) and v["stops"].get(c)]
        if not cos:
            continue
        co = min(cos, key=CO_ORDER.get)
        st_list = v["stops"][co]
        if any(s not in sl for s in st_list) or len(st_list) < 2:
            continue
        key = (co, v["route"], v["bound"][co], tuple(st_list))
        if key in seen:  # identische Varianten zusammenfassen
            continue
        seen.add(key)

        extra = 0
        if co == "ctb" and "kmb" in cos and len(v["stops"]["kmb"]) == len(st_list):
            extra = {"kb": v["bound"]["kmb"], "ks": v["stops"]["kmb"]}
        elif co == "nlb":
            extra = v.get("nlbId") or 0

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
                else:  # einzelne Abfahrt (z. B. Fähre)
                    rows.append([start, start, 0])
            freq[day] = sorted(rows)

        routes.append([
            co, v["route"], v["bound"][co],
            tidy(v["orig"]["en"]), v["orig"]["zh"],
            tidy(v["dest"]["en"]), v["dest"]["zh"],
            int(v.get("serviceType") or 1),
            [sidx(s) for s in st_list],
            num(v.get("jt")),
            fares or 0,
            freq or 0,
            extra,
        ])

    def rkey(r):
        m = re.match(r"([A-Z]*)(\d*)([A-Z]*)", r[1])
        return (CO_ORDER[r[0]], m.group(1), int(m.group(2) or 0), m.group(3), r[1], r[2], r[7])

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
    per = {}
    for r in routes:
        per[r[0]] = per.get(r[0], 0) + 1
    print(f"{len(routes)} Varianten {per}, {len(stops)} Haltestellen -> {os.path.getsize(OUT)//1024} KB")


if __name__ == "__main__":
    main()
