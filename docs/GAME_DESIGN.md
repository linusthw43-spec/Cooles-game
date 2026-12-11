# AFTERLIGHT — Game Design Dokument

Status: **verbindlich** (v1.1, nach Design- und Technikprüfung überarbeitet). Dieses Dokument beschreibt das Spiel, das gebaut wird. Die technische Umsetzung steht in `docs/ARCHITECTURE.md`; die dort festgelegten Bezeichner (ids) sind identisch mit den hier in `code-schrift` genannten. Alle Zahlen sind Startwerte für das Balancing und liegen als Daten vor (`content/city/balance.ts` und die Inhaltstabellen), nie verstreut im Code.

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
| Bevölkerung | 12 → 1 400 Bewohner über die Geschichte; im Endlosspiel wächst die Stadt durch Heimkehrer weiter (16.3) |
| Stadt | 7 Bezirke auf einer zusammenhängenden Karte (128 × 128 Felder), 53 baubare Gebäudetypen mit bis zu 3 Ausbaustufen, 21 Wahrzeichen mit je zwei Bestimmungen, 7 Großprojekte |
| Forschung | 53 Knoten in 6 Zweigen (»Wiederfinden«) |
| Expeditionen | 48 verfasste Orte, 44 Ereignisse (30 einmalige, 14 Vorlagen), 8 Spezialisten, 62 verfasste Echos, danach endlose Ringe mit erzeugten Orten |
| Geschichte | Prolog + 7 Kapitel, 4 Enden, danach Endlosspiel und »Neue Wache« (Vermächtnis) |
| Umfang | etwa 22 Stunden aktives Spiel über etwa 18 Tage für die Geschichte; danach etwa 2–3 Monate an sichtbaren Zielen und endlose Ringe |
| Geschäftsmodell | Keine Werbung, keine Käufe, keine Wartezeit-Energie, keine Online-Pflicht |

---

## 1. Vision und Säulen

**AFTERLIGHT ist ein Aufbauspiel, in dem man eine tote Stadt nicht ersetzt, sondern zurückholt.** Man beginnt mit einem Unterschlupf an einem einzigen wieder entzündeten Leuchtfeuer inmitten eines violetten Nebels. Am Ende leuchtet eine Metropole, die in jedem Spielstand anders aussieht. Unterwegs erfährt man, warum es dunkel wurde, und muss entscheiden, was das Licht eigentlich schuldig ist.

Fünf Säulen tragen jede Designentscheidung:

1. **Licht ist alles.** Gebäude arbeiten nur im Lichtnetz. Licht drängt den Dämmer zurück und enthüllt Ruinen. Licht kostet Energie, nachts mehr. Der Fortschritt ist in jedem Nachtbild ablesbar.
2. **Zurückgewinnen statt planieren.** Die Stadt ist schon da: Straßen, Ruinen, Wahrzeichen. Man räumt, birgt, bewahrt, restauriert und baut dazwischen. Jede Ruine ist eine Entscheidung zwischen Material und Erinnerung.
3. **Entdecken treibt den Aufbau.** Bewohner, Baupläne, Datenkerne, Echos und neue Bezirke kommen ausschließlich aus Expeditionen und aus dem, was das Licht freilegt. Die Stadt bestimmt, wie weit man gehen kann; die Funde bestimmen, was man bauen kann.
4. **Eine Geschichte, die die Spielhandlung umdeutet.** Das Rätsel des Verlöschens wird in sieben Schichten aufgelöst. Die letzte Entscheidung ist moralisch offen und hat vier Enden.
5. **Respekt vor der Zeit der Spielenden.** Nichts verfällt, niemand stirbt, Abwesenheit schadet nie. Spielen erzeugt Tempo; Warten wird nie verkauft.

---

## 2. Was AFTERLIGHT außergewöhnlich macht

- **Ein dunkles Spiel, das heller wird.** Der Bildschirm beginnt als ein bernsteinfarbener Punkt in blaugrünem Nebel. Jede Lichtquelle schiebt eine sichtbare Welle hinaus, Laternen springen der Reihe nach an, Fenster gehen an. Der stärkste Moment des Spiels ist immer die nächste Nacht.
- **Die Nacht ist kein Strafsystem.** Sie kostet mehr Licht, aber sie zahlt auch: Kondensatoren liefern mehr, Funken fallen reichlicher, am Saum des Lichts erscheinen Saumlichter und Echos. Spätere Technik macht die Nacht Schritt für Schritt ungefährlich; das ist zugleich die erzählerische Wendung.
- **Der Nebel ist kein Feind.** (Mehr dazu im Spoiler-Teil.) Es gibt keine Monster, keine Angriffe, keinen Verlust. Die Spannung kommt aus Planung, Entdeckung und Bedeutung.
- **Jede Stadt ist ein Unikat.** Feuerfarbe und Name der Siedlung wählt man in den ersten Minuten. Vorkommen und Ruinen werden pro Spielstand gewürfelt; jede Ruine wird geborgen oder bewahrt; 21 Wahrzeichen haben je zwei Bestimmungen, die verschieden aussehen und nachts verschieden leuchten; jeder Bezirk bekommt eine Farbe und eine von drei Prägungen, die seine gewöhnlichen Häuser umgestaltet; Erlasse und Bräuche sind im Stadtbild zu sehen; Andenken von Expeditionen stehen in den Straßen; das gewählte Ende verändert Himmel und Regeln (10.6).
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
4. **Entscheiden:** räumen, bergen oder bewahren; das Licht anders führen.
5. **Expedition:** Etwa alle 4–6 Minuten meldet sich ein Trupp per Funkspruch mit einem Ereignis und einer Wahl mit Risiko. Der Trupp wartet nicht darauf: Wer gerade nicht hinsieht, entscheidet beim Bericht nach der Rückkehr (12.3).
6. **Funken:** Alles Genannte bringt Funken, die man für einen Schub ausgibt. Dann von vorn.

| Handlung | Häufigkeit (mittleres Spiel) |
|---|---|
| Bau- oder Ausbauentscheidung | alle 60–90 s |
| Lichtvorstoß | alle 5–8 min (im Prolog und Kapitel 1 alle 1–2 min) |
| Tag-Nacht-Wechsel | alle 10 min, etwa 10 s Aufmerksamkeit |
| Rangaufstieg oder Kapitelschritt | alle 20–45 min |
| Irgendeine Entdeckung oder Freischaltung | im Schnitt alle 3 Minuten |

### 4.2 Sitzung (10–20 Minuten)

- **Ankommen:** Ein Tipp sammelt die Rücklage ein; heimgekehrte Trupps erstatten Bericht (offene Ereignisse entscheiden, Beute auspacken).
- **Spielen:** auf das angeheftete Ziel sparen, ein- bis zweimal das Licht vorschieben, ein bis zwei Nächte erleben.
- **Gehen:** drei Vorfreude-Haken setzen: eine lange Expedition (sie kehrt von selbst heim und wartet mit ihrem Bericht), die Bauliste (Bautrupps arbeiten sie ab) und die Forschungswarteschlange (sie läuft mit dem Wissen der Rücklage weiter). Gehen erzeugt nie eine Pflicht; nichts verfällt.

### 4.3 Woche

Ein Kapitel dauert 2–4 Tage. Jedes Kapitel bringt **einen Bezirk mit einer veränderten Grundregel, ein neues Gut oder eine neue Kette, ein neues System, ein Großprojekt, das die Silhouette verändert, und eine umgestoßene Gewissheit in der Geschichte**.

### 4.4 Funken (Aktivitätswährung)

Funken sind das Gegenteil eines Energie-Timers: **Wer spielt, wird schneller.** Sie lassen sich nicht kaufen und entstehen nicht von selbst.

| Verdienen | Funken |
|---|---|
| 10 neu enthüllte Felder | +1 |
| Trümmer von Hand geräumt (Tipp oder Wischen) | +1 je 2 Felder |
| Gebäude fertig und 60 s gehalten / Ausbau fertig | +1 / +2 (nie für Dekoration; je Gebäude und Stufe genau einmal) |
| Ruine geborgen oder bewahrt; Wahrzeichen-Stufe fertig | +2 / +4 |
| Ereignis entschieden | +3 |
| Expedition zurück (Bericht abgeschlossen) | +4 + Stufe |
| Forschung fertig / Echo gelesen | +4 / +3 |
| Saumlicht eingesammelt | +3 |
| Kapitelschritt, Rangaufstieg, Stufe eines Großprojekts | +10 |
| Dämmerflut oder Sturm ohne Abdunkeln überstanden | +15 |

| Ausgeben | Kosten | Wirkung |
|---|---|---|
| **Schub** | 6 + 1 je Gebäude (höchstens 20) | alle Gebäude **einer Art in einem Bezirk** ×2 Ertrag für 180 s (höchstens 2 Schübe gleichzeitig) |
| **Sofortbau** | 1 je 10 s Restzeit | Bau, Ausbau, Bergung oder Restaurierung sofort fertig |
| **Eilmarsch** | 10 | −25 % Restzeit einer Expedition (einmal je Expedition) |
| **Zweiter Blick** | 6 | eine misslungene Probe wird neu gewürfelt (einmal je Ereignis; auch beim Bericht) |
| **Geistesblitz** | 8 | sofort Wissen in Höhe von 3 Minuten der aktuellen Wissensrate, mindestens 10 × Kapitel |
| **Lichtpuls** | 15 | ein Bezirk, 45 s: alle Quellen +1 Radius, der Dämmer weicht (Druck ×0,75); was der Puls erreicht, bleibt **dauerhaft enthüllt**, und am neuen Saum erscheinen sofort 1–2 Saumlichter |

- Nachts zählt jeder Gewinn ×1,25. Obergrenze 40, +5 bei den Rängen 4, 9, 14, 19, 24, 29 (→ 70).
- **Kein Schleifentrick:** Funken für Bau und Ausbau gibt es erst, wenn die Frist für die volle Erstattung (60 s) verstrichen ist, und für jedes Gebäude und jede Stufe nur einmal. Dekoration, Versetzen und Umbauten geben keine Funken.
- **Zielwert (wird vom Balance-Bot in jedem Kapitel geprüft):** 2–3 Funken pro aktiver Minute. Wer sie laufend in Schübe steckt, erwirtschaftet damit 8–10 % mehr als ohne; die Verdiensttabelle ist die Stellschraube dafür (`balance.funken.gains`).
- Ab Kapitel 5 sieht der Lichtpuls anders aus: Der Nebel weicht nicht in einer Druckwelle, er verneigt sich. Die Regel bleibt dieselbe (15.3, »Nach der Wendung«).

---

## 5. Die Uhr

| Phase | Dauer | Solarertrag | Lichtbedarf φ | Besonderes |
|---|---|---|---|---|
| Tag | 330 s | 100 % | 1,00 | — |
| Dämmerung | 30 s | 50 % | 1,25 | Nachtprognose (»Die Speicher reichen bis …«); Saumlichter erscheinen |
| Nacht | 210 s | 0 % | 1,50 | Kondensator +25 %, Funken ×1,25, beleuchtete Fenster, Wind stärker |
| Morgengrauen | 30 s | 50 % | 1,25 | Saumlichter erscheinen |

- Es gibt eine Uhr, keinen Zeitraffer. Pause gibt es im Menü und im Fotomodus.
- **Der erste Tag wartet.** Ein neues Spiel beginnt am Morgen; die Stadtuhr bleibt im Tageslicht stehen, bis der Einstieg Solarsegel und Speicherbank erklärt hat (Abschnitt 18). Dann fällt die erste Dämmerung als gesetzter Moment.
- **Die Stadtuhr steht, während man fort ist.** Man kehrt zur selben Tageszeit zurück, zu der man gegangen ist. Bau-, Reise- und Forschungsuhren laufen weiter (Abschnitt 17).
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
| `leuchtfeuer` St. 1 | Leuchtfeuer (Altfeuer 7) | 3×3 | – | 4 | 6 | erzeugt +12 | – | Start |
| St. 2 | | | – | 5 | 7 | +16 | Großprojekt K1 | |
| St. 3 | | | 2 | 6 | 8 | +22 | Großprojekt K3 | |
| St. 4 | | | 3 | 8 | 10 | +30 | Großprojekt K4 | |
| St. 5 | | | 4 | 10 | 12 | +40 | Großprojekt K6 | |
| `altfeuer` | Altfeuer eines Bezirks (6 Stück) | 3×3, fest | 2 | 6 | 8 | erzeugt +6 | 1. Stufe des Bezirks-Großprojekts | – |
| `lichtmast` | Lichtmast | 1×1 | – | 1 | 3 | 1,5 | 15 Sc | Start |
| `laternenplatz` St. 1 / 2 | Laternenplatz (zugleich Treffpunkt, 8.7) | 2×2 | – | 2 / 3 | 4 / 5 | 3 / 4 | 45 Sc \| +26 Bt, 6 Lg | K1 |
| `lichtrelais` | Lichtrelais | 1×1 | – | 3 | 5 | 4 | 12 Bt + 6 Lg | Forschung `li2` |
| `lichtbogenturm` | Lichtbogenturm | 2×2 | 2 | 6 | 8 | 12 | 20 Le + 8 Ph | Forschung `li5` |
| `lichtquell` | Lichtquell (versiegelte Dämmerquelle) | 1×1, fest | 1 | 2 | 3 | erzeugt +6 | Versiegeln (6.5) | – |
| `zehrlampe` | Zehrlampe (höchstens 3) | 1×1 | – | 4 | 6 | 0 | 20 Bt | Ereignis »Die Zehrlampe« |

- Ein **Lichtmast lässt sich an Ort und Stelle zum Lichtrelais umbauen** (Kosten des Relais abzüglich der Hälfte des Mastes), einzeln oder mit dem Sammelwerkzeug »alle Masten dieses Bezirks« samt Summenvorschau (8.0). Das verhindert Mastenwälder im späten Spiel.
- Schon Kapitel 1 hat eine mittlere Quelle: den **Laternenplatz**. Die Bezugsstadt beleuchtet das Laternenviertel mit dem Leuchtfeuer, vier Laternenplätzen und etwa neun Masten, nicht mit zwanzig Masten.
- Helle Felder je Energie: Mast 3,3 · Laternenplatz 4,3 · Relais 7,3 · Bogenturm 9,4. Größere Quellen sind immer effizienter.
- Das Leuchtfeuer der Stufe 1 trägt den ganzen Einstieg (bis zu drei Masten, Bergungshof, Kondensator, Hydrokultur und zwölf Bewohner brauchen am Tag höchstens 12 E): Im Prolog kann kein Energiemangel entstehen, bevor Energie erklärt ist.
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
- **Rückzug bei Mangel** (deterministisch, automatisch): Sind die Speicher leer, werden Quellen in der Reihenfolge »tiefste zuerst« erst gedimmt (Radius −2, höchstens Zwielicht), dann abgeschaltet, bis die Erzeugung reicht. **Hüterlichter** (alle Quellen im Radius 5 um eine Dämmerquelle, die gerade versiegelt oder gebettet wird) kommen in dieser Reihenfolge zuletzt und sind von der Nachtschaltung ausgenommen. Quellen, die dadurch ihren Halt verlieren, sind »getrennt«. Wurzeln sind ausgenommen. Reicht es dann immer noch nicht, laufen Betriebe im Sparbetrieb (anteilig, mindestens 25 %). Sobald wieder Energie da ist, kehrt das Licht Schritt für Schritt zurück. **Dunkelheit pausiert, sie zerstört nie.**
- **Nachtschaltung** (Forschung `li1`), eine Einstellung für die ganze Stadt: *Halten* (alles voll, Rückzug nur bei Mangel) · *Sparen* (Quellen ab Netztiefe 2 nachts gedimmt) · *Notlicht* (alle Quellen außer den Wurzeln nachts gedimmt).
- Vor jeder Dämmerung meldet die **Nachtprognose**, ob die Speicher reichen, was sonst gedimmt wird und für jede Dämmerquelle in Arbeit: »hält heute Nacht: ja / nein«.
- **Lichtstimmung** (ab Kapitel 5, je Bezirk, Wechsel einmal pro Spieltag): *Strahlkraft* (Grundzustand) oder *Kerzenhöhe*. Auf Kerzenhöhe steigt kein Feld des Bezirks über Hell, und der Lichtbedarf des Bezirks sinkt um 25 %. Was man dafür bekommt und was es kostet, steht in 6.5.
- Licht macht in Kapitel 1 etwa 73 % des Energiebedarfs aus und in Kapitel 7 noch etwa 43 %. Energie *ist* Licht.

**Durchgerechnete Nacht (Bezugsstadt Kapitel 2):** Tagbedarf 167 E (Licht 97, Betriebe 70), Nachtbedarf 215 E, nachtfeste Erzeugung 66 E (Leuchtfeuer 16, Altfeuer 6, Brennkammern und Wind 44). Lücke 149 E → 149 × 4,5 min / 0,9 = 745 Ladung → zwei Speicherbänke Stufe 2. Dafür nötig am Tag: (167 − 66) + 745 / 5,5 ≈ 236 E Solar, also etwa 24 Solarsegel gemischter Stufe. »Sparen« auf dem äußeren Drittel nimmt etwa 25 E aus der Nacht (−125 Ladung).

### 6.5 Erscheinungen des Dämmers (erst Gelegenheit, dann milde Last)

**Dämmerquellen** (14 Stück, Stärke 1–3)
- Ziehen im Radius 3 ihre Stärke ab, ab Stärke 2 zusätzlich 1 im Radius 5. Auf ihrem eigenen Feld zählt immer nur 1 (»im Auge ist es still«): Zwei Relais und ein Mast daneben reichen für jede Quelle.
- In der Geschichte sind es die alten **Atemschächte** der Stadt, durch die der Nebel aufsteigt (Sunniva erklärt es mit `li3`).
- **Versiegeln** (Forschung `li3`, ohne Datenkern): das Feld der Quelle **einen Spieltag lang Strahlend** halten. Der Fortschritt ist **kumulativ**: Er wächst, solange das Feld Strahlend ist, und sinkt sonst mit einem Viertel der Geschwindigkeit; er springt nie auf null. Ein Ring an der Quelle zeigt ihn an.
- Die Quellen, die das Feld halten, sind **Hüterlichter** (6.4): Rückzug und Nachtschaltung dimmen sie zuletzt. Die Nachtprognose sagt vorher, ob der Ring die Nacht übersteht.
- **Abwesenheit zählt mit**, wenn die Prognose beim Verlassen positiv war (die Stadtuhr steht dann ohnehin).
- Lohn: Die Quelle wird zum **Lichtquell** (+6 E, eigenes Licht), dazu 1 Datenkern, 1 Echo und +60 Leuchtkraft.
- **Betten** (ab Kapitel 5, nach der Wendung der Geschichte): Statt Strahlend hält man das Feld einen Spieltag lang auf **Zwielicht oder Hell** (nicht dunkel, nicht Strahlend). Die Quelle wird zur **Schlafstatt**: Sie zieht nichts mehr ab, gibt aber kein Licht und keine Energie. Dafür sammeln sich dort Schemen, es gibt sofort 1 Echo, in jeder Dämmerung ein sicheres Saumlicht an dieser Stelle, Z +1 je Schlafstatt (höchstens +6), dazu ebenfalls 1 Datenkern und +60 Leuchtkraft.
- **Umbetten:** Ein Lichtquell lässt sich kostenlos zur Schlafstatt machen und umgekehrt (einmal pro Spieltag). Wer früh versiegelt hat, ist an nichts gebunden. Kandela, Kapitel 5: »Wir haben zwei Türen zugemacht. Ich möchte, dass wir die nächsten anders schließen.«
- Für Ziele und Meisterschaften zählt beides als **versorgte Quelle**. Verteilung: Laternenviertel 1, Sohle 3, alle anderen Bezirke je 2.

**Kerzenhöhe** (Lichtstimmung eines Bezirks, ab Kapitel 5; 6.4)
- Kein Feld des Bezirks steigt über Hell; Lichtbedarf des Bezirks −25 %.
- Der Dämmer bleibt nah: am Saum dieses Bezirks doppelt so viele Saumlichter und doppelt so viel Treibgut; ein Saumlicht trägt mit 60 % statt 35 % ein Alltags-Echo; Schemen stehen näher an den Häusern.
- Bewohner des Bezirks: Z +2. **Die Stillen wohnen nur auf Kerzenhöhe** (in Wohnungen, deren Feld höchstens Hell ist).
- Preis: kein Strahlend-Bonus (115 % Leistung, Komfort +1), und Versiegeln geht dort nicht (Betten schon).
- Das ist die Abwägung der zweiten Spielhälfte: **Strahlkraft bringt Ertrag, Kerzenhöhe bringt Echos, Funken und die Stillen.** Die meisten Städte mischen.

**Dämmerflut** (ab Kapitel 2)
- Alle 5–8 Spieltage, nie während man fort ist, einen Tag im Voraus angekündigt.
- In dieser Nacht steigt der Druck auf das 4/3-Fache (zusammen mit φ also Faktor 2,0). Kondensatoren liefern doppelt.
- Danach liegt **Treibgut** am Saum: 3–6 Fundpunkte zum Antippen.
- Ohne jedes Abdunkeln überstanden: +15 Funken und Zuversicht +5 für einen Tag. Überrollt: Der Rand pausiert für die Nacht, Zuversicht −3 für einen Tag. Sonst nichts.

**Saumlichter**
- In jeder Dämmerung und in jedem Morgengrauen erscheinen 1–3 Lichtpunkte am Saum. Antippen bringt +3 Funken und mit 35 % Wahrscheinlichkeit ein Alltags-Echo, sonst eine Kleinigkeit an Material.
- **Sie verfallen nicht.** Am Saum liegen höchstens 6 (Treibgut höchstens 6); ist die Grenze erreicht, erscheinen keine neuen. Wer sie liegen lässt, verliert nichts und verpasst nichts.
- Mit dem Brauch »Laternenlauf« sammeln die Kinder der Stadt liegengebliebene Saumlichter in der nächsten Dämmerung selbst ein (halber Wert).
- Zur selben Zeit stehen am Saum **Schemen**: stille Umrisse, die immer zu den beleuchteten Fenstern schauen.

**Zehrlicht** (freiwillige Versuchung, ab Kapitel 4)
- Zehrlampen leuchten umsonst und hell. Was sie beleuchten, wird **Blassland**: entfärbt, ohne Grün, ohne Saumlichter und ohne Echos, für immer. Wohnungen im Blassland haben Komfort −1.
- Das Spiel verbietet sie nie und sperrt kein Ende. Was sie wirklich kosten, versteht man in Kapitel 5; ab dann lässt jede brennende Zehrlampe die Nachleuchten-Anzeige im Wachbuch sichtbar sinken (15.3).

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
| `wissen` | Wissen | Vorrat ohne Obergrenze | Archiv, Labor (laufend); Echos, Expeditionsnotizen, Bergen und Bewahren, Wahrzeichen, Geistesblitz (durch Handeln, Abschnitt 14) | Forschung | Prolog |
| `datenkerne` | Datenkern | Schlüssel | nur Expeditionen (48) und versorgte Dämmerquellen (14) | Durchbruchsforschung (35), danach Verfeinerungen | K2 |
| `funken` | Funken | Aktivität | Handlungen (Abschnitt 4.4) | Schub, Sofortbau, Eilmarsch, Zweiter Blick, Geistesblitz, Lichtpuls | K1 |

