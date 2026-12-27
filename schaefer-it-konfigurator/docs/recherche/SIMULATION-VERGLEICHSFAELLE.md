# Vergleichsfälle und Rechenverfahren für den Luftsimulator

Stand: 27.12.2026. Alle Quellen am 26. oder 27.12.2026 abgerufen. Zweck: `planer/kern/luft/` gegen veröffentlichte Werte prüfen und das Verfahren mit Literatur begründen.

**Kennzeichnung der Zahlen**

| Zeichen | Bedeutung |
|---|---|
| T | steht als Zahl in Tabelle oder Text der Quelle |
| D | von uns aus einem Diagramm oder maßstäblichen Bild abgelesen, Genauigkeit angegeben |
| C | eigene Rechnung |
| U | unsicher oder Empfehlung ohne direkten Beleg |

## 1. Empfohlene Reihenfolge

| Nr. | Fall | prüft | Aufwand | Zielwert |
|---|---|---|---|---|
| 1 | Energiebilanz (Kap. 2.1) | Wärme- und Massenerhaltung | klein | Abweichung unter 1 % (U) |
| 2 | Kanalströmung (2.2) | Reibung, Druckgefälle | klein | laminar unter 2 %, turbulent unter 15 % (U) |
| 3 | Nischenströmung (2.4) | Auftrieb | klein | Nu bis 5 % bei Ra 10⁴ und 10⁵ (U) |
| 4 | Fall E, Raum mit Deckenstrahl | Turbulenz, Umlaufströmung | mittel | Abweichung im Mittel unter 0,1 · u0 (U) |
| 5 | **Fall A, 10 Schränke mit Doppelboden** | ganzer Serverraum, Rückströmung | mittel | im Mittel unter 1,3 K zu den drei Rechnungen |
| 6 | **Fall B, Raum mit Messwerten** | ganzer Serverraum, Hartboden | mittel | hinten im Mittel unter 2 K, vorn unter 1 K (U) |
| 7 | Fall D, großer Raum | Zielwerte aus der Literatur | nur Statistik | 85 bis 88 % der Eintritte innerhalb 1,4 K |

Fall A und B sollten als feste Tests im Repository liegen. Fall 1 bis 3 laufen in Sekunden und gehören in `npm test`.

## 2. Analytische Fälle

### 2.1 Energiebilanz

`T Rückluft = T Zuluft + P / (ρ · cp · V Zuluft)`, unabhängig von der Aufstellung, wenn Wände dicht und adiabat sind.

| Fall | P | V Zuluft | T Zuluft | ρ, cp | T Rückluft (C) |
|---|---|---|---|---|---|
| Fall A | 20.000 W | 1,134 m³/s | 15,85 °C | 1,23 und 1.010 | **30,05 °C** |
| Fall B | 43.433 W | 4,44 m³/s (D) | 19,85 °C | 1,2 und 1.004,4 | **28,0 °C** |

### 2.2 Kanal zwischen zwei Platten

h = Plattenabstand, U = mittlere Geschwindigkeit.

| Bereich | Formel | Beispiel (C), Luft 20 °C |
|---|---|---|
| laminar, Re = U·h/ν unter etwa 1.400 (U) | `dp/dx = 12 · μ · U / h²`, `u max = 1,5 · U` (Lehrbuch, C) | h 20 mm, U 0,5 m/s: Re 661, 0,270 Pa/m |
| turbulent, Re über 3.000 | `Cf = 0,073 · Re^−0,25`, `dp/dx = Cf · ρ · U² / h` [1] | h 0,5 m, U 2 m/s: Re 66.100, Cf 0,00455, 0,043 Pa/m |
| Wandgesetz | `u+ = ln(8,6 · y+) / 0,417` [2] | y+ 30: u+ 13,3 |

Das turbulente Beispiel entspricht einem Doppelboden mit 0,5 m Höhe. Das Reibungsgefälle ist winzig. Druckunterschiede unter dem Boden entstehen also durch Staudruck und Umlenkung, nicht durch Reibung.

### 2.3 Freistrahl ohne Temperaturunterschied

