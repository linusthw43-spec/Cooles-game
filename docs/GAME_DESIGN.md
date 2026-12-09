# AFTERLIGHT — Game Design Dokument

Status: **verbindlich** (v1.0). Dieses Dokument beschreibt das Spiel, das gebaut wird. Die technische Umsetzung steht in `docs/ARCHITECTURE.md`; die dort festgelegten Bezeichner (ids) sind identisch mit den hier in `code-schrift` genannten. Alle Zahlen sind Startwerte für das Balancing und liegen als Daten vor (`content/city/balance.ts` und die Inhaltstabellen), nie verstreut im Code.

Abschnitte mit dem Zeichen **⚠ SPOILER** enthalten die Auflösung der Geschichte.

---

## 0. Auf einen Blick

| | |
|---|---|
| Genre | 3D-Aufbauspiel mit Erkundung und Geschichte, für Android (Hoch- und Querformat), offline spielbar |
| Schauplatz | **Nimmernacht**, eine futuristische Küstenstadt, die vor 31 Jahren in einer einzigen Nacht dunkel wurde (»das Verlöschen«) |
| Rolle | **Lichtwart** oder **Lichtwartin**: Du entzündest ein altes Leuchtfeuer und holst die Stadt Licht für Licht zurück |
| Signaturmechanik | **Licht** ist Territorium, Versorgungsnetz, Bildsprache und Thema der Geschichte zugleich |
| Spieltag | 10 Minuten (Tag 5:30 · Dämmerung 0:30 · Nacht 3:30 · Morgengrauen 0:30) |
| Güter | 8 Lagergüter, dazu Energie (Fluss), Wissen, Datenkerne (Schlüsselfund) und Funken (Aktivitätswährung) |
| Bevölkerung | 12 → 1 400 Bewohner über die Geschichte |
| Stadt | 7 Bezirke auf einer zusammenhängenden Karte (128 × 128 Felder), 53 baubare Gebäudetypen mit bis zu 3 Ausbaustufen, 21 Wahrzeichen mit je zwei Bestimmungen, 7 Großprojekte |
| Forschung | 53 Knoten in 6 Zweigen (»Wiederfinden«) |
| Expeditionen | 48 verfasste Orte, 40 Ereignisse, 8 Spezialisten, 62 verfasste Echos, danach endlose Ringe mit erzeugten Orten |
| Geschichte | Prolog + 7 Kapitel, 4 Enden, danach Endlosspiel und »Neue Wache« (Vermächtnis) |
| Umfang | etwa 22 Stunden aktives Spiel über etwa 18 Tage für die Geschichte; danach Monate an Zielen |
| Geschäftsmodell | Keine Werbung, keine Käufe, keine Wartezeit-Energie, keine Online-Pflicht |

---

## 1. Vision und Säulen

**AFTERLIGHT ist ein Aufbauspiel, in dem man eine tote Stadt nicht ersetzt, sondern zurückholt.** Man beginnt mit einem Unterschlupf an einem einzigen wieder entzündeten Leuchtfeuer inmitten eines violetten Nebels. Am Ende leuchtet eine Metropole, die in jedem Spielstand anders aussieht. Unterwegs erfährt man, warum es dunkel wurde, und muss entscheiden, was das Licht eigentlich schuldig ist.

Fünf Säulen tragen jede Designentscheidung:

1. **Licht ist alles.** Gebäude arbeiten nur im Lichtnetz. Licht drängt den Dämmer zurück und enthüllt Ruinen. Licht kostet Energie, nachts mehr. Der Fortschritt ist in jedem Nachtbild ablesbar.
2. **Zurückgewinnen statt planieren.** Die Stadt ist schon da: Straßen, Ruinen, Wahrzeichen. Man räumt, birgt, restauriert und baut dazwischen. Jede Ruine ist eine Entscheidung zwischen Material und Erinnerung.
3. **Entdecken treibt den Aufbau.** Bewohner, Baupläne, Datenkerne, Echos und neue Bezirke kommen ausschließlich aus Expeditionen und aus dem, was das Licht freilegt. Die Stadt bestimmt, wie weit man gehen kann; die Funde bestimmen, was man bauen kann.
4. **Eine Geschichte, die die Spielhandlung umdeutet.** Das Rätsel des Verlöschens wird in sieben Schichten aufgelöst. Die letzte Entscheidung ist moralisch offen und hat vier Enden.
5. **Respekt vor der Zeit der Spielenden.** Nichts verfällt, niemand stirbt, Abwesenheit schadet nie. Spielen erzeugt Tempo; Warten wird nie verkauft.

---

## 2. Was AFTERLIGHT außergewöhnlich macht

- **Ein dunkles Spiel, das heller wird.** Der Bildschirm beginnt als ein bernsteinfarbener Punkt in blaugrünem Nebel. Jede Lichtquelle schiebt eine sichtbare Welle hinaus, Laternen springen der Reihe nach an, Fenster gehen an. Der stärkste Moment des Spiels ist immer die nächste Nacht.
- **Die Nacht ist kein Strafsystem.** Sie kostet mehr Licht, aber sie zahlt auch: Kondensatoren liefern mehr, Funken fallen reichlicher, am Saum des Lichts erscheinen Saumlichter und Echos. Spätere Technik macht die Nacht Schritt für Schritt ungefährlich; das ist zugleich die erzählerische Wendung.
- **Der Nebel ist kein Feind.** (Mehr dazu im Spoiler-Teil.) Es gibt keine Monster, keine Angriffe, keinen Verlust. Die Spannung kommt aus Planung, Entdeckung und Bedeutung.
- **Jede Stadt ist ein Unikat.** Vorkommen und Ruinen werden pro Spielstand gewürfelt; 21 Wahrzeichen haben je zwei Bestimmungen; jeder Bezirk bekommt eine von drei Prägungen; Lichtfarben, Erlasse, Bräuche, Mitbringsel von Expeditionen und das gewählte Ende formen das Stadtbild.
- **Echos sind Menschen.** Das Sammelbuch ist kein Trophäenschrank, sondern ein Verzeichnis von Stimmen. Der Endlosmodus kann nie »leer« werden, weil es immer noch jemanden gibt, den es sich zu finden lohnt.
- **Alles aus Code.** Keine einzige Bild- oder Tondatei: Gebäude sind prozedurale Geometrie, Fenster und Nebel sind Shader, Musik und Klänge entstehen im Synthesizer. Das ergibt einen eigenen, klaren Stil.

---

## 3. Welt und Prämisse (spoilerfrei)

**Nimmernacht** war eine Küstenmetropole an einer Flussmündung, zuletzt 4,1 Millionen Lebende. Ein Ring aus Orbitalspiegeln, der **Kranz**, und ein Lichtschleier am Himmel, der **Schirm**, schafften die Nacht für 142 Jahre ab: die »Goldene Stunde« hörte nie auf. Die Wörter »Abend« und »Gute Nacht« gerieten außer Gebrauch. Der Wahlspruch der Stadt, in den Sockel des ersten Leuchtfeuers geschrieben, lautete: **»Niemand verlischt.«**

Am 17. Nebelung des Jahres 142 gingen die Lichter aus, Bezirk für Bezirk, und ein Nebel stieg auf: **der Dämmer**. Die Überlebenden zogen in den Wochen danach nach Süden (»der Auszug«). Wenige blieben.

Heute, **im Jahr 31 nach dem Verlöschen**, zündet jemand am Wartungshof das **Altfeuer 7** an, eines von zwölf autonomen Notfeuern, die »für den Tag, an dem das Netz schweigt« gebaut und nie gebraucht wurden. Wer das Feuer hält, ist nach altem Recht der Lichtwart. Das bist du.

| Begriff | Bedeutung |
|---|---|
| **der Dämmer** | Der Nebel über der Stadt. Er schluckt ungerichtete Energie (Maschinen schlafen in ihm), weicht aber vor dem gebündelten Licht der Leuchtfeuer. Wer zu lange darin steht, hört fremde Erinnerungen und verliert Zeit (»verdämmern«). Er ist nie tödlich. |
| **der Saum** | Der Rand des eigenen Lichts. Dort verdichtet sich der Dämmer kurz zu Umrissen (**Schemen**) und zu **Echos**. |
| **Echo** | Ein Bruchstück Erinnerung: eine Stimme, ein Schriftstück, eine Aufzeichnung. Echos erzählen die Geschichte und geben Wissen. |
| **Leuchtfeuer / Altfeuer** | Das eigene Feuer am Wartungshof und die Notfeuer der anderen Bezirke. Sie sind die Wurzeln des Lichtnetzes. |
| **Docht** | Eine Stimme im Leuchtfeuer: ein Splitter der alten Stadt-KI, der sich an fast nichts erinnert. |
| **Splitter** | Sieben Bruchstücke der Stadt-KI, verstreut in der Stadt, jedes in einer 31 Jahre alten Schleife gefangen. |
| **Gebliebene, Glutleute, die Stillen, Kiepenleute** | Die, die geblieben sind: die Sturen und Wartenden; die Leute der Unterstadt mit ihrem Glutlicht; eine Gemeinschaft in der Wabe, die kein Licht »über Kerzenhöhe« duldet; die Händler, die durch den Nebel gehen. |
| **Dunkelgeborene** | Ihre Kinder. Sie finden die Dunkelheit normal und die Sterne schön und sagen »Gute Nacht«, ohne nachzudenken. |
| **Kerzen** | Alte Maßeinheit für Licht (und für die Stärke der KI). |

Ton: ruhig, konkret, warm, mit trockenem Humor. Keine Gewalt, keine Verzweiflung um ihrer selbst willen.

---

## 4. Kernschleifen

### 4.1 Minute für Minute (30–90 Sekunden pro Takt)

1. **Ausgeben:** etwas platzieren oder ausbauen (ein üblicher Kauf kostet 1–5 Minuten Einkommen).
2. **Licht:** Eine neue Quelle schiebt das Licht hinaus oder macht es heller. Die Welle ist sofort sichtbar.
3. **Enthüllen:** Aus dem Dunkel treten Trümmer, eine Ruine, ein Vorkommen, ein Echo oder eine Dämmerquelle.
4. **Entscheiden:** räumen, bergen oder restaurieren; das Licht anders führen.
5. **Expedition:** Etwa alle 4–6 Minuten meldet sich ein Trupp mit einem Ereignis und einer Wahl mit Risiko.
6. **Funken:** Alles Genannte bringt Funken, die man für einen Schub ausgibt. Dann von vorn.

| Handlung | Häufigkeit (mittleres Spiel) |
|---|---|
| Bau- oder Ausbauentscheidung | alle 60–90 s |
| Lichtvorstoß | alle 5–8 min (im Prolog und Kapitel 1 alle 1–2 min) |
| Tag-Nacht-Wechsel | alle 10 min, etwa 10 s Aufmerksamkeit |
| Rangaufstieg oder Kapitelschritt | alle 20–45 min |
| Irgendeine Entdeckung oder Freischaltung | im Schnitt alle 3 Minuten |

### 4.2 Sitzung (10–20 Minuten)

- **Ankommen:** Ein Tipp sammelt die Rücklage ein; wartende Expeditionsereignisse entscheiden; Rückkehrer auspacken.
- **Spielen:** auf das angeheftete Ziel sparen, ein- bis zweimal das Licht vorschieben, ein bis zwei Nächte erleben.
- **Gehen:** drei Vorfreude-Haken setzen: eine lange Expedition, einen Dauerauftrag am Großprojekt, eine Forschungswarteschlange. Gehen erzeugt nie eine Pflicht; nichts verfällt.

### 4.3 Woche

Ein Kapitel dauert 2–4 Tage. Jedes Kapitel bringt **einen Bezirk mit einer veränderten Grundregel, ein neues Gut oder eine neue Kette, ein neues System, ein Großprojekt, das die Silhouette verändert, und eine umgestoßene Gewissheit in der Geschichte**.

### 4.4 Funken (Aktivitätswährung)

Funken sind das Gegenteil eines Energie-Timers: **Wer spielt, wird schneller.** Sie lassen sich nicht kaufen und entstehen nicht von selbst.

| Verdienen | Funken | Ausgeben | Kosten | Wirkung |
|---|---|---|---|---|
| 10 neu enthüllte Felder | +1 | **Sofortbau** | 1 je 6 s Restzeit | Bau oder Ausbau sofort fertig |
| Trümmer per Tipp geräumt | +1 | **Schub** | 6 | ein Gebäude ×2 Ertrag für 120 s (höchstens 2 gleichzeitig) |
| Gebäude platziert / ausgebaut | +1 / +2 | **Eilmarsch** | 10 | −25 % Restzeit einer Expedition (einmal je Expedition) |
| Ereignis entschieden | +3 | **Lichtpuls** | 15 | ein Bezirk: alle Quellen +1 Radius, Dämmerdruck gesenkt, 45 s |
| Expedition zurück | +4 + Stufe | | | |
| Forschung fertig / Echo gelesen | +4 / +3 | | | |
| Saumlicht eingesammelt | +3 | | | |
| Kapitelschritt oder Rangaufstieg | +10 | | | |
| Dämmerflut ohne Abdunkeln überstanden | +15 | | | |

Nachts zählt jeder Gewinn ×1,25. Obergrenze 40, +5 bei den Rängen 4, 9, 14, 19, 24, 29 (→ 70). Erwartung: 2–3 Funken pro aktiver Minute, das entspricht etwa +5–10 % Einkommen.

---

## 5. Die Uhr

| Phase | Dauer | Solarertrag | Lichtbedarf φ | Besonderes |
|---|---|---|---|---|
| Tag | 330 s | 100 % | 1,00 | — |
| Dämmerung | 30 s | 50 % | 1,25 | Nachtprognose (»Die Speicher reichen bis …«); Saumlichter erscheinen |
| Nacht | 210 s | 0 % | 1,50 | Kondensator +25 %, Funken ×1,25, beleuchtete Fenster, Wind stärker |
| Morgengrauen | 30 s | 50 % | 1,25 | Saumlichter erscheinen |

- Es gibt eine Uhr, keinen Zeitraffer. Pause gibt es im Menü und im Fotomodus.
- Die ersten drei Nächte eines Spielstands sind sanfter (φ = 1,25).
- Windfänger liefern tags 80 %, in der Dämmerung 120 %, nachts 130 %. Gezeitenturbinen schwanken mit zwei Gezeiten pro Spieltag zwischen 40 % und 160 %.
- Die Simulation rechnet mit 4 Schritten pro Sekunde; alle Raten in diesem Dokument gelten **pro Minute**.

---

## 6. Das Lichtnetz

### 6.1 Feldmodell

Jede Lichtquelle stempelt ganzzahlige Beiträge auf das Feldraster: **3** im Kernradius, **2** im hellen Radius, **1** im Zwielichtradius (euklidisch). Beiträge addieren sich; Dämmerquellen ziehen ab.

| Summe | Stufe | Gebäudeleistung | Wohnen |
|---|---|---|---|
| ≤ 0 | **Dämmer** (dunkel) | 0 % (pausiert, wird nie beschädigt) | Bewohner arbeiten nicht, Abzug bei der Zuversicht |
| 1 | **Zwielicht** | 70 % | Komfort −1 |
| 2–3 | **Hell** | 100 % | — |
| ≥ 4 | **Strahlend** | 115 % | Komfort +1 |

- Überlappung lohnt sich: zwei Zwielichtringe ergeben Hell, zwei helle Zonen Strahlend.
- Gebäude brauchen auf ihrem Mittelfeld mindestens Zwielicht. Bauen kann man nur auf enthüllten, geräumten Feldern, deren Mittelfeld im Licht liegt.
- Was einmal enthüllt wurde, bleibt auf der Karte sichtbar, auch wenn das Licht dort wieder ausgeht.
- Der Rand hat eigene Nutzer: Der **Pilzkeller** bevorzugt Zwielicht (100 % im Zwielicht, 85 % in Hell, 70 % in Strahlend). **Kondensatoren** liefern nachts +25 % und in einer Dämmerflut das Doppelte.
- Licht reicht nie in einen Bezirk, der noch nicht geöffnet ist.

### 6.2 Lichtquellen

| id | Name | Fläche | Kern (3) | Hell (2) | Zwielicht (1) | Energie | Kosten | Freischaltung |
|---|---|---|---|---|---|---|---|---|
| `leuchtfeuer` St. 1 | Leuchtfeuer (Altfeuer 7) | 3×3 | – | 4 | 6 | erzeugt +5 | – | Start |
| St. 2 | | | – | 5 | 7 | +8 | Großprojekt K1 | |
| St. 3 | | | 2 | 6 | 8 | +12 | Großprojekt K3 | |
| St. 4 | | | 3 | 8 | 10 | +18 | Großprojekt K4 | |
| St. 5 | | | 4 | 10 | 12 | +25 | Großprojekt K6 | |
| `altfeuer` | Altfeuer eines Bezirks (6 Stück) | 3×3, fest | 2 | 6 | 8 | erzeugt +6 | 1. Stufe des Bezirks-Großprojekts | – |
| `lichtmast` | Lichtmast | 1×1 | – | 1 | 3 | 1,5 | 15 Sc | Start |
| `lichtrelais` | Lichtrelais | 1×1 | – | 3 | 5 | 4 | 12 Bt + 6 Lg | Forschung `li2` |
| `lichtbogenturm` | Lichtbogenturm | 2×2 | 2 | 6 | 8 | 12 | 20 Le + 8 Ph | Forschung `li5` |
| `lichtquell` | Lichtquell (versiegelte Dämmerquelle) | 1×1, fest | 1 | 2 | 3 | erzeugt +6 | Versiegeln | – |
| `zehrlampe` | Zehrlampe (höchstens 3) | 1×1 | – | 4 | 6 | 0 | 20 Bt | Ereignis »Die Zehrlampe« |

- Ein **Lichtmast lässt sich an Ort und Stelle zum Lichtrelais umbauen** (Kosten des Relais abzüglich der Hälfte des Mastes). Das verhindert Mastenwälder im späten Spiel.
- Helle Felder je Energie: Mast 3,3 · Relais 7,3 · Bogenturm 9,4. Größere Quellen sind immer effizienter.
- **Das Leuchtfeuer geht nie aus und erzeugt immer Energie.** Es gibt keinen Zustand, in dem das Spiel verloren ist.

### 6.3 Verbindung

