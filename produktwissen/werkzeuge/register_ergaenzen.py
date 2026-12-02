#!/usr/bin/env python3
"""Inhalt: Ergänzt oder korrigiert Felder (produkt, bemerkung, titel) einer Registerzeile.

Sucht in quellen/register/<kennung>.jsonl die Zeile mit dem angegebenen Dateipfad und setzt die Felder.
Mehrere Dateien auf einmal über --json (Liste von Objekten {"datei": …, "produkt": …, "bemerkung": …}).

Aufruf:
  python3 -I register_ergaenzen.py --kennung be-web --datei quellen/roh/be-web/x.png --produkt ms-betrieb --bemerkung "…"
  python3 -I register_ergaenzen.py --kennung be-web --json liste.json
"""
import argparse
import fcntl
import json
import os
import sys

PW = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--kennung", required=True)
    p.add_argument("--datei")
    p.add_argument("--produkt")
    p.add_argument("--bemerkung")
    p.add_argument("--titel")
    p.add_argument("--json")
    a = p.parse_args()
    pfad = os.path.join(PW, "quellen", "register", a.kennung + ".jsonl")
    if not os.path.exists(pfad):
        print(json.dumps({"fehler": "Register fehlt", "pfad": pfad}))
        sys.exit(1)
    aenderungen = {}
    if a.json:
        with open(a.json, encoding="utf-8") as f:
            for e in json.load(f):
                aenderungen[e["datei"]] = {k: v for k, v in e.items() if k in ("produkt", "bemerkung", "titel")}
    elif a.datei:
        aenderungen[a.datei] = {k: v for k, v in (("produkt", a.produkt), ("bemerkung", a.bemerkung),
                                                   ("titel", a.titel)) if v is not None}
    with open(pfad, "r+", encoding="utf-8") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        zeilen = [json.loads(z) for z in f if z.strip()]
        treffer = 0
        for z in zeilen:
            if z.get("datei") in aenderungen:
                z.update(aenderungen[z["datei"]])
                treffer += 1
        f.seek(0)
        f.truncate()
        for z in zeilen:
            f.write(json.dumps(z, ensure_ascii=False) + "\n")
        fcntl.flock(f, fcntl.LOCK_UN)
    print(json.dumps({"geaendert": treffer, "gesucht": len(aenderungen)}))


if __name__ == "__main__":
    main()