| Strahl | Abnahme auf der Achse | Streuung | Quelle |
|---|---|---|---|
| rund, Durchmesser d | `u/u0 = 5,8 · d/x` | 5,0 bis 6,06 | [3] (5,4 / 5,8 / 6,06), [4] (5) |
| eben, Schlitzhöhe H | `u/u0 = 2,5 · √(H/x)` | 2,4 bis 2,6, aus Ku 0,174 bis 0,147 mit `(u0/u)² = Ku · x/H` | [5] |

Ohne virtuellen Ursprung gültig ab etwa x = 10·d oder 20·H (U). Öffnungswinkel des runden Strahls 11,8° je Seite, die Luftmenge wächst linear mit dem Abstand. [4]

| Prüfwerte (C) | x = 10 d | 20 d | 30 d | x = 20 H | 40 H |
|---|---|---|---|---|---|
| u/u0 | 0,58 | 0,29 | 0,19 | 0,56 | 0,40 |

### 2.4 Nischenströmung (beheizte und gekühlte Wand)

Quadrat, linke Wand warm, rechte kalt, oben und unten adiabat, Pr 0,71. Werte T aus de Vahl Davis 1983 [6]. Geschwindigkeiten bezogen auf a/L.

| Ra | Nu mittel | Nu max | u max (Höhe z/L) | w max (Ort x/L) |
|---|---|---|---|---|
| 10³ | 1,118 | 1,505 | 3,649 (0,813) | 3,697 (0,178) |
| 10⁴ | 2,243 | 3,528 | 16,178 (0,823) | 19,617 (0,119) |
| 10⁵ | 4,519 | 7,717 | 34,73 (0,855) | 68,59 (0,066) |
| 10⁶ | 8,800 | 17,925 | 64,63 (0,850) | 219,36 (0,0379) |

Den Fall ohne Turbulenzmodell und dimensionslos rechnen. Bei echter Luft mit 10 K Unterschied wäre die Kante bei Ra 10⁶ nur 10 cm lang (C).

Turbulent, als Zusatz: hohe schmale Höhle 2,18 × 0,076 × 0,52 m, ΔT 19,6 und 39,9 K, Ra 0,86 und 1,43 · 10⁶, Nu 5,85 und 7,57. T [7]

### 2.5 Auftriebsfahne über einer Wärmequelle

`V = kv · Q^(1/3) · (z + zv)^(5/3)` mit V in m³/s, Q in W (nur Konvektion), z in m.

| Quelle | kv |
|---|---|
| Kofoed und Nielsen 1990 | 0,0051 [9] |
| Bandbreite aus acht Arbeiten | 0,0040 bis 0,0082 [8] |

| Prüfwerte (C), zv = 0 | 1,0 m | 1,5 m | 2,0 m |
|---|---|---|---|
| 1 kW, kv 0,0051 | 184 m³/h | 361 | 583 |
| 1 kW, kv 0,0080 | 288 m³/h | 566 | 914 |
| 3 kW, kv 0,0051 | 265 m³/h | 520 | 841 |

Der virtuelle Ursprung zv liegt je nach Quelle beim Ein- bis Dreifachen des Quellendurchmessers. [8]. Der Fall eignet sich nur für die Größenordnung.

## 3. Fall A: Kleiner Serverraum, drei Rechenverfahren

de Boer u. a. 2018 [10]. Vollständige Geometrie, keine Messung, dafür drei unabhängige Rechnungen (Finite Volumen mit OpenFOAM, Finite Elemente mit COMSOL, Lattice Boltzmann).

### 3.1 Aufbau (T)

Koordinaten in m, x quer, y lang, z ab Oberkante Doppelboden.

| Teil | x | y | z |
|---|---|---|---|
| Raum | 0 bis 4,8 | 0 bis 6,0 | 0 bis 2,8 |
| Hohlraum | 0 bis 4,8 | 0 bis 6,0 | 0,4 m hoch, Platten 0,1 m dick |
| Reihe links, 5 Schränke 0,6 × 1,0 × 2,0 | 0,8 bis 1,8 | 0,6 bis 3,6 | 0 bis 2,0 |
| Reihe rechts, 5 Schränke | 3,0 bis 4,0 | 0,6 bis 3,6 | 0 bis 2,0 |
| Kaltgang, Boden ganz offen, kein Gitter | 1,8 bis 3,0 | 0,6 bis 3,6 | 0 |
| Klimagerät | 1,4 bis 3,4 | 5,0 bis 6,0 | 0 bis 1,8 |