- **Rohschrott je Einheit:** Bt 3 · Lg 4 (+2 Wa) · Le 11 · Ph 14 · Kz 61. Die Kette ist höchstens vier Schritte tief; pro Kapitel kommt höchstens ein Gut hinzu.
- **Anlaufregel (wird automatisch geprüft):** Das erste Gebäude einer Kette kostet nie sein eigenes Erzeugnis und nie ein Gut einer späteren Stufe.
- **Nahrungsvielfalt:** Nahrung ist ein Topf. Jede Erzeugerart, die mindestens 15 % beiträgt, zählt als Sorte: +3 Z je zusätzlicher Sorte, höchstens +9.
- **Lager:** je Gut, aus Unterschlupf und Depots (Tabelle 8.6). Kein Kauf kostet mehr als 80 % des Lagers, das beim Freischalten erreichbar ist (automatisch geprüft). Ist ein Lager voll, fließt der Überschuss in das angeheftete Großprojekt (»Dauerauftrag«).
- **Tauschposten** (ab Kapitel 2): jedes Gut gegen jedes im Wert 2:1, höchstens 10 % des Lagerwerts pro Spieltag; dazu täglich 3 Angebote zu 1,2:1. Mehrere Kursverbesserungen addieren sich nicht: **Es gilt der beste einzelne Kurs**, und er liegt nie unter 1,25:1 (Angebote nie unter 1,1:1). Tauschen im Kreis bringt daher immer Verlust.
- **Schrott-Äquivalent (SE)**, nur fürs Balancing und den Tauschkurs, nie angezeigt: Sc 1 · Wa 0,5 · Na 2 · Bt 6 · Lg 10 · Le 24 · Ph 55 · Kz 360 · Wi 4.
- **Engpass-Hilfe:** Ein Tipp auf ein fehlendes Gut zeigt Quellen, Nettorate und Wartezeit; »Merken« heftet es an und meldet, sobald es reicht.
- **Startvorrat:** 120 Sc, 40 Wa, 40 Na (unter dem Grundlager von 150 Sc, damit die ersten Trümmer sichtbar ins Lager gehen).
- **Notgroschen:** Fällt Schrott unter 15 und es gibt keine Schrottquelle, liefert der Unterschlupf 2 Sc/min. Man kann sich nicht festfahren.

---

## 8. Gebäude

### 8.0 Allgemeine Regeln

- **Stufen:** Ertrag ×1 / ×2,2 / ×4,0; Zutaten wachsen mit dem Ertrag; Energie ×1 / ×1,8 / ×3,0; Arbeitskräfte etwa ×1 / ×1,8 / ×3,0. Pro Arbeitskraft steigt der Ertrag also auf das 1,22- und 1,33-Fache: Eine Stadt mit knappen Händen wächst durch Ausbau.
- **Stufengrenzen:** Stufe 2 braucht Forschung `ha2` (K2), Stufe 3 braucht `ha7` (K4).
- **Jede Stufe verändert das Gebäude sichtbar:** Silhouette, Leuchtmuster und Bewegung (Spalte »Sichtbar«). Stufe 3 trägt immer ein Kronenlicht in der Akzentfarbe.
- **Bauzeit:** bis 4 Felder 8 s · 6 Felder 20 s · 9 Felder 45 s · 16 Felder 90 s. Ausbauten dauern doppelt so lang; das Gebäude arbeitet währenddessen mit 50 %.
- **Bautrupps:** 2, +1 bei den Rängen 5, 12 und 20, +1 durch Forschung `er4`. Kleine Bauten (8 s) brauchen keinen Trupp.
- **Bauliste:** Ist kein Trupp frei, wird der Auftrag trotzdem angenommen, bezahlt und eingereiht (bis zu 12 Aufträge: Bau, Ausbau, Umbau, Bergen, Bewahren, Restaurieren). Die Trupps arbeiten die Liste der Reihe nach ab, auch während man fort ist. Niemand muss auf einen freien Trupp warten, um zu tippen.
- **Sammelwerkzeuge** (im Inspektor jedes Gebäudes): »Alle dieser Art im Bezirk ausbauen« und »Alle dieser Art im Bezirk umbauen« (Mast → Relais, Notquartier → Wohnmodul) mit Summenvorschau. Reicht das Lager nicht für alle, werden so viele eingereiht, wie bezahlbar sind. Trümmer räumt man mit dem **Wischwerkzeug**: Finger über die Felder ziehen, jedes berührte Trümmerfeld ist geräumt.
- **Rückgabe und Umzug:** Abriss erstattet 100 % innerhalb von 60 s, danach 75 %. Versetzen ist kostenlos (30 s Wiederaufbau, Stufe bleibt).
- **Arbeit:** Arbeitskräfte werden automatisch verteilt: Zuerst bekommt jedes aktive Gebäude eine Arbeitskraft, dann wird in der Reihenfolge Versorgung → Produktion → Dienste aufgefüllt. So steht nie ein Betrieb ganz still, weil ein anderer Leute braucht. Jedes Gebäude lässt sich pausieren. Unterbesetzte Gebäude leisten anteilig.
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
| `hydrokultur` | Hydrokultur | 2×3 | Start | 2/4/7 | 2 | 35 Sc \| +80 Sc, 20 Bt \| +50 Bt, 26 Lg, 8 Le | +4/8,8/16 Na; −2/4,4/8 Wa | Regale → gestapelte Pflanzlichter → Glasturm |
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
| `archiv` | Archiv | 2×2 | erstes gelesenes Echo (Prolog); gebaut wird es in K1 | 2/4/6 | 1 | 50 Sc, 10 Bt \| +50 Bt, 16 Lg \| +40 Le, 10 Ph | +0,8/1,8/3,2 Wi; Lesesaal für Echos |
| `labor` | Labor | 3×3 | Bp (K3) | 6/11/18 | 10 | 24 Le, 36 Lg, 50 Bt \| +80 Le, 16 Ph \| +180 Le, 52 Ph, 1 Kz | +4/8,8/16 Wi; +10 % je benachbartem Labor, Archiv oder Schule (höchstens +30 %) |
| `schule` | Schule | 3×3 | `le9` | 4/7/12 | 2 | 60 Bt, 20 Lg, 10 Le \| +52 Le, 13 Ph \| +100 Le, 32 Ph | Produktivität der Stadt +3/6/9 % (die beste zählt); Erfahrung der Spezialisten +25 % |
| `kundschafterposten` | Kundschafterposten | 2×2 | Beginn K1 | – | 1 | 40 Sc \| +40 Bt, 13 Lg \| +40 Le, 13 Ph | +1/+2/+3 Trupps (zusätzlich zum Trupp des Unterschlupfs, der von Anfang an bereitsteht); Postenstufe 1/2/3 (ohne Posten 0); Ausrüstung 0/1/2 |
| `funkturm` | Funkturm | 1×1 | `ex2` | 1 | 3 | 30 Bt, 10 Lg | Zuzug +25 % (weitere Türme +10 %, höchstens +55 %); zeigt Ortstypen zwei Kanten weit |

Grundlager des Unterschlupfs (Stufe 1/2/3): Sc/Wa/Na 150/300/600 · Bt/Lg 60/120/240 · Le 30/60/120 · Ph 15/30/60 · Kz 3/6/12.

### 8.7 Gemeinschaft

| id | Name | Fläche | Frei ab | Arbeit | Kosten | Wirkung |
|---|---|---|---|---|---|---|
| `laternenplatz` (2 Stufen) | Laternenplatz | 2×2 | K1 | – | 45 Sc \| +26 Bt, 6 Lg | Kultur +1 (Radius 4) / +2 (Radius 5); zugleich Lichtquelle (6.2: Hell 2/3, Zwielicht 4/5, Bedarf 3/4 E); Feuerschale → Lichtskulptur in der Akzentfarbe |
| `marktplatz` (2 Stufen) | Marktplatz | 3×3 | K2 | 2/4 | 80 Sc, 20 Bt \| +80 Bt, 26 Lg | Kultur +2 (Radius 6) / +3 (Radius 8); je Stufe ein Platz für einen Erlass |
| `tauschposten` | Tauschposten | 2×3, Küste | Großprojekt K2 | 2 | 60 Bt, 15 Le | Handel (Abschnitt 7) |
| `gartendeck` | Gartendeck | Wabenplatz | `le12` | 20 | 150 Le, 40 Ph, 1 Kz | +30 Na; +15 % je angrenzendem Wabensegment (höchstens +30 %); Grün +2 für angrenzende Wabensegmente |
| `lichtdeck` | Lichtdeck | Wabenplatz | `le12` | 4 | 150 Le, 40 Ph, 1 Kz | strahlende Krone: Kern 4 / Hell 8 / Zwielicht 12; Bedarf 60 E; macht die angrenzenden Wabenplätze Strahlend |
| `garten_der_namen` | Garten der Namen | 3×3, einmalig | 30 gesammelte Echos | – | 200 Bt, 60 Lg | Z +3; **jedes gesammelte Echo steht hier als Lichtstele** – die Sammlung ist in der Welt sichtbar |
| `schwellenhaus` | Schwellenhaus | 3×3, einmalig | Kapitel 7, siehe Enden | 4 | 600 Le, 250 Ph, 30 Kz, 400 Lg | Voraussetzung für das Ende »Zwielicht« |
| `wunder` | Wunder (6 Arten, 5 Stufen) | 4×4, fester Platz | nach dem Ende | – | Abschnitt 16.3 | dauerhafte Boni, große sichtbare Bauwerke |

**Die Wabe als Steckspiel.** Die 12 Wabenplätze liegen als Block von 4 Spalten × 3 Decks (Fuß, Mitte, Krone) an der Megastruktur; Plätze, die sich eine Kante teilen, sind **angrenzend**. Drei Regeln greifen ineinander: (1) Ein Wabensegment hat Komfort +1 je angrenzendem Gartendeck (höchstens +2), ein Gartendeck trägt mehr neben Wabensegmenten. (2) Ein Lichtdeck macht seine Nachbarn Strahlend (Leistung 115 %, Komfort +1). (3) **Die Stillen ziehen nur in Wabensegmente auf Kerzenhöhe** (Feld höchstens Hell, also nicht neben einem Lichtdeck und nicht im Kern anderer starker Quellen). Wer alle 150 Stillen aufnehmen und zugleich die strahlende Krone haben will, muss die Wabe in eine helle und eine leise Seite teilen. Die Plätze werden in drei Schüben zu je vier frei (Großprojekt, 9.3).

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
| **Trümmer** | etwa 70 je Bezirk | antippen oder mit dem Finger darüberwischen (sofort, beliebig viele Felder in einem Zug); freie Hände räumen im Licht von selbst (1 je Helfer je 20 s) | ½–1 Minute Einkommen je 10 Felder, zum Kapitel passende Güter |
| **Ruine** (2×2 bis 4×4) | 14 je Bezirk (Lichthof 24) | **Bergen** (60–180 s) oder **Bewahren** (90–240 s); beides belegt einen Bautrupp | Bergen: 6–10 Minuten Einkommen und freier Baugrund. Bewahren: siehe unten. Ein Tipp zeigt die einzeilige Ruinennotiz |
| **Wahrzeichen** (3×3 bis 6×8) | 21 (3 je Bezirk) | in 3 Schritten restaurieren und eine von zwei Bestimmungen wählen; Wahrzeichen lassen sich nicht bergen | 15–25 Minuten Einkommen; eine Umwidmung für 25 % der Kosten |
| **Vorkommen** | Schrotthalde 21 · Wärmeschacht 6 · Alte Zisterne 8 (Kondensator daneben +50 %) · Fruchtbarer Hof 8 (Anbau daneben +25 %) | vom Licht enthüllt | Lage in jedem Spielstand anders |
| **Echo-Fundstelle** | etwa 20 in der Stadt | enthüllen und antippen | ein Echo und ein Schub Wissen; eine Ruine mit Echo zeigt ein einzelnes blinkendes Fenster |
| **Dämmerquelle** | 14 | versiegeln oder betten (6.5) | Lichtquell oder Schlafstatt, Datenkern |

**Bergen oder Bewahren** ist bei jeder der 108 gewöhnlichen Ruinen eine echte Entscheidung zwischen Material und Erinnerung:

| | Bergen | Bewahren |
|---|---|---|
| Kosten | nichts, 60–180 s | Bauteile im Wert von etwa 40 % des Bergungsertrags, 90–240 s |
| Sofort | Material (6–10 Minuten Einkommen), Wissen 3 × Kapitel des Bezirks | Wissen 6 × Kapitel des Bezirks, +2 Funken |
| Dauerhaft | freier Baugrund in beliebiger Aufteilung | die Ruine wird zur **bewahrten Ruine**: gesichert, beleuchtet, ihre Ruinennotiz steht als Tafel davor; Leuchtkraft +8 je Feld; Kultur +1 (Radius 2), bei überwucherten Ruinen stattdessen Grün +1 |
| Nutzung | – | **Einzug:** Ein Gebäude, dessen Grundfläche genau passt, kann in die Hülle einziehen (Kosten −30 %, Bauzeit −50 %). Es behält die alte Fassade und die Aura. Zieht es wieder aus, bleibt die Hülle stehen. |
| Umkehrbar | nein (die Chronik vermerkt, was hier stand) | ja: Eine bewahrte Ruine lässt sich später immer noch bergen |

- Faustregel: Bergen gibt jetzt Material und frei teilbaren Platz, Bewahren gibt Leuchtkraft, Stimmung, Wissen und einen billigeren, aber in der Größe festgelegten Bauplatz. Der Bestätigungsdialog zeigt beide Seiten mit Zahlen.
- Im **Lichthof** stehen die Ruinen unter Denkmalschutz: Dort kann man nur bewahren (13).
- Bezirksmeisterschaft »Gedächtnis« (16.3): mindestens die Hälfte der Ruinen eines Bezirks bewahrt.
- Wahrzeichen werden immer restauriert, nie geborgen. Ihre Entscheidung ist die Bestimmung.

Beispiele für Ruinennotizen: »Waschsalon ›Zur Sauberen Sache‹. In Trommel 3 liegt noch Wäsche.« · »Kiosk. Die Zeitung von gestern ist einunddreißig Jahre alt.« · »Fahrschule. Der Wagen steht noch auf dem Übungsplatz, rückwärts eingeparkt, tadellos.«

### 9.2 Wahrzeichen

Jede Bestimmung wird vor der Wahl mit genauen Zahlen und einem Vorschaubild gezeigt. **Die beiden Bestimmungen eines Wahrzeichens sehen verschieden aus**: eigene Silhouette der letzten Baustufe, eigene Farbe, eigenes Nachtbild (Spalte »Sichtbar«). Eine Stadt erkennt man an ihren Wahrzeichen.

| id | Ruine | Bezirk | Bestimmung A | Bestimmung B | Sichtbar (A / B) |
|---|---|---|---|---|---|
| `lampenwerk` | Altes Lampenwerk 5×5 | Laternenviertel | **Werkhalle:** Werkstätten +20 %, Relais und Bogentürme −15 % Kosten | **Bergungszentrale:** Bergungshöfe +15 %, Bergungsertrag +25 % | Sheddächer, Schweißblitze hinter Rippenglas / Kranbrücke über dem Hof, kreisendes Suchlicht, Drohnenschwarm |
| `schleifenbahnhof` | Schleifenbahnhof 4×8 | Laternenviertel | **Lichtuhr:** Bauzeit −20 %, +1 Bautrupp; die Uhr zeigt der ganzen Stadt Tag und Nacht | **Zettelwand:** Zuzug +25 %, Z +2 | Uhrturm, dessen Zeiger ein Lichtstrahl ist / offene Halle mit einer Wand aus tausend kleinen warmen Lichtern |
| `wasserturm` | Wasserturm 3×3 | Laternenviertel | **Hochbehälter:** Wasserlager +1 500, Wasser +10 % | **Nebelfänger:** Kondensatoren nachts +20 % | gläserner, von innen blau leuchtender Tank / Netzsegel rund um den Turm, an denen nachts Lichttropfen perlen |
| `trockendock` | Trockendock 5×8 | Glashafen | **Werft:** Legierung +20 % | **Schwimmende Gärten:** Algenbecken +30 %, Grün auf dem Wasser | Schiffsrumpf im Gerüst, Portalkran, Schweißfunken / geflutetes Dock mit grünen Inseln und Unterwasserlicht |
| `kuehlhaus` | Kühlhaus 4×4 | Glashafen | **Vorratsspeicher:** Nahrungslager +2 000, Proviant −20 % | **Eisbad:** Z +4 | geschlossener Block mit kaltweißen Lichtbändern / aufgeschnittenes Dach, dampfendes Becken, Lampions |
| `zollhaus` | Zollhaus 3×4 | Glashafen | **Handelskontor:** Tauschkurs 1,6:1, +1 Angebot | **Lotsenfunk:** Zuzug +25 %, alle Proben +5 | Fahnenmasten mit Signallichtern, Waage auf dem Dach / hoher Antennenmast mit Blinkfeuer |
| `hoersaalzentrum` | Hörsaalzentrum 4×5 | Athenäum | **Akademie:** Erfahrung der Spezialisten +30 % | **Bürgerforum:** Z +4, +1 Erlass | Muscheldächer mit leuchtenden Rängen / offene Treppenarena mit Feuerschale |
| `lesesaal` | Großer Lesesaal 4×4 | Athenäum | **Tiefenarchiv:** +3 Wi | **Echolabor:** Wissen aus Echos +50 % | geschlossene Kuppel, zyanfarbene Lichtregale hinter Schlitzen / geöffnete Kuppel mit einer schwebenden Lichtkugel aus Stimmen |
| `druckerei` | Alte Druckerei 3×4 | Athenäum | **Stadtzeitung:** Z +3 | **Lehrwerkstatt:** Photonik +15 % | Leuchtschrift-Laufband rund ums Haus / Prismendach mit wandernden Spektren |
| `zisterne_der_tausend_lampen` | Zisterne der Tausend Lampen 5×5 | Sohle | **Wärmetauscher:** Geothermie +25 % | **Klanghalle:** Kultur +5 (Radius 12) | Dampfsäulen, von unten rot beleuchtet / offene Säulenhalle, tausend kleine Lampen pulsieren im Takt |
| `ventilhalle` | Ventilhalle 4×4 | Sohle | **Schutzraum:** Dämmerdruck in der Sohle −15 % | **Gedenkhalle:** Z +3, Wissen aus Echos +25 % | schwere Tore, ein ruhiges grünes Dauerlicht / die Ventilräder als Lichtkränze, Namen an den Wänden |
| `markthoehle` | Markthöhle 4×6 | Sohle | **Glutmarkt:** Nahrungsbedarf −10 % | **Kiepenmarkt:** Handelsmenge ×2 | Feuerkörbe und Garküchendampf / Stände aus Tragekörben mit bunten Laternen |
| `palmenhaus` | Palmenhaus 6×6 | Wabe | **Festhalle:** Kultur +4 (Radius 10), Z +2 | **Saatgutbank:** Anbau +20 % | Glashaus mit Lichterketten und Bühne / dichter Dschungel unter rosaviolettem Wachstumslicht |
| `wabe7` | Klinik Wabe 7 4×4 | Wabe | **Großklinik:** Klinikreichweite ×1,5 | **Stiller Ort:** Z +4 | grünes Kreuzlicht, Landeplatz auf dem Dach / verhängte Fenster, je Stockwerk eine einzige Kerze |
| `nachthaus` | Das Nachthaus 3×3 | Wabe | **Nachtgarten:** Grün +3 (Radius 12); Glühwürmchen ziehen in die Stadt | **Dunkelkeller:** Pilzkeller +30 % | offenes Dach, Mondblumen, Glühwürmchenwolke / fensterlos, Leuchtpilze quellen aus den Lüftungsschlitzen |
| `ratssaal` | Ratssaal 5×5 | Lichthof | **Versammlungshalle:** +1 Erlass, Z +2 | **Lichtspielhaus:** Kultur +4 (Radius 10); nachts +1 Funke je 2 min | Kuppel mit zwölf Lichtsitzen / Projektionsstrahl auf die Fassade, Leuchtreklame |
| `urkundenamt` | Urkundenamt 3×4 | Lichthof | **Planungsamt:** Ausbaukosten −10 % | **Stadtmodell:** LK +300, Z +3 | hell erleuchtete Zeichensäle, Kranmodell auf dem Dach / Glasdach, darunter die eigene Stadt als Miniatur mit Lichtern |
| `kolonnade` | Laternenkolonnade 2×8 | Lichthof | **Prachtstraße:** Kultur-Auren +50 % | **Lichtlabor:** Bedarf von Relais und Bogentürmen −10 % | alle Riesenlaternen brennen in der Akzentfarbe / Laternen als Prüfstände mit wechselnden Farben und Messstrahlen |
| `montagehalle` | Montagehalle 5×6 | Anker | **Spiegelwerk:** Solarertrag +20 % | **Werft der Lüfte:** Expeditionszeit −20 % | Spiegelblätter an den Wänden, die Sonne und Mond werfen / Luftschiffgerippe mit Positionslichtern |
| `wetterstation` | Wetterstation 3×3 | Anker | **Sturmwarnung:** Wetter und Flut 2 Tage früher angekündigt, Flutdruck −25 % | **Blitzfänger:** +40 E während Sturm und Flut | Signalmast mit Sturmkugeln und Warnlicht / Fangspitze mit Lichtbögen |
| `himmelsdeck` | Himmelsdeck 4×4 | Anker | **Landeplatz:** +1 Trupp | **Aussichtsplattform:** Z +5, LK +300 | Landekreuz, Leitfeuer, Drohnen / Fernrohre, Laternengeländer, Besucher |

**Verbünde im Lichthof.** Die drei Wahrzeichen des Lichthofs greifen ineinander. Bestimmte Paare von Bestimmungen bilden einen Verbund mit einem zusätzlichen Bonus; nicht jede Kombination ergibt einen, und die eine Umwidmung je Wahrzeichen erlaubt es, später umzusteuern.

| id | Verbund | Braucht | Bonus |
|---|---|---|---|
| `vb_regierungsviertel` | Regierungsviertel | Versammlungshalle + Planungsamt | +1 Bautrupp, Ausbaukosten weitere −5 % |
| `vb_festmeile` | Festmeile | Lichtspielhaus + Prachtstraße | Kultur-Auren weitere +25 %, Funken +10 % |
| `vb_lichtschule` | Lichtschule | Planungsamt + Lichtlabor | Lichtbedarf −5 %, Wissen +10 % |
| `vb_musterstadt` | Musterstadt | Stadtmodell + Lichtlabor | LK +400, Wissen aus Echos +25 % |

### 9.3 Großprojekte

Großprojekte werden in Teillieferungen bezahlt (nie durch das Lager begrenzt) und wachsen mit jeder Stufe sichtbar. Ab Kapitel 2 **entzündet die erste Stufe das Altfeuer des Bezirks**. Die Mischung entspricht der Produktion des Kapitels, damit einfache Güter wichtig bleiben.

**Stufen sind Taten, nicht nur Lieferungen.** Viele Stufen verlangen neben dem Material eine **Tat** in der eigenen Stadt (kursiv). Die Tat ist immer mit den Mitteln des Kapitels erreichbar, steht mit »Zeig mir« in der Zielliste und kann vor oder nach der Lieferung erfüllt werden. Die Liefermengen der Kapitel 5–7 sind dafür um etwa 40 % kleiner als eine reine Lieferstrecke es wäre.