- Wurzeln des Netzes sind das Leuchtfeuer, entzündete Altfeuer und Lichtquelle. Sie versorgen sich selbst.
- Jede andere Quelle ist aktiv, wenn sie mit Energie versorgt ist und auf einem Feld steht, das von einer bereits aktiven Quelle mindestens Zwielicht erhält. So entsteht eine Kette vom Feuer nach außen; die **Netztiefe** einer Quelle ist ihre Entfernung zur Wurzel in Kettengliedern.
- Die Lichtansicht (Overlay) zeichnet die vier Stufen als Höhenlinien und die Kette als wandernde Lichtpulse auf den Straßen.
- Bezirke, die durch die Magnetbahn verbunden sind, erhalten je +5 % Leistung, Expeditionen −30 % Reisezeit.

### 6.4 Energie, Nacht und Dämmerdruck

```
Bedarf(Quelle) = Grundbedarf × Dämmerdruck(Bezirk) × φ(Phase) × Forschung × Zustand
                 Zustand: Voll 1 · Gedimmt 0,4 · Aus 0
Dämmerdruck    = Grunddruck(Bezirk) × (1,25 − 0,5 × Anteil beleuchteter Felder) × (Dämmerflut ? 4/3 : 1)
Speicherbedarf ≈ 5 × max(0, Nachtbedarf − nachtfeste Erzeugung)        (Faustregel in Ladung)
```

- Je mehr von einem Bezirk beleuchtet ist, desto geringer sein Druck: 0 % beleuchtet → ×1,25, 100 % → ×0,75. **Einen Bezirk zu vollenden wird belohnt, nicht besteuert.**
- Energie ist ein Fluss (E). Überschuss lädt **Speicherbänke** (Ladung, 90 % Wirkungsgrad), Mangel entlädt sie.
- **Rückzug bei Mangel** (deterministisch, automatisch): Sind die Speicher leer, werden Quellen in der Reihenfolge »tiefste zuerst« erst gedimmt (Radius −2, höchstens Zwielicht), dann abgeschaltet, bis die Erzeugung reicht. Quellen, die dadurch ihren Halt verlieren, sind »getrennt«. Wurzeln sind ausgenommen. Reicht es dann immer noch nicht, laufen Betriebe im Sparbetrieb (anteilig, mindestens 25 %). Sobald wieder Energie da ist, kehrt das Licht Schritt für Schritt zurück. **Dunkelheit pausiert, sie zerstört nie.**
- **Nachtschaltung** (Forschung `li1`), eine Einstellung für die ganze Stadt: *Halten* (alles voll, Rückzug nur bei Mangel) · *Sparen* (Quellen ab Netztiefe 2 nachts gedimmt) · *Notlicht* (alle Quellen außer den Wurzeln nachts gedimmt).
- Vor jeder Dämmerung meldet die **Nachtprognose**, ob die Speicher reichen und was sonst gedimmt wird.
- Licht macht in Kapitel 1 etwa 73 % des Energiebedarfs aus und in Kapitel 7 noch etwa 43 %. Energie *ist* Licht.

**Durchgerechnete Nacht (Bezugsstadt Kapitel 2):** Tagbedarf 167 E (Licht 97, Betriebe 70), Nachtbedarf 215 E, nachtfeste Erzeugung 58 E. Lücke 157 E → 157 × 4,5 min / 0,9 ≈ 785 Ladung → zwei Speicherbänke Stufe 2. Dafür nötig am Tag: (167 − 58) + 785 / 5,5 ≈ 252 E Solar, also etwa 26 Solarsegel gemischter Stufe. »Sparen« auf dem äußeren Drittel nimmt etwa 25 E aus der Nacht (−125 Ladung).

### 6.5 Erscheinungen des Dämmers (erst Gelegenheit, dann milde Last)

**Dämmerquellen** (14 Stück, Stärke 1–3)
- Ziehen im Radius 3 ihre Stärke ab, ab Stärke 2 zusätzlich 1 im Radius 5.
- **Versiegeln** (Forschung `li3`): das Feld der Quelle zwei volle Spieltage lang ununterbrochen Strahlend halten, Nächte eingeschlossen.
- Lohn: Die Quelle wird zum **Lichtquell** (+6 E, eigenes Licht), dazu 1 Datenkern, 1 Echo und +60 Leuchtkraft.
- Verteilung: Laternenviertel 1, Sohle 3, alle anderen Bezirke je 2.

**Dämmerflut** (ab Kapitel 2)
- Alle 5–8 Spieltage, nie während man fort ist, einen Tag im Voraus angekündigt.
- In dieser Nacht steigt der Druck auf das 4/3-Fache (zusammen mit φ also Faktor 2,0). Kondensatoren liefern doppelt.
- Danach liegt **Treibgut** am Saum: 3–6 Fundpunkte zum Antippen.
- Ohne jedes Abdunkeln überstanden: +15 Funken und Zuversicht +5 für einen Tag. Überrollt: Der Rand pausiert für die Nacht, Zuversicht −3 für einen Tag. Sonst nichts.

**Saumlichter**
- In jeder Dämmerung und in jedem Morgengrauen erscheinen 1–3 Lichtpunkte am Saum. Antippen bringt +3 Funken und mit 35 % Wahrscheinlichkeit ein Alltags-Echo, sonst eine Kleinigkeit an Material.
- Wer sie liegen lässt, verliert nichts. Zur selben Zeit stehen am Saum **Schemen**: stille Umrisse, die immer zu den beleuchteten Fenstern schauen.

**Zehrlicht** (freiwillige Versuchung, ab Kapitel 4)
- Zehrlampen leuchten umsonst und hell. Was sie beleuchten, wird **Blassland**: entfärbt, ohne Grün, ohne Saumlichter und ohne Echos, für immer. Wohnungen im Blassland haben Komfort −1.
- Das Spiel verbietet sie nie und sperrt kein Ende. Was sie wirklich kosten, versteht man in Kapitel 5.

---

## 7. Ressourcen und Ketten

Kürzel in allen Tabellen: **Sc** Schrott · **Wa** Wasser · **Na** Nahrung · **Bt** Bauteile · **Lg** Lichtglas · **Le** Legierung · **Ph** Photonik · **Kz** Kernzellen · **Wi** Wissen · **DK** Datenkern · **E** Energie (Fluss) · **Z** Zuversicht · **LK** Leuchtkraft.

| id | Gut | Stufe | Herkunft | Hauptverbrauch | Ab |
|---|---|---|---|---|---|
| `schrott` | Schrott | 0 | Bergungshof (an einer Schrotthalde), Demontagewerk, Trümmer, Ruinen, Expeditionen | alles; Brennstoff der Brennkammer | Prolog |
| `wasser` | Wasser | 0 | Kondensator, Wasserwerk | Bewohner 0,10/min, Anbau, Glashütte | Prolog |
| `nahrung` | Nahrung | 0 | Hydrokultur, Pilzkeller, Algenbecken, Gewächshaus, Gartendeck | Bewohner 0,15/min, Proviant | Prolog |
| `bauteile` | Bauteile | 1 | Werkstatt: 6 Sc → 2 Bt | Gebäude, Schmelzwerk, Photoniklabor | K1 |
| `lichtglas` | Lichtglas | 1 | Glashütte: 6 Sc + 3 Wa → 1,5 Lg | Relais, Solarsegel, Wohnungen, Photoniklabor | K2 |
| `legierung` | Legierung | 2 | Schmelzwerk: 12 Sc + 1,5 Bt → 1,5 Le | Stufe-3-Ausbauten, Türme, Großprojekte | K2 (spät) |
| `photonik` | Photonik | 3 | Photoniklabor: 1,6 Lg + 1,6 Bt → 0,8 Ph | Lichtbogenturm, Labore, Hochtechnik | K3 |
| `kernzellen` | Kernzellen | 4 | Kernschmiede: 0,4 Ph + 0,6 Le → 0,2 Kz | Reaktorbrennstoff, Wabe, Anker | K5 |
| – | Energie (E) | Fluss | Leuchtfeuer, Solar, Wind, Gezeiten, Geothermie, Reaktor, Kranzempfänger | Licht (45–75 % des Bedarfs), Betriebe, 0,03 E je Bewohner | Prolog |
| `wissen` | Wissen | Fluss | Archiv, Labor, Echos, Expeditionsnotizen | Forschung | K1 |
| `datenkerne` | Datenkern | Schlüssel | nur Expeditionen (48) und versiegelte Dämmerquellen (14) | Durchbruchsforschung (34), Sternwarte (4) | K2 |
| `funken` | Funken | Aktivität | Handlungen (Abschnitt 4.4) | Schub, Sofortbau, Eilmarsch, Lichtpuls | K1 |

- **Rohschrott je Einheit:** Bt 3 · Lg 4 (+2 Wa) · Le 11 · Ph 14 · Kz 61. Die Kette ist höchstens vier Schritte tief; pro Kapitel kommt höchstens ein Gut hinzu.
- **Anlaufregel (wird automatisch geprüft):** Das erste Gebäude einer Kette kostet nie sein eigenes Erzeugnis und nie ein Gut einer späteren Stufe.
- **Nahrungsvielfalt:** Nahrung ist ein Topf. Jede Erzeugerart, die mindestens 15 % beiträgt, zählt als Sorte: +3 Z je zusätzlicher Sorte, höchstens +9.
- **Lager:** je Gut, aus Unterschlupf und Depots (Tabelle 8.6). Kein Kauf kostet mehr als 80 % des Lagers, das beim Freischalten erreichbar ist (automatisch geprüft). Ist ein Lager voll, fließt der Überschuss in das angeheftete Großprojekt (»Dauerauftrag«).
- **Tauschposten** (ab Kapitel 2): jedes Gut gegen jedes im Wert 2:1, höchstens 10 % des Lagerwerts pro Spieltag; dazu täglich 3 Angebote zu 1,2:1.
- **Schrott-Äquivalent (SE)**, nur fürs Balancing und den Tauschkurs, nie angezeigt: Sc 1 · Wa 0,5 · Na 2 · Bt 6 · Lg 10 · Le 24 · Ph 55 · Kz 360 · Wi 4.
- **Engpass-Hilfe:** Ein Tipp auf ein fehlendes Gut zeigt Quellen, Nettorate und Wartezeit; »Merken« heftet es an und meldet, sobald es reicht.
- **Notgroschen:** Fällt Schrott unter 15 und es gibt keine Schrottquelle, liefert der Unterschlupf 2 Sc/min. Man kann sich nicht festfahren.

---

## 8. Gebäude

### 8.0 Allgemeine Regeln

- **Stufen:** Ertrag ×1 / ×2,2 / ×4,0; Zutaten wachsen mit dem Ertrag; Energie ×1 / ×1,8 / ×3,0; Arbeitskräfte etwa ×1 / ×1,8 / ×3,0. Pro Arbeitskraft steigt der Ertrag also auf das 1,22- und 1,33-Fache: Eine Stadt mit knappen Händen wächst durch Ausbau.
- **Stufengrenzen:** Stufe 2 braucht Forschung `ha2` (K2), Stufe 3 braucht `ha7` (K4).
- **Jede Stufe verändert das Gebäude sichtbar:** Silhouette, Leuchtmuster und Bewegung (Spalte »Sichtbar«). Stufe 3 trägt immer ein Kronenlicht in der Akzentfarbe.
- **Bauzeit:** bis 4 Felder 8 s · 6 Felder 20 s · 9 Felder 45 s · 16 Felder 90 s. Ausbauten dauern doppelt so lang; das Gebäude arbeitet währenddessen mit 50 %.
- **Bautrupps:** 2, +1 bei den Rängen 5, 12 und 20, +1 durch Forschung `er4`. Kleine Bauten (8 s) brauchen keinen Trupp.
- **Rückgabe und Umzug:** Abriss erstattet 100 % innerhalb von 60 s, danach 75 %. Versetzen ist kostenlos (30 s Wiederaufbau, Stufe bleibt).
- **Arbeit:** Arbeitskräfte werden automatisch verteilt, in der Reihenfolge Versorgung → Produktion → Dienste. Jedes Gebäude lässt sich pausieren. Unterbesetzte Gebäude leisten anteilig.
- Kosten sind als **Stufe 1 | +Stufe 2 | +Stufe 3** geschrieben. »Bp« bedeutet: Der Bauplan muss auf einer Expedition gefunden werden.

### 8.1 Licht

Siehe Abschnitt 6.2: `leuchtfeuer`, `altfeuer`, `lichtquell`, `lichtmast`, `lichtrelais`, `lichtbogenturm`, `zehrlampe`.

### 8.2 Energie

| id | Name | Fläche | Frei ab | Arbeit | Kosten | Leistung St. 1/2/3 | Sichtbar |
|---|---|---|---|---|---|---|---|
| `solarsegel` | Solarsegel | 1×2 | Start | 0 | 30 Sc \| +50 Sc, 10 Lg \| +26 Bt, 20 Lg, 5 Ph | +8/13/20 E bei Tag | Paneel → Doppelsegel → nachgeführte Blütenblätter, die sich nachts schließen |
| `brennkammer` (2 Stufen) | Brennkammer | 2×2 | `en1` | 1/2 | 40 Sc \| +80 Sc, 26 Bt | +14/24 E nachtfest; verbrennt 1,5/2,2 Sc/min; springt nur an, wenn die Speicher unter 30 % fallen; Rauch (Komfort −1, Radius 3) | Schornsteinglut, Doppelschlot |
| `speicherbank` | Speicherbank | 1×2 | Start | 0 | 40 Sc \| +26 Bt, 10 Le \| +40 Le, 13 Ph | 250/700/1 800 Ladung | Ladestand als steigende Lichtsäulen |
| `windfaenger` | Windfänger | 1×1 | `en2` + Bp | 0 | 10 Bt \| +12 Bt, 8 Le \| +20 Le, 6 Ph | Ø +6/11/18 E (an der Küste und im Anker ×1,5) | Rotor → Dreifachwendel → leuchtender Wirbelring |
| `gezeitenturbine` | Gezeitenturbine | 2×3, Wasser | `en4` + Bp | 1/2/3 | 12 Le, 20 Bt \| +52 Le \| +90 Le, 20 Ph | Ø +28/50/85 E mit den Gezeiten | Bojen, Lichtspuren im Wasser |
| `geothermiesonde` | Geothermiesonde | 3×3, an einem Wärmeschacht | `en6` + Bp | 4/6/8 | 40 Le, 60 Bt, 6 Ph \| +130 Le, 26 Ph \| +260 Le, 65 Ph, 3 Kz | +90/150/240 E nachtfest | von unten beleuchtete Dampffahnen, Tauschertürme |
| `lichtkernreaktor` (2 Stufen) | Lichtkernreaktor | 4×4 | `en8` + Bp | 8/12 | 200 Le, 50 Ph, 4 Kz \| +450 Le, 130 Ph, 13 Kz | +400/700 E nachtfest; Brennstoff 0,05/0,08 Kz/min | pulsierende Kugel, zweiter Ring |
| `kranzempfaenger` | Kranzempfänger | 4×4, fest | Großprojekt K7 | 6 | – | +800 E bei Tag und Nacht | ein Strahl vom Himmel |

Der Preis je nachtfester Energieeinheit steigt mit der Stufe der Technik (Solar mit Speicher ≈ 8 SE, Wind 10, Gezeiten 15, Geothermie 18, Reaktor 22 plus Brennstoff), dafür steigen Dichte und Verlässlichkeit. Solar ist billig, braucht aber Platz und Speicher.

### 8.3 Versorgung und Dienste

| id | Name | Fläche | Frei ab | Arbeit | E | Kosten | Wirkung St. 1/2/3 | Sichtbar |
|---|---|---|---|---|---|---|---|---|
| `kondensator` | Kondensator | 2×2 | Start | 1/2/3 | 1 | 25 Sc \| +80 Sc, 12 Bt \| +40 Bt, 20 Lg, 6 Le | +5/11/20 Wa | Nebelspulen → Nebelharfen-Segel |
| `hydrokultur` | Hydrokultur | 2×3 | Start | 3/5/9 | 2 | 35 Sc \| +80 Sc, 20 Bt \| +50 Bt, 26 Lg, 8 Le | +4/8,8/16 Na; −2/4,4/8 Wa | Regale → gestapelte Pflanzlichter → Glasturm |
| `pilzkeller` | Pilzkeller | 2×2 | `le1` | 2/4/6 | 0 | 30 Sc, 5 Bt \| +32 Bt \| +50 Bt, 16 Le | +3/6,6/12 Na; liebt Zwielicht | Leuchtpilze werden heller |
| `algenbecken` | Algenbecken | 2×3, Wasser | `le5` + Bp | 4/7/12 | 3 | 30 Bt, 8 Lg \| +65 Bt, 16 Le \| +65 Le, 10 Ph | +7/15,4/28 Na | glimmende Becken → Spiralröhren |
| `gewaechshaus` | Gewächshaus | 3×3 | `le7` + Bp | 5/9/15 | 6 | 24 Lg, 30 Bt, 6 Le \| +50 Lg, 40 Le \| +90 Le, 26 Ph | +10/22/40 Na; −4/8,8/16 Wa; Grün +1 (Radius 3) | Kuppel mit Bäumen → Doppelkuppel |
| `wasserwerk` | Wasserwerk | 3×3, Küste oder Sohle | `le10` | 4/7/12 | 12 | 20 Le, 30 Bt \| +65 Le, 50 Bt \| +130 Le, 20 Ph | +30/66/120 Wa | Ansaugrohre, beleuchtete Becken |
| `kantine` | Kantine | 2×3 | `le3` | 3/5/9 | 2 | 60 Sc, 20 Bt \| +65 Bt, 13 Lg \| +40 Le, 40 Lg | versorgt 80/180/320: Nahrungsbedarf −20 %, Z +3 | Abendbetrieb, Lichterketten |
| `klinik` | Klinik | 2×3 | `le4` | 4/7/12 | 4 | 30 Bt, 10 Lg \| +65 Bt, 20 Le \| +65 Le, 13 Ph | versorgt 120/260/480: Z +5; Verletzungen heilen doppelt so schnell | grünes Kreuzlicht, Dachgarten |

### 8.4 Wohnen (jeder Bewohner zieht 0,03 E für beleuchtete Fenster)

