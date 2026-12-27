# Normen und Rechenwerte für den IT-Planer

Stand der Recherche: 27.12.2026. Alle Quellen wurden am 26. oder 27.12.2026 abgerufen.

**Belegklassen**

| Klasse | Bedeutung |
|---|---|
| **A** | Gesetz, amtliche Quelle, Normtext oder Originalveröffentlichung selbst gelesen |
| **B** | Zweitquelle gelesen, die eine Norm oder Messung wiedergibt (Hersteller, Fachzeitschrift, Prüfstelle) |
| **C** | eigene Rechnung aus belegten Werten |
| **U** | unsicher oder nicht belegt, im Werkzeug nur als änderbare Annahme verwenden |

Die meisten DIN- und VDE-Normen sind kostenpflichtig. Klasse B ersetzt deshalb nicht den Blick in die Norm vor der Ausführung. Das Werkzeug sollte Ergebnisse als „Hinweis für die Planung“ und nicht als Nachweis ausgeben.

## 1. Vorgabewerte auf einen Blick

| Annahme | Vorschlag | Begründung | Klasse | Quelle |
|---|---|---|---|---|
| `strompreis` bis 500 MWh/Jahr | 0,237 €/kWh | Nicht-Haushalte 20 bis 500 MWh, 1. Halbjahr 2026, vorläufig, ohne MwSt. | A | [10] |
| `strompreis` Durchschnitt | 0,176 €/kWh | alle Nicht-Haushalte, 1. Halbjahr 2026, vorläufig | A | [10] |
| `co2` | 352 g/kWh | Strommix 2025 (geschätzt), CO₂-Äquivalente ohne Vorketten | A | [9] |
| `zuluft` | 24 °C, Warnung außerhalb 18 bis 27 °C | empfohlener Bereich A1 bis A4 | A (Grenzen), U (24) | [1] |
| Luftmenge je kW | 301 m³/h bei ΔT 10 K, 251 bei 12 K, 215 bei 14 K | Energiebilanz | C | [40] |
| `usvGrad` | 0,95 | liegt zwischen den ENERGY-STAR-Mindestwerten für 20 und 100 kW (0,943 und 0,953) | C | [36] |
| Netzteil Titanium bei 50 % Last | 0,96 | 230 V, redundant | B | [35] |
| Undichtheit Doppelboden | 15 % der Luftmenge | Messung 14,5 bis 16 % bei normal verteilten Platten | A | [42] |
| Undichtheit Einhausung | 10 % (Bereich 3 bis 20 %) | Messwerte aus der Literatur | A | [43] |

Ein Raum mit 50 kW Dauerlast braucht 438 MWh im Jahr (C). Für die typischen Räume unserer Kunden passt also eher 0,237 als 0,176 €/kWh.

## 2. Raumklima und Zuluft

### 2.1 ASHRAE TC 9.9, Luftkühlung

Bezugspunkt ist immer die Luft am Eintritt der Geräte, nicht die Raumluft.

| Klasse | Temperatur | Feuchte untere Grenze | Feuchte obere Grenze | Klasse Beleg |
|---|---|---|---|---|
| empfohlen A1 bis A4 | 18 bis 27 °C | Taupunkt −9 °C | Taupunkt 15 °C und 60 % rF | A [1] |
| erlaubt A1 | 15 bis 32 °C | Taupunkt −12 °C und 8 % rF | Taupunkt 17 °C und 80 % rF | A [1] |
| erlaubt A2 | 10 bis 35 °C | Taupunkt −12 °C und 8 % rF | Taupunkt 21 °C und 80 % rF | A [1] |
| erlaubt A3 | 5 bis 40 °C | Taupunkt −12 °C und 8 % rF | Taupunkt 24 °C und 85 % rF | A [1] |
| erlaubt A4 | 5 bis 45 °C | Taupunkt −12 °C und 8 % rF | Taupunkt 24 °C und 90 % rF | A [1] |
| H1 (hohe Dichte), empfohlen | 18 bis 22 °C | | | A [2] |
| H1, erlaubt | 15 bis 25 °C | | | A [2], B [3] |

- Änderung der Temperatur höchstens 5 K je Stunde mit Bandspeicher, sonst 20 K je Stunde. Höhe bis 3.050 m. **A** [1]
- Höhenabschlag der oberen erlaubten Temperatur ab 900 m: A2 1 K je 300 m, A3 1 K je 175 m, A4 1 K je 125 m. **B** [4]. Für A1 fand sich kein direkter Beleg. **U**
- Die Tabelle stammt aus dem amtlichen Fehlerverzeichnis zur 4. Auflage. Die 5. Auflage (2021) hat H1 ergänzt und die obere empfohlene Feuchte an die gemessene Korrosionsrate gekoppelt: 70 % rF bei geringer, 50 % rF bei hoher Belastung mit korrosiven Gasen. **B** [3]

**Regel für die Prüfung:** Eintritt über 27 °C = Hinweis, über der erlaubten Grenze der gewählten Klasse = Fehler. Unter 18 °C = Hinweis „unnötig kalt“.

### 2.2 ASHRAE W-Klassen, Flüssigkühlung

| Klasse | früher | Vorlauf | Beleg |
|---|---|---|---|
| W17 | W1 | 2 bis 17 °C | A [2] |
| W27 | W2 | 2 bis 27 °C | A [2] |
| W32 | W3 | 2 bis 32 °C | A [2] |
| W40 | neu | 2 bis 40 °C | A [2] |
| W45 | W4 | 2 bis 45 °C | A [2] |
| W+ | W5 | über 45 °C | A [2] |

Die Geräte müssen im ganzen Bereich ihrer Klasse ohne Drosselung laufen. **B** [5]

### 2.3 Kennzahlen für die Luftführung

Tx = Eintrittstemperatur am Gerät x, n = Zahl der Messpunkte. Grenzen aus 2.1.