| Randbedingung | Wert |
|---|---|
| Zuluft | aus dem Klimagerät nach unten in den Hohlraum, gleichmäßig, 1,134 m³/s, 15,85 °C (289 K) |
| Rückluft | Oberseite des Klimageräts, Druck 0 |
| Wände | adiabat |
| Stoffwerte | ρ 1,23 kg/m³, cp 1.010 J/(kg K), β 3,43 · 10⁻³ 1/K, Pr turbulent 0,9 |
| Schrank | untere und obere Hälfte getrennt, je 0,6 × 1,0 m Fläche. Vorn Luft hinein, hinten hinaus |
| Temperatur hinten | Mittel der Temperatur vorn + P / (ρ · cp · V) |
| Luftmenge | 4 kW 0,221 m³/s, 2 kW 0,133, 1 kW 0,083, 0 kW geschlossen |

Die Geräte ziehen zusammen 1,417 m³/s (C), das Klimagerät liefert nur 1,134. Die fehlenden 20 % kommen als warme Luft zurück. Genau das soll der Fall zeigen.

### 3.2 Leistung und Eintrittstemperatur

Leistung T, Temperaturen in °C D (±0,2 K, Bild 15). Platz 1 ist am weitesten vom Klimagerät entfernt (y 0,6 bis 1,2), Platz 5 am nächsten. „–“ nicht ablesbar.

| Nr. | Ort | kW | FVM | FEM | LBM | Mittel (C) |
|---|---|---|---|---|---|---|
| 1 | links unten 1 | 2 | 15,8 | 16,0 | 16,9 | 16,2 |
| 2 | links unten 2 | 1 | 15,8 | 16,2 | 17,0 | 16,3 |
| 3 | links unten 3 | 2 | 15,9 | 15,9 | 17,0 | 16,3 |
| 4 | links unten 4 | 0 | – | 18,5 | 19,5 | 19,0 |
| 5 | links unten 5 | 1 | 19,4 | 19,5 | 17,9 | 18,9 |
| 6 | links oben 1 | 0 | – | 22,7 | 25,0 | 23,9 |
| 7 | links oben 2 | 1 | 22,6 | 22,7 | 23,7 | 23,0 |
| 8 | links oben 3 | 2 | 23,0 | 25,1 | 26,2 | 24,8 |
| 9 | links oben 4 | 0 | – | 28,4 | 29,5 | 29,0 |
| 10 | links oben 5 | 1 | 26,4 | 26,9 | 27,9 | 27,1 |
| 11 | rechts unten 1 | 0 | – | 16,1 | 18,0 | 17,1 |
| 12 | rechts unten 2 | 2 | 15,8 | 15,9 | 16,9 | 16,2 |
| 13 | rechts unten 3 | 1 | 15,9 | 16,3 | 16,7 | 16,3 |
| 14 | rechts unten 4 | 0 | – | 18,1 | 19,5 | 18,8 |
| 15 | rechts unten 5 | 0 | – | 20,0 | 20,4 | 20,2 |
| 16 | rechts oben 1 | 4 | 23,4 | 22,7 | 24,7 | 23,6 |
| 17 | rechts oben 2 | 0 | – | 23,7 | 22,2 | 23,0 |
| 18 | rechts oben 3 | 1 | 23,0 | 25,1 | 25,2 | 24,4 |
| 19 | rechts oben 4 | 1 | 26,0 | 27,3 | 29,1 | 27,5 |
| 20 | rechts oben 5 | 1 | 26,5 | 27,1 | 28,6 | 27,4 |

Summe 20 kW. Mittlere Abweichung zwischen den Verfahren T: 0,53 K (FVM zu FEM), 0,76 K (FEM zu LBM), 1,27 K (FVM zu LBM), einzelne Punkte bis etwa 4 K. Netze: 1,30 Mio. Zellen (FVM), 0,75 Mio. Punkte (LBM).

**Bewertung für uns:** Mittlere Abweichung zum Mittelwert unter 1,3 K = so gut wie die Verfahren untereinander. Muster muss stimmen: unten kalt, oben warm, am Klimagerät am wärmsten.

## 4. Fall B: Raum mit Messwerten

Wibron, Ljung, Lundström 2018 [11], frei nutzbar (CC BY). Nachrechnung mit gleichen Randwerten: [12].

### 4.1 Aufbau