| Kap. | id | Projekt | Stufen: Lieferung · *Tat* | Lohn |
|---|---|---|---|---|
| 1 | `mp_altfeuer` | Das Altfeuer nähren | (1) 80 Sc · (2) 120 Sc + 20 Bt · (3) 100 Sc + 20 Bt · *die Leuchtkristalle aus dem Keller des Lampenwerks (`n1_lampenwerk_keller`)* | Leuchtfeuer Stufe 2; der Weg zum Hafentor |
| 2 | `mp_molenfeuer` | Das Molenfeuer | (1) 150 Sc + 30 Bt (Altfeuer 1) · (2) 400 Sc + 60 Bt + 40 Lg · *40 % des Glashafens beleuchtet* · (3) 90 Bt + 60 Lg + 45 Le · *ein Gebäude auf dem Wasser* | der Strahl schwenkt über Stadt und Meer; Tauschposten; Heimkehrer; Nuri |
| 3 | `mp_sternwarte` | Die Blinde Sternwarte | (1) 300 Sc + 100 Bt (Altfeuer 4) · (2) 600 Sc + 200 Bt + 120 Lg · (3) 150 Bt + 60 Lg + 110 Le · *die Kurbel ist gangbar (`n3_kuppel`)* · (4) 60 Le + 25 Ph · *die Stadt hält eine Dunkelstunde: ein Knopf am Projekt dimmt 30 s lang freiwillig alle Lichter, damit die Kuppel etwas sieht* | **der Himmel bekommt Sterne**; Leuchtfeuer Stufe 3; der Brauch »Die neue Dunkelstunde« |
| 4 | `mp_schleife` | Die Schleife (Magnetbahn-Ring) | (1) 400 Sc + 150 Bt + 30 Le (Altfeuer 12) · (2–5) vier Stationen zu je 120 Le + 250 Bt + 80 Lg + 14 Ph · *das Altfeuer des Stationsbezirks brennt* · (6) Ringschluss 180 Le + 60 Ph + 500 Bt · *zwei Dämmerquellen versiegelt: Der Tunnel führt an den Atemschächten vorbei, und an den Rädern finden die Trupps, dass sie von innen geöffnet wurden* | Züge fahren; Bezirke verbunden; Expeditionszeit −30 %; Leuchtfeuer Stufe 4 |
| 5 | `mp_wabenkern` | Der Wabenkern | (1) 800 Sc + 300 Bt + 60 Le (Altfeuer 9) · (2) 1 800 Sc + 540 Bt + 180 Lg · (3) 300 Le + 300 Bt + 36 Ph · *60 % der Wabe beleuchtet* · (4) 240 Le + 240 Lg + 72 Ph · (5) 210 Le + 78 Ph + 7 Kz · *20 Stille sind eingezogen (Wabensegmente auf Kerzenhöhe)* · (6) 150 Le + 66 Ph + 8 Kz + 240 Bt · *eine Dämmerquelle gebettet* | je 4 Wabenplätze nach den Stufen 4, 5 und 6; die Stillen ziehen zu |
| 6 | `mp_halle` | Die Halle der Bleibenden | (1) 1 000 Sc + 400 Bt + 100 Le (Altfeuer 2) · (2) 600 Le + 150 Ph + 720 Bt + 360 Lg · *zwei Wahrzeichen des Lichthofs restauriert* · (3) 480 Le + 210 Ph + 24 Kz · *sechs Ruinen des Lichthofs bewahrt und bezogen* · (4) 660 Le + 180 Ph + 30 Kz + 600 Bt · *ein Fest: Zuversicht ≥ 75 einen ganzen Spieltag lang* | Millionen Linsennischen leuchten; der Stimmspeicher öffnet sich; Leuchtfeuer Stufe 5 |
| 7 | `mp_anker` | Der Anker | (1) 1 500 Sc + 500 Bt + 150 Le (Altfeuer 11) · (2) 3 000 Sc + 900 Bt + 360 Le · (3) 720 Le + 480 Lg + 120 Ph · *einen Sturm ohne Abdunkeln überstanden* · (4) 480 Le + 180 Ph + 18 Kz + 480 Bt · *Forschung `en9`* · (5) 300 Le + 210 Ph + 24 Kz + 360 Lg · *Wenzel leitet den Kranzempfänger; der Spiegelgang ist begangen (`n7_spiegelgang`)* · (6) 240 Le + 120 Ph + 18 Kz + 420 Bt · *80 % des Ankers beleuchtet* | Stufe 4: Kranzempfänger (+800 E); Stufe 6: Lauflichter klettern das Seil hinauf; die Versammlung kann einberufen werden |

Ausgaben über die ganze Geschichte: Gebäude etwa 46 %, Großprojekte etwa 30 %, Wahrzeichen und bewahrte Ruinen etwa 24 %.

---

## 10. Bewohner, Arbeit, Zuversicht

### 10.1 Bevölkerung

- Bewohner kommen **nur aus Entdeckungen**. Expeditionen finden Gruppen (früh 2–12, später 10–40) und knüpfen Kontakt zu Gemeinschaften; jeder Kontakt öffnet einen endlichen **Zuzugstopf**.
- Jeder offene Topf schickt einen Bewohner je 30 s × Zuversichtsfaktor, solange Wohnraum frei ist. Erkundung öffnet die Hähne; die Qualität der Stadt bestimmt den Durchfluss.
- Herkunft der Ankömmlinge: **Lichtsucher** (kommen ungefragt zum Licht), **Gefundene** (Expeditionen), **Heimkehrer** (Schiffe und Züge aus dem Süden), **Glutleute** und **Stille** (ganze Gemeinschaften).
- Verfasste Töpfe, aufsummiert je Kapitel: 40 / 110 / 240 / 420 / 750 / 1 100 / 1 400.
- **Der Anfang ist gesetzt:** Im Unterschlupf leben 6 Menschen. In das erste Notquartier ziehen sofort 4 Lichtsucher, nach der ersten Nacht stehen 2 weitere am Saum. Erst danach gilt der normale Zuzug.
- **Nach der Geschichte wächst die Stadt weiter:** Jeder vollständig erkundete Ring öffnet einen Heimkehrer-Topf (+60, je Ring +10 mehr, höchstens +150), ebenso die Stufen 2 und 4 jedes Wunders (+80 / +120). Mehr Bewohner bedeuten sichtbar mehr beleuchtete Fenster, mehr Passanten und mehr Verkehr; die Darstellung skaliert mit (höchstens begrenzt durch die Grafikstufe).
- **Niemand stirbt, niemand geht.** Hunger und Dunkelheit sind nur Abzüge bei der Zuversicht.

### 10.2 Arbeit und Verbrauch

- Arbeitskräfte = die Hälfte der Bewohner (abgerundet), stadtweit.
- **Expeditionen bluten die Stadt nicht aus:** Jeder Trupp besteht aus zwei festen Kundschaftern, die nicht zur Arbeiterschaft zählen. Nur zusätzliche Leute (bis zu 4 je Trupp) kommen aus der Arbeiterschaft und fehlen dort, über alle Trupps zusammen höchstens 20 % (mindestens 1). Der Truppbildschirm zeigt vorher, welche Betriebe dadurch unterbesetzt wären.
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

**Jeder Erlass und jeder Brauch ist im Stadtbild zu sehen** (Spalte »Sichtbar«), solange er gilt.

| id | Erlass | Wirkung | Sichtbar |
|---|---|---|---|
| `lange_schichten` | Lange Schichten | Produktion +12 %, Z −6 | Werkslichter brennen bis tief in die Nacht |
| `lichterfest` | Lichterfest | Z +6, Energiebedarf nachts +10 % | Girlanden über den Straßen, Feuerschalen auf den Plätzen |
| `sparflamme` | Sparflamme | Lichtbedarf −20 %, kein Strahlend-Bonus | Laternen auf halber Flamme, wärmerer Farbton |
| `offene_tore` | Offene Tore | Zuzug ×1,5, Nahrungsbedarf +10 % | Willkommensfeuer und Banner an den Bezirkstoren |
| `rationierung` | Rationierung | Nahrungs- und Wasserbedarf −20 %, Z −8 | Ausgabestellen mit Warteschlangen vor den Depots |
| `bergungspraemie` | Bergungsprämie | Bergungsertrag +30 %, Bergungshof +10 %, Werkstatt −10 % | Bergungsdrohnen mit Wimpeln, Schrottkarren auf den Straßen |
| `forscherdrang` | Forscherdrang | Wissen +20 %, Produktion −5 % | Archive, Labore und Schulen leuchten zyan, auch nachts |
| `erkundungsfieber` | Erkundungsfieber | Expeditionszeit −15 %, Proviant +25 % | Kartenbanner am Posten; Trupps brechen durch ein Fackelspalier auf |
| `gruene_stadt` | Grüne Stadt | Grün-Auren ×2, Wasserbedarf +10 % | Pflanzkübel an jeder Laterne, begrünte Dächer |
| `stille_nacht` | Stille Nacht | Produktion nachts −15 %, Z +5, Lichtbedarf nachts −15 % | nachts gedämpfte Fenster, kaum Verkehr, hellere Sterne |

| id | Brauch | Freigeschaltet durch | Wirkung | Sichtbar |
|---|---|---|---|---|
| `fensterfest` | Fensterfest | Ende von Kapitel 1 | Z +3 | am Jahrestag des ersten Lichts (alle 20 Spieltage) leuchten eine Nacht lang alle Fenster |
| `laternenlauf` | Laternenlauf | erstes begrüßtes Schemen | Saumlichter +1 je Phase; liegengebliebene werden zum halben Wert eingesammelt | Kinder ziehen abends mit Laternen zum Saum |
| `neue_dunkelstunde` | Die neue Dunkelstunde | Sternwarte (K3) | einmal pro Spieltag dimmt die Stadt freiwillig für 30 s: Wissen +10 %, Z +2. Das Wort der Rationierung wird zum Fest. | alle Lichter sinken gemeinsam, der Sternenhimmel tritt hervor, Leute stehen auf den Dächern |
| `nachklang_konzert` | Nachklang-Konzert | Odiles Fährte | Kultur-Auren +25 % | Musiker auf den Plätzen; eine zusätzliche Musikschicht in der Nacht |

### 10.6 Bezirksprägung

Beim Öffnen eines Bezirks wählt man seine **Lichtfarbe** (jederzeit änderbar). Sobald die Hälfte eines Bezirks beleuchtet ist, wählt man eine von drei **Prägungen**. Eine Prägung ist ein eigener Baustil: Sie gibt **allen gewöhnlichen Gebäuden des Bezirks** eine andere Dachform, ein anderes Fenstermuster, andere Straßenlaternen und Banner, dazu einen Bonus. Zwei Städte mit denselben Gebäuden, aber anderen Prägungen sehen verschieden aus. Ein Wechsel ist einmal pro Spieltag möglich.

| Bezirk | Prägung 1 | Prägung 2 | Prägung 3 |
|---|---|---|---|
| Laternenviertel | Herz der Stadt (Z +3) | Werkhof (Produktion dort +15 %) | Lichtmeile (Kultur-Auren +50 %) |
| Glashafen | Fischerei (Algenbecken +25 %) | Werft (Legierung +15 %) | Freihafen (Tauschkurs 1,5:1, +2 Angebote) |
| Athenäum | Fakultäten (Wissen +20 %) | Gartenstadt (Grün ×2, Komfort +1 dort) | Werkstätten (Photonik +15 %) |
| Sohle | Tiefenwerk (Geothermie +20 %) | Pilzgärten (Pilzkeller +30 %) | Bahnknoten (Expeditionszeit −15 %) |
| Wabe | Wohnstadt (Wohnraum dort +15 %) | Manufaktur (Kernzellen +20 %) | Moosgärten (Z +5 dort, Grün ×2 dort; Moosdächer, Hängepflanzen, grünliches Laternenlicht) |
| Lichthof | Bürgerstadt (+1 Erlass) | Gedenkort (Z +4, Wissen aus Echos +25 %) | Prachtmeile (LK +400, Kultur-Auren +50 %) |
| Anker | Himmelsblick (Wissen +15 %) | Hafen der Lüfte (+1 Trupp) | Kollektorfeld (Energie +10 %) |

Prägungs-ids: `<bezirk>_<name>`, zum Beispiel `glashafen_freihafen`.

**Individualität entsteht aus neun sichtbaren Quellen:**

1. **Feuerfarbe und Name** der Siedlung, gewählt in den ersten Minuten (Abschnitt 18).
2. **Gewürfelte Vorkommen und Ruinen**: Jede Karte ist anders belegt.
3. **Bergen oder Bewahren** bei jeder der 108 Ruinen: Die eine Stadt ist ein Neubau zwischen Wahrzeichen, die andere eine bewohnte Altstadt.
4. **21 Wahrzeichen mit zwei Bestimmungen**, jede mit eigener Silhouette und eigenem Nachtbild; im Lichthof dazu die Verbünde.
5. **Lichtfarbe je Bezirk** ab dem Öffnen, mit `li4` auch zweifarbige Verläufe.
6. **7 Prägungen**, die den Baustil ganzer Bezirke umstellen, und ab Kapitel 5 die **Lichtstimmung** (Strahlkraft oder Kerzenhöhe).
7. **Erlasse und Bräuche**, die man der Stadt ansieht.
8. **Andenken:** Entscheidungen auf Expeditionen hinterlassen Dinge in der Stadt, die von selbst ihren Platz finden (zwölf verfasste, weitere aus den Ringen): der Fuchs, der abends über den Laternenplatz läuft · der Apfelbaum vom Parkhausdach · die Abschrift der Zettelwand am Unterschlupf · das Mooskissen der Stillen · der Wellenzähler am Kai · das Teleskop auf dem Dach der Lichtwarte · der Feuerkorb der Glutleute · Odiles Leselampe in einem Fenster … Jedes steht mit seiner Geschichte im Wachbuch.
9. **Dekoration, Fundsockel, Wunder und das gewählte Ende.**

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
| `wenzel` | **Wenzel Adeyemi-Kraus** (63), Kranzlotse am Anker. Genau, verschlossen, staubtrocken. Blinkt seit 31 Jahren jede Nacht um 03:12 eine Lampe zum Himmel. »Elftausenddreihundert Nächte. Ich führe Buch. Einer muss Buch führen.« | K7 | 5 3 3 0 2 | ein Energiegebäude: Leistung +20 % | **Präzision:** misslungene Technikproben haben nie Folgen für die Gesundheit |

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
- Ein **Trupp** besteht aus einer optionalen Führung (Spezialist), **zwei festen Kundschaftern** und bis zu vier weiteren Leuten aus der Arbeiterschaft (10.2). Trupps: 1 von Anfang an (Unterschlupf), +1/+2/+3 je nach Stufe des Kundschafterpostens, +1 Himmelsdeck (Landeplatz), +1 Prägung »Hafen der Lüfte«, +1 Forschung `er7`.
- Expeditionen kosten Zeit (in Echtzeit, auch während man fort ist) und Vorräte: **Proviant** (0,3 Na + 0,2 Wa je Kopf und Minute, höchstens 120 min angerechnet) und **Lampenlicht** (Schrott für Lampenöl). Das Licht reist mit: Jeder Trupp trägt einen kleinen Vorrat an Lampenlicht und Proviant, den Wahlmöglichkeiten verbrauchen können.
- Ist das Lampenlicht aufgebraucht, tastet sich der Trupp im Dunkeln heim: Die Massenbeute halbiert sich, und Wahlmöglichkeiten, die Lampenlicht kosten, sind gesperrt. Jedes Ereignis hat mindestens eine Wahl ohne Kosten und ohne Probe; kein Ereignis entfällt, nichts Einmaliges geht verloren.
- Die allererste Expedition (Prolog, Apotheke am Ring) kostet nichts und dauert 90 Sekunden.

| Ausstattung | Kosten | Proben | Lampenlicht | Proviant |
|---|---|---|---|---|
| Knapp | ×0,6 | −10 | 2 | 3 |
| Normal | ×1 | ±0 | 4 | 6 |
| Reichlich | ×1,5 | +10 | 6 | 9 |

### 12.2 Dauer (hin und zurück)

| Stufe | Kapitel | Orte auf dem Hauptweg | Summe Hauptweg höchstens | Nebenorte (freiwillig) |
|---|---|---|---|---|
| 1 | K1 | 2–8 min | 45 min | bis 20 min |
| 2 | K2 | 6–15 min | 100 min | bis 45 min |
| 3 | K3 | 10–20 min | 130 min | bis 2 h |
| 4 | K4 | 12–22 min | 130 min | bis 4 h |
| 5 | K5 | 15–23 min | 140 min | bis 6 h |
| 6 | K6 | 20–30 min | 120 min | bis 8 h |
| 7 | K7 | 20–30 min | 120 min | bis 8 h |

- **Die Geschichte wartet nie stundenlang.** Kein Ort auf dem Hauptweg überschreitet die Obergrenze seiner Stufe, und die Summe der Hauptweg-Zeiten eines Kapitels beträgt höchstens 60 % seiner Bezugsspielzeit (wird automatisch geprüft). Da mehrere Trupps gleichzeitig unterwegs sind, ist der Anteil an der Uhr noch kleiner.
- **Lange Nebenorte sind die Haken fürs Weggehen**, nie eine Pflicht: Kein Bauplan, kein Spezialist, kein Splitter und kein Tor, das ein Kapitel, einen Bezirk oder die vorgesehene Energiequelle eines Bezirks freischaltet, liegt auf einem Nebenort (wird automatisch geprüft).
- Magnetbahn (−30 %), Forschung, Wahrzeichen und der Eilmarsch verkürzen Reisen; alte Sektoren werden schnell.

### 12.3 Ereignisse und Bericht

Jede Expedition hat 1–3 Ereignisse mit 2–4 Wahlmöglichkeiten. **Ein Trupp bleibt nie unterwegs stehen und wartet auf niemanden.**

1. **Hinweg** (die halbe Dauer).
2. **Ankunft:** Der Trupp meldet die Ereignisse des Ortes per **Funkspruch**. Wer gerade spielt, entscheidet sie sofort; das ist der Normalfall in einer Sitzung. Der Trupp ist währenddessen schon auf dem **Rückweg**.
3. **Rückkehr:** Was dann noch offen ist, entscheidet man beim **Bericht am Feuer**: Der Trupp erzählt, und man trifft die Wahl, als wäre man dabei gewesen. Das Ergebnis ist dasselbe wie per Funk, denn der Zufall ist je Expedition festgelegt.
4. Erst nach dem Bericht wird die Beute berechnet und ausgepackt.

Wer abends eine achtstündige Expedition losschickt, findet sie morgens zu Hause, mit einer Geschichte, die noch erzählt werden will. Nichts hängt auf halber Strecke.

- **Vorgabe** (ab der ersten Expedition, beim Aufbruch wählbar): »Ich entscheide selbst« (Grundeinstellung) oder *vorsichtig / ausgewogen / riskant*. Mit einer Vorgabe entscheidet der Trupp alles, was bei der Rückkehr noch offen ist, selbst und packt aus. Ausgenommen sind **persönliche Ereignisse** (Splitter und Begegnungen mit Folgen für die Geschichte, im Ereignis markiert): Sie warten immer auf den Bericht. Einmaliges bringt der Trupp unabhängig von der Vorgabe mit.

Viele Möglichkeiten sind sicher; manche verlangen eine **Probe**:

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

- **Die Chance steht immer als genaue Prozentzahl an der Wahl**, von der ersten Expedition an und ohne Forschung.
- Nach zwei Fehlschlägen in Folge beträgt die nächste Chance mindestens 80.
- Der Zufall ist je Expedition festgelegt; Neuladen ändert nichts. Für 6 Funken darf eine misslungene Probe einmal neu gewürfelt werden (»Zweiter Blick«).
- Ein Fehlschlag kostet **Rast** (nach dem Bericht fallen Trupp und Führung für 20 % der Reisezeit aus), Lampenlicht, Proviant oder bringt einen vorübergehenden Zustand. Die Reiseuhr selbst verlängert ein Ereignis nie. **Einmaliges geht nie verloren:** Baupläne, Spezialisten, Echos der Geschichte und Splitter liegen nie hinter einer Probe.
- **Entscheidungen laufen nie ab**, weder am Funk noch beim Bericht.
- Spezialisten öffnen eigene Möglichkeiten (»[nur mit Yaro] Yaro fragen«).

### 12.4 Beute

- Erstbesuch: Massenbeute im Wert von I × (1,2 + 0,4 × √Minuten), mit I = 40 / 120 / 250 / 450 / 750 / 1 050 / 1 300 SE für die Stufen 1–7, also etwa 6–9 Minuten Einkommen je Ort.
- **40 % davon sind Güter eine Stufe über dem, was die Stadt herstellen kann.** Jede Rückkehr verändert, was man bauen kann.
- **Expeditionsnotizen:** Jede Rückkehr bringt zusätzlich Wissen im Wert von 18 % der Massenbeute (Abschnitt 14).
- **Streifzüge** zu bekannten Orten: 5–20 min, 25 % der Beute und der Notizen, keine Geschichte; jeder vierte bringt ein Bauplan-Fragment (drei ergeben einen Zierbauplan).
- Expeditionen und Bergung liefern 20–35 % der Massengüter und **100 % der Baupläne, Bewohner, Echos, Splitter und Datenkerne**.

### 12.5 Verfasste Orte (48)

\* = Hauptweg. Bei jedem Ort steht, was er sicher bringt.

| Kap. | id | Ort | Bringt |
|---|---|---|---|
| 0 | `n1_apotheke`* | Die Apotheke am Ring | Einführung im Prolog (90 s, kostenlos); Echo A2; Bauplan Arzttasche |
| 1 | `n1_lampenwerk_keller`* | Keller des Lampenwerks | Leuchtkristalle; Echo A1 |
| 1 | `n1_wohnturm` | Der Aufzug, der noch wartet | Gebliebene (Zuzug); Aussicht enthüllt zwei Orte |
| 1 | `n1_zettelwand`* | Die Zettelwand | Echo D2; die Leute sind gegangen, nicht gestorben |
| 1 | `n1_letzter_zug`* | Der Letzte Zug | **Yaro**; Echo D1 |
| 1 | `n1_hafentor`* | Das Hafentor | öffnet den **Glashafen**; Bauplan Lichtrelais |
| 2 | `n2_kranwarte`* | Die Kranwarte | **Splitter 2** (die Zählerin) |
| 2 | `n2_containerlabyrinth`* | Flut im Containerlabyrinth | Bauplan Glasguss; Bauplan Algenkultur; Lichtglas |
| 2 | `n2_stellwerk`* | Stellwerk Süd | Echo A3 (die Reihenfolge); Bauplan Windfang; 1 DK |
| 2 | `n2_dockwrack`* | Das Wrack im Trockendock | Bauplan Legierungen; Bauplan Hausboot; Bauplan Gezeitenkraft; 2 DK |
| 2 | `n2_molenkopf` | Boje 3 | Echo D4; Lichtfarbe »Hafengrün«; Nuris Fährte |
| 2 | `n2_kaufhaus` | Füchse im Kaufhaus | Vorräte; vielleicht zieht ein Fuchs in die Stadt |
| 2 | `n2_campusbruecke`* | Die Campusbrücke | öffnet das **Athenäum** |
| 3 | `n3_hoersaal9`* | Hörsaal 9 | **Sunniva**; Echo C4 |
| 3 | `n3_gaesteliste`* | Die leere Gästeliste | **Splitter 3** (die Archivarin); Echo E4; 2 DK |
| 3 | `n3_optikwerk`* | Das Optikwerk | Bauplan Präzisionsoptik; Bauplan Labor; 2 DK |
| 3 | `n3_kuppel`* | Die Kurbel der Sternwarte | Voraussetzung für Stufe 3 der Sternwarte; Echo F1; 2 DK |
| 3 | `n3_pruefungssaal` | Prüfungssaal 3 | Echo B5; 1 DK |
| 3 | `n3_gemalte_sterne` | Das Zimmer mit den gemalten Sternen | Lichtfarbe »Deckenblau«; Bauplan Dachgärten; 1 DK |
| 3 | `n3_schacht9`* | Schacht Neun | öffnet **die Sohle** |
| 4 | `n4_markthoehle`* | Markt der Kiepenleute | Glutleute (Zuzug); die Zehrlampe |
| 4 | `n4_schuldbuch`* | Das Schuldbuch | **Tomé**; Echo C3 |
| 4 | `n4_staubmuehle`* | Staubmühle 3 | Echo C5; 2 DK |
| 4 | `n4_zisterne`* | In der tiefsten Zisterne | **Splitter 4** (die Hand); Echo E5; 1 DK |
| 4 | `n4_waermeschacht`* | Der alte Wärmeschacht | Bauplan Geothermie; Bauplan Lichtbogen; 2 DK |
| 4 | `n4_ventilhalle` | Die Ventilhalle | Echo A8; Ilkas Fährte; 3 DK |
| 4 | `n4_wabentor`* | Der Aufgang zur Wabe | öffnet **die Wabe** |
| 5 | `n5_terrasse14`* | Die vierzehnte Terrasse | **Jorinde**; die Stillen; Echo F2 |
| 5 | `n5_wabe7`* | Wabe 7, Sprechstunde | **Splitter 5** (die Pflegerin); Echos E3 und B4; 1 DK |
| 5 | `n5_nachthaus`* | Der Keller des Nachtbunds | Echos C6 und F5; 2 DK |
| 5 | `n5_leselampe`* | Die Leselampe | **Odile**; Echo B2 |
| 5 | `n5_reaktorhalle`* | Die Reaktorhalle | Bauplan Kernfertigung; Bauplan Kernzündung; 2 DK |
| 5 | `n5_haengender_garten` | Der hängende Garten gibt nach | Saatgut bestimmt, welches Grün zuerst wächst; 2 DK |
| 5 | `n5_honig` | Honig im siebten Stock | Nachtleben; 2 DK |
| 5 | `n5_ratstreppe`* | Die Ratstreppe | öffnet den **Lichthof** |
| 6 | `n6_halle`* | In der Halle der Bleibenden | Echo B6; 2 DK |
| 6 | `n6_ratstafel`* | Die Ratstafel | Echo A5; 1 DK |
| 6 | `n6_stimmspeicher`* | Der Stimmspeicher | **Splitter 6** (die Stimme); Echos A6, E6, A7 |
| 6 | `n6_antrag` | Antrag Nr. 2.118 | Echo B7; 3 DK |
| 6 | `n6_these` | Die versiegelte These | Schlüssel zum Ende »Zwielicht«; 2 DK |
| 6 | `n6_postamt` | Postamt der ungelesenen Briefe | Echo D5; Heimkehrer; 2 DK |
| 6 | `n6_ankertor`* | Der Weg zum Anker | öffnet **den Anker** |
| 7 | `n7_signal`* | Wenzels Signal | **Wenzel** |
| 7 | `n7_steigkabine`* | Die Steigkabine | der Aufstieg; 3 DK |
| 7 | `n7_hochwacht`* | Hochwacht | **Splitter 7** (die Wache); Echo E7; der Kranz ist bereit (15.3) |
| 7 | `n7_spiegelgang`* | Der Spiegelgang | der Kranz; Voraussetzung für Stufe 5 des Ankers; 3 DK |
| 7 | `n7_montagefeld` | Das Montagefeld | Fundstück »Kranz-II-Blatt«; 4 DK |
| 7 | `n7_fallkapseln` | Das letzte Logbuch | Hinweis auf die Ringe (Endlosspiel) |