| Kennzahl | Formel | Bewertung | Beleg |
|---|---|---|---|
| RCI hoch | `(1 − Σ(Tx − Tmax,empf) für Tx > Tmax,empf / ((Tmax,erl − Tmax,empf) · n)) · 100 %` | 100 % ideal, ab 95 % gut, ab 90 % annehmbar, darunter schlecht | A [6] |
| RCI tief | `(1 − Σ(Tmin,empf − Tx) für Tx < Tmin,empf / ((Tmin,empf − Tmin,erl) · n)) · 100 %` | wie oben | A [6] |
| RTI | `ΔT Klimagerät / ΔT Geräte · 100 %`, gleich `V Geräte / V Klimagerät · 100 %` | 100 % ausgeglichen, darüber Rückströmung warmer Luft, darunter Kurzschluss kalter Luft | A [6] |
| SHI | `δQ / (Q + δQ)` = `Σ(T ein − T zu) / Σ(T aus − T zu)` bei gleicher Luftmenge je Schrank | unter 0,2 gut | B [7] |
| RHI | `Q / (Q + δQ)` = `1 − SHI` | über 0,8 gut | B [7] |

Verlässt ein Punkt den erlaubten Bereich, wird RCI mit Stern gekennzeichnet (Wert allein reicht dann nicht). **A** [6]. RCI und RTI sind Marken der Firma ANCIS. Im Werkzeug besser „Zuluftgüte“ und „Luftbilanz“ nennen. **A** [6]

### 2.4 Luft und Wasser

| Wert | Luft 20 °C | Luft 40 °C | Wasser 20 °C | Beleg |
|---|---|---|---|---|
| Dichte ρ | 1,188 kg/m³ | 1,112 kg/m³ | 998,3 kg/m³ | B [40] |
| Wärmekapazität cp | 1.007 J/(kg K) | 1.008 J/(kg K) | 4.182 J/(kg K) | B [40] |
| kin. Viskosität ν | 15,13 · 10⁻⁶ m²/s | 16,92 · 10⁻⁶ m²/s | 1,004 · 10⁻⁶ m²/s | B [40] |
| Ausdehnung β | 3,419 · 10⁻³ 1/K | 3,200 · 10⁻³ 1/K | 0,207 · 10⁻³ 1/K | B [40] |
| Prandtl-Zahl | 0,70 | 0,69 | 6,99 | B [40] |

Werte für 1 bar. Bei 1,013 bar ist Luft 1,3 % dichter (1,204 kg/m³ bei 20 °C, C).

**Luftmenge:** `V [m³/h] = 3600 · P [kW] · 1000 / (ρ · cp · ΔT)`, also rund `3.009 / ΔT` je kW (C).

| ΔT | 8 K | 10 K | 12 K | 14 K | 17 K | 20 K |
|---|---|---|---|---|---|---|
| m³/h je kW | 376 | 301 | 251 | 215 | 177 | 150 |

In der Literatur werden oft 212 m³/h je kW (125 cfm) angesetzt. **A** [41]. Das entspricht ΔT 14 K (C).

**Wassermenge:** `V [m³/h] = 0,862 · P [kW] / ΔT [K]` bei 20 °C (C). Beispiel 30 kW bei 6 K: 4,3 m³/h.

### 2.5 Lochbleche, Türen und Bodenplatten

`Δp = 0,5 · ρ · f · v²` mit `f = (1/β²) · (1 + 0,5·(1−β)^0,75 + 1,414·(1−β)^0,375)`. v = Anströmgeschwindigkeit vor dem Blech, β = freier Querschnitt (0 bis 1). **A** [41], dort nach Fried und Idelchik.

| β | 25 % | 40 % | 50 % | 56 % | 63 % | 70 % | 75 % | 80 % | 83 % |
|---|---|---|---|---|---|---|---|---|---|
| f | 42,8 | 15,7 | 9,55 | 7,36 | 5,57 | 4,29 | 3,59 | 3,00 | 2,70 |
| Δp bei 0,5 m/s | 6,4 Pa | 2,4 | 1,4 | 1,1 | 0,8 | 0,6 | 0,5 | 0,5 | 0,4 |
| Δp bei 1,0 m/s | 25,7 Pa | 9,4 | 5,7 | 4,4 | 3,3 | 2,6 | 2,2 | 1,8 | 1,6 |

Zahlen gerechnet mit ρ = 1,2 kg/m³ (C).

### 2.6 Undichtheiten

| Ort | Wert | Bedingung | Beleg |
|---|---|---|---|
| Doppelboden | 14,5 und 16 % der Luft | Messung, Platten in allen Gängen offen, ohne und mit Kaltgangeinhausung | A [42] |
| Doppelboden | 38,9 und 41 % | gleicher Raum, Platten in zwei Gängen verschlossen, hoher Druck | A [42] |
| Schrank handelsüblich, Gang eingehaust | bis 20 % der Zuluft | übliche Drücke im Kaltgang, bezogen auf 12 kW je Schrank und ΔT 12,5 K | A [43] |
| Schrank mit zwei Schaumstoffstreifen über und unter den Blenden | 54 bis 62 % weniger Undichtheit | gleicher Versuch | A [43] |
| Eingehauste Räume laut anderen Arbeiten | rund 10 % bei 6,2 Pa, ferner 3,1 und 13 % | Literaturangaben in [43] | A [43] |
| Räume ohne Einhausung | im Mittel 50 % der Kaltluft geht an den Geräten vorbei | 40 Rechenzentren, Salim und Tozer, zitiert in [43] | A [43] |

Übliche Druckdifferenz zwischen Kalt- und Warmgang: 2 bis 20 Pa. **A** [43]

**Wirkung von Blindblenden** (Versuch mit 8 Schränken, Warmgangeinhausung, Ziel 21,1 °C): **B** [44]

| Zustand | Mittel Eintritt | Streuung |
|---|---|---|
| dicht | 21,1 °C | 0,4 K |
| alle Blenden, Abluft geführt | 21,3 °C | 0,6 K |
| 60 % der Blenden, Abluft geführt | 22,3 °C | 2,3 K |
| alle Blenden, Abluft nicht geführt | 25,2 °C | 1,3 K |
| 60 % der Blenden, Abluft nicht geführt | 28,5 °C | 4,1 K |