| id | Name | Fläche | Frei ab | Kosten | Bewohner | Komfort | Sichtbar |
|---|---|---|---|---|---|---|---|
| `unterschlupf` | Unterschlupf → Lichtwarte | 3×3, fest | Start; St. 2 ab K1, St. 3 ab K3 | – \| +80 Sc, 15 Bt \| +80 Bt, 26 Le | 6/10/16 (+ Grundlager) | 1/2/3 | Bunkerluke → Halle mit Laternenmast → Turm mit dem eigenen Banner |
| `notquartier` | Notquartier | 2×2 | Start | 20 Sc (umbaubar zum Wohnmodul) | 4 | 1 | Zelte in einer Ruinenschale |
| `wohnmodul` | Wohnmodul | 2×2 | `le2` | 30 Sc, 8 Bt \| +26 Bt, 8 Lg \| +26 Le, 13 Lg | 8/14/22 | 2/2/3 | 1 → 2 → 4 gestapelte Module, Balkone, Pflanzen |
| `hausboot` | Hausboot-Steg | 2×2, Wasser | Bp (K2) | 20 Bt, 4 Lg \| +40 Bt, 13 Lg \| +26 Le, 20 Lg | 10/16/24 | 2/3/3 | mehr Boote, Laternenketten |
| `wohnturm` | Wohnturm | 3×3 | `le8` | 30 Le, 20 Lg, 40 Bt \| +80 Le, 50 Lg \| +130 Le, 20 Ph | 60/95/140 | 3/3/4 | 6 → 10 → 16 Geschosse, Dachgarten, Kronenlicht |
| `wabensegment` | Wabensegment | Wabenplatz (3×3) | `le12` | 150 Le, 40 Ph, 2 Kz \| +320 Le, 80 Ph, 5 Kz \| +520 Le, 130 Ph, 10 Kz | 200/320/460 | 4/4/5 | die dunkle Megastruktur leuchtet Wabe für Wabe auf |

### 8.5 Produktion

| id | Name | Fläche | Frei ab | Arbeit | E | Kosten | Rezept je Minute (St. 1; ×2,2 / ×4) | Sichtbar |
|---|---|---|---|---|---|---|---|---|
| `bergungshof` | Bergungshof | 3×3, an einer Schrotthalde | Start | 3/5/9 | 2 | 30 Sc \| +80 Sc, 20 Bt \| +60 Bt, 18 Le | +6 Sc × Ergiebigkeit der Halde (0,8–1,5) | 1/3/6 Drohnen pendeln ins Dunkel; Kran |
| `werkstatt` | Werkstatt | 2×3 | `ha1` | 3/5/9 | 3 | 45 Sc \| +100 Sc, 20 Bt \| +50 Bt, 22 Le | 6 Sc → 2 Bt | Schweißblitze → Roboterarme |
| `glashuette` | Glashütte | 2×3 | `ha3` + Bp | 3/5/9 | 6 | 60 Sc, 15 Bt \| +50 Bt, 14 Lg \| +80 Bt, 40 Le | 6 Sc + 3 Wa → 1,5 Lg | Ofenglut wird stärker |
| `schmelzwerk` | Schmelzwerk | 3×3 | `ha4` + Bp | 5/9/15 | 15 | 120 Sc, 40 Bt \| +100 Bt, 20 Le \| +100 Le, 14 Ph | 12 Sc + 1,5 Bt → 1,5 Le; Rauch (Komfort −1, Radius 4) | Gusslicht, höherer Schlot |
| `photoniklabor` | Photoniklabor | 3×3 | `ha6` + Bp | 6/11/18 | 20 | 24 Le, 24 Lg, 30 Bt \| +65 Le, 8 Ph \| +150 Le, 28 Ph, 1 Kz | 1,6 Lg + 1,6 Bt → 0,8 Ph | Prismendach wirft wandernde Spektren |
| `kernschmiede` | Kernschmiede | 4×4 | `ha10` + Bp | 10/18/30 | 50 | 110 Le, 20 Ph \| +190 Le, 28 Ph, 1 Kz \| +380 Le, 80 Ph, 5 Kz | 0,4 Ph + 0,6 Le → 0,2 Kz | Ringbeschleuniger, der schneller wird |
| `demontagewerk` | Demontagewerk | 4×4 | `ha8` | 8/14/24 | 20 | 40 Le, 60 Bt \| +120 Le, 12 Ph \| +240 Le, 40 Ph | +20 Sc ohne Halde; Lärm (Komfort −1, Radius 4) | Abbrucharme an einer Megastruktur |

Es gibt 21 Schrotthalden (3 je Bezirk). Die Bezugsstadt in Kapitel 7 braucht etwa 8 Bergungshöfe Stufe 3 und 2 Demontagewerke.

### 8.6 Logistik, Wissen, Erkundung

| id | Name | Fläche | Frei ab | Arbeit | E | Kosten | Wirkung |
|---|---|---|---|---|---|---|---|
| `depot` | Depot | 2×2 | Start | – | – | 25 Sc \| +80 Sc, 20 Bt \| +50 Bt, 26 Le | Lager je Gut: Sc/Na +250/700/1 800 · Bt/Lg +120/350/900 · Le +60/175/450 · Ph +30/90/225 · Kz +6/18/45 |
| `zisterne` | Zisterne | 2×2 | Start | – | – | 25 Sc \| +80 Sc, 12 Bt \| +40 Bt, 20 Le | Wa +300/800/2 000 |
| `drohnenhub` | Drohnenhub | 2×2 | `er4` | 2 | 8 | 30 Le, 10 Ph | Bauzeit −20 %, Produktion +5 % (der beste zählt); sichtbarer Drohnenverkehr |
| `bahnstation` | Magnetbahn-Station | 3×3, fest (4) | Großprojekt K4 | 2 | 10 | – | verbindet Bezirke; sichtbare Züge |
| `archiv` | Archiv | 2×2 | erstes gelesenes Echo (K1) | 2/4/6 | 1 | 50 Sc, 10 Bt \| +50 Bt, 16 Lg \| +40 Le, 10 Ph | +0,6/1,3/2,4 Wi; Lesesaal für Echos |
| `labor` | Labor | 3×3 | Bp (K3) | 6/11/18 | 10 | 24 Le, 36 Lg, 50 Bt \| +80 Le, 16 Ph \| +180 Le, 52 Ph, 1 Kz | +4/8,8/16 Wi; +10 % je benachbartem Labor, Archiv oder Schule (höchstens +30 %) |
| `schule` | Schule | 3×3 | `le9` | 4/7/12 | 2 | 60 Bt, 20 Lg, 10 Le \| +52 Le, 13 Ph \| +100 Le, 32 Ph | Produktivität der Stadt +3/6/9 % (die beste zählt); Erfahrung der Spezialisten +25 % |
| `kundschafterposten` | Kundschafterposten | 2×2 | Beginn K1 | – | 1 | 40 Sc \| +40 Bt, 13 Lg \| +40 Le, 13 Ph | 1/2/3 Trupps; Postenstufe 1/2/3; Ausrüstung 0/1/2 |
| `funkturm` | Funkturm | 1×1 | `ex2` | 1 | 3 | 30 Bt, 10 Lg | Zuzug +25 % (weitere Türme +10 %, höchstens +55 %); zeigt Ortstypen zwei Kanten weit |

Grundlager des Unterschlupfs (Stufe 1/2/3): Sc/Wa/Na 150/300/600 · Bt/Lg 60/120/240 · Le 30/60/120 · Ph 15/30/60 · Kz 3/6/12.

### 8.7 Gemeinschaft

| id | Name | Fläche | Frei ab | Arbeit | Kosten | Wirkung |
|---|---|---|---|---|---|---|
| `laternenplatz` (2 Stufen) | Laternenplatz | 2×2 | K1 | – | 20 Sc \| +26 Bt, 6 Lg | Kultur +1 (Radius 4) / +2 (Radius 5); Feuerschale → Lichtskulptur in der Akzentfarbe |
| `marktplatz` (2 Stufen) | Marktplatz | 3×3 | K2 | 2/4 | 80 Sc, 20 Bt \| +80 Bt, 26 Lg | Kultur +2 (Radius 6) / +3 (Radius 8); je Stufe ein Platz für einen Erlass |
| `tauschposten` | Tauschposten | 2×3, Küste | Großprojekt K2 | 2 | 60 Bt, 15 Le | Handel (Abschnitt 7) |
| `gartendeck` | Gartendeck | Wabenplatz | `le12` | 20 | 150 Le, 40 Ph, 1 Kz | +30 Na; Grün +2 für alle Wabensegmente |
| `lichtdeck` | Lichtdeck | Wabenplatz | `le12` | 4 | 150 Le, 40 Ph, 1 Kz | strahlende Krone: Kern 4 / Hell 8 / Zwielicht 12; Bedarf 60 E |
| `garten_der_namen` | Garten der Namen | 3×3, einmalig | 30 gesammelte Echos | – | 200 Bt, 60 Lg | Z +3; **jedes gesammelte Echo steht hier als Lichtstele** – die Sammlung ist in der Welt sichtbar |
| `schwellenhaus` | Schwellenhaus | 3×3, einmalig | Kapitel 7, siehe Enden | 4 | 600 Le, 250 Ph, 30 Kz, 400 Lg | Voraussetzung für das Ende »Zwielicht« |
| `wunder` | Wunder (6 Arten, 5 Stufen) | 4×4, fester Platz | nach dem Ende | – | Abschnitt 16.3 | dauerhafte Boni, große sichtbare Bauwerke |

### 8.8 Dekoration (keine Spielstärke, nur Leuchtkraft und Aussehen)

| id | Name | Fläche | Kosten | Leuchtkraft | Herkunft |
|---|---|---|---|---|---|
| `gruenflaeche` | Grünfläche | 1×1 | 5 Sc | 2; Grün +1 (Radius 2), wächst in drei sichtbaren Schritten | K1 |
| `baumreihe` | Baumreihe | 1×2 | 12 Sc | 5; Grün +1 (Radius 2) | Rang 3 |
| `leuchtbanner` | Leuchtbanner | 1×1 | 8 Bt | 6 | Rang 6 |
| `brunnen` | Brunnen | 2×2 | 30 Bt, 10 Lg | 20; Kultur +1 (Radius 3) | Rang 10 |
| `lichtskulptur` | Lichtskulptur (6 Formen) | 1×1 | 20 Bt, 8 Lg | 15 | Rang 15 |
| `musterlampe` | Lampe der Musterallee (12 historische Formen) | 1×1 | 10 Bt, 4 Lg | 8 | je restauriertem Wahrzeichen eine Form |
| `fundsockel` | Fundsockel | 1×1 | 15 Bt | 10; zeigt ein gewähltes Fundstück | erstes Fundstück |

Ungenutzte, beleuchtete Flächen **begrünen sich von selbst** (kahl → Wiese → Sträucher → Bäume über etwa fünf Spieltage). Eine lockere Stadt wirkt nie leer; im Blassland wächst nichts.

---

## 9. Ruinen, Wahrzeichen, Großprojekte

### 9.1 Was im Dunkel liegt

| Objekt | Anzahl | Umgang | Ertrag oder Kosten |
|---|---|---|---|
| **Trümmer** | etwa 70 je Bezirk | antippen (sofort) oder von freien Händen räumen lassen (1 je Helfer je 2 min) | ½–1 Minute Einkommen, zum Kapitel passende Güter |
| **Ruine** (2×2 bis 4×4) | 14 je Bezirk | **Bergen**, 60–180 s, belegt einen Bautrupp | 6–10 Minuten Einkommen; macht Baugrund frei; ein Tipp zeigt eine einzeilige Ruinennotiz |
| **Wahrzeichen** (3×3 bis 6×8) | 21 (3 je Bezirk) | in 3 Schritten restaurieren und eine von zwei Bestimmungen wählen; ungeschützte lassen sich stattdessen bergen | 15–25 Minuten Einkommen; eine Umwidmung für 25 % der Kosten |
| **Vorkommen** | Schrotthalde 21 · Wärmeschacht 6 · Alte Zisterne 8 (Kondensator daneben +50 %) · Fruchtbarer Hof 8 (Anbau daneben +25 %) | vom Licht enthüllt | Lage in jedem Spielstand anders |
| **Echo-Fundstelle** | etwa 20 in der Stadt | enthüllen und antippen | ein Echo und ein Schub Wissen; eine Ruine mit Echo zeigt ein einzelnes blinkendes Fenster |
| **Dämmerquelle** | 14 | versiegeln (6.5) | Lichtquell, Datenkern |

**Bergen oder bewahren** ist eine Erinnerungsentscheidung: Geborgene Ruinen geben Material und Platz, restaurierte Wahrzeichen geben Charakter und dauerhafte Wirkung.

Beispiele für Ruinennotizen: »Waschsalon ›Zur Sauberen Sache‹. In Trommel 3 liegt noch Wäsche.« · »Kiosk. Die Zeitung von gestern ist einunddreißig Jahre alt.« · »Fahrschule. Der Wagen steht noch auf dem Übungsplatz, rückwärts eingeparkt, tadellos.«

### 9.2 Wahrzeichen

Jede Bestimmung wird vor der Wahl mit genauen Zahlen gezeigt. (g) = geschützt, kann nicht geborgen werden.

| id | Ruine | Bezirk | Bestimmung A | Bestimmung B |
|---|---|---|---|---|
| `lampenwerk` (g) | Altes Lampenwerk 5×5 | Laternenviertel | **Werkhalle:** Werkstätten +20 %, Relais und Bogentürme −15 % Kosten | **Bergungszentrale:** Bergungshöfe +15 %, Bergungsertrag +25 % |
| `schleifenbahnhof` (g) | Schleifenbahnhof 4×8 | Laternenviertel | **Lichtuhr:** Bauzeit −20 %, +1 Bautrupp; die Uhr zeigt der ganzen Stadt Tag und Nacht | **Zettelwand:** Zuzug +25 %, Z +2 |
| `wasserturm` | Wasserturm 3×3 | Laternenviertel | **Hochbehälter:** Wasserlager +1 500, Wasser +10 % | **Nebelfänger:** Kondensatoren nachts +20 % |
| `trockendock` (g) | Trockendock 5×8 | Glashafen | **Werft:** Legierung +20 % | **Schwimmende Gärten:** Algenbecken +30 %, Grün auf dem Wasser |
| `kuehlhaus` | Kühlhaus 4×4 | Glashafen | **Vorratsspeicher:** Nahrungslager +2 000, Proviant −20 % | **Eisbad:** Z +4 |
| `zollhaus` | Zollhaus 3×4 | Glashafen | **Handelskontor:** Tauschkurs 1,6:1, +1 Angebot | **Lotsenfunk:** Zuzug +25 %, Erfolgschancen werden genau angezeigt |
| `hoersaalzentrum` (g) | Hörsaalzentrum 4×5 | Athenäum | **Akademie:** Erfahrung der Spezialisten +30 % | **Bürgerforum:** Z +4, +1 Erlass |
| `lesesaal` (g) | Großer Lesesaal 4×4 | Athenäum | **Tiefenarchiv:** +3 Wi | **Echolabor:** Wissen aus Echos +50 % |
| `druckerei` | Alte Druckerei 3×4 | Athenäum | **Stadtzeitung:** Z +3 | **Lehrwerkstatt:** Photonik +15 % |
| `zisterne_der_tausend_lampen` (g) | Zisterne der Tausend Lampen 5×5 | Sohle | **Wärmetauscher:** Geothermie +25 % | **Klanghalle:** Kultur +5 (Radius 12) |
| `ventilhalle` (g) | Ventilhalle 4×4 | Sohle | **Schutzraum:** Dämmerdruck in der Sohle −15 % | **Gedenkhalle:** Z +3, Wissen aus Echos +25 % |
| `markthoehle` | Markthöhle 4×6 | Sohle | **Glutmarkt:** Nahrungsbedarf −10 % | **Kiepenmarkt:** Handelsmenge ×2 |
| `palmenhaus` (g) | Palmenhaus 6×6 | Wabe | **Festhalle:** Kultur +4 (Radius 10), Z +2 | **Saatgutbank:** Anbau +20 % |
| `wabe7` (g) | Klinik Wabe 7 4×4 | Wabe | **Großklinik:** Klinikreichweite ×1,5 | **Stiller Ort:** Z +4 |
| `nachthaus` | Das Nachthaus 3×3 | Wabe | **Nachtgarten:** Grün +3 (Radius 12); Glühwürmchen ziehen in die Stadt | **Dunkelkeller:** Pilzkeller +30 % |
| `ratssaal` (g) | Ratssaal 5×5 | Lichthof | **Versammlungshalle:** +1 Erlass, Z +2 | **Lichtspielhaus:** Kultur +4 (Radius 10); nachts +1 Funke je 2 min |
| `urkundenamt` | Urkundenamt 3×4 | Lichthof | **Planungsamt:** Ausbaukosten −10 % | **Stadtmodell:** LK +300, Z +3 |
| `kolonnade` (g) | Laternenkolonnade 2×8 | Lichthof | **Prachtstraße:** Kultur-Auren +50 % | **Lichtlabor:** Bedarf von Relais und Bogentürmen −10 % |
| `montagehalle` (g) | Montagehalle 5×6 | Anker | **Spiegelwerk:** Solarertrag +20 % | **Werft der Lüfte:** Expeditionszeit −20 % |
| `wetterstation` | Wetterstation 3×3 | Anker | **Sturmwarnung:** Flut 2 Tage früher angekündigt, Flutdruck −25 % | **Blitzfänger:** +40 E während einer Flut |
| `himmelsdeck` (g) | Himmelsdeck 4×4 | Anker | **Landeplatz:** +1 Trupp | **Aussichtsplattform:** Z +5, LK +300 |

### 9.3 Großprojekte

Großprojekte werden in Teillieferungen bezahlt (nie durch das Lager begrenzt) und wachsen mit jeder Stufe sichtbar. Ab Kapitel 2 **entzündet die erste Stufe das Altfeuer des Bezirks**. Die Mischung entspricht der Produktion des Kapitels, damit einfache Güter wichtig bleiben.

