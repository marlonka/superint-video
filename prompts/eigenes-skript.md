# Video zu einem vorhandenen Skript

Lege den Sprechertext als Datei ab (zum Beispiel `skript.md`) und erstelle das Projekt damit. Der Text wird unverändert nach `script.md` übernommen.

```sh
superint-video new <ordnername> --preset flat-explainer --workflow superint-explainer --topic "<Titel>" --seconds <60> --script skript.md
```

```text
Nutze die Skills superint-video und superint-explainer und produziere das Video in ./<ordnername> nach brief.md.

Übernimm den Wortlaut aus script.md vollständig. Vergleiche den fertigen Sprechertext mit der Vorlage. Halte in research.md für jede prüfbare Behauptung die Quelle und etwaige Einschränkungen fest. Lege mir nötige Korrekturen vor der Aufnahme separat vor. Richte das Bild auf die gewählte Stimme oder bei einem stummen Film auf die Lesezeit aus. Liefere das geprüfte MP4 und den Projektpfad.
<Optional: Die Länge richtet sich nach dem Skript, nicht nach den Sekunden im Briefing.>
<Optional: Stimme: eine KI-Stimme spricht das Skript (braucht einen API-Schlüssel) | ich spreche es selbst ein | ohne Stimme.>
```