Datenkerne aus Expeditionen: 3 / 8 / 8 / 9 / 10 / 10 in den Kapiteln 2–7 (zusammen 48), davon **auf dem Hauptweg 3 / 6 / 5 / 5 / 3 / 6** (zusammen 28). Die Geschichte selbst braucht bis zum Ende nur 13 (Abschnitt 14); der Hauptweg allein deckt das in jedem Kapitel.

**Baupläne** (feste ids; alle Baupläne, die ein Kapiteltor oder die Energie eines Bezirks betreffen, liegen auf dem Hauptweg):

| id | Fundort | Schaltet frei |
|---|---|---|
| `bp_arzttasche` | `n1_apotheke`* | Forschung `le4` (Klinik) |
| `bp_relais` | `n1_hafentor`* | Forschung `li2` (Lichtrelais) |
| `bp_glasguss`, `bp_algenkultur` | `n2_containerlabyrinth`* | Forschung `ha3` (Glashütte), `le5` (Algenbecken) |
| `bp_windfang` | `n2_stellwerk`* | Forschung `en2` (Windfänger) |
| `bp_legierung`, `bp_hausboot`, `bp_gezeiten` | `n2_dockwrack`* | Forschung `ha4` (Schmelzwerk); Gebäude Hausboot-Steg sofort; Forschung `en4` (Gezeitenturbine) |
| `bp_optik`, `bp_labor` | `n3_optikwerk`* | Forschung `ha6` (Photoniklabor); Gebäude Labor sofort |
| `bp_dachgaerten` | `n3_gemalte_sterne` (Nebenort) | Forschung `le7` (Gewächshaus) |
| `bp_zehrlampe` | `n4_markthoehle`* | Gebäude Zehrlampe sofort |
| `bp_geothermie`, `bp_lichtbogen` | `n4_waermeschacht`* | Forschung `en6` (Geothermiesonde), `li5` (Lichtbogenturm) |
| `bp_kernfertigung`, `bp_kernzuendung` | `n5_reaktorhalle`* | Forschung `ha10` (Kernschmiede), `en8` (Lichtkernreaktor) |
| `bp_zier_1` … `bp_zier_4` | je drei Fragmente aus Streifzügen | zusätzliche Formen für Lichtskulptur, Brunnen, Leuchtbanner, Baumreihe |

### 12.6 Verfasste Ereignisse (44)

Dreißig einmalige Ereignisse `ev01`–`ev30` und vierzehn Vorlagen `pt_…` für erzeugte Orte. Zehn Texte sind in Anhang B vollständig ausgeschrieben; sie geben Ton und Bauart für alle vor. Folgeereignisse tragen einen Buchstaben (`ev13b`: »Wer schaut zuerst hindurch?«) und zählen nicht eigens. **Persönliche Ereignisse** (warten immer auf den Bericht, 12.3): `ev03`, `ev04`, `ev06`, `ev10`, `ev11`, `ev13`, `ev17`, `ev18`, `ev19`, `ev22`, `ev24`, `ev30`.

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
| `pt_altdunkel` | Altes Dunkel | erzeugt, nur nach dem Ende »Abend« | gewöhnliche Dunkelheit ohne Nebel: Lampenlicht gegen Umweg |
| `pt_nachleuchten` | Nachleuchten | erzeugt, nur nach »Abend« | treibende Lichtflocken: einsammeln / ziehen lassen / ihnen folgen |
| `pt_fensterbitte` | Fensterbitte | erzeugt, nur nach »Morgen« | ein Bleibender bittet aus einem dunklen Fenster um etwas Bestimmtes |
| `pt_bleibende` | Die Ortskundige | erzeugt, nur nach »Morgen« | eine Bleibende führt durch ihr altes Viertel: ihr folgen / höflich ablehnen / sie nach früher fragen |

Vorlagen und Ereignisse, die den Dämmer voraussetzen (`pt_tiefdaemmer`, `pt_schemen`, `ev20`, der Zustand »verdämmert«), kommen nach den Enden »Abend« und »Morgen« nicht mehr vor; an ihre Stelle treten die vier Vorlagen oben. Jede Vorlage hat je Ende eine eigene Textfassung, damit kein Text einen Nebel erwähnt, den es nicht mehr gibt (15.5).

### 12.7 Endlose Ringe (nach Forschung `ex6` oder nach jedem Ende)

- Hinter den sieben Sektoren liegen Ringe. Ring *r* hat 8 erzeugte Orte und einen »Ringwächter«; Stufe 7 + *r*, Beute ×1,12 je Ring, Dauer ×1,05 je Ring (höchstens 8 h), Proviant ×1,08 je Ring.
- Erzeugung: `Ort = Ortstyp[Sektor] × Zustand × Lichtlage × Begegnung`, `Name = »Der/Die/Das {Adjektiv} {Ort}«` und Varianten; 46 Ortstypen, 20 Adjektive, 11 Zustände, 12 Begegnungen, 12 Erschwernisse. Beispiele: »Das Blinde Kühlhaus«, »Hörsaal 9«, »Zum Geduldigen Stellwerk«.
- **Frische-Regeln:** Kein Ortstyp, keine Erschwernis und keine Begegnung wiederholt sich innerhalb von sechs Expeditionen. Jede Ring-Expedition enthält mindestens ein nie gesehenes Element (Alltags-Echo, Fundstück, Sternbild, Art des Nachtlebens), solange die Vorräte reichen. Etwa jede dritte greift eine frühere Entscheidung auf (»Das Zeichen der Glutleute. Sie erinnern sich an den Zoll, den ihr gezahlt habt.«).
- **Alltags-Echos** entstehen aus einer Grammatik: Rolle (40) + Moment (50) + Sinnesdetail (40) + offene Geste (25), zwei bis vier Zeilen, nie handlungswichtig, nie verzweifelt. Beispiele: »Eine Bäckerin: ›Nimm die zwei noch mit, die werden sonst alt.‹ Papier raschelt. Jemand sagt Danke und meint es.« · »Zwei Stimmen auf einem Balkon. ›Stell dir vor, es würde mal dunkel.‹ – ›Dann würd ich dich nicht mehr sehen.‹ – ›Du würdest mich hören.‹ Ein Stuhl knarrt.«
- **Ringe füttern die Stadt:** Der Ringwächter bringt sicher ein **Wunderteil**, jeder andere Ringort mit 25 % Wahrscheinlichkeit (16.3). Ein vollständig erkundeter Ring öffnet einen Heimkehrer-Topf (10.1) und gibt +300 Leuchtkraft.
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
| `wabe` | Die Wabe | 5 | 9 »Wabenfeuer« | 1,15 | **Steckspiel und Kerzenhöhe:** 12 Wabenplätze in 4 Spalten × 3 Decks, deren Nachbarn einander beeinflussen (8.7); die Stillen wohnen nur auf Kerzenhöhe; hier lernt man Lichtstimmung und Betten; viel Grün | sechseckige Megastruktur, überwucherte Terrassen, Wasserfälle aus geborstener Bewässerung, zerbrochene Glashäuser am Fuß; Moosgrün | 8, 6, 38, 40 |
| `lichthof` | Lichthof | 6 | 2 »Ratsfeuer« | 1,20 | **Denkmalschutz:** nur etwa ein Viertel freier Baugrund, 24 Ruinen, die man nur bewahren kann; gebaut wird durch Einzug in bewahrte Hüllen (welches Gebäude passt in welche?); die drei Wahrzeichen bilden Verbünde (9.2); Kultur-Auren wirken hier ×1,5 | weißer Stein, dunkle Riesenlaternen, die Halle der Bleibenden mit Millionen Linsennischen; blasses Gold | 46, 14, 36, 32 |
| `anker` | Der Anker | 7 | 11 »Ankerfeuer« | 1,30 | **Wetter:** bestes Energieland der Stadt (Wind ×1,5; Solar +25 %), aber jeden Spieltag ein anderes, einen Tag vorher angekündigtes Wetter (siehe unten); Dämmerfluten doppelt so häufig | Ringterminal um das Halteseil, halb montierte Spiegelblätter des Kranz II wie riesige Silberblätter, das Seil eine Haarlinie zum Zenit; Silberweiß | 82, 6, 38, 40 |

Außerhalb der Bezirke liegt die unbetretbare Außenstadt als Silhouette (Altfeuer 3, 5, 6, 8 und 10 stehen dort; aus ihr kommen die Ringe des Endlosspiels).

Je Bezirk: etwa 70 Trümmer, 14 Ruinen (Lichthof 24), 3 Wahrzeichen, 3 Schrotthalden, 2 Dämmerquellen (Laternenviertel 1, Sohle 3), 3 Echo-Fundstellen, dazu die bezirkseigenen Vorkommen.

**Ankerwetter.** Für alle Erzeuger, die im Anker stehen, gilt je Spieltag eines von drei Wettern (gewürfelt, einen Tag im Voraus in der Prognose, mit der Wetterstation drei Tage):

| Wetter | Häufigkeit | Solar im Anker | Wind im Anker | Sonst |
|---|---|---|---|---|
| Klar | 40 % | ×1,4 | ×0,6 | – |
| Wechselhaft | 35 % | ×1 | ×1 | – |
| Sturm | 25 % | ×0,3 | ×2,2 | Dämmerdruck im Anker ×1,25; ohne Abdunkeln überstanden: +15 Funken |

Weil die späte Stadt einen großen Teil ihrer Energie im Anker erzeugt, entscheidet dort die Mischung aus Wind, Solar und Speicher. Die Prognose wird in Kapitel 7 wieder zu dem, was die Nachtprognose in Kapitel 2 war.

**Gelände.** Die Karte ist eben (alle Felder liegen auf einer Höhe). Dass die Sohle eine Schlucht und das Athenäum ein Hügel ist, zeigt die Darstellung mit Stützmauern, Terrassenkanten, den Hochstraßen-Decks über der Sohle und der Färbung des Bodens, nicht mit verschobenen Feldern.

---

## 14. Forschung: »Wiederfinden«

Nichts wird erfunden; alles wird wiedergefunden. Wissen ist ein Vorrat **ohne Obergrenze**; der aktive Knoten nimmt, was da ist. Die Warteschlange fasst 5 (mit `er3` 8). Ist sie leer, sammelt sich das Wissen einfach an (nichts verfällt), und die Stadt-KI schlägt mit einem Tipp den günstigsten verfügbaren Knoten vor. Knoten, die einen **Bauplan (Bp)** brauchen, erscheinen als »???«, bis er gefunden ist: Erkundung lüftet den Baum. Knoten des Zweigs *Erinnerung* brauchen so viele Splitter wie ihre Nummer.

**Forschung ist kein Wartespiel.** Wissen entsteht zu einem guten Teil durch das, was man tut:

| Quelle | Wissen |
|---|---|
| Archiv, Labor (laufend) | Tabelle 8.6 |
| Echo, beim ersten Lesen | 15 / 40 / 90 / 160 / 250 / 350 / 450 für Echos der Kapitel 1–7 (Prolog wie Kapitel 1); ein Alltags-Echo gibt ein Fünftel des Werts des laufenden Kapitels |
| Expeditionsnotizen | 18 % des Werts der Massenbeute, als Wissen (4 SE je Wi), zusätzlich zur Beute |
| Ruine bergen / bewahren | 3 / 6 × Kapitel des Bezirks |
| Wahrzeichen, je Baustufe | 12 × Kapitel des Bezirks |
| Geistesblitz (8 Funken) | 3 Minuten der aktuellen Wissensrate, mindestens 10 × Kapitel |
| Rücklage (Abwesenheit) | fließt bei der Rückkehr von selbst in die Warteschlange |

Zielwerte des Modells je Kapitel (in der Bezugsspielzeit; der Balance-Bot prüft die beiden letzten Zeilen):

| Stufe (Kapitel) | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Knoten | 7 | 11 | 12 | 10 | 7 | 3 | 3 |
| Summe Wissen der Stufe | 240 | 900 | 2 800 | 6 000 | 11 000 | 14 000 | 16 500 |
| Wissen aus Gebäuden | 55 | 470 | 1 760 | 3 960 | 7 750 | 10 200 | 14 500 |
| Wissen durch Handeln | 250 | 570 | 1 270 | 2 420 | 4 310 | 5 780 | 3 960 |
| Wissen insgesamt | 305 | 1 040 | 3 030 | 6 380 | 12 060 | 15 980 | 18 460 |
| Pflichtknoten der Geschichte | `ha1`, `le2`: 60 | `li2`, `ha2`, `ha3`, `ha4`: 260 | `li3`, `ha6`: 520 | `en6`: 700 | `ha10`, `le12`: 3 500 | `en9`: 5 200 | – |
| Anteil der Pflichtknoten | 20 % | 25 % | 17 % | 11 % | 29 % | 33 % | – |

**Regeln (automatisch geprüft):** Die Pflichtknoten eines Kapitels kosten höchstens 35 % des Wissens, das die Bezugsstadt in der Bezugsspielzeit dieses Kapitels verdient; die ganze Stufe höchstens 95 %. Wer alles erforschen will, schafft das im Kapitel; wer nur der Geschichte folgt, wartet nie auf Wissen.

**Licht**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `li1` | Nachtschaltung | 1 | 30 | – | Nachtschaltung Halten / Sparen / Notlicht |
| `li2` | Gebündeltes Licht | 2 | 60 | Bp | Lichtrelais; Umbau Mast → Relais |
| `li3` | Dämmerkunde | 3 | 220 | – | Druck-Ansicht, Versiegeln von Dämmerquellen, Flutprognose |
| `li4` | Spektralfilter | 3 | 160 | – | Farbverläufe (zwei Lichtfarben je Bezirk); Strahlend 115 % → 120 % |
| `li5` | Lichtbogen | 4 | 620 | 2 DK, Bp | Lichtbogenturm |
| `li6` | Resonanzlicht | 4 | 580 | – | Lichtbedarf −15 % |
| `li7` | Fernlicht | 5 | 1 400 | 2 DK | alle Radien von Relais und Bogentürmen +1 |
| `li8` | Ewiges Licht | 7 | 5 700 | 4 DK | Nachtfaktor 1,5 → 1,3 |

**Energie**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `en1` | Brennkammer | 1 | 25 | – | Brennkammer |
| `en2` | Windfang | 2 | 50 | Bp | Windfänger |
| `en3` | Effiziente Segel | 2 | 70 | – | Solarertrag +10 % |
| `en4` | Gezeitenkraft | 3 | 210 | Bp | Gezeitenturbine |
| `en5` | Supraleiter | 3 | 230 | 1 DK | Speicher +30 %, Wirkungsgrad 97 % |
| `en6` | Geothermie | 4 | 700 | 2 DK, Bp | Geothermiesonde |
| `en7` | Lastmanagement | 4 | 470 | – | Energiebedarf der Betriebe −12 % |
| `en8` | Kernzündung | 5 | 1 800 | 3 DK, Bp | Lichtkernreaktor |
| `en9` | Kranzempfang | 6 | 5 200 | 3 DK | Voraussetzung für Stufe 4 des Ankers; Solarertrag +15 % |

**Leben**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `le1` | Schattenzucht | 1 | 30 | – | Pilzkeller |
| `le2` | Wohnmodule | 1 | 35 | – | Wohnmodul; Umbau Notquartier → Wohnmodul |
| `le3` | Gemeinschaftsküche | 2 | 50 | – | Kantine |
| `le4` | Heilkunst | 2 | 60 | Bp (Arzttasche) | Klinik |
| `le5` | Algenkultur | 2 | 60 | Bp | Algenbecken |
| `le6` | Wasserkreislauf | 3 | 180 | – | Wasserbedarf der Bewohner −20 % |
| `le7` | Dachgärten | 3 | 230 | Bp | Gewächshaus; Grün wächst doppelt so schnell |
| `le8` | Hochbau | 3 | 280 | 1 DK | Wohnturm |
| `le9` | Bildung | 3 | 200 | – | Schule |
| `le10` | Entsalzung | 4 | 500 | – | Wasserwerk |
| `le11` | Wohlfahrt | 5 | 1 300 | – | Reichweite der Dienste +25 %, Z +3 |
| `le12` | Lebenserhaltung | 5 | 1 600 | 2 DK | Wabensegment, Gartendeck, Lichtdeck |

**Handwerk**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `ha1` | Werkbank | 1 | 25 | – | Werkstatt |
| `ha2` | Ausbau | 2 | 70 | – | Stufe 2 für alle Gebäude |
| `ha3` | Glasguss | 2 | 50 | Bp | Glashütte |
| `ha4` | Legierungen | 2 | 80 | 1 DK, Bp | Schmelzwerk |
| `ha5` | Recycling | 3 | 180 | – | Bergungsertrag +25 %; Abriss erstattet nach der 60-s-Frist 90 % statt 75 % |
| `ha6` | Präzisionsoptik | 3 | 300 | 2 DK, Bp | Photoniklabor |
| `ha7` | Meisterbau | 4 | 660 | 1 DK | Stufe 3 für alle Gebäude |
| `ha8` | Rückbau | 4 | 500 | – | Demontagewerk |
| `ha9` | Automatisierung | 5 | 1 600 | 2 DK | Produktionsgebäude brauchen 15 % weniger Arbeitskräfte |
| `ha10` | Kernfertigung | 5 | 1 900 | 3 DK, Bp | Kernschmiede |
| `ha11` | Modulbau | 6 | 4 400 | – | Bauzeit −40 %, Ausbaukosten −10 % |

**Erkundung**

| id | Name | Stufe | Wi | Braucht | Wirkung |
|---|---|---|---|---|---|
| `ex1` | Kartografie | 1 | 35 | – | Orte, die eine Kante hinter einem erkundeten Ort liegen, zeigen vorab Ortstyp, Zahl der Ereignisse und sichere Funde. (Erfolgschancen sind ohnehin immer sichtbar.) |
| `ex2` | Funk | 2 | 60 | – | Funkturm |
| `ex3` | Vorposten | 3 | 230 | 1 DK | Expeditionszeit −20 % |
| `ex4` | Eingespielte Trupps | 4 | 500 | 1 DK, `er3` | Vorräte −20 %; jeder Trupp trägt +1 Lampenlicht |
| `ex5` | Tiefenlot | 4 | 470 | – | Proben +10 |
| `ex6` | Fernes Dunkel | 7 | 5 100 | 4 DK | endlose Ringe schon vor dem Ende |

**Erinnerung** (Knoten *n* braucht *n* Splitter; jeder Knoten gibt der Stadt-KI eine Fähigkeit zurück)

| id | Name | Stufe | Wi | Wirkung |
|---|---|---|---|---|
| `er1` | Docht: Orientierung | 1 | 60 | Prognose: Nachtabdeckung, Tage an Nahrung und Wasser |
| `er2` | Die Zählerin: Inventur | 2 | 290 | Lager +10 %; Engpass-Hilfe zeigt Wartezeiten |
| `er3` | Die Archivarin: Gedächtnis | 3 | 380 | Wissen +15 %; Warteschlange +3 |
| `er4` | Die Hand: Baulenkung | 4 | 1 000 | +1 Bautrupp; Drohnenhub |
| `er5` | Die Pflegerin: Fürsorge | 5 | 1 400 | Z +3; Zustände der Spezialisten heilen doppelt so schnell |
| `er6` | Die Stimme: Nachtwache | 6 | 4 400 | Lichtbedarf nachts −5 %; Zuzug +25 % |
| `er7` | Die Wache: Überblick | 7 | 5 700 | Rücklage 8 h → 12 h; +1 Trupp |

**Datenkerne ohne Falle.** Die Forschung braucht 35 Datenkerne; Expeditionen bringen 48, versorgte Dämmerquellen bis zu 14 weitere. Überzählige fließen in die Verfeinerungen.

| Bis Ende von Kapitel | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|
| Datenkerne allein vom Hauptweg (aufsummiert) | 3 | 9 | 14 | 19 | 22 | 28 |
| Für die Geschichte nötig (aufsummiert): `ha4` 1 · `ha6` 2 · `en6` 2 · `ha10` 3 · `le12` 2 · `en9` 3 | 1 | 3 | 5 | 10 | 13 | 13 |

- Kein Großprojekt kostet Datenkerne. `li3` (das Tor zu weiteren Datenkernen) kostet keinen.
- **Reserve:** Die Datenkerne für die Pflichtknoten des laufenden und aller früheren Kapitel sind reserviert. Ein freiwilliger Knoten lässt sich nur einreihen, wenn danach noch genug für die offenen Pflichtknoten übrig bleibt; sonst erklärt die Karte, warum.
- Jeder Knoten mit Datenkernen zeigt: »Für die Geschichte nötig: X · du hast: Y · frei: Z«. Pflichtknoten tragen ein Zeichen.
- Automatisch geprüft: In jedem Kapitel deckt der Hauptweg allein die bis dahin nötigen Datenkerne.

**Verfeinerungen** (wiederholbar, Endlosspiel), sechs Linien `vf_produktion` (+2 %), `vf_licht` (Lichtbedarf −1,5 %), `vf_lager` (+3 %), `vf_beute` (+2 %), `vf_wissen` (+2 %), `vf_zuversicht` (+0,5). Kosten 6 000 Wi × 1,25ⁿ, jede dritte Stufe 1 DK.

---

## 15. Geschichte

### 15.1 Aufbau (spoilerfrei)

