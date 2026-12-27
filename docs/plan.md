# Plan: Quirk, ein Punktezähler für Qwirkle

Stand 2026-12-27, freigegeben.

## Ziel

Eine Web-App fürs Handy, die beim Spielen die Punkte mitzählt: Strichliste und
Summe pro Spieler, Ton und gesprochener Name, wenn der Nächste dran ist.
Gehostet auf GitHub Pages, installierbar auf dem Home-Bildschirm, offline
nutzbar. Alle Daten bleiben auf dem Gerät.

## Was die Regeln für die App bedeuten

Quelle: Anleitung Schmidt Spiele 49014, gedruckte Seite 4 und PDF des Verlags
stimmen überein.

- **Eine Reihe bringt 2, 3, 4, 5 oder 12 Punkte.** Es zählt 1 Punkt pro Stein,
  6 Steine sind ein Qwirkle (6 + 6 Bonus). Ein Zug ist die Summe seiner Reihen.
  Fünf Knöpfe reichen deshalb für fast jeden Zug, niemand muss rechnen.
- **Tauschen bringt 0 Punkte** und beendet den Zug. Wer nicht anlegen kann, muss
  tauschen. Ist der Beutel leer, geht auch das nicht mehr. Die Anleitung regelt
  den Fall nicht, die App bucht ihn ebenfalls als Zug mit 0 Punkten.
- **Wer den letzten Stein legt, bekommt 6 Punkte.** Das Spiel endet sofort.
- **Es beginnt, wer die meisten passenden Steine hat**, nicht der zuerst
  eingetragene Name. Danach geht es im Uhrzeigersinn weiter.

## Bedienung

### Neues Spiel

- Namen in Sitzreihenfolge eintippen, frühere Namen als Pillen zum Antippen.
- Jeder Spieler bekommt einen Stein als Zeichen: eigene Farbe und eigene Form.
  So bleibt er auch bei Farbschwäche erkennbar.
- Die Reihenfolge lässt sich am Griff vor dem Namen ziehen, auch vor einer
  Revanche. Farbe und Form gehören zum Platz, nicht zur Person.
- 2 bis 6 Spieler. Die Anleitung sagt 2 bis 4, es gibt aber sechs Farben.
- Zum Schluss: „Wer fängt an?“ antippen.

### Spielen

    Runde 3   ( Spiel beenden und Endpunkte zählen )   Ton
    -----------------------------------
    ● Anna    ||||/ ||||/ ||||/ ||   17
    ◆ Ben     ||||/ ||||/ |||        13
    ■ Clara   ||||/ ||||/ ||||       14
    -----------------------------------
    ◆ Ben ist dran             ( Rückgängig )

    ||||/ ||||/ ||||/ |       4 + 12      16

    (        2        )  (        3        )
    (        4        )  (        5        )
    (             Qwirkle  12              )
    (                Fertig                )

- Jede Reihe ein Tipp. Die Striche erscheinen sofort, in Fünferbündeln.
- Jede Punktetaste klopft und tickt spürbar. Auf dem iPhone geht das nur über
  einen unsichtbaren Schalter unter dem Finger, Android vibriert.
- Eine Taste `+1` gab es bis zum 27.12.2026. Im Spiel hat sie niemand gebraucht.
- „0 Punkte“ steht für getauscht oder ausgesetzt. Der Knopf ist nur da, solange
  nichts eingetippt ist.
- „Spiel beenden“ steht oben, weit weg von „Fertig“, damit es niemand aus
  Versehen trifft.
- „Fertig“ bucht den Zug und ruft den Nächsten auf.
- „Rückgängig“ nimmt den letzten Tipp oder Zug zurück. Ältere Züge lassen sich im
  Verlauf korrigieren.

### Nachzügler

- „+ Mitspieler“ ist sichtbar, bis der erste Zug der zweiten Runde gebucht ist.
- Regel dahinter: Dran ist immer, wer die wenigsten Züge hat, in
  Sitzreihenfolge. Wer spät kommt, holt seinen Zug damit automatisch nach.

### Spielende

- „Letzter Stein gelegt“ bucht den Zug plus 6 Punkte und zeigt die Rangliste.
- Bei Gleichstand gibt es mehrere Sieger, die Anleitung regelt das nicht.
- „Revanche“ startet mit denselben Namen neu. Beendete Spiele stehen in einer
  Liste und sind löschbar.

## Gestaltung

- Dunkler Grund wie die Steine, leuchtende Farben nur für Spieler und Aktionen.
- Farben (Kontrast auf Stein-Schwarz `#17181C`, alle über 4,5 : 1):

  | Rot | Orange | Gelb | Grün | Blau | Lila |
  |---|---|---|---|---|---|
  | `#FF4B4B` | `#FF8A1F` | `#FFE11A` | `#2FCB62` | `#2E9BFF` | `#A97BFF` |
  | 5,4 | 7,5 | 13,5 | 8,3 | 6,1 | 5,9 |

- Alle Knöpfe als Pillen, mindestens 48 px hoch, unten in Daumenreichweite.
- Der aktive Spieler färbt den Eingabebereich. Man sieht vom Tisch aus, wer
  dran ist.
- Kurze Animation bei Strichen, größere beim Qwirkle. Aus, wenn das System
  „Bewegung reduzieren“ meldet.