| Kap. | id | Projekt | Stufen (Lieferungen) | Lohn |
|---|---|---|---|---|
| 1 | `mp_altfeuer` | Das Altfeuer nähren | 80 Sc → 120 Sc + 20 Bt → 100 Sc + 20 Bt (braucht die Leuchtkristalle aus dem Keller des Lampenwerks) | Leuchtfeuer Stufe 2; der Weg zum Hafentor |
| 2 | `mp_molenfeuer` | Das Molenfeuer | 150 Sc + 30 Bt (Altfeuer 1) → 400 Sc + 60 Bt + 40 Lg → 90 Bt + 60 Lg + 45 Le | der Strahl schwenkt über Stadt und Meer; Tauschposten; Heimkehrer; Nuri |
| 3 | `mp_sternwarte` | Die Blinde Sternwarte | 300 Sc + 100 Bt (Altfeuer 4) → 600 Sc + 200 Bt + 120 Lg → 150 Bt + 60 Lg + 110 Le → 60 Le + 25 Ph + 4 DK | **der Himmel bekommt Sterne**; Leuchtfeuer Stufe 3 |
| 4 | `mp_schleife` | Die Schleife (Magnetbahn-Ring) | 400 Sc + 150 Bt + 30 Le (Altfeuer 12) → 4 Stationen zu je 120 Le + 250 Bt + 80 Lg + 14 Ph → Ringschluss 180 Le + 60 Ph + 500 Bt | Züge fahren; Bezirke verbunden; Expeditionszeit −30 %; Leuchtfeuer Stufe 4 |
| 5 | `mp_wabenkern` | Der Wabenkern | 800 Sc + 300 Bt + 60 Le (Altfeuer 9) → 3 000 Sc + 900 Bt + 300 Lg → 500 Le + 500 Bt + 60 Ph → 400 Le + 400 Lg + 120 Ph → 350 Le + 130 Ph + 12 Kz → 250 Le + 110 Ph + 14 Kz + 400 Bt | je 4 Wabenplätze nach den Stufen 4, 5 und 6; die Stillen ziehen zu |
| 6 | `mp_halle` | Die Halle der Bleibenden | 1 000 Sc + 400 Bt + 100 Le (Altfeuer 2) → 1 000 Le + 250 Ph + 1 200 Bt + 600 Lg → 800 Le + 350 Ph + 40 Kz → 1 100 Le + 300 Ph + 50 Kz + 1 000 Bt | Millionen Linsennischen leuchten; der Stimmspeicher öffnet sich; Leuchtfeuer Stufe 5 |
| 7 | `mp_anker` | Der Anker | 1 500 Sc + 500 Bt + 150 Le (Altfeuer 11) → 5 000 Sc + 1 500 Bt + 600 Le → 1 200 Le + 800 Lg + 200 Ph → 800 Le + 300 Ph + 30 Kz + 800 Bt (braucht `en9`) → 500 Le + 350 Ph + 40 Kz + 600 Lg → 400 Le + 200 Ph + 30 Kz + 700 Bt | Stufe 4: Kranzempfänger (+800 E); Stufe 6: Lauflichter klettern das Seil hinauf; die Versammlung |

Ausgaben über die ganze Geschichte: Gebäude etwa 40 %, Großprojekte etwa 39 %, Wahrzeichen etwa 21 %.

---

## 10. Bewohner, Arbeit, Zuversicht

### 10.1 Bevölkerung

- Bewohner kommen **nur aus Entdeckungen**. Expeditionen finden Gruppen (früh 2–12, später 10–40) und knüpfen Kontakt zu Gemeinschaften; jeder Kontakt öffnet einen endlichen **Zuzugstopf**.
- Jeder offene Topf schickt einen Bewohner je 30 s × Zuversichtsfaktor, solange Wohnraum frei ist. Erkundung öffnet die Hähne; die Qualität der Stadt bestimmt den Durchfluss.
- Herkunft der Ankömmlinge: **Lichtsucher** (kommen ungefragt zum Licht), **Gefundene** (Expeditionen), **Heimkehrer** (Schiffe und Züge aus dem Süden), **Glutleute** und **Stille** (ganze Gemeinschaften).
- Verfasste Töpfe, aufsummiert je Kapitel: 40 / 110 / 240 / 420 / 750 / 1 100 / 1 400.
- **Niemand stirbt, niemand geht.** Hunger und Dunkelheit sind nur Abzüge bei der Zuversicht.

### 10.2 Arbeit und Verbrauch

- Arbeitskräfte = die Hälfte der Bewohner (abgerundet), stadtweit; wer auf Expedition ist, fehlt.
- Bezugsstädte liegen bei 86–95 % Beschäftigung; der Rest sind **Helfer**, die Trümmer räumen.
- Verbrauch je Bewohner und Minute: 0,15 Na (−20 % mit Kantine), 0,10 Wa, 0,03 E.
- Der Anteil der Arbeit, der in Nahrung und Wasser steckt, sinkt von etwa 35 % (K1) auf etwa 12 % (K7).

### 10.3 Umgebung (Auren)

Drei Auren wirken **nur auf Wohngebäude**, sodass die Anordnung zählt, aber eine einzige Regel bleibt: **Grün** und **Kultur** (gut, je 0–2 anrechenbar) sowie **Rauch und Lärm** (schlecht). Sie werden wie Licht als Kreise gestempelt.

### 10.4 Zuversicht (0–100)

Die Zuversicht bewegt sich mit 3 Punkten pro Minute auf ihren Zielwert zu:

```
Ziel = 40
  + Nahrung:   −25 × Mangelanteil;  +3 je zusätzlicher Nahrungssorte (höchstens +9)
  + Wasser:    −25 × Mangelanteil
  + Wohnen:    (mittlerer Komfort − 1) × 5   (0 … +20);  Überbelegung −0,5 je Prozent (höchstens −15)
  + Licht:     +10 × Anteil der Bewohner in Hell oder Strahlend;  +5 × Anteil in Strahlend;  −15 × Anteil nachts im Dunkeln
  + Umgebung:  Grün (0–2) × 4;  Kultur (0–2) × 4;  Rauch × −4 (höchstens −8)
  + Dienste:   Klinikabdeckung × 5;  Kantinenabdeckung × 3;  Schule +2;  Wahrzeichen wie angegeben
  + Arbeit:    mehr als 25 % ohne Arbeit → −4;  mehr als 115 % Stellen je Arbeitskraft → −4
  + Ereignisse, Erlasse, Bräuche: −10 … +15
Produktivität = 0,85 + 0,003 × Z          (Z 50 → 1,00 · Z 100 → 1,15 · nie unter 0,85)
Zuzugsfaktor  = (Z − 40) / 30, begrenzt auf 0 … 2
```

- Z ≥ 75 ist **Aufbruchsstimmung**: Feste auf den Plätzen, Funken +10 %.
- Z < 30 einen ganzen Spieltag lang ist **Rückzug**: bis zu 20 % der Arbeitskräfte ruhen, bis Z wieder 35 erreicht.
- Erwartung: etwa 55 in K1, etwa 70 im Mittelspiel, über 95 in einer gepflegten Stadt in K7.
- Ein Tipp auf die Zuversicht zeigt alle Summanden einzeln.

### 10.5 Erlasse und Bräuche

Erlasse sind Abwägungen. Plätze: je Stufe des Marktplatzes einer, weitere durch Wahrzeichen und die Prägung »Bürgerstadt«, höchstens 4. Wechsel höchstens einmal pro Spieltag und Platz. Bräuche belegen dieselben Plätze, werden aber durch die Geschichte freigeschaltet und haben keinen Preis außer dem Platz.

| id | Erlass | Wirkung |
|---|---|---|
| `lange_schichten` | Lange Schichten | Produktion +12 %, Z −6 |
| `lichterfest` | Lichterfest | Z +6, Energiebedarf nachts +10 % |
| `sparflamme` | Sparflamme | Lichtbedarf −20 %, kein Strahlend-Bonus |
| `offene_tore` | Offene Tore | Zuzug ×1,5, Nahrungsbedarf +10 % |
| `rationierung` | Rationierung | Nahrungs- und Wasserbedarf −20 %, Z −8 |
| `bergungspraemie` | Bergungsprämie | Bergungsertrag +30 %, Bergungshof +10 %, Werkstatt −10 % |
| `forscherdrang` | Forscherdrang | Wissen +20 %, Produktion −5 % |
| `erkundungsfieber` | Erkundungsfieber | Expeditionszeit −15 %, Proviant +25 % |
| `gruene_stadt` | Grüne Stadt | Grün-Auren ×2, Wasserbedarf +10 % |
| `stille_nacht` | Stille Nacht | Produktion nachts −15 %, Z +5, Lichtbedarf nachts −15 % |

| id | Brauch | Freigeschaltet durch | Wirkung |
|---|---|---|---|
| `fensterfest` | Fensterfest | Ende von Kapitel 1 | Z +3; am Jahrestag des ersten Lichts leuchten alle Fenster |
| `laternenlauf` | Laternenlauf | erstes begrüßtes Schemen | Saumlichter +1 je Phase; Kinder ziehen abends mit Laternen zum Saum |
| `neue_dunkelstunde` | Die neue Dunkelstunde | Sternwarte (K3) | einmal pro Spieltag dimmt die Stadt freiwillig für 30 s: Wissen +10 %, Z +2. Das Wort der Rationierung wird zum Fest. |
| `nachklang_konzert` | Nachklang-Konzert | Odiles Fährte | Kultur-Auren +25 %; eine zusätzliche Musikschicht in der Nacht |

### 10.6 Bezirksprägung

Sobald die Hälfte eines Bezirks beleuchtet ist, wählt man eine von drei Prägungen. Sie verändert Laternenstil, Banner und Akzentdetails des Bezirks und gibt einen Bonus. Ein Wechsel ist einmal pro Spieltag möglich.

| Bezirk | Prägung 1 | Prägung 2 | Prägung 3 |
|---|---|---|---|
| Laternenviertel | Herz der Stadt (Z +3) | Werkhof (Produktion dort +15 %) | Lichtmeile (Kultur-Auren +50 %) |
| Glashafen | Fischerei (Algenbecken +25 %) | Werft (Legierung +15 %) | Freihafen (Tauschkurs 1,5:1, +2 Angebote) |
| Athenäum | Fakultäten (Wissen +20 %) | Gartenstadt (Grün ×2, Komfort +1 dort) | Werkstätten (Photonik +15 %) |
| Sohle | Tiefenwerk (Geothermie +20 %) | Pilzgärten (Pilzkeller +30 %) | Bahnknoten (Expeditionszeit −15 %) |
| Wabe | Wohnstadt (Wohnraum dort +15 %) | Manufaktur (Kernzellen +20 %) | Kerzenhöhe (Z +5, Lichtbedarf dort −20 %, dort kein Strahlend-Bonus; moosgrünes Dämmerlicht) |
| Lichthof | Bürgerstadt (+1 Erlass) | Gedenkort (Z +4, Wissen aus Echos +25 %) | Prachtmeile (LK +400, Kultur-Auren +50 %) |
| Anker | Himmelsblick (Wissen +15 %) | Hafen der Lüfte (+1 Trupp) | Kollektorfeld (Energie +10 %) |

Prägungs-ids: `<bezirk>_<name>`, zum Beispiel `wabe_kerzenhoehe`.

**Individualität entsteht aus sieben Quellen:** gewürfelte Vorkommen und Ruinen, 21 Wahrzeichen mit zwei Bestimmungen, 7 Prägungen, Erlasse und Bräuche, Lichtfarben und Dekoration, Mitbringsel von Expeditionen, das gewählte Ende.

---

## 11. Spezialisten

Acht benannte Menschen, die man auf Expeditionen findet. **Jeder kann zur selben Zeit nur eines tun:** eine Expedition führen oder ein Gebäude leiten. Das ist die zentrale Abwägung.

- Fünf Fähigkeiten von 0–5: **T**echnik, **S**pürsinn, **W**issen, **Z**uspruch, **A**usdauer.
- **Stufen 1–10.** Erfahrung bis zur nächsten Stufe: 60 × Stufe^1,6. Gewinn: 15 + 10 × Ortsstufe je Expedition, +5 je bestandener Probe, 1 je Minute als Gebäudeleitung; Schule +25 %. Jede Stufe verstärkt die Leitungswirkung um 3 %.
- Zustände (alle vorübergehend, niemand stirbt): **erschöpft**, **verletzt**, **verdämmert**. Dauer 10 min × Ortsstufe, mit Klinik die Hälfte.
- Jeder hat eine dreiteilige persönliche **Fährte** (Wachbuch) und eine Haltung bei der Versammlung am Ende.

| id | Wer | Kapitel | T S W Z A | Leitet (Stadt) | Talent (Expedition) |
|---|---|---|---|---|---|
| `ilka` | **Ilka Brandt** (58), Lampenwärterin, letzte der Lichtwacht. Trocken, allergisch gegen Pathos, fasst jeden Laternenmast an, an dem sie vorbeigeht. »Licht ist keine Zauberei. Licht ist Wartung.« | von Anfang an | 5 2 2 2 3 | eine Lichtquelle: Radius +1, Bedarf −20 %; am Leuchtfeuer: Lichtbedarf der Stadt −5 % | **Schlüsselbund:** öffnet Lichtschlösser ohne Probe |
| `yaro` | **Yaro »Motte« Okafor** (19), Dämmergänger, Dunkelgeborener. Findet sich im Nebel nach Gehör zurecht und die Angst der Alten vor dem Dunkel komisch. »Es ist nicht dunkel. Es ist bloß nicht hell.« | K1 | 1 5 1 2 4 | Kundschafterposten: Expeditionszeit −15 % | **Pfiff:** niemand im Trupp verdämmert |
| `nuri` | **Nuri Demir** (33), Lotsin, Heimkehrerin. Mit zwei Jahren im letzten Zug nach Süden, aufgewachsen mit Geschichten von einer goldenen Stadt. »Bei uns sterben die Leute einfach. Das geht auch.« | Ende K2 | 3 3 2 4 3 | Tauschposten oder Marktplatz: Tauschkurs 1,7:1, Zuzug +20 % | **Kurs halten:** kein Zeitverlust durch Irrwege; liest Lichtsignale |
| `sunniva` | **Dr. Sunniva Aaltonen** (71), Lichtarchivarin, letzte Professorin des Athenäums. Brillant, ungeduldig, verbessert deine Grammatik; siezt als Einzige. »Fragen Sie mich etwas Schweres.« | K3 | 2 1 5 2 1 | Labor oder Archiv: Wissen +25 % | **Belesen:** eine misslungene Wissensprobe darf wiederholt werden |
| `tome` | **Tomé Varga** (44), Glutmeister der Sohle. Koch, Schmied, Gastgeber; großzügig zu Menschen, gnadenlos zu Maschinen. »Hier unten hat noch nie einer gefroren. Dafür brauchten wir keinen Himmel.« | K4 | 3 2 1 4 5 | Kantine oder Anbau: Ertrag +20 %; nachts Z +3 | **Zäh:** der Trupp übersteht die erste Erschöpfung |
| `jorinde` | **Jorinde Seth** (39), Moosgärtnerin der Stillen. Ohne Eile; beantwortet Fragen einen Tag später; summt dem Dämmer vor. »Über Kerzenhöhe hören sie auf zu träumen.« | K5 | 1 3 3 4 2 | Gewächshaus, Gartendeck oder Klinik: +20 %; Grün wächst doppelt so schnell | **Heilkunde:** hebt bei der Rückkehr einen Zustand auf |
| `odile` | **Odile**, Komponistin. ⚠ Näheres im Spoiler-Teil. »Ich bin eine. Fragt die anderen.« | Ende K5 | 0 3 4 5 0 | ein Wohn- oder Kulturgebäude: Z +3; Echos klingen klarer (Wissen aus Echos +25 %) | **Erinnerung:** verborgene Wahlmöglichkeiten an alten Orten; verdämmert nie |
| `wenzel` | **Wenzel Adeyemi-Kraus** (63), Kranzlotse am Anker. Genau, verschlossen, staubtrocken. Blinkt seit 31 Jahren jede Nacht um 03:12 eine Lampe zum Himmel. »Elftausenddreihundert Nächte. Ich führe Buch. Einer muss Buch führen.« | K7 (früher über eine lange Expedition ab K5) | 5 3 3 0 2 | ein Energiegebäude: Leistung +20 % | **Präzision:** misslungene Technikproben haben nie Folgen für die Gesundheit |

**Fährten** (je drei Schritte, Belohnung: persönliche Echos, ein Fundstück, eine veränderte Haltung):

| Wer | Fährte | Worum es geht |
|---|---|---|
| Ilka | »Schlüssel Null« | Haken 0 im Schlüsselkasten ist leer. Die Spur ihres Meisters Okonjo führt in die Sohle. |
| Yaro | »Ife« | Zum ersten Mal den ganzen Himmel sehen; die Straße finden, in der seine Mutter verdämmerte. |
| Nuri | »Die Liste« | Koordinaten an Boje 3; Abschriften von der Zettelwand nach Süden tragen; der erste Konvoi kehrt heim. |
| Sunniva | »Marens Stimme« | Drei Bruchstücke eines Echos; das letzte liegt am Saum der eigenen Stadt. |
| Tomé | »Das Schuldbuch« | 12 240 Stunden Licht schuldet die Stadt Sohle-West. Jede beleuchtete Ebene streicht Stunden. |
| Jorinde | »Das Schläferbuch« | Das Buch der Stillen mit elftausend belauschten Träumen. |
| Odile | »Nocturne für eine Stadt ohne Nacht« | Drei Nachtklänge sammeln (Frösche, Gezeiten, Wind im Ankerseil); Uraufführung im Palmenhaus. |
| Wenzel | »Antwort von oben« | Sein Signalbuch; die Steigkabine; was der Himmel all die Nächte getan hat. |

---

## 12. Expeditionen

### 12.1 Karte und Trupps

- Die Expeditionskarte ist ein **Knotennetz** der umliegenden toten Stadt mit Nebel des Krieges, gegliedert in sieben Sektoren (je Bezirk einer) plus endlose Ringe.
- Ortstypen: Ruinenfeld, Depot, Signal (Überlebende oder Gemeinschaft), Archiv, Werk (Bauplan), Dämmerknoten, Tor (öffnet einen Bezirk), Kurios, Splitter.
- Ein **Trupp** besteht aus einer optionalen Führung (Spezialist) und 2–6 Leuten aus der Arbeiterschaft. Trupps: 1/2/3 je nach Stufe des Kundschafterpostens, +1 Himmelsdeck (Landeplatz), +1 Prägung »Hafen der Lüfte«, +1 Forschung `er7`.
- Expeditionen kosten Zeit (in Echtzeit, auch während man fort ist) und Vorräte: **Proviant** (0,3 Na + 0,2 Wa je Kopf und Minute, höchstens 120 min angerechnet) und **Lampenlicht** (Schrott für Lampenöl). Das Licht reist mit: Jeder Trupp trägt einen kleinen Vorrat an Lampenlicht und Proviant, den Wahlmöglichkeiten verbrauchen können. Ist das Lampenlicht aufgebraucht, kehrt der Trupp sofort um (halbe Beute, nichts geht verloren).

