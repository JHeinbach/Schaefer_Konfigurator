#!/usr/bin/env python3
"""Inhalt: Benennt eine eigene Rohdatei unter quellen/roh/<kennung>/ um und zieht den Pfad im Register <kennung>.jsonl nach.

Nur fuer Dateien der eigenen Kennung. Mehrere Umbenennungen ueber --json (Liste [{"alt": rel, "neu": rel, ...}],
Pfade relativ zu quellen/roh/<kennung>/; optionale Felder produkt, bemerkung, titel werden mitgesetzt).

Aufruf:
  python3 -I be-web_umbenennen.py --kennung be-web --alt bilder/a.png --neu bilder/b.png [--produkt …] [--bemerkung …]
  python3 -I be-web_umbenennen.py --kennung be-web --json liste.json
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
    p.add_argument("--alt")
    p.add_argument("--neu")
    p.add_argument("--produkt")
    p.add_argument("--bemerkung")
    p.add_argument("--titel")
    p.add_argument("--json")
    a = p.parse_args()
    if a.kennung != os.path.basename(a.kennung):
        sys.exit("ungueltige Kennung")
    roh = os.path.join(PW, "quellen", "roh", a.kennung)
    liste = []
    if a.json:
        with open(a.json, encoding="utf-8") as f:
            liste = json.load(f)
    else:
        liste = [{"alt": a.alt, "neu": a.neu, "produkt": a.produkt, "bemerkung": a.bemerkung, "titel": a.titel}]
    reg = os.path.join(PW, "quellen", "register", a.kennung + ".jsonl")
    with open(reg, "r+", encoding="utf-8") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        zeilen = [json.loads(z) for z in f if z.strip()]
        ergebnis = []
        for e in liste:
            alt, neu = e["alt"], e.get("neu") or e["alt"]
            if ".." in alt or ".." in neu or alt.startswith("/") or neu.startswith("/"):
                ergebnis.append({"alt": alt, "fehler": "ungueltiger Pfad"}); continue
            q, z = os.path.join(roh, alt), os.path.join(roh, neu)
            if alt != neu:
                if not os.path.exists(q):
                    ergebnis.append({"alt": alt, "fehler": "fehlt"}); continue
                if os.path.exists(z):
                    ergebnis.append({"alt": alt, "fehler": "Ziel existiert"}); continue
                os.makedirs(os.path.dirname(z), exist_ok=True)
                os.replace(q, z)
            relalt = os.path.relpath(q, PW)
            relneu = os.path.relpath(z, PW)
            treffer = 0
            for zz in zeilen:
                if zz.get("datei") == relalt:
                    zz["datei"] = relneu
                    for k in ("produkt", "bemerkung", "titel"):
                        if e.get(k) is not None:
                            zz[k] = e[k]
                    treffer += 1
            ergebnis.append({"alt": alt, "neu": neu, "registerzeilen": treffer})
        f.seek(0)
        f.truncate()
        for zz in zeilen:
            f.write(json.dumps(zz, ensure_ascii=False) + "\n")
        fcntl.flock(f, fcntl.LOCK_UN)
    for r in ergebnis:
        print(json.dumps(r, ensure_ascii=False))


if __name__ == "__main__":
    main()
