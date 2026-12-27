# Gerätebibliothek des IT-Planers

Neutrale IT-Geräte zum Planen von Racks und Räumen. Kein Gerät ist ein bestimmtes Produkt und keines gehört zum Lieferumfang. Die Werte sind Richtwerte aus öffentlichen Datenblättern mehrerer Hersteller. Vor einer Bestellung gelten immer die Datenblätter der Geräte, die wirklich eingebaut werden.

Marken stehen nur hier bei den Quellen, nie in der Oberfläche oder im Modell.

- Daten: `werkzeug/bau/technik/liste.js`
- Schnittstelle: `werkzeug/bau/technik.js` (`TECHNIK`, `GRUPPEN`, `geraet`, `frontSvg`, `geraeteSetzen`, `geraeteStand`, `luftmenge`, `waermeInLuft`)
- Aussehen: `werkzeug/bau/technik/{server,speicher,netz,patch,strom,sonstiges}.js`, eigene Geräte `allgemein.js`, SCHÄFER-Einbauten als 2D-Front `einbauten.js`
- Prüfung: `node --test tests/planer-geraete.test.mjs`

## Was die Felder bedeuten

| Feld | Bedeutung | Herkunft |
|---|---|---|
| `he`, `tiefe`, `kg` | Höheneinheiten, Einbautiefe ab der vorderen 19-Zoll-Ebene, Gewicht voll bestückt | Datenblätter, gerundet |
| `watt` | typische Last | Datenblatt „typical“, wenn genannt. Sonst Annahme, siehe Tabelle |
| `wattMax` | Maximum laut Datenblatt oder Leistung der Netzteile ohne Redundanz | Datenblätter |
| `netzteile`, `stecker` | Gerätestecker an der PDU: C14 (Dose C13, 10 A), C20 (Dose C19, 16 A) | Datenblätter, Stecker nach Leistung je Netzteil |
| `luft` | Richtung und Luftmenge | berechnet, siehe unten |
| `waerme` | Wärme im Schrank, wenn sie nicht gleich `watt` ist (PoE: der Rest entsteht beim Verbraucher) | Annahme: Grundlast des Switches und rund 10 % Verlust der PoE-Leistung |
| `fluessig` | Anteil der Wärme im Flüssigkeitskreis | Datenblatt |
| `kuehlt` | Kühlleistung in kW | Datenblatt |
| `ports` | Buchsen an der Front, Uplinks eingeschlossen | wie gezeichnet |

## Luftmenge

V = P / (ρ · c · ΔT), mit ρ = 1,2 kg/m³ und c = 1005 J/(kg K). In m³/h sind das **2,985 · P [W] / ΔT [K]**.

P ist die typische Last ohne den Anteil im Flüssigkeitskreis. ΔT ist eine Annahme: Server 12 K, KI-Server 15 K, Speicher, Netzwerk und Strom 10 K. Gegenprobe mit einem Datenblatt: 14,3 kW und 1.550 CFM (2.633 m³/h) [12] ergeben 16 K. Beim Kühleinschub trägt die Luft die Kühlleistung: 3,5 kW bei 12 K sind 870 m³/h; ein vergleichbares Gerät nennt 750 m³/h bei 3,7 kW [44].

## Herleitung je Gerät

„A“ = Annahme ohne Beleg. Zahlen in Klammern: Quellen am Ende.

### Server
| Kennung | Gerät | Herleitung |
|---|---|---|
| sa, s1 | Server 1 HE | Tiefe 713 bis 823 mm, bis 22,5 kg, Netzteile 1.100 bis 1.800 W [1, 2]. Typische Last A |
| sb, s2 | Server 2 HE | Tiefe 708 bis 772 mm, 28,6 bis 36,1 kg, 1.400 W [3, 4]. Typische Last A |
| s4 | Server 4 HE | 869 bis 883 mm, 60,2 kg, 4 Netzteile 2+2 mit 1.800 W, also 3.600 W [5]. Typische Last A |
| sk, sl | Kantenserver | 1 HE 463 mm, 11,3 kg [6]; 2 HE 472 mm, 21,2 kg [7]. Typische Last A |
| st | Turmserver liegend | 446 × 200 × 661 bis 678 mm, 48 kg, ab 600 W [8]. Liegend sind 200 mm fünf HE |
| sm | 4 Knoten in 2 HE | 730 mm, 30 kg netto, Netzteile 3.000 bis 3.600 W [9]. Typische Last A |
| sn | Blade-Gehäuse 7 HE | 817 mm, 82 kg leer bis 182 kg voll, 6 × 3.000 W [10]. 9.000 W bei 3+3, typisch die Hälfte (A) |
| so | Blade-Gehäuse 10 HE | 813 mm, 87 kg leer, rund 204 kg voll, 6 Netzteile [11]. Leistung A |