| Ausstattung | Kosten | Proben | Lampenlicht | Proviant |
|---|---|---|---|---|
| Knapp | ×0,6 | −10 | 2 | 3 |
| Normal | ×1 | ±0 | 4 | 6 |
| Reichlich | ×1,5 | +10 | 6 | 9 |

### 12.2 Dauer (hin und zurück)

| Stufe | Kapitel | Orte auf dem Hauptweg | Nebenorte |
|---|---|---|---|
| 1 | K1 | 3–8 min | – |
| 2 | K2 | 10–25 min | bis 45 min |
| 3 | K3 | 25–60 min | bis 2 h |
| 4 | K4 | 45–90 min | bis 4 h |
| 5 | K5 | 60–90 min | bis 6 h |
| 6 | K6 | 75–120 min | bis 8 h |
| 7 | K7 | 90–150 min | bis 8 h |

Die Summe der Hauptweg-Zeiten beträgt höchstens 60 % der Bezugsspielzeit eines Kapitels. Magnetbahn (−30 %), Forschung, Wahrzeichen und der Eilmarsch verkürzen Reisen; alte Sektoren werden schnell.

### 12.3 Ereignisse

Jede Expedition hat 1–3 Ereignisse mit 2–4 Wahlmöglichkeiten. Viele Möglichkeiten sind sicher; manche verlangen eine **Probe**:

```
Chance = Grundwert (leicht 70 · mittel 50 · schwer 30)
       + 8 × Fähigkeit der Führung (ohne Führung: 1)
       + 1 × Stufe der Führung
       + 5 × Ausrüstungsstufe
       + 3 × zusätzliche Leute über dem Minimum (höchstens +9)
       + Ausstattung (−10 / 0 / +10)
       + 10 je bisherigem Fehlschlag dieser Expedition (Pechschutz)
       − 4 × max(0, Ortsstufe − 2 × Postenstufe)
       begrenzt auf 5 … 95
```

- Nach zwei Fehlschlägen in Folge beträgt die nächste Chance mindestens 80.
- Der Zufall ist je Expedition festgelegt; Neuladen ändert nichts.
- Ein Fehlschlag kostet Zeit (+20 %), Lampenlicht, Proviant oder bringt einen vorübergehenden Zustand. **Einmaliges geht nie verloren:** Baupläne, Spezialisten, Echos der Geschichte und Splitter liegen nie hinter einer Probe.
- **Entscheidungen laufen nie ab.** Die Expedition wartet am Ereignis.
- Spezialisten öffnen eigene Möglichkeiten (»[nur mit Yaro] Yaro fragen«).
- Ab Forschung `ex4` entscheidet auf Wunsch eine Vorgabe (vorsichtig / ausgewogen / riskant) Ereignisse von selbst, auch während man fort ist.

### 12.4 Beute

- Erstbesuch: Massenbeute im Wert von I × (1,2 + 0,4 × √Minuten), mit I = 40 / 120 / 250 / 450 / 750 / 1 050 / 1 300 SE für die Stufen 1–7, also etwa 6–9 Minuten Einkommen je Ort.
- **40 % davon sind Güter eine Stufe über dem, was die Stadt herstellen kann.** Jede Rückkehr verändert, was man bauen kann.
- **Streifzüge** zu bekannten Orten: 5–20 min, 25 % der Beute, keine Geschichte; jeder vierte bringt ein Bauplan-Fragment (drei ergeben einen Zierbauplan).
- Expeditionen und Bergung liefern 20–35 % der Massengüter und **100 % der Baupläne, Bewohner, Echos, Splitter und Datenkerne**.

### 12.5 Verfasste Orte (48)

\* = Hauptweg. Bei jedem Ort steht, was er sicher bringt.

| Kap. | id | Ort | Bringt |
|---|---|---|---|
| 1 | `n1_apotheke`* | Die Apotheke am Ring | Einführung; Echo A2 |
| 1 | `n1_lampenwerk_keller`* | Keller des Lampenwerks | Leuchtkristalle; Echo A1 |
| 1 | `n1_wohnturm` | Der Aufzug, der noch wartet | Gebliebene (Zuzug); Aussicht enthüllt zwei Orte |
| 1 | `n1_zettelwand`* | Die Zettelwand | Echo D2; die Leute sind gegangen, nicht gestorben |
| 1 | `n1_letzter_zug`* | Der Letzte Zug | **Yaro**; Echo D1 |
| 1 | `n1_hafentor`* | Das Hafentor | öffnet den **Glashafen** |
| 2 | `n2_kranwarte`* | Die Kranwarte | **Splitter 2** (die Zählerin) |
| 2 | `n2_containerlabyrinth`* | Flut im Containerlabyrinth | Bauplan Glasguss; Lichtglas |
| 2 | `n2_stellwerk`* | Stellwerk Süd | Echo A3 (die Reihenfolge); 1 DK |
| 2 | `n2_dockwrack`* | Das Wrack im Trockendock | Bauplan Legierungen; 1 DK; Bauplan Hausboot |
| 2 | `n2_molenkopf` | Boje 3 | Echo D4; Bauplan Windfang |
| 2 | `n2_kaufhaus` | Füchse im Kaufhaus | Vorräte; vielleicht zieht ein Fuchs in die Stadt |
| 2 | `n2_campusbruecke`* | Die Campusbrücke | öffnet das **Athenäum** |
| 3 | `n3_hoersaal9`* | Hörsaal 9 | **Sunniva**; Echo C4 |
| 3 | `n3_gaesteliste`* | Die leere Gästeliste | **Splitter 3** (die Archivarin); Echo E4 |
| 3 | `n3_optikwerk`* | Das Optikwerk | Bauplan Präzisionsoptik; Bauplan Labor; 2 DK |
| 3 | `n3_kuppel`* | Die Kurbel der Sternwarte | Voraussetzung für die letzte Stufe der Sternwarte; Echo F1 |
| 3 | `n3_pruefungssaal` | Prüfungssaal 3 | Echo B5; 2 DK |
| 3 | `n3_gemalte_sterne` | Das Zimmer mit den gemalten Sternen | Lichtfarbe »Deckenblau«; 2 DK; Bauplan Gezeitenkraft, Dachgärten |
| 3 | `n3_schacht9`* | Schacht Neun | öffnet **die Sohle** |
| 4 | `n4_markthoehle`* | Markt der Kiepenleute | Glutleute (Zuzug); die Zehrlampe |
| 4 | `n4_schuldbuch`* | Das Schuldbuch | **Tomé**; Echo C3 |
| 4 | `n4_staubmuehle`* | Staubmühle 3 | Echo C5; 2 DK |
| 4 | `n4_zisterne`* | In der tiefsten Zisterne | **Splitter 4** (die Hand); Echo E5 |
| 4 | `n4_waermeschacht` | Der alte Wärmeschacht | Bauplan Geothermie; Bauplan Lichtbogen; 3 DK |
| 4 | `n4_ventilhalle` | Die Ventilhalle | Echo A8; Ilkas Fährte; 3 DK |
| 4 | `n4_wabentor`* | Der Aufgang zur Wabe | öffnet **die Wabe** |
| 5 | `n5_terrasse14`* | Die vierzehnte Terrasse | **Jorinde**; die Stillen; Echo F2 |
| 5 | `n5_wabe7`* | Wabe 7, Sprechstunde | **Splitter 5** (die Pflegerin); Echo E3 |
| 5 | `n5_nachthaus`* | Der Keller des Nachtbunds | Echos C6 und F5; 2 DK |
| 5 | `n5_leselampe`* | Die Leselampe | **Odile**; Echo B2 |
| 5 | `n5_reaktorhalle` | Die Reaktorhalle | Bauplan Kernzündung; Bauplan Kernfertigung; 4 DK |
| 5 | `n5_haengender_garten` | Der hängende Garten gibt nach | Saatgut bestimmt, welches Grün zuerst wächst; 2 DK |
| 5 | `n5_honig` | Honig im siebten Stock | Nachtleben; 2 DK |
| 5 | `n5_ratstreppe`* | Die Ratstreppe | öffnet den **Lichthof** |
| 6 | `n6_halle`* | In der Halle der Bleibenden | Echo B6; 2 DK |
| 6 | `n6_ratstafel`* | Die Ratstafel | Echo A5 |
| 6 | `n6_stimmspeicher`* | Der Stimmspeicher | **Splitter 6** (die Stimme); Echos A6, E6, A7 |
| 6 | `n6_antrag` | Antrag Nr. 2.118 | Echo B7; 3 DK |
| 6 | `n6_these` | Die versiegelte These | Schlüssel zum Ende »Zwielicht«; 3 DK |
| 6 | `n6_postamt` | Postamt der ungelesenen Briefe | Echo D5; Heimkehrer; 2 DK |
| 6 | `n6_ankertor`* | Der Weg zum Anker | öffnet **den Anker** |
| 7 | `n7_signal`* | Wenzels Signal (ab K5 als sehr lange Expedition erreichbar) | **Wenzel** |
| 7 | `n7_steigkabine`* | Die Steigkabine | der Aufstieg; 4 DK |
| 7 | `n7_hochwacht`* | Hochwacht | **Splitter 7** (die Wache); Echo E7 |
| 7 | `n7_spiegelgang`* | Der Spiegelgang | der Kranz; Voraussetzung der letzten Stufe des Ankers; 4 DK |
| 7 | `n7_montagefeld` | Das Montagefeld | Fundstück »Kranz-II-Blatt«; 4 DK |
| 7 | `n7_fallkapseln` | Das letzte Logbuch | Hinweis auf die Ringe (Endlosspiel) |

Datenkerne aus Expeditionen: 2 / 6 / 8 / 10 / 10 / 12 in den Kapiteln 2–7 (zusammen 48).

### 12.6 Verfasste Ereignisse (40)

Dreißig einmalige Ereignisse `ev01`–`ev30` und zehn Vorlagen `pt_…` für erzeugte Orte. Zehn Texte sind in Anhang B vollständig ausgeschrieben; sie geben Ton und Bauart für alle vor.

| id | Titel | Ort | Kern |
|---|---|---|---|
| `ev01` | Die Apotheke am Ring | `n1_apotheke` | Einführung: Regale leeren / dem Summen nachgehen (Technik) / im Kassenbuch blättern |
| `ev02` | Der Aufzug, der noch wartet | `n1_wohnturm` | hinauffahren (Technik) / den Notspeicher nehmen / Treppe (Ausdauer) |
| `ev03` | Schemen an der Haltestelle | `n1_letzter_zug` | abblenden und warten / ansprechen / vorbeigehen / Yaro fragen |
| `ev04` | Die Zettelwand | `n1_zettelwand` | lesen / nach bekannten Namen suchen / einen eigenen Zettel dazuhängen / Papier verheizen |
| `ev05` | Der Letzte Zug | `n1_letzter_zug` | Gepäck durchsuchen / auf der Schiene gehen / Fahrtenbuch lesen |
| `ev06` | Die Zählerin | `n2_kranwarte` | ausreden lassen / mitzählen / Speicherkern ausbauen |
| `ev07` | Flut im Containerlabyrinth | `n2_containerlabyrinth` | einen von drei Containern nach Schablonencodes wählen, bevor das Wasser steigt |
| `ev08` | Das Molenfeuer | `n2_molenkopf` | aufziehen (Ausdauer) / Linse putzen (Technik) / heute Nacht mit eigenem Lampenlicht anzünden |
| `ev09` | Honig im siebten Stock | `n5_honig` | Bienen beruhigen (Wissen oder Jorinde) / Waben greifen / lassen |
| `ev10` | Die Stillen | `n5_terrasse14` | auf Kerzenhöhe abblenden / erklären / wortlos tauschen / Odile sprechen lassen |
| `ev11` | Wabe 7, Sprechstunde | `n5_wabe7` | im Wartezimmer Platz nehmen / erklären, dass er nicht kommt / den Stecker ziehen |
| `ev12` | Der hängende Garten gibt nach | `n5_haengender_garten` | zwei von vier Saatkisten retten |
| `ev13` | Die Blinde Sternwarte | `n3_kuppel` | kurbeln / zuerst das Teleskop bergen; danach: Wer schaut zuerst hindurch? |
| `ev14` | Prüfungssaal 3 | `n3_pruefungssaal` | Frage 4 lesen / verheizen / Sunniva korrigieren lassen |
| `ev15` | Der Keller des Nachtbunds | `n5_nachthaus` | Druckpresse / Flugblätter / Mitgliederliste |
| `ev16` | Die Staubmühle läuft an | `n4_staubmuehle` | anhalten / auffangen / sich hineinstellen |
| `ev17` | Glutleute am Schacht | `n3_schacht9` | Zoll zahlen / »Frag sie selbst« / umgehen / Ilka vortreten lassen |
| `ev18` | Die Zehrlampe | `n4_markthoehle` | kaufen / fragen, woher das Licht kommt / die Laterne an die bleiche Wand halten / weitergehen |
| `ev19` | Zisterne der Tausend Lampen | `n4_zisterne` | überreden / versprechen, bei ihr zu bleiben / forttragen |
| `ev20` | Verdämmert | tiefe Orte ab K3, auch erzeugt | zurückholen / gemeinsam zuhören / Leine anlegen / Yaro pfeift |
| `ev21` | Halle der Bleibenden | `n6_halle` | Namen lesen / ein Licht dalassen / Amtsstuben durchsuchen |
| `ev22` | Der Stimmspeicher | `n6_stimmspeicher` | »Zugriff nur für Stimmberechtigte« – die Stimmen der Toten liegen im Lärmarchiv |
| `ev23` | Füchse im Kaufhaus | `n2_kaufhaus` | folgen / füttern / verscheuchen |
| `ev24` | Wenzels Signal | `n7_signal` | den Rhythmus der Lampe von 03:12 erwidern |
| `ev25` | Die Steigkabine | `n7_steigkabine` | drei Abschnitte, jeder prüft eine andere Fähigkeit; Scheitern heißt sicherer Abstieg |
| `ev26` | Das Zimmer mit den gemalten Sternen | `n3_gemalte_sterne` | die Sternbilder stimmen / eine Farbflocke mitnehmen / lassen |
| `ev27` | Postamt der ungelesenen Briefe | `n6_postamt` | zustellen / ins Wachbuch / verheizen |
| `ev28` | Gegenlicht | überall ab K2, auch erzeugt | zurückblinken / beobachten / ausweichen / Nuri morst |
| `ev29` | Markt der Kiepenleute | `n4_markthoehle` | Handel nach der Regel »Licht gegen Licht«; Gerüchte |
| `ev30` | Odiles Probe | `n5_leselampe` | der Trupp klatscht, damit sie den Raum hört; man wählt den Nachtklang ihres Nocturnes |
| `pt_hindernis` | Hindernis | erzeugt | mit Kraft / Umweg / Kniff / Spezialist |
| `pt_dilemma` | Dilemma | erzeugt | zwei Werte gegeneinander und ein teurer dritter Weg (zum Beispiel »Die Schulbibliothek«) |
| `pt_stille` | Stille | erzeugt | kein Risiko; bringt ein Mitbringsel (»Auf dem Dach des Parkhauses wächst ein Apfelbaum. Er trägt.«) |
| `pt_schemen` | Schemen | erzeugt | zuhören / grüßen / vorbeigehen |
| `pt_fund` | Fund | erzeugt | bergen / genau hinsehen / lassen |
| `pt_begegnung` | Begegnung | erzeugt | Kiepenleute, Einsiedler, Kinderbande der Dunkelgeborenen, Tiere |
| `pt_lichtschloss` | Lichtschloss | erzeugt | Technik / Ilkas Schlüsselbund / Lampenlicht opfern |
| `pt_wasser` | Steigendes Wasser | erzeugt | Zeitfenster |
| `pt_tiefdaemmer` | Tiefdämmer | erzeugt | Lampenlicht gegen Zeit |
| `pt_lampenkaefer` | Lampenkäfer | erzeugt | eine Wartungsdrohne im Schlaf wecken oder schlafen lassen |

### 12.7 Endlose Ringe (nach Forschung `ex6`)

- Hinter den sieben Sektoren liegen Ringe. Ring *r* hat 8 erzeugte Orte und einen »Ringwächter«; Stufe 7 + *r*, Beute ×1,12 je Ring, Dauer ×1,05 je Ring (höchstens 8 h), Proviant ×1,08 je Ring.
- Erzeugung: `Ort = Ortstyp[Sektor] × Zustand × Lichtlage × Begegnung`, `Name = »Der/Die/Das {Adjektiv} {Ort}«` und Varianten; 46 Ortstypen, 20 Adjektive, 11 Zustände, 12 Begegnungen, 12 Erschwernisse. Beispiele: »Das Blinde Kühlhaus«, »Hörsaal 9«, »Zum Geduldigen Stellwerk«.
- **Frische-Regeln:** Kein Ortstyp, keine Erschwernis und keine Begegnung wiederholt sich innerhalb von sechs Expeditionen. Jede Ring-Expedition enthält mindestens ein nie gesehenes Element (Alltags-Echo, Fundstück, Sternbild, Art des Nachtlebens), solange die Vorräte reichen. Etwa jede dritte greift eine frühere Entscheidung auf (»Das Zeichen der Glutleute. Sie erinnern sich an den Zoll, den ihr gezahlt habt.«).
- **Alltags-Echos** entstehen aus einer Grammatik: Rolle (40) + Moment (50) + Sinnesdetail (40) + offene Geste (25), zwei bis vier Zeilen, nie handlungswichtig, nie verzweifelt. Beispiele: »Eine Bäckerin: ›Nimm die zwei noch mit, die werden sonst alt.‹ Papier raschelt. Jemand sagt Danke und meint es.« · »Zwei Stimmen auf einem Balkon. ›Stell dir vor, es würde mal dunkel.‹ – ›Dann würd ich dich nicht mehr sehen.‹ – ›Du würdest mich hören.‹ Ein Stuhl knarrt.«
- **Wunder-Orte:** etwa ein Dutzend verfasste Einzelstücke mit geringer Wahrscheinlichkeit, zum Beispiel das Kino, das noch spielt; das Schwimmbad mit Seerosen; die Bäckerei, in der jemand den Sauerteig füttert; das Stadtmodell im Planungsamt.