Das ist ein starkes Argument für den Vertrieb: Blenden senken vor allem die Streuung.

## 3. DIN EN 50600 Rechenzentren

Nur aus Zweitquellen. Die Folien [12] beruhen auf einem Entwurfsstand von 2015. Vor verbindlichen Aussagen in der Norm nachsehen.

| Verfügbarkeitsklasse | Grundsatz | Strom | Kälte | Datenkabel |
|---|---|---|---|---|
| VK1 gering | keine Redundanz | ein Weg | keine besonderen Anforderungen | Punkt zu Punkt oder ein Weg |
| VK2 mittel | Teile redundant | ein Weg mit redundanten Teilen | ein Weg ohne Redundanz | ein fester Weg |
| VK3 hoch | Wartung im Betrieb | mehrere Wege | ein Weg mit Redundanz (N+1) | mehrere Wege |
| VK4 sehr hoch | verkraftet Fehler auch bei Wartung | mehrere Wege | mehrere Wege (2N) | mehrere Wege, getrennt geführt, Verteiler doppelt |

**B** [12] [13]. Anbindung nach außen: VK1 ein Anbieter, VK2 bis VK4 zwei Anbieter. **B** [12]

Schutzklassen (Zutritt): SK1 Gebäudeeingang, SK2 Zugang zu den Flächen des Rechenzentrums, SK3 Serverräume und Überwachung, SK4 besondere Bereiche im Serverraum. **B** [12]

Energiemessung hat drei Stufen (einfach, genauer, fein aufgelöst). **B** [12]

**Regel für die Prüfung:** Gesamtklasse = niedrigste Klasse der drei Gewerke (C, sinnvolle Vereinfachung, **U** ob so in der Norm). Beispiel: Strom VK3, aber nur ein Kühlgerät ohne Reserve = höchstens VK2.

## 4. Kennzahlen nach DIN EN 50600-4

| Kennzahl | Formel | Teil | Beleg |
|---|---|---|---|
| PUE | Energie gesamt / Energie der IT, über 12 Monate | 4-2 | A (Gesetz) [8], B [14] |
| REF | erneuerbare Energie / Energie gesamt | 4-3 | B [14] |
| ERF | wiederverwendete Energie / Energie gesamt | 4-6 | A [8], B [14] |
| CER | abgeführte Wärme / Energie der Kälteanlage | 4-7 | B [14] |
| CUE | CO₂ in kg / Energie der IT in kWh | 4-8 | B [15] |
| WUE | Wasser in m³ / Energie der IT in MWh, gleich Liter je kWh | 4-9 | B [14] |

- CUE ohne eigene Erzeugung: `CUE = PUE · co2 / 1000` (C).
- Teilwerte heißen pPUE, Werte mit kürzerer Messung iPUE. **B** [14]. Planwerte im Werkzeug deshalb als „PUE rechnerisch“ bezeichnen.
- Zielwert Kälte laut [14]: CER über 9 für Inbetriebnahme ab 2024, über 8 für 2019 bis 2023. Die Quelle nennt dafür die Norm. **U**, weil nur eine Zweitquelle.

## 5. Energieeffizienzgesetz (EnEfG)

**Achtung, zwei Rechtsstände.** Der Bundestag hat am 10.12.2026 eine Novelle beschlossen [16]. Der Bundesrat hat sie am 18.12.2026 ohne Einspruch passieren lassen **B** [17] [18]. Sie gilt erst am Tag nach der Verkündung. Am 23.12.2026 war sie laut [17] noch nicht verkündet, das Bundesgesetzblatt ließ sich hier nicht direkt prüfen **U**. Empfehlung: Schalter „Rechtsstand“ im Werkzeug, Vorgabe „geltendes Recht“, und vor Auslieferung im Bundesgesetzblatt nachsehen.

| Punkt | Geltendes Gesetz **A** [8] | Novelle, beschlossen **A** [16] |
|---|---|---|
| Schwelle | ab 300 kW nicht redundante Nennanschlussleistung | ab 500 kW installierte IT-Leistung |
| Bestand (Betrieb vor 1.7.2026) | PUE höchstens 1,5 ab 1.7.2027, 1,3 ab 1.7.2030 | PUE höchstens 1,6 ab 1.7.2027, 1,4 ab 1.7.2030 |
| Neu (Betrieb ab 1.7.2026) | PUE höchstens 1,2 | PUE höchstens 1,2 ab 10 MW, 1,3 darunter |
| Frist bei Neubau für PUE und Abwärme | 2 Jahre nach Inbetriebnahme | 4 Jahre nach Inbetriebnahme |
| Abwärme (ERF) bei Neubau | 10 %, ab 1.7.2027 15 %, ab 1.7.2028 20 % | Quoten bleiben, eigene Nutzung im Gebäude zählt mit, mehr Ausnahmen |
| Strom aus erneuerbaren Quellen | 50 % seit 1.1.2024, 100 % ab 1.1.2027 | 100 % ab 1.1.2028 (ab 10 MW) oder ab 1.1.2030 (unter 10 MW) |
| Managementsystem | Pflicht seit 1.7.2025, Zertifikat ab 1 MW, bei öffentlichen Trägern ab 300 kW | Zertifikat ab 1 MW IT-Leistung und für öffentliche Träger |
| Meldung | jährlich bis 31. März | siehe Gesetzestext |

- Strom, der nur Abwärme auf ein höheres Temperaturniveau hebt, zählt beim PUE nicht mit. **A** [8]
- Novelle: Kosten-Nutzen-Analyse zur Abwärme bei Planung oder großer Modernisierung über 1 MW. **A** [16]
- Für kleine Räume unter der Schwelle gelten die Pflichten nicht. Das Werkzeug sollte dann „nicht betroffen“ zeigen und die Werte freiwillig als Ziel anbieten.

**Regel für die Prüfung:** `pflicht = Nennanschlussleistung >= Schwelle`. Dann PUE-Grenze nach Datum der Inbetriebnahme wählen und mit dem rechnerischen PUE vergleichen.

