# HK Unterwegs

Eine kleine Web-App für Bus, MTR und Fähre in Hongkong, gebaut wie Öffi. Läuft im Browser und lässt sich auf den Startbildschirm legen.

**Link:** https://mouhlmann.github.io/hk-bus/

## Was die App kann

- **Abfahrten:** Haltestellen, MTR-Stationen und Fähranleger in der Nähe mit den nächsten Abfahrten in Minuten. Grün heißt live, „planmäßig“ heißt nur Fahrplan.
- **Verbindung:** Von A nach B mit bis zu zwei Umstiegen, über alle Verkehrsmittel. Start und Ziel per Suche, Adresse oder Pin auf der Karte. Abfahrt jetzt oder später.
- **Verlauf:** Gesuchte Strecken bleiben gespeichert, mit dem Stern dauerhaft. Eine Strecke lässt sich als Link teilen (z. B. per WhatsApp). Wer den Link öffnet, bekommt sie direkt angezeigt und gespeichert.
- **Routen vergleichen:** In der Verbindungsansicht oben zwischen allen Vorschlägen wechseln. Die anderen Wege sind grau auf der Karte.
- **Linien:** Alle Linien mit Karte, Haltestellen und Abfahrten. Filter für Citybus, KMB, NLB (Lantau), MTR und Fähren.

## Woher die Daten kommen

- Live: Citybus (`rt.data.gov.hk`), KMB/Long Win (`data.etabus.gov.hk`), New Lantao Bus (`rt.data.gov.hk`), MTR (`rt.data.gov.hk`).
- Linien, Haltestellen, Takt, Fährfahrpläne und Fahrpreise: [hk-bus-crawling](https://github.com/hkbus/hk-bus-crawling). `tools/build_db.py` baut daraus `data/hk.json`. Ein GitHub-Workflow erneuert die Daten jeden Montag.
- Ortssuche: Lands Department Hongkong, Photon und Nominatim (OpenStreetMap). Karten: OpenStreetMap über Leaflet.

## Grenzen

- Nicht enthalten: Minibusse, Discovery-Bay-Busse und -Fähren, Star Ferry, Seilbahn Ngong Ping 360, Light Rail.
- Fahrzeiten zwischen Haltestellen und Fußwege (Luftlinie) sind Schätzungen. Am Hang dauert es zu Fuß länger.