### KI-Server
| Kennung | Gerät | Herleitung |
|---|---|---|
| k2 | 2 HE, 4 Beschleuniger | 800 bis 900 mm, 25 bis 40 kg, 2.600 W bzw. 4 × 2.000 W [13, 14] |
| sg | 4 HE | Wert aus dem bisherigen Bestand (A) |
| k4 | 4 HE, flüssiggekühlt | 879 bis 895 mm, 101 kg mit Verpackung, 4 × 6.600 W (2+2), bis 87 % der Wärme ins Wasser [15]. Typisch A: 8 × 700 W und 1,2 kW |
| k6 | 6 HE | 995 bis 1.009 mm, 107 bis 114 kg, 6 × 2.800 W, rund 11,5 kW [16] |
| k8 | 8 HE | 897 mm, 130,5 kg, 10,2 kW, 6 × 3.300 W [17] |
| kx | 10 HE | 897 mm, 142,4 kg, 14,3 kW [12] |

Typische Last der luftgekühlten KI-Server: 65 bis 70 % des Maximums (A). Für die Auslegung von Strom und Kühlung `wattMax` nehmen.

### Speicher
| Kennung | Gerät | Herleitung |
|---|---|---|
| da, d1 | 2 HE | 12 × 3,5 Zoll 619 mm, 32 kg; 24 × 2,5 Zoll 548 mm, 30 kg; je 580 W [18] |
| d3 | Flash 3 HE | 755 mm, 41 bis 44 kg, 460 bis 1.424 W [19] |
| db | 4 HE | Wert aus dem bisherigen Bestand (A) |
| d6 | 60 Platten | 712 mm, 80,7 kg [20]. Leistung A |
| d9 | 84 Platten in 5 HE | 981 mm, 135 kg, 2.200 W [18] |
| dn | Netzwerkspeicher | 493 mm, 6,4 kg ohne Platten, 47,7 W, Netzteil 150 W [21] |
| dt, dl | Bandbibliothek | 3 HE 873 bis 890 mm, 20 kg [22]; 6 HE 892 mm, 43,6 kg ohne Bänder [23]. Leistung A. Die Tiefe von `dt` (700 mm) stammt aus dem Bestand und ist für neue Geräte zu knapp |

**90 Platten in 4 HE** gibt es nur mit rund 1.099 mm Einbautiefe [24]. Das passt in kein IS-1 Rack (höchstens 1.025 mm). Darum steht in der Bibliothek das Gehäuse mit 84 Platten in 5 HE; es wird auch unter „90 Platten“ gefunden.

### Netzwerk
| Kennung | Gerät | Herleitung |
|---|---|---|
| n1, n2, n4 | Access-Switch | 24 Ports 327 mm, 5,1 kg, 65 W ohne PoE-Last; 48 Ports 328 mm, 76 W; PoE-Budget 370 und 740 W [25]. Netzteil 1.000 W trägt 740 W PoE [26] |
| na, nb, nc, nf | Bestand | Werte aus dem bisherigen Bestand (A), Größenordnung wie die Nachbarn |
| n5 | Leaf 48 × 25G | 496 bis 498 mm, 9,5 bis 10,2 kg, 260 W typisch, 425 W höchstens [27] |
| n6 | 32 × 400G | 658 mm, 14 kg [28]; 626 W typisch, 1.240 W höchstens [29] |
| n8 | 64 × 800G | 720 bis 745 mm, 23,5 kg, 2 × 3 kW [30]. Typisch A |
| nd, n9 | Core 7 und 13 HE | 842 mm, 38 kg leer; 807 mm, 68 kg leer; Netzteile 3 kW [31]. Voll bestückt und typisch A |
| ne | Verteiler 10 HE | 414 mm, 28,6 kg leer, Luft von der Seite, Netzteile 3.200 W [32]. Voll bestückt und typisch A |
| nr | Router | 462 mm, 10,6 kg, 471 W [33] |
| nf, ng | Firewall | 1 HE 342 mm, 4,5 kg, 102 bis 204 W [34]; 2 HE 536 mm, 13,7 kg, 411 und 459 W [35] |
| nl | Lastverteiler | 777 mm, 11,8 kg, 265 W, Netzteil 650 W [36] |
| nw | WLAN-Controller | 495 mm, 10,3 kg, 381 W höchstens [37]. Typisch A |
| nk | KVM-Switch | 412 mm, 5,7 kg, 47 W [38] |