## 6. CO₂ und Strompreis

| Jahr | CO₂ direkt | CO₂-Äquivalente ohne Vorketten | mit Vorketten |
|---|---|---|---|
| 2023 | 379 g/kWh | 387 | 442 |
| 2024 vorläufig | 353 | 361 | 414 |
| **2025 geschätzt** | **344** | **352** | **406** |

**A** [9]. Für Klimabilanzen über die ganze Kette die letzte Spalte nehmen.

| Strompreis 2026 | ct/kWh | Beleg |
|---|---|---|
| Nicht-Haushalte Durchschnitt, 1. Halbjahr | 17,64 | A [10] |
| 20 bis 500 MWh im Jahr | 23,66 | A [10] |
| über 150.000 MWh im Jahr | 12,67 | A [10] |
| Industrie 160 MWh bis 20 GWh, Mittelspannung | 17,9 | B [11] |

Alle Destatis-Werte sind vorläufig, ohne MwSt. und ohne den geplanten Industriestrompreis. **A** [10]

## 7. Fluchtwege und Gänge

### 7.1 ASR A2.3 (März 2022, geändert November 2024) **A** [19]

| Personen im Einzugsgebiet | Hauptfluchtweg mindestens | Durchgang und Tür mindestens |
|---|---|---|
| bis 5 | 0,90 m | 0,80 m (Neubau empfohlen 0,90 m) |
| bis 20 | 1,00 m | 0,90 m |
| bis 50 | 1,20 m | 0,90 m |
| bis 100 | 1,20 m | 1,00 m |
| bis 200 | 1,20 m | 1,05 m |

- Länge des Hauptfluchtwegs höchstens 35 m, 25 m bei erhöhter Brandgefahr ohne Löschanlage.
- Höhe mindestens 2,00 m, besser 2,10 m.
- Türen von Notausgängen öffnen in Fluchtrichtung.
- Gänge nur für Wartung ohne Begegnung: 0,60 m. **A** [20]

### 7.2 Gänge vor Schaltanlagen (DIN VDE 0100-729)

| Maß | Wert | Beleg |
|---|---|---|
| Gangbreite bei Schutzart ab IP2X | 700 mm | B [21] |
| an Engstellen wie Schalterantrieben | 600 mm | B [21] |
| Gangbreite bei Bauart unter IP2X, eine Seite | 900 mm | B [21] |
| freier Durchgang an offener Tür | 500 mm | B [21] |
| Höhe | 2.000 mm | B [21] |

Die Zahlen stehen in Fachbeiträgen zur Ausgabe 1986. Gültig ist die Ausgabe 2010-02. **U**, ob alle Werte gleich geblieben sind. Ab welcher Ganglänge ein zweiter Zugang nötig ist, ließ sich nicht belegen. **U**

## 8. Doppelboden und Lasten (DIN EN 12825)

| Klasse | Bruchlast mindestens | Nennlast bei Sicherheit 2 | Nennlast bei Sicherheit 3 (C) |
|---|---|---|---|
| 1 | 4 kN | 2 kN | 1,3 kN |
| 2 | 6 kN | 3 kN | 2 kN |
| 3 | 8 kN | 4 kN | 2,7 kN |
| 4 | 9 kN | 4,5 kN | 3 kN |
| 5 | 10 kN | 5 kN | 3,3 kN |
| 6 | 12 kN | 6 kN | 4 kN |

**A** [22] (Normvorschau), **B** [23]. Durchbiegung bei Nennlast: A 2,5 mm, B 3,0 mm, C 4,0 mm. Prüfstempel 25 × 25 mm. Stützen tragen das Vierfache der Nennlast. **A** [22]. Ein Bodenhersteller nennt für Rechenzentren die Klassen 5 und 6. **B** [24]

**Regel für die Prüfung:** `F je Fuß = m · 9,81 / 4 · u`. Fachquelle rechnet mit Gewicht durch 4. **B** [23]. Für ungleiche Verteilung u = 1,25 bis 1,5 als änderbare Annahme. **U**

Beispiel (C): Schrank mit 1.200 kg = 2,9 kN je Fuß, mit u = 1,5 4,4 kN. Klasse 4 reicht (4,5 kN), empfohlen wird Klasse 5. Zusätzlich die Rohdecke prüfen: Der Boden gibt die Last nur weiter. Beim Einbringen rollt die Last: gleiche Rechnung mit Rollen.

## 9. Kältemittel R32 (DIN EN 378 und IEC 60335-2-40)

R32: Klasse A2L, untere Zündgrenze LFL 0,307 kg/m³. **B** [25]

| Regel | Formel | Beleg |
|---|---|---|
| ohne Raumprüfung zulässig | m ≤ 1,5 · 4 m³ · LFL = 1,84 kg | B [25] |
| Komfortklimagerät im Aufenthaltsraum | m max = 2,5 · LFL^1,25 · h0 · √A | B [25] [26] |
| Mindestfläche | A min = (m / (2,5 · LFL^1,25 · h0))² | B [26] |
| Höhe h0 | Boden 0,6 m, Fenster 1,0 m, Wand 1,8 m, Decke 2,2 m | B [26] |
| ohne Maßnahme (mit Risikobetrachtung) | m < 0,25 · LFL · V = 0,077 kg je m³ | B [27] |
| mit einer Maßnahme (Lüftung, Absperrung oder Alarm) | m < 0,5 · LFL · V = 0,154 kg je m³ | B [27] |
| darüber | zwei Maßnahmen, im tiefsten Untergeschoss nicht zulässig | B [27] |

V mit höchstens 2,2 m Raumhöhe und 250 m² Fläche ansetzen. **B** [27]

| m max in kg (C) | 10 m² | 15 m² | 20 m² | 30 m² | 50 m² |
|---|---|---|---|---|---|
| Boden h0 0,6 m | 1,1 | 1,3 | 1,5 | 1,9 | 2,4 |
| Wand h0 1,8 m | 3,3 | 4,0 | 4,6 | 5,6 | 7,3 |
| Decke h0 2,2 m | 4,0 | 4,9 | 5,6 | 6,9 | 8,9 |