Raum 5,084 × 6,484 × 3,150 m, Hartboden (T). Zwei Reihen zu je 5 Schränken, dazwischen ein Warmgang mit Tür am Ende, oben offen (T). Vier Klimageräte, Zuluft vorn unten, Rückluft oben (T).

Die Lage der Teile steht nicht als Tabelle in der Quelle. Sie ist aus dem maßstäblichen Bild abgelesen (D, ±3 cm):

| Teil | x | y |
|---|---|---|
| Klimageräte C2 und C1 | 0,60 bis 1,83 und 2,24 bis 3,46 | 0 bis 0,61 |
| Klimageräte C4 und C3 | wie C2 und C1 | 5,88 bis 6,48 |
| Reihe R6 bis R10 (R6 an der Wand x = 0) | 0 bis 3,0 | 1,79 bis 2,79 |
| Warmgang | 0 bis 3,0 | 2,79 bis 3,69 |
| Reihe R5 bis R1 (R5 an der Wand x = 0) | 0 bis 3,0 | 3,69 bis 4,69 |
| Schaltschrank | 4,78 bis 5,08 | 0,60 bis 2,40 |
| USV | 4,48 bis 5,08 | 3,64 bis 4,69 |

| Öffnung (D) | Breite × Höhe | Unterkante |
|---|---|---|
| Schrank vorn und hinten | 0,45 × 1,60 m = 0,72 m² | 0,06 m |
| Schrank R6 | 0,45 × 0,57 m | 0,48 m |
| Schrank R5 | 0,44 × 0,17 m | 0,08 m |
| Klimagerät Zuluft | 1,01 × 1,81 m = 1,82 m² | 0,08 m |

Höhen: Schrank 2,15 m, Klimagerät 2,56 m (D). Gegenprobe: Aus den Temperaturen der Nachrechnung [12] folgt eine Schranköffnung von 0,71 m² (C).

### 4.2 Randbedingungen (T)

| Klimagerät | Zuluft m/s | Zuluft °C |
|---|---|---|
| C1 | 0,61 | 19,7 |
| C2 | 0,62 | 20,0 |
| C3 | 0,59 | 19,8 |
| C4 | 0,62 | 19,9 |

| Schrank | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 | R9 | R10 |
|---|---|---|---|---|---|---|---|---|---|---|
| m/s | 0,40 | 0,46 | 0,47 | 0,45 | 0,26 | 0,41 | 0,38 | 0,43 | 0,42 | 0,39 |
| W | 5.180 | 5.194 | 5.161 | 5.152 | 0 | 1.762 | 5.194 | 5.266 | 5.326 | 5.198 |

Summe 43.433 W. Zuluft 4,44 m³/s, Schränke 2,57 m³/s (C aus D): deutlicher Luftüberschuss, wenig Rückströmung.

### 4.3 Messwerte

Temperatur in °C in 1,09 m Höhe, D aus Bild 6, Fühler ±1 °C:

| | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 | R9 | R10 |
|---|---|---|---|---|---|---|---|---|---|---|
| hinten gemessen | – | 34,5 | 35,0 | 33,7 | – | – | 35,9 | 34,2 | 35,1 | 34,8 |
| hinten CFD der Autoren | 34,8 | 32,8 | 32,3 | 32,8 | 19,8 | 33,9 | 35,5 | 33,9 | 34,4 | 35,1 |

Vorn überall 20,1 bis 20,2 °C.

Geschwindigkeit in m/s, D aus Bild 7 (±0,02):

| Linie | x, y | 0,5 m | 1,0 m | 1,5 m | 2,0 m |
|---|---|---|---|---|---|
| L1 | 1,42 / 2,97 | 0,48 | 0,70 | 0,91 | – |
| L2 | 2,06 / 3,53 | 0,50 | 0,67 | 0,96 | – |
| L3 | 2,63 / 2,97 | 0,49 | 0,56 | 0,67 | – |
| L4 | 3,23 / 3,24 | 0,25 | 0,27 | 0,14 | 0,18 |
| L5 | 0,94 / 1,21 | 0,47 | 0,52 | 0,55 | 0,15 |

### 4.4 Erkenntnisse der Autoren