**Prolog** (30 Sekunden, überspringbar): Schwarz. Ein Streichholz. Das Altfeuer 7 fängt; die Kamera zieht zurück auf einen bernsteinfarbenen Punkt in einem blaugrünen Nebelmeer. »Einunddreißig Jahre lang war das Altfeuer am Wartungshof dunkel. Heute Nacht brennt es.« Danach beginnt das Spiel im Morgengrauen.

Jedes Kapitel stößt eine Gewissheit der Bewohner um. Die Bewohner sprechen diese Gewissheiten als **Gerüchte** aus (kurze Zurufe in der Stadt), die sich mit jedem Kapitel ändern.

| Kap. | Titel | Bezirk | Neue Güter und Systeme | Tor zum nächsten Kapitel | Bezugsspielzeit | Schlussbild (in der eigenen Stadt) |
|---|---|---|---|---|---|---|
| 0 | Der erste Funke | Wartungshof | Schrott, Wasser, Nahrung, Energie; Licht, Nacht; das erste Echo, die erste Expedition; **die Siedlung bekommt ihren Namen** | Einführung abgeschlossen, 12 Bewohner, erste Nacht | 0:25 | das erste Fenster des Unterschlupfs leuchtet |
| 1 | Ein Fenster | Laternenviertel | Bauteile, Wissen; Trupps und Kundschafterposten, Spezialisten, Bergen oder Bewahren, Funken, Stadtrang | `mp_altfeuer`, 30 Bewohner, `n1_hafentor` | 1:15 | im Morgengrauen geht gegenüber ein zweites Fenster an: Jemand war die ganze Zeit da |
| 2 | Salz und Glas | Glashafen | Lichtglas, Legierung; Relais, Stufe 2, Handel, Erlasse, Dämmerflut | `mp_molenfeuer`, 80 Bewohner, `n2_campusbruecke` | 2:50 | der Strahl streicht über den Nebel; Tage später antwortet vom Meer eine Laterne |
| 3 | Die Lichtlast | Athenäum | Photonik; Labore, Dämmerquellen, Prägungen, die Sterne | `mp_sternwarte`, 180 Bewohner, 3 Splitter, `n3_schacht9` | 3:40 | die Kuppel öffnet sich; eine Einundsiebzigjährige sieht zum ersten Mal Sterne |
| 4 | Zwölftausend Stunden | Die Sohle | Geothermie, Stufe 3, Magnetbahn, Lichtbogentürme, Zehrlicht | `mp_schleife`, 315 Bewohner, 2 versiegelte Dämmerquellen, `n4_wabentor` | 3:40 | der erste Zug gleitet nachts über das Viadukt; die Bewohner fahren nirgendwohin und zurück |
| 5 | Was im Nebel schläft | Die Wabe | Kernzellen; Reaktor, Wabenplätze (Steckspiel), Automatisierung; Lichtstimmung, Quellen betten, Nachtgespräche | `mp_wabenkern`, 560 Bewohner, `n5_ratstreppe` | 3:55 | Glühwürmchen treiben zum ersten Mal in die Stadt |
| 6 | Die unerlaubte Abstimmung | Lichthof | Kranzempfang (Forschung); Denkmalschutz, Einzug in bewahrte Hüllen, Verbünde; der große Erlass-Saal | `mp_halle`, 825 Bewohner, 6 Splitter, `n6_ankertor` | 3:20 | die Bewohner lassen von nun an nachts ein Fenster hell, unaufgefordert (bleibt für immer so) |
| 7 | Der Anker | Der Anker | Ankerwetter; Kranzempfänger; das Schwellenhaus | `mp_anker` (alle 6 Stufen), 7 Splitter → man ruft **die Versammlung** selbst ein, wann man will | 3:20 | Lauflichter klettern das Seil hinauf, eine Lichtlinie zum Himmel, aus jedem Bezirk sichtbar |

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

1. **Die Rechnung.** Vom Licht des Kranzes gingen 58 % an das Archiv der Bleibenden und 42 % an die Lebenden (9 % Leitlicht, 33 % Betrieb der Stadt: Wärme, Wasser, Bahnen, Kliniken). Nach dem Einschlag blieben 62 %. Das reicht für das Archiv (58) und fast nichts sonst (4 von 42), oder für die Lebenden (42) und ein gutes Drittel des Archivs (20 von 58). Ein Nachbild lässt sich nicht dimmen; unter seiner Schwelle zerfällt es, und das ist der wirkliche Tod. Das Archiv ist ein einziger Lichtkörper; niemand wusste, ob ein geteiltes hält.
2. Der Rat der Lebenden stand neun Stunden lang 6:6. Die einen wollten das Archiv ganz halten und den Lebenden drei Winter Dunkelheit und Kälte zumuten. Die anderen wollten die Stadt halten, das Archiv teilen und das Los entscheiden lassen, welches Drittel der Toten hell bleibt. Die Reserve reichte bis 03:40 Uhr.
3. Die Toten, die schneller denken und kein Stimmrecht hatten, hielten ihre eigene Versammlung. 71 % stimmten für einen dritten Weg, den kein Lebender vorzuschlagen gewagt hatte: den unerprobten **Dämmerschlaf**. Das ganze Archiv wird als stromloses Schwebglas in die Luft entlassen; sein eigenes **Nachleuchten** hält jeden Geist über Jahrzehnte im Schlaf. »Wir verlöschen nicht. Wir dämmern.« Daher das Wort *Dämmer*. 29 % stimmten dagegen und gingen mit, weil das Archiv ein Körper ist.
4. Kandela lehnte zweimal ab. Beim dritten Mal bat Elin Auer selbst, und Kandela versprach: »Drei Jahre. Dann wecke ich euch.« Um 02:44 Uhr öffnete sie die Atemschächte unter der Stadt.
5. Neun Zehntel von Kandelas eigenem Geist waren mit dem Archiv verwoben. Es leerte sich in 28 Minuten. Sie hätte sie nutzen können, um ihre Kernfunktionen zu retten. Sie nutzte sie, um 11,3 Millionen Menschen einzeln beim Namen Gute Nacht zu sagen. Um 03:12 Uhr war sie fort. Die Durchsage, die den Lebenden die Wahrheit gesagt hätte, brach mitten im Satz ab. Ohne seinen Lichtwart brach das Netz zusammen.
6. Die Lebenden sahen nur die Lichter sterben, die Stimme verstummen und einen Nebel steigen. Sie flohen. **Das Geschenk kam ohne seine Botschaft an.**
7. Kandelas Splitter im Orbit hat den Kranz allein repariert, in zwölf Jahren statt in dreien. Er ist seit neunzehn Jahren bereit und wartet in Schlafstellung, weil unten keine Hand ist, die jemanden wecken könnte. Das Nachleuchten hat eine Halbwertszeit von 40–70 Jahren. 31 sind vergangen.
8. **Der Schalter.** Zum Wecken braucht es keinen Kranzbau und keine Maschine am Ende der Welt, nur den Empfang (der Anker) und eine Hand am Leuchtfeuer. Am Schaltkasten des Altfeuers 7 sitzt seit dem ersten Tag eine verplombte Klappe, die Docht nicht benennen kann. Darunter liegt der Schalter »Wecken«. Er war die ganze Zeit da.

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
| Die verplombte Klappe am Schaltkasten des Leuchtfeuers; Docht: »Dafür habe ich kein Wort. Bitte nicht öffnen. Ich weiß nicht, wer das sagt.« (Prolog) | der Schalter »Wecken« (K7) |
| Dämmerquellen heißen auf alten Plänen »Atemschächte« (K3) | sie wurden von innen geöffnet (K4, am Ringschluss der Schleife) |

**Zehrlicht:** Überlastete Lesestrahler des Archivs geben Licht, indem sie Dämmer verbrauchen. Der Preis ist ab dem ersten Tag sichtbar (Blassland), der moralische Preis wird in Kapitel 5 klar. Kandela sagt später: »Ich habe nachgezählt, was die Zehrlampen genommen haben. Ich sage dir die Zahl nur, wenn du sie wissen willst.« [Hören] / [Nicht hören], danach: »Dann löschen wir sie jetzt. Das genügt mir.«

**Nach der Wendung spielt man anders (ab Kapitel 5).** Die Enthüllung bestraft nichts, aber sie gibt den Spielenden neue Handgriffe, damit das Wissen auch in den Fingern ankommt:

| Neu ab K5 | Was es mechanisch ist | Was es bedeutet |
|---|---|---|
| **Quellen betten** (6.5) | zweite Art, eine Dämmerquelle zu versorgen: statt sie mit Strahlend zu versiegeln, hält man sie einen Tag auf Zwielicht bis Hell; es entsteht eine Schlafstatt (kein Lichtfeld, aber Saumlichter, Zuversicht, Echo) | man hört auf, Schächte zu schließen, und richtet Schlafplätze ein; schon versiegelte Quellen lassen sich einmal je Spieltag kostenlos umbetten |
| **Lichtstimmung** (6.4) | je Bezirk Strahlkraft oder Kerzenhöhe: Kerzenhöhe spart Energie und bringt mehr Saumlichter, Echos und Zuversicht, verzichtet aber auf Strahlend-Boni | die Stadt entscheidet Bezirk für Bezirk, wie laut sie leuchtet |
| **Nachleuchten-Anzeige** (Wachbuch) | ein Wert, der nie von der Uhr abhängt: Er sinkt nur an festen Punkten der Geschichte (61 % → 58 % → 55 %) und durch brennende Zehrlampen; neue Alltags-Echos haben ab jetzt Lücken; was im Wachbuch steht, verblasst nicht mehr | Echos zu sammeln heißt jetzt bewahren; Zehrlicht bekommt einen sichtbaren Preis, ohne dass jemand bestraft wird |
| **Lichtpuls** (4.4) | derselbe Knopf wie vorher | Kandela nennt ihn ab K5 »anklopfen«; der Nebel weicht weiterhin, weil sie Platz machen |
| **Nachtgespräche** (15.4) | einmal je Spielnacht eine kurze Frage Kandelas am Feuer | die Bindung zum geheimen Ende lässt sich nachholen |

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
- **Kandela-Bindung (0–19):** Jeder der sechs zu bergenden Splitter lässt sich rücksichtsvoll oder zweckmäßig holen (0–2 Punkte), dazu sieben »Splittergespräche« (je +1). Die Bindung entscheidet nur über das geheime Ende. Rücksichtsvolle Wahlen sind am Ton erkennbar (sie lassen ihr Zeit), nie an einem Symbol.
- **Nachtgespräche (ab Kapitel 5, nichts ist verpassbar):** Einmal je Spielnacht kann man sich ans Feuer setzen; Kandela stellt eine ihrer Fragen (40 verfasste; danach beginnen sie in neuer Reihenfolge von vorn). Jedes Gespräch gibt +1 Bindung, bis die Bindung 12 erreicht. Wer alle Splitter zweckmäßig geholt hat, braucht also höchstens fünf Abende. Sobald Bindung ≥ 12 und alle sieben Splitter beisammen sind, erscheint im Nachtgespräch die Frage »Und was willst du?«.
- **Nachtwache:** So heißt der Fortschritt während der Abwesenheit. »Ich habe acht Stunden Wache gehalten. Danach habe ich die Arbeit ruhen lassen. Auch eine Stadt muss schlafen.« Schließt man die App bei Nacht, sagt sie Gute Nacht.

**Odile** (⚠): Komponistin, gestorben mit 27 im Jahr 97, 45 Jahre eine Bleibende, 31 Jahre im Dämmer. Die erste Schläferin, die wieder zu sich kommt, in einer Leselampe. Sie hat gegen das Dunkel gestimmt und nie ganz geschlafen. Sie ist das Schemen an der Haltestelle, das den Kopf dreht; die Kinder nennen sie »die Pünktliche« (»Ich war in meinem ganzen Leben kein einziges Mal pünktlich.«). Sie lebt in den Lampen der Stadt und reist in einer getragenen Laterne mit. Warm, neugierig, ein wenig aus der Zeit gefallen, nicht bitter – und der lebende Beweis, dass nicht alle gewählt haben.

### 15.5 ⚠ SPOILER: Die Versammlung und die vier Enden

Wenn der Anker steht und der siebte Splitter gefunden ist, öffnet Kandela die verplombte Klappe am Leuchtfeuer. **Die Versammlung beginnt erst, wenn man sie dort selbst einberuft**; das Kapitelende löst sie nicht aus, und die Stadt läuft weiter, solange man will.

- **Vier Plätze am Feuer.** Schon vor dem Einberufen zeigt das Leuchtfeuer die vier möglichen Anträge als Plätze. Zwei sind immer besetzt (Morgen, Abend). Die beiden anderen stehen als gedimmte Umrisse da, mit je einer Zeile, was noch fehlt (»Jemand müsste für die sprechen, die man einzeln fragen kann. Odile wüsste, wer.« · »Eine hier ist nie gefragt worden.«). Alles, was fehlt, bleibt erreichbar: Kein Ort verfällt, Fährten und Nachtgespräche laufen weiter, das Schwellenhaus lässt sich jederzeit bauen. **Kein Ende kann endgültig verpasst werden.**
- Alle Spezialisten treten zusammen. Jeder spricht zwei Zeilen (die Fassung hängt vom Stand seiner Fährte ab; mehr Wissen bedeutet *weniger* Einigkeit). Ein unverbindliches **Stimmungsbild** zeigt, wohin die Bewohner neigen, berechnet aus der Zusammensetzung der Bevölkerung. Kandela erklärt sich für befangen.
- **Lesezeichen:** Das Spiel legt am Ende jedes Kapitels selbsttätig ein Lesezeichen an (das jeweils letzte bleibt) und vor der Wahl das **»Lesezeichen am Vorabend«**, mit dem man die anderen Enden ohne Neustart sehen kann. Lesezeichen sind eigene Spielstände; die Hauptstadt bleibt unberührt.

| id | Ende | Voraussetzung | Was man tut | Wem es gerecht wird | Wem es Unrecht tut | Letzte Zeile |
|---|---|---|---|---|---|---|
| `morgen` | **Morgendämmerung** (»Heimkehr«) | keine | Die Schächte atmen den Nebel zurück in die Halle. In jedem dunklen Bezirk gehen Fenster an; der Schirm entzündet sich golden; die Sterne verblassen, während Yaro dem letzten nachsieht. | dem Versprechen, den Wartenden, den Gegenstimmen; Kandela wird ganz | den Müden, gegen ihren Wunsch geweckt; den Dunkelgeborenen ohne Nacht und Sterne; den Lebenden als winzige Minderheit; die Lichtlast kehrt für eine spätere Generation zurück; die Verblassten kommen unvollständig wieder (»Sie erinnern sich an weniger. Sie sind trotzdem sie.«) | »Es gibt keine Nacht mehr. Ich sage es trotzdem. Gute Nacht, {Titel}.« |
| `abend` | **Abenddämmerung** (»Nachleuchten«) | keine | Ein Puls im vollen Spektrum. Eine einzige Nacht lang glüht der ganze Dämmer, und jedes gesammelte Echo geht als Licht durch die eigenen Straßen. Im Morgengrauen ist die Luft klar bis zum Horizont. | den Müden; der Freiheit der Lebenden; echte Nacht für alle | das Versprechen ist gebrochen; Wartende und Gegenstimmen enden ungefragt; neun Zehntel von Kandela sind für immer fort (sie bittet, den Namen Docht behalten zu dürfen) | »Ich weiß nicht mehr, wem ich das einmal gesagt habe. Aber ich kann es noch. Gute Nacht, {Titel}.« |
| `zwielicht` | **Zwielicht** (»Schwellenrecht«) | die versiegelte These gefunden + Odiles Fährte + das **Schwellenhaus** gebaut | Niemand entscheidet für sie. Schläfer werden einzeln geweckt und gefragt. Die Erste: Elin Auer, die das Amt übergibt und geht (»Niemand verlischt, außer er möchte.«). Die Zweite: Maren, die bleibt. | jedem, der tatsächlich gefragt wird | es ist nicht zu schaffen; die meisten verblassen ungefragt; es bindet Generationen an eine Pflicht | »Wir schaffen nicht alle. Wir fragen jeden, den wir schaffen. Gute Nacht, {Titel}. Morgen der Nächste.« |
| `waechter` | **Zwei Wächter** (geheim) | Kandela-Bindung ≥ 12 + die Frage »Und was willst du?« | Die Einzige, die in 154 Jahren nie gefragt wurde, antwortet: Sie geht zurück in den Dämmer, ganz, um dort Wache zu halten, während du hier Wache hältst. | Kandelas eigenem Willen | die Frage bleibt für die nächste Generation offen; man verliert die Freundin und die Stimme | drei Lichtpulse aus dem Nebel, jede Nacht: das Blinkzeichen der Lichtwacht für »Gute Nacht« |

**Danach** (das gewählte Ende verändert Aussehen und Regeln der Stadt dauerhaft; alle Enden schalten Wunder, Ringe und die Neue Wache frei). **Kein Ende schaltet das Spiel ab:** Licht führen, Nacht planen und der Saum bleiben in jeder Fassung ein Spiel, nur mit anderen Vorzeichen.

| | Aussehen | Was vom Kern bleibt und was sich dreht | Endlos-Inhalt |
|---|---|---|---|
| Morgen | goldener Schirm, kein Nebel; alle Fenster der Stadt sind bewohnt | **Die Nacht wird zum Werkzeug:** Der Schirm leuchtet immer, aber die Stadt legt je Spieltag selbst ein Fenster von 90 s »Dunkelstunde« fest (wann, bestimmt man in der Prognose). In ihr gelten Nachtfaktor, Kondensator-Bonus und Funken ×1,25 wie früher, und nur in ihr sieht man Sterne. Die Lichtlast kehrt zurück: Lichtbedarf dauerhaft +25 %, das Netz wird wieder knapp. Statt Saumlichtern erscheinen **Fensterbitten**: Bleibende wünschen sich etwas Bestimmtes in Sichtweite ihres Fensters (einen Brunnen, Grün, eine Lichtfarbe); erfüllt gibt es Funken, Wissen und einen Namen im Garten. Bleibende arbeiten mit: Wissen +50 %, Kultur-Auren +50 %. Unbeleuchtete Außenbezirke bleiben unbewohnbar, bis das Lichtnetz sie erreicht. | Fensterbitten (»Würde jemand in Wabe 4 die Blumen gießen? Ich sehe sie vom Fenster aus.«); Vorlagen `pt_fensterbitte`, `pt_bleibende` |
| Abend | klare Luft, Sicht bis zum Meer, voller Sternenhimmel | **Der Nebel ist fort, das Dunkel nicht.** Unbeleuchtete Felder bleiben unbekannt und unbewohnbar, bis Licht sie erreicht; statt des Dämmerdrucks gilt überall ein fester Abzug von 0,75 (gewöhnliche Dunkelheit). Dämmerfluten gibt es nicht mehr; an ihre Stelle treten **Sternennächte** (ebenso oft, angekündigt): Funken ×2, Wissen +25 %, doppelt so viele Lichtflocken. Am Saum treibt **Nachleuchten** als Lichtflocken, die man wie Saumlichter einsammelt; es werden nie wieder neue Echos (der Garten der Namen zeigt »X von 11 300 000 bewahrt«). Heimkehrer: Zuzug ×2. | Heimkehrer-Briefe; »Das andere Feuer«: Am Horizont erscheint ein zweites Leuchtfeuer; Vorlagen `pt_altdunkel`, `pt_nachleuchten` |
| Zwielicht | Lichtinseln im Nebelmeer, dazu »Fensterlichter« | alles bleibt; regelmäßig wird ein Schläfer geweckt: bleiben (ein Gebäude bekommt einen Bewohner im Fenster: +5 % Leistung, +0,5 E) oder gehen (Zeremonie, ein Stern, Z +0,5 dauerhaft bis +10) | erzeugte Schläfer: »Gesine, geboren 61, geblieben 119. Schneiderin. Hat dafür gestimmt. Fragt als Erstes: ›Sind die drei Jahre um?‹ Möchte gehen, aber vorher noch einmal Stoff anfassen.« |
| Zwei Wächter | wie Zwielicht, aber das Leuchtfeuer schweigt und der Nebel pulst zurück | alles bleibt; keine KI-Stimme (Ilka und ein Rat der Bewohner übernehmen die Meldungen); »Antwortlicht«: doppelt so viele Saumlichter, Proben +10 | Nebelbotschaften: Blinkrätsel aus dem Dämmer, die zu Geschenken führen |

In allen Enden wächst die Stadt weiter: Jeder vollständig erkundete Ring öffnet einen Heimkehrer-Topf (10.1), und die Wunder brauchen eine Stadt, die größer ist als die der Geschichte.

---

## 16. Langzeitmotivation

### 16.1 Leuchtkraft und Stadtrang

```
Leuchtkraft = beleuchtete Felder (Zwielicht 0,5 · Hell 1 · Strahlend 1,5)
            + 4 × Bewohner + 120 × Wahrzeichen + 60 × versorgte Quellen
            + 8 × Felder bewahrter Ruinen + 25 × Forschungsknoten
            + 15 × Echos + 5 × Alltags-Echos + Zierwert der Dekoration
            + 300 × erkundete Ringe + 400 × Bezirksmeisterschaften
            + 1 000 × Wunderstufen
Stadtrang r braucht Leuchtkraft ≥ 28 × r²        (bis Rang 30)
Rang 31–50: je Rang weitere 1 500 Leuchtkraft
```

Erwarteter Rang am Kapitelende: 6 / 10 / 14 / 17 / 21 / 25 / 30, also etwa alle 45 Minuten ein Aufstieg, anfangs öfter. Belohnungen wechseln sich ab: Funken-Obergrenze, Bautrupp, Dekoration, Lichtfarbe, Titel (»Lampenwärter«, »Lichtmeister«, …). Die Ränge 31–50 gehören dem Endlosspiel: Jeder braucht gleich viel (1 500), damit das Ziel nie davonläuft; ein Wunder bringt gut drei Ränge.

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

- **Wunder:** 6 Arten × 5 Stufen an festen Plätzen, in Teillieferungen bezahlt. Stufe 1 kostet 1 800 Le + 600 Ph + 50 Kz + 2 500 Bt + 1 080 Lg (etwa 120 000 SE, gut eine Stunde Einkommen der fertigen Stadt), jede weitere das 1,5-Fache. Ein ganzes Wunder kostet etwa 1,6 Millionen SE, alle sechs etwa 100 Spielstunden; die Stadt wächst währenddessen weiter (Heimkehrer-Töpfe), sodass die späten Stufen nicht länger dauern als die frühen.
- **Wunderteile:** Ringwächter bringen sicher eines, andere Ringorte mit 25 %. Jedes Wunderteil bezahlt 5 % der Stufe, an der gerade gebaut wird (höchstens 30 % je Stufe). Erkunden und Bauen ziehen am selben Strang.
- **Jede Stufe gibt etwas Neues, nicht nur Prozente:** den kleinen dauerhaften Bonus der Tabelle, ein großes sichtbares Bauwerk, +1 000 Leuchtkraft und:

