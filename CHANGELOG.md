# Versionsverlauf

Was sich in jeder Version von Superint Video geändert hat, die neueste zuerst. Das Format folgt [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Nummern folgen [Semantic Versioning](https://semver.org/lang/de/). Jede Version zum Herunterladen steht unter [Releases](https://github.com/marlonka/superint-video/releases).

## Noch nicht veröffentlicht

## [0.23.0] – 2026-12-29

### Neu

- GPU-gestützte WebCodecs-Render-Pipeline mit Zero-Copy-H.264-Ausgabe, automatischer Hardware-Encoder-Erkennung (NVENC, VideoToolbox, QSV, AMF), gebündelter GOP-Videodekodierung und dauerhaftem Capture-Daemon für deutlich schnellere Exporte und Standbilder.
- Gemeinsame Laufzeitmodule `/runtime/kit.js` und `/runtime/cinema.js` (linearer HDR-WebGL2-Compositor mit automatischem Bypass auf reinen CPU-/Software-WebGL-Systemen).
- Neuer allgemeiner Skizzenbuch-Stil `sketch` (Nachfolger von `urban-sketch`) mit `kit/draw.js` für beliebige Themen, überarbeiteten Standardbausteinen und neuen Vorschaubildern.

### Geändert

- Die Stilbibliothek konzentriert sich auf die 27 stärksten mitgelieferten Stile; 34 überzählige Presets wurden entfernt. Alle verbliebenen Stile sind in `STYLE.md`, `preset.json`, `styles.md` und Handbuch themenoffen formuliert.
- Beim Laden bestehender Einstellungen wird ein früherer Standardstil `urban-sketch` automatisch auf `sketch` umgestellt, und entfernte mitgelieferte Standardstile werden zurückgesetzt, ohne eigene Benutzerstile anzutasten.

### Behoben

- Während des Renderns und nach Abschluss zeigt Studio die Live-Vorschau wieder groß im Hauptbereich ohne gestauchte Darstellung.
- Filmstreifen-Vorschaubilder werden unter Windows atomar geschrieben, sodass kaputte Thumbnail-Symbole und Dateisperren (`STATUS_DELETE_PENDING`) beim Rendern nicht mehr auftreten.
- Die WebCodecs-Rendervorschau zeigt laufend echte Live-Bilder statt eines hängenden Ladekreises.

## [0.22.3] – 2026-12-27

### Neu

- Der Stil Kartenwerk zeigt Orte und Routen auf einer gezeichneten Karte. Drei Vorschaubilder zeigen Portugal, Lissabon und die Strecke nach Madrid.

### Geändert

- Studio nutzt Vite 8.4.6 und Rolldown 1.6.0. Der Build verwendet Rust 1.101.0 und aktualisierte Bibliotheken für Bilder, WebAssembly und Clip-IDs.

## [0.22.2] – 2026-12-22

### Geändert

- Wenn ein Update verfügbar ist, leuchtet die Update-Schaltfläche einmal sanft auf. Ein dezenter Lichtschein bleibt bis zum Start des Updates oder bis du die Version überspringst. Bei reduzierter Bewegung bleibt der Hinweis statisch.
- Neue Stile nutzen standardmäßig Gemini 4 Neon. Für Wort-Zeitpunkte und Diktat nutzt die App Gemini Transcribe 1 über AI Studio oder Google Cloud in `eu` und `us`. Unter „KI-Modelle“ kannst du die Empfehlungen vor dem Speichern prüfen. Gespeicherte Modellwünsche bleiben erhalten.
- Die Prompts und alle sieben Skills berücksichtigen bereits geprüfte Schritte, vorgegebene Skripte und gezielte Korrekturen besser.
- Studio verwendet jetzt durchgehend die aktuelle Svelte-5-Syntax. Die automatische Prüfung lässt keine Svelte-Warnungen mehr zu.

### Behoben

- Die Windows-Taskleiste und der Browser verwenden dasselbe S wie die App. Bei schmalen Fenstern und langen Namen bleiben die Bedienelemente erreichbar.
- Eigene Stile bleiben auch bei Namensgleichheit sichtbar. Beim Anlegen, Importieren und Kopieren werden belegte Ordner nicht überschrieben.
- Beim Rendern wird die inaktive Vorschau vollständig aus der Seite entfernt.

## [0.22.1] – 2026-12-22

### Geändert

- Neue Filme nutzen mit einem Gemini-API-Schlüssel standardmäßig Lyria 4 für Musik in 48 kHz Stereo. Eine Anfrage kostet 0,10 US-Dollar. Eigene Modellvorgaben bleiben erhalten. Ohne Gemini-Schlüssel nutzen Google Cloud und OpenRouter weiterhin Lyria 3 Pro.
- Studio-Build und Typprüfung verwenden TypeScript 7.1, Svelte 5.63 und Vite 8.4.5. Rust-Bibliotheken und Node.js für den Build wurden ebenfalls aktualisiert.

### Behoben

- Studio aktualisiert den Renderfortschritt unabhängig von Dateiscans und zeigt nach einer neuen Verbindung sofort den aktuellen Stand. Beim Abschluss des Exports zeigt Studio, welche Arbeit noch läuft.
- `studio` verwendet das bereits sichtbare Fenster eines Projekts. Gleichzeitige Aufrufe warten auf denselben Studio-Start.

## [0.22.0] – 2026-12-12

### Verbessert

- Neue Projekte übernehmen die überarbeiteten Zeichenfunktionen und Materialien aller 60 Stile. Kreide reagiert auf die Strichrichtung, Ölfarbe zeigt Pinselrillen und die Fenster im Pixeldorf werden bei Dämmerung zu unterschiedlichen Zeiten hell.
- Kamerafahrten können mehrere Punkte ohne Zwischenstopp passieren. Die 3D-Stile filtern Holzmaserung, Metallspuren und Papierfasern abhängig von der Entfernung.
- Alle sieben Skills enthalten neue Hinweise zur Bild- und Tonprüfung. Aktualisiere die Skills in der Einrichtung für deinen Coding-Agenten. Bestehende Filmprojekte behalten ihre lokalen Stil-Dateien.

## [0.21.1] – 2026-12-11

### Neu

- Der Update-Knopf zeigt die neue Version auch in schmalen Fenstern. Unter Windows siehst du die geladenen Megabyte, den Prozentsatz und anschließend die Prüfung, Installation und den Neustart. Die Bestätigung nennt die laufende Version.
- Die Einrichtung empfiehlt Modelle für Claude Code, ChatGPT Codex, Google Antigravity und GitHub Copilot. Unterstützt die Sitzung Audio, prüft der Agent Takes, selbst erzeugte Effekte und Mischungen direkt.
- `listen --local` erstellt mit FFmpeg einen Stereo-Ausschnitt samt Lautheit und True Peak ohne Upload oder API-Schlüssel. `doctor --json` nennt die Voraussetzungen für lokale Ausschnitte und die optionale Prüfung über Earshot.
- Über „Anderer Coding-Agent“ lässt sich ein ZIP mit allen sieben Skills speichern. Nach dem Download kannst du einen Installationsauftrag für deinen Agenten kopieren.
- Elf Stile bilden die erste Auswahl. Die Suche erreicht auch alle weiteren Stile. Die Vorschaubilder wechselst du selbst. Die Startbilder für Launch-Filme und Schweizer Typografie wurden überarbeitet.
- Die Skills laden Befehlslisten und Spezialfälle bei Bedarf. Der Auftrag für einen neuen Film enthält nun die Prüfung der gerenderten Szenen und den Projektpfad.

### Geändert

- Die Kurzanleitung führt mit einem Beispiel zum ersten Film. Die Studio-Bilder zeigen nur das dafür erstellte Beispielprojekt.

### Behoben

- Die Abfrage der optionalen Earshot-Klangbibliothek blockiert den Start nicht mehr. Die Stilübersicht lädt nur die Angaben zum Stil und die Dateinamen.
- Die Launch-Vorlage zeigte über weite Strecken einen leeren Hintergrund und am Ende einen Platzhalternamen. Die Eröffnung bleibt sichtbar, bis ein eigener Produktname übernimmt.
- Beim geplanten Neustart bleibt der Fortschritt sichtbar. Nach einem Fehler kannst du die Installation erneut versuchen. Der Entwurf für einen neuen Film bleibt beim Neuladen im selben Fenster erhalten.
- App, Studio und Kommandozeile können kein zweites Update parallel starten. Läuft nach dem Download ein Render oder ein Agentenbefehl, bleibt die App geöffnet. Hat sich das angebotene Release geändert, siehst du die neue Version vor der Installation.

## [0.20.0] – 2026-12-10

### Neu

- Vollbild in Studio: Der Knopf rechts in der Abspielleiste oder die Taste `F` zeigt den Film allein auf dem ganzen Bildschirm. Abspielen, Zeit und eine Suchleiste liegen über dem unteren Bildrand und blenden sich mit dem Mauszeiger aus, solange der Film läuft. Ein Klick ins Bild hält an und spielt weiter, `Esc` oder `F` führt zurück. Bisher ließ sich nur der fertig gerenderte Film bildschirmfüllend ansehen, die Vorschau nicht.

### Geändert

- Steht der Abspielkopf am Ende des Films, startet „Abspielen“ ihn wieder von vorn. Bisher tat der Knopf dort nichts.

### Behoben

- Nach einem Sprung in der Vorschau (`Pos1`, `Ende`, schnelle Pfeiltasten, ein Sprung während der Wiedergabe) zuckte der Abspielkopf für einen Augenblick an die alte Stelle zurück. Er geht jetzt geradewegs an die neue.
- Wer gleich nach einem Sprung „Abspielen“ drückte oder einen Clip anfasste, bevor das neue Bild da war, landete wieder an der alten Stelle. Der Sprung bleibt jetzt erhalten, und der Film spielt von der neuen Stelle.

## [0.19.0] – 2026-12-10

### Neu

- Neuer Befehl `capture`: Der Agent nimmt ein Bild oder einen Clip eines Programms auf, das auf deinem Rechner offen ist, und baut dessen Oberfläche danach nach, statt sie aus dem Gedächtnis zu zeichnen. Das geht mit jedem Programm, gleich womit es gebaut ist, auch hinter einem anderen Fenster; ein minimiertes Fenster wird für die Aufnahme kurz gezeigt und danach wieder minimiert. `capture list` nennt die offenen Fenster, `capture window <programm>` nimmt eines auf (mit `--seconds` als Clip samt Kontaktbogen, mit `--on-screen` samt Menü, Tooltip oder Dialog darüber), `capture screen` einen ganzen Bildschirm. Mit `--project` landen die Aufnahmen in `process/live/` des Films. Aufnahmen sind aus, bis du sie erlaubst: in der App unter Einrichtung → „Programme aufnehmen“. Nur du gibst diese Erlaubnis, und nur dort; die Kommandozeile kann sie nur zurücknehmen. Der Befehl braucht außerdem Windows und ein aktuelles FFmpeg; `doctor` zeigt unter `capture`, ob alles da ist. Die Skills beschreiben den Durchgang in `references/live-interface.md`.
- GitHub Copilot ist als vierter Coding-Agent dabei, neben Claude Code, ChatGPT Codex und Google Antigravity. Die Einrichtung erkennt die GitHub-Copilot-App und die Copilot CLI, und „Skills hinzufügen“ legt die Superint-Skills nach `%USERPROFILE%\.copilot\skills`, wo App, CLI und VS Code sie lesen. Die Zeile zu Chrome DevTools MCP zeigt auch für GitHub Copilot, ob der Server eingerichtet ist, und „Auftrag kopieren“ nennt den Befehl dafür.

### Geändert

- Alle Abhängigkeiten sind auf ihrem neuesten Stand, die Rust-Bibliotheken ebenso wie die Werkzeuge von Studio (darunter `walkdir` 3.1 und Vite 8.4.2). Gebaut wird mit Node.js 26.15.0 LTS, npm 12.2.3 und Rust 1.100.1. TypeScript bleibt bei 6.0.3, weil die Typprüfung von Studio TypeScript 7 noch nicht unterstützt.

### Behoben

- In der Einrichtung brach der Knopf „Google Antigravity holen“ auf zwei Zeilen um und war dadurch höher als die anderen. Die Knöpfe der Spalte sind jetzt alle gleich hoch.

### Sicherheit

- Eine präparierte JSON-Datei oder eine präparierte Anfrage an die App kann das Programm nicht mehr zum Absturz bringen. Die Bibliothek `serde_json` schließt in Version 1.0.157 drei gemeldete Schwachstellen (RUSTSEC-2026-0649, -0650 und -0659).

## [0.18.0] – 2026-12-09

### Neu

- Nennst du eine Website, eine App oder ein Werkzeug und willst einen Film, der sie erklärt, öffnet der Agent sie von sich aus im Browser, mit dem Chrome DevTools MCP, wenn er eingerichtet ist. Er geht zuerst den Weg, den ein Neuling klickt, und nimmt Lektionen, Beschriftungen und das Beispiel von dort; vor den Stilbildern misst er jeden Zustand aus, den der Film zeigt. Fragen stellt er nur zu dem, was deine Freigabe braucht: anmelden, etwas abschicken, hochladen, Bedingungen annehmen.
- Ein Messskript liegt den Skills bei (`references/measure-interface.js`): Es liefert für alles, was auf der Seite zu sehen ist, Lage, Größe, Schrift, Farben, Radien, Rahmen und Schatten als eine Tabelle, auch für Menüs und Dialoge einzeln.
- Der Durchgang in `references/live-interface.md` beschreibt jetzt auch, wie der Agent Verhalten aufzeichnet (wie lange eine Antwort braucht, wohin die Ansicht rollt), was ein Kopieren-Knopf wirklich mitnimmt, und dass er nichts drückt, was etwas veröffentlicht.
- Stil `lernwerk`: Bildausschnitte liegen mit ihren Kanten auf Linien der Seite und behalten sie beim langsamen Heranfahren (`framed`, `stations` im Kit). `example/tools/pauses.py` setzt Pausen in die Stimme, wo eine Seite lädt, eine Antwort gelesen wird oder die Kamera die Lektion wechselt.

### Geändert

- Stil `lernwerk`: Eine nachgebaute Seite steht in den Pixeln der Software und wird als Ganzes vergrößert, sodass jedes gemessene Maß unverändert gilt. Kleingedrucktes wird auf der Seite umrandet und daneben in Lesegröße zitiert.
- `example/tools/cues.py` im Stil `lernwerk` findet Stichwörter mit Umlauten und anderen Buchstaben und kann auch das Ende eines Wortes als Zeitpunkt liefern.

### Behoben

- `music` hielt ein gewöhnliches englisches Wort im Musikprompt für ein Themenwort, wenn es Teil eines zusammengesetzten Begriffs der Stimme war (etwa „enter“ bei „Enter-Taste“). Ein Begriff aus mehreren Wörtern zählt jetzt nur als Ganzes.

## [0.17.0] – 2026-12-09

### Neu

Neu sind 54 Stile, geordnet nach denselben Familien wie die [Stilliste des Skills](skills/superint-video/references/styles.md).

**Klassenzimmer und Notizbuch**

- Neuer Stil `whiteboard`: Erklärfilme als Unterricht am Whiteboard. Boardmarker schreiben und zeichnen Strich für Strich in einer Druckschrift (Shantell Sans), schwarz, Blau für das Gegebene, Rot für das Wichtige; Haftnotizen und Magnete kommen an die Tafel, eine Aufgabe hängt auf Papier unter zwei Magneten, der Rechenweg läuft Zeile für Zeile nach unten, ein Schritt in der falschen Einheit wird mit dem Wischer weggewischt und neu geschrieben, und die Kamera fährt an einer einzigen langen Tafel von Gedanke zu Gedanke. Was sich bewegt (Regen, Rauch, ein Boot, ein Auto, eine Fußgängerin mit Schirm), wird in Stop-Motion weggewischt und neu gezeichnet. Dazu Bausteine für Titel, Merksatz, Zahl, Ablauf, Diagramm, Ort, Aufgabe und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `chalkboard`: Erklärfilme als Unterrichtsstunde an der grünschwarzen Schultafel. Kreide schreibt Strich für Strich in einer eigenen Druckschrift und bricht körnig auf, wo die Hand leicht wird; Gelb für das Wichtige, Rosa für Fehler, Blau für Skizzen. Die Tafel trägt den Schleier früherer Stunden, eine falsche Behauptung wird durchgestrichen, mit dem Tafelwischer zu einem grauen Schmierfleck verrieben und die richtige Antwort darüber geschrieben, eine Eisläuferin gleitet über einen zugefrorenen See, achtmal in der Sekunde neu gezeichnet mit Geisterspuren, ein Zahlenstrahl zählt in Bögen, ein Diagramm wird mit dem Lineal gezogen, und am Ende putzt der nasse Schwamm die Tafel und hinterlässt einen dunklen Streifen, der trocknet. Dazu Bausteine für Titel, Merksatz, Zahl, Ablauf, Diagramm, Ort, Korrektur und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `sketchnote`: Erklärfilme als visuelle Notizen in einem Notizbuch mit Punktraster. Ein schwarzer Fineliner mit Druck und leichtem Zittern in der Linie schreibt Überschriften in Großbuchstaben und Notizen in Druckschrift (eigene Buchstaben, keine Schriftart) und zeichnet kleine Bilder in wenigen Strichen; ein Ringelblumengelb und ein Petrol gehen als Marker in streifigen Bahnen darüber, lassen am Rand Weiß stehen und werden dunkler, wo sie sich kreuzen, ein grauer Marker setzt die Schatten. Kästen, Banner, Sprechblasen, Wolken und Ringe, Pfeile und gepunktete Spuren, Bohnenmännchen, die zeigen und jubeln. Dazu Bausteine für Titel, Merksatz, Zahl (Prozente als 100 Kreise), Ablauf entlang eines Wegs, Balkendiagramm mit Sprechblase, einen Ort als kleine Karte, die Signatur „Seite“ (eine Seite füllt sich Notiz für Notiz, dann fährt die Kamera zurück aufs ganze Plakat) und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `tablet-sketch`: Erklärfilme, die auf einem Zeichentablett Ebene für Ebene entstehen, auf cremefarbener Leinwand: eine hellblaue Bleistiftskizze, warme Tusche aus einem druckempfindlichen Pinsel, flache Farbflächen, die eine nach der anderen knapp neben die Linie fallen, weiche Schatten und weiße Lichter; Beschriftungen in einer runden Handschrift (Mali) mit Textmarker hinter dem wichtigsten Wort. Ein schlanker Stift zeichnet alles (nie eine Hand), die Leinwand dreht sich leicht unter ihm, und am Ende wird jede Seite ausgewählt und weggezogen. Dazu Bausteine für Titel, Merksatz, Zahl im Glas, Ablauf mit Zoom auf jede Stufe, Liniendiagramm, Ort (eine Küchenecke), die Signatur „Ebenen“, in der das Bild in seine fünf Ebenen auseinanderfährt, und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `stick-figure`: Erklärfilme, die Strichmännchen vorspielen, in einer gleichmäßigen Federlinie auf warmem Cremepapier. Die Figuren haben ein Skelett mit inverser Kinematik: Sie stehen mit dem Gewicht auf einem Bein, gehen, ohne dass die Füße rutschen, der Kopf folgt dem Körper einen Moment später, sie atmen, blinzeln und schauen dorthin, wo sie hinzeigen. Ein Kobaltblau markiert die Hauptfigur, die Zahl oder das Wort, auf das es ankommt, und schreibt die Notizen von Hand (Caveat); Überschriften in Jost. Dazu Bausteine für Titel (ein Schild, das zwei hochhalten, schon im ersten Bild fertig), Merksatz mit zeigender Figur, Zahl (über den Kopf gestemmt), Treppe der Schritte, eine Menge, die zum Diagramm wird, einen Ort (Straße oder Hof) mit Parallaxe, die Signatur „Ringe“ (eine Nachricht macht in Gruppen die Runde und springt über eine Verbindung in den nächsten Ring) und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `one-line`: Erklärfilme aus einer einzigen Linie, die innerhalb eines Bausteins nie abgesetzt wird. Eine feine blauschwarze Federlinie auf warmweißem Papier zeichnet erfundene Gesichter im Profil, Alltagsdinge, Häuser und ganze Landschaften und schreibt in derselben Bewegung die Wörter, in einer eigens dafür gezeichneten verbundenen Schreibschrift; ein Stift mit weichem Schatten führt die Linie. Zeichnungen verwandeln sich Punkt für Punkt ineinander (beide auf gleich lange Abschnitte gebracht, jeder Punkt wandert zu seinem Gegenstück), eine flache Terrakotta-Form liegt hinter dem, worauf es ankommt; Kleingedrucktes in Geist. Dazu Bausteine für Titel (Gesicht und Titel schon im ersten Bild fertig, dann Schwung und abhebender Stift), Zitat mit Sprecher, Zahl auf demselben Boden wie ein kleines Bild, Schritte als Stationen an einem Faden, ein Balkendiagramm aus einer Linie, einen Ort (Straße, Hof im Hügelland oder Küste) mit langsamer Drift, die Signatur „Verwandlung“ (Gesicht, Glühbirne, Haus) und Outro, jeweils für 16:9, 9:16 und 1:1; Abgang, indem die Linie wie ein Faden aus dem Bild gezogen wird.

**Pinsel und Stift**

- Neuer Stil `watercolor`: Erklärfilme, die sich vor den Augen des Zuschauers mit Wasserfarben malen. Lasuren werden nass auf raues Aquarellpapier gelegt, laufen ineinander und trocknen mit hartem, etwas dunklerem Rand, schwere Pigmente setzen sich in die Körnung des Papiers, Wolken werden mit dem Tuch herausgenommen, und das Licht ist das Weiß des Papiers. Ein Spaziergang durch gemalte Landschaften mit Bergketten, Seen, Wiesen, Bäumen und einem Weg, auf dem jemand geht; die Worte schreibt der Pinsel. Dazu Bausteine für Titel, Kernaussage auf einer nass in nass gelaufenen Farbfläche, eine Zahl in granulierendem Ultramarin, Ablauf als Spaziergang, Balken, einen Ort als Panorama, an dem der Blick entlangwandert, eine Blume, Blütenblatt für Blütenblatt gemalt wie in einem Feldbuch, und Outro bei Sonnenuntergang, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `ink-wash`: Erklärfilme als Tuschmalerei auf rohem Xuan-Papier. Alles ist eine Tusche, Strich für Strich gesetzt: nasse Striche laufen ein wenig in die Fasern aus, ein trockener Pinsel bricht in Streifen auf, ferne Ketten sind blasse Lavierungen, die im Papier vergehen, nahe Felsen kräftige, gebrochene Striche mit Axtschlag-Schatten, und Nebel ist blankes Papier, das über die Berge zieht. Die einzige Farbe ist das Zinnoberrot des Siegels, einer Sonne oder eines markierten Worts. Jede Szene malt sich selbst, danach werden die Worte hineingeschrieben, beim Abgang sinkt alles ins Papier zurück. Ein Flusstal mit Pavillon auf der Klippe, Granitnadeln in einem Wolkenmeer mit Kranichen, eine Zahl in einem Kreis aus einem Pinselzug, ein Weg zum Gipfel in vier Stationen, Bambus als Balkendiagramm, ein Seeufer mit Weiden, nasse Tuscheflecken, in denen der Pinsel eine Landschaft findet, und eine zinnoberrote Sonne, die hinter den Bergen versinkt, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `impasto`: dicke Ölfarbe mit Körper, die auf getönter Leinwand entsteht, während man zusieht, gerechnet von einem eigenen WebGL2-Renderer. Jeder Strich hat Höhe: Pinsel mit Borstenrillen und Graten, Spachtel mit glatter, glänzender Fläche und Kante, Tupfer, Rigger und Farbe direkt aus der Tube; eine tief stehende Lampe oben links lässt jeden Grat glänzen und einen kurzen Schatten werfen. Gemalt wird wie alla prima: große Pinsel legen die Massen an, kleinere kommen nur für Kanten und Formwendungen zurück, die Lichter kommen zuletzt und am dicksten, nasse Farbe wird in den nächsten Strich gezogen. Ein Hafen im Abendlicht als Titel, ein Merksatz über Spachtelzügen, eine Zahl, die gemalt, abgespachtelt und übermalt wird (die früheren Ziffern bleiben als Relief), Schritte als kleine Gemälde in Goldrahmen an einer Galeriewand, ein Diagramm aus Tubenfarbe auf der Palette, ein Ort als Sommerlandschaft mit Dorf am Hang, als Signatur „Alla prima“ (ein Stillleben in sechs Stufen von der Vorzeichnung bis zu den Lichtern, dann wandert ein Streiflicht darüber) und ein Outro an der Küste bei Mondlicht, signiert in Rot. Titel in pastoser Farbe gemalt, Schrift Young Serif. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `pointillism`: eine Nacht aus Lichtpunkten, gerechnet von einem eigenen WebGL2-Lichtpuffer. Jede Form ist eine Menge runder Punkte in reinen Farben (Rosa, Ultramarin, Gold, Türkis, Violett und mehr), gemischt wird erst im Auge; helle Punkte blühen auf wie Glühwürmchen, die dunklen bleiben scharf, und was nah vor der Linse ist, zerfließt zu weichen Unschärfescheiben. Die Punkte fliegen herbei und setzen sich zu Bildern und Wörtern zusammen, atmen und flimmern und stieben zum Schluss davon. Ein See unter tiefem Mond als Titel, ein Merksatz, der aus einem Papierlampion strömt, eine Zahl mit Lichtzifferblatt, Schritte als Laternen auf einem Lichtpfad, ein Diagramm aus zweifarbigen Punktsäulen, ein Ort als Hafen bei Nacht mit kreisendem Leuchtfeuer, als Signatur „Gemischt wird im Auge“ (die Kamera fährt aus nächster Nähe zweier reiner Farben zurück, bis das Auge sie mischt und ein Abendmeer erscheint) und ein Outro über einer Wiese voller Glühwürmchen. Schrift Jost, in Punkten gesetzt. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `urban-sketch`: Erklärfilme als Seiten eines Skizzenbuchs, vor Ort gezeichnet. Bleistifthilfslinien zu den Fluchtpunkten, darüber eine schnelle Füllerlinie, Straßen, Plätze und Häfen in echter Perspektive mit Menschen in wenigen Strichen, zuletzt lockere Aquarelllasuren, die neben den Linien sitzen, in den Schatten körnen und vor dem Seitenrand enden; Notizen von Hand, ein Wort mit dem Pinsel unterstrichen, zum Schluss wird umgeblättert. Dazu Bausteine für Titel (eine Straßenecke über eine Doppelseite), Kernaussage neben einer Türstudie, Zahl über den Dächern der Stadt, Ablauf als Spaziergang auf einer Skizzenkarte, Höhen als Häuserzeile, einen Hafen als Ort, die Signatur „Vor Ort“ und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `colored-pencil`: Erklärfilme als Tafeln eines Naturkundebuchs in Buntstift. Schraffuren in mehreren Lagen auf Papier mit Körnung, leicht gesetzt glitzern sie auf dem Korn, fest gedrückt decken sie satt, und sie folgen jeder Form; der Boden ist aufgeschnitten und zeigt Wurzeln, Gänge, Steine und Tiere, Pflanzen sind artgetreu gezeichnet, lateinische Namen stehen an feinen Führungslinien in sorgfältiger Handschrift. Dazu Bausteine für Titel (eine Wiese über aufgeschnittenem Boden), Kernaussage neben einer Lindenblattstudie mit Marienkäfer, Zahl neben einer Sonnenblume, deren Kerne sich zu Spiralen fügen, Ablauf als Keimungstafel, Wurzeltiefen als Diagramm, einen Ort als Landschaftsvignette, die Signatur „Bodenschnitt“ und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `crayon`: Wachsmalkreide auf Zeichenpapier wie in einem von Hand gemalten Bilderbuch, auf einem eigenen WebGL2-Papier (das Wachs bleibt an der Körnung hängen, wo die Hand leicht aufgedrückt hat, schimmert das Papier durch; Filmkorn; am Ende wird die Seite umgeblättert). Jede Form ist mit dunkler Kreide umrandet und mit Strichen hin und her ausgemalt, große Flächen in armlangen Strichen mit versetzten Enden, und was vorn steht, wird ausgespart statt übermalt. Titel und Zahlen sind Ballonbuchstaben mit offenen Innenräumen, Buchstabe für Buchstabe in den Farben der Kreideschachtel ausgemalt; kleinere Wörter werden mit Kreide umrandet und ausgemalt. Was sich bewegt, ist aus Papier ausgeschnitten, mit weißem Rand und weichem Schatten (ein Igel, ein Segelboot). Eine sonnige Bilderbuchseite als Titel, ein Merksatz zur Schlafenszeit, über den eine nachtblaue Wasserfarbe gestrichen wird, während das Wachs Mond, Sterne und Worte freihält, eine Zahl in riesigen Ballonziffern mit einem Apfelbaum, der mitzählt, Schritte als Trittsteine auf einem Weg, den der Igel entlangläuft, ein Diagramm aus Wachsmalstiften auf dem Tisch, ein Ort als Atlasseite mit Bergsee, als Signatur der Tiefenmodus „Flug“ (Kreidelandschaften wie die Kulissen eines Spielzeugtheaters, durch die die Kamera fliegt, mit Wegweisern für die Etappen) und ein Outro mit Regenbogen. Schrift Nunito aus der Bibliothek. Alle Bausteine für 16:9, 9:16 und 1:1.

**Schablonen, Holzstöcke und Platten**

- Neuer Stil `risograph`: Erklärfilme, die aussehen wie aus dem Risodrucker. Zwei oder drei lasierende Farben auf warmem Naturpapier, Rasterpunkte und körnige Verläufe, Farben, die übereinander neue Töne ergeben, und Druckplatten, die ein paar Pixel verrutschen; auch die Schrift wird als Farbe gedruckt, große Zeilen doppelt. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf, Balken, die Überschneidung zweier Dinge, einen Ort mit Hafenstadt und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `silkscreen-poster`: Erklärfilme im Look eines Reiseplakats aus dem Siebdruck. Bis zu sechs deckende Farben werden nacheinander gedruckt, jede mit ihrem eigenen Rakelzug, und sitzen ein Haar versetzt; Berge, Seen und Dörfer haben eine Licht- und eine Schattenseite, der Himmel steht in Streifen, die Schrift sitzt groß im Himmel und im gedruckten Band am Fuß. Zum Schluss wischt eine letzte Lage Papierweiß das Bild weg. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf als Route, Balken, einen Ort am Bergsee, dieselbe Straße von Tag zu Nacht umgefärbt und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `halftone-dossier`: Erklärfilme als Akte, gedruckt wie in der Zeitung. Jedes Foto besteht aus Rasterpunkten, Schwarz, Rot und Ocker stehen in eigenen Rasterwinkeln und sitzen ein Haar versetzt; Mappen, Zeitungsausschnitte und Karteikarten werden auf den Schreibtisch gelegt, Notizen tippen sich Zeichen für Zeichen, Stempel schlagen auf, und ein roter Faden verbindet die Fotos an der Pinnwand. Eine Lupe zeigt die Punkte des Drucks und findet im Foto das entscheidende Detail. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf, Balken, einen Ort bei Nacht und Outro, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `ukiyoe`: Erklärfilme als Farbholzschnitt auf Washi. Eine Linienplatte legt die schwarzen Konturen, dann druckt Platte für Platte je eine lasierende Farbe, die sich beim Übereinanderdrucken mischt (Blau über Gelb wird Grün); Himmel und Berge sind verlaufend abgewischt (Bokashi), Holzmaserung und Baren zeigen sich in jeder Fläche, und jede Platte sitzt eine Spur außer Passer. Jede Szene druckt sich selbst: Die Linien stehen vom ersten Bild an, die Farben kommen nacheinander unter dem Baren hoch. Eine Bucht bei Sonnenaufgang, ein Fluss unter Kirschblüten, Fischerboote, die bei Mondschein ihre Laternen anzünden, während eine Zahl hochzählt, und ein Hafenstädtchen in der Dämmerung. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf als vier kleine Drucke auf einem Bogen (Faltfächer, Rundfächer, Quadrat, Hochformat), Festbanner als Balken, Ort und Outro sowie Andrucke, bei denen vier Platten einzeln abgezogen werden und zusammen das Bild ergeben, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `woodcut`: ein Holzschnitt, der vor den Augen aus der schwarz eingefärbten Platte geschnitten wird, gerechnet von einem eigenen WebGL2-Druckwerk. Geißfuß und Hohleisen schneiden das Licht heraus, die Schnitte folgen der Form und werden zum Licht hin breiter, ausgeräumte Flächen behalten ein paar Grate am Rand; im Schwarz zeigen sich Maserung, Äste, Walzenspuren und hungrige Stellen, das Büttenpapier hat Rippen und Zahn, und zwei Farbplatten (Zinnoberrot und Ocker) drucken jeweils knapp daneben. Ein Fährmann am Abendfluss als Titel, ein Merksatz in stehenden Lettern mit Bildmedaillon, eine Zahl im Strahlenkranz, Schritte als Medaillons mit roten Ziffern, ein Diagramm aus stehenden Holzsäulen, ein Ort als Dorfbild mit Spruchband, als Signatur „Der Abzug“ (die Worte werden spiegelverkehrt in die Platte geschnitten, eingewalzt, mit dem Baren abgerieben, das Blatt wird umgedreht, zuletzt druckt die rote Platte das markierte Wort) und ein Outro mit Nachtmedaillon. Schrift Vollkorn, in die Platte geschnitten. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `engraving`: ein Kupferstich wie eine Tafel aus einem alten naturkundlichen Buch, gedruckt von einem eigenen WebGL2-Druckdurchgang. Jede Linie ist Geometrie: Sie setzt haarfein an, schwillt an, wo der Grabstichel tiefer ging, und läuft spitz aus; Linien folgen der Form, eine zweite Lage kreuzt sie im Halbschatten, eine dritte im tiefsten Dunkel, und wo die Form weich wird, zerfallen sie in Punkte. Warmes Schwarz auf cremefarbenem Büttenpapier mit vertiefter Plattenkante, Plattenton und Stockflecken, dünne Lasuren von Hand, das markierte Wort in rotbrauner zweiter Farbe. Die Platte wird vor den Augen gestochen, Linie für Linie in sinnvoller Reihenfolge, dann koloriert, und zum Schluss legt sich ein Seidenpapier darüber. Ein Perlboot im Schnitt als Titel (Kammer für Kammer in der Reihenfolge seines Wachstums gestochen), ein Merksatz neben einer Schwungfeder, eine Zahl in einer Guilloche-Rosette, Schritte als nummerierte Medaillons, ein Diagramm aus gestochenen Steinsäulen, ein Ort als Landschaftstafel mit Bergsee, als Signatur „Unter der Lupe“ (ein Leseglas in Messingfassung wandert über einen gestochenen Pilz und zeigt Taille, Kreuzlage und Punktierung dreifach vergrößert und gestochen scharf) und ein Outro im Lorbeerkranz mit Band. Schrift Superint Engraver (Playfair Display, umbenannt, wie die Lizenz es für eine veränderte Schrift verlangt). Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `scratchboard`: ein Schabkarton, Weiß aus Schwarz geschabt, auf einem eigenen WebGL2-Karton (matte Tusche, kreidiger Grund, jede Ritzung als Rille mit Schatten- und Lichtkante, lose Krümel, Filmkorn; am Ende wird die Tusche wieder darübergestrichen). Jeder Strich ist Geometrie, schwillt an und läuft spitz aus, folgt der Form und ist dort am breitesten, wo das Licht am stärksten ist; nahe Dinge stehen als schwarze Silhouetten mit Lichtsaum davor. Eine Bernsteintinte für Augen, die Sonne und das markierte Wort. Die Kamera schneidet nie: Jeder Baustein ist eine Fahrt mit Parallaxe durch die nächtliche Landschaft, und das Bild wird kurz vor der Kamera freigeschabt. Ein Uhu vor dem Vollmond als Titel, ein Merksatz über dem Moor mit Gänsen vor dem Mond, eine Zahl im Strahlenkranz des aufgehenden Mondes, Schritte als Trittsteine im Bach, ein Diagramm aus Nadelbäumen, ein Ort als Panorama mit Gipfeln und Bergsee, als Signatur „Eine Einstellung“ (Wald mit Uhu, See mit Gänsen und Grat mit einzelner Kiefer in einer Fahrt ohne Schnitt) und ein Outro mit der Sonne am Meeresrand. Schrift Gloock und Jost. Alle Bausteine für 16:9, 9:16 und 1:1.

**Moderne und Pop**

- Neuer Stil `swiss-motion`: Erklärfilme als Plakate im Internationalen Typografischen Stil, die sich selbst setzen. Ein Raster erscheint als blaue Hilfslinien, Zeilen einer engen Grotesk steigen im Takt aus ihrer Grundlinie, schwarze und rote Flächen wischen über das Papier, Zahlen drehen sich wie ein Zählwerk, und die Hilfslinien verschwinden, bevor das Plakat fertig ist. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf als Fahrplan, Balken, einen Stadtplatz mit Tram und Outro sowie ein Raster, das nacheinander drei Plakate trägt, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `bauhaus-shapes`: Erklärfilme wie aus dem Baukasten. Kreise, Quadrate und Dreiecke in Blau, Rot und Gelb, schwarze Balken und Halbkreise, flach auf cremefarbenen Karton gedruckt, fallen, rollen und schwenken um ihre Ecken und rasten im Takt ein; Zahnräder greifen ineinander, während eine Zahl hochzählt, eine Figur aus Grundformen steigt eine Treppe hinauf, und auf einer Baustelle setzt ein Kran das letzte Geschoss auf ein Haus. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf, Säulen aus Einheitsquadraten, die Baustelle und Outro sowie ein Bauspiel, in dem sieben Teile nacheinander Mensch, Haus und Schiff werden, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `kino-montage`: eine Fotomontage auf Plakatpapier, abgefilmt auf dem Tricktisch und geschnitten wie ein Montagefilm. Ausgeschnittene Fotografien von Arbeitern mit dem Vorschlaghammer (im Code als hart beleuchtetes Relief gerechnet, mit Papierrand und Schatten) stehen vor einer roten Scheibe, schwarzen Balken und roten Strahlen auf der Diagonale; in schräg ins Blatt geschnittenen Fenstern laufen Zahnräder, die Treibräder einer Lokomotive, ein Kran vor ziehenden Wolken, rauchende Schlote und das ganze Hüttenwerk. Zwei Druckfarben, Schwarz und ein Rot, auf vergilbtem Papier; alles knallt im Takt herein, die Einstellungen schneiden im Takt, und ein eigener WebGL2-Abzug bringt Korn, Bildstandsschwankung, Flackern, Lichthöfe, Staub und Kratzer. Titel mit dem Arbeiter vor der roten Scheibe, ein Merksatz neben einer Kolonne hämmernder Arbeiter, eine Zahl als Zählwerk neben einem Bullauge auf die Treibräder, Schritte als Treppe aufspringender Blenden, ein Diagramm aus Stahlträgern mit roter Sonne, ein Ort als Werk über den Hof, als Signatur „Montage“ (zwei Einstellungen auf einer Diagonale schneiden im Takt, ein Wort pro Schnitt) und ein Outro auf Rot. Schrift Anton. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `pop-art`: Erklärfilme wie ein Comic-Panel in Galeriegröße. Flaches Gelb, Rot und Blau in dicken schwarzen Linien, Tönungen als große Ben-Day-Punkte, Explosionen, Sprechblasen, Textkästen und Lautwörter in fetten Comic-Versalien; Alltagsdinge wie Glühbirne, Tasse, Rakete, rote Lippen oder eine zeigende Hand spielen die Hauptrollen und werden aufgeklatscht statt eingeblendet. Ein Titel platzt aus einer Explosion, ein Satz entsteht in einer Sprechblase, eine Zahl schlägt ein wie ein Lautwort, vier Schritte werden zum Comicstrip, ein Diagramm schießt in dicken Balken hoch, ein Ort ist ein großes Comic-Panel, und als Signatur wird ein Ding im Raster immer wieder in verschobenen Farben gedruckt. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `spy-titles`: Erklärfilme als Vorspann eines Agentenfilms aus den Sechzigern, aus farbigem Papier geschnitten und Bild für Bild unter der Kamera bewegt. Ein Augenpaar späht aus einem schwarzen Sehschlitz, eine Kurierin mit Aktenkoffer geht über den Rand des Titelbands, eine Jalousie öffnet sich vor einem Beobachter, ein Tresorrad klickt, während eine Zahl hochzählt, Fußspuren laufen über einen Stadtplan, und auf den Dächern springt die Kurierin vor dem Mond über eine Gasse. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf, einen Vergleich mit zwei Zahlenschlössern, den Ort und Outro sowie eine Chiffrierscheibe, die ein Wort Buchstabe für Buchstabe entschlüsselt, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `text-flash-cuts`: Erklärfilme als typografische Blitzschnitte in Weiß und Schwarz. Jedes Wort steht allein auf einer eigenen Karte, so groß, wie das Bild es zulässt, gesetzt in der Didone Bodoni Moda, deren Haarstriche auch riesig haarfein bleiben; weiße und schwarze Karten wechseln in harten Schnitten im Takt, ein markiertes Wort springt eine Stufe größer, und eine stehende Karte landet zwei Bilder lang als ihr eigenes Negativ. Dazwischen schneiden für eine halbe Sekunde wenige gezeichnete Bilder aus flachen Formen in denselben zwei Farben: ein Wohnblock bei Nacht mit einem erleuchteten Fenster, eine Straßenlaterne im Regen, Masten und Leitungen mit Krähen vor dem Vollmond, eine Treppe, eine Uhr; was sich darin bewegt, bewegt sich in gehaltenen Schritten. Kleingedrucktes in DM Mono steht in den Ecken. Ein Titel liegt quer über dem Schnitt zwischen Weiß und Schwarz, ein Satz kommt Zeile für Zeile mit dem Schlüsselwort auf schwarzem Balken, eine Zahl zählt in sechs Sprüngen hoch, Schritte werden zur Treppe, ein Diagramm steht wie ein Schriftmusterblatt, ein Ort steht Buchstabe für Buchstabe neben einer verschneiten Straße, und als Signatur folgen kurze Wortkarten im Takt, bis das letzte Wort, von einem springenden Schnitt geteilt, stehen bleibt. Höchstens drei Wechsel von Weiß und Schwarz pro Sekunde. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `silhouette-rhythm`: Erklärfilme als Plakate aus schwarzen Silhouetten auf flachen, leuchtenden Farbfeldern, die im Takt schneiden. Der Film hält 120 Schläge in der Minute: Die Felder springen mit jedem Takt zum nächsten Farbpaar, Menschen bewegen sich Pose für Pose und kommen auf dem Schlag an, und breite, schwere Wörter landen ebenfalls auf dem Schlag, das wichtigste aus einem schwarzen Balken ausgespart. Ferne ist ein dunklerer Ton des Felds, nie ein Verlauf, und schnelle Bewegungen hinterlassen Echos in diesem Ton. Eine Läuferin erstarrt zum Titel im höchsten Punkt eines Sprungs, ein Kopf im Profil hält neben einem Satz den Takt, eine Läuferin springt über die Ziffern einer Zahl, eine Kletterin steigt vier Stufen hinauf und lässt auf jeder eine Pose zurück, eine Figur fährt auf der höchsten Säule eines Diagramms nach oben, Jogger laufen in einer Stadt am Fluss über eine Bogenbrücke, eine Läuferin wird auf jeden Schlag neu geschnitten, bis vier Felder einen Sprung festhalten, und zum Schluss reißt die letzte Läuferin die Arme hoch, bevor die Felder auf Schwarz schneiden, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `pictogram`: Piktogramme in Bewegung, aus einem eigenen Satz geometrischer Zeichen in einer Konstruktion (Menschen gehend, stehend, im Rollstuhl oder auf dem Fahrrad; Bus, Straßenbahn und Auto; Haus, Schule, Rathaus; Wetter, Bäume, Formular, Brief, Uhr und mehr, auch mit deutschen Namen aufrufbar), durch eine schmale Fuge voneinander freigestellt, auf der Grundfarbe eines öffentlichen Schilds (Verkehrsblau, Weiß, Gelb, Grün oder Nacht) und einem quadratischen Raster mit Kreuzen. Alles im Takt: Zeichen steigen aus ihren Feldern, Figuren setzen auf jedem Schlag einen Fuß auf, der Bus hält auf dem Schlag. Mengen werden wie in Isotype-Grafiken in Reihen gleicher Zeichen mit Legende gezählt. Bausteine: ein Titel neben einem weißen Schild mit Leitzeichen, ein Merksatz neben einem Verkehrszeichen, das sich an seinem Mast zu uns dreht, eine Zahl in Zeichen, Vergleichsreihen, ein Weg aus Schildern, den eine Figur entlanggeht, eine Straße mit Häusern, Menschen, Verkehr und Bushaltestelle, als Signatur hundert Menschen, die nach Gruppen aufleuchten und sich zu Blöcken sortieren, und eine Zeichenwand zum Schluss. Schrift Overpass und Overpass Mono. Alle Bausteine für 16:9, 9:16 und 1:1.

**Dekorative Kunst**

- Neuer Stil `paper-lightbox`: Erklärfilme als Lampe aus geschnittenem Papier. Weiße Bögen stehen hintereinander in einem flachen Kasten und werden von hinten beleuchtet, sodass jeder Ton aus der Zahl der Bögen entsteht, durch die das Licht fällt; Fenster, Laternen, Mond und Buchstaben sind ausgeschnitten und glühen. Ein Tal macht in der Dämmerung Licht in seinem Dorf, ein Kind lässt einen Drachen aus Seidenpapier steigen, eine Stadt füllt sich mit hellen Fenstern, während eine Zahl hochzählt, und eine Straße geht Fenster für Fenster schlafen. Dazu Bausteine für Titel, Kernaussage, Zahl, Ablauf in vier Bogenfenstern, Türme als Balken, einen Hafen mit Leuchtturm und Outro sowie ein Andenken, bei dem die Kamera aus dem Kasten herausfährt und die Lampe auf dem Tisch zeigt, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `red-papercut`: Erklärfilme als roter Scherenschnitt: ein einziger Bogen dünnes rotes Papier, gefaltet, wie Spitze geschnitten und auf hellem Karton am Fenster aufgefaltet. Alles Rote ist dieser Bogen, und was er zeigt, besteht aus Löchern: Sie öffnen sich eins nach dem anderen auf dem Weg der Schere, ausgeschnittene Stücke heben ab und fallen weg, die Schnittkanten fangen das Tageslicht, und jeder Bogen wirft einen kleinen warmen Schatten auf den Karton. Ein rundes Fensterbild mit Fischen und Blüten faltet sich neben dem Titel auf, ein Spitzenrahmen wird um einen Satz geschnitten, eine Zahl wird mit Sicheln aus dem Papier geschnitten, vier gefaltete Quadrate öffnen sich als vier Schritte, Spitzensäulen steigen als Balkendiagramm aus einem Band, ein Dorf am Fluss wird als Streifen von links nach rechts geschnitten, ein Quadrat wird dreimal gefaltet, einmal geschnitten und zeigt aufgefaltet sein Muster achtmal, und ein Lebensbaum im Spitzenring klappt zum Schluss wieder zu, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `shadow-puppet`: Erklärfilme als Schattenspiel auf einer Leinwand, die von hinten von einer einzigen Öllampe beleuchtet wird: an der Flamme warmweiß, nach außen über Gold und Bernstein bis zur Glut. Figuren und Kulissen sind aus dünn geschabtem Leder geschnitten, rot, grün, türkis, blau und ocker gefärbt und mit Punkten, Sicheln und Blüten durchbrochen, durch die das blanke Licht fällt; die Figuren stehen im Profil, sind an den Gelenken vernietet und werden von unten an Stäben geführt. Jedes Teil kommt als großer, weicher Schatten von der Lampe an die Leinwand und wird scharf, sobald es anliegt, auch die Schrift. Eine Weberin geht an ihren Platz, während die Lampe angezündet wird, ein Alter und eine Weberin sprechen in einer Halle, eine Zahl aus rotem Leder zählt an ihren Stäben hoch, vier Tafeln tragen vier Schritte, geschnitzte Säulen wachsen als Balkendiagramm, in einem Dorf am Fluss springt ein Karpfen, eine Lampe wird über die dunkle Leinwand getragen und gibt allem seine Farbe, und zwei Figuren verneigen sich unter dem Mond, bevor die Lampe heruntergedreht wird, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `vintage-collage`: Erklärfilme als Collage aus dem Zeitalter der Dampfmaschine. Im Code gestochene Stahlstiche, mit der Schere ausgeschnitten und von Hand koloriert, liegen auf vergilbtem Papier zwischen gerissenen Fetzen von Zeitungen, Notenblättern und Landkarten, dazu Briefmarken, Poststempel, Gepäckanhänger, Schreibmaschinenstreifen und Klebeband; die Ausschnitte bewegen sich wie im Scherenschnittfilm auf Musterbeutelklammern aus Messing. Ein Titel wird aus ausgeschnittenen Buchstaben zusammengeklebt, ein Satz auf Streifen getippt, während eine Silhouette spricht, eine Zahl kommt als ausgeschnittene Ziffern vor drehenden Zahnrädern, Schritte sind Tafeln aus einem Buch, ein Diagramm ist ein Stapel gerissener Papierstreifen, ein Ort eine Postkarte aus Schichten, und als Signatur wird eine Flugmaschine Teil für Teil zusammengesetzt und hebt ab. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `stained-glass`: Erklärfilme, erzählt in einem bleiverglasten Fenster, gesehen aus einer dunklen Steinhalle. Das einzige Licht fällt durch das Glas, wandert mit der Stunde, wirft farbige Flecken auf Boden und Stein und zeigt sich als Lichtstrahlen mit tanzendem Staub. Titel werden aus dem Glas gekratzt, Sätze stehen auf einem Spruchband, das eine Figur hochhält, eine Zahl leuchtet in einer Fensterrose, Schritte werden als Lanzettfenster nacheinander hell, ein Diagramm füllt Fenster Reihe um Reihe mit farbigem Glas, ein Ort wird mit Stadt, Fluss, Schiff und Mühle in einem einzigen Fenster erzählt, und ein Tag zieht in wenigen Sekunden über drei Fenster. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `gilded-illumination`: Erklärfilme als Seiten einer illuminierten Handschrift, die aufgeschlagen auf einem Pult liegt. Pergament, gotische Schrift in Eisengallustinte, rote Rubriken, blaue Initialen mit Fleuronnée, Miniaturen in Tempera und Rankenbordüren; das Blattgold liegt erhaben auf Kreidegrund und leuchtet auf, wenn das wandernde Licht (Tageslicht oder eine Kerze) darüber zieht. Sätze werden mit der Feder geschrieben, eine Zahl wird in erhabenem Gold gelegt, Schritte werden nacheinander als Medaillons gemalt, ein Diagramm steht als bemalte Säulen auf einer Goldlinie, ein Ort wird als gerahmte Miniatur erzählt, und als Signatur entsteht eine ganze Initiale vor den Augen: vorgezeichnet, grundiert, vergoldet, poliert, ausgemalt und verziert. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `art-deco`: Erklärfilme in einer Eingangshalle des Maschinenzeitalters. Schwarzer Lack, dunkelgrüner Marmor und Elfenbein mit eingelegtem Gold, Messing und Chrom; Sonnenstrahlen, Fächer, Winkel und gestufte Schilder sind beleuchtetes Relief, über das ein Band aus Spiegellicht wandert, sodass jede Facette aufblitzt. Ein Titel unter einem sich öffnenden Fächer, eine Kernaussage auf einem Schild in der Marmorwand, eine Zahl in einem Ring aufleuchtender Glühbirnen, vier Schritte als Stufenpyramide, ein Diagramm als Skyline unter Suchscheinwerfern, ein Ort als nächtliches Reiseplakat mit Chrommond und Luftschiff, und als Signatur ein Messingaufzug, der Etage für Etage fährt und seine gravierten Türen auf jedem Stockwerk öffnet. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `neon-tubes`: Erklärfilme aus Neonreklame bei Nacht. Röhren aus gebogenem Glas mit weiß glühendem Kern und farbigem Schein hängen mit Halterungen und Elektroden an Ziegelwänden, färben die Steine in ihrem Licht, und die nasse Straße spiegelt sie in zitternden Streifen; Schriftzüge gehen Buchstabe für Buchstabe flackernd an, ein müder Buchstabe flackert weiter, und am Ende gehen die Lichter nacheinander aus. Dazu Bausteine für Titel, Kernaussage im Leuchtrahmen, eine Zahl auf einer Preistafel aus Röhrenziffern, Ablauf als Kette runder Schilder, ein Diagramm als Pegelanzeige, eine Ladenstraße im Regen und Outro sowie ein Schild, das sich bewegt (dampfende Tasse, schlagendes Herz, Glühbirne, Stern oder Pfeil), jeweils für 16:9, 9:16 und 1:1.

**Animation und Comics**

- Neuer Stil `cel-anime-80s`: Erklärfilme als Folge einer Anime-Serie aus den Achtzigern, abgetastet von einer Filmkopie. Die Hintergründe sind einmal in Plakatfarbe gemalt und gleiten nur unter der Kamera durch: mit der Airbrush gespritzte Abendhimmel von Violett über Rosa bis Orange, Wolkenbänke mit hellem Saum, Städte mit Hunderten erleuchteter Fenster, regennasse Straßen, in denen sich die Schilder spiegeln. Darüber liegen die Figuren als Cels, jede Fläche eine Farbe mit einem hart geschnittenen Schatten und einer farbigen Linie. Fenster, Schilder, Sonne und Mond strahlen über ihre Ränder hinaus, Filmkorn und ein leichtes Bildstandzittern liegen über allem. Drei eigene Figuren (Aki, Ren und Mio) spielen in jedem Baustein: Sie reden mit Mundbewegungen nach den Vokalen, zeigen, winken, gehen, staunen und lachen, gezeichnet auf Zweier. Ein Titel auf einem Dach in der Abenddämmerung, eine Kernaussage in Großaufnahme vor einer unscharfen Stadt, eine Zahl mit Speedlines und Impact-Frame, ein Ablauf als Gang durch eine Einkaufsstraße, deren Schilder nacheinander angehen, ein Ort als Straße im Regen mit durchsichtigem Schirm und einem Ortsnamen, der sich selbst tippt, ein Säulendiagramm als Skyline unter dem Mond, ein Dialog in einem Vorortzug bei Sonnenuntergang und ein Outro, das in einem Standbild endet, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `manga-panels`: Erklärfilme als Manga-Kapitel, das sich bewegt, in einer schwarzen Tusche auf gebrochenem Weiß. Jedes Bild ist eine gedruckte Seite mit gezogenen Panelrahmen, schräg geschnitten, wenn es schnell wird, und weißen Stegen dazwischen; die Panels landen nacheinander in Leserichtung, jedes auf einer Zeichnung. Grau gibt es nicht: Jeder Halbton ist Rasterfolie aus Punkten, die in jeder Vergrößerung ihre Druckgröße behalten, Himmel und Schatten sind Punktverläufe. Speedlines und Fokuslinien flackern von Zeichnung zu Zeichnung, ein Kranz aus Tuschezacken zeigt den Schock, Trübsinnslinien die Sorge, Blasen die Freude; Soundeffekte sind von Hand in fetten Großbuchstaben geschrieben und zittern auf Zweier. Zwei eigene Figuren (Hana und Daichi) spielen in jedem Baustein: Sie reden mit Mundbewegungen, zeigen, grübeln, entschließen sich, jubeln, staunen und schwitzen, gezeichnet auf Dreier. Ein Titel als Eröffnungsseite, eine Kernaussage in Großaufnahme mit Sprechblase und Reaktion, eine Zahl, die einschlägt, ein Ablauf als Vier-Panel-Streifen, ein Ort in Zentralperspektive bei Tag oder Nacht mit eingeblendetem Panel, ein Säulendiagramm aus Tuschesäulen, eine Sekunde, in sechs Panels zerlegt, und ein Outro mit „Fortsetzung folgt!“, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `rubber-hose`: Erklärfilme als Zeichentrick der frühen Dreißigerjahre, sepia getönt und auf Film kopiert. Zwei eigene Figuren spielen in jedem Baustein, Lumi, eine Glühbirne auf ihrem Schraubsockel, und Radi, ein Röhrenradio auf Beinen: Arme und Beine wie Gummischläuche ohne Ellbogen und Knie, weiße Handschuhe, runde Schuhe mit Glanzlicht und Pupillen, aus denen ein Tortenstück ausgeschnitten ist. Sie reden mit Mundbewegungen, zeigen, präsentieren, staunen, jubeln und stolzieren, gezeichnet auf Zweier, Lidschläge und Münder auf Dreier, und der Schreck kommt als echter Take: stauchen, strecken, die Augen springen aus dem Kopf. Alles hält den Takt der Musik: Die Figuren federn auf jedem Schlag, Häuser stauchen sich nacheinander, Bäume wiegen sich, die Strahlen hinter einer Zahl drehen sich einen Schritt weiter. Wörter stehen immer auf Dingen der Cartoon-Welt, auf einer Plakette an zwei Seilen, einem Band, einem Wegweiser, Kistenetiketten, einer Staffelei oder dem Vorhang, nie auf Zwischentiteln. Darüber liegt die Kopie mit Korn in jedem Bild, Staub, Haaren, einem Kratzer, Flackern, tanzendem Bildstand und verbrannten Ecken, und am Ende jeder Szene schließt sich die Irisblende. Ein Titel als Plakat vor einem Strahlenkranz, eine Kernaussage auf der Varietébühne, eine Zahl, die die Figur umhaut, ein Ablauf als Treppe aus Kisten auf einer Wiese, ein Ort (Kleinstadt, Bauernhof oder Großstadt, bei Tag oder Nacht), ein Säulendiagramm aus Säulen, die aus Bühnenklappen steigen, ein Mitsinglied, bei dem ein Ball von Wort zu Wort hüpft, und ein Outro mit Vorhang und Verbeugung, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `midcentury-toon`: Erklärfilme als Zeichentrick aus einem Lehrfilm der Fünfzigerjahre: flache Farbflächen in Senfgelb, Tomatenrot und Petrol, leicht versetzt neben einer dünnen braunschwarzen Linie gedruckt, Trockenpinsel auf cremefarbenem Papier, Staub auf der Kopie und begrenzte Animation, in der eine Figur stillhält, während ein Arm oder ein Gesicht die Arbeit macht. Zwei eigene Figuren spielen in jedem Baustein: Vera, die Lehrerin, groß und eckig, mit schwarzem Bob, Katzenaugenbrille und Zeigestock, und Wendell, der kleine eckige Schüler mit rostrotem Bürstenschnitt, der ihm vor Schreck vom Kopf abhebt. Sie reden mit Mundbewegungen, tippen mit dem Zeigestock auf Tafel und Leinwand, winken, jubeln, verbeugen sich und laufen, alles auf Dreier gezeichnet; was ankommt, schnappt mit einer einzigen Überschwingzeichnung ein. Wörter stehen auf Dingen der Welt: auf der Tafel, auf Karten, Bändern, der Leinwand, einem Schaubild an der Wand und einem Straßenschild mit Bumerang und Stern. Ein Titel mit hüpfenden Großbuchstaben auf einer schiefen Karte, eine Kernaussage, die sich beim Sprechen auf die Tafel schreibt, eine Zahl auf einem Sternabzeichen mit Wendells Take, ein Ablauf als Dias im abgedunkelten Raum, ein Ort in einer Straße unter dem Straßenschild, eine Bildstatistik aus Symbolen, der Vergleich „So nicht / So geht’s“ mit Stempeln und ein Outro mit „Ende“, jeweils für 16:9, 9:16 und 1:1. Am Ende jeder Szene können Farbfelder schräg über das Bild wischen.
- Neuer Stil `scifi-toon`: Erklärfilme als Zeichentrick-Sitcom über Weltraum und Erfindungen, gezeichnet wie eine Fernsehserie von heute: satte Farben in dicken Tuschelinien, die von Zeichnung zu Zeichnung leicht wabern, ein harter Schattenton auf jeder Form und Leuchten nur dort, wo etwas leuchtet. Zwei eigene Figuren spielen in jedem Baustein: Orla, eine junge Weltraummechanikerin mit magentafarbener Lockenwolke, Sommersprossen, orangem Overall und einem kleinen Gerät, das Blitze schießt, und Bix, ein kleiner türkiser Außerirdischer in Form eines Gummibonbons, dessen Froschaugen bei einem Schreck auf Stielen nach oben schießen. Sie reden mit Mundbewegungen, zeigen, präsentieren, winken, jubeln und laufen, gezeichnet auf Zweier, Lidschläge und Münder auf Dreier, und der Schreck kommt als echter Take: stauchen, strecken, die Augen fliegen hoch. Wörter stehen auf Dingen der Welt: Sie tippen sich auf Bildschirme, stehen auf gelben Schildern mit Warnstreifen, auf Anhängern und in Pillen über Reagenzgläsern. Ein Titel im Weltraum mit beiden Figuren auf Asteroiden, eine Kernaussage auf dem großen Bildschirm im Garagenlabor, eine Zahl auf der Brücke eines Raumschiffs, die Bix umhaut, ein Ablauf aus Bildschirmen, die nacheinander mit einem Blitz angehen, ein Ort (fremder Planet bei Tag oder Nacht, Raumschiff oder Labor), ein Diagramm aus Reagenzgläsern, ein Vergleich durch ein Portal, das Orla in die Laborwand schießt und das sich in eine andere Welt öffnet, und ein Outro auf der Brücke, jeweils für 16:9, 9:16 und 1:1. Am Ende jeder Szene kann sich das Portal über dem Bild schließen.
- Neuer Stil `comic-history`: Geschichte als Cartoon aus Papier, von oben auf dem Tisch gefilmt: eine gedruckte Landkarte mit feinen Wasserlinien an den Küsten, die Länder der Geschichte in kräftigen Farben und mit cremefarbenen Namen, die übrigen in blassen Papiertönen. Zwei eigene Gliederpuppen aus Karton spielen die Länder: der kleine, runde Hugo mit Glatze, Walrossbart und Knollennase und die lange, schmale Ida mit Zopf und roter Schleife; der Mantel trägt die Farbe der Seite, der Hut (Krone, Zweispitz, Zylinder, Käppi, Schiebermütze) sagt, wen sie in dieser Geschichte spielen. Sie reden in Sprechblasen, zeigen, winken, staunen, laufen ins Bild und verbeugen sich, alles auf Zweiern gefilmt und mit Ersatzgesichtern wie im Legetrick; Karten, Zettel und Blasen werden hingelegt wie unter der Kamera, mit einer Zeichnung Überstand. Der eigene Baustein ist die Annexion: Ein Gebiet wird aus der Karte gerissen und weggezogen, ein neues Stück in der Farbe des Nehmenden wird ins Loch geklatscht, mit Klebeband festgeklebt und mit einem Stempel besiegelt. Dazu ein Titel auf einer festgeklebten Karte, eine Kernaussage in der Sprechblase, eine Zahl auf einer angepinnten Karte mit einem Take, ein Zeitstrahl an einem roten Faden, ein Ort mit Nadel, Schild und Zettel, ein Balkendiagramm aus abgerissenen Papierstreifen und ein Outro mit Verbeugung, jeweils für 16:9, 9:16 und 1:1. Am Ende jeder Szene können zwei gerissene Bögen über das Bild gleiten. Die Umrisse der Länder stammen aus Natural Earth (gemeinfrei), über world-atlas.

**Kino und Archiv**

- Neuer Stil `silent-film`: Erklärfilme als Film der Zwanzigerjahre, von einer abgespielten Kopie projiziert. Silbernes Schwarzweiß mit kräftigem Korn, ein Bild, das im Bildfenster leicht tanzt und flackert, Lichthöfe um Lampen und weiße Buchstaben, Staub, ein Haar im Bildfenster und Kratzer, jede Bewegung im Takt von sechzehn Bildern pro Sekunde; gezeichnete Figuren in langen Mänteln vor gemalten Kulissen in steiler Perspektive, Zwischentitel in Art-déco- oder Jugendstilrahmen, Irisblenden, auf Wunsch je Szene viragiert (Bernstein, Blau, Rosa, Grün) oder sepia getont. Dazu Bausteine für Titel (eine Gasse bei Nacht unter einer Gaslaterne, schon im ersten Bild fertig), Kernaussage als Extrablatt, das sich ins Bild dreht, Zahl in Glühbirnen über dem Eingang eines Lichtspielhauses, Ablauf als Treppenhaus, Vergleich als Bildstatistik, Ort auf einer Wochenschau-Weltkarte mit gepunkteter Route, die Signatur „Zwischentitel“ und Outro „Ende“, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `city-symphony`: ein Tag in einer erfundenen Großstadt als Schwarzweißfilm im Takt der Musik. Die Stadt wird im Code gebaut und mit WebGL2 gerendert: ein Raster aus Avenuen und Querstraßen, Hochhäuser mit Rücksprüngen im Zentrum, ein Fluss mit drei Brücken. Die Sonne folgt der Uhrzeit vom ersten Licht bis Mitternacht, Wolken ziehen im Zeitraffer und schleppen ihre Schatten über die Dächer, Langzeitbelichtungen ziehen den Verkehr zu Lichtströmen aus, und bei jedem Grün strömen Menschenmengen über eine Kreuzung. Ein eigener Abzug bringt Korn, Bildstandsschwankung, Flackern, Lichthöfe, Silbertönung, Staub und Kratzer. Titel als Luftbild im Morgenlicht, ein Merksatz über den Lichtströmen der Avenue, eine Zahl, die mit den Wellen über die Kreuzung mitzählt, Schritte als dieselbe Straße zu vier Uhrzeiten nebeneinander, ein Diagramm aus erleuchteten Hochhäusern am Fluss mit ihren Spiegelungen im Wasser, ein Ort auf dem Fluss gegen die Abendsonne, als Signatur „Symphonie“ (neun gespiegelte Felder desselben Tages, die sich im Takt zu vier, zwei und einem Bild falten) und ein Outro über der nächtlichen Stadt, deren Fenster nach und nach erlöschen. Schrift Space Grotesk. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `double-exposure`: zwei Aufnahmen auf einem Schwarz-Weiß-Negativ. Zuerst eine dunkle Gestalt vor weißem Himmel (ein Profil, ein Hirsch, ein Wolf, Kraniche im Flug), dann ein Ort darüber, der nur dort belichtet wird, wo die Gestalt dunkel war: Bergketten, die in der Ferne im Dunst verblassen, ein Wald, ein See mit Spiegelbild, eine Stadt in der Dämmerung, deren Fenster angehen. Alles ist im Code gezeichnet und lebt (der Hirsch atmet und hebt den Kopf, der Wolf heult, der Kranich schlägt mit den Flügeln) und läuft durch einen eigenen WebGL2-Abzug mit Korn, Bildstandsschwankung, Lichthöfen, Flackern, Staub und Kratzern; einzige Farbe ist warmes Licht aus einem Fenster. Ein Profil mit Tal als Titel, ein Merksatz neben dem Hirsch, eine Zahl, durch deren Ziffern die Stadt scheint, Schritte als Reihenaufnahme eines Kranichs, ein Vergleich zweier Gesichter mit Stadt und Land, ein Ort als ganzes Tal, als Signatur „Zwei Belichtungen“ (zwei Projektoren werfen beide Aufnahmen nebeneinander und schieben sie zu einer zusammen) und ein Outro mit dem heulenden Wolf unter dem Mond. Schrift Cormorant Garamond mit eigenen Versalziffern. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `scratch-film`: Bilder, die von Hand auf schwarzem Filmstreifen entstehen und dann projiziert werden. Wo die Nadel die Schicht durchschneidet, kommt Licht mit farbigen Rändern durch; durchscheinende Farben in Bernstein, Rosa, Türkis und Blattgrün füllen die ausgeschabten Flächen, fleckig getrocknet, mit Pinselspuren und dunklerem Rand. Jede Zeichnung ist ein wenig anders als die letzte, sodass alle Linien zwölfmal in der Sekunde zittern. Ein eigener Projektionsdurchgang zeigt den Filmstreifen: leuchtende Perforation, ein erfundener Randcode, verrutschende Bilder mit sichtbarem Bildstrich, einfallendes Licht, Lichthöfe, Flackern, Korn, Staub und Laufschrammen. Titel mit einem Glühwürmchen, das eine Lichtspur über die Wiese zieht, ein Merksatz neben einer Schnecke auf dem Weg zum Tautropfen, eine Zahl, mit der die Glühwürmchen eines nach dem anderen aufleuchten, Schritte als Bilder auf einem Filmstreifen (vom Ei zum Falter), ein Diagramm aus Nachtkerzen, die zu ihren Werten wachsen und aufblühen, ein Ort am nächtlichen Teich mit Frosch und gebrochenem Mondlicht, als Signatur „Tanz“ (Falter um eine Lampe, Farbblitze und verrutschende Bilder im Takt) und ein Outro, in dem sich ein Igel unter einem Blatt einrollt und der Film aus dem Projektor läuft. Schrift Amatic SC. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `archive-lighttable`: ein Archiv auf dem Leuchttisch, von oben gefilmt. Glasnegative mit abgeschlagenen Ecken und Papierrand, Laternbilder hinter ihrer Maske, Planfilm, Filmstreifen, ein Kontaktbogen und verblasste Farbdias leuchten im Licht des Tischs; Karteikarten, Etiketten, Pergaminhüllen und ein Fettstift liegen im warmen Licht des Raums daneben und werfen Schatten. Eine Lupe gleitet über die Einzelheiten und vergrößert sie wie ein echtes Glas, roter Fettstift kreist ein, hakt ab und zieht Pfeile, die Worte sind in Toner auf eine Folie gedruckt. Ein eigener Kameradurchgang sorgt für Linse, Schärfentiefe, Lichthof und Vignette. Alle Fotos entstehen in einer erfundenen Hafenstadt in dem Jahr, das sie zeigen, vom Fischerdorf 1890 bis zur Großstadt 1995. Titel mit Glasplatte, Laternbild und Filmstreifen, ein Merksatz neben einer Platte halb in ihrer Hülle, eine Zahl, bei der ein Kontaktbogen Bild für Bild abgehakt wird, Schritte als derselbe Blick in vier Jahren auf vier Trägern, ein Diagramm aus auf Länge geschnittenen Filmstreifen, ein Ort als Laternbild, als Signatur „Vergleich“ (alte Glasplatte und neuer Planfilm derselben Straße, gleiche Punkte verbunden) und ein Outro, in dem das Licht des Tischs ausgeht. Schriften Geist, Courier Prime und Caveat aus der Laufzeit. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `found-footage`: ein Camcorder-Band, nachts in einem leeren Gebäude aufgenommen und später gefunden. Ein eigener Raymarcher baut eine Tiefgarage, einen Versorgungsgang und eine Aufzugshalle in Metern, nur von ihren Leuchtstoffröhren beleuchtet (an, aus, gedimmt oder flackernd, mit Lichtkegeln, weichen Schatten, Pfützen, die die Röhren spiegeln, und Tropfen, die darin Ringe ziehen); eine Handkamera mit billigem Weitwinkel, Belichtungsautomatik, die nachregelt, und Autofokus, der pumpt, filmt sie. Ein zweiter Durchgang spielt die Aufnahme wie ein abgenutztes Band ab: begrenzte Schärfe mit dem Kantenhalo, nachlaufende und verschmierte Farbe, Zeilenjitter, der Riss der Kopfumschaltung am unteren Rand, Rauschen, das mit der Verstärkung wächst, Aussetzer, CCD-Nachzieher und am Ende jeder Aufnahme Spurstörung, Bilddurchlauf, Schnee und Schwarz. Das Display der Kamera (Aufnahmepunkt, Akku, Zählwerk, Datum und Uhrzeit, Zoombalken) und ihr Titelgenerator sind eine eigene 5×7-Punktschrift, ins Bild aufgenommen. Die Worte stehen im Gebäude: Aushänge mit rotem Filzstift, Schilder auf Beton, eine LED-Anzeige für freie Plätze, die Tafel zwischen den Aufzügen, ein Diagramm an der Wand. Titel als Gang durch die Garage, ein Merksatz am Ende des Gangs, eine Zahl auf der Anzeige, Schritte auf der Aufzugstafel mit mitzählender Etagenanzeige, ein Diagramm an der Flurwand, ein Ort als Schwenk zum Namen an der Wand, als Signatur „Licht aus“ (die Röhren gehen nacheinander aus, die Zeile erscheint Wort für Wort, dann geht die Kameralampe an) und ein Outro mit der auf den Boden gelegten Kamera. Schriften Geist, Jost, Caveat und Courier Prime aus der Laufzeit. Alle Bausteine für 16:9, 9:16 und 1:1.

**Pixel, Polygone und Spielzeug**

- Neuer Stil `pixel-rpg`: Erklärfilme als Rollenspiel aus der 16-Bit-Zeit. Ein kleines Bild in fester Palette, hart vergrößert, mit Himmeln aus Rasterverläufen, Dörfern aus Kacheln und kantigen Figuren, die im Takt laufen; die Worte stehen in Dialogfenstern mit Namensschild und tippen sich selbst. Dazu Bausteine für einen Titelbildschirm, eine Aussage am Lagerfeuer, eine Zahl aus der Schatztruhe, Schritte als Quest auf der Weltkarte, ein Diagramm als Statusbildschirm, ein Dorf von oben und einen Speicherpunkt als Outro sowie eine Kampfrunde, in der ein Problem als Gegner besiegt wird, jeweils für 16:9, 9:16 und 1:1.
- Neuer Stil `microgame`: eine Folge von Fünf-Sekunden-Spielen, eines nach dem anderen und immer schneller, gezeichnet als buntes Partyspiel in flachen Toon-Formen: eine gleichmäßige Tuschekontur und ein harter Schatten nach rechts unten um jede Form, ein Grund in einer kräftigen Farbe mit drehendem Strahlenkranz und Rasterpunkten zum Rand hin. Jede Szene ist ein Spiel mit einem gerufenen Befehl, der über einem gelben Stern einschlägt und oben zum Etikett schrumpft; eine Zündschnur brennt im Takt am unteren Rand ab, und eine orange Spielfigur mit wehendem Stirnband fängt, haut zu, springt, stapelt und sucht, bis ein Stempel den Sieg meldet. Level-Abzeichen und Herzen in den oberen Ecken, eine Tuschblende öffnet und schließt jedes Spiel, das Tempo steigt von 104 auf 156 BPM. Ein Titel auf einem Podest, eine Kernaussage als Fangspiel, eine Zahl als Hau-den-Lukas, Schritte als Sprungspiel über schwebende Inseln, ein Diagramm aus geworfenen Kisten, ein Ort als Suchspiel am Hafen, als Signatur ein Endgegner (ein Roboter mit Namensschild und drei Lebensbalken, jeder Treffer gibt einen von drei Punkten frei) und ein Ergebnis-Bildschirm als Outro. Schriften Bagel Fat One und Baloo 2. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `pixel-diorama`: Pixelkunst in einer kleinen, beleuchteten 3D-Welt, gerechnet von einem eigenen WebGL2-Renderer. Häuser, Wege, Mauern und Wasser tragen Pixeltexturen, Menschen, Bäume und Laternen stehen als aufrechte Pixel-Sprites im Raum und werfen eigene Schatten; dazu Licht wie in einem heutigen Spiel: tiefe Sonne mit langen Schatten, warme Fenster und Laternen, Leuchten, Lichtstrahlen, Dunst und eine Kamera mit Schärfentiefe. Jede Szene hat ihre Tageszeit zwischen Morgen und Nacht. Ein Dorf in der Dämmerung als Titel, eine Kernaussage am Lagerfeuer, eine Zahl aus Himmelslaternen über dem Platz, Schritte als Weg mit einer Feuerschale je Etappe, ein Diagramm aus Türmen, die aus dem Platz wachsen, ein Ort, dessen Name wie in einem Spiel erscheint, und als Signatur ein Tag im Dorf, der vom Morgen bis in die Nacht läuft. Schrift Alegreya. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `lowpoly-island`: Erklärfilme auf einer Insel aus Facetten, gerechnet von einer eigenen WebGL2-Engine. Grünes Land in Terrassen, Sandstrände und ein türkises Meer aus bewegten Facetten mit Gischt, die am Ufer atmet; ein Dorf mit Leuchtturm, Windmühle, Steg und Segelbooten, Spaziergänger, Vögel und Rauch aus den Schornsteinen, alles unter einer Sonne mit weichen Schatten. Die Uhrzeit bestimmt das Licht, vom Morgen über einen goldenen Abend bis in die Sternennacht mit hellen Fenstern und kreisendem Leuchtfeuer. Ein Titel über der Insel im Abendlicht, eine Kernaussage über dem Dorf, eine Zahl über den Dächern in der Dämmerung, vier Schritte als Inselkette mit gepunkteter Route, ein Diagramm aus Felssäulen, die aus dem Meer wachsen, ein Ort unter einer Stecknadel, und als Signatur steigt die Insel Facette für Facette aus dem Meer und füllt sich vom Morgen bis in die Nacht mit einem Dorf. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `brick-toy`: eine Welt aus glänzenden Kunststoffsteinen, gerechnet von einem eigenen WebGL2-Renderer. Steine, Platten, Dachsteine und runde Teile mit Noppen in hellen Spielzeugfarben stehen auf einer grünen Grundplatte, in weichem Tageslicht vor einem hellen, nahtlosen Hintergrund; der Kunststoff spiegelt Himmel und Fenster. Alles entsteht vor der Kamera Stein für Stein, jedes Teil fällt mit einem kleinen Hüpfer auf seine Noppen. Ein Garten mit Haus als Titel, eine Kernaussage über einer Straße, eine Zahl neben einem Turm, der Stein für Stein wächst, Schritte als Bauabschnitte eines Hauses, ein Diagramm aus gestapelten Säulen, ein Ort mit Fahne und Schild, und als Signatur baut sich ein Roboter selbst zusammen und winkt. Ohne Markennamen, Logos und Minifiguren. Alle Bausteine für 16:9, 9:16 und 1:1.
- Neuer Stil `memphis-diorama`: eine kleine Stadt in den Formen und Mustern des Memphis-Designs, in 3D auf einem schwebenden Sockel gebaut und von einem eigenen WebGL2-Renderer gerechnet. Trommeln, Kegel, Kugeln, Giebel und Stufentürme in Pastell und Grundfarben, jede größere Fläche mit Punkten, Streifen, Kringeln, Karos, Zickzack oder Terrazzo bemalt, eine gleichmäßige Tuschekontur um jede Form, Licht in zwei Tönen mit fliederfarbenen Schatten, dazu schwebende Formen um den Sockel und Steckfiguren auf den Wegen. Die Jahreszeiten drehen die Stadt: rosa Blüten und Blumen, Grün und Sonnenschirme, oranges Laub und Heuhaufen, Schnee, Eis und Schneemänner. Ein Titel, an dem der Sockel aufspringt, eine Kernaussage über dem Sommerplatz, eine Zahl als Totem, das Stück für Stück wächst, Schritte als Route mit Stecknadeln durch die Winterstadt, ein Diagramm aus gemusterten Säulen, ein Ort mit Wimpel und Karte und als Signatur ein ganzes Jahr in einer Einstellung, die sich nahtlos wiederholt. Schrift Bricolage Grotesque. Alle Bausteine für 16:9, 9:16 und 1:1.

**Lizenzhinweise**

- Jeder Stil aus der Lemo-Opuscar-Sammlung hat eine `NOTICE.txt` mit den Lizenzhinweisen zu angepasstem Code (MIT), Shader-Hashes (MIT), Schriften (SIL OFL) und Kartendaten; sie geht mit dem Stil in jedes neue Projekt und jede Stildatei. `faltwerk` und `miniature-3d` haben ebenfalls eine, für ihre Shader-Hashes. Fünf Schriften, deren Lizenz den Namen für die unveränderte Fassung reserviert, heißen als Teilmengen jetzt Superint Marquee, Superint Deco Sans, Superint Engraver, Superint Scriptorium und Superint Fatface.

## [0.16.0] – 2026-12-08

### Neu

- Neuer Stil `lernwerk`: ein E-Training auf weißer Seite. Die Oberfläche, um die es geht, ist als echtes HTML nachgebaut, mit Eingabefeld, Chat, Menü und Dateien; Text wird getippt, Antworten laufen ein, ein Textmarker zeigt in der Farbe des Themas, wovon die Stimme spricht, und ein Zähler am unteren Rand hält die Lektion fest. Dazu gehören Bausteine für Lektion, Chat, Checkliste und Schlussbild.
- Der erste Film in diesem Stil liegt als Vorlage im Stil (`example/`): eine Szene, eine Arbeitsfläche, eine Kamera. Kleine Skripte schreiben aus den Wortzeiten der Stimme die Zeiten des Bildes, die Kapitel auf der Zeitleiste und die Geräusche. Dazu gibt es die Prompt-Vorlage `prompts/lernwerk.md`.
- Zeigt ein Film eine echte Software, sieht sich der Agent sie vorher im Browser an, mit dem Chrome DevTools MCP, wenn er eingerichtet ist. Texte, Farben und Maße nimmt er von dort statt aus dem Gedächtnis, und der Bericht nennt, was er nicht gesehen hat. Die Skills beschreiben den Durchgang in `references/live-interface.md`.

### Geändert

- Ein Bild-, Video- oder Tonclip in `video.json` muss eine Mediendatei sein (etwa PNG, JPG, SVG, MP4, MOV, WebM, WAV, MP3). Wiedergabelisten und Skripte werden als Clip nicht mehr angenommen.

### Behoben

- Sicherheit: Was ein Film aus fremder Hand an Einstellungen und Aufzeichnungen mitbringt, bleibt in seinem Ordner und bei den Diensten, die du eingerichtet hast. Ort und Projekt für Google Cloud aus einer `.env` müssen schlichte Namen sein, und Aufnahmen, Standbilder und Quellen, die eine Datei im Filmordner nennt, liegen im Filmordner.
- Sicherheit: Die Vorschau eines Films antwortet nur noch Seiten von Superint Video. Versteckte Dateien wie `.env` gibt sie auch unter einem anderen Namen nicht heraus.

## [0.15.3] – 2026-11-25

### Behoben

- Ein Film öffnet sich im Studio nur noch in einem Fenster. Bisher kam er manchmal doppelt, wenn die Startseite beim Beginn des Films hinter einem anderen Fenster lag oder wenn der Coding-Agent ein Studio startete, um auf deine Stimme zu warten.

## [0.15.2] – 2026-11-25

### Geändert

- Die App sucht nur noch einmal bei jedem Start nach einer neuen Version, nicht mehr alle sechs Stunden, solange sie läuft. „Jetzt prüfen“ sieht weiterhin sofort nach.

## [0.15.1] – 2026-11-25

### Behoben

- Die Startseite springt nach einer Aktion nicht mehr kurz auf einen älteren Stand zurück, etwa auf fehlende Skills direkt nach dem Installieren oder auf eine fehlende Desktop-Verknüpfung direkt nach dem Anlegen.

## [0.15.0] – 2026-11-24

### Neu

- Neuer Stil `faltwerk`: ein Pop-up-Buch auf dem Tisch eines Papiermachers, ganz in Code gerechnet. Jede Doppelseite ist ein Kapitel, ihr Bild aus geschnittenem Papier stellt sich beim Aufschlagen von selbst auf und handelt auf die Wörter der Stimme, und zwischen den Kapiteln blättert die Seite um. Ein neuer Film beginnt mit einem kleinen fertigen Buch, das sofort rendert.
- Der neue Skill `superint-faltwerk` führt den Coding-Agenten durch die Papiermechanik, das Timing von der Stimme bis zum Umblättern und das Handwerk aus dem ersten Film in diesem Stil, dessen Doppelseiten als Beispiel dabei sind. Dazu gibt es die Prompt-Vorlage `prompts/faltwerk.md`.
- Studio zeigt bei den Skills eines Films jetzt auch den eigenen Skill seines Stils (`superint-miniature`, `superint-faltwerk`).

### Geändert

- Alle Abhängigkeiten sind auf ihrem neuesten Stand, die Rust-Bibliotheken ebenso wie die Werkzeuge von Studio (darunter Svelte 5.59). TypeScript bleibt bei 6.0.3, weil die Typprüfung von Studio TypeScript 7 noch nicht unterstützt.

## [0.14.0] – 2026-11-18

### Neu

- Ein vorhandenes Video, das du verwenden darfst, baut der Coding-Agent jetzt als Film nach, den du in Studio ändern kannst: Schrift, Untertitel, Karten, Hintergründe und Bewegung als Szenen, gefilmte Menschen, Fotos und Logos als Ausschnitte aus dem Original. Der neue Skill `superint-rebuild` führt ihn durch Rechte, Schnittplan, Nachbau, Vergleich und Übergabe.
- `superint-video rebuild open` legt den Film in Größe, Bildrate und Länge des Originals an, übernimmt dessen Ton unverändert und listet jeden Schnitt, jeden Bildwechsel, jede Überblendung und jeden Blitz mit seinem Bild.
- `rebuild look` zeigt Bilder des Originals Bild für Bild und misst in einem Ausschnitt, wann er sich ändert, wo Schrift oder Formen stehen und welche Farben der Hintergrund hat, in den Farbwerten, die eine Szene braucht.
- `rebuild lift` schneidet einen Ausschnitt des Originals für eine Bildspanne heraus und legt ihn genau an seine alte Stelle; eingebrannten Text kann es dabei übermalen.
- `rebuild compare` vergleicht den Film mit dem Original: an einzelnen Bildern direkt aus den Szenen, ohne Rendern, oder über einen ganzen Render mit fehlenden und zusätzlichen Schnitten, Tonversatz, schwachen Stellen und den schwächsten Bildern nebeneinander, auf Wunsch als Video mit Original und Nachbau Seite an Seite.

### Behoben

- Beim parallelen Rendern eines Films mit Videoclips brach der Render unter Windows manchmal mit „The source image cannot be decoded“ ab, wenn zwei Worker dasselbe Bild gleichzeitig zwischenspeicherten.

## [0.13.0] – 2026-11-17

### Neu

- Der Launch-Ablauf kennt jetzt Regeln für Bewegung und Ton, die aus der Analyse von 82 Motionfilmen großer Marken stammen: zehn Prinzipien mit je einem Test, Remix-Operatoren, mit denen der Coding-Agent jede übernommene Bewegung zu etwas Eigenem macht, und eine Pre-Flight-Prüfung vor den Style Frames und vor dem Render.
- Ein Treffer im Ton kann aus mehreren Klängen auf demselben Bild bestehen, etwa Anschlag, Körper und Nachklang: In `sfx.json` trägt jede weitere Schicht `"layer": true` und zählt nicht als eigener Klang, wenn `sfx place` nach zu dichten Stellen sucht.
- Mit `"room"` in `mix.json` klingen alle Soundeffekte im selben Raum, mit einstellbarer Nachhallzeit, Lautstärke und Helligkeit, statt trocken neben der Musik zu stehen.
- Jede Lautheitsmessung, im Mix wie im fertigen MP4, nennt jetzt den Abstand der Spitze zur Lautheit (`peakToLoudnessDb`). Filme großer Marken liegen bei 12 bis 16 dB.
- Der Launch-Ablauf weiß jetzt, was einen Film billig klingen lässt: klimpernde Motive in der Musik und gestimmte Glöckchen als Geräusche. Er verlangt Musik mit Gewicht, Geräusche ohne Tonhöhe und ein erstes Bild, das zeigt, was das Produkt macht.
- Die Szenen-Referenz erklärt, warum eine 3D-Karte für ein Bild halb grau werden kann, wenn Chrome eine ihrer Kantenebenen vor das Bild sortiert, und wie die Szene das verhindert.

### Geändert

- Für einen Film erzeugt der Coding-Agent höchstens drei Musikstücke, normalerweise in einem Lauf mit drei Varianten, und wählt das beste. Mehr Musik entsteht nur, wenn du darum bittest; `music --variants` nimmt deshalb 1 bis 3.

### Behoben

- Bei aufwendigen Szenen mit 3D, Filtern oder vielen Ebenen kam beim Rendern manchmal ein schwarzes Bild heraus, weil es fotografiert wurde, bevor die Szene es gemalt hatte. Jede Aufnahme wartet jetzt, bis das Bild gemalt ist.
- Das Beispiel zum Schneiden der Musik im Launch-Ablauf verschob jeden Schnitt um 40 ms nach vorn; jetzt bleibt jeder Taktanfang auf dem Raster des Films.
- `sfx kit` brach mit einer leeren Fehlermeldung ab, sobald Earshots Prüfung eine Warnung fand. Jetzt zeigt es das Prüfergebnis mit den Warnungen und endet, wie beschrieben, mit Code 2.

## [0.12.0] – 2026-11-15

### Neu

- Ist eine neue Version auf GitHub, erscheint oben in der App **Update**; ein Klick zeigt die Version und was in ihr neu ist.
- Die installierte App aktualisiert sich mit „Aktualisieren und neu starten“ selbst: Sie lädt den Installer, prüft ihn gegen die Prüfsumme, die GitHub für die Datei führt, und ist nach einem Moment an derselben Adresse wieder da, die offenen Studios mit ihr.
- Während ein Film rendert oder der Coding-Agent an einem Film arbeitet, wartet das Update und sagt, worauf.
- Unter Einrichtung → Updates stehen die Version und ein Schalter, mit dem die App nicht mehr von selbst bei GitHub nachsieht.
- `superint-video update` sagt dem Coding-Agenten, ob eine neue Version da ist; `update --install` installiert sie, wenn du es möchtest.

### Geändert

- Ein Klick auf die Versionsnummer neben dem Namen zeigt, ob die App aktuell ist, und prüft auf Wunsch sofort.
- Ein Studio, das nach einem Update zurückkommt, lädt seine Seite von selbst neu.

## [0.11.3] – 2026-11-15

### Geändert

- Alle Skills sagen jetzt übereinstimmend, dass sich ein Film nach seiner Stimme richtet und keine Wörter gekürzt werden, nur um eine Zielzeit zu treffen.
- Die Prompt-Vorlagen lassen den Ordner offen, damit ein neuer Film im Filmordner aus der Einrichtung landet und nicht dort, wo der Coding-Agent gerade läuft.
- Die Review-Checkliste für Launch-Filme folgt der Regel, jede Zeile nach der ersten über dem weichgezeichneten Produkt zu lesen, und verlangt keine reinen Textbilder mehr.
- Der Stil „Miniatur aus Code“ nennt die Renderzeit bei 64 Samples, etwa eine Fünftelsekunde pro Bild und rund eine halbe Stunde für sechs Minuten Film.
- Die fünf Superint-Skills haben kürzere Beschreibungen, die der Coding-Agent schneller einordnet.
- Aus den Skills sind Verweise auf Kontaktbögen fremder Filme, ein lokaler Ordner mit Hörproben und alte Einführungspreise verschwunden.

### Behoben

- Drei Verweise im Audio-Skill führen wieder zum Abschnitt über Lyria.
- Beim Bearbeiten eines Films startet der Skill Studio im Hintergrund, wie überall sonst.
- Skills und Vorlagen nennen die Einstellung mit ihrem heutigen Namen „Visueller Qualitäts-Feinschliff vor dem Render“.

## [0.11.2] – 2026-11-15

### Geändert

- Beim Exportieren schlägt Studio jetzt einen Dateinamen aus dem Namen des Films, der Bildhöhe und der Qualität vor (etwa `renders/die-intelligenzexplosion-1080p-final.mp4`) statt immer `renders/video.mp4`. Tippst du einen eigenen Namen ein, bleibt er stehen.
- Die Skills machen Filme beim ersten Anlauf besser:
  - Filme über die Zukunft erzählen das Szenario ihrer Quelle, ohne Zahlen von heute.
  - Die Welt eines Films ist ein zusammenhängender Ort, den eine Tour vor der Regie prüft.
  - Jeder Ort ist gleich detailreich, und jedes Requisit hat einen Grund.
  - Was in echt lebt, bewegt sich auch im Film.
  - Keine Einstellung steht länger als etwa 6 Sekunden still, und Text bleibt im Bild.
  - Höhepunkt-Zeilen bekommen ihre Pausen von Anfang an.
  - Musik wird nach ihrem gemessenen Höhepunkt gesetzt.
  - Der Polish-Auftrag verlangt ausdrücklich, jedes Bild von einfach zu schön zu heben.
  - Lange Kamerafahrten dauern 2 bis 3 Sekunden statt eines Sprungs, Bezugslinien sind durchgehend statt gestrichelt, und Beschriftungen nennen genau, womit verglichen wird.
  - Kein Geräusch für Handlungen, die sich ständig wiederholen, etwa eine Nadel, die jedes Wort stickt.

## [0.11.1] – 2026-11-14

### Sicherheit

- „Film öffnen“ in Studio öffnet nur noch eine MP4-Datei. Ein Projekt aus fremder Hand konnte dort bisher eine beliebige Datei eintragen, auch ein Programm, das der Klick dann gestartet hätte.
- Eine fremde Website kann Studio und die App nicht mehr im Hintergrund ansprechen, etwa um eine Prüfung des Films anzustoßen.
- Gespeicherte API-Schlüssel sind unter Windows jetzt zusätzlich an Superint Video gebunden: Ein Programm, das Windows einfach bittet, alles zu entschlüsseln, was dein Konto verschlüsselt hat, bekommt sie nicht mehr. Deine Schlüssel werden beim ersten Start von selbst umgestellt. Eine ältere Version liest sie danach nicht mehr.
- Die App überschreibt die Kopien der Schlüssel, die sie selbst im Arbeitsspeicher hält, sobald sie sie nicht mehr braucht. Auf dem Mac macht sie eine Schlüsseldatei, die andere Benutzer lesen könnten, wieder nur für dich lesbar.

## [0.11.0] – 2026-11-14

### Neu

- **Superint Video für den Mac:** `Superint-Video-macOS.zip` enthält die App für Apple-Chip und Intel (macOS 11 oder neuer). Die README erklärt in vier Schritten, wie du sie öffnest.
- Auf dem Mac holt „Installieren“ in der Einrichtung Chrome, FFmpeg, Earshot und die Google Cloud CLI über Homebrew in einem Terminal-Fenster.

### Geändert

- Eine neue Version löst beim Start eine noch laufende ältere ab, auch wenn sie am selben Ort liegt.

### Behoben

- Mit einem FFmpeg ohne `zscale`, etwa dem von Homebrew, schlug jeder Render fehl. Jetzt rechnet Superint Video die Farben dann selbst um, auf eine Stufe genau wie mit `zscale`.

## [0.10.0] – 2026-11-14

### Neu

- **Der Feinschliff arbeitet Details aus:** Vor dem Render behebt dein Coding-Agent nicht mehr nur Fehler. Er ergänzt in jedem Bild, was ihm fehlt: Material, kleine Teile, Licht, Tiefe.
- `superint-video studio <Ordner> --background` holt Studio im Hintergrund zurück und nennt sofort seine Adresse. Es läuft weiter, auch wenn dein Coding-Agent sich beendet.

### Geändert

- **Der Feinschliff ist viel schneller:** Dein Coding-Agent sieht alle 10 Sekunden ein Standbild an (bei Filmen bis zu einer Minute alle 5), bessert es sofort nach, sieht einmal das Ergebnis an und geht zum nächsten. Vorher sah er Hunderte Bilder an und brauchte dafür über eine Stunde.
- Studio zeigt beim Feinschliff, welches Bild gerade angesehen wird und was daran gebessert wurde.
- **Musik ist leiser Hintergrund, auch in der Vorschau:** `mix` schreibt die Lautstärke der Musik in den Clip. Vorher spielte die Vorschau in Studio die Musik viel lauter als der fertige Film.
- Stellst du die Lautstärke der Musik in Studio selbst ein, gilt dein Wert auch im fertigen Film.

### Behoben

- Befehle brachen mit „project changed while …“ ab, wenn Studio im selben Moment etwas speicherte. Sie warten jetzt kurz und lesen neu.
- `listen` für einen Ausschnitt überschrieb die Antwort für den ganzen Film.

## [0.9.5] – 2026-11-13

### Geändert

- Unter „Neuer Film“ steht direkt über dem Prompt, wohin er gehört: in Claude Code, ChatGPT Codex oder Google Antigravity.
- Alle Auswahllisten haben denselben Pfeil wie das Feld „Länge“.

### Behoben

- Die Auswahllisten schnitten ihren Text weit vor dem Pfeil ab, etwa bei „16:9, quer (YouTube)“. Passt ein Text wirklich nicht, endet er jetzt mit „…“.

## [0.9.4] – 2026-11-13

### Neu

- **Google Cloud findet ein passendes Projekt:** Lehnt Google deine Anmeldung für ein Projekt ab, sucht „Prüfen“ unter deinen anderen Projekten die, in denen es funktioniert, und bietet sie mit einem Klick an.

### Geändert

- README, Startseite und Handbuch sagen klarer, wie es gedacht ist: Superint Video schreibt den Prompt, du kopierst ihn in deinen Coding-Agenten, und der baut den Film, während du zuschaust oder im Hintergrund.
- Nach „Prompt kopieren“ steht unter dem Prompt, was als Nächstes kommt.
- Name und Version stehen oben in der Mitte.
- „Erneut prüfen“ erscheint in der Einrichtung nur, solange etwas offen ist, und sagt, was es tut.
- Der Feinschliff heißt jetzt „Visueller Qualitäts-Feinschliff vor dem Render“.

### Behoben

- Die Prüfung von Google Cloud sprach von einem API-Schlüssel, obwohl die App mit deiner Google-Anmeldung fragte. Jetzt nennt sie die Anmeldung, das Projekt und den Grund der Ablehnung.

## [0.9.3] – 2026-11-13

### Behoben

- Benutzen mehrere Clips dieselbe Szene und scheitern alle, nennt die Meldung jetzt immer den ersten Clip, nicht den, der zufällig zuerst fertig war.
- Ein Fehler, den eine Szene schon beim Laden meldet, beginnt nicht mehr mit einem doppelten „Error:“.

## [0.9.2] – 2026-11-13

### Neu

- **Installer:** `Superint-Video-Setup.exe` installiert die App mit zwei Klicks und ohne Adminrechte. Dazu kommen ein Symbol auf dem Desktop, ein Eintrag im Startmenü und „Deinstallieren“ in den Windows-Einstellungen. Für ein Update installierst du einfach drüber. Das ZIP gibt es weiterhin.
- **Desktop und Startmenü in der Einrichtung:** Wer das ZIP nutzt, legt die App mit „Auf den Desktop legen“ dorthin. Zeigt eine Verknüpfung auf eine ältere Kopie, erneuert die Einrichtung sie.
- **API-Schlüssel aus einer `.env` übernehmen:** Liegen Schlüssel unverschlüsselt in einer `.env`-Datei, holt „In die App übernehmen“ sie verschlüsselt in die App und legt die Datei in den Papierkorb.

### Geändert

- Die README ist kurz und für alle gedacht: was du brauchst, Installieren, erster Film, häufige Fragen. Technisches steht in [docs/ENTWICKLER.md](docs/ENTWICKLER.md).
- Dieser Versionsverlauf ist gekürzt und folgt Keep a Changelog.
- Der Build räumt ältere Pakete aus `dist\` weg.

### Behoben

- Der Starter `Superint Video.exe` lief unsichtbar weiter, solange Chrome offen war, und sperrte dabei seine eigene Datei.
- Wer die App aus einer anderen Kopie startete, etwa nach einem Update in einem neuen Ordner, sah die alte, noch laufende App. Jetzt löst die gestartete App die laufende ab.

## [0.9.1] – 2026-11-13

### Behoben

- Studio und App endeten, wenn die Desktop-App des Coding-Agenten sich schloss oder aktualisierte. Jetzt laufen sie weiter, und ein Studio kommt an seiner alten Adresse zurück.
- Die App beendete sich, obwohl ihre Seite hinter anderen Fenstern noch offen war.

### Geändert

- `app --stop` beendet auch die Studios, damit ein Update das Programm ersetzen kann. Beim nächsten Start holt die App sie zurück.

## [0.9.0] – 2026-11-13

### Neu

- **Echtes HTML im Canvas:** Szenen schicken echte Oberflächen durch Shader, etwa einen Bildschirm im Raum mit Schärfentiefe. Auch die Miniaturwelt zeigt so Bildschirme, Briefe und Zeitungen.
- Fehlermeldungen der App sind verständlich und auf Deutsch und Englisch. Ein Fehler in einer Szene nennt Szene, Meldung und Stelle im Code.

### Geändert

- Lehnt ein Anbieter eine Anfrage ab, nimmt Superint Video den nächsten eingerichteten Weg, statt stehen zu bleiben.

### Behoben

- Die App beendete sich nach langem Ruhezustand des Computers.

## [0.8.0] – 2026-11-13

### Neu

- **Filme ohne API-Schlüssel:** Nötig sind nur ein Coding-Agent, Chrome und FFmpeg.
- **Eigene Stimme:** Im Studio Absatz für Absatz einsprechen oder eine Audiodatei geben, auch über den fertigen Film.
- Unter „Neuer Film“ wählst du „KI-Stimme“, „Eigene Stimme“ oder „Ohne Stimme“.

### Geändert

- Jedes MP4 hat eine Tonspur, notfalls eine stille.
- Chrome DevTools MCP wird ohne Nutzungsdaten und ohne Trace-Adressen eingerichtet.

## [0.7.1] – 2026-11-12

### Behoben

- Einstellungen und Schlüssel liegen jetzt in `%USERPROFILE%\.superint-video`. Vorher bekam jede Desktop-App, die Superint Video startete, ihre eigene Kopie davon.

## [0.7.0] – 2026-11-12

### Neu

- Feinschliff in ein bis drei Runden vor jedem Render, jede mit frischen Augen.
- Stil-Karten zeigen ein 16:9-Bild, das langsam zwischen Standbildern wechselt. Die mitgelieferten Stile haben eigene Vorschaubilder.

## [0.6.1] – 2026-11-12

### Geändert

- Gebaut mit Node.js 26.13.1 LTS, npm 12.2.2, Rust 1.100.0, Vite 8 und TypeScript 7.

## [0.6.0] – 2026-11-12

### Neu

- Die Einrichtung zeigt, bei welchem Coding-Agenten Chrome DevTools MCP fehlt, und gibt ihm die Anleitung.
- Stimmen für Gemini und ElevenLabs wählst du aus einer Liste.

## [0.5.0] – 2026-11-12

### Neu

- Einen eigenen Stil aus bis zu 12 Bildern und einer Beschreibung erstellen, oder aus einem fertigen Film.
- Einen Film als Vorlage für einen neuen nutzen oder duplizieren.
- Ein eigenes Modell für neue Stile wählen.

## [0.4.0] – 2026-11-12

### Neu

- „Neuer Film“ wählt Stil, Länge und Sprache passend zum Thema, aus 46 Sprachen.
- Diktieren statt tippen, mit Google, OpenAI oder OpenRouter.
- Google Cloud (auch mit Google-Anmeldung) und OpenAI als weitere Anbieter, und eigene Modelle wählen.
- Google Antigravity als Coding-Agent.
- Die Schrift eines ganzen Films ändern. Der Coding-Agent bedient alles, was Studio kann (`edit`, `models`, `fonts`).
- Texte direkt im Vorschaubild ändern.

### Geändert

- Die Startseite ist neu geordnet: Neuer Film, Stile, Filme. Die Einrichtung ist eine eigene Seite.
- Bereit für Open Source: englische README, Sicherheitsrichtlinie, Vorlagen für Issues und Pull Requests.

### Behoben

- Earshot wird von GitHub installiert. Auf PyPI gehört der Name einem anderen Projekt.

## [0.3.0] – 2026-11-12

### Neu

- Stil `launch` für Launch-Filme: die echte Oberfläche des Produkts in Code, Musik im Takt, ein Schlussbild.

### Geändert

- Die Versionsgeschichte des Repositorys beginnt neu. Ältere Klone werden neu geklont.

## 0.2.0 – 2026-11-12

### Neu

- **Die App:** Startseite auf Deutsch und Englisch, Einrichtung mit einem Knopf je Zeile, verschlüsselte API-Schlüssel, Filme an einem festen Ort, Stile als Datei.
- Werkzeug, Ablauf und Look getrennt: die Ablauf-Skills `superint-explainer` und `superint-launch`, der Ton-Skill `superint-audio` und die Stile `flat-explainer`, `miniature-3d` und `blank`.
- Studio zeigt die Arbeit des Coding-Agenten und jeden Render live.
- Die Befehle `polish` und `listen`.
- Schnellerer Export mit mehreren Browsern gleichzeitig, HEVC als Standard.

## 0.1.0 – 2026-10-09

### Neu

- Erste Version: eine Rust-CLI und Studio im Browser für HTML-Szenen, Timeline, Prüfen, Snapshots und MP4-Export über Chromium und FFmpeg.

[0.23.0]: https://github.com/marlonka/superint-video/releases/tag/v0.23.0
[0.22.3]: https://github.com/marlonka/superint-video/releases/tag/v0.22.3
[0.22.2]: https://github.com/marlonka/superint-video/releases/tag/v0.22.2
[0.22.1]: https://github.com/marlonka/superint-video/releases/tag/v0.22.1
[0.22.0]: https://github.com/marlonka/superint-video/releases/tag/v0.22.0
[0.21.1]: https://github.com/marlonka/superint-video/releases/tag/v0.21.1
[0.20.0]: https://github.com/marlonka/superint-video/releases/tag/v0.20.0
[0.19.0]: https://github.com/marlonka/superint-video/releases/tag/v0.19.0
[0.18.0]: https://github.com/marlonka/superint-video/releases/tag/v0.18.0
[0.17.0]: https://github.com/marlonka/superint-video/releases/tag/v0.17.0
[0.16.0]: https://github.com/marlonka/superint-video/releases/tag/v0.16.0
[0.15.3]: https://github.com/marlonka/superint-video/releases/tag/v0.15.3
[0.15.2]: https://github.com/marlonka/superint-video/releases/tag/v0.15.2
[0.15.1]: https://github.com/marlonka/superint-video/releases/tag/v0.15.1
[0.15.0]: https://github.com/marlonka/superint-video/releases/tag/v0.15.0
[0.14.0]: https://github.com/marlonka/superint-video/releases/tag/v0.14.0
[0.13.0]: https://github.com/marlonka/superint-video/releases/tag/v0.13.0
[0.12.0]: https://github.com/marlonka/superint-video/releases/tag/v0.12.0
[0.11.3]: https://github.com/marlonka/superint-video/releases/tag/v0.11.3
[0.11.2]: https://github.com/marlonka/superint-video/releases/tag/v0.11.2
[0.11.1]: https://github.com/marlonka/superint-video/releases/tag/v0.11.1
[0.11.0]: https://github.com/marlonka/superint-video/releases/tag/v0.11.0
[0.10.0]: https://github.com/marlonka/superint-video/releases/tag/v0.10.0
[0.9.5]: https://github.com/marlonka/superint-video/releases/tag/v0.9.5
[0.9.4]: https://github.com/marlonka/superint-video/releases/tag/v0.9.4
[0.9.3]: https://github.com/marlonka/superint-video/releases/tag/v0.9.3
[0.9.2]: https://github.com/marlonka/superint-video/releases/tag/v0.9.2
[0.9.1]: https://github.com/marlonka/superint-video/releases/tag/v0.9.1
[0.9.0]: https://github.com/marlonka/superint-video/releases/tag/v0.9.0
[0.8.0]: https://github.com/marlonka/superint-video/releases/tag/v0.8.0
[0.7.1]: https://github.com/marlonka/superint-video/releases/tag/v0.7.1
[0.7.0]: https://github.com/marlonka/superint-video/releases/tag/v0.7.0
[0.6.1]: https://github.com/marlonka/superint-video/releases/tag/v0.6.1
[0.6.0]: https://github.com/marlonka/superint-video/releases/tag/v0.6.0
[0.5.0]: https://github.com/marlonka/superint-video/releases/tag/v0.5.0
[0.4.0]: https://github.com/marlonka/superint-video/releases/tag/v0.4.0
[0.3.0]: https://github.com/marlonka/superint-video/releases/tag/v0.3.0