## Deutsch und Englisch

- Die App startet in der Sprache des Handys: Deutsch auf deutschen, sonst Englisch.
  Umstellen geht in den Einstellungen, auch mitten im Spiel.
- Mit der Sprache wechseln auch Ansage, Stimmen, Datum, Impressum und QR-Karte.
- Ein Unterschied in den Regeln: Bei Gleichstand am Anfang beginnt laut deutscher
  Anleitung der Jüngste, laut englischer (MindWare) der Älteste.

## Ton und Sprache

**Empfehlung: die eingebaute Sprachausgabe des Handys (Web Speech API).**

| | Eingebaut | Piper im Browser |
|---|---|---|
| Download | nichts | rund 63 MB für die deutsche Stimme |
| Lizenzfolge | keine, MIT möglich | GPL-3.0 (piper1-gpl, espeak-ng) |
| Klang | je nach Gerät | überall gleich |
| Offline | mit lokal installierter Stimme | ja, nach dem Laden |

- Angesagt wird „Ben ist dran“, wahlweise auch der Punktestand.
- Pro Name gibt es „Anhören“ und eine optionale Schreibweise für die
  Aussprache.
- Töne entstehen per Web Audio im Code, also ohne Sounddateien und deren
  Lizenzen: ein eigenes Motiv pro Spieler, Fanfare für Qwirkle und Spielende.

**Klangprobe auf dem iPhone (2026-12-27, Safari 27.2, vom Home-Bildschirm noch
offen):**

- Ohne Stummschaltung klappt alles: Ton, Ansage und Ansage kurz nach dem Ton.
- Der Ton lässt Musik aus anderen Apps weiterlaufen, die Ansage stoppt sie. Eine
  Webseite kann das nicht steuern. WebKit hat es am 2026-11-07 geändert (Bug
  218815). Welche iOS-Version das enthält, ist offen.
- Mit Stummschaltung bleibt die Ansage stumm, auch beim Versuch, sie zu
  übergehen. In der App am selben Tag bestätigt. Nur der Ton ließe sich
  übergehen.

**Android (2026-12-27, Emulator mit Android 14 und Chrome 113):** Ansage,
Offline-Kopie und Installation funktionieren. Ob die Ansage dort Musik
unterbricht, ist noch nicht auf einem echten Gerät geprüft.

**Entscheidung:** Die App beachtet die Stummschaltung und übergeht sie nicht. Es
gibt einen Schalter mit „Ton und Ansage“, „Nur Ton“ und „Kein Ton“, dazu den
Hinweis auf Stummschaltung und Musik.

## Technik

- HTML, CSS und JavaScript-Module ohne Framework und ohne Build-Schritt.
- Speicherung in `localStorage`, mit Versionsnummer für spätere Änderungen.
  Gespeichert werden nur Spieler und Züge, alles andere wird daraus berechnet.
  Dadurch sind Zurück und Korrigieren einfach.
- Service Worker für Offline. Eine neue Version wird nie mitten im Spiel aktiv.
- Bildschirm bleibt im Spiel an (Wake Lock, auf dem iPhone ab iOS 18.4).
- Keine fremden Server, keine Statistik. Schrift ist die runde Systemschrift.
- Tests mit `node:test` und Playwright. Die Beispiele aus der Anleitung sind
  Testfälle: 2+2=4, 4+3=7, 4+2=6, 3+2+12=17, 4+2+4+4=14.

## Hosting

- GitHub Actions testet und veröffentlicht bei jedem Push auf `main`.
- `quirk.patrick-banholzer.de`, CNAME auf `banholzer.github.io`. Reihenfolge: erst die Domain in GitHub Pages
  eintragen, dann den DNS-Eintrag setzen.
- **Die Domain muss vor dem ersten echten Spiel feststehen.** Gespeicherte
  Spiele hängen an der Adresse und ziehen bei einem Wechsel nicht mit um.
- Lizenz MIT. Käme später Piper dazu, würde die App auf GPL-3.0 wechseln.

## Etappen

| | Inhalt | Fertig, wenn |
|---|---|---|
| 1 | Repo, Pages, Domain, Klangprobe | Gong und Name auf dem iPhone getestet: im Browser, vom Home-Bildschirm, mit und ohne Stummschaltung |
| 2 | Klickbarer Entwurf aller Ansichten | Aussehen und Bedienung freigegeben |
| 3 | Spielkern: Zählen, Nachzügler, Zurück, Korrigieren, Spielende, Speichern | Tests grün, ein ganzes Spiel übersteht Schließen und Neuladen |
| 4 | Ton, Sprache, Einstellungen | Ansage stimmt auf dem iPhone |
| 5 | Installation, Offline, Spieleliste, Feinschliff | Ein echter Spieleabend ohne Papier |

## Entschieden

- **Ansage:** nur die eingebaute Stimme, mit wählbarem Klang. Namen selbst
  einzusprechen ist nicht gewünscht.
- **Name:** „Quirk“, unter `quirk.patrick-banholzer.de`. „Qwirkle“ ist eine
  Marke und steht nur im Zusatz „Punktezähler für Qwirkle, inoffiziell“. Kein
  Logo, keine Fotos der Anleitung.
- **Repo:** öffentlich als `banholzer/quirk`, Lizenz MIT, Commits mit der
  noreply-Adresse von GitHub.