### Verkabelung
Kupferfeld 24-fach 100 mm tief, 1,5 bis 1,7 kg [39, 40]. Spleißbox 240 bis 245 mm tief [41]. Gewichte der Glasfaserfelder, des modularen Felds und des Telefonfelds: A.

### Strom
| Kennung | Gerät | Herleitung |
|---|---|---|
| u1 | USV 1 HE | 3.000 VA / 2.700 W, 560 mm, 15,9 kg [42]. Verlust A (rund 4 %) |
| u2 | USV 2 HE | 605 mm, 25 bis 28,6 kg, Wirkungsgrad bis 94 % [43] |
| ua, ub, ug, uv | Bestand | Werte aus dem bisherigen Bestand (A) |
| ul | Lithium-Batterie | 48 V, 100 Ah, 3 HE, 460 mm, 46 kg [45] |
| us | Umschalter statisch | 32 A, 2 HE, 747 mm, 32 kg [46]. Verlust A |
| ut | Umschalter 16 A | 236 mm, 3,7 kg, 2 × C20 ein, 8 × C13 und 1 × C19 aus [47] |
| uh | Steckdosenleiste | 60 mm tief, 3,6 kW [48], 0,85 kg [49] |
| ur | Gleichrichter | Modul 48 V / 3.000 W, 1,85 kg [50], System 380 mm tief [51]. Wirkungsgrad 96 % A |

### Sonstiges
Industrie-PC 482 × 177 × 479 mm, 15 kg, 300 bis 500 W [52]. Zeitserver 285 mm tief [53], 20 bis 30 W [54]. Kühleinschub 3,5 kW, 5 HE [55]. Konsole, Monitor, Fachboden mit Gerät, Einplatinenrechner und Telefonanlage: A.

## Grenzen im 3D-Modell

- Gezeichnet werden Beispielkabel. Ein Mehrknotenserver zeigt nur die Kabel eines Knotens, ein Blade-Gehäuse die eines Netzwerkmoduls.
- Geräte über 890 mm Tiefe oder mit sechs Netzteilen gehören in ein Rack mit 800 mm Breite. Bei 600 mm liegen die PDU und ihre Zuleitung direkt hinter dem Gerät.
- Die Fernansicht lässt Buchsen, Bilder und Lochfelder weg, die Anschlüsse bleiben an derselben Stelle.

## Quellen

Abgerufen im Dezember 2026. Die Werte stammen zum Teil aus Suchauszügen der genannten Seiten; bei Widersprüchen steht die Spanne.

