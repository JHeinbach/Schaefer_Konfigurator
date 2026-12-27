/* =====================================================================
   Datenliste der neutralen IT-Geräte
   ---------------------------------------------------------------------
   Richtwerte zum Planen, abgeleitet aus öffentlichen Datenblättern mehrerer Hersteller. Herleitung, Quellen und Annahmen je Gerät: docs/GERAETE.md.
   Es sind keine Angaben zu einem bestimmten Produkt, und kein Gerät gehört zum Lieferumfang.

   Felder
     name, kurz    Bezeichnung und Kurzform für die Schrankansicht
     gruppe        Schlüssel aus GRUPPEN
     he, tiefe, kg Höheneinheiten, Einbautiefe ab der vorderen 19-Zoll-Ebene in mm, Gewicht voll bestückt
     watt          typische Last. Bei USV, Umschaltern und Gleichrichtern: der eigene Verlust
     wattMax       Datenblatt-Maximum oder Leistung der Netzteile ohne Redundanz
     netzteile     Anzahl Gerätestecker, die an eine PDU gehen (0 = kein oder fester Anschluss)
     stecker       Stecker am Gerät: c14 (Dose C13) oder c20 (Dose C19)
     luft          [Richtung, ΔT in K]: vh von vorn nach hinten, hv umgekehrt, seite, ohne. technik.js rechnet daraus die Luftmenge in m³/h
     waerme        Wärme im Schrank, wenn sie nicht gleich watt ist (PoE: der Rest entsteht beim Verbraucher)
     fluessig      Anteil der Wärme, den ein Flüssigkeitskreis abführt (0 bis 1)
     kuehlt        Kühlleistung in kW (Kühleinschub)
     usv           Leistung in kW
     ports         Buchsen an der Front, Uplinks eingeschlossen (0 = keine)
     suchworte     weitere Begriffe für die Suche
   Kennungen: zwei Zeichen. x* ist für SCHÄFER-Einbauten reserviert (belegung.js), z* für eigene Geräte des Anwenders.
   ===================================================================== */

export const GRUPPEN = {
  server: 'Server',
  ki: 'KI-Server',
  speicher: 'Speicher',
  netz: 'Netzwerk',
  patch: 'Verkabelung',
  strom: 'Strom',
  sonst: 'Sonstiges',
};