Beispiel (C): 2,4 kg R32 in einem Gerät am Boden brauchen 49 m², an der Decke 3,6 m². Unterhalb von 1,84 kg entfällt die Prüfung. Ob ein Reihen- oder Seitenkühler in der Norm als „Komfortgerät“ gilt, muss der Kälteanlagenbauer entscheiden. **U**

## 10. Strom

### 10.1 Zuleitung

Grundregel Überlast: `Ib ≤ In ≤ Iz` und `I2 ≤ 1,45 · Iz`. **B** [28]. Iz = Tabellenwert · f Temperatur · f Häufung.

**Belastbarkeit Iz in A**, Kupfer, PVC 70 °C, drei belastete Adern, Umgebung 30 °C. Nach DIN VDE 0298-4:2003-08. **B** [29]

| mm² | B2 im Rohr | C auf der Wand | E frei in Luft |
|---|---|---|---|
| 1,5 | 15 | 17,5 | 18,5 |
| 2,5 | 20 | 24 | 25 |
| 4 | 27 | 32 | 34 |
| 6 | 34 | 41 | 43 |
| 10 | 46 | 57 | 60 |
| 16 | 62 | 76 | 80 |
| 25 | 80 | 96 | 101 |
| 35 | 99 | 119 | 126 |
| 50 | 118 | 144 | 153 |
| 70 | 149 | 184 | 196 |

Gültig ist die Ausgabe 2023-06. Die dort gelesenen Stichproben eines Herstellers (1,5 bis 2,5 und 95 bis 120 mm², Stand 2021) stimmen mit den Werten oben überein. **B** [28]

| Umgebung | 20 °C | 25 °C | 30 °C | 35 °C | 40 °C | 45 °C | 50 °C |
|---|---|---|---|---|---|---|---|
| Faktor PVC 70 °C | 1,12 | 1,06 | 1,00 | 0,94 | 0,87 | 0,79 | 0,71 |

| Zahl der Kabel nebeneinander | 1 | 2 | 3 | 4 | 6 | 9 |
|---|---|---|---|---|---|---|
| gelochte Rinne, mit Berührung | 1,00 | 0,88 | 0,82 | 0,79 | 0,76 | 0,73 |

| Zahl der Kabel gebündelt | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12 | 16 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Faktor | 1,00 | 0,80 | 0,70 | 0,65 | 0,60 | 0,57 | 0,52 | 0,48 | 0,45 | 0,41 | 0,38 |

Alle **B** [29]. Kabel mit höchstens 30 % ihrer Last dürfen beim Zählen wegfallen. **B** [29]

Im Warmgang liegen oft 35 bis 45 °C. Eine Zuleitung dort verliert 6 bis 21 % (aus der Tabelle, C).

**Spannungsfall** Drehstrom: `ΔU % = 100 · √3 · Ib · l · cos φ / (κ · A · U)`, κ Kupfer 56 m/(Ω mm²). Kontrolle: 1,5 mm², 16 A, 3 % ergibt 36 m, der Hersteller nennt 34 m. **C**, **B** [28]. Einphasig halbiert sich die Länge. **B** [28]

Beispiel (C): CEE 32 A mit 6 mm² bis 72 m für 3 %. Wegen der Häufung in der Trasse kann trotzdem 10 mm² nötig sein.

### 10.2 Leitungsschutz und Selektivität

| Charakteristik | löst sofort aus bei | Einsatz | Beleg |
|---|---|---|---|
| B | 3 bis 5 · In | Leitungen ohne große Einschaltspitzen | B [30] |
| C | 5 bis 10 · In | Geräte mit höherem Einschaltstrom | B [30] |
| D | 10 bis 20 · In | sehr hohe Einschaltströme | B [30] |

- Dauerlast: kleiner Prüfstrom 1,13 · In (hält über 1 Stunde), großer Prüfstrom 1,45 · In (löst in 1 Stunde). **B** [30]
- Schmelzsicherungen gG von 16 bis 1.250 A sind bei Abstufung 1 : 1,6 voll selektiv. **B** [31]
- Sicherung vor Leitungsschutzschalter und zwei Schalter hintereinander: nur nach Tabelle des Herstellers. **B** [31]

**Regel für die Prüfung:** gG zu gG `In oben / In unten >= 1,6` = grün. Schalter zu Schalter = „mit Hersteller klären“, nie automatisch grün.

### 10.3 Einschaltstrom

- Das freie Server-Netzteil-Muster (SSI) empfiehlt höchstens 50 A Scheitelwert für ein Viertel der Netzperiode, wenn mehrere Geräte an einem Stromkreis hängen. **A** [32]
- Rechnung (C): 10 Netzteile gleichzeitig = bis 500 A Spitze für 5 ms. Ein Schalter C16 hält sicher nur 80 A, ein C32 160 A. Folge: gestaffelt einschalten.
- Das Schaltverhalten im Bereich von wenigen Millisekunden hängt vom Schalter ab. Der Vergleich Spitze zu Auslösegrenze ist daher nur ein Hinweis. **U**

### 10.4 Schieflast und Neutralleiter

- Neutralleiterstrom bei gleicher Phasenlage der Lasten: `IN = √(L1² + L2² + L3² − L1·L2 − L2·L3 − L1·L3)`. Kontrolle mit Zeigern: 20/10/5 A ergibt 13,2 A. **C**
- Öffentliches Niederspannungsnetz: höchstens 4,6 kVA Unterschied je Außenleiter. **B** [33]
- Schieflast in Prozent: `(größter − Mittelwert) / Mittelwert · 100`. Grenze 20 % als Hinweis ist unsere Annahme. **U**
- Dritte Oberschwingung addiert sich im Neutralleiter statt sich aufzuheben (bekannte Theorie, hier ohne eigene Quelle). **U**

### 10.5 USV