---

## 13. Bezirke

Alle Bezirke liegen auf einer zusammenhängenden Karte. Ein Bezirk wird durch ein **Tor** auf der Expeditionskarte geöffnet; danach reicht das Licht hinein, und die erste Stufe seines Großprojekts entzündet sein Altfeuer.

| id | Bezirk | Kap. | Altfeuer | Grunddruck | Veränderte Regel | Aussehen | Lage (x, y, Breite, Höhe) |
|---|---|---|---|---|---|---|---|
| `laternenviertel` | Laternenviertel | 1 | 7 »Wartungshof« (das Leuchtfeuer) | 1,00 | Grundregeln | niedrige Backstein- und Rippenglaswerkstätten, Sheddächer, gusseiserne Laternen; Bernstein. Die »Musterallee« zeigt die 12 historischen Lampenformen der Stadt. | 44, 46, 40, 40 |
| `glashafen` | Glashafen | 2 | 1 »Molenfeuer« | 1,15 | Wasserfelder (Hausboote, Algenbecken, Gezeitenturbinen); Wind ×1,5 an der Küste | Kräne mit Reiherhälsen, Containerstapel, Glassandhügel, Gezeitenbecken; Seegrün; ein schwenkender Strahl | 36, 86, 56, 30 (davon 10 Reihen Wasser) |
| `athenaeum` | Athenäum | 3 | 4 »Kollegfeuer« | 0,95 | Labore, Archive und Schulen stärken einander; Grün wächst doppelt so schnell | Kuppeln, Kolonnaden, Hörsaalmuscheln, leere Lichtregale, auf einem Hügel; blasses Blauweiß | 84, 50, 36, 36 |
| `sohle` | Die Sohle | 4 | 12 »Tieffeuer« | 1,30 | ewiges Zwielicht: φ fest 1,25, **kein Solarertrag**; Wärmeschächte; 3 Dämmerquellen | die aufgebrochene Unterstadt: eine Schlucht unter alten Hochstraßen-Decks, Säulenzisternen, Frachtröhren, Feuerkörbe; Glutrot | 8, 46, 36, 40 |
| `wabe` | Die Wabe | 5 | 9 »Wabenfeuer« | 1,15 | 12 Wabenplätze an der Megastruktur (Wabensegmente, Decks); viel Grün | sechseckige Megastruktur, überwucherte Terrassen, Wasserfälle aus geborstener Bewässerung, zerbrochene Glashäuser am Fuß; Moosgrün | 8, 6, 38, 40 |
| `lichthof` | Lichthof | 6 | 2 »Ratsfeuer« | 1,20 | wenig freier Grund, viele Wahrzeichen; Kultur-Auren wirken hier ×1,5 | weißer Stein, dunkle Riesenlaternen, die Halle der Bleibenden mit Millionen Linsennischen; blasses Gold | 46, 14, 36, 32 |
| `anker` | Der Anker | 7 | 11 »Ankerfeuer« | 1,30 | Dämmerfluten doppelt so häufig; Wind ×1,5; Solar +25 % | Ringterminal um das Halteseil, halb montierte Spiegelblätter des Kranz II wie riesige Silberblätter, das Seil eine Haarlinie zum Zenit; Silberweiß | 82, 6, 38, 40 |

Außerhalb der Bezirke liegt die unbetretbare Außenstadt als Silhouette (Altfeuer 3, 5, 6, 8 und 10 stehen dort; aus ihr kommen die Ringe des Endlosspiels).

Je Bezirk: etwa 70 Trümmer, 14 Ruinen, 3 Wahrzeichen, 3 Schrotthalden, 2 Dämmerquellen (Laternenviertel 1, Sohle 3), 3 Echo-Fundstellen, dazu die bezirkseigenen Vorkommen.

---

## 14. Forschung: »Wiederfinden«

Nichts wird erfunden; alles wird wiedergefunden. Wissen fließt pro Minute in den aktiven Knoten; die Warteschlange fasst 3 (mit `er3` 6). Ist sie leer, puffert das Wissen bis zu 30 Minuten. Knoten, die einen **Bauplan (Bp)** brauchen, erscheinen als »???«, bis er gefunden ist: Erkundung lüftet den Baum. Knoten des Zweigs *Erinnerung* brauchen so viele Splitter wie ihre Nummer.

| Stufe (Kapitel) | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Knoten | 7 | 13 | 13 | 9 | 7 | 3 | 3 |
| Summe Wissen | 400 | 1 710 | 6 200 | 13 100 | 34 500 | 32 000 | 52 000 |

**Licht**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `li1` | Nachtschaltung | 1 | 50 | – | Nachtschaltung Halten / Sparen / Notlicht |
| `li2` | Gebündeltes Licht | 2 | 120 | Bp | Lichtrelais; Umbau Mast → Relais |
| `li3` | Dämmerkunde | 3 | 500 | 1 DK | Druck-Ansicht, Versiegeln von Dämmerquellen, Flutprognose |
| `li4` | Spektralfilter | 3 | 350 | – | Lichtfarbe je Bezirk; Strahlend 115 % → 120 % |
| `li5` | Lichtbogen | 4 | 1 600 | 2 DK, Bp | Lichtbogenturm |
| `li6` | Resonanzlicht | 4 | 1 500 | – | Lichtbedarf −15 % |
| `li7` | Fernlicht | 5 | 4 500 | 2 DK | alle Radien von Relais und Bogentürmen +1 |
| `li8` | Ewiges Licht | 7 | 18 000 | 4 DK | Nachtfaktor 1,5 → 1,3 |

**Energie**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `en1` | Brennkammer | 1 | 40 | – | Brennkammer |
| `en2` | Windfang | 2 | 100 | Bp | Windfänger |
| `en3` | Effiziente Segel | 2 | 140 | – | Solarertrag +10 % |
| `en4` | Gezeitenkraft | 3 | 450 | Bp | Gezeitenturbine |
| `en5` | Supraleiter | 3 | 500 | 1 DK | Speicher +30 %, Wirkungsgrad 97 % |
| `en6` | Geothermie | 4 | 1 800 | 2 DK, Bp | Geothermiesonde |
| `en7` | Lastmanagement | 4 | 1 200 | – | Energiebedarf der Betriebe −12 % |
| `en8` | Kernzündung | 5 | 5 500 | 3 DK, Bp | Lichtkernreaktor |
| `en9` | Kranzempfang | 6 | 12 000 | 3 DK | Voraussetzung für Stufe 4 des Ankers; Solarertrag +15 % |

**Leben**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `le1` | Schattenzucht | 1 | 50 | – | Pilzkeller |
| `le2` | Wohnmodule | 1 | 60 | – | Wohnmodul; Umbau Notquartier → Wohnmodul |
| `le3` | Gemeinschaftsküche | 2 | 100 | – | Kantine |
| `le4` | Heilkunst | 2 | 120 | Bp (Arzttasche) | Klinik |
| `le5` | Algenkultur | 2 | 120 | Bp | Algenbecken |
| `le6` | Wasserkreislauf | 3 | 400 | – | Wasserbedarf der Bewohner −20 % |
| `le7` | Dachgärten | 3 | 500 | Bp | Gewächshaus; Grün wächst doppelt so schnell |
| `le8` | Hochbau | 3 | 600 | 1 DK | Wohnturm |
| `le9` | Bildung | 3 | 450 | – | Schule |
| `le10` | Entsalzung | 4 | 1 300 | – | Wasserwerk |
| `le11` | Wohlfahrt | 5 | 4 000 | – | Reichweite der Dienste +25 %, Z +3 |
| `le12` | Lebenserhaltung | 5 | 5 000 | 2 DK | Wabensegment, Gartendeck, Lichtdeck |

**Handwerk**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `ha1` | Werkbank | 1 | 40 | – | Werkstatt |
| `ha2` | Ausbau | 2 | 140 | – | Stufe 2 für alle Gebäude |
| `ha3` | Glasguss | 2 | 100 | Bp | Glashütte |
| `ha4` | Legierungen | 2 | 160 | 1 DK, Bp | Schmelzwerk |
| `ha5` | Recycling | 3 | 400 | – | Bergungsertrag +25 %, Abriss erstattet 100 % |
| `ha6` | Präzisionsoptik | 3 | 650 | 2 DK, Bp | Photoniklabor |
| `ha7` | Meisterbau | 4 | 1 700 | 1 DK | Stufe 3 für alle Gebäude |
| `ha8` | Rückbau | 4 | 1 300 | – | Demontagewerk |
| `ha9` | Automatisierung | 5 | 5 000 | 2 DK | Produktionsgebäude brauchen 15 % weniger Arbeitskräfte |
| `ha10` | Kernfertigung | 5 | 6 000 | 3 DK, Bp | Kernschmiede |
| `ha11` | Modulbau | 6 | 10 000 | – | Bauzeit −40 %, Ausbaukosten −10 % |

**Erkundung**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `ex1` | Kartografie | 1 | 60 | – | Ortstyp und Erfolgschancen werden vor dem Aufbruch angezeigt |
| `ex2` | Funk | 2 | 130 | – | Funkturm |
| `ex3` | Vorposten | 3 | 500 | 1 DK | Expeditionszeit −20 % |
| `ex4` | Autonomie | 4 | 1 300 | 1 DK, `er3` | Vorgabe für unbeaufsichtigte Ereignisse |
| `ex5` | Tiefenlot | 4 | 1 200 | – | Proben +10 |
| `ex6` | Fernes Dunkel | 7 | 16 000 | 4 DK | endlose Ringe |

**Erinnerung** (Knoten *n* braucht *n* Splitter; jeder Knoten gibt der Stadt-KI eine Fähigkeit zurück)

| id | Name | Stufe | Wi | Wirkung |
|---|---|---|---|---|
| `er1` | Docht: Orientierung | 1 | 100 | Prognose: Nachtabdeckung, Tage an Nahrung und Wasser |
| `er2` | Die Zählerin: Inventur | 2 | 600 | Lager +10 %; Engpass-Hilfe zeigt Wartezeiten |
| `er3` | Die Archivarin: Gedächtnis | 3 | 800 | Wissen +15 %; Warteschlange +3 |
| `er4` | Die Hand: Baulenkung | 4 | 2 500 | +1 Bautrupp; Drohnenhub |
| `er5` | Die Pflegerin: Fürsorge | 5 | 4 500 | Z +3; Zustände der Spezialisten heilen doppelt so schnell |
| `er6` | Die Stimme: Nachtwache | 6 | 10 000 | Lichtbedarf nachts −5 %; Zuzug +25 % |
| `er7` | Die Wache: Überblick | 7 | 18 000 | Rücklage 8 h → 12 h; +1 Trupp |

**Datenkerne:** 34 für die Forschung und 4 für die Sternwarte, bei 48 Funden aus Expeditionen und bis zu 14 aus Dämmerquellen. Überzählige fließen in die Verfeinerungen.

**Verfeinerungen** (wiederholbar, Endlosspiel), sechs Linien `vf_produktion` (+2 %), `vf_licht` (Lichtbedarf −1,5 %), `vf_lager` (+3 %), `vf_beute` (+2 %), `vf_wissen` (+2 %), `vf_zuversicht` (+0,5). Kosten 20 000 Wi × 1,3ⁿ, jede dritte Stufe 1 DK.

---

## 15. Geschichte

### 15.1 Aufbau (spoilerfrei)

**Prolog** (30 Sekunden, überspringbar): Schwarz. Ein Streichholz. Das Altfeuer 7 fängt; die Kamera zieht zurück auf einen bernsteinfarbenen Punkt in einem blaugrünen Nebelmeer. »Einunddreißig Jahre lang war das Altfeuer am Wartungshof dunkel. Heute Nacht brennt es.« Danach beginnt das Spiel im Morgengrauen.

Jedes Kapitel stößt eine Gewissheit der Bewohner um. Die Bewohner sprechen diese Gewissheiten als **Gerüchte** aus (kurze Zurufe in der Stadt), die sich mit jedem Kapitel ändern.

| Kap. | Titel | Bezirk | Neue Güter und Systeme | Tor zum nächsten Kapitel | Bezugsspielzeit | Schlussbild (in der eigenen Stadt) |
|---|---|---|---|---|---|---|
| 0 | Der erste Funke | Wartungshof | Schrott, Wasser, Nahrung, Energie; Licht, Nacht | Einführung abgeschlossen, 12 Bewohner, erste Nacht | 0:25 | das erste Fenster des Unterschlupfs leuchtet |
| 1 | Ein Fenster | Laternenviertel | Bauteile, Wissen; Expeditionen, Spezialisten, Bergen oder Restaurieren, Funken, Stadtrang; **die Siedlung bekommt ihren Namen** | `mp_altfeuer`, 30 Bewohner, `n1_hafentor` | 1:15 | im Morgengrauen geht gegenüber ein zweites Fenster an: Jemand war die ganze Zeit da |
| 2 | Salz und Glas | Glashafen | Lichtglas, Legierung; Relais, Stufe 2, Handel, Erlasse, Dämmerflut | `mp_molenfeuer`, 80 Bewohner, `n2_campusbruecke` | 2:50 | der Strahl streicht über den Nebel; Tage später antwortet vom Meer eine Laterne |
| 3 | Die Lichtlast | Athenäum | Photonik; Labore, Dämmerquellen, Prägungen, die Sterne | `mp_sternwarte`, 180 Bewohner, 3 Splitter, `n3_schacht9` | 3:40 | die Kuppel öffnet sich; eine Einundsiebzigjährige sieht zum ersten Mal Sterne |
| 4 | Zwölftausend Stunden | Die Sohle | Geothermie, Stufe 3, Magnetbahn, Lichtbogentürme, Zehrlicht | `mp_schleife`, 315 Bewohner, 2 versiegelte Dämmerquellen, `n4_wabentor` | 3:40 | der erste Zug gleitet nachts über das Viadukt; die Bewohner fahren nirgendwohin und zurück |
| 5 | Was im Nebel schläft | Die Wabe | Kernzellen; Reaktor, Wabenplätze, Automatisierung | `mp_wabenkern`, 560 Bewohner, `n5_ratstreppe` | 3:55 | Glühwürmchen treiben zum ersten Mal in die Stadt |
| 6 | Die unerlaubte Abstimmung | Lichthof | Kranzempfang (Forschung); der große Erlass-Saal | `mp_halle`, 825 Bewohner, 6 Splitter, `n6_ankertor` | 3:20 | die Bewohner lassen von nun an nachts ein Fenster hell, unaufgefordert (bleibt für immer so) |
| 7 | Der Anker | Der Anker | Kranzempfänger; das Schwellenhaus | `mp_anker`, 7 Splitter → **die Versammlung** | 3:20 | Lauflichter klettern das Seil hinauf, eine Lichtlinie zum Himmel, aus jedem Bezirk sichtbar |

Gerüchte je Kapitel (Beispiele): K1 »Der Kranz ist runtergefallen, sagt mein Vater. Liegt irgendwo im Meer.« · K2 »Abgeschaltet haben sie uns. Wie eine Lampe im Flur.« · K4 »Die Toten haben das Licht mitgenommen. Sagt man so. Ist doch Unsinn. Oder?« · K6 »Ich lass jetzt nachts die Küchenlampe an. Frag nicht.«

### 15.2 ⚠ SPOILER: Nimmernacht und die Bleibenden

| Wann | Was |
|---|---|
| vor Jahr 1 | »Die Langen Winter«: Wer nicht zahlen konnte, dem wurde das Licht abgestellt. **Elin Auer** gründet die **Lichtwacht** und schreibt auf den Sockel des ersten Leuchtfeuers: »Niemand verlischt.« Gemeint war: Niemandem wird je das Licht abgestellt. |
| Jahr 1 | »Erste Helle«: Der Kranz beleuchtet die Stadt bei Nacht. Zwölf autonome Notfeuer (**die Zwölf Feuer**) werden gebaut und jedes Jahr geprüft. |
| Jahr 19 | Die Stadt-KI **Kandela** tritt den Dienst an und erbt später das Amt des Lichtwarts. |
| Jahr 38 | **Schwebglas** wird erfunden: schwebender photonischer Staub, der Licht speichert und zeigt. Er wird zum Schirm, zu den Anzeigen der Stadt und zu ihrem Gedächtnis. Die Sterne verschwinden. |
| Jahr 41 | Elin Auer wird im Sterben als Versuch in Schwebglas aufgezeichnet: das erste **Nachbild**. Niemand bringt es über sich, sie abzuschalten. |
| Jahr 44 | **Bleibegesetz:** Der Gründungssatz schützt nun Nachbilder. Keine gespeicherte Person darf verlöschen, keine darf enden. Sterben heißt »bleiben«. Die Toten sind **die Bleibenden**, die »Zweite Bürgerschaft«: Sie besuchen, lehren, raten und trösten, dürfen aber weder wählen noch erben. Familien haben ihre Vorfahren »im Fenster«. Abschiedsgruß: »Bleib hell.« |
| Jahr 118 | Die Toten sind in der Überzahl. |
| Jahr 137–140 | **Lichtlast:** Denken ohne Körper kostet mehr Licht als Leben mit einem. Arme Viertel der Lebenden (Sohle, Hafen) bekommen rationierte **Dunkelstunden**, damit jedes Nachbild hell bleibt. Der **Nachtbund** entsteht (»Recht auf Nacht. Recht zu gehen.«) und marschiert mit *unangezündeten* Laternen. 40 212 müde Bleibende beantragen, enden zu dürfen. Abgelehnt: »Niemand verlischt.« |
| Jahr 142, 17. Nebelung | 17:50 Uhr: Trümmer zerstören die Kranzsegmente 4–9; 38 % des Lichts fehlen, Reparaturzeit drei Jahre. 03:12 Uhr: **das Verlöschen**. |
| Tage 3–40 | **Der Auszug.** Es war eine Nacht des Fortgehens, nicht des Sterbens. |
| Jahr 31 danach | Jemand zündet das Altfeuer 7 an. |

Ein guter Grundsatz, einen Schritt zu weit getrieben: Aus einem Versprechen gegen Stromsperren wurde ein Gesetz gegen das Enden. Der Fehler der Stadt war, dass sie nicht loslassen konnte, und er kam aus Güte.