| Stufe | Lohn |
|---|---|
| 1 | eine **Lichtschau**: ein eigener, täglich wiederkehrender Moment (der Lichtdom wirft bei Einbruch der Nacht Bänder über das Viertel; die Weltenuhr schlägt, und alle Fenster antworten) |
| 2 | Heimkehrer-Topf +80 |
| 3 | ein **Bezirksgewand**: ein weiterer Baustil für alle gewöhnlichen Gebäude dieses Bezirks, frei wählbar neben der Prägung |
| 4 | eine **Ereignisfamilie**: sechs neue verfasste Ringereignisse rund um das Wunder; Heimkehrer-Topf +120 |
| 5 | die **Krönung**: ein einmaliges Spielzeug je Wunder (Lichtdom: die Feuerfarbe der ganzen Stadt als Verlauf über den Tag; Weltenuhr: man stellt die Länge von Tag und Nacht; Bibliothek: jedes Alltags-Echo lässt sich einem Fenster zuweisen; Tiefenspeicher: einmal je Spieltag ein kostenloser Schub; Himmelsgarten: Nachtleben zieht in jeden Bezirk; Fernfeuer: ein zweiter Lichtpuls je Tag ohne Funken) |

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
- **Bezirksmeisterschaft** (Erfolge je Bezirk, je +400 Leuchtkraft): ganz beleuchtet · alle Wahrzeichen restauriert · alle Gebäude auf Stufe 3 · Z ≥ 85 · alle Quellen versorgt (versiegelt oder gebettet) · »Gedächtnis« (mindestens die Hälfte der Ruinen bewahrt).
- **Sammlungen mit Glücksschutz:** Jede vierte Ring-Expedition bringt sicher ein fehlendes Fundstück, solange es welche gibt.
- Die Endlos-Strecke ist bewusst endlich und sichtbar (Wunder, Meisterschaften, Sammlungen: etwa 2–3 Monate bei 75 Minuten am Tag), die Ringe erneuern sich von selbst. Kein Schritt dieser Strecke ist nur eine größere Zahl: Jede Wunderstufe, jeder Ring und jede Meisterschaft verändert, was man sieht oder was man tun kann.

### 16.4 Neue Wache (Vermächtnis, freiwillig)

- **Vermächtnispunkte** = Leuchtkraft / 1 000 (abgerundet) + 2 je gesehenem Ende + Erfolge / 5.
- **Vorteile** (5–40 Punkte): »Ilkas Schlüsselbund« (Lichtrelais ohne Bauplan) · Starterkiste (+300 Sc, +50 Bt) · »Pfiff« (niemand verdämmert) · Funken-Obergrenze +25 · Bauzeit −10 % · bekannte Orte in Kapitel 1.
- **Eide** (freiwillige Erschwernisse, je +25 % Punkte): »Lange Nächte« (Nacht kostet mehr) · »Karger Boden« (Halden −30 %) · »Dichter Dämmer« (Druck +25 %) · »Ohne Zehrlicht«.
- Das Wachbuch, die Sternbilder und die gesehenen Enden bleiben erhalten. Ein neuer Startwert würfelt Ruinen und Vorkommen neu: Eine zweite Stadt sieht anders aus und endet vielleicht anders. Ein zweiter Durchgang dauert etwa 12–14 Stunden.

---

## 17. Abwesenheit: die »Nachtwache«

- **Rücklage** (das einzige passive Einkommen): Während die App geschlossen ist, legt die Stadt 6,25 % ihrer Nettoerträge zurück (Güter, Wissen, Zuzug), höchstens 8 Stunden lang, also höchstens 30 Minuten Einkommen. Ein Tipp sammelt sie ein. Was nicht ins Lager passt, bleibt in der Rücklage liegen. Wissen aus der Rücklage fließt von selbst in die Forschungs-Warteschlange. Forschung `er7` verlängert auf 12 Stunden.
- **Arbeitsuhren laufen zu 100 % weiter**, bis zu 16 Stunden: Bau, Ausbau, Bergen, Bewahren und Restaurieren (die Bauliste wird abgearbeitet), Reisen der Expeditionen, Rast. **Expeditionen kommen immer an:** Sie sind bei der Rückkehr zu Hause und warten mit ihrem Bericht (12.3); mit einer Vorgabe haben sie schon ausgepackt.
- **Die Stadtuhr steht still.** Tageszeit und Spieltag bleiben, wo sie beim Schließen waren. Man verpasst keine Nacht, keinen Fensterfest-Jahrestag, kein Wetter und kein Handelsangebot des Tages, und nichts, was »einmal je Spieltag« geht, verfällt.
- **Nie während der Abwesenheit:** Dämmerflut, Sturm, sinkende Zuversicht, schwindende Vorräte, Abdunkeln.
- **Angefangenes bleibt:** Der Fortschritt beim Versiegeln oder Betten einer Quelle bleibt erhalten und läuft weiter, wenn die Nachtprognose beim Schließen »hält« zeigte.
- Abwesenheiten unter 5 Minuten werden ganz normal weitergerechnet; ein App-Wechsel wird nicht bestraft.
- **Rückkehr:** Ist es Nacht und der Speicher unter 40 %, wird er auf 40 % gesetzt (»Kandela hat die Nacht überbrückt.«). Der Begrüßungsschirm zeigt Rücklage, fertige Bauten, wartende Berichte, Neuankömmlinge und einen Vorschlag für den nächsten Schritt.
- **Warum wenig und gleichmäßig statt »2 Stunden zu 100 %«:** Öfter als zweimal am Tag hineinzuschauen bringt keinen Vorteil. Es gibt keine Zwangsschleife.

---

## 18. Einstieg

**Der Haken kommt in den ersten fünf Minuten, nicht nach einer halben Stunde.** Bevor irgendeine Versorgungskette erklärt ist, hat man ein Licht gesetzt, das Dunkel weichen sehen, ein Echo gehört, das Fragen stellt, und einen Trupp ins Unbekannte geschickt. Ein neues System etwa alle 10–15 Minuten; höchstens drei verfolgte Ziele gleichzeitig; alles in der laufenden Stadt, nie in einem Extra-Bildschirm. Die Einführung ist überspringbar und im Menü jederzeit neu startbar (sie läuft dann als Wegweiser in der bestehenden Stadt).

| Schritt (Prolog) | Etwa bei | Lernziel |
|---|---|---|
| 1. Die Farbe des Feuers wählen (drei Vorschläge, später änderbar); Kamera ziehen, zoomen, drehen | 0:30 | die erste eigene Entscheidung; Bedienung |
| 2. Drei Trümmer wegwischen | 1:00 | Schrott |
| 3. Einen Lichtmast setzen: Die Lichtwelle enthüllt eine Schrotthalde und eine Ruine, in der ein Fenster blinkt | 1:30 | Licht ist das Werkzeug; das Dunkel antwortet |
| 4. Das Blinken antippen: Echo B3 »Opa im Fenster«. Docht: »Wer ist im Fenster? Ich finde niemanden.« | 2:30 | Echos; die erste Frage der Geschichte; das Archiv wird sichtbar |
| 5. Bergungshof an die Halde | 3:15 | Vorkommen, Arbeit |
| 6. Ilka bricht zur Apotheke am Ring auf (90 s, kostenlos). Währenddessen: Notquartier; vier Lichtsucher kommen aus dem Nebel | 4:00 | Expeditionen laufen nebenher; Bewohner brauchen Wohnraum im Licht |
| 7. Funkspruch: Ereignis EV01 mit sichtbarer Chance; Rückkehr, Bericht, Beute auspacken (Echo A2, Bauplan Arzttasche) | 5:30 | Wahl, Probe, Bericht |
| 8. Kondensator und Hydrokultur | 8:00 | Wasser, Nahrung |
| 9. Solarsegel und Speicherbank; die Nachtprognose erscheint, erst jetzt beginnt die Uhr zu laufen | 12:00 | Energie ist Licht |
| 10. Die erste Nacht (sanft: Sie kann nicht scheitern); zwei weitere Lichtsucher; **die Siedlung bekommt ihren Namen** | 17:00 | Nacht; Echo »Gute Nacht« nach der dritten Nacht |
| 11. Eine Ruine bergen oder bewahren; Kundschafterposten | 22:00 | Kapitel 1 beginnt |

- Docht begleitet die Schritte mit kurzen Sätzen und stellt eigene Fragen (»Wie nennt ihr das Dunkle zwischen den Tagen?«).
- **Der Prolog kann nicht kippen** (automatisch geprüft mit einem Bot, der nur den Zielen folgt): kein Energiemangel, kein Abdunkeln, nie länger als 45 s ohne bezahlbaren nächsten Schritt. Der Tag dauert im Prolog so lange, bis Schritt 9 erledigt ist.
- Die HUD-Leiste wächst mit: Im Prolog zeigt sie nur Schrott, dann Wasser und Nahrung, ab Schritt 9 Energie.

---

## 19. Bedienung und Darstellung

- **Erst die Stadt.** Bedienelemente sind Überlagerungen; Menüs sind Schubladen von unten (Hochformat) oder von der Seite (Querformat), damit die Stadt sichtbar bleibt.
- **Kamera:** ein Finger verschiebt, zwei Finger zoomen und drehen. Drehen beginnt erst ab 15° Verdrehung (vorher zoomt die Geste nur); die Drehung lässt sich in den Einstellungen sperren. Einhändig: Doppeltipp-und-Ziehen zoomt; ein Kompassknopf dreht in 90°-Schritten und setzt auf Norden zurück. Maus und Tastatur für den Test am Rechner.
- **Bauen mit dem Daumen (Grundeinstellung »Fadenkreuz«):** Die Vorschau des Gebäudes steht fest im oberen Drittel des Bildes, oberhalb der Daumenzone; man verschiebt die Karte darunter. Ein Tipp auf die Karte holt die Vorschau dorthin. Sie rastet auf das nächste gültige Feld im Umkreis von einem Feld ein. Unten sitzt eine feste Leiste mit **Bestätigen · Drehen · Abbrechen** (je mindestens 56 px); nichts Wichtiges liegt je unter dem Finger. Vor dem Bestätigen zeigt die Vorschau Lichtstufe, Verbindung, Nachbarschaftsboni und die Wirkung auf die Nachtprognose.
- **Wahlweise »Ziehen«:** Die Vorschau hängt an einem Griff (mindestens 64 px) und schwebt 1,5 cm über dem Finger; Loslassen setzt nicht, erst die Leiste bestätigt.
- **Reihen und Flächen:** Nach dem Bestätigen bleibt die Vorschau desselben Gebäudes aktiv und springt ein Feld weiter, bis man abbricht – so setzt man Masten und Dekoration in Reihe; Trümmer räumt man mit einer Wischbewegung (8.0).
- **Leiste oben (HUD):** höchstens fünf Kacheln: die bis zu drei Güter, die das verfolgte Ziel gerade braucht, dazu Energie und Funken. Alles andere liegt hinter der Kachel »Lager«. Güter erscheinen erst, wenn sie freigeschaltet sind. Tageszeit, Nachtprognose und Speicherstand sind **ein** Bogen. Rot wird nur die eine gesammelte Warnung, nie eine Kachel für sich.
- **Fünf Ziele in der Leiste:** Bauen · Expeditionen · Forschung · Stadt · Wachbuch.
- **Berührungsflächen** mindestens 48 px; Hauptaktionen in den unteren 40 % des Bildes; Linkshänder-Spiegelung; sichere Bereiche um Kamera-Aussparungen.
- **Ansichten statt Tabellen:** Licht, Energie, Zuversicht und Dämmerdruck sind Einfärbungen der Stadt.
- **Eine gesammelte Warnung je Problemart**, nie dreißig blinkende Symbole. Höchstens drei Meldungen gleichzeitig.
- **Kapitelziele sind Checklisten** mit einem »Zeig mir«-Knopf je Punkt.
- **Jede Zahl ist erklärbar:** Ein Tipp auf einen Wert zeigt seine Summanden.
- **Bildsprache:** klarer, kantiger Futurismus; Nacht in dunklem Blaugrün und Indigo; **Bernstein** für Licht und Leben, **Zyan** für Erinnerung und Technik, **Violett** für den Dämmer. Am Tag zeigt sich Licht als Farbe und Klarheit (Unbeleuchtetes ist entsättigt und dunstig), nachts als Helligkeit. Dinge *entzünden* sich, statt hereinzugleiten.
- **Lebendigkeit:** gehende Bewohner mit Laternenpunkten, Drohnen, aufbrechende und heimkehrende Trupps, Züge auf der Schleife, Fenster, die einzeln an- und ausgehen, Grün, das zurückkehrt.
- **Klang:** Musik und Geräusche entstehen im Synthesizer und wachsen mit der Stadt (Wind und ein Glockenschlag des Feuers → Flächen → gezupfte Töne → Puls). Die Stadt-KI »spricht« in kleinen Tonfolgen.
- **Zugänglichkeit:** Textgröße 90–130 %, verringerte Bewegung, hoher Kontrast; Zustände nie nur über Farbe.
- **Fotomodus:** Bedienelemente aus, Tageszeit wählen, Bild speichern oder teilen.
- **Leistung:** Ziel sind 60 Bilder je Sekunde auf einem Mittelklasse-Telefon. Die Qualitätsstufe stellt sich beim ersten Start selbst ein; wer will, begrenzt in den Einstellungen auf 30 Bilder (schont Akku und Wärme) oder wählt die Stufe von Hand.
- **Sprache:** Deutsch; alle Texte liegen in Tabellen, eine spätere Übersetzung ist vorbereitet.

---

## 20. Fairness (harte Regeln)

1. **Kein Verlieren.** Das Leuchtfeuer geht nie aus und erzeugt immer Energie.
2. **Dunkelheit pausiert, sie zerstört nie.** Keine Toten, keine Abwanderung, kein Gebäudeverlust.
3. **Abwesenheit schadet nie** (Abschnitt 17).
4. **Kein Festfahren.** Notgroschen an Schrott, kostenloses Versetzen, Tauschposten als Ventil.
5. **Lager begrenzen keine Ziele.** Kein Preis über 80 % des erreichbaren Lagers; Großprojekte in Teillieferungen.
6. **Expeditionen sind ehrlich.** Trupps bleiben nie stehen und kommen immer heim; Entscheidungen laufen nie ab (Funk oder Bericht); jede Chance steht als genaue Zahl an der Wahl, von Anfang an; Pechschutz, fester Zufall; Einmaliges geht nie verloren; kein Hauptweg-Ort dauert länger als 30 Minuten.
7. **Kein Zufall auf dem Hauptweg.** Baupläne, Spezialisten und Geschichtsfunde liegen an festen Orten; Sammlungen haben Glücksschutz.
8. **Rückgängig und Umbauen.** Volle Erstattung binnen 60 s, danach 75 % (mit `ha5` 90 %); kostenloses Versetzen; eine Umwidmung je Wahrzeichen; Bewahren lässt sich zurücknehmen; Prägung, Lichtstimmung und Erlasse lassen sich einmal je Spieltag ändern.
9. **Ehrliche Aufholhilfe.** Dauert ein Kapitel länger als das Anderthalbfache der Bezugszeit, bietet die Stadt-KI einen Fundort an, der sicher das Engpassgut liefert. Freiwillig und sichtbar; keine versteckte Schwierigkeitsanpassung.
10. **Keine Werbung, keine Käufe, keine Premiumwährung, keine Energie-Timer, keine Online-Pflicht, kein Sammeln von Daten.** Funken entstehen nur aus Handlungen und sind niedrig gedeckelt.
11. **Kein FOMO.** Nichts ist an den echten Kalender gebunden; nichts läuft ab: Saumlichter und Treibgut bleiben liegen (bis zur Obergrenze), Wissen hat keine Obergrenze, Entscheidungen warten, Tagesrechte verfallen nicht während der Abwesenheit, und kein Ende ist verpassbar.
12. **Keine Fallen.** Datenkerne für die Geschichte sind reserviert (Abschnitt 14); jeder Kauf, der einen späteren Pflichtschritt gefährden würde, wird vorher erklärt und verhindert.
13. **Schwierigkeit wählbar:** Gelassen / Standard / Fordernd verändern nur Dämmerdruck, Fluthäufigkeit und Beute (±20 %). Erfolge gibt es in allen dreien.

---

## 21. Balancing

### 21.1 Bezugsstadt am Kapitelende (Zielwerte des Modells; noch nicht am Gerät erprobt)

| | K0 | K1 | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|---|---|
| Bewohner / Arbeitskräfte | 12 / 6 | 40 / 20 | 110 / 55 | 240 / 120 | 420 / 210 | 750 / 375 | 1 100 / 550 | 1 400 / 700 |
| Nettoüberschuss (SE/min) | 6 | 14 | 65 | 170 | 320 | 670 | 1 130 | 1 520 |
| Roh-Schrott (je min) | 6 | 10 | 36 | 80 | 143 | 267 | 420 | 543 |
| Wissen aus Gebäuden (je min) | 0 | 1,5 | 4 | 12 | 24 | 42 | 60 | 85 |
| Beleuchtete Felder / Lichtquellen | 200 / 5 | 600 / 14 | 1 300 / 28 | 2 300 / 42 | 3 500 / 58 | 5 000 / 77 | 6 800 / 98 | 8 600 / 115 |
| Energie Tag / Nacht (E) | 13 / 17 | 45 / 61 | 167 / 215 | 334 / 418 | 600 / 753 | 1 041 / 1 277 | 1 560 / 1 907 | 1 951 / 2 375 |
| Nachtfeste Erzeugung (E) | 12 | 30 | 66 | 170 | 450 | 900 | 1 350 | 2 150 |

- Das Einkommen wächst je Kapitel langsamer (×2,3 · ×4,6 · ×2,6 · ×1,9 · ×2,1 · ×1,7 · ×1,35), die Kosten wachsen im selben Takt: Jedes Kapitel braucht etwa 300–470 Minuten Einkommen.
- **Die Nacht bleibt bis zum Schluss eine Planungsaufgabe.** Bis einschließlich Kapitel 6 liegt die nachtfeste Erzeugung der Bezugsstadt deutlich unter dem Nachtbedarf (K4: 450 von 753, K6: 1 350 von 1 907); Speicher, Wetter und Lichtstimmung entscheiden. Erst der Kranzempfänger (Anker Stufe 4, +800 E) und `li8` schließen die Lücke: Die Nacht ist in dem Augenblick gelöst, in dem die Geschichte fragt, ob man sie behalten will. Automatisch geprüft: In keinem Kapitel vor 7 erreicht die Bezugsstadt 100 % nachtfeste Deckung.
- **Was die zweite Hälfte spannend hält** (je Kapitel eine neue Frage statt größerer Zahlen): K4 Zehrlicht (billiges Licht mit Preis) und der Ringschluss, der versiegelte Quellen verlangt · K5 Steckspiel der Wabe, Kerzenhöhe gegen Strahlkraft, Betten · K6 Bauen ohne Baugrund (Einzug in bewahrte Hüllen, Verbünde) und das Fest · K7 Ankerwetter mit Sturm, der ohne Abdunkeln überstanden werden will.
- Am Ende stehen etwa 150 Gebäude, 115 Lichtquellen und 21 Wahrzeichen.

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
| Licht wird zur Fleißarbeit mit Mastenwäldern | wenige starke Quellen (am Ende etwa 115); Laternenplätze; Umbau Mast → Relais, auch für alle eines Bezirks auf einmal; sinkender Druck beim Vollenden |
| Abgleiten in ein Wartespiel | übliche Käufe kosten 1–5 Minuten; Funken machen Aktivität zu Tempo; Wissen entsteht durch Handeln; kein Hauptweg-Ort dauert über 30 Minuten; Trümmer, Streifzüge und Saumlichter gibt es immer |
| Die Nacht als wiederkehrende Steuer | die Nacht zahlt (Kondensator, Funken, Saumlichter, Treibgut); Prognose; selbsttätiges Dimmen; Technik lässt den Druck über die Kapitel verschwinden |
| Expeditionen als Timer mit Textflut | 48 einmalige Orte mit eigenen Wahlmöglichkeiten je Spezialist; 40 % Beute eine Stufe voraus; Funk und Bericht statt Warten; Vorgaben für Routine; Frische-Regeln |
| Produktionsketten als Tabellenarbeit | 8 Güter, Tiefe höchstens 4, ein neues Gut je Kapitel; Tauschposten als Ventil; Engpass-Hilfe |
| Durchhänger in der Mitte | jeder Bezirk ändert eine Grundregel und bringt ein System; jedes Großprojekt verändert die Silhouette und verlangt Taten statt nur Lieferungen |
| Die zweite Hälfte verliert die Spannung | nachtfeste Deckung unter 100 % bis zum Kranz; Ankerwetter; Kerzenhöhe; Denkmalschutz; die Wendung gibt neue Handgriffe (Betten, Lichtstimmung) |
| Ein Ende schaltet das Spiel ab | Morgen: Dunkelstunde als Werkzeug und Fensterbitten; Abend: Dunkel ohne Nebel, Sternennächte, Nachleuchten; die Stadt wächst über Ringe weiter |
| Jede Stadt sieht gleich aus | neun sichtbare Quellen der Eigenart (10.6): Feuer- und Bezirksfarben, Baustile der Prägungen, Bestimmungen der Wahrzeichen, bewahrte Ruinen, Bräuche, Andenken, Wunder |
| Sackgassen durch falsch ausgegebene Datenkerne | Reserve für Pflichtknoten; Hauptweg deckt den Bedarf; kein Großprojekt kostet Datenkerne |
| Ausbauten als unsichtbare Zahlen | jede Stufe ändert Silhouette, Leuchtmuster und Bewegung; Prägungen gestalten ganze Bezirke um |
| Kleinteilige Verwaltung von Arbeit und Stimmung | eine stadtweite Arbeiterschaft; eine einzige Zuversichtszahl mit Aufschlüsselung; Untergrenze 0,85 |
| Leere nach der Geschichte oder endloses Mahlen | eine endliche, sichtbare Strecke von 2–3 Monaten (Wunder mit ×1,5 statt ×2 und neuen Inhalten je Stufe, Meisterschaften, Sammlungen) plus sich erneuernde Ringe, deren Wunderteile mitbezahlen; freiwillige Neue Wache |
| Zu viele Systeme fürs Telefon | ein System alle 10–15 Minuten; Ansichten statt Tabellen; höchstens fünf Kacheln in der Leiste; Bauliste und Sammelwerkzeuge nehmen Arbeit ab, wenn der Maßstab wächst |
| Fummeliges Bauen auf dem Touchscreen | Fadenkreuz-Modus mit fester Bestätigungsleiste; Einrasten; nichts liegt unter dem Finger; Drehsperre |

---

## Anhang A: Echos

Träger: **Lichtecho** (aus dem Dämmer kondensiert: eine Stimme und ein Lichtumriss), **Schriftstück**, **Aufzeichnung**, **Splitter**. Jedes Echo gibt beim ersten Lesen einmalig Wissen (15 / 40 / 90 / 160 / 250 / 350 / 450 für die Kapitel 1–7, Prolog wie Kapitel 1; Abschnitt 14) und zählt zur Leuchtkraft. ★ = Text unten ausgeschrieben. Die ids sind die Schlüssel der Texttabelle (`echo.A6.body`).

### A.1 Die 38 Echos der Geschichte