- Ohne Auftrieb wird es falsch (Archimedes-Zahl etwa 2,7).
- Das k-ε-Modell trifft Bereiche mit wenig Luftbewegung schlecht. Hinter den Schränken sind alle Modelle ähnlich.
- L1 und L2 rechnen auch die Autoren zu niedrig. 10 bis 15 cm weiter in Gangmitte passt es. Einzelne Punkte nicht überbewerten.
- Schrank als Kasten mit Luftmenge und Wärme reicht für den Raum.
- Netz 1,49 Mio. Zellen, höchstens 8 cm.

## 5. Weitere Fälle

### 5.1 Fall C: Sehr kleiner Raum mit Reihenkühler

Kuzay u. a. 2022 [13], Daten CC BY 4.0. Passt zu unserem Reihen- und Seitenkühler.

| Angabe | Wert |
|---|---|
| Raum | 2,79 × 2,82 × 2,49 m |
| Schränke | 4 Stück 0,6 × 1,0 m, 42 HE |
| Reihenkühler in der Reihe | 0,42 × 0,773 × 2,06 m, 0,812 m³/s, 20,97 °C |
| IT-Last | rund 2 kW, Verteilung je Höheneinheit in der Quelle |
| Zuluft / Rückluft gemessen (C aus Messreihen) | 20,97 / 25,14 °C bei offener Tür, 25,59 °C bei geschlossener Tür |
| Abluft Schrank 3 | HE 20 bis 32: 23,7 bis 25,8 °C, HE 34 bis 38: 31,2 bis 34,1 °C, HE 40 bis 42: 27,4 bis 28,6 °C (C) |
| Fehler der Autoren | im Mittel 0,5 °C, höchstens 1,1 bis 1,6 °C |

**Vorbehalt:** Die gemessene Kühlleistung liegt bei rund 4 kW, also doppelt so hoch wie die IT-Last (C). Der Raum nimmt offenbar Wärme von außen auf. Nur für das Muster verwenden, nicht für die Bilanz.

### 5.2 Fall D: Großer Raum mit Doppelboden (Zielwerte)

Han u. a. 2021 [14], Volltext in der Dissertation [15].

| Angabe | Wert (T) |
|---|---|
| Raum | 30,5 × 22,6 × 3,4 m, 151 Schränke, 344 kW |
| Luft | 152.000 m³/h, 183 Bodenplatten 0,61 × 0,61 m mit 25 % freier Fläche |
| Rückluft | Zwischendecke, 42 Platten mit 83 % |
| Netz | 0,15 m |
| Luftmenge je Platte | 95,1 % der Platten innerhalb 5 % der Messung |
| Eintrittstemperatur innerhalb 1,4 K der Messung | schnelles Verfahren 88,0 %, klassisches CFD 85,9 % |
| Rechenzeit | 1,07 Minuten auf der Grafikkarte gegen 65,6 Minuten |

Das ist der beste Beleg, dass ein grobes schnelles Verfahren für die Planung genügt.

### 5.3 Fall E: Raum mit Deckenstrahl, ohne Wärme

IEA Annex 20, 2D-Test von Nielsen 1990 [16]. Höhe H 3,0 m, Länge 9,0 m, Zuluftschlitz oben links h 0,168 m, Auslass unten rechts t 0,48 m, u0 0,455 m/s, Re 5.000, Turbulenzgrad 4 %, ν 15,3 · 10⁻⁶ m²/s.

Gemessen u/u0, y ab Decke (T):

| y/H bei x = H | u/u0 | y/H bei x = 2H | u/u0 |
|---|---|---|---|
| 0,024 | 0,768 | 0,010 | 0,591 |
| 0,044 | 0,782 | 0,036 | 0,635 |
| 0,063 | 0,753 | 0,067 | 0,615 |
| 0,088 | 0,628 | 0,097 | 0,550 |
| 0,109 | 0,504 | 0,166 | 0,403 |
| 0,147 | 0,342 | 0,282 | 0,179 |
| 0,187 | 0,231 | 0,422 | 0,041 |
| 0,295 | 0,075 | 0,498 | −0,032 |
| 0,424 | −0,007 | 0,642 | −0,158 |
| 0,507 | −0,043 | 0,776 | −0,248 |
| 0,653 | −0,098 | 0,878 | −0,286 |
| 0,793 | −0,113 | 0,944 | −0,317 |
| 0,885 | −0,121 | 0,960 | −0,322 |
| 0,952 | −0,114 | 0,974 | −0,309 |