**Überbrückungszeit:** `t [min] = 60 · E Batterie [kWh] · nutzbarer Anteil · Wirkungsgrad / P Last [kW]` (C).

- Das gilt gut für Lithium. Blei liefert bei schneller Entladung weniger als die Nennkapazität, Näherung nach Peukert `Cp = I^n · t`, n zwischen 1,0 und 1,5. **B** [34]
- Nennkapazität bei Blei gilt meist für 10 Stunden Entladung. **B** [37]. Für 5 bis 15 Minuten deshalb immer die Tabelle des Herstellers nehmen.
- Batterien verlieren über die Jahre Kapazität. Faktor 1,25 (Ende bei 80 %) ist üblich, hier aber nur für die 80 % belegt. **B** [38], Faktor **C**
- Lebensdauer: Blei 3 bis 6 Jahre, Lithium bis etwa 10 Jahre (Herstellerangabe). **B** [38]

**Wirkungsgrad**, ENERGY-STAR-Mindestwerte für Doppelwandler (VFI): **A** [36]

| Leistung P in W | Mindestwert im Mittel |
|---|---|
| 1.500 bis 10.000 | 0,0145 · ln(P) + 0,800 |
| über 10.000 | 0,0058 · ln(P) + 0,886 |

Ergibt 0,934 bei 10 kW, 0,943 bei 20 kW, 0,953 bei 100 kW, 0,957 bei 200 kW (C). Gewichtung über 10 kW: Wirkungsgrad bei 25 % Last zählt 25 %, bei 50 % Last 50 %, bei 75 % Last 25 %, Volllast zählt nicht. **A** [36]

### 10.6 Netzteile (80 PLUS, 230 V, redundant) **B** [35]

| Stufe | 10 % Last | 20 % | 50 % | 100 % |
|---|---|---|---|---|
| Bronze | 80 % | 82 | 85 | 82 |
| Silver | 82 | 85 | 89 | 85 |
| Gold | 85 | 88 | 92 | 88 |
| Platinum | 88 | 90 | 94 | 91 |
| Titanium | 90 | 94 | 96 | 91 |
| Ruby (seit 2025) | 91 | 95 | 96,5 | 92 |

Ruby verlangt zusätzlich 90 % bei 5 % Last. Die Werte bei 10 % für Bronze bis Platinum stehen nur in der aktuellen Wikipedia-Fassung und sind nicht am Original geprüft. **U**

Zwei Netzteile teilen sich die Last. Bei A/B-Versorgung laufen sie also meist unter 50 % (C).

### 10.7 Verteilung

- Verluste der gesamten Stromverteilung im Mittel 10 bis 12 % des Verbrauchs. **B** [39]
- PDU mit Transformator 94 bis 98 % (Herstellervortrag 2009). **B** [45]. Rackleisten ohne Transformator haben fast keine Verluste, dafür fand sich kein belastbarer Wert. Vorschlag 0,995 als änderbare Annahme. **U**

## 11. Überspannung und Erdung

| Regel | Wert | Beleg |
|---|---|---|
| Schutz Typ 2 am Speisepunkt | mindestens gefordert | B [46] |
| Schutz Typ 1 | bei äußerem Blitzschutz und bei Einspeisung über Freileitung | B [46] |
| Anschlussleitungen am Schutzgerät | zusammen höchstens 0,5 m | B [46] |
| Leitung vom Schutzgerät zum Verbraucher über 10 m | weiteres Schutzgerät nahe am Verbraucher | B [46] |
| Querschnitt zur Erde, Typ 1 / Typ 2 | 16 mm² / 6 mm² Kupfer | B [46] |
| Querschnitt zum Außenleiter, Typ 1 / Typ 2 | 6 mm² / 2,5 mm² Kupfer | B [46] |
| Schrank erden | bis 21 HE 4 mm², darüber 16 mm² | B [47] |
| Geräte und Metallteile anschließen | mindestens 4 mm² | B [47] |
| Maschennetz im Raum (MESH-BN) | in Rechenzentren empfohlen (DIN EN 50310) | B [47] |
| Maschenweite um das Rechenzentrum und Ringerder | 5 × 5 m, Anschluss an die Bewehrung alle 1 m | B [48] |

**Regel für die Prüfung:** Die Serverraum-Unterverteilung ist oft weiter als 10 m vom Hauptverteiler weg. Dann Position „Überspannungsschutz Typ 2 in der Unterverteilung“ vorschlagen.

## 12. Kabelwege

### 12.1 Trassen

- Platzbedarf eines Kabels: `d²`, nicht `π/4 · d²` (Luft dazwischen ist enthalten). **B** [49]
- Reserve 30 %. **B** [49]. Also `Σ d² ≤ 0,7 · Nutzquerschnitt`.
- Gewicht: höchstens 0,028 N je m und mm² Nutzquerschnitt, oder grob 15 kg/m je 100 mm Breite bei 60 mm Höhe. **B** [49]

| Nutzquerschnitt Rinne in mm² | Höhe 60 | Höhe 85 | Höhe 110 |
|---|---|---|---|
| Breite 100 | 5.800 | 8.300 | 10.800 |
| Breite 200 | 11.800 | 18.600 | 21.800 |
| Breite 300 | 17.800 | 25.300 | 32.800 |
| Breite 400 | 23.800 | 33.800 | 43.800 |
| Breite 500 | 29.800 | 42.300 | 54.800 |

**B** [49]. Beispiel (C): Datenkabel mit 7,5 mm brauchen 56 mm². In die Rinne 300 × 60 passen mit Reserve 221 Kabel.

Feste Füllgrade wie „40 %“ aus DIN EN 50174-2 ließen sich nicht belegen. Bitte nicht als Normwert anzeigen. **U**

### 12.2 Biegeradien

d = Außendurchmesser. Angaben des Kabelherstellers gehen immer vor. **B** [50]

