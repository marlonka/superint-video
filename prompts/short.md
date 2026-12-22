# Hochkant-Short (9:16)

Nimm den Block aus [explainer.md](explainer.md) mit `FORMAT: 9:16` und `LÄNGE: 30–45 s` und hänge diese Zeilen an:

```text
## Zusätze für den Short
- Der Hook sitzt in den ersten 2 Sekunden: ein Bild und eine Frage, kein Titel, kein Vorlauf.
- 2–3 Mechanismus-Schritte statt 3–5; das Aha bekommt trotzdem die meiste Zeit.
- Fokus und Text in der mittleren Bildhälfte: oben und unten verdecken die Plattformen Teile des Bildes.
- Halte den Bildschirmtext pro Einblendung bei höchstens vier Wörtern. Prüfe ihn in der dichtesten Szene bei 360 Pixeln Bildbreite und spiele den Übergang vom letzten zum ersten Bild zweimal ab.
- Das Ende sagt die Botschaft und greift das erste Bild auf, sodass der Short gut in Schleife läuft; statt einer langen Endkarte reicht 1 s Nachlauf.
```

Oder direkt:

```sh
superint-video new <ordnername> --preset flat-explainer --workflow superint-explainer --format 9:16 --seconds 35 --topic "<Thema>"
```