| Unter der Decke, y = h/2: x/H | 0,18 | 0,49 | 1,00 | 1,51 | 2,00 | 2,40 | 2,68 | 2,80 |
|---|---|---|---|---|---|---|---|---|
| u/u0 | 1,066 | 0,976 | 0,825 | 0,716 | 0,644 | 0,565 | 0,388 | 0,071 |

| Über dem Boden, y = H − h/2: x/H | 1,01 | 1,51 | 2,02 | 2,19 | 2,52 | 2,80 | 2,98 |
|---|---|---|---|---|---|---|---|
| u/u0 | −0,094 | −0,202 | −0,320 | −0,321 | −0,252 | −0,067 | 0,225 |

Mit Kühlluft löst sich der Strahl ab Archimedes-Zahl 0,02 vor der Rückwand ab. [16]. Das Nullgleichungsmodell trifft diesen Fall laut [17] ordentlich, k-ε etwas besser, ohne Turbulenzmodell schlecht.

### 5.4 Wirkung von Blenden und Undichtheiten

| Vergleich | Wert | Quelle |
|---|---|---|
| 8 Schränke, Warmgang eingehaust: mit allen Blenden 21,3 °C, mit 60 % der Blenden 22,3 °C im Mittel | Streuung 0,6 gegen 2,3 K | [18] |
| Undichtheit Doppelboden, Platten normal verteilt | 14,5 bis 16 % | [19] |
| Schrank im Kaltgang mit Einhausung, vorbeiströmende Luft | bis 20 % | [20] |

### 5.5 Geprüft und nicht empfohlen

| Arbeit | Grund |
|---|---|
| Meng, Zhou u. a. 2020, Energy 196, 117080 [21]: Raum 14,5 × 7,5 × 3 m, 15 Schränke, 22 Platten mit 39 %, 16.030 m³/h | nur 1,78 kW Last, Temperaturunterschied 0,33 K. Für Wärme ohne Aussage |
| Sjölund u. a. (Lattice Boltzmann, Rechenzentrum in Betrieb) [22] | Abweichung 1 K unten, 2 K Mitte, 4 K oben. Geometrie nicht vollständig. Nützlich als Maßstab: oben im Schrank sind alle Verfahren schlechter |

## 6. Empfohlenes Rechenverfahren

### 6.1 Kurzfassung

| Baustein | Empfehlung | Beleg |
|---|---|---|
| Gleichungen | inkompressibel, Auftrieb nach Boussinesq, zeitlich bis zum stationären Zustand | [15] |
| Zeitschritt | Transport und Reibung zusammen mit Upwind-Schema, danach Druckkorrektur (Fast Fluid Dynamics) | [15] |
| Zellgröße | 0,15 m für die Vorschau, 0,10 m für das Ergebnis, an Schränke und Platten angepasst | 0,15 m: [15], [11] zitiert VanGilder und Zhang 2008. 0,10 m: U |
| Turbulenz | Nullgleichungsmodell nach Chen und Xu | [17] |
| Schränke | Kasten mit Luftmenge vorn und hinten, Wärme als Temperatursprung | [10], [11] |
| Wände | adiabat, Fall mit Außenwand später | [10] |

Zellenzahl für einen Raum 8 × 6 × 3 m (C): 43.000 bei 0,15 m, 144.000 bei 0,10 m. Das ist im Web Worker machbar (U, muss gemessen werden).

### 6.2 Turbulenzmodelle im Vergleich

| Modell | Formel | Stärken und Schwächen | Quelle |
|---|---|---|---|
| **Chen und Xu 1998** | `ν_t = 0,03874 · |u| · l`, l = Abstand zur nächsten festen Fläche, Pr turbulent 0,9 | für Räume gemacht, mindestens zehnmal schneller als k-ε | Formel [17], Tempo [23] |
| Chen und Xu mit Wandfunktion | erste Zelle an der Wand nach Spalding | etwas genauer an Boden und Decke | [17] |
| LVEL | `y+ = u+ + (1/E) · (e^(K·u+) − 1 − K·u+ − (K·u+)²/2 − (K·u+)³/6 − (K·u+)⁴/24)`, `ν+ = 1 + (K/E) · (e^(K·u+) − 1 − K·u+ − (K·u+)²/2 − (K·u+)³/6)`, K 0,417, E 8,6, `|u|·l/ν = u+ · y+` mit Newton lösen | gut in engen Kanälen und Gehäusen, in großen Räumen weniger geeignet | Formel [2], Urteil [17] |
| Mischungsweg | `ν_t = l_m² · |∂u/∂n|`, l_m etwa 0,4 · Wandabstand | braucht Geschwindigkeitsgefälle, empfindlich auf grobem Netz (U) | [24] |
| feste Wirbelviskosität | `ν_t = 100 · ν` | einfach, in einem Doppelbodenmodell mit Erfolg genutzt | [25] |