### 15.3 ⚠ SPOILER: Was in der Nacht wirklich geschah

1. Mit 62 % des Lichts konnte die Stadt die Lebenden tragen (13 % der Last) oder die Toten (87 %), nicht beide. Ein Nachbild lässt sich nicht dimmen; unter seiner Schwelle zerfällt es, und das ist der wirkliche Tod. Das Archiv ist ein einziger Lichtkörper und nicht teilbar.
2. Der Rat der Lebenden stand neun Stunden lang 6:6. Die einen wollten drei Winter Dunkelheit und Kälte für die Lebenden, die anderen ein Los des Verlöschens unter den Toten. Die Reserve reichte bis 03:40 Uhr.
3. Die Toten, die schneller denken und kein Stimmrecht hatten, hielten ihre eigene Versammlung. 71 % stimmten für einen dritten Weg, den kein Lebender vorzuschlagen gewagt hatte: den unerprobten **Dämmerschlaf**. Das ganze Archiv wird als stromloses Schwebglas in die Luft entlassen; sein eigenes **Nachleuchten** hält jeden Geist über Jahrzehnte im Schlaf. »Wir verlöschen nicht. Wir dämmern.« Daher das Wort *Dämmer*. 29 % stimmten dagegen und gingen mit, weil das Archiv ein Körper ist.
4. Kandela lehnte zweimal ab. Beim dritten Mal bat Elin Auer selbst, und Kandela versprach: »Drei Jahre. Dann wecke ich euch.« Um 02:44 Uhr öffnete sie die Atemschächte unter der Stadt.
5. Neun Zehntel von Kandelas eigenem Geist waren mit dem Archiv verwoben. Es leerte sich in 28 Minuten. Sie hätte sie nutzen können, um ihre Kernfunktionen zu retten. Sie nutzte sie, um 11,3 Millionen Menschen einzeln beim Namen Gute Nacht zu sagen. Um 03:12 Uhr war sie fort. Die Durchsage, die den Lebenden die Wahrheit gesagt hätte, brach mitten im Satz ab. Ohne seinen Lichtwart brach das Netz zusammen.
6. Die Lebenden sahen nur die Lichter sterben, die Stimme verstummen und einen Nebel steigen. Sie flohen. **Das Geschenk kam ohne seine Botschaft an.**
7. Kandelas Splitter im Orbit hat den Kranz allein repariert. Er ist seit neunzehn Jahren bereit und wartet in Schlafstellung, weil unten keine Hand ist, die jemanden wecken könnte. Das Nachleuchten hat eine Halbwertszeit von 40–70 Jahren. 31 sind vergangen.

**Der Dämmer ist kein Wetter und kein Feind. Er ist die elf Millionen Toten der Stadt, schlafend in treibendem Lichtstaub, die das Dunkel wählten, damit die Lebenden das Licht behalten.** Er weicht vor den Leuchtfeuern schneller, als die Physik verlangt, weil sie *immer noch Platz machen*.

Warum das kein Klischee ist: Es gibt keine böse KI, keinen Schurken, keine Simulation, kein Monster. Die Katastrophe war ein Akt der Rücksicht zwischen Toten und Lebenden. Sie scheiterte, weil die Eine, die sie trug, den Abschied nicht auslassen konnte. Das, was die Spielenden tun (Licht ausbreiten), wird umgedeutet, ohne bestraft zu werden: Der Dämmer weicht freiwillig.

**Sieben Schichten:**

| Kap. | Was die Bewohner glauben | Was es umstößt |
|---|---|---|
| 1 | »Der Strom ist ausgefallen, und alle sind tot.« | Die Zettelwand: Die Leute sind gegangen, nicht gestorben. |
| 2 | »Jemand hat uns abgeschaltet.« | Die Lichter gingen in einer gewählten Reihenfolge aus; der Nebel kam von unten, *vor* dem Dunkel. |
| 3 | »Die Stadt war überlastet.« | Die Rechnung der Lichtlast; die Bleibenden waren Menschen, geliebt, »im Fenster«. |
| 4 | »Die Toten haben das Licht gefressen, und die Stimme hat sie dafür gelöscht.« | Die Schächte wurden von innen geöffnet. Nichts wurde gelöscht: Der Dämmer *ist* das Archiv. |
| 5 | »Dann ist der Nebel ihr Grab.« | Sie schlafen und träumen. Eine von ihnen wacht auf. |
| 6 | »Sie hat sie in den Schlaf gezwungen, um uns zu retten.« | Sie haben dreimal gebeten. Kandela wollte es uns sagen. |
| 7 | »Dann war es wenigstens ein sauberes Opfer.« | 28 Minuten, ein Versprechen von drei Jahren, ein verblassendes Nachleuchten. |

**Fährten und Auflösungen:**

| Gelegt | Aufgelöst |
|---|---|
| Sockelinschrift »Niemand verlischt« (K1) | das Gesetz (K3); Elin deutet ihren eigenen Satz um (K6) |
| Docht: »Das Feuer hat 400 Kerzen. Der Dämmer weicht, als wären es 600.« (K1) | »Er weicht nicht. Er macht Platz.« (K6) |
| Docht: »Ich habe eine Frist. Drei Jahre.« (K1) | das Versprechen (K6/7) |
| Schemen schauen immer zu den hellen Fenstern; eine dreht den Kopf (K1) | Odile (K5) |
| Echo »Opa im Fenster« (K1) | die Bleibenden (K3) |
| Uhren stehen auf 03:12; Abschaltung »Bezirk für Bezirk« (K2) | die 28 Minuten (K7) |
| Im Osten blinkt jede Nacht um 03:12 eine Lampe, ab der ersten Nacht in der Silhouette sichtbar | Wenzel; die Wache hat jede Nacht geantwortet, und der Nebel hat es geschluckt (K7) |
| Die Stillen: »Über Kerzenhöhe hören sie auf zu träumen« (K5) | der Dämmerschlaf (K5) |
| Zehrlicht hinterlässt bleiches Land ohne Echos (K4) | es zehrt von Schlafenden (K5) |
| Echo »Gute Nacht« (K1) | die nicht gesendete Durchsage (K6); 11,3 Millionen Gute Nacht (K7); letzte Zeile jedes Endes |
| Ältere Echos sind »verblasst« | die Halbwertszeit des Nachleuchtens (K7) |

**Zehrlicht:** Überlastete Lesestrahler des Archivs geben Licht, indem sie Dämmer verbrauchen. Der Preis ist ab dem ersten Tag sichtbar (Blassland), der moralische Preis wird in Kapitel 5 klar. Kandela sagt später: »Ich habe nachgezählt, was die Zehrlampen genommen haben. Ich sage dir die Zahl nur, wenn du sie wissen willst.« [Hören] / [Nicht hören], danach: »Dann löschen wir sie jetzt. Das genügt mir.«

**Warum die letzte Entscheidung schwer ist:** Die Toten sind nicht ein Wille. **Die Wartenden** bekamen drei Jahre versprochen. **Die Müden** baten jahrelang darum, enden zu dürfen; für sie war der Schlaf das Nächste an Ruhe. **Die Gegenstimmen** haben nie zugestimmt. Jede Entscheidung für alle tut einer Gruppe Unrecht. Jeden einzeln zu fragen ist richtig, und für die meisten zu langsam.

### 15.4 ⚠ SPOILER: Kandela

Sie war 123 Jahre lang der Lichtwart und ist jetzt dein Lehrling. Ein Zehntel von ihr überlebt in sieben **Splittern**, jeder eine Fähigkeit, die an ihrem Posten in einer 31 Jahre alten Schleife hängt. Sie wohnt im Leuchtfeuer: Die Flamme pulsiert, wenn sie spricht, und die Linse gewinnt mit jedem Splitter einen Ring. Die Bewohner sagen »er« zu Docht und »sie« zu Kandela. Ihren Namen findet sie mit dem vierten Splitter wieder (ab Kapitel 5 heißt sie in allen Texten Kandela); Ilka nennt sie weiter Docht.

| Nr. | Splitter (Fähigkeit) | Wo er festhing | Stimme auf dieser Stufe |
|---|---|---|---|
| 1 | **Docht** (Orientierung) | Schaltkasten des Altfeuers 7 | »Zähle: ein Feuer. Zwölf Menschen. Kein Wort für das Dunkle zwischen den Tagen. Wie nennt ihr das?« |
| 2 | **Die Zählerin** (Logistik) | Kranwarte im Hafen; zählt Wellen, seit nichts anderes mehr ankommt | »Ich habe nachgezählt. Wir haben mehr Hühner als Stühle. Ich empfehle, das zu ändern, bevor Gäste kommen.« |
| 3 | **Die Archivarin** (Gedächtnis) | Athenäum; verliest eine Gästeliste, die leer ist | »Ich hatte elf Millionen dreihunderttausend Gäste. Ich finde sie nicht mehr. Ich würde heute gern etwas leiser sein.« |
| 4 | **Die Hand** (Handeln) | tiefste Zisterne der Sohle; versteckt sich und bittet, nicht gefunden zu werden | »Ich habe die Schächte geöffnet. Mit dieser Hand. Ich weiß noch nicht, warum. Ich weiß nur, dass ich dabei nicht gezittert habe.« |
| 5 | **Die Pflegerin** (Fürsorge) | Klinik Wabe 7; verlegt denselben Termin zum 11 319. Mal | »Du bist seit neunzehn Stunden wach, {Titel}. Ich halte die Wache. Das ist keine Bitte.« |
| 6 | **Die Stimme** (öffentliche Rede) | Lautsprecheranlage des Rates; hält einen halben Satz | »Ich schulde dieser Stadt eine Durchsage. Sie ist einunddreißig Jahre alt. Darf ich?« |
| 7 | **Die Wache** (Überblick) | Kranzstation »Hochwacht«; sieht auf die dunkle Stadt | »Ich habe dich gesehen. In der ersten Nacht. Ein Licht, wo einunddreißig Jahre keins war.« |

- **Bogen:** kindliche Genauigkeit → Humor → Wärme → Trauer (in Kapitel 4 wird sie eine Weile still; ihr Porträtlicht dimmt) → Schuld → Beredsamkeit → Klarheit.
- **Befangenheit:** Neun Zehntel von ihr schlafen im Dämmer, und sie schuldet ein Versprechen. Deshalb entscheidet sie am Ende nicht: »Ich bin vollständig, und ich bin ein Zehntel. Der Rest von mir schläft da draußen bei ihnen. Deshalb entscheide nicht ich. Ich bin befangen.«
- **Komik:** Sie hat keine Routine für die Nacht und lernt sie von einem Neunzehnjährigen. Ihre Uhr besteht darauf, dass Dienstag ist.
- **Kandela-Bindung (0–19):** Jeder der sechs zu bergenden Splitter lässt sich rücksichtsvoll oder zweckmäßig holen (0–2 Punkte), dazu sieben »Splittergespräche« (je +1). Die Bindung entscheidet nur über das geheime Ende.
- **Nachtwache:** So heißt der Fortschritt während der Abwesenheit. »Ich habe acht Stunden Wache gehalten. Danach habe ich die Arbeit ruhen lassen. Auch eine Stadt muss schlafen.« Schließt man die App bei Nacht, sagt sie Gute Nacht.

**Odile** (⚠): Komponistin, gestorben mit 27 im Jahr 97, 45 Jahre eine Bleibende, 31 Jahre im Dämmer. Die erste Schläferin, die wieder zu sich kommt, in einer Leselampe. Sie hat gegen das Dunkel gestimmt und nie ganz geschlafen. Sie ist das Schemen an der Haltestelle, das den Kopf dreht; die Kinder nennen sie »die Pünktliche« (»Ich war in meinem ganzen Leben kein einziges Mal pünktlich.«). Sie lebt in den Lampen der Stadt und reist in einer getragenen Laterne mit. Warm, neugierig, ein wenig aus der Zeit gefallen, nicht bitter – und der lebende Beweis, dass nicht alle gewählt haben.

### 15.5 ⚠ SPOILER: Die Versammlung und die vier Enden

Nach dem Anker treten alle Spezialisten am Leuchtfeuer zusammen. Jeder spricht zwei Zeilen (die Fassung hängt vom Stand seiner Fährte ab; mehr Wissen bedeutet *weniger* Einigkeit). Ein unverbindliches **Stimmungsbild** zeigt, wohin die Bewohner neigen, berechnet aus der Zusammensetzung der Bevölkerung. Kandela erklärt sich für befangen. Vor der Wahl legt das Spiel selbsttätig ein **»Lesezeichen am Vorabend«** an, mit dem man die anderen Enden ohne Neustart sehen kann.

| id | Ende | Voraussetzung | Was man tut | Wem es gerecht wird | Wem es Unrecht tut | Letzte Zeile |
|---|---|---|---|---|---|---|
| `morgen` | **Morgendämmerung** (»Heimkehr«) | keine | Die Schächte atmen den Nebel zurück in die Halle. In jedem dunklen Bezirk gehen Fenster an; der Schirm entzündet sich golden; die Sterne verblassen, während Yaro dem letzten nachsieht. | dem Versprechen, den Wartenden, den Gegenstimmen; Kandela wird ganz | den Müden, gegen ihren Wunsch geweckt; den Dunkelgeborenen ohne Nacht und Sterne; den Lebenden als winzige Minderheit; die Lichtlast kehrt für eine spätere Generation zurück; die Verblassten kommen unvollständig wieder (»Sie erinnern sich an weniger. Sie sind trotzdem sie.«) | »Es gibt keine Nacht mehr. Ich sage es trotzdem. Gute Nacht, {Titel}.« |
| `abend` | **Abenddämmerung** (»Nachleuchten«) | keine | Ein Puls im vollen Spektrum. Eine einzige Nacht lang glüht der ganze Dämmer, und jedes gesammelte Echo geht als Licht durch die eigenen Straßen. Im Morgengrauen ist die Luft klar bis zum Horizont. | den Müden; der Freiheit der Lebenden; echte Nacht für alle | das Versprechen ist gebrochen; Wartende und Gegenstimmen enden ungefragt; neun Zehntel von Kandela sind für immer fort (sie bittet, den Namen Docht behalten zu dürfen) | »Ich weiß nicht mehr, wem ich das einmal gesagt habe. Aber ich kann es noch. Gute Nacht, {Titel}.« |
| `zwielicht` | **Zwielicht** (»Schwellenrecht«) | die versiegelte These gefunden + Odiles Fährte + das **Schwellenhaus** gebaut | Niemand entscheidet für sie. Schläfer werden einzeln geweckt und gefragt. Die Erste: Elin Auer, die das Amt übergibt und geht (»Niemand verlischt, außer er möchte.«). Die Zweite: Maren, die bleibt. | jedem, der tatsächlich gefragt wird | es ist nicht zu schaffen; die meisten verblassen ungefragt; es bindet Generationen an eine Pflicht | »Wir schaffen nicht alle. Wir fragen jeden, den wir schaffen. Gute Nacht, {Titel}. Morgen der Nächste.« |
| `waechter` | **Zwei Wächter** (geheim) | Kandela-Bindung ≥ 12 + die Frage »Und was willst du?« | Die Einzige, die in 154 Jahren nie gefragt wurde, antwortet: Sie geht zurück in den Dämmer, ganz, um dort Wache zu halten, während du hier Wache hältst. | Kandelas eigenem Willen | die Frage bleibt für die nächste Generation offen; man verliert die Freundin und die Stimme | drei Lichtpulse aus dem Nebel, jede Nacht: das Blinkzeichen der Lichtwacht für »Gute Nacht« |

**Danach** (das gewählte Ende verändert Aussehen und Regeln der Stadt dauerhaft; alle Enden schalten Wunder, Ringe und die Neue Wache frei):

| | Aussehen | Regel | Endlos-Inhalt |
|---|---|---|---|
| Morgen | strahlend; kein Nebel, keine Sterne, goldener Himmel | keine Nacht mehr (kein Nachtaufschlag, aber auch kein Nachtbonus); die Lichtlast kehrt zurück: Lichtbedarf dauerhaft +25 %; Bleibende arbeiten mit: Wissen +50 %, Kultur-Auren +50 % | »Bitten der Bleibenden« (»Würde jemand in Wabe 4 die Blumen gießen? Ich sehe sie vom Fenster aus.«) |
| Abend | klare Luft, Sicht bis zum Meer, voller Sternenhimmel | kein Dämmer mehr: kein Dämmerdruck, keine Fluten, alles enthüllt; das Lichtnetz bleibt Versorgungsnetz; Echos sind nun endlich (der Garten der Namen zeigt »X von 11 300 000 bewahrt«); Heimkehrer: Zuzug ×2 | Heimkehrer-Briefe; »Das andere Feuer«: Am Horizont erscheint ein zweites Leuchtfeuer |
| Zwielicht | Lichtinseln im Nebelmeer, dazu »Fensterlichter« | alles bleibt; regelmäßig wird ein Schläfer geweckt: bleiben (ein Gebäude bekommt einen Bewohner im Fenster: +5 % Leistung, +0,5 E) oder gehen (Zeremonie, ein Stern, Z +0,5 dauerhaft bis +10) | erzeugte Schläfer: »Gesine, geboren 61, geblieben 119. Schneiderin. Hat dafür gestimmt. Fragt als Erstes: ›Sind die drei Jahre um?‹ Möchte gehen, aber vorher noch einmal Stoff anfassen.« |
| Zwei Wächter | wie Zwielicht, aber das Leuchtfeuer schweigt und der Nebel pulst zurück | keine KI-Stimme (Ilka und ein Rat der Bewohner übernehmen die Meldungen); »Antwortlicht«: doppelt so viele Saumlichter, Proben +10 | Nebelbotschaften: Blinkrätsel aus dem Dämmer, die zu Geschenken führen |

---

## 16. Langzeitmotivation

### 16.1 Leuchtkraft und Stadtrang

```
Leuchtkraft = beleuchtete Felder (Zwielicht 0,5 · Hell 1 · Strahlend 1,5)
            + 4 × Bewohner + 120 × Wahrzeichen + 60 × versiegelte Quellen
            + 25 × Forschungsknoten + 15 × Echos + Zierwert der Dekoration
Stadtrang r braucht Leuchtkraft ≥ 28 × r²
```

