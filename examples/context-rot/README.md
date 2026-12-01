# Context Rot

Deutscher Erklärfilm im Stickwerk-Stil. Eine fiktive Produkteinladung führt durch Kontextfenster, Lost in the Middle, API-Abrechnung, Prompt-Caching, Agent Harness, Kompaktierung und wiederverwendbare Skills.

Die Projektdateien enthalten die fertige Sprecheraufnahme, beide Musikcues und die Effekte. Superint Video 0.15.3 öffnet die Timeline aus diesem Ordner.

```powershell
superint-video studio . --background
superint-video check . --json
superint-video mix .
```

[Deutsche Untertitel](context-rot.de.srt) · [Sprechertext](script.md) · [Schnittplan](beats.md) · [Primärquellen](research.md)

## Bild und Ton

Das WebGL-Stickbild liegt auf einem durchgehenden Clip. Filmtitel, Freigabe und erste Anrede sind Szenenparameter in Studio. Die Kamerafahrten und Einsätze stehen in `scenes/story.js`. Die Materialschichten und Requisiten stehen in `scenes/world.js`.

Die Wortzeiten der fertigen Stimme stehen in `audio/words.json`. Nach einem neuen Sprecherschnitt `python tools/retime.py` ausführen. Das Script aktualisiert Clipdauer, Stichwörter, SRT und Klangereignisse. Musiklängen, Überblendung und Ausklang danach am neuen Ende ausrichten. Effekte mit `superint-video sfx place .` anhand des neuen Schnitts setzen.

Nach den Bildpässen rendert der folgende Befehl eine MP4 mit H.264 und AAC.

```powershell
superint-video render . --output renders/context-rot.mp4 --audio audio/master.wav --codec x264
```