**Vorschlag:** Chen und Xu als Standard. LVEL für das Innere von Schränken und Kanälen. Beide brauchen denselben Wandabstand.

Vergleichswerte ν_t/ν (C):

| u·l/ν | 100 | 1.000 | 5.000 | 16.500 |
|---|---|---|---|---|
| Chen und Xu | 3,9 | 39 | 194 | 639 |
| LVEL (ν+) | 2,2 | 25 | 112 | 329 |

**Wandabstand für alle Zellen:** einmal je Geometrie `∇²φ = −1` mit φ = 0 an festen Flächen lösen, dann `l = −|∇φ| + √(|∇φ|² + 2·φ)`. Nahe an Wänden genau, in Raummitte etwas daneben. [26]

### 6.3 Schränke, Lochbleche, Undichtheiten

- **Schrank:** `T hinten = T vorn (Mittel) + P / (ρ · cp · V)`. In mindestens zwei Höhenzonen teilen (Fall A), besser je Gerät oder je 6 HE (U).
- **Luftmenge** aus dem Gerät oder 125 cfm/kW = 212 m³/h je kW. [15]
- **Lochplatte im Boden:** Druckverlust mit f aus der freien Fläche β, siehe [NORMEN-UND-RECHENWERTE.md](NORMEN-UND-RECHENWERTE.md), Kapitel 2.5. Dazu ein Impuls über der Platte, weil die Luft in den Löchern schneller ist: `F = V² / (A² · h) · (1/β − 1)` je Volumen und Dichte, verteilt auf h = 0,15 m. [15]
- **Hohlraum:** eigenes Netz mit Druck und Plattenverlust. So trafen 95 % der Platten die Messung auf 5 %. [14] [25]
- **Undichtheit Doppelboden:** 15 % der Zuluft gleichmäßig über den Boden verteilt, einstellbar. [19]
- **Offene Höheneinheiten:** Spalt je HE zulassen, Druckverlust Einlauf 0,5 und Auslauf 1,0 mal Staudruck. [20]
- **Einhausung:** 10 % Undichtheit als Vorgabe, Bereich 3 bis 20 %. [20]

### 6.4 Prüfungen, die der Löser selbst ausgeben sollte

| Prüfung | Grenze (alle U) |
|---|---|
| Massenbilanz | unter 0,1 % der Zuluft |
| Wärmebilanz: Rückluft gegen Formel 2.1 | unter 1 % der Leistung |
| Eintrittstemperaturen ändern sich zwischen zwei Prüfungen | unter 0,05 K |
| keine Temperatur unter der Zuluft | Verstoß = Abbruch |

Im Ergebnis immer zeigen: Netzweite, Modell, Restfehler und der Satz „Näherung für die Planung, typische Abweichung 1 bis 2 K, oben im Schrank bis 4 K“. Die Zahlen stützen sich auf Fall A, Fall D und [22].

## 7. Quellen

Abruf jeweils 26. oder 27.12.2026.

