# Erklärfilm im Miniatur-Look

Ein Erklärfilm im Look von „Videos aus Code“: eine fotografische Miniaturwelt, ganz aus Code gerechnet, ein Ort, durch den die Kamera fährt, Dinge, die von selbst handeln, keine Menschen. Ändere nur die Zeilen im Kasten **Eingaben** und schicke den ganzen Block ab.

Das Rendern dauert bei sechs Minuten Film rund eine halbe Stunde, das Bauen deutlich länger: Jeder Raum ist viel Code. Das lohnt sich für Filme, die länger halten sollen.

````text
Nutze die Skills superint-video, superint-explainer und superint-miniature und produziere einen Film.

## Eingaben
THEMA:       <Thema oder Frage>
BOTSCHAFT:   <der eine Satz, den der Film vertritt und den man danach weitererzählt>
LÄNGE:       ca. 3 min            # Richtwert: die Stimme bestimmt die Länge, nie kürzen, nur um sie zu treffen
SPRACHE:     de
ORT:         <optional: Haus, Schiff, Fabrik, Uhrwerk ... sonst wählst du>
REFERENZEN:  <optional: Fotos für die erste Nahaufnahme, an denen du dich misst>
MUSS:        <optional: was unbedingt vorkommen muss>
VERMEIDEN:   <optional: was nicht vorkommen darf>
STOPPS:      keine                # keine | concept, script, frames, contact
ORDNER:      <optional: leer lassen = dein Filmordner aus der Einrichtung>

## Anspruch
Die erste Einstellung hält als Foto stand. Jeder Raum ist ein echter Schritt des Themas, und man sieht ihn dabei, wie er ihn tut. Stimme die Bewegung auf den Sprechertext ab. Ohne Stimme bestimmt die Lesezeit den Rhythmus. Was ich hier sage, kommt nicht wörtlich in den Film, weder als Stimme noch im Bild.

## Arbeitsweise
- Lege das Projekt mit `superint-video new` an (`--preset miniature-3d --workflow superint-explainer`) und arbeite den Ablauf ab.
- Entscheide Gestaltungsdetails selbst. Warte bei den vereinbarten STOPPS oder wenn eine fehlende Angabe das Ergebnis wesentlich verändern würde.
- Prüfe am selben Objekt die Totale und die Nahaufnahme. Achte auf Maßstab, Bodenkontakt und die Schärfe während der Kamerafahrt.
````