export const LISTE = {
  /* ---------- Server ---------- */
  sa: { name: 'Server 1 HE', kurz: 'Server', gruppe: 'server', he: 1, tiefe: 720, kg: 17, watt: 350, wattMax: 1100, netzteile: 2, stecker: 'c14', luft: ['vh', 12], suchworte: ['rackserver', 'pizzabox', 'virtualisierung', '2,5 zoll'] },
  s1: { name: 'Server 1 HE, 4 × 3,5 Zoll', kurz: 'Server', gruppe: 'server', he: 1, tiefe: 715, kg: 19, watt: 300, wattMax: 1100, netzteile: 2, stecker: 'c14', luft: ['vh', 12], suchworte: ['rackserver', 'festplatten', 'web', 'dateiserver'] },
  sb: { name: 'Server 2 HE', kurz: 'Server', gruppe: 'server', he: 2, tiefe: 760, kg: 27, watt: 550, wattMax: 1400, netzteile: 2, stecker: 'c14', luft: ['vh', 12], suchworte: ['rackserver', 'virtualisierung', 'datenbank', 'host', '24 laufwerke'] },
  s2: { name: 'Server 2 HE, 12 × 3,5 Zoll', kurz: 'Server', gruppe: 'server', he: 2, tiefe: 755, kg: 33, watt: 500, wattMax: 1400, netzteile: 2, stecker: 'c14', luft: ['vh', 12], suchworte: ['rackserver', 'speicherserver', 'backup', 'festplatten'] },
  s4: { name: 'Server 4 HE, 4 Prozessoren', kurz: 'Server 4 CPU', gruppe: 'server', he: 4, tiefe: 870, kg: 60, watt: 1400, wattMax: 3600, netzteile: 4, stecker: 'c14', luft: ['vh', 12], suchworte: ['großrechner', 'datenbank', 'vier sockel', 'sap'] },
  sk: { name: 'Kantenserver 1 HE, kurz', kurz: 'Kantenserver', gruppe: 'server', he: 1, tiefe: 465, kg: 11, watt: 250, wattMax: 800, netzteile: 2, stecker: 'c14', luft: ['vh', 12], suchworte: ['edge', 'kurz', 'mobilfunk', 'filiale', 'produktion'] },
  sl: { name: 'Kantenserver 2 HE, kurz', kurz: 'Kantenserver', gruppe: 'server', he: 2, tiefe: 475, kg: 21, watt: 500, wattMax: 1400, netzteile: 2, stecker: 'c14', luft: ['vh', 12], suchworte: ['edge', 'kurz', 'filiale', 'produktion'] },
  st: { name: 'Turmserver liegend 5 HE', kurz: 'Turmserver', gruppe: 'server', he: 5, tiefe: 680, kg: 48, watt: 450, wattMax: 1100, netzteile: 2, stecker: 'c14', luft: ['vh', 12], suchworte: ['tower', 'umbausatz', 'büro'] },
  sm: { name: 'Mehrknotenserver 2 HE, 4 Knoten', kurz: '4 Knoten', gruppe: 'server', he: 2, tiefe: 730, kg: 30, watt: 1800, wattMax: 3000, netzteile: 2, stecker: 'c20', luft: ['vh', 12], suchworte: ['multinode', 'twin', 'hyperkonvergent', 'hci', 'dicht'] },
  sn: { name: 'Blade-Gehäuse 7 HE', kurz: 'Blade-Gehäuse', gruppe: 'server', he: 7, tiefe: 820, kg: 180, watt: 4500, wattMax: 9000, netzteile: 6, stecker: 'c20', luft: ['vh', 12], suchworte: ['blade', 'chassis', 'einschub', 'modular'] },
  so: { name: 'Blade-Gehäuse 10 HE', kurz: 'Blade-Gehäuse', gruppe: 'server', he: 10, tiefe: 815, kg: 204, watt: 5000, wattMax: 7200, netzteile: 6, stecker: 'c20', luft: ['vh', 12], suchworte: ['blade', 'chassis', 'einschub', 'modular', '16 blades'] },

  /* ---------- KI-Server ---------- */
  k2: { name: 'KI-Server 2 HE, 4 Beschleuniger', kurz: 'KI-Server', gruppe: 'ki', he: 2, tiefe: 900, kg: 40, watt: 2000, wattMax: 4000, netzteile: 4, stecker: 'c14', luft: ['vh', 15], suchworte: ['gpu', 'inferenz', 'beschleuniger', 'grafikkarte', 'ai'] },
  sg: { name: 'GPU-Server 4 HE', kurz: 'GPU-Server', gruppe: 'ki', he: 4, tiefe: 880, kg: 52, watt: 3000, wattMax: 4400, netzteile: 4, stecker: 'c14', luft: ['vh', 15], suchworte: ['gpu', 'beschleuniger', 'grafikkarte', 'rendering', 'ai', 'ki-server'] },
  k4: { name: 'KI-Server 4 HE, flüssiggekühlt', kurz: 'KI flüssig', gruppe: 'ki', he: 4, tiefe: 895, kg: 95, watt: 6800, wattMax: 13200, netzteile: 4, stecker: 'c20', luft: ['vh', 15], fluessig: 0.85, suchworte: ['gpu', 'dlc', 'wasserkühlung', 'flüssigkühlung', 'training', 'ai', 'hpc'] },
  k6: { name: 'KI-Server 6 HE, 8 Beschleuniger', kurz: 'KI-Server', gruppe: 'ki', he: 6, tiefe: 995, kg: 110, watt: 7500, wattMax: 11500, netzteile: 6, stecker: 'c20', luft: ['vh', 15], suchworte: ['gpu', 'training', 'ai', 'hpc', 'beschleuniger'] },
  k8: { name: 'KI-Server 8 HE, 8 Beschleuniger', kurz: 'KI-Server', gruppe: 'ki', he: 8, tiefe: 897, kg: 130, watt: 7200, wattMax: 10200, netzteile: 6, stecker: 'c20', luft: ['vh', 15], suchworte: ['gpu', 'training', 'ai', 'hpc', 'beschleuniger'] },
  kx: { name: 'KI-Server 10 HE, 8 Beschleuniger', kurz: 'KI-Server', gruppe: 'ki', he: 10, tiefe: 897, kg: 142, watt: 10000, wattMax: 14300, netzteile: 6, stecker: 'c20', luft: ['vh', 15], suchworte: ['gpu', 'training', 'ai', 'hpc', 'beschleuniger'] },

  /* ---------- Speicher ---------- */
  da: { name: 'Speicher 2 HE', kurz: 'Speicher', gruppe: 'speicher', he: 2, tiefe: 640, kg: 29, watt: 300, wattMax: 580, netzteile: 2, stecker: 'c14', luft: ['vh', 10], suchworte: ['storage', 'san', 'festplatten', '12 × 3,5 zoll', 'jbod'] },
  d1: { name: 'Speicher 2 HE, 24 × 2,5 Zoll', kurz: 'Speicher', gruppe: 'speicher', he: 2, tiefe: 550, kg: 30, watt: 350, wattMax: 580, netzteile: 2, stecker: 'c14', luft: ['vh', 10], suchworte: ['storage', 'san', 'ssd', 'erweiterung'] },
  d3: { name: 'Flash-Speicher 3 HE', kurz: 'Flash-Speicher', gruppe: 'speicher', he: 3, tiefe: 755, kg: 43, watt: 900, wattMax: 1420, netzteile: 2, stecker: 'c14', luft: ['vh', 10], suchworte: ['all-flash', 'nvme', 'ssd', 'storage', 'san'] },
  db: { name: 'Speicher 4 HE', kurz: 'Speicher', gruppe: 'speicher', he: 4, tiefe: 860, kg: 90, watt: 900, wattMax: 1800, netzteile: 4, stecker: 'c14', luft: ['vh', 10], suchworte: ['storage', 'san', 'toplader', 'archiv'] },
  d6: { name: 'Plattengehäuse 4 HE, 60 Platten', kurz: '60 Platten', gruppe: 'speicher', he: 4, tiefe: 715, kg: 81, watt: 650, wattMax: 1600, netzteile: 2, stecker: 'c14', luft: ['vh', 10], suchworte: ['jbod', 'toplader', 'objektspeicher', 'backup', 'archiv'] },
  d9: { name: 'Plattengehäuse 5 HE, 84 Platten', kurz: '84 Platten', gruppe: 'speicher', he: 5, tiefe: 981, kg: 135, watt: 1100, wattMax: 2200, netzteile: 2, stecker: 'c20', luft: ['vh', 10], suchworte: ['jbod', 'toplader', '90 platten', 'objektspeicher', 'backup', 'archiv'] },
  dn: { name: 'Netzwerkspeicher 1 HE', kurz: 'NAS', gruppe: 'speicher', he: 1, tiefe: 495, kg: 9.5, watt: 50, wattMax: 150, netzteile: 1, stecker: 'c14', luft: ['vh', 10], suchworte: ['nas', 'dateiablage', 'backup'] },
  dt: { name: 'Bandbibliothek 3 HE', kurz: 'Bandbibliothek', gruppe: 'speicher', he: 3, tiefe: 700, kg: 32, watt: 120, wattMax: 350, netzteile: 2, stecker: 'c14', luft: ['vh', 10], suchworte: ['lto', 'tape', 'sicherung', 'archiv'] },
  dl: { name: 'Bandbibliothek 6 HE', kurz: 'Bandbibliothek', gruppe: 'speicher', he: 6, tiefe: 890, kg: 60, watt: 200, wattMax: 500, netzteile: 2, stecker: 'c14', luft: ['vh', 10], suchworte: ['lto', 'tape', 'sicherung', 'archiv', '80 bänder'] },

  /* ---------- Netzwerk ---------- */
  n1: { name: 'Switch 24 Ports', kurz: 'Switch 24', gruppe: 'netz', he: 1, tiefe: 330, kg: 4.5, watt: 45, wattMax: 90, netzteile: 1, stecker: 'c14', ports: 28, luft: ['vh', 10], suchworte: ['access', 'etage', 'gigabit', 'lan'] },
  na: { name: 'Switch 48 Ports', kurz: 'Switch', gruppe: 'netz', he: 1, tiefe: 420, kg: 7, watt: 150, wattMax: 350, netzteile: 2, stecker: 'c14', ports: 54, luft: ['vh', 10], suchworte: ['access', 'etage', 'top of rack', 'verwaltung', 'lan'] },
  n2: { name: 'Switch 24 Ports mit PoE', kurz: 'Switch 24 PoE', gruppe: 'netz', he: 1, tiefe: 330, kg: 5.1, watt: 250, wattMax: 500, waerme: 85, netzteile: 1, stecker: 'c14', ports: 28, luft: ['vh', 10], suchworte: ['access', 'poe', 'telefon', 'kamera', 'wlan', 'lan'] },
  n4: { name: 'Switch 48 Ports mit PoE', kurz: 'Switch 48 PoE', gruppe: 'netz', he: 1, tiefe: 420, kg: 8, watt: 450, wattMax: 1000, waerme: 115, netzteile: 2, stecker: 'c14', ports: 54, luft: ['vh', 10], suchworte: ['access', 'poe', 'telefon', 'kamera', 'wlan', 'lan'] },
  n5: { name: 'Leaf-Switch 48 × 25G', kurz: 'Leaf-Switch', gruppe: 'netz', he: 1, tiefe: 500, kg: 10.2, watt: 260, wattMax: 425, netzteile: 2, stecker: 'c14', ports: 54, luft: ['vh', 10], suchworte: ['leaf', 'top of rack', 'sfp28', '100g', 'rechenzentrum'] },
  nb: { name: 'Spine-Switch 32 Ports', kurz: 'Spine-Switch', gruppe: 'netz', he: 1, tiefe: 520, kg: 11, watt: 450, wattMax: 800, netzteile: 2, stecker: 'c14', ports: 32, luft: ['vh', 10], suchworte: ['spine', '100g', 'qsfp28', 'aggregation'] },
  n6: { name: 'Spine-Switch 32 × 400G', kurz: 'Spine 400G', gruppe: 'netz', he: 1, tiefe: 660, kg: 14, watt: 650, wattMax: 1240, netzteile: 2, stecker: 'c14', ports: 32, luft: ['vh', 10], suchworte: ['spine', 'leaf', 'qsfp-dd', 'osfp', 'ki', 'hpc'] },
  n8: { name: 'Spine-Switch 64 × 800G, 2 HE', kurz: 'Spine 800G', gruppe: 'netz', he: 2, tiefe: 745, kg: 24, watt: 1200, wattMax: 3000, netzteile: 2, stecker: 'c20', ports: 64, luft: ['vh', 10], suchworte: ['spine', 'osfp', 'ki', 'hpc', 'infiniband'] },
  nd: { name: 'Core-Switch 7 HE', kurz: 'Core-Switch', gruppe: 'netz', he: 7, tiefe: 842, kg: 95, watt: 2000, wattMax: 6000, netzteile: 4, stecker: 'c20', ports: 170, luft: ['vh', 10], suchworte: ['core', 'chassis', 'modular', 'linienkarten', 'director'] },
  nc: { name: 'Core-Switch 8 HE', kurz: 'Core-Switch', gruppe: 'netz', he: 8, tiefe: 620, kg: 95, watt: 2400, wattMax: 6000, netzteile: 4, stecker: 'c20', ports: 204, luft: ['vh', 10], suchworte: ['core', 'chassis', 'modular', 'linienkarten'] },
  ne: { name: 'Verteiler-Switch 10 HE', kurz: 'Verteiler-Switch', gruppe: 'netz', he: 10, tiefe: 415, kg: 75, watt: 1800, wattMax: 6400, netzteile: 4, stecker: 'c20', ports: 268, luft: ['seite', 10], suchworte: ['core', 'chassis', 'modular', 'etage', 'campus'] },
  n9: { name: 'Core-Switch 13 HE', kurz: 'Core-Switch', gruppe: 'netz', he: 13, tiefe: 807, kg: 150, watt: 4000, wattMax: 9000, netzteile: 6, stecker: 'c20', ports: 340, luft: ['vh', 10], suchworte: ['core', 'chassis', 'modular', 'linienkarten', 'director'] },
  nr: { name: 'Router 1 HE', kurz: 'Router', gruppe: 'netz', he: 1, tiefe: 462, kg: 11, watt: 250, wattMax: 471, netzteile: 2, stecker: 'c14', ports: 22, luft: ['vh', 10], suchworte: ['wan', 'provider', 'internet', 'gateway'] },
  nf: { name: 'Firewall', kurz: 'Firewall', gruppe: 'netz', he: 1, tiefe: 380, kg: 6, watt: 90, wattMax: 204, netzteile: 2, stecker: 'c14', ports: 23, luft: ['seite', 10], suchworte: ['sicherheit', 'utm', 'vpn', 'gateway'] },
  ng: { name: 'Firewall 2 HE', kurz: 'Firewall', gruppe: 'netz', he: 2, tiefe: 536, kg: 14, watt: 410, wattMax: 463, netzteile: 2, stecker: 'c14', ports: 33, luft: ['vh', 10], suchworte: ['sicherheit', 'rechenzentrum', 'ngfw', 'gateway'] },
  nl: { name: 'Lastverteiler', kurz: 'Lastverteiler', gruppe: 'netz', he: 1, tiefe: 777, kg: 12, watt: 265, wattMax: 650, netzteile: 2, stecker: 'c14', ports: 14, luft: ['vh', 10], suchworte: ['load balancer', 'loadbalancer', 'adc', 'proxy'] },
  nw: { name: 'WLAN-Controller', kurz: 'WLAN', gruppe: 'netz', he: 1, tiefe: 495, kg: 10.3, watt: 250, wattMax: 381, netzteile: 2, stecker: 'c14', ports: 8, luft: ['vh', 10], suchworte: ['wifi', 'wireless', 'access point', 'funk'] },
  nk: { name: 'KVM-Switch 32 Ports', kurz: 'KVM-Switch', gruppe: 'netz', he: 1, tiefe: 412, kg: 5.7, watt: 47, wattMax: 100, netzteile: 2, stecker: 'c14', ports: 32, luft: ['ohne', 10], suchworte: ['fernzugriff', 'tastatur', 'monitor', 'bedienung'] },

  /* ---------- Verkabelung ---------- */
  pa: { name: 'Patchfeld 24 × Kupfer', kurz: 'Patchfeld 24', gruppe: 'patch', he: 1, tiefe: 110, kg: 1.5, watt: 0, ports: 24, luft: ['ohne', 10], suchworte: ['rj45', 'cat.6a', 'rangierfeld', 'patchpanel'] },
  pb: { name: 'Patchfeld 48 × Kupfer', kurz: 'Patchfeld 48', gruppe: 'patch', he: 1, tiefe: 110, kg: 2, watt: 0, ports: 48, luft: ['ohne', 10], suchworte: ['rj45', 'cat.6a', 'rangierfeld', 'patchpanel'] },
  p1: { name: 'Patchfeld 12 × Glasfaser', kurz: 'Glasfaser 24', gruppe: 'patch', he: 1, tiefe: 110, kg: 2, watt: 0, ports: 12, luft: ['ohne', 10], suchworte: ['lwl', 'lc-duplex', '24 fasern', 'patchpanel'] },
  pl: { name: 'Patchfeld 24 × Glasfaser', kurz: 'Glasfaser', gruppe: 'patch', he: 1, tiefe: 110, kg: 2.5, watt: 0, ports: 24, luft: ['ohne', 10], suchworte: ['lwl', 'lc-duplex', '48 fasern', 'patchpanel'] },
  p5: { name: 'Patchfeld 48 × Glasfaser', kurz: 'Glasfaser 96', gruppe: 'patch', he: 1, tiefe: 110, kg: 2.8, watt: 0, ports: 48, luft: ['ohne', 10], suchworte: ['lwl', 'lc-duplex', '96 fasern', 'patchpanel'] },
  p7: { name: 'Patchfeld 72 × Glasfaser', kurz: 'Glasfaser 144', gruppe: 'patch', he: 1, tiefe: 110, kg: 3.2, watt: 0, ports: 72, luft: ['ohne', 10], suchworte: ['lwl', 'lc-duplex', '144 fasern', 'mpo', 'hohe dichte'] },
  pm: { name: 'Patchfeld modular, 4 Einsätze', kurz: 'Patchfeld modular', gruppe: 'patch', he: 1, tiefe: 110, kg: 2.4, watt: 0, ports: 24, luft: ['ohne', 10], suchworte: ['kassetten', 'mpo', 'gemischt', 'kupfer', 'lwl'] },
  ps: { name: 'Spleißbox 24 × Glasfaser', kurz: 'Spleißbox', gruppe: 'patch', he: 1, tiefe: 245, kg: 3.5, watt: 0, ports: 24, luft: ['ohne', 10], suchworte: ['lwl', 'lc-duplex', 'spleißen', 'hausanschluss', '48 fasern'] },
  pt: { name: 'Telefonfeld 50 Ports', kurz: 'Telefonfeld', gruppe: 'patch', he: 1, tiefe: 110, kg: 1.9, watt: 0, ports: 50, luft: ['ohne', 10], suchworte: ['isdn', 'cat.3', 'telefon', 'patchpanel'] },

  /* ---------- Strom ---------- */
  u1: { name: 'USV 2,7 kW, 1 HE', kurz: 'USV', gruppe: 'strom', he: 1, tiefe: 560, kg: 16, watt: 110, wattMax: 190, usv: 2.7, netzteile: 1, stecker: 'c20', luft: ['vh', 10], suchworte: ['notstrom', 'batterie', 'lithium', '3000 va', 'unterbrechungsfrei'] },
  u2: { name: 'USV 2,7 kW, 2 HE', kurz: 'USV', gruppe: 'strom', he: 2, tiefe: 605, kg: 28, watt: 120, wattMax: 190, usv: 2.7, netzteile: 1, stecker: 'c20', luft: ['vh', 10], suchworte: ['notstrom', 'batterie', '3000 va', 'unterbrechungsfrei'] },
  ua: { name: 'USV 10 kW, 3 HE', kurz: 'USV', gruppe: 'strom', he: 3, tiefe: 640, kg: 38, watt: 400, wattMax: 600, usv: 10, luft: ['vh', 10], suchworte: ['notstrom', 'unterbrechungsfrei', '10 kva'] },
  ug: { name: 'Modulare USV, Schaltfeld 6 HE', kurz: 'USV-Schaltfeld', gruppe: 'strom', he: 6, tiefe: 640, kg: 60, watt: 100, wattMax: 150, luft: ['vh', 10], suchworte: ['notstrom', 'modular', 'bypass', 'schaltanlage'] },
  uv: { name: 'USV-Leistungsmodul 25 kW, 3 HE', kurz: 'USV-Modul', gruppe: 'strom', he: 3, tiefe: 640, kg: 35, watt: 600, wattMax: 1050, usv: 25, luft: ['vh', 10], suchworte: ['notstrom', 'modular', 'leistungseinschub'] },
  ub: { name: 'Batteriemodul 3 HE', kurz: 'Batterie', gruppe: 'strom', he: 3, tiefe: 640, kg: 62, watt: 0, luft: ['ohne', 10], suchworte: ['akku', 'usv', 'blei'] },
  ul: { name: 'Lithium-Batterie 3 HE', kurz: 'Lithium-Batterie', gruppe: 'strom', he: 3, tiefe: 460, kg: 46, watt: 0, luft: ['ohne', 10], suchworte: ['akku', 'lfp', '48 v', '5 kwh', 'lithium'] },
  us: { name: 'Netzumschalter statisch, 2 HE', kurz: 'Umschalter', gruppe: 'strom', he: 2, tiefe: 747, kg: 32, watt: 70, wattMax: 75, luft: ['vh', 10], suchworte: ['sts', 'zwei einspeisungen', '32 a', 'redundanz'] },
  ut: { name: 'Netzumschalter 16 A, 1 HE', kurz: 'Umschalter', gruppe: 'strom', he: 1, tiefe: 236, kg: 4, watt: 15, wattMax: 20, netzteile: 2, stecker: 'c20', luft: ['ohne', 10], suchworte: ['ats', 'ein netzteil', 'zwei einspeisungen', 'redundanz'] },
  uh: { name: 'Steckdosenleiste waagerecht 1 HE', kurz: 'Steckdosen', gruppe: 'strom', he: 1, tiefe: 60, kg: 1, watt: 0, netzteile: 1, stecker: 'c20', luft: ['ohne', 10], suchworte: ['pdu', 'verteiler', 'c13', 'c19'] },
  ur: { name: 'Gleichrichter 48 V, 2 HE', kurz: 'Gleichrichter', gruppe: 'strom', he: 2, tiefe: 380, kg: 16, watt: 240, wattMax: 480, netzteile: 2, stecker: 'c20', luft: ['vh', 10], suchworte: ['48 v', 'telekom', 'gleichstrom', 'dc'] },

  /* ---------- Sonstiges ---------- */
  uk: { name: 'Bedienkonsole 1 HE', kurz: 'Konsole', gruppe: 'sonst', he: 1, tiefe: 560, kg: 12, watt: 30, wattMax: 40, netzteile: 1, stecker: 'c14', luft: ['ohne', 10], suchworte: ['kvm', 'tastatur', 'monitor', 'schublade'] },
  om: { name: 'Monitor 8 HE', kurz: 'Monitor', gruppe: 'sonst', he: 8, tiefe: 70, kg: 8, watt: 25, wattMax: 40, netzteile: 1, stecker: 'c14', luft: ['ohne', 10], suchworte: ['bildschirm', 'display', 'anzeige', 'leitstand'] },
  of: { name: 'Fachboden mit Gerät 2 HE', kurz: 'Tischgerät', gruppe: 'sonst', he: 2, tiefe: 400, kg: 6, watt: 40, wattMax: 90, netzteile: 1, stecker: 'c14', luft: ['vh', 10], suchworte: ['mini-pc', 'modem', 'ablage', 'glasfaseranschluss', 'provider'] },
  oi: { name: 'Industrie-PC 4 HE', kurz: 'Industrie-PC', gruppe: 'sonst', he: 4, tiefe: 480, kg: 15, watt: 200, wattMax: 500, netzteile: 1, stecker: 'c14', luft: ['vh', 10], suchworte: ['ipc', 'steuerung', 'produktion', 'leitrechner'] },
  or: { name: 'Einplatinenrechner 5-fach 1 HE', kurz: 'Einplatinenrechner', gruppe: 'sonst', he: 1, tiefe: 130, kg: 1.5, watt: 40, wattMax: 135, netzteile: 1, stecker: 'c14', ports: 5, luft: ['ohne', 10], suchworte: ['raspberry', 'bastelrechner', 'arm', 'mini'] },
  oa: { name: 'Telefonanlage 3 HE', kurz: 'Telefonanlage', gruppe: 'sonst', he: 3, tiefe: 380, kg: 12, watt: 90, wattMax: 250, netzteile: 1, stecker: 'c14', ports: 48, luft: ['vh', 10], suchworte: ['tk-anlage', 'pbx', 'isdn', 'voip', 'gateway'] },
  ot: { name: 'Zeitserver 1 HE', kurz: 'Zeitserver', gruppe: 'sonst', he: 1, tiefe: 285, kg: 4, watt: 20, wattMax: 30, netzteile: 1, stecker: 'c14', ports: 3, luft: ['ohne', 10], suchworte: ['ntp', 'ptp', 'uhr', 'gps', 'zeit'] },
  ok: { name: 'Kühleinschub 3,5 kW, 5 HE', kurz: 'Kühleinschub', gruppe: 'sonst', he: 5, tiefe: 600, kg: 40, watt: 250, wattMax: 400, kuehlt: 3.5, netzteile: 1, stecker: 'c14', luft: ['hv', 12], suchworte: ['klima', 'kühlung', 'innengerät', 'kältemittel'] },
};