1. PowerEdge R660: https://www.dell.com/en-uk/shop/ipovw/poweredge-r660 · https://www.xbyte.com/content/PDF/poweredge-r660-spec-sheet.pdf
2. PowerEdge R660xs: https://cdn11.bigcommerce.com/s-e692hdujm7/content/yst-media/6414/poweredge-r660xs-specification-sheet-poweredge-r660xs-spec-sheet.pdf
3. PowerEdge R760: https://www.dell.com/en-uk/shop/ipovw/poweredge-r760
4. PowerEdge R760xs: https://www.dell.com/mx/empresas/p/poweredge-r760xs/pd
5. PowerEdge R960: https://www.dell.com/en-us/shop/ipovw/poweredge-r960
6. PowerEdge XR5610: https://www.dell.com/en-uk/shop/ipovw/poweredge-xr5610
7. PowerEdge XR7620: https://www.dell.com/en-au/shop/ipovw/poweredge-xr7620
8. PowerEdge T560: https://www.dell.com/en-uk/shop/ipovw/poweredge-t560 · https://www.xbyte.com/content/PDF/poweredge-t560-spec-sheet.pdf
9. SYS-222BT-HNR: https://www.supermicro.com/en/products/system/datasheet/sys-222bt-hnr
10. PowerEdge MX7000: https://dl.dell.com/topicspdf/poweredge-mx7000_owners-manual2_en-us.pdf · https://www.xbyte.com/content/PDF/poweredge-mx7000-spec-sheet.pdf
11. BladeSystem c7000: https://andovercg.com/datasheets/hpe-BladeSystem-c7000-Enclosure-c04128339.pdf · https://support.hpe.com/hpesc/public/api/document/c04123379
12. DGX B200: https://docs.nvidia.com/dgx/dgxb200-user-guide/introduction-to-dgxb200.html
13. SYS-221GE-FNR2: https://www.supermicro.com/en/products/system/datasheet/sys-221ge-fnr2
14. ESC4000: https://www.pugetsystems.com/parts/Motherboard/ASUS-ESC4000-E11-4x-GPU-2U-Server-16045
15. SYS-422GA und 422GS: https://supermicro.com/en/products/system/datasheet/sys-422ga-nbrt-lcc · https://www.supermicro.com/en/products/system/datasheet/sys-422gs-nbrt-lcc
16. PowerEdge XE9680: https://www.dell.com/en-us/infohub/articles/poweredge-xe9680-rack-integration · https://penguinsolutions.com/wp-content/uploads/2024/11/Datasheet-Dell-PowerEdge-XE9680.pdf
17. DGX H100: https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html
18. PowerVault ME5: https://www.delltechnologies.com/asset/de-de/products/storage/technical-support/dell-powervault-me5-ss.pdf
19. FlashArray//X: https://www.purestorage.com/products/flasharray-x/resources/flasharray-x-data-sheet.html · https://www.everpuredata.com/jp/products/nvme/flasharray-x.html
20. Ultrastar Data60: https://www.westerndigital.com/en-gb/solutions/data-center-storage-platform/jbod · https://colfax-intl.com/downloads/HGST-4U60-Datasheet.pdf
21. RackStation RS822+: https://www.synology.com/en-us/products/compare/RS422+/RS822+
22. StoreEver MSL3040: https://www.hpe.com/us/en/collaterals/collateral.a00026511enw.html · https://www.shi.com/product/45723875/HPE-StoreEver-MSL3040-Scalable-Library-Base-Module
23. StoreEver MSL6480: https://www.hpe.com/us/en/collaterals/collateral.c04111416.html
24. 90-Bay-Gehäuse SC947: https://www.supermicro.com/en/products/chassis/4U/947/SC947HE2C-R2K05JBOD
25. CX 6200F: https://www.hpe.com/us/en/collaterals/collateral.a00059762enw.html
26. Catalyst 9200: https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9200-series-switches/nb-06-cat9200-ser-data-sheet-cte-en.html
27. Nexus 93180YC-FX3: https://www.layer23-switch.com/n9k-c93180yc-fx3-datasheet.pdf · https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/datasheet-c78-744874.html
28. SSE-T8032: https://www.supermicro.com/datasheet/switch/datasheet-SSE-T8032.pdf
29. Nexus 3432D-S: https://cisco.com/c/en/us/products/collateral/switches/nexus-3000-series-switches/datasheet-c78-741557.html
30. SN5600: https://docs.nvidia.com/networking/display/SN5000/specifications.pdf
31. Nexus 9500: https://www.cisco.com/c/en/us/products/switches/nexus-9000-series-switches/nexus-9500-chassis-comparison.html · https://www.cisco.com/c/en/us/products/collateral/switches/nexus-9000-series-switches/datasheet-c78-729404.html · https://manuals.plus/m/ff5183a21e3d5748e7b008394b71216b181ef08c0926a87b27b017b21bb16828
32. Catalyst 9400: https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9400-series-switches/nb-06-cat9400-architecture-cte-en.html
33. ASR 1001: https://www.cisco.com/c/en/us/products/collateral/routers/asr-1000-series-aggregation-services-routers/datasheet-c78-731632.html · https://www.barcodesinc.com/cisco/part-asr1002-hx.htm
34. FortiGate 200F: https://netboxlabs.com/ndx/fortinet/fortinet-fg-200f/
35. FortiGate 1800F: https://www.boll.ch/en/datasheets/FortiGate_1800F_Series.pdf
36. BIG-IP i5800: https://www.shi.com/product/32741713/F5-BIG-IP-iSeries-Local-Traffic-Manager-i5800
37. Catalyst 9800-40: https://www.cisco.com/c/en/us/products/collateral/wireless/catalyst-9800-series-wireless-controllers/nb-06-cat9800-wirel-cont-data-sheet-ctp-en.html
38. KN4132VA: https://www.aten.com/global/en/products/kvm/kvm-over-ip-switches/kn4132va
39. Patchfeld Cat. 6A, 24 Ports: https://www.assmann.com/product-pdf/ach/4016032288428?PL=de
40. Patchfeld 24 Ports: https://www.secomp.de/data/i2cmsdata/pdf/xepim/de/4/2699/26990361_de_epim_data.pdf
41. Spleißboxen: https://www.assmann.com/product-pdf/4016032320760?PL=de · https://www.elektro-wandelt.de/nach-Lieferant/Rutenbeck/Rutenbeck-2280301240-BasicLine-Spleissbox-ausziehbar-19-1HE-24xLC-D-OM4-erika.html
42. Smart-UPS SRT Li-Ion 3000VA: https://media.bechtle.com/asrc/180712/1c4b3d4ee288fc9434f5175bf56070570/c3/-/c21fd64d74164349bb779e0962353714/apc-smart-ups-srt-li-ion-3000va-usv-230v-datenblatt-1
43. 9PX 3000: https://www.eaton.com/us/en-us/skuPage.9PX3000RT.html · https://assets.tripplite.com/technical-datasheet/eaton-9px-li-ion-ups-1500-3000va-2u-models-technical-specifications.pdf
44. VCS Kühleinschub: https://www.invt.com/products/vcs-series-in-rack-precision-air-conditioner-304
45. LiFePO4 48 V 100 Ah: https://emea.technetix.com/wp-content/uploads/sites/2/2025/09/19015334_LIFEPO4-48V100AHRM_V3_DS_EN.pdf
46. Statys 32 A: https://abilitypower.nexmedia.co.uk/media/x3gb3zi1/62533c6c95e36cfcc27b9313_statys-32-1800a.pdf · https://www.socomec.co.in/en-in/reference/3230100007
47. Rack-ATS 16 A: https://www.apc.com/shop/tradeups/nl/en/products/Rack-ATS-230V-16A-C20-IN-8-C13-1-C19-Out/P-AP4423 · https://www.se.com/be/en/product/AP4423A
48. PDU 1 HE, 8 × C13 und 2 × C19: https://www.belden.com/products/racks-cabinets-cable-management/power-distribution-pdus/pdui-un08c02i
49. Steckdosenleiste DN-95427: https://www.senetic.co.uk/product/DN-95427
50. Flatpack2 48 V HE: https://cdn.shopify.com/s/files/1/0036/9413/3297/files/Datasheet_Flatpack2_48V_HE_Rectifiers_WEB.pdf
51. Flatpack2 System: https://www.eltek.com/globalassets/imported-documents/open/datasheet-flatpack2-5u---8u-integrated_pedm0000963391_00.pdf
52. IPC-610-H: https://www.mouser.com/datasheet/2/638/IPC-610-H_DS(12.31.13)20140102105404-467541.pdf
53. LANTIME M300: https://NOC.ac.uk/files/documents/facilities/james_cook/Meinberg_LANtime_M300_Datasheet.pdf
54. LANTIME M450: https://www.meinberg.de/download/docs/datasheets/english/ds_m450.pdf
55. Kühleinschub 3,5 kW: https://www.apc.com/shop/dk/en/products/3-5kW-split-system-Indoor-unit-Gravity-Drain/P-ACRMD4KI-1
