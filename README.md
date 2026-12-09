# HK Bus – Citybus live

Eine kleine Web-App für Busse in Hongkong, gebaut wie Öffi: Abfahrten in der Nähe, Verbindungssuche und Linien. Sie nutzt die Live-Daten von Citybus (und von KMB bei Gemeinschaftslinien).

## Was die App kann

- **Abfahrten**: Haltestellen in deiner Nähe mit den nächsten Bussen in Minuten. Grün heißt live (GPS des Busses), „planmäßig“ heißt nur Fahrplan. Haltestellen kannst du mit dem Stern merken.
- **Verbindung**: Von A nach B mit Citybus, direkt oder mit einem Umstieg. Die Abfahrtszeit kommt live, Fahrzeit und Fußweg sind Schätzungen.
- **Linien**: Alle Citybus-Linien mit Karte, allen Haltestellen und Live-Zeiten pro Haltestelle.
- Funktioniert ohne Konto und ohne Server. Die Liniendaten liegen offline auf dem Handy.

## Woher die Daten kommen

- Live-Abfahrten: `rt.data.gov.hk` (Citybus) und `data.etabus.gov.hk` (KMB), offene Daten der Hongkonger Regierung.
- Linien, Haltestellen, Takt, Fahrpreise: aufbereitet von [hk-bus-crawling](https://github.com/hkbus/hk-bus-crawling). `tools/build_db.py` baut daraus `data/ctb.json`.
- Ortssuche: Location Search API des Lands Department, sonst OpenStreetMap (Nominatim).
- Karten: OpenStreetMap über Leaflet.

Ein GitHub-Workflow (`.github/workflows/update-data.yml`) erneuert die Liniendaten jeden Montag.

## Grenzen

- Nur Citybus. KMB-only-Linien, Minibusse, MTR und Fähren fehlen in der Verbindungssuche.
- Fußwege werden als Luftlinie geschätzt. In hügeligen Gegenden (z. B. The Peak) dauert es zu Fuß länger.