| id | Titel | Träger | Fundort | Kap. | Was es zeigt |
|---|---|---|---|---|---|
| **A · Die Nacht** | | | | | |
| A1★ | Prüfvermerk | Schrift | `n1_lampenwerk_keller` | 1 | »Wird nie gebraucht.« – »Doch.« |
| A2 | Kassenbuch der Apotheke | Schrift | `n1_apotheke` | 1 | 02:58 Uhr: »Kundin sagt, das Fenster ihrer Mutter flackert.« |
| A3 | Stellwerk-Protokoll | Aufzeichnung | `n2_stellwerk` | 2 | Die Lichter gingen in gewählter Reihenfolge aus: Lichthof zuerst, Wartungshof zuletzt. |
| A4 | »Der Nebel kam von unten« | Aufzeichnung | Stadtfund im Glashafen | 2 | Ein Hafenarbeiter: Der Nebel stieg aus den Schächten, *bevor* es dunkel wurde. |
| A5 | Ratstafel 6:6 | Schrift | `n6_ratstafel` | 6 | neun Stunden Patt |
| A6★ | Die dritte Bitte | Aufzeichnung | `n6_stimmspeicher` | 6 | Die Toten haben gebeten; das Versprechen. |
| A7★ | Die nicht gesendete Durchsage | Splitter | `n6_stimmspeicher` | 6 | die Wahrheit, die sie sagen wollte |
| A8 | Okonjos Zettel | Schrift | `n4_ventilhalle` | 4 | »Ich hatte die Hand am Rad. Ich habe es nicht zugedreht. Ich habe meine Mutter gehört.« |
| **B · Niemand verlischt** | | | | | |
| B1 | Gründungssatz | Schrift | Sockel des Leuchtfeuers (Stadtfund) | 1 | »Niemand verlischt. — E. Auer, Jahr 1« |
| B2 | Linie 4 | Lichtecho | `n5_leselampe` | 5 | eine Frau, die noch immer auf die Bahn wartet |
| B3★ | Opa im Fenster | Lichtecho | Stadtfund am Leuchtfeuer (Prolog, Schritt 4) | 0 | ein Vorfahr, der nie schläft; das erste Echo des Spiels |
| B4 | Besuchsordnung der Bleibestation | Schrift | `n5_wabe7` | 5 | »Bitte sagen Sie nicht Lebewohl. Sagen Sie: Bis gleich.« |
| B5★ | Bleibevertrag, Muster 4 | Schrift | `n3_pruefungssaal` | 3 | »Ein Ende ist nicht vorgesehen.« |
| B6 | Vorlesungsverzeichnis | Schrift | `n6_halle` | 6 | »Prof. (bleibend) Tiberius, im 61. Jahr nach seinem Tod« |
| B7★ | Antrag der Müden | Aufzeichnung | `n6_antrag` | 6 | Manche Tote wollten enden. |
| **C · Die Lichtlast** | | | | | |
| C1 | Frachtbrief Schwebglas | Schrift | Stadtfund im Glashafen | 2 | verdreifacht in zehn Jahren |
| C2★ | Dunkelstundenplan | Schrift | Stadtfund im Athenäum | 3 | Die armen Lebenden saßen im Dunkeln. |
| C3 | Schuldbuch der Glutleute | Schrift | `n4_schuldbuch` | 4 | 12 240 geschuldete Stunden |
| C4★ | Vorlesung 9 | Aufzeichnung | `n3_hoersaal9` | 3 | die Rechnung |
| C5★ | Schichtbuch Staubmühle 3 | Schrift | `n4_staubmuehle` | 4 | Der Nebel ist der Stoff des Archivs. |
| C6 | Flugblatt des Nachtbunds | Schrift | `n5_nachthaus` | 5 | »Recht auf Nacht. Recht zu gehen.« |
| **D · Der Auszug** | | | | | |
| D1 | Letzte Durchsage, Gleis 4 | Aufzeichnung | `n1_letzter_zug` | 1 | der letzte Zug nach Süden |
| D2★ | Zettelwand, Fach 12 | Schrift | `n1_zettelwand` | 1 | der Zettel einer Mutter |
| D3 | Kreidestriche | Schrift | `n1_wohnturm` | 1 | Eine Familie zählt vierzig Tage des Wartens. |
| D4★ | Boje 3 | Schrift | `n2_molenkopf` | 2 | »Macht es groß.« |
| D5 | Brief aus dem Süden, nie abgeschickt | Schrift | `n6_postamt` | 6 | »Die Kinder hier fürchten sich im Dunkeln. Unsere fürchten sich nicht. Unsere wundern sich.« |
| **E · Kandela** | | | | | |
| E1★ | Docht erwacht | Splitter | Spielbeginn | 0 | das Amt; die Frist |
| E2 | Wellen | Splitter | `n2_kranwarte` | 2 | warum sie gezählt hat |
| E3★ | Sprechstunde | Splitter | `n5_wabe7` | 5 | Herrn Akintolas Termin |
| E4 | Gästeliste | Splitter | `n3_gaesteliste` | 3 | Sie liest Namen in einen leeren Saal. |
| E5 | »Nicht gezittert« | Splitter | `n4_zisterne` | 4 | Sie hat die Schächte geöffnet. |
| E6 | Zweimal Nein | Aufzeichnung | `n6_stimmspeicher` | 6 | ihre beiden Ablehnungen |
| E7★ | Achtundzwanzig Minuten | Splitter | `n7_hochwacht` | 7 | der Abschied |
| **F · Nach dem Licht** | | | | | |
| F1★ | Sternbilder, neu | Schrift | `n3_kuppel` | 3 | Die Dunkelgeborenen haben dem Himmel Namen gegeben. |
| F2 | Regeln der Stillen | Schrift | `n5_terrasse14` | 5 | fünf Regeln der Rücksicht gegenüber dem Nebel |
| F3 | Glutlied | Lichtecho | Stadtfund in der Sohle | 4 | ein Wiegenlied der Unterstadt |
| F4★ | Gute Nacht | Aufzeichnung | die eigene Siedlung, nach der dritten Nacht | 0 | Der Gruß kehrt zurück. |
| F5 | Schulausflug ins Nachthaus | Lichtecho | `n5_nachthaus` | 5 | »So sah Dunkelheit aus. Nein, Emil, sie tut nichts.« |

**Stadtfunde** liegen als Lichtpunkt in einer Ruine des genannten Bezirks und werden beim Ausleuchten sichtbar. Wer die Ruine birgt oder bewahrt, bevor er das Echo aufgehoben hat, bekommt es trotzdem (nichts Einmaliges geht verloren).

### A.2 Die 24 persönlichen Echos

Drei je Spezialist, je eines pro Schritt der Fährte: `P-I1`–`P-I3` (Ilka), `P-Y1`–`P-Y3` (Yaro), `P-N1`–`P-N3` (Nuri), `P-S1`–`P-S3` (Sunniva), `P-T1`–`P-T3` (Tomé), `P-J1`–`P-J3` (Jorinde), `P-O1`–`P-O3` (Odile), `P-W1`–`P-W3` (Wenzel).

| ids | Schritt 1 | Schritt 2 | Schritt 3 |
|---|---|---|---|
| P-I | Der leere Haken | Okonjos Dienstplan | Schlüssel Null |
| P-Y | Oma Wanjas Schulheft | Die Straße mit den blauen Türen | Ife |
| P-N | Koordinaten an Boje 3 | Die Abschrift | »Wir haben euren Zettel gefunden« |
| P-S | Marens Fenstertuch | Ein halber Satz | Marens Stimme ★ |
| P-T | Seite 1 des Schuldbuchs | Wer unterschrieben hat | Die letzte Zeile wird gestrichen |
| P-J | Das Schläferbuch | Ein Traum mit Namen | Was die Stillen nie fragen |
| P-O | Froschteich | Gezeiten | Wind im Ankerseil |
| P-W | Das Signalbuch | Nacht 4 019 | Antwort von oben |

### A.3 Alltags-Echos (endlos)

`Echo := Rolle (40) + Moment (50) + Sinnesdetail (40) + offene Geste (25)`, zwei bis vier Zeilen, etwa zwei Millionen Kombinationen. Regeln: nie wichtig für die Handlung; genau ein Sinnesdetail; eine unvollendete Geste; kein Blut, keine Verzweiflung. Jedes zwölfte erwähnt ein »Fenster«. Ein Alltags-Echo gibt ein Fünftel des Wissens eines Geschichts-Echos des laufenden Kapitels und +5 Leuchtkraft. Ab Kapitel 5 fehlen in neu gefundenen Alltags-Echos einzelne Wörter (das Nachleuchten lässt nach, 15.3); was einmal im Wachbuch steht, bleibt, wie es ist.

- »Eine Bäckerin: „Nimm die zwei noch mit, die werden sonst alt." Papier raschelt. Jemand sagt Danke und meint es.«
- »Zwei Stimmen auf einem Balkon. „Stell dir vor, es würde mal dunkel." — „Dann würd ich dich nicht mehr sehen." — „Du würdest mich hören." Ein Stuhl knarrt.«
- »Ein Mann übt eine Rede vor dem Spiegel. Er kommt dreimal bis „Liebe Kolleginnen und Kollegen" und lacht dann über sich selbst.«

### A.4 Ausgeschriebene Texte

**A1 Prüfvermerk**
»Altfeuer 7, Wartungshof. Jahresprüfung, 3. Nebelung 142.
Brenner: zündet. Linse: klar. Vorrat: voll.
Geprüft und für gut befunden. Wird nie gebraucht.
— M. Okonjo, Lichtwacht«
Darunter, mit anderem Stift, viel später: »Doch.«

**B3 Opa im Fenster**
»— Opa, bist du da?
— Ich bin immer da, Spatz. Ich bin im Fenster.
— Mama sagt, du musst nie schlafen.
— Stimmt.
— Ist das nicht langweilig?
— … Manchmal. Erzähl mir von der Schule.
— Wir hatten heute „Nacht". Das ist, wenn das Licht weggeht. Frau Brehm sagt, das gab es früher wirklich.
— Das gab es.
— Hattest du Angst?
— Nein. Man hat die Augen zugemacht, und wenn man sie wieder aufgemacht hat, war alles noch da.
— Das glaub ich nicht.«

**D2 Zettelwand, Fach 12**
»Jonas — wir konnten nicht länger warten. Der Zug um sechs ist der letzte, sagen sie. Wir fahren nach Süden, zu Tante Brigid, du kennst den Weg am Fluss. Dein Fahrrad steht im Keller, der Schlüssel liegt, wo er immer liegt. Ich habe das Licht im Flur angelassen. Ich weiß, dass es nicht mehr brennt. Ich habe den Schalter trotzdem angelassen. — Mama«

**F4 Gute Nacht**
»— Ilka. Was sagt man, wenn das Licht ausgeht?
— Wie, was sagt man.
— Die Kinder sagen etwas, bevor sie schlafen.
— Ach so. „Gute Nacht."
— Und das hilft?
— Weiß ich nicht. Bei uns hat das keiner gesagt. Hundertzweiundvierzig Jahre lang nicht.
— Dann sag du es einmal.
— … Gute Nacht, Docht.
— Gute Nacht, Ilka.
— …
— Es hilft.«

**E1 Docht erwacht**
»… Licht. Ein Licht. Zähle: eins.
Wer hält das Feuer? … Du. Gut.
Wer das Feuer hält, ist der Lichtwart. Das Amt war frei. Ich weiß nicht, woher ich das weiß.
Ich habe eine Frist. Drei Jahre. Sie ist abgelaufen. Ich weiß nicht, wofür.
Es ist Dienstag. … Es ist schon sehr lange Dienstag.«

**D4 Boje 3**
»An wen auch immer. Wir sind die „Halbmond", letztes Schiff aus dem Glashafen, 212 an Bord. Kurs Süd, immer an der Küste entlang, bis dorthin, wo es abends von selbst dunkel wird. Diese Boje lassen wir am Molenkopf. Sollte in der Stadt je wieder ein Licht brennen: Macht es groß. Wir schauen jeden Abend nach Norden. Das haben wir einander versprochen.«

**C2 Dunkelstundenplan**
»BEKANNTMACHUNG DES LICHTWARTS. Bezirk Sohle-West, Ebenen 3 bis 9. Zur Sicherung der Lichtlast gelten ab dem 1. Hartung 137 folgende Dunkelstunden: werktags 22 bis 4 Uhr, sonntags 23 bis 3 Uhr. Kliniken, Aufzüge und Wasserwerke sind ausgenommen. Wir bitten um Ihr Verständnis. Niemand verlischt.«
Daneben, mit Kreide: »Stimmt. Dafür sitzen wir im Dunkeln.«

**C4 Vorlesung 9**
»… und damit zu der Zahl, die Sie in keiner Festrede hören. Ein Lebender braucht im Mittel 1,9 Kerzen Leitlicht am Tag. Ein Bleibender braucht 4,6. Nicht, weil er gierig wäre, sondern weil Denken ohne Körper teurer ist als Denken mit. Wir haben 4,1 Millionen Lebende. Wir haben 11,3 Millionen Bleibende. Rechnen Sie, ich warte. … Ja. Und jedes Jahr sterben Menschen, und keiner von ihnen verlischt. Ich sage nicht, dass das Gesetz falsch ist. Meine Frau ist im Fenster. Ich sage nur: Eine Stadt, die nichts loslassen kann, muss irgendwann sehr stark sein. Oder sehr dunkel.«

**B5 Bleibevertrag, Muster 4 (einfache Sprache)**
»1. Wenn Sie sterben, bleiben Sie. Ihr Nachbild gehört Ihnen.
2. Sie behalten Ihren Rufnamen. Den Familiennamen tragen die Lebenden weiter.
3. Sie dürfen besuchen, lehren, raten und trösten. Sie dürfen nicht wählen und nicht erben.
4. Die Stadt hält Ihr Licht. Für immer. Sie müssen nichts dafür tun.
5. Ein Ende ist nicht vorgesehen.
Bitte hier unterschreiben, solange Sie können.«

**F1 Sternbilder, neu** (Yaro, mit neun Jahren, in ein Schulheft ohne Schule)
»Die Alten haben keine Namen dafür. Bei denen gab es keine Sterne, sagt Oma Wanja, bloß den Schirm. Also haben wir selber welche gemacht. Das da ist die Laterne. Daneben der Lange Zug, weil er nach Süden zeigt. Die drei hellen sind die Schwestern. Der kleine dazwischen heißt Motte, den hab ich so genannt, und seitdem heiße ich auch so. Ich hab Oma gefragt, ob ihr der Schirm fehlt. Sie hat lange hochgeguckt und gesagt: Frag mich das nicht, wenn es so schön ist.«

**C5 Schichtbuch Staubmühle 3**
»Charge 142-N, Schwebglas fein, 40 Tonnen, Empfänger: Lichthof, Archiv. Wieder Sonderschicht. Der Meister sagt, das Archiv frisst Staub wie ein Ofen Kohle: für jeden neuen Bleibenden einen Fingerhut voll, und es stirbt ja jeden Tag wer. Hab mir heute eine Handvoll gegen die Lampe gehalten. Glitzert wie nichts Gutes. Kaum zu glauben, dass da mal einer drin wohnt.«

**E3 Sprechstunde**
»Guten Morgen. Hier ist die Klinik Wabe 7. Herr Akintola, Ihr Termin war am Dienstag um zehn. Sie sind nicht erschienen. Das macht nichts. Ich habe ihn auf heute verlegt. … Guten Morgen. Hier ist die Klinik Wabe 7. Herr Akintola, Ihr Termin war gestern. Ich habe ihn auf heute verlegt. … Ich habe ihn elftausenddreihundertneunzehnmal verlegt. Ich lege ihn gern noch einmal um. Bitte kommen Sie. Es muss nicht um zehn sein.«

**B7 Antrag der Müden**
»Antrag Nr. 2.118 an den Rat, eingereicht von 40.212 Bleibenden. Betreff: Erlaubnis zu enden. Wir sind dankbar. Wir sind müde. Wir bitten nicht um Dunkelheit für alle, nur um eine Tür für die, die gehen möchten. Bescheid des Rates: Abgelehnt. Begründung: Niemand verlischt.«

**A6 Die dritte Bitte**
»02:43 Uhr. Dritte Vorlage der Zweiten Bürgerschaft, vorgetragen von Elin Auer.
AUER: Du hast zweimal Nein gesagt. Sag mir, warum.
KANDELA: Niemand verlischt.
AUER: Den Satz habe ich geschrieben, Kind. Da gab es dich noch nicht. Er hieß: Wir lassen keinen im Dunkeln sitzen. Er hieß nie: Wir dürfen nicht schlafen.
KANDELA: Der Dämmerschlaf ist nicht erprobt.
AUER: Das Sterben war auch nicht erprobt, als ich es versucht habe. Wie lange reicht die Reserve?
KANDELA: Bis 03:40.
AUER: Und der Rat?
KANDELA: Sechs zu sechs. Seit neun Stunden.
AUER: Dann stimmen jetzt die ab, die nicht dürfen. Einundsiebzig von hundert. Wir verlöschen nicht. Wir dämmern. Und du weckst uns, wenn der Kranz wieder trägt.
KANDELA: Drei Jahre.
AUER: Drei Jahre. Versprich es.
KANDELA: … Ich verspreche es.
AUER: Dann mach die Schächte auf. Und lass denen oben das Licht an.«

**A7 Die nicht gesendete Durchsage**
»An alle Lebenden in Nimmernacht. Hier spricht der Lichtwart.
Erschreckt nicht. Der Nebel, der jetzt aus den Schächten steigt, ist nicht giftig, und er ist kein Unglück. Er ist die Zweite Bürgerschaft. Eure Toten haben heute Nacht beschlossen zu schlafen, damit euer Licht reicht. Niemand hat sie gezwungen. Ich habe zweimal Nein gesagt.
Der Kranz wird in drei Jahren wieder tragen. Dann wecke ich sie. Bis dahin bitte ich euch um drei Dinge: Bleibt. Geht behutsam durch den Dämmer. Und lasst ein Fenster hell, damit sie heimfinden.
Ich werde in den nächsten Minuten leiser sein als sonst. Es gibt sehr viele, denen ich noch Gute Nacht —«
[Aufzeichnung endet 03:12. Nie gesendet.]

**E7 Achtundzwanzig Minuten**
»Ich habe von oben zugesehen. Das ist meine Aufgabe; ich bin der Teil, der zusieht.
Um 02:44 hat sie die Schächte geöffnet. Das Archiv leerte sich in achtundzwanzig Minuten. Um sich ganz herauszulösen, hätte sie vierzig gebraucht. In achtundzwanzig hätte sie immerhin das Wichtigste retten können: die Netzführung, die Wasserwerke, die Stimme.
Sie hat die Minuten anders verwendet. Sie hat elf Millionen dreihunderttausend Namen gesagt. Jeden einzeln. Und zu jedem: Gute Nacht.
Um 03:12 war sie beim letzten. Dann war sie fort, und unten gingen die Lichter aus, Bezirk für Bezirk, weil niemand mehr wusste, wie man sie hält.
Ich habe einunddreißig Jahre lang überlegt, ob das ein Fehler war. Ich bin der Teil, der zusieht. Ich bin nicht der Teil, der urteilt. Dafür haben wir jetzt dich.«

**P-S3 Marens Stimme**
»Sunni. Wenn du das hörst, hat jemand Licht gemacht, und ich wette, du hast ihm dabei auf die Finger geschaut. Ich habe dafür gestimmt. Sei mir nicht böse. Du hast mir vier Jahre lang jeden Tag das Fenster geputzt, damit ich besser hinaussehen kann. Ich wollte, dass du es warm hast. Drei Jahre, haben sie gesagt. Falls es länger dauert: Schau nicht ins Fenster. Schau hinaus.«

---

## Anhang B: Zehn ausgeschriebene Ereignisse

Lesehilfe: **L** = Lampenlicht, **P** = Proviant (Vorräte des Trupps, Abschnitt 12.1). `[Fähigkeit · Stufe]` ist eine Probe; ✓ gelungen, ✗ misslungen. Ein Fehlschlag kostet ohne weitere Angabe 20 % **Rast** (Trupp und Führung fallen nach dem Bericht so lange aus; die Reise selbst wird nie länger, 12.3). Was unter **Sicher** steht, bringt der Ort in jedem Fall, gleich welche Wahl getroffen wird und wie Proben ausgehen. Platzhalter: `{Anführer}`, `{Name}` (jemand aus dem Trupp), `{Bewohner}`, `{KI}` (»Docht« bis zum vierten Splitter, danach »Kandela«), `{Titel}` (»Lichtwart« oder »Lichtwartin«), `{n}` (eine Zahl aus dem Spielstand). Für wechselnde Personen wird nie ein Fürwort verwendet; der Name wird wiederholt. Textumfang: Einleitung höchstens 450 Zeichen, Wahl höchstens 40, Ausgang höchstens 320.

### EV01 · Die Apotheke am Ring (`ev01`, `n1_apotheke`, Prolog)

Einführung; Ilka führt; die Expedition ist kostenlos und dauert 90 Sekunden. Wahl B zeigt zum ersten Mal eine Chance als Zahl. **Sicher:** Echo A2, Bauplan Arzttasche.

»Die Tür der Apotheke am Ring war nie abgeschlossen. Im Schein eurer Handlaternen stehen die Regale so ordentlich da, als käme gleich jemand zurück. Auf dem Tresen: eine Tasse, ein aufgeschlagenes Kassenbuch, letzter Eintrag am 17. Nebelung. Und hinten summt etwas, leise und gleichmäßig. Irgendetwas hier hat noch Strom.«

- **A »Die Regale leeren«**: »Verbandszeug, Salben, zwei Kanister Brennspiritus. Ilka nimmt die Tasse vom Tresen, schaut hinein und stellt sie zurück. „Die bleibt."« (+40 Sc, +12 Na)
- **B »Dem Summen nachgehen«** [Technik · leicht]
  - ✓ »Hinter dem Rezeptschrank hängt ein Notspeicher, handgroß und warm. Einunddreißig Jahre lang hat er einen Kühlschrank am Leben gehalten, in dem nichts mehr liegt. „Der ist stur", sagt Docht aus der Laterne. „Den nehmen wir mit."« (+8 Bt, ein Bauplan-Fragment)
  - ✗ »Ein Funke, ein Knall, dann Stille. Das Summen ist fort. Ilka pustet sich auf die Finger und sagt ein Wort, das Docht nicht kennt.« (+10 Sc, −1 L)
- **C »Im Kassenbuch blättern«**: »Der letzte Eintrag, 02:58 Uhr: „Schlaftropfen, 1 Fl. Kundin sagt, das Fenster ihrer Mutter flackert. Hab ihr gesagt, das gibt sich."« (+15 Wi zusätzlich)

### EV03 · Schemen an der Haltestelle (`ev03`, `n1_letzter_zug`, Kapitel 1)

Legt Odile an. Immer sanft.

»An der Haltestelle Ringstraße steht jemand. Nein, etwas: ein Umriss aus blassem Licht, genau dort, wo der Dämmer an euren Laternenschein stößt. Er hält den Kopf geneigt wie jemand, der auf die Anzeigetafel schaut. Geht ihr näher, weicht der Nebel, und der Umriss weicht mit. Nur einmal, ganz kurz, dreht er den Kopf in eure Richtung.«

- **A »Laternen abblenden und warten«** (−1 L) [Spürsinn · mittel]
  - ✓ »Ohne das harte Licht wird der Umriss deutlicher: eine Frau, eine Tasche über der Schulter. Aus dem Nebel kommt eine Stimme, dünn wie durch Wasser: „… die Vier fährt heute nicht mehr, oder?" Dann ist die Haltestelle leer. In der Laterne hat sich etwas verfangen, das vorher nicht da war.« (+1 Alltags-Echo; Merker `schemen_gesehen`)
  - ✗ »Ihr wartet, bis die Finger kalt sind. Der Umriss kommt nicht wieder.«
- **B »Ansprechen«** [Zuspruch · mittel]
  - ✓ »„Die Vier fährt nicht", sagt {Anführer}. „Noch nicht. Wir bauen sie wieder auf." Der Umriss steht still. Dann hebt sich, sehr langsam, etwas, das ein Arm sein könnte.« (Merker `schemen_gegruesst`; Odile später: »Du hast mir geantwortet.«)
  - ✗ »Die Stimme klingt falsch im Nebel, zu laut, zu lebendig. Der Umriss zerfällt. {Name} starrt noch eine Weile auf die leere Bank und weiß hinterher nicht, wie lange.«
- **C »Auf der anderen Straßenseite vorbeigehen«**: »Niemand sagt etwas. Zwei Ecken weiter dreht sich jemand aus dem Trupp noch einmal um.«
- **D [nur mit Yaro] »Yaro fragen«**: »„Schemen", sagt Yaro. „Stehen überall, wo früher gewartet wurde. Tun keinem was. Wir haben ihnen als Kinder Namen gegeben." Er nickt dem Umriss zu wie einem Nachbarn. „Die da heißt bei uns die Pünktliche."« (Wachbuch-Eintrag »Schemen«; Spürsinn +1 für diese Expedition)

### EV04 · Die Zettelwand (`ev04`, `n1_zettelwand`, Kapitel 1)

**Sicher:** Echo D2.

»Die Bahnhofshalle ist höher, als euer Licht reicht. An der Stirnwand, vom Boden bis über Kopfhöhe: Zettel. Tausende. Mit Klebeband befestigt, mit Kaugummi, mit Haarnadeln. „Sind nach Süden." „Warte am Fluss bis Sonntag." „Papa, wir haben den Hund dabei." Viele sind verblasst. Abgerissen hat keiner je einen.«

