#!/usr/bin/env python3
"""Inhalt: Digitalisiert ein PDF vollständig für die Wissensdatenbank.

Erzeugt je Seite den Text (pdftotext -layout) unter quellen/text/<dok>/seite-NNN.txt, ein Seitenbild
(pdftoppm, Standard 150 dpi) unter quellen/seiten/<dok>/seite-NNN.png, die eingebetteten Bilder
(pdfimages -png -p) unter quellen/pdfbilder/<dok>/ und eine meta.json mit Seitenzahl, Titel und SHA-256.
Bereits digitalisierte PDFs (gleiche SHA-256) werden übersprungen, außer mit --zwingen.

Aufruf:
  python3 -I pdf_digitalisieren.py <pdf-pfad> <dokument-kennung> [--dpi 150] [--ohne-bilder] [--zwingen]
"""
import argparse
import datetime
import hashlib
import json
import os
import subprocess
import sys

PW = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def sha256(pfad):
    h = hashlib.sha256()
    with open(pfad, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def pdfinfo(pdf):
    r = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True)
    info = {}
    for zeile in r.stdout.splitlines():
        if ":" in zeile:
            k, v = zeile.split(":", 1)
            info[k.strip()] = v.strip()
    return info


def main():
    p = argparse.ArgumentParser()
    p.add_argument("pdf")
    p.add_argument("dok")
    p.add_argument("--dpi", type=int, default=150)
    p.add_argument("--ohne-bilder", action="store_true")
    p.add_argument("--zwingen", action="store_true")
    a = p.parse_args()
    if a.dok != os.path.basename(a.dok):
        print(json.dumps({"fehler": "ungültige Dokument-Kennung"}))
        sys.exit(2)
    pdf = os.path.abspath(a.pdf)
    text_dir = os.path.join(PW, "quellen", "text", a.dok)
    seiten_dir = os.path.join(PW, "quellen", "seiten", a.dok)
    bilder_dir = os.path.join(PW, "quellen", "pdfbilder", a.dok)
    meta_pfad = os.path.join(text_dir, "meta.json")
    pruef = sha256(pdf)
    if os.path.exists(meta_pfad) and not a.zwingen:
        with open(meta_pfad, encoding="utf-8") as f:
            alt = json.load(f)
        if alt.get("sha256") == pruef:
            print(json.dumps({"dok": a.dok, "seiten": alt.get("seiten"), "neu": False}, ensure_ascii=False))
            return
    for d in (text_dir, seiten_dir):
        os.makedirs(d, exist_ok=True)
    info = pdfinfo(pdf)
    seiten = int(info.get("Pages", "0") or 0)
    for n in range(1, seiten + 1):
        txt = os.path.join(text_dir, f"seite-{n:03d}.txt")
        subprocess.run(["pdftotext", "-layout", "-f", str(n), "-l", str(n), pdf, txt], check=False)
        prefix = os.path.join(seiten_dir, f"seite-{n:03d}")
        subprocess.run(["pdftoppm", "-r", str(a.dpi), "-png", "-singlefile", "-f", str(n), "-l", str(n), pdf, prefix],
                       check=False)
    anzahl_bilder = 0
    if not a.ohne_bilder:
        os.makedirs(bilder_dir, exist_ok=True)
        subprocess.run(["pdfimages", "-png", "-p", pdf, os.path.join(bilder_dir, "bild")], check=False)
        anzahl_bilder = len([x for x in os.listdir(bilder_dir) if x.endswith(".png")])
    meta = {
        "dok": a.dok,
        "pdf": os.path.relpath(pdf, PW) if pdf.startswith(PW) else pdf,
        "sha256": pruef,
        "bytes": os.path.getsize(pdf),
        "seiten": seiten,
        "titel": info.get("Title", ""),
        "erstellt_pdf": info.get("CreationDate", ""),
        "geaendert_pdf": info.get("ModDate", ""),
        "dpi": a.dpi,
        "eingebettete_bilder": anzahl_bilder,
        "digitalisiert": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
    }
    with open(meta_pfad, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(json.dumps({"dok": a.dok, "seiten": seiten, "bilder": anzahl_bilder, "neu": True}, ensure_ascii=False))


if __name__ == "__main__":
    main()