| Kabel | Radius | Beleg |
|---|---|---|
| Kupfer-Datenkabel beim Verlegen / verlegt | 5 · d / 4 · d | B [51] |
| Lichtwellenleiter, einzelne Faser | 30 mm | B [51] |
| Lichtwellenleiter, mehradrig | 15 bis 20 · d | B [51] |
| Starkstromkabel NYY mehradrig / einadrig | 12 · d / 15 · d | B [50] |
| Flexible Leitung d 8 bis 12 mm, fest / bewegt | 3 · d / 4 · d | B [51] |
| Flexible Leitung d 12 bis 20 mm, fest / bewegt | 4 · d / 5 · d | B [51] |

## 13. Lücken

| Thema | Was fehlt |
|---|---|
| EnEfG-Novelle | Tag der Verkündung, dann Rechtsstand umschalten |
| DIN VDE 0298-4:2023-06 | Tabellen selbst lesen, hier nur Ausgabe 2003 vollständig |
| DIN VDE 0100-729:2010-02 | Maße und zweiter Zugang bei langen Gängen |
| DIN EN 50600-2-x | aktuelle Tabellen der Verfügbarkeitsklassen |
| DIN EN 50174-2 | Füllhöhe, Trennabstand Strom zu Daten |
| JRC Code of Conduct für USV | Seite war bei Abruf gestört, deshalb ENERGY STAR verwendet |
| Rackleisten | Wirkungsgrad ohne Transformator |

## 14. Quellen

Abruf jeweils 26. oder 27.12.2026.