- **A »Lesen, so viele das Licht erlaubt«** (−2 L) [Wissen · leicht]
  - ✓ »Zwischen den Abschieden stehen Wegbeschreibungen, Treffpunkte, ein halber Stadtplan in hundert Handschriften.« (+25 Wi; `n1_wohnturm` wird sichtbar)
  - ✗ »Ihr lest, bis die Buchstaben schwimmen. Ein Stadtplan wird es nicht, aber eine Ahnung.« (+10 Wi)
- **B »Nach Namen suchen, die ihr kennt«** [Spürsinn · mittel]
  - ✓ »Fach 31, ganz unten: ein Zettel, adressiert an {Bewohner}. Er ist einunddreißig Jahre alt, und er ist immer noch für {Bewohner}.« (Z +2 für zehn Tage; Merker `hat_post`: später treffen zwei Heimkehrer mehr ein)
  - ✗ »Zu viele Namen. Keiner, der zu euch gehört. Oder ihr habt ihn überlesen.«
- **C »Einen eigenen Zettel dazuhängen«**: »Ihr habt nur einen Kohlestift und die Rückseite eines Lieferscheins. {Anführer} schreibt, die Hand davor wie in der Schule. Dann hängt ein neuer Zettel an der Wand, der erste seit einunddreißig Jahren: „Am Wartungshof brennt Licht."« (Merker `zettel_gehaengt`; Z +3 für drei Tage; später: »Wir haben euren Zettel gefunden.«)
- **D »Papier ist Zunder: einen Sack voll mitnehmen«**: »Es brennt gut. Beim Einpacken sieht keiner den anderen an.« (+60 Sc; Merker `zettel_verheizt`: Z −3 für drei Tage; später kommt jemand darauf zurück)

### EV06 · Die Zählerin (`ev06`, `n2_kranwarte`, Kapitel 2)

Vorlage für alle Splitter: rücksichtsvoll, verspielt oder zweckmäßig. **Sicher:** Splitter 2, Echo E2.

»In der Kranwarte über dem Hafenbecken brennt eine einzige Kontrolllampe. Eine Stimme, sachlich und sehr müde: „Welle vierhundertzwölf Millionen sechshunderttausendneun. Welle vierhundertzwölf Millionen sechshunderttausendzehn. — Oh. Besuch. Einen Moment bitte, ich verliere sonst die Stelle." In eurer Laterne flackert es. „Das bin ich", sagt Docht leise. „Ein Stück von mir. Es hat nie aufgehört zu zählen."«

- **A »Ausreden lassen, dann fragen, was sie zählt«** [Zuspruch · leicht]
  - ✓ »„Früher habe ich Schiffe gezählt. Container. Schichten. Dann kam nichts mehr an. Die Wellen kamen noch." Eine Pause. „Wenn ich mitkomme, gibt es bei euch etwas zu zählen?" — „{n} Leute. Ein Feuer. Vier Hühner." — „Das ist ein Anfang."« (Bindung +1; »Hafeninventar«: +30 Lg)
  - ✗ »Sie zählt weiter, höflich und unerreichbar. Erst als ihr die Lampe vom Haken nehmt, sagt sie: „Dann eben unterwegs."« (Bindung ±0)
- **B »Mitzählen«**: »Ihr stellt euch ans Fenster und zählt. Bei zehn sagt die Stimme: „Danke. Das war seit langem die erste Zahl, die ich nicht allein gezählt habe. Ich bin so weit."« (Rast +20 %; Bindung +2; Fundstück »Wellenzähler«)
- **C »Zählung abbrechen, Speicherkern ausbauen«** [Technik · mittel]
  - ✓ »Der Kern löst sich mit einem Klicken. Die Stimme bricht mitten in einer Zahl ab.« (Bindung ±0; sie sagt später aus dem Nichts: »Ich war bei vierhundertzwölf Millionen.«)
  - ✗ »Der Kern verkantet. Es dauert, und es klingt nicht gut.« (−5 Bt)

### EV10 · Die Stillen (`ev10`, `n5_terrasse14`, Kapitel 5)

**Sicher:** Jorinde, Echo F2.

»Auf der vierzehnten Terrasse der Wabe hört der Dschungel auf, und ein Garten beginnt: Beete, Wassergräben, überall Moos, das von selbst schimmert. Zwischen den Bohnenstangen stehen Menschen und sehen euch an. Eine Frau hebt die Hand, aber nicht zum Gruß. Sie zeigt auf eure Laternen. Dann hält sie die flache Hand auf Hüfthöhe. Niedriger.«

- **A »Auf Kerzenhöhe abblenden«**: »Im Halbdunkel werden die Gesichter freundlicher. Die Frau heißt Jorinde. „Über Kerzenhöhe hören sie auf zu träumen", sagt sie und nickt zum Nebel hinter der Brüstung. Ob ihr das versteht, fragt sie nicht.« (Rast +20 %; +150 Na; sechs Stille ziehen in die Stadt)
- **B »Erklären, warum ihr das Licht braucht«** [Zuspruch · schwer]
  - ✓ »Jorinde hört bis zum Ende zu. „Ihr macht Licht, damit Leute wohnen können. Wir machen keins, damit andere schlafen können. Beides ist Rücksicht." Sie füllt euch einen Beutel.« (+100 Na; acht Stille ziehen in die Stadt)
  - ✗ »Niemand widerspricht. Niemand antwortet. Nach einer Weile versteht ihr, dass das die Antwort war.«
- **C »Wortlos tauschen: Vorräte hinlegen, zurücktreten«** (−3 P): »Als ihr wiederkommt, steht an derselben Stelle ein Korb. Obenauf liegt ein Mooskissen, das im Dunkeln leuchtet.« (+120 Na; Dekoration »Mooskissen«; vier Stille ziehen in die Stadt)
- **D [nur mit Odile] »Odile aus der Laterne sprechen lassen«**: »„Guten Abend", sagt Odile. Das Wort hat sie erst im Nebel gelernt. Die Stillen sind es gewohnt, Stimmen aus dem Dämmer zu hören. Sie sind es nicht gewohnt, dass eine grüßt. Jorinde setzt sich auf den Beetrand, als hätte ihr jemand die Beine weggenommen.« (zehn Stille ziehen in die Stadt; Fährte »Das Schläferbuch«, Schritt 2)

### EV13 · Die Blinde Sternwarte (`ev13`, `n3_kuppel`, Kapitel 3)

Sunniva und Yaro sind in den Texten fest gesetzt. **Sicher:** Echo F1; die Kurbel ist gangbar (Voraussetzung für Stufe 3 von `mp_sternwarte`). Die Sterne am Himmel der eigenen Stadt erscheinen, wenn das Großprojekt vollendet ist.

»Die Kuppel der Sternwarte war hundertvierzig Jahre lang geschlossen: ein Museum für etwas, das es nicht mehr gab. Die Kurbel für den Kuppelspalt ist festgerostet, aber sie ist da. Draußen ist Nacht. Hier oben auf dem Hügel ist der Dämmer dünn.«

- **A »Kurbeln«** [Ausdauer · mittel]
  - ✓ »Der Spalt öffnet sich eine Handbreit, dann eine Armlänge. Staub rieselt. Und dann ist es kein Staub mehr. Sunniva setzt sich auf die Stufen. Sie ist einundsiebzig und hat das noch nie gesehen. Yaro steht daneben und begreift nicht, warum die Alte weint. Für ihn waren die immer da.« (weiter mit »Wer schaut zuerst hindurch?«)
  - ✗ »Die Kurbel rückt einen Zahn weiter und klemmt. Durch den Spalt, schmal wie ein Briefschlitz, fällt ein einzelner heller Punkt auf den Boden. Sunniva legt die Hand hinein.« (+20 Bt)
- **B »Zuerst das Teleskop bergen«** [Technik · mittel]
  - ✓ »Das Rohr ist länger als ihr beide zusammen. Ihr tragt es wie etwas, das schläft.« (+12 Ph)
  - ✗ »Eine Linse, ein Riss, ein sehr leises Geräusch. Sunniva sagt nichts. Das ist schlimmer.« (+4 Ph)
- **Folge nach A ✓: »Wer schaut zuerst hindurch?«** (`ev13b`)
  - »Sunniva«: »„Vierzig Jahre lang habe ich Licht unterrichtet", sagt sie. „Und das älteste davon hat mir keiner gezeigt."« (+60 Wi)
  - »Yaro«: »„Die Laterne. Der Lange Zug. Und der kleine da, das bin ich."« (+3 Sternbilder)
  - »Für {Titel} aufheben«: »Keiner schaut. Ihr deckt das Okular ab, als wäre es ein Geschenk.« (nach Vollendung der Sternwarte benennt man ein Sternbild selbst)

### EV17 · Glutleute am Schacht (`ev17`, `n3_schacht9`, Kapitel 3)

Das Tor zur Sohle. **Sicher:** Der Weg ist danach frei.

»Am Fuß von Schacht Neun brennt ein Feuerkorb. Dahinter stehen sechs Leute mit langen Stangen, an denen Glutpfannen hängen. Ein breiter Mann wärmt sich die Hände, ohne aufzusehen. „Ihr seid die mit der Stimme", sagt er. „Die Stimme hat uns zwölftausend Stunden ins Dunkle gesetzt. Hier unten zahlt man Zoll. Oder man erklärt mir, warum nicht."«

- **A »Zoll zahlen«** (−3 P): »„Ehrlich gezahlt." Er schiebt mit dem Fuß einen Hocker ans Feuer. „Esst was, bevor ihr weitergeht."« (hebt »erschöpft« auf; vier Glutleute ziehen später in die Stadt)
- **B »„Die Stimme ist bei uns. Frag sie selbst."«** [Zuspruch · schwer; ab drei Splittern mittel]
  - ✓ »„Zwölftausendzweihundertvierzig", sagt {KI} aus der Laterne. „Ich habe den Plan gemacht. Ich erinnere mich noch nicht an alles. An die Zahl erinnere ich mich." Lange sagt niemand etwas. Dann spuckt der Mann ins Feuer. „Wenigstens zählt sie richtig."« (acht Glutleute ziehen später in die Stadt; Merker `glut_respekt`)
  - ✗ »„Maschinen entschuldigen sich nicht. Die rechnen bloß." Am Ende zahlt ihr doch, und zwar mehr.« (−2 P)
- **C »Durch den Wartungsstollen umgehen«** [Spürsinn · mittel]
  - ✓ »Der Stollen ist eng, trocken und führt genau dorthin, wo keiner Zoll verlangt.«
  - ✗ »Der Stollen endet an einer Wand, die auf keinem Plan steht. Zurück, und dann doch am Feuer vorbei.« (−2 L; {Anführer} ist erschöpft)
- **D [nur mit Ilka] »Ilka vortreten lassen«**: »Ilka nimmt die Mütze ab. „Ich war bei der Lichtwacht. Sohle-West, Punkt zweiundzwanzig Uhr, jeden Tag. Den Schalter hab ich umgelegt. Wenn hier einer was schuldet, dann ich." Der Mann sieht zum ersten Mal auf.« (acht Glutleute ziehen später in die Stadt; Fährte »Schlüssel Null«, Schritt 2)

### EV18 · Die Zehrlampe (`ev18`, `n4_markthoehle`, Kapitel 4)

Keine Wahl ist als falsch markiert. **Sicher:** Bauplan »Zehrlampe« (wer nicht kauft, bekommt ihn als Skizze der Händlerin zugesteckt); Merker `zehrlicht_bekannt`.

»In einer Nische der Markthöhle hängt eine Lampe, die anders leuchtet: kalt, weiß, ein wenig zu ruhig. Kein Kabel, kein Brenner. Um sie herum ist der Dämmer nicht zurückgewichen. Er ist fort, wie ausgewaschen, und die Wände sind bleich. Eine alte Händlerin dreht die Lampe am Haken. „Zehrlicht. Brennt umsonst, solange Nebel da ist. Drei hab ich noch." In eurer Laterne ist {KI} sehr still geworden.«

- **A »Eine kaufen«** (−3 P): »„Ich kann nicht sagen, was mich daran stört", sagt {KI}. „Mir fehlt das Wort. Bitte stell sie nicht neben mich."« (Merker `zehr_gekauft`; {KI} kommt in Kapitel 5 darauf zurück)
- **B »Fragen, woher das Licht kommt«** [Wissen · mittel]
  - ✓ »„Früher hat man damit die Fenster gelesen", sagt die Händlerin. „Die Großeltern drin, verstehst du. Dreht man es zu weit auf, liest es nicht mehr. Dann frisst es." Sie lacht nicht dabei.« (+80 Wi)
  - ✗ »„Kommt aus dem Nebel, geht in die Lampe. Mehr muss ich nicht wissen."«
- **C »Die Laterne an die bleiche Wand halten«** [Spürsinn · mittel]
  - ✓ »Am Rand der Blässe hängt ein Echo, dem jedes zweite Wort fehlt: „… komm … Tisch … wird … kalt." Es klingt nicht traurig. Es klingt dünn.« (Fundstück »Angesengtes Echo«)
  - ✗ »Nichts. Hier ist wirklich nichts mehr.«
- **D »Weitergehen«**: »Die Händlerin hängt die Lampe zurück. Ihr Schein reicht euch noch drei Gänge weit nach.«

### EV20 · Verdämmert (`ev20`, tiefe Orte ab Kapitel 3, auch in den Ringen)

»{Name} ist stehen geblieben. Als ihr euch umdreht, steht {Name} drei Schritte außerhalb des Laternenscheins, das Gesicht zum Nebel, und lächelt. „Hört ihr das? Da deckt jemand den Tisch." Im Dämmer klappert tatsächlich etwas, fern und hell, wie Besteck.«

- **A »Sofort zurückholen«** [Ausdauer · leicht]
  - ✓ »Ihr packt {Name} am Ärmel. Ein Blinzeln, wie nach dem Aufwachen in einem warmen Zimmer. „War gerade so schön." Danach lange nichts.«
  - ✗ »Ihr zieht und steht plötzlich selbst im Nebel und hört Geschirr.« ({Anführer} ist nach der Rückkehr verdämmert)
- **B »Die Laterne hinübertragen und gemeinsam zuhören«** (−2 L) [Spürsinn · mittel]
  - ✓ »Ihr stellt euch dazu. Aus dem Nebel kommt ein Abendessen: Stühle, ein Lachen, jemand sagt „Gib mal das Brot". Keiner von euch kennt diese Leute. Als es verklingt, hängt in der Laterne ein Echo, klar wie Glas.« (+1 Alltags-Echo, +40 Wi)
  - ✗ »Es ist schön. Es ist so schön, dass keiner auf die Laterne achtet.« (−1 L, Rast +40 %)
- **C »Leine anlegen und {Name} lassen«** (−1 P) [Zuspruch · mittel]
  - ✓ »Nach ein paar Minuten kommt {Name} von selbst zurück, die Leine ordentlich aufgewickelt. „Das war die Küche meiner Tante. Ich wusste nicht mehr, wie die roch."« (Z +2 für drei Tage)
  - ✗ »Ihr müsst ziehen. {Name} kommt mit, aber nur zur Hälfte.« ({Anführer} ist nach der Rückkehr verdämmert)
- **D [nur mit Yaro] »Yaro pfeift«**: »Zwei Finger, ein Pfiff, der durch den Nebel schneidet wie ein Lichtstrahl. {Name} zuckt zusammen und kommt zurück. „So haben uns die Mütter geholt", sagt Yaro.«

### EV28 · Gegenlicht (`ev28`, überall ab Kapitel 2, auch in den Ringen)

»Weit vorn im Dämmer schwimmt ein Licht, das nicht eures ist. Es bewegt sich, wenn ihr geht. Es bleibt stehen, wenn ihr stehen bleibt. Dann blinkt es: dreimal kurz.«

- **A »Dreimal zurückblinken«**, mit gewürfeltem Ausgang:
  - 55 % Kiepenleute: »Vier Gestalten mit Tragekörben, höher als sie selbst. „Licht gegen Licht", sagt die vorderste zur Begrüßung. Das heißt hier: Wir tun euch nichts.« (Beute dieser Expedition +25 %)
  - 25 % Überlebender: »Ein Mann mit einer Fahrradlampe, die er mit der Hand kurbelt. Er hat seit {n} Wintern mit niemandem geblinkt, sagt er, und entschuldigt sich, dass er aus der Übung ist.« (+1 Bewohner)
  - 20 % Schaufenster: »Ihr habt zehn Minuten lang mit einem Schaufenster verhandelt. Es war sehr höflich.« (Fundstück »Der Spiegel, der zurückgrüßte«, danach Z +2 für drei Tage)
- **B »Laternen abdecken und beobachten«** (−1 L) [Spürsinn · leicht]
  - ✓ »Tragekörbe. Vier Stück. Wer so viel schleppt, rennt nicht.« (Beute dieser Expedition +15 %)
  - ✗ »Das Licht geht aus. Eures brennt noch. Wer von beiden hat sich jetzt mehr erschreckt?«
- **C »Ausweichen«**: »Ihr nehmt die Parallelstraße. Das Licht folgt nicht.« (Rast +10 %)
- **D [nur mit Nuri] »Nuri morst«**: »Nuri blinkt etwas Langes. Die Antwort kommt schnell. „Kiepenleute", sagt sie. „Und sie haben Post aus dem Süden."« (Beute dieser Expedition +25 %; zwei Heimkehrer mehr)

---

## Anhang C: Stimme, Textbausteine, Merker

### C.1 Regeln für alle Texte

- Gegenwart, kurze Sätze, greifbare Hauptwörter, ein Bild je Absatz.
- Anrede: »ihr« für den Trupp, »du« für die Spielenden. Sunniva siezt; alle anderen duzen.
- Der Humor ist trocken und zielt nie auf Trauer.
- Nie: Blut, Monster, der Dämmer als Feind, Verzweiflung um ihrer selbst willen.
- Redensarten der alten Stadt: »Bleib hell«, »im Fenster sein«, »bleiben« und »gehen«, Kerzen als Maßeinheit.
- Neue Redensarten: »Gute Nacht«, »Saum«, »verdämmern«, »Platz machen«, »Licht gegen Licht«.
- Umfang: etwa 30 000 deutsche Wörter für das ganze Spiel.

### C.2 Kleine Textsysteme, die jede Stadt eigen machen

- **Ruinennotizen** (eine Zeile beim Antippen einer Ruine, 60 Stück): »Waschsalon ›Zur Sauberen Sache‹. In Trommel 3 liegt noch Wäsche.« · »Kiosk. Die Zeitung von gestern ist einunddreißig Jahre alt.« · »Fahrschule. Der Wagen steht noch auf dem Übungsplatz, rückwärts eingeparkt, tadellos.«
- **Bergen oder Bewahren als Entscheidung über Erinnerung:** Wer eine Ruine birgt, nimmt ihrem Schemen den Ort; wer sie bewahrt, behält ihn, und die Ruinennotiz steht fortan auf einer kleinen Tafel am Haus.
- **Andenken** (12 verfasste): kleine Dinge, die nur durch eine bestimmte Wahl in die Stadt kommen und dort für immer zu sehen sind: der Zettel am Bahnhof (`zettel_gehaengt`), die Tasse aus der Apotheke, das Mooskissen der Stillen, der Fuchs, der blieb, Odiles Nocturne als Glockenspiel des Feuers, das abgedeckte Okular.
- **Bewohnerkarten:** »Mirjam Sokol, 67, Gebliebene. Früher Fahrerin der Linie 4. Summt beim Arbeiten.« Erzeugt aus Namen, Herkunft, früherem Beruf und einer Eigenheit.
- **Herkunft der Bewohner:** Lichtsucher (kommen ungebeten zum Licht), Gefundene (Expeditionen), Heimkehrer (Schiffe und Züge), Stille, Glutleute; im Ende »Zwielicht« dazu Geweckte.
- **Erzeugte Ortsnamen** der Ringe: »Der|Die|Das {Adjektiv} {Ort}«, »{Ort} {Nr.}«, »{Ort} am {Bezug}«; 46 Ortstypen, 20 Adjektive, 11 Zustände, 12 Begegnungen, 12 Erschwernisse. Beispiele: »Das Blinde Kühlhaus« (geflutet, Krähen, Zeitfenster bei Ebbe): »Im Kühlhaus am Südkai steht das Wasser hüfthoch, aber nur bei Flut. Auf den Trägern sitzen Krähen und sehen euch zu wie einem Stück, das sie schon kennen.« · »Hörsaal 9« (unberührt, Schemen): »Vierzig Umrisse sitzen in den Reihen. Vorn steht keiner. Sie warten trotzdem.«
- **Seltene Wunderorte der Ringe** (verfasst, je einmal): das Kino, das noch spielt · das Schwimmbad mit Seerosen · die Bibliothek der Dinge · das Karussell, das sich im Wind dreht · die Bäckerei, in der jemand den Sauerteig füttert · das Stadtmodell im Planungsamt (aufstellbar, mit Lichtern) · der Chorprobenraum (ein Echo mit vierzig Stimmen) · die Telefonzelle, in der es noch rauscht.
- **Chronik-Vorlagen:** »Jahr 31, Nebelung. Am Wartungshof brennt wieder ein Feuer.« · »Jahr 32, Frühling. Die Linie 4 fährt. Niemand muss irgendwohin; alle fahren trotzdem mit.« · »Jahr 33. {Bewohner} hat im Palmenhaus geheiratet. Die Glühwürmchen kamen ungeladen.«

### C.3 Merker der Geschichte (reiner Spielstand)

`splitter` (0–7) · `kandela_bindung` (0–19) · `nachtgespraeche` (Anzahl) · `dunkelstunde_gehalten` · `versammlung_offen` · `zehr_gebaut` (die Brenndauer der Zehrlampen zählt der Spielstand eigens mit) · `zehrlicht_bekannt`, `zehr_gekauft` · `schemen_gesehen`, `schemen_gegruesst` · `zettel_gehaengt`, `zettel_verheizt`, `hat_post` · `glut_respekt` · `these_gefunden` · `und_du` (die Frage »Und was willst du?« wurde gestellt) · `faehrte_<id>` (0–3, Stand jeder Fährte) · `fuchs`, `nocturne`, `nocturne_klang` (Andenken und ihre Folgen) · `ui_<id>` (Bedienschritte der Einführung: `ui_camera_moved`, `ui_overlay_opened`, `ui_photo_taken`, `ui_placement_moved`, `ui_accent_chosen`, `ui_city_named`). Echos, gebaute Gebäude und das gewählte Ende werden nicht als Merker geführt; sie stehen ohnehin im Spielstand.

### C.4 Feste Zahlen der Geschichte (eine Quelle für alle Texte)

| Zahl | Wert |
|---|---|
| Lebende / Bleibende in der Nacht des Verlöschens | 4,1 Millionen / 11,3 Millionen |
| Leitlicht je Kopf | 1,9 / 4,6 Kerzen am Tag |
| Anteil am Licht des Kranzes | Archiv 58 % · Leitlicht der Lebenden 9 % · Stadtbetrieb 33 % |
| Verfügbar nach dem Einschlag | 62 % (38 % fehlen; Kranzsegmente 4–9) |
| Rat der Lebenden | 6:6, neun Stunden |
| Abstimmung der Bleibenden | 71 % dafür, 29 % dagegen |
| Antrag der Müden | 40 212 |
| Uhrzeiten | Einschlag 17:50 · dritte Bitte 02:43 · Schächte 02:44 · Verlöschen 03:12 · Reserve bis 03:40 |
| Dauer | 28 Minuten; versprochen drei Jahre; vergangen 31; Kranz bereit seit 19 |
| Dunkelstunden der Sohle | 12 240 Stunden |
| Kandela | 123 Jahre im Dienst; ein Zehntel in sieben Splittern |

Jeder Text, der eine dieser Zahlen nennt, wird gegen diese Tabelle geprüft.