1. Tsukahara u. a., „DNS of turbulent channel flow at very low Reynolds numbers“, Gl. 4 (Dean 1978): https://arxiv.org/pdf/1406.0248
2. CHAM, PHOENICS Encyclopaedia, „LVEL“: http://www.cham.co.uk/phoenics/d_polis/d_enc/turmod/enc_t312.htm
3. „Numerical Study of Trailing and Leading Vortex Dynamics in a Forced Jet with Coflow“ (Tabelle mit Messwerten von Wygnanski, Hussein, Panchapakesan): https://arxiv.org/pdf/2101.08749
4. Cushman-Roisin, „Environmental Fluid Mechanics“, Kapitel 9, Dartmouth College: https://cushman.host.dartmouth.edu/books/EFM/chap9.pdf
5. Deo u. a., ebener Freistrahl, 16. Australasian Fluid Mechanics Conference, Tabelle 1: https://people.eng.unimelb.edu.au/imarusic/proceedings/16/Deo.pdf
6. de Vahl Davis, 1983, Tabelle V: https://elearning.univ-bejaia.dz/mod/resource/view.php?id=71697
7. ERCOFTAC Wiki, UFR 4-10 (Betts und Bokhari): https://kbwiki.ercoftac.org/w/index.php/UFR_4-10_Test_Case
8. Popiolek u. a., Auftriebsfahnen, AIVC 12034: https://www.aivc.org/sites/default/files/airbase_12034.pdf
9. Kofoed und Nielsen, AIVC 4254: https://www.aivc.org/sites/default/files/airbase_4254.pdf
10. de Boer, Johns, Delbosc u. a., „Three computational methods for analysing thermal airflow distributions in the cooling of data centers“, Int. J. Numer. Methods Heat Fluid Flow 28 (2018) 271-288: https://eprints.whiterose.ac.uk/id/eprint/126518/
11. Wibron, Ljung, Lundström, „Computational Fluid Dynamics Modeling and Validating Experiments of Airflow in a Data Center“, Energies 11 (2018) 644: https://www.mdpi.com/1996-1073/11/3/644
12. SimScale, „Validation Case: Airflow in a Data Center“: https://www.simscale.com/docs/validation-cases/validation-case-airflow-in-a-data-center/
13. Kuzay u. a., „Numerical and experimental dataset for a retrofitted data center“, Data in Brief, 2022: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9508504/ , Daten: DOI 10.5281/zenodo.19735846
14. Han, Tian, VanGilder, Zuo, Faulkner, „An open source fast fluid dynamics model for data center thermal management“, Energy and Buildings 230 (2021) 110599 (gelesen über [15])
15. Xu Han, Dissertation, University of Colorado Boulder, 2020: https://scholar.colorado.edu/downloads/t148fj19p
16. Aalborg University, „Two-Dimensional Benchmark Test“ (Nielsen 1990) mit Messwerten: https://en.build.aau.dk/web/cfd-benchmarks/two-dimensional-benchmark-test
17. US-Patent 10,617,038 B2, „Zero-equation turbulence models for large electrical and electronics enclosure applications“ (Text per OCR gelesen): https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10617038
18. Schneider Electric Blog, 2019: https://blog.se.com/datacenter/2019/04/25/results-are-in-our-study-measuring-the-different-levels-of-data-center-air-containment
19. Tradat u. a., Journal of Electronic Packaging 144 (2022) 031015: https://par.nsf.gov/servlets/purl/10338808
20. Tatchell-Evans u. a., Applied Energy 186 (2017) 457-469: https://eprints.whiterose.ac.uk/101005/11/1-s2.0-S0306261916303968-main.pdf
21. Meng, Zhou u. a., „Optimization of the thermal environment of a small-scale data center in China“, 2020: https://centaur.reading.ac.uk/88862/
22. Sjölund u. a., Lattice-Boltzmann-Rechnung eines Rechenzentrums, Tabelle II: https://eprints.whiterose.ac.uk/182218/1/conference_sicsnorth.pdf
23. Chen und Xu, „A zero-equation turbulence model for indoor airflow simulation“, Energy and Buildings 28 (1998) 137-144, Auszug: https://aivc.org/sites/default/files/airbase_11624.pdf
24. CHAM, PHOENICS Encyclopaedia, Abschnitt 3.1.3 „The Prandtl mixing-length model“: http://www.cham.co.uk/phoenics/d_polis/d_enc/turmod/enc_t313.htm
25. Tian, VanGilder u. a., ASHRAE Transactions 125 (2019) 141-148: https://par.nsf.gov//servlets/purl/10180923
26. Wandabstand mit Differentialgleichungen, Gl. 3 und 4 (nach Spalding): https://arxiv.org/pdf/2111.09859

**Hinweis zu Patenten:** Quelle 17 ist ein erteiltes US-Patent. Das reine Modell von Chen und Xu ist 1998 veröffentlicht worden. Anspruch 1 des Patents betrifft die Mischform mit Wandfunktion in der ersten Zelle. Vor dem Einsatz dieser Mischform rechtlich prüfen lassen, das hier ist keine Rechtsauskunft.