1. ASHRAE, Errata zu „Thermal Guidelines for Data Processing Environments“, 4. Auflage: https://www.ashrae.org/File%20Library/Technical%20Resources/Publication%20Errata%20and%20Updates/90577_errata.pdf
2. ASHRAE TC 9.9, „Emergence and Expansion of Liquid Cooling in Mainstream Data Centers“, 2021: https://www.ashrae.org/File%20Library/Technical%20Resources/Bookstore/Emergence-and-Expansion-of-Liquid-Cooling-in-Mainstream-Data-Centers_WP.pdf
3. TechTarget, „Data center temperature and humidity guidelines“: https://www.techtarget.com/searchdatacenter/tip/Data-center-temperature-and-humidity-guidelines
4. Lenovo, „Thermal information“ (Höhenabschlag): https://pubs.lenovo.com/dg5000/thermal_info
5. Upsite, „Major Changes to ASHRAE's Fifth Edition of Thermal Guidelines, Part 3“: https://www.upsite.com/blog/major-changes-to-ashraes-fifth-edition-of-thermal-guidelines-part-3-liquid-cooling-chapter-updates/
6. LBNL / US DOE, „Air Management Tool, Engineering Reference“, Version 3, 2023: https://datacenters.lbl.gov/sites/default/files/2023-03/DOE%20AM%20Tool--Eng%20Reference%20v3%20%283-15-2023%29.pdf
7. Politecnico di Torino, Masterarbeit Hesami 2019 (SHI, RHI nach Sharma, Bash, Patel 2002): https://webthesis.biblio.polito.it/10797/1/tesi.pdf
8. Energieeffizienzgesetz, geltende Fassung: https://www.gesetze-im-internet.de/enefg/BJNR1350B0023.html
9. Umweltbundesamt, Climate Change 16/2026, „Entwicklung der spezifischen Treibhausgas-Emissionen des deutschen Strommix“: https://www.umweltbundesamt.de/system/files/medien/11850/publikationen/2026-03/16_2026_CC.pdf
10. Destatis, Pressemitteilung 345, September 2026: https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/09/PD26_345_61243.html
11. BDEW, „Strompreisanalyse Oktober 2026“: https://www.bdew.de/media/documents/BDEW_Strompreisanalyse_102026_1.pdf
12. eco, Folien zum Workshop DIN EN 50600, 16.10.2015: https://www.eco.de/download/20724
13. TÜV Rheinland, „Betriebssicheres Rechenzentrum gemäß DIN EN 50600“: https://origin.tuv.com/content-media-files/germany/pdfs/1558-betriebssicheres-rechenzentrum-gem.-din-en-50600/tuv-rheinland-din-en-50600-leaflet.pdf
14. HPC.NRW, „Leistungskennzahlen im Rechenzentrum“: https://hpc.dh.nrw/fileadmin/user_upload/hpc/Berichte/Leistungskennzahlen_im_Rechenzentrum.pdf
15. STULZ, „Making efficiency comparable: KPIs for EN 50600-compliant data centers“: https://www.stulz.com/newsroom/making-efficiency-comparable-kpis-for-en-50600-compliant-data-centers/
16. Bundesrat, Drucksache 733/26 (Gesetzesbeschluss des Bundestages vom 10.12.2026): https://www.bundesrat.de/SharedDocs/drucksachen/2026/0701-0800/733-26.pdf und Bundestag, Drucksache 21/9668: https://dserver.bundestag.de/btd/21/096/2109668.pdf
17. netz-trends.de, Rechenzentren und Ökostrompflicht, Stand 23.12.2026: https://www.netz-trends.de/rechenzentren-oekostrompflicht-fristen-2026/
18. roboterwelt.de, „Rechenzentren in Deutschland“, 19.12.2026: https://www.roboterwelt.de/magazin/rechenzentren-deutschland
19. BAuA, ASR A2.3 „Fluchtwege und Notausgänge“: https://www.baua.de/DE/Angebote/Regelwerk/ASR/pdf/ASR-A2-3.pdf
20. BAuA, ASR A1.8 „Verkehrswege“: https://www.baua.de/DE/Angebote/Regelwerk/ASR/pdf/ASR-A1-8.pdf
21. Zeitschrift „de“, Praxisprobleme 21/2005: https://www.elektro.net/media/file/5rKf7qBMxQ/e79573bd/de_21_05_PP02.pdf und 13-14/2009: https://www.elektro.net/media/file/29ERUj58AM/ab7419bb/DE_13_14_09_PP05.pdf
22. SIST EN 12825:2001, Normvorschau: https://cdn.standards.iteh.ai/samples/15452/78cf8d2c6dcf4fb2992af1aeac5e0793/SIST-EN-12825-2001.pdf
23. Hager, Technische Information „Belastungen“: https://assets.hager.com/step-content/P/HA_44921038/Document/std.lang.all/6LE003419A_Belastungen_Technische%20Information_de_02-24_web.pdf
24. Lindner, Broschüre „Data Center“: https://lindner-group.com/fileadmin/user_upload/intranet/broschueren/techn_broschueren/boden/boden_br_datacenter--de.pdf
25. Schiessl, „Berechnung Füllmengenlimits“, 27.2.2018: https://schiessl-kaelte.com/de_AT/download/asset?id=132257
26. Bedienungsanleitung Klimagerät mit R32 (Formel und Höhen h0): https://d.otto.de/files/c3b539d7-6526-4f0e-8235-96dff1be7ddf.pdf
27. Mitsubishi Electric, „Safety M-Serie“ (IEC 60335-2-40): https://mitsubishi-les.com/assets/documents/10158/1/safety-m-serie-de.pdf
28. ABB, „ElektroSpicker 16, Kabel- und Leitungsdimensionierung“, 2021: https://library.e.abb.com/public/6983e9b09999403e8fc73a64422e87cd/9AKK107991A7511_Rev_C_16_Kabel_und_Leitungsdimensionierung_DE_ElektroSpicker_032021.pdf
29. ABB, „Verlegearten, Strombelastbarkeit von Kabeln und Leitungen“ (nach DIN VDE 0298-4:2003-08): https://mikrocontroller.net/attachment/147171/2CDC401002D0102.pdf
30. Hager, „Technik Leitungsschutzschalter“: https://www.mikrocontroller.net/attachment/324744/DE_16DE0001_TECHNIK_LEITUNGSSCHUTZSCHALTER.pdf
31. Siemens, „Technikfibel Sicherungssysteme“, Abschnitt 4.4: https://cache.industry.siemens.com/dl/files/303/109482303/att_866615/v1/Sicherungssysteme_TechnikFibel_DE_201601250853045758.pdf
32. SSI Forum, „Power Supply Design Guideline 2008“, Version 1.2.1, Abschnitt 5.5: https://www.snia.org/sites/default/files/SSIF/2018-05-31/SSI%20PSDG%202008%20Version%201.2.1.pdf
33. VDE FNN, Zusammenfassende Bewertung zur E VDE-AR-N 4100:2024-10: https://www.vde.com/resource/blob/2456826/61e61bd4d1ea697b6221b40f53850d94/zusammenfassende-bewertung-zur-e-vde-ar-n-4100-2024-10-data.pdf
34. Victron Energy, „Batteriekapazität und Peukert-Exponent“: https://www.victronenergy.com/media/pg/Lynx_Shunt_VE.Can_-_M8/de/battery-capacity-and-peukert-exponent.html
35. Wikipedia, „80 Plus“: https://en.wikipedia.org/wiki/80_Plus
36. ENERGY STAR, „Uninterruptible Power Supplies Key Product Criteria“: https://www.energystar.gov/products/uninterruptible_power_supplies/key_product_criteria
37. ABB, „USV-Systeme, Batterien“: https://library.e.abb.com/public/5ae702e087b14d21b60fd5aaa242152b/Broschuere%20USV-Systeme%20-%20Batterien%20lowres.pdf
38. Schneider Electric, White Paper 266 (Lithium und Blei im Vergleich): https://de.insight.com/content/dam/insight-web/de_DE/shop/partner/apc/WP266R1.pdf
39. ENERGY STAR, „Reduce Energy Losses from PDUs“: https://www.energystar.gov/products/data_center_equipment/16-more-ways-cut-energy-waste-data-center/reduce-energy-losses-power-distribution-units-pdus
40. TU Graz, „Stoffwerte“ (Auszug VDI-Wärmeatlas): https://tugraz.at/fileadmin/user_upload/Institute/ISW/Lehre/Downloads/Stoffwerte.pdf
41. Xu Han, Dissertation, University of Colorado Boulder, 2020, Gl. 3-8 bis 3-11: https://scholar.colorado.edu/downloads/t148fj19p
42. Tradat u. a., Journal of Electronic Packaging 144 (2022) 031015: https://par.nsf.gov/servlets/purl/10338808
43. Tatchell-Evans u. a., Applied Energy 186 (2017) 457-469, frei verfügbar: https://eprints.whiterose.ac.uk/101005/11/1-s2.0-S0306261916303968-main.pdf
44. Schneider Electric Blog, „Results are in! Our study measuring the different levels of data center air containment“, 2019: https://blog.se.com/datacenter/2019/04/25/results-are-in-our-study-measuring-the-different-levels-of-data-center-air-containment
45. Eaton, Vortrag IEEE Nashville, Mai 2009: https://ewh.ieee.org/r3/nashville/events/2009/2009.05.05.pdf
46. DEHN, „Fragen und Antworten zu DIN VDE 0100-443 und -534“, DS273: https://www.dehn.de/sites/default/files/media/files/FAQ-DIN-VDE-0100-443-534-DS273-DE_1.pdf
47. Zeitschrift „de“ 3/2020, Seiten 46 bis 50, Erdung und Potentialausgleich im Rechenzentrum: https://www.elektro.net/file/show/78355/375b7c/DE_2020_3_46-50_GV11_LOW.pdf
48. DEHN, „Schutz für Rechenzentren“, DS381: https://www.dehn.de/sites/default/files/media/files/rechenzentrum-ds381-de_1.pdf
49. OBO Bettermann, „Leitfaden Kabeltragsysteme“, Abschnitt 2.6: https://www.obo.ch/out/media/Leitfaden%20Kabeltragsysteme.pdf
50. BauNetz Wissen, „Biegeradien bei Kabeln und Leitungen“: https://www.baunetzwissen.de/elektro/fachwissen/leitungen-verteiler/biegeradien-bei-kabeln-und-leitungen-10343743
51. Assmann, „Handout Network Technology“, 2023, Seite 11: https://www.assmann.com/fileadmin/Kataloge/Handout-Network-Technology-Rev-01-2023-Neues_Design-DE.pdf