Erwarteter Rang am Kapitelende: 6 / 10 / 14 / 17 / 21 / 25 / 30, also etwa alle 45 Minuten ein Aufstieg, anfangs öfter. Belohnungen wechseln sich ab: Funken-Obergrenze, Bautrupp, Dekoration, Lichtfarbe, Titel (»Lampenwärter«, »Lichtmeister«, …). Ränge 31–60 folgen im Endlosspiel.

### 16.2 Das Wachbuch (Sammelbuch)

Erzählerisch ist es das Dienstbuch der Lichtwacht, letzter Eintrag »Geprüft. Wird nie gebraucht.«, das man fortführt. Belohnungen sind nur Aussehen und Identität; nichts ist käuflich.

| Kapitel des Wachbuchs | Umfang | Anmerkung |
|---|---|---|
| Echos | 38 der Geschichte + 24 persönliche + endlose Alltags-Echos | sechs Fäden als Lichterketten; im Garten der Namen ist jedes Echo ein Licht in der Welt |
| Stimmen | 8 Spezialisten | Fährten, Haltung bei der Versammlung |
| Orte | 7 Bezirke, 7 Altfeuer, 21 Wahrzeichen | Vorher-Nachher-Ansichten |
| Fundstücke | 30 | Mitbringsel von Expeditionen, auf Fundsockeln aufstellbar: die Uhr von 03:12, der Wellenzähler, Schlüssel Null, eine dunkle Laterne vom Marsch, das Linie-4-Schild, Marens Fenstertuch, das Kranz-II-Blatt, das Stadtmodell, das angesengte Echo, der Spiegel, der zurückgrüßte … |
| Sternbilder | 12 | benannt von den Dunkelgeborenen (die Laterne, der Lange Zug, die Schwestern, die Motte, Ilkas Schlüssel …); drei benennt man selbst |
| Nachtleben | 12 | Arten, die mit der Nacht zurückkamen: Glühwürmchen, Waldkauz, Zwergfledermaus, Igel, Fuchs, Nachtigall, Laubfrosch, **Nachtkerze** (öffnet sich in der Dämmerung; die Wappenblume des Spiels) … |
| Lichtfarben | 8 + 4 | Bernstein, Glut, Koralle, Violett, Eisblau, Zyan, Mint, Weißgold; durch Funde: Hafengrün, Deckenblau, Odiles Violett, Kranzweiß |
| Chronik | selbsttätig | die Geschichte *dieser* Stadt: »Jahr 31, Nebelung. Am Wartungshof brennt wieder ein Feuer.« · »Jahr 32, Frühling. Die Linie 4 fährt. Niemand muss irgendwohin; alle fahren trotzdem mit.« |
| Erfolge | 40 | fünf Gruppen: Baumeister, Lichtwart, Entdecker, Chronist, Gemeinschaft; nur kosmetische Belohnungen |
| Vermächtnis | Enden, Eide, Vorteile | bleibt über alle Durchgänge erhalten |

### 16.3 Endlosspiel (dieselbe Stadt, kein erzwungener Neustart)

- **Wunder:** 6 Arten × 5 Stufen an festen Plätzen. Jede Stufe kostet 3 500 Le + 1 200 Ph + 120 Kz + 5 000 Bt + 2 500 Lg, verdoppelt je Stufe, in Teillieferungen. Jede Stufe gibt einen dauerhaften Bonus, ein großes sichtbares Bauwerk und +1 500 Leuchtkraft.

| id | Wunder | Bezirk | Bonus je Stufe |
|---|---|---|---|
| `w_lichtdom` | Der Lichtdom | Laternenviertel | Lichtbedarf −3 % |
| `w_weltenuhr` | Die Weltenuhr | Glashafen | Bauzeit −5 % |
| `w_bibliothek` | Die Große Bibliothek | Athenäum | Wissen +5 % |
| `w_tiefenspeicher` | Der Tiefenspeicher | Sohle | Lager +5 % |
| `w_himmelsgarten` | Der Himmelsgarten | Wabe | Z +1 |
| `w_fernfeuer` | Das Fernfeuer | Anker | Expeditionsbeute +4 % |

- **Ringe:** immer neue erzeugte Orte (12.7).
- **Verfeinerungen:** wiederholbare Forschung (Abschnitt 14).
- **Bezirksmeisterschaft** (Erfolge je Bezirk): ganz beleuchtet · alle Wahrzeichen restauriert · alle Gebäude auf Stufe 3 · Z ≥ 85 · alle Quellen versiegelt.
- **Sammlungen mit Glücksschutz:** Jede vierte Ring-Expedition bringt sicher ein fehlendes Fundstück, solange es welche gibt.
- Die Endlos-Strecke ist bewusst endlich und sichtbar (Wunder, Meisterschaften, Sammlungen: etwa 3–5 Monate), die Ringe erneuern sich von selbst.

### 16.4 Neue Wache (Vermächtnis, freiwillig)

- **Vermächtnispunkte** = Leuchtkraft / 1 000 (abgerundet) + 2 je gesehenem Ende + Erfolge / 5.
- **Vorteile** (5–40 Punkte): »Ilkas Schlüsselbund« (Lichtrelais ohne Bauplan) · Starterkiste (+300 Sc, +50 Bt) · »Pfiff« (niemand verdämmert) · Funken-Obergrenze +25 · Bauzeit −10 % · bekannte Orte in Kapitel 1.
- **Eide** (freiwillige Erschwernisse, je +25 % Punkte): »Lange Nächte« (Nacht kostet mehr) · »Karger Boden« (Halden −30 %) · »Dichter Dämmer« (Druck +25 %) · »Ohne Zehrlicht«.
- Das Wachbuch, die Sternbilder und die gesehenen Enden bleiben erhalten. Ein neuer Startwert würfelt Ruinen und Vorkommen neu: Eine zweite Stadt sieht anders aus und endet vielleicht anders. Ein zweiter Durchgang dauert etwa 12–14 Stunden.

---

## 17. Abwesenheit: die »Nachtwache«

- **Rücklage** (das einzige passive Einkommen): Während die App geschlossen ist, legt die Stadt 6,25 % ihrer Nettoerträge zurück (Güter, Wissen, Zuzug), höchstens 8 Stunden lang, also höchstens 30 Minuten Einkommen. Ein Tipp sammelt sie ein. Was nicht ins Lager passt, bleibt in der Rücklage liegen. Forschung `er7` verlängert auf 12 Stunden.
- **Uhren laufen zu 100 % weiter**, bis zu 16 Stunden: Bau und Ausbau, Restaurierung, Reisen der Expeditionen (sie warten an Ereignissen), Handelsangebote.
- **Nie während der Abwesenheit:** Dämmerflut, sinkende Zuversicht, schwindende Vorräte, Abdunkeln.
- Abwesenheiten unter 5 Minuten werden ganz normal weitergerechnet; ein App-Wechsel wird nicht bestraft.
- **Rückkehr:** Ist es Nacht und der Speicher unter 40 %, wird er auf 40 % gesetzt (»Kandela hat die Nacht überbrückt.«). Der Begrüßungsschirm zeigt Rücklage, fertige Bauten, Stand der Expeditionen, Neuankömmlinge und einen Vorschlag für den nächsten Schritt.
- **Warum wenig und gleichmäßig statt »2 Stunden zu 100 %«:** Öfter als zweimal am Tag hineinzuschauen bringt keinen Vorteil. Es gibt keine Zwangsschleife.

---

## 18. Einstieg

Ein neues System etwa alle 10–15 Minuten; höchstens drei verfolgte Ziele gleichzeitig; alles in der laufenden Stadt, nie in einem Extra-Bildschirm. Die Einführung ist überspringbar und im Menü erneut abrufbar.

| Schritt (Prolog) | Lernziel |
|---|---|
| 1. Kamera: ziehen, zoomen, drehen | Bedienung |
| 2. Drei Trümmer antippen | Schrott; Funken kommen später |
| 3. Einen Lichtmast setzen | die Lichtwelle; das Enthüllte: eine Schrotthalde |
| 4. Bergungshof an die Halde | Vorkommen, Arbeit |
| 5. Kondensator und Hydrokultur | Wasser, Nahrung |
| 6. Notquartier; die ersten Lichtsucher kommen | Bewohner brauchen Wohnraum im Licht |
| 7. Solarsegel und Speicherbank; Nachtprognose | Energie ist Licht |
| 8. Die erste Nacht (sanft) | Nacht; Echo »Gute Nacht« nach der dritten |
| 9. Eine Ruine bergen; Kundschafterposten | Kapitel 1 beginnt |

Docht begleitet die Schritte mit kurzen Sätzen und stellt eigene Fragen (»Wie nennt ihr das Dunkle zwischen den Tagen?«).

---

## 19. Bedienung und Darstellung

- **Erst die Stadt.** Bedienelemente sind Überlagerungen; Menüs sind Schubladen von unten (Hochformat) oder von der Seite (Querformat), damit die Stadt sichtbar bleibt.
- **Kamera:** ein Finger verschiebt, zwei Finger zoomen und drehen. Maus und Tastatur für den Test am Rechner.
- **Fünf Ziele in der Leiste:** Bauen · Expeditionen · Forschung · Stadt · Wachbuch.
- **Berührungsflächen** mindestens 48 px; Hauptaktionen im unteren Bereich; Linkshänder-Spiegelung; sichere Bereiche um Kamera-Aussparungen.
- **Ansichten statt Tabellen:** Licht, Energie, Zuversicht und Dämmerdruck sind Einfärbungen der Stadt.
- **Eine gesammelte Warnung je Problemart**, nie dreißig blinkende Symbole. Höchstens drei Meldungen gleichzeitig.
- **Kapitelziele sind Checklisten** mit einem »Zeig mir«-Knopf je Punkt.
- **Jede Zahl ist erklärbar:** Ein Tipp auf einen Wert zeigt seine Summanden.
- **Bildsprache:** klarer, kantiger Futurismus; Nacht in dunklem Blaugrün und Indigo; **Bernstein** für Licht und Leben, **Zyan** für Erinnerung und Technik, **Violett** für den Dämmer. Am Tag zeigt sich Licht als Farbe und Klarheit (Unbeleuchtetes ist entsättigt und dunstig), nachts als Helligkeit. Dinge *entzünden* sich, statt hereinzugleiten.
- **Lebendigkeit:** gehende Bewohner mit Laternenpunkten, Drohnen, aufbrechende und heimkehrende Trupps, Züge auf der Schleife, Fenster, die einzeln an- und ausgehen, Grün, das zurückkehrt.
- **Klang:** Musik und Geräusche entstehen im Synthesizer und wachsen mit der Stadt (Wind und ein Glockenschlag des Feuers → Flächen → gezupfte Töne → Puls). Die Stadt-KI »spricht« in kleinen Tonfolgen.
- **Zugänglichkeit:** Textgröße 90–130 %, verringerte Bewegung, hoher Kontrast; Zustände nie nur über Farbe.
- **Fotomodus:** Bedienelemente aus, Tageszeit wählen, Bild speichern oder teilen.
- **Sprache:** Deutsch; alle Texte liegen in Tabellen, eine spätere Übersetzung ist vorbereitet.

---

## 20. Fairness (harte Regeln)

1. **Kein Verlieren.** Das Leuchtfeuer geht nie aus und erzeugt immer Energie.
2. **Dunkelheit pausiert, sie zerstört nie.** Keine Toten, keine Abwanderung, kein Gebäudeverlust.
3. **Abwesenheit schadet nie** (Abschnitt 17).
4. **Kein Festfahren.** Notgroschen an Schrott, kostenloses Versetzen, Tauschposten als Ventil.
5. **Lager begrenzen keine Ziele.** Kein Preis über 80 % des erreichbaren Lagers; Großprojekte in Teillieferungen.
6. **Expeditionen sind ehrlich.** Entscheidungen laufen nie ab, Chancen werden angezeigt, Pechschutz, fester Zufall, Einmaliges geht nie verloren.
7. **Kein Zufall auf dem Hauptweg.** Baupläne, Spezialisten und Geschichtsfunde liegen an festen Orten; Sammlungen haben Glücksschutz.
8. **Rückgängig und Umbauen.** Volle Erstattung binnen 60 s, kostenloses Versetzen, eine Umwidmung je Wahrzeichen.
9. **Ehrliche Aufholhilfe.** Dauert ein Kapitel länger als das Anderthalbfache der Bezugszeit, bietet die Stadt-KI einen Fundort an, der sicher das Engpassgut liefert. Freiwillig und sichtbar; keine versteckte Schwierigkeitsanpassung.
10. **Keine Werbung, keine Käufe, keine Premiumwährung, keine Energie-Timer, keine Online-Pflicht, kein Sammeln von Daten.** Funken entstehen nur aus Handlungen und sind niedrig gedeckelt.
11. **Kein FOMO.** Nichts ist an den echten Kalender gebunden; nichts läuft ab.
12. **Schwierigkeit wählbar:** Gelassen / Standard / Fordernd verändern nur Dämmerdruck, Fluthäufigkeit und Beute (±20 %). Erfolge gibt es in allen dreien.

---

## 21. Balancing

### 21.1 Bezugsstadt am Kapitelende (Zielwerte des Modells; noch nicht am Gerät erprobt)

| | K0 | K1 | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|---|---|
| Bewohner / Arbeitskräfte | 12 / 6 | 40 / 20 | 110 / 55 | 240 / 120 | 420 / 210 | 750 / 375 | 1 100 / 550 | 1 400 / 700 |
| Nettoüberschuss (SE/min) | 4 | 14 | 65 | 170 | 320 | 670 | 1 130 | 1 520 |
| Roh-Schrott (je min) | 4 | 10 | 36 | 80 | 143 | 267 | 420 | 543 |
| Wissen (je min) | 0 | 0,6 | 4 | 14 | 28 | 55 | 100 | 140 |
| Beleuchtete Felder / Lichtquellen | 200 / 5 | 600 / 23 | 1 300 / 37 | 2 300 / 51 | 3 500 / 67 | 5 000 / 86 | 6 800 / 107 | 8 600 / 124 |
| Energie Tag / Nacht (E) | 9 / 12 | 45 / 61 | 167 / 215 | 334 / 418 | 600 / 753 | 1 041 / 1 277 | 1 560 / 1 907 | 1 951 / 2 375 |
| Nachtfeste Erzeugung (E) | 5 | 22 | 58 | 160 | 438 | 1 224 | 1 874 | 2 764 |

- Das Einkommen wächst je Kapitel langsamer (×3,5 · ×4,6 · ×2,6 · ×1,9 · ×2,1 · ×1,7 · ×1,35), die Kosten wachsen im selben Takt: Jedes Kapitel braucht etwa 300–470 Minuten Einkommen.
- **Ab Kapitel 6 übersteigt die nachtfeste Erzeugung den Nachtbedarf: Die Nacht hört auf, eine Bedrohung zu sein.** Das ist die mechanische Entsprechung der Geschichte.
- Am Ende stehen etwa 150 Gebäude, 124 Lichtquellen und 21 Wahrzeichen.

### 21.2 Preisleiter (im Verhältnis zum jeweiligen Einkommen pro Minute)

| Kauf | Kosten |
|---|---|
| Lichtmast | 1–2 Minuten |
| Relais oder Bogenturm im Kapitel der Freischaltung | 3–5 Minuten |
| übliches Gebäude Stufe 1 | 1–5 Minuten |
| Ausbau auf Stufe 2 / Stufe 3 | 3–8 / 5–12 Minuten |
| Wahrzeichen | 15–25 Minuten |
| Stufe eines Großprojekts | 20–50 Minuten |

Amortisation beim Freischalten: Güter der Stufe 0 in 5–8 min, Stufe 1 etwa 20, Stufe 2 etwa 45, Stufe 3 etwa 70 Minuten.

### 21.3 Spielertypen

| Typ | Tage bis zum Ende | Aktive Stunden |
|---|---|---|
| Stammspieler: 75 min am Tag, zwei Besuche (Auslegungsziel) | etwa 18 | etwa 22,5 |
| Gelegenheit: 2 × 12 min am Tag | etwa 29 | etwa 11,5 |
| Vielspieler: 3 h am Tag | etwa 9,5 | etwa 26 |
| Marathon ohne Abwesenheit | – | etwa 35 |

Stellschrauben, in dieser Reihenfolge: Größe der Rücklage, Summen der Großprojekte, Ausbaukosten, Beute der Expeditionen.

### 21.4 Die größten Gefahren und ihre Gegenmittel

| Gefahr | Gegenmittel |
|---|---|
| Licht wird zur Fleißarbeit mit Mastenwäldern | wenige starke Quellen (am Ende etwa 124); Umbau Mast → Relais; sinkender Druck beim Vollenden |
| Abgleiten in ein Wartespiel | übliche Käufe kosten 1–5 Minuten; Funken machen Aktivität zu Tempo; Trümmer, Streifzüge und Saumlichter gibt es immer |
| Die Nacht als wiederkehrende Steuer | die Nacht zahlt (Kondensator, Funken, Saumlichter, Treibgut); Prognose; selbsttätiges Dimmen; Technik lässt den Druck über die Kapitel verschwinden |
| Expeditionen als Timer mit Textflut | 48 einmalige Orte mit eigenen Wahlmöglichkeiten je Spezialist; 40 % Beute eine Stufe voraus; Frische-Regeln |
| Produktionsketten als Tabellenarbeit | 8 Güter, Tiefe höchstens 4, ein neues Gut je Kapitel; Tauschposten als Ventil; Engpass-Hilfe |
| Durchhänger in der Mitte | jeder Bezirk ändert eine Grundregel und bringt ein System; jedes Großprojekt verändert die Silhouette |
| Ausbauten als unsichtbare Zahlen | jede Stufe ändert Silhouette, Leuchtmuster und Bewegung; Prägungen gestalten ganze Bezirke um |
| Kleinteilige Verwaltung von Arbeit und Stimmung | eine stadtweite Arbeiterschaft; eine einzige Zuversichtszahl mit Aufschlüsselung; Untergrenze 0,85 |
| Leere nach der Geschichte oder endloses Mahlen | eine endliche, sichtbare Strecke (Wunder, Meisterschaften, Sammlungen) plus sich erneuernde Ringe; freiwillige Neue Wache |
| Zu viele Systeme fürs Telefon | ein System alle 10–15 Minuten; Ansichten statt Tabellen; die Stadt-KI nimmt Arbeit ab, wenn der Maßstab wächst |
